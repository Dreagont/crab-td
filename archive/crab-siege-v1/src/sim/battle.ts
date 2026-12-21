import { COMBAT, PROGRESSION, TIME_WARNING, ULTI, WALLET } from '../data/rules';
import { ALLIES, fighterDef } from '../data/units';
import type { AllyId, Anchor, EnemyId, FighterDef, FighterId, StageDef, ThirdHit } from '../data/types';
import { Rng } from './rng';

export type Side = 'ally' | 'enemy';
export type FighterState = 'spawn' | 'advance' | 'windup' | 'impact' | 'recover' | 'dead';
export type TargetRef = number | 'base' | null;

export interface Fighter {
  id: number;
  side: Side;
  def: FighterDef;
  x: number;
  prevX: number;
  hp: number;
  maxHp: number;
  damage: number;
  state: FighterState;
  /** Ticks left in the state, and how long the state lasts in total. */
  stateT: number;
  stateDur: number;
  target: TargetRef;
  attacks: number;
  stunT: number;
  slowT: number;
  slowMul: number;
  dashCd: number;
  dashing: boolean;
  moving: boolean;
  skillCd: number;
  /** True while windup/impact/recover belong to the boss skill. */
  usingSkill: boolean;
  skillTargets: number[];
}

export interface Projectile {
  id: number;
  side: Side;
  source: FighterId;
  x: number;
  prevX: number;
  startX: number;
  speed: number;
  damage: number;
  target: number | 'base';
  targetX: number;
  third: ThirdHit | null;
  isSkill: boolean;
}

export type SpawnFail = 'money' | 'cooldown' | 'cap' | 'over' | 'empty';
export type UltiFail = 'none' | 'charging' | 'no_target' | 'over' | 'active';
export type Outcome = 'win' | 'lose' | 'abandon';
export type LoseReason = 'base' | 'timeout';

export type BattleEvent =
  | { type: 'spawn'; id: number; side: Side; def: FighterId; x: number }
  | { type: 'windup'; id: number; skill: boolean }
  | { type: 'telegraph'; id: number; def: FighterId; kind: 'sweep' | 'volley'; duration: number; x: number; reach: number; targets: number[] }
  | { type: 'strike'; id: number; def: FighterId; side: Side; x: number; skill: boolean }
  | { type: 'shot'; projectile: number; from: number; def: FighterId; x: number }
  | { type: 'hit'; id: number; side: Side; source: FighterId; x: number; damage: number; melee: boolean }
  | { type: 'block'; id: number; source: FighterId; x: number }
  | { type: 'fizzle'; source: FighterId; x: number }
  | { type: 'slow'; x: number; radius: number; source: FighterId; ids: number[] }
  | { type: 'chain'; from: number; to: number; x1: number; x2: number }
  | { type: 'dash'; id: number }
  | { type: 'death'; id: number; def: FighterId; side: Side; x: number }
  | { type: 'base_hit'; side: Side; damage: number; source: FighterId }
  | { type: 'base_guarded'; side: Side }
  | { type: 'wave'; index: number }
  | { type: 'boss'; warning: string }
  | { type: 'boss_down' }
  | { type: 'grant'; unit: AllyId }
  | { type: 'ulti_ready' }
  | { type: 'ulti_trial' }
  | { type: 'ulti_cast'; x: number }
  | { type: 'ulti_blast'; x: number; hits: number }
  | { type: 'wallet_up' }
  | { type: 'time_warning' }
  | { type: 'end'; outcome: Outcome };

export interface Slot {
  unit: AllyId | null;
  level: number;
  cdT: number;
  cdDur: number;
}

export interface BattleConfig {
  stage: StageDef;
  units: ReadonlyArray<AllyId | null>;
  levels: Partial<Record<AllyId, number>>;
  hero: AllyId | null;
  seed: number;
}

export interface BattleStats {
  spawned: Partial<Record<AllyId, number>>;
  lost: number;
  kills: number;
  damageTaken: Partial<Record<FighterId, number>>;
  blocked: number;
  cappedTicks: number;
  ultis: number;
}

