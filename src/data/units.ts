import { WET } from './combos';
import { MAX_STARS, STAR_GAIN } from './rules';
import { SKILLS } from './stars';
import { UNIT_IDS, type Branch, type LevelStats, type Rarity, type Role, type UnitDef, type UnitId } from './types';

/**
 * L1/L2 multiply L0; L4/L5 multiply the branch's own L3. Nothing compounds.
 * Effects stay flat, except that a branch's acid, fire and thorns grow with its damage, and `by` spells out the rest.
 */
export const GROWTH = {
  base: [
    { damage: 1, period: 1, range: 0 },
    { damage: 1.35, period: 0.95, range: 5 },
    { damage: 1.8, period: 0.9, range: 10 },
  ],
  branch: [
    { damage: 1, period: 1, range: 0 },
    { damage: 1.4, period: 0.95, range: 5 },
    { damage: 1.95, period: 0.9, range: 10 },
  ],
} as const;

/** `by` replaces values level by level: rows 0-2 of the base form, or rows 3-5 of a branch. */
type Seed = Partial<LevelStats> & Pick<LevelStats, 'kind' | 'damage' | 'period' | 'range' | 'windup'> & { by?: readonly [Partial<LevelStats>, Partial<LevelStats>, Partial<LevelStats>] };
interface Row {
  name: string; rarity: Rarity; roles: readonly Role[]; role: string; blurb: string; maxCopies?: number;
  costs: UnitDef['costs'];
  base: Seed;
  a: Seed & { name: string; role: string; blurb: string };
  b: Seed & { name: string; role: string; blurb: string };
}

