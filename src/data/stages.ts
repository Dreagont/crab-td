import type { Difficulty, StageDef, UnitId } from './types';

const S = (id: number, mapId: string, eco: [number, number, number, number], waves: string, tickets: number, goal: string, unlock: string): StageDef => ({
  id, mapId, cash: eco[0], incomeBase: eco[1], nestHp: eco[2], stageHp: eco[3], waves: waves.split(','), tickets, goal, unlock,
});

/** Economy columns: starting sand, income base, nest HP, stage HP multiplier. */
export const STAGES: readonly StageDef[] = [
  S(1, 'reef_01', [330, 70, 20, 0.85], 'A@1,A@1,B@1,C@1,A@2,B@2', 2, 'Đặt cua, xem tầm đánh, nâng cấp 1.', 'Nhận Cua Khiên'),
  S(2, 'reef_02', [370, 80, 20, 0.9], 'A@1,B@1,C@1,B@2,D@1,E@1,C@2,E@2', 2, 'Nâng một con hay đặt thêm?', 'Nhận Cua Phun Nước, mở ô đội hình thứ 4'),
  S(3, 'reef_03', [400, 85, 20, 0.95], 'A@2,C@1,B@2,C@2,D@1,E@2,C@3,E@2', 2, 'Bọ Phóng và Còi Sóng.', 'Nhận Cua Pháp Sư, đủ 5 ô đội hình'),
  S(4, 'reef_04', [460, 90, 20, 1], 'A@2,B@2,D@1,C@2,D@2,E@2,B@3,D@2,E@3,E@3', 3, 'Chọn nhánh lột xác trước đợt giáp.', 'Mở Thử thách 1'),
  S(5, 'reef_05', [500, 105, 20, 1], 'A@2,C@2,D@2,B@3,E@2,D@3,C@3,E@3,E@3,BOSS1', 4, 'Hạ Cai Ngục San Hô.', 'Mở vùng Cồn Cát và cấp 4'),
  S(6, 'dunes_01', [500, 120, 20, 1.05], 'A@2,C@2,F@1,D@2,B@3,F@2,E@3,C@3,F@3,E@3', 2, 'Bọ Mang Trứng thả con khi chết.', 'Nhận Cua Đặt Mìn, mở màn 7'),
  S(7, 'dunes_02', [520, 130, 20, 1.1], 'A@2,H@1,C@2,D@2,H@2,F@2,B@3,H@3,E@3,E@3', 2, 'Không cho Bọ Tái Sinh kịp hồi.', 'Mở màn 8'),
  S(8, 'dunes_03', [550, 135, 20, 1.1], 'A@2,C@2,B@2,D@2,F@2,C@3,E@3,B@3,H@2,E@3,C@3,E@4', 3, 'Hai cửa vào, một đoạn cuối chung.', 'Mua được Cua Lưỡi Cát bằng ngọc, mở Thử thách 3'),
  S(9, 'dunes_04', [550, 135, 20, 1.15], 'A@2,G@1,D@2,C@3,G@2,F@2,E@3,H@3,G@3,B@4,E@4,G@3', 3, 'Hạ Bọ Hải Quỳ giữa đàn giáp.', 'Mở màn 10'),
  S(10, 'dunes_05', [620, 165, 20, 1.2], 'A@3,D@2,F@2,G@2,C@3,E@3,H@3,B@4,G@3,E@4,D@4,BOSS2', 4, 'Hạ Hàm Nghiền.', 'Nhận Cua Băng, mở cấp 5, Viễn Chinh và vùng Biển Băng'),
  S(11, 'frost_01', [590, 150, 20, 1.2], 'A@3,C@3,D@3,H@2,B@3,F@3,G@3,C@4,E@4,H@4,E@4,C@4', 2, 'Đường thoáng: chọn tầm bắn cho đúng.', 'Mở màn 12'),
  S(12, 'frost_02', [620, 155, 20, 1.25], 'A@3,I@1,B@3,D@3,I@2,H@3,G@3,C@4,I@3,E@4,F@4,I@4', 2, 'Bọ Hai Mai tách đôi ở nửa máu.', 'Nhận Cua Trống, mở Thử thách 5'),
  S(13, 'frost_03', [640, 155, 20, 1.25], 'A@3,C@3,F@3,G@3,I@2,B@4,D@4,H@3,C@4,I@4,G@4,E@4,E@4,C@4', 3, 'Chia tiền cho hai cửa.', 'Mở màn 14'),
  S(14, 'frost_04', [660, 165, 20, 1.3], 'A@3,I@2,H@3,D@3,G@3,B@4,I@3,C@4,F@4,G@4,H@4,E@4,I@4,L@3', 3, 'Đổi kiểu chọn mục tiêu theo đợt.', 'Mở màn 15'),
  S(15, 'frost_05', [700, 185, 20, 1.3], 'A@3,D@3,I@3,H@3,G@3,C@4,B@4,F@4,I@4,E@4,G@4,L@3,L@4,BOSS3', 14, 'Hạ Mẫu Hậu Băng.', 'Thêm 10 vé gọi, mở vùng Vực Sâu'),
  S(16, 'abyss_01', [720, 195, 20, 1.35], 'A@3,J@1,D@3,C@4,J@2,I@3,G@4,B@4,H@4,J@3,E@4,L@4,J@4,E@4', 2, 'Bọ Hộ Vệ che giáp cho đàn.', 'Mở màn 17'),
  S(17, 'abyss_02', [720, 180, 20, 1.4], 'A@3,K@1,J@2,I@3,G@3,B@4,K@2,D@4,H@4,F@4,J@4,K@3,L@4,E@5,L@4,K@4', 3, 'Dồn hỏa lực cho Bọ Tinh Nhuệ.', 'Mở màn 18'),
  S(18, 'abyss_03', [750, 185, 20, 1.4], 'A@3,C@4,G@3,I@3,J@3,B@4,K@2,H@4,D@4,L@4,C@5,J@4,K@3,I@5,L@4,E@5', 3, 'Áp lực lệch hai cửa.', 'Mở Thử thách 7'),
  S(19, 'abyss_04', [960, 200, 20, 1.45], 'A@4,D@4,H@4,G@4,I@4,B@5,J@3,K@3,F@5,C@5,L@4,J@4,K@4,I@5,L@5,E@5', 4, 'Ôn lại tất cả.', 'Mở màn cuối'),
  S(20, 'abyss_05', [980, 235, 20, 1.45], 'A@4,C@4,D@4,G@4,I@4,J@3,B@5,K@3,H@5,L@4,F@5,J@4,K@4,I@5,L@5,E@5,L@5,BOSS4', 16, 'Hạ Vua Thủy Triều.', 'Thêm 10 vé gọi, mở vùng Rừng Ngập Mặn'),
  S(21, 'mangrove_01', [900, 220, 20, 1.4], 'A@3,M@1,D@3,M@2,C@4,F@4,M@3,H@4,E@4,M@4,L@4,K@4', 3, 'Nước lên rồi xuống. Cua đứng trong bùn đánh chậm khi nước lên.', 'Mở ô đội hình thứ 6'),
  S(22, 'mangrove_02', [900, 220, 20, 1.4], 'C@3,N@1,B@4,N@2,G@4,M@2,N@3,I@4,D@4,N@4,J@4,E@5', 3, 'Đường tự cắt: một chỗ đánh được hai lượt.', 'Nhận Cua Quăng Lưới'),
  S(23, 'mangrove_03', [920, 225, 20, 1.45], 'A@4,P@1,C@4,P@2,M@3,D@4,P@3,N@3,G@4,P@4,K@4,L@5', 3, 'Hai cửa vào, nhập đường ở hai chỗ khác nhau.', 'Mở màn 24'),
  S(24, 'mangrove_04', [940, 230, 20, 1.45], 'E@4,O@1,M@3,H@4,O@2,P@3,N@3,O@3,I@5,M@4,O@4,J@4,L@5', 3, 'Nước lên thì đường đổi. Xem trước đợt nào nước lên.', 'Mở Thử thách 9'),
  S(25, 'mangrove_05', [1700, 350, 20, 1.5], 'M@3,D@4,O@3,N@4,P@4,C@5,G@5,O@4,M@5,P@5,L@5,BOSS5', 6, 'Hạ Mẹ Rừng: phá rễ trước khi nó hồi máu.', 'Mở vùng Nghĩa Địa Tàu và Săn Trùm'),
  S(26, 'wreck_01', [960, 235, 20, 1.5], 'A@4,Q@1,B@5,Q@2,P@3,M@3,Q@3,O@3,H@5,Q@4,K@4,E@5', 3, 'Cổng xoáy đưa địch sang chỗ khác. Giữ trước hay sau cổng?', 'Mở màn 27'),
  S(27, 'wreck_02', [960, 240, 20, 1.5], 'C@4,T@1,Q@3,N@4,T@2,G@4,T@3,P@4,M@4,T@4,J@5,L@5', 3, 'Giữa vòng kín là đất vàng.', 'Mở Thử thách 11'),
  S(28, 'wreck_03', [1550, 200, 20, 1.55], 'R@1,D@4,R@2,T@3,M@4,Q@4,R@3,O@4,I@5,R@4,K@5,P@5', 3, 'Một cửa vào, hai tổ chung máu.', 'Mở màn 29'),
  S(29, 'wreck_04', [1020, 250, 20, 1.55], 'S@1,B@5,S@2,R@3,N@4,Q@4,S@3,M@5,T@4,S@4,O@5,R@5,L@5', 3, 'Hai cổng nối nhau.', 'Mở màn 30'),
  S(30, 'wreck_05', [2100, 360, 20, 1.6], 'Q@4,M@4,S@3,P@4,R@4,T@4,O@4,Q@5,S@5,R@5,K@5,BOSS6', 6, 'Hạ Thuyền Trưởng Ma: canh cả hai đầu cổng.', 'Mở vùng Miệng Lửa'),
  S(31, 'volcano_01', [1040, 205, 20, 1.6], 'D@4,V@1,M@4,V@2,Q@4,S@3,V@3,P@5,T@4,V@4,R@5,E@6', 3, 'Miệng phun cứ 25 giây nổ một lần, đau cả địch lẫn cua.', 'Mở màn 32'),
  S(32, 'volcano_02', [1060, 265, 20, 1.65], 'U@1,C@5,U@2,V@3,O@4,N@5,U@3,Q@5,M@5,U@4,S@5,L@6', 3, 'Địch vào từ hai phía, tổ ở dưới cùng.', 'Mở màn 33'),
  S(33, 'volcano_03', [1120, 270, 20, 1.65], 'W@1,A@5,W@2,U@2,P@5,V@4,W@3,R@5,T@5,W@4,O@5,K@6', 3, 'Ba cửa vào, một đoạn cuối chung.', 'Mở Thử thách 13'),
  S(34, 'volcano_04', [1120, 275, 20, 1.7], 'X@1,Q@4,X@2,W@3,M@5,V@4,X@3,U@4,S@5,X@4,R@5,P@6,W@5', 3, 'Tổ nằm giữa bản đồ, đường cuộn quanh nó.', 'Mở màn 35'),
  S(35, 'volcano_05', [2000, 400, 20, 1.75], 'V@4,U@3,N@5,X@4,W@4,Q@5,O@5,V@5,U@5,X@5,S@6,BOSS7', 6, 'Hạ Người Khổng Lồ Than: đánh lúc nó đi qua miệng phun.', 'Mở vùng Đảo Bão'),
  S(36, 'storm_01', [1180, 285, 20, 1.75], 'Y@1,M@5,Y@2,V@4,P@5,X@4,Y@3,T@5,W@5,Y@4,Q@6,U@5', 3, 'Gió đổi mỗi đợt. Bệ cao cho tầm xa hơn 20%.', 'Mở màn 37'),
  S(37, 'storm_02', [2600, 230, 20, 1.8], 'Z@1,R@5,Y@3,Z@2,O@5,W@5,N@6,Z@3,S@5,X@5,M@6,Z@4', 3, 'Hai đường cắt nhau.', 'Mở Thử thách 14'),
  S(38, 'storm_03', [3000, 295, 20, 1.85], 'Y@3,Z@2,V@5,T@5,U@5,Z@3,P@6,X@5,Y@5,R@6,W@5,Z@5', 3, 'Hai đường đổi bên, hai tổ.', 'Mở màn 39'),
  S(39, 'storm_04', [2650, 415, 20, 1.9], 'M@5,Y@4,X@4,Z@3,Q@6,O@6,W@5,V@6,Z@4,U@6,Y@6,R@6,Z@5', 3, 'Ba đường dài ngắn khác nhau.', 'Mở màn cuối'),
  S(40, 'storm_05', [2800, 500, 20, 2], 'Y@3,M@4,Z@3,W@5,X@5,O@6,U@6,S@6,V@6,Z@5,Y@6,Z@6,BOSS8', 6, 'Hạ Vua Bão.', 'Trọn bản đồ 40 màn'),
];
/**
 * The first twenty stages teach the ten old foes and keep doing so on Normal. On the harder two,
 * a few of their waves (`wave:token`) make room for the newer foes, each about as heavy as what it replaces.
 */
