import type { Path } from '../sim/path';
import { BASE, fnv, hashOf, type Config } from './config';
import {
  ARROW, BARREL, BOSSES, CANNON, CAPTAIN_CALLS, CART, COMBOS, CRABS, CRAB_IDS, ENGAGE, ENGINE, FOES, GATES, HZ, MAGE_FLIGHT, MAX_TROOPS, MELEE, MENDER, MIN_SHARE, NET, SKILLS, SLAM, SNIPER, TWIN, U, WARD, XP, atLevel, isMythic, ticks,
  type ComboId, type CrabDef, type CrabId, type FoeDef, type FoeKind, type GateId, type SkillId,
} from './data';
import { PASSIVES, SIEGE } from './passives';
import { beside, fieldOf, stageById, type Field, type StageDef, type Zone } from './stages';

export type Command = { type: 'deploy'; deckIndex: number } | { type: 'economyUp' } | { type: 'skill'; id: SkillId };
export interface Envelope { tick: number; sequence: number; command: Command }
export type Reason = 'over' | 'idle' | 'deck' | 'gold' | 'wallet' | 'cd' | 'species' | 'pop' | 'count' | 'mythic' | 'max' | 'wait';
export interface Verdict { ok: boolean; reasons: Reason[] }

interface Shell { hp: number; until: number; by: CrabId }
export interface Crab {
  readonly id: number; readonly kind: CrabId; readonly def: CrabDef; hp: number; max: number; hit: number;
  /** Along the road, and where it was a tick ago. */
  d: number; pd: number; x: number; y: number;
  clock: number; blows: number; target: number;
  /** Ticks of running without a stop; ticks held up by something in the way. */
  run: number; held: number;
  hitAt: number; hurtAt: number; bornAt: number; healedAt: number;
  absorb: number; dodgeAt: number; guardAt: number; castAt: number; stealthUntil: number; tauntUntil: number; netUntil: number; waveUntil: number; escortAt: number;
  met: boolean; seen: Set<number>; shells: Partial<Record<'angel' | 'escort', Shell>>;
  /** Tick a phoenix rises again; it keeps its place until then. */
  reviveAt: number; revived: boolean;
}
export interface Foe {
  readonly id: number; readonly kind: FoeKind; def: FoeDef; readonly zone: number; hp: number; max: number; hit: number;
  d: number; pd: number; readonly post: number; readonly side: number; readonly lane: number; x: number; y: number; px: number; py: number;
  clock: number; hitAt: number; hurtAt: number; readonly twin: number;
  armor: number; openUntil: number; layers: number; layersUntil: number; ward: number; wardUntil: number;
  slow: { share: number; until: number }; rootUntil: number; frozenUntil: number; chill: number; chillUntil: number; dragUntil: number;
  burn: { dps: number; until: number; by: CrabId } | null; poison: { dps: number; until: number; by: CrabId } | null;
  /** First shot of a bow tower: it shows whom it means before it shoots. */
  aim: { target: number; until: number } | null; warmed: boolean;
  called: boolean; mends: number; bounty: number; rideUntil: number;
  /** Boss script. */
  script: number; alt: number; phase: number;
}
export type ShotKind = 'arrow' | 'orb' | 'snipe' | 'shell' | 'slam' | 'net' | 'barrel';
/** Something on its way: it lands on a tick, whatever the picture is doing. */
export interface Shot { id: number; kind: ShotKind; from: number; source: string; zone: number; target: number; /** Centre along the road and reach, both in pixels. */ d: number; r: number; hit: number; magic: boolean; born: number; at: number; x0: number; y0: number; side: number }
export interface Ruin { art: string; size: number; x: number; y: number; at: number; big: boolean }

export type MatchEvent =
  | { type: 'spawn'; crab: Crab }
  | { type: 'strike'; crab: Crab | null; foe: Foe; amount: number; blocked?: 'layers' | 'immune' }
  | { type: 'swing'; crab: Crab; foe: Foe }
  | { type: 'chain'; points: [number, number][]; to: number[]; from: number }
  | { type: 'boom'; x: number; y: number; r: number; by: 'bomb' | 'shell' | 'galaxy' | 'slam' | 'quake' | 'barrel' }
  | { type: 'fx'; id: 'mud' | 'dash' | 'frost' | 'slash' | 'flame' | 'tentacle' | 'shadow'; x: number; y: number; from?: Crab }
  | { type: 'cast'; crab: Crab; name: 'taunt' | 'dome' | 'wave' | 'time' }
  | { type: 'heal'; crab: Crab; amount: number; from: Crab }
  | { type: 'mend'; foe: Foe; amount: number; from: Foe }
  | { type: 'hurt'; crab: Crab; amount: number }
  | { type: 'saved'; crab: Crab; how: 'dodge' | 'guard' | 'absorb' }
  | { type: 'crab_down'; crab: Crab; how: 'dead' | 'bomb' | 'egg' }
  | { type: 'revive'; crab: Crab }
  | { type: 'foe_down'; foe: Foe; bounty: number }
  | { type: 'call'; foe: Foe; count: number }
  | { type: 'ward'; foe: Foe; kind: 'layers' | 'hp' | 'broken' }
  | { type: 'phase'; foe: Foe; phase: number }
  | { type: 'shot'; shot: Shot }
  | { type: 'foe_swing'; foe: Foe }
  | { type: 'weather'; id: WeatherId; on: boolean }
  | { type: 'pushed' }
  | { type: 'combo'; id: ComboId; x: number; y: number }
  | { type: 'captured'; zone: number; gold: number; lost: number }
  | { type: 'exposed'; foe: Foe }
  | { type: 'skill'; id: SkillId }
  | { type: 'economy'; level: number }
  | { type: 'end'; won: boolean };

export type WeatherId = 'tide' | 'wind' | 'current' | 'fog' | 'overload' | 'stall' | 'carts';
export interface Weather { id: WeatherId; on: boolean; /** Seconds until it turns, and the length of what runs now. */ left: number; of: number }

export interface Tally { damage: number; healed: number; absorbed: number; taken: number; sent: number; ticks: number; spent: number }
export interface MatchResult {
  matchId: string; stage: number; won: boolean; seconds: number; gates: number; where: string; deck: CrabId[]; levels: Partial<Record<CrabId, number>>; joined: CrabId[]; mythic: boolean; cheated: boolean;
  tally: Record<CrabId, Tally>; wounds: Record<string, number>; spent: number; overflow: number; eco: number; marks: number[];
  /** Seconds the squad had no room in points, no room in numbers, and the wallet was full. */
  full: { pop: number; count: number; wallet: number; stuck: number };
}
interface Blow { pierce?: number; /** Not a blow of its own: never peels a counted shield. */ proc?: boolean; dot?: boolean; layers?: number; ward?: number; magic?: boolean }

export interface MatchOptions { matchId: string; stage: number; deck: readonly CrabId[]; levels: Partial<Record<CrabId, number>>; seed: number; config?: Config }

const NEVER = -9999;

