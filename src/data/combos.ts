/** Two crabs working on the same foe. The simulation, the codex and the battle labels read the same numbers. */
export const COMBO_IDS = ['shock', 'deepfreeze', 'shatter', 'steam', 'gas', 'spread', 'snare', 'weak'] as const;
export type ComboId = (typeof COMBO_IDS)[number];

/** Seconds before the same foe can be caught by the same combo again. */
export const COMBO_COOLDOWN = 4;
export const WET = 4;
export const COMBO = {
  shock: { jumps: 2, bonus: 0.3, bounce: 70 },
  deepfreeze: { dur: 1 },
  shatter: { bonus: 0.4, cap: 250 },
  steam: { slow: 0.2, radius: 50, dur: 2 },
  gas: { damage: 60, radius: 40 },
  spread: { targets: 2, radius: 90 },
  snare: { bonus: 0.5 },
  weak: { pen: 0.15 },
} as const;

export interface ComboDef { name: string; need: string; result: string; color: string }
export const COMBOS: Record<ComboId, ComboDef> = {
  shock: { name: 'Dẫn Điện', need: 'Ướt + sét', result: 'Sét nhảy thêm 2 con, sát thương +30%', color: '#8fd4ff' },
  deepfreeze: { name: 'Đông Cứng', need: 'Ướt + băng', result: 'Đóng băng 1 giây, hết Ướt', color: '#c9f2ff' },
  shatter: { name: 'Vỡ Băng', need: 'Đóng băng + pháo, mìn hoặc nhánh đánh nặng', result: 'Đòn đó +40%, thêm tối đa 250, hết Đóng băng', color: '#e8fbff' },
  steam: { name: 'Hơi Nước', need: 'Cháy + Ướt', result: 'Làm chậm 20% quanh đó trong 2 giây, hết cả hai', color: '#e6f0f2' },
  gas: { name: 'Nổ Khí', need: 'Cháy + axit', result: 'Nổ 60 sát thương quanh đó', color: '#c6f05a' },
  spread: { name: 'Lan Độc', need: 'Axit + sét', result: 'Axit lan sang 2 con gần nhất', color: '#9be86a' },
  snare: { name: 'Sập Bẫy', need: 'Trói + mìn', result: 'Mìn đó +50% sát thương', color: '#ffc46b' },
  weak: { name: 'Điểm Yếu', need: 'Đánh dấu + đòn bỏ qua giáp', result: 'Bỏ qua thêm 15 điểm giáp', color: '#ff9d7a' },
};