const SEEDS: Record<UnitId, Row> = {
  crab_brawler: {
    name: 'Cua Lính', rarity: 'common', roles: ['single', 'area'], role: 'Đánh gần, rẻ', blurb: 'Kẹp nhanh từng con sát đường.',
    costs: [100, 80, 150, 260, 430, 700],
    base: { kind: 'claw', damage: 20, period: 0.7, range: 95, windup: 0.12 },
    a: { name: 'Càng Quét', role: 'Quét nhóm sát đường', blurb: 'Vung càng trúng tối đa 5 con phía trước.', kind: 'cone', cone: 85, damage: 44, period: 0.65, range: 110, windup: 0.12, maxTargets: 5, secondary: 0.7 },
    b: { name: 'Càng Nghiền', role: 'Nghiền giáp, một mục tiêu', blurb: 'Đòn nặng, bỏ qua 35 điểm giáp.', kind: 'claw', damage: 122, period: 1, range: 108, windup: 0.2, pen: 0.35, heavy: true },
  },
  crab_guard: {
    name: 'Cua Khiên', rarity: 'common', roles: ['control'], role: 'Làm chậm nhóm gần', blurb: 'Quét khiên, làm chậm tối đa 3 con.',
    costs: [120, 90, 160, 280, 460, 740],
    base: { kind: 'cone', cone: 65, damage: 11, period: 1, range: 105, windup: 0.16, maxTargets: 3, slow: { pct: 0.2, dur: 1 } },
    a: { name: 'Vọng Thành', role: 'Làm chậm cả đàn', blurb: 'Quét rộng 5 con, làm chậm 35%.', kind: 'cone', cone: 80, damage: 28, period: 0.9, range: 125, windup: 0.16, maxTargets: 5, slow: { pct: 0.35, dur: 1.2 } },
    b: { name: 'Phá Giáp', role: 'Phá giáp cho cả đội', blurb: 'Mỗi đòn gỡ 25 điểm giáp trong 2 giây.', kind: 'claw', damage: 58, period: 0.85, range: 120, windup: 0.16, armorBreak: { pts: 0.25, dur: 2 } },
  },
  crab_artillery: {
    name: 'Cua Pháo', rarity: 'common', roles: ['area'], role: 'Nổ vùng, tầm xa', blurb: 'Bắn cầu vồng. Địch chạy nhanh có thể né.',
    costs: [180, 130, 220, 360, 570, 900],
    base: { kind: 'shell', damage: 26, period: 1.9, range: 150, windup: 0.26, radius: 28, maxTargets: 6 },
    a: { name: 'Pháo Chùm', role: 'Nổ lớn, dọn đàn', blurb: 'Vùng nổ rộng, trúng tối đa 10 con.', kind: 'shell', damage: 72, period: 1.9, range: 170, windup: 0.28, radius: 46, maxTargets: 10, secondary: 0.8 },
    b: { name: 'Đại Bác', role: 'Bắn tỉa giáp, tầm xa', blurb: 'Một phát nặng, bỏ qua 20 điểm giáp.', kind: 'shell', damage: 145, period: 1.9, range: 205, windup: 0.28, radius: 18, maxTargets: 3, secondary: 0.25, pen: 0.2, heavy: true },
  },
  crab_hexer: {
    name: 'Cua Pháp Sư', rarity: 'common', roles: ['single', 'area'], role: 'Axit ăn dần, khắc giáp', blurb: 'Axit bỏ qua nửa giáp, chặn hồi máu.',
    costs: [140, 100, 180, 310, 500, 800],
    base: { kind: 'bolt', damage: 12, period: 1.1, range: 130, windup: 0.2, speed: 320, dot: { dps: 9, dur: 3 } },
    a: { name: 'Đầm Độc', role: 'Axit cả vùng', blurb: 'Axit văng trúng tối đa 6 con.', kind: 'bolt', damage: 22, period: 1.3, range: 150, windup: 0.2, speed: 320, radius: 38, maxTargets: 6, dot: { dps: 18, dur: 3 } },
    b: { name: 'Ăn Mòn', role: 'Ăn giáp một mục tiêu', blurb: 'Axit mạnh, gỡ thêm 15 điểm giáp.', kind: 'bolt', damage: 38, period: 1, range: 150, windup: 0.2, speed: 320, dot: { dps: 36, dur: 4 }, armorBreak: { pts: 0.15, dur: 3 } },
  },
  crab_spitter: {
    name: 'Cua Phun Nước', rarity: 'common', roles: ['control', 'single'], role: 'Làm ướt, bắn nhanh', blurb: 'Tia nước nhanh, làm địch Ướt 4 giây.',
    costs: [90, 70, 140, 240, 400, 650],
    base: { kind: 'bolt', damage: 9, period: 0.5, range: 120, windup: 0.06, speed: 460, wet: WET },
    a: { name: 'Vòi Rồng', role: 'Phun quạt, đẩy lùi', blurb: 'Phun trúng 4 con phía trước, đẩy lùi 18.', kind: 'cone', cone: 40, damage: 30, period: 1.2, range: 130, windup: 0.16, maxTargets: 4, wet: WET, push: 18 },
    b: { name: 'Cao Áp', role: 'Bắn dồn một mục tiêu', blurb: 'Tia nước mảnh, bắn dồn dập một con.', kind: 'bolt', damage: 38, period: 0.45, range: 150, windup: 0.06, speed: 640, wet: WET },
  },
  crab_miner: {
    name: 'Cua Đặt Mìn', rarity: 'common', roles: ['area', 'single'], role: 'Đặt mìn lên đường', blurb: 'Cứ 4 giây đặt 1 mìn trong tầm, tối đa 3 quả. Hết đợt mìn còn nguyên.',
    costs: [120, 90, 160, 280, 460, 740],
    base: { kind: 'trap', damage: 55, period: 4, range: 110, windup: 0, radius: 30, maxTargets: 8, trap: { count: 1, max: 3 } },
    a: { name: 'Bãi Mìn', role: 'Rải nhiều mìn nhỏ', blurb: 'Mỗi lần đặt 2 mìn.', kind: 'trap', damage: 95, period: 4, range: 125, windup: 0, radius: 30, maxTargets: 8, trap: { count: 2, max: 6 }, by: [{}, { trap: { count: 2, max: 7 } }, { trap: { count: 2, max: 8 } }] },
    b: { name: 'Mìn Phá Giáp', role: 'Một mìn lớn, xé giáp', blurb: 'Một mìn lớn, bỏ qua 40 điểm giáp.', kind: 'trap', damage: 420, period: 5, range: 125, windup: 0, radius: 30, maxTargets: 8, pen: 0.4, heavy: true, trap: { count: 1, max: 3 } },
  },
  crab_drummer: {
    name: 'Cua Trống', rarity: 'common', roles: ['support'], role: 'Cua quanh nó đánh nhanh hơn', blurb: 'Cua trong tầm đánh nhanh hơn. Tự gõ yếu.',
    costs: [150, 110, 190, 320, 520, 840],
    base: { kind: 'nova', damage: 8, period: 1, range: 110, windup: 0.1, maxTargets: 3, secondary: 0.5, aura: { haste: 0.12 }, by: [{}, { aura: { haste: 0.14 } }, { aura: { haste: 0.16 } }] },
    a: { name: 'Nhịp Dồn', role: 'Đánh nhanh hơn nữa', blurb: 'Nhịp dồn: cua trong tầm đánh nhanh hơn hẳn.', kind: 'nova', damage: 20, period: 1, range: 120, windup: 0.1, maxTargets: 3, secondary: 0.5, aura: { haste: 0.2 }, by: [{}, { aura: { haste: 0.25 } }, { aura: { haste: 0.3 } }] },
    b: { name: 'Nhịp Nặng', role: 'Đánh đau hơn', blurb: 'Nhịp nặng: cua trong tầm đánh đau hơn.', kind: 'nova', damage: 20, period: 1, range: 120, windup: 0.1, maxTargets: 3, secondary: 0.5, aura: { damage: 0.18 }, by: [{}, { aura: { damage: 0.22 } }, { aura: { damage: 0.26 } }] },
  },
  crab_netter: {
    name: 'Cua Quăng Lưới', rarity: 'common', roles: ['control'], role: 'Trói đứng yên', blurb: 'Quăng lưới trói 1 con 0,8 giây.',
    costs: [130, 90, 170, 290, 470, 760],
    base: { kind: 'bolt', damage: 14, period: 3.2, range: 125, windup: 0.2, speed: 340, root: 0.8 },
    a: { name: 'Lưới Rộng', role: 'Trói cả nhóm', blurb: 'Lưới bung rộng, trói tối đa 4 con.', kind: 'bolt', damage: 30, period: 3.4, range: 140, windup: 0.2, speed: 340, radius: 40, maxTargets: 4, root: 0.8, by: [{}, { root: 0.9 }, { root: 1 }] },
    b: { name: 'Lưới Gai', role: 'Trói lâu, đâm liên tục', blurb: 'Trói 1 con 1,4 giây, gai đâm suốt 3 giây.', kind: 'bolt', damage: 60, period: 3, range: 145, windup: 0.2, speed: 380, root: 1.4, thorn: { dps: 40, dur: 3 } },
  },
  crab_frost: {
    name: 'Cua Băng', rarity: 'rare', roles: ['control', 'single'], role: 'Làm chậm một mục tiêu', blurb: 'Mũi băng làm chậm 25%.',
    costs: [160, 110, 200, 340, 550, 880],
    base: { kind: 'bolt', damage: 11, period: 1.1, range: 125, windup: 0.18, speed: 380, cold: true, slow: { pct: 0.25, dur: 1.2 } },
    a: { name: 'Băng Hà', role: 'Làm chậm cả vùng', blurb: 'Nổ băng trúng 6 con, làm chậm 40%.', kind: 'bolt', damage: 25, period: 1.3, range: 150, windup: 0.18, speed: 380, cold: true, radius: 38, maxTargets: 6, slow: { pct: 0.4, dur: 1.5 } },
    b: { name: 'Mũi Băng', role: 'Đâm đơn, phạt địch chậm', blurb: 'Thêm 25% sát thương lên địch đang bị chậm.', kind: 'bolt', damage: 68, period: 0.9, range: 165, windup: 0.16, speed: 520, cold: true, vsSlowed: 0.25 },
  },
  crab_sand: {
    name: 'Cua Lưỡi Cát', rarity: 'rare', roles: ['area', 'single'], role: 'Kim xuyên, nhanh', blurb: 'Kim bay thẳng, xuyên 2 con.',
    costs: [140, 100, 180, 310, 500, 810],
    base: { kind: 'pierce', damage: 18, period: 0.95, range: 145, windup: 0.12, speed: 720, maxTargets: 2, secondary: 0.6 },
    a: { name: 'Bão Kim', role: 'Xuyên cả hàng', blurb: 'Bắn dồn dập, xuyên 5 con.', kind: 'pierce', damage: 30, period: 0.7, range: 165, windup: 0.12, speed: 760, maxTargets: 5, secondary: 0.7 },
    b: { name: 'Kính Sa Mạc', role: 'Bắn tỉa tầm xa', blurb: 'Một mục tiêu, bỏ qua 25 điểm giáp.', kind: 'bolt', damage: 105, period: 1.15, range: 220, windup: 0.2, speed: 1100, pen: 0.25 },
  },
  crab_jeweler: {
    name: 'Cua Thợ Ngọc', rarity: 'rare', roles: ['income', 'support'], role: 'Kiếm xu, không đánh', blurb: 'Xong mỗi đợt được thêm xu. Đặt giữa đợt thì đợt đó chưa có.', maxCopies: 2,
    costs: [200, 120, 200, 320, 480, 700],
    base: { kind: 'none', damage: 0, period: 1, range: 130, windup: 0, income: 25, by: [{}, { income: 35 }, { income: 50 }] },
    a: { name: 'Kho Ngọc', role: 'Kiếm thật nhiều xu', blurb: 'Rương ngọc lớn, thêm nhiều xu mỗi đợt.', kind: 'none', damage: 0, period: 1, range: 130, windup: 0, income: 85, by: [{}, { income: 115 }, { income: 150 }] },
    b: { name: 'Thương Hội', role: 'Nâng cấp rẻ hơn', blurb: 'Mỗi đợt 55 xu. Cua trong tầm nâng cấp rẻ hơn.', kind: 'none', damage: 0, period: 1, range: 130, windup: 0, income: 55, discount: 0.08, by: [{}, { discount: 0.11 }, { discount: 0.14 }] },
  },
  crab_boomer: {
    name: 'Cua Phi Càng', rarity: 'rare', roles: ['area'], role: 'Càng bay đi rồi về', blurb: 'Càng bay thẳng rồi quay về, mỗi lượt trúng tối đa 4 con.',
    costs: [150, 110, 190, 320, 510, 820],
    base: { kind: 'boomerang', damage: 18, period: 1.4, range: 135, windup: 0.12, speed: 330, maxTargets: 4 },
    a: { name: 'Càng Lượn', role: 'Bay vòng quanh mình', blurb: 'Càng bay vòng quanh cua, trúng mọi con nó chạm.', kind: 'sweep', damage: 40, period: 1.1, range: 95, windup: 0, maxTargets: 99, arms: 1 },
    b: { name: 'Càng Nặng', role: 'Lượt về chém nặng', blurb: 'Lượt về mạnh thêm 60%.', kind: 'boomerang', damage: 80, period: 1.6, range: 165, windup: 0.16, speed: 330, maxTargets: 4, back: 0.6, heavy: true },
  },
  crab_lava: {
    name: 'Cua Dung Nham', rarity: 'rare', roles: ['area'], role: 'Đổ vũng lửa lên đường', blurb: 'Vũng lửa cháy 4 giây trên đường, tối đa 2 vũng.',
    costs: [170, 120, 210, 350, 560, 900],
    base: { kind: 'pool', damage: 14, period: 3.5, range: 130, windup: 0.24, radius: 30, maxTargets: 99, pool: { radius: 30, dur: 4, max: 2 } },
    a: { name: 'Hồ Lửa', role: 'Vũng rộng, cháy lâu', blurb: 'Vũng lửa rộng hơn, cháy 5 giây.', kind: 'pool', damage: 34, period: 3.5, range: 140, windup: 0.24, radius: 46, maxTargets: 99, pool: { radius: 46, dur: 5, max: 2 } },
    b: { name: 'Phun Trào', role: 'Đạn nổ, gây Cháy', blurb: 'Bom dung nham nổ rồi gây Cháy 3 giây.', kind: 'shell', damage: 140, period: 2.4, range: 170, windup: 0.28, radius: 30, maxTargets: 6, burn: { dps: 20, dur: 3 } },
  },
  crab_hunter: {
    name: 'Cua Thợ Săn', rarity: 'rare', roles: ['single', 'support'], role: 'Đánh dấu, bắn xa', blurb: 'Con bị đánh dấu chịu thêm 10% sát thương. Thấy địch chui cát.',
    costs: [160, 110, 200, 340, 550, 880],
    base: { kind: 'bolt', damage: 30, period: 1.8, range: 190, windup: 0.22, speed: 900, mark: { pct: 0.1, dur: 3 }, reveal: true },
    a: { name: 'Điểm Huyệt', role: 'Đánh dấu 3 con', blurb: 'Mỗi lượt bắn 3 con, đánh dấu mạnh hơn.', kind: 'bolt', damage: 45, period: 1.8, range: 200, windup: 0.22, speed: 900, volley: 3, secondary: 0.5, mark: { pct: 0.18, dur: 4 }, reveal: true, by: [{}, { mark: { pct: 0.21, dur: 4 } }, { mark: { pct: 0.24, dur: 4 } }] },
    b: { name: 'Kết Liễu', role: 'Hạ con sắp chết', blurb: 'Giết ngay địch thường gần cạn máu. Trùm dưới 30% máu chịu thêm 30%.', kind: 'bolt', damage: 145, period: 1.8, range: 230, windup: 0.26, speed: 1100, heavy: true, mark: { pct: 0.1, dur: 3 }, reveal: true, execute: { at: 0.1, boss: 0.3 }, by: [{}, { execute: { at: 0.12, boss: 0.3 } }, { execute: { at: 0.14, boss: 0.3 } }] },
  },
  crab_coral: {
    name: 'Cua San Hô', rarity: 'rare', roles: ['support'], role: 'Che cho cua quanh nó', blurb: 'Cua trong tầm bị phá nhịp chỉ chịu nửa thời gian.',
    costs: [150, 100, 180, 300, 480, 770],
    base: { kind: 'bolt', damage: 14, period: 1, range: 120, windup: 0.16, speed: 360, aura: { steady: 0.5 } },
    a: { name: 'Rạn Chắn', role: 'Miễn phá nhịp, tầm xa hơn', blurb: 'Cua trong tầm không bị phá nhịp và đánh xa hơn.', kind: 'bolt', damage: 35, period: 1, range: 130, windup: 0.16, speed: 360, aura: { calm: true, range: 0.06 }, by: [{}, { aura: { calm: true, range: 0.08 } }, { aura: { calm: true, range: 0.1 } }] },
    b: { name: 'Hồi Tổ', role: 'Vá lại tổ', blurb: 'Đợt nào không lọt con nào thì tổ hồi 1 máu.', kind: 'bolt', damage: 45, period: 1, range: 130, windup: 0.16, speed: 360, aura: { steady: 0.5 }, mend: 4, by: [{}, { mend: 5 }, { mend: 6 }] },
  },
  crab_bubble: {
    name: 'Cua Bọt', rarity: 'rare', roles: ['control', 'single'], role: 'Nhốt bọt, vỡ theo % máu', blurb: 'Nhốt 1 con 1 giây rồi vỡ, mất 5% máu tối đa.',
    costs: [170, 120, 210, 350, 560, 900],
    base: { kind: 'bolt', damage: 10, period: 4, range: 130, windup: 0.24, speed: 220, bubble: { dur: 1, pct: 0.05, cap: 150, bossPct: 0, bossCap: 0 } },
    a: { name: 'Bọt Chùm', role: 'Nhốt 3 con', blurb: 'Thổi 3 bọt một lúc, mỗi bọt lấy 6% máu.', kind: 'bolt', damage: 25, period: 4.2, range: 145, windup: 0.24, speed: 220, volley: 3, bubble: { dur: 1, pct: 0.06, cap: 220, bossPct: 0, bossCap: 0 }, by: [{}, { bubble: { dur: 1, pct: 0.06, cap: 290, bossPct: 0, bossCap: 0 } }, { bubble: { dur: 1, pct: 0.06, cap: 380, bossPct: 0, bossCap: 0 } }] },
    b: { name: 'Bọt Nén', role: 'Một bọt thật đau', blurb: 'Một bọt lấy 14% máu. Trùm mất 1%.', kind: 'bolt', damage: 40, period: 4.5, range: 150, windup: 0.24, speed: 220, bubble: { dur: 1, pct: 0.14, cap: 650, bossPct: 0.01, bossCap: 180 }, by: [{}, { bubble: { dur: 1, pct: 0.14, cap: 850, bossPct: 0.01, bossCap: 180 } }, { bubble: { dur: 1, pct: 0.14, cap: 1100, bossPct: 0.01, bossCap: 180 } }] },
  },
  crab_urchin: {
    name: 'Cua Nhím', rarity: 'rare', roles: ['area'], role: 'Bắn gai quanh mình', blurb: 'Gai bắn mọi hướng, trúng tối đa 8 con.',
    costs: [140, 100, 180, 310, 500, 810],
    base: { kind: 'nova', damage: 13, period: 1.2, range: 85, windup: 0.14, maxTargets: 8 },
    a: { name: 'Bão Gai', role: 'Gai dày, trúng cả đàn', blurb: 'Gai dài đều, trúng tối đa 12 con.', kind: 'nova', damage: 40, period: 1, range: 105, windup: 0.14, maxTargets: 12 },
    b: { name: 'Dồn Gai', role: 'Ít con thì càng đau', blurb: 'Một lượng sát thương lớn chia đều cho số con trúng.', kind: 'nova', damage: 230, period: 1.3, range: 95, windup: 0.18, maxTargets: 8, shared: true, heavy: true },
  },
  crab_storm: {
    name: 'Cua Sấm Sét', rarity: 'epic', roles: ['area', 'single'], role: 'Sét nhảy dây', blurb: 'Sét nhảy qua 3 con.',
    costs: [210, 140, 240, 400, 650, 1040],
    base: { kind: 'chain', damage: 20, period: 1.4, range: 135, windup: 0.22, maxTargets: 3, secondary: 0.6, bounce: 70 },
    a: { name: 'Giông Tố', role: 'Sét lan cả đàn', blurb: 'Nhảy 6 con, mỗi bước xa hơn.', kind: 'chain', damage: 50, period: 1.35, range: 155, windup: 0.22, maxTargets: 6, secondary: 0.65, bounce: 85 },
    b: { name: 'Lôi Kích', role: 'Sét đơn cực mạnh', blurb: 'Cứ phát thứ 3 mạnh thêm 50%.', kind: 'chain', damage: 125, period: 1.6, range: 180, windup: 0.24, maxTargets: 1, nth: { every: 3, bonus: 0.5 }, heavy: true },
  },
  crab_mirror: {
    name: 'Cua Gương', rarity: 'epic', roles: ['single', 'area'], role: 'Chép đòn cua mạnh kế bên', blurb: 'Chép đòn của cua đắt nhất đứng gần, mạnh từ 40%.', maxCopies: 2,
    costs: [220, 150, 250, 420, 680, 1080],
    base: { kind: 'echo', damage: 12, period: 1, range: 100, windup: 0.14, echo: { share: 0.4, count: 1, effects: false }, by: [{}, { echo: { share: 0.44, count: 1, effects: false } }, { echo: { share: 0.48, count: 1, effects: false } }] },
    a: { name: 'Gương Đôi', role: 'Chép 2 loại cua', blurb: 'Chép 2 con khác loại cùng lúc. Chỉ chép sát thương.', kind: 'echo', damage: 12, period: 1, range: 100, windup: 0.14, echo: { share: 0.38, count: 2, effects: false }, by: [{}, { echo: { share: 0.44, count: 2, effects: false } }, { echo: { share: 0.5, count: 2, effects: false } }] },
    b: { name: 'Gương Thật', role: 'Chép gần như y hệt', blurb: 'Chép 1 con, cả hiệu ứng kèm theo đòn đánh.', kind: 'echo', damage: 12, period: 1, range: 100, windup: 0.14, echo: { share: 0.75, count: 1, effects: true }, by: [{}, { echo: { share: 0.85, count: 1, effects: true } }, { echo: { share: 0.95, count: 1, effects: true } }] },
  },
  crab_brood: {
    name: 'Cua Chúa Đàn', rarity: 'epic', roles: ['control', 'single'], role: 'Thả cua con chặn đường', blurb: 'Thả cua con ra đường. Mỗi con chặn 1 địch và đánh nhau với nó.',
    costs: [220, 150, 250, 420, 680, 1080],
    base: { kind: 'brood', damage: 12, period: 7, range: 125, windup: 0, minion: { hp: 120, max: 2, block: 1 }, by: [{}, { minion: { hp: 150, max: 2, block: 1 } }, { minion: { hp: 190, max: 2, block: 1 } }] },
    a: { name: 'Binh Đoàn', role: 'Bốn cua con', blurb: 'Tối đa 4 cua con trâu hơn.', kind: 'brood', damage: 28, period: 7, range: 135, windup: 0, minion: { hp: 220, max: 4, block: 1 }, by: [{}, { minion: { hp: 300, max: 4, block: 1 } }, { minion: { hp: 420, max: 4, block: 1 } }] },
    b: { name: 'Cận Vệ', role: 'Một hộ vệ lớn chặn 3', blurb: 'Một hộ vệ rất trâu, chặn 3 địch. Gục thì 14 giây sau trở lại.', kind: 'brood', damage: 85, period: 14, range: 135, windup: 0, heavy: true, minion: { hp: 1400, max: 1, block: 3, big: true }, by: [{}, { minion: { hp: 2000, max: 1, block: 3, big: true } }, { minion: { hp: 2800, max: 1, block: 3, big: true } }] },
  },
  crab_whirl: {
    name: 'Cua Xoáy Nước', rarity: 'epic', roles: ['control', 'area'], role: 'Kéo địch lùi lại', blurb: 'Xoáy nước kéo tối đa 5 con lùi 55 và làm Ướt.',
    costs: [210, 140, 240, 400, 650, 1040],
    base: { kind: 'whirl', damage: 20, period: 7, range: 130, windup: 0.3, radius: 45, maxTargets: 5, wet: WET, push: 55 },
    a: { name: 'Vực Xoáy', role: 'Kéo cả đàn', blurb: 'Vùng xoáy rộng, kéo tối đa 10 con lùi 85.', kind: 'whirl', damage: 70, period: 7, range: 145, windup: 0.3, radius: 70, maxTargets: 10, wet: WET, push: 85 },
    b: { name: 'Hút Nát', role: 'Giữ lại rồi nghiền', blurb: 'Giữ chân 1,2 giây và nghiền tối đa 5 con trong 2 giây.', kind: 'whirl', damage: 90, period: 6.5, range: 145, windup: 0.3, radius: 45, maxTargets: 5, wet: WET, root: 1.2, crush: { dps: 90, dur: 2 } },
  },
  crab_prism: {
    name: 'Cua Lăng Kính', rarity: 'epic', roles: ['single'], role: 'Tia càng lâu càng mạnh', blurb: 'Tia sáng bám một con, 4 giây sau mạnh gấp đôi. Đổi con thì tính lại.',
    costs: [230, 150, 260, 430, 700, 1120],
    base: { kind: 'beam', damage: 26, period: 1, range: 145, windup: 0, beam: { arms: 1, to: 2, over: 4 } },
    a: { name: 'Tán Xạ', role: 'Ba tia, ba mục tiêu', blurb: 'Ba tia bám ba con khác nhau, mỗi tia mạnh dần tới gấp 1,8.', kind: 'beam', damage: 48, period: 1, range: 155, windup: 0, volley: 3, beam: { arms: 3, to: 1.8, over: 4 } },
    b: { name: 'Hội Tụ', role: 'Đốt xuyên trùm', blurb: 'Một tia, 5 giây sau mạnh gấp ba.', kind: 'beam', damage: 62, period: 1, range: 175, windup: 0, beam: { arms: 1, to: 3, over: 5 } },
  },
  crab_hourglass: {
    name: 'Cua Đồng Hồ Cát', rarity: 'epic', roles: ['support', 'control'], role: 'Tua nhanh cả nhóm', blurb: 'Cứ 12 giây, cua trong tầm đánh nhanh thêm 35% trong 3 giây.', maxCopies: 2,
    costs: [230, 150, 260, 430, 700, 1120],
    base: { kind: 'bolt', damage: 12, period: 1.2, range: 115, windup: 0.18, speed: 360, surge: { haste: 0.35, dur: 3, every: 12 } },
    a: { name: 'Tua Nhanh', role: 'Tua nhanh hơn, lâu hơn', blurb: 'Cứ 11 giây, cua trong tầm đánh nhanh hẳn lên trong 4 giây.', kind: 'bolt', damage: 30, period: 1.2, range: 130, windup: 0.18, speed: 360, surge: { haste: 0.45, dur: 4, every: 11 }, by: [{}, { surge: { haste: 0.52, dur: 4, every: 11 } }, { surge: { haste: 0.6, dur: 4, every: 11 } }] },
    b: { name: 'Ngưng Đọng', role: 'Đóng băng mọi địch quanh nó', blurb: 'Cứ 12 giây, đóng băng mọi địch thường trong tầm.', kind: 'bolt', damage: 30, period: 1.2, range: 130, windup: 0.18, speed: 360, stasis: { dur: 1.2, every: 12 }, by: [{}, { stasis: { dur: 1.4, every: 12 } }, { stasis: { dur: 1.6, every: 12 } }] },
  },
  crab_ronin: {
    name: 'Cua Lãng Khách', rarity: 'epic', roles: ['area', 'single'], role: 'Lướt chém cả hàng', blurb: 'Lướt một đường thẳng, chém tối đa 6 con rồi về chỗ.',
    costs: [210, 140, 240, 400, 650, 1040],
    base: { kind: 'dash', damage: 50, period: 3, range: 140, windup: 0.22, maxTargets: 6 },
    a: { name: 'Trảm Đàn', role: 'Chém đàn, hồi chiêu', blurb: 'Chém tối đa 12 con. Hạ 3 con một lượt thì hồi nửa chiêu.', kind: 'dash', damage: 125, period: 2.8, range: 155, windup: 0.22, maxTargets: 12, refund: { kills: 3, share: 0.5 } },
    b: { name: 'Nhất Kích', role: 'Tích lực, một nhát', blurb: 'Tích lực tới khi đủ hạ con nó nhắm, lâu nhất 8 giây, rồi chém một nhát.', kind: 'charge', damage: 120, period: 1, range: 165, windup: 0.2, heavy: true, charge: 8 },
  },
  crab_eclipse: {
    name: 'Cua Nhật Thực', rarity: 'mythic', roles: ['area', 'single'], role: 'Cầu phép nổ', blurb: 'Cầu nhật thực trúng 4 con.', maxCopies: 1,
    costs: [280, 180, 300, 500, 810, 1300],
    base: { kind: 'bolt', damage: 42, period: 2, range: 145, windup: 0.28, speed: 260, radius: 24, maxTargets: 4 },
    a: { name: 'Nhật Diệm', role: 'Nổ vùng phép', blurb: 'Quầng lửa trúng tối đa 8 con.', kind: 'bolt', damage: 92, period: 1.85, range: 170, windup: 0.28, speed: 280, radius: 42, maxTargets: 8, secondary: 0.8 },
    b: { name: 'Nguyệt Thực', role: 'Dồn một mục tiêu', blurb: 'Đánh liên tiếp một con: +8% mỗi đòn, tối đa 32%.', kind: 'bolt', damage: 130, period: 2, range: 190, windup: 0.28, speed: 320, ramp: { step: 0.08, cap: 0.32 } },
  },
  crab_beacon: {
    name: 'Cua Hải Đăng', rarity: 'mythic', roles: ['area', 'support'], role: 'Quét sáng cả bản đồ', blurb: 'Chùm sáng quay hết bản đồ, 7 giây một vòng, trúng mọi con một lần. Thấy địch chui cát.', maxCopies: 1,
    costs: [300, 190, 320, 530, 860, 1380],
    base: { kind: 'sweep', damage: 38, period: 7, range: 250, windup: 0, maxTargets: 99, arms: 1, everywhere: true, reveal: true },
    a: { name: 'Đèn Bão', role: 'Hai chùm sáng', blurb: 'Hai chùm đối nhau, mỗi vòng trúng mọi con hai lần.', kind: 'sweep', damage: 85, period: 7, range: 250, windup: 0, maxTargets: 99, arms: 2, everywhere: true, reveal: true },
    b: { name: 'Tia Phán Xét', role: 'Đốt con trâu nhất', blurb: 'Khóa con trâu nhất ở bất kỳ đâu. Đổi mục tiêu mất 1 giây.', kind: 'beam', damage: 115, period: 1, range: 250, windup: 0, everywhere: true, reveal: true, beam: { arms: 1, to: 1, over: 1, aim: 1 } },
  },
  crab_leviathan: {
    name: 'Cua Long Vương', rarity: 'mythic', roles: ['area', 'control'], role: 'Gọi sóng quét ngược đường', blurb: 'Sóng chạy từ tổ ngược ra cửa, trúng mọi con và làm Ướt.', maxCopies: 1,
    costs: [300, 190, 320, 530, 860, 1380],
    base: { kind: 'tide', damage: 95, period: 14, range: 250, windup: 0, maxTargets: 99, everywhere: true, wet: WET },
    a: { name: 'Đại Hồng Thủy', role: 'Sóng lớn đẩy lùi', blurb: 'Sóng lớn hơn, đẩy địch thường lùi 40.', kind: 'tide', damage: 240, period: 14, range: 250, windup: 0, maxTargets: 99, everywhere: true, wet: WET, push: 40 },
    b: { name: 'Long Tức', role: 'Thở nước quanh mình', blurb: 'Thở một luồng rộng trong 2 giây, sát thương chia cho tối đa 5 con.', kind: 'breath', cone: 70, damage: 210, period: 7, range: 165, windup: 0.3, maxTargets: 5, shared: true, wet: WET, breath: 2 },
  },
  crab_abyss: {
    name: 'Cua Vực Thẳm', rarity: 'mythic', roles: ['single', 'area'], role: 'Nuốt địch để mạnh lên', blurb: 'Cứ 12 giây nuốt 1 địch thường còn dưới 400 máu. Mỗi lần nuốt đánh đau thêm 3%, tối đa 45%.', maxCopies: 1,
    costs: [320, 200, 340, 560, 900, 1440],
    base: { kind: 'bolt', damage: 40, period: 1.6, range: 140, windup: 0.24, speed: 300, devour: { every: 12, below: 400 } },
    a: { name: 'Háu Ăn', role: 'Nuốt con to hơn, mau hơn', blurb: 'Cứ 9 giây nuốt một con, nuốt được cả con rất trâu.', kind: 'bolt', damage: 95, period: 1.6, range: 155, windup: 0.24, speed: 300, devour: { every: 9, below: 900 }, by: [{}, { devour: { every: 9, below: 1300 } }, { devour: { every: 9, below: 1900 } }] },
    b: { name: 'Hố Đen', role: 'Hút cả đàn vào một chỗ', blurb: 'Cứ 16 giây mở hố 3 giây, hút địch thường lại và nghiền chúng. Vẫn nuốt như cũ.', kind: 'bolt', damage: 95, period: 1.8, range: 170, windup: 0.24, speed: 300, devour: { every: 12, below: 400 }, hole: { every: 16, dur: 3, radius: 80, dps: 130 } },
  },
};

