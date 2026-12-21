import { MISSIONS, MISSION_REWARD, MISSION_SLOTS, missionById, type MissionGate, type Report } from '../data/missions';
import { CHALLENGES } from '../data/modes';
import { DIFFICULTY, DUPLICATE_PEARLS, MAX_STARS, META, PITY, PITY_KEYS, RATES, SHARDS, SKINS, STAR_COST, WILD_RATE, WISH_SHARE, type PityKey, type SkinId } from '../data/rules';
import { CLEAR_GRANTS, stageById } from '../data/stages';
import { RARITIES, UNIT_IDS, type Difficulty, type Rarity, type UnitId } from '../data/types';
import { COMMONS, UNITS } from '../data/units';
import { nextRandom } from '../sim/rng';
import { boardOf, clearedCount, highestStage, squadSlots, starOf, type Pity, type Profile } from './profile';

export interface Gain { unit: UnitId; duplicate: boolean; shards: number; pearls: number; /** True when this copy finished the shards for the next star. */ ready: boolean }
export interface Finished extends Report { runId: string; nestHp: number; maxNest: number; seed: number; squad: UnitId[] }
export interface Rewards {
  stars: number; newStars: number; firstClear: { pearls: number; tickets: number } | null; starPearls: number; starTickets: number; replayPearls: number; endlessPearls: number;
  gains: Gain[]; achievements: string[]; missions: string[]; unlocks: string[]; best: boolean;
}

const clone = (p: Readonly<Profile>): Profile => structuredClone(p) as Profile;

// ---- Stars --------------------------------------------------------------------------------------

export interface StarPrice { need: number; own: number; wild: number }
/** What the next star costs and how it would be paid: the crab's own shards first, then universal ones. Null at five stars. */
export function starPrice(p: Readonly<Profile>, unit: UnitId): StarPrice | null {
  const star = starOf(p, unit);
  if (star >= MAX_STARS) return null;
  const need = STAR_COST[UNITS[unit].rarity][star - 1]!, own = Math.min(need, p.shards[unit] ?? 0);
  return { need, own, wild: need - own };
}
/** Universal shards usable on a rarity: its own and every rarer kind. */
export const wildFor = (p: Readonly<Profile>, rarity: Rarity): number => RARITIES.slice(RARITIES.indexOf(rarity)).reduce((n, r) => n + p.wild[r], 0);
export function canStar(p: Readonly<Profile>, unit: UnitId): boolean {
  const c = p.owned.includes(unit) ? starPrice(p, unit) : null;
  return !!c && c.wild <= wildFor(p, UNITS[unit].rarity);
}
/** A finished crab has no use for its own shards, so they turn into universal ones, two for one. */
function meltDown(p: Profile, unit: UnitId): void {
  const have = p.shards[unit] ?? 0;
  if (starOf(p, unit) < MAX_STARS || have < WILD_RATE) return;
  p.wild[UNITS[unit].rarity] += Math.floor(have / WILD_RATE);
  p.shards[unit] = have % WILD_RATE;
}
export function starUp(profile: Readonly<Profile>, unit: UnitId): Profile | null {
  if (!canStar(profile, unit)) return null;
  const p = clone(profile), c = starPrice(p, unit)!;
  p.shards[unit] = (p.shards[unit] ?? 0) - c.own;
  let left = c.wild;
  for (const r of RARITIES.slice(RARITIES.indexOf(UNITS[unit].rarity))) { const use = Math.min(left, p.wild[r]); p.wild[r] -= use; left -= use; }
  p.levels[unit] = starOf(p, unit) + 1;
  meltDown(p, unit);
  return p;
}

/** Adds a crab, or turns a duplicate into that crab's shards plus a few pearls. Mutates its own copy. */
function obtain(p: Profile, unit: UnitId): Gain {
  if (p.owned.includes(unit)) {
    const shards = SHARDS[UNITS[unit].rarity], c = starPrice(p, unit), before = p.shards[unit] ?? 0;
    p.shards[unit] = before + shards;
    p.pearls += DUPLICATE_PEARLS;
    meltDown(p, unit);
    return { unit, duplicate: true, shards, pearls: DUPLICATE_PEARLS, ready: !!c && before < c.need && before + shards >= c.need };
  }
  p.owned = [...p.owned, unit];
  p.fresh = [...p.fresh, unit];
  if (p.squad.length < squadSlots(p)) p.squad = [...p.squad, unit];
  return { unit, duplicate: false, shards: 0, pearls: 0, ready: false };
}

// ---- Achievements and missions ------------------------------------------------------------------

