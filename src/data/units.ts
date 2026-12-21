import { MAX_STARS, STAR_GAIN } from './rules';
import { SKILLS } from './stars';
import { UNIT_IDS, type Branch, type LevelStats, type Rarity, type Role, type UnitDef, type UnitId } from './types';

/**
 * L1/L2 multiply L0; L4/L5 multiply the branch's own L3. Nothing compounds.
 * Effects stay flat, except that a branch's acid grows with its damage.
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

type Seed = Partial<LevelStats> & Pick<LevelStats, 'kind' | 'damage' | 'period' | 'range' | 'windup'>;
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
    b: { name: 'Càng Nghiền', role: 'Nghiền giáp, một mục tiêu', blurb: 'Đòn nặng, bỏ qua 35 điểm giáp.', kind: 'claw', damage: 122, period: 1, range: 108, windup: 0.2, pen: 0.35 },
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
    b: { name: 'Đại Bác', role: 'Bắn tỉa giáp, tầm xa', blurb: 'Một phát nặng, bỏ qua 20 điểm giáp.', kind: 'shell', damage: 145, period: 1.9, range: 205, windup: 0.28, radius: 18, maxTargets: 3, secondary: 0.25, pen: 0.2 },
  },
  crab_hexer: {
    name: 'Cua Pháp Sư', rarity: 'common', roles: ['single', 'area'], role: 'Axit ăn dần, khắc giáp', blurb: 'Axit bỏ qua nửa giáp, chặn hồi máu.',
    costs: [140, 100, 180, 310, 500, 800],
    base: { kind: 'bolt', damage: 12, period: 1.1, range: 130, windup: 0.2, speed: 320, dot: { dps: 9, dur: 3 } },
    a: { name: 'Đầm Độc', role: 'Axit cả vùng', blurb: 'Axit văng trúng tối đa 6 con.', kind: 'bolt', damage: 22, period: 1.3, range: 150, windup: 0.2, speed: 320, radius: 38, maxTargets: 6, dot: { dps: 18, dur: 3 } },
    b: { name: 'Ăn Mòn', role: 'Ăn giáp một mục tiêu', blurb: 'Axit mạnh, gỡ thêm 15 điểm giáp.', kind: 'bolt', damage: 38, period: 1, range: 150, windup: 0.2, speed: 320, dot: { dps: 36, dur: 4 }, armorBreak: { pts: 0.15, dur: 3 } },
  },
  crab_frost: {
    name: 'Cua Băng', rarity: 'rare', roles: ['control', 'single'], role: 'Làm chậm một mục tiêu', blurb: 'Mũi băng làm chậm 25%.',
    costs: [160, 110, 200, 340, 550, 880],
    base: { kind: 'bolt', damage: 11, period: 1.1, range: 125, windup: 0.18, speed: 380, slow: { pct: 0.25, dur: 1.2 } },
    a: { name: 'Băng Hà', role: 'Làm chậm cả vùng', blurb: 'Nổ băng trúng 6 con, làm chậm 40%.', kind: 'bolt', damage: 25, period: 1.3, range: 150, windup: 0.18, speed: 380, radius: 38, maxTargets: 6, slow: { pct: 0.4, dur: 1.5 } },
    b: { name: 'Mũi Băng', role: 'Đâm đơn, phạt địch chậm', blurb: 'Thêm 25% sát thương lên địch đang bị chậm.', kind: 'bolt', damage: 68, period: 0.9, range: 165, windup: 0.16, speed: 520, vsSlowed: 0.25 },
  },
  crab_sand: {
    name: 'Cua Lưỡi Cát', rarity: 'rare', roles: ['area', 'single'], role: 'Kim xuyên, nhanh', blurb: 'Kim bay thẳng, xuyên 2 con.',
    costs: [140, 100, 180, 310, 500, 810],
    base: { kind: 'pierce', damage: 18, period: 0.95, range: 145, windup: 0.12, speed: 720, maxTargets: 2, secondary: 0.6 },
    a: { name: 'Bão Kim', role: 'Xuyên cả hàng', blurb: 'Bắn dồn dập, xuyên 5 con.', kind: 'pierce', damage: 30, period: 0.7, range: 165, windup: 0.12, speed: 760, maxTargets: 5, secondary: 0.7 },
    b: { name: 'Kính Sa Mạc', role: 'Bắn tỉa tầm xa', blurb: 'Một mục tiêu, bỏ qua 25 điểm giáp.', kind: 'bolt', damage: 105, period: 1.15, range: 220, windup: 0.2, speed: 1100, pen: 0.25 },
  },
  crab_storm: {
    name: 'Cua Sấm Sét', rarity: 'epic', roles: ['area', 'single'], role: 'Sét nhảy dây', blurb: 'Sét nhảy qua 3 con.',
    costs: [210, 140, 240, 400, 650, 1040],
    base: { kind: 'chain', damage: 20, period: 1.4, range: 135, windup: 0.22, maxTargets: 3, secondary: 0.6, bounce: 70 },
    a: { name: 'Giông Tố', role: 'Sét lan cả đàn', blurb: 'Nhảy 6 con, mỗi bước xa hơn.', kind: 'chain', damage: 50, period: 1.35, range: 155, windup: 0.22, maxTargets: 6, secondary: 0.65, bounce: 85 },
    b: { name: 'Lôi Kích', role: 'Sét đơn cực mạnh', blurb: 'Cứ phát thứ 3 mạnh thêm 50%.', kind: 'chain', damage: 125, period: 1.6, range: 180, windup: 0.24, maxTargets: 1, nth: { every: 3, bonus: 0.5 } },
  },
  crab_eclipse: {
    name: 'Cua Nhật Thực', rarity: 'mythic', roles: ['area', 'single'], role: 'Cầu phép nổ', blurb: 'Cầu nhật thực trúng 4 con.', maxCopies: 1,
    costs: [280, 180, 300, 500, 810, 1300],
    base: { kind: 'bolt', damage: 42, period: 2, range: 145, windup: 0.28, speed: 260, radius: 24, maxTargets: 4 },
    a: { name: 'Nhật Diệm', role: 'Nổ vùng phép', blurb: 'Quầng lửa trúng tối đa 8 con.', kind: 'bolt', damage: 92, period: 1.85, range: 170, windup: 0.28, speed: 280, radius: 42, maxTargets: 8, secondary: 0.8 },
    b: { name: 'Nguyệt Thực', role: 'Dồn một mục tiêu', blurb: 'Đánh liên tiếp một con: +8% mỗi đòn, tối đa 32%.', kind: 'bolt', damage: 130, period: 2, range: 190, windup: 0.28, speed: 320, ramp: { step: 0.08, cap: 0.32 } },
  },
};

const full = (s: Seed): LevelStats => ({ maxTargets: 1, secondary: 1, ...s });
const strip = ({ name: _n, role: _r, blurb: _b, ...s }: Seed & { name: string; role: string; blurb: string }): Seed => s;
const round = (v: number, d = 4) => Number(v.toFixed(d));

function grow(seed: Seed, g: { damage: number; period: number; range: number }, scaleDot: boolean): LevelStats {
  const s = full(seed);
  return {
    ...s,
    damage: round(s.damage * g.damage), period: round(s.period * g.period), range: s.range + g.range,
    ...(s.dot ? { dot: { dps: round(s.dot.dps * (scaleDot ? g.damage : 1)), dur: s.dot.dur } } : {}),
  };
}

function expand(row: Row, branch: Branch): LevelStats[] {
  const base = GROWTH.base.map((g) => grow(row.base, g, false));
  return [...base, ...GROWTH.branch.map((g) => grow(strip(row[branch]), g, true))];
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
/** Two and four stars raise the numbers; three and five add the skill's own changes on top. */
function starred(id: UnitId, plain: LevelStats, star: number): LevelStats {
  const steps = star >= 4 ? 2 : 1, up = 1 + STAR_GAIN.damage * steps;
  let s: LevelStats = { ...plain, damage: round(plain.damage * up), ...(plain.dot ? { dot: { dps: round(plain.dot.dps * up), dur: plain.dot.dur } } : {}) };
  if (star >= 3) s = { ...s, ...SKILLS[id].three.stats?.(s) };
  if (star >= 5) s = { ...s, ...SKILLS[id].five.stats?.(s) };
  return s;
}
export const isSupport = (id: UnitId): boolean => UNITS[id].roles[0] === 'support';
export const formOf = (id: UnitId, branch: Branch | null): string => `${id}_${branch ?? 'base'}`;
export const formName = (id: UnitId, branch: Branch | null): string => (branch ? UNITS[id].branches[branch].name : UNITS[id].name);
/** Price of reaching a level: 0 places the crab. */
export const costTo = (id: UnitId, level: number): number => UNITS[id].costs[level] ?? Infinity;

/** Damage per second against one target with no armor, with the DOT kept alive. Never counts splash. */
export function singleDps(s: LevelStats): number {
  const nth = s.nth ? 1 + s.nth.bonus / s.nth.every : 1;
  return (s.damage * nth) / s.period + (s.dot?.dps ?? 0);
}
/** Damage per second when every allowed target is hit at once. */
export function areaDps(s: LevelStats): number {
  const many = 1 + (s.maxTargets - 1) * s.secondary;
  const dotted = s.dot ? s.dot.dps * (s.radius ? s.maxTargets : 1) : 0;
  return (s.damage * many) / s.period + dotted;
}
