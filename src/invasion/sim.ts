import type { Point } from '../data/types';
import { Path } from '../sim/path';
import { Rng } from '../sim/rng';
import {
  ARROW_TIME, BOMB, CANNON, CHAIN, CRABS, CRAB_IDS, ECONOMY, FOES, GALAXY, HERMIT_BLOCK, HZ, NEST, SKILLS, SLAM, U, XP, crabStats, nestPrice, stageById,
  type CrabId, type FoeKind, type SkillId, type StageDef,
} from './data';

export type Action =
  | { type: 'build'; slot: number; crab: CrabId }
  | { type: 'upgrade'; nest: number }
  | { type: 'sell'; nest: number }
  | { type: 'economy' }
  | { type: 'skill'; id: SkillId };
export type Refusal = 'over' | 'slot' | 'taken' | 'locked' | 'gold' | 'missing' | 'max' | 'wait' | 'idle';
export type Answer = { ok: true } | { ok: false; why: Refusal };
export interface Command { tick: number; action: Action }

export interface Nest { id: number; slot: number; crab: CrabId; level: number; spent: number; /** Ticks until the next crab; it only runs while there is room. */ clock: number; x: number; y: number; join: number; born: number }
export interface Crab {
  id: number; nest: number; kind: CrabId; form: number; hp: number; max: number; hit: number;
  d: number; lane: number; /** Pixels left between the nest and the road. */ lead: number; leadFull: number; nx: number; ny: number;
  x: number; y: number; px: number; py: number; tx: number;
  clock: number; blows: number; target: number; halted: boolean; waited: number; hitAt: number; hurtAt: number;
}
export interface Foe {
  id: number; kind: FoeKind; zone: number; hp: number; max: number; hit: number;
  d: number; post: number; lane: number; x: number; y: number; px: number; py: number;
  clock: number; hitAt: number; hurtAt: number; slam: number; shotAt: number;
}
/** Something in the air: it lands on a tick, whatever the picture is doing. */
export interface Shot { id: number; kind: 'arrow' | 'cannon' | 'slam'; from: number; target: number; x0: number; y0: number; x: number; y: number; r: number; hit: number; born: number; at: number }
export interface Ruin { kind: FoeKind; x: number; y: number; at: number }

export type MatchEvent =
  | { type: 'build' | 'upgrade' | 'sell'; nest: Nest; gold: number }
  | { type: 'spawn'; crab: Crab }
  | { type: 'strike'; crab: Crab; foe: Foe; amount: number }
  | { type: 'chain'; points: Point[] }
  | { type: 'boom'; x: number; y: number; r: number; by: 'bomb' | 'cannon' | 'galaxy' | 'slam' }
  | { type: 'heal'; x: number; y: number; amount: number; from: Crab }
  | { type: 'hurt'; crab: Crab; amount: number }
  | { type: 'crab_down'; crab: Crab }
  | { type: 'foe_down'; foe: Foe; bounty: number }
  | { type: 'shot'; shot: Shot }
  | { type: 'swing'; foe: Foe }
  | { type: 'captured'; zone: number; gold: number }
  | { type: 'exposed'; foe: Foe }
  | { type: 'skill'; id: SkillId }
  | { type: 'economy'; level: number }
  | { type: 'end'; won: boolean };

export interface Tally { damage: number; healed: number; taken: number; sent: number; ticks: number; spent: number }
export interface MatchResult { matchId: string; stage: number; won: boolean; seconds: number; zones: number; joined: CrabId[]; tally: Record<CrabId, Tally>; spent: number; towers: number; where: string }

const LANES = 7;
/** Room a halted crab keeps from the one in front of it in the same lane. */
const ROW = 12;
const ticks = (s: number) => Math.round(s * HZ);

