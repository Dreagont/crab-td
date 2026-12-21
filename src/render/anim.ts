import type { FoeId, UnitId } from '../data/types';
import type { Foe } from '../sim/battle';

export const FOE_SIZE: Record<FoeId, number> = {
  foe_scout: 52, foe_swarm: 37, foe_runner: 52, foe_shellback: 66, foe_carrier: 64, foe_medic: 62, foe_regenerator: 62, foe_splitter: 60, foe_warder: 66, foe_elite: 76,
  foe_glider: 56, foe_burrower: 60, foe_shielder: 62, foe_inker: 62, foe_sponge: 68, foe_thief: 56, foe_leaper: 56, foe_ghost: 64, foe_totem: 70, foe_frostling: 60,
  foe_magma: 64, foe_hive: 88, foe_phalanx: 56, foe_twin: 56, foe_roller: 62, foe_necro: 70, foe_anchor: 72, foe_parasite: 44, foe_rusher: 60, foe_colossus: 116,
  boss_reef_warden: 132, boss_dune_crusher: 138, boss_frost_matron: 134, boss_abyss_regent: 144,
  boss_root_mother: 142, boss_ghost_captain: 146, boss_magma_titan: 148, boss_storm_king: 158,
};
/** The leading foe of an Elite wave stands out by size alone. */
const BIG = 1.4;
export const foeSize = (f: Pick<Foe, 'type' | 'child' | 'boss' | 'big'>): number => FOE_SIZE[f.type] * (f.child && !f.boss ? 0.82 : 1) * (f.big ? BIG : 1);

/** How each crab carries itself: rest, wind up, strike. Units are world units and radians. */
export interface Anim { bob: number; pace: number; lunge: number; recoil: number; squash: number; hold: number }
export const ANIM: Record<UnitId, Anim> = {
  crab_brawler: { bob: 1.4, pace: 2.6, lunge: 9, recoil: 0, squash: 0.05, hold: 0.16 },
  crab_guard: { bob: 1.1, pace: 1.8, lunge: 7, recoil: 0, squash: 0.06, hold: 0.2 },
  crab_artillery: { bob: 1, pace: 1.5, lunge: 0, recoil: 8, squash: 0.06, hold: 0.22 },
  crab_hexer: { bob: 1.6, pace: 2, lunge: 3, recoil: 2, squash: 0.05, hold: 0.2 },
  crab_spitter: { bob: 1.5, pace: 2.9, lunge: 0, recoil: 3, squash: 0.05, hold: 0.1 },
  crab_miner: { bob: 1.2, pace: 1.7, lunge: 5, recoil: 0, squash: 0.08, hold: 0.24 },
  crab_drummer: { bob: 2.6, pace: 6.2, lunge: 0, recoil: 0, squash: 0.09, hold: 0.14 },
  crab_netter: { bob: 1.3, pace: 1.9, lunge: 6, recoil: 0, squash: 0.06, hold: 0.24 },
  crab_frost: { bob: 1.2, pace: 1.8, lunge: 4, recoil: 2, squash: 0.04, hold: 0.18 },
  crab_sand: { bob: 1.3, pace: 2.8, lunge: 2, recoil: 4, squash: 0.04, hold: 0.12 },
  crab_jeweler: { bob: 1.6, pace: 1.5, lunge: 0, recoil: 0, squash: 0.1, hold: 0.5 },
  crab_boomer: { bob: 1.5, pace: 2.4, lunge: 7, recoil: 0, squash: 0.05, hold: 0.2 },
  crab_lava: { bob: 1.1, pace: 1.4, lunge: 0, recoil: 6, squash: 0.07, hold: 0.24 },
  crab_hunter: { bob: 0.9, pace: 1.6, lunge: 0, recoil: 6, squash: 0.04, hold: 0.2 },
  crab_coral: { bob: 1.4, pace: 1.6, lunge: 3, recoil: 0, squash: 0.05, hold: 0.18 },
  crab_bubble: { bob: 2, pace: 1.8, lunge: 0, recoil: 3, squash: 0.08, hold: 0.26 },
  crab_urchin: { bob: 1, pace: 2, lunge: 0, recoil: 0, squash: 0.11, hold: 0.16 },
  crab_storm: { bob: 1.8, pace: 2.2, lunge: 0, recoil: 5, squash: 0.05, hold: 0.22 },
  crab_mirror: { bob: 1.6, pace: 1.7, lunge: 4, recoil: 0, squash: 0.05, hold: 0.18 },
  crab_brood: { bob: 1.2, pace: 1.3, lunge: 0, recoil: 0, squash: 0.1, hold: 0.36 },
  crab_whirl: { bob: 1.8, pace: 2.1, lunge: 0, recoil: 3, squash: 0.07, hold: 0.3 },
  crab_prism: { bob: 1.4, pace: 1.6, lunge: 0, recoil: 2, squash: 0.03, hold: 0.24 },
  crab_hourglass: { bob: 1.5, pace: 1.5, lunge: 2, recoil: 2, squash: 0.05, hold: 0.18 },
  crab_ronin: { bob: 1.1, pace: 2, lunge: 14, recoil: 0, squash: 0.06, hold: 0.24 },
  crab_eclipse: { bob: 2, pace: 1.4, lunge: 3, recoil: 4, squash: 0.05, hold: 0.28 },
  crab_beacon: { bob: 0.9, pace: 1.2, lunge: 0, recoil: 0, squash: 0.03, hold: 0.24 },
  crab_leviathan: { bob: 1.8, pace: 1.3, lunge: 5, recoil: 0, squash: 0.07, hold: 0.4 },
  crab_abyss: { bob: 2.2, pace: 1.2, lunge: 3, recoil: 4, squash: 0.06, hold: 0.28 },
};