const full = (s: Seed): LevelStats => ({ maxTargets: 1, secondary: 1, ...s });
const strip = ({ name: _n, role: _r, blurb: _b, ...s }: Seed & { name: string; role: string; blurb: string }): Seed => s;
const round = (v: number, d = 4) => Number(v.toFixed(d));

function grow({ by, ...seed }: Seed, step: number, branch: boolean): LevelStats {
  const s = full({ ...seed, ...by?.[step] }), g = (branch ? GROWTH.branch : GROWTH.base)[step]!, up = (x: { dps: number; dur: number }) => ({ dps: round(x.dps * (branch ? g.damage : 1)), dur: x.dur });
  return {
    ...s,
    damage: round(s.damage * g.damage), period: round(s.period * g.period), range: s.range + g.range,
    ...(s.dot ? { dot: up(s.dot) } : {}), ...(s.burn ? { burn: up(s.burn) } : {}), ...(s.thorn ? { thorn: up(s.thorn) } : {}),
    ...(s.crush ? { crush: up(s.crush) } : {}), ...(s.hole ? { hole: { ...s.hole, dps: round(s.hole.dps * (branch ? g.damage : 1)) } } : {}),
  };
}

function expand(row: Row, branch: Branch): LevelStats[] {
  return [...GROWTH.base.map((_, i) => grow(row.base, i, false)), ...GROWTH.branch.map((_, i) => grow(strip(row[branch]), i, true))];
}

