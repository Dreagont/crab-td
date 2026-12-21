import { describe, expect, it } from 'vitest';
import { BOSSES } from '../src/data/enemies';
import { MAPS, MAP_IDS, allPathsOf, highPathsOf, pathsOf } from '../src/data/maps';
import { campaignConfig } from '../src/data/modes';
import { CAPTAIN, FLOOD, KING, MOTHER, PAD, TICK, TITAN, VENT, WIND, slotsAt } from '../src/data/rules';
import { STAGES } from '../src/data/stages';
import type { BattleConfig, FoeId, UnitId, WavePlan } from '../src/data/types';
import { statsOf } from '../src/data/units';
import { Battle, type BattleEvent, type Foe, type Tower } from '../src/sim/battle';
import { gust } from '../src/sim/lands';
import { freeze, push, slow, speedOf } from '../src/sim/status';
import { config, hitsOn, wave } from './helpers';

const of = <T extends BattleEvent['type']>(ev: BattleEvent[], type: T) => ev.filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);
const run = (b: Battle, seconds: number): BattleEvent[] => { const out: BattleEvent[] = []; for (let i = 0; i < Math.round(seconds / TICK); i++) { b.step(); out.push(...b.drain()); } return out; };
const blow = (o: object = {}) => ({ key: 'x', towerId: 0, form: '', primary: true, via: 'hit' as const, ...o });
/** Share of its speed something has taken from a crab right now. */
const jammed = (t: Tower): number => (t.jamLeft > 0 ? t.jamPct : 0);
const squad: UnitId[] = ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_miner', 'crab_hunter'];
const under = (w: WavePlan, sky: Partial<WavePlan>): WavePlan => ({ ...w, ...sky });
/** A battle on one of the new maps with its foes standing where the test wants them. */
function on(mapId: string, foes: { type?: FoeId; at: number; entry?: number; hp?: number }[], o: Partial<BattleConfig> = {}, sky: Partial<WavePlan> = {}): { b: Battle; foes: Foe[] } {
  const b = new Battle(config({ mapId, squad, waves: [under(wave(foes.map((f) => ({ foe: f.type ?? 'foe_scout', hp: f.hp ?? 1000, entry: f.entry ?? 0 }))), sky)], ...o }));
  b.callWave(); b.step();
  const list = [...b.foes];
  list.forEach((f, i) => { f.speed = 0; f.dist = foes[i]!.at; });
  b.step(); b.drain();
  return { b, foes: list };
}
/** A boss alone on its own map, standing still so its habits can be watched one at a time. */
function boss(stage: number, type: keyof typeof BOSSES, at = 300): { b: Battle; f: Foe } {
  const c = campaignConfig(stage, { runId: 't', seed: 3, squad, highest: 40 }), w = c.waves.at(-1)!;
  const b = new Battle({ ...c, cash: 1e6, waves: [{ ...w, spawns: w.spawns.filter((s) => s.foe === type) }] });
  b.callWave();
  while (!b.foes.some((x) => x.type === type)) b.step();
  const f = b.foes.find((x) => x.type === type)!;
  f.speed = 0; f.dist = at; b.boss!.addsLeft = []; b.step(); b.drain();
  return { b, f };
}
/** Any legal spot whose distance to a point is in a band. */
const spotNear = (b: Battle, x: number, y: number, max: number, min = 0): [number, number] => {
  for (let r = min; r <= max; r += 5) for (let a = 0; a < 48; a++) { const p = [Math.round((x + r * Math.cos((a * Math.PI) / 24)) / 10) * 10, Math.round((y + r * Math.sin((a * Math.PI) / 24)) / 10) * 10] as [number, number], d = Math.hypot(p[0] - x, p[1] - y); if (d <= max && d >= min && !b.spotIssue(...p)) return p; }
  throw new Error('no spot');
};

