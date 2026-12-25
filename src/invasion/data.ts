import type { Point } from '../data/types';

/** Every number of Crab Invasion lives here. Distances are written in combat units; one is `U` field pixels. */
export const U = 4;
export const HZ = 30;

export const CRAB_IDS = ['red', 'hermit', 'medic', 'bomb', 'thunder', 'galaxy'] as const;
export type CrabId = (typeof CRAB_IDS)[number];
export const isCrabId = (v: unknown): v is CrabId => (CRAB_IDS as readonly unknown[]).includes(v);

export interface CrabDef {
  id: CrabId; name: string; role: string; blurb: string;
  /** The picture it borrows from the tower defense pack. */
  art: string;
  cost: number; spawn: number; cap: number; hp: number;
  /** Damage, or healing for a medic, every `every` seconds. */
  hit: number; every: number; speed: number; range: number;
  size: number;
}
export const CRABS: Record<CrabId, CrabDef> = {
  red: { id: 'red', name: 'Cua Lính', role: 'Số đông', art: 'crab_brawler', cost: 100, spawn: 2, cap: 15, hp: 50, hit: 10, every: 1, speed: 10, range: 4, size: 40, blurb: 'Rẻ, ra liên tục. Sợ đại bác nổ lan.' },
  hermit: { id: 'hermit', name: 'Cua Khiên', role: 'Đỡ đòn', art: 'crab_guard', cost: 250, spawn: 5, cap: 6, hp: 220, hit: 14, every: 1.5, speed: 8, range: 5, size: 52, blurb: 'Trâu, giảm 20% sát thương từ tên và đại bác.' },
  medic: { id: 'medic', name: 'Cua San Hô', role: 'Hồi máu', art: 'crab_coral', cost: 400, spawn: 6, cap: 4, hp: 80, hit: 18, every: 2, speed: 9, range: 15, size: 46, blurb: 'Hồi cho con yếu máu nhất ở gần. Không đánh.' },
  bomb: { id: 'bomb', name: 'Cua Mìn', role: 'Phá nhà', art: 'crab_miner', cost: 500, spawn: 8, cap: 6, hp: 90, hit: 180, every: 1, speed: 11, range: 5, size: 46, blurb: 'Nổ vào công trình rồi biến mất. Nổ vào lính chỉ còn nửa.' },
  thunder: { id: 'thunder', name: 'Cua Sấm Sét', role: 'Đánh lan', art: 'crab_storm', cost: 800, spawn: 7, cap: 5, hp: 180, hit: 45, every: 1.5, speed: 10, range: 12, size: 50, blurb: 'Sét nảy qua 3 mục tiêu.' },
  galaxy: { id: 'galaxy', name: 'Cua Vực Thẳm', role: 'Hủy diệt', art: 'crab_abyss', cost: 3000, spawn: 15, cap: 2, hp: 1200, hit: 180, every: 2, speed: 8, range: 14, size: 76, blurb: 'Rất đắt. Nổ vùng, mỗi 3 đòn hút lính lại một chỗ.' },
};
/** Share of damage on the second and third link of the lightning. */
export const CHAIN = [1, 0.7, 0.5] as const;
export const GALAXY = { radius: 8, pullEvery: 3 } as const;
export const HERMIT_BLOCK = 0.8;
/** A bomb that only finds soldiers waits this long for a building, then goes off for less. */
export const BOMB = { wait: 1.5, share: 0.5 } as const;

export const NEST = {
  /** Price of each level as a share of the first one. */
  price: [1, 0.75, 1, 1.5, 2] as const,
  max: 5, power: 1.3, sharp: 1.2, quick: 0.8, tough: 1.25, refund: 0.8,
} as const;
export const NEST_PERK = ['', '+30% máu và đòn', '+20% đòn, đổi dáng', 'Ra quân nhanh hơn 20%', '+25% máu'] as const;

export const ECONOMY = { start: 500, rate: [10, 15, 22, 32, 45, 60], price: [0, 300, 600, 1200, 2000, 3000] } as const;

export const SKILL_IDS = ['shield', 'frenzy'] as const;
export type SkillId = (typeof SKILL_IDS)[number];
export const SKILLS: Record<SkillId, { name: string; key: string; dur: number; wait: number; power: number; blurb: string }> = {
  shield: { name: 'Khiên Vỏ', key: 'Q', dur: 8, wait: 45, power: 0.5, blurb: 'Cả đàn nhận nửa sát thương trong 8 giây' },
  frenzy: { name: 'Cuồng Nộ', key: 'E', dur: 10, wait: 45, power: 1.5, blurb: 'Cả đàn đánh nhanh gấp rưỡi trong 10 giây' },
};

