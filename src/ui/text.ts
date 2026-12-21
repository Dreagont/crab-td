import { DEVOUR, LEVEL_UNLOCK, PLACE } from '../data/rules';
import type { Biome, FoeId, LevelStats, Role, TargetMode, UnitId, WaveMod, WavePlan, Wind } from '../data/types';
import { COMBOS, COMBO_IDS } from '../data/combos';
import { UNITS, areaDps, singleDps } from '../data/units';
import type { BattleStats, Issue } from '../sim/battle';

export const num = (v: number): string => Math.floor(v).toLocaleString('vi-VN');
export const dec = (v: number): string => (v >= 100 ? num(Math.round(v)) : v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }));
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (v: number): string => `${Math.round(v * 100)}%`;

const ISSUES: Record<Issue, string> = {
  over: 'Trận đã kết thúc', squad: 'Cua này không có trong đội', bounds: 'Ra ngoài bãi rồi', path: 'Không đặt lên đường đi', end: 'Quá gần cửa vào hoặc tổ', prop: 'Vướng đá',
  overlap: 'Sát cua khác quá', cap: 'Đã đủ số cua trên sân', copies: 'Đã đủ số bản của cua này', cash: 'Chưa đủ Xu Cát', missing: 'Không tìm thấy cua', max: 'Đã cấp tối đa',
  locked: 'Cấp này chưa mở', branch: 'Cần chọn nhánh', horn_off: 'Còi Sóng chưa mở', horn_wait: 'Còi chưa hồi xong', horn_used: 'Hết lượt còi trong trận này', horn_path: 'Chạm gần đường đi',
  horn_empty: 'Chưa có địch trong vùng sóng', no_wave: 'Hết đợt rồi', spawning: 'Đợt này còn đang ra quân', two_waves: 'Tối đa 2 đợt cùng lúc', tide: 'Nước sắp đổi: đợi sạch đợt này',
};
export const issueText = (i: Issue): string => ISSUES[i];
export const lockText = (level: number): string => `Cấp ${level} mở từ màn ${LEVEL_UNLOCK[level] ?? 1}`;
export const copyText = (u: UnitId): string => `Tối đa ${UNITS[u].maxCopies}/sân`;
export const CAP_TEXT = `Tối đa ${PLACE.maxTowers} cua`;

/** What a region does, told once when the player first walks in. */
export const LAND_TEXT: Partial<Record<Biome, { name: string; art: string; text: string; tip: string }>> = {
  mangrove: { name: 'Thủy triều', art: 'prop_mangrove_root', text: 'Nước lên rồi rút theo từng đợt. Khi nước lên, cua đứng trong vùng bùn đánh chậm 25%, và có màn đường đi cũng đổi.', tip: 'Bảng đợt tới ghi sẵn nước lên hay rút.' },
  wreck: { name: 'Cổng xoáy', art: 'prop_portal_gate', text: 'Địch bước vào cổng này thì ra ở cổng cùng màu. Lửa, độc, làm chậm trên người vẫn còn nguyên.', tip: 'Chia cua giữ cả trước lẫn sau cổng.' },
  volcano: { name: 'Miệng phun', art: 'prop_lava_vent', text: 'Cứ 25 giây mỗi miệng phun nổ một lần, báo trước 3 giây. Địch trong vòng mất 150 máu, cua trong vòng ngừng đánh 2,5 giây.', tip: 'Vòng đứt quanh miệng phun là chỗ sẽ nổ.' },
  storm: { name: 'Gió và bệ cao', art: 'prop_high_pad', text: 'Cua đứng trên bệ cao có tầm xa hơn 20%. Mỗi đợt gió thổi một hướng: địch đi xuôi gió nhanh hơn 15%, đi ngược thì chậm 15%.', tip: 'Mũi tên đỏ trên đường là đoạn gió đẩy, xanh là đoạn gió cản.' },
};
const WIND_TEXT: Record<Wind, { name: string; arrow: string }> = { e: { name: 'Gió sang phải', arrow: '→' }, w: { name: 'Gió sang trái', arrow: '←' }, n: { name: 'Gió lên trên', arrow: '↑' }, s: { name: 'Gió xuống dưới', arrow: '↓' } };
export const windText = (w: Wind): { name: string; arrow: string } => WIND_TEXT[w];
/** The water and the wind of a wave, short enough for the preview row. */
export const weatherTags = (w: Pick<WavePlan, 'tide' | 'wind'>): { short: string; long: string; cls: string }[] => [
  ...(w.tide ? [w.tide === 'high' ? { short: 'Nước lên', long: 'Nước lên: cua trong bùn đánh chậm 25%', cls: 'high' } : { short: 'Nước rút', long: 'Nước rút: bùn khô, cua đánh bình thường', cls: 'low' }] : []),
  ...(w.wind ? [{ short: `Gió ${WIND_TEXT[w.wind].arrow}`, long: `${WIND_TEXT[w.wind].name}: địch xuôi gió nhanh 15%, ngược gió chậm 15%`, cls: 'wind' }] : []),
];

