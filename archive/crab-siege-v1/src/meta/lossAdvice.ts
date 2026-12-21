import { ENEMIES, isAllyId } from '../data/units';
import type { EnemyId } from '../data/types';
import { COMBAT } from '../data/rules';
import type { Battle } from '../sim/battle';

/** One plain sentence on why the battle was lost, and one thing to try next. */
export function explainLoss(b: Battle): { why: string; tip: string } {
  const s = b.stats;
  const spawned = Object.values(s.spawned).reduce((a, n) => a + n, 0);
  const has = (id: string) => b.slots.some((slot) => slot.unit === id);
  const worst = (Object.entries(s.damageTaken) as [EnemyId, number][])
    .filter(([id]) => !isAllyId(id)).sort((a, c) => c[1] - a[1])[0]?.[0];

  if (b.loseReason === 'timeout') {
    if (b.bossActive) return { why: 'Hết giờ khi trùm vẫn còn sống.', tip: 'Để dành Xu Cát thả Pháo sau Khiên lúc trùm ra.' };
    return { why: 'Hết giờ trước khi thành địch sập.', tip: 'Nâng ví sớm hoặc thêm quân bắn xa để đẩy nhanh hơn.' };
  }
  if (spawned <= 3) return { why: 'Bạn thả quá ít cua nên tuyến vỡ sớm.', tip: 'Nút sáng là thả được, đừng đợi.' };
  if (s.cappedTicks > 15 * COMBAT.tickRate) return { why: 'Ví đầy khá lâu mà quân trên sân lại thiếu.', tip: 'Tiêu Xu Cát ngay khi nút sáng.' };
  if ((worst === 'foe_shooter' || worst === 'boss_twin_eye') && !s.spawned.crab_guard) {
    return { why: 'Đạn địch bắn gục quân bạn từ xa.', tip: has('crab_guard') ? 'Thả Cua Khiên ra trước để chặn đạn.' : 'Đem Cua Khiên vào đội để chặn đạn.' };
  }
  if (worst === 'foe_brute' || worst === 'boss_reef_warden' || worst === 'boss_twin_claw') {
    const ranged = (s.spawned.crab_artillery ?? 0) + (s.spawned.crab_hexer ?? 0) + (s.spawned.crab_frost ?? 0) + (s.spawned.crab_storm ?? 0);
    if (ranged < 3) return { why: `${ENEMIES[worst].name} đập một lần trúng cả cụm cận chiến.`, tip: 'Giữ một hai Cua Khiên phía trước, để Pháo bắn từ sau.' };
  }
  if (b.ultiReady) return { why: 'Tuyến vỡ khi ulti vẫn còn đầy.', tip: 'Tung Nhật Thực lúc địch dồn cục trước thành.' };
  return {
    why: worst ? `${ENEMIES[worst].name} gây nhiều sát thương nhất cho đội bạn.` : 'Tuyến của bạn bị đẩy lùi về tới thành.',
    tip: 'Thử đổi đội hoặc nâng một cấp cho cua hay dùng nhất.',
  };
}
