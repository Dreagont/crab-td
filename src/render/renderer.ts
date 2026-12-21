import { COMBAT, EMBER, HORN, MEDIC, PLACE, VENT, WARDER, type SkinId } from '../data/rules';
import { COMBOS } from '../data/combos';
import type { FoeId, UnitId } from '../data/types';
import { formOf } from '../data/units';
import type { Battle, BattleEvent, Foe, Projectile, Tower } from '../sim/battle';
import { ANIM, FOE_SIZE, foeSize } from './anim';
import type { Assets, Sprite } from './assets';
import { drawAlone, drawBeams, drawBreath, drawCopies, drawLight, drawTide, minionAt } from './deep';
import { drawAura, drawFoeState, drawMark, drawPlates, drawStars, drawTraps, drawZones, nightVeil } from './field';
import { drawBonds, drawJam, drawMound, drawStock, drawThreats, drawTraits, liftOf, poseOf } from './foes';
import { CAPS, Fx, easeOut, type Level } from './fx';
import { drawFlood, drawGateLinks, drawSwirl, drawVentClocks, drawVents, drawVines, drawWind, gatesOf, slipOf, windTint } from './lands';
import { heightOf } from '../sim/lands';
import { drawBlade, drawBolt, drawLob } from './shots';
import { Terrain, fitView, lookOf, tracePath, type Insets, type View } from './terrain';

const TAU = Math.PI * 2;
const TOWER_SIZE = 82, TOWER_FOOT = 13;
const PROP_SIZE: Record<string, number> = { coral_cluster: 58, palm: 74, driftwood: 56, shell_pile: 46, ice_cluster: 56, ruin_pillar: 66, mangrove_root: 62, lotus_cluster: 56, ship_rib: 74, obsidian_spire: 62, wind_totem: 68 };
/** Fewer streaks of wind on weak machines, none for people who want it still. */
const GUSTS: Record<Level, number> = { low: 5, medium: 10, high: 15 };
/** A crab on high ground stands this much higher. */
const STEP_UP = 12;

const BRANCH_COLOR = { a: '#ffb545', b: '#8fd8ff' } as const;

export interface Ghost { unit: UnitId; x: number; y: number; ok: boolean; range: number }
export interface Overlay {
  ghost: Ghost | null;
  selected: number;
  /** Range preview for the level the player is about to buy. */
  nextRange: number;
  horn: { x: number; y: number; ok: boolean } | null;
  hints: boolean;
  /** The support being placed or looked at, its reach, and the crabs it would help. */
  aura: { x: number; y: number; r: number; helped: readonly { x: number; y: number }[] } | null;
  /** The mirror being placed or looked at, and whom it copies. */
  copies: { x: number; y: number; models: readonly { x: number; y: number }[] } | null;
}
export const NO_OVERLAY: Overlay = { ghost: null, selected: 0, nextRange: 0, horn: null, hints: false, aura: null, copies: null };
interface Look { level: Level; shake: boolean; reduced: boolean; numbers: boolean; worn: Partial<Record<UnitId, SkinId>> }
interface Corpse { type: FoeId; x: number; y: number; facing: 1 | -1; t: number; max: number; size: number; from: number }

export class Renderer {
  view: View = { scale: 1, x: 0, y: 0, w: 1, h: 1, seenW: 1, seenH: 1 };
  readonly fx: Fx;
  look: Look = { level: 'medium', shake: true, reduced: false, numbers: true, worn: {} };
  private readonly g: CanvasRenderingContext2D;
  private battle: Battle | null = null;
  private terrain: Terrain | null = null;
  private corpses: Corpse[] = [];
  private spin = new Map<number, number>();
  private flashes = new Map<number, number>();
  /** Height of whoever is off the ground, so hits on it land where it is drawn, even its last one. */
  private aloft = new Map<number, number>();
  private nestHurt = 0;
  /** How far the water has risen on screen, from 0 to 1. */
  private water = 0;
  private shakeLeft = 0;
  private now = 0;
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private ratio = 1;
  private readonly unwatch: () => void;
  /** Debug drawing of true hit areas, switched on with ?debug=1. */
  showAreas = false;

