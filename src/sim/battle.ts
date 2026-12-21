import { BOSSES, ENEMIES, isBossId } from '../data/enemies';
import { MAPS, allPathsOf, highPathsOf, pathsOf } from '../data/maps';
import { MOD } from '../data/mods';
import type { ComboId } from '../data/combos';
import { SKILL } from '../data/stars';
import { CARRIER, COMBAT, DEVOUR, ECONOMY, FROSTLING, GHOST, HORN, JAM, PLACE, SPLIT, THIEF, TICK, VENT } from '../data/rules';
import type { BattleConfig, BossPhase, Branch, EnemyId, FoeId, LevelStats, Point, TargetMode, UnitId, WaveMod, WavePlan, Wind } from '../data/types';
import { UNITS, costTo, formOf, statsOf } from '../data/units';
import { acquire, projectileStep, towerStep, type Projectile } from './attacks';
import { echoStats, syncEchoes } from './echo';
import { makeFoe, type DotKind, type Foe } from './foe';
import { bossGone, bossThresholds, glideStep } from './bosses';
import { foeStep } from './foeskills';
import { bogged, gateStep, gust, heightOf, padNear, ventsOf, type Vent } from './lands';
import { addMinion, minionStep, type Minion } from './minions';
import { Path, type PathPos } from './path';
import { Rng } from './rng';
import { bubbleStep, onKill, skillStep } from './skills';
import { dotStep, slow, spares, speedOf } from './status';
import { NO_BOOST, boostsOf, payday, priceOf, type Boost } from './support';
import { tideStep, type Beam, type Tide } from './steady';
import { layTraps, trapStep, type Trap } from './traps';
import { onFall, pairUp, shed, type Ember, type Grave } from './tricks';
import { zoneStep, type Zone } from './zones';

export type { Dot, Foe } from './foe';
export type { Projectile } from './attacks';
export type { Zone } from './zones';
export type { Trap } from './traps';
export type { Ember, Grave } from './tricks';
export type { Minion } from './minions';
export type { Beam, Tide } from './steady';
export type { Boost } from './support';
export type { Vent } from './lands';

const EPS = 1e-9;

export type Jam = 'wave' | 'ink' | 'cling' | 'ember' | 'vent' | 'stun';
export interface Tower {
  id: number; unit: UnitId; x: number; y: number; level: number; branch: Branch | null; star: number; spent: number; target: TargetMode;
  cooldown: number; windup: number; targetId: number; pause: number; shots: number; rampId: number; rampHits: number;
  jamPct: number; jamLeft: number; /** What did it, for the picture on the crab. */ jamHow: Jam; /** How long it has been disturbed in one go, and seconds of peace left after that. */ jamRun: number; jamFree: number; haste: number; hasteLeft: number; skillT: number; damage: number; kills: number;
  /** Extra attack speed a crab gives itself, and the turn of a circling blade in radians. */
  frenzy: number; angle: number; turn: number; spinning: boolean;
  /** Index of the first wave it stood through from the start, and the coins it has brought in. */
  since: number; earned: number;
  /** For a mirror: its copies, and whom the player told it to copy. For a copy: its mirror and the crab it copies. Zero on everyone else. */
  echoes: Tower[]; picks: number[]; host: number; model: number;
  /** Rays in the air; clocks of the powers next to the attack; foes swallowed; strength gathered; breath left; extra cuts used. */
  beams: Beam[]; castT: number; holeT: number; fed: number; charge: number; breathLeft: number; tickT: number; again: number;
  /** Speed lent by an hourglass for a moment. */
  surge: number; surgeLeft: number;
  aimX: number; aimY: number; firedAt: number; moltAt: number;
}
/** Where a loss of hit points came from. `form` is empty for damage that should not show a hit. */
export interface Blow { key: string; towerId: number; form: string; primary: boolean; via: 'hit' | 'zone' | 'horn' | 'combo' | 'pop' | DotKind; /** Nothing softens or adds to it. */ sure?: boolean; /** Struck a whole patch, not just this foe. */ area?: boolean }
export interface BossCast { phase: BossPhase; stage: 'warn' | 'active'; left: number; x: number; y: number; /** The crabs a bolt is meant for. */ aims?: number[] }
export interface BossState { foeId: number; type: FoeId; spawnedAt: number; fired: boolean[]; casts: BossCast[]; addsLeft: { at: number; i: number }[] }
interface Pending { at: number; foe: FoeId; entry: number; hp: number; wave: number; child: boolean }
interface ActiveWave { index: number; plan: WavePlan; cursor: number; started: number; leaked: boolean }
export interface LeakRecord { wave: number; foe: FoeId; hp: number }

export interface BattleStats {
  damage: Record<string, number>; spentOn: Record<string, number>; spent: number; refunded: number; earned: number; earlyBonus: number;
  leaks: LeakRecord[]; kills: number; hornUses: number; bossTime: number; placed: number; upgraded: number; sold: number;
  branches: string[]; seen: FoeId[]; maxAlive: number;
  /** Nest damage prevented by killing a foe on its last stretch of road, by form. */
  saves: Record<string, number>;
  /** Kinds of crab that were ever on the field, and bosses that fell. */
  units: UnitId[]; bosses: FoeId[];
  combos: Partial<Record<ComboId, number>>;
  /** Coins from earners, nest points repaired, coins from marked kills. */
  income: number; mended: number; bounty: number;
  /** Coins carried off by thieves. */
  stolen: number;
  /** The one foe a five-star hourglass may send back has been sent. */
  rewound: boolean;
}