/** One siege. Pure and deterministic: the same options and the same commands on the same ticks end the same way. */
export class Match {
  readonly matchId: string;
  readonly stage: StageDef;
  readonly field: Field;
  readonly path: Path;
  readonly deck: readonly CrabId[];
  readonly levels: Partial<Record<CrabId, number>>;
  readonly seed: number;
  config: Config;
  readonly configHash: string;
  tick = 0;
  phase: 'preview' | 'running' | 'won' | 'lost' = 'preview';
  eco = 1;
  zone = 0;
  zoneAt = 0;
  crabs: Crab[] = [];
  foes: Foe[] = [];
  shots: Shot[] = [];
  ruins: Ruin[] = [];
  readonly readyAt: number[];
  skills: Record<SkillId, { until: number; ready: number }> = { shield: { until: 0, ready: 0 }, frenzy: { until: 0, ready: 0 } };
  events: MatchEvent[] = [];
  record = true;
  /** Set by anything a player could not do; such a match pays nothing. */
  cheated = false;
  /** Numbers changed while it ran, so its commands alone no longer tell the story. */
  tampered = false;
  readonly commands: Envelope[] = [];
  readonly tally = Object.fromEntries(CRAB_IDS.map((c) => [c, { damage: 0, healed: 0, absorbed: 0, taken: 0, sent: 0, ticks: 0, spent: 0 }])) as Record<CrabId, Tally>;
  readonly wounds: Record<string, number> = {};
  readonly marks: number[] = [];
  overflow = 0;
  readonly full = { pop: 0, count: 0, wallet: 0, stuck: 0 };
  private readonly deployed = new Set<CrabId>();

  /** Gold in twentieths, so income stays a whole number on every tick. */
  private purse: number;
  private bonusRate = 0;
  private nextId = 1;
  private sky: Partial<Record<WeatherId, boolean>> = {};
  private gusts = 0;
  private carts = 0;

  constructor(o: MatchOptions) {
    this.matchId = o.matchId; this.stage = stageById(o.stage); this.deck = [...o.deck]; this.levels = { ...o.levels }; this.seed = o.seed;
    this.config = o.config ?? BASE; this.configHash = hashOf(this.config);
    this.field = fieldOf(this.stage); this.path = this.field.path;
    this.readyAt = this.deck.map(() => 0);
    this.purse = this.config.economy.start * HZ;
    this.field.zones.forEach((z, i) => { for (const p of z.posts) this.foes.push(this.makeFoe(p.kind, i, p.d, p.side, { twin: p.twin ?? -1 })); });
  }

  // ---- What anyone may look at --------------------------------------------------------------------

  get gold(): number { return Math.floor(this.purse / HZ); }
  get rate(): number { return this.config.economy.rate[this.eco - 1]! + this.bonusRate; }
  get wallet(): number { return this.config.economy.cap[this.eco - 1]!; }
  get ecoPrice(): number | null { return this.eco < 6 ? this.config.economy.price[this.eco]! : null; }
  get seconds(): number { return this.tick / HZ; }
  get left(): number { return Math.max(0, this.stage.limit - this.seconds); }
  get over(): boolean { return this.phase === 'won' || this.phase === 'lost'; }
  get here(): Zone { return this.field.zones[Math.min(this.zone, this.field.zones.length - 1)]!; }
  get gate(): GateId { return this.here.gate; }
  get popUsed(): number { return this.crabs.reduce((n, c) => n + this.config.crabs[c.kind].pop, 0); }
  get key(): Foe | undefined { const k = GATES[this.gate].key; return this.foes.find((f) => f.zone === this.zone && f.kind === k); }
  get king(): Foe | undefined { return this.foes.find((f) => f.kind === 'king'); }
  /** The one whose health tells how the gate is going. */
  get main(): Foe | undefined { return this.gate === 'K' ? this.king ?? this.key : this.key; }
  get spawnAt(): number { return this.here.from; }
  /** Crabs on their feet. */
  active(): Crab[] { return this.crabs.filter((c) => !c.reviveAt && c.hp > 0); }
  /** Whatever can be hurt in the open part of the road. */
  targets(): Foe[] { return this.foes.filter((f) => f.zone === this.zone && f.hp > 0 && !this.immune(f)); }
  immune(f: Foe): boolean { return f.kind === 'castle_core' && !!this.king; }
  front(): Crab | null { let best: Crab | null = null; for (const c of this.crabs) if (!c.reviveAt && c.hp > 0 && (!best || c.d > best.d)) best = c; return best; }
  engaged(): boolean { const f = this.front(); return !!f && this.targets().some((o) => o.d - f.d <= ENGAGE * U); }
  gateFace(): number { const m = this.main; return m ? m.d - (m.def.r + 2) * U : this.path.length; }
  on(s: SkillId): boolean { return this.tick < this.skills[s].until; }
  /** Reach after the fog had its say. */
  reach(range: number): number { const t = this.stage.twists.fog; return t && this.sky.fog ? Math.max(4, range * t.cut) : range; }
  armorOf(f: Foe): number {
    if (f.openUntil > this.tick) return 0;
    let a = f.armor;
    if (f.poison && f.poison.until > this.tick) a = Math.max(0, a - 0.1);
    if (this.sky.tide && this.stage.twists.tide) a *= this.stage.twists.tide.cut;
    return a;
  }
  drain(): MatchEvent[] { const e = this.events; this.events = []; return e; }
  emit(e: MatchEvent): void { if (this.record) this.events.push(e); }

  /** What the sky and the sea are about to do in this part of the road. */
  weather(): Weather[] {
    const t = this.stage.twists, g = this.gate, since = this.tick - this.zoneAt, out: Weather[] = [];
    const cycle = (id: WeatherId, every: number, lasts: number) => { const p = since % ticks(every), start = ticks(every - lasts), on = p >= start; out.push({ id, on, left: (on ? ticks(every) - p : start - p) / HZ, of: on ? lasts : every - lasts }); };
    if (t.tide?.gate === g) cycle('tide', t.tide.every, t.tide.lasts);
    if (t.current?.gate === g) cycle('current', t.current.every, t.current.lasts);
    if (t.fog?.gates.includes(g)) cycle('fog', t.fog.every, t.fog.lasts);
    if (t.wind?.gate === g && this.gusts < t.wind.times) { const every = ticks(t.wind.every), left = every - (since % every); out.push({ id: 'wind', on: left <= ticks(1.5), left: left / HZ, of: t.wind.every }); }
    if (t.overload?.gates.includes(g)) {
      const o = t.overload, p = since % ticks(o.every), fast = ticks(o.every - o.fast - o.stop), stop = ticks(o.every - o.stop);
      out.push(p < fast ? { id: 'overload', on: false, left: (fast - p) / HZ, of: o.every - o.fast - o.stop } : p < stop ? { id: 'overload', on: true, left: (stop - p) / HZ, of: o.fast } : { id: 'stall', on: true, left: (ticks(o.every) - p) / HZ, of: o.stop });
    }
    if (t.carts === g && this.carts < CART.count) { const due = ticks(4) + this.carts * ticks(CART.every); out.push({ id: 'carts', on: false, left: Math.max(0, due - since) / HZ, of: CART.every }); }
    return out;
  }