/** One siege. Pure and deterministic: the same seed and the same actions on the same ticks end the same way. */
export class Match {
  readonly stage: StageDef;
  readonly path: Path;
  tick = 0;
  phase: 'preview' | 'running' | 'won' | 'lost' = 'preview';
  eco = 1;
  zone = 0;
  nests: Nest[] = [];
  crabs: Crab[] = [];
  foes: Foe[] = [];
  shots: Shot[] = [];
  ruins: Ruin[] = [];
  /** Tick each skill ends on, and the tick it can be used again. */
  skills: Record<SkillId, { until: number; ready: number }> = { shield: { until: 0, ready: 0 }, frenzy: { until: 0, ready: 0 } };
  events: MatchEvent[] = [];
  record = true;
  readonly commands: Command[] = [];
  readonly tally = Object.fromEntries(CRAB_IDS.map((c) => [c, { damage: 0, healed: 0, taken: 0, sent: 0, ticks: 0, spent: 0 }])) as Record<CrabId, Tally>;
  towers = 0;

  /** Gold in thirtieths, so income stays a whole number on every tick. */
  private purse: number = ECONOMY.start * HZ;
  private bonusRate = 0;
  private zoneAt = 0;
  private wave = 0;
  private nextId = 1;
  private readonly rng: Rng;

  constructor(readonly matchId: string, stageId: number, readonly levels: Partial<Record<CrabId, number>>, seed: number) {
    this.stage = stageById(stageId);
    this.path = new Path(this.stage.route);
    this.rng = new Rng(seed);
    this.stage.zones.forEach((z, i) => { for (const p of z.posts) this.foes.push(this.makeFoe(p.kind, i, p.at)); });
  }

  get gold(): number { return Math.floor(this.purse / HZ); }
  get rate(): number { return ECONOMY.rate[this.eco - 1]! + this.bonusRate; }
  get ecoPrice(): number | null { return this.eco < ECONOMY.rate.length ? ECONOMY.price[this.eco]! : null; }
  get seconds(): number { return this.tick / HZ; }
  get left(): number { return Math.max(0, this.stage.limit - this.seconds); }
  get over(): boolean { return this.phase === 'won' || this.phase === 'lost'; }
  get key(): Foe | undefined { const k = this.stage.zones[this.zone]?.key; return this.foes.find((f) => f.zone === this.zone && f.kind === k); }
  get king(): Foe | undefined { return this.foes.find((f) => f.kind === 'king'); }
  /** How far the leading crab has come. */
  get front(): Crab | null { let best: Crab | null = null; for (const c of this.crabs) if (c.lead <= 0 && (!best || c.d > best.d)) best = c; return best; }
  open(slot: number): boolean { const s = this.stage.slots[slot]; return !!s && s.zone <= this.zone; }
  nestAt(slot: number): Nest | undefined { return this.nests.find((n) => n.slot === slot); }
  nest(id: number): Nest | undefined { return this.nests.find((n) => n.id === id); }
  alive(nest: number): number { let n = 0; for (const c of this.crabs) if (c.nest === nest) n++; return n; }
  level(c: CrabId): number { return this.levels[c] ?? 1; }
  on(s: SkillId): boolean { return this.tick < this.skills[s].until; }
  /** The castle shrugs everything off until its king has fallen. */
  immune(f: Foe): boolean { return f.kind === 'castle_core' && !!this.king; }
  drain(): MatchEvent[] { const e = this.events; this.events = []; return e; }
  private emit(e: MatchEvent): void { if (this.record) this.events.push(e); }

  // ---- What the player can do -----------------------------------------------------------------

  check(a: Action): Refusal | null {
    if (this.over) return 'over';
    switch (a.type) {
      case 'build':
        if (!this.stage.slots[a.slot]) return 'slot';
        if (!this.open(a.slot)) return 'locked';
        if (this.nestAt(a.slot)) return 'taken';
        return this.gold < nestPrice(a.crab, 1) ? 'gold' : null;
      case 'upgrade': {
        const n = this.nest(a.nest);
        if (!n) return 'missing';
        if (n.level >= NEST.max) return 'max';
        return this.gold < nestPrice(n.crab, n.level + 1) ? 'gold' : null;
      }
      case 'sell': return this.nest(a.nest) ? null : 'missing';
      case 'economy': return this.phase === 'preview' ? 'idle' : this.ecoPrice === null ? 'max' : this.gold < this.ecoPrice ? 'gold' : null;
      case 'skill': return this.phase === 'preview' ? 'idle' : this.tick < this.skills[a.id].ready ? 'wait' : null;
    }
  }
  refund(n: Nest): number { return Math.floor(n.spent * NEST.refund); }

