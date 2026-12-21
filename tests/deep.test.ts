import { describe, expect, it } from 'vitest';
import { UNIT_IDS, type UnitId } from '../src/data/types';
import { statsOf } from '../src/data/units';
import { Battle, type BattleEvent, type Tower } from '../src/sim/battle';
import { config, firstStrike, hitsOn, standoff, wave } from './helpers';

const amounts = (h: { amount: number }[]) => h.map((x) => Number(x.amount.toFixed(3)));
const at = (unit: UnitId, star: number) => ({ stars: { [unit]: star } });
const ALL = { squad: [...UNIT_IDS] };
const big = (n: number, from = 110, gap = 4) => Array.from({ length: n }, (_, i) => ({ at: from + i * gap, hp: 1e6 }));
const total = (ev: BattleEvent[], form: string) => hitsOn(ev).filter((h) => h.form.startsWith(form)).reduce((n, h) => n + h.amount, 0);
const of = <T extends BattleEvent['type']>(ev: BattleEvent[], type: T) => ev.filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);
/** Plays the first wave out, because a battle is only saved between waves. */
const saved = (b: Battle): Battle => {
  b.callWave();
  while (b.phase !== 'build') { b.step(); for (const f of b.foes) f.hp = Math.min(f.hp, 1); }
  return Battle.restore(b.config, JSON.parse(JSON.stringify(b.checkpoint())));
};
const models = (s: ReturnType<typeof standoff>, m: Tower) => m.echoes.map((e) => s.b.tower(e.model)!.unit);

