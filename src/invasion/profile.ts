import type { KeyValueStore } from '../meta/profile';
import { CRAB_IDS, STAGES, XP, starsFor, stageById, xpFor, type CrabId } from './data';
import type { MatchResult } from './sim';

export const SIEGE_KEY = 'crab_invasion_v1';
export const SIEGE_VERSION = 1;

export interface Growth { level: number; xp: number }
export interface SiegeSettings { master: number; music: number; sfx: number; muted: boolean; reducedMotion: boolean }
export interface SiegeProfile {
  version: number;
  /** Goes up by one on every write, so a second tab can tell its copy is old. */
  revision: number;
  roster: Record<CrabId, Growth>;
  best: Record<string, { seconds: number; stars: number }>;
  wins: number; played: number; taught: boolean;
  /** Receipt of the last match that was paid out. */
  settled: string;
  settings: SiegeSettings;
}
export interface Gain { crab: CrabId; xp: number; before: Growth; after: Growth }
export interface Payout { gains: Gain[]; stars: number; first: boolean; record: boolean }

export const newSiegeProfile = (calm = false): SiegeProfile => ({
  version: SIEGE_VERSION, revision: 0, roster: Object.fromEntries(CRAB_IDS.map((c) => [c, { level: 1, xp: 0 }])) as Record<CrabId, Growth>,
  best: {}, wins: 0, played: 0, taught: false, settled: '', settings: { master: 0.8, music: 0.5, sfx: 0.7, muted: false, reducedMotion: calm },
});

export function grow(g: Growth, xp: number): Growth {
  let { level } = g, left = g.xp + xp;
  while (level < XP.max && left >= xpFor(level)) { left -= xpFor(level); level++; }
  return { level, xp: level >= XP.max ? 0 : left };
}
export const xpOf = (r: Pick<MatchResult, 'stage' | 'won' | 'zones'>, first: boolean): number =>
  Math.floor((XP.zone * r.zones + (r.won ? XP.win + (first ? XP.first : 0) : 0)) * stageById(r.stage).xp);

/** Pays a finished match. Paying the same match twice changes nothing. */
export function settleSiege(p: SiegeProfile, r: MatchResult): { profile: SiegeProfile; payout: Payout } | null {
  if (p.settled === r.matchId) return null;
  const old = p.best[r.stage], first = r.won && !old, xp = xpOf(r, first), stars = r.won ? starsFor(r.seconds, stageById(r.stage).limit) : 0;
  const gains = r.joined.map((crab): Gain => ({ crab, xp, before: p.roster[crab], after: grow(p.roster[crab], xp) }));
  const record = r.won && (!old || r.seconds < old.seconds);
  return {
    profile: {
      ...p, settled: r.matchId, played: p.played + 1, wins: p.wins + (r.won ? 1 : 0), roster: { ...p.roster, ...Object.fromEntries(gains.map((g) => [g.crab, g.after])) },
      best: r.won ? { ...p.best, [r.stage]: { seconds: Math.min(old?.seconds ?? Infinity, r.seconds), stars: Math.max(old?.stars ?? 0, stars) } } : p.best,
    },
    payout: { gains, stars, first, record },
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
const share = (v: unknown, d: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);

/** Anything odd in a save falls back piece by piece; a good part is never thrown away with a bad one. */
export function readSiege(raw: unknown, calm = false): SiegeProfile | null {
  if (!isObject(raw) || typeof raw.version !== 'number') return null;
  const p = newSiegeProfile(calm), roster = isObject(raw.roster) ? raw.roster : {}, best = isObject(raw.best) ? raw.best : {}, s = isObject(raw.settings) ? raw.settings : {};
  for (const c of CRAB_IDS) { const g = roster[c]; if (!isObject(g)) continue; const level = whole(g.level, 1, XP.max); p.roster[c] = { level, xp: level >= XP.max ? 0 : whole(g.xp, 0, xpFor(level) - 1) }; }
  for (const stage of STAGES) { const b = best[stage.id]; if (isObject(b) && typeof b.seconds === 'number' && b.seconds > 0) p.best[stage.id] = { seconds: b.seconds, stars: whole(b.stars, 1, 3) }; }
  return {
    ...p, revision: whole(raw.revision, 0, 1e9), wins: whole(raw.wins, 0, 1e9), played: whole(raw.played, 0, 1e9), taught: raw.taught === true, settled: typeof raw.settled === 'string' ? raw.settled : '',
    settings: { master: share(s.master, 0.8), music: share(s.music, 0.5), sfx: share(s.sfx, 0.7), muted: s.muted === true, reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : calm },
  };
}

export class SiegeStore {
  private p: SiegeProfile;
  /** False once the browser refused to keep a save; play goes on in memory. */
  saved = true;
  /** A save from a newer build is left alone. */
  readonly locked: boolean = false;
  constructor(private readonly storage: KeyValueStore | null, private readonly calm = false) {
    const text = this.text();
    let raw: unknown = null;
    try { raw = text ? JSON.parse(text) : null; } catch { raw = null; }
    this.p = readSiege(raw, calm) ?? newSiegeProfile(calm);
    if (isObject(raw) && typeof raw.version === 'number' && raw.version > SIEGE_VERSION) { this.locked = true; this.saved = false; }
    else if (text && !readSiege(raw)) { try { storage?.setItem(`${SIEGE_KEY}.broken`, text); } catch { /* nothing more to do */ } }
  }
  private text(): string | null { try { return this.storage?.getItem(SIEGE_KEY) ?? null; } catch { return null; } }
  get(): Readonly<SiegeProfile> { return this.p; }

  /** Applies a change on top of the newest save, which another tab may have written meanwhile. */
  update(change: (p: SiegeProfile) => SiegeProfile): void {
    let base = this.p;
    if (!this.locked) { try { const now = readSiege(JSON.parse(this.text() ?? 'null'), this.calm); if (now && now.revision > base.revision) base = now; } catch { /* keep ours */ } }
    const next = change(base);
    this.p = { ...next, revision: base.revision + 1 };
    if (this.locked) return;
    try { if (!this.storage) throw new Error('no storage'); this.storage.setItem(SIEGE_KEY, JSON.stringify(this.p)); this.saved = true; } catch { this.saved = false; }
  }
  settle(r: MatchResult): Payout | null {
    let payout: Payout | null = null;
    this.update((p) => { const out = settleSiege(p, r); payout = out?.payout ?? null; return out?.profile ?? p; });
    return payout;
  }
  reset(): void { this.update((p) => ({ ...newSiegeProfile(this.calm), revision: p.revision, settings: p.settings })); }
}