describe('the four new regions', () => {
  it('stages 21 to 40 are there, each region with its own rule, and every wave of a weather map says what is coming', () => {
    expect(STAGES).toHaveLength(40);
    expect(['mangrove', 'wreck', 'volcano', 'storm'].map((x) => MAP_IDS.filter((id) => MAPS[id]!.biome === x).length)).toEqual([5, 5, 5, 5]);
    for (let id = 21; id <= 40; id++) {
      const c = campaignConfig(id, { runId: 't', seed: 1, squad, highest: 40 }), m = MAPS[c.mapId]!;
      for (const w of c.waves) { expect(!!w.tide).toBe(m.biome === 'mangrove'); expect(!!w.wind).toBe(m.biome === 'storm'); }
      expect(c.waves.at(-1)!.boss).toBe(({ 25: 'boss_root_mother', 30: 'boss_ghost_captain', 35: 'boss_magma_titan', 40: 'boss_storm_king' } as Record<number, string>)[id] ?? null);
      expect(c.waves.length).toBeGreaterThanOrEqual(12); expect(c.waves.length).toBeLessThanOrEqual(13);
    }
  });
  it('the sixth place in the squad opens after stage 21', () => { expect([20, 21, 22, 40].map(slotsAt)).toEqual([5, 5, 6, 6]); });
  it('three entries and two nests: everyone reaches a nest and pays there', () => {
    const three = pathsOf('volcano_03'), two = pathsOf('wreck_03');
    expect(new Set(three.map((p) => p.points[0]!.join())).size).toBe(3);
    expect(new Set(two.map((p) => p.points.at(-1)!.join())).size).toBe(2);
    const { b, foes } = on('wreck_03', [{ at: two[0]!.length - 6 }, { at: two[1]!.length - 6, entry: 1 }]);
    expect(b.nests).toHaveLength(2);
    foes.forEach((f) => { f.speed = 60; });
    expect(of(run(b, 1), 'leak')).toHaveLength(2);
    expect(b.nestHp).toBe(18);
  });
  it('the same seed plays the same battle in every region', () => {
    for (const st of [24, 29, 34, 39]) {
      const play = () => {
        const b = new Battle({ ...campaignConfig(st, { runId: 't', seed: 9, squad, highest: 40 }), cash: 9000 });
        const spots: [number, number][] = [];
        for (let x = 60; x <= 940; x += 40) for (let y = 60; y <= 540; y += 40) spots.push([x, y]);
        let i = 0;
        for (const [x, y] of spots) if (i < 10 && !b.spotIssue(...b.standAt(x, y)) && b.paths[0]!.nearest(x, y).distance < 90) if (b.place(squad[i % 4]!, x, y).ok) i++;
        for (let k = 0; k < 4; k++) { b.callWave(); run(b, 40); }
        return JSON.stringify([b.cash, b.nestHp, b.stats, b.foes.map((f) => [f.id, f.hp, f.dist]), b.wind, b.flood]);
      };
      expect(play()).toBe(play());
    }
  });
});

describe('gates', () => {
  const road = pathsOf('wreck_01')[0]!, jump = road.jumps[0]!;
  it('a gate takes no road: one step before it, one step after it on the other side', () => {
    expect(road.jumps).toHaveLength(1);
    const a = road.at(jump.at - 1), z = road.at(jump.at + 1);
    expect(Math.hypot(a.x - z.x, a.y - z.y)).toBeGreaterThan(200);
    expect(road.length).toBeCloseTo(420 + 830, 0);
    expect(road.nearest((jump.from[0] + jump.to[0]) / 2, (jump.from[1] + jump.to[1]) / 2).distance).toBeGreaterThan(100);
  });
  it('keeps slows, dots and the order of the line, and says where it happened', () => {
    const { b, foes } = on('wreck_01', [{ at: jump.at - 20 }, { at: jump.at - 60 }]), [f, g] = foes as [Foe, Foe];
    slow(f, 0.3, 9);
    f.speed = g.speed = 40;
    const ev = run(b, 1.5), at = of(ev, 'gate')[0]!;
    expect([at.foeId, at.x, at.y, at.tx, at.ty]).toEqual([f.id, ...jump.from, ...jump.to]);
    expect(f.x).toBeLessThan(200); expect(f.y).toBeGreaterThan(400);
    expect(speedOf(f)).toBeCloseTo(28, 5);
    expect(b.remaining(f)).toBeLessThan(b.remaining(g));
    expect(g.y).toBeLessThan(200);
  });
  it('"Đầu tiên" goes by the road left, not by where they stand', () => {
    const { b, foes } = on('wreck_01', [{ at: jump.at + 60 }, { at: jump.at - 10 }]), [through, waiting] = foes as [Foe, Foe];
    const [x, y] = spotNear(b, through.x, through.y, 80, 45), t = b.place('crab_hexer', x, y);
    expect(t.ok).toBe(true);
    let hits = hitsOn(run(b, 0.1));
    for (let i = 0; i < 60 && !hits.length; i++) hits = hitsOn(run(b, 0.1));
    expect(hits[0]!.foeId).toBe(through.id);
    expect(b.remaining(waiting)).toBeGreaterThan(b.remaining(through));
  });
  it('a push can send somebody back through the gate', () => {
    const { b, foes } = on('wreck_01', [{ at: jump.at + 10 }]), f = foes[0]!;
    push(b, f, 60); run(b, 1);
    expect(f.dist).toBeLessThan(jump.at);
    expect(f.y).toBeLessThan(200);
  });
  it('nobody can build in a mouth of a gate', () => {
    const b = new Battle(config({ mapId: 'wreck_01' }));
    expect(b.spotIssue(jump.from[0] + 40, jump.from[1])).toBe('end'); expect(b.spotIssue(jump.to[0] - 40, jump.to[1])).toBe('end');
  });
});

