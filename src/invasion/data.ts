/**
 * Numbers of Crab Invasion V2. Distances are in combat units; one is `U` field pixels. Times are in seconds.
 * What a crab's trick does lives in passives.ts, what a stage does in stages.ts.
 */
export const ENGINE = 'crab-invasion-2.0.0';
export const U = 4;
export const HZ = 20;
export const ticks = (seconds: number): number => Math.round(seconds * HZ);

export const CRAB_IDS = [
  'Red', 'Blue', 'Sand', 'Mud', 'Tiny', 'Hermit', 'Coconut', 'Bucket', 'Rock', 'Runner', 'Bomb', 'Medic', 'Knight', 'Pirate', 'Ninja',
  'Thunder', 'Magma', 'Frost', 'Toxic', 'Samurai', 'Dragon', 'Phoenix', 'Mecha', 'Angel', 'Kraken', 'Galaxy', 'AbyssalEmperor', 'Leviathan', 'Chronos', 'WorldCrusher',
] as const;
export type CrabId = (typeof CRAB_IDS)[number];
export const isCrabId = (v: unknown): v is CrabId => (CRAB_IDS as readonly unknown[]).includes(v);

export const STARTERS: readonly CrabId[] = ['Red', 'Blue', 'Mud', 'Hermit', 'Bomb', 'Medic', 'Pirate', 'Thunder'];
export const FIRST_DECK: readonly CrabId[] = ['Red', 'Hermit', 'Medic', 'Bomb', 'Pirate', 'Thunder'];
export const DECK_SIZE = 6;

export type Role = 'tank' | 'cheap' | 'heal' | 'siege' | 'crowd' | 'control' | 'burst';
export const ROLE_NAME: Record<Role, string> = { tank: 'Đỡ đòn', cheap: 'Lính rẻ', heal: 'Cứu hộ', siege: 'Phá nhà', crowd: 'Đánh lan', control: 'Khống chế', burst: 'Sát thương' };

/** The part of a crab the Lab may change. */
export interface CrabNumbers { cost: number; cd: number; pop: number; max: number; hp: number; /** Damage, or healing for the medic. */ hit: number; every: number; speed: number; range: number }
export interface CrabDef extends CrabNumbers { id: CrabId; name: string; stars: 1 | 2 | 3 | 4 | 5 | 6; role: Role; /** Its form in the art packs. */ art: string; magic: boolean; perk: string; blurb: string; size: number }