export const UNITS: Record<UnitId, UnitDef> = Object.fromEntries(UNIT_IDS.map((id) => {
  const r = SEEDS[id];
  const info = (b: Branch) => ({ name: r[b].name, role: r[b].role, blurb: r[b].blurb });
  return [id, {
    id, name: r.name, rarity: r.rarity, roles: r.roles, role: r.role, blurb: r.blurb, costs: r.costs, maxCopies: r.maxCopies ?? 4,
    branches: { a: info('a'), b: info('b') },
    levels: { a: expand(r, 'a'), b: expand(r, 'b') },
  } satisfies UnitDef];
})) as unknown as Record<UnitId, UnitDef>;

export const COMMONS: readonly UnitId[] = UNIT_IDS.filter((id) => UNITS[id].rarity === 'common');
export const RARITY_NAME: Record<Rarity, string> = { common: 'Thường', rare: 'Hiếm', epic: 'Sử thi', mythic: 'Thần thoại' };

export const isUnitId = (v: unknown): v is UnitId => typeof v === 'string' && (UNIT_IDS as readonly string[]).includes(v);

const STARRED = new Map<string, LevelStats>();
/** Stats of a crab at a level, on a branch, with its stars applied. The same arguments always return the same object. */
export function statsOf(id: UnitId, level: number, branch: Branch | null, star = 1): LevelStats {
  const plain = UNITS[id].levels[branch ?? 'a'][level]!;
  if (star <= 1) return plain;
  const key = `${id}|${level}|${branch ?? '-'}|${star}`;
  let s = STARRED.get(key);
  if (!s) { s = starred(id, plain, Math.min(MAX_STARS, star)); STARRED.set(key, s); }
  return s;
}
/** Two and four stars raise damage, or reach for supports, or coins for earners; three and five add the skill's own changes on top. */
function starred(id: UnitId, plain: LevelStats, star: number): LevelStats {
  const steps = star >= 4 ? 2 : 1, up = 1 + STAR_GAIN.damage * steps, lift = (x: { dps: number; dur: number }) => ({ dps: round(x.dps * up), dur: x.dur });
  let s: LevelStats = plain.income ? { ...plain, income: Math.round(plain.income * (1 + STAR_GAIN.income * steps)) }
    : isSupport(id) ? { ...plain, range: plain.range + STAR_GAIN.range * steps }
    : { ...plain, damage: round(plain.damage * up), ...(plain.dot ? { dot: lift(plain.dot) } : {}), ...(plain.burn ? { burn: lift(plain.burn) } : {}), ...(plain.thorn ? { thorn: lift(plain.thorn) } : {}), ...(plain.crush ? { crush: lift(plain.crush) } : {}),
        ...(plain.hole ? { hole: { ...plain.hole, dps: round(plain.hole.dps * up) } } : {}), ...(plain.minion ? { minion: { ...plain.minion, hp: Math.round(plain.minion.hp * up) } } : {}), ...(plain.echo ? { echo: { ...plain.echo, share: round(plain.echo.share * up) } } : {}) };
  if (star >= 3) s = { ...s, ...SKILLS[id].three.stats?.(s) };
  if (star >= 5) s = { ...s, ...SKILLS[id].five.stats?.(s) };
  return s;
}

