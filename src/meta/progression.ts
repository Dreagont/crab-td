import { CHALLENGES } from '../data/modes';
import { BANNER, DUPLICATE_PEARLS, META, PITY, SHARDS, SKINS, type SkinId } from '../data/rules';
import { CLEAR_GRANTS, stageById } from '../data/stages';
import type { Mode, UnitId } from '../data/types';
import { COMMONS, UNITS } from '../data/units';
import { nextRandom } from '../sim/rng';
import { clearedCount, highestStage, squadSlots, type Profile } from './profile';

export interface Gain { unit: UnitId; duplicate: boolean; shards: number; pearls: number }
export interface Finished { runId: string; mode: Mode; ref: number; win: boolean; nestHp: number; clearedWaves: number; seed: number; squad: UnitId[] }
export interface Rewards {
  stars: number; newStars: number; firstClear: { pearls: number; tickets: number } | null; starPearls: number; replayPearls: number; endlessPearls: number;
  gains: Gain[]; achievements: string[]; unlocks: string[]; best: boolean;
}

const clone = (p: Readonly<Profile>): Profile => structuredClone(p) as Profile;

/** Adds a crab, or turns a duplicate into that crab's shards plus a few pearls. Mutates its own copy. */
function obtain(p: Profile, unit: UnitId): Gain {
  if (p.owned.includes(unit)) {
    const shards = SHARDS[UNITS[unit].rarity];
    p.shards[unit] = (p.shards[unit] ?? 0) + shards;
    p.pearls += DUPLICATE_PEARLS;
    return { unit, duplicate: true, shards, pearls: DUPLICATE_PEARLS };
  }
  p.owned = [...p.owned, unit];
  p.fresh = [...p.fresh, unit];
  if (p.squad.length < squadSlots(p)) p.squad = [...p.squad, unit];
  return { unit, duplicate: false, shards: 0, pearls: 0 };
}

export const ACHIEVEMENTS: readonly { id: string; name: string; text: string; done: (p: Readonly<Profile>) => boolean }[] = [
  ...[1, 5, 10, 15, 20].map((n) => ({ id: `win${n}`, name: ['Mở Bờ', 'Phá Cổng', 'Qua Cồn Cát', 'Vượt Biển Băng', 'Giữ Ngai'][[1, 5, 10, 15, 20].indexOf(n)]!, text: `Thắng màn ${n}`, done: (p: Readonly<Profile>) => p.stars[n - 1]! > 0 })),
  { id: 'branches', name: 'Đủ Hai Mai', text: 'Thử cả 2 nhánh của 4 cua Thường', done: (p) => COMMONS.every((u) => p.branches.includes(`${u}_a`) && p.branches.includes(`${u}_b`)) },
];
function settleAchievements(p: Profile): string[] {
  const won = ACHIEVEMENTS.filter((a) => !p.achievements.includes(a.id) && a.done(p)).map((a) => a.id);
  p.achievements = [...p.achievements, ...won];
  p.tickets += won.length * META.achievementTickets;
  return won;
}

export function starsFor(mode: Mode, nestHp: number): number {
  const [two, three] = mode === 'veteran' ? [META.veteran.star2, META.veteran.star3] : [META.star2, META.star3];
  return nestHp >= three ? 3 : nestHp >= two ? 2 : 1;
}

/** Pays a finished battle once. A second call with the same run returns null and changes nothing. */
export function settle(profile: Readonly<Profile>, f: Finished): { profile: Profile; rewards: Rewards } | null {
  if (profile.claimed.includes(f.runId)) return null;
  const p = clone(profile);
  p.claimed = [...p.claimed, f.runId].slice(-60);
  p.run = null;
  const r: Rewards = { stars: 0, newStars: 0, firstClear: null, starPearls: 0, replayPearls: 0, endlessPearls: 0, gains: [], achievements: [], unlocks: [], best: false };
  if (f.mode === 'endless') {
    r.endlessPearls = Math.min(META.endless.cap, META.endless.perWave * f.clearedWaves);
    p.pearls += r.endlessPearls;
    r.best = f.clearedWaves > p.endless.best;
    p.endless.best = Math.max(p.endless.best, f.clearedWaves);
    if (f.clearedWaves > 0) p.endless.scores = [...p.endless.scores, { wave: f.clearedWaves, seed: f.seed, squad: f.squad }].sort((a, b) => b.wave - a.wave).slice(0, 10);
  } else if (f.win && f.mode === 'challenge') {
    if (!p.challenges.includes(f.ref)) {
      p.challenges = [...p.challenges, f.ref];
      r.firstClear = { pearls: META.challenge.pearls, tickets: META.challenge.tickets };
    } else r.replayPearls = META.replayPearls;
  } else if (f.win && (f.mode === 'campaign' || f.mode === 'veteran')) {
    const board = f.mode === 'campaign' ? p.stars : p.veteran, before = board[f.ref - 1] ?? 0;
    r.stars = starsFor(f.mode, f.nestHp);
    r.newStars = Math.max(0, r.stars - before);
    r.starPearls = r.newStars * META.starPearls;
    board[f.ref - 1] = Math.max(before, r.stars);
    if (before === 0) {
      if (f.mode === 'campaign') {
        const s = stageById(f.ref);
        r.firstClear = { pearls: META.firstClearPearls(f.ref), tickets: s.tickets };
        if (f.ref === 1 && !p.owned.includes('crab_artillery')) r.gains.push(obtain(p, 'crab_artillery'));
        const grant = CLEAR_GRANTS[f.ref];
        if (grant) r.gains.push(obtain(p, grant));
        r.unlocks.push(s.unlock);
        p.tutorialDone = true;
      } else r.firstClear = { pearls: META.veteran.pearls, tickets: META.veteran.tickets };
    } else r.replayPearls = META.replayPearls;
  }
  p.pearls += (r.firstClear?.pearls ?? 0) + r.starPearls + r.replayPearls;
  p.tickets += r.firstClear?.tickets ?? 0;
  r.achievements = settleAchievements(p);
  return { profile: p, rewards: r };
}