export type BattleEvent =
  | { type: 'place' | 'upgrade' | 'molt'; tower: Tower }
  | { type: 'sell'; x: number; y: number; refund: number; form: string }
  | { type: 'windup'; towerId: number }
  | { type: 'fire'; towerId: number; form: string; kind: LevelStats['kind']; x: number; y: number; tx: number; ty: number; range: number; cone: number; big: boolean }
  | { type: 'hit'; x: number; y: number; foeId: number; amount: number; form: string; primary: boolean }
  | { type: 'dot'; x: number; y: number; foeId: number; amount: number }
  | { type: 'splash'; x: number; y: number; r: number; form: string }
  | { type: 'chain'; points: [number, number][]; form: string }
  | { type: 'fizzle'; x: number; y: number; form: string }
  | { type: 'plate'; foeId: number; x: number; y: number; left: number }
  | { type: 'freeze' | 'push'; foeId: number; x: number; y: number }
  | { type: 'sky' | 'pop'; x: number; y: number }
  | { type: 'bubble' | 'mark'; foeId: number; x: number; y: number }
  | { type: 'combo'; id: ComboId; foeId: number; x: number; y: number }
  | { type: 'trap' | 'roll'; towerId: number; x: number; y: number }
  | { type: 'dash'; x: number; y: number; tx: number; ty: number; form: string }
  | { type: 'surge' | 'stasis'; towerId: number; x: number; y: number; r: number }
  | { type: 'minion'; stage: 'out' | 'fall'; x: number; y: number; big: boolean; form: string }
  | { type: 'devour'; towerId: number; foe: FoeId; size: number; x: number; y: number }
  | { type: 'hole'; x: number; y: number; r: number }
  | { type: 'flash'; x: number; y: number }
  | { type: 'rewind' | 'quell'; foeId: number; x: number; y: number }
  | { type: 'ink' | 'cling'; stage: 'warn' | 'on'; x: number; y: number; tx: number; ty: number }
  | { type: 'ember'; stage: 'warn' | 'on'; x: number; y: number }
  | { type: 'leap' | 'shed'; foeId: number; x: number; y: number }
  | { type: 'hatch' | 'raise'; x: number; y: number }
  | { type: 'steal'; x: number; y: number; amount: number }
  | { type: 'income'; towerId: number; x: number; y: number; amount: number }
  | { type: 'coins'; x: number; y: number; amount: number }
  | { type: 'mend'; left: number }
  | { type: 'spawn'; foeId: number; foe: FoeId; first: boolean }
  | { type: 'death'; foeId: number; foe: FoeId; x: number; y: number; facing: 1 | -1 }
  | { type: 'split'; x: number; y: number; foe: FoeId }
  | { type: 'heal'; x: number; y: number; radius: number }
  | { type: 'warder'; x: number; y: number; stage: 'warn' | 'on' }
  | { type: 'leak'; foe: FoeId; damage: number; x: number; y: number }
  | { type: 'horn_cast' | 'horn_hit'; x: number; y: number }
  | { type: 'wave_start'; index: number; bonus: number }
  | { type: 'wave_clear'; index: number; income: number }
  | { type: 'boss_spawn'; foe: FoeId }
  | { type: 'boss_warn'; phase: BossPhase; x: number; y: number; aims: { x: number; y: number }[] }
  | { type: 'boss_phase'; phase: BossPhase; x: number; y: number }
  | { type: 'vent'; stage: 'warn' | 'on'; x: number; y: number }
  | { type: 'gate'; foeId: number; x: number; y: number; tx: number; ty: number }
  | { type: 'sprout' | 'melt' | 'land'; foeId: number; x: number; y: number }
  | { type: 'tide'; high: boolean }
  | { type: 'wind'; wind: Wind }
  | { type: 'boss_death'; x: number; y: number; foe: FoeId }
  | { type: 'grant'; unit: UnitId }
  | { type: 'unlock'; feature: 'horn' | 'branch' }
  | { type: 'end'; outcome: 'win' | 'lose' };

export type Issue =
  | 'over' | 'squad' | 'bounds' | 'path' | 'end' | 'prop' | 'overlap' | 'cap' | 'copies' | 'cash'
  | 'missing' | 'max' | 'locked' | 'branch' | 'horn_off' | 'horn_wait' | 'horn_used' | 'horn_path' | 'horn_empty' | 'no_wave' | 'spawning' | 'two_waves' | 'tide';
export type Result<T = object> = ({ ok: true } & T) | { ok: false; issue: Issue };
const no = (issue: Issue): { ok: false; issue: Issue } => ({ ok: false, issue });

export interface Checkpoint {
  nextWave: number; cash: number; nestHp: number; hornCooldown: number; hornUses: number; hornOpen: boolean; squad: UnitId[]; time: number;
  towers: { unit: UnitId; x: number; y: number; level: number; branch: Branch | null; spent: number; target: TargetMode; damage: number; skillT?: number; earned?: number; castT?: number; holeT?: number; fed?: number; charge?: number; /** Places in this list. */ picks?: number[] }[];
  /** Mines still lying on the road and small crabs standing on it, by the index of their crab in `towers`, and of the copy that owns them. */
  traps?: { tower: number; x: number; y: number; echo?: number }[];
  minions?: { tower: number; x: number; y: number; facing: 1 | -1; echo?: number }[];
  stats: BattleStats;
}

export const emptyStats = (): BattleStats => ({
  damage: {}, spentOn: {}, spent: 0, refunded: 0, earned: 0, earlyBonus: 0, leaks: [], kills: 0, hornUses: 0, bossTime: 0,
  placed: 0, upgraded: 0, sold: 0, branches: [], seen: [], maxAlive: 0, saves: {}, units: [], bosses: [], combos: {}, income: 0, mended: 0, bounty: 0, stolen: 0, rewound: false,
});

const CELL = 70, COLS = 16, ROWS = 11;
/** A foe killed with less road than this left counts as a save. */
const LAST_STRETCH = 140;
/** Farther than any two points of the field. */
export const EVERYWHERE = 1400;

