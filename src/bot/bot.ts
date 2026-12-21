import { felt } from '../data/counters';
import { BOSSES, ENEMIES, isBossId } from '../data/enemies';
import { FLOOD, HIVE, HORN, PLACE, VENT } from '../data/rules';
import { GROUND_KINDS, type Branch, type EnemyId, type FoeId, type LevelStats, type UnitId } from '../data/types';
import { UNITS, costTo, echoOf, formOf, isSupport, statsOf } from '../data/units';
import type { Battle, Tower } from '../sim/battle';
import { modelsNear } from '../sim/echo';
import { inMud } from '../sim/lands';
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

interface Kind { id: FoeId; armor: number; speed: number; hp: number; fly: boolean; spacing: number; count: number; weight: number; boss: boolean }
interface Threat { kinds: Kind[]; armor: number; speed: number; boss: boolean }
/** Seconds between two foes of a kind, as the wave preview lets a player learn it. */
const GAP: Partial<Record<FoeId, number>> = { foe_scout: 0.7, foe_swarm: 0.3, foe_runner: 0.55, foe_shellback: 1.3, foe_carrier: 1.2, foe_medic: 1.5, foe_regenerator: 1.2, foe_splitter: 1.1, foe_warder: 1.5, foe_elite: 1.8, foe_glider: 0.5, foe_burrower: 1.1, foe_shielder: 1, foe_inker: 1.6, foe_sponge: 1, foe_leaper: 0.8, foe_ghost: 0.9, foe_totem: 1.5, foe_frostling: 1, foe_magma: 1, foe_hive: 2.5, foe_phalanx: 0.4, foe_twin: 0.4, foe_roller: 1.4, foe_necro: 1.5, foe_anchor: 1.4, foe_parasite: 0.7, foe_rusher: 0.8, foe_colossus: 4 };
interface Spot { x: number; y: number; cover: Map<number, number>; sky: Map<number, number> }

/**
 * Plays through the same public actions as a person: it sees the map, its own money, the waves
 * the preview shows (this one and the next two), and nothing else.
 */
export class Bot {
  private readonly rng: Rng;
  private readonly spots: Spot[] = [];
  private wait = 0;
  /** Share of the coming threat that flies. */
  private flying = 0;
  private spamUnit: UnitId;
  /** Road covered from where each crab stands, so it is measured once per crab. */
  private readonly stands = new Map<number, Spot>();

  constructor(private readonly b: Battle, private readonly o: BotOptions) {
    this.rng = new Rng(o.seed * 2654435761 + 17);
    const step = 30, off = this.rng.int(3) * 10;
    for (let y = 40 + off; y <= PLACE.bounds.y1; y += step) for (let x = 40 + off; x <= PLACE.bounds.x1; x += step) {
      if (b.spotIssue(x, y)) continue;
      this.spots.push({ x, y, cover: new Map(), sky: new Map() });
    }
    for (const [x, y] of b.map.pads ?? []) this.spots.push({ x, y, cover: new Map(), sky: new Map() });
    this.spamUnit = b.squad[this.rng.int(b.squad.length)]!;
  }

  /** Share of its time a crab gets to use on this ground: high water and open vents take some of it. */
  private calm(s: Spot): number {
    const m = this.b.map, high = m.tide ? [...m.tide.flow].filter((c) => c === 'h').length / m.tide.flow.length : 0;
    return (high && inMud(this.b, s.x, s.y) ? 1 - FLOOD.slow * high : 1) * (m.vents?.some(([x, y]) => Math.hypot(s.x - x, s.y - y) <= VENT.radius) ? 1 - VENT.stun / VENT.every : 1);
  }
  /** Length of road under a circle; shared road on maps with several entries counts for each, and so do roads that only run at some tides. */
  private cover(s: Spot, range: number): number {
    const key = Math.round(this.b.spread(s.x, s.y, range) / 5) * 5;
    let v = s.cover.get(key);
    if (v === undefined) {
      v = (this.b.roads.reduce((sum, p) => sum + p.coverage(s.x, s.y, key, 15), 0) / this.b.roads.length) * this.calm(s);
      s.cover.set(key, v);
    }
    return v;
  }