const ticks = (seconds: number): number => Math.max(1, Math.round(seconds * COMBAT.tickRate));
const DT = 1 / COMBAT.tickRate;

/**
 * One battle. Pure and deterministic: the same config, the same inputs at the same ticks
 * give the same result. It knows nothing about pixels, frames or the DOM.
 */
export class Battle {
  readonly stage: StageDef;
  readonly slots: Slot[];
  readonly base: Record<Side, { hp: number; maxHp: number }>;
  readonly stats: BattleStats = {
    spawned: {}, lost: 0, kills: 0, damageTaken: {}, blocked: 0, cappedTicks: 0, ultis: 0,
  };
  tick = 0;
  fighters: Fighter[] = [];
  projectiles: Projectile[] = [];
  events: BattleEvent[] = [];

  sand: number = WALLET.start;
  walletUpgraded = false;
  firstSpawnTick: number | null = null;

  hero: AllyId | null;
  ultiCharge = 0;
  ultiTrial = false;
  ulti: { phase: 'gather' | 'pull'; t: number; x: number } | null = null;

  wavesReleased = 0;
  bossTriggered = false;
  bossDefeated = false;
  outcome: Outcome | null = null;
  loseReason: LoseReason | null = null;

  private readonly rng: Rng;
  private nextId = 1;
  private readonly waveDone: boolean[];
  private queue: { due: number; unit: EnemyId; boss: boolean }[] = [];
  private bossIds: number[] = [];
  private bossSpawnTick = 0;
  private addsReleased = 0;
  private nextReinforceTick = 0;
  private grantDone = false;
  private trialDone = false;
  private warned = false;

  constructor(cfg: BattleConfig) {
    this.stage = cfg.stage;
    this.hero = cfg.hero;
    this.rng = new Rng(cfg.seed);
    this.slots = Array.from({ length: 4 }, (_, i) => {
      const unit = cfg.units[i] ?? null;
      return { unit, level: unit ? cfg.levels[unit] ?? 1 : 1, cdT: 0, cdDur: 1 };
    });
    this.base = {
      ally: { hp: cfg.stage.allyBaseHp, maxHp: cfg.stage.allyBaseHp },
      enemy: { hp: cfg.stage.enemyBaseHp, maxHp: cfg.stage.enemyBaseHp },
    };
    this.waveDone = cfg.stage.waves.map(() => false);
  }

  // ---------------------------------------------------------------- queries

  get time(): number { return this.tick * DT; }
  get income(): number { return this.walletUpgraded ? WALLET.upgrade.income : WALLET.income; }
  get sandCap(): number { return this.walletUpgraded ? WALLET.upgrade.cap : WALLET.cap; }
  get timeLeft(): number | null {
    return this.stage.timeLimit === null ? null : Math.max(0, this.stage.timeLimit - this.time);
  }
  get allWavesOut(): boolean { return this.waveDone.every(Boolean) && this.queue.length === 0; }
  get bossActive(): boolean { return this.bossTriggered && !this.bossDefeated; }
  get bosses(): Fighter[] { return this.fighters.filter((f) => this.bossIds.includes(f.id)); }
  get ultiUsable(): boolean { return this.hero !== null || this.ultiTrial; }
  get ultiReady(): boolean { return this.ultiUsable && this.ultiCharge >= 1 && !this.ulti; }
  get queued(): number { return this.queue.length; }

  count(side: Side): number {
    let n = 0;
    for (const f of this.fighters) if (f.side === side && f.state !== 'dead') n++;
    return n;
  }
  byId(id: number): Fighter | undefined { return this.fighters.find((f) => f.id === id); }

  /** X of the foremost living unit of a side, or null. */
  front(side: Side): number | null {
    let best: number | null = null;
    for (const f of this.fighters) {
      if (f.side !== side || f.state === 'dead') continue;
      if (best === null || (side === 'ally' ? f.x > best : f.x < best)) best = f.x;
    }
    return best;
  }

