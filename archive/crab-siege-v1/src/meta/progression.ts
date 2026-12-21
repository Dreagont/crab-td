import { BANNER, DUPLICATE_PEARLS, MAX_SQUAD, PROGRESSION, TUTORIAL_UNIT } from '../data/rules';
import { FIRST_CLEAR, STAGE_IDS } from '../data/stages';
import { ALLIES, isHero } from '../data/units';
import type { AllyId, StageId } from '../data/types';
import { nextRandom } from '../sim/rng';
import type { Profile } from './profile';

/*
 * Every function takes a profile and returns a new one (or null when the action is not allowed).
 * The caller commits the result once, so cost and gain can never be separated.
 */

export const isUnlocked = (p: Readonly<Profile>, stage: StageId): boolean =>
  stage === 1 || p.cleared.includes((stage - 1) as StageId);
export const nextStage = (p: Readonly<Profile>): StageId =>
  STAGE_IDS.find((id) => !p.cleared.includes(id)) ?? 5;

function addUnit(p: Profile, id: AllyId): boolean {
  if (p.owned.includes(id)) return false;
  p.owned = [...p.owned, id];
  p.levels = { ...p.levels, [id]: 1 };
  p.fresh = [...p.fresh, id];
  return true;
}

export interface BattleReward {
  firstClear: boolean;
  tickets: number;
  pearls: number;
  newUnits: AllyId[];
  tutorialTicket: boolean;
}

/** Pays a win exactly once per run. */
export function claimWin(prev: Readonly<Profile>, stage: StageId, runId: string): { profile: Profile; reward: BattleReward } | null {
  if (prev.lastClaimedRun === runId) return null;
  const p: Profile = { ...prev, lastClaimedRun: runId };
  if (prev.cleared.includes(stage)) {
    p.pearls += PROGRESSION.replayPearls;
    return { profile: p, reward: { firstClear: false, tickets: 0, pearls: PROGRESSION.replayPearls, newUnits: [], tutorialTicket: false } };
  }
  const r = FIRST_CLEAR[stage];
  p.cleared = [...prev.cleared, stage].sort((a, b) => a - b);
  p.tickets += r.tickets;
  p.pearls += r.pearls;
  const newUnits = r.units.filter((id) => addUnit(p, id));
  // The guard was already fought with during stage 1, so it keeps its place.
  if (stage === 1 && p.squad.includes(null)) {
    for (const id of newUnits) p.squad = fillSlot(p.squad, id);
    p.fresh = p.fresh.filter((id) => !newUnits.includes(id));
  }
  const tutorialTicket = r.tutorialTicket === true && p.tutorialTicket === 'none';
  if (tutorialTicket) p.tutorialTicket = 'pending';
  return { profile: p, reward: { firstClear: true, tickets: r.tickets, pearls: r.pearls, newUnits, tutorialTicket } };
}

export interface RollResult {
  unit: AllyId;
  duplicate: boolean;
  pearls: number;
  tutorial: boolean;
}

/** Maps a number in [0, 1) onto the published table. */
export function pickFromBanner(value: number): AllyId {
  let acc = 0;
  for (const entry of BANNER) {
    acc += entry.pct;
    if (value * 100 < acc) return entry.id;
  }
  return BANNER[BANNER.length - 1]!.id;
}

/** Spends the tutorial ticket first, then regular tickets. */
export function roll(prev: Readonly<Profile>): { profile: Profile; result: RollResult } | null {
  const p: Profile = { ...prev };
  const tutorial = prev.tutorialTicket === 'pending';
  let unit: AllyId;
  if (tutorial) {
    p.tutorialTicket = 'used';
    p.equipNudge = true;
    unit = TUTORIAL_UNIT;
  } else {
    if (prev.tickets < 1) return null;
    p.tickets--;
    const r = nextRandom(prev.rng);
    p.rng = r.state;
    unit = pickFromBanner(r.value);
  }
  const duplicate = !addUnit(p, unit);
  const pearls = duplicate ? DUPLICATE_PEARLS[ALLIES[unit].rarity] : 0;
  p.pearls += pearls;
  return { profile: p, result: { unit, duplicate, pearls, tutorial } };
}

export const levelOf = (p: Readonly<Profile>, id: AllyId): number => p.levels[id] ?? 1;

export function upgradeCost(p: Readonly<Profile>, id: AllyId): number | null {
  if (!p.owned.includes(id) || isHero(id)) return null;
  return PROGRESSION.upgradeCost[levelOf(p, id) - 1] ?? null;
}

export function upgrade(prev: Readonly<Profile>, id: AllyId): { profile: Profile; bonusTickets: number } | null {
  const cost = upgradeCost(prev, id);
  if (cost === null || prev.pearls < cost) return null;
  const bonusTickets = prev.firstUpgradeBonus ? 0 : PROGRESSION.firstUpgradeTickets;
  return {
    bonusTickets,
    profile: {
      ...prev, pearls: prev.pearls - cost, levels: { ...prev.levels, [id]: levelOf(prev, id) + 1 },
      tickets: prev.tickets + bonusTickets, firstUpgradeBonus: true,
    },
  };
}

function fillSlot(squad: (AllyId | null)[], id: AllyId): (AllyId | null)[] {
  const i = squad.indexOf(null);
  return i < 0 || squad.includes(id) ? squad : squad.map((s, k) => (k === i ? id : s));
}

function settle(p: Profile): Profile {
  if (p.squad.includes(TUTORIAL_UNIT)) p.equipNudge = false;
  return p;
}

/** Puts a unit in the first empty slot (or the hero slot). Null when there is no room. */
export function equip(prev: Readonly<Profile>, id: AllyId, slot?: number): Profile | null {
  if (!prev.owned.includes(id)) return null;
  const fresh = prev.fresh.filter((u) => u !== id);
  if (isHero(id)) return { ...prev, hero: id, fresh };
  if (slot === undefined) {
    if (prev.squad.includes(id) || !prev.squad.includes(null)) return null;
    return settle({ ...prev, fresh, squad: fillSlot(prev.squad, id) });
  }
  if (slot < 0 || slot >= MAX_SQUAD) return null;
  // Moving onto an occupied slot swaps, so a unit can never appear twice.
  const from = prev.squad.indexOf(id);
  const squad = [...prev.squad];
  if (from >= 0) squad[from] = squad[slot] ?? null;
  squad[slot] = id;
  return settle({ ...prev, fresh, squad });
}

/** Removes a unit. The last regular crab has to stay. */
export function unequip(prev: Readonly<Profile>, id: AllyId): Profile | null {
  if (isHero(id)) return prev.hero === id ? { ...prev, hero: null } : null;
  if (!prev.squad.includes(id) || prev.squad.filter(Boolean).length <= 1) return null;
  return { ...prev, squad: prev.squad.map((s) => (s === id ? null : s)) };
}