const GROW = [0, 1, 1.1, 1.2, 1.32, 1.44, 1.55];
type Row = [id: CrabId, name: string, stars: CrabDef['stars'], role: Role, art: string, cost: number, cd: number, pop: number, max: number, hp: number, hit: number, every: number, speed: number, range: number, perk: string, blurb: string, magic?: boolean];
const ROWS: Row[] = [
  ['Red', 'Cua Đỏ', 1, 'cheap', 'crab_brawler_base', 50, 2, 1, 5, 65, 13, 1, 10, 4, 'Kẹp nhanh', 'Đòn thứ 3 đau thêm 12. Lấp chỗ trống sau loạt pháo.'],
  ['Blue', 'Cua Mai Xanh', 1, 'tank', 'crab_mirror_base', 75, 4, 2, 2, 170, 12, 1.4, 8, 4, 'Mai xanh', 'Chặn 35 sát thương của đòn đầu tiên. Thả trước để đỡ phát bắn tỉa.'],
  ['Sand', 'Cua Cát', 1, 'cheap', 'crab_sand_base', 65, 3, 1, 3, 48, 9, 0.55, 12, 4, 'Càng đôi', 'Đánh rất nhanh nên bóc khiên lớp tốt. Hai nhát đầu xuyên nửa giáp.'],
  ['Mud', 'Cua Bùn', 1, 'control', 'crab_mud_base', 80, 5, 1, 2, 70, 10, 1.2, 9, 10, 'Bùn dính', 'Làm lính chậm 25% trong 2 giây.'],
  ['Tiny', 'Cua Tí Hon', 1, 'cheap', 'crab_tiny_base', 40, 3, 1, 3, 42, 8, 0.8, 14, 3, 'Lách đạn', 'Cứ 8 giây né được một đòn nhắm vào mình. Không né được pháo.'],
  ['Hermit', 'Cua Ẩn Sĩ', 2, 'tank', 'crab_whirl_base', 120, 5, 2, 3, 255, 17, 1.5, 8, 4, 'Vỏ ốc', 'Giảm 25% sát thương vật lý. Nên đi trước cả đàn.'],
  ['Coconut', 'Cua Dừa', 2, 'siege', 'crab_coconut_base', 135, 6, 2, 2, 150, 36, 1.5, 9, 4, 'Bổ dừa', 'Đòn đầu vào mỗi công trình gấp đôi.'],
  ['Bucket', 'Cua Xô', 2, 'tank', 'crab_bucket_base', 140, 7, 2, 2, 190, 16, 1.2, 8, 4, 'Úp xô', 'Cứ 7 giây đỡ thay một phát đạn cho bạn ở gần, giảm 40% đòn đó.'],
  ['Rock', 'Cua Đá', 2, 'tank', 'crab_rock_base', 165, 8, 2, 2, 285, 19, 1.6, 7, 4, 'Trụ vững', 'Không bị đẩy lùi, giảm 35% sát thương vùng.'],
  ['Runner', 'Cua Chạy', 2, 'burst', 'crab_runner_base', 100, 5, 1, 2, 85, 16, 0.9, 17, 4, 'Nước rút', 'Chạy liền 2 giây thì cú đánh kế gấp đôi.'],
  ['Bomb', 'Cua Mìn', 3, 'siege', 'crab_miner_a', 200, 10, 2, 3, 125, 320, 1, 11, 5, 'Tự nổ', 'Nổ một lần vào nhà, lính quanh đó chịu một nửa. Gặp trùm hoặc bị chặn thì chỉ còn 60%.'],
  ['Medic', 'Cua Cứu Thương', 3, 'heal', 'crab_coral_b', 150, 8, 2, 2, 96, 24, 1.6, 9, 15, 'Băng bó', 'Hồi 24 máu cho bạn yếu nhất ở gần. Không ai đau thì bắn 8 sát thương.'],
  ['Knight', 'Cua Hiệp Sĩ', 3, 'tank', 'crab_guard_b', 220, 10, 3, 2, 360, 24, 1.4, 8, 4, 'Khiêu khích', 'Lần đầu gặp tháp, bắt mọi tháp gần đó nhắm vào mình 4 giây.'],
  ['Pirate', 'Cua Hải Tặc', 3, 'burst', 'crab_artillery_base', 190, 7, 2, 2, 95, 32, 1.2, 9, 20, 'Hỏa mai', 'Bắn thợ sửa và xe trước. Đòn thứ 4 xuyên hết giáp.'],
  ['Ninja', 'Cua Ninja', 3, 'burst', 'crab_eclipse_b', 240, 10, 2, 2, 105, 35, 1, 13, 5, 'Ẩn thân', 'Tháp không thấy trong 5 giây đầu. Đòn đầu gấp đôi.'],
  ['Thunder', 'Cua Sấm Sét', 4, 'crowd', 'crab_storm_base', 350, 12, 3, 2, 195, 60, 1.5, 10, 13, 'Sét lan', 'Sét nảy qua 3 mục tiêu. Dọn lính đông rất nhanh.', true],
  ['Magma', 'Cua Dung Nham', 4, 'siege', 'crab_lava_base', 360, 15, 3, 2, 240, 50, 1.6, 8, 12, 'Nóng chảy', 'Đốt nhà 16 mỗi giây trong 4 giây, mục tiêu cháy hồi máu kém một nửa.', true],
  ['Frost', 'Cua Băng Giá', 4, 'control', 'crab_frost_base', 310, 13, 3, 2, 185, 34, 1.5, 9, 14, 'Sương giá', 'Đòn thứ 3 đóng băng lính 1,5 giây, hoặc làm tháp bắn chậm 25%.', true],
  ['Toxic', 'Cua Độc', 4, 'burst', 'crab_hexer_base', 325, 14, 3, 2, 175, 30, 1.2, 9, 12, 'Ăn mòn', 'Độc 9 mỗi giây trong 4 giây và bớt giáp mục tiêu.', true],
  ['Samurai', 'Cua Samurai', 4, 'crowd', 'crab_ronin_base', 390, 15, 3, 2, 245, 75, 1.5, 11, 6, 'Rút kiếm', 'Chém tối đa 3 lính trước mặt. Lính yếu máu chịu thêm 35%.'],
  ['Dragon', 'Cua Rồng', 5, 'crowd', 'crab_dragon_base', 600, 20, 4, 2, 460, 105, 2, 9, 14, 'Hơi lửa', 'Phun lửa trúng 4 mục tiêu, đốt 12 mỗi giây trong 3 giây.', true],
  ['Phoenix', 'Cua Phượng Hoàng', 5, 'burst', 'crab_phoenix_base', 650, 28, 4, 1, 320, 72, 1.4, 11, 12, 'Tái sinh', 'Gục rồi sống lại một lần sau 2 giây với 40% máu.', true],
  ['Mecha', 'Cua Máy', 5, 'siege', 'crab_mecha_base', 700, 24, 4, 1, 450, 145, 2.5, 7, 19, 'Pháo công thành', 'Bắn qua đầu lính, công trình chịu gấp 1,8.'],
  ['Angel', 'Cua Thiên Thần', 5, 'heal', 'crab_eclipse_a', 550, 22, 3, 1, 250, 45, 2, 9, 16, 'Vòm sáng', 'Cứ 7 giây cho 3 bạn gần nhất khiên 55 trong 4 giây.', true],
  ['Kraken', 'Cua Bạch Tuộc', 5, 'tank', 'crab_kraken_base', 750, 26, 4, 1, 780, 65, 1.6, 7, 7, 'Xúc tu', 'Cứ 5 giây giữ chân 2 lính và tự hồi 3% máu.'],
  ['Galaxy', 'Cua Thiên Hà', 6, 'crowd', 'crab_galaxy_base', 1000, 35, 5, 1, 950, 165, 2, 8, 15, 'Hố đen', 'Mỗi 3 đòn hút 4 lính vào một chỗ rồi nổ 110.', true],
  ['AbyssalEmperor', 'Hoàng Đế Vực Sâu', 6, 'burst', 'crab_abyss_b', 1050, 40, 5, 1, 830, 115, 1.6, 9, 13, 'Đội quân bóng', 'Mỗi 4 đòn gọi 2 càng bóng, mỗi càng 85 sát thương.'],
  ['Leviathan', 'Cua Thủy Quái', 6, 'tank', 'crab_leviathan_a', 1150, 42, 5, 1, 1550, 96, 1.8, 7, 6, 'Tường sóng', 'Khi còn nửa máu, dựng sóng giảm 30% sát thương cho cả nhóm 5 giây.'],
  ['Chronos', 'Cua Thời Gian', 6, 'control', 'crab_hourglass_a', 1100, 40, 5, 1, 760, 110, 1.6, 9, 15, 'Chậm thời gian', 'Cứ 10 giây làm 3 tháp gần nhất bắn chậm 40% trong 4 giây.', true],
  ['WorldCrusher', 'Cua Nghiền Thế Giới', 6, 'siege', 'crab_crusher_base', 1200, 45, 5, 1, 1050, 260, 3, 7, 6, 'Địa chấn', 'Công trình chịu gấp đôi. Đòn thứ 3 phá thêm 300 khiên hoặc 2 lớp khiên.'],
];
export const CRABS = Object.fromEntries(ROWS.map(([id, name, stars, role, art, cost, cd, pop, max, hp, hit, every, speed, range, perk, blurb, magic]): [CrabId, CrabDef] =>
  [id, { id, name, stars, role, art, cost, cd, pop, max, hp, hit, every, speed, range, perk, blurb, magic: !!magic, size: Math.round((id === 'Tiny' ? 38 : 44) * GROW[stars]!) }])) as Record<CrabId, CrabDef>;
