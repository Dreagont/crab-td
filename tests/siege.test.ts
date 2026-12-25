import { describe, expect, it } from 'vitest';
import { playOut } from '../src/invasion/bot';
import { CRABS, CRAB_IDS, FOES, HZ, NEST, STAGES, U, crabStats, nestPrice, type CrabId, type FoeKind } from '../src/invasion/data';
import { SIEGE_KEY, SiegeStore, grow, newSiegeProfile, readSiege, settleSiege } from '../src/invasion/profile';
import { Match, type Foe, type MatchResult } from '../src/invasion/sim';
import { Path } from '../src/sim/path';

const start = (levels = {}) => new Match('t', 1, levels, 7);
const rich = (m: Match) => { (m as unknown as { purse: number }).purse = 1e9; return m; };
const run = (m: Match, seconds: number) => { for (let i = 0; i < Math.round(seconds * HZ); i++) m.step(); };
/** Steps until something is so, and fails instead of waiting forever. */
const until = (m: Match, done: () => boolean) => { for (let i = 0; i < 90 * HZ; i++) { if (done()) return; m.step(); } throw new Error('never happened'); };
/** Nobody shoots, nobody comes to help, and the first wall never falls. */
const calm = (m: Match) => { m.foes = m.foes.filter((f) => f.kind === 'village_core'); m.foes[0]!.hp = m.foes[0]!.max = 1e12; (m as unknown as { wave: number }).wave = 99; return m; };
const foe = (m: Match, kind: FoeKind): Foe => m.foes.find((f) => f.kind === kind)!;
const build = (m: Match, crab: CrabId, slot = 0) => { expect(m.act({ type: 'build', slot, crab })).toEqual({ ok: true }); return m.nestAt(slot)!; };

describe('siege: money and nests', () => {
  it('nothing runs before the first nest', () => {
    const m = start();
    run(m, 30);
    expect([m.tick, m.gold, m.phase]).toEqual([0, 500, 'preview']);
    expect(m.act({ type: 'economy' })).toEqual({ ok: false, why: 'idle' });
  });
  it('build, upgrade and sell a red nest: 500 - 100 - 75 + 140', () => {
    const m = start(), n = build(m, 'red');
    expect(m.act({ type: 'upgrade', nest: n.id }).ok).toBe(true);
    expect(m.act({ type: 'sell', nest: n.id }).ok).toBe(true);
    expect(m.gold).toBe(465);
    expect(m.act({ type: 'sell', nest: n.id })).toEqual({ ok: false, why: 'missing' });
  });
  it('refuses a taken, closed or unaffordable spot without charging', () => {
    const m = start();
    build(m, 'red');
    expect(m.act({ type: 'build', slot: 0, crab: 'red' })).toEqual({ ok: false, why: 'taken' });
    expect(m.act({ type: 'build', slot: 4, crab: 'red' })).toEqual({ ok: false, why: 'locked' });
    expect(m.act({ type: 'build', slot: 1, crab: 'galaxy' })).toEqual({ ok: false, why: 'gold' });
    expect(m.gold).toBe(400);
  });
  it('a red nest fills to 15 by second 30 and stays there; a gap costs a whole wait', () => {
    const m = calm(start()), n = build(m, 'red');
    run(m, 29.9); expect(m.alive(n.id)).toBe(14);
    run(m, 0.1); expect(m.alive(n.id)).toBe(15);
    run(m, 60); expect(m.alive(n.id)).toBe(15);
    m.crabs.pop();
    run(m, 1.9); expect(m.alive(n.id)).toBe(14);
    run(m, 0.2); expect(m.alive(n.id)).toBe(15);
  });
  it('income is exact and the first economy step pays back in a minute', () => {
    const m = calm(start());
    build(m, 'red'); run(m, 60);
    expect(m.gold).toBe(1000);
    m.act({ type: 'economy' }); run(m, 60);
    expect(m.gold).toBe(700 + 900);
  });
  it('a level never passes the cap and keeps the share of the wait that is over', () => {
    const m = rich(calm(start())), n = build(m, 'galaxy');
    for (const want of [2, 3]) { m.act({ type: 'upgrade', nest: n.id }); expect(n.level).toBe(want); }
    run(m, 7.5);
    m.act({ type: 'upgrade', nest: n.id });
    expect(n.clock).toBe(Math.round(7.5 * HZ * 0.8));
    m.act({ type: 'upgrade', nest: n.id });
    expect(m.act({ type: 'upgrade', nest: n.id })).toEqual({ ok: false, why: 'max' });
  });
});

