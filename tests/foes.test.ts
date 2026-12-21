import { describe, expect, it } from 'vitest';
import { answersTo, felt, kept } from '../src/data/counters';
import { ENEMIES } from '../src/data/enemies';
import { campaignConfig } from '../src/data/modes';
import { applyMods } from '../src/data/mods';
import { STAGES, STAGE_COUNT, wavesOf } from '../src/data/stages';
import { ENEMY_IDS, type FoeId, type UnitId } from '../src/data/types';
import { COMMONS, statsOf } from '../src/data/units';
import { compileWave, parseToken } from '../src/data/waves';
import { squadGaps } from '../src/meta/advice';
import { Battle, type BattleEvent } from '../src/sim/battle';
import { addDot, freeze, push, root, slow, speedOf } from '../src/sim/status';
import { config, hitsOn, standoff, wave } from './helpers';

const ALL: UnitId[] = ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_spitter', 'crab_miner', 'crab_hunter', 'crab_coral'];
const of = <T extends BattleEvent['type']>(ev: BattleEvent[], type: T) => ev.filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);
const amounts = (ev: BattleEvent[], id?: number) => hitsOn(ev, id).map((h) => Number(h.amount.toFixed(3)));
const blow = (o: object = {}) => ({ key: 'x', towerId: 0, form: '', primary: true, via: 'hit' as const, ...o });
const foe = (type: FoeId, at = 120, hp = 1000) => ({ type, at, hp });

describe('Cá Chuồn', () => {
  it('flies straight from the gate to the nest, over mines and out of reach of claws and shells', () => {
    const s = standoff([foe('foe_glider', 60)], { squad: ALL }), f = s.foes[0]!, air = s.b.track(f), end = s.b.paths[0]!;
    expect(f.fly).toBe(true);
    expect(air.length).toBeLessThan(end.length);
    expect(air.length).toBeCloseTo(Math.hypot(end.at(end.length).x - end.at(0).x, end.at(end.length).y - end.at(0).y), 3);
    s.b.traps.push({ id: 900, kind: 'mine', x: f.x, y: f.y, towerId: 0, radius: 40, damage: 99, uses: 1, left: 30 } as never);
    s.place('crab_brawler', Math.round(f.x), 220); s.place('crab_artillery', Math.round(f.x) + 60, 250);
    expect(hitsOn(s.step(120))).toHaveLength(0);
    expect(f.hp).toBe(1000);
    s.place('crab_hexer', Math.round(f.x) + 20, 290);
    expect(hitsOn(s.step(90)).length).toBeGreaterThan(0);
  });
});

describe('Sùng Cát', () => {
  it('cannot be aimed at until a crab is within 70, then stays up', () => {
    const s = standoff([foe('foe_burrower', 120)], { squad: ALL }), f = s.foes[0]!;
    expect(f.under).toBe(true);
    s.place('crab_hexer', 150, 260);
    expect(hitsOn(s.step(90))).toHaveLength(0);
    s.place('crab_brawler', 190, 212);
    s.step(1);
    expect(f.under).toBe(false);
    expect(hitsOn(s.step(90)).length).toBeGreaterThan(0);
  });
  it('an area hit on somebody next to it digs it up for three seconds, and Thợ Săn sees it from afar', () => {
    const s = standoff([foe('foe_burrower', 122), foe('foe_scout', 120)], { squad: ALL }), f = s.foes[0]!;
    s.place('crab_artillery', 150, 270);
    let n = 0;
    while (f.under && n++ < 200) s.step();
    expect(f.under).toBe(false); expect(f.shown).toBeGreaterThan(2.9);
    const h = standoff([foe('foe_burrower', 120)], { squad: ALL });
    h.place('crab_hunter', 150, 280);
    h.step(2);
    const sees = !!statsOf('crab_hunter', 0, null).reveal;
    expect(h.foes[0]!.under).toBe(!sees);
  });
});