export type FoeKind = 'soldier' | 'shieldman' | 'tower_archer' | 'tower_cannon' | 'barricade' | 'village_core' | 'guardian' | 'king' | 'castle_core';
export interface FoeDef {
  name: string; hp: number; hit: number; every: number; range: number; speed: number;
  /** Half its depth along the road, in combat units. */
  r: number;
  building: boolean; blocks: boolean; bounty: number; size: number; tip: string;
}
export const FOES: Record<FoeKind, FoeDef> = {
  soldier: { name: 'Lính giáo', hp: 100, hit: 10, every: 1.2, range: 4, speed: 8, r: 2, building: false, blocks: true, bounty: 5, size: 46, tip: 'Chặn đường. Cua đông là dọn được.' },
  shieldman: { name: 'Lính khiên', hp: 240, hit: 14, every: 1.6, range: 4, speed: 6, r: 2.5, building: false, blocks: true, bounty: 10, size: 56, tip: 'Dai hơn lính giáo. Sấm Sét đánh lan rất hợp.' },
  tower_archer: { name: 'Tháp nỏ', hp: 320, hit: 16, every: 1, range: 24, speed: 0, r: 3, building: true, blocks: false, bounty: 40, size: 92, tip: 'Bắn từng con đi đầu. Đưa Cua Khiên lên trước.' },
  tower_cannon: { name: 'Đại bác', hp: 650, hit: 55, every: 3, range: 28, speed: 0, r: 3, building: true, blocks: false, bounty: 40, size: 96, tip: 'Vòng đỏ nổ sau 0,8 giây, quét cả cụm. Cua Lính dồn cục sẽ chết hết.' },
  barricade: { name: 'Hàng rào', hp: 350, hit: 0, every: 0, range: 0, speed: 0, r: 3, building: true, blocks: true, bounty: 10, size: 74, tip: 'Chỉ cản đường. Cua Mìn phá rất nhanh.' },
  village_core: { name: 'Nhà làng', hp: 1200, hit: 0, every: 0, range: 0, speed: 0, r: 8, building: true, blocks: true, bounty: 0, size: 128, tip: 'Phá xong là chiếm được làng.' },
  guardian: { name: 'Người Giữ Cầu', hp: 2500, hit: 35, every: 2, range: 6, speed: 0, r: 5, building: false, blocks: true, bounty: 0, size: 112, tip: 'Quét trúng mọi con đứng sát trước mặt.' },
  king: { name: 'Vua Rái Cá', hp: 8000, hit: 75, every: 2, range: 10, speed: 0, r: 6, building: false, blocks: true, bounty: 0, size: 134, tip: 'Cứ 15 giây đập đất một lần, có vòng đỏ báo trước 2 giây. Để dành Khiên Vỏ.' },
  castle_core: { name: 'Lâu đài', hp: 10000, hit: 0, every: 0, range: 0, speed: 0, r: 12, building: true, blocks: true, bounty: 0, size: 214, tip: 'Không mất máu khi Vua còn sống.' },
};
export const CANNON = { radius: 9, fuse: 0.8 } as const;
export const ARROW_TIME = 0.28;
export const SLAM = { every: 15, warn: 2, radius: 17, hit: 100 } as const;

export interface Post { kind: FoeKind; /** Towers stand beside the road; everyone else stands on it. */ at: Point }
export interface ZoneDef {
  id: string; name: string; posts: Post[];
  /** Falls, and the zone is taken. */
  key: FoeKind;
  waves: { at: number; send: FoeKind[] }[];
  reward: { gold: number; rate: number; text: string };
}
export interface SlotDef { at: Point; /** Zones that must be taken first. */ zone: number }
export interface StageDef {
  id: number; name: string; limit: number; hp: number; hit: number; xp: number;
  route: Point[]; slots: SlotDef[]; zones: ZoneDef[];
  river: { x: number; w: number };
  decor: { id: string; x: number; y: number; size: number; flip?: boolean }[];
}

const every = (from: number, gap: number, n: number, send: FoeKind[]) => Array.from({ length: n }, (_, i) => ({ at: from + gap * i, send }));