describe('the tide', () => {
  const waves = (...t: ('low' | 'high')[]) => t.map((tide) => under(wave([{ hp: 1 }]), { tide }));
  const kill = (b: Battle) => { while (b.phase === 'wave') { for (const f of [...b.foes]) if (f.alive) b.hurt(f, 1e6, blow()); b.step(); } };
  it('the water turns only between waves with nobody on the road, and the road turns with it', () => {
    const low = pathsOf('mangrove_04')[0]!, high = highPathsOf('mangrove_04')[0]!;
    expect(high.length).toBeGreaterThan(low.length + 200);
    const b = new Battle(config({ mapId: 'mangrove_04', waves: waves('low', 'high', 'low') }));
    expect([b.flood, b.paths[0]]).toEqual([false, low]);
    b.callWave(); b.step(); b.drain();
    expect(b.flood).toBe(false);
    kill(b);
    expect([b.phase, b.flood, b.paths[0] === high]).toEqual(['build', true, true]);
    expect(of(b.drain(), 'tide')).toEqual([{ type: 'tide', high: true }]);
    b.callWave(); b.step();
    expect(b.track(b.foes[0]!).length).toBe(high.length);
  });
  it('clears traps and guards off a road that is gone and leaves the rest', () => {
    const b = new Battle(config({ mapId: 'mangrove_04', waves: waves('low', 'high') })), high = highPathsOf('mangrove_04')[0]!, low = pathsOf('mangrove_04')[0]!;
    const only = [...Array(80).keys()].map((i) => low.at(i * 10)).find((q) => high.nearest(q.x, q.y).distance > 40)!, both = low.at(60);
    b.callWave(); b.step();
    const lay = (x: number, y: number) => b.traps.push({ id: b.newId(), towerId: 0, kind: 'mine', x, y, r: 10, left: 99, uses: 9 } as never);
    lay(only.x, only.y); lay(both.x, both.y);
    kill(b);
    expect(b.traps.map((t) => [t.x, t.y])).toEqual([[both.x, both.y]]);
  });
  it('waves that need different water cannot be called on top of each other', () => {
    const b = new Battle(config({ mapId: 'mangrove_01', waves: [...waves('low', 'low', 'high')], waveDelay: 8 }));
    b.callWave(); run(b, 0.2);
    expect(b.callWave().ok).toBe(true);
    kill(b);
    const c = new Battle(config({ mapId: 'mangrove_01', waves: waves('low', 'high'), waveDelay: 8 }));
    c.callWave(); run(c, 0.2);
    expect(c.callWave()).toEqual({ ok: false, issue: 'tide' });
  });
  it('mud slows the crabs in it by a quarter while the water is up, and nobody else', () => {
    const [mx, my, r] = MAPS.mangrove_01!.tide!.mud[0]!;
    const rate = (tide: 'low' | 'high', far: boolean) => {
      const b = new Battle(config({ mapId: 'mangrove_01', waves: waves(tide), squad }));
      const [x, y] = far ? spotNear(b, mx, my, 200, r + 20) : spotNear(b, mx, my, r - 10), t = b.place('crab_brawler', x, y);
      if (!t.ok) throw new Error(t.issue);
      return b.rateOf(t.tower);
    };
    expect(rate('high', false)).toBeCloseTo(rate('low', false) * (1 - FLOOD.slow), 6);
    expect(rate('high', true)).toBeCloseTo(rate('low', true), 6);
  });
  it('a saved battle comes back to the same water, road and traps', () => {
    const c = config({ mapId: 'mangrove_04', waves: waves('low', 'high', 'low') }), b = new Battle({ ...c, squad });
    b.callWave(); b.step(); kill(b);
    const back = Battle.restore({ ...c, squad }, b.checkpoint()!);
    expect([back.flood, back.paths[0]!.length]).toEqual([true, highPathsOf('mangrove_04')[0]!.length]);
    expect(back.drain()).toEqual([]);
  });
  it('a spot is judged by every road the map ever has, so the tide never lands on a crab', () => {
    const b = new Battle(config({ mapId: 'mangrove_04' })), wet = highPathsOf('mangrove_04')[0]!.at(600);
    expect(allPathsOf('mangrove_04')).toHaveLength(2);
    expect(b.spotIssue(Math.round(wet.x / 10) * 10, Math.round(wet.y / 10) * 10)).toBe('path');
  });
});