  act(a: Action): Answer {
    const why = this.check(a);
    if (why) return { ok: false, why };
    this.commands.push({ tick: this.tick, action: a });
    switch (a.type) {
      case 'build': {
        const [x, y] = this.stage.slots[a.slot]!.at, cost = nestPrice(a.crab, 1);
        this.pay(cost, a.crab);
        const n: Nest = { id: this.nextId++, slot: a.slot, crab: a.crab, level: 1, spent: cost, clock: crabStats(a.crab, 1, 1).spawn, x, y, join: this.path.nearest(x, y).along, born: this.tick };
        this.nests.push(n);
        this.phase = 'running';
        this.emit({ type: 'build', nest: n, gold: cost });
        break;
      }
      case 'upgrade': {
        const n = this.nest(a.nest)!, cost = nestPrice(n.crab, n.level + 1), was = crabStats(n.crab, 1, n.level).spawn;
        this.pay(cost, n.crab);
        n.spent += cost; n.level++;
        // The share of the wait that is already over stays over.
        n.clock = Math.max(1, Math.round((n.clock * crabStats(n.crab, 1, n.level).spawn) / was));
        this.emit({ type: 'upgrade', nest: n, gold: cost });
        break;
      }
      case 'sell': {
        const n = this.nest(a.nest)!, gold = this.refund(n);
        this.nests = this.nests.filter((o) => o !== n);
        this.crabs = this.crabs.filter((c) => c.nest !== n.id);
        this.purse += gold * HZ;
        this.emit({ type: 'sell', nest: n, gold });
        break;
      }
      case 'economy': this.purse -= this.ecoPrice! * HZ; this.eco++; this.emit({ type: 'economy', level: this.eco }); break;
      case 'skill': {
        const s = SKILLS[a.id];
        this.skills[a.id] = { until: this.tick + ticks(s.dur), ready: this.tick + ticks(s.wait) };
        this.emit({ type: 'skill', id: a.id });
      }
    }
    return { ok: true };
  }
  private pay(gold: number, crab: CrabId): void { this.purse -= gold * HZ; this.tally[crab].spent += gold; }

  // ---- One tick ---------------------------------------------------------------------------------

  step(): void {
    if (this.phase !== 'running') return;
    this.tick++;
    this.purse += this.rate;
    this.spawn();
    this.reinforce();
    this.crabStep();
    this.foeStep();
    this.land();
    this.bury();
    if (this.phase === 'running' && this.tick >= this.stage.limit * HZ) this.finish(false);
  }

  /** Where the closest thing that blocks the road begins. */
  private wall(): number { let w = this.path.length; for (const f of this.foes) if (FOES[f.kind].blocks) w = Math.min(w, f.d - FOES[f.kind].r * U); return w; }
  /** A nest may lie beside road that is still behind a wall; its crabs then come out in front of that wall. */
  private joinAt(n: Nest): number { return Math.max(0, Math.min(n.join, this.wall() - 2 * U)); }

  private spawn(): void {
    for (const n of this.nests) {
      if (this.alive(n.id) >= CRABS[n.crab].cap) { n.clock = crabStats(n.crab, 1, n.level).spawn; continue; }
      if (--n.clock > 0) continue;
      const s = crabStats(n.crab, this.level(n.crab), n.level), join = this.joinAt(n), road = this.path.at(join), lead = Math.hypot(road.x - n.x, road.y - n.y);
      n.clock = s.spawn;
      const c: Crab = {
        id: this.nextId++, nest: n.id, kind: n.crab, form: n.level >= 3 ? 1 : 0, hp: s.hp, max: s.hp, hit: s.hit, d: join, lane: this.rng.int(LANES),
        lead, leadFull: lead, nx: n.x, ny: n.y, x: n.x, y: n.y, px: n.x, py: n.y, tx: 1, clock: 6, blows: 0, target: 0, halted: false, waited: 0, hitAt: -99, hurtAt: -99,
      };
      this.crabs.push(c);
      this.tally[n.crab].sent++;
      this.emit({ type: 'spawn', crab: c });
    }
  }