describe('Cua Gương', () => {
  it('copies the crab next to it at 40%, and everything it does is counted as its own', () => {
    const s = standoff(big(1, 130), ALL), g = s.place('crab_brawler', 130, 210), m = s.place('crab_mirror', 180, 210);
    const ev = s.step(60), own = hitsOn(ev).filter((h) => h.amount === 20), copied = hitsOn(ev).filter((h) => h.amount === 8);
    expect(models(s, m)).toEqual(['crab_brawler']);
    expect(own.length).toBeGreaterThan(0);
    expect(copied.length).toBeGreaterThan(0);
    expect(m.damage).toBe(copied.length * 8);
    expect(g.damage).toBe(own.length * 20);
    expect(s.b.stats.damage.crab_mirror_base).toBe(m.damage);
  });
  it('fights with its own weak blow when nobody is there to copy, and picks up a copy as soon as somebody lands', () => {
    const s = standoff(big(1, 130), ALL), m = s.place('crab_mirror', 160, 210);
    expect(amounts(firstStrike(s))).toEqual([12]);
    expect(m.echoes).toHaveLength(0);
    s.place('crab_sand', 220, 210);
    s.step();
    expect(models(s, m)).toEqual(['crab_sand']);
  });
  it('never copies mirrors, helpers, earners or mythic crabs, so two mirrors cannot go round in a circle', () => {
    const s = standoff(big(1, 130), ALL), a = s.place('crab_mirror', 160, 210), c = s.place('crab_mirror', 210, 210);
    for (const [i, u] of (['crab_drummer', 'crab_jeweler', 'crab_hourglass', 'crab_eclipse', 'crab_beacon', 'crab_leviathan'] as const).entries()) s.place(u, 100 + (i % 3) * 60, i < 3 ? 260 : 310);
    s.step(5);
    expect(a.echoes.concat(c.echoes)).toHaveLength(0);
    const k = s.place('crab_brawler', 110, 210);
    s.step(60);
    expect(models(s, a)).toEqual(['crab_brawler']);
    expect(models(s, c)).toEqual(['crab_brawler']);
    expect(a.echoes[0]!.echoes).toHaveLength(0);
    s.b.sell(k.id); s.step();
    expect(a.echoes).toHaveLength(0);
  });
  it('goes for the most money spent, and follows upgrades and sales', () => {
    const s = standoff(big(1, 130), ALL), g = s.place('crab_guard', 110, 210), l = s.place('crab_brawler', 210, 210), m = s.place('crab_mirror', 160, 210);
    s.step();
    const first = models(s, m)[0]!, other = first === 'crab_guard' ? l : g;
    s.b.upgrade(other.id); s.b.upgrade(other.id); s.step();
    expect(models(s, m)).toEqual([other.unit]);
    expect(m.echoes[0]!.level).toBe(2);
    s.b.sell(other.id); s.step();
    expect(models(s, m)).toEqual([first]);
  });
  it('Gương Đôi copies two different kinds, never the same kind twice', () => {
    const s = standoff(big(1, 130), ALL);
    s.place('crab_brawler', 110, 210, 1); s.place('crab_brawler', 110, 260); s.place('crab_sand', 220, 210);
    const m = s.place('crab_mirror', 165, 210, 3, 'a');
    s.step();
    expect(models(s, m).sort()).toEqual(['crab_brawler', 'crab_sand']);
    expect(statsOf('crab_mirror', 5, 'a').echo!.share).toBe(0.5);
  });
  it('only a true mirror brings slows, burns and the like along', () => {
    const slowed = (branch: 'a' | 'b') => {
      const s = standoff(big(1, 130), ALL), g = s.place('crab_frost', 100, 230), m = s.place('crab_mirror', 170, 210, 3, branch);
      s.step();
      s.b.towers = s.b.towers.filter((t) => t !== g);
      s.step(60);
      expect(m.damage).toBeGreaterThan(0);
      return s.foes[0]!.slowLeft > 0;
    };
    expect(slowed('a')).toBe(false);
    expect(slowed('b')).toBe(true);
  });
  it('3★ lets the player choose, the choice survives a checkpoint; 5★ copies 3★ skills too', () => {
    const b = new Battle(config({ ...ALL, ...at('crab_mirror', 5), waves: [wave([{}]), wave([{}])] }));
    const put = (u: UnitId, x: number) => { const r = b.place(u, x, 210); if (!r.ok) throw new Error(r.issue); return r.tower; };
    const g = put('crab_guard', 110), l = put('crab_artillery', 210), m = put('crab_mirror', 160);
    b.step();
    expect(b.tower(m.echoes[0]!.model)).toBe(l);
    b.setCopies(m.id, [g.id]);
    expect(b.tower(m.echoes[0]!.model)).toBe(g);
    expect(m.echoes[0]!.star).toBe(3);
    const again = saved(b);
    expect(again.tower(again.towers[2]!.echoes[0]!.model)!.unit).toBe('crab_guard');
  });
  it('mines and small crabs of a copy belong to the mirror: saved with it, gone with it', () => {
    const s = standoff([{ at: 5 }], ALL);
    s.place('crab_miner', 130, 210);
    const m = s.place('crab_mirror', 200, 210);
    s.step(30 * 9);
    const mine = s.b.traps.filter((t) => t.towerId === m.echoes[0]!.id);
    expect(mine.length).toBeGreaterThan(0);
    const all = s.b.traps.length;
    s.b.sell(m.id);
    expect(s.b.traps).toHaveLength(all - mine.length);
  });
});