export const ACHIEVEMENTS: readonly { id: string; name: string; text: string; done: (p: Readonly<Profile>) => boolean }[] = [
  ...([[1, 'Mở Bờ'], [5, 'Phá Cổng'], [10, 'Qua Cồn Cát'], [15, 'Vượt Biển Băng'], [20, 'Giữ Ngai'], [25, 'Nhổ Rễ'], [30, 'Trục Vớt'], [35, 'Tắt Lửa'], [40, 'Lặng Bão']] as const).map(([n, name]) => ({ id: `win${n}`, name, text: `Thắng màn ${n}`, done: (p: Readonly<Profile>) => p.stars[n - 1]! > 0 })),
  { id: 'branches', name: 'Đủ Hai Mai', text: 'Thử cả 2 nhánh của 4 cua đầu tiên', done: (p) => COMMONS.slice(0, 4).every((u) => p.branches.includes(`${u}_a`) && p.branches.includes(`${u}_b`)) },
  { id: 'star3', name: 'Vỏ Sáng', text: 'Đưa một cua lên 3★', done: (p) => UNIT_IDS.some((u) => starOf(p, u) >= 3) },
  { id: 'star5', name: 'Năm Sao', text: 'Đưa một cua lên 5★', done: (p) => UNIT_IDS.some((u) => starOf(p, u) >= 5) },
  { id: 'hard5', name: 'Mai Dày', text: 'Thắng 5 màn ở Khó', done: (p) => p.hard.filter((s) => s > 0).length >= 5 },
  { id: 'nightmare1', name: 'Mở Mắt Trong Đêm', text: 'Thắng 1 màn ở Ác Mộng', done: (p) => p.nightmare.some((s) => s > 0) },
];
function settleAchievements(p: Profile): string[] {
  const won = ACHIEVEMENTS.filter((a) => !p.achievements.includes(a.id) && a.done(p)).map((a) => a.id);
  p.achievements = [...p.achievements, ...won];
  p.tickets += won.length * META.achievementTickets;
  return won;
}
/** Runs the achievement check after something outside a battle, such as a new star. */
export function checkAchievements(profile: Readonly<Profile>): { profile: Profile; achievements: string[] } {
  const p = clone(profile);
  return { achievements: settleAchievements(p), profile: p };
}

const gate = (p: Readonly<Profile>): MissionGate => ({ cleared: clearedCount(p), hard: p.hard.filter((s) => s > 0).length, owned: p.owned });
/** Fills empty mission slots from the rotating list, skipping what this player cannot do yet. */
export function fillMissions(p: Profile): void {
  for (let tries = 0; p.missions.length < MISSION_SLOTS && tries < MISSIONS.length; tries++) {
    const m = MISSIONS[p.missionAt % MISSIONS.length]!;
    p.missionAt++;
    if (!p.missions.some((x) => x.id === m.id) && (!m.open || m.open(gate(p)))) p.missions = [...p.missions, { id: m.id, n: 0 }];
  }
}
function settleMissions(p: Profile, r: Report): string[] {
  const done: string[] = [];
  p.missions = p.missions.map((m) => ({ ...m, n: Math.min(missionById(m.id)!.goal, m.n + missionById(m.id)!.gain(r)) }));
  p.missions = p.missions.filter((m) => { if (m.n < missionById(m.id)!.goal) return true; done.push(m.id); return false; });
  p.tickets += done.length * MISSION_REWARD.tickets;
  p.pearls += done.length * MISSION_REWARD.pearls;
  p.missionsDone += done.length;
  fillMissions(p);
  return done;
}

// ---- After a battle -----------------------------------------------------------------------------

/** Three stars need the whole nest, two stars three quarters of it. */
export const starsFor = (nestHp: number, maxNest: number): number => (nestHp >= maxNest ? 3 : nestHp >= Math.ceil(maxNest * META.star2) ? 2 : 1);

/** Pays a finished battle once. A second call with the same run returns null and changes nothing. */
export function settle(profile: Readonly<Profile>, f: Finished): { profile: Profile; rewards: Rewards } | null {
  if (profile.claimed.includes(f.runId)) return null;
  const p = clone(profile), d = DIFFICULTY[f.difficulty];
  p.claimed = [...p.claimed, f.runId].slice(-60);
  p.run = null;
  const r: Rewards = { stars: 0, newStars: 0, firstClear: null, starPearls: 0, starTickets: 0, replayPearls: 0, endlessPearls: 0, gains: [], achievements: [], missions: [], unlocks: [], best: false };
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
  } else if (f.win && f.mode === 'campaign') {
    const board = boardOf(p, f.difficulty), before = board[f.ref - 1] ?? 0;
    r.stars = starsFor(f.nestHp, f.maxNest);
    r.newStars = Math.max(0, r.stars - before);
    r.starPearls = r.newStars * META.starPearls;
    if (r.stars === 3 && before < 3) r.starTickets = d.starTickets;
    board[f.ref - 1] = Math.max(before, r.stars);
    if (before > 0) r.replayPearls = d.replay;
    else if (f.difficulty === 'normal') {
      const s = stageById(f.ref);
      r.firstClear = { pearls: META.firstClearPearls(f.ref), tickets: s.tickets };
      if (f.ref === 1 && !p.owned.includes('crab_artillery')) r.gains.push(obtain(p, 'crab_artillery'));
      const grant = CLEAR_GRANTS[f.ref];
      if (grant) r.gains.push(obtain(p, grant));
      r.unlocks.push(s.unlock);
      p.tutorialDone = true;
    } else r.firstClear = { pearls: d.pearls, tickets: d.tickets };
  }
  p.pearls += (r.firstClear?.pearls ?? 0) + r.starPearls + r.replayPearls;
  p.tickets += (r.firstClear?.tickets ?? 0) + r.starTickets;
  r.achievements = settleAchievements(p);
  r.missions = settleMissions(p, f);
  return { profile: p, rewards: r };
}