export class Battle {
  readonly map;
  /** The roads as they run right now. They only ever change between waves, when nobody walks on them. */
  paths: Path[];
  /** Every road the map can have: nobody may build on one that is only under water for now. */
  readonly roads: readonly Path[];
  /** The straight way through the air above each road. */
  air: Path[];
  /** High water, the wind, and the cracks that blow up. Between waves they are those of the wave to come. */
  flood = false;
  wind: Wind | null = null;
  vents: Vent[] = [];
  readonly squad: UnitId[];
  tick = 0;
  time = 0;
  phase: 'build' | 'wave' | 'over' = 'build';
  outcome: 'win' | 'lose' | null = null;
  cash: number;
  nestHp: number;
  /** Index of the wave that starts next. */
  nextWave = 0;
  /** Seconds until the next wave starts by itself; null means it waits for the player. */
  countdown: number | null = null;
  foes: Foe[] = [];
  towers: Tower[] = [];
  projectiles: Projectile[] = [];
  wards: { x: number; y: number; r: number; left: number; amount: number }[] = [];
  /** Lasting patches on the ground: fire, and later nets and whirlpools. */
  zones: Zone[] = [];
  traps: Trap[] = [];
  minions: Minion[] = [];
  tides: Tide[] = [];
  /** Fallen foes on their way back, and coals about to burst. */
  graves: Grave[] = [];
  embers: Ember[] = [];
  boss: BossState | null = null;
  active: ActiveWave[] = [];
  horn = { open: false, cooldown: HORN.firstReady as number, uses: HORN.uses as number, pending: null as null | { x: number; y: number; left: number } };
  stats: BattleStats = emptyStats();
  events: BattleEvent[] = [];
  /** Headless runs switch this off to skip building event objects. */
  record = true;

  private boosts: Map<number, Boost> | null = null;
  /** The crabs changed since the mirrors last looked around. */
  private moved = false;
  private readonly rng: Rng;
  private nextId = 1;
  private pending: Pending[] = [];
  private readonly byId = new Map<number, Foe>();
  private readonly grid: Foe[][] = Array.from({ length: COLS * ROWS }, () => []);
  readonly pos: PathPos = { x: 0, y: 0, tx: 1, ty: 0, seg: 0 };
  private readonly near: Foe[] = [];

  constructor(readonly config: BattleConfig) {
    this.map = MAPS[config.mapId]!;
    this.roads = allPathsOf(config.mapId);
    this.paths = pathsOf(config.mapId);
    this.air = airOver(this.paths);
    this.squad = [...config.squad];
    this.cash = config.cash;
    this.nestHp = config.nestHp;
    this.horn.open = config.horn;
    this.rng = new Rng(config.seed);
    this.vents = ventsOf(this);
    this.forecast();
  }

  /** Turns the water and the wind to what the next wave will walk in. */
  private forecast(): void {
    const next = this.config.waves[this.nextWave];
    if (!next) return;
    this.wind = next.wind ?? null;
    if (this.map.vents) this.vents = ventsOf(this);
    const high = next.tide === 'high';
    if (high === this.flood) return;
    this.flood = high;
    const roads = (high ? highPathsOf : pathsOf)(this.config.mapId);
    if (roads !== this.paths) {
      this.paths = roads; this.air = airOver(roads);
      // Whatever lay on a road that is gone goes with it.
      const dry = (o: { x: number; y: number }) => roads.some((p) => p.nearest(o.x, o.y).distance < 2);
      this.traps = this.traps.filter(dry);
      this.minions = this.minions.filter(dry);
    }
    this.touch();
    this.emit({ type: 'tide', high });
  }
  setWind(wind: Wind): void { this.wind = wind; this.emit({ type: 'wind', wind }); }

  emit(e: BattleEvent): void { if (this.record) this.events.push(e); }
  /** Every nest on the map, each once: routes may share one or lead to their own. */
  get nests(): Point[] { const out: Point[] = []; for (const p of this.paths) { const e = p.points.at(-1)!; if (!out.some((o) => o[0] === e[0] && o[1] === e[1])) out.push(e); } return out; }
  newId(): number { return this.nextId++; }
  drain(): BattleEvent[] { const e = this.events; this.events = []; return e; }

  // ---- Player actions -------------------------------------------------------------------------

  /** Geometry only: is this a legal spot, whatever the player can afford? */
  spotIssue(x: number, y: number, ignore?: number): Issue | null {
    const b = PLACE.bounds;
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return 'bounds';
    for (const p of this.roads) {
      for (const end of [p.points[0]!, p.points[p.points.length - 1]!, ...p.jumps.flatMap((j) => [j.from, j.to])]) {
        if (Math.hypot(x - end[0], y - end[1]) < PLACE.endRadius + PLACE.footprint) return 'end';
      }
      if (p.nearest(x, y).distance < PLACE.pathHalf + PLACE.footprint + PLACE.pathGap) return 'path';
    }
    for (const r of this.map.props) if (r.blocks && Math.hypot(x - r.x, y - r.y) < r.r + PLACE.footprint) return 'prop';
    for (const v of this.map.vents ?? []) if (Math.hypot(x - v[0], y - v[1]) < VENT.body + PLACE.footprint) return 'prop';
    for (const t of this.towers) if (t.id !== ignore && Math.hypot(x - t.x, y - t.y) < PLACE.spacing) return 'overlap';
    return null;
  }

  buyIssue(unit: UnitId): Issue | null {
    if (this.phase === 'over') return 'over';
    if (!this.squad.includes(unit)) return 'squad';
    if (this.towers.length >= this.config.maxTowers) return 'cap';
    if (this.towers.filter((t) => t.unit === unit).length >= UNITS[unit].maxCopies) return 'copies';
    if (this.cash < costTo(unit, 0)) return 'cash';
    return null;
  }

  /** Where a crab dropped here ends up: on the grid, or in the middle of the high ground next to it. */
  standAt(x: number, y: number): readonly [number, number] { return padNear(this, x, y) ?? [snap(x), snap(y)]; }

  place(unit: UnitId, rawX: number, rawY: number): Result<{ tower: Tower }> {
    const [x, y] = this.standAt(rawX, rawY);
    const issue = this.buyIssue(unit) ?? this.spotIssue(x, y);
    if (issue) return no(issue);
    const cost = costTo(unit, 0);
    this.pay(unit, null, cost);
    const tower = this.makeTower(unit, x, y, cost);
    this.towers.push(tower);
    this.touch();
    if (unit === 'crab_miner' && tower.star >= 3) layTraps(this, tower, 1, 1);
    this.stats.placed++;
    if (!this.stats.units.includes(unit)) this.stats.units.push(unit);
    this.emit({ type: 'place', tower });
    return { ok: true, tower };
  }

