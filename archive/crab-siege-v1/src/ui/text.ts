import { BANNER, TUTORIAL_UNIT } from '../data/rules';
import { FIRST_CLEAR, STAGES, STAGE_IDS } from '../data/stages';
import { ALLIES } from '../data/units';
import type { AllyId, EnemyId, StageId } from '../data/types';

/** Where a locked unit comes from, read from the reward and banner tables. */
export function lockReason(id: AllyId): string {
  const stage = STAGE_IDS.find((s) => FIRST_CLEAR[s].units.includes(id));
  if (id === TUTORIAL_UNIT) return 'Nhận từ vé tân thủ sau ải 1';
  const inBanner = BANNER.some((b) => b.id === id);
  if (stage) return `Thưởng khi qua ải ${stage}${inBanner ? ' hoặc Gọi Cua' : ''}`;
  return inBanner ? 'Có trong Gọi Cua' : 'Chưa mở';
}

export function rewardParts(stage: StageId): string[] {
  const r = FIRST_CLEAR[stage];
  return [
    ...r.units.map((u) => ALLIES[u].name),
    ...(r.tutorialTicket ? [`vé tân thủ: chắc chắn ${ALLIES[TUTORIAL_UNIT].name}`] : []),
    ...(r.tickets ? [`${r.tickets} Vé Gọi`] : []),
    ...(r.pearls ? [`${r.pearls} Ngọc San Hô`] : []),
  ];
}

export function stageEnemies(stage: StageId): EnemyId[] {
  const s = STAGES[stage];
  return [...new Set([...s.waves.flatMap((w) => w.units), ...(s.boss?.units ?? [])])];
}

export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
