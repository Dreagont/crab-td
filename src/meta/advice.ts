import { BOSSES, ENEMIES, foeName, isBossId } from '../data/enemies';
import type { FoeId } from '../data/types';
import { UNITS, costTo, statsOf } from '../data/units';
import type { Battle } from '../sim/battle';

/**
 * One or two hints for a lost battle, taken only from what happened in it.
 * Never tells the player that a rarer crab was needed.
 */
export function lossAdvice(b: Battle): string[] {
  const out: string[] = [], leaks = b.stats.leaks;
  const cost = new Map<FoeId, number>();
  for (const l of leaks) cost.set(l.foe, (cost.get(l.foe) ?? 0) + (isBossId(l.foe) ? BOSSES[l.foe].leak : ENEMIES[l.foe].leak));
  const worst = [...cost].sort((a, z) => z[1] - a[1])[0];
  const stats = b.towers.map((t) => statsOf(t.unit, t.level, t.branch));
  if (worst) {
    const [foe, hp] = worst, wave = leaks.find((l) => l.foe === foe)!.wave + 1;
    const head = `${foeName(foe)} lấy mất ${Math.min(hp, b.config.nestHp)} máu tổ, từ đợt ${wave}.`;
    const armor = isBossId(foe) ? BOSSES[foe].armor : ENEMIES[foe].armor;
    const antiArmor = stats.some((s) => s.pen || s.armorBreak || s.dot);
    const slows = stats.some((s) => s.slow), area = stats.filter((s) => s.maxTargets >= 3).length;
    if (armor >= 0.2 && !antiArmor) out.push(`${head} Đội chưa có đòn khắc giáp: thử axit của Cua Pháp Sư hoặc nhánh Càng Nghiền, Phá Giáp.`);
    else if (foe === 'foe_runner' && !slows) out.push(`${head} Chưa có gì làm chậm: Cua Khiên đặt ở khúc cua sẽ giữ chân chúng.`);
    else if (foe === 'foe_swarm' && area < 2) out.push(`${head} Cần thêm đòn vùng: Cua Pháo hoặc nhánh Càng Quét.`);
    else out.push(`${head} ${isBossId(foe) ? BOSSES[foe].counter : ENEMIES[foe].counter}`);
  }
  const cheapest = Math.min(...b.squad.map((u) => costTo(u, 0)), ...b.towers.map((t) => costTo(t.unit, t.level + 1)));
  if (b.cash >= Math.max(150, cheapest)) out.push(`Còn ${Math.floor(b.cash)} Xu Cát chưa tiêu khi thua. Tiền để dành không bắn được ai.`);
  else if (b.towers.length >= 6 && b.towers.every((t) => t.level <= 1)) out.push('Có nhiều cua nhưng con nào cũng cấp thấp. Dồn tiền cho con đứng ở khúc cua đẹp nhất.');
  else if (b.towers.length > 0 && b.towers.length <= 2 && b.nextWave >= 5) out.push(`Chỉ có ${b.towers.length} cua trên sân. Đặt thêm để phủ nhiều đoạn đường hơn.`);
  else if (b.horn.open && b.stats.hornUses === 0 && leaks.length > 2) out.push('Còi Sóng chưa được dùng lần nào. Để dành nó cho cụm địch sắp tới tổ.');
  if (!out.length) out.push(`Thử đổi chỗ đặt: khúc cua cho ${UNITS[b.squad[0]!].name} đánh được hai đoạn đường cùng lúc.`);
  return out.slice(0, 2);
}
