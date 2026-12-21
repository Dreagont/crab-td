import { BOSSES, ENEMIES, isBossId } from '../data/enemies';
import { HORN, PLACE } from '../data/rules';
import type { Branch, FoeId, LevelStats, UnitId } from '../data/types';
import { UNITS, costTo, formOf, statsOf } from '../data/units';
import type { Battle, Tower } from '../sim/battle';
import { Rng } from '../sim/rng';

export type Policy = 'active' | 'spam' | 'single' | 'random';
export const POLICIES: readonly Policy[] = ['active', 'spam', 'single', 'random'];
export interface BotOptions {
  policy: Policy;
  seed: number;
  horn?: boolean;
  /** Forces one branch per unit, to test branches one by one. */
  branches?: Partial<Record<UnitId, Branch>>;
  /** Builds around this crab, to test one unit at a time. */
  focus?: UnitId;
}

interface Kind { armor: number; speed: number; spacing: number; count: number; weight: number; boss: boolean }
interface Threat { kinds: Kind[]; armor: number; speed: number; boss: boolean }
/** Seconds between two foes of a kind, as the wave preview lets a player learn it. */
const GAP: Partial<Record<FoeId, number>> = { foe_scout: 0.7, foe_swarm: 0.3, foe_runner: 0.55, foe_shellback: 1.3, foe_carrier: 1.2, foe_medic: 1.5, foe_regenerator: 1.2, foe_splitter: 1.1, foe_warder: 1.5, foe_elite: 1.8 };
interface Spot { x: number; y: number; cover: Map<number, number>; early: number }

/**
 * Plays through the same public actions as a person: it sees the map, its own money, the waves
 * the preview shows (this one and the next two), and nothing else.
 */
export class Bot {
  private readonly rng: Rng;
  private readonly spots: Spot[] = [];
  private wait = 0;
  private spamUnit: UnitId;

  constructor(private readonly b: Battle, private readonly o: BotOptions) {
    this.rng = new Rng(o.seed * 2654435761 + 17);
    const step = 30, off = this.rng.int(3) * 10;
    for (let y = 40 + off; y <= PLACE.bounds.y1; y += step) for (let x = 40 + off; x <= PLACE.bounds.x1; x += step) {
      if (b.spotIssue(x, y)) continue;
      this.spots.push({ x, y, cover: new Map(), early: 0 });
    }
    this.spamUnit = b.squad[this.rng.int(b.squad.length)]!;
  }

  /** Length of road under a circle; shared road on two-entry maps counts for both entries. */
  private cover(s: Spot, range: number): number {
    const key = Math.round(range / 5) * 5;
    let v = s.cover.get(key);
    if (v === undefined) {
      v = this.b.paths.reduce((sum, p) => sum + p.coverage(s.x, s.y, key, 15), 0) / this.b.paths.length;
      s.cover.set(key, v);
    }
    return v;
  }

  /** What the next waves are made of, weighted by how much each kind threatens the nest. */
  private threat(): Threat {
    const b = this.b, waves = b.config.waves.slice(Math.max(0, b.nextWave - b.active.length), b.nextWave + 2);
    const kinds = new Map<FoeId, Kind>();
    let total = 0, boss = false;
    for (const w of waves) for (const s of w.spawns) {
      const d = isBossId(s.foe) ? BOSSES[s.foe] : ENEMIES[s.foe];
      const weight = isBossId(s.foe) ? s.hp * 0.6 : (s.hp / (1 - d.armor)) * (0.6 + 0.4 * d.leak);
      const k = kinds.get(s.foe) ?? { armor: d.armor, speed: d.speed, spacing: GAP[s.foe] ?? 1.2, count: 0, weight: 0, boss: isBossId(s.foe) };
      k.count++; k.weight += weight; total += weight;
      kinds.set(s.foe, k);
      if (k.boss) boss = true;
    }
    const list = [...kinds.values()];
    for (const k of list) k.weight /= total || 1;
    const mean = (f: (k: Kind) => number) => list.reduce((x, k) => x + f(k) * k.weight, 0);
    return { kinds: list, armor: mean((k) => k.armor), speed: mean((k) => k.speed) || 42, boss };
  }