describe('vents', () => {
  const [vx, vy] = MAPS.volcano_01!.vents![0]!, road = pathsOf('volcano_01')[0]!, near = road.nearest(vx, vy).along;
  it('warns three seconds ahead, burns the ground, and stuns the crabs that stand too close', () => {
    const { b, foes } = on('volcano_01', [{ at: near }, { at: near + 250 }, { type: 'foe_magma', at: near }, { type: 'foe_glider', at: 0 }]), [f, far, magma, fly] = foes as [Foe, Foe, Foe, Foe];
    const at = [...Array(400).keys()].map((i) => b.track(fly).at(i * 2)).findIndex((p) => Math.hypot(p.x - vx, p.y - vy) < VENT.radius - 5);
    if (at >= 0) fly.dist = at * 2;
    const [x, y] = spotNear(b, vx, vy, VENT.radius), [px, py] = spotNear(b, vx, vy, 220, VENT.radius + 60);
    const inside = b.place('crab_guard', x, y), outside = b.place('crab_guard', px, py);
    if (!inside.ok || !outside.ok) throw new Error('place');
    inside.tower.pause = outside.tower.pause = 999;
    b.vents.forEach((v, i) => { v.left = i ? 99 : VENT.warn + 0.05; });
    const warned = of(run(b, 0.2), 'vent');
    expect(warned.map((e) => [e.stage, e.x, e.y])).toEqual([['warn', vx, vy]]);
    expect(f.hp).toBe(1000);
    const ev = run(b, VENT.warn);
    expect(of(ev, 'vent').some((e) => e.stage === 'on')).toBe(true);
    expect(f.hp).toBeCloseTo(1000 - VENT.damage, 3);
    expect([far.hp, fly.hp]).toEqual([1000, 1000]);
    expect(magma.hp).toBeGreaterThanOrEqual(1000 - VENT.damage * 0.5);
    expect([jammed(inside.tower), jammed(outside.tower)]).toEqual([1, 0]);
    run(b, VENT.stun);
    expect(jammed(inside.tower)).toBe(0);
  });
  it('stands still in peace, and takes turns so there is always one to watch', () => {
    const b = new Battle(config({ mapId: 'volcano_04' })), was = b.vents.map((v) => v.left);
    expect(new Set(was).size).toBe(3);
    run(b, 5);
    expect(b.vents.map((v) => v.left)).toEqual(was);
  });
});

describe('wind and high ground', () => {
  it('pushes those it blows behind, holds those it meets, and leaves the rest alone', () => {
    expect([gust('e', 1, 0), gust('e', -1, 0), gust('e', 0, 1), gust(null, 1, 0)]).toEqual([WIND.push, -WIND.push, 0, 0]);
    const walk = (wind: WavePlan['wind']) => { const { b, foes } = on('storm_05', [{ at: 200 }, { type: 'foe_glider', at: 200 }], {}, wind ? { wind } : {}); foes[0]!.speed = 50; const from = foes[0]!.dist; run(b, 2); return foes[0]!.dist - from; };
    expect(walk('e')).toBeCloseTo(100 * (1 + WIND.push), 0);
    expect(walk('w')).toBeCloseTo(100 * (1 - WIND.push), 0);
    expect(walk('n')).toBeCloseTo(100, 0);
  });
  it('a crab dropped by a pad steps onto it and reaches a fifth farther; helpers too', () => {
    const [px, py] = MAPS.storm_01!.pads![0]!, b = new Battle(config({ mapId: 'storm_01', squad: ['crab_brawler', 'crab_drummer'] }));
    const t = b.place('crab_brawler', px + PAD.snap - 8, py + 6);
    if (!t.ok) throw new Error(t.issue);
    expect([t.tower.x, t.tower.y]).toEqual([px, py]);
    const plain = statsOf('crab_brawler', 0, null, 1).range;
    expect(b.reach(t.tower)).toBeCloseTo(plain * (1 + PAD.range), 6);
    expect(b.spread(px + 100, py, plain)).toBe(plain);
  });
  it('the wind of a wave starts with the wave and shows in the build phase before it', () => {
    const b = new Battle(config({ mapId: 'storm_01', waves: [under(wave([{ hp: 1 }]), { wind: 'e' }), under(wave([{ hp: 1 }]), { wind: 'n' })] }));
    expect(b.wind).toBe('e');
    b.callWave(); b.step();
    for (const f of [...b.foes]) b.hurt(f, 1e6, blow());
    run(b, 0.2);
    expect([b.phase, b.wind]).toEqual(['build', 'n']);
  });
});