  /** Whether a base currently refuses lethal (tutorial) or any (boss alive) damage. */
  baseGuard(side: Side): 'none' | 'floor' | 'immune' {
    if (side === 'enemy') {
      if (this.bossActive) return 'immune';
      if (this.stage.holdBaseUntilWaves && !this.allWavesOut) return 'floor';
    } else if (this.stage.allyFloorBeforeFirstSpawn && this.firstSpawnTick === null) return 'floor';
    return 'none';
  }

  spawnCheck(slotIndex: number): SpawnFail | null {
    const slot = this.slots[slotIndex];
    if (this.outcome) return 'over';
    if (!slot?.unit) return 'empty';
    if (slot.cdT > 0) return 'cooldown';
    if (this.sand < ALLIES[slot.unit].cost) return 'money';
    if (this.count('ally') >= COMBAT.unitCap) return 'cap';
    return null;
  }

  // ---------------------------------------------------------------- player input

  /** Money and cooldown change together or not at all. */
  spawn(slotIndex: number): SpawnFail | null {
    const fail = this.spawnCheck(slotIndex);
    if (fail) return fail;
    const slot = this.slots[slotIndex]!;
    const def = ALLIES[slot.unit!];
    this.sand -= def.cost;
    slot.cdT = slot.cdDur = ticks(def.cooldown);
    this.addFighter('ally', def, slot.level);
    this.stats.spawned[def.id] = (this.stats.spawned[def.id] ?? 0) + 1;
    this.firstSpawnTick ??= this.tick;
    return null;
  }

  canUpgradeWallet(): boolean {
    return !this.outcome && this.stage.walletUpgrade && !this.walletUpgraded && this.sand >= WALLET.upgrade.cost;
  }
  upgradeWallet(): boolean {
    if (!this.canUpgradeWallet()) return false;
    this.sand -= WALLET.upgrade.cost;
    this.walletUpgraded = true;
    this.emit({ type: 'wallet_up' });
    return true;
  }

  /** Where the black hole would open now, or null if it would touch nobody. */
  ultiAim(): number | null {
    const enemyFront = this.front('enemy');
    if (enemyFront === null) return null;
    const front = this.front('ally') ?? enemyFront - COMBAT.contactGap;
    const x = Math.min(front + ULTI.centerAhead, COMBAT.laneLength);
    return this.living('enemy').some((f) => Math.abs(f.x - x) <= ULTI.radius) ? x : null;
  }

  castUlti(): UltiFail | null {
    if (this.outcome) return 'over';
    if (!this.ultiUsable) return 'none';
    if (this.ulti) return 'active';
    if (this.ultiCharge < 1) return 'charging';
    const x = this.ultiAim();
    if (x === null) return 'no_target';
    this.ultiCharge = 0;
    this.stats.ultis++;
    this.ulti = { phase: 'gather', t: ticks(ULTI.gather), x };
    if (this.hero === null) this.ultiTrial = false; // the loan covers one cast
    this.emit({ type: 'ulti_cast', x });
    return null;
  }

  abandon(): void { if (!this.outcome) this.finish('abandon'); }

  // ---------------------------------------------------------------- simulation

  step(): void {
    if (this.outcome) return;
    this.tick++;
    for (const f of this.fighters) f.prevX = f.x;
    for (const p of this.projectiles) p.prevX = p.x;

    this.runSchedule();
    this.runEconomy();
    this.runUlti();
    // Creation order is the tie-break everywhere, so results never depend on frame rate.
    for (const f of [...this.fighters]) if (f.state !== 'dead') this.stepFighter(f);
    this.projectiles = this.projectiles.filter((p) => !this.stepProjectile(p));

    if (this.bossActive && !this.queue.some((q) => q.boss) && this.bosses.every((b) => b.state === 'dead')) {
      this.bossDefeated = true;
      this.emit({ type: 'boss_down' });
    }
    this.fighters = this.fighters.filter((f) => f.state !== 'dead');
    this.checkResult();
  }