/** Reach at which a crab counts as fighting with its claws. */
export const MELEE = 8;
export const isMythic = (id: CrabId): boolean => CRABS[id].stars === 6;

export const FOE_KINDS = ['soldier', 'guard', 'archer', 'cannon', 'sniper', 'mage', 'mender', 'cart', 'banner', 'pillar', 'barrel', 'barricade', 'village_core', 'guardian', 'captain', 'king', 'castle_core'] as const;
export type FoeKind = (typeof FOE_KINDS)[number];
export interface FoeNumbers { hp: number; hit: number; every: number; range: number }
export interface FoeDef extends FoeNumbers {
  name: string; art: string; cls: 'troop' | 'tower' | 'building' | 'boss';
  /** Half its depth along the road. */
  r: number; speed: number; blocks: boolean; magic: boolean; bounty: number; size: number; tip: string;
}
const foe = (name: string, art: string, cls: FoeDef['cls'], hp: number, hit: number, every: number, range: number, r: number, size: number, tip: string, more: Partial<FoeDef> = {}): FoeDef =>
  ({ name, art, cls, hp, hit, every, range, r, size, tip, speed: 0, blocks: false, magic: false, bounty: cls === 'tower' ? 25 : 0, ...more });
export const FOES: Record<FoeKind, FoeDef> = {
  soldier: foe('Lính giáo', 'soldier', 'troop', 100, 11, 1.3, 4, 2, 46, 'Chặn đường. Đánh lan dọn rất nhanh.', { speed: 8, blocks: true, bounty: 3 }),
  guard: foe('Cận vệ', 'shieldman', 'troop', 200, 11, 1.3, 4, 2.5, 54, 'Lính giữ thành, trâu gấp đôi lính giáo.', { speed: 7, blocks: true, bounty: 3 }),
  archer: foe('Tháp nỏ', 'tower_archer', 'tower', 280, 17, 1.4, 24, 3, 92, 'Bắn con đi đầu. Cho cua trâu đi trước.'),
  cannon: foe('Đại bác', 'tower_cannon', 'tower', 480, 54, 6, 28, 3, 94, 'Nhắm chỗ đông nhất, báo đỏ 1,5 giây rồi nổ.'),
  sniper: foe('Tháp bắn tỉa', 'tower_sniper', 'tower', 420, 110, 8, 36, 3, 100, 'Khóa con đánh đau nhất trong 2 giây rồi bắn.'),
  mage: foe('Tháp phép', 'tower_mage', 'tower', 380, 28, 2, 20, 3, 92, 'Đạn phép không bị vỏ ốc cản.', { magic: true }),
  mender: foe('Thợ sửa', 'mender', 'troop', 150, 0, 0, 0, 2, 44, 'Cứ 5 giây hồi máu cho đồng đội, tối đa 5 lần. Hạ trước.', { bounty: 3 }),
  cart: foe('Xe tiếp viện', 'supply_cart', 'troop', 220, 0, 0, 0, 2.5, 60, 'Sống qua 8 giây là chỉ huy có khiên.', { speed: 5 }),
  banner: foe('Cờ hiệu', 'war_banner', 'building', 600, 0, 0, 0, 2.5, 82, 'Còn cờ thì tháp trong khu bắn nhanh hơn 35%.'),
  pillar: foe('Trụ san hô', 'coral_pillar', 'building', 600, 0, 0, 0, 2.5, 84, 'Mỗi trụ còn đứng đỡ cho thành 25% sát thương.'),
  barrel: foe('Thùng thuốc súng', 'powder_barrel', 'building', 120, 0, 0, 0, 2, 50, 'Vỡ ra là nổ cả đám địch quanh nó.'),
  barricade: foe('Hàng rào', 'barricade', 'building', 250, 0, 0, 0, 3, 76, 'Chỉ cản đường.', { blocks: true }),
  village_core: foe('Nhà làng', 'village_core', 'building', 850, 0, 0, 0, 7, 124, 'Phá xong là chiếm được làng.', { blocks: true }),
  guardian: foe('Người Giữ Cầu', 'guardian', 'boss', 1200, 32, 2, 6, 5, 108, 'Mỗi đòn quét 3 con gần nhất.', { blocks: true }),
  captain: foe('Đội Trưởng', 'captain', 'boss', 1700, 42, 2, 8, 5, 112, 'Còn nửa máu thì gọi thêm 2 lính.', { blocks: true }),
  king: foe('Vua Rái Cá', 'king', 'boss', 2400, 50, 2, 9, 6, 130, 'Hạ vua xong lâu đài mới mất máu.', { blocks: true }),
  castle_core: foe('Lâu đài', 'castle_core', 'building', 2000, 0, 0, 0, 11, 206, 'Phá xong là thắng.', { blocks: true }),
};