  private makeTower(unit: UnitId, x: number, y: number, spent: number): Tower {
    return {
      id: this.nextId++, unit, x, y, level: 0, branch: null, star: this.config.stars[unit] ?? 1, spent, target: 'first', cooldown: 0.2, windup: 0, targetId: 0, pause: 0,
      shots: 0, rampId: 0, rampHits: 0, jamPct: 0, jamLeft: 0, jamHow: 'wave', jamRun: 0, jamFree: 0, haste: 0, hasteLeft: 0, skillT: 0, damage: 0, kills: 0,
      frenzy: 0, angle: 0, turn: 0, spinning: false, since: this.nextWave, earned: 0,
      echoes: [], picks: [], host: 0, model: 0, beams: [], castT: 999, holeT: 999, fed: 0, charge: 0, breathLeft: 0, tickT: 0, again: 0, surge: 0, surgeLeft: 0,
      aimX: 1, aimY: 0.4, firedAt: -9, moltAt: -9,
    };
  }

  private pay(unit: UnitId, branch: Branch | null, cost: number): void {
    this.cash -= cost;
    this.stats.spent += cost;
    const key = formOf(unit, branch);
    this.stats.spentOn[key] = (this.stats.spentOn[key] ?? 0) + cost;
  }

  upgradeIssue(id: number, branch?: Branch): Issue | null {
    const t = this.tower(id);
    if (this.phase === 'over') return 'over';
    if (!t) return 'missing';
    const next = t.level + 1;
    if (next > 5) return 'max';
    if (next > this.config.maxLevel) return 'locked';
    if (next === 3 ? !branch : branch !== undefined && branch !== t.branch) return 'branch';
    if (this.cash < priceOf(this, t)) return 'cash';
    return null;
  }

  upgrade(id: number, branch?: Branch): Result<{ tower: Tower }> {
    const issue = this.upgradeIssue(id, branch);
    if (issue) return no(issue);
    const t = this.tower(id)!, cost = priceOf(this, t);
    if (t.level === 2) t.branch = branch!;
    this.pay(t.unit, t.branch, cost);
    t.level++;
    t.spent += cost;
    this.touch();
    this.stats.upgraded++;
    if (t.level === 3) {
      t.pause = COMBAT.moltPause;
      t.moltAt = this.time;
      t.shots = 0; t.rampId = 0; t.rampHits = 0; t.beams = []; t.breathLeft = 0; t.windup = 0;
      this.stats.branches.push(formOf(t.unit, t.branch));
      this.emit({ type: 'molt', tower: t });
    } else this.emit({ type: 'upgrade', tower: t });
    return { ok: true, tower: t };
  }

  refundOf(t: Tower): number { return Math.floor(t.spent * (t.unit === 'crab_jeweler' && t.star >= 3 ? SKILL.jewelerRefund : ECONOMY.refund) + EPS); }
  /** Price of the next level, with any trade discount around the crab. */
  priceOf(t: Tower): number { return priceOf(this, t); }

  sell(id: number): Result<{ refund: number }> {
    const t = this.tower(id);
    if (this.phase === 'over') return no('over');
    if (!t) return no('missing');
    const refund = this.refundOf(t);
    this.towers = this.towers.filter((o) => o !== t);
    for (const o of [t, ...t.echoes]) this.forget(o.id);
    this.touch();
    this.cash += refund;
    this.stats.refunded += refund;
    this.stats.sold++;
    this.emit({ type: 'sell', x: t.x, y: t.y, refund, form: formOf(t.unit, t.branch) });
    return { ok: true, refund };
  }

  setTarget(id: number, mode: TargetMode): void { const t = this.tower(id); if (t && t.target !== mode) { t.target = mode; for (const o of [t, ...t.echoes]) o.beams = []; } }
  /** Three-star mirrors copy whom they are told to, as long as that crab stands close enough. */
  setCopies(id: number, models: readonly number[]): void {
    const t = this.tower(id);
    if (!t || t.star < 3 || !this.statsOf(t).echo) return;
    t.picks = [...models].slice(-this.statsOf(t).echo!.count);
    this.touch(); this.reflect();
  }
  /** A crab on the field, or a copy behind a mirror. */
  tower(id: number): Tower | undefined { return this.towers.find((t) => t.id === id) ?? this.towers.flatMap((t) => t.echoes).find((t) => t.id === id); }
  hostOf(t: Tower): Tower { return t.host ? this.towers.find((o) => o.id === t.host) ?? t : t; }
  /** Whose work this is in the statistics. */
  keyOf(t: Tower): string { const h = this.hostOf(t); return formOf(h.unit, h.branch); }
  /** A hidden crab on a mirror's own spot. See sim/echo.ts. */
  shade(unit: UnitId, host: Tower): Tower { return { ...this.makeTower(unit, host.x, host.y, 0), host: host.id }; }
  /** Clears away what a crab, or a copy, left on the road. */
  forget(id: number): void { this.traps = this.traps.filter((o) => o.towerId !== id); this.minions = this.minions.filter((o) => o.towerId !== id); }
  /** Lets every mirror look around, if anything changed. */
  reflect(): void { if (!this.moved) return; this.moved = false; for (const t of this.towers) if (t.unit === 'crab_mirror') syncEchoes(this, t); }
  foe(id: number): Foe | undefined { return this.byId.get(id); }

  /** Where the horn would land for a tap, or why it cannot be used there. */
  hornIssue(x: number, y: number): { issue: Issue | null; x: number; y: number } {
    let best = { distance: Infinity, x, y };
    for (const p of this.paths) { const n = p.nearest(x, y); if (n.distance < best.distance) best = n; }
    const at = { x: best.x, y: best.y };
    const is = (issue: Issue | null) => ({ issue, ...at });
    if (this.phase === 'over') return is('over');
    if (!this.horn.open) return is('horn_off');
    if (this.horn.uses <= 0) return is('horn_used');
    if (this.horn.cooldown > EPS || this.horn.pending) return is('horn_wait');
    if (best.distance > HORN.snap) return is('horn_path');
    if (!this.foes.some((f) => f.alive && Math.hypot(f.x - at.x, f.y - at.y) <= HORN.radius)) return is('horn_empty');
    return is(null);
  }