describe('Bọ Nhiều Vỏ and Bọ Bọt Biển', () => {
  it('six hits of any size are lost, the seventh lands whole, and acid never cared', () => {
    const s = standoff([foe('foe_shielder')]), f = s.foes[0]!;
    expect(f.plates).toBe(6);
    s.place('crab_brawler', 150, 210);
    const ev = s.step(30 * 5);
    expect(of(ev, 'plate')).toHaveLength(6);
    expect(amounts(ev)[0]).toBe(20);
    const a = standoff([foe('foe_shielder')]).foes[0]!;
    addDot(a, 'acid', { towerId: 1, key: 'x' }, 'crab_hexer', 30, 1);
    expect([a.plates, a.dots.length]).toEqual([6, 1]);
  });
  it('the sponge takes 40% of area hits and all of single ones', () => {
    const s = standoff([foe('foe_sponge')]), f = s.foes[0]!;
    s.b.hurt(f, 100, blow({ area: true }));
    expect(f.hp).toBeCloseTo(960, 6);
    s.b.hurt(f, 100, blow());
    expect(f.hp).toBeCloseTo(860, 6);
  });
});

describe('Bọ Phun Mực and the limits on disturbing crabs', () => {
  it('warns 0.8 s, then slows the nearest crab within 110 by 40% for 2.5 s, every six seconds', () => {
    const s = standoff([foe('foe_inker', 120, 1e6)], { squad: ALL }), near = s.place('crab_brawler', 150, 230), far = s.place('crab_brawler', 150, 300);
    s.foes[0]!.skillT = 0;
    const ev = s.step(30 * 6 + 1);
    expect(ev.filter((e) => e.type === 'ink').map((e) => (e as { stage: string }).stage)).toEqual(['warn', 'on']);
    expect([near.jamPct, far.jamPct, near.jamHow]).toEqual([0.4, 0, 'ink']);
    expect(near.jamLeft).toBeGreaterThan(2.4);
    s.step(76);
    expect(near.jamLeft).toBe(0);
  });
  it('no crab is disturbed for more than three seconds in a row, then it has five free ones', () => {
    const s = standoff([foe('foe_scout')], { squad: ALL }), t = s.place('crab_brawler', 400, 300);
    let run = 0, worst = 0, free = 0;
    for (let i = 0; i < 30 * 8; i++) {
      s.b.jam(t, 0.4, 2.5); s.step();
      if (t.jamLeft > 0) { run++; worst = Math.max(worst, run); } else { run = 0; free++; }
    }
    expect(worst / 30).toBeLessThanOrEqual(3.04);
    expect(free / 30).toBeGreaterThan(4.9);
  });
  it('is silenced by hush, and a crab under San Hô’s wide form cannot be inked', () => {
    const s = standoff([foe('foe_inker', 120, 1e6)], { squad: ALL });
    s.place('crab_brawler', 150, 230);
    s.foes[0]!.hush = 99;
    expect(of(s.step(30 * 13), 'ink')).toHaveLength(0);
    const calm = (['a', 'b'] as const).map((b) => statsOf('crab_coral', 3, b)).find((x) => x.aura?.calm);
    if (calm) {
      const branch = statsOf('crab_coral', 3, 'a').aura?.calm ? 'a' : 'b', c = standoff([foe('foe_scout')], { squad: ALL }), t = c.place('crab_brawler', 150, 230);
      c.place('crab_coral', 200, 230, 3, branch); c.step();
      expect(c.b.jam(t, 0.4, 2)).toBe(false);
    }
  });
});

describe('Bọ Trộm Ngọc', () => {
  const run = (cash: number) => {
    const b = new Battle(config({ waves: [wave([{ foe: 'foe_thief', hp: 1000 }])], cash })); b.callWave(); b.step();
    b.foes[0]!.dist = b.paths[0]!.length - 0.5;
    const ev: BattleEvent[] = []; for (let i = 0; i < 5; i++) { b.step(); ev.push(...b.drain()); }
    return { b, ev };
  };
  it('takes 60 coins instead of nest health, never more than there is, and is no leak on the board', () => {
    const rich = run(500), poor = run(35);
    expect([rich.b.cash, rich.b.nestHp, rich.b.stats.stolen]).toEqual([440, 20, 60]);
    expect([poor.b.cash, poor.b.nestHp]).toEqual([0, 20]);
    expect(of(rich.ev, 'leak')).toHaveLength(0);
    expect(of(rich.ev, 'steal')[0]).toMatchObject({ amount: 60 });
  });
  it('pays 25 when killed, once', () => {
    const s = standoff([foe('foe_thief', 120, 10)]), cash = s.b.cash;
    s.b.hurt(s.foes[0]!, 50, blow());
    s.b.hurt(s.foes[0]!, 50, blow());
    expect(s.b.cash - cash).toBe(25);
  });
});