describe('Cua Chúa Đàn', () => {
  const road = (n: number, o = {}) => { const b = new Battle(config({ ...ALL, waves: [wave(Array.from({ length: n }, (_, i) => ({ t: i * 0.4, hp: 200 }))), wave([{}])], ...o })); return b; };
  const put = (b: Battle, u: UnitId, x: number, y: number, level = 0, br?: 'a' | 'b') => { const r = b.place(u, x, y); if (!r.ok) throw new Error(r.issue); for (let l = 1; l <= level; l++) b.upgrade(r.tower.id, l === 3 ? br : undefined); return r.tower; };
  it('sends one small crab every seven seconds, two at most, each on the road and apart from the other', () => {
    const b = road(1), t = put(b, 'crab_brood', 170, 210);
    for (let i = 0; i < 30 * 20; i++) b.step();
    expect(b.minions).toHaveLength(2);
    for (const m of b.minions) { expect(b.paths[0]!.nearest(m.x, m.y).distance).toBeLessThan(1); expect(Math.hypot(m.x - t.x, m.y - t.y)).toBeLessThanOrEqual(125); }
    expect(Math.hypot(b.minions[0]!.x - b.minions[1]!.x, b.minions[0]!.y - b.minions[1]!.y)).toBeGreaterThanOrEqual(30);
  });
  it('each stops exactly one foe, who bites back; the next foe walks past', () => {
    const b = road(4);
    put(b, 'crab_brood', 170, 210);
    b.callWave();
    let held = 0;
    for (let i = 0; i < 30 * 5; i++) { b.step(); held = Math.max(held, b.foes.filter((f) => f.held > 0).length); }
    expect(b.minions).toHaveLength(1);
    expect(held).toBe(1);
    expect(b.minions[0]!.hp).toBeLessThan(120);
    const [stopped] = b.foes.filter((f) => f.held > 0);
    expect(b.foes.some((f) => f !== stopped && f.dist > stopped!.dist + 20)).toBe(true);
  });
  it('a boss walks through and flattens it; fliers do not even notice it', () => {
    const s = standoff([{ at: 20 }, { type: 'boss_reef_warden', at: 60, hp: 1e6 }], ALL);
    s.place('crab_brood', 170, 210);
    s.step(60);
    const m = s.b.minions[0]!, [fly, boss] = s.foes as [typeof s.foes[0], typeof s.foes[0]];
    fly!.fly = true; fly!.dist = m.x - 30; s.step(3);
    expect(fly!.held).toBe(0);
    expect(m.hp).toBe(m.maxHp);
    boss!.dist = m.x - 30;
    const ev = s.step(2);
    expect(of(ev, 'minion').some((e) => e.stage === 'fall')).toBe(true);
    expect(boss!.held).toBe(0);
  });
  it('Cận Vệ blocks three and only comes back fourteen seconds after it fell; 5★ blocks one more', () => {
    const s = standoff(big(6, 150, 1), ALL), t = s.place('crab_brood', 170, 210, 3, 'b');
    s.step(60);
    const m = s.b.minions.find((x) => x.big)!;
    s.foes.forEach((f) => { f.dist = m.x - 40; }); s.step(2);
    expect(s.foes.filter((f) => f.held > 0)).toHaveLength(3);
    m.hp = 0.01; s.step(2);
    expect(s.b.minions).toHaveLength(0);
    s.step(30 * 13);
    expect(s.b.minions).toHaveLength(0);
    s.step(50);
    expect(s.b.minions).toHaveLength(1);
    expect(statsOf(t.unit, 5, 'b', 5).minion!.block).toBe(4);
  });
  it('3★ makes a fallen one explode; small crabs survive a checkpoint', () => {
    const s = standoff(big(2, 5), { ...ALL, ...at('crab_brood', 3) });
    s.place('crab_brood', 170, 210); s.step(60);
    const m = s.b.minions[0]!;
    s.foes.forEach((f) => { f.dist = m.x - 40; }); s.step(2);
    m.hp = 0.01;
    expect(total(s.step(2), 'crab_brood')).toBeGreaterThan(12 * 3);
    const b = road(1); put(b, 'crab_brood', 170, 210); for (let i = 0; i < 60; i++) b.step();
    const again = saved(b);
    expect(b.minions.length).toBeGreaterThan(0);
    expect(again.minions.map((x) => [x.x, x.y])).toEqual(b.minions.map((x) => [x.x, x.y]));
  });
});