  // ---- What the player can do -----------------------------------------------------------------------

  canDeploy(index: number): Verdict {
    const id = this.deck[index], reasons: Reason[] = [];
    if (this.over) reasons.push('over');
    if (!id) return { ok: false, reasons: [...reasons, 'deck'] };
    const n = this.config.crabs[id];
    if (this.gold < n.cost && !this.config.endless) reasons.push(n.cost > this.wallet ? 'wallet' : 'gold');
    if (this.tick < this.readyAt[index]!) reasons.push('cd');
    if (this.crabs.filter((c) => c.kind === id).length >= n.max) reasons.push('species');
    if (this.popUsed + n.pop > this.config.pop) reasons.push('pop');
    if (this.crabs.length >= this.config.count) reasons.push('count');
    if (isMythic(id) && this.crabs.some((c) => isMythic(c.kind))) reasons.push('mythic');
    return { ok: !reasons.length, reasons };
  }
  check(c: Command): Verdict {
    if (c.type === 'deploy') return this.canDeploy(c.deckIndex);
    const no = (...reasons: Reason[]): Verdict => ({ ok: !reasons.length, reasons });
    if (this.over) return no('over');
    if (this.phase === 'preview') return no('idle');
    if (c.type === 'economyUp') return this.ecoPrice === null ? no('max') : this.gold < this.ecoPrice && !this.config.endless ? no('gold') : no();
    return this.tick < this.skills[c.id].ready ? no('wait') : no();
  }

  /** Checks everything first, then changes everything: a refused command costs nothing. */
  act(command: Command): Verdict {
    const v = this.check(command);
    if (!v.ok) return v;
    this.commands.push({ tick: this.tick, sequence: this.commands.length, command });
    if (command.type === 'deploy') {
      const id = this.deck[command.deckIndex]!, n = this.config.crabs[id];
      this.pay(n.cost);
      this.tally[id].spent += n.cost; this.tally[id].sent++;
      this.readyAt[command.deckIndex] = this.tick + ticks(n.cd);
      this.deployed.add(id);
      const c = this.makeCrab(id);
      this.crabs.push(c);
      this.phase = 'running';
      this.emit({ type: 'spawn', crab: c });
    } else if (command.type === 'economyUp') {
      this.pay(this.ecoPrice!);
      this.eco++;
      this.emit({ type: 'economy', level: this.eco });
    } else {
      const s = SKILLS[command.id];
      this.skills[command.id] = { until: this.tick + ticks(s.dur), ready: this.tick + ticks(s.wait) };
      this.emit({ type: 'skill', id: command.id });
    }
    return v;
  }
  private pay(gold: number): void { if (!this.config.endless) this.purse -= gold * HZ; }
  /** Every coin goes through here, so nothing slips past the wallet. Returns what did not fit. */
  private earn(units: number): number {
    const room = Math.max(0, this.wallet * HZ - this.purse), lost = Math.max(0, units - room);
    this.purse += units - lost; this.overflow += lost / HZ;
    return lost / HZ;
  }

  // ---- One tick ---------------------------------------------------------------------------------------

  /** Commands were taken before this. Then: income, moves, blows, deaths, gates, the clock. */
  step(): void {
    if (this.phase !== 'running') return;
    this.tick++;
    this.earn(this.rate);
    this.skyStep();
    this.moveCrabs();
    this.moveFoes();
    this.crabStep();
    this.foeStep();
    this.land();
    this.smoulder();
    this.fall();
    this.bury();
    this.count();
    if (this.phase === 'running' && this.tick >= this.stage.limit * HZ) this.finish(false);
  }

  private skyStep(): void {
    const t = this.stage.twists, since = this.tick - this.zoneAt, now: Partial<Record<WeatherId, boolean>> = {};
    for (const w of this.weather()) if (w.on) now[w.id] = true;
    for (const id of ['tide', 'current', 'fog', 'overload', 'stall', 'wind'] as const) if (!!now[id] !== !!this.sky[id]) this.emit({ type: 'weather', id, on: !!now[id] });
    this.sky = now;
    if (t.wind?.gate === this.gate && this.gusts < t.wind.times && since > 0 && since % ticks(t.wind.every) === 0) {
      this.gusts++;
      for (const c of this.active()) if (c.kind !== 'Rock') { c.d = Math.max(this.spawnAt, c.d - t.wind.push * U); c.run = 0; }
      this.emit({ type: 'pushed' });
    }
    if (t.carts === this.gate && this.carts < CART.count && this.key && since >= ticks(4) + this.carts * ticks(CART.every)) {
      this.carts++;
      const f = this.makeFoe('cart', this.zone, this.key.d - 4 * U, 0, { from: this.key.d + 30 * U });
      f.rideUntil = this.tick + ticks(CART.ride);
      this.foes.push(f);
      this.emit({ type: 'call', foe: f, count: 1 });
    }
    const relief = this.config.relief;
    if (relief.every && since > 0 && since % ticks(relief.every) === 0 && this.main && this.troops() < relief.most) this.call(this.main, relief.count);
  }
  private troops(): number { return this.foes.filter((f) => f.zone === this.zone && f.hp > 0 && (f.kind === 'soldier' || f.kind === 'guard')).length; }

  private makeCrab(id: CrabId): Crab {
    const n = this.config.crabs[id], level = this.levels[id] ?? 1, hp = atLevel(n.hp, level), d = this.spawnAt, p = this.path.at(d);
    return {
      id: this.nextId++, kind: id, def: { ...CRABS[id], ...n }, hp, max: hp, hit: atLevel(n.hit, level), d, pd: d, x: p.x, y: p.y,
      clock: 0, blows: 0, target: 0, run: 0, held: 0, hitAt: NEVER, hurtAt: NEVER, bornAt: this.tick, healedAt: NEVER,
      absorb: id === 'Blue' ? 35 : 0, dodgeAt: this.tick, guardAt: this.tick, castAt: this.tick, stealthUntil: id === 'Ninja' ? this.tick + ticks(5) : 0, tauntUntil: 0, netUntil: 0, waveUntil: 0, escortAt: NEVER,
      met: false, seen: new Set(), shells: {}, reviveAt: 0, revived: false,
    };
  }

