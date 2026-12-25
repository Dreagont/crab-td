import type { Sprite } from '../render/assets';
import { Fx, easeOut } from '../render/fx';
import { Terrain, fitView, lookOf, type View } from '../render/terrain';
import type { Path } from '../sim/path';
import { DECOR, artOf, asMap, posesOf, type SiegeArt } from './art';
import { GATES, HZ, MELEE, U, isMythic, ticks, type CrabId } from './data';
import type { Crab, Foe, Match, MatchEvent, Shot } from './sim';
import { regionOf } from './stages';

const TAU = Math.PI * 2;
export interface Picked { kind: 'crab' | 'foe'; id: number }
export type CamMode = 'all' | 'follow' | 'free';
interface Body { y: number; draw: () => void }
interface Corpse { id: string; x: number; y: number; size: number; t: number; max: number; flip: boolean }
/** A picture that swells and fades where something landed. */
interface Puff { id: string; x: number; y: number; size: number; t: number; max: number; rot: number; rise: boolean }
/** Where a crab is shown. The match only knows how far along the road it is; the picture spreads the squad out. */
interface Stand { lane: number; back: number; lat: number; moved: number; x: number; y: number; face: number }
interface Prop { id: string; x: number; y: number; size: number; flip: boolean }

const LANES = 3, LANE_GAP = 35;
/** Lanes in the order a fresh crab tries them: fighters in the middle, the rest on the outside. */
const INNER = [1, 0, 2], OUTER = [0, 2, 1];
const MAGIC_COLOR: Partial<Record<CrabId, string>> = { Thunder: '#9fd0ff', Magma: '#ffb070', Frost: '#c4efff', Toxic: '#c6f08a', Dragon: '#ffb070', Phoenix: '#ffc27a', Galaxy: '#c9a6ff', AbyssalEmperor: '#c9a6ff', Chronos: '#ffe08a' };
/** Damage numbers on screen at once, and how long hits on one target are added up first. */
const MAX_NUMBERS = 6, GATHER = 0.4;