describe('siege: fighting', () => {
  it('nobody walks past a standing wall', () => {
    const m = calm(start());
    build(m, 'red'); run(m, 60);
    const core = foe(m, 'village_core');
    expect(Math.max(...m.crabs.map((c) => c.d))).toBeLessThanOrEqual(core.d - FOES.village_core.r * U + 0.01);
    expect(m.crabs.some((c) => c.target === core.id)).toBe(true);
  });
  it('a bomb goes off once, on a building, and never when its nest is sold', () => {
    const m = rich(calm(start())), n = build(m, 'bomb'), core = foe(m, 'village_core');
    until(m, () => core.hp < 1e12);
    expect(1e12 - core.hp).toBeCloseTo(CRABS.bomb.hit, 1);
    const hp = core.hp;
    expect(m.crabs.length).toBeGreaterThan(0);
    m.act({ type: 'sell', nest: n.id }); run(m, 30);
    expect(core.hp).toBe(hp);
  });
  it('a medic mends without going over the top', () => {
    const m = rich(calm(start()));
    build(m, 'hermit'); build(m, 'medic', 1);
    run(m, 40);
    const h = m.crabs.find((c) => c.kind === 'hermit')!;
    h.hp = h.max - 5; run(m, 3);
    expect(h.hp).toBe(h.max);
    expect(m.tally.medic.healed).toBeCloseTo(5);
  });
  it('shield halves damage for eight seconds and comes back after 45', () => {
    const m = calm(start());
    build(m, 'red'); run(m, 5);
    expect(m.act({ type: 'skill', id: 'shield' }).ok).toBe(true);
    const at = m.tick;
    run(m, 8 - 1 / HZ); expect(m.on('shield')).toBe(true);
    run(m, 1 / HZ); expect(m.on('shield')).toBe(false);
    expect(m.act({ type: 'skill', id: 'shield' })).toEqual({ ok: false, why: 'wait' });
    until(m, () => m.tick >= at + 45 * HZ);
    expect(m.act({ type: 'skill', id: 'shield' }).ok).toBe(true);
  });
  it('the castle cannot be hurt while its king stands', () => {
    const m = start();
    expect(m.immune(foe(m, 'castle_core'))).toBe(true);
    m.foes = m.foes.filter((f) => f.kind !== 'king');
    expect(m.immune(foe(m, 'castle_core'))).toBe(false);
  });
  it('taking a place pays once, opens its spots and sends its soldiers home', () => {
    const m = calm(start());
    build(m, 'red'); run(m, 40);
    const gold = m.gold; foe(m, 'village_core').hp = 1; m.drain();
    until(m, () => m.zone > 0);
    expect(m.gold - gold).toBeGreaterThanOrEqual(300);
    expect(m.gold - gold).toBeLessThan(320);
    expect(m.open(4)).toBe(true);
    expect(m.foes.some((f) => f.zone === 0)).toBe(false);
    expect(m.drain().filter((e) => e.type === 'captured')).toHaveLength(1);
  });
  it('a castle that falls on the last tick is still a win', () => {
    const m = rich(calm(start()));
    build(m, 'red'); run(m, 60);
    const core = foe(m, 'village_core'), t = m as unknown as { zone: number };
    core.kind = 'castle_core'; core.zone = 2; t.zone = 2; core.hp = 1;
    m.tick = m.stage.limit * HZ - 1;
    for (const c of m.crabs) c.clock = 0;
    m.step();
    expect(m.phase).toBe('won');
  });
  it('the same seed and the same actions end the same way, step by step', () => {
    const a = playOut('mixed', 3), b = playOut('mixed', 3);
    expect(a).toEqual(b);
    expect(a.result.won).toBe(true);
  });
  it('one nest and no more thought does not win; red and hermit do without anything rare', () => {
    expect(playOut('idle', 1).result.won).toBe(false);
    expect(playOut('tank', 1).result.won).toBe(true);
  });
});