const HARDER: Record<number, { hard: string; nightmare: string }> = {
  1: { hard: '4:P@1 6:P@1', nightmare: '3:P@1 5:P@1 6:P@1' },
  2: { hard: '4:P@1 8:Q@1', nightmare: '3:P@1 6:P@2 8:Q@1' },
  3: { hard: '4:P@1 8:Q@1', nightmare: '3:P@1 6:N@3 8:P@3' },
  4: { hard: '3:M@1 7:P@1 10:Q@2', nightmare: '3:P@2 5:Q@1 8:M@2 10:P@5' },
  5: { hard: '3:M@2 6:N@4 9:Q@2', nightmare: '3:N@3 5:Q@1 7:M@1 9:N@4' },
  6: { hard: '3:P@1 7:T@5 10:P@5', nightmare: '3:P@1 5:P@1 8:N@1 10:T@5' },
  7: { hard: '3:N@1 7:N@1 10:R@3', nightmare: '3:N@1 5:R@1 8:N@3 10:M@3' },
  8: { hard: '3:T@1 8:T@1 12:O@4', nightmare: '3:T@1 5:T@1 8:T@1 10:M@3 12:O@4' },
  9: { hard: '3:O@2 8:Q@1 12:N@4', nightmare: '3:Q@1 5:N@3 8:P@3 10:P@1 12:Q@2' },
  10: { hard: '3:N@1 7:O@2 11:M@4', nightmare: '3:T@1 5:M@1 7:T@3 9:Q@2 11:N@6' },
  11: { hard: '3:V@2 8:M@2 12:P@3', nightmare: '3:M@3 5:P@1 8:R@2 10:V@2 12:M@2' },
  12: { hard: '3:R@1 8:R@2 12:Q@1', nightmare: '3:R@1 5:R@1 8:V@1 10:R@4 12:Q@1' },
  13: { hard: '3:S@2 7:V@3 10:T@4 14:V@1', nightmare: '3:T@2 5:T@2 7:S@5 10:V@1 12:T@6 14:V@1' },
  14: { hard: '3:O@2 7:O@1 10:R@5 14:W@3', nightmare: '3:O@2 5:R@3 7:W@1 10:S@5 12:O@4 14:R@5' },
  15: { hard: '3:V@1 6:R@2 10:R@4 13:W@4', nightmare: '3:R@2 5:R@3 7:S@1 9:M@2 11:V@3 13:S@5' },
  16: { hard: '3:X@2 7:R@5 10:O@3 14:Y@3', nightmare: '3:R@3 5:O@2 7:Y@3 10:X@3 12:R@6 14:O@4' },
  17: { hard: '3:X@2 7:X@2 12:W@2 16:M@4', nightmare: '3:X@2 5:W@3 7:M@2 10:Y@1 12:X@2 14:X@4 16:W@4' },
  18: { hard: '3:U@2 7:X@2 12:Y@3 16:U@4', nightmare: '3:X@2 5:Y@2 7:T@4 10:U@4 12:X@4 14:Y@2 16:U@4' },
  19: { hard: '3:U@2 7:Y@2 12:Y@3 16:W@4', nightmare: '3:Y@2 5:Y@1 7:W@3 10:V@1 12:U@4 14:Y@2 16:Y@4' },
  20: { hard: '3:X@3 7:R@1 10:Z@1 14:Y@2 17:V@5', nightmare: '3:U@3 5:Y@1 7:R@1 9:V@2 11:R@3 13:X@3 15:U@5 17:Z@2' },
};
/** The waves of a stage on one difficulty. */
export function wavesOf(s: StageDef, d: Difficulty): string[] {
  const swaps = d === 'normal' ? undefined : HARDER[s.id]?.[d], out = [...s.waves];
  for (const x of swaps?.split(' ') ?? []) { const [at, token] = x.split(':'); out[Number(at) - 1] = token!; }
  return out;
}
export const STAGE_COUNT = STAGES.length;
export const stageById = (id: number): StageDef => STAGES[id - 1]!;

