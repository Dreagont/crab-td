import { BOSSES, ENEMIES, isBossId } from '../data/enemies';
import { MAPS, pathsOf } from '../data/maps';
import { CARRIER, COMBAT, ECONOMY, HORN, MEDIC, PLACE, REGEN, SPLIT, TICK, WARDER } from '../data/rules';
import type { BattleConfig, BossPhase, Branch, EnemyId, FoeId, LevelStats, TargetMode, UnitId, WavePlan } from '../data/types';
import { UNITS, costTo, formOf, statsOf } from '../data/units';
import type { Path, PathPos } from './path';
import { Rng } from './rng';

const EPS = 1e-9;

export interface Dot { towerId: number; unit: UnitId; dps: number; left: number; key: string }
export interface Foe {
  id: number; type: FoeId; boss: boolean; route: 0 | 1;
  dist: number; prevDist: number; x: number; y: number; tx: number; ty: number; facing: 1 | -1;
  hp: number; maxHp: number; armor: number; speed: number; leak: number; wave: number; lane: number; child: boolean;
  slowPct: number; slowLeft: number; breakPts: number; breakLeft: number; buffPts: number; buffLeft: number;
  dots: Dot[]; sinceHit: number; skillT: number; warn: number; alive: boolean; age: number; dotShown: number;
}
export interface Tower {
  id: number; unit: UnitId; x: number; y: number; level: number; branch: Branch | null; spent: number; target: TargetMode;
  cooldown: number; windup: number; targetId: number; pause: number; shots: number; rampId: number; rampHits: number;
  jamPct: number; jamLeft: number; damage: number; kills: number; aimX: number; aimY: number; firedAt: number; moltAt: number;
}
interface Payload { damage: number; stats: LevelStats; towerId: number; key: string; form: string }
export interface Projectile extends Payload {
  id: number; kind: 'bolt' | 'pierce' | 'shell'; x: number; y: number; px: number; py: number;
  targetId: number; tx: number; ty: number; x0: number; y0: number; dx: number; dy: number;
  left: number; t: number; dur: number; hits: number[]; done: boolean;
}
export interface BossCast { phase: BossPhase; stage: 'warn' | 'active'; left: number; x: number; y: number }
export interface BossState { foeId: number; type: FoeId; spawnedAt: number; fired: boolean[]; casts: BossCast[]; addsLeft: { at: number; i: number }[] }
interface Pending { at: number; foe: FoeId; entry: 0 | 1; hp: number; wave: number; child: boolean }
interface ActiveWave { index: number; plan: WavePlan; cursor: number; started: number }
export interface LeakRecord { wave: number; foe: FoeId; hp: number }

export interface BattleStats {
  damage: Record<string, number>; spentOn: Record<string, number>; spent: number; refunded: number; earned: number; earlyBonus: number;
  leaks: LeakRecord[]; kills: number; hornUses: number; bossTime: number; placed: number; upgraded: number; sold: number;
  branches: string[]; seen: FoeId[]; maxAlive: number;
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
  | { type: 'spawn'; foeId: number; foe: FoeId; first: boolean }
  | { type: 'death'; foeId: number; foe: FoeId; x: number; y: number; facing: 1 | -1 }
  | { type: 'split'; x: number; y: number; foe: FoeId }
  | { type: 'heal'; x: number; y: number; radius: number }
  | { type: 'warder'; x: number; y: number; stage: 'warn' | 'on' }
  | { type: 'leak'; foe: FoeId; damage: number }
  | { type: 'horn_cast' | 'horn_hit'; x: number; y: number }
  | { type: 'wave_start'; index: number; bonus: number }
  | { type: 'wave_clear'; index: number; income: number }
  | { type: 'boss_spawn'; foe: FoeId }
  | { type: 'boss_warn' | 'boss_phase'; phase: BossPhase; x: number; y: number }
  | { type: 'boss_death'; x: number; y: number; foe: FoeId }
  | { type: 'grant'; unit: UnitId }
  | { type: 'unlock'; feature: 'horn' | 'branch' }
  | { type: 'end'; outcome: 'win' | 'lose' };

export type Issue =
  | 'over' | 'squad' | 'bounds' | 'path' | 'end' | 'prop' | 'overlap' | 'cap' | 'copies' | 'cash'
  | 'missing' | 'max' | 'locked' | 'branch' | 'horn_off' | 'horn_wait' | 'horn_used' | 'horn_path' | 'horn_empty' | 'no_wave' | 'spawning' | 'two_waves';
export type Result<T = object> = ({ ok: true } & T) | { ok: false; issue: Issue };
const no = (issue: Issue): { ok: false; issue: Issue } => ({ ok: false, issue });

export interface Checkpoint {
  nextWave: number; cash: number; nestHp: number; hornCooldown: number; hornUses: number; hornOpen: boolean; squad: UnitId[]; time: number;
  towers: { unit: UnitId; x: number; y: number; level: number; branch: Branch | null; spent: number; target: TargetMode; damage: number }[];
  stats: BattleStats;
}

const CELL = 70, COLS = 16, ROWS = 11;

export class Battle {
  readonly map;
  readonly paths: Path[];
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
  boss: BossState | null = null;
  active: ActiveWave[] = [];
  horn = { open: false, cooldown: HORN.firstReady as number, uses: HORN.uses as number, pending: null as null | { x: number; y: number; left: number } };
  stats: BattleStats = {
    damage: {}, spentOn: {}, spent: 0, refunded: 0, earned: 0, earlyBonus: 0, leaks: [], kills: 0, hornUses: 0, bossTime: 0,
    placed: 0, upgraded: 0, sold: 0, branches: [], seen: [], maxAlive: 0,
  };
  events: BattleEvent[] = [];
  /** Headless runs switch this off to skip building event objects. */
  record = true;

