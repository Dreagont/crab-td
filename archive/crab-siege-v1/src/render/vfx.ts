type G = CanvasRenderingContext2D;

interface Particle {
  x: number; y: number; vx: number; vy: number; g: number;
  size: number; spin: number; rot: number; color: string; t: number; life: number; live: boolean;
}
interface Effect { t: number; dur: number; draw: (g: G, p: number, t: number) => void; under: boolean }

const TAU = Math.PI * 2;
export const easeOut = (p: number) => 1 - (1 - p) ** 3;
export const easeIn = (p: number) => p * p;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Short-lived effects. Particles come from a fixed pool; everything advances with the battle clock,
 * so pausing, x2 speed and hit-stop treat them like the units.
 */
export class Vfx {
  private readonly pool: Particle[] = Array.from({ length: 260 }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, g: 0, size: 0, spin: 0, rot: 0, color: '', t: 0, life: 1, live: false,
  }));
  private cursor = 0;
  private effects: Effect[] = [];
  low = false;

  clear(): void {
    this.effects = [];
    for (const p of this.pool) p.live = false;
  }
  get activeCount(): number { return this.effects.length + this.pool.filter((p) => p.live).length; }

  add(dur: number, draw: Effect['draw'], under = false): void {
    if (this.effects.length >= (this.low ? 36 : 110)) this.effects.shift();
    this.effects.push({ t: 0, dur, draw, under });
  }

  burst(x: number, y: number, n: number, color: string | string[], opt: {
    speed?: number; angle?: number; spread?: number; size?: number; life?: number; gravity?: number;
  } = {}): void {
    const { speed = 120, angle = -Math.PI / 2, spread = Math.PI, size = 5, life = 0.4, gravity = 320 } = opt;
    const total = this.low ? Math.ceil(n / 3) : n;
    for (let i = 0; i < total; i++) {
      const p = this.pool[this.cursor]!;
      this.cursor = (this.cursor + 1) % this.pool.length;
      const a = angle + (Math.random() - 0.5) * spread, v = speed * (0.45 + Math.random() * 0.75);
      Object.assign(p, {
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, size: size * (0.6 + Math.random() * 0.8),
        rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 14, t: 0, life: life * (0.7 + Math.random() * 0.6),
        color: Array.isArray(color) ? color[i % color.length]! : color, live: true,
      });
    }
  }

  update(dt: number): void {
    for (const e of this.effects) e.t += dt;
    this.effects = this.effects.filter((e) => e.t < e.dur);
    for (const p of this.pool) {
      if (!p.live) continue;
      p.t += dt;
      if (p.t >= p.life) { p.live = false; continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
    }
  }

  draw(g: G, under: boolean): void {
    for (const e of this.effects) {
      if (e.under !== under) continue;
      g.save();
      e.draw(g, clamp01(e.t / e.dur), e.t);
      g.restore();
    }
    if (under) return;
    for (const p of this.pool) {
      if (!p.live) continue;
      const k = 1 - p.t / p.life, s = p.size * (0.4 + 0.6 * k);
      g.globalAlpha = Math.min(1, k * 1.6);
      g.fillStyle = p.color;
      const c = Math.cos(p.rot) * s, n = Math.sin(p.rot) * s;
      // Faceted chips rather than round dots, to match the bevelled art.
      g.beginPath(); g.moveTo(p.x + c, p.y + n); g.lineTo(p.x - n * 0.6, p.y + c * 0.6); g.lineTo(p.x - c, p.y - n); g.lineTo(p.x + n * 0.6, p.y - c * 0.6);
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------ ready-made shapes

  slash(x: number, y: number, r: number, dir: number, color: string, light: string, dur = 0.2): void {
    this.add(dur, (g, p) => {
      g.translate(x, y); g.scale(dir, 1); g.rotate(-1.1 + easeOut(p) * 1.5);
      g.globalAlpha = 1 - p * p;
      g.fillStyle = color;
      g.beginPath(); g.arc(0, 0, r, -0.95, 0.95); g.quadraticCurveTo(r * 0.62, 0, r * Math.cos(0.95), -r * Math.sin(0.95)); g.fill();
      g.strokeStyle = light; g.lineWidth = r * 0.09; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, r * 0.97, -0.75, 0.75); g.stroke();
    });
  }

  ring(x: number, y: number, r: number, color: string, opt: { dur?: number; width?: number; flat?: number; under?: boolean } = {}): void {
    const { dur = 0.32, width = 5, flat = 1, under = false } = opt;
    this.add(dur, (g, p) => {
      const k = easeOut(p);
      g.globalAlpha = 1 - p; g.strokeStyle = color; g.lineWidth = width * (1 - p * 0.7);
      g.beginPath(); g.ellipse(x, y, r * (0.25 + 0.75 * k), r * flat * (0.25 + 0.75 * k), 0, 0, TAU); g.stroke();
    }, under);
  }

  glow(x: number, y: number, r: number, color: string, dur = 0.14): void {
    this.add(dur, (g, p) => {
      const rr = Math.max(1, r * (1 - p * 0.4));
      const grad = g.createRadialGradient(x, y, 0, x, y, rr);
      grad.addColorStop(0, color); grad.addColorStop(1, `${color.slice(0, 7)}00`);
      g.globalAlpha = 1 - p; g.globalCompositeOperation = 'lighter'; g.fillStyle = grad;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    });
  }

  /** A jagged arc between two points that flickers through a few shapes. */
  lightning(x1: number, y1: number, x2: number, y2: number, color: string, light: string, dur = 0.24): void {
    const shapes = Array.from({ length: 3 }, () => Array.from({ length: 7 }, (_, i) => {
      const t = i / 6, edge = i === 0 || i === 6 ? 0 : 1;
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * 14 + (Math.random() - 0.5) * 26 * edge] as const;
    }));
    this.add(dur, (g, p) => {
      const s = shapes[Math.min(2, Math.floor(p * 3))]!;
      g.globalAlpha = 1 - p * 0.8; g.lineJoin = 'miter';
      for (const [c, w] of [[color, 7], [light, 2.5]] as const) {
        g.strokeStyle = c; g.lineWidth = w; g.beginPath();
        s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }
    });
  }

  image(img: CanvasImageSource, x: number, y: number, size: number, opt: {
    dur?: number; rot?: number; grow?: number; flip?: boolean; alpha?: number; add?: boolean;
  } = {}): void {
    const { dur = 0.16, rot = 0, grow = 0.35, flip = false, alpha = 1, add = false } = opt;
    this.add(dur, (g, p) => {
      const s = size * (1 - grow + grow * easeOut(p));
      g.translate(x, y); if (flip) g.scale(-1, 1); g.rotate(rot);
      g.globalAlpha = alpha * (1 - p * p);
      if (add) g.globalCompositeOperation = 'lighter';
      g.drawImage(img, -s / 2, -s / 2, s, s);
    });
  }
}