describe('Bọ Nhảy, Bọ Lăn and Bọ Cảm Tử', () => {
  it('jumps 70 units every four seconds, over a mine, and not while rooted', () => {
    const s = standoff([foe('foe_leaper', 40)]), f = s.foes[0]!;
    f.skillT = 0;
    s.step(30 * 4 - 1);
    expect(f.leap).toBe(0);
    const from = f.dist, ev = s.step(17);
    expect(of(ev, 'leap')).toHaveLength(1);
    expect(f.dist - from).toBeCloseTo(70, 0);
    root(f, 9); f.skillT = 3.9;
    expect(of(s.step(60), 'leap')).toHaveLength(0);
  });
  it('rolls up to three times its speed in eight seconds and starts over on any slow, root or push', () => {
    const s = standoff([foe('foe_roller', 60)]), f = s.foes[0]!;
    f.roll = 1; s.step(30 * 4);
    expect(f.roll).toBeCloseTo(2, 5);
    s.step(30 * 9);
    expect(f.roll).toBe(3);
    f.speed = 10; expect(speedOf(f)).toBeCloseTo(30, 6); f.speed = 0;
    slow(f, 0.2, 0.5); s.step(1); expect(f.roll).toBe(1);
    s.step(60); expect(f.roll).toBeGreaterThan(1.2);
    push(s.b, f, 5); expect(f.roll).toBe(1);
  });
  it('the rusher doubles its speed below 40%', () => {
    const s = standoff([foe('foe_rusher')]), f = s.foes[0]!;
    f.speed = 34; f.hp = 401; expect(speedOf(f)).toBe(34);
    f.hp = 399; expect(speedOf(f)).toBe(68);
  });
});

describe('Sứa Ma', () => {
  it('is solid three seconds, a ghost two: direct hits do 20%, burning and acid all of it', () => {
    const s = standoff([foe('foe_ghost')]), f = s.foes[0]!;
    f.skillT = 0; s.step(89); expect(f.faint).toBe(false);
    s.step(2); expect(f.faint).toBe(true);
    s.b.hurt(f, 100, blow()); expect(f.hp).toBeCloseTo(980, 6);
    s.b.hurt(f, 100, blow({ via: 'acid' })); expect(f.hp).toBeCloseTo(880, 6);
    s.step(60); expect(f.faint).toBe(false);
  });
});

describe('Ốc Cờ Lệnh, Bọ Kết Trận and Bọ Mỏ Neo', () => {
  it('a totem speeds up others within 80 by a quarter, two of them no more, never itself alone', () => {
    const s = standoff([foe('foe_totem', 100), foe('foe_scout', 130), foe('foe_scout', 220), foe('foe_totem', 110)]), [a, near, far] = s.foes as [never, typeof s.foes[0], typeof s.foes[0]];
    near!.speed = far!.speed = 40;
    s.b.step();
    expect([speedOf(near!), speedOf(far!)]).toEqual([50, 40]);
    s.b.hurt(a, 1e9, blow()); s.b.hurt(s.foes[3]!, 1e9, blow());
    s.step(1);
    expect(speedOf(near!)).toBe(40);
  });
  it('phalanx armor is 5 points per companion within 50, 25 at most', () => {
    const many = standoff(Array.from({ length: 8 }, (_, i) => foe('foe_phalanx', 100 + i))), three = standoff([foe('foe_phalanx', 100), foe('foe_phalanx', 110), foe('foe_phalanx', 120), foe('foe_phalanx', 200)]);
    many.step(); three.step();
    expect(many.b.armorOf(many.foes[0]!)).toBeCloseTo(0.35, 6);
    expect(three.b.armorOf(three.foes[0]!)).toBeCloseTo(0.2, 6);
    expect(three.b.armorOf(three.foes[3]!)).toBeCloseTo(0.1, 6);
  });
  it('an anchor keeps everyone within 60 from being pushed or rooted; slowing and freezing still work', () => {
    const s = standoff([foe('foe_anchor', 100), foe('foe_scout', 130), foe('foe_scout', 200)]), [a, near, far] = s.foes;
    s.step();
    expect([push(s.b, a!, 20), push(s.b, near!, 20)]).toEqual([0, 0]);
    expect(push(s.b, far!, 20)).toBe(20);
    root(near!, 1); expect(near!.rootLeft).toBe(0);
    slow(near!, 0.3, 1); expect(near!.slowPct).toBe(0.3);
    freeze(s.b, near!, 1, 1); expect(near!.freezeLeft).toBe(1);
  });
});

