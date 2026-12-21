import { describe, expect, it } from 'vitest';
import { partnersOf } from '../src/data/synergy';
import { UNIT_IDS } from '../src/data/types';
import type { Battle } from '../src/sim/battle';
import { freeze, mark, root, wet } from '../src/sim/status';
import { firstStrike, hitsOn, standoff } from './helpers';

const amounts = (h: { amount: number }[]) => h.map((x) => Number(x.amount.toFixed(3)));
const ALL = { squad: [...UNIT_IDS] };
const seen = (b: Battle) => b.stats.combos;
const acid = (dps: number, key = 'x') => ({ towerId: 77, unit: 'crab_hexer' as const, kind: 'acid' as const, dps, left: 9, key, stacks: 1 });
const flame = (x: number, r: number, dps: number, left: number) => ({ towerId: 0, unit: 'crab_lava' as const, key: 'x', kind: 'fire' as const, x, y: 160, r, dps, left });

describe('combos', () => {
  it('Dẫn Điện: lightning on a wet foe jumps to two more and hits 30% harder, once every four seconds', () => {
    // First bolt: base 20, second and later 60% of it; one target more than usual on either count.
    const s = standoff([110, 150, 190, 230, 250, 260].map((at) => ({ at, hp: 1e6 })), ALL), t = s.place('crab_storm', 150, 230);
    s.b.setTarget(t.id, 'last');
    for (const f of s.foes) f.wetLeft = 99;
    expect(amounts(firstStrike(s))).toEqual([26, 15.6, 15.6, 15.6, 15.6]);
    s.step(60);
    expect(seen(s.b)).toEqual({ shock: 1 });
    s.step(90);
    expect(seen(s.b).shock).toBe(2);
  });
  it('Đông Cứng: cold on a wet foe freezes it for a second and dries it', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL), f = s.foes[0]!;
    s.place('crab_frost', 150, 210); wet(f, 99);
    firstStrike(s);
    expect([f.freezeLeft > 0.95 && f.freezeLeft <= 1, f.wetLeft]).toEqual([true, 0]);
  });
  it('Vỡ Băng: a shell on a frozen foe adds 40% and frees it', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL), f = s.foes[0]!;
    s.place('crab_artillery', 150, 240);
    freeze(s.b, f, 60, 0);
    expect(firstStrike(s)[0]!.amount).toBeCloseTo(26 * 1.4, 6);
    expect([f.freezeLeft, f.rootLeft]).toEqual([0, 0]);
  });
  it('Vỡ Băng: the extra damage stops at 250', () => {
    const s = standoff([{ at: 5, hp: 1e6 }], ALL), f = s.foes[0]!;
    s.place('crab_miner', 190, 210, 5, 'b');
    s.step(10); freeze(s.b, f, 60, 0); f.dist = s.b.traps[0]!.x - 30;
    expect(firstStrike(s)[0]!.amount).toBeCloseTo(420 * 1.95 + 250, 4);
  });
  it('a light hit leaves the ice alone', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL), f = s.foes[0]!;
    s.place('crab_brawler', 150, 210); freeze(s.b, f, 60, 0);
    expect(firstStrike(s)[0]!.amount).toBe(20);
    expect(f.freezeLeft).toBeGreaterThan(50);
  });
  it('Hơi Nước: fire on a wet foe slows everyone within 50 by 20% and clears both', () => {
    const s = standoff([120, 160, 200].map((at) => ({ at, hp: 1e6 })), ALL), f = s.foes[0]!;
    wet(f, 99);
    s.b.addZone(flame(150, 12, 10, 0.05));
    s.step();
    expect(seen(s.b)).toEqual({ steam: 1 });
    expect(s.foes.map((x) => x.slowPct)).toEqual([0.2, 0.2, 0]);
    expect(f.wetLeft).toBe(0);
  });
  it('Nổ Khí: fire on an acid foe bursts for 60 within 40, less armor, once every four seconds', () => {
    const s = standoff([120, 150, 180].map((at) => ({ at, hp: 1e6 })), ALL);
    s.foes[0]!.dots.push(acid(0));
    s.foes[1]!.armor = 0.2;
    s.b.addZone(flame(150, 12, 0, 5));
    s.step(60);
    expect(s.foes.map((x) => Number((1e6 - x.hp).toFixed(3)))).toEqual([60, 48, 0]);
    s.step(70);
    expect(seen(s.b)).toEqual({ gas: 2 });
  });
  it('Lan Độc: lightning on an acid foe spreads the acid to the two nearest', () => {
    const s = standoff([120, 100, 145, 175].map((at) => ({ at, hp: 1e6 })), ALL), t = s.place('crab_storm', 150, 230);
    s.foes[0]!.dots.push(acid(30, 'crab_hexer_a'));
    s.b.setTarget(t.id, 'close');
    for (let i = 0; i < 60 && !seen(s.b).spread; i++) s.step();
    expect(s.foes.map((f) => f.dots.map((d) => d.dps))).toEqual([[30], [30], [30], []]);
  });
  it('Sập Bẫy: a mine under a held foe hits 50% harder', () => {
    const s = standoff([{ at: 5, hp: 1e6 }], ALL), f = s.foes[0]!;
    s.place('crab_miner', 190, 210); s.step(10);
    root(f, 9); f.dist = s.b.traps[0]!.x - 30;
    expect(firstStrike(s)[0]!.amount).toBeCloseTo(82.5, 6);
  });
  it('Điểm Yếu: a piercing hit on a marked foe ignores 15 more points of armor', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL), f = s.foes[0]!;
    f.armor = 0.6; mark(f, 0, 99, 0);
    s.place('crab_brawler', 150, 210, 3, 'b');
    // 60 points less 35 from the claw, less 15 more from the combo.
    expect(amounts(hitsOn(s.step(60))).slice(0, 2)).toEqual([122 * 0.9, 122 * 0.75].map((v) => Number(v.toFixed(3))));
  });
  it('every combo can be made from two different crabs, and the crab sheet names them', () => {
    const made = new Set(UNIT_IDS.flatMap((u) => partnersOf(u).map((p) => p.combo)));
    expect(made.size).toBe(8);
    expect(partnersOf('crab_spitter').find((p) => p.combo === 'shock')!.units).toContain('crab_storm');
    for (const u of UNIT_IDS) for (const p of partnersOf(u)) expect(p.units).not.toContain(u);
  });
});