  private makeFoe(kind: FoeKind, zone: number, at: Point, from?: number): Foe {
    const def = FOES[kind], side = def.building && !def.blocks, near = this.path.nearest(at[0], at[1]), d = from ?? near.along, p = this.path.at(d);
    const lane = def.speed ? this.rng.int(5) - 2 : 0, hp = Math.round(def.hp * this.stage.hp);
    const x = side ? at[0] : p.x - p.ty * lane * 6, y = side ? at[1] : p.y + p.tx * lane * 6;
    return { id: this.nextId++, kind, zone, hp, max: hp, hit: def.hit * this.stage.hit, d, post: near.along, lane, x, y, px: x, py: y, clock: ticks(def.every / 2), hitAt: -99, hurtAt: -99, slam: ticks(SLAM.every / 2), shotAt: -99 };
  }

  private reinforce(): void {
    const z = this.stage.zones[this.zone], w = z?.waves[this.wave], key = this.key;
    if (!z || !w || !key || this.tick - this.zoneAt < w.at * HZ) return;
    this.wave++;
    // They come out of the place they defend and take their stand a little ahead of it.
    w.send.forEach((kind, i) => {
      const stand = this.path.at(Math.max(0, key.post - (FOES[key.kind].r + 7 + i * 4) * U));
      this.foes.push(this.makeFoe(kind, this.zone, [stand.x, stand.y], key.d));
    });
  }

  private crabStep(): void {
    const wall = this.wall(), here = this.foes.filter((f) => f.zone === this.zone && !this.immune(f));
    this.crabs.sort((a, b) => b.d - a.d || a.id - b.id);
    // Where each lane is held up, seen from behind. Healers, archers and brawlers queue apart, so nobody who
    // stops early keeps a crab with shorter claws from the fight.
    const queues = [0, 1, 2].map(() => new Array<number>(LANES).fill(Infinity)), present = new Set<CrabId>(), fast = this.on('frenzy') ? SKILLS.frenzy.power : 1;
    let lead = -1;
    for (const c of this.crabs) if (c.kind !== 'medic' && c.lead <= 0) { lead = c.d; break; }
    for (const c of this.crabs) {
      const def = CRABS[c.kind], tail = queues[c.kind === 'medic' ? 2 : def.range > 8 ? 1 : 0]!;
      present.add(c.kind);
      c.px = c.x; c.py = c.y;
      let go = (def.speed * U) / HZ;
      if (c.lead > 0) { const used = Math.min(c.lead, go); c.lead -= used; go -= used; }
      c.clock -= fast;
      if (c.lead <= 0) {
        const busy = c.kind === 'medic' ? this.tend(c) : this.fight(c, here);
        if (busy) go = 0;
        let stop = Math.max(c.d, wall);
        if (c.kind === 'medic') stop = Math.min(stop, Math.max(c.d, lead - 7 * U));
        if (go > 0 && c.d + go > tail[c.lane]! - ROW) {
          // Held up in its lane: step over to the lane that is open furthest.
          let best = c.lane;
          for (let i = 0; i < LANES; i++) if (tail[i]! > tail[best]! + ROW) best = i;
          c.lane = best;
          stop = Math.min(stop, Math.max(c.d, tail[best]! - ROW));
        }
        // Someone slipped past while this one was still leaving its nest: turn round and meet them.
        const next = c.d > wall && !busy ? Math.max(wall, c.d - go) : Math.min(c.d + go, stop);
        c.halted = Math.abs(next - c.d) < go * 0.5 || busy;
        c.d = next;
        c.waited = c.halted ? c.waited + 1 : 0;
        if (c.halted) tail[c.lane] = Math.min(tail[c.lane]!, c.d);
      }
      this.stand(c);
    }
    for (const k of present) this.tally[k].ticks++;
    if (this.crabs.some((c) => c.hp <= 0)) this.dropCrabs();
  }