export const TARGET_TEXT: Record<TargetMode, { name: string; hint: string }> = {
  first: { name: 'Đầu đàn', hint: 'Con gần tổ nhất theo đường đi' },
  strong: { name: 'Trâu nhất', hint: 'Con còn nhiều máu nhất' },
  last: { name: 'Cuối đàn', hint: 'Con xa tổ nhất' },
  close: { name: 'Gần nhất', hint: 'Con sát cua nhất' },
};

const KIND: Record<LevelStats['kind'], string> = {
  claw: 'Đánh gần', cone: 'Quét hình quạt', shell: 'Đạn pháo, có thể trượt', bolt: 'Đạn đuổi', pierce: 'Đạn xuyên thẳng', chain: 'Sét nhảy',
  nova: 'Đánh mọi hướng', boomerang: 'Càng bay đi rồi về', sweep: 'Càng bay vòng quanh', pool: 'Vũng lửa trên đường', trap: 'Mìn trên đường',
  echo: 'Chép đòn cua khác', brood: 'Thả cua con ra đường', whirl: 'Xoáy nước dưới chân địch', beam: 'Tia bám một con', dash: 'Lướt chém đường thẳng', charge: 'Tích lực, chém một nhát',
  tide: 'Sóng quét ngược cả đường', breath: 'Thở hình quạt liên tục', none: 'Không đánh',
};
/** What an attack does, in the player's words. No number here hides a condition. */
export function effectTags(s: LevelStats): string[] {
  const out = [s.kind === 'sweep' && s.everywhere ? 'Chùm sáng quay khắp bản đồ' : KIND[s.kind]];
  if (s.echo) { out.push(`Chép ${s.echo.count > 1 ? `${s.echo.count} loại cua` : '1 cua'} trong tầm, mạnh ${pct(s.echo.share)}`, s.echo.effects ? 'Chép cả hiệu ứng' : 'Chỉ chép sát thương'); return out; }
  if (s.minion) out.push(`${s.minion.max > 1 ? `Tối đa ${s.minion.max} con, mỗi con` : 'Một con'} ${num(s.minion.hp)} máu, chặn ${s.minion.block} địch, đánh ${dec(s.damage)}/giây`, s.minion.big ? `Gục thì ${dec(s.period)} giây sau trở lại` : `${dec(s.period)} giây ra một con`, 'Không chặn được trùm và địch bay');
  if (s.beam && s.beam.to > 1) out.push(`Mạnh dần tới gấp ${dec(s.beam.to)} sau ${s.beam.over} giây bám`);
  if (s.beam?.aim) out.push('Luôn nhắm con nhiều máu nhất', `Đổi mục tiêu mất ${s.beam.aim} giây`);
  if (s.charge) out.push(`Mỗi giây tích ${dec(s.damage)} sát thương, tối đa ${s.charge} giây`);
  if (s.breath) out.push(`Thở ${s.breath} giây, nghỉ ${dec(s.period)} giây`);
  if (s.surge) out.push(`Cứ ${s.surge.every} giây: cua trong tầm nhanh +${pct(s.surge.haste)} trong ${s.surge.dur} giây`);
  if (s.stasis) out.push(`Cứ ${s.stasis.every} giây: đóng băng địch thường trong tầm ${dec(s.stasis.dur)} giây`);
  if (s.devour) out.push(`Cứ ${s.devour.every} giây nuốt 1 địch thường dưới ${num(s.devour.below)} máu`, `Mỗi lần nuốt +${pct(DEVOUR.bonus)} sát thương, tối đa ${pct(DEVOUR.bonus * DEVOUR.max)}`);
  if (s.hole) out.push(`Cứ ${s.hole.every} giây mở hố ${s.hole.dur} giây, vùng ${s.hole.radius}, ${dec(s.hole.dps)}/giây`);
  if (s.volley) out.push(`${s.volley} mục tiêu một lượt${s.secondary < 1 ? `, phụ ${pct(s.secondary)}` : ''}`);
  if (s.shared) out.push(`Chia đều cho tối đa ${s.maxTargets} con`);
  else if (s.maxTargets >= 99) out.push(s.kind === 'pool' ? 'Trúng mọi con đứng trong vũng' : 'Trúng mọi con nó chạm');
  else if (s.maxTargets > 1) out.push(`${s.maxTargets} mục tiêu${s.kind === 'boomerang' ? ' mỗi lượt' : ''}${s.secondary < 1 ? `, phụ ${pct(s.secondary)}` : ''}`);
  if (s.arms && s.arms > 1) out.push(s.everywhere ? `${s.arms} chùm` : `${s.arms} càng`);
  if (s.trap) out.push(`${s.trap.count} mìn mỗi ${dec(s.period)} giây, tối đa ${s.trap.max}`);
  if (s.pool) out.push(`Vũng ${s.pool.radius}, cháy ${dec(s.pool.dur)} giây, tối đa ${s.pool.max}`);
  else if (s.radius) out.push(`Vùng nổ ${s.radius}`);
  if (s.back) out.push(`Lượt về +${pct(s.back)}`);
  if (s.income) out.push(`+${s.income} xu mỗi đợt sạch`);
  if (s.discount) out.push(`Cua trong tầm nâng cấp rẻ hơn ${pct(s.discount)}`);
  if (s.aura) out.push(...auraTags(s.aura));
  if (s.mend) out.push(`Đợt không lọt con nào: tổ +1 máu, tối đa ${s.mend} mỗi trận`);
  if (s.pen) out.push(`Xuyên ${Math.round(s.pen * 100)} điểm giáp`);
  if (s.armorBreak) out.push(`Phá ${Math.round(s.armorBreak.pts * 100)} điểm giáp ${s.armorBreak.dur} giây`);
  if (s.slow) out.push(`Chậm ${pct(s.slow.pct)} ${dec(s.slow.dur)} giây`);
  if (s.dot) out.push(`Axit ${dec(s.dot.dps)}/giây, ${s.dot.dur} giây`);
  if (s.burn) out.push(`Cháy ${dec(s.burn.dps)}/giây, ${s.burn.dur} giây`);
  if (s.thorn) out.push(`Gai ${dec(s.thorn.dps)}/giây, ${s.thorn.dur} giây`);
  if (s.crush) out.push(`Nghiền ${dec(s.crush.dps)}/giây, ${s.crush.dur} giây`);
  if (s.refund) out.push(`Hạ ${s.refund.kills} con một lượt: hồi ${pct(s.refund.share)} chiêu`);
  if (s.quell) out.push('Dập tắt chiêu gây nhiễu');
  if (s.wet) out.push(`Ướt ${s.wet} giây`);
  if (s.root) out.push(`Trói ${dec(s.root)} giây`);
  if (s.push) out.push(`Đẩy lùi ${s.push}`);
  if (s.mark) out.push(`Đánh dấu: chịu thêm ${pct(s.mark.pct)} trong ${s.mark.dur} giây`);
  if (s.execute) out.push(`Giết ngay địch thường dưới ${pct(s.execute.at)} máu`, `Trùm dưới 30% máu: +${pct(s.execute.boss)}`);
  if (s.bubble) out.push(`Bọt vỡ lấy ${pct(s.bubble.pct)} máu, tối đa ${num(s.bubble.cap)}`, s.bubble.bossPct ? `Trùm mất ${pct(s.bubble.bossPct)}, tối đa ${s.bubble.bossCap}` : 'Trùm chỉ bị chậm');
  if (s.reveal) out.push('Thấy địch chui cát');
  if (s.vsSlowed) out.push(`+${pct(s.vsSlowed)} lên địch đang chậm`);
  if (s.nth) out.push(`Phát thứ ${s.nth.every}: +${pct(s.nth.bonus)}`);
  if (s.hops) out.push(`Bay tiếp sang ${s.hops} con`);
  if (s.ramp) out.push(`Cùng mục tiêu: +${pct(s.ramp.step)} mỗi đòn, tối đa ${pct(s.ramp.cap)}`);
  return out;
}