  /** Road a crab works on from a spot: all of it for those that reach everywhere. */
  private road(at: Spot, s: LevelStats, fly = false): number { const roads = fly ? this.b.air : this.b.roads; return s.everywhere ? roads.reduce((n, p) => n + p.length, 0) / roads.length : fly ? this.sky(at, s.range) : this.cover(at, s.range); }

  /** The same for the straight lines fliers take. */
  private sky(s: Spot, range: number): number {
    const key = Math.round(this.b.spread(s.x, s.y, range) / 5) * 5;
    let v = s.sky.get(key);
    if (v === undefined) { v = (this.b.air.reduce((sum, p) => sum + p.coverage(s.x, s.y, key, 15), 0) / this.b.air.length) * this.calm(s); s.sky.set(key, v); }
    return v;
  }

  /** What the next waves are made of, weighted by how much each kind threatens the nest. */
  private threat(): Threat {
    const b = this.b, waves = b.config.waves.slice(Math.max(0, b.nextWave - b.active.length), b.nextWave + 2);
    const kinds = new Map<FoeId, Kind>();
    let total = 0, boss = false;
    for (const w of waves) for (const s of w.spawns) {
      const d = isBossId(s.foe) ? BOSSES[s.foe] : ENEMIES[s.foe];
      const weight = isBossId(s.foe) ? s.hp * 0.6 : ((s.hp + (s.foe === 'foe_hive' ? HIVE.max * ENEMIES.foe_swarm.hp * b.config.stageHp : 0)) / (1 - d.armor)) * (0.6 + 0.4 * d.leak);
      const k = kinds.get(s.foe) ?? { id: s.foe, armor: d.armor, speed: d.speed, hp: s.hp, fly: !!d.fly, spacing: GAP[s.foe] ?? 1.2, count: 0, weight: 0, boss: isBossId(s.foe) };
      k.count++; k.weight += weight; total += weight;
      kinds.set(s.foe, k);
      if (k.boss) boss = true;
    }
    const list = [...kinds.values()];
    // Look at what would still get through: a kind the crabs on the field barely hurt counts for more than one they already stop.
    for (const k of list) {
      const have = b.towers.reduce((n, t) => { const q = b.statsOf(t); return n + this.dps(q, k, 0) * (this.road(this.standOf(t), q, k.fly) / k.speed + k.spacing * k.count * 0.5); }, 0);
      k.weight *= Math.min(3, Math.max(0.35, (k.hp * k.count * 1.6) / (have + 1)));
    }
    total = list.reduce((n, k) => n + k.weight, 0);
    for (const k of list) k.weight /= total || 1;
    const mean = (f: (k: Kind) => number) => list.reduce((x, k) => x + f(k) * k.weight, 0);
    this.flying = list.reduce((n, k) => n + (k.fly ? k.weight : 0), 0);
    return { kinds: list, armor: mean((k) => k.armor), speed: mean((k) => k.speed) || 42, boss };
  }

  private standOf(t: Tower): Spot { let v = this.stands.get(t.id); if (!v) { v = { x: t.x, y: t.y, cover: new Map(), sky: new Map() }; this.stands.set(t.id, v); } return v; }