  /** Rough damage one crab adds while the next waves walk past it. */
  private worth(unit: UnitId, s: LevelStats, cover: number, th: Threat, t?: Tower): number {
    const peers = this.b.towers.filter((o) => o !== t), rivals = peers.filter((o) => o.unit === unit).length;
    const focus = 1 + (s.nth ? s.nth.bonus / s.nth.every : 0);
    let value = 0;
    for (const k of th.kinds) {
      const reach = s.kind === 'cone' || s.kind === 'pierce' ? s.range * 0.8 : s.kind === 'chain' ? (s.bounce ?? 0) * 2 : (s.radius ?? 0) * 2;
      const packed = Math.min(s.maxTargets, k.boss ? 1 : Math.min(k.count / 2, 1 + reach / (k.spacing * k.speed)));
      const hits = 1 + Math.max(0, packed - 1) * s.secondary;
      const miss = s.kind === 'shell' && k.speed > 60 ? 0.6 : 1;
      const ramp = s.ramp ? 1 + s.ramp.cap * (k.boss ? 0.95 : 0.3) : 1;
      const seconds = cover / k.speed;
      const armor = Math.max(0, k.armor - (s.pen ?? 0));
      let dps = (s.damage * focus * ramp * hits * miss * (1 - armor)) / s.period;
      // Acid of one unit type does not stack, so a second Hexer mostly adds coverage.
      if (s.dot) dps += (s.dot.dps * (s.radius ? hits : 1) * (1 - k.armor * 0.5)) / (1 + rivals * 0.8);
      value += dps * seconds * k.weight;
    }
    const share = cover / th.speed;
    const team = peers.reduce((sum, o) => { const q = this.b.statsOf(o); return sum + q.damage / q.period; }, 0);
    const also = (f: (q: LevelStats) => unknown) => 1 + peers.filter((o) => f(this.b.statsOf(o))).length * 1.5;
    if (s.slow) value += (team * s.slow.pct * Math.min(1, s.slow.dur / s.period) * share * Math.min(1, s.maxTargets / 4) * 0.35 * (th.boss ? 0.7 : 1)) / also((q) => q.slow);
    if (s.armorBreak) value += (team * Math.min(s.armorBreak.pts, th.armor) * share * 0.5) / also((q) => q.armorBreak);
    return value;
  }

  /** What a crab of this kind is right after it lands. */
  private fresh(unit: UnitId): LevelStats { return statsOf(unit, 0, null, this.b.config.stars[unit] ?? 1); }

  private bestSpot(range: number): Spot | null {
    let best: Spot | null = null, bv = -1;
    for (const s of this.spots) {
      if (this.b.towers.some((t) => Math.hypot(t.x - s.x, t.y - s.y) < PLACE.spacing)) continue;
      const v = this.cover(s, range) * (1 + this.rng.next() * 0.06);
      if (v > bv) { best = s; bv = v; }
    }
    return best;
  }

  /** Call once per simulated tick. Acts about three times a second, like a busy player. */
  step(): void {
    const b = this.b;
    if (b.phase === 'over') return;
    if (this.wait-- > 0) return;
    this.wait = 9;
    if (this.o.policy === 'active' && this.o.horn !== false) this.tryHorn();
    if (this.o.policy === 'active') this.retarget();
    let acted = false;
    for (let i = 0; i < 3; i++) if (this.spend()) acted = true; else break;
    if (b.phase === 'build' && !acted && (b.countdown === null || b.countdown < 6)) b.callWave();
    // A confident player overlaps easy waves once the current one is nearly mopped up.
    else if (this.o.policy === 'active' && b.phase === 'wave' && !acted && b.foes.length <= 3 && b.nestHp >= b.config.nestHp * 0.75
      && !b.boss && !b.config.waves[b.nextWave]?.boss && b.foes.every((f) => b.remaining(f) > 260)) b.callWave();
  }

  private spend(): boolean {
    switch (this.o.policy) {
      case 'spam': return this.spam();
      case 'single': return this.single();
      case 'random': return this.random();
      default: return this.active();
    }
  }

  private active(): boolean {
    const b = this.b, th = this.threat();
    const offers: { gain: number; cost: number; run: () => boolean }[] = [];
    const offer = (value: number, cost: number, run: () => boolean) => offers.push({ gain: value / cost, cost, run });
    for (const unit of b.squad) {
      const issue = b.buyIssue(unit);
      if (issue && issue !== 'cash') continue;
      const s = this.fresh(unit), spot = this.bestSpot(s.range);
      if (!spot) continue;
      // Every slot filled with a weak crab is a slot lost, so late additions count for less.
      const crowding = 1 - b.towers.length / (b.config.maxTowers * 1.6);
      offer(this.worth(unit, s, this.cover(spot, s.range), th) * crowding * (unit === this.o.focus ? 2.5 : 1), costTo(unit, 0), () => b.place(unit, spot.x, spot.y).ok);
    }
    for (const t of b.towers) {
      const next = t.level + 1;
      if (next > b.config.maxLevel) continue;
      const here: Spot = { x: t.x, y: t.y, cover: new Map(), early: 0 };
      const now = b.statsOf(t), before = this.worth(t.unit, now, this.cover(here, now.range), th, t);
      const forced = this.o.branches?.[t.unit];
      const branches: (Branch | undefined)[] = next === 3 ? (forced ? [forced] : ['a', 'b']) : [undefined];
      for (const br of branches) {
        const s = statsOf(t.unit, next, br ?? t.branch, t.star);
        // Reaching the fork is worth a little more than its raw numbers, because it opens L4 and L5.
        const push = (next === 2 && b.config.maxLevel >= 3 ? 1.5 : next === 3 ? 1.15 : 1) * (t.unit === this.o.focus ? 2.5 : 1);
        offer((this.worth(t.unit, s, this.cover(here, s.range), th, t) - before) * push, costTo(t.unit, next), () => b.upgrade(t.id, br).ok);
      }
    }
    offers.sort((x, y) => y.gain - x.gain);
    const want = offers[0];
    if (!want) return false;
    if (want.cost <= b.cash) return want.run();
    // Save for the best buy only if it is close; idle sand protects nothing.
    const soon = b.cash + (b.config.waves[b.nextWave - 1]?.income ?? 0);
    const now = offers.find((x) => x.cost <= b.cash);
    return !!now && now.gain >= want.gain * (want.cost <= soon ? 0.8 : 0.45) && now.run();
  }