  private emit(e: BattleEvent): void { this.events.push(e); }
  private living(side: Side): Fighter[] {
    return this.fighters.filter((f) => f.side === side && f.state !== 'dead');
  }

  private anchorReached(anchor: Anchor, at: number): boolean {
    const origin = anchor === 'start' ? 0 : this.firstSpawnTick;
    return origin !== null && this.tick >= origin + Math.round(at * COMBAT.tickRate);
  }

  private enqueue(units: readonly EnemyId[], spacing: number, boss = false): void {
    units.forEach((unit, i) => {
      this.queue.push({ due: this.tick + Math.round(i * spacing * COMBAT.tickRate), unit, boss });
    });
  }

  private runSchedule(): void {
    const s = this.stage;
    s.waves.forEach((w, i) => {
      if (this.waveDone[i] || !this.anchorReached(w.anchor, w.at)) return;
      this.waveDone[i] = true;
      this.wavesReleased++;
      this.enqueue(w.units, w.spacing);
      this.emit({ type: 'wave', index: i });
    });

    if (s.boss && !this.bossTriggered) {
      const e = this.base.enemy;
      if (this.tick >= s.boss.at * COMBAT.tickRate || e.hp <= e.maxHp * s.boss.baseHpPct) {
        this.bossTriggered = true;
        this.bossSpawnTick = this.tick;
        this.enqueue(s.boss.units, s.boss.spacing, true);
        this.emit({ type: 'boss', warning: s.boss.warning });
      }
    }
    if (s.boss && this.bossActive && this.addsReleased < s.boss.adds.max
      && this.tick >= this.bossSpawnTick + (this.addsReleased + 1) * s.boss.adds.interval * COMBAT.tickRate) {
      this.addsReleased++;
      this.enqueue(s.boss.adds.units, 0.8);
    }

    const r = s.reinforce;
    if (r && !this.bossActive && this.tick >= Math.max(r.from * COMBAT.tickRate, this.nextReinforceTick)
      && this.count('enemy') + this.queue.length <= r.maxAlive) {
      this.nextReinforceTick = this.tick + r.every * COMBAT.tickRate;
      this.enqueue(r.units, 0.8);
    }

    if (s.grant && !this.grantDone && this.anchorReached(s.grant.anchor, s.grant.at)) {
      this.grantDone = true;
      const unit = s.grant.unit;
      const free = this.slots.find((slot) => slot.unit === null);
      if (free && !this.slots.some((slot) => slot.unit === unit)) {
        free.unit = unit;
        this.emit({ type: 'grant', unit });
      }
    }
    if (s.trialUlti && !this.trialDone && this.anchorReached(s.trialUlti.anchor, s.trialUlti.at)) {
      this.trialDone = true;
      if (this.hero === null) {
        this.ultiTrial = true;
        this.ultiCharge = 1;
        this.emit({ type: 'ulti_trial' });
      }
    }

    // Queued enemies wait for room instead of vanishing.
    let room = COMBAT.unitCap - this.count('enemy');
    this.queue = this.queue.filter((q) => {
      if (q.due > this.tick || room <= 0) return true;
      room--;
      const f = this.addFighter('enemy', fighterDef(q.unit), 1);
      if (q.boss) this.bossIds.push(f.id);
      return false;
    });

    if (s.timeLimit !== null && !this.warned && s.timeLimit - this.time <= TIME_WARNING) {
      this.warned = true;
      this.emit({ type: 'time_warning' });
    }
  }

  private runEconomy(): void {
    this.sand = Math.min(this.sandCap, this.sand + this.income * DT);
    if (this.sand >= this.sandCap) this.stats.cappedTicks++;
    for (const slot of this.slots) if (slot.cdT > 0) slot.cdT--;

    const engaged = this.count('ally') > 0 && this.count('enemy') > 0;
    if (this.hero !== null && engaged && this.ultiCharge < 1 && !this.ulti) {
      this.ultiCharge += DT / ULTI.chargeTime;
      if (this.ultiCharge > 1 - 1e-9) {
        this.ultiCharge = 1;
        this.emit({ type: 'ulti_ready' });
      }
    }
  }