  private makeFoe(kind: FoeKind, zone: number, d: number, side: number, o: { twin?: number; from?: number; bounty?: number } = {}): Foe {
    const n = this.config.foes[kind], t = this.stage.twists, s = this.stage.id - 1, [ha, hb] = this.config.scale.hp, [da, db] = this.config.scale.hit, gate = this.stage.gates[zone]!;
    let def: FoeDef = { ...FOES[kind], ...n }, hp = Math.round(n.hp * (ha + hb * s)), hit = n.hit * (da + db * s), armor = 0;
    if (kind === 'barrel') hp = n.hp;
    if (kind === 'sniper' && t.sniperHit) hit = t.sniperHit;
    if (kind === 'king' && t.boss) { const b = BOSSES[t.boss]; def = { ...def, name: b.name, art: b.art, tip: b.tip, size: 150 }; }
    if (t.armor?.gates.includes(gate) && (kind === 'soldier' || kind === 'guard' || kind === 'guardian')) {
      armor = t.armor.value;
      // Armour opens for two seconds after a blow, so the blows come further apart and hit harder.
      if (kind === 'guardian' && t.armor.swing) { hit *= t.armor.swing / def.every; def = { ...def, every: t.armor.swing }; }
    }
    if (kind === 'barrel' || kind === 'pillar') hit = 0;
    const id = this.nextId++, lane = side ? 0 : (((id * 7 + this.seed) % 5) + 5) % 5 - 2, at = o.from ?? d;
    const f: Foe = {
      id, kind, def, zone, hp, max: hp, hit, d: at, pd: at, post: d, side, lane, x: 0, y: 0, px: 0, py: 0,
      clock: ticks(kind === 'cannon' || kind === 'sniper' ? 1 + Math.max(0, o.twin ?? 0) * TWIN.offset : def.every / 2), hitAt: NEVER, hurtAt: NEVER, twin: o.twin ?? -1,
      armor, openUntil: 0, layers: kind === 'castle_core' ? t.coreLayers ?? 0 : 0, layersUntil: Infinity, ward: 0, wardUntil: 0,
      slow: { share: 0, until: 0 }, rootUntil: 0, frozenUntil: 0, chill: 0, chillUntil: 0, dragUntil: 0, burn: null, poison: null, aim: null, warmed: false,
      called: false, mends: 0, bounty: o.bounty ?? FOES[kind].bounty, rideUntil: 0, script: kind === 'king' ? ticks(t.boss === 'pirate' ? WARD.first : SLAM.every / 2) : 0, alt: 0, phase: 1,
    };
    if (kind === 'cannon' && t.twin === gate) f.def = { ...def, every: TWIN.every };
    this.place(f); f.px = f.x; f.py = f.y;
    return f;
  }
  private place(f: Foe): void {
    if (f.side) { [f.x, f.y] = beside(this.path, f.d, f.side); return; }
    const p = this.path.at(f.d), off = f.def.cls === 'troop' ? f.lane * 11 : 0;
    f.x = p.x - p.ty * off; f.y = p.y + p.tx * off;
  }

  // ---- Walking -----------------------------------------------------------------------------------------

  /** Where the closest thing that blocks the road begins. A gate not taken yet stops everyone. */
  private wall(): number { let w = this.path.length; for (const f of this.foes) if (f.zone === this.zone && f.hp > 0 && f.def.blocks) w = Math.min(w, f.d - f.def.r * U); return w; }

  private moveCrabs(): void {
    const wall = this.wall(), here = this.targets(), t = this.stage.twists, drift = t.current && this.sky.current ? 1 - t.current.slow : 1;
    let lead = NEVER;
    for (const c of this.crabs) if (c.kind !== 'Medic' && !c.reviveAt && c.d > lead) lead = c.d;
    for (const c of this.crabs) {
      c.pd = c.d;
      if (c.reviveAt) continue;
      const go = (c.def.speed * U * drift) / HZ, foe = c.kind === 'Medic' && lead > NEVER ? null : this.choose(c, here);
      c.target = foe?.id ?? 0;
      let next = c.d;
      if (!foe) {
        // Healers stay a little behind the crab in front.
        const stop = Math.min(wall - 0.5 * U, c.kind === 'Medic' && lead > NEVER ? lead - 7 * U : Infinity);
        // Someone slipped past while this one was elsewhere: turn round and meet them.
        next = c.d > wall ? Math.max(wall - 0.5 * U, c.d - go) : Math.max(c.d, Math.min(c.d + go, stop));
      }
      const walked = Math.abs(next - c.d);
      c.d = next;
      c.run = walked > go * 0.5 ? c.run + 1 : foe ? c.run : 0;
      c.held = !foe && walked < go * 0.5 ? c.held + 1 : 0;
      const p = this.path.at(c.d); c.x = p.x; c.y = p.y;
    }
  }

  /** Whom this crab goes for, if anyone is in reach. */
  private choose(c: Crab, here: readonly Foe[]): Foe | null {
    const reach = this.reach(c.def.range) * U, melee = c.def.range <= MELEE;
    let best: Foe | null = null, low = Infinity;
    for (const f of here) {
      const gap = f.d - f.def.r * U - c.d;
      if (gap > reach || c.d - f.d > reach) continue;
      const solid = f.def.cls === 'tower' || f.def.cls === 'building';
      if (c.kind === 'Bomb' && !solid && f.def.cls !== 'boss') continue;
      let score = Math.abs(f.d - c.d);
      if (SIEGE.has(c.kind)) score += f.kind === 'banner' ? -9000 : f.kind === 'pillar' ? -8000 : f.kind === 'barrel' ? -7000 : solid ? -4000 : 0;
      else if (c.kind === 'Pirate') score += f.kind === 'mender' ? -9000 : f.kind === 'cart' ? -8000 : f.def.cls === 'troop' ? -7000 : 0;
      else score += f.def.cls === 'troop' ? -400 : f.def.cls === 'tower' ? -200 : 0;
      // Claws have to deal with whoever stands in the way before anything else.
      if (melee && f.def.blocks && c.kind !== 'Bomb') score -= 20000;
      if (score < low) { low = score; best = f; }
    }
    return best;
  }

  private moveFoes(): void {
    const front = this.front();
    for (const f of this.foes) {
      f.px = f.x; f.py = f.y; f.pd = f.d;
      if (f.zone !== this.zone || !f.def.speed || f.hp <= 0) continue;
      if (f.rootUntil > this.tick || f.frozenUntil > this.tick) { this.place(f); continue; }
      const slow = f.slow.until > this.tick ? 1 - f.slow.share : 1, step = (f.def.speed * U * slow) / HZ;
      // Troops keep to their post, and go a few steps to meet whoever comes close.
      const eager = front && front.d > f.post - 18 * U && f.def.blocks, goal = eager ? Math.max(f.post - 10 * U, Math.min(f.post, front.d + (f.def.r + f.def.range * 0.8) * U)) : f.post;
      f.d += Math.max(-step, Math.min(step, goal - f.d));
      this.place(f);
    }
  }

  // ---- Crabs fighting --------------------------------------------------------------------------------------

