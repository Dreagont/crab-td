import type { Anchor, EnemyId, Reward, StageDef, StageId, WaveDef } from './types';

const CODE: Record<string, EnemyId> = { R: 'foe_runner', S: 'foe_shooter', B: 'foe_brute', K: 'foe_breaker' };
/** wave(4, 'RR') = two runners 4s into the battle, 0.8s apart. */
const wave = (at: number, codes: string, anchor: Anchor = 'start', spacing = 0.8): WaveDef => ({
  at, anchor, spacing, units: [...codes].map((c) => CODE[c]!),
});

export const STAGES: Record<StageId, StageDef> = {
  1: {
    id: 1, name: 'Bãi Tập', lesson: 'Thả cua, giữ tuyến', scene: 'arena_reef',
    enemyBaseHp: 410, allyBaseHp: 1000,
    waves: [
      wave(3, 'R'),
      wave(5, 'RR', 'first_spawn'),
      wave(13, 'SR', 'first_spawn'),
      wave(23, 'RRRS', 'first_spawn'),
      wave(36, 'RRS', 'first_spawn'),
    ],
    timeLimit: null, walletUpgrade: false,
    holdBaseUntilWaves: true, allyFloorBeforeFirstSpawn: 800,
    grant: { at: 13, anchor: 'first_spawn', unit: 'crab_guard' },
    trialUlti: { at: 23, anchor: 'first_spawn' },
  },
  2: {
    id: 2, name: 'Bãi Đạn', lesson: 'Khiên che Pháo', scene: 'arena_reef',
    enemyBaseHp: 1500, allyBaseHp: 1000,
    waves: [wave(4, 'RR'), wave(13, 'SSR'), wave(24, 'BS'), wave(38, 'BRRS')],
    reinforce: { from: 50, every: 20, maxAlive: 3, units: ['foe_brute', 'foe_shooter'] },
    timeLimit: 180, walletUpgrade: false,
  },
  3: {
    id: 3, name: 'Cổng San Hô', lesson: 'Nâng ví hay cứu tuyến', scene: 'arena_ruins',
    enemyBaseHp: 1700, allyBaseHp: 1000,
    waves: [wave(4, 'RR'), wave(16, 'KS'), wave(27, 'BS')],
    reinforce: { from: 39, every: 20, maxAlive: 3, units: ['foe_brute', 'foe_shooter'] },
    boss: {
      at: 35, baseHpPct: 0.55, units: ['boss_reef_warden'], spacing: 0.8,
      adds: { units: ['foe_runner', 'foe_runner'], interval: 12, max: 2 },
      warning: 'Cai Ngục San Hô xuất trận! Càng giơ cao là sắp quét.',
    },
    timeLimit: 180, walletUpgrade: true,
  },
  4: {
    id: 4, name: 'Phế Tích Cát', lesson: 'Đợt nhanh, đợt trâu', scene: 'arena_ruins',
    enemyBaseHp: 1900, allyBaseHp: 1000,
    waves: [wave(5, 'RRR'), wave(15, 'SSK'), wave(30, 'BB'), wave(44, 'RRRSS')],
    reinforce: { from: 56, every: 20, maxAlive: 3, units: ['foe_brute'] },
    timeLimit: 180, walletUpgrade: true,
  },
  5: {
    id: 5, name: 'Cổng Song Trùm', lesson: 'Giữ tuyến trước hai trùm', scene: 'arena_ruins',
    enemyBaseHp: 2100, allyBaseHp: 1000,
    waves: [wave(5, 'RR'), wave(15, 'BSS'), wave(27, 'KS')],
    reinforce: { from: 39, every: 20, maxAlive: 3, units: ['foe_runner', 'foe_shooter'] },
    boss: {
      at: 40, baseHpPct: 0.55, units: ['boss_twin_claw', 'boss_twin_eye'], spacing: 0.8,
      adds: { units: ['foe_runner', 'foe_shooter'], interval: 12, max: 3 },
      warning: 'Song Trùm xuất trận! Càng chắn, Mắt bắn xa.',
    },
    timeLimit: 180, walletUpgrade: true,
  },
};

export const STAGE_IDS: StageId[] = [1, 2, 3, 4, 5];
export const LAST_STAGE: StageId = 5;

export const FIRST_CLEAR: Record<StageId, Reward> = {
  1: { tickets: 0, pearls: 0, units: ['crab_guard'], tutorialTicket: true },
  2: { tickets: 2, pearls: 30, units: ['crab_hexer'] },
  3: { tickets: 2, pearls: 45, units: ['crab_eclipse'] },
  4: { tickets: 2, pearls: 60, units: ['crab_frost'] },
  5: { tickets: 3, pearls: 85, units: [] },
};