  private stand(c: Crab): void {
    const p = this.path.at(c.d), side = (c.lane - (LANES - 1) / 2) * 6, x = p.x - p.ty * side, y = p.y + p.tx * side;
    if (c.lead > 0) { const k = 1 - c.lead / c.leadFull; c.x = c.nx + (x - c.nx) * k; c.y = c.ny + (y - c.ny) * k; c.tx = x >= c.nx ? 1 : -1; } else { c.x = x; c.y = y; c.tx = p.tx < -0.2 ? -1 : 1; }
  }

  /** Attacks whatever is in reach. True while there is something to fight, so the crab stays put. */
  private fight(c: Crab, here: Foe[]): boolean {
    const def = CRABS[c.kind], reach = def.range * U;
    let target: Foe | null = null, best = Infinity;
    for (const f of here) {
      if (f.hp <= 0) continue;
      const fd = FOES[f.kind], ahead = f.d - fd.r * U - c.d;
      if (ahead > reach || c.d - f.d > reach) continue;
      if (c.kind === 'bomb' && !fd.building) continue;
      const score = Math.abs(f.d - c.d) - (fd.building ? 0 : 20);
      if (score < best) { best = score; target = f; }
    }
    if (c.kind === 'bomb') {
      if (target) { this.strike(c, target, c.hit); this.explode(c, target); return true; }
      if (c.waited >= BOMB.wait * HZ) {
        const f = here.find((o) => o.hp > 0 && FOES[o.kind].blocks && o.d - FOES[o.kind].r * U - c.d <= reach);
        if (f) { this.strike(c, f, c.hit * BOMB.share); this.explode(c, f); return true; }
      }
      return false;
    }
    c.target = target?.id ?? 0;
    if (!target) return false;
    if (c.clock > 0) return true;
    c.clock = def.every * HZ; c.blows++; c.hitAt = this.tick;
    if (c.kind === 'thunder') {
      const chain = [target], points: Point[] = [[c.x, c.y - 24]];
      for (let i = 1; i < CHAIN.length; i++) {
        const last = chain.at(-1)!, next = here.filter((f) => f.hp > 0 && !chain.includes(f) && Math.abs(f.d - last.d) <= reach * 1.5).sort((a, b) => Math.abs(a.d - last.d) - Math.abs(b.d - last.d) || a.id - b.id)[0];
        if (!next) break;
        chain.push(next);
      }
      chain.forEach((f, i) => { points.push([f.x, f.y - 14]); this.strike(c, f, c.hit * CHAIN[i]!); });
      this.emit({ type: 'chain', points });
    } else if (c.kind === 'galaxy') {
      const r = GALAXY.radius * U, pull = c.blows % GALAXY.pullEvery === 0;
      for (const f of here) {
        if (f.hp <= 0 || (f !== target && Math.hypot(f.x - target.x, f.y - target.y) > r)) continue;
        if (pull && FOES[f.kind].speed) f.d += (target.d - f.d) * 0.8;
        this.strike(c, f, c.hit);
      }
      this.emit({ type: 'boom', x: target.x, y: target.y, r, by: 'galaxy' });
    } else this.strike(c, target, c.hit);
    return true;
  }
  private explode(c: Crab, f: Foe): void { c.hp = 0; c.max = 0; this.emit({ type: 'boom', x: f.x, y: f.y, r: 34, by: 'bomb' }); }

  private strike(c: Crab, f: Foe, amount: number): void {
    const real = Math.min(f.hp, amount);
    f.hp -= amount; f.hurtAt = this.tick;
    this.tally[c.kind].damage += real;
    this.emit({ type: 'strike', crab: c, foe: f, amount: real });
  }

