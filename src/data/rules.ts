import type { Rarity, UnitId } from './types';

export const TICK = 1 / 30;
export const WORLD = { w: 1000, h: 600 } as const;

export const PLACE = {
  pathHalf: 22, footprint: 22, pathGap: 4, spacing: 48, endRadius: 45, snap: 10,
  bounds: { x0: 35, x1: 965, y0: 35, y1: 565 }, maxTowers: 18,
} as const;

export const COMBAT = {
  armorCap: 0.65, dotArmorShare: 0.5, creepSlowFloor: 0.45, bossSlowFloor: 0.75,
  retarget: 60, aliveCap: 150, moltPause: 0.25, moltTime: 0.65,
  /** Shells lead a target as if it walked at most this fast, so runners can escape. */
  shellLead: 45, shellTime: [0.35, 0.65] as const, pierceWidth: 16,
} as const;

export const ECONOMY = {
  perWave: 12, perTier: 8, refund: 0.7, waveDelay: 8, earlyCap: 20, earlyRate: 2, maxActiveWaves: 2,
  groupPause: 1.5, tierHp: 0.12,
} as const;

export const HORN = { radius: 90, damage: 80, slow: 0.3, slowDur: 2, cooldown: 45, firstReady: 15, uses: 3, charge: 0.15, snap: 40 } as const;

export const MEDIC = { every: 2, pct: 0.05, radius: 65, max: 4 } as const;
export const REGEN = { delay: 2, pct: 0.04 } as const;
export const WARDER = { every: 6, warn: 0.6, dur: 2, armor: 0.15, radius: 70, max: 4 } as const;
export const SPLIT = { at: 0.5, children: 2, hpShare: 0.5 } as const;
export const CARRIER = { children: 2 } as const;

/** What the campaign has opened so far, keyed by the highest unlocked stage. */
export const slotsAt = (stage: number): number => (stage <= 1 ? 2 : stage === 2 ? 3 : stage === 3 ? 4 : 5);
export const levelCapAt = (stage: number): number => (stage >= 11 ? 5 : stage >= 6 ? 4 : stage >= 4 ? 3 : 2);
export const LEVEL_UNLOCK: Record<number, number> = { 3: 4, 4: 6, 5: 11 };
export const HORN_STAGE = 3;

export const META = {
  firstClearPearls: (stage: number) => 40 + 10 * stage,
  replayPearls: 12, starPearls: 10,
  veteran: { pearls: 60, tickets: 1, hp: 1.1, cash: 1.35, nest: 10, star2: 8, star3: 10 },
  challenge: { pearls: 80, tickets: 1 },
  endless: { perWave: 5, cap: 150 },
  star2: 15, star3: 20, pullPearls: 100, sandPrice: 300, sandStage: 8, veteranStage: 20, endlessStage: 10,
  achievementTickets: 2,
} as const;

export const BANNER: readonly { id: UnitId; weight: number }[] = [
  { id: 'crab_brawler', weight: 20 }, { id: 'crab_guard', weight: 20 }, { id: 'crab_artillery', weight: 20 }, { id: 'crab_hexer', weight: 20 },
  { id: 'crab_frost', weight: 9 }, { id: 'crab_sand', weight: 7 }, { id: 'crab_storm', weight: 3 }, { id: 'crab_eclipse', weight: 1 },
];
export const PITY = {
  rare: 20, mythic: 80,
  pool: [{ id: 'crab_frost', weight: 45 }, { id: 'crab_sand', weight: 35 }, { id: 'crab_storm', weight: 15 }, { id: 'crab_eclipse', weight: 5 }] as readonly { id: UnitId; weight: number }[],
} as const;
export const SHARDS: Record<Rarity, number> = { common: 5, rare: 10, epic: 20, mythic: 40 };
export const DUPLICATE_PEARLS = 10;

/** Cosmetic shell colours, bought with a unit's own shards. They never change a stat. */
export const SKINS = [
  { id: 'pearl', name: 'Ngọc Trai', cost: 30, tint: '#f3d9e6', strength: 0.55 },
  { id: 'lagoon', name: 'Đầm Phá', cost: 60, tint: '#2fb7a4', strength: 0.6 },
] as const;
export type SkinId = (typeof SKINS)[number]['id'];
