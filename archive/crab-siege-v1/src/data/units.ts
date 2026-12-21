import type { AllyDef, AllyId, EnemyDef, EnemyId, FighterDef, FighterId } from './types';

export const ALLIES: Record<AllyId, AllyDef> = {
  crab_brawler: {
    id: 'crab_brawler', name: 'Cua Lính', short: 'Lính', role: 'Cận chiến', rarity: 'common',
    hp: 150, damage: 24, period: 1.0, windup: 0.28, impactHold: 0.1, range: 36, speed: 82, body: 0,
    attack: 'melee', cost: 70, cooldown: 2,
    blurb: 'Rẻ, hồi nhanh. Giữ nhịp ép tuyến.',
  },
  crab_guard: {
    id: 'crab_guard', name: 'Cua Khiên', short: 'Khiên', role: 'Chắn tuyến', rarity: 'common',
    hp: 400, damage: 12, period: 1.5, windup: 0.4, impactHold: 0.12, range: 40, speed: 52, body: 0,
    attack: 'melee', shieldTaken: 0.65, cost: 120, cooldown: 4,
    blurb: 'Chặn đạn bay tới hàng sau, chỉ nhận 65% sát thương đạn.',
  },
  crab_artillery: {
    id: 'crab_artillery', name: 'Cua Pháo', short: 'Pháo', role: 'Bắn xa', rarity: 'common',
    hp: 100, damage: 42, period: 1.5, windup: 0.42, impactHold: 0.12, range: 185, speed: 58, body: 0,
    attack: 'projectile', projectileSpeed: 430, cost: 135, cooldown: 3.5,
    blurb: 'Bắn rất xa và đau, nhưng mỏng. Cần có khiên phía trước.',
  },
  crab_hexer: {
    id: 'crab_hexer', name: 'Cua Pháp Sư', short: 'Pháp', role: 'Làm chậm', rarity: 'common',
    hp: 110, damage: 18, period: 1.6, windup: 0.45, impactHold: 0.12, range: 140, speed: 59, body: 0,
    attack: 'projectile', projectileSpeed: 360, cost: 145, cooldown: 4.5,
    thirdHit: { kind: 'slow', speedMul: 0.75, duration: 1.5, radius: 0 },
    blurb: 'Mỗi phát thứ 3 làm một địch tiến chậm 25% trong 1,5 giây.',
  },
  crab_frost: {
    id: 'crab_frost', name: 'Cua Băng', short: 'Băng', role: 'Chậm vùng', rarity: 'rare',
    hp: 145, damage: 22, period: 1.4, windup: 0.4, impactHold: 0.12, range: 135, speed: 62, body: 0,
    attack: 'projectile', projectileSpeed: 380, cost: 150, cooldown: 4,
    thirdHit: { kind: 'slow', speedMul: 0.65, duration: 1.5, radius: 60 },
    blurb: 'Mỗi phát thứ 3 làm chậm 35% cả cụm địch. Không cộng dồn với Pháp Sư.',
  },
  crab_sand: {
    id: 'crab_sand', name: 'Cua Lưỡi Cát', short: 'Cát', role: 'Đột kích', rarity: 'rare',
    hp: 170, damage: 44, period: 1.2, windup: 0.26, impactHold: 0.1, range: 34, speed: 112, body: 0,
    attack: 'melee', dash: { trigger: 170, speedMul: 2.1, cooldown: 4 }, cost: 150, cooldown: 4,
    blurb: 'Lao thẳng vào cận chiến, dừng lại ở kẻ chắn đường.',
  },
  crab_storm: {
    id: 'crab_storm', name: 'Cua Sấm Sét', short: 'Sét', role: 'Lan đòn', rarity: 'epic',
    hp: 145, damage: 36, period: 1.7, windup: 0.46, impactHold: 0.12, range: 165, speed: 66, body: 0,
    attack: 'projectile', projectileSpeed: 620, cost: 205, cooldown: 6,
    thirdHit: { kind: 'chain', extraTargets: 2, damageMul: 0.5, range: 95 },
    blurb: 'Đòn thứ 3 lan sang tối đa 2 địch nữa với nửa sát thương.',
  },
  crab_eclipse: {
    id: 'crab_eclipse', name: 'Tướng Nhật Thực', short: 'Tướng', role: 'Tướng', rarity: 'mythic', isHero: true,
    hp: 1, damage: 110, period: 1, windup: 0.3, impactHold: 0.1, range: 105, speed: 0, body: 0,
    attack: 'melee', cost: 0, cooldown: 0,
    blurb: 'Tung hố đen: hút cụm địch ở tuyến đầu rồi nổ 110 sát thương.',
  },
};

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  foe_runner: {
    id: 'foe_runner', name: 'Lính Nước Đục',
    hp: 105, damage: 17, period: 1.1, windup: 0.28, impactHold: 0.1, range: 32, speed: 92, body: 0, attack: 'melee',
  },
  foe_shooter: {
    id: 'foe_shooter', name: 'Xạ Thủ Mực',
    hp: 110, damage: 24, period: 1.6, windup: 0.5, impactHold: 0.12, range: 160, speed: 56, body: 0,
    attack: 'projectile', projectileSpeed: 330,
  },
  foe_brute: {
    id: 'foe_brute', name: 'Cua Chùy',
    hp: 340, damage: 38, period: 1.7, windup: 0.6, impactHold: 0.14, range: 40, speed: 42, body: 4, attack: 'melee',
    cleave: { extraTargets: 2, reach: 26 },
  },
  foe_breaker: {
    id: 'foe_breaker', name: 'Cua Phá Giáp',
    hp: 210, damage: 31, period: 1.4, windup: 0.42, impactHold: 0.12, range: 38, speed: 64, body: 2,
    attack: 'melee', vsShield: 1.6,
  },
  boss_reef_warden: {
    id: 'boss_reef_warden', name: 'Cai Ngục San Hô',
    hp: 850, damage: 34, period: 1.9, windup: 0.55, impactHold: 0.14, range: 46, speed: 36, body: 12, attack: 'melee',
    cleave: { extraTargets: 2, reach: 26 },
    boss: { skill: { kind: 'sweep', telegraph: 0.9, cooldown: 8, firstDelay: 3, reach: 92, damage: 62 } },
  },
  boss_twin_claw: {
    id: 'boss_twin_claw', name: 'Song Trùm: Càng Đen',
    hp: 700, damage: 28, period: 1.8, windup: 0.55, impactHold: 0.14, range: 44, speed: 36, body: 12, attack: 'melee',
    cleave: { extraTargets: 1, reach: 26 },
    shieldTaken: 0.8,
    boss: { skill: { kind: 'sweep', telegraph: 0.9, cooldown: 9, firstDelay: 4, reach: 84, damage: 44 } },
  },
  boss_twin_eye: {
    id: 'boss_twin_eye', name: 'Song Trùm: Mắt Sâu',
    hp: 520, damage: 22, period: 2.0, windup: 0.5, impactHold: 0.14, range: 185, speed: 36, body: 8,
    attack: 'projectile', projectileSpeed: 330,
    boss: {
      skill: { kind: 'volley', telegraph: 0.9, cooldown: 7.5, firstDelay: 4.5, reach: 215, damage: 30, shots: 3 },
      keepBehind: { id: 'boss_twin_claw', distance: 70 },
    },
  },
};

export const ALLY_IDS = Object.keys(ALLIES) as AllyId[];
export const isAllyId = (v: unknown): v is AllyId => typeof v === 'string' && Object.hasOwn(ALLIES, v);
export const isHero = (id: AllyId): boolean => ALLIES[id].isHero === true;
export const fighterDef = (id: FighterId): FighterDef =>
  isAllyId(id) ? ALLIES[id] : ENEMIES[id as EnemyId];
export const fighterName = (id: FighterId): string =>
  isAllyId(id) ? ALLIES[id].name : ENEMIES[id as EnemyId].name;

export const RARITY_LABEL = { common: 'Thường', rare: 'Hiếm', epic: 'Sử thi', mythic: 'Huyền thoại' } as const;
