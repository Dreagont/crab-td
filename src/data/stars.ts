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
  spitterWet: 7, spitterSoak: 0.1,
  minerChain: { radius: 60, bonus: 0.25 },
  drummerRange: 15, drummerRoll: 20,
  netterFly: { slow: 0.4, dur: 2 }, netterHop: 90,
  jewelerRefund: 0.85, jewelerBonus: 0.25,
  boomerSpin: { dur: 0.5, radius: 30, haste: 0.15 }, boomerTwin: 0.32,
  lavaLinger: 2, lavaErupt: { every: 4, seconds: 3, share: 0.15 },
  hunterBounty: { coins: 3, max: 60 }, hunterJump: 90,
  coralRange: 15, coralWhole: 0.08,
  bubbleWet: 45, bubbleEcho: 90,
  urchinRage: { per: 3, haste: 0.1, max: 0.5 }, urchinSpikes: { share: 0.3, radius: 40, dur: 4 },
  broodBoom: { radius: 40, seconds: 3, max: 8 },
  whirlMark: { pct: 0.12, dur: 3 }, whirlWide: { every: 3, size: 1.5 },
  prismKeep: 0.5,
  hourglassHorn: 0.15, hourglassBack: 0.5,
  roninLone: { bonus: 0.35, radius: 60 }, roninAgain: 3,
  beaconMark: { pct: 0.08, dur: 3 }, beaconFlash: { every: 30, freeze: 0.8 },
  leviathanHush: 4, leviathanBoss: 2,
  abyssCoins: 5, abyssSplash: { radius: 40, max: 6 },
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
  crab_spitter: {
    three: { text: 'Ướt kéo dài 7 giây', stats: () => ({ wet: SKILL.spitterWet }) },
    five: { text: 'Địch Ướt chịu thêm 10% từ mọi cua' },
  },
  crab_miner: {
    three: { text: 'Vừa đặt xuống đã có sẵn 1 mìn' },
    five: { text: 'Mìn nổ kích luôn mìn kế bên, mạnh thêm 25%' },
  },
  crab_drummer: {
    three: { text: 'Tầm +15', stats: (s) => ({ range: s.range + SKILL.drummerRange }) },
    five: { text: 'Cứ 20 giây, cua trong tầm đánh ngay 1 phát' },
  },
  crab_netter: {
    three: { text: 'Địch bay trúng lưới chậm 40%' },
    five: { text: 'Lưới bật sang 1 con nữa', stats: () => ({ hops: 1 }) },
  },
  crab_jeweler: {
    three: { text: 'Bán hoàn 85%' },
    five: { text: 'Đợt không lọt con nào: thêm 25% xu' },
  },
  crab_boomer: {
    three: { text: 'Tới đầu đường bay thì xoáy tại chỗ 0,5 giây. Nhánh Càng Lượn quay nhanh thêm 15%', stats: (s) => (s.kind === 'sweep' ? { period: Number((s.period / (1 + SKILL.boomerSpin.haste)).toFixed(4)) } : {}) },
    five: { text: 'Phóng 2 càng', stats: () => ({ arms: 2 }) },
  },
  crab_lava: {
    three: { text: 'Ra khỏi vũng vẫn Cháy thêm 2 giây. Nhánh Phun Trào: Cháy lâu thêm 2 giây', stats: (s) => (s.burn ? { burn: { dps: s.burn.dps, dur: s.burn.dur + SKILL.lavaLinger } } : {}) },
    five: { text: 'Vũng thứ 4 phun trào, nổ ngay một lượt lớn. Nhánh Phun Trào: phát thứ 4 để lại vũng lửa' },
  },
  crab_hunter: {
    three: { text: 'Con bị đánh dấu chết thì được 3 xu, tối đa 60 mỗi trận' },
    five: { text: 'Con bị đánh dấu chết thì dấu nhảy sang con khác' },
  },
  crab_coral: {
    three: { text: 'Tầm +15', stats: (s) => ({ range: s.range + SKILL.coralRange }) },
    five: { text: 'Tổ còn đủ máu thì cua trong tầm +8% sát thương', stats: (s) => ({ aura: { ...s.aura, whole: SKILL.coralWhole } }) },
  },
  crab_bubble: {
    three: { text: 'Bọt vỡ làm Ướt xung quanh' },
    five: { text: 'Địch chết trong bọt sinh ra bọt mới' },
  },
  crab_urchin: {
    three: { text: 'Cứ 3 địch trong tầm thì đánh nhanh thêm 10%, tối đa 50%' },
    five: { text: 'Gai cắm lại trên đường 4 giây' },
  },
  crab_storm: {
    three: { text: 'Nhảy thêm 1 con', stats: (s) => ({ maxTargets: s.maxTargets + 1, bounce: s.bounce ?? 70, secondary: Math.min(s.secondary, 0.65) }) },
    five: { text: 'Sét đã nhảy thì con cuối dây ăn 150%' },
  },
  crab_mirror: {
    three: { text: 'Bạn chọn được con nào để chép' },
    five: { text: 'Chép luôn kỹ năng 3★ của con đó' },
  },
  crab_brood: {
    three: { text: 'Cua con gục thì nổ, trúng mọi con quanh đó' },
    five: { text: 'Mỗi cua con chặn thêm 1 địch', stats: (s) => (s.minion ? { minion: { ...s.minion, block: s.minion.block + 1 } } : {}) },
  },
  crab_whirl: {
    three: { text: 'Địch bị kéo chịu thêm 12% sát thương trong 3 giây', stats: () => ({ mark: { ...SKILL.whirlMark } }) },
    five: { text: 'Lượt xoáy thứ 3 rộng gấp rưỡi' },
  },
  crab_prism: {
    three: { text: 'Đổi mục tiêu vẫn giữ nửa độ mạnh' },
    five: { text: 'Tia đạt tối đa thì xuyên hết giáp' },
  },
  crab_hourglass: {
    three: { text: 'Còi Sóng hồi nhanh hơn 15%' },
    five: { text: 'Mỗi trận 1 lần: con sắp vào tổ bị đưa về giữa đường' },
  },
  crab_ronin: {
    three: { text: 'Chém địch đi lẻ mạnh thêm 35%' },
    five: { text: 'Hạ được địch thì chém tiếp ngay, tối đa 3 lần' },
  },
  crab_beacon: {
    three: { text: 'Địch bị chiếu chịu thêm 8% sát thương trong 3 giây', stats: () => ({ mark: { ...SKILL.beaconMark } }) },
    five: { text: 'Cứ 30 giây chớp sáng, đóng băng mọi địch thường 0,8 giây' },
  },
  crab_leviathan: {
    three: { text: 'Sóng dập tắt chiêu gây nhiễu cua', stats: () => ({ quell: true }) },
    five: { text: 'Có trùm trên sân thì hồi chiêu nhanh gấp đôi' },
  },
  crab_abyss: {
    three: { text: 'Nuốt được một con thì +5 xu' },
    five: { text: 'Đủ 45% thì đòn đánh nổ lan quanh mục tiêu' },
  },
  crab_eclipse: {
    three: { text: 'Hạ địch thì hồi 30% chiêu' },
    five: { text: 'Cứ 40 giây trong đợt, nhật thực giáng 150 sát thương lên toàn bản đồ' },
  },
};