  constructor(readonly canvas: HTMLCanvasElement, private readonly assets: Assets) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    this.fx = new Fx(assets);
    this.unwatch = assets.onChange(() => { this.terrain = null; });
  }
  dispose(): void { this.unwatch(); this.battle = null; this.terrain = null; this.fx.clear(); this.assets.trim(); this.canvas.width = this.canvas.height = 1; }

  setBattle(b: Battle): void { this.battle = b; this.corpses = []; this.spin.clear(); this.flashes.clear(); this.aloft.clear(); this.fx.clear(); this.nestHurt = 0; this.water = b.flood ? 1 : 0; this.terrain = null; }

  resize(cssW: number, cssH: number, insets: Insets): void {
    // Phones with very dense screens gain nothing visible beyond this, and lose a lot of fill rate.
    const ratio = Math.min(window.devicePixelRatio || 1, this.look.level === 'low' ? 1.25 : 2);
    const w = Math.max(1, Math.round(cssW * ratio)), h = Math.max(1, Math.round(cssH * ratio));
    const i: Insets = { top: insets.top * ratio, right: insets.right * ratio, bottom: insets.bottom * ratio, left: insets.left * ratio };
    const same = this.canvas.width === w && this.canvas.height === h && (['top', 'right', 'bottom', 'left'] as const).every((k) => i[k] === this.insets[k]);
    if (same) return;
    this.ratio = ratio; this.insets = i;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const before = this.view.scale;
    this.view = fitView(w, h, i);
    if (Math.abs(before - this.view.scale) > 0.001) this.assets.trim();
    this.terrain = null;
  }
  toWorld(cssX: number, cssY: number): { x: number; y: number } { return { x: (cssX * this.ratio) / this.view.scale + this.view.x, y: (cssY * this.ratio) / this.view.scale + this.view.y }; }
  toScreen(x: number, y: number): { x: number; y: number } { return { x: ((x - this.view.x) * this.view.scale) / this.ratio, y: ((y - this.view.y) * this.view.scale) / this.ratio }; }

  /** `alpha` is how far real time is between the last two simulation steps. */
  frame(alpha: number, dt: number, o: Overlay): void {
    const b = this.battle, g = this.g, v = this.view;
    if (!b) return;
    this.now += dt;
    this.fx.level = this.look.level; this.fx.reduced = this.look.reduced;
    this.fx.step(dt);
    this.terrain ??= new Terrain(b.map, b.paths, this.assets, v, b.roads.filter((p) => !b.paths.includes(p)));
    this.water += Math.sign((b.flood ? 1 : 0) - this.water) * Math.min(Math.abs((b.flood ? 1 : 0) - this.water), dt * 0.9);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    let sx = 0, sy = 0;
    if (this.shakeLeft > 0) { this.shakeLeft -= dt; if (this.look.shake && !this.look.reduced) { sx = (Math.random() * 2 - 1) * 2 * this.ratio; sy = (Math.random() * 2 - 1) * 2 * this.ratio; } }
    g.drawImage(this.terrain.canvas, sx, sy);
    this.terrain.drawWater(g, this.now, this.look.reduced ? 0 : CAPS[this.look.level].water);
    g.setTransform(v.scale, 0, 0, v.scale, -v.x * v.scale + sx, -v.y * v.scale + sy);
    drawFlood(g, b, this.water, this.now, this.look.reduced);
    if ((o.hints || b.wind) && !this.look.reduced) this.chevrons(b, o.hints);
    drawVents(g, b, this.now, this.look.reduced);
    drawGateLinks(g, b.paths, this.now, o.hints, this.look.reduced);
    this.areas(b, o);
    drawVines(g, b, (f) => { const p = this.footOf(b, f, alpha); return { x: p.x, y: p.ground }; }, this.now, this.look.reduced);
    drawBonds(g, this.fx, b, (f) => { const p = this.footOf(b, f, alpha); return { x: p.x, y: p.ground }; }, this.now, this.look.reduced);
    this.fx.drawUnder(g);
    this.bodies(b, alpha, dt);
    this.shots(b, alpha);
    this.fx.drawOver(g);
    if (nightVeil(b)) { g.globalAlpha = 0.2; g.fillStyle = '#0a1238'; g.fillRect(-400, -400, 1800, 1400); g.globalAlpha = 1; }
    drawWind(g, b, this.now, this.look.reduced ? 0 : GUSTS[this.look.level]);
    drawVentClocks(g, b);
    this.bossMarks(b);
    drawThreats(g, b, (f) => this.footOf(b, f, alpha), this.now, this.look.reduced);
    this.overheads(b, alpha);
    if (this.look.numbers) this.fx.drawTexts(g);
    if (o.aura) drawAura(g, o.aura, o.aura.r, o.aura.helped, this.now, this.look.reduced);
    if (o.copies) drawCopies(g, o.copies, o.copies.models, this.now, this.look.reduced);
    if (o.ghost) this.ghost(b, o.ghost);
    if (o.horn) this.hornAim(o.horn);
    if (this.showAreas) this.debug(b);
  }

  // ---- Ground ---------------------------------------------------------------------------------

  /** Which way the road goes. While a wave is on only the stretches the wind works on are marked. */
  private chevrons(b: Battle, all: boolean): void {
    const g = this.g, look = lookOf(b.map.biome), shift = (this.now * 26) % 60;
    g.strokeStyle = look.chevron; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const p of b.paths) for (let d = shift + 40; d < p.length - 30; d += 60) {
      const q = p.at(d), tint = windTint(b, q.tx, q.ty);
      if (!tint && !all) continue;
      g.strokeStyle = tint ?? look.chevron;
      g.globalAlpha = (tint ? 0.62 : 0.3) * Math.min(1, (d - 30) / 60, (p.length - d) / 60) * slipOf(p, d);
      g.beginPath(); g.moveTo(q.x - q.tx * 5 - q.ty * 8, q.y - q.ty * 5 + q.tx * 8); g.lineTo(q.x + q.tx * 4, q.y + q.ty * 4); g.lineTo(q.x - q.tx * 5 + q.ty * 8, q.y - q.ty * 5 - q.tx * 8); g.stroke();
    }
    g.globalAlpha = 1;
  }

  private areas(b: Battle, o: Overlay): void {
    const g = this.g;
    drawZones(g, this.fx, b.zones, this.now, this.look.reduced);
    drawTraps(g, this.fx, b.traps, b.time, this.now);
    for (const w of b.wards) {
      g.globalAlpha = 0.2; g.fillStyle = '#9fe6ff'; g.beginPath(); g.arc(w.x, w.y, w.r, 0, TAU); g.fill();
      g.globalAlpha = 0.8; g.strokeStyle = '#e6fbff'; g.lineWidth = 2.5; g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]);
    }
    const t = o.selected ? b.tower(o.selected) : undefined;
    if (t) {
      const range = b.reach(t);
      this.rangeCircle(b, t.x, t.y, range, '#ffffff', 0.14);
      if (o.nextRange > range) { g.globalAlpha = 0.9; g.strokeStyle = '#ffd98a'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.arc(t.x, t.y, o.nextRange, 0, TAU); g.stroke(); g.setLineDash([]); }
      g.globalAlpha = 1; g.strokeStyle = '#ffd98a'; g.lineWidth = 3; g.beginPath(); g.ellipse(t.x, t.y + 5, 29, 21, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
  }

  /** True Euclidean range, with the covered stretch of road lit up. */
  private rangeCircle(b: Battle, x: number, y: number, r: number, color: string, fill: number): void {
    const g = this.g;
    g.save();
    g.globalAlpha = fill; g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.globalAlpha = 0.9; g.strokeStyle = color; g.lineWidth = 2.5; g.stroke();
    g.clip();
    g.globalAlpha = 0.6; g.strokeStyle = '#fff3b8'; g.lineWidth = PLACE.pathHalf * 2 - 2; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const p of b.paths) { tracePath(g, p); g.stroke(); }
    g.restore();
  }

  // ---- Bodies ---------------------------------------------------------------------------------

  private sprite(id: string, size: number, o: { flip?: boolean; skin?: SkinId | null; white?: boolean } = {}): Sprite { return this.assets.sprite(id, size * this.view.scale, o); }
  /** Draws with the pivot on (x, y); extra scaling is applied around the feet. */
  private put(s: Sprite, x: number, y: number, kx = 1, ky = 1, rot = 0): void {
    const g = this.g, k = 1 / this.view.scale;
    if (rot || kx !== 1 || ky !== 1) {
      g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(k * kx, k * ky); g.drawImage(s.image, -s.px, -s.py); g.restore();
    } else g.drawImage(s.image, x - s.px * k, y - s.py * k, s.w * k, s.h * k);
  }
  private shadow(x: number, y: number, rx: number, alpha = 0.26): void {
    const g = this.g; g.globalAlpha = alpha; g.fillStyle = '#10182c'; g.beginPath(); g.ellipse(x, y, rx, rx * 0.36, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
  }

  private bodies(b: Battle, alpha: number, dt: number): void {
    const list: { y: number; draw: () => void }[] = [];
    for (const p of b.map.props) {
      const size = (p.blocks ? 92 : PROP_SIZE[p.id] ?? 56) * p.scale;
      list.push({ y: p.y + 8, draw: () => { this.shadow(p.x, p.y + 8, size * 0.38, 0.2); this.put(this.sprite(`prop_${p.id}`, size, { flip: p.flip }), p.x, p.y + 12); } });
    }
    for (const m of b.map.pads ?? []) list.push({ y: m[1] - 6, draw: () => { this.shadow(m[0], m[1] + 12, 44, 0.24); this.put(this.sprite('prop_high_pad', 96), m[0], m[1] + 26); } });
    for (const v of b.vents) {
      const warn = b.phase === 'wave' && v.left <= VENT.warn, k = warn && !this.look.reduced ? Math.sin(this.now * 40) * (1.4 - v.left * 0.3) : 0;
      list.push({ y: v.y + 12, draw: () => { this.shadow(v.x, v.y + 12, 30); this.put(this.sprite('prop_lava_vent', 74), v.x + k, v.y + 16, warn ? 1 + (1 - v.left / VENT.warn) * 0.08 : 1, 1); } });
    }
    for (const j of gatesOf(b.paths)) for (const [q, out] of [[j.from, false], [j.to, true]] as const) list.push({ y: q[1] - 14, draw: () => {
      this.shadow(q[0], q[1] + 10, 40, 0.24);
      drawSwirl(this.g, q[0], q[1] - 27, j.color, out, this.now, this.look.reduced);
      this.put(this.sprite('prop_portal_gate', 98), q[0], q[1] + 14);
    } });
    const doors: string[] = [];
    for (const p of b.paths) {
      const a = p.points[0]!;
      if (doors.includes(a.join())) continue;
      doors.push(a.join());
      list.push({ y: a[1] - 2, draw: () => { this.shadow(a[0], a[1] + 4, 44, 0.24); this.put(this.sprite('prop_spawn_gate', 112), a[0], a[1] + 14); } });
    }
    this.nestHurt = Math.max(0, this.nestHurt - dt);
    for (const end of b.nests) list.push({ y: end[1] + 20, draw: () => {
      const k = this.nestHurt > 0 && !this.look.reduced ? Math.sin(this.nestHurt * 60) * 3 * this.nestHurt : 0;
      this.shadow(end[0] + 4, end[1] + 14, 48, 0.26);
      this.put(this.sprite('prop_nest', 124), end[0] + 8 + k, end[1] + 22, 1 + this.nestHurt * 0.05, 1 - this.nestHurt * 0.08);
    } });
    for (const t of b.towers) list.push({ y: t.y + TOWER_FOOT, draw: () => this.tower(b, t, alpha) });
    for (const f of b.foes) {
      const p = this.footOf(b, f, alpha);
      list.push({ y: p.ground + f.lane * 0.1 + (f.fly ? 60 : 0), draw: () => this.foeBody(f, p, dt, slipOf(b.track(f), f.dist)) });
    }
    for (const m of b.minions) {
      const p = minionAt(m, alpha), size = m.big ? 66 : 38, strike = Math.max(0, 1 - (b.time - m.hitAt) * 6), hop = m.walkLeft > 0 && !this.look.reduced ? Math.abs(Math.sin(this.now * 14 + m.id)) * 4 : 0;
      list.push({ y: p.y + 8, draw: () => { this.shadow(p.x, p.y + 8, size * 0.36); this.put(this.sprite(m.big ? 'minion_guardian_idle' : 'minion_crablet_idle', size, { flip: m.facing < 0 }), p.x + m.facing * strike * 5, p.y + 10 - hop, 1 + strike * 0.06, 1 - strike * 0.06); } });
    }
    for (const w of b.wards) list.push({ y: w.y + 10, draw: () => { const k = Math.min(1, w.left * 3); this.shadow(w.x, w.y + 8, 26); this.put(this.sprite('prop_ice_cluster', 70), w.x, w.y + 12, 1, k); } });
    for (const c of this.corpses) { c.t += dt; list.push({ y: c.y + 9, draw: () => this.corpse(c) }); }
    if (this.corpses.some((c) => c.t >= c.max)) this.corpses = this.corpses.filter((c) => c.t < c.max);
    list.sort((p, q) => p.y - q.y);
    for (const e of list) e.draw();
    if (this.flashes.size) for (const [id, left] of this.flashes) if (left - dt <= 0) this.flashes.delete(id); else this.flashes.set(id, left - dt);
  }

  /** Where a foe's body stands on screen, and the ground right under it. */
  private footOf(b: Battle, f: Foe, alpha: number): { x: number; y: number; ground: number } {
    const path = b.track(f), p = path.at(f.prevDist + (f.dist - f.prevDist) * alpha), lift = liftOf(f, this.now, this.look.reduced);
    if (f.glide) { const u = f.glide, k = u.was + (u.k - u.was) * alpha; p.x = u.ax + (u.bx - u.ax) * k; p.y = u.ay + (u.by - u.ay) * k; }
    const ground = p.y + p.tx * f.lane + 9;
    if (lift > 0) { if (this.aloft.size > 300) this.aloft.clear(); this.aloft.set(f.id, lift); } else if (this.aloft.size) this.aloft.delete(f.id);
    return { x: p.x - p.ty * f.lane, y: ground - lift, ground };
  }

  private tower(b: Battle, t: Tower, alpha: number): void {
    const a = ANIM[t.unit], s = b.statsOf(t), time = b.time + alpha / 30;
    const blades = [t, ...t.echoes].filter((o) => { const k = b.statsOf(o); return k.kind === 'sweep' && !k.everywhere; });
    const whirl = s.kind === 'sweep' && !s.everywhere, turn = whirl ? t.angle + (t.spinning ? ((alpha - 1) * TAU * b.rateOf(t)) / (30 * s.period) : 0) : 0;
    const flip = whirl && t.spinning ? Math.cos(turn) < 0 : t.aimX < -0.12, molt = time - t.moltAt;
    let form = formOf(t.unit, t.branch), pose = 'idle', ox = 0, oy = 0, kx = 1, ky = 1, white = false;
    const sinceFire = time - t.firedAt;
    const breath = this.look.reduced ? 0 : Math.sin(this.now * a.pace + t.id * 1.7);
    oy += breath * a.bob * 0.5; ky += breath * 0.012; kx -= breath * 0.008;
    if (t.windup > 0) {
      const k = easeOut(1 - Math.max(0, t.windup - alpha / 30) / s.windup);
      ox -= t.aimX * 4 * k; oy -= t.aimY * 2 * k; ky -= a.squash * k; kx += a.squash * 0.7 * k;
    } else if (sinceFire >= 0 && sinceFire < a.hold + 0.16) {
      pose = sinceFire < a.hold ? 'impact' : 'idle';
      const k = (1 - sinceFire / (a.hold + 0.16)) ** 2;
      ox += t.aimX * (a.lunge - a.recoil) * k; oy += t.aimY * (a.lunge - a.recoil) * 0.7 * k;
      kx += a.squash * 0.5 * k; ky -= a.squash * 0.6 * k;
    }
    if (molt >= 0 && molt < COMBAT.moltTime) {
      pose = 'idle';
      if (molt < 0.15) { form = formOf(t.unit, null); ox += this.look.reduced ? 0 : Math.sin(molt * 190) * 2; }
      else if (molt < 0.3) { form = formOf(t.unit, null); white = !this.look.reduced; kx = 1 + (molt - 0.15) * 0.8; ky = kx; }
      else { const k = (molt - 0.3) / 0.35; const e = 0.7 + 0.3 * easeOut(k) + Math.sin(k * Math.PI) * 0.12; kx *= e; ky *= e; }
    }
    const size = TOWER_SIZE * (1 + t.level * 0.022), up = heightOf(b, t.x, t.y) ? STEP_UP : 0, x = t.x + ox, y = t.y + TOWER_FOOT + oy - up;
    this.shadow(t.x, t.y + TOWER_FOOT - 2 - up, 29);
    this.put(this.sprite(`${form}_${pose}`, size, { flip, skin: this.look.worn[t.unit] ?? null, white }), x, y, kx, ky);
    if (t.charge > 0.3) {
      const g = this.g, k = t.charge / (s.charge ?? 8);
      g.globalAlpha = 0.9; g.strokeStyle = k > 0.98 ? '#ffffff' : '#7fd8ff'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.arc(t.x, t.y - 8, 34, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.globalAlpha = 1;
    }
    for (const w of blades) {
      const ws = b.statsOf(w), range = b.reach(w, ws) - 14, g = this.g, at0 = w === t ? turn : w.angle + (w.spinning ? ((alpha - 1) * TAU * b.rateOf(w)) / (30 * ws.period) : 0);
      for (let i = 0; i < (ws.arms ?? 1); i++) {
        const at = at0 + (i * TAU) / (ws.arms ?? 1), px = t.x + Math.cos(at) * range, py = t.y - 6 + Math.sin(at) * range;
        if (w.spinning && !this.look.reduced) { g.globalAlpha = 0.35; g.strokeStyle = '#ffd9a0'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(t.x, t.y - 6, range, at - 0.9, at - 0.1); g.stroke(); g.globalAlpha = 1; }
        g.save(); g.translate(w.spinning ? px : t.x + 24, w.spinning ? py : t.y - 26); g.rotate(w.spinning ? this.now * 16 : 0.6); drawBlade(g, this.fx, 17); g.restore();
      }
    }
  }

  private foeBody(f: Foe, p: { x: number; y: number; ground: number }, dt: number, slip: number): void {
    const size = f.part === 'root' ? 72 : foeSize(f), up = p.ground - p.y;
    if (f.under) { drawMound(this.g, p.x, p.ground, size, f.tx, this.now, this.look.reduced); return; }
    const pose = poseOf(f, this.now, this.look.reduced), stride = f.dist / (f.boss ? 11 : size * 0.16);
    // Turning around is a quick squeeze, never a rotation of the painted body.
    const was = this.spin.get(f.id) ?? f.facing, turn = was + Math.sign(f.facing - was) * Math.min(Math.abs(f.facing - was), dt * 12);
    this.spin.set(f.id, turn);
    if (this.spin.size > 400) this.spin.clear();
    const still = this.look.reduced || !pose.walks, hop = still ? 0 : Math.abs(Math.sin(stride)), roll = still ? pose.lean : pose.lean + Math.sin(stride) * (f.type === 'foe_runner' ? 0.07 : 0.045);
    const grow = Math.min(1, f.age * 4 + (f.child ? 0.4 : 0.25)) * (0.55 + 0.45 * slip);
    const hurt = this.flashes.get(f.id) ?? 0;
    this.shadow(p.x, p.ground - 2, size * (up > 12 ? 0.27 : 0.36), up > 12 ? 0.2 : 0.26);
    const g = this.g, s = this.sprite(f.part === 'root' ? 'prop_mangrove_root' : `${f.type}_idle`, size, { flip: turn < 0, white: hurt > 0.05 });
    const kx = Math.max(0.15, Math.abs(turn)) * grow * pose.kx * (1 + (1 - hop) * 0.02), ky = grow * pose.ky * (0.98 + hop * 0.035);
    if (f.meltLeft > 0) { g.globalAlpha = (0.5 + (this.look.reduced ? 0 : 0.2 * Math.sin(this.now * 12))) * Math.min(1, f.meltLeft); g.fillStyle = '#ff7a2a'; g.beginPath(); g.ellipse(p.x, p.ground, size * 0.5, size * 0.2, 0, 0, TAU); g.fill(); g.strokeStyle = '#ffe08a'; g.lineWidth = 3; g.stroke(); }
    g.globalAlpha = pose.alpha * slip;
    if (pose.spin) { g.save(); g.translate(p.x, p.y - size * 0.34); g.rotate(pose.spin); this.put(s, 0, size * 0.34, kx, ky); g.restore(); } else this.put(s, p.x, p.y - hop * (f.boss ? 2.4 : 2), kx, ky, roll);
    g.globalAlpha = 1;
    drawTraits(g, f, p.x, p.y, size, this.now, this.look.reduced);
    drawFoeState(g, this.fx, f, p.x, p.y, size, this.now, this.look.reduced);
  }

  private corpse(c: Corpse): void {
    const k = c.t / c.max, g = this.g;
    g.globalAlpha = 1 - k ** 1.5;
    this.put(this.sprite(`${c.type}_idle`, c.size, { flip: c.facing < 0, white: k < 0.12 }), c.x, c.y + 9 + k * 4 - c.from * (1 - k * k), 1 + k * 0.16, Math.max(0.06, 1 - easeOut(k) * 0.8));
    g.globalAlpha = 1;
  }

  // ---- Shots ----------------------------------------------------------------------------------

  private muzzleOf(b: Battle, q: Projectile): { x: number; y: number } {
    const t = b.tower(q.towerId);
    if (!t) return { x: q.x0, y: q.y0 - 12 };
    const size = TOWER_SIZE * (1 + t.level * 0.022), m = this.assets.muzzle(`${q.form}_impact`, q.tx < q.x0);
    return { x: t.x + m[0] * size, y: t.y + TOWER_FOOT + m[1] * size };
  }

  private shots(b: Battle, alpha: number): void {
    const g = this.g, calm = this.look.reduced, eye = (id: number) => { const f = b.foe(id); if (!f) return null; const p = this.footOf(b, f, alpha); return { x: p.x, y: p.y - foeSize(f) * 0.3 }; };
    for (const q of b.tides) drawTide(g, this.fx, b, q, alpha, calm);
    for (const t of b.towers) for (const o of [t, ...t.echoes]) {
      if (!o.beams.length && o.breathLeft <= 0 && !(o.unit === 'crab_beacon' && o.spinning)) continue;
      const s = b.statsOf(o), m = this.assets.muzzle(`${formOf(t.unit, t.branch)}_impact`, t.aimX < 0), size = TOWER_SIZE * (1 + t.level * 0.022), from = { x: t.x + m[0] * size, y: t.y + TOWER_FOOT + m[1] * size };
      if (o.beams.length) drawBeams(g, b, o, from, eye, this.now, calm);
      if (o.breathLeft > 0) drawBreath(g, this.fx, o, { x: t.x, y: t.y - 6 }, s.cone ?? 60, b.reach(o, s), this.now, calm);
      if (s.kind === 'sweep' && s.everywhere) drawLight(g, t, o.angle + ((alpha - 1) * TAU * b.rateOf(o)) / (30 * s.period), s.arms ?? 1, calm);
    }
    for (const q of b.projectiles) {
      const x = q.px + (q.x - q.px) * alpha, y = q.py + (q.y - q.py) * alpha, m = this.muzzleOf(b, q);
      if (q.kind === 'shell') {
        const k = Math.min(1, Math.max(0, (q.t - (1 - alpha) / 30) / q.dur));
        drawLob(g, this.fx, q, m.x + (q.tx - m.x) * k, m.y + (q.ty - m.y) * k, Math.sin(k * Math.PI) * (30 + Math.hypot(q.tx - q.x0, q.ty - q.y0) * 0.26), q.y0 + (q.ty - q.y0) * k);
        continue;
      }
      // Simulated shots leave from the crab's centre; the drawing slides over from the muzzle in the first steps.
      const gone = Math.hypot(x - q.x0, y - q.y0), k = Math.max(0, 1 - gone / 55), px = x + (m.x - q.x0) * k; let py = y - 11 * (1 - k) + (m.y - q.y0) * k;
      // Fliers are hit where they are, not where their shadow is.
      const up = q.kind === 'bolt' ? this.aloft.get(q.targetId) ?? 0 : 0;
      if (up) { const rest = Math.hypot(q.tx - x, q.ty - y); py -= up * (gone / (gone + rest || 1)); }
      const dir = q.kind === 'pierce' || q.kind === 'boomerang' ? Math.atan2(q.dy, q.dx) : Math.atan2(q.ty - 10 - up - py, q.tx - px);
      drawBolt(g, this.fx, q, px, py, dir, this.now);
    }
    g.globalAlpha = 1;
  }

  // ---- Overheads ------------------------------------------------------------------------------

  private overheads(b: Battle, alpha: number): void {
    const g = this.g;
    for (const f of b.foes) {
      if (f.under) continue;
      const p = this.footOf(b, f, alpha), size = f.part === 'root' ? 72 : foeSize(f), w = f.boss ? 92 : Math.max(26, size * 0.62), top = p.y - size * (f.type === 'boss_frost_matron' ? 0.86 : 0.74);
      if (f.hp < f.maxHp - 0.01 || f.boss || f.part) {
        g.fillStyle = 'rgba(16,24,44,.86)'; g.fillRect(p.x - w / 2 - 1.5, top - 1.5, w + 3, f.boss ? 10 : 7);
        g.fillStyle = f.boss ? '#ff6f5e' : '#f2594b'; g.fillRect(p.x - w / 2, top, w * Math.max(0, f.hp / f.maxHp), f.boss ? 7 : 4);
        if (b.armorOf(f) > 0) { g.fillStyle = '#b9c4dc'; g.fillRect(p.x - w / 2, top + (f.boss ? 7 : 4) - 1, w * (b.armorOf(f) / COMBAT.armorCap), 1.6); }
      }
      const marks: [string, number][] = [];
      if (f.buffLeft > 0) marks.push(['buff', f.buffLeft / (f.boss ? 4 : WARDER.dur)]);
      if (f.breakLeft > 0) marks.push(['break', f.breakLeft / 3]);
      if (f.slowLeft > 0) marks.push(['slow', f.slowLeft / 2]);
      const acid = f.dots.find((d) => d.kind === 'acid');
      if (acid) marks.push(['acid', acid.left / 4]);
      if (f.markLeft > 0) drawMark(g, this.fx, p.x, top - (marks.length ? 26 : 15) - (f.plates > 0 ? 10 : 0), this.now, this.look.reduced);
      marks.forEach(([kind, left], i) => this.mark(kind, p.x + (i - (marks.length - 1) / 2) * 13, top - 8, Math.min(1, left)));
      if (f.plates > 0) drawPlates(g, p.x, top - (marks.length ? 20 : 8), f.plates);
      if (f.type === 'foe_colossus' || f.type === 'foe_hive') drawStock(g, f, p.x, top - (marks.length ? 22 : 9));
      if (f.warn === 1 && f.type === 'foe_warder') { g.strokeStyle = '#8fb8ff'; g.lineWidth = 2.5; g.globalAlpha = 0.5 + Math.sin(this.now * 18) * 0.4; g.beginPath(); g.arc(p.x, p.y - 9, WARDER.radius, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    }
    for (const m of b.minions) {
      if (m.hp >= m.maxHp - 0.5) continue;
      const p = minionAt(m, alpha), w = m.big ? 44 : 24, top = p.y - (m.big ? 46 : 24);
      g.fillStyle = 'rgba(16,24,44,.86)'; g.fillRect(p.x - w / 2 - 1.5, top - 1.5, w + 3, 6);
      g.fillStyle = '#6fe08a'; g.fillRect(p.x - w / 2, top, (w * Math.max(0, m.hp)) / m.maxHp, 3);
    }
    for (const t of b.towers) {
      const n = t.level, y = t.y + TOWER_FOOT + 9;
      if (t.jamLeft > 0) {
        drawJam(g, this.fx, t, (x, by) => this.put(this.sprite('foe_parasite_idle', 34, { flip: true }), x, by), this.now, this.look.reduced);
        g.globalAlpha = 0.75; g.strokeStyle = '#ffb868'; g.lineWidth = 3;
        g.beginPath(); g.arc(t.x, t.y - 6, 30, this.now * 3, this.now * 3 + 3.6); g.stroke(); g.globalAlpha = 1;
        this.mark('jam', t.x, t.y - 48, Math.min(1, t.jamLeft / 3));
      }
      if (t.surgeLeft > 0) { g.globalAlpha = 0.85; g.strokeStyle = '#ffd98a'; g.lineWidth = 3; g.lineCap = 'round'; const a = this.look.reduced ? 0 : this.now * 9; g.beginPath(); g.arc(t.x, t.y - 6, 32, a, a + 1.6); g.moveTo(t.x + Math.cos(a + 3.14) * 32, t.y - 6 + Math.sin(a + 3.14) * 32); g.arc(t.x, t.y - 6, 32, a + 3.14, a + 4.74); g.stroke(); g.globalAlpha = 1; }
      if (t.unit === 'crab_mirror' && !t.echoes.length) drawAlone(g, t.x, t.y - 50);
      if (t.fed > 0) { g.fillStyle = 'rgba(28,12,60,.88)'; g.beginPath(); g.roundRect(t.x - 14, t.y - 54, 28, 13, 6.5); g.fill(); g.fillStyle = '#d7b8ff'; g.font = '800 10px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.fillText(`×${t.fed}`, t.x, t.y - 44); }
      drawStars(g, t.x, y + (n > 0 ? 10 : 0), t.star);
      if (n > 0) {
        const w = n * 7 + 6 + (t.branch ? 12 : 0);
        g.fillStyle = 'rgba(16,24,44,.8)'; g.beginPath(); g.roundRect(t.x - w / 2, y - 4.5, w, 9, 4.5); g.fill();
        let x = t.x - w / 2 + 6.5;
        if (t.branch) { g.fillStyle = BRANCH_COLOR[t.branch]; g.font = '800 9px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.fillText(t.branch.toUpperCase(), x + 2, y + 3.2); x += 12; }
        for (let i = 0; i < n; i++) { g.fillStyle = i >= 3 || (t.branch && i === 2) ? BRANCH_COLOR[t.branch!] : '#ffe9b0'; g.beginPath(); g.arc(x + i * 7, y, 2.5, 0, TAU); g.fill(); }
      }
    }
  }

  /** Small status icon whose rim runs down with the time left. Shapes differ, not only colours. */
  private mark(kind: string, x: number, y: number, left: number): void {
    const g = this.g, c = { slow: '#8fe3ff', break: '#ffb545', buff: '#9fb9ff', acid: '#b9ee3c', jam: '#ffb868' }[kind]!;
    g.fillStyle = 'rgba(16,24,44,.85)'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
    g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 5.6, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.stroke();
    g.fillStyle = c; g.beginPath();
    if (kind === 'slow') { for (const d of [-2.2, 1]) { g.moveTo(x - 2.8, y + d - 0.6); g.lineTo(x, y + d + 2); g.lineTo(x + 2.8, y + d - 0.6); } g.stroke(); return; }
    if (kind === 'acid') { g.moveTo(x, y - 3.4); g.quadraticCurveTo(x + 3.4, y + 1, x, y + 3); g.quadraticCurveTo(x - 3.4, y + 1, x, y - 3.4); g.fill(); return; }
    if (kind === 'jam') { g.arc(x, y, 2.4, 0, 4.4); g.stroke(); return; }
    g.moveTo(x - 2.8, y - 2.8); g.lineTo(x + 2.8, y - 2.8); g.lineTo(x + 2.4, y + 0.8); g.lineTo(x, y + 3.4); g.lineTo(x - 2.4, y + 0.8); g.closePath(); g.fill();
    if (kind === 'break') { g.strokeStyle = '#10182c'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 0.6, y - 3); g.lineTo(x + 0.8, y); g.lineTo(x - 0.6, y + 3.2); g.stroke(); }
  }

  /** Boss warnings sit above every other effect. */
  private bossMarks(b: Battle): void {
    const c = b.boss?.casts[0], g = this.g;
    if (!c) return;
    const r = c.phase.radius ?? 62;
    if (c.stage === 'warn' && c.phase.kind === 'bolt') {
      const k = 1 - c.left / c.phase.telegraph;
      for (const id of c.aims ?? []) {
        const t = b.tower(id);
        if (!t) continue;
        g.globalAlpha = 0.95; g.strokeStyle = '#1b1430'; g.lineWidth = 8; g.beginPath(); g.arc(t.x, t.y - 4, 40 - k * 8, 0, TAU); g.stroke();
        g.strokeStyle = '#cfe0ff'; g.lineWidth = 4; g.beginPath(); g.arc(t.x, t.y - 4, 40 - k * 8, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke();
        if (this.fx.has('fx_storm_cloud')) this.put(this.sprite('fx_storm_cloud', 70), t.x, t.y - 52);
      }
      g.globalAlpha = 1;
      return;
    }
    if (c.stage === 'warn') {
      const k = 1 - c.left / c.phase.telegraph;
      if (c.phase.kind === 'hurl') { const y = c.y - 260 * (1 - k); this.put(this.sprite('prop_rock_volcano', 56 + k * 22), c.x, y + 14, 1, 1, this.look.reduced ? 0 : k * 5); }
      g.globalAlpha = 0.22; g.fillStyle = '#ff5a3c'; g.beginPath(); g.arc(c.x, c.y, r * k, 0, TAU); g.fill();
      g.globalAlpha = 0.95; g.strokeStyle = '#ffdf6b'; g.lineWidth = 4; g.setLineDash([14, 9]); g.lineDashOffset = -this.now * 40; g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ffdf6b'; g.strokeStyle = '#1b1430'; g.lineWidth = 3; g.lineJoin = 'round';
      const y = c.y - 118;
      g.beginPath(); g.moveTo(c.x, y - 15); g.lineTo(c.x + 16, y + 12); g.lineTo(c.x - 16, y + 12); g.closePath(); g.stroke(); g.fill();
      g.fillStyle = '#1b1430'; g.fillRect(c.x - 2, y - 5, 4, 9); g.fillRect(c.x - 2, y + 6, 4, 4);
    } else if (c.phase.kind === 'jam') { g.globalAlpha = 0.5; g.strokeStyle = '#ffb868'; g.lineWidth = 3; g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
  }

  private ghost(b: Battle, o: Ghost): void {
    const g = this.g, c = o.ok ? '#7dffb0' : '#ff7a6b';
    this.rangeCircle(b, o.x, o.y, o.range, c, 0.15);
    const up = heightOf(b, o.x, o.y) ? STEP_UP : 0;
    g.globalAlpha = 0.45; g.fillStyle = c; g.beginPath(); g.ellipse(o.x, o.y, PLACE.footprint, PLACE.footprint, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.85; this.put(this.sprite(`${o.unit}_base_idle`, TOWER_SIZE, { skin: this.look.worn[o.unit] ?? null }), o.x, o.y + TOWER_FOOT - up);
    g.globalAlpha = 1;
    if (!o.ok) { g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round'; const l = (w: number, s: string) => { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(o.x - 12, o.y - 24); g.lineTo(o.x + 12, o.y); g.moveTo(o.x + 12, o.y - 24); g.lineTo(o.x - 12, o.y); g.stroke(); }; l(9, '#2b0d12'); l(5, '#ff6f5e'); }
  }
  private hornAim(o: { x: number; y: number; ok: boolean }): void {
    const g = this.g, c = o.ok ? '#6fe9f5' : '#ff7a6b';
    g.globalAlpha = 0.22; g.fillStyle = c; g.beginPath(); g.arc(o.x, o.y, HORN.radius, 0, TAU); g.fill();
    g.globalAlpha = 0.95; g.strokeStyle = c; g.lineWidth = 4; g.setLineDash([12, 8]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  private debug(b: Battle): void {
    const g = this.g; g.lineWidth = 1; g.globalAlpha = 0.8;
    for (const f of b.foes) { g.strokeStyle = '#f0f'; g.beginPath(); g.arc(f.x, f.y, 3, 0, TAU); g.stroke(); }
    for (const t of b.towers) { g.strokeStyle = '#0ff'; g.beginPath(); g.arc(t.x, t.y, PLACE.footprint, 0, TAU); g.stroke(); }
    for (const r of b.map.props) if (r.blocks) { g.strokeStyle = '#ff0'; g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
  }

  // ---- Simulation events ------------------------------------------------------------------------

  handle(e: BattleEvent): void {
    const f = this.fx, b = this.battle!;
    switch (e.type) {
      case 'place': f.burst(10, e.tower.x, e.tower.y + 10, 80, { color: '#e8cf98', size: 5, life: 0.4, drag: 3 }); f.ring(e.tower.x, e.tower.y + 6, 32, '#fff1c9', 0.35); break;
      case 'upgrade': f.upgradeRing(e.tower.x, e.tower.y, e.tower.branch ? BRANCH_COLOR[e.tower.branch] : '#ffd98a'); break;
      case 'molt': {
        const { x, y } = e.tower;
        f.texture('fx_molt_shell', x, y - 8, 64, 0.32, { delay: 0.15, grow: 0.5, priority: true });
        f.ring(x, y + 4, 34, BRANCH_COLOR[e.tower.branch!], 0.5, { width: 6, delay: 0.15, priority: true });
        f.burst(12, x, y - 8, 170, { tex: 'fx_shell_shard', size: 22, life: 0.5, gravity: 320 });
        f.starBurst(x, y - 12, 30, '#fff3cf');
        break;
      }
      case 'sell': f.burst(8, e.x, e.y, 90, { color: '#e8cf98', size: 5, life: 0.4, drag: 3 }); f.coinGlint(e.x, e.y); f.text(e.x, e.y - 20, `+${e.refund}`, '#ffd34d', 16, 0, 0, 1); break;
      case 'fire': this.onFire(e); break;
      case 'hit': this.onHit(e.foeId, e.x, e.y - 10 - (this.aloft.get(e.foeId) ?? 0), e.amount, e.form, e.primary); break;
      case 'dot': if (this.look.numbers) f.number(e.foeId, e.x, e.y - 30, e.amount, '#c8f45a'); f.particle({ x: e.x + (Math.random() - 0.5) * 16, y: e.y - 8, vy: -26, life: 0.5, size: 5, color: '#a6e22e', alpha: 0.7 }); break;
      case 'splash': this.onSplash(e.x, e.y, e.r, e.form); break;
      case 'chain': {
        const first = e.points[0]!, rest = e.points.slice(1).map(([x, y]) => [x, y - 10] as const), big = e.form.endsWith('_b');
        const m = this.assets.muzzle(`${e.form}_impact`, e.points[1]![0] < first[0]);
        f.lightning([[first[0] + m[0] * TOWER_SIZE, first[1] + TOWER_FOOT + m[1] * TOWER_SIZE], ...rest], '#58a6ff', big ? 5.5 : 3.6, big ? 0.26 : 0.2);
        for (const [x, y] of rest) f.burst(3, x, y, 110, { color: '#cfe8ff', size: 3, life: 0.2, shape: 'spark' });
        break;
      }
      case 'fizzle': f.burst(3, e.x, e.y - 10, 40, { color: '#cfd6e6', size: 3, life: 0.25 }); break;
      case 'spawn': { const p = b.foe(e.foeId); if (p && !p.child) f.ring(p.x + 8, p.y, 26, '#58c8ff', 0.3, { width: 3 }); break; }
      case 'death': {
        const boss = e.foe.startsWith('boss'), size = FOE_SIZE[e.foe];
        const from = this.aloft.get(e.foeId) ?? 0;
        this.corpses.push({ type: e.foe, x: e.x, y: e.y, facing: e.facing, t: 0, max: boss ? 1 : from > 12 ? 0.4 : 0.28, size, from });
        if (this.corpses.length > 40) this.corpses.shift();
        f.burst(boss ? 24 : 5, e.x, e.y - 8, boss ? 220 : 110, { color: '#b24a48', shape: 'shard', size: boss ? 8 : 4, gravity: 320, life: boss ? 0.8 : 0.4 });
        this.aloft.delete(e.foeId); this.spin.delete(e.foeId); this.flashes.delete(e.foeId);
        break;
      }
      case 'split': f.ring(e.x, e.y, 26, e.foe === 'foe_carrier' ? '#ffc2a8' : '#ff9ad0', 0.3); f.burst(6, e.x, e.y - 6, 130, { color: e.foe === 'foe_carrier' ? '#f5c9b4' : '#8c3560', shape: 'shard', size: 6, gravity: 280, life: 0.45 }); break;
      case 'heal': f.ring(e.x, e.y, MEDIC.radius, '#8ef0a0', 0.5, { width: 3 }); f.burst(5, e.x, e.y - 20, 50, { color: '#9df5ad', size: 4, life: 0.5, gravity: -60 }); break;
      case 'warder': if (e.stage === 'on') f.ring(e.x, e.y, WARDER.radius, '#8fb8ff', 0.45, { width: 6, fill: 0.2 }); break;
      case 'leak': { this.nestHurt = 0.5; f.ring(e.x, e.y, 60, '#ff5a3c', 0.5, { width: 7, priority: true }); f.text(e.x, e.y - 66, `−${e.damage}`, '#ff8a78', 22, 0, 0, 1.1); break; }
      case 'horn_cast': f.hornCharge(e.x, e.y, HORN.radius); break;
      case 'horn_hit': f.hornWave(e.x, e.y, HORN.radius); this.shakeLeft = 0.12; break;
      case 'plate': f.burst(4, e.x, e.y - 14, 120, { color: '#f4e2b8', shape: 'shard', size: 4, life: 0.3, gravity: 240 }); f.ring(e.x, e.y - 8, 16, '#fff1c9', 0.18, { width: 3 }); break;
      case 'freeze': f.burst(6, e.x, e.y - 10, 90, { color: '#d9f6ff', shape: 'shard', size: 4, life: 0.35, gravity: 160 }); f.ring(e.x, e.y, 24, '#bdf0ff', 0.25, { width: 4 }); break;
      case 'push': f.burst(5, e.x, e.y + 6, 90, { color: '#e8cf98', size: 4, life: 0.3, drag: 3 }); break;
      case 'sky': f.texture('fx_eclipse_ring', 500, 300, 900, 0.9, { spin: 0.6, priority: true, alpha: 0.55 }); f.ring(500, 300, 560, '#ffc24d', 0.8, { width: 16, priority: true, fill: 0.12 }); this.shakeLeft = 0.2; break;
      case 'combo': f.comboBurst(e.x, e.y - 6, COMBOS[e.id].name, COMBOS[e.id].color); if (e.id === 'steam') for (let i = 0; i < 4; i++) f.particle({ x: e.x + (Math.random() - 0.5) * 50, y: e.y, vy: -24, life: 0.8, size: 26, grow: 22, tex: f.has('fx_steam_puff') ? 'fx_steam_puff' : 'fx_smoke_puff', alpha: 0.5, rot: Math.random() * 6 }); break;
      case 'bubble': f.ring(e.x, e.y, 24, '#bfeaff', 0.3, { width: 3 }); break;
      case 'pop': f.burst(8, e.x, e.y - 14, 150, { color: '#d9f4ff', size: 4, life: 0.35 }); f.ring(e.x, e.y, 34, '#e9fbff', 0.25, { width: 4 }); break;
      case 'mark': f.ring(e.x, e.y, 22, '#ff8a5c', 0.3, { width: 3 }); break;
      case 'trap': f.burst(4, e.x, e.y + 2, 60, { color: '#e8cf98', size: 4, life: 0.3, drag: 3 }); break;
      case 'roll': { const t = b.tower(e.towerId); if (t) f.ring(e.x, e.y, b.reach(t), '#ffd98a', 0.5, { width: 8, priority: true, fill: 0.12 }); break; }
      case 'dash': {
        const len = Math.hypot(e.tx - e.x, e.ty - e.y), a = Math.atan2(e.ty - e.y, e.tx - e.x), heavy = e.form.endsWith('_b');
        f.streak(e.x, e.y - 8, e.tx, e.ty - 8, '#dff4ff', heavy ? 15 : 10, 0.24); f.streak(e.x, e.y - 8, e.tx, e.ty - 8, heavy ? '#ffcf6b' : '#5ec8ff', heavy ? 6 : 4, 0.3);
        if (f.has('fx_slash_dash')) for (let i = 1; i <= (heavy ? 1 : Math.max(1, Math.round(len / 60))); i++) { const k = heavy ? 1 : i / Math.max(1, Math.round(len / 60)); f.texture('fx_slash_dash', e.x + (e.tx - e.x) * k, e.y - 8 + (e.ty - e.y) * k, heavy ? 96 : 62, 0.24, { rot: a, delay: k * 0.05, grow: 0.1 }); }
        break;
      }
      case 'surge': f.ring(e.x, e.y, e.r, '#ffd98a', 0.6, { width: 8, priority: true, fill: 0.12 }); if (f.has('fx_sand_clock')) f.texture('fx_sand_clock', e.x, e.y - 14, 120, 0.7, { spin: 5, priority: true, alpha: 0.9 }); break;
      case 'stasis': f.ring(e.x, e.y, e.r, '#bdf0ff', 0.6, { width: 9, priority: true, fill: 0.2 }); if (f.has('fx_sand_clock')) f.texture('fx_sand_clock', e.x, e.y - 14, 120, 0.7, { spin: -3, priority: true, alpha: 0.9 }); break;
      case 'minion': if (e.stage === 'fall') { f.burst(8, e.x, e.y, 120, { color: '#ffb38a', shape: 'shard', size: e.big ? 8 : 5, gravity: 300, life: 0.4 }); f.texture('fx_smoke_puff', e.x, e.y - 6, e.big ? 60 : 36, 0.4); } else f.ring(e.x, e.y + 4, 18, '#fff1c9', 0.3, { width: 3 }); break;
      case 'devour': {
        const t = b.tower(e.towerId), at = t ? b.hostOf(t) : null;
        f.texture('fx_void_orb', e.x, e.y - 8, 78, 0.45, { spin: -5, priority: true });
        if (at) for (let i = 0; i < 9; i++) { const k = i / 9; f.particle({ x: e.x + (Math.random() - 0.5) * 24, y: e.y - 10, vx: (at.x - e.x) * (1.4 + k), vy: (at.y - 20 - e.y) * (1.4 + k), life: 0.5, size: 7, grow: -8, color: i % 2 ? '#b48bff' : '#3b1a7a' }); }
        break;
      }
      case 'hole': f.ring(e.x, e.y, e.r, '#b48bff', 0.5, { width: 9, priority: true, fill: 0.25 }); this.shakeLeft = 0.1; break;
      case 'flash': f.ring(e.x, e.y - 30, 700, '#fff3c0', 0.6, { width: 20, priority: true, fill: 0.16, from: 0.05 }); break;
      case 'rewind': f.texture('fx_sand_clock', e.x, e.y - 10, 130, 0.8, { spin: -8, priority: true }); f.text(e.x, e.y - 60, 'Quay lại!', '#ffd98a', 18, 0, 0, 1.2); break;
      case 'quell': f.ring(e.x, e.y, 40, '#7fd8ff', 0.4, { width: 6, priority: true }); f.text(e.x, e.y - 60, 'Dập tắt', '#9fe6ff', 16, 0, 0, 1); break;
      case 'ink': if (e.stage === 'on') { f.streak(e.x, e.y - 26, e.tx, e.ty - 14, '#2a1540', 12, 0.25); f.burst(10, e.tx, e.ty - 16, 130, { color: '#2a1540', size: 6, life: 0.45, gravity: 240 }); if (f.has('fx_ink_splat')) f.texture('fx_ink_splat', e.tx, e.ty - 14, 74, 0.35, { rot: Math.random() * 6, priority: true }); } break;
      case 'cling': if (e.stage === 'on') { f.streak(e.x, e.y - 12, e.tx, e.ty - 18, '#ff9ac0', 9, 0.2); f.ring(e.tx, e.ty, 30, '#ff9ac0', 0.3, { width: 5 }); } break;
      case 'ember': if (e.stage === 'on') { f.ring(e.x, e.y + 6, EMBER.radius, '#ff8a34', 0.4, { width: 8, priority: true, fill: 0.25 }); f.burst(12, e.x, e.y, 170, { color: '#ffb347', size: 5, life: 0.45, gravity: 200 }); for (let i = 0; i < 4; i++) f.particle({ x: e.x + (Math.random() - 0.5) * 60, y: e.y, vy: -24, life: 0.8, size: 30, grow: 20, tex: 'fx_smoke_puff', alpha: 0.5, rot: Math.random() * 6 }); } break;
      case 'leap': f.burst(5, e.x, e.y + 8, 100, { color: '#e8cf98', size: 5, life: 0.35, drag: 3 }); f.ring(e.x, e.y + 8, 20, '#fff1c9', 0.25, { width: 3 }); break;
      case 'hatch': f.burst(4, e.x, e.y - 14, 70, { color: '#ffe0a0', size: 4, life: 0.35, gravity: 160 }); break;
      case 'raise': f.ring(e.x, e.y + 8, 34, '#8bea5a', 0.5, { width: 6, fill: 0.25, priority: true }); f.burst(8, e.x, e.y, 90, { color: '#c8ff9c', size: 4, life: 0.6, gravity: -120 }); break;
      case 'shed': f.burst(9, e.x, e.y - 34, 190, { color: '#a49c8c', shape: 'shard', size: 11, gravity: 460, life: 0.7 }); f.texture('fx_smoke_puff', e.x, e.y, 84, 0.5, { priority: true }); f.armorBreak(e.x, e.y - 40); this.shakeLeft = 0.1; break;
      case 'steal': f.text(e.x, e.y - 60, e.amount ? `−${e.amount} xu` : 'Hết xu để cướp', '#ffd34d', 19, 0, 0, 1.4); f.coinGlint(e.x, e.y - 20); break;
      case 'income': { const t = b.tower(e.towerId); if (t) t.firedAt = b.time; f.coinGlint(e.x, e.y - 20); f.text(e.x, e.y - 52, `+${e.amount}`, '#ffd34d', 17, 0, 0, 1.3); break; }
      case 'coins': f.text(e.x, e.y - 40, `+${e.amount}`, '#ffd34d', 13, 0, 0, 0.8); break;
      case 'mend': { const n = b.nests[0]!; f.text(n[0] + 20, n[1] - 56, '+1', '#8ef0a0', 20, 0, 0, 1.3); f.ring(n[0], n[1], 54, '#8ef0a0', 0.5, { width: 5 }); break; }
      case 'wave_clear': { const n = b.nests[0]!; f.coinGlint(n[0] - 10, n[1] - 30); f.text(n[0] - 20, n[1] - 78, `+${e.income}`, '#ffd34d', 18, 0, 0, 1.2); break; }
      case 'boss_warn': this.shakeLeft = 0.12; break;
      case 'vent':
        if (e.stage === 'warn') { f.burst(5, e.x, e.y - 20, 60, { color: '#ffb347', size: 4, life: 0.6, gravity: -90 }); break; }
        f.ring(e.x, e.y, VENT.radius, '#ff7a2a', 0.5, { width: 10, priority: true, fill: 0.35 });
        if (f.has('fx_ember_burst')) f.texture('fx_ember_burst', e.x, e.y - 24, VENT.radius * 2.3, 0.45, { rot: Math.random() * 6, priority: true });
        f.burst(16, e.x, e.y - 24, 250, { color: '#ffb347', size: 6, life: 0.7, gravity: 380 });
        for (let i = 0; i < 4; i++) f.particle({ x: e.x + (Math.random() - 0.5) * 34, y: e.y - 28, vy: -70 - i * 12, life: 0.9, size: 40, grow: 34, tex: 'fx_smoke_puff', alpha: 0.6, rot: Math.random() * 6 });
        this.shakeLeft = 0.12;
        break;
      case 'gate': for (const [x, y] of [[e.x, e.y], [e.tx, e.ty]] as const) { f.ring(x, y - 24, 30, '#c9fffb', 0.3, { width: 4 }); f.burst(4, x, y - 24, 90, { color: '#8ff3ee', size: 4, life: 0.35 }); } break;
      case 'sprout': f.ring(e.x, e.y, 44, '#9be25a', 0.5, { width: 7, priority: true, fill: 0.2 }); f.burst(12, e.x, e.y, 170, { color: '#7a5232', shape: 'shard', size: 7, gravity: 380, life: 0.6 }); break;
      case 'melt': f.ring(e.x, e.y, 70, '#ff9a3c', 0.5, { width: 8, priority: true, fill: 0.2 }); f.armorBreak(e.x, e.y - 60); f.text(e.x, e.y - 128, 'Giáp mềm!', '#ffb868', 18, 0, 0, 1.4); break;
      case 'land': f.ring(e.x, e.y, 90, '#dcecff', 0.45, { width: 9, priority: true, fill: 0.15 }); for (let i = 0; i < 5; i++) f.texture('fx_smoke_puff', e.x + (i - 2) * 26, e.y + 6, 50, 0.5, { delay: i * 0.03 }); this.shakeLeft = 0.14; break;
      case 'tide': this.terrain = null; break;
      case 'boss_phase': f.ring(e.x, e.y, e.phase.radius ?? 70, '#ffdf6b', 0.5, { width: 10, priority: true, fill: 0.2 }); f.burst(14, e.x, e.y, 200, { color: e.phase.kind === 'ward' ? '#d9f6ff' : '#f0c27a', size: 6, life: 0.5, drag: 2 }); this.shakeLeft = 0.12;
        if (e.phase.kind === 'bolt') for (const id of b.boss?.casts[0]?.aims ?? []) { const t = b.tower(id); if (t) { f.lightning([[t.x + 14, t.y - 330], [t.x - 10, t.y - 160], [t.x, t.y - 8]], '#a9c8ff', 7, 0.3); f.starBurst(t.x, t.y - 8, 46, '#e8f2ff'); } }
        if (e.phase.kind === 'hurl') { f.burst(16, e.x, e.y - 6, 240, { color: '#8a6b63', shape: 'shard', size: 9, gravity: 420, life: 0.6 }); for (let i = 0; i < 4; i++) f.texture('fx_smoke_puff', e.x + (Math.random() - 0.5) * 80, e.y, 74, 0.6, { delay: i * 0.05, priority: true }); }
        break;
      case 'boss_death': f.ring(e.x, e.y, 130, '#ffe08a', 0.8, { width: 14, priority: true }); f.starBurst(e.x, e.y - 30, 70, '#fff3cf'); for (let i = 0; i < 6; i++) f.texture('fx_smoke_puff', e.x + (Math.random() - 0.5) * 90, e.y - Math.random() * 60, 70, 0.7, { delay: i * 0.1, priority: true }); this.shakeLeft = 0.12; break;
      default: break;
    }
  }

  private onFire(e: Extract<BattleEvent, { type: 'fire' }>): void {
    const f = this.fx, dir = Math.atan2(e.ty - e.y, e.tx - e.x), unit = e.form.slice(5).split('_')[0]!, b = e.form.endsWith('_b');
    const m = this.assets.muzzle(`${e.form}_impact`, e.tx < e.x), mx = e.x + m[0] * TOWER_SIZE, my = e.y + TOWER_FOOT + m[1] * TOWER_SIZE;
    if (e.kind === 'beam') return;
    if (e.kind === 'cone') f.sweep(e.x, e.y - 4, dir, e.cone, e.range, unit === 'guard' ? 'rgba(130,232,214,.85)' : unit === 'spitter' ? 'rgba(110,205,255,.9)' : 'rgba(255,206,130,.9)', 0.22);
    else if (unit === 'drummer') f.ring(e.x, e.y + 4, e.range, b ? '#ff9a5c' : '#ffd98a', 0.35, { width: 4, from: 0.15 });
    else if (unit === 'urchin') {
      f.ring(e.x, e.y + 4, e.range, '#c9a6f2', 0.22, { width: 4, from: 0.3 });
      if (f.has('fx_spike_burst')) f.texture('fx_spike_burst', e.x, e.y - 4, e.range * 1.9, 0.24, { rot: Math.random() * 6, grow: 0.5 });
      else for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; f.streak(e.x + Math.cos(a) * 20, e.y - 6 + Math.sin(a) * 20, e.x + Math.cos(a) * e.range, e.y - 6 + Math.sin(a) * e.range, '#d8bcff', 3.4, 0.18); }
    } else if (unit === 'lava') f.burst(5, mx, my, 90, { color: '#ff8a34', size: 5, life: 0.35, gravity: 160 }, 1.2, dir);
    else if (unit === 'bubble') f.burst(3, mx, my, 40, { color: '#d9f4ff', size: 5, life: 0.3 }, 1, dir);
    else if (unit === 'spitter') f.burst(2, mx, my, 80, { color: '#bfe9ff', size: 3, life: 0.2 }, 0.7, dir);
    else if (unit === 'hunter') f.streak(mx, my, mx + Math.cos(dir) * 34, my + Math.sin(dir) * 34, '#fff0c2', 4, 0.1);
    else if (unit === 'artillery') {
      f.texture('fx_muzzle_flash', mx + Math.cos(dir) * 16, my + Math.sin(dir) * 8 - 4, b ? 54 : 40, 0.16, { rot: dir, priority: true });
      f.particle({ x: mx, y: my, vx: Math.cos(dir) * 30, vy: -22, life: 0.55, size: b ? 30 : 22, grow: 26, tex: 'fx_smoke_puff', alpha: 0.65, rot: Math.random() * 6 });
    } else if (unit === 'leviathan') { if (e.kind === 'tide') for (const n of this.battle!.nests) { f.ring(n[0], n[1], 70, '#7fd8ff', 0.6, { width: 9, priority: true, fill: 0.2 }); f.burst(12, n[0], n[1], 180, { color: '#d8fbff', size: 5, life: 0.5, gravity: 240 }); } }
    else if (unit === 'storm') f.texture('fx_storm_cloud', e.x, e.y - 52, e.big ? 78 : 58, 0.35, { alpha: 0.9, grow: 0.1 });
    else if (unit === 'eclipse') f.texture('fx_eclipse_ribbon', mx, my, 48, 0.3, { rot: dir, spin: 1 });
    else if (unit === 'sand') f.burst(3, mx, my, 70, { color: '#ffdfa8', size: 3, life: 0.22 }, 0.8, dir);
    else if (unit === 'hexer') f.burst(3, mx, my, 50, { color: '#b9ee3c', size: 4, life: 0.25 }, 1, dir);
  }

  private onHit(foeId: number, x: number, y: number, amount: number, form: string, primary: boolean): void {
    const f = this.fx, foe = this.battle!.foe(foeId), low = this.look.level === 'low';
    // Rays and breath hit six times a second; flashing each time would leave the foe white all along.
    const steady = form.startsWith('crab_prism') || form === 'crab_beacon_b' || form === 'crab_leviathan_b';
    if (amount > 4 && !steady && !this.look.reduced) this.flashes.set(foeId, 0.11);
    if (this.look.numbers && amount >= 1) f.number(foeId, x, y - 18, amount, primary ? '#fff6dc' : '#e7d7b4');
    const unit = form === 'horn' ? 'horn' : form.slice(5).split('_')[0]!, branch = form.slice(-2), rot = Math.random() * 6;
    switch (unit) {
      case 'brawler':
        if (branch === '_b') { f.texture('fx_hit_blunt', x, y, 64, 0.26, { rot, priority: true }); f.burst(5, x, y, 150, { color: '#ffdfa0', shape: 'spark', size: 4, life: 0.22 }); }
        else if (primary) f.texture('fx_hit_slash', x, y, branch === '_a' ? 44 : 40, 0.2, { rot });
        else if (!low) f.burst(3, x, y, 110, { color: '#ffcf86', shape: 'spark', size: 3, life: 0.18 });
        break;
      case 'guard':
        if (branch === '_b') { f.texture('fx_hit_blunt', x, y, 46, 0.22, { rot }); if (foe && this.battle!.armorOf(foe, -1) > 0) f.armorBreak(x, y - 6); }
        else { if (primary) f.texture('fx_hit_blunt', x, y, 34, 0.2, { rot }); f.slowRing(x, y + 10, 18); }
        break;
      case 'hexer': if (primary && !branch.endsWith('a')) { f.texture('fx_acid_splat', x, y, branch === '_b' ? 44 : 34, 0.35, { rot }); f.decal(x, y + 14, 34, { tex: 'fx_acid_splat', max: 1.4, alpha: 0.4 }); } if (branch === '_b' && primary) f.armorBreak(x, y - 6); break;
      case 'frost': if (primary && branch !== '_a') { f.texture('fx_ice_shard', x, y, branch === '_b' ? 46 : 32, 0.24, { rot }); f.burst(4, x, y, 120, { color: '#d9f6ff', shape: 'shard', size: 4, life: 0.3, gravity: 200 }); } if (branch !== '_b') f.slowRing(x, y + 10, 18); break;
      case 'sand': f.burst(branch === '_b' ? 8 : 3, x, y, branch === '_b' ? 190 : 120, { color: '#ffe3ac', shape: 'spark', size: 3.4, life: 0.2 }); if (branch === '_b') f.starBurst(x, y, 18, '#fff3cf'); break;
      case 'storm': if (branch === '_b') { f.starBurst(x, y, 24, '#cfe8ff'); f.ring(x, y + 10, 26, '#58a6ff', 0.25); } break;
      case 'eclipse': if (branch === '_b') { f.texture('fx_eclipse_ring', x, y, 54, 0.32, { spin: 2, priority: true }); } break;
      case 'spitter':
        if (primary && !low) f.burst(3, x, y, 100, { color: '#bfe9ff', size: 3.4, life: 0.24, gravity: 200 });
        if (branch === '_a' && primary && f.has('fx_water_splash')) f.texture('fx_water_splash', x, y, 44, 0.28, { rot });
        break;
      case 'netter': if (primary) f.ring(x, y + 10, 24, '#f3e3bd', 0.3, { width: 3 }); if (branch === '_b') f.burst(4, x, y, 100, { color: '#c8e08a', shape: 'shard', size: 4, life: 0.3 }); break;
      case 'boomer': f.texture('fx_hit_slash', x, y, branch === '_b' ? 48 : 34, 0.18, { rot }); break;
      case 'hunter': f.burst(branch === '_b' ? 7 : 4, x, y, 150, { color: '#ffe3ac', shape: 'spark', size: 3.6, life: 0.2 }); if (branch === '_b') f.starBurst(x, y, 20, '#fff3cf'); break;
      case 'coral': if (primary) f.burst(3, x, y, 100, { color: branch === '_b' ? '#a9f0c4' : '#ffc2cf', shape: 'shard', size: 4, life: 0.25 }); break;
      case 'urchin': if (branch === '_b' || !low) f.burst(branch === '_b' ? 5 : 2, x, y, 120, { color: '#d8bcff', shape: 'shard', size: 4, life: 0.22 }); break;
      case 'horn': f.slowRing(x, y + 10, 20); break;
      case 'mirror': f.texture('fx_hit_slash', x, y, 34, 0.18, { rot }); break;
      case 'brood': f.burst(branch === '_b' ? 5 : 3, x, y, 110, { color: '#ffcf86', shape: 'spark', size: 3.4, life: 0.2 }); break;
      case 'prism': if (!low) f.burst(1, x, y, 90, { color: '#a9ecff', shape: 'spark', size: 3, life: 0.2 }); break;
      case 'hourglass': f.burst(3, x, y, 90, { color: '#f1c777', size: 3.4, life: 0.25 }); break;
      case 'ronin': if (branch === '_b') { f.starBurst(x, y, 40, '#ffe6a0'); f.ring(x, y + 8, 34, '#ffcf6b', 0.3, { width: 6 }); } else f.texture('fx_hit_slash', x, y, 42, 0.2, { rot }); break;
      case 'beacon': if (branch === '_b') { if (!low) f.burst(1, x, y, 90, { color: '#ffe9a8', shape: 'spark', size: 3.4, life: 0.2 }); } else f.ring(x, y + 8, 20, '#ffe9a8', 0.3, { width: 4 }); break;
      case 'leviathan': f.burst(branch === '_b' ? 1 : 6, x, y, 140, { color: '#cdf3ff', size: 4.4, life: 0.35, gravity: 240 }); break;
      case 'abyss': f.ring(x, y + 6, 22, '#9b5cff', 0.28, { width: 5 }); f.burst(4, x, y, 110, { color: '#c9a6ff', shape: 'spark', size: 4, life: 0.25 }); break;
      default: break;
    }
  }

  private onSplash(x: number, y: number, r: number, form: string): void {
    const f = this.fx, unit = form.slice(5).split('_')[0]!, big = form.endsWith('_a');
    switch (unit) {
      case 'artillery':
        f.ring(x, y, r, '#ffd08a', 0.3, { width: 5, fill: 0.25, priority: true });
        f.texture('fx_hit_blunt', x, y - 6, r * 2.1, 0.24, { rot: Math.random() * 6, priority: big });
        f.burst(big ? 8 : 5, x, y - 4, 130, { color: '#6b5646', shape: 'shard', size: 5, gravity: 360, life: 0.45 });
        for (let i = 0; i < (big ? 3 : 2); i++) f.particle({ x: x + (Math.random() - 0.5) * r, y: y - 6, vy: -26, life: 0.6, size: r * 0.75, grow: 22, tex: 'fx_smoke_puff', alpha: 0.55, rot: Math.random() * 6 });
        f.decal(x, y + 2, r * 1.2, { color: '#2b2230', alpha: 0.14, max: 1.8, rot: 0 });
        break;
      case 'hexer':
        f.ring(x, y, r, '#b9ee3c', 0.35, { width: 4, fill: 0.2 });
        f.texture('fx_acid_splat', x, y - 4, r * 1.9, 0.4, { rot: Math.random() * 6, priority: true });
        f.decal(x, y + 4, r * 1.8, { tex: 'fx_acid_mist', max: 2.6, alpha: 0.6 });
        break;
      case 'miner': {
        const heavy = form.endsWith('_b');
        f.ring(x, y, r, '#ffd08a', 0.3, { width: heavy ? 8 : 5, fill: 0.3, priority: true });
        f.texture('fx_hit_blunt', x, y - 6, r * (heavy ? 2.8 : 2.1), 0.26, { rot: Math.random() * 6, priority: true });
        f.burst(heavy ? 12 : 7, x, y - 4, heavy ? 210 : 150, { color: '#8a6b45', shape: 'shard', size: 5, gravity: 380, life: 0.5 });
        for (let i = 0; i < (heavy ? 3 : 1); i++) f.particle({ x: x + (Math.random() - 0.5) * r, y: y - 8, vy: -30, life: 0.6, size: r * 0.9, grow: 24, tex: 'fx_smoke_puff', alpha: 0.5, rot: Math.random() * 6 });
        f.decal(x, y + 2, r * 1.2, { color: '#2b2230', alpha: 0.14, max: 1.8, rot: 0 });
        break;
      }
      case 'lava':
        f.ring(x, y, r, '#ff9a3c', 0.35, { width: 5, fill: 0.3, priority: true });
        if (f.has('fx_ember_burst')) f.texture('fx_ember_burst', x, y - 6, r * 2.4, 0.34, { rot: Math.random() * 6, priority: true });
        f.burst(8, x, y - 4, 140, { color: '#ffb347', size: 5, gravity: 260, life: 0.45 });
        break;
      case 'whirl':
        f.ring(x, y, r, '#8fe3ff', 0.6, { width: 5, fill: 0.2, priority: true });
        if (f.has('fx_whirlpool')) f.texture('fx_whirlpool', x, y, r * 2.2, 0.85, { spin: -7, grow: 0.1, priority: true, under: true });
        f.burst(8, x, y, 120, { color: '#d8fbff', size: 4.5, life: 0.5, gravity: 200 });
        break;
      case 'brood': f.ring(x, y, r, '#ffb38a', 0.35, { width: 5, fill: 0.25, priority: true }); f.texture('fx_hit_blunt', x, y - 6, r * 2, 0.26, { rot: Math.random() * 6 }); break;
      case 'abyss': f.ring(x, y, r, '#9b5cff', 0.35, { width: 5, fill: 0.25 }); f.texture('fx_void_orb', x, y - 6, r * 1.8, 0.3, { rot: Math.random() * 6 }); break;
      case 'netter': f.ring(x, y, r, '#f3e3bd', 0.35, { width: 4, fill: 0.14 }); if (f.has('fx_net_web')) f.texture('fx_net_web', x, y - 4, r * 2.2, 0.35, { rot: Math.random() * 6 }); break;
      case 'frost':
        f.ring(x, y, r, '#bdf0ff', 0.35, { width: 4, fill: 0.22 });
        f.texture('fx_frost_burst', x, y - 4, r * 2, 0.32, { rot: Math.random() * 6, priority: true });
        break;
      default:
        f.ring(x, y, r, big ? '#ffc24d' : '#b98cff', 0.4, { width: 5, fill: 0.25 });
        f.texture('fx_eclipse_ring', x, y - 4, r * 2, 0.4, { spin: 2.5, priority: true });
        f.burst(6, x, y - 4, 120, { color: big ? '#ffd56b' : '#c9a6ff', shape: 'spark', size: 4, life: 0.3 });
    }
  }
}
