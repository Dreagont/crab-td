import type { Assets } from './assets';

export type Level = 'low' | 'medium' | 'high';
export const CAPS: Record<Level, { particles: number; decals: number; texts: number; impacts: number; water: number; blur: boolean }> = {
  low: { particles: 150, decals: 40, texts: 20, impacts: 6, water: 3, blur: false },
  medium: { particles: 450, decals: 120, texts: 40, impacts: 12, water: 12, blur: true },
  high: { particles: 900, decals: 160, texts: 60, impacts: 20, water: 20, blur: true },
};

type Shape = 'dot' | 'spark' | 'shard' | 'leaf';
interface Particle {
  x: number; y: number; vx: number; vy: number; gravity: number; drag: number; life: number; max: number;
  size: number; grow: number; rot: number; spin: number; color: string; shape: Shape; alpha: number;
  tex: string; flip: boolean; glow: boolean;
}
/** Everything with a fixed timeline: `k` runs 0..1 over `max` seconds. */
interface Impact { x: number; y: number; t: number; max: number; delay: number; draw: (g: CanvasRenderingContext2D, k: number, im: Impact) => void; priority: boolean; under: boolean }
interface Decal { x: number; y: number; t: number; max: number; tex: string; size: number; rot: number; alpha: number; color: string }
interface FloatText { x: number; y: number; t: number; max: number; text: string; color: string; size: number; foeId: number; sum: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
export const easeOut = (k: number) => 1 - (1 - k) ** 3;

/** All decorative effects. Over budget it drops decoration, never anything the simulation owns. */
export class Fx {
  level: Level = 'medium';
  reduced = false;
  private particles: Particle[] = [];
  private impacts: Impact[] = [];
  private decals: Decal[] = [];
  private texts: FloatText[] = [];
  constructor(private readonly assets: Assets) {}

  clear(): void { this.particles = []; this.impacts = []; this.decals = []; this.texts = []; }
  get counts(): { particles: number; impacts: number; decals: number; texts: number } { return { particles: this.particles.length, impacts: this.impacts.length, decals: this.decals.length, texts: this.texts.length }; }

  // ---- Emitters -------------------------------------------------------------------------------

  particle(p: Partial<Particle> & { x: number; y: number }): void {
    if (this.particles.length >= CAPS[this.level].particles) return;
    const life = p.life ?? 0.5;
    this.particles.push({ vx: 0, vy: 0, gravity: 0, drag: 0, size: 4, grow: 0, rot: 0, spin: 0, color: '#fff6dc', shape: 'dot', alpha: 1, tex: '', flip: false, glow: false, ...p, life, max: life });
  }
  burst(n: number, x: number, y: number, speed: number, o: Partial<Particle> = {}, spread = TAU, dir = 0): void {
    const count = this.level === 'low' ? Math.ceil(n * 0.45) : n;
    for (let i = 0; i < count; i++) {
      const a = dir + rand(-spread / 2, spread / 2), v = speed * rand(0.45, 1);
      this.particle({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: rand(0, TAU), spin: rand(-8, 8), ...o, size: (o.size ?? 4) * rand(0.7, 1.25), life: (o.life ?? 0.45) * rand(0.75, 1.15) });
    }
  }
  impact(x: number, y: number, max: number, draw: Impact['draw'], o: { priority?: boolean; under?: boolean; delay?: number } = {}): void {
    const cap = CAPS[this.level].impacts * 3;
    if (!o.priority && this.impacts.length >= cap) return;
    this.impacts.push({ x, y, t: 0, max, delay: o.delay ?? 0, draw, priority: !!o.priority, under: !!o.under });
  }
  decal(x: number, y: number, size: number, o: { tex?: string; color?: string; max?: number; alpha?: number; rot?: number } = {}): void {
    if (this.decals.length >= CAPS[this.level].decals) this.decals.shift();
    this.decals.push({ x, y, t: 0, max: o.max ?? 2.4, tex: o.tex ?? '', size, rot: o.rot ?? rand(0, TAU), alpha: o.alpha ?? 0.6, color: o.color ?? '#3a2a1a' });
  }
  /** Hits on one foe within a moment add up into one number, so a swarm does not turn into noise. */
  number(foeId: number, x: number, y: number, amount: number, color: string): void {
    const old = this.texts.find((t) => t.foeId === foeId && t.color === color && t.t < 0.28);
    if (old) { old.sum += amount; old.text = fmt(old.sum); old.size = sizeOf(old.sum); return; }
    this.text(x + rand(-6, 6), y, fmt(amount), color, sizeOf(amount), foeId, amount);
  }
  text(x: number, y: number, text: string, color: string, size = 13, foeId = 0, sum = 0, max = 0.75): void {
    if (this.texts.length >= CAPS[this.level].texts) this.texts.shift();
    this.texts.push({ x, y, t: 0, max, text, color, size, foeId, sum });
  }

