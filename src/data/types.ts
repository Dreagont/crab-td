export const UNIT_IDS = [
  'crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_spitter', 'crab_miner', 'crab_drummer', 'crab_netter',
  'crab_frost', 'crab_sand', 'crab_jeweler', 'crab_boomer', 'crab_lava', 'crab_hunter', 'crab_coral', 'crab_bubble', 'crab_urchin',
  'crab_storm', 'crab_mirror', 'crab_brood', 'crab_whirl', 'crab_prism', 'crab_hourglass', 'crab_ronin',
  'crab_eclipse', 'crab_beacon', 'crab_leviathan', 'crab_abyss',
] as const;
export type UnitId = (typeof UNIT_IDS)[number];
export const ENEMY_IDS = [
  'foe_scout', 'foe_swarm', 'foe_runner', 'foe_shellback', 'foe_carrier', 'foe_medic', 'foe_regenerator', 'foe_splitter', 'foe_warder', 'foe_elite',
  'foe_glider', 'foe_burrower', 'foe_shielder', 'foe_inker', 'foe_sponge', 'foe_thief', 'foe_leaper', 'foe_ghost', 'foe_totem', 'foe_frostling',
  'foe_magma', 'foe_hive', 'foe_phalanx', 'foe_twin', 'foe_roller', 'foe_necro', 'foe_anchor', 'foe_parasite', 'foe_rusher', 'foe_colossus',
] as const;
export type EnemyId = (typeof ENEMY_IDS)[number];
export const BOSS_IDS = ['boss_reef_warden', 'boss_dune_crusher', 'boss_frost_matron', 'boss_abyss_regent', 'boss_root_mother', 'boss_ghost_captain', 'boss_magma_titan', 'boss_storm_king'] as const;
export type BossId = (typeof BOSS_IDS)[number];
export type FoeId = EnemyId | BossId;

export type Branch = 'a' | 'b';
export type FormKey = 'base' | Branch;
export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';
export const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic'];
/** What a crab is for, used by the squad filter, the pre-battle warnings and the missions. */
export type Role = 'single' | 'area' | 'control' | 'support' | 'income';
export const ROLES: readonly Role[] = ['single', 'area', 'control', 'support', 'income'];
export const BIOMES = ['reef', 'dunes', 'frost', 'abyss', 'mangrove', 'wreck', 'volcano', 'storm'] as const;
export type Biome = (typeof BIOMES)[number];
/** Where the wind blows to. */
export type Wind = 'e' | 'w' | 'n' | 's';
export type TargetMode = 'first' | 'strong' | 'last' | 'close';
export const TARGET_MODES: readonly TargetMode[] = ['first', 'strong', 'last', 'close'];
export type Point = readonly [number, number];
/** Star level of a crab, 1 to 5. */
export type Stars = 1 | 2 | 3 | 4 | 5;

/**
 * claw    one target, instant impact
 * cone    everything in an arc toward the target, instant impact
 * shell   lobbed at a locked point, lands after a delay, may miss
 * bolt    homing projectile, optional splash
 * pierce  straight projectile that passes through a limited number of targets
 * chain   instant lightning, jumps between targets
 * nova       everything around the crab at once
 * boomerang  flies out in a line and back, hitting on both legs
 * sweep      a blade or beam that keeps turning around the crab and hits what it passes
 * pool       lobbed onto the road, burns there for a while; `damage` is per second
 * trap       laid on the road, goes off when something steps on it
 * echo       fights with the stats of the crabs next to it; its own row is only used when there is nobody to copy
 * brood      sends out crabs of its own that stand on the road; `damage` is per second of each of them
 * whirl      a pool of water that opens under the target at once and drags everyone in it
 * beam       a steady ray that grows stronger the longer it stays on one foe; `damage` is per second at the start
 * dash       cuts through everyone in a line and is back at once
 * charge     gathers strength while it waits, then spends all of it on one foe; `damage` is per second gathered
 * tide       a wave that runs the whole road from the nest to the entry
 * breath     a cone held for a few seconds; `damage` is per second, split between everyone in it
 * none       never attacks
 */
export type AttackKind = 'claw' | 'cone' | 'shell' | 'bolt' | 'pierce' | 'chain' | 'nova' | 'boomerang' | 'sweep' | 'pool' | 'trap' | 'echo' | 'brood' | 'whirl' | 'beam' | 'dash' | 'charge' | 'tide' | 'breath' | 'none';
/** Attacks that work on the ground and pass under anything that flies. */
export const GROUND_KINDS: readonly AttackKind[] = ['claw', 'shell', 'pool', 'trap', 'brood'];