export const STAGES: StageDef[] = [
  {
    id: 1, name: 'Bãi cát', limit: 480, hp: 0.75, hit: 1.2, xp: 1,
    route: [[62, 330], [260, 330], [260, 190], [470, 190], [470, 420], [712, 420], [712, 240], [905, 240]],
    river: { x: 612, w: 58 },
    slots: [
      { at: [78, 210], zone: 0 }, { at: [170, 225], zone: 0 }, { at: [78, 448], zone: 0 }, { at: [178, 438], zone: 0 },
      { at: [364, 296], zone: 1 }, { at: [540, 306], zone: 1 },
    ],
    zones: [
      {
        id: 'village', name: 'Làng', key: 'village_core',
        posts: [{ kind: 'barricade', at: [260, 250] }, { kind: 'soldier', at: [272, 190] }, { kind: 'soldier', at: [290, 190] }, { kind: 'tower_archer', at: [330, 112] }, { kind: 'village_core', at: [402, 190] }],
        waves: every(12, 14, 3, ['soldier', 'soldier']),
        reward: { gold: 300, rate: 0, text: '+300 vàng, thêm 2 chỗ xây' },
      },
      {
        id: 'bridge', name: 'Cầu', key: 'guardian',
        posts: [{ kind: 'shieldman', at: [500, 420] }, { kind: 'shieldman', at: [530, 420] }, { kind: 'tower_cannon', at: [538, 506] }, { kind: 'tower_archer', at: [560, 184] }, { kind: 'guardian', at: [612, 420] }],
        waves: every(14, 15, 4, ['soldier', 'soldier', 'shieldman']),
        reward: { gold: 500, rate: 20, text: '+500 vàng, +20 vàng mỗi giây' },
      },
      {
        id: 'castle', name: 'Thành', key: 'castle_core',
        posts: [{ kind: 'barricade', at: [712, 330] }, { kind: 'tower_cannon', at: [800, 338] }, { kind: 'tower_archer', at: [738, 160] }, { kind: 'king', at: [812, 240] }, { kind: 'castle_core', at: [905, 240] }],
        waves: every(10, 15, 6, ['soldier', 'soldier', 'shieldman']),
        reward: { gold: 0, rate: 0, text: '' },
      },
    ],
    decor: [
      { id: 'palm', x: 40, y: 130, size: 84 }, { id: 'palm', x: 226, y: 548, size: 78, flip: true }, { id: 'shell_pile', x: 120, y: 540, size: 46 }, { id: 'driftwood', x: 36, y: 372, size: 52 },
      { id: 'hut', x: 492, y: 92, size: 70 }, { id: 'hut', x: 196, y: 118, size: 66 }, { id: 'crate_stack', x: 336, y: 412, size: 50 }, { id: 'coral_cluster', x: 400, y: 536, size: 58 },
      { id: 'rock_reef', x: 830, y: 500, size: 92 }, { id: 'palm', x: 930, y: 470, size: 80 },
    ],
  },
];
export const stageById = (id: number): StageDef => STAGES.find((s) => s.id === id) ?? STAGES[0]!;

export const XP = { zone: 20, win: 60, first: 40, base: 100, step: 25, max: 20, gain: 0.03, /** Seconds on the field that count as taking part. */ present: 10 } as const;
export const xpFor = (level: number): number => XP.base + XP.step * (level - 1);
export const levelPower = (level: number): number => 1 + XP.gain * (Math.min(XP.max, level) - 1);
/** Three stars within 60% of the time, two within 80%. */
export const starsFor = (seconds: number, limit: number): number => (seconds <= limit * 0.6 ? 3 : seconds <= limit * 0.8 ? 2 : 1);

export interface CrabStats { hp: number; hit: number; /** Ticks between two crabs of a nest. */ spawn: number }
/** What a nest of this level sends out, for a species of this level. */
export function crabStats(id: CrabId, level: number, nest: number): CrabStats {
  const d = CRABS[id], p = levelPower(level) * (nest >= 2 ? NEST.power : 1);
  return {
    hp: Math.round(d.hp * p * (nest >= 5 ? NEST.tough : 1)), hit: d.hit * p * (nest >= 3 ? NEST.sharp : 1),
    spawn: Math.round(d.spawn * HZ * (nest >= 4 ? NEST.quick : 1)),
  };
}
export const nestPrice = (id: CrabId, level: number): number => Math.ceil(CRABS[id].cost * NEST.price[level - 1]!);