describe('Bọ Sương and Bọ Than', () => {
  it('frostling: no slow, no freeze, but a root holds and fire hurts a quarter more', () => {
    const s = standoff([foe('foe_frostling')]), f = s.foes[0]!;
    slow(f, 0.5, 2); freeze(s.b, f, 1, 1);
    expect([f.slowPct, f.freezeLeft, f.rootLeft]).toEqual([0, 0, 0]);
    s.b.hurt(f, 100, blow({ via: 'fire' })); expect(f.hp).toBeCloseTo(875, 6);
    root(f, 1); expect(f.rootLeft).toBe(1);
  });
  it('magma: no acid, no fire; its dust glows 0.8 s, then slows crabs within 60 by 20% for 3 s', () => {
    const s = standoff([foe('foe_magma', 120, 50), foe('foe_scout', 20)], { squad: ALL }), f = s.foes[0]!, near = s.place('crab_brawler', 150, 205), far = s.place('crab_brawler', 150, 265);
    addDot(f, 'acid', { towerId: 1, key: 'x' }, 'crab_hexer', 50, 3); addDot(f, 'fire', { towerId: 1, key: 'x' }, 'crab_lava', 50, 3);
    s.b.hurt(f, 40, blow({ via: 'fire' }));
    expect([f.dots.length, f.hp]).toEqual([0, 50]);
    s.b.hurt(f, 1e6, blow());
    s.step(23); expect(near.jamLeft).toBe(0);
    s.step(2);
    expect([near.jamPct, far.jamPct, near.jamHow]).toEqual([0.2, 0, 'ember']);
    expect(near.jamLeft).toBeGreaterThan(2.8);
  });
});

describe('Ổ Bọ Di Động', () => {
  it('lays a larva every three seconds, twelve at most, stops when it dies, and larvae pay nothing extra', () => {
    const s = standoff([foe('foe_hive', 100, 1e6)]), cash = s.b.cash;
    s.foes[0]!.skillT = 0;
    s.step(30 * 9 + 1);
    expect(of(s.step(0), 'hatch')).toHaveLength(0);
    expect(s.foes[0]!.count).toBe(3);
    s.step(30 * 40);
    expect(s.foes[0]!.count).toBe(12);
    expect(s.b.cash).toBeLessThanOrEqual(cash);
    const d = standoff([foe('foe_hive', 100, 10)]); d.b.hurt(d.foes[0]!, 50, blow());
    expect(d.step(200).filter((e) => e.type === 'hatch')).toHaveLength(0);
  });
});

describe('Song Sinh', () => {
  const pair = () => { const s = standoff([foe('foe_twin', 100), foe('foe_twin', 110)]); return { s, a: s.foes[0]!, z: s.foes[1]! }; };
  it('the living one calls the other back after four seconds with half its health, once', () => {
    const { s, a, z } = pair();
    expect([a.twin, z.twin]).toEqual([z.id, a.id]);
    s.b.hurt(a, 1e6, blow());
    s.step(119); expect(s.b.foes).toHaveLength(1);
    s.step(2);
    const back = s.b.foes.find((f) => f.reborn)!;
    expect([back.type, back.hp, back.twin, z.twin]).toEqual(['foe_twin', 500, z.id, back.id]);
    s.b.hurt(back, 1e6, blow());
    s.step(200);
    expect(s.b.foes).toEqual([z]);
  });
  it('the called-back one can still call its sibling, who has not fallen before; killing both ends it', () => {
    const { s, a, z } = pair();
    s.b.hurt(a, 1e6, blow()); s.step(60); s.b.hurt(z, 1e6, blow());
    s.step(300);
    expect(s.b.foes).toHaveLength(0);
    expect(s.b.graves).toHaveLength(0);
    expect(s.b.phase).not.toBe('wave');
  });
});