/** Crabs handed over for free, so the campaign never depends on a lucky pull. Epic and Mythic crabs are never given. */
export const CLEAR_GRANTS: Record<number, UnitId> = { 1: 'crab_guard', 2: 'crab_spitter', 3: 'crab_hexer', 6: 'crab_miner', 10: 'crab_frost', 12: 'crab_drummer', 22: 'crab_netter' };

export const WORLDS = [
  { biome: 'reef', name: 'Rạn San Hô', stages: [1, 2, 3, 4, 5] },
  { biome: 'dunes', name: 'Cồn Cát', stages: [6, 7, 8, 9, 10] },
  { biome: 'frost', name: 'Biển Băng', stages: [11, 12, 13, 14, 15] },
  { biome: 'abyss', name: 'Vực Sâu', stages: [16, 17, 18, 19, 20] },
  { biome: 'mangrove', name: 'Rừng Ngập Mặn', stages: [21, 22, 23, 24, 25] },
  { biome: 'wreck', name: 'Nghĩa Địa Tàu', stages: [26, 27, 28, 29, 30] },
  { biome: 'volcano', name: 'Miệng Lửa', stages: [31, 32, 33, 34, 35] },
  { biome: 'storm', name: 'Đảo Bão', stages: [36, 37, 38, 39, 40] },
] as const;