  /** Rough damage a crab's own attack does to one passing foe of a kind, per second it is in reach. */
  private dps(s: LevelStats, k: Kind, rivals: number): number {
    const f = felt(s, k.id);
    if (s.kind === 'none' || (!f.hit && !f.dot)) return 0;
    const step = k.spacing * k.speed, crowd = k.boss ? 1 : k.count / 2;
    if (s.kind === 'brood') return s.damage * Math.min(s.minion!.max, crowd) * (1 - k.armor) * (k.boss ? 0.2 : 1) * f.hit;
    if (s.kind === 'beam') return s.damage * (1 + (s.beam!.to - 1) * (k.boss ? 0.95 : 0.55)) * Math.min(s.beam!.arms, crowd, (s.range * 1.6) / step + 1) * (1 - k.armor) * f.hit;
    const reach = s.everywhere ? 4000 : s.kind === 'dash' || s.kind === 'cone' || s.kind === 'pierce' || s.kind === 'boomerang' ? s.range * 0.8 : s.kind === 'chain' ? (s.bounce ?? 0) * 2 : s.kind === 'nova' || s.kind === 'sweep' ? s.range * 1.3 : (s.radius ?? 0) * (s.kind === 'trap' ? 1 : 2);
    // A mine goes off under whoever comes first, so only the ones right behind are caught with it.
    const packed = Math.min(s.volley ? s.volley : s.maxTargets, crowd, s.volley ? (s.range * 1.6) / step + 1 : 1 + reach / step), hits = s.shared ? 1 : 1 + Math.max(0, packed - 1) * s.secondary;
    const armor = 1 - Math.max(0, k.armor - (s.pen ?? 0));
    if (s.kind === 'pool') return s.damage * Math.min(s.pool!.max, s.pool!.dur / s.period) * Math.min(crowd, (s.pool!.radius * 2) / step + 0.4) * (1 - k.armor * 0.5) * f.dot;
    const focus = 1 + (s.nth ? s.nth.bonus / s.nth.every : 0), ramp = s.ramp ? 1 + s.ramp.cap * (k.boss ? 0.95 : 0.3) : 1, miss = s.kind === 'shell' && k.speed > 60 ? 0.6 : 1;
    const legs = s.kind === 'boomerang' ? 1.8 + (s.back ?? 0) * 0.9 : 1, many = (s.arms ?? 1) * (s.trap?.count ?? 1) * (s.breath ?? 1);
    // Plates eat whole hits, so big slow ones are wasted on them.
    const blow = s.damage * armor, plates = !k.boss && ENEMIES[k.id as EnemyId].plates, chips = plates ? k.hp / (k.hp + plates * Math.min(blow, k.hp)) : 1;
    let v = (s.damage * focus * ramp * hits * miss * armor * legs * many * f.hit * chips) / s.period;
    // Acid of one unit type does not stack, so a second Hexer mostly adds coverage. The same goes for fire and thorns.
    const wide = s.radius || s.volley ? hits : 1, over = (x: { dps: number; dur: number } | undefined) => (x ? x.dps * Math.min(1, x.dur / s.period) : 0);
    v += ((s.dot?.dps ?? 0) + over(s.burn) + over(s.thorn) + over(s.crush)) * wide * (1 - k.armor * 0.5) * f.dot / (1 + rivals * 0.8);
    if (s.bubble) v += ((k.boss ? Math.min(s.bubble.bossCap, k.hp * s.bubble.bossPct) : Math.min(s.bubble.cap, k.hp * s.bubble.pct)) * Math.min(s.volley ?? 1, crowd)) / s.period;
    if (s.devour) v = v * 1.15 + (k.boss ? 0 : (Math.min(k.hp, s.devour.below) * 0.8) / s.devour.every);
    if (s.hole && !k.fly) v += ((s.hole.dps * s.hole.dur) / s.hole.every) * Math.min(crowd, (s.hole.radius * 2) / step + 1) * (1 - k.armor * 0.5);
    if (s.execute) v *= k.boss ? 1 + s.execute.boss * 0.3 : 1 + s.execute.at * 0.8;
    return v;
  }
  private damageOf(s: LevelStats, at: Spot, th: Threat, rivals: number): number { return th.kinds.reduce((sum, k) => sum + this.dps(s, k, rivals) * (this.road(at, s, k.fly) / k.speed) * k.weight, 0); }