/** What a support lends to the crabs around it. `whole` is extra damage while the nest is untouched. */
export interface Aura { haste?: number; damage?: number; range?: number; steady?: number; calm?: boolean; whole?: number }

export interface LevelStats {
  kind: AttackKind;
  damage: number;
  /** Seconds between attacks. */
  period: number;
  range: number;
  /** Seconds from acquiring a target to launch or impact. */
  windup: number;
  maxTargets: number;
  /** Share of damage dealt to every target after the first. */
  secondary: number;
  cone?: number;
  radius?: number;
  bounce?: number;
  /** World units per second, for bolt and pierce. */
  speed?: number;
  /** Extra foes a single-target bolt carries on to after its first hit. */
  hops?: number;
  /** Armor points ignored by this hit, as a fraction (0.35 = 35 points). */
  pen?: number;
  slow?: { pct: number; dur: number };
  armorBreak?: { pts: number; dur: number };
  dot?: { dps: number; dur: number };
  vsSlowed?: number;
  nth?: { every: number; bonus: number };
  ramp?: { step: number; cap: number };
  /** Separate targets picked by one attack; every one after the first takes `secondary`. */
  volley?: number;
  /** Damage split evenly between everyone hit, instead of dealt to each. */
  shared?: boolean;
  /** Extra damage on a boomerang's way home. */
  back?: number;
  /** Blades or beams of a sweep, or boomerangs thrown at once. */
  arms?: number;
  /** A single hard blow, the kind that breaks ice. */
  heavy?: boolean;
  cold?: boolean;
  /** Seconds of being wet. */
  wet?: number;
  burn?: { dps: number; dur: number };
  push?: number;
  /** Seconds held in place. */
  root?: number;
  thorn?: { dps: number; dur: number };
  mark?: { pct: number; dur: number };
  /** Finishes ordinary foes below this share of health; bosses below 30% take the extra damage instead. */
  execute?: { at: number; boss: number };
  bubble?: { dur: number; pct: number; cap: number; bossPct: number; bossCap: number };
  pool?: { radius: number; dur: number; max: number };
  trap?: { count: number; max: number };
  /** Shows foes that hide underground. */
  reveal?: boolean;
  aura?: Aura;
  /** Works wherever the target is. `range` then only counts for the supports around the crab. */
  everywhere?: boolean;
  /** Rays at once, how much stronger each gets, after how many seconds, and seconds lost on every new target. */
  beam?: { arms: number; to: number; over: number; aim?: number };
  /** Share of the copied crab's strength, how many it copies, and whether slows, burns and the like come along. */
  echo?: { share: number; count: number; effects: boolean };
  /** The crabs it sends out: health, how many at once, and how many foes each one stops. A big one only comes back `period` seconds after it fell. */
  minion?: { hp: number; max: number; block: number; big?: boolean };
  /** Most seconds of strength it can gather. */
  charge?: number;
  /** Seconds a breath lasts. */
  breath?: number;
  /** Held under water: damage per second to those caught. */
  crush?: { dps: number; dur: number };
  /** Every so often: extra attack speed for the crabs around it, or a freeze for the ordinary foes around it. */
  surge?: { haste: number; dur: number; every: number };
  stasis?: { dur: number; every: number };
  /** Every so often swallows one ordinary foe that has less health left than this. */
  devour?: { every: number; below: number };
  hole?: { every: number; dur: number; radius: number; dps: number };
  /** Kills in one dash that give back a share of the wait. */
  refund?: { kills: number; share: number };
  /** Puts out skills that disturb crabs. */
  quell?: boolean;
  /** Coins for every wave cleared, share off the upgrades around it, nest repairs per battle. */
  income?: number;
  discount?: number;
  mend?: number;
}

export interface UnitDef {
  id: UnitId;
  name: string;
  rarity: Rarity;
  roles: readonly Role[];
  role: string;
  blurb: string;
  costs: readonly [number, number, number, number, number, number];
  maxCopies: number;
  branches: Record<Branch, { name: string; role: string; blurb: string }>;
  /** Six fully expanded rows per branch. Rows 0-2 are the shared base form. */
  levels: Record<Branch, readonly LevelStats[]>;
}

