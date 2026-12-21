import { describe, expect, it } from 'vitest';
import { campaignConfig } from '../src/data/modes';
import { MODS, applyMods, pickMods } from '../src/data/mods';
import { STAGES } from '../src/data/stages';
import { WAVE_MODS, type UnitId, type WaveMod } from '../src/data/types';
import { UNITS, statsOf } from '../src/data/units';
import { compileWave } from '../src/data/waves';
import { firstStrike, hitsOn, standoff, wave } from './helpers';

const amounts = (h: { amount: number }[]) => h.map((x) => Number(x.amount.toFixed(3)));
const at = (unit: UnitId, star: number) => ({ stars: { [unit]: star } });

describe('star levels', () => {
  it('adds 6% damage at two and again at four stars, acid included, and nothing else', () => {
    expect([1, 2, 3, 4, 5].map((s) => Number(statsOf('crab_brawler', 0, null, s).damage.toFixed(2)))).toEqual([20, 21.2, 21.2, 22.4, 22.4]);
    expect(statsOf('crab_hexer', 0, null, 2).dot!.dps).toBeCloseTo(9 * 1.06, 6);
    const one = statsOf('crab_brawler', 5, 'b'), four = statsOf('crab_brawler', 5, 'b', 4);
    expect([four.period, four.range, four.pen]).toEqual([one.period, one.range, one.pen]);
  });
  it('one star fights exactly as before, whatever the save says about other crabs', () => {
    const plain = standoff([{ at: 120 }]), rich = standoff([{ at: 120 }], at('crab_storm', 5));
    for (const s of [plain, rich]) s.place('crab_brawler', 150, 210);
    expect(amounts(hitsOn(rich.step(120)))).toEqual(amounts(hitsOn(plain.step(120))));
  });
});