/** Crabs a mirror cannot copy: other mirrors, everyone whose worth is not an attack, and the mythic ones. */
export const canCopy = (id: UnitId): boolean => UNITS[id].rarity !== 'mythic' && !['crab_mirror', 'crab_drummer', 'crab_jeweler', 'crab_hourglass'].includes(id);
const ECHOES = new Map<string, LevelStats>();
/** Stats of a copied crab as a mirror fights with them. Lasting effects only come along when the mirror is a true one. */
export function echoOf(id: UnitId, level: number, branch: Branch | null, star: number, share: number, effects: boolean): LevelStats {
  const key = `${id}|${level}|${branch ?? '-'}|${star}|${share}|${effects}`, old = ECHOES.get(key);
  if (old) return old;
  const { aura: _a, mend: _m, dot, burn, thorn, crush, bubble, minion, slow, armorBreak, wet, cold, root, push, mark, execute, reveal, ...hit } = statsOf(id, level, branch, star), cut = (x: { dps: number; dur: number }) => ({ dps: round(x.dps * share), dur: x.dur });
  const s: LevelStats = {
    ...hit, damage: round(hit.damage * share), ...(minion ? { minion: { ...minion, hp: Math.round(minion.hp * share) } } : {}),
    ...(effects ? {
      ...(slow && { slow }), ...(armorBreak && { armorBreak }), ...(wet && { wet }), ...(cold && { cold }), ...(root && { root }), ...(push && { push }), ...(mark && { mark }), ...(execute && { execute }), ...(reveal && { reveal }),
      ...(dot && { dot: cut(dot) }), ...(burn && { burn: cut(burn) }), ...(thorn && { thorn: cut(thorn) }), ...(crush && { crush: cut(crush) }),
      ...(bubble && { bubble: { ...bubble, pct: round(bubble.pct * share), cap: round(bubble.cap * share), bossPct: round(bubble.bossPct * share), bossCap: round(bubble.bossCap * share) } }),
    } : {}),
  };
  ECHOES.set(key, s);
  return s;
}
export const isSupport = (id: UnitId): boolean => UNITS[id].roles[0] === 'support';
export const formOf = (id: UnitId, branch: Branch | null): string => `${id}_${branch ?? 'base'}`;
export const formName = (id: UnitId, branch: Branch | null): string => (branch ? UNITS[id].branches[branch].name : UNITS[id].name);
/** Price of reaching a level: 0 places the crab. */
export const costTo = (id: UnitId, level: number): number => UNITS[id].costs[level] ?? Infinity;