  blowHorn(x: number, y: number): Result<{ x: number; y: number }> {
    const spot = this.hornIssue(x, y);
    if (spot.issue) return no(spot.issue);
    this.horn.uses--;
    this.horn.cooldown = HORN.cooldown;
    this.horn.pending = { x: spot.x, y: spot.y, left: HORN.charge };
    this.stats.hornUses++;
    this.emit({ type: 'horn_cast', x: spot.x, y: spot.y });
    return { ok: true, x: spot.x, y: spot.y };
  }

  callIssue(): Issue | null {
    if (this.phase === 'over') return 'over';
    if (this.nextWave >= this.config.waves.length) return 'no_wave';
    if (this.active.length >= ECONOMY.maxActiveWaves) return 'two_waves';
    const last = this.active[this.active.length - 1];
    if (last && last.cursor < last.plan.spawns.length) return 'spawning';
    if (last && last.plan.tide !== this.config.waves[this.nextWave]!.tide) return 'tide';
    return null;
  }

  /** Bonus for calling now. The very first wave never pays one, so waiting cannot be farmed. */
  earlyBonus(): number {
    if (this.nextWave === 0 || this.config.waveDelay === null) return 0;
    const left = this.active.length > 0 ? this.config.waveDelay : this.countdown ?? 0;
    return Math.min(ECONOMY.earlyCap, Math.floor(left * ECONOMY.earlyRate + EPS));
  }

  callWave(): Result<{ bonus: number }> {
    const issue = this.callIssue();
    if (issue) return no(issue);
    const bonus = this.earlyBonus();
    this.startWave(bonus);
    return { ok: true, bonus };
  }

  private startWave(bonus: number): void {
    const index = this.nextWave++;
    this.cash += bonus;
    this.stats.earlyBonus += bonus;
    this.wind = this.config.waves[index]!.wind ?? null;
    this.active.push({ index, plan: this.config.waves[index]!, cursor: 0, started: this.time, leaked: false });
    this.touch();
    this.phase = 'wave';
    this.countdown = null;
    this.emit({ type: 'wave_start', index, bonus });
  }

  // ---- Simulation -----------------------------------------------------------------------------

  step(): void {
    if (this.phase === 'over') return;
    this.tick++;
    this.time = this.tick * TICK;
    if (this.countdown !== null) {
      this.countdown -= TICK;
      if (this.countdown <= EPS) this.startWave(0);
    }
    if (this.nextWave > 0 && this.horn.open && this.horn.cooldown > 0) this.horn.cooldown = Math.max(0, this.horn.cooldown - TICK * this.hornRate());
    this.reflect();
    this.spawnDue();
    foeStep(this);
    this.move();
    if (this.nestHp <= 0) { this.finish('lose'); return; }
    this.indexFoes();
    minionStep(this);
    for (const t of this.towers) { towerStep(this, t); skillStep(this, t); }
    projectileStep(this);
    tideStep(this);
    trapStep(this);
    bubbleStep(this);
    zoneStep(this);
    this.hornStep();
    dotStep(this);
    this.sweep();
    this.closeWaves();
  }

  private finish(outcome: 'win' | 'lose'): void {
    if (this.outcome) return;
    if (this.boss) this.stats.bossTime = this.time - this.boss.spawnedAt;
    this.outcome = outcome;
    this.phase = 'over';
    this.emit({ type: 'end', outcome });
  }

  private spawnDue(): void {
    for (const w of this.active) {
      while (w.cursor < w.plan.spawns.length && this.foes.length < COMBAT.aliveCap) {
        const s = w.plan.spawns[w.cursor]!;
        if (w.started + s.t > this.time + EPS) break;
        w.cursor++;
        this.spawn(s.foe, s.entry, s.hp, w.index, 0, false, s.index, s.big);
      }
    }
    if (this.pending.length === 0) return;
    const keep: Pending[] = [];
    for (const p of this.pending) {
      if (p.at > this.time + EPS || this.foes.length >= COMBAT.aliveCap) { keep.push(p); continue; }
      this.spawn(p.foe, p.entry, p.hp, p.wave, 0, p.child, this.nextId);
    }
    this.pending = keep;
  }

  /** Twists of a wave still on the field; foes born from it carry them too. */
  modsOf(wave: number): readonly WaveMod[] { return this.config.waves[wave]?.mods ?? []; }

  spawn(type: FoeId, entry: number, hp: number, wave: number, at: number, child: boolean, laneIndex: number, big = false): Foe {
    const boss = isBossId(type), route = Math.min(entry, this.paths.length - 1);
    const p = (!boss && ENEMIES[type].fly ? this.air : this.paths)[route]!.at(at, this.pos);
    const lane = boss ? 0 : ([0, 6, -6] as const)[(laneIndex + this.rng.int(2)) % 3]!;
    const f = makeFoe(this.nextId++, type, { route, dist: at, x: p.x, y: p.y, tx: p.tx, ty: p.ty }, hp, wave, lane, child, this.modsOf(wave), big);
    this.foes.push(f);
    this.byId.set(f.id, f);
    if (type === 'foe_twin' && !child) pairUp(this, f);
    if (this.foes.length > this.stats.maxAlive) this.stats.maxAlive = this.foes.length;
    const first = !this.stats.seen.includes(type);
    if (first) this.stats.seen.push(type);
    this.emit({ type: 'spawn', foeId: f.id, foe: type, first });
    if (boss) {
      const d = BOSSES[type as keyof typeof BOSSES];
      const rounds = this.config.bossAdds ? d.adds.slice(0, this.config.bossAddRounds) : [];
      this.boss = { foeId: f.id, type, spawnedAt: this.time, fired: d.phases.map(() => false), casts: [], addsLeft: rounds.map((a, i) => ({ at: this.time + a.at, i })) };
      this.emit({ type: 'boss_spawn', foe: type });
    }
    return f;
  }

