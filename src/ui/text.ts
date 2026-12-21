import { LEVEL_UNLOCK, PLACE } from '../data/rules';
import type { FoeId, LevelStats, Role, TargetMode, UnitId, WaveMod, WavePlan } from '../data/types';
import { UNITS } from '../data/units';
import type { Issue } from '../sim/battle';

export const num = (v: number): string => Math.floor(v).toLocaleString('vi-VN');
export const dec = (v: number): string => (v >= 100 ? num(Math.round(v)) : v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }));
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (v: number): string => `${Math.round(v * 100)}%`;

const ISSUES: Record<Issue, string> = {
  over: 'Trận đã kết thúc', squad: 'Cua này không có trong đội', bounds: 'Ra ngoài bãi rồi', path: 'Không đặt lên đường đi', end: 'Quá gần cửa vào hoặc tổ', prop: 'Vướng đá',
  overlap: 'Sát cua khác quá', cap: 'Đã đủ số cua trên sân', copies: 'Đã đủ số bản của cua này', cash: 'Chưa đủ Xu Cát', missing: 'Không tìm thấy cua', max: 'Đã cấp tối đa',
  locked: 'Cấp này chưa mở', branch: 'Cần chọn nhánh', horn_off: 'Còi Sóng chưa mở', horn_wait: 'Còi chưa hồi xong', horn_used: 'Hết lượt còi trong trận này', horn_path: 'Chạm gần đường đi',
  horn_empty: 'Chưa có địch trong vùng sóng', no_wave: 'Hết đợt rồi', spawning: 'Đợt này còn đang ra quân', two_waves: 'Tối đa 2 đợt cùng lúc',
};
export const issueText = (i: Issue): string => ISSUES[i];
export const lockText = (level: number): string => `Cấp ${level} mở từ màn ${LEVEL_UNLOCK[level] ?? 1}`;
export const copyText = (u: UnitId): string => `Tối đa ${UNITS[u].maxCopies}/sân`;
export const CAP_TEXT = `Tối đa ${PLACE.maxTowers} cua`;

export const TARGET_TEXT: Record<TargetMode, { name: string; hint: string }> = {
  first: { name: 'Đầu đàn', hint: 'Con gần tổ nhất theo đường đi' },
  strong: { name: 'Trâu nhất', hint: 'Con còn nhiều máu nhất' },
  last: { name: 'Cuối đàn', hint: 'Con xa tổ nhất' },
  close: { name: 'Gần nhất', hint: 'Con sát cua nhất' },
};

const KIND: Record<LevelStats['kind'], string> = { claw: 'Đánh gần', cone: 'Quét hình quạt', shell: 'Đạn pháo, có thể trượt', bolt: 'Đạn đuổi', pierce: 'Đạn xuyên thẳng', chain: 'Sét nhảy' };
/** What an attack does, in the player's words. No number here hides a condition. */
export function effectTags(s: LevelStats): string[] {
  const out = [KIND[s.kind]];
  if (s.maxTargets > 1) out.push(`${s.maxTargets} mục tiêu${s.secondary < 1 ? `, phụ ${pct(s.secondary)}` : ''}`);
  if (s.radius) out.push(`Vùng nổ ${s.radius}`);
  if (s.pen) out.push(`Xuyên ${Math.round(s.pen * 100)} điểm giáp`);
  if (s.armorBreak) out.push(`Phá ${Math.round(s.armorBreak.pts * 100)} điểm giáp ${s.armorBreak.dur} giây`);
  if (s.slow) out.push(`Chậm ${pct(s.slow.pct)} ${dec(s.slow.dur)} giây`);
  if (s.dot) out.push(`Axit ${dec(s.dot.dps)}/giây, ${s.dot.dur} giây`);
  if (s.vsSlowed) out.push(`+${pct(s.vsSlowed)} lên địch đang chậm`);
  if (s.nth) out.push(`Phát thứ ${s.nth.every}: +${pct(s.nth.bonus)}`);
  if (s.hops) out.push(`Bay tiếp sang ${s.hops} con`);
  if (s.ramp) out.push(`Cùng mục tiêu: +${pct(s.ramp.step)} mỗi đòn, tối đa ${pct(s.ramp.cap)}`);
  return out;
}

/** Foes of a wave in order of appearance, with counts. */
export function waveFoes(w: WavePlan): { foe: FoeId; count: number }[] {
  const m = new Map<FoeId, number>();
  for (const s of w.spawns) m.set(s.foe, (m.get(s.foe) ?? 0) + 1);
  return [...m].map(([foe, count]) => ({ foe, count }));
}
export const formLabel = (key: string): string => {
  if (key === 'horn') return 'Còi Sóng';
  const m = /^(crab_\w+?)_(base|a|b)$/.exec(key);
  if (!m) return key;
  const u = UNITS[m[1] as UnitId];
  return m[2] === 'base' ? u.name : `${u.name}: ${u.branches[m[2] as 'a' | 'b'].name}`;
};

/** 'Đợt 3, 6, 9' style list of where each twist waits. */
export function modList(waves: readonly WavePlan[]): { mod: WaveMod; waves: number[] }[] {
  const m = new Map<WaveMod, number[]>();
  waves.forEach((w, i) => { for (const x of w.mods) m.set(x, [...(m.get(x) ?? []), i + 1]); });
  return [...m].map(([mod, at]) => ({ mod, waves: at }));
}
export const ROLE_NAME: Record<Role, string> = { single: 'Đánh đơn', area: 'Đánh vùng', control: 'Khống chế', support: 'Hỗ trợ', income: 'Kinh tế' };
