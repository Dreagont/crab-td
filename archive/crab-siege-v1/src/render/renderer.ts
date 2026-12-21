import { COMBAT, ULTI } from '../data/rules';
import type { FighterId, Rarity } from '../data/types';
import { ALLIES, isAllyId } from '../data/units';
import { LOOK } from '../data/visuals';
import type { Battle, BattleEvent, Fighter, Projectile, Side } from '../sim/battle';
import type { AssetLibrary } from './assets';
import { clamp01, easeIn, easeOut, Vfx } from './vfx';

type G = CanvasRenderingContext2D;
export interface ViewSettings { shake: boolean; reducedMotion: boolean; lowFx: boolean }

/** What the picture remembers about a fighter. The simulation never reads any of it. */
interface Actor {
  id: number; def: FighterId; side: Side;
  row: number; jitter: number;
  walk: number; flash: number; hpShown: number; hurtT: number;
  x: number; y: number; size: number;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class BattleView {
  readonly vfx = new Vfx();
  private readonly g: G;
  private readonly actors = new Map<number, Actor>();
  private W = 1; private H = 1; private dpr = 1;
  /** Base sprite size, castle size, lane ends and foot line in CSS pixels. */
  private S = 100; private castle = 200; private left = 60; private right = 300; private ground = 200;
  private clock = 0;
  private shakeAmp = 0;
  private punch = 0;
  private vignette = 0;
  private baseHurt: Record<Side, number> = { ally: 0, enemy: 0 };
  private guardFlash: Record<Side, number> = { ally: 0, enemy: 0 };
  private hero: { t: number; x: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly lib: AssetLibrary,
    private readonly settings: () => ViewSettings,
  ) { this.g = canvas.getContext('2d')!; }

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = r.width; this.H = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.S = Math.max(84, Math.min(168, this.W * 0.135, this.H * 0.4));
    this.castle = Math.min(this.S * 2.15, this.H * 0.66, this.W * 0.32);
    this.ground = Math.round(this.H * (this.H > this.W ? 0.7 : 0.8));
    this.left = this.castle * 0.6;
    this.right = this.W - this.left;
  }

  reset(): void {
    this.actors.clear();
    this.vfx.clear();
    this.shakeAmp = this.punch = this.vignette = 0;
    this.baseHurt = { ally: 0, enemy: 0 };
    this.guardFlash = { ally: 0, enemy: 0 };
    this.hero = null;
  }

  // ------------------------------------------------------------ geometry

  private sx(x: number): number { return lerp(this.left, this.right, x / COMBAT.laneLength); }
  /** Bodies are drawn back from their contact point so claws meet instead of overlapping. */
  private place(def: FighterId, side: Side, x: number, row: number, jitter: number): { x: number; y: number; size: number } {
    const size = this.S * LOOK[def].size;
    const back = (side === 'ally' ? -1 : 1) * size * 0.33;
    // Big bodies at the gates stay fully in view.
    const edge = size * 0.43;
    return { x: Math.max(edge, Math.min(this.W - edge, this.sx(x) + back + jitter * size)), y: this.ground + row * this.S * 0.11, size };
  }
  private actor(id: number, def: FighterId, side: Side, x: number): Actor {
    let a = this.actors.get(id);
    if (!a) {
      const boss = def.startsWith('boss_');
      const row = boss ? (def === 'boss_twin_eye' ? -1.2 : 0.2) : ((id * 7) % 5) - 2;
      const jitter = boss ? 0 : (((id * 13) % 7) - 3) * 0.035;
      a = { id, def, side, row, jitter, walk: (id * 0.37) % 1, flash: 0, hpShown: 1, hurtT: 99, ...this.place(def, side, x, row, jitter) };
      this.actors.set(id, a);
    }
    return a;
  }
  private contact(a: Actor): { x: number; y: number } {
    return { x: a.x + (a.side === 'ally' ? 1 : -1) * a.size * 0.3, y: a.y - a.size * 0.26 };
  }

  // ------------------------------------------------------------ events → effects

  consume(events: readonly BattleEvent[], b: Battle): void {
    for (const e of events) this.react(e, b);
  }