  private crabStep(): void {
    const fast = this.on('frenzy') ? SKILLS.frenzy.power : 1;
    for (const c of [...this.crabs].sort((a, b) => a.id - b.id)) {
      if (c.reviveAt) { if (this.tick >= c.reviveAt) this.rise(c); continue; }
      if (c.hp <= 0) continue;
      c.clock -= fast;
      PASSIVES[c.kind].tick?.(this, c);
      if (c.netUntil > this.tick) continue;
      if (c.kind === 'Bomb') { this.fuse(c); continue; }
      if (c.clock > 0) continue;
      if (c.kind === 'Medic' && this.tend(c)) continue;
      const f = c.kind === 'Medic' ? this.choose(c, this.targets()) : this.foes.find((o) => o.id === c.target);
      if (!f || f.hp <= 0) continue;
      c.clock = c.def.every * HZ; c.blows++; c.hitAt = this.tick; c.stealthUntil = 0; c.target = f.id;
      this.emit({ type: 'swing', crab: c, foe: f });
      if (c.kind === 'Medic') { this.hit(c, f, 8); continue; }
      const strike = PASSIVES[c.kind].strike;
      if (strike) strike(this, c, f); else this.hit(c, f, c.hit);
    }
  }

  private fuse(c: Crab): void {
    const f = this.foes.find((o) => o.id === c.target && o.hp > 0);
    let main: Foe | undefined = f, share = 1;
    if (f?.def.cls === 'boss') share = 0.6;
    else if (!f) {
      if (c.held < ticks(2)) return;
      main = this.targets().find((o) => o.def.blocks && o.d - o.def.r * U - c.d <= c.def.range * U);
      share = 0.6;
    }
    if (!main) return;
    this.emit({ type: 'swing', crab: c, foe: main });
    const wet = !!main.poison && main.poison.until > this.tick, solid = main.def.cls === 'building' || main.def.cls === 'tower';
    this.hit(c, main, c.hit * share * (solid && this.combo('breach', wet, main) ? COMBOS.breach.power : 1));
    if (share === 1) for (const o of this.targets()) if (o !== main && o.def.cls === 'troop' && Math.abs(o.d - main.d) <= 7 * U) this.hit(c, o, c.hit * 0.5, { proc: true });
    this.emit({ type: 'boom', x: main.x, y: main.y, r: 7 * U, by: 'bomb' });
    c.hp = 0;
    this.emit({ type: 'crab_down', crab: c, how: 'bomb' });
    this.crabs = this.crabs.filter((o) => o !== c);
  }

  /** Mends the friend with the smallest share of health in reach. */
  private tend(c: Crab): boolean {
    const reach = this.reach(c.def.range) * U;
    let who: Crab | null = null, low = 1;
    for (const o of this.active()) if (o !== c && o.hp < o.max && o.hp / o.max < low && Math.abs(o.d - c.d) <= reach) { low = o.hp / o.max; who = o; }
    if (!who) return false;
    c.clock = c.def.every * HZ; c.hitAt = this.tick; c.blows++;
    this.mend(c, who, c.hit);
    if (who.kind === 'Hermit' && low < COMBOS.escort.below && this.tick - who.escortAt >= ticks(COMBOS.escort.wait) && this.combo('escort', true, who)) { who.escortAt = this.tick; this.cover(who, 'escort', COMBOS.escort.shield, COMBOS.escort.lasts, 'Medic'); }
    return true;
  }
  mend(from: Crab, to: Crab, amount: number): void {
    const real = Math.min(to.max - to.hp, amount);
    if (real <= 0) return;
    to.hp += real; to.healedAt = this.tick;
    this.tally[from.kind].healed += real;
    this.emit({ type: 'heal', crab: to, amount: real, from });
  }
  cover(c: Crab, key: 'angel' | 'escort', hp: number, seconds: number, by: CrabId): void { c.shells[key] = { hp: Math.max(hp, c.shells[key] && c.shells[key]!.until > this.tick ? c.shells[key]!.hp : 0), until: this.tick + ticks(seconds), by }; }
  /** True when a combo may add its bonus; tells the picture once. */
  combo(id: ComboId, holds: boolean, at: { x: number; y: number }): boolean {
    if (!holds || !this.config.combos) return false;
    this.emit({ type: 'combo', id, x: at.x, y: at.y });
    return true;
  }

  /** Same kind of fire: the stronger one stays, the time starts again. */
  burn(f: Foe, dps: number, seconds: number, by: CrabId): void {
    const old = f.burn && f.burn.until > this.tick ? f.burn : null;
    f.burn = old && old.dps > dps ? { ...old, until: Math.max(old.until, this.tick + ticks(seconds)) } : { dps, until: this.tick + ticks(seconds), by };
  }

  /** Everything that hurts a foe. Immunity first, then counted shields, armour, pillars, and the shield with health. */
  hit(c: Crab | null, f: Foe, amount: number, o: Blow = {}, by: CrabId | null = c?.kind ?? null): number {
    if (f.hp <= 0) return 0;
    if (this.immune(f)) { this.emit({ type: 'strike', crab: c, foe: f, amount: 0, blocked: 'immune' }); return 0; }
    if (f.layers > 0 && f.layersUntil > this.tick) {
      if (!o.proc && !o.dot) {
        f.layers = Math.max(0, f.layers - 1 - (o.layers ?? 0)); f.hurtAt = this.tick;
        this.emit({ type: 'strike', crab: c, foe: f, amount: 0, blocked: 'layers' });
        if (!f.layers) this.emit({ type: 'ward', foe: f, kind: 'broken' });
      }
      return 0;
    }
    const magic = o.magic ?? (!!o.dot || (c?.def.magic ?? false));
    let left = amount * (magic ? 1 : 1 - this.armorOf(f) * (1 - (o.pierce ?? 0)));
    if (f.kind === 'castle_core' && this.stage.twists.pillars) left *= 1 - 0.25 * this.foes.filter((p) => p.kind === 'pillar' && p.hp > 0).length;
    if (f.ward > 0 && f.wardUntil > this.tick) {
      const spent = Math.min(f.ward, left); left -= spent;
      f.ward = Math.max(0, f.ward - spent - (o.ward ?? 0));
      if (!f.ward) this.emit({ type: 'ward', foe: f, kind: 'broken' });
    }
    const real = Math.min(f.hp, left);
    f.hp -= real;
    if (!o.dot) f.hurtAt = this.tick;
    if (by) this.tally[by].damage += real;
    if (!o.dot && real > 0) this.emit({ type: 'strike', crab: c, foe: f, amount: real });
    return real;
  }

  private smoulder(): void {
    for (const f of this.foes) for (const k of ['burn', 'poison'] as const) {
      const e = f[k];
      if (!e) continue;
      if (e.until <= this.tick || f.zone !== this.zone) { f[k] = null; continue; }
      this.hit(null, f, e.dps / HZ, { dot: true }, e.by);
    }
  }

  // ---- The garrison ------------------------------------------------------------------------------------------

