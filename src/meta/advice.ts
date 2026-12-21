import { BOSSES, ENEMIES, foeName, isBossId } from '../data/enemies';
import { answersTo } from '../data/counters';
import type { EnemyId, FoeId, UnitId, WavePlan } from '../data/types';
import { UNITS, costTo } from '../data/units';
import type { Battle } from '../sim/battle';

/** What a squad cannot deal with among the foes it is about to meet. A nudge, never a gate: most dangerous first, two at most. */
export function squadGaps(waves: readonly WavePlan[], squad: readonly UnitId[], top: number, stars: Partial<Record<UnitId, number>> = {}): string[] {
  const met = new Set(waves.flatMap((w) => w.spawns.map((s) => s.foe))), out: string[] = [];
  for (const id of ORDER) {
    if (!met.has(id) || answersTo(id, squad, top, stars).length) continue;
    out.push(GAP[id] ?? `Có ${foeName(id)}: ${ENEMIES[id].counter}`);
    if (out.length === 2) break;
  }
  return out;
}
/** Foes a wrong squad really suffers from. */
const ORDER: readonly EnemyId[] = ['foe_glider', 'foe_colossus', 'foe_shellback', 'foe_burrower', 'foe_magma', 'foe_roller', 'foe_sponge', 'foe_ghost', 'foe_shielder', 'foe_necro', 'foe_inker', 'foe_runner', 'foe_swarm'];
const GAP: Partial<Record<EnemyId, string>> = {
  foe_glider: 'Có địch bay, đội này chưa có cua đánh được.', foe_burrower: 'Có địch chui cát, đội này chưa có đòn vùng hay Thợ Săn.',
  foe_shellback: 'Có địch giáp dày, đội này chưa có đòn khắc giáp.', foe_runner: 'Có địch chạy nhanh, đội này chưa có gì giữ chân.', foe_swarm: 'Có địch đi cả đàn, đội này chưa có đòn vùng.',
};

/**
 * One or two hints for a lost battle, taken only from what happened in it.
 * Never tells the player that a rarer crab was needed.
 */
export function lossAdvice(b: Battle): string[] {
  const out: string[] = [], leaks = b.stats.leaks;
  const cost = new Map<FoeId, number>();
  for (const l of leaks) cost.set(l.foe, (cost.get(l.foe) ?? 0) + (isBossId(l.foe) ? BOSSES[l.foe].leak : ENEMIES[l.foe].leak));
  const worst = [...cost].sort((a, z) => z[1] - a[1])[0];
  const stats = b.towers.map((t) => b.statsOf(t));
  if (worst) {
    const [foe, hp] = worst, wave = leaks.find((l) => l.foe === foe)!.wave + 1;
    const head = `${foeName(foe)} lấy mất ${Math.min(hp, b.config.nestHp)} máu tổ, từ đợt ${wave}.`;
    const armor = isBossId(foe) ? BOSSES[foe].armor : ENEMIES[foe].armor;
    const antiArmor = stats.some((s) => s.pen || s.armorBreak || s.dot);
    const slows = stats.some((s) => s.slow), area = stats.filter((s) => s.maxTargets >= 3).length;
    if (armor >= 0.2 && !antiArmor) out.push(`${head} Đội chưa có đòn khắc giáp: thử axit của Cua Pháp Sư hoặc nhánh Càng Nghiền, Phá Giáp.`);
    else if (foe === 'foe_runner' && !slows) out.push(`${head} Chưa có gì làm chậm: Cua Khiên đặt ở khúc cua sẽ giữ chân chúng.`);
    else if (foe === 'foe_swarm' && area < 2) out.push(`${head} Cần thêm đòn vùng: Cua Pháo hoặc nhánh Càng Quét.`);
    else if (!isBossId(foe) && ENEMIES[foe].fly && !answersTo(foe, b.squad, b.config.maxLevel).length) out.push(`${head} Nó bay: càng, pháo và mìn không với tới. Cần đạn đuổi, sét hoặc đòn quạt.`);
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
