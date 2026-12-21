import type { FighterId } from './types';

export type AssetKind = 'unit' | 'enemy' | 'base' | 'scene' | 'icon' | 'fx';
export interface AssetEntry {
  path: string;
  kind: AssetKind;
  width: number;
  height: number;
  pivot: [number, number];
  facing?: 'left' | 'right';
}

const sprite = (path: string, kind: 'unit' | 'enemy'): AssetEntry => ({
  path, kind, width: 512, height: 512, pivot: [0.5, 420 / 512], facing: kind === 'unit' ? 'right' : 'left',
});
const base = (path: string, facing: 'left' | 'right'): AssetEntry => ({
  path, kind: 'base', width: 768, height: 768, pivot: [0.5, 640 / 768], facing,
});
const scene = (path: string): AssetEntry => ({ path, kind: 'scene', width: 1600, height: 900, pivot: [0.5, 650 / 900] });
const icon = (path: string): AssetEntry => ({ path, kind: 'icon', width: 256, height: 256, pivot: [0.5, 0.5] });
const fx = (path: string): AssetEntry => ({ path, kind: 'fx', width: 512, height: 512, pivot: [0.5, 0.5] });

const UNITS = ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_eclipse', 'crab_frost', 'crab_sand', 'crab_storm'] as const;
const FOES = ['foe_runner', 'foe_shooter', 'foe_brute', 'foe_breaker', 'boss_reef_warden', 'boss_twin_claw', 'boss_twin_eye'] as const;
/** P2 poses are optional. They share the canvas, pivot and facing of the idle sprite. */
export const POSES = ['run', 'attack'] as const;
export type PoseFile = (typeof POSES)[number];
export const poseKey = (id: FighterId, pose: PoseFile): string => `${id}_${pose}`;

/** The art contract: every ID this build understands and where its file belongs under public/assets. */
export const ASSET_CONTRACT: Record<string, AssetEntry> = {
  ...Object.fromEntries(UNITS.flatMap((id) => [
    [id, sprite(`units/${id}.png`, 'unit')],
    ...POSES.map((p) => [poseKey(id, p), sprite(`units/poses/${id}_${p}.png`, 'unit')]),
    [`icon_${id}`, icon(`icons/${id}.png`)],
  ])),
  ...Object.fromEntries(FOES.flatMap((id) => [
    [id, sprite(`enemies/${id}.png`, 'enemy')],
    ...POSES.map((p) => [poseKey(id, p), sprite(`enemies/poses/${id}_${p}.png`, 'enemy')]),
  ])),
  base_ally: base('bases/base_ally.png', 'right'),
  base_enemy: base('bases/base_enemy.png', 'left'),
  arena_reef: scene('scenes/arena_reef.png'),
  arena_ruins: scene('scenes/arena_ruins.png'),
  lobby_cove: scene('scenes/lobby_cove.png'),
  ticket: icon('icons/ticket.png'),
  pearl: icon('icons/pearl.png'),
  skill_eclipse: icon('icons/skill_eclipse.png'),
  hit_spark: fx('fx/hit_spark.png'),
  shield_ring: fx('fx/shield_ring.png'),
  void_ring: fx('fx/void_ring.png'),
};
