import { describe, expect, it } from 'vitest';
import { TRACKS, barEvents, barSeconds, trackSeconds } from '../src/audio/music';
import { isFoeId } from '../src/data/enemies';
import { CHALLENGES, campaignConfig, challengeConfig, endlessConfig, endlessWave } from '../src/data/modes';
import { RATES, levelCapAt, slotsAt } from '../src/data/rules';
import { STAGES, STAGE_COUNT } from '../src/data/stages';
import { DIFFICULTIES, UNIT_IDS, type BattleConfig, type UnitId } from '../src/data/types';
import { UNITS, areaDps, singleDps, statsOf } from '../src/data/units';
import { compileWave, countFoes, parseToken } from '../src/data/waves';
import { backdropLevels, readManifest } from '../src/render/manifest';

const o = { runId: 'x', seed: 1, squad: ['crab_brawler'] as UnitId[], highest: 20 };

describe('waves', () => {
  it('expands A@1 on stage 1 into six scouts of 38.25 HP, 0.85 s apart, worth 78 sand', () => {
    const w = campaignConfig(1, { ...o, highest: 1 }).waves[0]!;
    expect(w.spawns.map((s) => [s.foe, s.hp])).toEqual(Array(6).fill(['foe_scout', 38.25]));
    expect(w.spawns.map((s) => s.t)).toEqual([0, 0.85, 1.7, 2.55, 3.4, 4.25]);
    expect(w.income).toBe(78);
  });
  it('expands E@3 in order: 7 scouts, 17 larvae, 4 shellbacks, 24% tougher', () => {
    const w = compileWave('E@3', { stageHp: 1, incomeBase: 100, index: 2, routes: 1 });
    expect(countFoes(w)).toEqual([{ foe: 'foe_scout', count: 7 }, { foe: 'foe_swarm', count: 17 }, { foe: 'foe_shellback', count: 4 }]);
    expect(w.spawns.at(-1)!.hp).toBeCloseTo(180 * 1.24, 3);
    // 6×0.7 + 1.5 + 16×0.3 + 1.5 + 3×1.4
    expect(w.spawns.at(-1)!.t).toBeCloseTo(16.2, 3);
    expect(w.income).toBe(100 + 24 + 24);
  });
  it('boss HP is absolute, and the boss follows eight scouts at 6.4 s', () => {
    const w = campaignConfig(5, o).waves.at(-1)!, b = w.spawns.at(-1)!;
    expect([w.boss, b.hp, b.t, w.spawns.length]).toEqual(['boss_reef_warden', 4200, 6.4, 9]);
  });
  it('every battle of every mode uses known foes, sane numbers and rising times', () => {
    const all: BattleConfig[] = [...STAGES.flatMap((s) => DIFFICULTIES.map((difficulty) => campaignConfig(s.id, { ...o, difficulty }))), ...CHALLENGES.map((c) => challengeConfig(c.id, o)), endlessConfig(o)];
    expect(all).toHaveLength(STAGE_COUNT * 3 + CHALLENGES.length + 1);
    for (const c of all) for (const w of c.waves) {
      expect(w.spawns.length).toBeGreaterThan(0);
      w.spawns.forEach((s, i) => { expect(isFoeId(s.foe)).toBe(true); expect(s.hp).toBeGreaterThan(0); if (i) expect(s.t).toBeGreaterThanOrEqual(w.spawns[i - 1]!.t); });
    }
  });
  it('rejects tokens outside the tables', () => {
    for (const bad of ['m@1', 'M@7', 'A@7', 'A@0', 'BOSS9', '']) expect(() => parseToken(bad)).toThrow();
  });
  it('endless: wave 1 is A@1, wave 13 starts the hard cycle at tier 3, bosses every ten waves', () => {
    expect(endlessWave(1)).toMatchObject({ token: 'A@1', hpMul: 1, boss: null });
    expect(endlessWave(13)).toMatchObject({ token: 'H@3' });
    expect([10, 20, 30, 40, 50, 60].map((n) => endlessWave(n).boss)).toEqual(['boss_reef_warden', 'boss_dune_crusher', 'boss_frost_matron', 'boss_abyss_regent', 'boss_abyss_regent', 'boss_abyss_regent']);
    expect(endlessWave(10).bossHp).toBe(Math.round(4200 * 1.2));
    expect(endlessWave(50).bossHp).toBe(Math.round(endlessWave(40).bossHp * 1.25));
  });
});

