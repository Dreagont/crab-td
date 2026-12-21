import type { FighterId } from './types';

/** How a fighter looks. Nothing here is read by the simulation. */
export interface Look {
  /** Multiplier on the arena's base sprite size. */
  size: number;
  /** Main effect colour, and a light companion taken from the same sprite. */
  color: string;
  light: string;
  shot?: 'shell' | 'hex' | 'ice' | 'bolt' | 'ink' | 'eye';
  /** Muzzle position as a share of sprite size, from the feet, forward and up. */
  muzzle?: [number, number];
}

export const LOOK: Record<FighterId, Look> = {
  crab_brawler: { size: 0.92, color: '#ff7a3d', light: '#ffe0a8' },
  crab_guard: { size: 1.02, color: '#3fd9c4', light: '#d6fff5' },
  crab_artillery: { size: 1.0, color: '#4aa8ff', light: '#d4efff', shot: 'shell', muzzle: [0.4, 0.46] },
  crab_hexer: { size: 0.92, color: '#b45cff', light: '#f0c9ff', shot: 'hex', muzzle: [0.34, 0.3] },
  crab_frost: { size: 0.98, color: '#7fdcff', light: '#f0fcff', shot: 'ice', muzzle: [0.34, 0.28] },
  crab_sand: { size: 0.98, color: '#ffb03a', light: '#fff0bd' },
  crab_storm: { size: 1.06, color: '#7a6bff', light: '#d9f2ff', shot: 'bolt', muzzle: [0.1, 0.6] },
  crab_eclipse: { size: 1.5, color: '#a04dff', light: '#ffd36b' },
  foe_runner: { size: 0.84, color: '#e0583a', light: '#ffc79a' },
  foe_shooter: { size: 0.98, color: '#ff8a3a', light: '#ffe08a', shot: 'ink', muzzle: [0.42, 0.32] },
  foe_brute: { size: 1.16, color: '#b9bccb', light: '#ffe2b8' },
  foe_breaker: { size: 1.0, color: '#c9c43e', light: '#f7ffae' },
  boss_reef_warden: { size: 1.62, color: '#ff5a45', light: '#ffc49a' },
  boss_twin_claw: { size: 1.5, color: '#ff8a3c', light: '#ffd9a8' },
  boss_twin_eye: { size: 1.56, color: '#ff4fa0', light: '#ffd0ee', shot: 'eye', muzzle: [0.04, 0.42] },
};