  private runUlti(): void {
    const u = this.ulti;
    if (!u) return;
    const victims = this.living('enemy').filter((f) => Math.abs(f.x - u.x) <= ULTI.radius);
    if (u.phase === 'pull') {
      const line = (this.front('ally') ?? 0) + COMBAT.contactGap;
      for (const f of victims) {
        if (f.def.boss) continue;
        // Pulled towards the centre, but never through the allied line.
        const goal = Math.max(u.x, line + f.def.body);
        f.x += (goal - f.x) * ULTI.pullRate;
      }
    }
    if (--u.t > 0) return;
    if (u.phase === 'gather') {
      u.phase = 'pull';
      u.t = ticks(ULTI.pull);
      return;
    }
    this.ulti = null;
    for (const f of victims) {
      f.stunT = Math.max(f.stunT, ticks(f.def.boss ? ULTI.bossStun : ULTI.stun));
      this.hurt(f, ULTI.damage, ULTI.hero, false);
    }
    this.emit({ type: 'ulti_blast', x: u.x, hits: victims.length });
  }

  private addFighter(side: Side, def: FighterDef, level: number): Fighter {
    const mul = 1 + PROGRESSION.statPerLevel * (level - 1);
    const x = side === 'ally' ? 0 : COMBAT.laneLength;
    const hp = Math.round(def.hp * mul);
    const f: Fighter = {
      id: this.nextId++, side, def, x, prevX: x,
      hp, maxHp: hp, damage: def.damage * mul,
      state: 'spawn', stateT: ticks(COMBAT.spawnTime), stateDur: ticks(COMBAT.spawnTime),
      target: null, attacks: 0, stunT: 0, slowT: 0, slowMul: 1,
      dashCd: 0, dashing: false, moving: false,
      skillCd: def.boss ? ticks(def.boss.skill.firstDelay) : 0, usingSkill: false, skillTargets: [],
    };
    this.fighters.push(f);
    this.emit({ type: 'spawn', id: f.id, side, def: def.id, x });
    return f;
  }

  private setState(f: Fighter, state: FighterState, seconds: number): void {
    f.state = state;
    f.stateT = f.stateDur = state === 'advance' ? 0 : ticks(seconds);
  }

  private reaches(f: Fighter, other: Fighter, range: number): boolean {
    return Math.abs(other.x - f.x) - other.def.body - f.def.body <= range;
  }

  /** Nearest living opponent in range; a blocker standing right behind it takes priority. */
  private findTarget(f: Fighter): TargetRef {
    const foes = this.living(f.side === 'ally' ? 'enemy' : 'ally');
    const inRange = foes.filter((o) => this.reaches(f, o, f.def.range));
    if (inRange.length > 0) {
      const dist = (o: Fighter) => Math.abs(o.x - f.x);
      const nearest = Math.min(...inRange.map(dist));
      const isShield = (o: Fighter) => Number(o.def.shieldTaken !== undefined);
      return inRange
        .filter((o) => dist(o) <= nearest + COMBAT.blockerPreference)
        .sort((a, b) => isShield(b) - isShield(a) || dist(a) - dist(b) || a.id - b.id)[0]!.id;
    }
    // Any living opponent stands between us and their base, so the base comes last.
    const toBase = f.side === 'ally' ? COMBAT.laneLength - f.x : f.x;
    const blocked = foes.some((o) => Math.abs(o.x - f.x) <= toBase);
    return !blocked && toBase <= Math.max(f.def.range, COMBAT.baseStandoff) ? 'base' : null;
  }