  /** What one crab adds while the next waves walk past it: its own damage, and what it makes the others do. */
  private worth(unit: UnitId, s: LevelStats, at: Spot, th: Threat, t?: Tower): number {
    const b = this.b;
    if (s.echo) return modelsNear(b, at.x, at.y, b.spread(at.x, at.y, s.range), s.echo.count, t?.picks).reduce((sum, m) => { const q = echoOf(m.unit, m.level, m.branch, 1, s.echo!.share, s.echo!.effects); return sum + this.damageOf(q, at, th, 0); }, 0);
    const cover = this.road(at, s), peers = b.towers.filter((o) => o !== t), rivals = peers.filter((o) => o.unit === unit).length;
    let value = this.damageOf(s, at, th, rivals);
    const share = cover / th.speed, plain = th.boss ? 0.7 : 1;
    const team = peers.reduce((sum, o) => { const q = b.statsOf(o); return sum + q.damage / q.period; }, 0);
    const also = (f: (q: LevelStats) => unknown) => 1 + peers.filter((o) => f(b.statsOf(o))).length * 1.5;
    if (s.slow) value += (team * s.slow.pct * Math.min(1, s.slow.dur / s.period) * share * Math.min(1, s.maxTargets / 4) * 0.35 * plain) / also((q) => q.slow);
    if (s.armorBreak) value += (team * Math.min(s.armorBreak.pts, th.armor) * share * 0.5) / also((q) => q.armorBreak);
    const held = s.root ?? s.bubble?.dur;
    if (held) value += (team * Math.min(1, held / s.period) * share * Math.min(1, (s.volley ?? s.maxTargets) / 4 + 0.15) * 0.5 * (th.boss ? 0.4 : 1)) / also((q) => q.root ?? q.bubble);
    if (s.minion) value += (team * share * 0.4 * plain * Math.min(1, (s.minion.block * s.minion.max * s.minion.hp) / 1600)) / also((q) => q.minion);
    if (s.stasis) value += team * (s.stasis.dur / s.stasis.every) * share * 0.8 * plain;
    if (s.push) value += (team * share * 0.05 * Math.min(2, s.push / 30) * Math.min(1, s.maxTargets / 4) * plain) / also((q) => q.push);
    if (s.mark) value += (team * s.mark.pct * Math.min(1, s.mark.dur / s.period) * share * Math.min(1, (s.volley ?? 1) / 4 + 0.2) * 0.8) / also((q) => q.mark);
    if (s.wet && !peers.some((o) => b.statsOf(o).wet) && b.squad.some((u) => u === 'crab_storm' || u === 'crab_frost')) value *= 1.08;
    const lent = s.aura ?? (s.surge ? { haste: (s.surge.haste * s.surge.dur) / s.surge.every } : null);
    if (lent) for (const o of peers) {
      if (isSupport(o.unit) || Math.hypot(o.x - at.x, o.y - at.y) > b.spread(at.x, at.y, s.range)) continue;
      const q = b.statsOf(o), own = this.damageOf(q, this.standOf(o), th, 0), had = this.lentTo(o, t);
      value += own * (Math.max(0, (lent.haste ?? 0) - had.haste) + Math.max(0, Math.max(lent.damage ?? 0, lent.whole ?? 0) - had.damage) + Math.max(0, (lent.range ?? 0) - had.range) * 1.2);
    }
    return value;
  }
  /** Strongest boosts a crab already gets from everyone except `skip`. */
  private lentTo(o: Tower, skip?: Tower): { haste: number; damage: number; range: number } {
    const got = { haste: 0, damage: 0, range: 0 };
    for (const g of this.b.towers) {
      if (g === skip || g === o) continue;
      const s = this.b.statsOf(g);
      if (!s.aura || Math.hypot(o.x - g.x, o.y - g.y) > this.b.spread(g.x, g.y, s.range)) continue;
      got.haste = Math.max(got.haste, s.aura.haste ?? 0); got.damage = Math.max(got.damage, s.aura.damage ?? 0); got.range = Math.max(got.range, s.aura.range ?? 0);
    }
    return got;
  }

  /** Coins a trade crab still brings in, and what its discount saves on the upgrades that are likely to follow. */
  private coins(s: LevelStats, was: LevelStats | null): number {
    const left = this.b.config.waves.length - this.b.nextWave, wave = this.b.config.waves[this.b.nextWave]?.income ?? 0;
    return ((s.income ?? 0) - (was?.income ?? 0)) * left + ((s.discount ?? 0) - (was?.discount ?? 0)) * wave * left * 0.5;
  }

