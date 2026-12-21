import { BOSS_IDS, ENEMY_IDS, type BossDef, type BossId, type EnemyDef, type EnemyId, type FoeId } from './types';

const E = (id: EnemyId, code: string, name: string, hp: number, speed: number, armor: number, leak: number, intro: string, counter: string): EnemyDef =>
  ({ id, code, name, hp, speed, armor, leak, intro, counter });

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  foe_scout: E('foe_scout', 'S', 'Bọ Dò', 45, 42, 0, 1, 'Lính chuẩn, đi đều.', 'Cua nào cũng đánh được.'),
  foe_swarm: E('foe_swarm', 'W', 'Ấu Trùng', 18, 47, 0, 1, 'Yếu nhưng đi cả đàn.', 'Dùng đòn vùng hoặc đòn xuyên.'),
  foe_runner: E('foe_runner', 'R', 'Bọ Phóng', 38, 78, 0, 1, 'Chạy rất nhanh, dễ né đạn pháo.', 'Làm chậm, hoặc đặt cua phủ nhiều đoạn đường.'),
  foe_shellback: E('foe_shellback', 'H', 'Bọ Giáp Đá', 180, 30, 0.4, 3, 'Giáp 40%, đi chậm, lọt mất 3 máu tổ.', 'Dùng xuyên giáp, phá giáp hoặc axit.'),
  foe_carrier: E('foe_carrier', 'C', 'Bọ Mang Trứng', 135, 34, 0.1, 2, 'Chết thì thả 2 ấu trùng.', 'Hạ sớm, giữ đòn vùng cho lũ con.'),
  foe_medic: E('foe_medic', 'M', 'Bọ Hải Quỳ', 100, 36, 0, 2, 'Cứ 2 giây hồi máu cho 4 con gần nó.', 'Đặt một cua ở chế độ Trâu nhất hoặc phủ dày.'),
  foe_regenerator: E('foe_regenerator', 'G', 'Bọ Tái Sinh', 150, 40, 0.1, 2, 'Sau 2 giây không bị đánh sẽ tự hồi máu.', 'Axit giữ nó không hồi được.'),
  foe_splitter: E('foe_splitter', 'P', 'Bọ Hai Mai', 110, 45, 0, 2, 'Còn nửa máu thì tách thành 2 Bọ Phóng nhỏ.', 'Đánh nó ở đầu đường để còn chỗ xử lý lũ con.'),
  foe_warder: E('foe_warder', 'D', 'Bọ Hộ Vệ', 220, 32, 0.2, 3, 'Cứ 6 giây tăng giáp cho 4 con gần nó trong 2 giây.', 'Phá giáp, hoặc hạ nó trước.'),
  foe_elite: E('foe_elite', 'E', 'Bọ Tinh Nhuệ', 420, 39, 0.25, 4, 'Rất trâu, lọt mất 4 máu tổ.', 'Cần hỏa lực đơn mục tiêu đã nâng cao.'),
};