/** Kinds of effect a foe may simply not feel. */
export type Immunity = 'slow' | 'freeze' | 'root' | 'push' | 'acid' | 'fire';
export interface EnemyDef {
  id: EnemyId;
  code: string;
  name: string;
  hp: number;
  speed: number;
  armor: number;
  leak: number;
  /** Goes straight from its entry to the nest, above everything that works on the ground. */
  fly?: boolean;
  /** Direct hits it shrugs off completely. */
  plates?: number;
  immune?: readonly Immunity[];
  /** Share of area damage that reaches it. */
  soft?: number;
  intro: string;
  counter: string;
}

export interface AddGroup { foe: EnemyId; count: number; spacing: number; entry?: number }
export interface BossPhase {
  at: number;
  /**
   * armor/summon/jam/ward/enrage speak for themselves; sprout: a root that heals the boss until it is cut (`amount` its health);
   * call: weakened foes (`amount` their health) out of the last gate; hurl: a rock where most crabs stand; soar: over the road
   * for `amount` of its length; bolt: lightning on the dearest crabs.
   */
  kind: 'armor' | 'summon' | 'jam' | 'ward' | 'enrage' | 'sprout' | 'call' | 'hurl' | 'soar' | 'bolt';
  telegraph: number;
  dur: number;
  amount: number;
  radius?: number;
  maxTargets?: number;
  group?: AddGroup;
  label: string;
}
export interface BossDef {
  id: BossId;
  name: string;
  hp: number;
  speed: number;
  armor: number;
  leak: number;
  opening: AddGroup[];
  adds: { at: number; groups: AddGroup[] }[];
  phases: BossPhase[];
  fly?: boolean;
  intro: string;
  counter: string;
}

export interface PropDef { id: string; x: number; y: number; r: number; scale: number; flip: boolean; blocks: boolean }
export interface MapDef {
  id: string;
  name: string;
  biome: Biome;
  routes: Point[][];
  props: PropDef[];
  /** For each route, the corners after which the road goes on behind a gate instead of on foot. */
  gates?: number[][];
  /** The roads while the water is up, where it changes them. */
  high?: Point[][];
  /** `flow` says wave by wave, over and over, whether the water is low (l) or high (h). `mud` floods: x, y, radius. */
  tide?: { flow: string; mud: (readonly [number, number, number])[] };
  vents?: Point[];
  pads?: Point[];
  /** Where the wind blows to, wave by wave, over and over. */
  wind?: string;
}

export interface StageDef {
  id: number;
  mapId: string;
  cash: number;
  incomeBase: number;
  nestHp: number;
  stageHp: number;
  waves: string[];
  tickets: number;
  goal: string;
  unlock: string;
}

export type Mode = 'campaign' | 'challenge' | 'endless' | 'sandbox';
export type Difficulty = 'normal' | 'hard' | 'nightmare';
export const DIFFICULTIES: readonly Difficulty[] = ['normal', 'hard', 'nightmare'];

/** Twists a wave can carry on the two harder difficulties. They never touch a boss. */
export const WAVE_MODS = ['shell', 'rage', 'horde', 'elite', 'slick', 'regen', 'stone', 'night', 'tight', 'flock'] as const;
export type WaveMod = (typeof WAVE_MODS)[number];

export interface SpawnEvent { t: number; foe: FoeId; entry: number; hp: number; index: number; big?: boolean }
export interface WavePlan { token: string; tier: number; spawns: SpawnEvent[]; income: number; boss: BossId | null; bossHp: number; mods: WaveMod[]; /** The water and the wind this wave walks in, on maps that have them. */ tide?: 'low' | 'high'; wind?: Wind }

/** Everything a battle needs; a battle never looks at the save file. */
export interface BattleConfig {
  runId: string;
  mode: Mode;
  difficulty: Difficulty;
  /** Stage number, challenge number, or 0. */
  ref: number;
  title: string;
  mapId: string;
  seed: number;
  cash: number;
  nestHp: number;
  waves: WavePlan[];
  stageHp: number;
  squad: UnitId[];
  /** Star level of each crab brought along; anything missing fights at one star. */
  stars: Partial<Record<UnitId, number>>;
  maxTowers: number;
  maxLevel: number;
  horn: boolean;
  bossAdds: boolean;
  bossAddRounds: number;
  /** Seconds between waves; null waits for the player every time. */
  waveDelay: number | null;
  tutorial: boolean;
  /** Units that join the squad when the given wave index is about to start. */
  grants: { wave: number; unit: UnitId }[];
  /** Features that unlock when the given wave index is about to start. */
  unlocks: { wave: number; feature: 'horn' | 'branch' }[];
}