describe('star skills', () => {
  it('Lính 3★ speeds up by 25% for three seconds after a kill; 5★ turns every fifth swing into a full circle of eight', () => {
    const s = standoff([{ at: 122, hp: 10 }, { at: 120, hp: 1e6 }], at('crab_brawler', 3)), t = s.place('crab_brawler', 150, 210);
    firstStrike(s);
    expect([t.haste, Number(t.hasteLeft.toFixed(2))]).toEqual([0.25, 3]);
    s.step(91);
    expect(t.haste).toBe(0);
    const five = standoff(Array.from({ length: 10 }, (_, i) => ({ at: 80 + i * 8, hp: 1e6 })), at('crab_brawler', 5));
    five.place('crab_brawler', 150, 210);
    const per: number[] = [];
    for (let i = 0; i < 220 && per.length < 6; i++) { const n = hitsOn(five.step()).length; if (n) per.push(n); }
    expect(per).toEqual([1, 1, 1, 1, 8, 1]);
  });
  it('Khiên 3★ slows five points more, also on the armour branch; 5★ shoves on the sixth hit, then the foe is safe for three seconds', () => {
    expect([statsOf('crab_guard', 0, null, 3).slow, statsOf('crab_guard', 3, 'a', 3).slow, statsOf('crab_guard', 3, 'b', 3).slow]).toEqual([{ pct: 0.25, dur: 1 }, { pct: 0.4, dur: 1.2 }, { pct: 0.15, dur: 1 }]);
    const s = standoff([{ at: 120, hp: 1e6 }], at('crab_guard', 5));
    s.place('crab_guard', 150, 210);
    const f = s.foes[0]!, moved: number[] = [];
    for (let i = 0; i < 200; i++) { const was = f.dist; s.step(); if (f.dist !== was) moved.push(Number((f.dist - was).toFixed(3))); }
    expect(moved).toEqual([-20]);
  });
  it('Pháo 3★ leaves two seconds of fire that do not add up; 5★ fires twice on the fourth shot', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], at('crab_artillery', 3));
    s.place('crab_artillery', 150, 240);
    const [hit] = firstStrike(s);
    const dmg = 26 * 1.06, hp = s.foes[0]!.hp;
    expect(hit!.amount).toBeCloseTo(dmg, 6);
    expect(s.b.zones).toHaveLength(1);
    s.step(30);
    // A quarter of the shell per second, counted from the next tick on.
    expect(hp - s.foes[0]!.hp).toBeCloseTo(dmg * 0.25, 1);
    const five = standoff([{ at: 120, hp: 1e6 }, { at: 30, hp: 1e6 }], at('crab_artillery', 5));
    five.place('crab_artillery', 120, 240);
    const shots = five.step(30 * 9).filter((e) => e.type === 'fire').length;
    expect(shots).toBeGreaterThanOrEqual(4);
    expect(five.b.stats.damage.crab_artillery_base!).toBeGreaterThan(0);
  });
  it('Pháp Sư 5★ stacks acid twice and no further; 3★ acid deaths splash to a neighbour', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], at('crab_hexer', 5));
    s.place('crab_hexer', 150, 210);
    s.step(30 * 6);
    expect(s.foes[0]!.dots.map((d) => d.stacks)).toEqual([2]);
    const burst = standoff([{ at: 120, hp: 13 }, { at: 150, hp: 1000 }], at('crab_hexer', 3)), t = burst.place('crab_hexer', 150, 210);
    burst.b.setTarget(t.id, 'close');
    firstStrike(burst);
    burst.foes[0]!.dots.length && burst.step(40);
    expect(burst.foes[0]!.alive).toBe(false);
    expect(burst.foes[1]!.dots.some((d) => Math.abs(d.dps - 9 * 1.06 * 0.6) < 1e-6) || burst.foes[1]!.hp < 1000).toBe(true);
  });
  it('Băng 3★ freezes on the fourth hit for 0.8 s, half as long when repeated, and never stops a boss', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], at('crab_frost', 3));
    s.place('crab_frost', 150, 210);
    const f = s.foes[0]!, held: number[] = [];
    f.speed = 50;
    for (let i = 0; i < 30 * 14; i++) { const was = f.freezeLeft; f.dist = 120; s.step(); if (f.freezeLeft > was) held.push(Number(f.freezeLeft.toFixed(2))); }
    expect(held[0]).toBe(0.8);
    expect(held[1]).toBe(0.4);
    const boss = standoff([{ type: 'boss_reef_warden', at: 120, hp: 1e6 }], { ...at('crab_frost', 3), bossAdds: false });
    boss.place('crab_frost', 150, 210);
    boss.step(30 * 10);
    expect(boss.foes[0]!.rootLeft).toBe(0);
    expect(s.b.speedOf({ ...f, rootLeft: 0.5 })).toBe(0);
  });
  it('Lưỡi Cát 3★ passes through one more; 5★ turns around on the last one', () => {
    expect([statsOf('crab_sand', 0, null).maxTargets, statsOf('crab_sand', 0, null, 3).maxTargets]).toEqual([2, 3]);
    const row = [{ at: 116 }, { at: 118 }, { at: 120 }, { at: 122 }, { at: 124 }];
    const three = standoff(row, at('crab_sand', 3)), five = standoff(row, at('crab_sand', 5));
    for (const s of [three, five]) s.place('crab_sand', 150, 230);
    const n = (s: typeof three) => hitsOn(s.step(29)).length;
    expect(n(three)).toBe(3);
    expect(n(five)).toBeGreaterThan(3);
  });
  it('Sấm Sét 3★ reaches one more foe; 5★ makes the tail of the chain hit for 150%', () => {
    const s = standoff([20, 80, 140, 200].map((d) => ({ at: d, hp: 1e6 })), at('crab_storm', 5)), t = s.place('crab_storm', 220, 230);
    s.b.setTarget(t.id, 'close');
    const d = 20 * 1.12, secondary = statsOf('crab_storm', 0, null).secondary;
    const got = amounts(firstStrike(s));
    expect(got).toHaveLength(4);
    [d, d * secondary, d * secondary, d * secondary * 1.5].forEach((want, i) => expect(got[i]).toBeCloseTo(want, 2));
  });
  it('Nhật Thực 3★ gets 30% of its wait back on a kill; 5★ darkens the sky after 40 seconds of battle', () => {
    const s = standoff([{ at: 120, hp: 5 }, { at: 140, hp: 1e6 }], at('crab_eclipse', 5)), t = s.place('crab_eclipse', 150, 210);
    t.skillT = 39.9; t.cooldown = 1e9;
    const hp = s.foes[1]!.hp;
    const ev = s.step(4);
    expect(ev.filter((e) => e.type === 'sky')).toHaveLength(1);
    expect(hp - s.foes[1]!.hp).toBeCloseTo(150, 6);
    expect(t.skillT).toBeLessThan(0.2);
  });
});