export const BOSS_IDS = ['sand', 'fisher', 'pirate', 'tide'] as const;
export type BossId = (typeof BOSS_IDS)[number];
export const BOSSES: Record<BossId, { name: string; art: string; tip: string }> = {
  sand: { name: 'Vua Cát', art: 'boss_sand_king', tip: 'Cứ 14 giây đập đất, có vòng đỏ báo trước 2 giây.' },
  fisher: { name: 'Thuyền Trưởng Chài', art: 'boss_fisher_captain', tip: 'Quăng lưới khóa đòn 2 con gần nhất. Nửa máu thì gọi thợ sửa.' },
  pirate: { name: 'Đô Đốc Đen', art: 'boss_pirate_lord', tip: 'Đổi qua lại giữa khiên 8 lớp và khiên 500 máu.' },
  tide: { name: 'Hoàng Đế Thủy Triều', art: 'boss_tide_emperor', tip: 'Ba pha: đập đất, khiên, rồi pháo đôi kèm viện quân.' },
};

export const MAX_TROOPS = 8;
export const ARROW = { flight: 0.3, aim: 1 } as const;
export const MAGE_FLIGHT = 0.45;
export const CANNON = { warn: 1.5, radius: 7 } as const;
export const SNIPER = { lock: 2 } as const;
export const SLAM = { every: 14, warn: 2, radius: 14, hit: 85 } as const;
export const NET = { every: 16, warn: 1, hold: 3, count: 2 } as const;
export const WARD = { every: 20, first: 5, lasts: 7, layers: 8, hp: 500 } as const;
export const TWIN = { every: 8, offset: 3 } as const;
export const MENDER = { every: 5, share: 0.03, times: 5, gap: 9 } as const;
export const CART = { every: 12, count: 3, ride: 8, shield: 180, lasts: 6 } as const;
export const BARREL = { hit: 220, radius: 10, fuse: 1 } as const;
export const CAPTAIN_CALLS = 2;
/** A boss starts its script once a crab is this close. */
export const ENGAGE = 40;