  private react(e: BattleEvent, b: Battle): void {
    const v = this.vfx, S = this.S;
    switch (e.type) {
      case 'spawn': {
        const a = this.actor(e.id, e.def, e.side, e.x);
        v.burst(a.x, a.y, 8, ['#f5dfae', '#d9bd86'], { speed: 80, spread: 2.6, size: S * 0.05, life: 0.4 });
        if (isAllyId(e.def) && ALLIES[e.def].rarity !== 'common') this.raritySpawn(a, ALLIES[e.def].rarity);
        return;
      }
      case 'telegraph': return this.telegraph(e, b);
      case 'strike': {
        const a = this.actors.get(e.id);
        if (!a) return;
        const dir = a.side === 'ally' ? 1 : -1, look = LOOK[a.def], c = this.contact(a);
        if (e.skill && a.def !== 'boss_twin_eye') {
          v.slash(c.x - dir * a.size * 0.1, a.y - a.size * 0.3, a.size * 0.72, dir, look.color, look.light, 0.32);
          v.burst(c.x, a.y, 18, ['#f5dfae', look.color], { speed: 240, angle: dir > 0 ? -0.5 : Math.PI + 0.5, spread: 1.3, size: S * 0.07 });
          this.addShake(5);
        } else if (!e.skill && a.def !== 'crab_guard') {
          v.slash(c.x - dir * a.size * 0.12, c.y, a.size * (a.def === 'foe_brute' ? 0.44 : 0.36), dir, look.color, look.light);
        }
        return;
      }
      case 'shot': return this.muzzle(e);
      case 'hit': return this.hit(e);
      case 'block': {
        const a = this.actors.get(e.id);
        if (!a) return;
        const dir = a.side === 'ally' ? 1 : -1;
        const x = a.x + dir * a.size * 0.36, y = a.y - a.size * 0.34, look = LOOK[a.def];
        if (this.lib.has('shield_ring')) {
          v.image(this.lib.sprite('shield_ring')!.image, x - dir * a.size * 0.12, y, a.size * 0.78, { rot: (dir * Math.PI) / 2, dur: 0.26, grow: 0.2 });
        } else {
          v.add(0.26, (g, p) => {
            g.globalAlpha = 1 - p; g.strokeStyle = look.light; g.lineWidth = 6;
            g.beginPath(); g.arc(x - dir * a.size * 0.3, y, a.size * 0.42, dir > 0 ? -1 : Math.PI - 1, dir > 0 ? 1 : Math.PI + 1); g.stroke();
          });
        }
        // The shot visibly bounces off at the shield.
        const tint = LOOK[e.source].color, reach = S * 0.6;
        v.add(0.24, (g, p) => {
          const q = easeOut(p);
          g.globalAlpha = 1 - p; g.strokeStyle = tint; g.lineWidth = 4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x + dir * reach * q * 0.5, y - reach * q * 0.7); g.lineTo(x + dir * reach * q, y - reach * q * 1.35); g.stroke();
        });
        v.burst(x, y, 6, [look.light, look.color], { speed: 170, angle: dir > 0 ? -0.8 : Math.PI + 0.8, spread: 1.4, size: S * 0.045, life: 0.3 });
        return;
      }
      case 'fizzle': {
        const x = this.sx(e.x);
        v.burst(x, this.ground - S * 0.1, 5, LOOK[e.source].color, { speed: 70, size: S * 0.04, life: 0.3 });
        return;
      }
      case 'slow': {
        const ice = e.source === 'crab_frost', look = LOOK[e.source];
        for (const id of e.ids) {
          const a = this.actors.get(id);
          if (!a) continue;
          if (!ice) this.hexRing(a.x, a.y, a.size * 0.4, look.color, look.light);
          else v.burst(a.x, a.y - a.size * 0.2, 5, [look.light, look.color], { speed: 90, size: S * 0.05, gravity: 120 });
        }
        if (ice) this.frostField(this.sx(e.x) + S * 0.3, this.ground, Math.max(S * 0.7, this.sx(e.radius) - this.left + S * 0.35));
        return;
      }
      case 'chain': {
        const a = this.actors.get(e.from), c = this.actors.get(e.to), look = LOOK.crab_storm;
        if (a && c) v.lightning(a.x, a.y - a.size * 0.3, c.x, c.y - c.size * 0.3, look.color, look.light);
        return;
      }
      case 'dash': {
        const a = this.actors.get(e.id);
        if (a) v.burst(a.x - a.size * 0.3, a.y, 10, ['#ffe0a0', '#e0a850'], { speed: 190, angle: Math.PI + 0.35, spread: 0.7, size: S * 0.06, life: 0.45 });
        return;
      }
      case 'death': return this.death(e);
      case 'base_hit': {
        this.baseHurt[e.side] = 1;
        const x = this.baseX(e.side) + (e.side === 'ally' ? 1 : -1) * this.castle * 0.3;
        v.burst(x, this.ground - this.castle * 0.3, 7, e.side === 'ally' ? ['#e9dcbb', '#2aa59b'] : ['#4c4650', '#b2403c'], { speed: 160, size: S * 0.06 });
        if (e.side === 'ally') this.addShake(2.5);
        return;
      }
      case 'base_guarded': this.guardFlash[e.side] = 1; return;
      case 'ulti_cast': return this.ultiCast(e.x);
      case 'ulti_blast': return this.ultiBlast(e.x);
      case 'boss': this.addShake(4); return;
      case 'boss_down': {
        const x = this.baseX('enemy');
        v.ring(x, this.ground - this.castle * 0.4, this.castle * 0.75, '#ffb27a', { dur: 0.5, width: 8 });
        v.burst(x, this.ground - this.castle * 0.4, 20, ['#ffb27a', '#ff6a4a'], { speed: 260, spread: TAU, size: S * 0.07 });
        return;
      }
      default: return;
    }
  }

  private raritySpawn(a: Actor, rarity: Rarity): void {
    this.vfx.ring(a.x, a.y, a.size * 0.55, rarity === 'epic' ? '#b48cff' : '#7fdcff', { flat: 0.3, under: true, dur: 0.5 });
  }

  private muzzle(e: Extract<BattleEvent, { type: 'shot' }>): void {
    const a = this.actors.get(e.from);
    if (!a) return;
    const look = LOOK[a.def], dir = a.side === 'ally' ? 1 : -1;
    const [mx, my] = look.muzzle ?? [0.3, 0.3];
    const x = a.x + dir * mx * a.size, y = a.y - my * a.size;
    this.vfx.glow(x, y, a.size * (look.shot === 'shell' ? 0.36 : 0.26), look.color, 0.16);
    if (look.shot === 'shell') {
      this.vfx.add(0.1, (g, p) => {
        g.translate(x, y); g.scale(dir, 1); g.globalAlpha = 1 - p; g.fillStyle = look.light;
        const r = a.size * 0.24;
        g.beginPath(); g.moveTo(0, -r * 0.3); g.lineTo(r * 1.4, 0); g.lineTo(0, r * 0.3); g.lineTo(r * 0.35, 0); g.closePath(); g.fill();
      });
      this.vfx.burst(x, y, 4, ['#cfe0f2', '#8fa6c4'], { speed: 60, angle: dir > 0 ? Math.PI : 0, spread: 1, size: this.S * 0.06, gravity: -40, life: 0.5 });
    }
  }

  private hit(e: Extract<BattleEvent, { type: 'hit' }>): void {
    const a = this.actors.get(e.id);
    if (!a) return;
    a.flash = 1; a.hurtT = 0;
    const look = LOOK[e.source], S = this.S, dir = a.side === 'ally' ? -1 : 1;
    const x = a.x - dir * a.size * 0.22, y = a.y - a.size * 0.28;
    if (e.source === ULTI.hero) return;
    if (e.melee) {
      if (this.lib.has('hit_spark') && !this.vfx.low) {
        const s = S * (e.damage > 35 ? 0.62 : 0.42);
        // The wedge points at the contact, sparks fly back towards the attacker.
        this.vfx.image(this.lib.sprite('hit_spark')!.image, x - dir * s * 0.36, y - s * 0.12, s, { flip: dir < 0, dur: 0.15, alpha: 0.9 });
      }
      this.vfx.burst(x, y, 4, [look.color, look.light], { speed: 150, angle: dir > 0 ? Math.PI + 0.7 : -0.7, spread: 1.5, size: S * 0.045, life: 0.28 });
      return;
    }
    this.vfx.ring(x, y, S * (look.shot === 'shell' ? 0.36 : 0.26), look.color, { dur: 0.24, width: 4 });
    this.vfx.glow(x, y, S * 0.24, look.color, 0.12);
    this.vfx.burst(x, y, look.shot === 'shell' ? 7 : 4, [look.color, look.light], { speed: 140, spread: TAU, size: S * 0.045, life: 0.3 });
  }

  private death(e: Extract<BattleEvent, { type: 'death' }>): void {
    const a = this.actors.get(e.id);
    if (!a) return;
    this.actors.delete(e.id);
    const spr = this.lib.sprite(a.def);
    const { x, y, size } = a, away = a.side === 'ally' ? -1 : 1, look = LOOK[a.def];
    const boss = a.def.startsWith('boss_');
    if (spr) {
      this.vfx.add(boss ? 0.8 : 0.42, (g, p) => {
        g.translate(x + away * size * 0.22 * easeOut(p), y - Math.sin(p * Math.PI) * size * 0.14);
        g.rotate(away * 0.5 * easeIn(p));
        g.globalAlpha = 1 - p;
        g.scale(1 - p * 0.15, 1 - p * 0.45);
        g.drawImage(spr.image, -size * spr.pivot[0], -size * spr.pivot[1], size, size);
      });
    }
    this.vfx.burst(x, y - size * 0.25, boss ? 34 : 10, [look.color, look.light], { speed: boss ? 260 : 150, spread: TAU, size: this.S * 0.065, life: boss ? 0.8 : 0.45 });
    if (boss) { this.vfx.ring(x, y - size * 0.3, size, look.color, { dur: 0.5, width: 9 }); this.addShake(6); }
  }

  private hexRing(x: number, y: number, r: number, color: string, light: string): void {
    this.vfx.add(0.7, (g, p) => {
      g.translate(x, y); g.scale(1, 0.34); g.rotate(p * 1.2);
      g.globalAlpha = (1 - p) * 0.95;
      for (const [k, c, w] of [[1, color, 6], [0.68, light, 3]] as const) {
        g.strokeStyle = c; g.lineWidth = w; g.beginPath();
        for (let i = 0; i <= 6; i++) { const t = (i / 6) * TAU * (k === 1 ? 1 : -1); g.lineTo(Math.cos(t) * r * k * easeOut(Math.min(1, p * 3)), Math.sin(t) * r * k * easeOut(Math.min(1, p * 3))); }
        g.stroke();
      }
    }, true);
  }

  private frostField(x: number, y: number, r: number): void {
    const shards = Array.from({ length: this.vfx.low ? 6 : 12 }, (_, i) => ({ a: (i / 12) * TAU + Math.random() * 0.4, d: 0.45 + Math.random() * 0.5, h: 0.5 + Math.random() * 0.6 }));
    this.vfx.add(0.9, (g, p) => {
      const k = easeOut(Math.min(1, p * 4));
      g.globalAlpha = (1 - p) * 0.4; g.fillStyle = '#bff0ff';
      g.beginPath(); g.ellipse(x, y, r * k, r * 0.26 * k, 0, 0, TAU); g.fill();
      g.globalAlpha = 1 - p;
      for (const s of shards) {
        const px = x + Math.cos(s.a) * r * s.d, py = y + Math.sin(s.a) * r * 0.26 * s.d, h = this.S * 0.24 * s.h * k;
        g.fillStyle = '#e8fbff'; g.beginPath(); g.moveTo(px - h * 0.22, py); g.lineTo(px + h * 0.05, py - h); g.lineTo(px + h * 0.25, py); g.fill();
        g.fillStyle = '#7fcfee'; g.beginPath(); g.moveTo(px + h * 0.05, py - h); g.lineTo(px + h * 0.25, py); g.lineTo(px + h * 0.06, py); g.fill();
      }
    }, true);
  }

  private telegraph(e: Extract<BattleEvent, { type: 'telegraph' }>, b: Battle): void {
    const boss = this.actors.get(e.id);
    if (!boss) return;
    if (e.kind === 'sweep') {
      const x1 = boss.x - boss.size * 0.1, x0 = this.sx(e.x - e.reach - (b.byId(e.id)?.def.body ?? 0)) - this.S * 0.55;
      const y = this.ground, h = this.S * 0.34;
      // Danger zone on the ground: the fill reaches the far edge exactly when the claw lands.
      this.vfx.add(e.duration, (g, p) => {
        if (!this.actors.has(e.id)) return; // the boss died mid-swing: no more danger
        g.globalAlpha = 0.28 + 0.1 * Math.sin(p * 26);
        g.fillStyle = '#ff3b30'; g.beginPath(); g.ellipse(x1, y, x1 - x0, h, 0, Math.PI / 2, Math.PI * 1.5); g.fill();
        g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x1, y, (x1 - x0) * p, h * p, 0, Math.PI / 2, Math.PI * 1.5); g.fill();
        g.globalAlpha = 1; g.strokeStyle = '#ffe0d0'; g.lineWidth = 3; g.beginPath(); g.ellipse(x1, y, x1 - x0, h, 0, Math.PI / 2, Math.PI * 1.5); g.stroke();
      }, true);
    } else {
      for (const id of new Set(e.targets)) {
        this.vfx.add(e.duration, (g, p) => {
          const t = this.actors.get(id);
          if (!t || !this.actors.has(e.id)) return;
          const r = this.S * (0.5 - 0.2 * p), cy = t.y - t.size * 0.3;
          g.translate(t.x, cy); g.rotate(p * 1.6);
          g.strokeStyle = p > 0.75 ? '#fff0f6' : '#ff3d8b'; g.lineWidth = 4; g.globalAlpha = 0.95;
          for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r, (i * TAU) / 4 + 0.25, ((i + 1) * TAU) / 4 - 0.25); g.stroke(); }
        });
      }
    }
    this.vfx.add(e.duration, (g, p) => {
      const a = this.actors.get(e.id);
      if (!a) return;
      const y = a.y - a.size * 0.95 - Math.abs(Math.sin(p * 14)) * 4, s = this.S * 0.16;
      g.fillStyle = '#ff3b30'; g.strokeStyle = '#fff3dc'; g.lineWidth = 3; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(a.x, y - s * 1.2); g.lineTo(a.x + s * 1.15, y + s * 0.8); g.lineTo(a.x - s * 1.15, y + s * 0.8); g.closePath(); g.stroke(); g.fill();
      g.fillStyle = '#fff3dc'; g.fillRect(a.x - s * 0.13, y - s * 0.45, s * 0.26, s * 0.65); g.fillRect(a.x - s * 0.13, y + s * 0.35, s * 0.26, s * 0.24);
    });
  }

  private ultiPoint(x: number): { x: number; y: number; r: number } {
    const px = ((this.right - this.left) / COMBAT.laneLength) * ULTI.radius;
    return { x: this.sx(x) + this.S * 0.28, y: this.ground - this.S * 0.5, r: Math.max(this.S * 0.85, Math.min(px + this.S * 0.2, this.S * 1.35)) };
  }

  private ultiCast(wx: number): void {
    const { x, y, r } = this.ultiPoint(wx);
    const total = ULTI.gather + ULTI.pull, g0 = ULTI.gather / total;
    const void_ = this.lib.has('void_ring') ? this.lib.sprite('void_ring')!.image : null;
    this.hero = { t: 0, x: x - r * 1.05 };
    const ribbons = Array.from({ length: this.vfx.low ? 5 : 11 }, (_, i) => ({ a: (i / 11) * TAU, s: 0.8 + Math.random() * 0.5, c: i % 3 ? '#b56bff' : '#ffc861' }));
    // Ground reach, so the affected area is readable before the pull starts.
    this.vfx.add(total, (g, p) => {
      g.globalAlpha = 0.3 * Math.min(1, p * 5); g.fillStyle = '#7a35d6';
      g.beginPath(); g.ellipse(x, this.ground, r * 1.15, r * 0.3, 0, 0, TAU); g.fill();
      g.globalAlpha = 0.9; g.strokeStyle = '#d9a8ff'; g.lineWidth = 3; g.stroke();
    }, true);
    this.vfx.add(total, (g, p) => {
      const open = p < g0 ? easeOut(p / g0) * 0.35 : 0.35 + easeOut((p - g0) / (1 - g0)) * 0.65;
      g.translate(x, y);
      g.globalAlpha = 0.88;
      const core = g.createRadialGradient(0, 0, r * 0.1 * open, 0, 0, r * 0.72 * open);
      core.addColorStop(0, '#08041a'); core.addColorStop(0.62, '#150a38'); core.addColorStop(1, '#5a1fb000');
      g.fillStyle = core; g.beginPath(); g.arc(0, 0, r * 0.72 * open, 0, TAU); g.fill();
      g.globalAlpha = 1;
      if (void_) { const s = r * 1.75 * open; g.rotate(p * 4); g.drawImage(void_, -s / 2, -s / 2, s, s); }
      else { g.strokeStyle = '#c98bff'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, r * 0.72 * open, 0, TAU); g.stroke(); }
    }, true); // behind the units, so the caught enemies stay readable
    this.vfx.add(total, (g, p) => {
      const open = p < g0 ? easeOut(p / g0) * 0.35 : 0.35 + easeOut((p - g0) / (1 - g0)) * 0.65;
      const pull = clamp01((p - g0) / (1 - g0));
      g.translate(x, y);
      for (const rb of ribbons) {
        const turn = rb.a + p * 5.5 * rb.s, far = r * (1.75 - 0.6 * ((p * 2.2 * rb.s + rb.a) % 1));
        g.strokeStyle = rb.c; g.globalAlpha = (p < g0 ? 0.45 : 0.85) * (1 - pull * 0.2); g.lineWidth = 2 + 4 * pull;
        g.beginPath(); g.moveTo(Math.cos(turn) * far, Math.sin(turn) * far * 0.62);
        g.quadraticCurveTo(Math.cos(turn + 0.7) * far * 0.7, Math.sin(turn + 0.7) * far * 0.45, Math.cos(turn + 1.5) * r * 0.42 * open, Math.sin(turn + 1.5) * r * 0.42 * open);
        g.stroke();
      }
      g.globalAlpha = 1; g.strokeStyle = '#ffc861'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r * 0.62 * open, -p * 7, -p * 7 + 2.2); g.stroke();
    });
  }

  private ultiBlast(wx: number): void {
    const { x, y, r } = this.ultiPoint(wx);
    const calm = this.settings().reducedMotion;
    this.vfx.ring(x, y, r * 1.5, '#ffd36b', { dur: 0.45, width: 12 });
    this.vfx.ring(x, this.ground, r * 1.9, '#b56bff', { dur: 0.55, width: 9, flat: 0.28, under: true });
    if (!calm) this.vfx.glow(x, y, r * 1.5, '#fff0c4', 0.2);
    this.vfx.burst(x, y, 34, ['#ffd36b', '#b56bff', '#f3e3ff'], { speed: 330, spread: TAU, size: this.S * 0.08, life: 0.6, gravity: 200 });
    this.addShake(7);
    if (!calm) this.punch = 1;
  }

  private addShake(v: number): void {
    const s = this.settings();
    if (s.shake && !s.reducedMotion) this.shakeAmp = Math.min(8, Math.max(this.shakeAmp, v));
  }

  // ------------------------------------------------------------ frame

  /** `dt` is battle time (0 while paused); `alpha` places the picture between two ticks. */
  render(b: Battle, alpha: number, dt: number): void {
    const g = this.g;
    this.vfx.low = this.settings().lowFx;
    this.clock += dt;
    this.vfx.update(dt);
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 26);
    this.punch = Math.max(0, this.punch - dt * 2.6);
    this.vignette = lerp(this.vignette, b.ulti ? 1 : 0, Math.min(1, dt * 9));
    for (const s of ['ally', 'enemy'] as const) {
      this.baseHurt[s] = Math.max(0, this.baseHurt[s] - dt * 5);
      this.guardFlash[s] = Math.max(0, this.guardFlash[s] - dt * 4);
    }
    if (this.hero) { this.hero.t += dt; if (this.hero.t > 1.35) this.hero = null; }

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingQuality = 'high';
    g.save();
    if (this.shakeAmp > 0) g.translate(Math.sin(this.clock * 91) * this.shakeAmp, Math.cos(this.clock * 77) * this.shakeAmp * 0.6);
    if (this.punch > 0) {
      const z = 1 + 0.028 * easeIn(this.punch);
      g.translate(this.W / 2, this.ground); g.scale(z, z); g.translate(-this.W / 2, -this.ground);
    }
    this.drawScene(b);
    this.drawBase(b, 'ally');
    this.drawBase(b, 'enemy');
    this.vfx.draw(g, true);

    const list = b.fighters.filter((f) => f.state !== 'dead');
    const drawn = list.map((f) => ({ f, a: this.actor(f.id, f.def.id, f.side, f.x) }));
    for (const { f, a } of drawn) {
      Object.assign(a, this.place(a.def, a.side, lerp(f.prevX, f.x, alpha), a.row, a.jitter));
      if (f.moving) a.walk += dt * (0.9 + f.def.speed / 60) * (f.dashing ? 1.8 : 1) * f.slowMul;
      a.flash = Math.max(0, a.flash - dt * 8);
      a.hurtT += dt;
      a.hpShown = lerp(a.hpShown, f.hp / f.maxHp, Math.min(1, dt * 12));
    }
    drawn.sort((p, q) => p.a.y - q.a.y || p.f.id - q.f.id);
    for (const { a } of drawn) this.shadow(a.x, a.y, a.size);
    this.drawHero();
    for (const { f, a } of drawn) this.drawFighter(f, a, alpha);
    for (const p of b.projectiles) this.drawProjectile(p, alpha);
    this.vfx.draw(g, false);
    for (const { f, a } of drawn) this.drawHp(f, a);
    g.restore();

    if (this.vignette > 0.02 && !this.settings().reducedMotion) {
      const v = g.createRadialGradient(this.W / 2, this.H * 0.55, Math.min(this.W, this.H) * 0.45, this.W / 2, this.H * 0.55, Math.max(this.W, this.H) * 0.75);
      v.addColorStop(0, 'rgba(18,6,44,0)'); v.addColorStop(1, 'rgba(18,6,44,.55)');
      g.globalAlpha = this.vignette; g.fillStyle = v; g.fillRect(0, 0, this.W, this.H); g.globalAlpha = 1;
    }
  }

  private drawScene(b: Battle): void {
    const s = this.lib.sprite(b.stage.scene) ?? this.lib.sprite('arena_reef');
    if (!s) return;
    const py = s.pivot[1] * s.height;
    const k = Math.max(this.W / s.width, (this.ground + 10) / py, (this.H - this.ground + 10) / (s.height - py));
    this.g.drawImage(s.image, this.W / 2 - (s.width * k) / 2, this.ground - py * k, s.width * k, s.height * k);
  }

  private baseX(side: Side): number { return side === 'ally' ? this.castle * 0.49 : this.W - this.castle * 0.49; }

  private drawBase(b: Battle, side: Side): void {
    const s = this.lib.sprite(side === 'ally' ? 'base_ally' : 'base_enemy');
    if (!s) return;
    const g = this.g, size = this.castle, x = this.baseX(side), y = this.ground - this.S * 0.06;
    const hurt = this.baseHurt[side];
    g.fillStyle = 'rgba(28,18,40,.28)';
    g.beginPath(); g.ellipse(x, y - size * 0.015, size * 0.45, size * 0.045, 0, 0, TAU); g.fill();
    g.save();
    g.translate(x + Math.sin(this.clock * 70) * hurt * 2.5, y);
    g.scale(1, 1 - hurt * 0.015);
    g.drawImage(s.image, -size * s.pivot[0], -size * s.pivot[1], size, size);
    g.restore();

    const guard = b.baseGuard(side);
    const show = guard === 'immune' || (guard === 'floor' && (this.guardFlash[side] > 0 || b.base[side].hp <= 1));
    if (!show) return;
    const f = this.guardFlash[side], color = side === 'enemy' ? '#ff9a5a' : '#6ff0dc';
    g.save();
    g.beginPath(); g.ellipse(x, y - size * 0.38, size * 0.46, size * 0.52, 0, 0, TAU);
    g.globalAlpha = 0.14 + f * 0.2 + 0.04 * Math.sin(this.clock * 4); g.fillStyle = color; g.fill();
    g.globalAlpha = 0.75 + f * 0.25; g.lineWidth = 3 + f * 4; g.strokeStyle = color; g.stroke();
    g.clip();
    // Scale pattern: a shell over the gate, not a generic bubble.
    g.globalAlpha = 0.28 + f * 0.3; g.lineWidth = 2;
    const step = size * 0.2;
    for (let r = 0; r < 7; r++) for (let c = -4; c < 5; c++) { g.beginPath(); g.arc(x + (c + (r % 2) / 2) * step, y - size * 0.95 + r * step * 0.82, step * 0.55, 0.15, Math.PI - 0.15); g.stroke(); }
    g.restore();
  }

  private shadow(x: number, y: number, size: number): void {
    const g = this.g;
    g.fillStyle = 'rgba(28,18,40,.3)';
    g.beginPath(); g.ellipse(x, y + size * 0.005, size * 0.37, size * 0.07, 0, 0, TAU); g.fill();
  }

  private drawFighter(f: Fighter, a: Actor, alpha: number): void {
    const dir = f.side === 'ally' ? 1 : -1, size = a.size;
    const p = f.stateDur > 0 ? clamp01(1 - (f.stateT - (f.stunT > 0 ? 0 : alpha)) / f.stateDur) : 0;
    const heavy = f.def.boss || f.def.id === 'foe_brute' ? 1.25 : 1;
    let dx = 0, dy = 0, rot = 0, kx = 1, ky = 1, pose = 'idle', stride = 0;

    if (f.state === 'windup') {
      // Anticipation goes against the strike.
      const w = easeOut(p);
      dx = -0.1 * w * heavy; rot = -0.11 * w * heavy; kx = 1 - 0.05 * w; ky = 1 + (f.def.attack === 'melee' ? 0.06 : -0.05) * w;
      if (f.usingSkill) { rot *= 1.5; dx += Math.sin(this.clock * 60) * 0.008; }
      pose = 'windup';
    } else if (f.state === 'impact') {
      const w = 1 - p * 0.25;
      if (f.def.attack === 'melee') { dx = 0.17 * w; rot = 0.12 * w; kx = 1 + 0.09 * w; ky = 1 - 0.08 * w; }
      else { dx = -0.09 * w; rot = -0.07 * w; kx = 1 - 0.07 * w; ky = 1 + 0.03 * w; }
      pose = 'attack';
    } else if (f.state === 'recover') {
      const w = 1 - easeOut(clamp01(p * 2.2));
      dx = (f.def.attack === 'melee' ? 0.12 : -0.07) * w; rot = (f.def.attack === 'melee' ? 0.08 : -0.05) * w;
      ky = 1 + Math.sin(this.clock * 3 + f.id) * 0.014 * (1 - w); kx = 2 - ky;
    } else if (f.state === 'spawn') {
      const w = easeOut(p); kx = 0.6 + 0.4 * w; ky = 0.5 + 0.5 * w + Math.sin(p * Math.PI) * 0.12;
    } else if (f.moving) {
      const w = a.walk * TAU;
      dy = -Math.abs(Math.sin(w)) * 0.045; rot = 0.05 + Math.sin(w) * 0.028; ky = 1 + Math.cos(w * 2) * 0.025; kx = 2 - ky;
      if (f.dashing) { rot += 0.1; kx *= 1.08; }
      stride = Math.sin(w); pose = `run${Math.floor(a.walk * 4) % 4}`;
    } else {
      ky = 1 + Math.sin(this.clock * 3 + f.id) * 0.016; kx = 2 - ky;
    }
    if (a.hurtT < 0.14) dx -= 0.045 * (1 - a.hurtT / 0.14) / heavy;

    const s = this.lib.sprite(a.def, pose);
    if (!s) return;
    const g = this.g;
    g.save();
    g.translate(a.x + dx * dir * size, a.y + dy * size);
    g.rotate(rot * dir); g.scale(kx, ky);
    if (s.real && stride !== 0 && !this.vfx.low) this.drawStriding(s.image, s.width, s.height, s.pivot, size, stride * dir);
    else g.drawImage(s.image, -size * s.pivot[0], -size * s.pivot[1], size, size);
    if (a.flash > 0.05) {
      const t = this.lib.tint(a.def, pose, f.side === 'ally' ? '#ff9a7a' : '#fff0c8');
      if (t) { g.globalAlpha = a.flash * 0.6; g.drawImage(t, -size * s.pivot[0], -size * s.pivot[1], size, size); }
    } else if (f.slowT > 0) {
      const t = this.lib.tint(a.def, pose, '#86c8ff');
      if (t) { g.globalAlpha = 0.3; g.drawImage(t, -size * s.pivot[0], -size * s.pivot[1], size, size); }
    }
    g.restore();
    if (f.stunT > 0) this.drawStun(a);
  }

  /** Runs a single still image: the leg band is sheared in strips so the feet step. */
  private drawStriding(img: CanvasImageSource, w: number, h: number, pivot: [number, number], size: number, swing: number): void {
    const g = this.g, hip = 0.66, foot = pivot[1], strips = 4;
    const x = -size * pivot[0], y = -size * pivot[1];
    g.drawImage(img, 0, 0, w, h * hip, x, y, size, size * hip);
    for (let i = 0; i < strips; i++) {
      const a = lerp(hip, foot + 0.02, i / strips), b = lerp(hip, foot + 0.02, (i + 1) / strips);
      g.drawImage(img, 0, h * a, w, h * (b - a), x + swing * ((i + 1) / strips) * size * 0.032, y + size * a - 0.4, size, size * (b - a) + 0.8);
    }
  }

  private drawStun(a: Actor): void {
    const g = this.g, y = a.y - a.size * 0.72;
    g.fillStyle = '#ffe27a';
    for (let i = 0; i < 3; i++) {
      const t = this.clock * 7 + (i * TAU) / 3, x = a.x + Math.cos(t) * a.size * 0.2, r = this.S * 0.045;
      g.beginPath(); g.moveTo(x, y + Math.sin(t) * 4 - r); g.lineTo(x + r, y + Math.sin(t) * 4); g.lineTo(x, y + Math.sin(t) * 4 + r); g.lineTo(x - r, y + Math.sin(t) * 4); g.fill();
    }
  }

  /** The hero only visits: dash in behind the line, hold through the blast, withdraw. */
  private drawHero(): void {
    const h = this.hero, s = this.lib.sprite('crab_eclipse');
    if (!h || !s) return;
    const size = this.S * LOOK.crab_eclipse.size, g = this.g;
    const enter = easeOut(clamp01(h.t / 0.26)), leave = easeIn(clamp01((h.t - 0.95) / 0.4));
    const x = lerp(h.x - this.S * 2, h.x, enter) - leave * this.S * 1.8, y = this.ground + this.S * 0.08;
    const cast = clamp01((h.t - 0.2) / 0.5) * (1 - clamp01((h.t - 0.8) / 0.12));
    const strike = clamp01((h.t - 0.8) / 0.08) * (1 - clamp01((h.t - 0.95) / 0.2));
    g.save();
    g.globalAlpha = Math.min(1, enter * 1.4) * (1 - leave);
    this.shadow(x, y, size);
    const halo = g.createRadialGradient(x, y - size * 0.4, size * 0.1, x, y - size * 0.4, size * 0.6);
    halo.addColorStop(0, 'rgba(255,200,90,.5)'); halo.addColorStop(0.5, 'rgba(160,77,255,.3)'); halo.addColorStop(1, 'rgba(160,77,255,0)');
    g.fillStyle = halo; g.fillRect(x - size, y - size * 1.1, size * 2, size * 1.3);
    g.translate(x + (strike * 0.14 - cast * 0.06) * size, y - cast * size * 0.05);
    g.rotate(-cast * 0.12 + strike * 0.14);
    g.drawImage(s.image, -size * s.pivot[0], -size * s.pivot[1], size, size);
    g.restore();
  }

  private drawProjectile(p: Projectile, alpha: number): void {
    const look = LOOK[p.source], dir = p.side === 'ally' ? 1 : -1, g = this.g, S = this.S;
    const wx = lerp(p.prevX, p.x, alpha);
    const span = p.targetX - p.startX || dir, q = clamp01((wx - p.startX) / span);
    const size = S * look.size, [mx, my] = look.muzzle ?? [0.3, 0.3];
    const target = typeof p.target === 'number' ? this.actors.get(p.target) : undefined;
    const x0 = this.sx(p.startX) - dir * size * 0.33 + dir * mx * size, y0 = this.ground - my * size;
    const x1 = target ? target.x - dir * target.size * 0.2 : this.sx(p.targetX) + dir * this.castle * 0.1;
    const y1 = target ? target.y - target.size * 0.28 : this.ground - this.castle * 0.3;
    const arc = look.shot === 'shell' ? S * 0.55 : look.shot === 'ink' || look.shot === 'eye' ? S * 0.12 : S * 0.2;
    const at = (t: number): [number, number] => [lerp(x0, x1, t), lerp(y0, y1, t) - Math.sin(t * Math.PI) * arc];
    const [x, y] = at(q), [bx, by] = at(Math.max(0, q - 0.14));
    const r = S * (p.isSkill ? 0.1 : look.shot === 'shell' ? 0.085 : 0.07) * (p.third ? 1.3 : 1);
    g.save();
    g.lineCap = 'round'; g.strokeStyle = look.color; g.globalAlpha = 0.5; g.lineWidth = r * 1.2;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(x, y); g.stroke();
    g.globalAlpha = 1; g.translate(x, y); g.rotate(Math.atan2(y - by, x - bx));
    g.fillStyle = look.color; g.strokeStyle = '#1a1430'; g.lineWidth = 2;
    g.beginPath();
    if (look.shot === 'ice' || look.shot === 'bolt') { g.moveTo(r * 2.3, 0); g.lineTo(0, -r); g.lineTo(-r * 1.6, 0); g.lineTo(0, r); }
    else if (look.shot === 'hex') for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i / 6) * TAU) * r * 1.25, Math.sin((i / 6) * TAU) * r * 1.25);
    else g.ellipse(0, 0, r * 1.35, r, 0, 0, TAU);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = look.light; g.beginPath(); g.ellipse(r * 0.3, -r * 0.25, r * 0.55, r * 0.4, 0, 0, TAU); g.fill();
    g.restore();
  }

  private drawHp(f: Fighter, a: Actor): void {
    if (f.def.boss || (f.hp >= f.maxHp && a.hurtT > 1)) return; // boss HP has its own bar in the HUD
    const g = this.g, w = this.S * 0.46, h = Math.max(4, this.S * 0.045), x = a.x - w / 2, y = a.y - a.size * 0.74;
    g.fillStyle = 'rgba(16,12,30,.85)'; g.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    g.fillStyle = '#fff3dc'; g.fillRect(x, y, w * clamp01(a.hpShown), h);
    g.fillStyle = f.side === 'ally' ? '#39d3b4' : '#ff6048'; g.fillRect(x, y, w * clamp01(f.hp / f.maxHp), h);
  }
}