describe('Mẹ Rừng', () => {
  it('plants a root three times; roots mend her until they are cut, and wither with her', () => {
    const { b, f } = boss(25, 'boss_root_mother');
    b.hurt(f, f.maxHp * 0.3, blow());
    const ev = run(b, 1.2), root = b.foes.find((x) => x.part === 'root')!;
    expect(of(ev, 'boss_warn')).toHaveLength(1); expect(of(ev, 'sprout')).toHaveLength(1);
    expect([root.hp, root.speed, root.leak]).toEqual([900, 0, 0]);
    expect([Math.abs(root.lane), b.track(root).nearest(root.x, root.y).distance < 1, root.dist - f.dist]).toEqual([MOTHER.beside, true, MOTHER.ahead]);
    const was = f.hp; run(b, 1);
    expect(f.hp - was).toBeCloseTo(f.maxHp * MOTHER.mend, 0);
    b.hurt(root, 1e6, blow()); run(b, 0.1);
    const cut = f.hp; run(b, 1);
    expect(f.hp).toBe(cut);
    b.hurt(f, f.hp - f.maxHp * 0.1, blow()); run(b, 3);
    expect(b.foes.filter((x) => x.part === 'root')).toHaveLength(2);
    b.hurt(f, 1e9, blow()); run(b, 0.2);
    expect(b.outcome).toBe('win');
  });
  it('walks faster while the water is up', () => {
    const { b, f } = boss(25, 'boss_root_mother');
    f.speed = 15; b.flood = true; b.step(); const wet = speedOf(f);
    b.flood = false; b.step();
    expect(wet).toBeCloseTo(speedOf(f) * (1 + MOTHER.tide), 5);
  });
});

describe('Thuyền Trưởng Ma', () => {
  it('turns into a ghost for three seconds out of every twenty-three', () => {
    const { b, f } = boss(30, 'boss_ghost_captain');
    let faint = 0;
    for (let i = 0; i < Math.round((CAPTAIN.every + CAPTAIN.dur) / TICK); i++) { b.step(); if (f.faint) faint++; }
    expect(faint * TICK).toBeCloseTo(CAPTAIN.dur, 1);
  });
  it('calls three weak giants out of the last gate, and leaves a chill where it steps out itself', () => {
    const { b, f } = boss(30, 'boss_ghost_captain'), road = b.track(f), gate = road.jumps.at(-1)!;
    b.hurt(f, f.maxHp * 0.45, blow()); run(b, 3);
    const big = b.foes.filter((x) => x.type === 'foe_colossus');
    expect(big).toHaveLength(3);
    expect(big.every((x) => Math.abs(x.dist - gate.at) < 220)).toBe(true);
    const [x, y] = spotNear(b, gate.to[0], gate.to[1], CAPTAIN.radius), t = b.place('crab_guard', x, y);
    if (!t.ok) throw new Error(t.issue);
    f.dist = gate.at - 2; f.speed = 60; run(b, 0.2);
    expect(jammed(t.tower)).toBe(CAPTAIN.jam);
  });
});

