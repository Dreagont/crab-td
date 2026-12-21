import { BOSSES } from './enemies';
import { MAPS, pathsOf, weatherOf } from './maps';
import { applyMods, pickMods } from './mods';
import { DIFFICULTY, ECONOMY, HORN_STAGE, PLACE, levelCapAt } from './rules';
import { stageById, wavesOf } from './stages';
import { COMMONS } from './units';
import { BOSS_IDS, type BattleConfig, type BossId, type Difficulty, type UnitId, type WavePlan } from './types';
import { compileWave, type CompileOptions } from './waves';

export interface ChallengeDef {
  id: number; after: number; stage: number; name: string; rule: string;
  waves: string[]; cash?: number; incomeBase?: number; bossHp?: number; addRounds?: number;
  maxTowers?: number; maxLevel?: number; squad?: UnitId[]; noHorn?: boolean; entryMode?: 'wave';
}
/** 'A2/B2' is shorthand for 'A@2,B@2'. */
const w = (s: string) => s.split('/').map((x) => (x.startsWith('BOSS') ? x : `${x[0]}@${x[1]}`));
const C4: UnitId[] = [...COMMONS];

export const CHALLENGES: readonly ChallengeDef[] = [
  { id: 1, after: 4, stage: 2, name: 'Tám Vị Trí', rule: 'Tối đa 8 cua trên sân, đội 4 cua Thường.', waves: w('A2/B2/C2/D1/E2/B3/D2/E3'), maxTowers: 8, squad: C4 },
  { id: 2, after: 5, stage: 4, name: 'Chưa Lột Xác', rule: 'Chỉ nâng tới cấp 2, không có nhánh. Tiền nhiều hơn.', waves: w('A2/B2/D2/C2/E2/B3/D2/E3'), maxLevel: 2, cash: 700, incomeBase: 120 },
  { id: 3, after: 8, stage: 8, name: 'Đổi Cửa', rule: 'Mỗi đợt vào bằng một cửa khác nhau.', waves: w('C2/B2/D2/F2/C3/E3/B3/D3/F3/E3'), cash: 620, incomeBase: 110, entryMode: 'wave' },
  { id: 4, after: 10, stage: 9, name: 'Bốn Cua Thường', rule: 'Đội hình cố định: Lính, Pháo, Pháp Sư, Khiên.', waves: w('G2/D2/H2/G3/F3/E3/H3/G3/B4/E4'), cash: 550, incomeBase: 95, squad: ['crab_brawler', 'crab_artillery', 'crab_hexer', 'crab_guard'] },
  { id: 5, after: 12, stage: 12, name: 'Bão Hai Mai', rule: 'Bọ Hai Mai xuất hiện liên tục.', waves: w('I2/B3/I3/C3/I3/D3/I4/F4/I4/E4'), cash: 600, incomeBase: 105 },
  { id: 6, after: 15, stage: 15, name: 'Tập Trận Mẫu Hậu', rule: 'Gặp lại trùm 3 với 8.000 máu, trận ngắn.', waves: w('A3/D3/I3/G3/B4/E4/L3/BOSS3'), cash: 800, incomeBase: 170, bossHp: 8000 },
  { id: 7, after: 18, stage: 18, name: 'Biển Lặng', rule: 'Không có Còi Sóng.', waves: w('C3/G3/I3/J2/B4/K2/D4/H4/L4/J3/K3/E4'), cash: 700, incomeBase: 110, noHorn: true },
  { id: 8, after: 20, stage: 19, name: 'Ngai Vàng Cua Thường', rule: 'Chỉ dùng 4 cua Thường, trùm cuối 11.000 máu.', waves: w('D4/H4/G4/I4/J3/B5/K3/L4/J4/K4/E5/BOSS4'), cash: 1100, incomeBase: 200, bossHp: 11000, addRounds: 2, squad: C4 },
];

const plan = (tokens: string[], stageHp: number, incomeBase: number, mapId: string, extra: Partial<CompileOptions> = {}): WavePlan[] =>
  tokens.map((t, index) => compileWave(t, { stageHp, incomeBase, index, routes: pathsOf(mapId).length, ...extra })).map((w, i) => ({ ...w, ...weatherOf(mapId, i) }));

const shared = (o: Pick<BuildOptions, 'runId' | 'seed' | 'stars'>) => ({
  runId: o.runId, seed: o.seed, stars: o.stars ?? {}, difficulty: 'normal' as Difficulty, maxTowers: PLACE.maxTowers as number, bossAdds: true, bossAddRounds: 99, waveDelay: ECONOMY.waveDelay as number | null,
  tutorial: false, grants: [], unlocks: [],
});

/** `highest` is the furthest stage the player has unlocked. */
export interface BuildOptions { runId: string; seed: number; squad: UnitId[]; highest: number; tutorial?: boolean; stars?: Partial<Record<UnitId, number>>; difficulty?: Difficulty }