describe('Bọ Gọi Hồn', () => {
  it('raises four of the dead within 90 at 40% health, each once, and none after it falls', () => {
    const s = standoff([foe('foe_necro', 100, 1e6), ...Array.from({ length: 6 }, (_, i) => foe('foe_scout', 110 + i, 100)), foe('foe_scout', 230, 100)]), n = s.foes[0]!;
    s.b.hurt(s.foes[7]!, 1e6, blow()); expect(s.b.graves).toHaveLength(0);
    for (const f of s.foes.slice(1, 7)) s.b.hurt(f, 1e6, blow());
    expect([s.b.graves.length, n.count]).toEqual([4, 4]);
    s.step(40);
    const back = s.b.foes.filter((f) => f.reborn);
    expect(back.map((f) => f.hp)).toEqual([40, 40, 40, 40]);
    for (const f of back) s.b.hurt(f, 1e6, blow());
    s.step(60);
    expect(s.b.foes).toEqual([n]);
    const d = standoff([foe('foe_necro', 100, 50), foe('foe_scout', 110, 10)]);
    d.b.hurt(d.foes[1]!, 99, blow()); d.b.hurt(d.foes[0]!, 99, blow()); d.step(60);
    expect(d.b.foes).toHaveLength(0);
  });
  it('a raised carrier or splitter does not drop its young a second time', () => {
    const s = standoff([foe('foe_necro', 100, 1e6), foe('foe_carrier', 110, 100)]);
    s.b.hurt(s.foes[1]!, 1e6, blow()); s.step(40);
    const back = s.b.foes.find((f) => f.reborn)!, larvae = s.b.foes.filter((f) => f.type === 'foe_swarm').length;
    expect(larvae).toBe(2);
    s.b.hurt(back, 1e6, blow()); s.step(2);
    expect(s.b.foes.filter((f) => f.type === 'foe_swarm')).toHaveLength(2);
  });
});

describe('Ký Sinh', () => {
  it('leaps at a crab within reach after 0.8 s: the crab is 35% slower for five seconds, the parasite is gone', () => {
    const s = standoff([foe('foe_parasite', 120), foe('foe_scout', 20)], { squad: ALL }), t = s.place('crab_brawler', 150, 212), kills = s.b.stats.kills;
    t.pause = 99;
    s.step(26);
    expect(s.b.foes).toHaveLength(1);
    expect([t.jamPct, t.jamHow, s.b.stats.kills]).toEqual([0.35, 'cling', kills]);
    s.step(30 * 4); expect(t.jamLeft).toBeGreaterThan(0);
    s.step(35); expect(t.jamLeft).toBe(0); expect(t.jamFree).toBeGreaterThan(4);
  });
  it('does not reach a crab further away', () => {
    const s = standoff([foe('foe_parasite', 120)], { squad: ALL }); s.place('crab_artillery', 150, 245).pause = 99;
    s.step(120); expect(s.b.foes).toHaveLength(1);
  });
});

describe('Khổng Tượng', () => {
  it('sheds 10 points of armor and gains 15% speed at every quarter lost, also when one blow takes two', () => {
    const s = standoff([foe('foe_colossus', 120, 1000)]), f = s.foes[0]!;
    expect(s.b.armorOf(f)).toBeCloseTo(0.35, 6);
    f.speed = 20;
    s.b.hurt(f, 260, blow());
    expect([f.count, Number(f.armor.toFixed(3)), f.speed]).toEqual([1, 0.25, 23]);
    s.b.hurt(f, 500, blow());
    expect([f.count, Number(f.armor.toFixed(3)), f.speed]).toEqual([3, 0.05, 29]);
    expect(of(s.b.drain(), 'shed')).toHaveLength(3);
  });
});

