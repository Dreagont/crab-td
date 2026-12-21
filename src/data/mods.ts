import { Rng } from '../sim/rng';
import { ENEMIES, isBossId } from './enemies';
import { DIFFICULTY } from './rules';
import { WAVE_MODS, type Difficulty, type EnemyId, type SpawnEvent, type WaveMod, type WavePlan } from './types';

/** Strength of every twist. `horde`, `elite` and `tight` rewrite the spawn list; the rest act while the wave is alive. */
export const MOD = {
  shell: 2, rage: { below: 0.5, speed: 0.4 }, horde: { count: 0.4, hp: 0.8 }, elite: { hp: 4 },
  slick: 0.5, regen: 0.015, stone: 0.15, night: 0.1, tight: 0.5, flock: 6,
} as const;

const creeps = (w: WavePlan): SpawnEvent[] => w.spawns.filter((s) => !isBossId(s.foe));
/** Share of a wave's creep hit points that belongs to foes matching `f`. */
const share = (w: WavePlan, f: (id: EnemyId) => boolean): number => {
  let all = 0, some = 0;
  for (const s of creeps(w)) { all += s.hp; if (f(s.foe as EnemyId)) some += s.hp; }
  return all ? some / all : 0;
};

interface ModDef { name: string; text: string; /** False where the twist would do nothing or be absurd. */ fits: (w: WavePlan) => boolean; /** Twists it must not be paired with on one wave. */ bans?: readonly WaveMod[] }
export const MODS: Record<WaveMod, ModDef> = {
  shell: { name: 'Bọc Vỏ', text: 'Mỗi con chặn 2 lần trúng đầu', fits: () => true, bans: ['stone'] },
  rage: { name: 'Cuồng Nộ', text: 'Dưới nửa máu thì nhanh thêm 40%', fits: () => true },
  horde: { name: 'Đông Quân', text: 'Đông hơn 40%, máu ít hơn 20%', fits: (w) => creeps(w).length * (1 + MOD.horde.count) <= 60, bans: ['tight', 'elite'] },
  elite: { name: 'Tinh Nhuệ', text: 'Con dẫn đầu máu gấp 4', fits: () => true, bans: ['horde'] },
  slick: { name: 'Trơn Trượt', text: 'Làm chậm, trói, đẩy chỉ còn nửa tác dụng', fits: (w) => share(w, (id) => !!ENEMIES[id].immune || id === 'foe_anchor') < 0.5 },
  regen: { name: 'Hồi Phục', text: 'Hồi 1,5% máu mỗi giây', fits: (w) => share(w, (id) => id === 'foe_regenerator') < 0.5 },
  stone: { name: 'Giáp Đá', text: 'Thêm 15 điểm giáp', fits: (w) => share(w, (id) => ENEMIES[id].armor >= 0.35) < 0.7, bans: ['shell'] },
  night: { name: 'Đi Đêm', text: 'Tầm mọi cua ngắn đi 10%', fits: () => true },
  tight: { name: 'Nối Đuôi', text: 'Ra dồn, khoảng cách còn một nửa', fits: (w) => creeps(w).length >= 4, bans: ['horde'] },
  flock: { name: 'Bầy Bay', text: `Thêm ${MOD.flock} Cá Chuồn bay qua đầu`, fits: (w) => creeps(w).length + MOD.flock <= 60 && creeps(w).every((s) => s.foe !== 'foe_glider') },
};

const round = (v: number) => Number(v.toFixed(3));

/** Rewrites a compiled wave for its twists. The boss, if there is one, keeps its own time and hit points. */
export function applyMods(plan: WavePlan, mods: readonly WaveMod[]): WavePlan {
  if (!mods.length) return plan;
  let list = creeps(plan).map((s) => ({ ...s }));
  const bosses = plan.spawns.filter((s) => isBossId(s.foe));
  if (mods.includes('horde')) {
    // The extra foes step in between the ones already there, evenly over the wave.
    const n = list.length, extra = Math.round(n * MOD.horde.count), more: SpawnEvent[] = [];
    for (let i = 0; i < extra; i++) {
      const at = Math.floor(((i + 0.5) * n) / extra), s = list[at]!, next = list[at + 1];
      more.push({ ...s, t: round(next ? (s.t + next.t) / 2 : s.t + 0.35) });
    }
    list = [...list, ...more].sort((a, b) => a.t - b.t).map((s) => ({ ...s, hp: round(s.hp * MOD.horde.hp) }));
  }
  if (mods.includes('elite') && list.length) {
    let lead = 0;
    list.forEach((s, i) => { if (s.hp > list[lead]!.hp) lead = i; });
    const star = list[lead]!, first = list[0]!;
    [star.t, first.t] = [first.t, star.t];
    star.hp = round(star.hp * MOD.elite.hp);
    star.big = true;
    list.sort((a, b) => a.t - b.t || a.index - b.index);
  }
  if (mods.includes('tight')) for (const s of list) s.t = round(s.t * MOD.tight);
  if (mods.includes('flock')) {
    // As tough as the rest of the wave, spread over its length.
    const lead = creeps(plan)[0], mul = lead ? lead.hp / ENEMIES[lead.foe as EnemyId].hp : 1, end = Math.max(4, list.at(-1)?.t ?? 0);
    for (let i = 0; i < MOD.flock; i++) list.push({ t: round(1 + ((end - 1) * i) / (MOD.flock - 1)), foe: 'foe_glider', entry: list[i % list.length]?.entry ?? 0, hp: round(ENEMIES.foe_glider.hp * mul), index: 0 });
    list.sort((a, b) => a.t - b.t);
  }
  const spawns = [...list, ...bosses].map((s, index) => ({ ...s, index }));
  return { ...plan, spawns, mods: [...mods] };
}

/** Before this stage a squad may still have nobody who can reach the air. */
const FLOCK_FROM = 4;

/** Which twist each wave of a stage carries. Fixed per stage and difficulty, so a retry meets the same waves. */
export function pickMods(stage: number, difficulty: Difficulty, waves: readonly WavePlan[]): WaveMod[][] {
  const d = DIFFICULTY[difficulty], rng = new Rng(stage * 977 + (difficulty === 'nightmare' ? 262 : 131));
  let before: WaveMod | null = null;
  return waves.map((w, i) => {
    const final = i === waves.length - 1, want = d.every === 0 ? 0 : final && d.last ? d.last : (i + 1) % d.every === 0 ? 1 : 0, out: WaveMod[] = [];
    while (out.length < want) {
      const pool = WAVE_MODS.filter((m) => m !== before && (m !== 'flock' || stage >= FLOCK_FROM) && !out.includes(m) && MODS[m].fits(w) && out.every((o) => !MODS[o].bans?.includes(m) && !MODS[m].bans?.includes(o)));
      if (!pool.length) break;
      out.push(pool[rng.int(pool.length)]!);
    }
    if (out.length) before = out[out.length - 1]!;
    return out;
  });
}