/** Draws a match and never changes it. */
export class SiegeView {
  readonly fx: Fx;
  calm = false;
  effects = true;
  /** How fast the match runs: at speed the small effects are left out. */
  speed = 1;
  /** Lab overlays. */
  debug = { path: false, targets: false, hp: false };
  mode: CamMode = 'all';
  private readonly g: CanvasRenderingContext2D;
  /** The whole field, as it fits the window. */
  private base: View = { scale: 1, x: 0, y: 0, w: 1, h: 1, seenW: 1, seenH: 1 };
  private cam = { x: 500, y: 300, z: 1 };
  private terrain: Terrain | null = null;
  private corpses: Corpse[] = [];
  private puffs: Puff[] = [];
  private props: Prop[] = [];
  private readonly stands = new Map<number, Stand>();
  private readonly sums = new Map<string, { x: number; y: number; n: number; t: number; color: string }>();
  private shown: number[] = [];
  private readonly flying = new Map<number, Shot>();
  private readonly blinks = new Map<string, number>();
  private now = 0;
  private shake = 0;
  private top = 0;
  private dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement, private readonly art: SiegeArt, private m: Match) {
    this.g = canvas.getContext('2d')!;
    // The effects draw from the tower defense pack; pictures of our own go through the puffs.
    this.fx = new Fx(art.td);
  }
  setMatch(m: Match): void {
    const same = this.m.stage.id === m.stage.id && !!this.terrain;
    this.m = m; this.corpses = []; this.puffs = []; this.stands.clear(); this.sums.clear(); this.blinks.clear(); this.shown = []; this.flying.clear(); this.fx.clear(); this.shake = 0;
    this.props = this.dress();
    if (!same && this.base.w > 1) this.paintGround();
    this.aim(true);
  }

  resize(cssW: number, cssH: number, top: number): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    this.canvas.style.width = `${cssW}px`; this.canvas.style.height = `${cssH}px`;
    if (this.terrain && w === this.base.w && h === this.base.h && top === this.top) return;
    this.top = top; this.dpr = dpr;
    this.canvas.width = w; this.canvas.height = h;
    this.base = fitView(w, h, { top: Math.round(top * dpr), right: 0, bottom: 0, left: 0 });
    this.art.trim();
    this.paintGround();
    this.aim(true);
  }

  // ---- Camera ------------------------------------------------------------------------------------

  /** The whole field is too small to read here, so the view should follow the squad. */
  get tight(): boolean { return this.base.scale / this.dpr < 0.7; }
  private get near(): number { return Math.min(this.base.scale * 3, Math.max(this.base.scale * 1.35, 0.92 * this.dpr)); }
  private clamp(): void {
    const b = this.base, c = this.cam;
    c.z = Math.max(b.scale, Math.min(b.scale * 3, c.z));
    const hw = b.w / c.z / 2, hh = b.h / c.z / 2, W = b.w / b.scale, H = b.h / b.scale;
    c.x = Math.max(b.x + hw, Math.min(b.x + W - hw, c.x)); c.y = Math.max(b.y + hh, Math.min(b.y + H - hh, c.y));
  }
  private aim(now: boolean, dt = 0): void {
    if (this.mode === 'free') { this.clamp(); return; }
    const b = this.base, c = this.cam;
    let x = b.x + b.w / b.scale / 2, y = b.y + b.h / b.scale / 2, z = b.scale;
    if (this.mode === 'follow') {
      const m = this.m, front = m.front(), d = front ? front.d : m.spawnAt, ahead = m.path.at(Math.min(m.gateFace(), d + 60));
      z = this.near; x = ahead.x + 20; y = ahead.y - this.top * this.dpr / z / 2 - 6;
    }
    const k = now ? 1 : 1 - Math.exp(-dt * 3.2);
    c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.z += (z - c.z) * k;
    this.clamp();
  }
  look(mode: CamMode): void { this.mode = mode; if (this.calm) this.aim(true); }
  pan(dx: number, dy: number): void { const k = this.dpr / this.cam.z; this.mode = 'free'; this.cam.x -= dx * k; this.cam.y -= dy * k; this.clamp(); }
  /** Zooms around a point of the canvas, so what is under the finger stays there. */
  zoom(factor: number, cssX: number, cssY: number): void {
    const before = this.toField(cssX, cssY); this.mode = 'free'; this.cam.z *= factor; this.clamp();
    const after = this.toField(cssX, cssY); this.cam.x += before.x - after.x; this.cam.y += before.y - after.y; this.clamp();
  }
  private get left(): number { return this.cam.x - this.base.w / this.cam.z / 2; }
  private get high(): number { return this.cam.y - this.base.h / this.cam.z / 2; }
  toField(cssX: number, cssY: number): { x: number; y: number } { const k = this.dpr / this.cam.z; return { x: cssX * k + this.left, y: cssY * k + this.high }; }
  toScreen(x: number, y: number): { x: number; y: number } { const k = this.cam.z / this.dpr; return { x: (x - this.left) * k, y: (y - this.high) * k }; }

  // ---- Ground ------------------------------------------------------------------------------------------

  paintGround(): void {
    const b = this.base, k = Math.max(1, Math.min(2, 3000 / b.w, 2600 / b.h)), v: View = { scale: b.scale * k, x: b.x, y: b.y, w: Math.round(b.w * k), h: Math.round(b.h * k), seenW: b.seenW * k, seenH: b.seenH * k };
    this.terrain = new Terrain(asMap(this.m.stage), [this.m.path], this.art.ground(this.m.stage), v);
    const zone = this.m.field.zones.find((z) => z.gate === 'B');
    if (zone) this.bridge(this.terrain.canvas.getContext('2d')!, zone.at - 6 * U);
  }
  /** A tidal pool under the road, with planks across it, turned to however the road runs there. */
  private bridge(g: CanvasRenderingContext2D, d: number): void {
    const p = this.m.path.at(d), a = Math.atan2(p.ty, p.tx), look = lookOf(regionOf(this.m.stage).look);
    /** As long as it can be without flooding another bend of the road. */
    const long = (side: number) => { for (let n = 60; n <= 150; n += 10) { const x = p.x - p.ty * n * side, y = p.y + p.tx * n * side; if (this.m.path.nearest(x, y).distance < Math.min(n - 1, 64) || y < 60 || y > 590) return n - 34; } return 150; };
    const up = long(-1), down = long(1), half = 46;
    const pool = (grow: number) => { g.beginPath(); g.moveTo(-half - grow, 0); g.bezierCurveTo(-half - grow - 8, -up * 0.6, -half * 0.6 - grow, -up - grow, 0, -up - grow); g.bezierCurveTo(half * 0.8 + grow, -up - grow, half + grow + 10, -up * 0.5, half + grow, 0); g.bezierCurveTo(half + grow + 8, down * 0.6, half * 0.6 + grow, down + grow, 0, down + grow); g.bezierCurveTo(-half * 0.8 - grow, down + grow, -half - grow - 10, down * 0.5, -half - grow, 0); g.closePath(); };
    g.save(); g.translate(p.x, p.y); g.rotate(a);
    g.fillStyle = look.edge; g.globalAlpha = 0.45; pool(11); g.fill(); g.globalAlpha = 1;
    g.fillStyle = look.rim; pool(7); g.fill(); g.fillStyle = '#2a8f92'; pool(0); g.fill();
    g.save(); pool(0); g.clip(); g.fillStyle = '#37b3ab'; g.beginPath(); g.ellipse(0, -up * 0.35, half * 0.72, up * 0.5, 0, 0, TAU); g.ellipse(0, down * 0.45, half * 0.7, down * 0.42, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(217,255,244,.55)'; g.lineWidth = 2.5; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const y = -up + ((up + down) * (i + 0.5)) / 9, x = Math.sin(i * 2.4) * half * 0.5; g.beginPath(); g.moveTo(x - 9, y); g.quadraticCurveTo(x, y - 5, x + 9, y); g.stroke(); }
    g.restore();
    const L = half + 15, H = 25;
    g.fillStyle = 'rgba(20,26,46,.32)'; g.fillRect(-L, H - 2, L * 2, 9);
    for (let x = -L, i = 0; x < L; x += 9, i++) { g.fillStyle = i % 2 ? '#a97b4d' : '#b98a59'; g.fillRect(x, -H, 8, H * 2); }
    for (const y of [-H - 3, H - 3]) { g.fillStyle = '#5f4228'; g.fillRect(-L - 3, y, L * 2 + 6, 6); for (const x of [-L, -4, L - 8]) { g.fillStyle = '#8a6238'; g.fillRect(x, y - 7, 8, 15); } }
    g.restore();
  }
  /** Props on open ground, the same for everyone who plays this stage. */
  private dress(): Prop[] {
    const { path, stage, foes, field } = this.m, set = DECOR[stage.region], out: Prop[] = [];
    let seed = stage.id * 7919;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const huts = field.zones[0]!, bridge = field.zones.find((z) => z.gate === 'B'), pool = bridge && path.at(bridge.at - 6 * U);
    for (let i = 0; i < 260 && out.length < 9; i++) {
      const village = out.length < 2, at = path.at(huts.at), x = village ? at.x + (rnd() - 0.5) * 260 : 50 + rnd() * 900, y = village ? at.y + (rnd() - 0.5) * 260 : 100 + rnd() * 460, id = village ? (out.length ? 'prop_crate_stack' : 'prop_hut') : set[out.length % set.length]!, size = village ? (out.length ? 58 : 84) : 56 + rnd() * 26;
      if (x < 40 || x > 960 || y < 90 || y > 570 || path.nearest(x, y).distance < 58 + size * 0.38 || (pool && Math.hypot(pool.x - x, pool.y - y) < 185) || foes.some((f) => Math.hypot(f.x - x, f.y - y) < 60 + size * 0.5) || out.some((p) => Math.hypot(p.x - x, p.y - y) < 105)) continue;
      out.push({ id, x, y, size, flip: rnd() > 0.5 });
    }
    return out;
  }

  /** What a tap at this point means. Reach is generous, since fingers are. */
  pick(x: number, y: number): Picked | null {
    const finger = Math.max(0, (22 * this.dpr) / this.cam.z - 26);
    let best: Picked | null = null, near = Infinity;
    const offer = (p: Picked, dx: number, dy: number, r: number) => { const d = Math.hypot(dx, dy); if (d < r + finger && d < near) { near = d; best = p; } };
    for (const c of this.m.crabs) { const s = this.stands.get(c.id); if (s) offer({ kind: 'crab', id: c.id }, x - s.x, y - (s.y - c.def.size * 0.2), c.def.size * 0.42); }
    for (const f of this.m.foes) if (f.zone >= this.m.zone) offer({ kind: 'foe', id: f.id }, x - f.x, y - (f.y - f.def.size * 0.25), Math.max(18, f.def.size * 0.36));
    return best;
  }

  // ---- What just happened -------------------------------------------------------------------------------

  private puff(id: string, x: number, y: number, size: number, max: number, o: { rot?: number; rise?: boolean } = {}): void { if (this.art.has(id) && this.puffs.length < 8) this.puffs.push({ id, x, y, size, t: 0, max, rot: o.rot ?? 0, rise: !!o.rise }); }
  /** Adds hits on one target up, so a swarm does not turn into noise. */
  private count(key: string, x: number, y: number, n: number, color: string): void { const old = this.sums.get(key); if (old) { old.n += n; old.x = x; old.y = y; } else this.sums.set(key, { x, y, n, t: 0, color }); }
  private at(c: Crab): { x: number; y: number } { return this.stands.get(c.id) ?? c; }

  take(events: readonly MatchEvent[]): void {
    const fx = this.fx, rich = this.effects && !this.calm && this.speed <= 2, some = this.effects && this.speed <= 5;
    for (const e of events) switch (e.type) {
      case 'spawn': {
        const p = this.m.path.at(e.crab.d);
        if (isMythic(e.crab.kind)) { fx.starBurst(p.x, p.y - 20, 80); fx.ring(p.x, p.y, 90, '#ffe08a', 0.8, { priority: true }); } else if (some) fx.burst(4, p.x, p.y + 6, 60, { color: '#f3dca6', size: 4, life: 0.3 });
        break;
      }
      case 'strike': {
        const f = e.foe, s = f.def.size;
        if (e.blocked) { if (some) fx.ring(f.x, f.y - s * 0.2, s * 0.4, '#8fd8ff', 0.25, { width: 3 }); break; }
        if (rich && e.crab && e.crab.def.range <= MELEE) fx.burst(2, f.x - s * 0.18, f.y - s * 0.25, 90, { color: f.def.cls === 'building' || f.def.cls === 'tower' ? '#d8cfc0' : '#ffd98a', size: 4, life: 0.25, shape: 'spark' });
        this.count(`f${f.id}`, f.x, f.y - s * 0.62, e.amount, (e.crab && MAGIC_COLOR[e.crab.kind]) ?? '#fff6dc');
        break;
      }
      case 'swing': if (e.crab.def.range > MELEE && some) this.volley(e.crab, e.foe); break;
      case 'chain': { const from = this.m.crabs.find((c) => c.id === e.from), p = from && this.at(from), pts = [...e.points]; if (p) pts[0] = [p.x, p.y - 30]; fx.lightning(pts, '#8fb8ff', 5); break; }
      case 'boom': {
        const color = e.by === 'galaxy' ? '#a77bff' : e.by === 'slam' ? '#ff7a5e' : e.by === 'quake' ? '#7fe9e0' : '#ffb545';
        fx.ring(e.x, e.y, e.r, color, 0.45, { priority: true, fill: 0.35, width: 7 });
        if (some) fx.burst(e.by === 'slam' ? 22 : 12, e.x, e.y, 170, { color: e.by === 'galaxy' ? '#d6c2ff' : '#e8c58a', size: 7, life: 0.5, gravity: 120 });
        if (e.by === 'slam' || e.by === 'quake') this.puff('fx_slam_shock', e.x, e.y, e.r * 2.3, 0.6); else if (e.by === 'galaxy') this.puff('fx_void_orb', e.x, e.y - 10, 84, 0.55); else this.puff('fx_cannon_blast', e.x, e.y - 8, e.by === 'barrel' ? 116 : e.by === 'bomb' ? 80 : 92, 0.4);
        if (e.by !== 'galaxy' && some) fx.decal(e.x, e.y, e.r * 1.3, { alpha: 0.35, max: 3 });
        if (e.by !== 'galaxy') this.shake = Math.max(this.shake, e.by === 'slam' || e.by === 'barrel' ? 0.32 : 0.14);
        break;
      }
      case 'fx': {
        const from = e.from && this.at(e.from);
        if (e.id === 'mud') this.puff('fx_mud_splat', e.x, e.y + 6, 44, 0.6);
        else if (e.id === 'flame' && from) this.puff('fx_flame_breath', (from.x + e.x) / 2, (from.y + e.y) / 2 - 16, Math.max(70, Math.hypot(e.x - from.x, e.y - from.y) * 1.15), 0.45, { rot: Math.atan2(e.y - from.y, e.x - from.x) });
        else if (e.id === 'tentacle') this.puff('fx_tentacle', e.x, e.y - 14, 62, 0.95, { rise: true });
        else if (e.id === 'shadow') { this.puff('fx_shadow_claw', e.x - 22, e.y - 26, 62, 0.45, { rot: 0.2 }); this.puff('fx_shadow_claw', e.x + 20, e.y - 14, 62, 0.45, { rot: -0.3 }); }
        else if (some) this.puff(e.id === 'frost' ? 'fx_frost_burst' : 'fx_slash_dash', e.x, e.y - 14, e.id === 'frost' ? 66 : 70, 0.4);
        break;
      }
      case 'cast': {
        const p = this.at(e.crab);
        if (e.name === 'taunt') { fx.ring(p.x, p.y - 12, 58, '#ff9c7a', 0.5, { priority: true }); fx.text(p.x, p.y - 46, 'Khiêu khích!', '#ffd0a0', 14, 0, 0, 1); }
        else if (e.name === 'dome') fx.ring(p.x, p.y - 10, 16 * U, '#ffe9a6', 0.5, { priority: true, fill: 0.14 });
        else if (e.name === 'wave') { this.puff('fx_tidal_wave', p.x + 20, p.y - 22, 130, 0.9); fx.ring(p.x, p.y, 12 * U, '#8fd8ff', 0.7, { priority: true, fill: 0.2 }); }
        else { this.puff('fx_sand_clock', p.x, p.y - 54, 46, 0.8); fx.ring(p.x, p.y, 18 * U, '#ffe08a', 0.7, { priority: true, fill: 0.12 }); }
        break;
      }
      case 'heal': { const p = this.at(e.crab); this.count(`h${e.crab.id}`, p.x, p.y - 34, e.amount, '#8ef0a0'); if (rich) fx.burst(3, p.x, p.y - 8, 40, { color: '#8ef0a0', size: 4, life: 0.5, gravity: -60 }); break; }
      case 'mend': this.count(`h${e.foe.id}`, e.foe.x, e.foe.y - e.foe.def.size * 0.7, e.amount, '#ff9fb0'); fx.streak(e.from.x, e.from.y - 24, e.foe.x, e.foe.y - 24, '#ff9fb0', 4, 0.3); break;
      case 'saved': if (some) { const p = this.at(e.crab); if (e.how === 'dodge') fx.text(p.x, p.y - 34, 'Né!', '#fff3b8', 14); else fx.ring(p.x, p.y - 12, 26, '#8fd8ff', 0.3, { width: 5, priority: true }); } break;
      case 'crab_down': {
        const s = this.stands.get(e.crab.id), p = s ?? e.crab;
        if (e.how === 'dead') this.corpses.push({ id: `${e.crab.def.art}_idle`, x: p.x, y: p.y, size: e.crab.def.size, t: 0, max: 0.35, flip: !!s && s.face < 0 });
        if (e.how !== 'egg') this.stands.delete(e.crab.id);
        break;
      }
      case 'revive': { const p = this.at(e.crab); fx.starBurst(p.x, p.y - 16, 50, '#ffb545'); fx.ring(p.x, p.y, 44, '#ffb545', 0.5, { priority: true }); break; }
      case 'foe_down': {
        const f = e.foe, d = f.def, hard = d.cls === 'building' || d.cls === 'tower';
        if (e.bounty >= 10) fx.text(f.x, f.y - d.size * 0.5, `+${e.bounty}`, '#ffe08a', 15, 0, 0, 0.9);
        if (some) fx.burst(hard ? 18 : 6, f.x, f.y - 12, hard ? 180 : 90, { color: hard ? '#c9c3b8' : '#e8d3b0', size: hard ? 9 : 5, life: 0.7, gravity: 320, shape: 'shard' });
        if (hard || d.cls === 'boss') this.shake = Math.max(this.shake, 0.22);
        if (!hard) this.corpses.push({ id: posesOf(f.kind, d.art)[0]!, x: f.x, y: f.y, size: d.size, t: 0, max: 0.45, flip: false });
        break;
      }
      case 'ward': fx.ring(e.foe.x, e.foe.y - 26, 74, e.kind === 'broken' ? '#ffd98a' : '#8fd8ff', 0.5, { priority: true }); if (e.kind === 'broken') fx.text(e.foe.x, e.foe.y - e.foe.def.size * 0.8, 'Vỡ khiên!', '#ffe08a', 17, 0, 0, 1); break;
      case 'phase': fx.ring(e.foe.x, e.foe.y - 20, 130, '#ff7a5e', 0.9, { priority: true }); this.shake = 0.3; break;
      case 'call': fx.ring(e.foe.x, e.foe.y, 60, '#ff9c7a', 0.5); break;
      case 'combo': if (some) this.tag(e.x, e.y - 58, e.id === 'conduct' ? '#9fd0ff' : e.id === 'breach' ? '#c6f08a' : '#8ef0a0'); break;
      case 'captured': { const z = this.m.field.zones[e.zone]!, p = this.m.path.at(z.at); fx.starBurst(p.x, p.y - 20, 90); fx.ring(p.x, p.y, 120, '#ffe08a', 0.8, { priority: true }); break; }
      case 'exposed': fx.ring(e.foe.x, e.foe.y - 20, 110, '#ff9c7a', 0.9, { priority: true }); break;
      case 'skill': for (const c of this.m.active()) { const p = this.at(c); fx.ring(p.x, p.y, 24, e.id === 'shield' ? '#8fd8ff' : '#ff7a5e', 0.5); } break;
      case 'pushed': if (this.effects) for (let i = 0; i < 9; i++) { const p = this.m.path.at(this.m.spawnAt + i * 26); fx.streak(p.x + 40, p.y - 24 + (i % 3) * 18, p.x - 50, p.y - 24 + (i % 3) * 18, '#e8f7ff', 4, 0.4); } break;
      default:
    }
  }
  /** A small spark that says a pair of crabs worked together. */
  private tag(x: number, y: number, color: string): void { this.fx.impact(x, y, 0.8, (g, k) => { g.globalAlpha = 1 - k * k; g.fillStyle = color; g.strokeStyle = '#141a2e'; g.lineWidth = 2; const r = 8 + Math.sin(Math.min(1, k * 4) * Math.PI) * 4, yy = y - k * 12; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, yy + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1; }, { priority: true }); }

  /** The shot of a crab that fights from afar. */
  private volley(c: Crab, f: Foe): void {
    const p = this.at(c), x0 = p.x + 10, y0 = p.y - c.def.size * 0.3, x1 = f.x, y1 = f.y - f.def.size * 0.25, color = MAGIC_COLOR[c.kind] ?? '#ffe9b0';
    if (c.kind === 'Thunder' || c.kind === 'Dragon') return;
    if (c.kind === 'Mecha') { const a = Math.atan2(y1 - y0, x1 - x0); this.fx.impact(x0, y0, 0.22, (g, k) => { const s = this.sprite('fx_siege_shell', 46); this.put(s, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 1, 1, a); void g; }, { priority: true }); return; }
    this.fx.impact(x0, y0, 0.16, (g, k) => { g.fillStyle = color; g.strokeStyle = '#141a2e'; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 10, c.def.stars > 4 ? 7 : 4.5, 0, TAU); g.fill(); g.stroke(); });
  }

  // ---- One frame ----------------------------------------------------------------------------------------------

  draw(alpha: number, dt: number, picked: Picked | null, real = dt): void {
    const g = this.g, b = this.base, m = this.m;
    this.now += dt; this.fx.reduced = this.calm; this.fx.level = this.effects && this.speed <= 2 ? 'medium' : 'low'; this.fx.step(dt);
    this.shake = Math.max(0, this.shake - real);
    this.aim(false, real);
    this.arrange(alpha, dt);
    this.lands();
    this.numbers(dt);
    const jolt = this.calm || !this.effects ? 0 : Math.sin(this.now * 70) * this.shake * 8, z = this.cam.z, x0 = this.left + jolt, y0 = this.high;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.terrain) {
      const at = { x: (b.x - x0) * z, y: (b.y - y0) * z, w: (b.w / b.scale) * z, h: (b.h / b.scale) * z };
      if (jolt) { g.fillStyle = lookOf(regionOf(m.stage).look).ground; g.fillRect(0, 0, b.w, b.h); }
      g.drawImage(this.terrain.canvas, at.x, at.y, at.w, at.h);
      if (!this.calm && this.effects) this.terrain.drawWater(g, this.now, 10, at);
    }
    g.setTransform(z, 0, 0, z, -x0 * z, -y0 * z);
    this.ground(alpha, picked);
    this.fx.drawUnder(g);
    const list: Body[] = [];
    for (const d of this.props) list.push({ y: d.y, draw: () => { this.shadow(d.x, d.y, d.size * 0.36, 0.2); this.put(this.sprite(d.id, d.size, d.flip), d.x, d.y + 3); } });
    for (const r of m.ruins) { const id = `${artOf(r, m.stage)}_broken`; if (this.art.has(id)) list.push({ y: r.y - 6, draw: () => { g.globalAlpha = 0.92; this.put(this.sprite(id, r.size), r.x, r.y + (r.big ? 20 : 12)); g.globalAlpha = 1; } }); }
    m.field.zones.forEach((zone, i) => { if (i === m.field.zones.length - 1) return; const p = m.path.at(zone.at), mine = i < m.zone; list.push({ y: p.y - 30, draw: () => this.put(this.sprite(mine ? 'prop_flag_crab' : 'prop_flag_shell', 66), p.x + 8, p.y - 28) }); });
    for (const c of m.crabs) list.push({ y: this.at(c).y, draw: () => this.crab(c, alpha, picked) });
    for (const f of m.foes) list.push({ y: f.y + (f.kind === 'castle_core' ? -34 : f.def.cls === 'building' ? 6 : 0), draw: () => this.foe(f, alpha) });
    for (const c of this.corpses) { c.t += dt; list.push({ y: c.y, draw: () => { const k = Math.min(1, c.t / c.max); g.globalAlpha = 1 - k; this.put(this.sprite(c.id, c.size, c.flip, k < 0.2), c.x, c.y + 8, 1 + k * 0.2, Math.max(0.08, 1 - easeOut(k) * 0.8)); g.globalAlpha = 1; } }); }
    this.corpses = this.corpses.filter((c) => c.t < c.max);
    list.sort((p, q) => p.y - q.y);
    for (const o of list) o.draw();
    this.air(alpha);
    for (const p of this.puffs) {
      p.t += dt;
      const k = Math.min(1, p.t / p.max), s = p.rise ? 1 : 0.6 + 0.45 * easeOut(k), ky = p.rise ? Math.min(1, Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.4) : s;
      g.globalAlpha = p.rise ? 1 : 1 - k * k; if (ky > 0.02) this.put(this.sprite(p.id, p.size), p.x, p.rise ? p.y + (1 - ky) * p.size * 0.4 : p.y, s, ky, p.rot); g.globalAlpha = 1;
    }
    this.puffs = this.puffs.filter((p) => p.t < p.max);
    this.fx.drawOver(g);
    this.sky();
    for (const f of m.foes) this.bar(f, picked);
    this.fx.drawTexts(g);
    this.offscreen();
    if (this.debug.path || this.debug.targets) this.inspect();
  }

  /** Sizes are drawn in a few steps, so a moving zoom does not cut every sprite anew on every frame. */
  private get step(): number { const b = this.base.scale; return b * ([1, 1.35, 1.8, 2.4].find((k) => b * k >= this.cam.z * 0.98) ?? 3); }
  private sprite(id: string, size: number, flip = false, white = false): Sprite { return this.art.sprite(id, size * this.step, { flip, white }); }
  private put(s: Sprite, x: number, y: number, kx = 1, ky = 1, rot = 0): void {
    const g = this.g, k = 1 / this.step;
    if (rot || kx !== 1 || ky !== 1) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(k * kx, k * ky); g.drawImage(s.image, -s.px, -s.py); g.restore(); } else g.drawImage(s.image, x - s.px * k, y - s.py * k, s.w * k, s.h * k);
  }
  /** A hit blinks once and then rests, so something under constant fire keeps its face. */
  private flash(key: string, hurt: boolean): boolean {
    if (!hurt || !this.effects || this.calm) return false;
    const at = this.blinks.get(key) ?? -9;
    if (this.now - at > 0.7) { this.blinks.set(key, this.now); return true; }
    return this.now - at < 0.07;
  }
  /** The same picture in white, laid thinly over the real one. */
  private glow(id: string, size: number, flip: boolean, x: number, y: number, kx = 1, ky = 1, rot = 0): void { this.g.globalAlpha = 0.6; this.put(this.sprite(id, size, flip, true), x, y, kx, ky, rot); this.g.globalAlpha = 1; }
  private shadow(x: number, y: number, rx: number, alpha = 0.24): void { const g = this.g; g.globalAlpha *= alpha; g.fillStyle = '#10182c'; g.beginPath(); g.ellipse(x, y, rx, rx * 0.36, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }

  /**
   * Spreads the squad over three lanes and as many rows as it needs. A crab keeps its lane for life unless it is
   * stuck far behind while another lane is free, so nobody hops about. Reach and hits never look at this.
   */
  private arrange(alpha: number, dt: number): void {
    const m = this.m, last = new Array<number>(LANES).fill(Infinity), ease = 1 - Math.exp(-dt * 7), rank = (c: Crab) => (c.def.role === 'tank' ? 0 : c.def.range <= MELEE ? 1 : 2);
    const place = (c: Crab) => c.pd + (c.d - c.pd) * alpha;
    for (const c of [...m.crabs].sort((a, b) => Math.round((place(b) - place(a)) / 6) || rank(a) - rank(b) || a.id - b.id)) {
      const foe = c.target ? m.foes.find((f) => f.id === c.target) : undefined;
      // Never inside what it is fighting: big sprites stand a little further back than the rules say.
      const wall = foe && !foe.side ? foe.d - foe.def.size * 0.34 - c.def.size * 0.3 : Infinity, d = Math.min(place(c), wall), gap = 17 + c.def.size * 0.36, room = (lane: number) => Math.min(d, last[lane]! - gap);
      let s = this.stands.get(c.id);
      if (!s) {
        const order = c.def.range <= MELEE ? INNER : OUTER, lane = [...order].sort((a, b) => room(b) - room(a))[0]!;
        s = { lane, back: place(c) - room(lane), lat: (lane - 1) * LANE_GAP, moved: this.now, x: 0, y: 0, face: 1 };
        this.stands.set(c.id, s);
      } else if (this.now - s.moved > 1.1) {
        const better = [0, 1, 2].sort((a, b) => room(b) - room(a))[0]!;
        if (room(better) - room(s.lane) > gap * 0.8) { s.lane = better; s.moved = this.now; }
      }
      const want = room(s.lane);
      last[s.lane] = want;
      let lat = (s.lane - 1) * LANE_GAP;
      // Claws step off the road toward a tower that stands beside it.
      if (foe?.side && c.def.range <= MELEE) lat = foe.side * (24 + s.lane * 7);
      s.back += (place(c) - want - s.back) * ease; s.lat += (lat - s.lat) * ease;
      const at = place(c) - s.back, p = m.path.at(at), over = Math.min(0, at);
      s.x = p.x + p.tx * over - p.ty * s.lat; s.y = p.y + p.ty * over + p.tx * s.lat;
      s.face = foe ? (foe.x < s.x - 6 ? -1 : 1) : p.tx < -0.25 ? -1 : 1;
    }
    if (this.stands.size > m.crabs.length + 20) for (const id of [...this.stands.keys()]) if (!m.crabs.some((c) => c.id === id)) this.stands.delete(id);
  }
  /** Share of crabs that stand on top of another one. For the Lab. */
  overlap(): number {
    const list = this.m.crabs.map((c) => ({ s: this.stands.get(c.id), r: c.def.size * 0.3 })).filter((o) => o.s);
    return list.length ? list.filter((a) => list.some((b) => a !== b && Math.hypot(a.s!.x - b.s!.x, (a.s!.y - b.s!.y) * 1.4) < Math.min(a.r, b.r))).length / list.length : 0;
  }

  private numbers(dt: number): void {
    this.shown = this.shown.map((t) => t - dt).filter((t) => t > 0);
    for (const [key, s] of this.sums) {
      s.t += dt;
      if (s.t < GATHER) continue;
      this.sums.delete(key);
      if (!this.effects || s.n < (key[0] === 'h' ? 6 : 12) || this.shown.length >= MAX_NUMBERS) continue;
      this.shown.push(0.75);
      this.fx.text(s.x, s.y, `${key[0] === 'h' ? '+' : ''}${Math.round(s.n)}`, s.color, Math.min(22, 12 + Math.sqrt(s.n) * 0.55));
    }
  }
  /** A shot that just left the list has landed: that is the moment to show it. */
  private lands(): void {
    const m = this.m;
    for (const [id, s] of this.flying) if (!m.shots.includes(s)) {
      this.flying.delete(id);
      const c = m.crabs.find((o) => o.id === s.target), p = c && this.at(c);
      if (s.kind === 'snipe' && p && s.at <= m.tick) { this.fx.streak(s.x0, s.y0 - 56, p.x, p.y - 12, '#ffe9b0', 5, 0.22); this.fx.ring(p.x, p.y - 10, 26, '#ff7a5e', 0.3, { priority: true }); }
    }
    for (const s of m.shots) this.flying.set(s.id, s);
  }

  /** The stretch of road a blow covers, as wide as the squad stands. */
  private strip(d: number, r: number, half = 64): void {
    const g = this.g, path: Path = this.m.path, a = Math.max(0, d - r), b = Math.min(path.length, d + r), n = Math.max(4, Math.ceil((b - a) / 9));
    g.beginPath();
    for (const side of [-1, 1]) for (let i = 0; i <= n; i++) { const k = side < 0 ? i / n : 1 - i / n, p = path.at(a + (b - a) * k), w = half * side * (0.82 + 0.18 * Math.sin(k * Math.PI)); g.lineTo(p.x - p.ty * w, p.y + p.tx * w); }
    g.closePath();
  }
  private ground(alpha: number, picked: Picked | null): void {
    const g = this.g, m = this.m, tick = m.tick + alpha, big = m.shots.filter((s) => s.kind === 'shell' || s.kind === 'slam');
    // Where the next crab comes out.
    if (!m.over) { const p = m.path.at(m.spawnAt), k = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.now * 3); g.globalAlpha = 0.5 + k * 0.3; g.strokeStyle = '#8ef0a0'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y + 4, 30 + k * 4, 14 + k * 2, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    const w = Object.fromEntries(m.weather().map((o) => [o.id, o]));
    if (w.current?.on) { g.strokeStyle = 'rgba(170,240,255,.75)'; g.lineWidth = 4; g.lineCap = 'round'; g.setLineDash([16, 22]); g.lineDashOffset = this.calm ? 0 : this.now * 70; this.strip((m.spawnAt + m.gateFace()) / 2, (m.gateFace() - m.spawnAt) / 2, 15); g.stroke(); g.setLineDash([]); }
    for (const s of big) {
      const k = Math.min(1, (tick - s.born) / (s.at - s.born));
      this.strip(s.d, s.r); g.fillStyle = 'rgba(226,50,40,.24)'; g.fill(); g.strokeStyle = '#e23a2c'; g.lineWidth = s.kind === 'slam' ? 5 : 3.5; g.lineJoin = 'round'; g.stroke();
      this.strip(s.d, Math.max(4, s.r * k)); g.fillStyle = 'rgba(226,50,40,.36)'; g.fill();
      if (s.side >= 0 && big.length > 1) { const p = m.path.at(s.d); g.fillStyle = '#fff'; g.strokeStyle = '#7c1712'; g.lineWidth = 5; g.font = "800 24px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.strokeText(String(s.side + 1), p.x - p.ty * 78, p.y + p.tx * 78 + 8); g.fillText(String(s.side + 1), p.x - p.ty * 78, p.y + p.tx * 78 + 8); }
    }
    // Everyone the blow will really hit wears a red ring, wherever the formation put them.
    if (big.length) for (const c of m.active()) if (big.some((s) => Math.abs(c.d - s.d) <= s.r)) { const p = this.at(c); g.strokeStyle = '#ff4a38'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y + 5, c.def.size * 0.44, c.def.size * 0.2, 0, 0, TAU); g.stroke(); }
    if (picked?.kind === 'foe') {
      const f = m.foes.find((o) => o.id === picked.id);
      if (f) { g.strokeStyle = '#fff3b8'; g.lineWidth = 3; g.beginPath(); g.ellipse(f.x, f.y + 6, f.def.size * 0.42, f.def.size * 0.17, 0, 0, TAU); g.stroke(); if (f.def.range) { this.strip(f.d, m.reach(f.def.range) * U + f.def.r * U, 30); g.fillStyle = 'rgba(255,111,94,.16)'; g.fill(); g.strokeStyle = 'rgba(255,111,94,.8)'; g.lineWidth = 2; g.setLineDash([8, 7]); g.stroke(); g.setLineDash([]); } }
    }
    if (picked?.kind === 'crab') { const c = m.crabs.find((o) => o.id === picked.id); if (c) { const p = this.at(c); g.strokeStyle = '#fff3b8'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y + 5, c.def.size * 0.5, c.def.size * 0.22, 0, 0, TAU); g.stroke(); } }
  }

  private crab(c: Crab, alpha: number, picked: Picked | null): void {
    const def = c.def, m = this.m, g = this.g, s = this.stands.get(c.id);
    if (!s) return;
    const { x, y, face } = s, size = def.size, since = (m.tick - c.hitAt + alpha) / HZ, hurt = this.flash(`c${c.id}`, m.tick - c.hurtAt < 3), walking = c.d - c.pd > 0.05, tick = m.tick;
    if (c.reviveAt) { const k = 1 - (c.reviveAt - tick) / ticks(2); this.shadow(x, y + 4, 20); this.put(this.sprite('fx_phoenix_ember', 54), x, y - 12, 1 + (this.calm ? 0 : Math.sin(this.now * 20) * 0.04 * k), 1); return; }
    const hit = since >= 0 && since < 0.24, beat = this.now * def.speed * 1.1 + c.id * 1.7, hop = this.calm || !walking ? 0 : Math.abs(Math.sin(beat)), roll = this.calm || !walking ? 0 : Math.sin(beat) * 0.07;
    const punch = hit && !this.calm ? Math.sin((since / 0.24) * Math.PI) * (def.range <= MELEE ? 7 : -4) : 0;
    if (isMythic(c.kind)) { g.globalAlpha = 0.5 + (this.calm ? 0 : Math.sin(this.now * 3) * 0.12); g.strokeStyle = '#ffc24d'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(x, y + 5, size * 0.46, size * 0.2, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    this.shadow(x, y + 4, size * 0.32, 0.24);
    if (m.on('frenzy')) { g.globalAlpha = 0.4; g.fillStyle = '#ff5a3c'; g.beginPath(); g.ellipse(x, y + 4, size * 0.42, size * 0.17, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    const age = (tick - c.bornAt + alpha) / HZ, pop = this.calm || age > 0.3 ? 1 : 0.5 + 0.5 * easeOut(age / 0.3);
    if (c.stealthUntil > tick) g.globalAlpha = 0.5;
    const pose = `${def.art}_${hit ? 'impact' : 'idle'}`;
    this.put(this.sprite(pose, size, face < 0), x + punch * face, y + 8 - hop * 3, pop, pop, roll);
    g.globalAlpha = 1;
    if (hurt) this.glow(pose, size, face < 0, x + punch * face, y + 8 - hop * 3, pop, pop, roll);
    const dome = (r: number, color: string, w: number) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(x, y - size * 0.2, size * r, 0, TAU); g.stroke(); };
    if (m.on('shield')) { g.fillStyle = 'rgba(143,216,255,.16)'; dome(0.48, 'rgba(143,216,255,.8)', 2); g.fill(); }
    if (c.shells.angel && c.shells.angel.until > tick) dome(0.44, 'rgba(255,233,166,.9)', 2.5);
    if (c.shells.escort && c.shells.escort.until > tick) dome(0.4, 'rgba(142,240,160,.9)', 2.5);
    if (c.waveUntil > tick) dome(0.52, 'rgba(90,200,230,.8)', 2.5);
    if (c.netUntil > tick) this.put(this.sprite('fx_net_web', size * 1.1), x, y - size * 0.18);
    if (c.tauntUntil > tick) { g.fillStyle = '#ff7a5e'; g.strokeStyle = '#141a2e'; g.lineWidth = 2; g.font = "800 20px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.strokeText('!', x, y - size * 0.72); g.fillText('!', x, y - size * 0.72); }
    // Health shows only when it is news: just hurt, badly hurt, or asked for.
    const share = c.hp / c.max;
    if ((tick - c.hurtAt < 2 * HZ && share < 0.995) || share < 0.5 || (picked?.kind === 'crab' && picked.id === c.id) || this.debug.hp) {
      const w = size * 0.62, h = 5.5, by = y - size * 0.66;
      g.fillStyle = 'rgba(16,26,46,.88)'; g.fillRect(x - w / 2, by, w, h); g.fillStyle = share < 0.3 ? '#ff6f5e' : share < 0.5 ? '#ffc24d' : '#8ef0a0'; g.fillRect(x - w / 2 + 1, by + 1, (w - 2) * Math.max(0, share), h - 2);
    }
  }

  private foe(f: Foe, alpha: number): void {
    const def = f.def, m = this.m, g = this.g, x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha, since = (m.tick - f.hitAt + alpha) / HZ, hurt = this.flash(`f${f.id}`, m.tick - f.hurtAt < 3), art = artOf(def, m.stage), tick = m.tick;
    const hard = def.cls === 'building' || def.cls === 'tower', still = f.frozenUntil > tick, here = f.zone === m.zone, wait = f.zone > m.zone;
    this.shadow(x, y + 4, def.size * (hard ? 0.36 : 0.3));
    if (wait) g.globalAlpha = 0.86;
    if (hard || f.kind === 'cart') {
      const kick = since < 0.2 && !this.calm ? (1 - since / 0.2) * 4 : 0, trot = f.kind === 'cart' && !this.calm && !still ? Math.abs(Math.sin(this.now * 9)) * 2 : 0;
      const yy = y + (f.kind === 'castle_core' ? 24 : 12) - trot;
      this.put(this.sprite(art, def.size), x + kick, yy);
      if (hurt) this.glow(art, def.size, false, x + kick, yy);
    } else {
      const moving = Math.hypot(f.x - f.px, f.y - f.py) > 0.05, slam = f.kind === 'king' ? m.shots.find((s) => s.from === f.id && (s.kind === 'slam' || s.kind === 'net')) : undefined, breath = this.calm || still ? 0 : Math.sin(this.now * 2.4 + f.id) * 0.012;
      // A raised weapon is the second warning, next to the red band.
      const k = slam ? Math.min(1, (tick - slam.born + alpha) / (slam.at - slam.born)) : 0, up = slam && !this.calm ? Math.sin(k * Math.PI) * 12 : 0;
      const pose = f.kind === 'mender' ? (since < 0.6 ? 'mender_work' : moving && Math.floor(this.now * 6 + f.id) % 2 ? 'mender_walk_2' : 'mender_walk_1')
        : def.cls === 'boss' ? `${art}_${since < 0.35 || (slam && k > 0.75) ? 'attack' : 'idle'}` : `${art}_${since < 0.25 ? 'attack' : moving && Math.floor(this.now * 6 + f.id) % 2 ? 'walk_2' : 'walk_1'}`;
      this.put(this.sprite(pose, def.size), x, y + 8 - up, 1 - breath, 1 + breath);
      if (hurt) this.glow(pose, def.size, false, x, y + 8 - up, 1 - breath, 1 + breath);
    }
    g.globalAlpha = 1;
    if (!here) return;
    if (still) { g.globalAlpha = 0.55; g.fillStyle = '#bfeeff'; g.beginPath(); g.ellipse(x, y - def.size * 0.22, def.size * 0.32, def.size * 0.4, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    else if (f.chillUntil > tick || f.dragUntil > tick) { g.globalAlpha = 0.6; g.strokeStyle = f.dragUntil > tick ? '#ffe08a' : '#9fe3ff'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y + 8, def.size * 0.38, def.size * 0.15, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (this.effects && f.burn && f.burn.until > tick) this.lick(x, y, def.size, '#ff8a3c');
    if (this.effects && f.poison && f.poison.until > tick) this.lick(x + 8, y, def.size, '#a5d84a');
    const shield = (r: number, color: string, w: number) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.ellipse(x, y - def.size * 0.24, def.size * r, def.size * r * 0.94, 0, 0, TAU); g.stroke(); };
    if (m.immune(f)) shield(0.46, `rgba(143,216,255,${0.45 + (this.calm ? 0 : Math.sin(this.now * 3) * 0.12)})`, 5);
    if (f.layers > 0 && f.layersUntil > tick) { // One arc per layer that is still there.
      const n = f.layers, r = def.size * 0.5; g.strokeStyle = '#8fd8ff'; g.lineWidth = 7; for (let i = 0; i < n; i++) { const a = (i / n) * TAU - Math.PI / 2; g.beginPath(); g.ellipse(x, y - def.size * 0.24, r, r * 0.94, 0, a + 0.07, a + TAU / n - 0.07); g.stroke(); }
    }
    if (f.ward > 0 && f.wardUntil > tick) { g.fillStyle = 'rgba(143,216,255,.2)'; shield(0.5, '#bfe9ff', 6); g.fill(); }
    if (f.armor && f.openUntil > tick) { g.fillStyle = '#ffe08a'; g.strokeStyle = '#141a2e'; g.lineWidth = 4; g.font = "800 17px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.strokeText('Hở giáp!', x, y - def.size * 0.92); g.fillText('Hở giáp!', x, y - def.size * 0.92); }
    if (def.cls === 'tower') {
      const w = m.weather(), stall = w.some((o) => o.id === 'stall'), fast = w.some((o) => o.id === 'overload' && o.on) || m.foes.some((b) => b.kind === 'banner' && b.zone === m.zone && b.hp > 0);
      if (stall || fast) { g.globalAlpha = 0.85; g.fillStyle = stall ? '#c9d4dc' : '#ff8a5e'; g.strokeStyle = '#141a2e'; g.lineWidth = 3; g.font = "800 16px 'Baloo 2', sans-serif"; g.textAlign = 'center'; const t = stall ? 'zzz' : '»»'; g.strokeText(t, x + def.size * 0.3, y - def.size * 0.56); g.fillText(t, x + def.size * 0.3, y - def.size * 0.56); g.globalAlpha = 1; }
    }
  }
  private lick(x: number, y: number, size: number, color: string): void { const g = this.g; g.fillStyle = color; for (let i = 0; i < 3; i++) { const k = this.calm ? 0.4 : (this.now * 1.6 + i / 3) % 1; g.globalAlpha = 0.8 * (1 - k); g.beginPath(); g.arc(x + (i - 1) * size * 0.16, y - size * 0.1 - k * size * 0.42, 5 * (1 - k * 0.6), 0, TAU); g.fill(); } g.globalAlpha = 1; }

  private air(alpha: number): void {
    const m = this.m, g = this.g, tick = m.tick + alpha;
    // The edge of a coming blow stays visible on top of whoever stands in it.
    for (const s of m.shots) if (s.kind === 'shell' || s.kind === 'slam') { this.strip(s.d, s.r); g.strokeStyle = 'rgba(255,74,56,.9)'; g.lineWidth = 3; g.setLineDash([12, 8]); g.stroke(); g.setLineDash([]); }
    for (const f of m.foes) if (f.aim && f.zone === m.zone) { const c = m.crabs.find((o) => o.id === f.aim!.target); if (c) { const p = this.at(c); g.strokeStyle = 'rgba(255,90,70,.75)'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(f.x, f.y - f.def.size * 0.55); g.lineTo(p.x, p.y - 10); g.stroke(); g.setLineDash([]); } }
    for (const s of m.shots) {
      const k = Math.min(1, (tick - s.born) / (s.at - s.born));
      if (s.kind === 'barrel') { const r = 16 + (this.calm ? 0 : Math.sin(this.now * 30) * 5); g.fillStyle = 'rgba(255,150,60,.75)'; g.beginPath(); g.arc(s.x0, s.y0 - 14, r, 0, TAU); g.fill(); continue; }
      if (s.kind === 'shell') {
        const p = m.path.at(s.d), x = s.x0 + (p.x - s.x0) * k, y = s.y0 - 30 + (p.y - s.y0 + 30) * k - Math.sin(k * Math.PI) * 90;
        this.shadow(s.x0 + (p.x - s.x0) * k, s.y0 + (p.y - s.y0) * k, 10); this.put(this.sprite('fx_cannonball', 26), x, y, 1, 1, this.calm ? 0 : k * 9);
        continue;
      }
      if (s.kind === 'slam') continue;
      const c = s.kind === 'net' ? m.front() : m.crabs.find((o) => o.id === s.target), p = c ? this.at(c) : m.path.at(s.d), tx = p.x, ty = p.y - 12;
      if (s.kind === 'snipe') {
        // The lock closes in until the shot: a line, and brackets around whom it means.
        const r = 40 - k * 20; g.strokeStyle = `rgba(255,70,54,${0.45 + k * 0.5})`; g.lineWidth = 2 + k * 2; g.beginPath(); g.moveTo(s.x0, s.y0 - 56); g.lineTo(tx, ty); g.stroke();
        g.lineWidth = 4; for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.35 + (this.calm ? 0 : k * 1.5); g.beginPath(); g.arc(tx, ty, r, a, a + 0.85); g.stroke(); }
      } else {
        const x = s.x0 + (tx - s.x0) * k, y = s.y0 - 44 + (ty - s.y0 + 44) * k, a = Math.atan2(ty - s.y0 + 44, tx - s.x0);
        if (s.kind === 'arrow') this.put(this.sprite('fx_arrow', 34), x, y, 1, 1, a + Math.PI); else if (s.kind === 'orb') this.put(this.sprite('fx_mage_orb', 30), x, y); else this.put(this.sprite('fx_net_web', 40 + k * 40), x, y - Math.sin(k * Math.PI) * 40, 1, 1, k * 4);
      }
    }
  }
  /** What the weather puts over everything. */
  private sky(): void {
    const g = this.g, m = this.m, w = m.weather();
    if (w.some((o) => o.id === 'fog' && o.on)) {
      const a = m.spawnAt, b = m.here.at;
      for (let i = 0; i <= 7; i++) { const p = m.path.at(a + ((b - a) * i) / 7), dx = this.calm ? 0 : Math.sin(this.now * 0.6 + i) * 14, r = 92, h = g.createRadialGradient(p.x + dx, p.y - 14, 10, p.x + dx, p.y - 14, r); h.addColorStop(0, 'rgba(226,236,242,.42)'); h.addColorStop(1, 'rgba(226,236,242,0)'); g.fillStyle = h; g.fillRect(p.x + dx - r, p.y - 14 - r, r * 2, r * 2); }
    }
    if (w.some((o) => o.id === 'wind' && o.on)) { g.strokeStyle = 'rgba(240,250,255,.8)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const p = m.path.at(m.spawnAt + i * 34), k = this.calm ? 0.5 : (this.now * 1.8 + i * 0.37) % 1, x = p.x + 60 - k * 110, y = p.y - 34 + ((i * 29) % 60); g.globalAlpha = Math.sin(k * Math.PI); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 22, y - 7, x - 44, y); g.stroke(); } g.globalAlpha = 1; }
  }

  private bar(f: Foe, picked: Picked | null): void {
    const m = this.m, def = f.def, boss = def.cls === 'boss' || f === m.key;
    if (f.zone !== m.zone || f.hp <= 0) return;
    const share = f.hp / f.max, chosen = picked?.kind === 'foe' && picked.id === f.id;
    if (!boss && !chosen && !this.debug.hp && (share > 0.995 || (def.cls === 'troop' && m.tick - f.hurtAt > 2 * HZ))) return;
    const g = this.g, w = boss ? 96 : def.cls === 'troop' ? 32 : 56, h = boss ? 10 : 6, x = f.x - w / 2, y = f.y - def.size * (f.kind === 'castle_core' ? 0.7 : 0.78);
    g.fillStyle = 'rgba(16,26,46,.9)'; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
    g.fillStyle = m.immune(f) || (f.layers > 0 && f.layersUntil > m.tick) ? '#8fd8ff' : '#ff6f5e'; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, Math.max(0, (w - 3) * share), h - 3, 2); g.fill();
    if (m.armorOf(f) > 0) { g.strokeStyle = '#cfdbe4'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 1, y - 1, w + 2, h + 2, 4); g.stroke(); }
  }

  /** A blow about to land where the camera does not look still shows at the edge. */
  private offscreen(): void {
    const m = this.m, b = this.base, g = this.g, z = this.cam.z, pad = 26 * this.dpr, top = this.top * this.dpr + pad;
    for (const s of m.shots) {
      if (s.kind !== 'shell' && s.kind !== 'slam') continue;
      const p = m.path.at(s.d), x = (p.x - this.left) * z, y = (p.y - this.high) * z;
      if (x > 0 && x < b.w && y > top - pad && y < b.h) continue;
      const ex = Math.max(pad, Math.min(b.w - pad, x)), ey = Math.max(top, Math.min(b.h - pad, y)), a = Math.atan2(y - ey, x - ex), r = 15 * this.dpr;
      g.save(); g.setTransform(1, 0, 0, 1, ex, ey); g.rotate(a); g.fillStyle = '#e23a2c'; g.strokeStyle = '#fff'; g.lineWidth = 3 * this.dpr; g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.7, -r * 0.9); g.lineTo(-r * 0.7, r * 0.9); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  private inspect(): void {
    const g = this.g, m = this.m, z = this.cam.z;
    g.setTransform(z, 0, 0, z, -this.left * z, -this.high * z);
    if (this.debug.path) {
      g.strokeStyle = '#ff3fd0'; g.lineWidth = 2; g.beginPath(); for (const p of m.path.points) g.lineTo(p[0], p[1]); g.stroke();
      g.fillStyle = '#fff'; g.font = '700 12px sans-serif'; g.textAlign = 'center';
      for (const zone of m.field.zones) { const p = m.path.at(zone.at); g.fillText(`${GATES[zone.gate].name} ${Math.round(zone.at / U)}u`, p.x, p.y - 60); }
      for (const c of m.crabs) { const p = m.path.at(c.d); g.fillStyle = '#ff3fd0'; g.beginPath(); g.arc(p.x, p.y, 3.5, 0, TAU); g.fill(); }
    }
    if (this.debug.targets) for (const c of m.crabs) { const f = m.foes.find((o) => o.id === c.target), p = this.at(c); if (f) { g.strokeStyle = 'rgba(142,240,160,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x, p.y - 10); g.lineTo(f.x, f.y - 10); g.stroke(); } }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