export function campaignConfig(stageId: number, o: BuildOptions): BattleConfig {
  const s = stageById(stageId), reach = Math.max(stageId, o.highest), difficulty = o.difficulty ?? 'normal', d = DIFFICULTY[difficulty];
  const hp = Number((s.stageHp * d.hp).toFixed(4));
  // Money is the same on every difficulty, also for a wave that was swapped.
  const pay = plan(s.waves, hp, s.incomeBase, s.mapId);
  let waves = plan(wavesOf(s, difficulty), hp, s.incomeBase, s.mapId, { bossMul: d.hp }).map((w, i) => ({ ...w, income: pay[i]!.income }));
  if (d.every) { const mods = pickMods(stageId, difficulty, waves); waves = waves.map((w, i) => applyMods(w, mods[i]!)); }
  const c: BattleConfig = {
    ...shared(o), mode: 'campaign', difficulty, ref: stageId, title: `${stageId}. ${MAPS[s.mapId]!.name}${d.every ? ` (${d.name})` : ''}`, mapId: s.mapId,
    cash: s.cash, nestHp: d.every ? d.nest : s.nestHp, stageHp: hp, waves,
    squad: o.squad, maxLevel: levelCapAt(reach), horn: reach > HORN_STAGE,
  };
  if (d.every) return c;
  if (stageId === 1 && !o.squad.includes('crab_artillery')) c.grants = [{ wave: 2, unit: 'crab_artillery' }];
  if (o.tutorial) { c.tutorial = true; c.waveDelay = null; }
  if (stageId === HORN_STAGE && !c.horn) c.unlocks = [{ wave: 3, feature: 'horn' }];
  return c;
}

export function challengeConfig(id: number, o: BuildOptions): BattleConfig {
  const d = CHALLENGES[id - 1]!, s = stageById(d.stage);
  return {
    ...shared(o), mode: 'challenge', ref: id, title: `Thử thách ${id}: ${d.name}`, mapId: s.mapId,
    cash: d.cash ?? s.cash, nestHp: s.nestHp, stageHp: s.stageHp,
    waves: plan(d.waves, s.stageHp, d.incomeBase ?? s.incomeBase, s.mapId, { entryMode: d.entryMode, bossHp: d.bossHp }),
    squad: d.squad ?? o.squad, maxTowers: d.maxTowers ?? PLACE.maxTowers,
    maxLevel: d.maxLevel ?? levelCapAt(o.highest), horn: !d.noHorn, bossAddRounds: d.addRounds ?? 99,
  };
}

/** `early` is added per wave up to wave 30; `late` multiplies every wave after that; `bossStep` multiplies each repeat of boss 4. */
export const ENDLESS = { waves: 60, cash: 640, incomeBase: 130, nestHp: 20, mapId: 'dunes_04', early: 0.08, late: 1.07, bossStep: 1.25 } as const;
const EARLY = 'ABCDEF', LATE = 'HGIJKL';

/** Wave numbers start at 1 here, matching the rules text. */
export function endlessWave(n: number): { token: string; hpMul: number; boss: BossId | null; bossHp: number } {
  const recipe = n <= 12 ? EARLY[(n - 1) % 6]! : LATE[(n - 13) % 6]!;
  const tier = Math.min(6, 1 + Math.floor((n - 1) / 6));
  const hpMul = (1 + ENDLESS.early * (Math.min(n, 30) - 1)) * (n > 30 ? ENDLESS.late ** (n - 30) : 1);
  let boss: BossId | null = null, bossHp = 0;
  if (n % 10 === 0) {
    const i = Math.min(4, n / 10);
    boss = BOSS_IDS[i - 1]!;
    bossHp = BOSSES[boss].hp * (n <= 30 ? 1 + 0.02 * n : ENDLESS.bossStep ** Math.max(0, n / 10 - 4));
  }
  return { token: `${recipe}@${tier}`, hpMul, boss, bossHp: Math.round(bossHp) };
}

export function endlessConfig(o: BuildOptions): BattleConfig {
  const waves = Array.from({ length: ENDLESS.waves }, (_, index) => {
    const e = endlessWave(index + 1);
    return compileWave(e.token, {
      stageHp: e.hpMul, incomeBase: ENDLESS.incomeBase, index, routes: 1,
      bossAfter: e.boss ?? undefined, bossHp: e.boss ? e.bossHp : undefined,
    });
  });
  return {
    ...shared(o), mode: 'endless', ref: 0, title: 'Viễn Chinh', mapId: ENDLESS.mapId, cash: ENDLESS.cash, nestHp: ENDLESS.nestHp,
    stageHp: 1, waves, squad: o.squad, maxLevel: levelCapAt(Math.max(11, o.highest)), horn: true, bossAdds: false,
  };
}

/** Free trial of any crab: standard stats, no rewards, nothing is saved. */
export function sandboxConfig(unit: UnitId, o: Pick<BuildOptions, 'runId' | 'seed' | 'stars'>): BattleConfig {
  return {
    ...shared(o), mode: 'sandbox', ref: 0, title: 'Sân thử', mapId: 'reef_02', cash: 6000, nestHp: 20, stageHp: 1,
    waves: plan(['A@2', 'B@3', 'D@3', 'E@4'], 1, 400, 'reef_02'), squad: [unit], maxLevel: 5, horn: true,
  };
}