  private stepFighter(f: Fighter): void {
    f.moving = false;
    if (f.slowT > 0 && --f.slowT === 0) f.slowMul = 1;
    if (f.stunT > 0) { f.stunT--; return; }
    if (f.skillCd > 0) f.skillCd--;
    if (f.dashCd > 0) f.dashCd--;

    switch (f.state) {
      case 'spawn':
        if (--f.stateT <= 0) this.setState(f, 'advance', 0);
        return;
      case 'advance': {
        if (this.tryBossSkill(f)) return;
        const target = this.findTarget(f);
        if (target === null) { this.advance(f); return; }
        f.target = target;
        f.dashing = false;
        this.setState(f, 'windup', f.def.windup);
        this.emit({ type: 'windup', id: f.id, skill: false });
        return;
      }
      case 'windup':
        if (--f.stateT > 0) return;
        if (f.usingSkill) this.resolveSkill(f); else this.resolveAttack(f);
        this.setState(f, 'impact', f.def.impactHold);
        return;
      case 'impact':
        if (--f.stateT > 0) return;
        this.setState(f, 'recover', f.usingSkill ? 0.7 : f.def.period - f.def.windup - f.def.impactHold);
        return;
      case 'recover':
        if (--f.stateT > 0) return;
        f.usingSkill = false;
        this.setState(f, 'advance', 0);
        return;
      case 'dead':
        return;
    }
  }

  private advance(f: Fighter): void {
    const dir = f.side === 'ally' ? 1 : -1;
    let gapToFoe = Infinity;
    for (const o of this.living(f.side === 'ally' ? 'enemy' : 'ally')) {
      gapToFoe = Math.min(gapToFoe, (o.x - f.x) * dir - COMBAT.contactGap - o.def.body - f.def.body);
    }
    const dash = f.def.dash;
    if (dash && !f.dashing && f.dashCd === 0 && gapToFoe < dash.trigger) {
      f.dashing = true;
      f.dashCd = ticks(dash.cooldown);
      this.emit({ type: 'dash', id: f.id });
    }
    let stepLen = f.def.speed * DT * f.slowMul * (f.dashing && dash ? dash.speedMul : 1);
    const toBase = (dir === 1 ? COMBAT.laneLength - f.x : f.x) - COMBAT.baseStandoff;
    stepLen = Math.min(stepLen, gapToFoe, toBase);

    const behind = f.def.boss?.keepBehind;
    if (behind) {
      const lead = this.fighters.find((o) => o.def.id === behind.id && o.state !== 'dead');
      if (lead) stepLen = Math.min(stepLen, (lead.x - f.x) * dir - behind.distance);
    }
    if (stepLen <= 0) return;
    f.x += stepLen * dir;
    f.moving = true;
  }