export function noteBranch(profile: Readonly<Profile>, form: string): { profile: Profile; achievements: string[] } {
  if (profile.branches.includes(form)) return { profile: profile as Profile, achievements: [] };
  const p = clone(profile);
  p.branches = [...p.branches, form];
  return { profile: p, achievements: settleAchievements(p) };
}

// ---- Summoning ----------------------------------------------------------------------------------

export type Guarantee = 'none' | PityKey;
export type Wish = Partial<Record<Rarity, UnitId>>;
export const poolOf = (rarity: Rarity): UnitId[] => UNIT_IDS.filter((u) => UNITS[u].rarity === rarity);
/** Published chance of one crab on a normal pull, in percent, with the wish counted in. */
export function chanceOf(unit: UnitId, wish: Wish = {}): number {
  const rarity = UNITS[unit].rarity, n = poolOf(rarity).length, w = wish[rarity];
  if (!w || n === 1) return RATES[rarity] / n;
  return RATES[rarity] * (w === unit ? WISH_SHARE : (1 - WISH_SHARE) / (n - 1));
}
/** Pulls left until each guarantee, counting the guaranteed one. */
export const pityLeft = (pity: Pity, key: PityKey): number => Math.max(1, PITY[key] - pity[key]);

/** One roll: the rarest guarantee that is due, then the dice for the rarity, then the dice for the crab. */
export function roll(rng: number, pity: Pity, wish: Wish = {}): { unit: UnitId; rng: number; pity: Pity; used: Guarantee } {
  const used: Guarantee = PITY_KEYS.find((k) => pity[k] >= PITY[k] - 1) ?? 'none';
  const from = RARITIES.slice(used === 'none' ? 0 : RARITIES.indexOf(used));
  const first = nextRandom(rng);
  let x = first.value * from.reduce((s, r) => s + RATES[r], 0), rarity = from[from.length - 1]!;
  for (const r of from) { x -= RATES[r]; if (x < 0) { rarity = r; break; } }
  // The wished crab takes half of the hits; the other half is even over the rest of that rarity.
  const second = nextRandom(first.state), all = poolOf(rarity), w = all.length > 1 ? wish[rarity] : undefined, pool = w ? all.filter((u) => u !== w) : all;
  const y = w ? (second.value - WISH_SHARE) / (1 - WISH_SHARE) : second.value;
  const unit = w && y < 0 ? w : pool[Math.min(pool.length - 1, Math.floor(y * pool.length))]!;
  const rank = RARITIES.indexOf(rarity), next = (k: PityKey) => (rank >= RARITIES.indexOf(k) ? 0 : pity[k] + 1);
  return { unit, rng: second.state, used, pity: { rare: next('rare'), epic: next('epic'), mythic: next('mythic') } };
}

export interface Pull extends Gain { used: Guarantee }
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
    const r = roll(p.rng, p.pity, p.wish);
    p.rng = r.rng; p.pity = r.pity; p.pulls++;
    pulls.push({ ...obtain(p, r.unit), used: r.used });
  }
  return { profile: p, pulls };
}

/** Picks the favourite of a rarity, or clears it when it is already the favourite. */
export function setWish(profile: Readonly<Profile>, unit: UnitId): Profile {
  const p = clone(profile), r = UNITS[unit].rarity;
  if (p.wish[r] === unit) delete p.wish[r]; else p.wish[r] = unit;
  return p;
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
  if (!profile.owned.includes(unit) || profile.skins.includes(key) || profile.pearls < def.cost) return null;
  const p = clone(profile);
  p.pearls -= def.cost;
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

export const TEAM_SLOTS = 3;
export function saveTeam(profile: Readonly<Profile>, slot: number, name: string): Profile {
  const p = clone(profile);
  p.teams[slot] = { name: name.trim().slice(0, 16) || `Đội ${slot + 1}`, units: [...p.squad] };
  return p;
}
/** Brings a kept squad back, cut to the slots open today. */
export function loadTeam(profile: Readonly<Profile>, slot: number): Profile | null {
  const t = profile.teams[slot];
  if (!t) return null;
  const p = clone(profile), units = t.units.filter((u) => p.owned.includes(u)).slice(0, squadSlots(p));
  if (!units.length) return null;
  p.squad = units;
  return p;
}

export const isOpen = {
  stage: (p: Readonly<Profile>, id: number, d: Difficulty = 'normal') => id <= highestStage(p) && (d === 'normal' || (d === 'hard' ? p.stars : p.hard)[id - 1]! > 0),
  challenge: (p: Readonly<Profile>, id: number) => clearedCount(p) >= CHALLENGES[id - 1]!.after,
  endless: (p: Readonly<Profile>) => clearedCount(p) >= META.endlessStage,
  summon: (p: Readonly<Profile>) => clearedCount(p) >= 1,
};
