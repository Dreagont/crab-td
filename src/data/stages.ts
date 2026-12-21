import type { StageDef, UnitId } from './types';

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
  S(20, 'abyss_05', [980, 235, 20, 1.45], 'A@4,C@4,D@4,G@4,I@4,J@3,B@5,K@3,H@5,L@4,F@5,J@4,K@4,I@5,L@5,E@5,L@5,BOSS4', 16, 'Hạ Vua Thủy Triều.', 'Thêm 10 vé gọi'),
];
export const STAGE_COUNT = STAGES.length;
export const stageById = (id: number): StageDef => STAGES[id - 1]!;

/** Crabs handed over for free, so the campaign never depends on a lucky pull. Epic and Mythic crabs are never given. */
export const CLEAR_GRANTS: Record<number, UnitId> = { 1: 'crab_guard', 2: 'crab_spitter', 3: 'crab_hexer', 6: 'crab_miner', 10: 'crab_frost', 12: 'crab_drummer' };

export const WORLDS = [
  { biome: 'reef', name: 'Rạn San Hô', stages: [1, 2, 3, 4, 5] },
  { biome: 'dunes', name: 'Cồn Cát', stages: [6, 7, 8, 9, 10] },
  { biome: 'frost', name: 'Biển Băng', stages: [11, 12, 13, 14, 15] },
  { biome: 'abyss', name: 'Vực Sâu', stages: [16, 17, 18, 19, 20] },
] as const;