  /** How fast a foe's clock runs. */
  private pace(f: Foe): number {
    if (f.frozenUntil > this.tick) return 0;
    let k = 1;
    if (f.chillUntil > this.tick) k *= 1 - f.chill;
    if (f.def.cls === 'tower') {
      if (f.dragUntil > this.tick) k *= 0.6;
      const o = this.stage.twists.overload;
      if (o && this.sky.stall) return 0;
      if (o && this.sky.overload) k *= o.power;
      if (this.foes.some((b) => b.kind === 'banner' && b.zone === this.zone && b.hp > 0)) k *= 1.35;
    }
    return k;
  }
  private seen(f: Foe): Crab[] {
    const reach = this.reach(f.def.range) * U;
    return this.active().filter((c) => c.stealthUntil <= this.tick && Math.abs(c.d - f.d) <= reach + f.def.r * U);
  }
  private taunter(f: Foe, among: readonly Crab[]): Crab | undefined { return among.filter((c) => c.tauntUntil > this.tick && Math.abs(c.d - f.d) <= 20 * U).sort((a, b) => b.d - a.d || a.id - b.id)[0]; }

  private foeStep(): void {
    for (const f of [...this.foes].sort((a, b) => a.id - b.id)) {
      if (f.zone !== this.zone || f.hp <= 0) continue;
      const pace = this.pace(f);
      if (f.kind === 'king') this.scriptStep(f, pace);
      if ((f.kind === 'captain' && !f.called) && f.hp < f.max / 2) { f.called = true; this.call(f, CAPTAIN_CALLS); }
      if (f.kind === 'mender') { this.menderStep(f, pace); continue; }
      if (f.kind === 'cart') { if (this.tick >= f.rideUntil) this.deliver(f); continue; }
      if (!f.def.every) continue;
      f.clock -= pace;
      if (f.def.cls === 'tower') this.towerStep(f, pace); else this.brawl(f);
    }
  }

  private towerStep(f: Foe, pace: number): void {
    if (!pace) return;
    if (f.aim) {
      const c = this.crabs.find((o) => o.id === f.aim!.target && !o.reviveAt);
      if (!c || c.hp <= 0) f.aim = null;
      else { if (this.tick < f.aim.until) return; f.aim = null; f.warmed = true; this.shoot(f, c, 'arrow', ARROW.flight); return; }
    }
    if (f.clock > 0) return;
    const among = this.seen(f);
    if (!among.length) return;
    const bait = this.taunter(f, among);
    if (f.kind === 'archer') {
      const c = bait ?? among.reduce((a, b) => (b.d > a.d ? b : a));
      if (!f.warmed) { f.aim = { target: c.id, until: this.tick + ticks(ARROW.aim) }; return; }
      this.shoot(f, c, 'arrow', ARROW.flight);
    } else if (f.kind === 'mage') this.shoot(f, bait ?? among.reduce((a, b) => (b.d > a.d ? b : a)), 'orb', MAGE_FLIGHT);
    else if (f.kind === 'sniper') this.shoot(f, bait ?? among.reduce((a, b) => (b.hit > a.hit ? b : a)), 'snipe', SNIPER.lock);
    else { f.clock = f.def.every * HZ; this.shell(f, bait ? bait.d : this.crowd(among), f.hit, f.twin); }
  }
  private shoot(f: Foe, c: Crab, kind: ShotKind, seconds: number): void {
    f.clock = f.def.every * HZ; f.hitAt = this.tick;
    this.fire({ kind, from: f.id, source: f.kind, target: c.id, d: c.d, r: 0, hit: f.hit, magic: f.def.magic, x0: f.x, y0: f.y, side: 0 }, seconds);
  }
  private shell(f: Foe, d: number, hit: number, twin: number): void { f.hitAt = this.tick; this.fire({ kind: 'shell', from: f.id, source: f.kind === 'king' ? 'king' : 'cannon', target: 0, d, r: CANNON.radius * U, hit, magic: false, x0: f.x, y0: f.y, side: twin }, CANNON.warn); }
  /** Middle of the thickest bunch. */
  private crowd(among: readonly Crab[]): number {
    let best = among[0]!, most = 0;
    const with_ = (c: Crab) => among.filter((o) => Math.abs(o.d - c.d) <= CANNON.radius * U);
    for (const c of among) { const n = with_(c).length; if (n > most || (n === most && c.d > best.d)) { most = n; best = c; } }
    const bunch = with_(best);
    return bunch.reduce((n, c) => n + c.d, 0) / bunch.length;
  }
  private fire(s: Omit<Shot, 'id' | 'born' | 'at' | 'zone'>, seconds: number): void {
    const shot: Shot = { ...s, zone: this.zone, id: this.nextId++, born: this.tick, at: this.tick + ticks(seconds) };
    this.shots.push(shot);
    this.emit({ type: 'shot', shot });
  }

  private brawl(f: Foe): void {
    if (f.clock > 0) return;
    const reach = f.def.range * U, close = this.active().filter((c) => f.d - f.def.r * U - c.d <= reach && c.d - f.d <= reach).sort((a, b) => b.d - a.d || a.id - b.id);
    if (!close.length) return;
    f.clock = f.def.every * HZ; f.hitAt = this.tick;
    this.emit({ type: 'foe_swing', foe: f });
    for (const c of close.slice(0, f.kind === 'guardian' ? 3 : 1)) this.wound(c, f.hit, { source: f.kind, magic: false, area: false, shot: false });
    const open = this.stage.twists.armor?.open;
    if (f.kind === 'guardian' && open && f.armor) f.openUntil = this.tick + ticks(open);
  }

  private menderStep(f: Foe, pace: number): void {
    if (f.mends >= MENDER.times || !this.engaged()) return;
    f.script += pace;
    if (f.script < ticks(MENDER.every)) return;
    const hurt = this.targets().filter((o) => o !== f && o.hp < o.max && o.def.cls !== 'troop').sort((a, b) => (a.def.cls === 'boss' ? 0 : 1) - (b.def.cls === 'boss' ? 0 : 1) || a.hp / a.max - b.hp / b.max || a.id - b.id)[0];
    if (!hurt) return;
    f.script = 0; f.mends++; f.hitAt = this.tick;
    const amount = Math.min(hurt.max - hurt.hp, hurt.max * MENDER.share * (hurt.burn && hurt.burn.until > this.tick ? 0.5 : 1));
    hurt.hp += amount;
    this.emit({ type: 'mend', foe: hurt, amount, from: f });
  }
  private deliver(f: Foe): void {
    const boss = this.key;
    if (boss && boss.hp > 0) { boss.ward = CART.shield; boss.wardUntil = this.tick + ticks(CART.lasts); this.emit({ type: 'ward', foe: boss, kind: 'hp' }); }
    this.foes = this.foes.filter((o) => o !== f);
  }
  /** Fresh troops step out of the place they defend. They pay nothing. */
  private call(f: Foe, count: number, kind: FoeKind = 'soldier'): void {
    const room = kind === 'soldier' ? Math.max(0, MAX_TROOPS - this.troops()) : count, n = Math.min(count, room), face = f.d - f.def.r * U;
    for (let i = 0; i < n; i++) this.foes.push(this.makeFoe(kind, f.zone, face - (kind === 'mender' ? MENDER.gap - 5 : 7 + (i % 4) * 3) * U, 0, { from: f.d, bounty: 0 }));
    if (n) this.emit({ type: 'call', foe: f, count: n });
  }