describe('Cua Xoáy Nước', () => {
  it('drags five foes 55 back at once and leaves them wet', () => {
    const s = standoff(big(7, 140, 2), ALL);
    s.place('crab_whirl', 170, 210);
    expect(amounts(firstStrike(s))).toEqual([20, 20, 20, 20, 20]);
    const back = s.foes.filter((f, i) => f.dist < 140 + i * 2 - 1);
    expect(back).toHaveLength(5);
    for (const f of back) { expect(140 + s.foes.indexOf(f) * 2 - f.dist).toBeCloseTo(55, 3); expect(f.wetLeft).toBeGreaterThan(3); }
  });
  it('Hút Nát holds them and grinds for two seconds instead', () => {
    const s = standoff(big(1, 140), ALL);
    s.place('crab_whirl', 170, 210, 3, 'b');
    expect(amounts(firstStrike(s))).toEqual([90]);
    expect(s.foes[0]!.dist).toBe(140);
    expect(s.foes[0]!.rootLeft).toBeGreaterThan(1.1);
    const hp = s.foes[0]!.hp; s.step(75);
    // One tick of it already ran together with the blow.
    expect(hp - s.foes[0]!.hp + 3).toBeCloseTo(180, 0);
  });
  it('3★ marks everyone it dragged; every third pool of a 5★ one is half again as wide', () => {
    const s = standoff(big(1, 140), { ...ALL, ...at('crab_whirl', 5) });
    s.place('crab_whirl', 170, 210);
    const pools: number[] = [];
    let marked = 0;
    for (let i = 0; i < 30 * 24; i++) { for (const e of of(s.step(), 'splash')) pools.push(e.r); marked = Math.max(marked, s.foes[0]!.markPct); }
    expect(pools.slice(0, 3).map((r) => r / pools[0]!)).toEqual([1, 1, 1.5]);
    expect(marked).toBeCloseTo(0.12, 5);
  });
});

describe('Cua Lăng Kính', () => {
  const perSecond = (s: ReturnType<typeof standoff>, id: number) => hitsOn(s.step(30), id).reduce((n, h) => n + h.amount, 0);
  it('doubles its damage over four seconds on one foe, and starts over on the next', () => {
    const s = standoff([...big(1, 140), ...big(1, 135)], ALL);
    s.place('crab_prism', 200, 210);
    const first = perSecond(s, s.foes[0]!.id);
    expect(first).toBeGreaterThan(22); expect(first).toBeLessThan(33);
    s.step(120);
    expect(perSecond(s, s.foes[0]!.id)).toBeCloseTo(52, 0);
    s.foes[0]!.dist = 3; s.foes[0]!.fly = false; s.step(8);
    expect(s.b.towers[0]!.beams[0]!.id).toBe(s.foes[1]!.id);
    expect(s.b.towers[0]!.beams[0]!.t).toBeLessThan(0.4);
  });
  it('Tán Xạ holds three different foes at once', () => {
    const s = standoff(big(5, 130, 6), ALL), t = s.place('crab_prism', 170, 210, 3, 'a');
    s.step(20);
    expect(new Set(t.beams.map((r) => r.id)).size).toBe(3);
  });
  it('3★ keeps half of what it built up; 5★ cuts through all armor at full strength', () => {
    const s = standoff([{ type: 'foe_shellback', at: 140, hp: 1e6 }, ...big(1, 135)], { ...ALL, ...at('crab_prism', 5) }), t = s.place('crab_prism', 170, 210), full = statsOf('crab_prism', 0, null, 5);
    s.step(150);
    expect(amounts(hitsOn(s.step(5)))[0]).toBeCloseTo((full.damage * 2) / 6, 2);
    s.foes[0]!.dist = 3; s.step(2);
    expect(t.beams[0]!.t).toBeGreaterThan(1.9);
  });
});