describe('Người Khổng Lồ Than', () => {
  it('loses all armour for six seconds after passing a vent', () => {
    const { b, f } = boss(35, 'boss_magma_titan', 20), v = b.vents[0]!, road = b.track(f);
    expect(b.armorOf(f)).toBeCloseTo(0.4, 5);
    f.dist = road.nearest(v.x, v.y).along; run(b, 0.1);
    expect(b.armorOf(f)).toBe(0);
    f.dist = 20; run(b, TITAN.melt - 0.5);
    expect(b.armorOf(f)).toBe(0);
    run(b, 0.6);
    expect(b.armorOf(f)).toBeCloseTo(0.4, 5);
  });
  it('throws a rock where most crabs stand together, after a warning', () => {
    const { b, f } = boss(35, 'boss_magma_titan', 20);
    const spots: [number, number][] = [];
    for (let x = 60; x <= 940; x += 10) for (let y = 60; y <= 540; y += 10) if (!b.spotIssue(x, y)) spots.push([x, y]);
    const pair = spots.flatMap((p) => spots.filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= 48 && Math.hypot(p[0] - q[0], p[1] - q[1]) <= 60).slice(0, 1).map((q) => [p, q] as const))[0]!;
    const lone = spots.find((s) => pair.every((p) => Math.hypot(p[0] - s[0], p[1] - s[1]) > 250))!;
    const towers = [lone, ...pair].map(([x, y]) => { const t = b.place('crab_guard', x, y); if (!t.ok) throw new Error(t.issue); return t.tower; });
    b.hurt(f, f.maxHp * 0.35, blow());
    const warn = of(run(b, 0.2), 'boss_warn')[0]!;
    expect(warn.phase.kind).toBe('hurl');
    expect(towers.map(jammed)).toEqual([0, 0, 0]);
    run(b, warn.phase.telegraph);
    expect(towers.map(jammed)).toEqual([0, 1, 1]);
  });
});

describe('Vua Bão', () => {
  it('turns the wind every fifteen seconds while it is healthy', () => {
    const { b } = boss(40, 'boss_storm_king'), was = b.wind;
    const ev = run(b, KING.shift * 2 + 1);
    expect(of(ev, 'wind')).toHaveLength(2);
    expect(b.wind).not.toBe(was);
  });
  it('flies a stretch, out of reach of claws, shells and traps, and always lands before the nest', () => {
    const { b, f } = boss(40, 'boss_storm_king', 500), road = b.track(f);
    f.speed = 14;
    b.hurt(f, f.maxHp * 0.36, blow());
    let saw = false;
    for (let i = 0; i < 90 && !saw; i++) { b.step(); saw = !!f.glide; }
    expect(saw).toBe(true);
    const [x, y] = spotNear(b, f.x, f.y, 90, 40), t = b.place('crab_brawler', x, y);
    if (!t.ok) throw new Error(t.issue);
    t.tower.pause = 0; b.drain();
    const from = f.dist, air: BattleEvent[] = [];
    while (f.glide) { b.step(); air.push(...b.drain()); }
    expect(hitsOn(air, f.id)).toHaveLength(0);
    expect(of(air, 'land')).toHaveLength(1);
    expect(f.dist).toBeGreaterThan(from);
    expect(road.length - f.dist).toBeGreaterThanOrEqual(KING.land - 1);
  });
  it('below a third it strikes the two costliest crabs, with a warning', () => {
    const { b, f } = boss(40, 'boss_storm_king', 20);
    const [p, q, r] = [[300, 250], [420, 285], [300, 420]].map(([x, y]) => spotNear(b, x!, y!, 80)), towers = [p!, q!, r!].map(([x, y]) => { const t = b.place('crab_guard', x, y); if (!t.ok) throw new Error(t.issue); return t.tower; });
    b.upgrade(towers[0]!.id); b.upgrade(towers[2]!.id);
    b.hurt(f, f.maxHp * 0.7, blow());
    let warn: Extract<BattleEvent, { type: 'boss_warn' }> | undefined;
    for (let i = 0; i < 900 && !warn; i++) { b.step(); warn = of(b.drain(), 'boss_warn').find((e) => e.phase.kind === 'bolt'); }
    expect(warn!.aims).toHaveLength(2);
    run(b, KING.warn + 0.1);
    expect(towers.map(jammed)).toEqual([1, 0, 1]);
  });
  it('a freeze in mid-air does not drop it off the road', () => {
    const { b, f } = boss(40, 'boss_storm_king', 500);
    f.speed = 14; b.hurt(f, f.maxHp * 0.36, blow());
    for (let i = 0; i < 90 && !f.glide; i++) b.step();
    freeze(b, f, 1, 0); run(b, 30);
    expect(f.glide).toBeNull();
    expect(b.track(f).nearest(f.x, f.y).distance).toBeLessThan(20);
  });
});