  /** Copies of one crab, never upgraded. */
  private spam(): boolean {
    const b = this.b, s = this.fresh(this.spamUnit);
    if (b.buyIssue(this.spamUnit)) return false;
    const spot = this.bestSpot(s.range);
    return !!spot && b.place(this.spamUnit, spot.x, spot.y).ok;
  }

  /** Puts everything into the first crab it placed. */
  private single(): boolean {
    const b = this.b, t = b.towers[0];
    if (!t) { const s = this.fresh(this.spamUnit), spot = this.bestSpot(s.range); return !!spot && b.place(this.spamUnit, spot.x, spot.y).ok; }
    const br = t.level === 2 ? this.o.branches?.[t.unit] ?? (this.rng.next() < 0.5 ? 'a' : 'b') : undefined;
    return b.upgrade(t.id, br).ok;
  }

  private random(): boolean {
    const b = this.b;
    if (this.rng.next() < 0.5) return false;
    if (b.towers.length && this.rng.next() < 0.5) {
      const t = b.towers[this.rng.int(b.towers.length)]!;
      return b.upgrade(t.id, t.level === 2 ? (this.rng.next() < 0.5 ? 'a' : 'b') : undefined).ok;
    }
    const unit = b.squad[this.rng.int(b.squad.length)]!, spot = this.spots[this.rng.int(this.spots.length)];
    return !!spot && b.place(unit, spot.x, spot.y).ok;
  }

  private tryHorn(): void {
    const b = this.b;
    if (!b.horn.open || b.horn.uses <= 0 || b.horn.cooldown > 0 || b.horn.pending) return;
    let target: { x: number; y: number } | null = null, best = 0;
    for (const f of b.foes) {
      const rem = b.remaining(f);
      if (rem > 260) continue;
      const near = b.foes.filter((o) => Math.hypot(o.x - f.x, o.y - f.y) <= HORN.radius);
      const v = near.reduce((s, o) => s + Math.min(o.hp, HORN.damage) * o.leak, 0);
      if (v > best) { best = v; target = f; }
    }
    if (target && (best > 160 || b.foes.some((f) => b.remaining(f) < 90))) b.blowHorn(target.x, target.y);
  }

  /** One strong single-target crab hunts healers and elites when they are around. */
  private retarget(): void {
    const b = this.b;
    const special = (id: FoeId) => id === 'foe_medic' || id === 'foe_warder' || id === 'foe_elite' || isBossId(id);
    const hunt = b.foes.some((f) => special(f.type));
    const hunters = b.towers.filter((t) => t.level >= 3 && b.statsOf(t).maxTargets === 1);
    for (const t of hunters) b.setTarget(t.id, hunt ? 'strong' : 'first');
  }
}

export interface RunReport {
  win: boolean; nestHp: number; time: number; cash: number; leaks: Record<string, number>; firstLeakWave: number; wave: number;
  damage: Record<string, number>; spentOn: Record<string, number>; branches: string[]; horn: number; towers: number; bossTime: number; levels: number[]; maxAlive: number;
}

/** Plays a whole battle without drawing anything. */
export function playOut(b: Battle, o: BotOptions, maxSeconds = 3600): RunReport {
  b.record = false;
  const bot = new Bot(b, o);
  const limit = maxSeconds * 30;
  while (b.phase !== 'over' && b.tick < limit) { bot.step(); b.step(); }
  const leaks: Record<string, number> = {};
  for (const l of b.stats.leaks) leaks[l.foe] = (leaks[l.foe] ?? 0) + 1;
  return {
    win: b.outcome === 'win', nestHp: b.nestHp, time: b.time, cash: b.cash, leaks, firstLeakWave: b.stats.leaks[0]?.wave ?? -1, wave: b.nextWave,
    damage: b.stats.damage, spentOn: b.stats.spentOn, branches: b.towers.filter((t) => t.branch).map((t) => formOf(t.unit, t.branch)),
    horn: b.stats.hornUses, towers: b.towers.length, bossTime: b.stats.bossTime, levels: b.towers.map((t) => t.level), maxAlive: b.stats.maxAlive,
  };
}
export const squadNames = (squad: UnitId[]): string => squad.map((u) => UNITS[u].name).join(', ');