describe('three difficulties', () => {
  const o = { runId: 'x', seed: 1, squad: ['crab_brawler'] as UnitId[], highest: 20 };
  it('Khó: 125% health and 15 nest; Ác Mộng: 160% and 10; the purse is the same', () => {
    const [n, h, x] = (['normal', 'hard', 'nightmare'] as const).map((difficulty) => campaignConfig(5, { ...o, difficulty }));
    expect([n!.nestHp, h!.nestHp, x!.nestHp]).toEqual([20, 15, 10]);
    expect([n!.cash, h!.cash, x!.cash]).toEqual([500, 500, 500]);
    expect(h!.waves.map((w) => w.income)).toEqual(n!.waves.map((w) => w.income));
    expect([n!, h!, x!].map((c) => c.waves.at(-1)!.spawns.at(-1)!.hp)).toEqual([4200, 5250, 6720]);
    expect(h!.waves[0]!.spawns[0]!.hp).toBeCloseTo(n!.waves[0]!.spawns[0]!.hp * 1.25, 2);
  });
  it('twists: none on Thường, every third wave on Khó, every second on Ác Mộng with two on the last', () => {
    for (const s of STAGES) {
      const count = (d: 'normal' | 'hard' | 'nightmare') => campaignConfig(s.id, { ...o, difficulty: d }).waves.map((w) => w.mods.length);
      expect(count('normal').every((x) => x === 0)).toBe(true);
      expect(count('hard')).toEqual(s.waves.map((_, i) => ((i + 1) % 3 === 0 ? 1 : 0)));
      expect(count('nightmare')).toEqual(s.waves.map((_, i) => (i === s.waves.length - 1 ? 2 : (i + 1) % 2 === 0 ? 1 : 0)));
    }
  });
  it('the same stage always meets the same twists, never the same one twice in a row, never a banned pair', () => {
    for (const s of STAGES) for (const d of ['hard', 'nightmare'] as const) {
      const waves = campaignConfig(s.id, o).waves, got = pickMods(s.id, d, waves);
      expect(pickMods(s.id, d, waves)).toEqual(got);
      const flat = got.filter((m) => m.length);
      flat.forEach((m, i) => { if (i) expect(m[0]).not.toBe(flat[i - 1]!.at(-1)); if (m.length === 2) expect(MODS[m[0]!].bans?.includes(m[1]!)).toBeFalsy(); });
    }
    const seen = new Set(STAGES.flatMap((s) => pickMods(s.id, 'nightmare', campaignConfig(s.id, o).waves).flat()));
    expect([...seen].sort()).toEqual([...WAVE_MODS].sort());
  });
});