/** Boss HP is absolute: stage and wave multipliers never touch it. */
export const BOSSES: Record<BossId, BossDef> = {
  boss_reef_warden: {
    id: 'boss_reef_warden', name: 'Cai Ngục San Hô', hp: 4200, speed: 18, armor: 0.2, leak: 20,
    opening: [{ foe: 'foe_scout', count: 8, spacing: 0.7 }],
    adds: [{ at: 12, groups: [{ foe: 'foe_swarm', count: 10, spacing: 0.35 }] }, { at: 24, groups: [{ foe: 'foe_swarm', count: 10, spacing: 0.35 }] }],
    phases: [
      { at: 0.65, kind: 'armor', telegraph: 0.9, dur: 4, amount: 0.2, label: 'Khép giáp: +20 điểm giáp' },
      { at: 0.3, kind: 'summon', telegraph: 0.9, dur: 0, amount: 0, group: { foe: 'foe_runner', count: 6, spacing: 0.55 }, label: 'Gọi 6 Bọ Phóng' },
    ],
    intro: 'Đi chậm, rất trâu. Lọt vào tổ là thua ngay.', counter: 'Giữ Còi Sóng cho đàn ấu trùng đi kèm.',
  },
  boss_dune_crusher: {
    id: 'boss_dune_crusher', name: 'Hàm Nghiền', hp: 6500, speed: 17, armor: 0.3, leak: 20,
    opening: [{ foe: 'foe_shellback', count: 4, spacing: 1.2 }],
    adds: [
      { at: 15, groups: [{ foe: 'foe_carrier', count: 3, spacing: 1.2 }] },
      { at: 30, groups: [{ foe: 'foe_carrier', count: 3, spacing: 1.2 }] },
      { at: 45, groups: [{ foe: 'foe_runner', count: 8, spacing: 0.55 }] },
    ],
    phases: [0.7, 0.35].map((at) => ({ at, kind: 'jam' as const, telegraph: 1, dur: 3, amount: 0.25, radius: 100, maxTargets: 3, label: 'Vòng cát: cua gần trùm đánh chậm 25%' })),
    intro: 'Giáp 30%. Vòng cát làm cua gần nó đánh chậm.', counter: 'Rải hỏa lực dọc đường, thêm cua tầm xa.',
  },
  boss_frost_matron: {
    id: 'boss_frost_matron', name: 'Mẫu Hậu Băng', hp: 10500, speed: 16, armor: 0.2, leak: 20,
    opening: [{ foe: 'foe_regenerator', count: 4, spacing: 1.2 }],
    adds: [14, 28, 42].map((at) => ({ at, groups: [{ foe: 'foe_splitter' as const, count: 3, spacing: 1.1 }] })),
    phases: [0.6, 0.25].map((at) => ({ at, kind: 'ward' as const, telegraph: 1, dur: 3, amount: 0.2, radius: 70, label: 'Cột băng: quái gần cột chịu ít hơn 20%' })),
    intro: 'Cắm cột băng che cho quái đi kèm.', counter: 'Đòn vùng dọn Bọ Hai Mai, hỏa lực đơn đánh trùm.',
  },
  boss_abyss_regent: {
    id: 'boss_abyss_regent', name: 'Vua Thủy Triều', hp: 14500, speed: 15, armor: 0.25, leak: 20,
    opening: [{ foe: 'foe_shellback', count: 4, spacing: 1.2, entry: 0 }, { foe: 'foe_runner', count: 6, spacing: 0.55, entry: 1 }],
    adds: [15, 30, 45, 60].map((at, i) => ({
      at,
      groups: i % 2 === 0
        ? [{ foe: 'foe_elite' as const, count: 1, spacing: 0.7, entry: 1 as const }, { foe: 'foe_swarm' as const, count: 8, spacing: 0.35, entry: 1 as const }]
        : [{ foe: 'foe_medic' as const, count: 1, spacing: 0.7, entry: 1 as const }, { foe: 'foe_runner' as const, count: 6, spacing: 0.55, entry: 1 as const }],
    })),
    phases: [
      { at: 0.7, kind: 'armor', telegraph: 1, dur: 4, amount: 0.15, label: 'Triều dâng: +15 điểm giáp' },
      { at: 0.4, kind: 'jam', telegraph: 1, dur: 3, amount: 0.2, radius: 100, maxTargets: 4, label: 'Sóng nhiễu: cua gần trùm đánh chậm 20%' },
      { at: 0.15, kind: 'enrage', telegraph: 1, dur: 0, amount: 0.2, label: 'Vỡ giáp: hết giáp, đi nhanh hơn 20%' },
    ],
    intro: 'Trùm cuối. Quái đi kèm vào từ cửa còn lại.', counter: 'Giữ hỏa lực lớn cho lúc giáp vỡ ở 15% máu.',
  },
};

export const CODE_TO_ENEMY: Record<string, EnemyId> = Object.fromEntries(ENEMY_IDS.map((id) => [ENEMIES[id].code, id]));
export const isBossId = (v: string): v is BossId => (BOSS_IDS as readonly string[]).includes(v);
export const isFoeId = (v: string): v is FoeId => isBossId(v) || (ENEMY_IDS as readonly string[]).includes(v);
export const foeName = (id: FoeId): string => (isBossId(id) ? BOSSES[id].name : ENEMIES[id].name);