  private tryBossSkill(f: Fighter): boolean {
    const skill = f.def.boss?.skill;
    if (!skill || f.skillCd > 0) return false;
    const targets = this.living(f.side === 'ally' ? 'enemy' : 'ally')
      .filter((o) => this.reaches(f, o, skill.reach))
      .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x) || a.id - b.id);
    if (targets.length === 0) return false;
    f.usingSkill = true;
    f.skillCd = ticks(skill.cooldown);
    f.skillTargets = [];
    if (skill.kind === 'volley') {
      // Nearest, farthest, then one at random: the back line is threatened and a shield answers it.
      const rest = [...targets];
      const picks = [rest.shift()!];
      if (rest.length) picks.push(rest.pop()!);
      if (rest.length) picks.push(rest[this.rng.int(rest.length)]!);
      f.skillTargets = Array.from({ length: skill.shots }, (_, i) => picks[i % picks.length]!.id);
    }
    this.setState(f, 'windup', skill.telegraph);
    this.emit({
      type: 'telegraph', id: f.id, def: f.def.id, kind: skill.kind,
      duration: skill.telegraph, x: f.x, reach: skill.reach, targets: f.skillTargets,
    });
    return true;
  }

  private resolveSkill(f: Fighter): void {
    const skill = f.def.boss!.skill;
    this.emit({ type: 'strike', id: f.id, def: f.def.id, side: f.side, x: f.x, skill: true });
    if (skill.kind === 'sweep') {
      for (const o of this.living(f.side === 'ally' ? 'enemy' : 'ally')) {
        if (this.reaches(f, o, skill.reach)) this.hurt(o, skill.damage, f.def.id, true);
      }
      return;
    }
    f.skillTargets.forEach((id, i) => {
      const t = this.byId(id);
      if (t) this.shoot(f, t, skill.damage, null, true, i * 14);
    });
  }

  private resolveAttack(f: Fighter): void {
    let target = f.target;
    const still = typeof target === 'number' ? this.byId(target) : undefined;
    // Dead, out of reach, or a base that got a defender meanwhile: look again before hitting.
    if (!still || still.state === 'dead' || !this.reaches(f, still, f.def.range)) target = this.findTarget(f);
    if (target === null) return;
    f.attacks++;
    const third = f.def.thirdHit && f.attacks % 3 === 0 ? f.def.thirdHit : null;
    const foe = typeof target === 'number' ? this.byId(target)! : null;

    if (f.def.attack === 'projectile') {
      this.shoot(f, foe, f.damage, third, false, 0);
      return;
    }
    this.emit({ type: 'strike', id: f.id, def: f.def.id, side: f.side, x: f.x, skill: false });
    if (!foe) { this.hurtBase(f.side === 'ally' ? 'enemy' : 'ally', f.damage, f.def.id); return; }
    const mul = foe.def.shieldTaken !== undefined ? f.def.vsShield ?? 1 : 1;
    this.hurt(foe, f.damage * mul, f.def.id, true);
    const cleave = f.def.cleave;
    if (!cleave) return;
    this.living(foe.side)
      .filter((o) => o !== foe && Math.abs(o.x - foe.x) <= cleave.reach)
      .sort((a, b) => Math.abs(a.x - foe.x) - Math.abs(b.x - foe.x) || a.id - b.id)
      .slice(0, cleave.extraTargets)
      .forEach((o) => this.hurt(o, f.damage, f.def.id, true));
  }

  private shoot(f: Fighter, foe: Fighter | null, damage: number, third: ThirdHit | null, isSkill: boolean, lag: number): void {
    const x = f.x - (f.side === 'ally' ? lag : -lag);
    const p: Projectile = {
      id: this.nextId++, side: f.side, source: f.def.id, x, prevX: x, startX: x,
      speed: f.def.projectileSpeed ?? 400, damage, third, isSkill,
      target: foe ? foe.id : 'base',
      targetX: foe ? foe.x : f.side === 'ally' ? COMBAT.laneLength : 0,
    };
    this.projectiles.push(p);
    this.emit({ type: 'shot', projectile: p.id, from: f.id, def: f.def.id, x });
  }

  /** Returns true when the projectile is spent. */
  private stepProjectile(p: Projectile): boolean {
    const foeSide: Side = p.side === 'ally' ? 'enemy' : 'ally';
    const target = typeof p.target === 'number' ? this.byId(p.target) : undefined;
    const alive = target !== undefined && target.state !== 'dead';
    if (alive) p.targetX = target.x;
    const dx = p.targetX - p.x;
    const stepLen = p.speed * DT;
    const arrives = Math.abs(dx) <= stepLen;
    const nextX = arrives ? p.targetX : p.x + Math.sign(dx) * stepLen;

    // A living shield on the path catches the shot before its target.
    const lo = Math.min(p.x, nextX), hi = Math.max(p.x, nextX);
    let shield: Fighter | null = null;
    for (const o of this.living(foeSide)) {
      if (o.def.shieldTaken === undefined || o.x < lo || o.x > hi) continue;
      if (!shield || Math.abs(o.x - p.x) < Math.abs(shield.x - p.x)) shield = o;
    }
    if (shield) {
      p.x = shield.x;
      this.stats.blocked++;
      this.emit({ type: 'block', id: shield.id, source: p.source, x: shield.x });
      this.land(p, shield, p.damage * shield.def.shieldTaken!);
      return true;
    }
    p.x = nextX;
    if (!arrives) return false;
    if (p.target === 'base') { this.hurtBase(foeSide, p.damage, p.source); return true; }
    if (alive) { this.land(p, target, p.damage); return true; }

    let near: Fighter | null = null;
    for (const o of this.living(foeSide)) {
      const d = Math.abs(o.x - p.x);
      if (d <= COMBAT.retargetRadius && (!near || d < Math.abs(near.x - p.x))) near = o;
    }
    if (near) this.land(p, near, p.damage);
    else this.emit({ type: 'fizzle', source: p.source, x: p.x });
    return true;
  }

  private land(p: Projectile, foe: Fighter, damage: number): void {
    this.hurt(foe, damage, p.source, false);
    const third = p.third;
    if (!third) return;
    const others = this.living(foe.side).filter((o) => o !== foe);
    if (third.kind === 'slow') {
      const near = third.radius > 0 ? others.filter((o) => Math.abs(o.x - foe.x) <= third.radius) : [];
      const hit = [foe, ...near].filter((o) => o.state !== 'dead');
      for (const o of hit) {
        // The strongest slow wins; slows never stack.
        o.slowMul = Math.min(o.slowMul, third.speedMul);
        o.slowT = Math.max(o.slowT, ticks(third.duration));
      }
      this.emit({ type: 'slow', x: foe.x, radius: third.radius, source: p.source, ids: hit.map((o) => o.id) });
      return;
    }
    others
      .filter((o) => Math.abs(o.x - foe.x) <= third.range)
      .sort((a, b) => Math.abs(a.x - foe.x) - Math.abs(b.x - foe.x) || a.id - b.id)
      .slice(0, third.extraTargets)
      .forEach((o) => {
        this.emit({ type: 'chain', from: foe.id, to: o.id, x1: foe.x, x2: o.x });
        this.hurt(o, p.damage * third.damageMul, p.source, false);
      });
  }

  private hurt(f: Fighter, damage: number, source: FighterId, melee: boolean): void {
    if (f.state === 'dead') return;
    f.hp -= damage;
    if (f.side === 'ally') this.stats.damageTaken[source] = (this.stats.damageTaken[source] ?? 0) + damage;
    this.emit({ type: 'hit', id: f.id, side: f.side, source, x: f.x, damage, melee });
    if (f.hp > 1e-6) return;
    f.hp = 0;
    f.state = 'dead';
    if (f.side === 'ally') this.stats.lost++; else this.stats.kills++;
    this.emit({ type: 'death', id: f.id, def: f.def.id, side: f.side, x: f.x });
  }

  private hurtBase(side: Side, damage: number, source: FighterId): void {
    const b = this.base[side];
    const guard = this.baseGuard(side);
    if (guard === 'immune') { this.emit({ type: 'base_guarded', side }); return; }
    const floor = guard === 'none' ? 0 : side === 'enemy' ? 1 : this.stage.allyFloorBeforeFirstSpawn!;
    const next = Math.max(Math.min(floor, b.hp), b.hp - damage);
    if (next === b.hp) { this.emit({ type: 'base_guarded', side }); return; }
    const dealt = b.hp - next;
    b.hp = next < 1e-6 ? 0 : next;
    this.emit({ type: 'base_hit', side, damage: dealt, source });
  }

  private checkResult(): void {
    if (this.base.enemy.hp <= 0) this.finish('win');
    else if (this.base.ally.hp <= 0) this.finish('lose', 'base');
    else if (this.stage.timeLimit !== null && this.time >= this.stage.timeLimit) this.finish('lose', 'timeout');
  }

  private finish(outcome: Outcome, reason: LoseReason | null = null): void {
    this.outcome = outcome;
    this.loseReason = reason;
    this.ulti = null;
    this.emit({ type: 'end', outcome });
  }
}