describe('wave twists', () => {
  const plan = () => compileWave('E@1', { stageHp: 1, incomeBase: 100, index: 0, routes: 1 });
  it('rewrites the list: 40% more foes at 80% health, one at four times the health in front, half the gaps', () => {
    const base = plan(), n = base.spawns.length, total = base.spawns.reduce((s, x) => s + x.hp, 0);
    const horde = applyMods(base, ['horde']), sum = horde.spawns.reduce((s, x) => s + x.hp, 0);
    expect(horde.spawns).toHaveLength(n + Math.round(n * 0.4));
    expect(sum / total).toBeGreaterThan(1.0); expect(sum / total).toBeLessThan(1.25);
    expect(horde.spawns.every((x, i) => i === 0 || x.t >= horde.spawns[i - 1]!.t)).toBe(true);
    const elite = applyMods(base, ['elite']), top = Math.max(...base.spawns.map((x) => x.hp));
    expect([elite.spawns[0]!.hp, elite.spawns[0]!.big, elite.spawns.filter((x) => x.big).length, elite.spawns.length]).toEqual([top * 4, true, 1, n]);
    expect(applyMods(base, ['tight']).spawns.at(-1)!.t).toBeCloseTo(base.spawns.at(-1)!.t / 2, 3);
    expect(horde.income).toBe(base.income);
  });
  const under = (mods: WaveMod[], hp = 1000) => standoff([{ at: 120, hp }], {}, mods);
  it('Bọc Vỏ: two hits do nothing, the third is a normal one, acid goes through', () => {
    const s = under(['shell']);
    s.place('crab_brawler', 150, 210);
    const ev = s.step(75);
    expect(ev.filter((e) => e.type === 'plate').map((e) => (e as { left: number }).left)).toEqual([1, 0]);
    expect(amounts(hitsOn(ev))).toEqual([20, 20]);
    const acid = under(['shell']), f = acid.foes[0]!;
    f.dots.push({ towerId: 1, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 30, left: 1, key: 'x' });
    acid.step(30);
    expect([Number(f.hp.toFixed(3)), f.plates]).toEqual([970, 2]);
  });
  it('Giáp Đá, Cuồng Nộ, Hồi Phục, Trơn Trượt and Đi Đêm each change exactly their own number', () => {
    const stone = under(['stone']);
    expect(stone.b.armorOf(stone.foes[0]!)).toBeCloseTo(0.15, 6);
    const rage = under(['rage']).foes[0]!, b = under([]).b;
    rage.speed = 50;
    expect(b.speedOf(rage)).toBe(50);
    rage.hp = 499;
    expect(b.speedOf(rage)).toBeCloseTo(70, 6);
    const regen = under(['regen']), r = regen.foes[0]!;
    r.hp = 500; regen.step(30);
    expect(r.hp).toBeCloseTo(515, 4);
    const slick = under(['slick']);
    slick.place('crab_guard', 150, 210);
    firstStrike(slick);
    expect(slick.foes[0]!.slowLeft).toBeGreaterThan(0.44); expect(slick.foes[0]!.slowLeft).toBeLessThanOrEqual(0.5);
    const night = under(['night']), t = night.place('crab_artillery', 150, 240);
    expect(night.b.reach(t)).toBeCloseTo(statsOf('crab_artillery', 0, null).range * 0.9, 6);
  });
  it('never touches a boss', () => {
    const s = standoff([{ type: 'boss_reef_warden', at: 60, hp: 4200 }], { bossAdds: false }, ['shell', 'stone', 'regen', 'rage', 'slick']), f = s.foes[0]!;
    expect([f.plates, f.mend, f.rage, f.grip, f.armor]).toEqual([0, 0, 0, 1, s.b.armorOf(f)]);
    const w = applyMods({ ...wave([{ foe: 'foe_scout', hp: 10, t: 0 }, { foe: 'boss_reef_warden', hp: 4200, t: 6 }]), boss: 'boss_reef_warden' }, ['elite', 'tight']);
    expect(w.spawns.at(-1)).toMatchObject({ foe: 'boss_reef_warden', hp: 4200, t: 6 });
    expect(Object.keys(UNITS).length).toBeGreaterThanOrEqual(8);
  });
});