  /** What the four region bosses do on top of their plain blows. */
  private scriptStep(f: Foe, pace: number): void {
    const boss = this.stage.twists.boss, front = this.front();
    if (!boss || !front || f.d - front.d > ENGAGE * U) return;
    const share = f.hp / f.max;
    if (boss === 'tide') {
      const phase = Math.max(f.phase, share < 0.3 ? 3 : share < 0.65 ? 2 : 1);
      if (phase !== f.phase) {
        // The old part of the fight stops at once: no slam in the air, no shield left standing.
        f.phase = phase; f.layers = 0; f.ward = 0; f.alt = 0; f.script = ticks(phase === 2 ? 2 : 1);
        this.shots = this.shots.filter((s) => s.from !== f.id);
        this.emit({ type: 'phase', foe: f, phase });
        if (phase === 3) { this.call(f, 4); this.call(f, 1, 'mender'); }
      }
    } else if (share < 0.5 && !f.called) {
      f.called = true;
      if (boss === 'sand') this.call(f, 4);
      if (boss === 'fisher') this.call(f, 1, 'mender');
    }
    f.script -= pace;
    if (f.script > 0) return;
    const does = boss === 'tide' ? (['sand', 'pirate', 'twin'] as const)[f.phase - 1]! : boss;
    if (does === 'sand') {
      f.script += ticks(SLAM.every); f.hitAt = this.tick;
      const [a, b] = this.config.scale.hit;
      this.fire({ kind: 'slam', from: f.id, source: 'slam', target: 0, d: f.d - (f.def.r + SLAM.radius * 0.75) * U, r: SLAM.radius * U, hit: SLAM.hit * (a + b * (this.stage.id - 1)), magic: false, x0: f.x, y0: f.y, side: 0 }, SLAM.warn);
    } else if (does === 'fisher') {
      f.script += ticks(NET.every); f.hitAt = this.tick;
      this.fire({ kind: 'net', from: f.id, source: 'net', target: 0, d: front.d, r: 0, hit: 0, magic: false, x0: f.x, y0: f.y, side: 0 }, NET.warn);
    } else if (does === 'pirate') {
      f.script += ticks(WARD.every);
      if (f.alt++ % 2) { f.ward = WARD.hp; f.wardUntil = this.tick + ticks(WARD.lasts); f.layers = 0; } else { f.layers = WARD.layers; f.layersUntil = this.tick + ticks(WARD.lasts); f.ward = 0; }
      this.emit({ type: 'ward', foe: f, kind: f.layers ? 'layers' : 'hp' });
    } else {
      // Two barrels on the boss's own shoulders: the second fires three seconds after the first.
      const second = f.alt++ % 2, among = this.active().filter((c) => c.stealthUntil <= this.tick), [a, b] = this.config.scale.hit;
      f.script += ticks(second ? TWIN.every - TWIN.offset : TWIN.offset);
      if (among.length) this.shell(f, this.crowd(among), this.config.foes.cannon.hit * (a + b * (this.stage.id - 1)), second);
    }
  }

  private land(): void {
    const due = this.shots.filter((s) => s.at <= this.tick);
    if (!due.length) return;
    this.shots = this.shots.filter((s) => s.at > this.tick);
    for (const s of due) {
      const from = this.foes.find((f) => f.id === s.from && f.hp > 0);
      if (s.kind === 'arrow' || s.kind === 'orb' || s.kind === 'snipe') {
        // A sniper that fell while it was still aiming never shoots.
        if (s.kind === 'snipe' && !from) continue;
        const c = this.crabs.find((o) => o.id === s.target);
        if (s.kind === 'snipe' && from) from.hitAt = this.tick;
        if (c && c.hp > 0 && !c.reviveAt) this.wound(c, s.hit, { source: s.source, magic: s.magic, area: false, shot: true });
        continue;
      }
      if (s.kind === 'net') {
        if (!from) continue;
        for (const c of this.active().sort((a, b) => b.d - a.d || a.id - b.id).slice(0, NET.count)) c.netUntil = this.tick + ticks(NET.hold);
        continue;
      }
      if (s.kind === 'slam' && !from) continue;
      if (s.kind === 'barrel') { for (const f of this.targets()) if (Math.abs(f.d - s.d) - f.def.r * U <= s.r) this.hit(null, f, s.hit, { proc: true }); } else for (const c of this.active()) if (Math.abs(c.d - s.d) <= s.r) this.wound(c, s.hit, { source: s.source, magic: s.magic, area: true, shot: false });
      const p = this.path.at(s.d);
      this.emit({ type: 'boom', x: s.kind === 'barrel' ? s.x0 : p.x, y: s.kind === 'barrel' ? s.y0 : p.y, r: s.r, by: s.kind === 'slam' ? 'slam' : s.kind === 'barrel' ? 'barrel' : 'shell' });
    }
  }

  /** Everything that hurts a crab. Dodges first, then someone else's bucket, cuts, one-off guards, shields, health. */
  private wound(hurt: Crab, amount: number, o: { source: string; magic: boolean; area: boolean; shot: boolean }): void {
    let c = hurt, k = 1;
    if (c.hp <= 0 || c.reviveAt) return;
    if (c.kind === 'Tiny' && !o.area && this.tick >= c.dodgeAt) { c.dodgeAt = this.tick + ticks(8); this.emit({ type: 'saved', crab: c, how: 'dodge' }); return; }
    if (o.shot && c.kind !== 'Bucket') {
      const pal = this.active().filter((p) => p.kind === 'Bucket' && this.tick >= p.guardAt && Math.abs(p.d - c.d) <= 8 * U).sort((a, b) => Math.abs(a.d - c.d) - Math.abs(b.d - c.d) || a.id - b.id)[0];
      if (pal) { pal.guardAt = this.tick + ticks(7); c = pal; k *= 0.6; this.emit({ type: 'saved', crab: pal, how: 'guard' }); }
    }
    if (c.kind === 'Hermit' && !o.magic) k *= 0.75;
    if (c.kind === 'Rock' && o.area) k *= 0.65;
    if (c.waveUntil > this.tick) k *= 0.7;
    if (this.on('shield')) k *= SKILLS.shield.power;
    let left = amount * Math.max(MIN_SHARE, k);
    if (c.absorb > 0) { const cut = Math.min(c.absorb, left); left -= cut; c.absorb = 0; this.tally[c.kind].absorbed += cut; this.emit({ type: 'saved', crab: c, how: 'absorb' }); }
    for (const key of ['escort', 'angel'] as const) {
      const s = c.shells[key];
      if (!s || s.until <= this.tick || left <= 0) continue;
      const cut = Math.min(s.hp, left); left -= cut; s.hp -= cut;
      this.tally[s.by].absorbed += cut;
      if (s.hp <= 0) delete c.shells[key];
    }
    const real = Math.min(c.hp, left);
    c.hp -= real; c.hurtAt = this.tick;
    this.tally[c.kind].taken += real;
    this.wounds[o.source] = (this.wounds[o.source] ?? 0) + real;
    if (real > 0) this.emit({ type: 'hurt', crab: c, amount: real });
  }