describe('Cua Đồng Hồ Cát', () => {
  it('lends 35% speed for three seconds every twelve, and the stronger of it and a drum counts', () => {
    const s = standoff(big(1, 140), ALL), l = s.place('crab_brawler', 140, 210);
    s.place('crab_hourglass', 200, 210);
    expect(of(s.step(2), 'surge')).toHaveLength(1);
    expect(s.b.rateOf(l)).toBeCloseTo(1.35, 5);
    s.place('crab_drummer', 200, 260);
    expect(s.b.rateOf(l)).toBeCloseTo(1.35, 5);
    s.step(92);
    expect(s.b.rateOf(l)).toBeCloseTo(1 + statsOf('crab_drummer', 0, null).aura!.haste!, 5);
    expect(of(s.step(30 * 9), 'surge')).toHaveLength(1);
  });
  it('Ngưng Đọng freezes every ordinary foe in reach but never a boss', () => {
    const s = standoff([...big(8, 100, 6), { type: 'boss_reef_warden', at: 150, hp: 1e6 }], ALL);
    s.place('crab_hourglass', 170, 210, 3, 'b');
    s.step(2);
    expect(s.foes.filter((f) => f.freezeLeft > 1).length).toBe(8);
    expect(s.foes[8]!.freezeLeft).toBe(0);
  });
  it('3★ brings the horn back 15% sooner; 5★ sends one foe back to the middle of the road, once per battle', () => {
    const b = new Battle(config({ ...ALL, ...at('crab_hourglass', 5), waves: [wave([{ hp: 1e6 }, { hp: 1e6, t: 1 }])] }));
    expect(b.place('crab_hourglass', 500, 60).ok).toBe(true);
    expect(b.hornRate()).toBeCloseTo(1.15, 5);
    b.callWave(); b.step();
    const len = b.paths[0]!.length;
    for (const f of b.foes) f.dist = len - 1;
    let back = 0;
    for (let i = 0; i < 60 && b.stats.leaks.length === 0; i++) { b.step(); back += of(b.drain(), 'rewind').length; for (const f of b.foes) if (f.dist < 40) f.dist = len - 1; }
    expect(back).toBe(1);
    expect(b.stats.leaks).toHaveLength(1);
    expect(b.foes[0]!.dist).toBeGreaterThan(len * 0.45);
    expect(b.foes[0]!.dist).toBeLessThan(len * 0.6);
  });
});

describe('Cua Lãng Khách', () => {
  it('cuts through six foes in a line and stays where it was', () => {
    const s = standoff(big(9, 120, 10), ALL), t = s.place('crab_ronin', 80, 210), x = t.x;
    s.b.setTarget(t.id, 'last');
    s.foes.forEach((f, i) => { f.dist = 60 + i * 0.5; });
    const h = firstStrike(s);
    expect(h).toHaveLength(6);
    expect(new Set(amounts(h))).toEqual(new Set([50]));
    expect(t.x).toBe(x);
  });
  it('Trảm Đàn gets half its wait back when three fall in one dash', () => {
    const run = (hp: number) => {
      const s = standoff([...Array.from({ length: 4 }, () => ({ at: 60, hp })), ...big(1, 60)], ALL), t = s.place('crab_ronin', 80, 210, 3, 'a');
      while (!of(s.step(), 'dash').length);
      return t.cooldown;
    };
    expect(run(1e6) - run(10)).toBeCloseTo(1.4, 1);
  });
  it('Nhất Kích gathers eight seconds against a wall, and only as long as needed against a weak foe', () => {
    const wall = standoff(big(1, 90), ALL), t = wall.place('crab_ronin', 120, 210, 3, 'b');
    let ev: BattleEvent[] = [], ticks = 0;
    while (!hitsOn(ev = wall.step()).length && ticks < 400) ticks++;
    expect(ticks / 30).toBeGreaterThan(7.9);
    expect(amounts(hitsOn(ev))[0]).toBeCloseTo(960, 0);
    expect(t.charge).toBeLessThan(0.1);
    const weak = standoff([{ at: 90, hp: 200 }], ALL);
    weak.place('crab_ronin', 120, 210, 3, 'b');
    for (ticks = 0; weak.foes[0]!.alive && ticks < 400; ticks++) weak.step();
    expect(ticks / 30).toBeLessThan(2.4);
  });
  it('3★ hurts a lone foe 35% more; 5★ cuts again after a kill, three times at most', () => {
    const s = standoff(big(1, 90), { ...ALL, ...at('crab_ronin', 3) });
    s.place('crab_ronin', 120, 210);
    expect(amounts(firstStrike(s))[0]).toBeCloseTo(statsOf('crab_ronin', 0, null, 3).damage * 1.35, 2);
    const k = standoff(Array.from({ length: 9 }, (_, i) => ({ at: 40 + i * 20, hp: 1 })), { ...ALL, ...at('crab_ronin', 5) });
    k.place('crab_ronin', 120, 210);
    let cuts = 0;
    for (let i = 0; i < 60; i++) cuts += of(k.step(), 'dash').length;
    expect(cuts).toBe(4);
  });
});