  queueGroup(g: { foe: EnemyId; count: number; spacing: number; entry?: number }, start: number, wave: number): number {
    for (let i = 0; i < g.count; i++) {
      this.pending.push({ at: start + i * g.spacing, foe: g.foe, entry: g.entry ?? 0, hp: ENEMIES[g.foe].hp * this.config.stageHp, wave, child: false });
    }
    return start + Math.max(0, g.count - 1) * g.spacing;
  }

  gap(a: Foe, b: Foe): number { return Math.hypot(a.x - b.x, a.y - b.y); }

  /** Slows a crab's attacks for a while. The strongest jam counts, and no crab is kept down for long. */
  jam(t: Tower, pct: number, dur: number, how: Jam = 'wave', cap: number = JAM.cap): boolean {
    const help = this.boostOf(t);
    if (help.calm || t.jamFree > 0) return false;
    dur = Math.min(dur * (1 - help.steady), cap - t.jamRun);
    if (dur <= EPS || (t.jamLeft > 0 && pct < t.jamPct)) return false;
    t.jamPct = pct; t.jamLeft = dur; t.jamHow = how;
    return true;
  }

  private move(): void {
    for (const f of this.foes) {
      const path = this.track(f);
      f.prevDist = f.dist;
      if (f.glide) { glideStep(this, f); continue; }
      if (this.wind || f.gale) f.gale = gust(this.wind, f.tx, f.ty);
      f.dist += speedOf(f) * TICK;
      if (f.dist >= path.length && this.sendBack(f, path)) continue;
      if (f.dist >= path.length) {
        f.alive = false;
        if (f.type === 'foe_thief' && !f.reborn) this.steal(f);
        this.nestHp = Math.max(0, this.nestHp - f.leak);
        this.touch();
        for (const w of this.active) if (w.index === f.wave) w.leaked = true;
        this.stats.leaks.push({ wave: f.wave, foe: f.type, hp: f.hp });
        const home = path.points.at(-1)!;
        if (f.leak) this.emit({ type: 'leak', foe: f.type, damage: f.leak, x: home[0], y: home[1] });
        if (this.nestHp <= 0) return;
        continue;
      }
      if (path.jumps.length) gateStep(this, f);
      this.settle(f);
    }
    this.sweep();
  }
  /** A thief takes coins instead of biting the nest. It can never take what is not there. */
  private steal(f: Foe): void {
    const amount = Math.min(Math.floor(this.cash), THIEF.steal);
    this.cash -= amount; this.stats.stolen += amount;
    this.emit({ type: 'steal', x: f.x, y: f.y, amount });
  }
  /** Coins for a kill, shown where it fell. */
  reward(amount: number, x: number, y: number): void {
    this.cash += amount; this.stats.earned += amount;
    this.emit({ type: 'coins', x, y, amount });
  }
  /** Once per battle a five-star hourglass turns time back for whoever is stepping into the nest, a boss included. */
  private sendBack(f: Foe, path: Path): boolean {
    if (this.stats.rewound || !this.towers.some((t) => t.unit === 'crab_hourglass' && t.star >= 5)) return false;
    this.stats.rewound = true;
    this.emit({ type: 'rewind', foeId: f.id, x: f.x, y: f.y });
    f.dist = f.prevDist = path.length * SKILL.hourglassBack;
    this.settle(f);
    return true;
  }
  /** How fast the horn comes back. Two hourglasses do no more than one. */
  hornRate(): number { return this.towers.some((t) => t.unit === 'crab_hourglass' && t.star >= 3) ? 1 + SKILL.hourglassHorn : 1; }
  /** Puts a foe's position back in line with how far it has come. */
  settle(f: Foe): void {
    const p = this.track(f).at(f.dist, this.pos);
    f.x = p.x; f.y = p.y; f.tx = p.tx; f.ty = p.ty;
    if (p.tx > 0.35) f.facing = 1; else if (p.tx < -0.35) f.facing = -1;
  }
  /** The road this foe is walking. */
  track(f: Foe): Path { return (f.fly ? this.air : this.paths)[f.route]!; }
  speedOf(f: Foe): number { return speedOf(f); }
  remaining(f: Foe): number { return this.track(f).length - f.dist; }
  armorOf(f: Foe, pen = 0): number { return f.meltLeft > 0 ? 0 : Math.max(0, Math.min(COMBAT.armorCap, f.armor + f.wall + f.buffPts - f.breakPts - pen)); }