describe('units', () => {
  it('multiplies levels from the base row, not from each other', () => {
    expect([0, 1, 2].map((l) => statsOf('crab_brawler', l, null).damage)).toEqual([20, 27, 36]);
    expect([3, 4, 5].map((l) => statsOf('crab_brawler', l, 'b').damage)).toEqual([122, 170.8, 237.9]);
    expect(statsOf('crab_brawler', 5, 'b')).toMatchObject({ period: 0.9, range: 118, pen: 0.35 });
  });
  it('shows honest damage: 20 / 0.7 on one target, acid counted once, splash only when every target is there', () => {
    expect(singleDps(statsOf('crab_brawler', 0, null))).toBeCloseTo(28.571, 3);
    expect(singleDps(statsOf('crab_hexer', 0, null))).toBeCloseTo(12 / 1.1 + 9, 6);
    expect(areaDps(statsOf('crab_artillery', 0, null))).toBeCloseTo((26 * 6) / 1.9, 6);
    expect(singleDps(statsOf('crab_storm', 3, 'b'))).toBeCloseTo((125 * (1 + 0.5 / 3)) / 1.6, 6);
  });
  it('gives every crab two different branches, and rates that add up to 100', () => {
    expect(Object.keys(UNITS)).toEqual([...UNIT_IDS]);
    for (const u of UNIT_IDS) { expect(UNITS[u].costs).toHaveLength(6); expect(statsOf(u, 3, 'a')).not.toEqual(statsOf(u, 3, 'b')); }
    expect(Object.values(RATES).reduce((s, r) => s + r, 0)).toBe(100);
  });
  it('opens slots and levels at the published stages', () => {
    expect([1, 2, 3, 4, 20].map(slotsAt)).toEqual([2, 3, 4, 5, 5]);
    expect([3, 4, 5, 6, 10, 11].map(levelCapAt)).toEqual([2, 3, 3, 4, 4, 5]);
  });
});

describe('music data', () => {
  it('has a lobby, four biomes and a boss theme of about a minute or more, each with several voices', () => {
    expect(Object.keys(TRACKS).sort()).toEqual(['abyss', 'boss', 'dunes', 'frost', 'lobby', 'reef']);
    for (const t of Object.values(TRACKS)) {
      expect(trackSeconds(t)).toBeGreaterThanOrEqual(t.id === 'boss' ? 55 : 60);
      expect(trackSeconds(t)).toBeLessThanOrEqual(90);
      const bars = t.form.length * 8, events = Array.from({ length: bars }, (_, i) => barEvents(t, i, 0));
      const voices = new Set(events.flat().map((e) => (e.kind === 'note' ? e.voice : 'drum')));
      expect(voices.size).toBeGreaterThanOrEqual(4);
      expect(new Set(events.map((e) => JSON.stringify(e))).size).toBeGreaterThan(bars / 4);
      for (const e of events.flat()) { expect(e.t).toBeGreaterThanOrEqual(0); expect(e.t).toBeLessThan(barSeconds(t)); if (e.kind === 'note') { expect(e.midi).toBeGreaterThan(20); expect(e.midi).toBeLessThan(110); } }
    }
  });
});

describe('art manifest', () => {
  const src = { sheet: { path: 'a.png', width: 100, height: 50 } };
  it('follows aliases and crops in source pixels', () => {
    const m = readManifest({ sources: src, assets: { a: { kind: 'unit', source: 'sheet', rect: [50, 0, 50, 50], pivot: [0.5, 0.8] }, p: { kind: 'portrait', alias: 'a', cropNormalized: [0.1, 0.2, 0.5, 0.5] } } });
    expect(m.issues).toEqual([]);
    expect(m.assets.get('p')).toMatchObject({ source: 'sheet', kind: 'portrait', rect: [55, 10, 25, 25] });
  });
  it('reports broken entries and keeps the good ones', () => {
    const m = readManifest({ sources: { ...src, bad: { path: '../x.png', width: 1, height: 1 } }, assets: {
      ok: { source: 'sheet', rect: [0, 0, 10, 10] }, out: { source: 'sheet', rect: [95, 0, 10, 10] }, loop: { alias: 'loop2' }, loop2: { alias: 'loop' },
      gone: { alias: 'nothing' }, lost: { source: 'nowhere', rect: [0, 0, 1, 1] }, gen: { source: 'procedural', generator: 'nope' },
    } });
    expect([...m.assets.keys()]).toEqual(['ok']);
    expect(m.issues).toHaveLength(7);
    for (const junk of [null, 5, [], {}, { sources: {} }]) expect(readManifest(junk).issues).toHaveLength(1);
  });
  it('only strips a backdrop that is really there', () => {
    const cell = (back: number) => (x: number, y: number) => (Math.hypot(x - 50, y - 50) < 25 ? 255 : back);
    expect(backdropLevels(cell(0), [0, 0, 100, 100])).toBeNull();
    const [lo, hi] = backdropLevels(cell(40), [0, 0, 100, 100])!;
    expect(lo).toBeGreaterThan(40);
    expect(hi).toBeLessThan(255);
  });
});