describe('Cua Hải Đăng', () => {
  it('sweeps the whole map: every foe once per turn, however far, and sees the ones under the sand', () => {
    const s = standoff([...big(3, 30, 90)], ALL);
    s.place('crab_beacon', 900, 60);
    const ev = s.step(30 * 7);
    for (const f of s.foes) expect(hitsOn(ev, f.id)).toHaveLength(1);
    expect(amounts(hitsOn(ev))[0]).toBe(38);
    expect(statsOf('crab_beacon', 0, null).reveal).toBe(true);
  });
  it('Tia Phán Xét burns whoever has the most health, a second after picking them', () => {
    const s = standoff([{ at: 200, hp: 5000 }, { at: 20, hp: 9000 }], ALL);
    s.place('crab_beacon', 900, 60, 3, 'b');
    expect(hitsOn(s.step(28))).toHaveLength(0);
    const h = hitsOn(s.step(40));
    expect(h.length).toBeGreaterThan(3);
    expect(new Set(h.map((x) => x.foeId))).toEqual(new Set([s.foes[1]!.id]));
  });
  it('3★ marks whoever it lights; 5★ freezes the whole field for a moment every thirty seconds', () => {
    const s = standoff(big(2, 100, 60), { ...ALL, ...at('crab_beacon', 5) });
    s.place('crab_beacon', 900, 60);
    let flashes = 0, frozen = 0, marked = 0;
    for (let i = 0; i < 30 * 31; i++) { flashes += of(s.step(), 'flash').length; frozen = Math.max(frozen, s.foes.filter((f) => f.freezeLeft > 0).length); marked = Math.max(marked, s.foes[0]!.markPct); }
    expect(flashes).toBe(1); expect(frozen).toBe(2);
    expect(marked).toBeCloseTo(0.08, 5);
  });
});

describe('Cua Long Vương', () => {
  it('its wave runs from the nest to the entry and hits everyone once', () => {
    const s = standoff(big(4, 90, 40), ALL);
    s.place('crab_leviathan', 900, 60);
    const ev = s.step(30 * 12);
    for (const f of s.foes) { expect(amounts(hitsOn(ev, f.id))).toEqual([95]); }
    const order = hitsOn(ev).map((h) => s.foes.findIndex((f) => f.id === h.foeId));
    expect(order).toEqual([3, 2, 1, 0]);
    expect(s.b.tides).toHaveLength(0);
  });
  it('Đại Hồng Thủy pushes ordinary foes 40 back, never a boss', () => {
    const s = standoff([{ at: 200, hp: 1e6 }, { type: 'boss_reef_warden', at: 150, hp: 1e6 }], ALL);
    s.place('crab_leviathan', 900, 60, 3, 'a');
    s.step(30 * 12);
    expect(s.foes[0]!.dist).toBeCloseTo(160, 3);
    expect(s.foes[1]!.dist).toBeCloseTo(150, 3);
  });
  it('Long Tức spends 420 over two seconds however many it is split between', () => {
    for (const n of [1, 5]) {
      const s = standoff(big(n, 120, 2), ALL);
      s.place('crab_leviathan', 150, 250, 3, 'b');
      expect(total(s.step(30 * 6), 'crab_leviathan')).toBeCloseTo(420, -1);
    }
  });
  it('3★ puts out the skill of a boss about to disturb crabs; 5★ is twice as fast while a boss is there', () => {
    const s = standoff([{ type: 'boss_dune_crusher', at: 150, hp: 1e6 }], { ...ALL, ...at('crab_leviathan', 5) }), t = s.place('crab_leviathan', 900, 60);
    s.step(90);
    const cd = t.cooldown; s.step(30);
    expect(cd - t.cooldown).toBeCloseTo(2, 1);
    expect(statsOf('crab_leviathan', 0, null, 3).quell).toBe(true);
  });
});