  // ---- Shared vocabulary ----------------------------------------------------------------------

  texture(id: string, x: number, y: number, size: number, max: number, o: { rot?: number; grow?: number; priority?: boolean; under?: boolean; delay?: number; glow?: boolean; alpha?: number; spin?: number } = {}): void {
    const rot = o.rot ?? 0, grow = o.grow ?? 0.25;
    this.impact(x, y, max, (g, k) => {
      const s = size * (1 - grow + grow * easeOut(k) * 2);
      g.globalAlpha = (o.alpha ?? 1) * (k < 0.12 ? 0.6 + k * 3.3 : 1 - ((k - 0.12) / 0.88) ** 1.6);
      if (o.glow) g.globalCompositeOperation = 'lighter';
      this.stamp(g, id, x, y, s, rot + (o.spin ?? 0) * k);
      g.globalCompositeOperation = 'source-over';
    }, o);
  }
  /** True once this picture can really be drawn; until then effects fall back to plain shapes. */
  has(id: string): boolean { return this.assets.drawable(id); }
  /** A picture standing on its own pivot instead of centred. */
  stampPivot(g: CanvasRenderingContext2D, id: string, x: number, y: number, size: number): void {
    const s = this.assets.sprite(id, 128), k = size / s.w;
    g.drawImage(s.image, x - s.px * k, y - s.py * k, s.w * k, s.h * k);
  }
  stamp(g: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, rot = 0, flip = false): void {
    const s = this.assets.sprite(id, 192);
    g.save(); g.translate(x, y); g.rotate(rot); if (flip) g.scale(1, -1);
    g.drawImage(s.image, -size / 2, -size / 2, size, size);
    g.restore();
  }
  /** A ground ring that never grows past the radius it stands for. */
  ring(x: number, y: number, r: number, color: string, max = 0.4, o: { width?: number; from?: number; under?: boolean; priority?: boolean; delay?: number; fill?: number } = {}): void {
    this.impact(x, y, max, (g, k) => {
      const e = easeOut(k), rr = Math.max(1, r * ((o.from ?? 0.35) + (1 - (o.from ?? 0.35)) * e));
      g.globalAlpha = 1 - k;
      g.strokeStyle = color; g.lineWidth = (o.width ?? 4) * (1 - k * 0.7);
      g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke();
      if (o.fill) { g.globalAlpha = o.fill * (1 - k); g.fillStyle = color; g.fill(); }
    }, { under: true, ...o });
  }
  /** Crescent sweep of a melee cone; the outer edge sits exactly on the attack's range. */
  sweep(x: number, y: number, dir: number, cone: number, range: number, color: string, max = 0.2): void {
    const half = (cone * Math.PI) / 360;
    this.impact(x, y, max, (g, k) => {
      const e = easeOut(Math.min(1, k * 1.4)), a0 = dir - half, a1 = a0 + half * 2 * e, tail = a0 + half * 2 * Math.max(0, k * 1.5 - 0.5);
      g.globalAlpha = (1 - k) * 0.85;
      const grad = g.createRadialGradient(x, y, range * 0.3, x, y, range);
      grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.75, color); grad.addColorStop(1, '#fffaf0');
      g.fillStyle = grad;
      g.beginPath(); g.arc(x, y, range, tail, a1); g.arc(x, y, range * 0.45, a1, tail, true); g.closePath(); g.fill();
    });
  }
  lightning(points: readonly (readonly [number, number])[], color: string, width: number, max = 0.2): void {
    const jag = (seed: number) => points.slice(1).map((b, i) => {
      const a = points[i]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(3, Math.round(len / 14)), out: [number, number][] = [];
      const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      for (let j = 0; j <= n; j++) { const t = j / n, w = j === 0 || j === n ? 0 : Math.sin(seed * 91.7 + i * 13.1 + j * 7.3) * Math.min(9, len * 0.12); out.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + ny * w]); }
      return out;
    });
    const shapes = this.reduced ? [jag(1)] : [jag(Math.random()), jag(Math.random() + 1)];
    const at = points[0]!;
    this.impact(at[0], at[1], max, (g, k) => {
      const segs = shapes[k < 0.45 ? 0 : shapes.length - 1]!;
      g.lineJoin = 'round'; g.lineCap = 'round';
      for (const [w, c, a] of [[width * 2.6, color, 0.35], [width, color, 0.9], [width * 0.42, '#ffffff', 1]] as const) {
        g.globalAlpha = a * (1 - k) ** 0.7; g.strokeStyle = c; g.lineWidth = w;
        g.beginPath();
        for (const s of segs) s.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        g.stroke();
      }
    }, { priority: true });
  }
  streak(x0: number, y0: number, x1: number, y1: number, color: string, width: number, max = 0.14): void {
    this.impact(x0, y0, max, (g, k) => {
      g.globalAlpha = 1 - k; g.strokeStyle = color; g.lineWidth = width * (1 - k * 0.6); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0 + (x1 - x0) * k * 0.8, y0 + (y1 - y0) * k * 0.8); g.lineTo(x1, y1); g.stroke();
    });
  }

  // ---- The eight effects the art pack leaves to code --------------------------------------------

  slowRing(x: number, y: number, r: number): void {
    this.impact(x, y, 0.45, (g, k) => {
      g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = '#9fe6ff'; g.lineWidth = 2.5;
      g.beginPath();
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, rr = r * (0.6 + 0.4 * easeOut(k)) * (i % 2 ? 1 : 0.8); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke();
    }, { under: true });
  }
  armorBreak(x: number, y: number): void {
    this.impact(x, y, 0.45, (g, k) => {
      const d = easeOut(k) * 9;
      g.globalAlpha = 1 - k ** 2; g.fillStyle = '#ffb545'; g.strokeStyle = '#5c3413'; g.lineWidth = 1.5;
      for (const s of [-1, 1]) {
        g.save(); g.translate(x + s * d, y - 8 + d * 0.5); g.rotate(s * k * 0.6);
        g.beginPath(); g.moveTo(0, -11); g.lineTo(s * 10, -8); g.lineTo(s * 9, 3); g.lineTo(0, 12); g.lineTo(s * 3, 3); g.lineTo(-s * 2, -3); g.closePath(); g.fill(); g.stroke(); g.restore();
      }
    });
  }
  upgradeRing(x: number, y: number, color = '#ffd98a'): void {
    this.ring(x, y, 34, color, 0.5, { width: 5, from: 0.5 });
    for (let i = 0; i < 3; i++) this.impact(x, y, 0.45, (g, k) => {
      g.globalAlpha = 1 - k; g.strokeStyle = color; g.lineWidth = 3; g.lineJoin = 'miter';
      const yy = y - 4 - i * 11 - easeOut(k) * 26;
      g.beginPath(); g.moveTo(x - 11, yy + 7); g.lineTo(x, yy); g.lineTo(x + 11, yy + 7); g.stroke();
    }, { delay: i * 0.05 });
  }
  coinGlint(x: number, y: number): void {
    for (let i = 0; i < 4; i++) this.particle({ x: x + rand(-12, 12), y, vx: rand(-30, 30), vy: rand(-120, -70), gravity: 260, life: 0.6, size: 5, color: '#ffd34d', shape: 'dot', spin: 0 });
    this.starBurst(x, y - 12, 12, '#fff1b8');
  }
  starBurst(x: number, y: number, r: number, color = '#ffe08a'): void {
    this.impact(x, y, 0.4, (g, k) => {
      const s = Math.sin(Math.PI * Math.min(1, k * 1.15)) * r;
      g.globalAlpha = 1 - k * 0.6; g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + k * 0.5, rr = i % 2 ? s * 0.28 : s; if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    });
  }
  /** Two effects meeting on one foe: a short word and a star of its own colour. */
  comboBurst(x: number, y: number, name: string, color: string): void {
    this.ring(x, y + 6, 40, color, 0.4, { width: 6, from: 0.2, priority: true });
    this.impact(x, y, 0.35, (g, k) => {
      const e = easeOut(k); g.globalAlpha = 1 - k; g.strokeStyle = color; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, r0 = 8 + e * 16, r1 = 14 + e * 26; g.moveTo(x + Math.cos(a) * r0, y - 8 + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y - 8 + Math.sin(a) * r1); } g.stroke();
    }, { priority: true });
    if (this.texts.some((t) => t.text === name && t.t < 0.25)) return;
    this.text(x, y - 46, name, color, 15, 0, 0, 0.95);
  }
  hornCharge(x: number, y: number, r: number): void {
    this.impact(x, y, 0.15, (g, k) => { g.globalAlpha = 0.3 + k * 0.5; g.strokeStyle = '#e9fbff'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, Math.max(1, r * (1 - k)), 0, TAU); g.stroke(); }, { priority: true });
  }
  hornWave(x: number, y: number, r: number): void {
    for (let i = 0; i < 3; i++) this.impact(x, y, 0.35, (g, k) => {
      const rr = Math.max(1, r * easeOut(k));
      g.globalAlpha = (1 - k) * (i ? 0.6 : 0.95); g.lineWidth = (i ? 7 : 14) * (1 - k * 0.6); g.strokeStyle = i ? '#ffffff' : '#35c9e0';
      g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke();
      if (!i) { g.globalAlpha = 0.28 * (1 - k); g.fillStyle = '#5fe0ee'; g.fill(); }
    }, { priority: true, delay: i * 0.06, under: i === 0 });
    const n = this.level === 'low' ? 5 : 9;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.texture('fx_water_splash', x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 46, 0.45, { rot: a, delay: 0.12, priority: i % 3 === 0 }); }
    this.burst(16, x, y, 190, { color: '#d8fbff', size: 4, life: 0.5, gravity: 240 });
  }

  // ---- Frame ----------------------------------------------------------------------------------

  step(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt; p.vy += p.gravity * dt;
      const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.size += p.grow * dt;
    }
    for (const i of this.impacts) if (i.delay > 0) i.delay -= dt; else i.t += dt;
    for (const d of this.decals) d.t += dt;
    for (const t of this.texts) { t.t += dt; t.y -= dt * 26 * (1 - t.t / t.max); }
    if (this.particles.some((p) => p.life <= 0)) this.particles = this.particles.filter((p) => p.life > 0);
    if (this.impacts.some((i) => i.t >= i.max)) this.impacts = this.impacts.filter((i) => i.t < i.max);
    if (this.decals.some((d) => d.t >= d.max)) this.decals = this.decals.filter((d) => d.t < d.max);
    if (this.texts.some((t) => t.t >= t.max)) this.texts = this.texts.filter((t) => t.t < t.max);
  }

  /** Ground marks and rings, drawn before any body. */
  drawUnder(g: CanvasRenderingContext2D): void {
    for (const d of this.decals) {
      const k = d.t / d.max;
      g.globalAlpha = d.alpha * Math.min(1, (1 - k) * 2);
      if (d.tex) this.stamp(g, d.tex, d.x, d.y, d.size, d.rot);
      else { g.fillStyle = d.color; g.beginPath(); g.ellipse(d.x, d.y, d.size / 2, d.size * 0.36, d.rot, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
    this.drawImpacts(g, true);
  }
  drawOver(g: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const k = p.life / p.max, s = Math.max(0.2, p.size);
      g.globalAlpha = p.alpha * Math.min(1, k * 2.2);
      if (p.glow) g.globalCompositeOperation = 'lighter';
      if (p.tex) this.stamp(g, p.tex, p.x, p.y, s, p.rot, p.flip);
      else {
        g.fillStyle = p.color;
        if (p.shape === 'dot') { g.beginPath(); g.arc(p.x, p.y, s / 2, 0, TAU); g.fill(); }
        else {
          g.save(); g.translate(p.x, p.y);
          if (p.shape === 'spark') { g.rotate(Math.atan2(p.vy, p.vx)); g.fillRect(-s * 1.6, -s * 0.22, s * 3.2, s * 0.44); }
          else { g.rotate(p.rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, s * 0.3); g.lineTo(-s * 0.5, s * 0.7); g.closePath(); g.fill(); }
          g.restore();
        }
      }
      if (p.glow) g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
    this.drawImpacts(g, false);
  }
  private drawImpacts(g: CanvasRenderingContext2D, under: boolean): void {
    for (const i of this.impacts) if (i.under === under && i.delay <= 0) { g.save(); i.draw(g, Math.min(1, i.t / i.max), i); g.restore(); }
  }
  drawTexts(g: CanvasRenderingContext2D): void {
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const t of this.texts) {
      const k = t.t / t.max;
      g.globalAlpha = Math.min(1, (1 - k) * 2.5);
      g.font = `800 ${t.size}px "Baloo 2", sans-serif`; g.lineWidth = 3.4; g.strokeStyle = 'rgba(20,26,46,.82)';
      g.strokeText(t.text, t.x, t.y); g.fillStyle = t.color; g.fillText(t.text, t.x, t.y);
    }
    g.globalAlpha = 1;
  }
}

const fmt = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.max(1, Math.round(v))));
const sizeOf = (v: number) => 12 + Math.min(8, Math.sqrt(v) * 0.55);