export const SKILL_IDS = ['shield', 'frenzy'] as const;
export type SkillId = (typeof SKILL_IDS)[number];
export const SKILLS: Record<SkillId, { name: string; key: string; dur: number; wait: number; power: number; blurb: string }> = {
  shield: { name: 'Bong Bóng', key: 'Q', dur: 6, wait: 40, power: 0.5, blurb: 'Cả đàn nhận nửa sát thương trong 6 giây' },
  frenzy: { name: 'Cuồng Nộ', key: 'E', dur: 8, wait: 45, power: 1.5, blurb: 'Cả đàn đánh nhanh gấp rưỡi trong 8 giây' },
};

export type GateId = 'V' | 'B' | 'M' | 'K';
export const GATES: Record<GateId, { name: string; key: FoeKind; gold: number; rate: number; reward: string }> = {
  V: { name: 'Làng', key: 'village_core', gold: 200, rate: 0, reward: '+200 vàng' },
  B: { name: 'Cầu', key: 'guardian', gold: 0, rate: 5, reward: '+5 vàng mỗi giây' },
  M: { name: 'Trại lính', key: 'captain', gold: 300, rate: 0, reward: '+300 vàng' },
  K: { name: 'Thành', key: 'castle_core', gold: 0, rate: 0, reward: '' },
};

/** Damage after every cut from armour, skills and tricks never drops below this share. */
export const MIN_SHARE = 0.2;
export const COMBOS = {
  conduct: { name: 'Dẫn điện', text: 'Sấm Sét đánh mục tiêu đang chịu Băng Giá: đòn chính +20%', pair: ['Thunder', 'Frost'], power: 1.2 },
  breach: { name: 'Phá giáp', text: 'Cua Mìn nổ vào nhà đang nhiễm Độc: +20%', pair: ['Bomb', 'Toxic'], power: 1.2 },
  escort: { name: 'Hộ tống', text: 'Cứu Thương hồi cho Ẩn Sĩ dưới 40% máu: thêm khiên 25 trong 3 giây', pair: ['Medic', 'Hermit'], shield: 25, lasts: 3, wait: 10, below: 0.4 },
} as const;
export type ComboId = keyof typeof COMBOS;

export const XP = { gate: 20, win: 60, first: 40, base: 100, step: 25, max: 20, gain: 0.03, present: 10, region: [1, 1.25, 1.5, 1.75], catchUp: 1.5, behind: 3 } as const;
export const xpFor = (level: number): number => XP.base + XP.step * (level - 1);
/** Health and hit of a crab at a level, rounded half up. */
export const atLevel = (base: number, level: number): number => Math.floor(base * (1 + XP.gain * (Math.max(1, Math.min(XP.max, level)) - 1)) + 0.5);
/** Three stars with 40% of the time left, two with 20%. */
export const starsFor = (seconds: number, limit: number): number => { const left = Math.round((limit - seconds) * 100); return left >= limit * 40 ? 3 : left >= limit * 20 ? 2 : 1; };
