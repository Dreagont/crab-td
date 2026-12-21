import { BOSSES, CODE_TO_ENEMY, ENEMIES } from './enemies';
import { ECONOMY } from './rules';
import { BOSS_IDS, type AddGroup, type BossId, type EnemyId, type SpawnEvent, type WavePlan } from './types';

interface Group { foe: EnemyId; count: number; spacing: number }
const g = (code: string, count: number, spacing = 0.7): Group => ({ foe: CODE_TO_ENEMY[code]!, count, spacing });

/** The wave recipes. `t` is the tier written after the @. A recipe letter and a foe code are two different things. */
export const RECIPES: Record<string, { name: string; groups: (t: number) => Group[] }> = {
  A: { name: 'Nhập môn', groups: (t) => [g('S', 4 + 2 * t, 0.85)] },
  B: { name: 'Bầy đàn', groups: (t) => [g('W', 10 + 4 * t, 0.3)] },
  C: { name: 'Chạy nhanh', groups: (t) => [g('S', 3 + t, 0.7), g('R', 4 + 2 * t, 0.55)] },
  D: { name: 'Giáp', groups: (t) => [g('H', 2 + t, 1.4), g('S', 4 + 2 * t, 0.6)] },
  E: { name: 'Hỗn hợp', groups: (t) => [g('S', 4 + t), g('W', 8 + 3 * t, 0.3), g('H', 1 + t, 1.4)] },
  F: { name: 'Tổ con', groups: (t) => [g('C', 2 + t, 1.2), g('W', 6 + 2 * t, 0.35)] },
  G: { name: 'Cứu viện', groups: (t) => [g('H', 1 + t, 1.2), g('M', Math.ceil(t / 2), 1.5), g('S', 5 + 2 * t)] },
  H: { name: 'Tái sinh', groups: (t) => [g('G', 2 + t, 1.2), g('R', 4 + t, 0.55)] },
  I: { name: 'Tách đàn', groups: (t) => [g('P', 3 + t, 1.1), g('S', 5 + t)] },
  J: { name: 'Hộ vệ', groups: (t) => [g('D', 1 + Math.floor(t / 2), 1.5), g('H', 2 + t, 1.2), g('W', 8 + 2 * t, 0.35)] },
  K: { name: 'Tinh nhuệ', groups: (t) => [g('E', 1 + Math.floor(t / 2), 1.8), g('M', 1), g('R', 5 + t, 0.5)] },
  L: { name: 'Tổng hợp', groups: (t) => [g('H', 2 + t, 1), g('P', 2 + t), g('M', 1), g('W', 10 + 2 * t, 0.3)] },
  M: { name: 'Đàn bay', groups: (t) => [g('GL', 4 + 2 * t, 0.5), g('S', 3 + t)] },
  N: { name: 'Đào hầm', groups: (t) => [g('BU', 3 + t, 1.1), g('W', 8 + 2 * t, 0.3)] },
  O: { name: 'Phun mực', groups: (t) => [g('IK', 1 + Math.ceil(t / 2), 1.6), g('H', 1 + t, 1.2), g('S', 4 + t)] },
  P: { name: 'Nhiều vỏ', groups: (t) => [g('SH', 3 + t, 1), g('R', 3 + t, 0.55)] },
  Q: { name: 'Bọt biển', groups: (t) => [g('SP', 3 + t, 1), g('W', 10 + 2 * t, 0.3)] },
  R: { name: 'Bóng ma', groups: (t) => [g('GH', 3 + t, 0.9), g('M', 1)] },
  S: { name: 'Cờ lệnh', groups: (t) => [g('TO', 1 + Math.floor(t / 3), 1.5), g('S', 6 + 2 * t, 0.5), g('E', Math.floor(t / 3))] },
  T: { name: 'Cướp ngọc', groups: (t) => [g('TH', 1 + Math.ceil(t / 2), 1.2), g('LE', 3 + t, 0.8)] },
  U: { name: 'Tổ di động', groups: (t) => [g('HI', 1 + Math.floor(t / 2), 2.5), g('PX', 4 + t, 0.4)] },
  V: { name: 'Nóng lạnh', groups: (t) => [g('FR', 2 + t, 1), g('MA', 2 + t, 1)] },
  W: { name: 'Song sinh', groups: (t) => [g('TW', 2 * (1 + Math.floor(t / 2)), 0.4), g('RO', 1 + Math.ceil(t / 2), 1.4)] },
  X: { name: 'Gọi hồn', groups: (t) => [g('NE', 1 + Math.floor(t / 3), 1.5), g('S', 6 + 2 * t, 0.5), g('H', 1 + t, 1.2)] },
  Y: { name: 'Mỏ neo', groups: (t) => [g('AN', 1 + Math.floor(t / 2), 1.4), g('PA', 3 + t), g('RU', 3 + t, 0.8)] },
  Z: { name: 'Khổng tượng', groups: (t) => [g('CO', 1 + Math.floor(t / 4), 4), g('SH', 2 + t, 1), g('GL', 3 + t, 0.5)] },
};

