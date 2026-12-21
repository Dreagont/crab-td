export type AllyId =
  | 'crab_brawler' | 'crab_guard' | 'crab_artillery' | 'crab_hexer'
  | 'crab_frost' | 'crab_sand' | 'crab_storm' | 'crab_eclipse';
export type EnemyId =
  | 'foe_runner' | 'foe_shooter' | 'foe_brute' | 'foe_breaker'
  | 'boss_reef_warden' | 'boss_twin_claw' | 'boss_twin_eye';
export type FighterId = AllyId | EnemyId;
export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';
export type StageId = 1 | 2 | 3 | 4 | 5;

/** Every third attack carries one of these. */
export type ThirdHit =
  | { kind: 'slow'; speedMul: number; duration: number; radius: number }
  | { kind: 'chain'; extraTargets: number; damageMul: number; range: number };

export type BossSkill =
  | { kind: 'sweep'; telegraph: number; cooldown: number; firstDelay: number; reach: number; damage: number }
  | { kind: 'volley'; telegraph: number; cooldown: number; firstDelay: number; reach: number; damage: number; shots: number };

/** All times in seconds, distances in lane X units (the lane is 0..1000). */
export interface FighterDef {
  id: FighterId;
  hp: number;
  damage: number;
  /** Seconds for one full attack cycle: windup + impact + recover. */
  period: number;
  windup: number;
  impactHold: number;
  range: number;
  speed: number;
  /** Extra contact radius of big bodies. */
  body: number;
  attack: 'melee' | 'projectile';
  projectileSpeed?: number;
  /** Intercepts projectiles that cross it, taking this share of their damage. */
  shieldTaken?: number;
  /** Melee blow also hits this many extra bodies standing within `reach` of the target. */
  cleave?: { extraTargets: number; reach: number };
  /** Damage multiplier against shield units. */
  vsShield?: number;
  thirdHit?: ThirdHit;
  dash?: { trigger: number; speedMul: number; cooldown: number };
  boss?: { skill: BossSkill; keepBehind?: { id: EnemyId; distance: number } };
}

export interface AllyDef extends FighterDef {
  id: AllyId;
  name: string;
  short: string;
  role: string;
  rarity: Rarity;
  cost: number;
  cooldown: number;
  blurb: string;
  isHero?: boolean;
}
export interface EnemyDef extends FighterDef {
  id: EnemyId;
  name: string;
}

export type Anchor = 'start' | 'first_spawn';
export interface WaveDef {
  at: number;
  anchor: Anchor;
  units: EnemyId[];
  spacing: number;
}
export interface BossDef {
  at: number;
  baseHpPct: number;
  units: EnemyId[];
  spacing: number;
  adds: { units: EnemyId[]; interval: number; max: number };
  warning: string;
}
export interface StageDef {
  id: StageId;
  name: string;
  lesson: string;
  scene: 'arena_reef' | 'arena_ruins';
  enemyBaseHp: number;
  allyBaseHp: number;
  waves: WaveDef[];
  boss?: BossDef;
  /**
   * Pressure after the scripted waves. A group only comes while at most `maxAlive` enemies
   * are on the field and no boss is, so a losing player is not buried under a snowball.
   */
  reinforce?: { from: number; every: number; maxAlive: number; units: EnemyId[] };
  timeLimit: number | null;
  walletUpgrade: boolean;
  /** Tutorial only: the enemy base keeps 1 HP until every wave has been released. */
  holdBaseUntilWaves?: boolean;
  /** Tutorial only: ally base cannot drop below this until the player's first spawn. */
  allyFloorBeforeFirstSpawn?: number;
  grant?: { at: number; anchor: Anchor; unit: AllyId };
  trialUlti?: { at: number; anchor: Anchor };
}

export interface Reward {
  tickets: number;
  pearls: number;
  units: AllyId[];
  tutorialTicket?: boolean;
}