  /** What a crab of this kind is right after it lands. */
  private fresh(unit: UnitId): LevelStats { return statsOf(unit, 0, null, this.b.config.stars[unit] ?? 1); }

  private bestSpot(range: number, support = false, copies = 0, up = 0): Spot | null {
    let best: Spot | null = null, bv = -1;
    for (const s of this.spots) {
      if (this.b.towers.some((t) => Math.hypot(t.x - s.x, t.y - s.y) < PLACE.spacing)) continue;
      // Supports go where the money already stands; everyone else where the road is longest.
      const near = support ? this.b.towers.reduce((n, t) => n + (!isSupport(t.unit) && Math.hypot(t.x - s.x, t.y - s.y) <= range ? t.spent : 0), 0) : 0;
      const v = (copies ? modelsNear(this.b, s.x, s.y, range, copies).reduce((n, m) => n + m.spent, 1) * (40 + this.cover(s, 130)) : support ? near + this.cover(s, range) * 0.2 : this.cover(s, range) * (1 - up) + this.sky(s, range) * up) * (1 + this.rng.next() * 0.06);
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
    const traders: { coins: number; cost: number; run: () => boolean }[] = [];
    for (const unit of b.squad) {
      const issue = b.buyIssue(unit);
      if (issue && issue !== 'cash') continue;
      const s = this.fresh(unit), helper = isSupport(unit), up = helper || GROUND_KINDS.includes(s.kind) ? 0 : Math.min(0.8, this.flying), spot = this.bestSpot(s.range, helper || !!s.income, s.echo?.count, up);
      if (!spot) continue;
      const cost = costTo(unit, 0), run = () => b.place(unit, spot.x, spot.y).ok;
      if (s.income) { traders.push({ coins: this.coins(s, null), cost, run }); continue; }
      // Every slot filled with a weak crab is a slot lost, so late additions count for less.
      const crowding = 1 - b.towers.length / (b.config.maxTowers * 1.6);
      offer(this.worth(unit, s, spot, th) * crowding * (unit === this.o.focus ? 2.5 : 1), cost, run);
    }
    for (const t of b.towers) {
      const next = t.level + 1;
      if (next > b.config.maxLevel) continue;
      const here = this.standOf(t), now = b.statsOf(t), cost = b.priceOf(t);
      const forced = this.o.branches?.[t.unit];
      const branches: (Branch | undefined)[] = next === 3 ? (forced ? [forced] : ['a', 'b']) : [undefined];
      const before = now.income ? 0 : this.worth(t.unit, now, here, th, t);
      for (const br of branches) {
        const s = statsOf(t.unit, next, br ?? t.branch, t.star), run = () => b.upgrade(t.id, br).ok;
        if (s.income) { traders.push({ coins: this.coins(s, now), cost, run }); continue; }
        // Reaching the fork is worth a little more than its raw numbers, because it opens L4 and L5.
        const push = (next === 2 && b.config.maxLevel >= 3 ? 1.5 : next === 3 ? 1.15 : 1) * (t.unit === this.o.focus ? 2.5 : 1);
        offer((this.worth(t.unit, s, here, th, t) - before) * push, cost, run);
      }
    }
    // Coins are worth what they will buy, a little less for coming later. Nobody trades before the road is defended.
    const rate = Math.max(0, ...offers.map((x) => x.gain));
    if (b.towers.length >= 2 && b.nestHp >= b.config.nestHp * 0.6) for (const x of traders) if (x.coins > x.cost * 1.25) offer((x.coins - x.cost * 0.3) * rate * (this.o.focus === 'crab_jeweler' ? 2 : 1), x.cost, x.run);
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
    const special = (id: FoeId) => id === 'foe_medic' || id === 'foe_warder' || id === 'foe_elite' || id === 'foe_totem' || id === 'foe_necro' || id === 'foe_hive' || id === 'foe_colossus' || isBossId(id);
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
