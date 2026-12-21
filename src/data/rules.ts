import type { Difficulty, Rarity } from './types';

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

/** Roots repeated within `echo` seconds last `again` as long; a pushed foe is safe for `pushFree` seconds; bosses only slow down. */
export const CONTROL = { echo: 6, again: 0.5, pushFree: 3, bossSlow: 0.25 } as const;

/**
 * Crabs sent out by the Chúa Đàn. A foe held by one bites back harder the tougher it is, up to `cap` a second;
 * `reach` is how near a foe has to come, `gap` the room between two of them, `walk` their speed on the way to their post.
 */
export const MINION = { reach: 20, gap: 30, walk: 150, hit: 0.5, bite: 10, biteShare: 0.06, biteCap: 120 } as const;
/** Everything that works steadily hits this many times a second. */
export const BEAM_HZ = 6;
export const TIDE = { speed: 340 } as const;
export const DASH_WIDTH = 20;
/** Damage per foe swallowed, and the limit. */
export const DEVOUR = { bonus: 0.03, max: 15 } as const;

export const ECONOMY = {
  perWave: 12, perTier: 8, refund: 0.7, waveDelay: 8, earlyCap: 20, earlyRate: 2, maxActiveWaves: 2,
  groupPause: 1.5, tierHp: 0.12,
} as const;

export const HORN = { radius: 90, damage: 80, slow: 0.3, slowDur: 2, cooldown: 45, firstReady: 15, uses: 3, charge: 0.15, snap: 40 } as const;

export const MEDIC = { every: 2, pct: 0.05, radius: 65, max: 4 } as const;
export const REGEN = { delay: 2, pct: 0.04 } as const;
export const WARDER = { every: 6, warn: 0.6, dur: 2, armor: 0.15, radius: 70, max: 4 } as const;
/** Nothing may disturb a crab for more than `cap` seconds in a row; after that it is safe for `free` seconds. Every attempt shows for `warn` seconds first. */
export const JAM = { cap: 3, free: 5, warn: 0.8 } as const;
/** Hidden while no crab stands within `near`; an area hit digs it up for `shown` seconds. */
export const BURROW = { near: 70, shown: 3 } as const;
export const INK = { every: 6, radius: 110, pct: 0.4, dur: 2.5 } as const;
export const THIEF = { steal: 60, reward: 25 } as const;
export const LEAP = { every: 4, dist: 70, time: 0.5 } as const;
/** Seconds solid, seconds as a ghost, share of a direct hit that lands on the ghost. */
export const GHOST = { solid: 3, faint: 2, share: 0.2 } as const;
export const TOTEM = { radius: 80, speed: 0.25 } as const;
export const FROSTLING = { fire: 0.25 } as const;
export const EMBER = { radius: 60, pct: 0.2, dur: 3 } as const;
export const HIVE = { every: 3, max: 12 } as const;
export const PHALANX = { radius: 50, each: 0.05, max: 0.25 } as const;
export const TWIN = { after: 4, hp: 0.5 } as const;
/** Speed gained per second of undisturbed rolling, as a multiple of its own, up to `max`. */
export const ROLLER = { grow: 0.25, max: 3 } as const;
export const NECRO = { radius: 90, max: 4, hp: 0.4, after: 1.2 } as const;
export const ANCHOR = { radius: 60 } as const;
/** Forty units from the crab's own edge. It hangs on longer than any other disturbance may last. */
export const CLING = { reach: 62, pct: 0.35, dur: 5 } as const;
export const RUSH = { below: 0.4, speed: 1 } as const;
export const COLOSSUS = { every: 0.25, armor: 0.1, speed: 0.15 } as const;
/** What the four far regions do. Crabs in flooded mud attack slower; vents hurt foes and stun crabs alike; pads lengthen range; wind helps or hinders. */
export const FLOOD = { slow: 0.25 } as const;
export const VENT = { every: 25, warn: 3, radius: 60, damage: 150, stun: 2.5, body: 18 } as const;
export const PAD = { range: 0.2, snap: 28 } as const;
export const WIND = { push: 0.15, along: 0.7 } as const;
/** The four bosses of those regions. Roots: how far ahead and beside the road they grow, and how much of its health each gives back a second. */
export const MOTHER = { ahead: 70, beside: 34, clear: 160, mend: 0.006, tide: 0.1 } as const;
export const CAPTAIN = { every: 20, dur: 3, apart: 46, radius: 110, jam: 0.3, jamDur: 3 } as const;
export const TITAN = { near: 56, melt: 6 } as const;
export const KING = { fly: 0.66, rage: 0.33, shift: 15, every: 10, warn: 1.2, stun: 2, targets: 2, land: 190, glide: 2.2 } as const;
export const SPLIT = { at: 0.5, children: 2, hpShare: 0.5 } as const;
export const CARRIER = { children: 2 } as const;

