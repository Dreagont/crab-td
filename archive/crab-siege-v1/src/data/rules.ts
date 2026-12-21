import type { AllyId } from './types';

/** Global tuning. UI and simulation both read from here; nothing is repeated in the UI. */
export const COMBAT = {
  tickRate: 30,
  laneLength: 1000,
  unitCap: 24,
  /** Opposing bodies never get closer than this. */
  contactGap: 24,
  baseStandoff: 30,
  /** A blocker this close behind the nearest target is preferred as the target. */
  blockerPreference: 22,
  /** How far a shot looks for a new victim when its target died in flight. */
  retargetRadius: 30,
  spawnTime: 0.25,
} as const;

export const WALLET = {
  start: 120, income: 18, cap: 600,
  upgrade: { cost: 160, income: 26, cap: 850 },
} as const;

export const ULTI = {
  hero: 'crab_eclipse' as AllyId,
  chargeTime: 35,
  gather: 0.3,
  pull: 0.5,
  radius: 105,
  centerAhead: 70,
  damage: 110,
  stun: 0.4,
  bossStun: 0.15,
  pullRate: 0.16,
} as const;

export const TIME_WARNING = 20;
export const MAX_SQUAD = 4;
export const TUTORIAL_ULTI_HELP_AFTER = 12;

export const PROGRESSION = {
  maxLevel: 3,
  upgradeCost: [25, 45],
  statPerLevel: 0.1,
  replayPearls: 8,
  firstUpgradeTickets: 1,
} as const;

export const BANNER: ReadonlyArray<{ id: AllyId; pct: number }> = [
  { id: 'crab_brawler', pct: 25 },
  { id: 'crab_guard', pct: 25 },
  { id: 'crab_artillery', pct: 20 },
  { id: 'crab_hexer', pct: 15 },
  { id: 'crab_sand', pct: 10 },
  { id: 'crab_storm', pct: 5 },
];
export const DUPLICATE_PEARLS = { common: 12, rare: 24, epic: 40, mythic: 0 } as const;
export const TUTORIAL_UNIT: AllyId = 'crab_artillery';