describe('siege: nobody gets stuck', () => {
  const fighters = CRAB_IDS.filter((c) => c !== 'medic');
  /** Longest time, in seconds, that the leading fighter stood still without hitting anything. */
  const works = (m: Match, slot: number, crab: CrabId) => {
    build(rich(m), crab, slot);
    const n = m.nestAt(slot)!;
    while (n.level < 3) m.act({ type: 'upgrade', nest: n.id });
    let still = 0, worst = 0;
    for (let i = 0; i < 150 * HZ && !m.over; i++) {
      m.step(); m.drain();
      const c = m.front;
      still = c && c.halted && m.tick - c.hitAt > CRABS[crab].every * HZ + 5 ? still + 1 : 0;
      worst = Math.max(worst, still);
    }
    // A lone nest of bombs may be shot down on the way; that is its weakness, not a jam.
    if (crab !== 'bomb') expect(m.tally[crab].damage, `ụ ${slot}, ${crab} có đánh`).toBeGreaterThan(0);
    return worst / HZ;
  };
  it('one nest alone fights from every spot on the beach', () => {
    for (const slot of [0, 1, 2, 3]) for (const crab of fighters) expect(works(start(), slot, crab), `ụ ${slot}, ${crab}`).toBeLessThan(4);
  });
  it('and from the spots a captured place opens', () => {
    for (const slot of [0, 1, 2, 3, 4, 5]) for (const crab of fighters) {
      const m = start(), t = m as unknown as { zone: number };
      m.foes = m.foes.filter((f) => f.zone > 0); t.zone = 1;
      expect(works(m, slot, crab), `ụ ${slot}, ${crab}`).toBeLessThan(4);
    }
  });
  it('healers at the wall never keep a fighter from it', () => {
    const m = calm(start());
    for (const s of [0, 1, 2]) build(rich(m), 'medic', s);
    run(m, 40);
    const at = foe(m, 'village_core').d - FOES.village_core.r * U;
    for (const [i, c] of m.crabs.entries()) { c.lead = 0; c.d = at; c.lane = i % 7; }
    build(m, 'red', 3); run(m, 60);
    expect(m.tally.red.damage).toBeGreaterThan(0);
  });
  it('a crab turns back for a soldier that got behind it', () => {
    const m = calm(start());
    build(m, 'red'); run(m, 12);
    const c = m.front!, s = structuredClone(foe(m, 'village_core'));
    Object.assign(s, { id: 9999, kind: 'barricade', hp: 1e12, max: 1e12, d: c.d - 60 });
    m.foes.push(s); run(m, 6);
    expect(c.target).toBe(9999);
  });
  it('crabs join the road in front of the wall, never behind it', () => {
    const m = start(), wall = foe(m, 'barricade');
    wall.hp = 1e12;
    for (const s of [0, 1, 2, 3]) build(rich(m), 'red', s);
    run(m, 40);
    for (const c of m.crabs) expect(c.d).toBeLessThan(wall.d);
  });
});

describe('siege: the field', () => {
  it('nests and towers keep off the road and off each other', () => {
    for (const s of STAGES) {
      const path = new Path(s.route), spots = [...s.slots.map((x) => x.at), ...s.zones.flatMap((z) => z.posts.filter((p) => FOES[p.kind].building && !FOES[p.kind].blocks).map((p) => p.at))];
      for (const [x, y] of spots) expect(path.nearest(x, y).distance, `${x},${y}`).toBeGreaterThan(60);
      spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${a} ${b}`).toBeGreaterThan(75)));
      for (const z of s.zones) expect(z.posts.filter((p) => p.kind === z.key)).toHaveLength(1);
    }
  });
  it('prices and stats grow with every level', () => {
    for (const c of CRAB_IDS) {
      expect(nestPrice(c, 1)).toBe(CRABS[c].cost);
      for (let n = 2; n <= NEST.max; n++) { const a = crabStats(c, 1, n - 1), b = crabStats(c, 1, n); expect(b.hp * b.hit / b.spawn).toBeGreaterThan(a.hp * a.hit / a.spawn); }
    }
    expect(crabStats('red', 2, 1).hp).toBe(52);
  });
});

describe('siege: experience and save', () => {
  const result = (o: Partial<MatchResult> = {}): MatchResult => ({ ...start().result(), matchId: 'a', won: true, zones: 2, seconds: 200, joined: ['red', 'medic'], ...o });
  const box = (text: string | null = null) => { const m = new Map<string, string>(text ? [[SIEGE_KEY, text]] : []); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };

  it('first win 140, second 100, a loss after two places 40; never twice for one match', () => {
    const a = settleSiege(newSiegeProfile(), result())!;
    expect(a.profile.roster.red).toEqual({ level: 2, xp: 40 });
    expect(a.profile.roster.galaxy).toEqual({ level: 1, xp: 0 });
    expect(settleSiege(a.profile, result())).toBeNull();
    const b = settleSiege(a.profile, result({ matchId: 'b' }))!;
    expect(b.profile.roster.red).toEqual({ level: 3, xp: 15 });
    expect(settleSiege(newSiegeProfile(), result({ won: false }))!.payout.gains[0]!.xp).toBe(40);
  });
  it('levels stop at the top with nothing left over', () => expect(grow({ level: 19, xp: 0 }, 9999)).toEqual({ level: 20, xp: 0 }));
  it('survives a reload, a broken save and a second tab', () => {
    const s = box(), one = new SiegeStore(s), two = new SiegeStore(s);
    one.settle(result());
    expect(new SiegeStore(s).get().roster.red).toEqual({ level: 2, xp: 40 });
    two.settle(result({ matchId: 'b' }));
    expect(two.get().roster.red).toEqual({ level: 3, xp: 15 });
    const bad = box('{oops');
    expect(new SiegeStore(bad).get().wins).toBe(0);
    expect(bad.getItem(`${SIEGE_KEY}.broken`)).toBe('{oops');
    expect(readSiege({ version: 1, roster: { red: { level: 99, xp: -4 } } })!.roster.red).toEqual({ level: 20, xp: 0 });
  });
  it('a save from a newer build is left alone', () => {
    const text = JSON.stringify({ version: 9, mystery: true }), s = box(text), store = new SiegeStore(s);
    store.settle(result());
    expect(s.getItem(SIEGE_KEY)).toBe(text);
    expect(store.saved).toBe(false);
  });
});