/** Seconds between two rounds of an attack that only works `dur` seconds of each. */
const uptime = (dur: number, period: number) => Math.min(1, dur / period);
/** Damage per second against one target with no armor, with every lasting effect kept alive. Never counts splash or shares of health. */
export function singleDps(s: LevelStats): number {
  if (s.kind === 'none') return 0;
  if (s.kind === 'pool') return s.damage * uptime(s.pool!.dur, s.period);
  // A guard fights as long as it stands, whatever the wait for the next one; a ray is judged at full strength.
  if (s.kind === 'brood') return s.damage;
  if (s.kind === 'beam') return (s.damage * s.beam!.to) / s.period;
  if (s.kind === 'breath') return s.damage * uptime(s.breath!, s.period);
  const nth = s.nth ? 1 + s.nth.bonus / s.nth.every : 1, legs = s.kind === 'boomerang' ? 2 + (s.back ?? 0) : 1, many = (s.kind === 'sweep' ? s.arms ?? 1 : 1) * (s.trap?.count ?? 1);
  return (s.damage * nth * legs * many) / s.period + (s.dot?.dps ?? 0) + (s.burn ? s.burn.dps * uptime(s.burn.dur, s.period) : 0) + (s.thorn ? s.thorn.dps * uptime(s.thorn.dur, s.period) : 0) + (s.crush ? s.crush.dps * uptime(s.crush.dur, s.period) : 0);
}
/** Damage per second when every allowed target is hit at once; attacks without a limit count eight. */
export function areaDps(s: LevelStats): number {
  const n = Math.min(8, Math.max(s.maxTargets, s.volley ?? 1));
  if (s.shared) return singleDps(s);
  if (s.kind === 'pool') return singleDps(s) * n;
  if (s.kind === 'brood') return s.damage * s.minion!.max;
  const lasting = s.radius || s.volley ? n : 1;
  const over = (s.dot?.dps ?? 0) + (s.burn ? s.burn.dps * uptime(s.burn.dur, s.period) : 0) + (s.thorn ? s.thorn.dps * uptime(s.thorn.dur, s.period) : 0) + (s.crush ? s.crush.dps * uptime(s.crush.dur, s.period) : 0);
  return (singleDps(s) - over) * (1 + (n - 1) * s.secondary) + over * lasting;
}