describe('Cua Vực Thẳm', () => {
  it('swallows the healthiest ordinary foe under 400 every twelve seconds, and hits 3% harder for each', () => {
    const s = standoff([{ at: 100, hp: 390 }, { at: 110, hp: 100 }, { at: 120, hp: 2000 }], ALL), t = s.place('crab_abyss', 150, 210);
    const ev = s.step();
    expect(of(ev, 'devour')).toHaveLength(1);
    expect(s.foes.map((f) => f.alive)).toEqual([false, true, true]);
    expect(s.b.powerOf(t)).toBeCloseTo(1.03, 5);
    t.fed = 15; t.castT = 99; s.foes[1]!.hp = 50; s.step();
    expect(t.fed).toBe(15);
    expect(s.b.powerOf(t)).toBeCloseTo(1.45, 5);
  });
  it('never swallows bosses, or what a splitter left behind, and a swallowed splitter leaves nothing behind', () => {
    const s = standoff([{ type: 'boss_reef_warden', at: 100, hp: 50 }, { type: 'foe_splitter', at: 110, hp: 300 }], ALL);
    s.place('crab_abyss', 150, 210);
    s.step(2);
    expect(s.foes[0]!.alive).toBe(true);
    expect(s.foes[1]!.alive).toBe(false);
    expect(s.b.foes).toHaveLength(1);
    s.foes[0]!.boss = false; s.foes[0]!.child = true;
    s.b.towers[0]!.castT = 99; s.step();
    expect(s.foes[0]!.alive).toBe(true);
  });
  it('Hố Đen holds ordinary foes in one place for three seconds and grinds them', () => {
    const b = new Battle(config({ ...ALL, waves: [wave(Array.from({ length: 6 }, (_, i) => ({ t: i * 0.3, hp: 1e6 })))] })), r = b.place('crab_abyss', 170, 210);
    if (!r.ok) throw new Error();
    b.callWave();
    for (let l = 1; l <= 3; l++) b.upgrade(r.tower.id, l === 3 ? 'b' : undefined);
    while (!b.zones.length && b.time < 20) b.step();
    const z = b.zones[0]!, inside = () => b.foes.filter((f) => Math.hypot(f.x - z.x, f.y - z.y) <= z.r);
    for (let i = 0; i < 60; i++) b.step();
    const held = inside();
    expect(held.length).toBeGreaterThan(2);
    const was = held.map((f) => f.dist);
    for (let i = 0; i < 10; i++) b.step();
    held.forEach((f, i) => expect(Math.abs(f.dist - was[i]!)).toBeLessThan(35));
    for (let i = 0; i < 60; i++) b.step();
    expect(b.zones).toHaveLength(0);
    expect(held[0]!.maxHp - held[0]!.hp).toBeGreaterThan(200);
  });
  it('3★ pays five coins per foe; what it swallowed survives a checkpoint', () => {
    const s = standoff([{ at: 100, hp: 390 }], { ...ALL, ...at('crab_abyss', 3) });
    s.place('crab_abyss', 150, 210);
    const cash = s.b.cash; s.step();
    expect(s.b.cash - cash).toBeGreaterThanOrEqual(5);
    const b = new Battle(config({ ...ALL, waves: [wave([{}]), wave([{}])] })), r = b.place('crab_abyss', 150, 210);
    if (!r.ok) throw new Error();
    r.tower.fed = 7;
    expect(saved(b).towers[0]!.fed).toBeGreaterThanOrEqual(7);
  });
});