  private readonly rng: Rng;
  private nextId = 1;
  private pending: Pending[] = [];
  private readonly byId = new Map<number, Foe>();
  private readonly grid: Foe[][] = Array.from({ length: COLS * ROWS }, () => []);
  private readonly pos: PathPos = { x: 0, y: 0, tx: 1, ty: 0, seg: 0 };
  private readonly near: Foe[] = [];

  constructor(readonly config: BattleConfig) {
    this.map = MAPS[config.mapId]!;
    this.paths = pathsOf(config.mapId);
    this.squad = [...config.squad];
    this.cash = config.cash;
    this.nestHp = config.nestHp;
    this.horn.open = config.horn;
    this.rng = new Rng(config.seed);
  }

  private emit(e: BattleEvent): void { if (this.record) this.events.push(e); }
  drain(): BattleEvent[] { const e = this.events; this.events = []; return e; }

  // ---- Player actions -------------------------------------------------------------------------

  /** Geometry only: is this a legal spot, whatever the player can afford? */
  spotIssue(x: number, y: number, ignore?: number): Issue | null {
    const b = PLACE.bounds;
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return 'bounds';
    for (const p of this.paths) {
      for (const end of [p.points[0]!, p.points[p.points.length - 1]!]) {
        if (Math.hypot(x - end[0], y - end[1]) < PLACE.endRadius + PLACE.footprint) return 'end';
      }
      if (p.nearest(x, y).distance < PLACE.pathHalf + PLACE.footprint + PLACE.pathGap) return 'path';
    }
    for (const r of this.map.props) if (r.blocks && Math.hypot(x - r.x, y - r.y) < r.r + PLACE.footprint) return 'prop';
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

  place(unit: UnitId, rawX: number, rawY: number): Result<{ tower: Tower }> {
    const x = snap(rawX), y = snap(rawY);
    const issue = this.buyIssue(unit) ?? this.spotIssue(x, y);
    if (issue) return no(issue);
    const cost = costTo(unit, 0);
    this.pay(unit, null, cost);
    const tower = this.makeTower(unit, x, y, cost);
    this.towers.push(tower);
    this.stats.placed++;
    this.emit({ type: 'place', tower });
    return { ok: true, tower };
  }

  private makeTower(unit: UnitId, x: number, y: number, spent: number): Tower {
    return {
      id: this.nextId++, unit, x, y, level: 0, branch: null, spent, target: 'first', cooldown: 0.2, windup: 0, targetId: 0, pause: 0,
      shots: 0, rampId: 0, rampHits: 0, jamPct: 0, jamLeft: 0, damage: 0, kills: 0, aimX: 1, aimY: 0.4, firedAt: -9, moltAt: -9,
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
    if (this.cash < costTo(t.unit, next)) return 'cash';
    return null;
  }

  upgrade(id: number, branch?: Branch): Result<{ tower: Tower }> {
    const issue = this.upgradeIssue(id, branch);
    if (issue) return no(issue);
    const t = this.tower(id)!, cost = costTo(t.unit, t.level + 1);
    if (t.level === 2) t.branch = branch!;
    this.pay(t.unit, t.branch, cost);
    t.level++;
    t.spent += cost;
    this.stats.upgraded++;
    if (t.level === 3) {
      t.pause = COMBAT.moltPause;
      t.moltAt = this.time;
      t.shots = 0; t.rampId = 0; t.rampHits = 0;
      this.stats.branches.push(formOf(t.unit, t.branch));
      this.emit({ type: 'molt', tower: t });
    } else this.emit({ type: 'upgrade', tower: t });
    return { ok: true, tower: t };
  }

  refundOf(t: Tower): number { return Math.floor(t.spent * ECONOMY.refund + EPS); }

  sell(id: number): Result<{ refund: number }> {
    const t = this.tower(id);
    if (this.phase === 'over') return no('over');
    if (!t) return no('missing');
    const refund = this.refundOf(t);
    this.towers = this.towers.filter((o) => o !== t);
    this.cash += refund;
    this.stats.refunded += refund;
    this.stats.sold++;
    this.emit({ type: 'sell', x: t.x, y: t.y, refund, form: formOf(t.unit, t.branch) });
    return { ok: true, refund };
  }

  setTarget(id: number, mode: TargetMode): void { const t = this.tower(id); if (t) t.target = mode; }
  tower(id: number): Tower | undefined { return this.towers.find((t) => t.id === id); }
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
    this.active.push({ index, plan: this.config.waves[index]!, cursor: 0, started: this.time });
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
    if (this.nextWave > 0 && this.horn.open && this.horn.cooldown > 0) this.horn.cooldown = Math.max(0, this.horn.cooldown - TICK);
    this.spawnDue();
    this.foeSkills();
    this.move();
    if (this.nestHp <= 0) { this.finish('lose'); return; }
    this.indexFoes();
    for (const t of this.towers) this.towerStep(t);
    this.projectileStep();
    this.hornStep();
    this.dotStep();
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
        this.spawn(s.foe, s.entry, s.hp, w.index, 0, false, s.index);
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

  private spawn(type: FoeId, entry: 0 | 1, hp: number, wave: number, at: number, child: boolean, laneIndex: number): Foe {
    const def = isBossId(type) ? BOSSES[type] : ENEMIES[type];
    const boss = isBossId(type);
    const route = (this.paths.length > 1 ? entry : 0) as 0 | 1;
    const p = this.paths[route]!.at(at, this.pos);
    const lane = boss ? 0 : ([0, 6, -6] as const)[(laneIndex + this.rng.int(2)) % 3]!;
    const f: Foe = {
      id: this.nextId++, type, boss, route, dist: at, prevDist: at, x: p.x, y: p.y, tx: p.tx, ty: p.ty, facing: p.tx < -0.2 ? -1 : 1,
      hp, maxHp: hp, armor: def.armor, speed: def.speed, leak: def.leak, wave, lane, child,
      slowPct: 0, slowLeft: 0, breakPts: 0, breakLeft: 0, buffPts: 0, buffLeft: 0, dots: [], sinceHit: 99, skillT: 0, warn: 0, alive: true, age: 0, dotShown: 0,
    };
    this.foes.push(f);
    this.byId.set(f.id, f);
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

  private queueGroup(g: { foe: EnemyId; count: number; spacing: number; entry?: 0 | 1 }, start: number, wave: number): number {
    for (let i = 0; i < g.count; i++) {
      this.pending.push({ at: start + i * g.spacing, foe: g.foe, entry: g.entry ?? 0, hp: ENEMIES[g.foe].hp * this.config.stageHp, wave, child: false });
    }
    return start + Math.max(0, g.count - 1) * g.spacing;
  }

  private foeSkills(): void {
    for (const f of this.foes) {
      f.age += TICK;
      f.sinceHit += TICK;
      if (f.slowLeft > 0 && (f.slowLeft -= TICK) <= EPS) { f.slowLeft = 0; f.slowPct = 0; }
      if (f.breakLeft > 0 && (f.breakLeft -= TICK) <= EPS) { f.breakLeft = 0; f.breakPts = 0; }
      if (f.buffLeft > 0 && (f.buffLeft -= TICK) <= EPS) { f.buffLeft = 0; f.buffPts = 0; }
      if (f.type === 'foe_regenerator' && f.sinceHit >= REGEN.delay && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * REGEN.pct * TICK);
      else if (f.type === 'foe_medic') {
        f.skillT += TICK;
        if (f.skillT >= MEDIC.every - EPS) {
          f.skillT -= MEDIC.every;
          const hurt = this.companions(f, MEDIC.radius).filter((o) => o.hp < o.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id).slice(0, MEDIC.max);
          for (const o of hurt) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * MEDIC.pct);
          if (hurt.length) this.emit({ type: 'heal', x: f.x, y: f.y, radius: MEDIC.radius });
        }
      } else if (f.type === 'foe_warder') {
        f.skillT += TICK;
        if (f.warn === 0 && f.skillT >= WARDER.every - EPS) { f.warn = 1; this.emit({ type: 'warder', x: f.x, y: f.y, stage: 'warn' }); }
        if (f.warn === 1 && f.skillT >= WARDER.every + WARDER.warn - EPS) {
          f.warn = 0; f.skillT = 0;
          for (const o of this.companions(f, WARDER.radius).sort((a, b) => this.gap(f, a) - this.gap(f, b) || a.id - b.id).slice(0, WARDER.max)) {
            o.buffPts = WARDER.armor; o.buffLeft = WARDER.dur;
          }
          this.emit({ type: 'warder', x: f.x, y: f.y, stage: 'on' });
        }
      }
    }
    for (const w of this.wards) w.left -= TICK;
    if (this.wards.length) this.wards = this.wards.filter((w) => w.left > EPS);
    this.bossStep();
  }

  private gap(a: Foe, b: Foe): number { return Math.hypot(a.x - b.x, a.y - b.y); }
  /** Living creeps near `f`, never itself and never a boss. */
  private companions(f: Foe, r: number): Foe[] { return this.foes.filter((o) => o !== f && o.alive && !o.boss && this.gap(f, o) <= r); }

  private bossStep(): void {
    const b = this.boss;
    if (!b) return;
    const f = this.byId.get(b.foeId);
    if (!f || !f.alive) return;
    const def = BOSSES[b.type as keyof typeof BOSSES];
    b.addsLeft = b.addsLeft.filter((a) => {
      if (a.at > this.time + EPS) return true;
      let t = this.time;
      for (const g of def.adds[a.i]!.groups) t = this.queueGroup(g, t, f.wave) + 0.8;
      return false;
    });
    // One warning at a time, so two thresholds crossed by one hit still read clearly.
    const c = b.casts[0];
    if (!c) return;
    if (c.stage === 'warn') { c.x = f.x; c.y = f.y; }
    c.left -= TICK;
    if (c.left > EPS) return;
    if (c.stage === 'active') { b.casts.shift(); if (b.casts[0]) this.emit({ type: 'boss_warn', phase: b.casts[0].phase, x: f.x, y: f.y }); return; }
    const p = c.phase;
    if (p.kind === 'armor') { f.buffPts = p.amount; f.buffLeft = p.dur; }
    else if (p.kind === 'summon' && p.group && this.config.bossAdds) this.queueGroup(p.group, this.time, f.wave);
    else if (p.kind === 'jam') {
      const hit = this.towers.map((t) => ({ t, d: Math.hypot(t.x - f.x, t.y - f.y) })).filter((o) => o.d <= p.radius!).sort((a, z) => a.d - z.d || a.t.id - z.t.id).slice(0, p.maxTargets);
      for (const { t } of hit) { t.jamPct = p.amount; t.jamLeft = p.dur; }
    } else if (p.kind === 'ward') this.wards.push({ x: c.x, y: c.y, r: p.radius!, left: p.dur, amount: p.amount });
    else if (p.kind === 'enrage') { f.armor = 0; f.speed *= 1 + p.amount; }
    this.emit({ type: 'boss_phase', phase: p, x: c.x, y: c.y });
    c.stage = 'active';
    c.left = Math.max(p.dur, 0.2);
  }

  private move(): void {
    for (const f of this.foes) {
      const path = this.paths[f.route]!;
      f.prevDist = f.dist;
      f.dist += this.speedOf(f) * TICK;
      if (f.dist >= path.length) {
        f.alive = false;
        this.nestHp = Math.max(0, this.nestHp - f.leak);
        this.stats.leaks.push({ wave: f.wave, foe: f.type, hp: f.hp });
        this.emit({ type: 'leak', foe: f.type, damage: f.leak });
        if (this.nestHp <= 0) return;
        continue;
      }
      const p = path.at(f.dist, this.pos);
      f.x = p.x; f.y = p.y; f.tx = p.tx; f.ty = p.ty;
      if (p.tx > 0.35) f.facing = 1; else if (p.tx < -0.35) f.facing = -1;
    }
    this.sweep();
  }

  speedOf(f: Foe): number {
    const floor = f.boss ? COMBAT.bossSlowFloor : COMBAT.creepSlowFloor;
    return f.speed * Math.max(floor, 1 - f.slowPct);
  }
  remaining(f: Foe): number { return this.paths[f.route]!.length - f.dist; }
  armorOf(f: Foe, pen = 0): number { return Math.max(0, Math.min(COMBAT.armorCap, f.armor + f.buffPts - f.breakPts - pen)); }

  private indexFoes(): void {
    for (const c of this.grid) c.length = 0;
    for (const f of this.foes) this.grid[this.cell(f.x, f.y)]!.push(f);
  }
  private cell(x: number, y: number): number {
    const cx = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))), cy = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    return cy * COLS + cx;
  }
  /** Living foes within `r`, in a reused array. Copy it before calling this again. */
  private within(x: number, y: number, r: number): Foe[] {
    const out = this.near;
    out.length = 0;
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(COLS - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(ROWS - 1, Math.floor((y + r) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      for (const f of this.grid[cy * COLS + cx]!) if (f.alive && (f.x - x) ** 2 + (f.y - y) ** 2 <= r * r) out.push(f);
    }
    return out;
  }

  acquire(t: Tower, range: number): Foe | null {
    let best: Foe | null = null, s0 = 0, s1 = 0;
    for (const f of this.within(t.x, t.y, range)) {
      const rem = this.remaining(f);
      const a = t.target === 'first' ? rem : t.target === 'last' ? -rem : t.target === 'strong' ? -f.hp : Math.hypot(f.x - t.x, f.y - t.y);
      if (!best || a < s0 - EPS || (Math.abs(a - s0) <= EPS && (rem < s1 - EPS || (Math.abs(rem - s1) <= EPS && f.id < best.id)))) { best = f; s0 = a; s1 = rem; }
    }
    return best;
  }

  private towerStep(t: Tower): void {
    let rate = 1;
    if (t.jamLeft > 0) { rate = 1 - t.jamPct; if ((t.jamLeft -= TICK) <= EPS) { t.jamLeft = 0; t.jamPct = 0; } }
    if (t.pause > 0) { t.pause = Math.max(0, t.pause - TICK); return; }
    t.cooldown -= TICK * rate;
    const s = statsOf(t.unit, t.level, t.branch);
    if (t.windup > 0) {
      t.windup -= TICK * rate;
      if (t.windup <= EPS) { t.windup = 0; this.fire(t, s); }
      return;
    }
    if (t.cooldown > EPS) return;
    const target = this.foes.length ? this.acquire(t, s.range) : null;
    if (!target) { t.cooldown = 0; return; }
    t.cooldown += s.period;
    t.windup = s.windup;
    t.targetId = target.id;
    this.aim(t, target.x, target.y);
    this.emit({ type: 'windup', towerId: t.id });
  }

  private aim(t: Tower, x: number, y: number): void {
    const d = Math.hypot(x - t.x, y - t.y) || 1;
    t.aimX = (x - t.x) / d; t.aimY = (y - t.y) / d;
  }

  private fire(t: Tower, s: LevelStats): void {
    let target = this.byId.get(t.targetId) ?? null;
    if (!target || !target.alive || Math.hypot(target.x - t.x, target.y - t.y) > s.range + 12) target = this.acquire(t, s.range);
    // Nothing left to hit: the swing never happened, so the crab is ready again at once.
    if (!target) { t.cooldown = 0; return; }
    t.targetId = target.id;
    this.aim(t, target.x, target.y);
    t.firedAt = this.time;
    t.shots++;
    let damage = s.damage, big = false;
    if (s.nth && t.shots % s.nth.every === 0) { damage *= 1 + s.nth.bonus; big = true; }
    if (s.ramp) {
      t.rampHits = t.rampId === target.id ? t.rampHits + 1 : 0;
      t.rampId = target.id;
      damage *= 1 + Math.min(s.ramp.cap, s.ramp.step * t.rampHits);
    }
    const form = formOf(t.unit, t.branch);
    const p: Payload = { damage, stats: s, towerId: t.id, key: form, form };
    this.emit({ type: 'fire', towerId: t.id, form, kind: s.kind, x: t.x, y: t.y, tx: target.x, ty: target.y, range: s.range, cone: s.cone ?? 0, big });
    switch (s.kind) {
      case 'claw': this.strike(target, p, 1, true); return;
      case 'cone': {
        const half = Math.cos(((s.cone ?? 60) * Math.PI) / 360);
        const others = this.within(t.x, t.y, s.range).filter((f) => {
          if (f === target) return false;
          const d = Math.hypot(f.x - t.x, f.y - t.y) || 1;
          return ((f.x - t.x) * t.aimX + (f.y - t.y) * t.aimY) / d >= half - EPS;
        }).sort((a, b) => this.remaining(a) - this.remaining(b) || a.id - b.id).slice(0, s.maxTargets - 1);
        this.strike(target, p, 1, true);
        for (const f of others) this.strike(f, p, s.secondary, false);
        return;
      }
      case 'chain': {
        const hit: Foe[] = [target], pts: [number, number][] = [[t.x, t.y], [target.x, target.y]];
        while (hit.length < s.maxTargets) {
          const from = hit[hit.length - 1]!;
          let next: Foe | null = null, nd = Infinity;
          for (const f of this.within(from.x, from.y, s.bounce ?? 0)) {
            if (hit.includes(f)) continue;
            const d = this.gap(from, f);
            if (d < nd - EPS || (Math.abs(d - nd) <= EPS && next && f.id < next.id)) { next = f; nd = d; }
          }
          if (!next) break;
          hit.push(next);
          pts.push([next.x, next.y]);
        }
        this.emit({ type: 'chain', points: pts, form });
        hit.forEach((f, i) => this.strike(f, p, i === 0 ? 1 : s.secondary, i === 0));
        return;
      }
      default: this.launch(t, target, p);
    }
  }

  private launch(t: Tower, target: Foe, p: Payload): void {
    const s = p.stats, path = this.paths[target.route]!;
    const base = {
      ...p, id: this.nextId++, x: t.x, y: t.y, px: t.x, py: t.y, x0: t.x, y0: t.y, targetId: target.id, tx: target.x, ty: target.y,
      dx: 0, dy: 0, left: 0, t: 0, dur: 0, hits: [] as number[], done: false,
    };
    if (s.kind === 'bolt') { this.projectiles.push({ ...base, kind: 'bolt' }); return; }
    const d = Math.hypot(target.x - t.x, target.y - t.y);
    if (s.kind === 'shell') {
      const [lo, hi] = COMBAT.shellTime;
      const dur = lo + (hi - lo) * Math.min(1, d / s.range);
      const lead = path.at(target.dist + Math.min(this.speedOf(target), COMBAT.shellLead) * dur, this.pos);
      this.projectiles.push({ ...base, kind: 'shell', tx: lead.x, ty: lead.y, dur });
      return;
    }
    const lead = path.at(target.dist + (this.speedOf(target) * d) / s.speed!, this.pos);
    const ld = Math.hypot(lead.x - t.x, lead.y - t.y) || 1;
    this.projectiles.push({ ...base, kind: 'pierce', dx: (lead.x - t.x) / ld, dy: (lead.y - t.y) / ld, left: s.range + 20 });
  }

  private projectileStep(): void {
    if (!this.projectiles.length) return;
    for (const q of this.projectiles) {
      q.px = q.x; q.py = q.y;
      if (q.kind === 'bolt') this.boltStep(q);
      else if (q.kind === 'shell') {
        q.t += TICK;
        const k = Math.min(1, q.t / q.dur);
        q.x = q.x0 + (q.tx - q.x0) * k; q.y = q.y0 + (q.ty - q.y0) * k;
        if (q.t >= q.dur - EPS) { q.done = true; this.splash(q, q.tx, q.ty, null); }
      } else this.pierceStep(q);
    }
    this.projectiles = this.projectiles.filter((q) => !q.done);
  }

  private boltStep(q: Projectile): void {
    let f = this.byId.get(q.targetId);
    if (!f || !f.alive) {
      let best: Foe | undefined, bd = Infinity;
      for (const o of this.within(q.tx, q.ty, COMBAT.retarget)) { const d = Math.hypot(o.x - q.tx, o.y - q.ty); if (d < bd - EPS || (Math.abs(d - bd) <= EPS && best && o.id < best.id)) { best = o; bd = d; } }
      if (!best) { q.done = true; this.emit({ type: 'fizzle', x: q.x, y: q.y, form: q.form }); return; }
      f = best; q.targetId = f.id;
    }
    q.tx = f.x; q.ty = f.y;
    const d = Math.hypot(f.x - q.x, f.y - q.y), go = q.stats.speed! * TICK;
    if (d > go) { q.x += ((f.x - q.x) / d) * go; q.y += ((f.y - q.y) / d) * go; return; }
    q.x = f.x; q.y = f.y; q.done = true;
    if (q.stats.radius) this.splash(q, f.x, f.y, f);
    else this.strike(f, q, 1, true);
  }

  private pierceStep(q: Projectile): void {
    const go = Math.min(q.left, q.stats.speed! * TICK);
    const mx = q.x + (q.dx * go) / 2, my = q.y + (q.dy * go) / 2;
    const row = this.within(mx, my, go / 2 + COMBAT.pierceWidth + 2)
      .filter((f) => !q.hits.includes(f.id))
      .map((f) => ({ f, along: (f.x - q.x) * q.dx + (f.y - q.y) * q.dy, off: Math.abs((f.x - q.x) * -q.dy + (f.y - q.y) * q.dx) }))
      .filter((o) => o.off <= COMBAT.pierceWidth && o.along >= -COMBAT.pierceWidth / 2 && o.along <= go)
      .sort((a, b) => a.along - b.along || a.f.id - b.f.id);
    for (const { f } of row) {
      if (q.hits.length >= q.stats.maxTargets) break;
      this.strike(f, q, q.hits.length === 0 ? 1 : q.stats.secondary, q.hits.length === 0);
      q.hits.push(f.id);
    }
    q.x += q.dx * go; q.y += q.dy * go; q.left -= go;
    if (q.left <= EPS || q.hits.length >= q.stats.maxTargets) q.done = true;
  }

  /** Everyone within the blast, nearest first, up to the attack's target limit. */
  private splash(p: Payload, x: number, y: number, primary: Foe | null): void {
    const r = p.stats.radius ?? 0;
    const list = [...this.within(x, y, r)].sort((a, b) => (a === primary ? -1 : b === primary ? 1 : 0) || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y) || a.id - b.id).slice(0, p.stats.maxTargets);
    this.emit({ type: 'splash', x, y, r, form: p.form });
    list.forEach((f, i) => this.strike(f, p, i === 0 ? 1 : p.stats.secondary, i === 0));
  }

  /** One direct hit: damage first, then the attack's lasting effects. */
  private strike(f: Foe, p: Payload, share: number, primary: boolean): void {
    if (!f.alive) return;
    const s = p.stats;
    let raw = p.damage * share;
    if (s.vsSlowed && f.slowLeft > 0) raw *= 1 + s.vsSlowed;
    this.hurt(f, raw * (1 - this.armorOf(f, s.pen)), p.key, p.towerId, p.form, primary);
    if (!f.alive) return;
    if (s.slow) this.slow(f, s.slow.pct, s.slow.dur);
    if (s.armorBreak && s.armorBreak.pts >= f.breakPts) { f.breakPts = s.armorBreak.pts; f.breakLeft = s.armorBreak.dur; }
    if (s.dot) {
      const unit = p.form.replace(/_(base|a|b)$/, '') as UnitId;
      const mine = f.dots.find((d) => d.towerId === p.towerId);
      if (mine) { mine.dps = s.dot.dps; mine.left = s.dot.dur; mine.key = p.key; } else f.dots.push({ towerId: p.towerId, unit, dps: s.dot.dps, left: s.dot.dur, key: p.key });
    }
  }

  private slow(f: Foe, pct: number, dur: number): void {
    if (f.slowLeft > 0 && pct < f.slowPct) return;
    f.slowPct = pct; f.slowLeft = dur;
  }

  /** Acid: each tower keeps its own timer, but only the strongest one of a unit type deals damage. */
  private dotStep(): void {
    for (const f of this.foes) {
      if (!f.alive || !f.dots.length) continue;
      let best: Dot | null = null;
      for (const d of f.dots) if (!best || d.dps > best.dps) best = d;
      if (best) {
        const amount = best.dps * TICK * (1 - this.armorOf(f) * COMBAT.dotArmorShare);
        f.dotShown += amount;
        this.hurt(f, amount, best.key, best.towerId, '', false);
        if (f.dotShown >= 1 && this.tick % 15 === 0) { this.emit({ type: 'dot', x: f.x, y: f.y, foeId: f.id, amount: f.dotShown }); f.dotShown = 0; }
      }
      for (const d of f.dots) d.left -= TICK;
      f.dots = f.dots.filter((d) => d.left > EPS);
    }
  }

  private hornStep(): void {
    const h = this.horn.pending;
    if (!h) return;
    h.left -= TICK;
    if (h.left > EPS) return;
    this.horn.pending = null;
    this.emit({ type: 'horn_hit', x: h.x, y: h.y });
    for (const f of [...this.within(h.x, h.y, HORN.radius)]) {
      this.hurt(f, HORN.damage * (1 - this.armorOf(f)), 'horn', 0, 'horn', false);
      if (f.alive) this.slow(f, HORN.slow, HORN.slowDur);
    }
  }

  /** The only place that removes hit points. `form` is empty for damage that should not show a hit. */
  private hurt(f: Foe, amount: number, key: string, towerId: number, form: string, primary: boolean): void {
    if (!f.alive || amount <= 0) return;
    for (const w of this.wards) if (!f.boss && Math.hypot(f.x - w.x, f.y - w.y) <= w.r) { amount *= 1 - w.amount; break; }
    const dealt = Math.min(f.hp, amount);
    f.hp -= amount;
    f.sinceHit = 0;
    this.stats.damage[key] = (this.stats.damage[key] ?? 0) + dealt;
    const t = towerId ? this.tower(towerId) : undefined;
    if (t) t.damage += dealt;
    if (form) this.emit({ type: 'hit', x: f.x, y: f.y, foeId: f.id, amount, form, primary });
    // Splitters always come apart exactly once, even when a single blow would have killed them.
    if (f.type === 'foe_splitter' && f.hp <= f.maxHp * SPLIT.at + EPS) { this.burst(f, 'foe_runner', SPLIT.children, ENEMIES.foe_runner.hp * SPLIT.hpShare * this.config.stageHp); if (t) t.kills++; return; }
    if (f.hp > EPS) { if (f.boss) this.bossThresholds(f); return; }
    if (t) t.kills++;
    if (f.type === 'foe_carrier') { this.burst(f, 'foe_swarm', CARRIER.children, ENEMIES.foe_swarm.hp * this.config.stageHp); return; }
    this.kill(f);
  }

  private kill(f: Foe): void {
    f.alive = false;
    f.hp = 0;
    this.stats.kills++;
    if (f.boss) {
      if (this.boss?.foeId === f.id) { this.stats.bossTime = this.time - this.boss.spawnedAt; this.boss = null; }
      this.emit({ type: 'boss_death', x: f.x, y: f.y, foe: f.type });
    }
    this.emit({ type: 'death', foeId: f.id, foe: f.type, x: f.x, y: f.y, facing: f.facing });
  }

  /** The parent is marked dead before any child exists, so it can never burst twice. */
  private burst(f: Foe, child: EnemyId, count: number, hp: number): void {
    this.kill(f);
    this.emit({ type: 'split', x: f.x, y: f.y, foe: f.type });
    const end = this.paths[f.route]!.length - 2;
    for (let i = 0; i < count; i++) {
      const c = this.spawn(child, f.route, hp, f.wave, Math.max(0, Math.min(end, f.dist + (i - (count - 1) / 2) * 14)), true, i + 1);
      c.facing = f.facing;
    }
  }

  private bossThresholds(f: Foe): void {
    const b = this.boss;
    if (!b || b.foeId !== f.id) return;
    BOSSES[b.type as keyof typeof BOSSES].phases.forEach((phase, i) => {
      if (b.fired[i] || f.hp > f.maxHp * phase.at + EPS) return;
      b.fired[i] = true;
      b.casts.push({ phase, stage: 'warn', left: phase.telegraph, x: f.x, y: f.y });
      if (b.casts.length === 1) this.emit({ type: 'boss_warn', phase, x: f.x, y: f.y });
    });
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
      return false;
    });
    if (this.nextWave >= this.config.waves.length && !this.active.length) { this.finish('win'); return; }
    this.deliver();
    if (this.active.length) return;
    this.phase = 'build';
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
      towers: this.towers.map(({ unit, x, y, level, branch, spent, target, damage }) => ({ unit, x, y, level, branch, spent, target, damage })),
    });
  }

  static restore(config: BattleConfig, cp: Checkpoint): Battle {
    const b = new Battle(config);
    b.squad.splice(0, b.squad.length, ...cp.squad);
    b.nextWave = cp.nextWave; b.cash = cp.cash; b.nestHp = cp.nestHp;
    b.horn = { open: cp.hornOpen, cooldown: cp.hornCooldown, uses: cp.hornUses, pending: null };
    b.tick = Math.round(cp.time / TICK); b.time = b.tick * TICK;
    b.stats = structuredClone(cp.stats);
    for (const t of cp.towers) {
      const n = b.makeTower(t.unit, t.x, t.y, t.spent);
      Object.assign(n, { level: t.level, branch: t.branch, target: t.target, damage: t.damage });
      b.towers.push(n);
    }
    b.countdown = config.waveDelay;
    return b;
  }
}

export const snap = (v: number): number => Math.round(v / PLACE.snap) * PLACE.snap;
