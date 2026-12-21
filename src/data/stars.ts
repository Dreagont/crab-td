import type { LevelStats, UnitId } from './types';

/** Numbers behind the star skills. The simulation and the texts below read the same ones. */
export const SKILL = {
  brawlerRush: { haste: 0.25, dur: 3 }, brawlerSpin: { every: 5, max: 8 },
  guardSlow: 0.05, guardBreakSlow: { pct: 0.15, dur: 1 }, guardShove: { every: 6, push: 20 },
  artilleryFire: { share: 0.25, dur: 2 }, artilleryTwin: { every: 4 },
  hexerBurst: { radius: 45, share: 0.6, dur: 2, max: 5 }, hexerStacks: 2,
  frostChill: { hits: 4, freeze: 0.8 }, frostShatter: { radius: 50, share: 1, max: 6 },
  sandHop: 60,
  stormTail: 1.5,
  eclipseRefund: 0.3, eclipseSky: { every: 40, damage: 150 },
} as const;

export interface StarSkill { text: string; stats?: (s: LevelStats) => Partial<LevelStats> }

/** What three and five stars open on each crab. Changes to plain numbers live here; behaviour lives in sim/skills.ts. */
export const SKILLS: Record<UnitId, { three: StarSkill; five: StarSkill }> = {
  crab_brawler: {
    three: { text: 'Hạ địch xong đánh nhanh thêm 25% trong 3 giây' },
    five: { text: 'Đòn thứ 5 chém trọn vòng, trúng tối đa 8 con' },
  },
  crab_guard: {
    three: {
      text: 'Làm chậm thêm 5 điểm %. Nhánh Phá Giáp cũng làm chậm 15%',
      stats: (s) => ({ slow: s.slow ? { pct: Number((s.slow.pct + SKILL.guardSlow).toFixed(3)), dur: s.slow.dur } : { ...SKILL.guardBreakSlow } }),
    },
    five: { text: 'Đòn thứ 6 đẩy địch lùi 20' },
  },
  crab_artillery: {
    three: { text: 'Chỗ nổ để lại lửa 2 giây' },
    five: { text: 'Phát thứ 4 bắn 2 viên' },
  },
  crab_hexer: {
    three: { text: 'Địch chết vì axit thì nổ axit sang con gần đó' },
    five: { text: 'Axit cộng dồn 2 tầng' },
  },
  crab_frost: {
    three: { text: 'Trúng 4 lần thì Đóng băng 0,8 giây' },
    five: { text: 'Địch chết khi Đóng băng nổ mảnh băng' },
  },
  crab_sand: {
    three: { text: 'Xuyên thêm 1 con. Nhánh Kính Sa Mạc bay tiếp sang 1 con', stats: (s) => (s.kind === 'pierce' ? { maxTargets: s.maxTargets + 1 } : { hops: 1, secondary: 0.6 }) },
    five: { text: 'Trúng con cuối thì kim bật ngược lại' },
  },
  crab_storm: {
    three: { text: 'Nhảy thêm 1 con', stats: (s) => ({ maxTargets: s.maxTargets + 1, bounce: s.bounce ?? 70, secondary: Math.min(s.secondary, 0.65) }) },
    five: { text: 'Sét đã nhảy thì con cuối dây ăn 150%' },
  },
  crab_eclipse: {
    three: { text: 'Hạ địch thì hồi 30% chiêu' },
    five: { text: 'Cứ 40 giây trong đợt, nhật thực giáng 150 sát thương lên toàn bản đồ' },
  },
};