  // ---- The end of things ----------------------------------------------------------------------------------------

  private rise(c: Crab): void { c.reviveAt = 0; c.hp = Math.round(c.max * 0.4); c.clock = 0; this.emit({ type: 'revive', crab: c }); }
  private fall(): void {
    for (const c of this.crabs) {
      if (c.hp > 0 || c.reviveAt) continue;
      if (c.kind === 'Phoenix' && !c.revived) { c.revived = true; c.reviveAt = this.tick + ticks(2); c.target = 0; c.shells = {}; this.emit({ type: 'crab_down', crab: c, how: 'egg' }); } else this.emit({ type: 'crab_down', crab: c, how: 'dead' });
    }
    this.crabs = this.crabs.filter((c) => c.hp > 0 || c.reviveAt);
  }

  private ruin(f: Foe): void { if (f.def.cls === 'tower' || f.def.cls === 'building') this.ruins.push({ art: f.def.art, size: f.def.size, x: f.x, y: f.y, at: this.tick, big: f.kind === 'castle_core' || f.kind === 'village_core' }); }
  private bury(): void {
    const dead = this.foes.filter((f) => f.hp <= 0 && f.zone === this.zone);
    if (!dead.length) return;
    this.foes = this.foes.filter((f) => f.hp > 0);
    const keyKind = GATES[this.gate].key;
    let taken = false;
    for (const f of dead) {
      this.ruin(f);
      if (f.bounty) this.earn(f.bounty * HZ);
      this.emit({ type: 'foe_down', foe: f, bounty: f.bounty });
      if (f.kind === 'barrel') this.fire({ kind: 'barrel', from: f.id, source: 'barrel', target: 0, d: f.d, r: BARREL.radius * U, hit: BARREL.hit, magic: true, x0: f.x, y0: f.y, side: 0 }, BARREL.fuse);
      if (f.kind === 'king') { this.shots = this.shots.filter((s) => s.from !== f.id); if (this.key) this.emit({ type: 'exposed', foe: this.key }); }
      if (f.kind === keyKind) taken = true;
    }
    if (taken) this.capture();
  }
  private capture(): void {
    this.marks.push(Math.round(this.seconds * 10) / 10);
    if (this.zone === this.field.zones.length - 1) { this.finish(true); return; }
    const reward = GATES[this.gate];
    // Whoever is left gives the place up. Nothing is paid for them, and nothing of theirs is still in the air.
    for (const f of this.foes) if (f.zone === this.zone) this.ruin(f);
    this.foes = this.foes.filter((f) => f.zone !== this.zone);
    this.shots = [];
    const lost = this.earn(reward.gold * HZ);
    this.bonusRate += reward.rate;
    this.emit({ type: 'captured', zone: this.zone, gold: reward.gold, lost });
    this.zone++; this.zoneAt = this.tick; this.gusts = 0; this.carts = 0; this.sky = {};
  }

  private count(): void {
    const present = new Set<CrabId>(this.crabs.map((c) => c.kind)), used = this.popUsed;
    for (const k of present) this.tally[k].ticks++;
    const noPoints = used >= this.config.pop, noRoom = this.crabs.length >= this.config.count, rich = this.gold >= this.wallet;
    if (noPoints) this.full.pop += 1 / HZ;
    if (noRoom) this.full.count += 1 / HZ;
    if (rich) this.full.wallet += 1 / HZ;
    // Nothing to decide: no card can be played, whatever it costs, and nothing else can be bought.
    if ((noPoints || noRoom) && (this.ecoPrice === null || this.gold < this.ecoPrice) && SKILL_READY(this)) this.full.stuck += 1 / HZ;
  }
  private finish(won: boolean): void { this.phase = won ? 'won' : 'lost'; this.emit({ type: 'end', won }); }

  /** A species took part if it did or suffered anything, or stood on the field long enough. */
  joined(): CrabId[] { return this.deck.filter((c) => { const t = this.tally[c]; return t.damage > 0 || t.healed > 0 || t.absorbed > 0 || t.taken > 0 || t.ticks >= XP.present * HZ; }); }
  result(): MatchResult {
    const levels: Partial<Record<CrabId, number>> = {};
    for (const c of this.deck) levels[c] = this.levels[c] ?? 1;
    return {
      matchId: this.matchId, stage: this.stage.id, won: this.phase === 'won', seconds: this.seconds, gates: Math.min(this.zone, this.field.zones.length - 1), where: GATES[this.gate].name, deck: [...this.deck], levels, joined: this.joined(),
      mythic: [...this.deployed].some(isMythic), cheated: this.cheated || this.tampered, tally: structuredClone(this.tally), wounds: { ...this.wounds },
      spent: this.deck.reduce((n, c) => n + this.tally[c].spent, 0), overflow: Math.round(this.overflow), eco: this.eco, marks: [...this.marks], full: { ...this.full },
    };
  }
  /** One short text that differs as soon as anything that matters differs. */
  checksum(): string {
    return fnv(JSON.stringify([ENGINE, this.tick, this.phase, this.zone, this.purse, this.eco, this.crabs.map((c) => [c.id, c.kind, c.hp, c.d, c.clock]), this.foes.map((f) => [f.id, f.hp, f.d, f.clock]), CRAB_IDS.map((c) => this.tally[c].damage + this.tally[c].healed)]));
  }

  // ---- Lab only ----------------------------------------------------------------------------------------------------

  cheat = {
    gold: (n: number): void => { this.cheated = this.tampered = true; this.earn(n * HZ); },
    jump: (): void => { this.cheated = this.tampered = true; if (this.over) return; this.phase = 'running'; for (const f of this.foes) if (f.zone === this.zone) f.hp = 0; this.bury(); },
    hurt: (share: number): void => { this.cheated = this.tampered = true; for (const c of this.crabs) c.hp = Math.max(1, c.max * share); },
    /** New numbers for the crabs already out keep their share of health. A smaller cap never removes anyone. */
    retune: (config: Config): void => {
      this.cheated = this.tampered = true; this.config = config;
      for (const c of this.crabs) { const n = config.crabs[c.kind], level = this.levels[c.kind] ?? 1, share = c.hp / c.max; c.max = atLevel(n.hp, level); c.hp = c.max * share; c.hit = atLevel(n.hit, level); Object.assign(c.def, n); }
      for (const f of this.foes) { const [a, b] = config.scale.hp, share = f.hp / f.max; if (f.kind !== 'barrel') { f.max = Math.round(config.foes[f.kind].hp * (a + b * (this.stage.id - 1))); f.hp = f.max * share; } }
    },
  };
}
const SKILL_READY = (m: Match): boolean => m.tick < m.skills.shield.ready && m.tick < m.skills.frenzy.ready;
