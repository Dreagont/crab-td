import { BOSS_IDS, ENEMY_IDS, type BossDef, type BossId, type EnemyDef, type EnemyId, type FoeId } from './types';

const E = (id: EnemyId, code: string, name: string, hp: number, speed: number, armor: number, leak: number, intro: string, counter: string, more: Partial<EnemyDef> = {}): EnemyDef =>
  ({ id, code, name, hp, speed, armor, leak, intro, counter, ...more });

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
  foe_glider: E('foe_glider', 'GL', 'Cá Chuồn', 60, 50, 0, 1, 'Bay thẳng từ cửa tới tổ. Càng, pháo, mìn, lính và vũng lửa không với tới.', 'Đạn đuổi, sét, hoặc cua quạt đặt gần tổ.', { fly: true }),
  foe_burrower: E('foe_burrower', 'BU', 'Sùng Cát', 130, 38, 0.1, 2, 'Chui dưới cát, chỉ lộ khi tới gần cua.', 'Đòn vùng lôi nó lên. Thợ Săn thấy nó từ xa. Hoặc đặt cua sát đường.'),
  foe_shielder: E('foe_shielder', 'SH', 'Bọ Nhiều Vỏ', 90, 36, 0, 2, 'Chặn trọn 6 lần trúng đầu, mạnh hay yếu như nhau.', 'Cua đánh nhanh hoặc nhiều nhịp. Axit và lửa bỏ qua lớp vỏ.', { plates: 6 }),
  foe_inker: E('foe_inker', 'IK', 'Bọ Phun Mực', 160, 34, 0, 2, 'Cứ 6 giây phun mực vào cua gần nhất: đánh chậm 40% trong 2,5 giây.', 'Giết sớm, đặt rải cua, hoặc nhờ Cua San Hô.'),
  foe_sponge: E('foe_sponge', 'SP', 'Bọ Bọt Biển', 260, 33, 0, 2, 'Đòn vùng chỉ gây 40% sát thương.', 'Dùng cua đánh đơn.', { soft: 0.4 }),
  foe_thief: E('foe_thief', 'TH', 'Bọ Trộm Ngọc', 120, 72, 0, 0, 'Không cắn tổ, nhưng lọt thì cướp 60 xu. Hạ được nhận 25 xu.', 'Trói hoặc làm chậm nó.'),
  foe_leaper: E('foe_leaper', 'LE', 'Bọ Nhảy', 85, 44, 0, 1, 'Cứ 4 giây nhảy một quãng dài, qua cả mìn và lính.', 'Phủ nhiều đoạn đường, đừng dồn một chỗ.'),
  foe_ghost: E('foe_ghost', 'GH', 'Sứa Ma', 140, 40, 0, 2, 'Cứ 3 giây lại hóa ma 2 giây: đòn thường chỉ còn 20%.', 'Axit và lửa vẫn đủ sát thương.'),
  foe_totem: E('foe_totem', 'TO', 'Ốc Cờ Lệnh', 240, 32, 0.1, 2, 'Cả đàn quanh nó đi nhanh thêm 25%.', 'Cho một cua đánh con Trâu nhất, hoặc dùng Thợ Săn.'),
  foe_frostling: E('foe_frostling', 'FR', 'Bọ Sương', 170, 38, 0.1, 2, 'Không sợ chậm và đóng băng.', 'Lửa đốt nó đau thêm 25%. Trói vẫn giữ được.', { immune: ['slow', 'freeze'] }),
  foe_magma: E('foe_magma', 'MA', 'Bọ Than', 190, 36, 0.2, 2, 'Không sợ axit và lửa. Chết thì nổ bụi, cua ở sát đó đánh chậm 20%.', 'Nước, băng, hoặc hạ nó từ xa.', { immune: ['acid', 'fire'] }),
  foe_hive: E('foe_hive', 'HI', 'Ổ Bọ Di Động', 520, 22, 0.1, 4, 'Cứ 3 giây đẻ một ấu trùng, tối đa 12 con.', 'Dồn sát thương vào ổ, giữ đòn vùng cho lũ con.'),
  foe_phalanx: E('foe_phalanx', 'PX', 'Bọ Kết Trận', 95, 35, 0.1, 1, 'Càng đứng sát nhau càng dày giáp, tới thêm 25 điểm.', 'Đẩy, kéo cho chúng tách ra, hoặc đánh vùng.'),
  foe_twin: E('foe_twin', 'TW', 'Song Sinh', 180, 37, 0, 2, 'Đi theo cặp. Con còn sống gọi con kia dậy sau 4 giây.', 'Hạ hai con gần cùng lúc bằng đòn vùng.'),
  foe_roller: E('foe_roller', 'RO', 'Bọ Lăn', 230, 26, 0.3, 3, 'Càng lăn càng nhanh, tới gấp ba.', 'Chỉ cần chậm, trói hoặc đẩy một lần là nó phải lăn lại từ đầu.'),
  foe_necro: E('foe_necro', 'NE', 'Bọ Gọi Hồn', 260, 30, 0, 3, 'Dựng dậy tối đa 4 con chết gần nó.', 'Hạ nó trước, bằng cua tầm xa.'),
  foe_anchor: E('foe_anchor', 'AN', 'Bọ Mỏ Neo', 300, 28, 0.25, 3, 'Nó và cả đàn quanh nó không bị đẩy, kéo hay trói.', 'Phá giáp và làm chậm vẫn có tác dụng.'),
  foe_parasite: E('foe_parasite', 'PA', 'Ký Sinh', 70, 52, 0, 1, 'Tới sát cua thì nhảy lên bám: cua đánh chậm 35% trong 5 giây.', 'Bắn từ xa, hoặc đặt một cua rẻ làm mồi.'),
  foe_rusher: E('foe_rusher', 'RU', 'Bọ Cảm Tử', 150, 34, 0, 2, 'Dưới 40% máu thì chạy nhanh gấp đôi.', 'Một đòn mạnh để dứt điểm, hoặc làm chậm.'),
  foe_colossus: E('foe_colossus', 'CO', 'Khổng Tượng', 1700, 20, 0.35, 8, 'Cứ mất một phần tư máu thì rơi mảnh giáp và đi nhanh hơn.', 'Bọt, phá giáp, kết liễu.'),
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
    intro: 'Vua của Vực Sâu. Quái đi kèm vào từ cửa còn lại.', counter: 'Giữ hỏa lực lớn cho lúc giáp vỡ ở 15% máu.',
  },
  boss_root_mother: {
    id: 'boss_root_mother', name: 'Mẹ Rừng', hp: 17000, speed: 15, armor: 0.2, leak: 20,
    opening: [{ foe: 'foe_inker', count: 2, spacing: 1.6 }, { foe: 'foe_burrower', count: 6, spacing: 1.1 }],
    adds: [
      { at: 18, groups: [{ foe: 'foe_shielder', count: 5, spacing: 1 }] },
      { at: 36, groups: [{ foe: 'foe_burrower', count: 6, spacing: 1.1 }] },
      { at: 54, groups: [{ foe: 'foe_shielder', count: 6, spacing: 1 }] },
    ],
    phases: [0.75, 0.5, 0.25].map((at) => ({ at, kind: 'sprout' as const, telegraph: 1, dur: 0, amount: 900, label: 'Cắm rễ: rễ còn sống thì trùm hồi máu' })),
    intro: 'Ba lần cắm rễ cạnh đường. Rễ còn sống thì trùm hồi máu. Nước lên thì nó đi nhanh hơn.', counter: 'Phá rễ ngay: mỗi rễ có 900 máu và đứng yên.',
  },
  boss_ghost_captain: {
    id: 'boss_ghost_captain', name: 'Thuyền Trưởng Ma', hp: 20000, speed: 17, armor: 0.15, leak: 20,
    opening: [{ foe: 'foe_ghost', count: 6, spacing: 0.9 }],
    adds: [
      { at: 16, groups: [{ foe: 'foe_thief', count: 2, spacing: 1.2 }, { foe: 'foe_leaper', count: 5, spacing: 0.8 }] },
      { at: 32, groups: [{ foe: 'foe_ghost', count: 5, spacing: 0.9 }] },
      { at: 48, groups: [{ foe: 'foe_ghost', count: 6, spacing: 0.9 }] },
    ],
    phases: [0.6, 0.3].map((at) => ({ at, kind: 'call' as const, telegraph: 1.2, dur: 0, amount: 510, group: { foe: 'foe_colossus' as const, count: 3, spacing: 0 }, label: 'Gọi 3 Khổng Tượng yếu ra từ cổng sau' })),
    intro: 'Cứ 20 giây hóa ma 3 giây. Qua cổng xoáy thì cua quanh cửa ra đánh chậm.', counter: 'Axit và lửa vẫn đau lúc nó là ma. Chừa cua canh cổng sau cho lũ Khổng Tượng.',
  },
  boss_magma_titan: {
    id: 'boss_magma_titan', name: 'Người Khổng Lồ Than', hp: 25000, speed: 14, armor: 0.4, leak: 20,
    opening: [{ foe: 'foe_magma', count: 6, spacing: 1 }],
    adds: [
      { at: 18, groups: [{ foe: 'foe_phalanx', count: 10, spacing: 0.4 }] },
      { at: 36, groups: [{ foe: 'foe_magma', count: 6, spacing: 1 }] },
      { at: 54, groups: [{ foe: 'foe_hive', count: 2, spacing: 2.5 }] },
    ],
    phases: [0.7, 0.4].map((at) => ({ at, kind: 'hurl' as const, telegraph: 1.5, dur: 2.5, amount: 1, radius: 70, label: 'Ném đá vào chỗ đông cua nhất' })),
    intro: 'Giáp 40%, nhưng đi qua miệng phun thì giáp mềm hẳn trong 6 giây.', counter: 'Dồn hỏa lực quanh miệng phun. Đừng xếp cua quá sát nhau.',
  },
  boss_storm_king: {
    id: 'boss_storm_king', name: 'Vua Bão', hp: 28000, speed: 14, armor: 0.25, leak: 20,
    opening: [{ foe: 'foe_anchor', count: 2, spacing: 1.4 }, { foe: 'foe_glider', count: 10, spacing: 0.5 }],
    adds: [
      { at: 20, groups: [{ foe: 'foe_rusher', count: 6, spacing: 0.8 }] },
      { at: 40, groups: [{ foe: 'foe_glider', count: 10, spacing: 0.5 }] },
      { at: 60, groups: [{ foe: 'foe_twin', count: 4, spacing: 0.4 }, { foe: 'foe_roller', count: 3, spacing: 1.4 }] },
      { at: 80, groups: [{ foe: 'foe_glider', count: 12, spacing: 0.5 }] },
    ],
    phases: [
      { at: 0.66, kind: 'soar', telegraph: 1.2, dur: 0, amount: 0.22, label: 'Bay lên: càng, pháo, bẫy không với tới' },
      { at: 0.5, kind: 'soar', telegraph: 1.2, dur: 0, amount: 0.18, label: 'Lại bay lên' },
      { at: 0.33, kind: 'armor', telegraph: 1, dur: 4, amount: 0.15, label: 'Nổi giận: gọi sét xuống cua mạnh nhất' },
    ],
    intro: 'Trùm cuối. Đổi gió, rồi bay, rồi gọi sét.', counter: 'Cần cua đánh được địch bay lẫn địch đi bộ, đặt rải dọc đường.',
  },
};

export const CODE_TO_ENEMY: Record<string, EnemyId> = Object.fromEntries(ENEMY_IDS.map((id) => [ENEMIES[id].code, id]));
export const isBossId = (v: string): v is BossId => (BOSS_IDS as readonly string[]).includes(v);
export const isFoeId = (v: string): v is FoeId => isBossId(v) || (ENEMY_IDS as readonly string[]).includes(v);
export const foeName = (id: FoeId): string => (isBossId(id) ? BOSSES[id].name : ENEMIES[id].name);