export const waveHp = (tier: number): number => 1 + ECONOMY.tierHp * (tier - 1);

export interface CompileOptions {
  stageHp: number;
  incomeBase: number;
  index: number;
  routes: number;
  /** 'spawn' alternates entries inside a wave, 'wave' sends whole waves through one entry. */
  entryMode?: 'spawn' | 'wave' | undefined;
  bossHp?: number | undefined;
  /** Multiplies the boss's own hit points, which stage and tier never touch. */
  bossMul?: number | undefined;
  /** Endless sends the recipe first, then this boss. */
  bossAfter?: BossId | undefined;
}

export function parseToken(token: string): { recipe: string; tier: number } | { boss: BossId } {
  const boss = /^BOSS([1-8])$/.exec(token);
  if (boss) return { boss: BOSS_IDS[Number(boss[1]) - 1]! };
  const m = /^([A-Z])@([1-6])$/.exec(token);
  if (!m) throw new Error(`Unknown wave token: ${token}`);
  return { recipe: m[1]!, tier: Number(m[2]) };
}

const round = (v: number) => Number(v.toFixed(3));

/** Turns one token into a flat, inspectable list of spawns. Same input, same output. */
export function compileWave(token: string, o: CompileOptions): WavePlan {
  const parsed = parseToken(token);
  const isBoss = 'boss' in parsed;
  const tier = isBoss ? 4 : parsed.tier;
  const groups: (Group | AddGroup)[] = isBoss ? BOSSES[parsed.boss].opening : RECIPES[parsed.recipe]!.groups(tier).filter((x) => x.count > 0);
  const hpMul = o.stageHp * (isBoss ? 1 : waveHp(tier));
  const spawns: SpawnEvent[] = [];
  let t = 0;
  groups.forEach((group, gi) => {
    if (gi > 0) t += ECONOMY.groupPause;
    for (let i = 0; i < group.count; i++) {
      // Twins walk in side by side, so both of a pair take the same road.
      const index = group.foe === 'foe_twin' ? spawns.length - (i % 2) : spawns.length;
      const forced = 'entry' in group ? group.entry : undefined;
      const entry = Math.min(o.routes - 1, forced ?? (o.entryMode === 'wave' ? o.index : index) % o.routes);
      spawns.push({ t: round(t), foe: group.foe, entry, hp: round(ENEMIES[group.foe].hp * hpMul), index: spawns.length });
      if (i < group.count - 1) t += group.spacing;
    }
  });
  const boss = isBoss ? parsed.boss : o.bossAfter ?? null;
  const bossHp = boss ? Math.round((o.bossHp ?? BOSSES[boss].hp) * (o.bossMul ?? 1)) : 0;
  if (boss) spawns.push({ t: round(t + ECONOMY.groupPause), foe: boss, entry: 0, hp: bossHp, index: spawns.length });
  return { token, tier, spawns, income: o.incomeBase + ECONOMY.perWave * o.index + ECONOMY.perTier * tier, boss, bossHp, mods: [] };
}

export function countFoes(plan: WavePlan): { foe: SpawnEvent['foe']; count: number }[] {
  const m = new Map<SpawnEvent['foe'], number>();
  for (const s of plan.spawns) m.set(s.foe, (m.get(s.foe) ?? 0) + 1);
  return [...m].map(([foe, count]) => ({ foe, count }));
}