  /** Mends the crab with the smallest share of health in reach. Never keeps the medic from walking on. */
  private tend(c: Crab): boolean {
    if (c.clock > 0) return false;
    const reach = CRABS.medic.range * U;
    let who: Crab | null = null, low = 1;
    for (const o of this.crabs) if (o !== c && o.hp > 0 && o.hp < o.max && o.hp / o.max < low && Math.hypot(o.x - c.x, o.y - c.y) <= reach) { low = o.hp / o.max; who = o; }
    if (!who) return false;
    const amount = Math.min(who.max - who.hp, c.hit);
    who.hp += amount; c.clock = CRABS.medic.every * HZ; c.hitAt = this.tick;
    this.tally.medic.healed += amount;
    this.emit({ type: 'heal', x: who.x, y: who.y, amount, from: c });
    return false;
  }

  private foeStep(): void {
    let front: Crab | null = null;
    for (const c of this.crabs) if (c.lead <= 0 && (!front || c.d > front.d)) front = c;
    for (const f of this.foes) {
      f.px = f.x; f.py = f.y;
      if (f.zone !== this.zone || f.hp <= 0) continue;
      const def = FOES[f.kind], reach = def.range * U;
      if (def.speed) {
        // Walks to its post, and a few steps further to meet whoever is close.
        const goal = front && front.d > f.post - 16 * U ? Math.max(f.post - 10 * U, Math.min(f.post, front.d + reach * 0.8)) : f.post, step = (def.speed * U) / HZ;
        f.d += Math.max(-step, Math.min(step, goal - f.d));
        const p = this.path.at(f.d);
        f.x = p.x - p.ty * f.lane * 6; f.y = p.y + p.tx * f.lane * 6;
      }
      if (f.kind === 'king') this.slamStep(f, front);
      if (!def.every || --f.clock > 0) continue;
      if (f.kind === 'tower_archer' || f.kind === 'tower_cannon') {
        let aim: Crab | null = null;
        for (const c of this.crabs) if (c.lead <= 0 && (!aim || c.d > aim.d) && Math.hypot(c.x - f.x, c.y - f.y) <= reach) aim = c;
        if (!aim) continue;
        const cannon = f.kind === 'tower_cannon';
        this.fire({ kind: cannon ? 'cannon' : 'arrow', from: f.id, target: cannon ? 0 : aim.id, x0: f.x, y0: f.y - 52, x: aim.x, y: aim.y, r: cannon ? CANNON.radius * U : 0, hit: f.hit }, cannon ? CANNON.fuse : ARROW_TIME);
        f.shotAt = this.tick;
      } else {
        const close = this.crabs.filter((c) => c.lead <= 0 && f.d - c.d <= reach + def.r * U && c.d - f.d <= reach);
        if (!close.length) continue;
        for (const c of f.kind === 'guardian' || f.kind === 'king' ? close : close.slice(0, 1)) this.wound(c, f.hit, false);
        this.emit({ type: 'swing', foe: f });
      }
      f.clock = ticks(def.every); f.hitAt = this.tick;
    }
    if (this.crabs.some((c) => c.hp <= 0)) this.dropCrabs();
  }
  private slamStep(f: Foe, front: Crab | null): void {
    if (!front || f.d - front.d > 40 * U || --f.slam > 0) return;
    f.slam = ticks(SLAM.every);
    this.fire({ kind: 'slam', from: f.id, target: 0, x0: f.x, y0: f.y, x: front.x, y: front.y, r: SLAM.radius * U, hit: SLAM.hit * this.stage.hit }, SLAM.warn);
  }
  private fire(s: Omit<Shot, 'id' | 'born' | 'at'>, seconds: number): void {
    const shot: Shot = { ...s, id: this.nextId++, born: this.tick, at: this.tick + ticks(seconds) };
    this.shots.push(shot);
    this.emit({ type: 'shot', shot });
  }