/** What the campaign has opened so far, keyed by the highest unlocked stage. The stage that has to be reachable before a given squad slot opens. */
export const SLOT_STAGE: readonly number[] = [1, 1, 2, 3, 4, 22];
export const slotsAt = (stage: number): number => SLOT_STAGE.filter((s) => s <= stage).length;
export const levelCapAt = (stage: number): number => (stage >= 11 ? 5 : stage >= 6 ? 4 : stage >= 4 ? 3 : 2);
export const LEVEL_UNLOCK: Record<number, number> = { 3: 4, 4: 6, 5: 11 };
export const HORN_STAGE = 3;

/**
 * Three difficulties per stage. Sand is the same on all of them: harder means tougher waves and a
 * smaller nest, never a bigger purse. `every` says which waves carry a twist, `last` how many the final one gets.
 */
export const DIFFICULTY: Record<Difficulty, { name: string; hp: number; nest: number; pearls: number; tickets: number; starTickets: number; replay: number; every: number; last: number }> = {
  normal: { name: 'Thường', hp: 1, nest: 20, pearls: 0, tickets: 0, starTickets: 0, replay: 20, every: 0, last: 0 },
  hard: { name: 'Khó', hp: 1.25, nest: 15, pearls: 60, tickets: 2, starTickets: 1, replay: 35, every: 3, last: 0 },
  nightmare: { name: 'Ác Mộng', hp: 1.6, nest: 10, pearls: 90, tickets: 3, starTickets: 2, replay: 50, every: 2, last: 2 },
};

export const META = {
  firstClearPearls: (stage: number) => 40 + 10 * stage,
  replayPearls: 20, starPearls: 10,
  challenge: { pearls: 80, tickets: 1 },
  endless: { perWave: 5, cap: 150 },
  /** Share of the nest that has to survive for two stars; three stars need all of it. */
  star2: 0.75,
  pullPearls: 100, sandPrice: 300, sandStage: 8, endlessStage: 10,
  achievementTickets: 2,
} as const;

/** Chance of each rarity, then every crab of that rarity is equally likely unless one of them is wished for. */
export const RATES: Record<Rarity, number> = { common: 55, rare: 31, epic: 11, mythic: 3 };
/** A pull this many tries after the last one of that rarity or better is guaranteed. */
export const PITY = { rare: 10, epic: 40, mythic: 80 } as const;
export type PityKey = keyof typeof PITY;
export const PITY_KEYS: readonly PityKey[] = ['mythic', 'epic', 'rare'];
/** How often a hit of a rarity lands on the crab the player wished for. */
export const WISH_SHARE = 0.5;

export const SHARDS: Record<Rarity, number> = { common: 5, rare: 10, epic: 20, mythic: 40 };
export const DUPLICATE_PEARLS = 10;
export const MAX_STARS = 5;
/** Shards for two, three, four and five stars. */
export const STAR_COST: Record<Rarity, readonly [number, number, number, number]> = {
  common: [15, 25, 40, 60], rare: [20, 30, 40, 60], epic: [20, 40, 60, 80], mythic: [40, 40, 80, 80],
};
/** Two and four stars each add this much; support crabs gain reach instead, income crabs gain coins. */
export const STAR_GAIN = { damage: 0.06, range: 5, income: 0.06 } as const;
/** Leftover shards of a five-star crab turn into universal ones at this rate. */
export const WILD_RATE = 2;

/** Cosmetic shell colours, bought with pearls. They never change a stat. */
export const SKINS = [
  { id: 'pearl', name: 'Ngọc Trai', cost: 300, tint: '#f3d9e6', strength: 0.55 },
  { id: 'lagoon', name: 'Đầm Phá', cost: 600, tint: '#2fb7a4', strength: 0.6 },
] as const;
export type SkinId = (typeof SKINS)[number]['id'];