  private indexFoes(): void {
    for (const c of this.grid) c.length = 0;
    for (const f of this.foes) this.grid[this.cell(f.x, f.y)]!.push(f);
  }
  private cell(x: number, y: number): number {
    const cx = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))), cy = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    return cy * COLS + cx;
  }
  /** Up to `max` living foes around a point, nearest first, in a fresh array. */
  near4(x: number, y: number, r: number, max: number, skip?: Foe): Foe[] {
    const d = (f: Foe) => (f.x - x) ** 2 + (f.y - y) ** 2;
    return this.within(x, y, r).filter((f) => f !== skip).sort((a, b) => d(a) - d(b) || a.id - b.id).slice(0, max);
  }
  /** Living foes within `r`, in a reused array. Copy it before calling this again. */
  within(x: number, y: number, r: number): Foe[] {
    const out = this.near;
    out.length = 0;
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(COLS - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(ROWS - 1, Math.floor((y + r) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      for (const f of this.grid[cy * COLS + cx]!) if (f.alive && (f.x - x) ** 2 + (f.y - y) ** 2 <= r * r) out.push(f);
    }
    return out;
  }

  // ---- What a crab is worth right now ---------------------------------------------------------

  statsOf(t: Tower): LevelStats { return t.host ? echoStats(this, t) : statsOf(t.unit, t.level, t.branch, t.star); }
  /** Night waves shorten every crab's reach while any of them is on the field. */
  reach(t: Tower, s: LevelStats = this.statsOf(t)): number { return s.everywhere ? EVERYWHERE : this.dim(s.range * (1 + this.boostOf(t).range + heightOf(this, t.x, t.y))); }
  /** Reach of something that helps other crabs, from where it would stand. Only the ground adds to it. */
  spread(x: number, y: number, range: number): number { return range * (1 + heightOf(this, x, y)); }
  dim(range: number): number { return this.dark ? range * (1 - MOD.night) : range; }
  /** What the supports around a crab lend it. Worked out again only after something changed. */
  boostOf(t: Tower): Boost { return (this.boosts ??= boostsOf(this)).get(t.host || t.id) ?? NO_BOOST; }
  /** Call when crabs, the nest or the light changed. */
  touch(): void { this.boosts = null; this.moved = true; }
  /** Attack speed multiplier, before jams. */
  rateOf(t: Tower): number { return (1 + t.haste + t.frenzy + Math.max(this.boostOf(t).haste, t.surgeLeft > 0 ? t.surge : 0)) * (1 - bogged(this, t.x, t.y)); }
  /** Damage multiplier from the supports around it and from the foes it has swallowed. */
  powerOf(t: Tower): number { return 1 + this.boostOf(t).damage + t.fed * DEVOUR.bonus; }
  private get dark(): boolean { return this.active.some((w) => w.plan.mods.includes('night')); }
  acquire(t: Tower, range: number): Foe | null { return acquire(this, t, range); }

  addZone(z: Omit<Zone, 'id' | 'dur'>): Zone {
    const zone = { ...z, id: this.nextId++, dur: z.left };
    this.zones.push(zone);
    return zone;
  }

  private hornStep(): void {
    const h = this.horn.pending;
    if (!h) return;
    h.left -= TICK;
    if (h.left > EPS) return;
    this.horn.pending = null;
    this.emit({ type: 'horn_hit', x: h.x, y: h.y });
    for (const f of [...this.within(h.x, h.y, HORN.radius)]) {
      if (f.plates > 0) { f.plates--; this.emit({ type: 'plate', foeId: f.id, x: f.x, y: f.y, left: f.plates }); continue; }
      this.hurt(f, HORN.damage * (1 - this.armorOf(f)), { key: 'horn', towerId: 0, form: 'horn', primary: false, via: 'horn', area: true });
      if (f.alive) slow(f, HORN.slow, HORN.slowDur);
    }
  }

  /** The only place that removes hit points. */
  hurt(f: Foe, amount: number, blow: Blow): void {
    if (!f.alive || amount <= 0) return;
    if (!blow.sure) {
      if (blow.via === 'fire' && spares(f, 'fire')) return;
      if (f.markLeft > 0) amount *= 1 + f.markPct;
      if (f.wetLeft > 0) amount *= 1 + f.soak;
      if (blow.area) amount *= f.soft;
      if (f.faint && (blow.via === 'hit' || blow.via === 'horn' || blow.via === 'pop')) amount *= GHOST.share;
      if (f.type === 'foe_frostling' && blow.via === 'fire') amount *= 1 + FROSTLING.fire;
    }
    for (const w of this.wards) if (!blow.sure && !f.boss && Math.hypot(f.x - w.x, f.y - w.y) <= w.r) { amount *= 1 - w.amount; break; }
    const dealt = Math.min(f.hp, amount);
    f.hp -= amount;
    f.sinceHit = 0;
    this.stats.damage[blow.key] = (this.stats.damage[blow.key] ?? 0) + dealt;
    const t = blow.towerId ? this.tower(blow.towerId) : undefined, owner = t && this.hostOf(t);
    if (owner) owner.damage += dealt;
    if (blow.form) this.emit({ type: 'hit', x: f.x, y: f.y, foeId: f.id, amount, form: blow.form, primary: blow.primary });
    // Splitters always come apart exactly once, even when a single blow would have killed them.
    if (f.type === 'foe_colossus' && f.hp > EPS) shed(this, f);
    const splits = f.type === 'foe_splitter' && !f.reborn && f.hp <= f.maxHp * SPLIT.at + EPS;
    if (!splits && f.hp > EPS) { if (f.boss) bossThresholds(this, f); return; }
    if (owner) owner.kills++;
    if (this.remaining(f) < LAST_STRETCH && !f.boss) this.stats.saves[blow.key] = (this.stats.saves[blow.key] ?? 0) + f.leak;
    if (splits) this.burst(f, 'foe_runner', SPLIT.children, ENEMIES.foe_runner.hp * SPLIT.hpShare * this.config.stageHp);
    else if (f.type === 'foe_carrier' && !f.reborn) this.burst(f, 'foe_swarm', CARRIER.children, ENEMIES.foe_swarm.hp * this.config.stageHp);
    else this.kill(f);
    onKill(this, f, blow, t);
  }

  /** Gone in one piece: nothing is left of it to come apart. */
  swallow(f: Foe, t: Tower): void {
    const key = this.keyOf(t);
    this.stats.damage[key] = (this.stats.damage[key] ?? 0) + f.hp;
    t.damage += f.hp; t.kills++;
    if (this.remaining(f) < LAST_STRETCH) this.stats.saves[key] = (this.stats.saves[key] ?? 0) + f.leak;
    this.emit({ type: 'devour', towerId: t.id, foe: f.type, size: f.maxHp, x: f.x, y: f.y });
    this.kill(f, true);
  }

  private kill(f: Foe, gone = false): void {
    f.alive = false;
    f.hp = 0;
    this.stats.kills++;
    if (f.boss) {
      if (this.boss?.foeId === f.id) { this.stats.bossTime = this.time - this.boss.spawnedAt; this.boss = null; }
      this.stats.bosses.push(f.type);
      this.emit({ type: 'boss_death', x: f.x, y: f.y, foe: f.type });
      bossGone(this);
    }
    this.emit({ type: 'death', foeId: f.id, foe: f.type, x: f.x, y: f.y, facing: f.facing });
    onFall(this, f, gone);
  }

  /** Falls apart without anybody having killed it. */
  wither(f: Foe): void { f.alive = false; f.hp = 0; this.emit({ type: 'death', foeId: f.id, foe: f.type, x: f.x, y: f.y, facing: f.facing }); }

  /** The parent is marked dead before any child exists, so it can never burst twice. */
  private burst(f: Foe, child: EnemyId, count: number, hp: number): void {
    this.kill(f);
    this.emit({ type: 'split', x: f.x, y: f.y, foe: f.type });
    const end = this.track(f).length - 2;
    for (let i = 0; i < count; i++) {
      const c = this.spawn(child, f.route, hp, f.wave, Math.max(0, Math.min(end, f.dist + (i - (count - 1) / 2) * 14)), true, i + 1);
      c.facing = f.facing;
    }
  }

  private sweep(): void {
    if (!this.foes.some((f) => !f.alive)) return;
    for (const f of this.foes) if (!f.alive) this.byId.delete(f.id);
    this.foes = this.foes.filter((f) => f.alive);
  }

  private closeWaves(): void {
    if (!this.active.length) return;
    this.active = this.active.filter((w) => {
      if (w.cursor < w.plan.spawns.length || this.foes.some((f) => f.wave === w.index) || this.pending.some((p) => p.wave === w.index)) return true;
      this.cash += w.plan.income;
      this.stats.earned += w.plan.income;
      this.emit({ type: 'wave_clear', index: w.index, income: w.plan.income });
      payday(this, w.index, w.leaked);
      return false;
    });
    if (this.nextWave >= this.config.waves.length && !this.active.length) { this.finish('win'); return; }
    this.deliver();
    if (this.active.length) return;
    this.phase = 'build';
    this.touch();
    this.zones = [];
    this.tides = [];
    this.forecast();
    this.countdown = this.config.waveDelay;
  }

  /** Hands out mid-battle gifts once every wave before their mark is clear, even if a later wave was called early. */
  private deliver(): void {
    const passed = (mark: number) => this.nextWave >= mark && !this.active.some((w) => w.index < mark);
    for (const g of this.config.grants) if (passed(g.wave) && !this.squad.includes(g.unit)) { this.squad.push(g.unit); this.emit({ type: 'grant', unit: g.unit }); }
    for (const u of this.config.unlocks) if (passed(u.wave) && u.feature === 'horn' && !this.horn.open) { this.horn.open = true; this.horn.cooldown = 0; this.emit({ type: 'unlock', feature: 'horn' }); }
  }

  /** Damage kept for the end screen, by form. */
  get cleared(): number { return this.nextWave - this.active.length; }

  // ---- Checkpoints ----------------------------------------------------------------------------

  /** Only between waves, when nothing is in flight. */
  checkpoint(): Checkpoint | null {
    if (this.phase !== 'build' || this.nextWave === 0) return null;
    return structuredClone({
      nextWave: this.nextWave, cash: this.cash, nestHp: this.nestHp, hornCooldown: this.horn.cooldown, hornUses: this.horn.uses, hornOpen: this.horn.open,
      squad: this.squad, time: this.time, stats: this.stats,
      towers: this.towers.map(({ unit, x, y, level, branch, spent, target, damage, skillT, earned, castT, holeT, fed, charge, picks }) => ({
        unit, x, y, level, branch, spent, target, damage, skillT, earned, castT, holeT, fed, charge, ...(picks.length ? { picks: picks.map((id) => this.towers.findIndex((t) => t.id === id)).filter((i) => i >= 0) } : {}),
      })),
      traps: this.traps.map((o) => ({ ...this.placeOf(o.towerId), x: o.x, y: o.y })),
      minions: this.minions.map((o) => ({ ...this.placeOf(o.towerId), x: o.x, y: o.y, facing: o.facing })),
    });
  }

  /** Where a crab, or a mirror's copy, stands in the list of towers. */
  private placeOf(id: number): { tower: number; echo?: number } {
    const tower = this.towers.findIndex((t) => t.id === id || t.echoes.some((e) => e.id === id)), echo = this.towers[tower]?.echoes.findIndex((e) => e.id === id) ?? -1;
    return echo >= 0 ? { tower, echo } : { tower };
  }

  static restore(config: BattleConfig, cp: Checkpoint): Battle {
    const b = new Battle(config);
    b.squad.splice(0, b.squad.length, ...cp.squad);
    b.nextWave = cp.nextWave; b.cash = cp.cash; b.nestHp = cp.nestHp;
    b.forecast(); b.events = [];
    b.horn = { open: cp.hornOpen, cooldown: cp.hornCooldown, uses: cp.hornUses, pending: null };
    b.tick = Math.round(cp.time / TICK); b.time = b.tick * TICK;
    b.stats = { ...emptyStats(), ...structuredClone(cp.stats) };
    for (const t of cp.towers) {
      const n = b.makeTower(t.unit, t.x, t.y, t.spent);
      Object.assign(n, { level: t.level, branch: t.branch, target: t.target, damage: t.damage, skillT: t.skillT ?? 0, earned: t.earned ?? 0, since: 0, castT: t.castT ?? 999, holeT: t.holeT ?? 999, fed: t.fed ?? 0, charge: t.charge ?? 0 });
      b.towers.push(n);
    }
    cp.towers.forEach((t, i) => { b.towers[i]!.picks = (t.picks ?? []).flatMap((k) => b.towers[k]?.id ?? []); });
    b.moved = true; b.reflect();
    const owner = (o: { tower: number; echo?: number }) => (o.echo === undefined ? b.towers[o.tower] : b.towers[o.tower]?.echoes[o.echo]);
    for (const o of cp.minions ?? []) { const t = owner(o), s = t && b.statsOf(t); if (t && s?.minion) { addMinion(b, t, s, { x: o.x, y: o.y, facing: o.facing }, 0); t.cooldown = s.period; } }
    for (const o of cp.traps ?? []) { const t = owner(o); if (t) b.traps.push({ id: b.newId(), towerId: t.id, x: o.x, y: o.y, big: !!b.statsOf(t).heavy, born: b.time }); }
    b.countdown = config.waveDelay;
    return b;
  }
}

const airOver = (paths: readonly Path[]): Path[] => paths.map((p) => new Path([p.points[0]!, p.points.at(-1)!]));
export const snap = (v: number): number => Math.round(v / PLACE.snap) * PLACE.snap;