export function noteBranch(profile: Readonly<Profile>, form: string): { profile: Profile; achievements: string[] } {
  if (profile.branches.includes(form)) return { profile: profile as Profile, achievements: [] };
  const p = clone(profile);
  p.branches = [...p.branches, form];
  return { profile: p, achievements: settleAchievements(p) };
}

// ---- Summoning ----------------------------------------------------------------------------------

export type Pity = 'none' | 'rare' | 'mythic';
/** One roll. Guarantees are checked before the dice, from counters that start at zero. */
export function roll(rng: number, pity: { rare: number; mythic: number }): { unit: UnitId; rng: number; pity: { rare: number; mythic: number }; used: Pity } {
  const n = nextRandom(rng);
  const pick = (table: readonly { id: UnitId; weight: number }[]): UnitId => {
    let x = n.value * table.reduce((s, e) => s + e.weight, 0);
    for (const e of table) { x -= e.weight; if (x < 0) return e.id; }
    return table[table.length - 1]!.id;
  };
  const used: Pity = pity.mythic >= PITY.mythic ? 'mythic' : pity.rare >= PITY.rare ? 'rare' : 'none';
  const unit: UnitId = used === 'mythic' ? 'crab_eclipse' : used === 'rare' ? pick(PITY.pool) : pick(BANNER);
  const rarity = UNITS[unit].rarity;
  return {
    unit, rng: n.state, used,
    pity: rarity === 'mythic' ? { rare: 0, mythic: 0 } : { rare: rarity === 'common' ? pity.rare + 1 : 0, mythic: pity.mythic + 1 },
  };
}

export interface Pull extends Gain { used: Pity }
export type Pay = 'ticket' | 'pearl';
export function pullCost(pay: Pay, times: number): number { return pay === 'ticket' ? times : META.pullPearls * times; }
export function canPull(p: Readonly<Profile>, pay: Pay, times: number): boolean { return (pay === 'ticket' ? p.tickets : p.pearls) >= pullCost(pay, times); }

/** Resolves every pull of the batch at once; the caller saves the result before showing any of it. */
export function pull(profile: Readonly<Profile>, pay: Pay, times: number): { profile: Profile; pulls: Pull[] } | null {
  if (!canPull(profile, pay, times) || times < 1) return null;
  const p = clone(profile);
  if (pay === 'ticket') p.tickets -= times; else p.pearls -= pullCost(pay, times);
  const pulls: Pull[] = [];
  for (let i = 0; i < times; i++) {
    const r = roll(p.rng, p.pity);
    p.rng = r.rng; p.pity = r.pity; p.pulls++;
    pulls.push({ ...obtain(p, r.unit), used: r.used });
  }
  return { profile: p, pulls };
}

// ---- Shop, squad, unlocks -----------------------------------------------------------------------

export const sandForSale = (p: Readonly<Profile>): boolean => clearedCount(p) >= META.sandStage && !p.owned.includes('crab_sand');
export function buySand(profile: Readonly<Profile>): { profile: Profile; gain: Gain } | null {
  if (!sandForSale(profile) || profile.pearls < META.sandPrice) return null;
  const p = clone(profile);
  p.pearls -= META.sandPrice;
  return { profile: p, gain: obtain(p, 'crab_sand') };
}

export function buySkin(profile: Readonly<Profile>, unit: UnitId, skin: SkinId): Profile | null {
  const def = SKINS.find((s) => s.id === skin)!, key = `${unit}:${skin}`;
  if (!profile.owned.includes(unit) || profile.skins.includes(key) || (profile.shards[unit] ?? 0) < def.cost) return null;
  const p = clone(profile);
  p.shards[unit] = p.shards[unit]! - def.cost;
  p.skins = [...p.skins, key];
  p.worn[unit] = skin;
  return p;
}
export function wearSkin(profile: Readonly<Profile>, unit: UnitId, skin: SkinId | null): Profile | null {
  if (skin && !profile.skins.includes(`${unit}:${skin}`)) return null;
  const p = clone(profile);
  if (skin) p.worn[unit] = skin; else delete p.worn[unit];
  return p;
}

export function toggleSquad(profile: Readonly<Profile>, unit: UnitId): { profile: Profile } | { issue: 'unowned' | 'full' | 'last' } {
  if (!profile.owned.includes(unit)) return { issue: 'unowned' };
  const p = clone(profile);
  if (p.squad.includes(unit)) {
    if (p.squad.length === 1) return { issue: 'last' };
    p.squad = p.squad.filter((u) => u !== unit);
  } else {
    if (p.squad.length >= squadSlots(p)) return { issue: 'full' };
    p.squad = [...p.squad, unit];
  }
  p.fresh = p.fresh.filter((u) => u !== unit);
  return { profile: p };
}

export const isOpen = {
  stage: (p: Readonly<Profile>, id: number) => id <= highestStage(p),
  veteran: (p: Readonly<Profile>) => clearedCount(p) >= META.veteranStage,
  challenge: (p: Readonly<Profile>, id: number) => clearedCount(p) >= CHALLENGES[id - 1]!.after,
  endless: (p: Readonly<Profile>) => clearedCount(p) >= META.endlessStage,
  summon: (p: Readonly<Profile>) => clearedCount(p) >= 1,
};
