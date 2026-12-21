import { MAX_SQUAD, PROGRESSION } from '../data/rules';
import { STAGE_IDS } from '../data/stages';
import { isAllyId, isHero } from '../data/units';
import type { AllyId, StageId } from '../data/types';

export const PROFILE_VERSION = 1;
export const PROFILE_KEY = 'crab_siege.profile';

export interface Settings {
  volume: number;
  muted: boolean;
  shake: boolean;
  reducedMotion: boolean;
  lowFx: boolean;
}

export interface Profile {
  version: number;
  /** False until the cold-open battle has started once. */
  started: boolean;
  owned: AllyId[];
  levels: Partial<Record<AllyId, number>>;
  squad: (AllyId | null)[];
  hero: AllyId | null;
  cleared: StageId[];
  tickets: number;
  pearls: number;
  /** A separate entitlement: one guaranteed roll that survives reloads and is spent once. */
  tutorialTicket: 'none' | 'pending' | 'used';
  /** Stays true until the tutorial crab has been put in the squad. */
  equipNudge: boolean;
  firstUpgradeBonus: boolean;
  /** Units obtained but not looked at in the squad screen yet. */
  fresh: AllyId[];
  /** Saved RNG state, so reloading cannot re-roll a result. */
  rng: number;
  lastClaimedRun: string | null;
  settings: Settings;
}

export const defaultSettings = (reducedMotion = false): Settings => ({
  volume: 0.6, muted: false, shake: true, reducedMotion, lowFx: false,
});

export function newProfile(seed: number, reducedMotion = false): Profile {
  return {
    version: PROFILE_VERSION, started: false,
    owned: ['crab_brawler'], levels: { crab_brawler: 1 },
    squad: ['crab_brawler', null, null, null], hero: null,
    cleared: [], tickets: 0, pearls: 0,
    tutorialTicket: 'none', equipNudge: false, firstUpgradeBonus: false, fresh: [],
    rng: seed >>> 0, lastClaimedRun: null,
    settings: defaultSettings(reducedMotion),
  };
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 999999) : 0;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const uniqueUnits = (v: unknown): AllyId[] => (Array.isArray(v) ? [...new Set(v.filter(isAllyId))] : []);

/** Repairs whatever can be repaired; every field falls back on its own. */
export function parseProfile(raw: unknown, seed: number, reducedMotion = false): Profile {
  const p = newProfile(seed, reducedMotion);
  if (!isObject(raw) || typeof raw.version !== 'number' || raw.version > PROFILE_VERSION) return p;

  p.started = bool(raw.started, false);
  p.owned = [...new Set<AllyId>(['crab_brawler', ...uniqueUnits(raw.owned)])];
  const levels = isObject(raw.levels) ? raw.levels : {};
  p.levels = {};
  for (const id of p.owned) p.levels[id] = Math.min(PROGRESSION.maxLevel, Math.max(1, count(levels[id]) || 1));

  if (Array.isArray(raw.squad)) {
    const seen = new Set<AllyId>();
    p.squad = Array.from({ length: MAX_SQUAD }, (_, i) => {
      const id: unknown = (raw.squad as unknown[])[i];
      if (!isAllyId(id) || isHero(id) || !p.owned.includes(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
  }
  if (!p.squad.some((id) => id !== null)) p.squad[0] = 'crab_brawler';
  p.hero = isAllyId(raw.hero) && isHero(raw.hero) && p.owned.includes(raw.hero) ? raw.hero : null;

  // Stages unlock in order, so only an unbroken run from stage 1 is believable.
  const cleared = Array.isArray(raw.cleared) ? raw.cleared : [];
  p.cleared = [];
  for (const id of STAGE_IDS) { if (!cleared.includes(id)) break; p.cleared.push(id); }

  p.tickets = count(raw.tickets);
  p.pearls = count(raw.pearls);
  const t = raw.tutorialTicket;
  p.tutorialTicket = t === 'pending' || t === 'used' ? t : p.cleared.includes(1) ? 'pending' : 'none';
  p.equipNudge = bool(raw.equipNudge, false);
  p.firstUpgradeBonus = bool(raw.firstUpgradeBonus, false);
  p.fresh = uniqueUnits(raw.fresh).filter((id) => p.owned.includes(id));
  if (typeof raw.rng === 'number' && Number.isFinite(raw.rng)) p.rng = raw.rng >>> 0;
  p.lastClaimedRun = typeof raw.lastClaimedRun === 'string' ? raw.lastClaimedRun : null;

  const s = isObject(raw.settings) ? raw.settings : {};
  const d = p.settings;
  p.settings = {
    volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : d.volume,
    muted: bool(s.muted, d.muted), shake: bool(s.shake, d.shake),
    reducedMotion: bool(s.reducedMotion, d.reducedMotion), lowFx: bool(s.lowFx, d.lowFx),
  };
  return p;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Holds the live profile. `commit` is the only way to change it, and it writes to storage in the
 * same synchronous call, so a double click or a reload never sees half of a change.
 */
export class ProfileStore {
  private current: Profile;
  /** False when the browser refuses storage; the game still runs for the session. */
  persistent = true;

  constructor(
    private readonly storage: KeyValueStore | null,
    private readonly makeSeed: () => number,
    private readonly reducedMotion = false,
  ) {
    let raw: unknown = null;
    try {
      const text = storage?.getItem(PROFILE_KEY);
      raw = text ? JSON.parse(text) : null;
    } catch { raw = null; }
    this.current = parseProfile(raw, makeSeed(), reducedMotion);
  }

  get(): Readonly<Profile> { return this.current; }

  commit(next: Profile): void {
    this.current = next;
    try {
      if (!this.storage) throw new Error('no storage');
      this.storage.setItem(PROFILE_KEY, JSON.stringify(next));
      this.persistent = true;
    } catch { this.persistent = false; }
  }

  reset(): void {
    const { settings } = this.current;
    try { this.storage?.removeItem(PROFILE_KEY); } catch { /* nothing to clear */ }
    this.current = { ...newProfile(this.makeSeed(), this.reducedMotion), settings };
  }
}