  private land(): void {
    const due = this.shots.filter((s) => s.at <= this.tick);
    if (!due.length) return;
    this.shots = this.shots.filter((s) => s.at > this.tick);
    for (const s of due) {
      if (s.kind === 'arrow') { const c = this.crabs.find((o) => o.id === s.target); if (c && c.hp > 0) this.wound(c, s.hit, true); continue; }
      // A slam dies with the king who was swinging; a shell in the air does not care about its cannon.
      if (s.kind === 'slam' && !this.king) continue;
      for (const c of this.crabs) if (c.lead <= 0 && c.hp > 0 && Math.hypot(c.x - s.x, c.y - s.y) <= s.r) this.wound(c, s.hit, s.kind === 'cannon');
      this.emit({ type: 'boom', x: s.x, y: s.y, r: s.r, by: s.kind });
    }
    if (this.crabs.some((c) => c.hp <= 0)) this.dropCrabs();
  }

  private wound(c: Crab, amount: number, shot: boolean): void {
    if (c.hp <= 0) return;
    const real = amount * (shot && c.kind === 'hermit' ? HERMIT_BLOCK : 1) * (this.on('shield') ? SKILLS.shield.power : 1);
    this.tally[c.kind].taken += Math.min(c.hp, real);
    c.hp -= real; c.hurtAt = this.tick;
    this.emit({ type: 'hurt', crab: c, amount: real });
  }
  private dropCrabs(): void {
    for (const c of this.crabs) if (c.hp <= 0) this.emit({ type: 'crab_down', crab: c });
    this.crabs = this.crabs.filter((c) => c.hp > 0);
  }

  private bury(): void {
    const dead = this.foes.filter((f) => f.hp <= 0);
    if (!dead.length) return;
    this.foes = this.foes.filter((f) => f.hp > 0);
    const keyKind = this.stage.zones[this.zone]!.key;
    let taken = false;
    for (const f of dead) {
      const def = FOES[f.kind];
      if (def.building) { this.ruins.push({ kind: f.kind, x: f.x, y: f.y, at: this.tick }); if (def.every) this.towers++; }
      this.purse += def.bounty * HZ;
      this.emit({ type: 'foe_down', foe: f, bounty: def.bounty });
      if (f.kind === keyKind) taken = true;
      if (f.kind === 'king') { const core = this.key; if (core) this.emit({ type: 'exposed', foe: core }); }
    }
    if (!taken) return;
    if (this.zone === this.stage.zones.length - 1) { this.finish(true); return; }
    const reward = this.stage.zones[this.zone]!.reward;
    // Whoever is left gives the place up. Nothing is paid for them.
    for (const f of this.foes) if (f.zone === this.zone && FOES[f.kind].building) this.ruins.push({ kind: f.kind, x: f.x, y: f.y, at: this.tick });
    this.foes = this.foes.filter((f) => f.zone !== this.zone);
    this.purse += reward.gold * HZ; this.bonusRate += reward.rate;
    this.emit({ type: 'captured', zone: this.zone, gold: reward.gold });
    this.zone++; this.zoneAt = this.tick; this.wave = 0;
  }

  private finish(won: boolean): void { this.phase = won ? 'won' : 'lost'; this.emit({ type: 'end', won }); }

  /** A species took part if it stood on the field long enough, or did or suffered anything. */
  joined(): CrabId[] { return CRAB_IDS.filter((c) => { const t = this.tally[c]; return t.ticks >= XP.present * HZ || t.damage > 0 || t.healed > 0 || t.taken > 0; }); }

  result(): MatchResult {
    return {
      matchId: this.matchId, stage: this.stage.id, won: this.phase === 'won', seconds: this.seconds, zones: Math.min(this.zone, this.stage.zones.length - 1), joined: this.joined(),
      tally: structuredClone(this.tally), spent: CRAB_IDS.reduce((n, c) => n + this.tally[c].spent, 0), towers: this.towers, where: this.stage.zones[this.zone]!.name,
    };
  }
}