describe('waves of the new foes', () => {
  it('recipes follow the table and drop empty groups', () => {
    const count = (token: string) => { const n: Record<string, number> = {}; for (const s of compileWave(token, { stageHp: 1, incomeBase: 0, index: 0, routes: 1 }).spawns) n[s.foe] = (n[s.foe] ?? 0) + 1; return n; };
    expect(count('M@3')).toEqual({ foe_glider: 10, foe_scout: 6 });
    expect(count('S@2')).toEqual({ foe_totem: 1, foe_scout: 10 });
    expect(count('S@3')).toEqual({ foe_totem: 2, foe_scout: 12, foe_elite: 1 });
    expect(count('W@4')).toEqual({ foe_twin: 6, foe_roller: 3 });
    expect(count('Z@5')).toEqual({ foe_colossus: 2, foe_shielder: 7, foe_glider: 8 });
    expect(() => parseToken('BOSS5')).toThrow();
  });
  it('Bầy Bay adds six gliders with the toughness of the wave', () => {
    const base = compileWave('A@2', { stageHp: 2, incomeBase: 0, index: 0, routes: 1 }), w = applyMods(base, ['flock']);
    expect(w.spawns.filter((x) => x.foe === 'foe_glider').map((x) => x.hp)).toEqual(Array(6).fill(Number((ENEMIES.foe_glider.hp * base.spawns[0]!.hp / ENEMIES.foe_scout.hp).toFixed(3))));
    expect(w.spawns.length).toBe(base.spawns.length + 6);
  });
  it('Normal keeps the old foes and money; Hard and Nightmare swap waves in, never the opening or the boss', () => {
    const opt = { highestStage: STAGE_COUNT, seed: 1, squad: ['crab_brawler' as const], stars: {} };
    for (const st of STAGES.slice(0, 20)) {
      const old = ENEMY_IDS.slice(0, 10) as readonly string[];
      expect(wavesOf(st, 'normal')).toEqual(st.waves);
      for (const d of ['hard', 'nightmare'] as const) {
        const list = wavesOf(st, d), swapped = list.filter((x, i) => x !== st.waves[i]);
        expect(swapped.length).toBeGreaterThanOrEqual(2);
        expect([list.length, list[0]]).toEqual([st.waves.length, st.waves[0]]);
        if (st.waves.at(-1)!.startsWith('BOSS')) expect(list.at(-1)).toBe(st.waves.at(-1));
        const hard = campaignConfig(st.id, { ...opt, difficulty: d } as never), normal = campaignConfig(st.id, { ...opt, difficulty: 'normal' } as never);
        expect(hard.waves.map((w) => w.income)).toEqual(normal.waves.map((w) => w.income));
        expect(hard.waves.some((w) => w.spawns.some((s) => !old.includes(s.foe) && !s.foe.startsWith('boss')))).toBe(true);
        expect(normal.waves.every((w) => w.spawns.every((s) => old.includes(s.foe) || s.foe.startsWith('boss')))).toBe(true);
      }
    }
  });
});

describe('who counters whom', () => {
  it('ground attacks feel nothing of a flier, area hits 40% of a sponge, fire nothing of magma', () => {
    expect(felt(statsOf('crab_artillery', 0, null), 'foe_glider')).toEqual({ hit: 0, dot: 0 });
    expect(felt(statsOf('crab_artillery', 0, null), 'foe_sponge').hit).toBe(0.4);
    expect(felt(statsOf('crab_hexer', 0, null), 'foe_magma')).toEqual({ hit: 1, dot: 0 });
    expect(kept(statsOf('crab_brawler', 0, null), 'foe_shellback')).toBeCloseTo(0.6, 6);
  });
  it('every foe is hurt well by three Common crabs, and the hint names only crabs that help', () => {
    for (const e of ENEMY_IDS) expect(COMMONS.filter((u) => (['a', 'b'] as const).some((b) => kept(statsOf(u, 3, b), e) >= 0.5)).length).toBeGreaterThanOrEqual(3);
    expect(answersTo('foe_glider', ['crab_brawler', 'crab_artillery', 'crab_miner'], 2)).toEqual([]);
    expect(answersTo('foe_glider', ['crab_brawler', 'crab_hexer']).map((a) => [a.unit, a.branch])).toEqual([['crab_hexer', null], ['crab_brawler', 'a']]);
  });
  it('warns before a stage with fliers if nobody can reach them', () => {
    const w = [compileWave('M@1', { stageHp: 1, incomeBase: 0, index: 0, routes: 1 })];
    expect(squadGaps(w, ['crab_artillery', 'crab_miner'], 5)[0]).toMatch(/địch bay/);
    expect(squadGaps(w, ['crab_artillery', 'crab_hexer'], 5)).toEqual([]);
  });
});

describe('the same seed', () => {
  it('gives the same battle with every trick in play', () => {
    const run = () => {
      const tokens = ['M@2', 'N@2', 'O@2', 'P@2', 'Q@2', 'R@2', 'S@3', 'T@2', 'U@2', 'V@2', 'W@2', 'X@2', 'Y@2', 'Z@1'];
      const b = new Battle(config({ squad: ALL, nestHp: 9999, waves: tokens.map((t, index) => compileWave(t, { stageHp: 1.5, incomeBase: 50, index, routes: 1 })) }));
      for (const [u, x, y] of [['crab_brawler', 150, 210], ['crab_hexer', 210, 210], ['crab_artillery', 330, 210], ['crab_spitter', 330, 300], ['crab_miner', 210, 280], ['crab_guard', 400, 300]] as const) b.place(u, x, y);
      for (let i = 0; i < 30 * 240; i++) { if (i % 300 === 0) b.callWave(); b.step(); b.drain(); }
      return [b.stats, b.cash, b.nestHp, b.foes.map((f) => [f.id, f.type, f.dist, f.hp]), b.time];
    };
    expect(run()).toEqual(run());
  });
});