function auraTags(a: NonNullable<LevelStats['aura']>): string[] {
  const out: string[] = [];
  if (a.haste) out.push(`Cua trong tầm đánh nhanh +${pct(a.haste)}`);
  if (a.damage) out.push(`Cua trong tầm đánh đau +${pct(a.damage)}`);
  if (a.range) out.push(`Cua trong tầm đánh xa +${pct(a.range)}`);
  if (a.calm) out.push('Cua trong tầm miễn bị phá nhịp');
  else if (a.steady) out.push('Cua trong tầm chỉ bị phá nhịp nửa thời gian');
  if (a.whole) out.push(`Tổ còn đủ máu: cua trong tầm +${pct(a.whole)} sát thương`);
  return out;
}

/** The numbers worth comparing before paying. A crab whose job is not damage shows its job instead of a low number. */
export function headline(unit: UnitId, s: LevelStats): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [], put = (label: string, value: string) => { out.push({ label, value }); }, roles = UNITS[unit].roles, a = s.aura;
  if (s.echo) { put('Mạnh bằng', pct(s.echo.share)); put('Chép', s.echo.count > 1 ? `${s.echo.count} loại` : '1 con'); put('Tầm chép', String(s.range)); return out; }
  if (s.minion) { put('Chặn', `${s.minion.block * s.minion.max} địch`); put(s.minion.max > 1 ? 'Máu mỗi con' : 'Máu', num(s.minion.hp)); }
  if (s.surge) put('Tua nhanh', `+${pct(s.surge.haste)}, ${s.surge.dur} giây`);
  if (s.stasis) put('Đóng băng', `${dec(s.stasis.dur)} giây`);
  if (s.push && s.kind === 'whirl') put('Kéo lùi', String(s.push));
  if (s.devour) put('Nuốt dưới', `${num(s.devour.below)} máu`);
  if (s.hole) put('Hố đen', `${dec(s.hole.dps)}/giây`);
  if (s.income) put('Mỗi đợt', `+${s.income} xu`);
  if (s.discount) put('Nâng cấp rẻ hơn', pct(s.discount));
  if (a?.haste) put('Tốc đánh cho đội', `+${pct(a.haste)}`);
  if (a?.damage) put('Sát thương cho đội', `+${pct(a.damage)}`);
  if (a?.range) put('Tầm cho đội', `+${pct(a.range)}`);
  if (a?.steady) put('Phá nhịp', 'chịu nửa');
  if (s.mend) put('Vá tổ', `${s.mend} máu/trận`);
  if (s.root) put('Trói', `${dec(s.root)} giây`);
  if (s.bubble) put('Bọt vỡ', `${pct(s.bubble.pct)}, trần ${num(s.bubble.cap)}`);
  if (s.mark) put('Đánh dấu', `+${pct(s.mark.pct)}`);
  if (s.slow && roles[0] === 'control') put('Làm chậm', pct(s.slow.pct));
  if (s.armorBreak && roles[0] === 'control') put('Phá giáp', `${Math.round(s.armorBreak.pts * 100)} điểm`);
  const one = singleDps(s), many = areaDps(s), n = s.volley ?? s.maxTargets;
  if (one > 0 && !s.bubble && (roles.includes('single') || roles.includes('area'))) {
    put('1 mục tiêu', `${dec(one)}/giây`);
    if (n > 1 && many > one) put(n >= 99 ? 'Đủ 8 con' : `Đủ ${n} con`, `${dec(many)}/giây`);
  }
  put('Tầm', s.everywhere ? 'Cả bản đồ' : String(s.range));
  return out;
}
/** Can this crab pick its victims? Blades that circle, mines and earners do not. */
export const picksTargets = (s: LevelStats): boolean => !['none', 'sweep', 'trap', 'nova', 'brood', 'tide'].includes(s.kind) && !s.everywhere;
/** 'Dẫn Điện ×4, Vỡ Băng ×2', most frequent first. */
export const comboLine = (s: BattleStats): string => COMBO_IDS.filter((id) => s.combos[id]).sort((x, y) => s.combos[y]! - s.combos[x]!).map((id) => `${COMBOS[id].name} ×${s.combos[id]}`).join(', ');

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
