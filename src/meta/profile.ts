import { COMBO_IDS, type ComboId } from '../data/combos';
import { isFoeId } from '../data/enemies';
import { CHALLENGES } from '../data/modes';
import { MISSIONS, missionById } from '../data/missions';
import { MAX_STARS, PITY, SKINS, SLOT_STAGE, slotsAt, type SkinId } from '../data/rules';
import { CLEAR_GRANTS, STAGE_COUNT } from '../data/stages';
import { DIFFICULTIES, RARITIES, TARGET_MODES, UNIT_IDS, type Branch, type Difficulty, type FoeId, type Mode, type Rarity, type TargetMode, type UnitId } from '../data/types';
import { UNITS, isUnitId } from '../data/units';
import type { Checkpoint } from '../sim/battle';

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'crab_td_v1';
export const BACKUP_KEY = 'crab_td_v1.backup';
/** The last save written by version 1, kept apart so that later backups never replace it. */
export const V1_KEY = 'crab_td_v1.before_v2';
/** The siege prototype's save. It is only ever detected, never read into this game or changed. */
export const OLD_SAVE_KEY = 'crab_siege.profile';

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface Settings {
  master: number; music: number; sfx: number; ambience: number; muted: boolean;
  shake: boolean; reducedMotion: boolean; quality: Quality; numbers: boolean; quickPlace: boolean;
  /** Pause and explain a foe the first time it shows up. */
  meet: boolean;
}
export interface SavedRun {
  runId: string; mode: Mode; difficulty: Difficulty; ref: number; seed: number; squad: UnitId[]; stars: Partial<Record<UnitId, number>>; highest: number; tutorial: boolean; cp: Checkpoint;
}
export interface Pity { rare: number; epic: number; mythic: number }
export interface SavedTeam { name: string; units: UnitId[] }
export interface SavedLayout { unit: UnitId; x: number; y: number }
export interface EndlessScore { wave: number; seed: number; squad: UnitId[] }

export interface Profile {
  version: number;
  started: boolean;
  tutorialDone: boolean;
  /** Best stars per stage, index 0 is stage 1. Zero means not cleared. */
  stars: number[];
  hard: number[];
  nightmare: number[];
  challenges: number[];
  owned: UnitId[];
  fresh: UnitId[];
  /** Star level per crab; a missing entry means one star. */
  levels: Partial<Record<UnitId, number>>;
  shards: Partial<Record<UnitId, number>>;
  /** Universal shards, kept by the rarity they came from. They work on that rarity and everything below it. */
  wild: Record<Rarity, number>;
  skins: string[];
  worn: Partial<Record<UnitId, SkinId>>;
  squad: UnitId[];
  /** Named squads kept for later; an empty slot is null. */
  teams: (SavedTeam | null)[];
  tickets: number;
  pearls: number;
  /** Saved generator state, so reloading can never re-roll a pull. */
  rng: number;
  pity: Pity;
  /** One favourite per rarity: half of that rarity's hits land on it. */
  wish: Partial<Record<Rarity, UnitId>>;
  pulls: number;
  /** Receipts of finished battles that were already paid out. */
  claimed: string[];
  achievements: string[];
  missions: { id: string; n: number }[];
  /** Where the mission list continues, and how many were ever finished. */
  missionAt: number;
  missionsDone: number;
  branches: string[];
  seen: FoeId[];
  /** Combos this player has set off at least once. */
  combos: ComboId[];
  tips: string[];
  endless: { best: number; scores: EndlessScore[] };
  presets: Partial<Record<UnitId, TargetMode>>;
  layouts: Record<string, SavedLayout[]>;
  run: SavedRun | null;
  settings: Settings;
}

export const defaultSettings = (reducedMotion = false): Settings => ({
  master: 0.8, music: 0.5, sfx: 0.7, ambience: 0.4, muted: false,
  shake: !reducedMotion, reducedMotion, quality: 'auto', numbers: true, quickPlace: false, meet: true,
});

export function newProfile(seed: number, reducedMotion = false): Profile {
  return {
    version: SAVE_VERSION, started: false, tutorialDone: false,
    stars: Array(STAGE_COUNT).fill(0) as number[], hard: Array(STAGE_COUNT).fill(0) as number[], nightmare: Array(STAGE_COUNT).fill(0) as number[], challenges: [],
    owned: ['crab_brawler'], fresh: [], levels: {}, shards: {}, wild: { common: 0, rare: 0, epic: 0, mythic: 0 }, skins: [], worn: {}, squad: ['crab_brawler'], teams: [null, null, null],
    tickets: 0, pearls: 0, rng: seed >>> 0, pity: { rare: 0, epic: 0, mythic: 0 }, wish: {}, pulls: 0,
    claimed: [], achievements: [], missions: MISSIONS.slice(0, 3).map((m) => ({ id: m.id, n: 0 })), missionAt: 3, missionsDone: 0, branches: [], seen: [], combos: [], tips: [],
    endless: { best: 0, scores: [] }, presets: {}, layouts: {}, run: null, settings: defaultSettings(reducedMotion),
  };
}

/** Stages open in order. The count of cleared stages from the start, plus one. */
export const highestStage = (p: Pick<Profile, 'stars'>): number => Math.min(STAGE_COUNT, clearedCount(p) + 1);
export const clearedCount = (p: Pick<Profile, 'stars'>): number => { const i = p.stars.findIndex((s) => s === 0); return i < 0 ? STAGE_COUNT : i; };
export const boardOf = (p: Pick<Profile, 'stars' | 'hard' | 'nightmare'>, d: Difficulty): number[] => (d === 'normal' ? p.stars : d === 'hard' ? p.hard : p.nightmare);
export const starOf = (p: Pick<Profile, 'levels'>, u: UnitId): number => p.levels[u] ?? 1;
export const squadSlots = (p: Pick<Profile, 'stars'>): number => slotsAt(highestStage(p));

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown, max = 9_999_999): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const unit01 = (v: unknown, d: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strings = (v: unknown, max: number): string[] => [...new Set(list(v).filter((x): x is string => typeof x === 'string' && x.length < 80))].slice(-max);
const isBranch = (v: unknown): v is Branch => v === 'a' || v === 'b';
const isMode = (v: unknown): v is TargetMode => (TARGET_MODES as readonly unknown[]).includes(v);

/** Version 0 and 1 saves only ever knew twenty stages; the table may grow, this number may not. */
const V1_STAGES = 20;
/** One step per save version. `0` covers early builds that kept cleared stages as a plain list. */
export const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  0: (raw) => ({
    ...raw, version: 1,
    stars: Array.from({ length: V1_STAGES }, (_, i) => (list(raw.cleared).includes(i + 1) ? 1 : count(list(raw.stars)[i], 3))),
  }),
  // Kỳ Cựu becomes Khó with the stars it earned. Shards, crabs, tickets and shells carry over untouched, so old shards can buy stars at once.
  1: (raw) => {
    const { veteran, pity, run, ...rest } = raw, old = isObject(pity) ? pity : {}, dry = count(old.rare, PITY.rare - 1);
    const lost = isObject(run) && run.mode === 'veteran';
    return {
      ...rest, version: 2, hard: list(veteran).slice(0, V1_STAGES),
      // Twenty dry pulls are now more than any guarantee asks for, so a waiting player gets the next one at once.
      pity: { rare: dry, epic: count(old.rare, PITY.epic - 1), mythic: count(old.mythic, PITY.mythic - 1) },
      run: lost ? null : isObject(run) ? { ...run, difficulty: 'normal', stars: {} } : null,
      ...(lost ? { droppedRun: true } : {}),
    };
  },
};
export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let r = raw;
  for (let v = typeof r.version === 'number' ? r.version : 0; v < SAVE_VERSION; v++) r = MIGRATIONS[v]!(r);
  return r;
}

function parseRun(v: unknown): SavedRun | null {
  if (!isObject(v) || !isObject(v.cp) || typeof v.runId !== 'string') return null;
  const cp = v.cp, modes: Mode[] = ['campaign', 'challenge', 'endless'];
  if (!modes.includes(v.mode as Mode) || !DIFFICULTIES.includes(v.difficulty as Difficulty) || !isObject(v.stars) || !Array.isArray(cp.towers) || !isObject(cp.stats)) return null;
  const nums = ['nextWave', 'cash', 'nestHp', 'hornCooldown', 'hornUses', 'time'].every((k) => typeof cp[k] === 'number' && Number.isFinite(cp[k]) && (cp[k] as number) >= 0);
  const towers = cp.towers.every((t) => isObject(t) && isUnitId(t.unit) && typeof t.x === 'number' && typeof t.y === 'number' && typeof t.level === 'number'
    && t.level >= 0 && t.level <= 5 && (t.level < 3 ? t.branch === null : isBranch(t.branch)) && isMode(t.target));
  const squad = list(cp.squad).every(isUnitId) && list(v.squad).every(isUnitId);
  const ref = count(v.ref);
  const refOk = v.mode === 'challenge' ? ref >= 1 && ref <= CHALLENGES.length : v.mode === 'endless' || (ref >= 1 && ref <= STAGE_COUNT);
  return nums && towers && squad && refOk && (cp.nestHp as number) > 0 ? (v as unknown as SavedRun) : null;
}

/** Repairs whatever can be repaired; every field falls back on its own and unknown IDs are dropped. */
export function parseProfile(input: unknown, seed: number, reducedMotion = false, log: (m: string) => void = () => {}): Profile {
  const p = newProfile(seed, reducedMotion);
  if (!isObject(input)) return p;
  if (typeof input.version === 'number' && input.version > SAVE_VERSION) { log('Bản lưu mới hơn game này'); return p; }
  const raw = migrate(input);
  if (raw.droppedRun) log('Kỳ Cựu đã đổi thành Khó, nên trận Kỳ Cựu đang dở không tiếp tục được');
  const units = (v: unknown, where: string): UnitId[] => {
    const all = list(v), ok = [...new Set(all.filter(isUnitId))];
    for (const x of all) if (!isUnitId(x)) log(`Bỏ ID lạ ở ${where}: ${String(x).slice(0, 40)}`);
    return ok;
  };
  p.started = bool(raw.started, false);
  p.tutorialDone = bool(raw.tutorialDone, false);
  // Stages open in order, so only an unbroken run from stage 1 is believable.
  let open = true;
  p.stars = p.stars.map((_, i) => { const s = open ? count(list(raw.stars)[i], 3) : 0; if (!s) open = false; return s; });
  p.hard = p.hard.map((_, i) => (p.stars[i] ? count(list(raw.hard)[i], 3) : 0));
  p.nightmare = p.nightmare.map((_, i) => (p.hard[i] ? count(list(raw.nightmare)[i], 3) : 0));
  p.challenges = [...new Set(list(raw.challenges).filter((c): c is number => CHALLENGES.some((d) => d.id === c)))];
  p.owned = UNIT_IDS.filter((u) => u === 'crab_brawler' || units(raw.owned, 'owned').includes(u));
  p.fresh = units(raw.fresh, 'fresh').filter((u) => p.owned.includes(u));
  // A gift added to a stage later still reaches whoever cleared that stage before.
  for (const [stage, u] of Object.entries(CLEAR_GRANTS)) if (p.stars[Number(stage) - 1] && !p.owned.includes(u)) { p.owned = UNIT_IDS.filter((x) => x === u || p.owned.includes(x)); p.fresh.push(u); log(`Nhận bù ${UNITS[u].name}, quà của màn ${stage}`); }
  for (const u of UNIT_IDS) {
    const n = count(isObject(raw.shards) ? raw.shards[u] : 0, 99999);
    if (n) p.shards[u] = n;
    const star = count(isObject(raw.levels) ? raw.levels[u] : 0, MAX_STARS);
    if (star > 1 && p.owned.includes(u)) p.levels[u] = star;
    const worn = isObject(raw.worn) ? raw.worn[u] : undefined, preset = isObject(raw.presets) ? raw.presets[u] : undefined;
    if (SKINS.some((s) => s.id === worn) && list(raw.skins).includes(`${u}:${String(worn)}`)) p.worn[u] = worn as SkinId;
    if (isMode(preset)) p.presets[u] = preset;
  }
  p.skins = strings(raw.skins, 80).filter((k) => { const [u, s] = k.split(':'); return isUnitId(u) && SKINS.some((x) => x.id === s); });
  p.squad = units(raw.squad, 'squad').filter((u) => p.owned.includes(u)).slice(0, squadSlots(p));
  if (!p.squad.length) p.squad = ['crab_brawler'];
  p.teams = p.teams.map((_, i) => {
    const t = list(raw.teams)[i];
    if (!isObject(t) || typeof t.name !== 'string') return null;
    const all = units(t.units, 'teams').filter((u) => p.owned.includes(u));
    return all.length ? { name: t.name.slice(0, 16) || `Đội ${i + 1}`, units: all.slice(0, SLOT_STAGE.length) } : null;
  });
  p.tickets = count(raw.tickets, 99999);
  p.pearls = count(raw.pearls);
  if (typeof raw.rng === 'number' && Number.isFinite(raw.rng)) p.rng = raw.rng >>> 0;
  if (isObject(raw.pity)) p.pity = { rare: count(raw.pity.rare, PITY.rare - 1), epic: count(raw.pity.epic, PITY.epic - 1), mythic: count(raw.pity.mythic, PITY.mythic - 1) };
  for (const r of RARITIES) {
    p.wild[r] = count(isObject(raw.wild) ? raw.wild[r] : 0, 99999);
    const wish = isObject(raw.wish) ? raw.wish[r] : undefined;
    if (isUnitId(wish) && UNITS[wish].rarity === r) p.wish[r] = wish;
  }
  const missions = list(raw.missions).filter((m): m is { id: string; n: number } => isObject(m) && typeof m.id === 'string' && !!missionById(m.id)).map((m) => ({ id: m.id, n: count(m.n, missionById(m.id)!.goal) }));
  if (missions.length) p.missions = missions.filter((m, i) => missions.findIndex((o) => o.id === m.id) === i).slice(0, 3);
  p.missionAt = typeof raw.missionAt === 'number' ? count(raw.missionAt) : p.missionAt;
  p.missionsDone = count(raw.missionsDone);
  p.pulls = count(raw.pulls);
  p.claimed = strings(raw.claimed, 60);
  p.achievements = strings(raw.achievements, 40);
  p.branches = strings(raw.branches, 80);
  p.seen = [...new Set(list(raw.seen).filter((x): x is FoeId => typeof x === 'string' && isFoeId(x)))];
  p.combos = COMBO_IDS.filter((c) => list(raw.combos).includes(c));
  p.tips = strings(raw.tips, 200);
  if (isObject(raw.endless)) {
    p.endless.best = count(raw.endless.best, 60);
    p.endless.scores = list(raw.endless.scores).filter(isObject).map((s) => ({ wave: count(s.wave, 60), seed: count(s.seed, 2 ** 32), squad: list(s.squad).filter(isUnitId) })).slice(0, 10);
  }
  if (isObject(raw.layouts)) for (const [k, v] of Object.entries(raw.layouts).slice(0, 80)) {
    p.layouts[k] = list(v).filter((t): t is SavedLayout => isObject(t) && isUnitId(t.unit) && typeof t.x === 'number' && typeof t.y === 'number').slice(0, 18);
  }
  p.run = parseRun(raw.run);
  const s = isObject(raw.settings) ? raw.settings : {}, d = p.settings;
  p.settings = {
    master: unit01(s.master, d.master), music: unit01(s.music, d.music), sfx: unit01(s.sfx, d.sfx), ambience: unit01(s.ambience, d.ambience),
    muted: bool(s.muted, d.muted), shake: bool(s.shake, d.shake), reducedMotion: bool(s.reducedMotion, d.reducedMotion),
    quality: ['auto', 'low', 'medium', 'high'].includes(s.quality as string) ? (s.quality as Quality) : d.quality,
    numbers: bool(s.numbers, d.numbers), quickPlace: bool(s.quickPlace, d.quickPlace), meet: bool(s.meet, d.meet),
  };
  return p;
}

export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }

/** FNV-1a. Catches a truncated or damaged file; it is not protection against editing. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export type ImportCheck = { ok: true; profile: Profile; notes: string[] } | { ok: false; reason: string };

/**
 * Holds the live profile. `commit` is the only way to change it, and it writes to storage in the
 * same synchronous call, so a double click or a reload never sees half of a change.
 */
export class ProfileStore {
  private current: Profile;
  /** False when the browser refuses storage; the game still runs for the session. */
  persistent = true;
  readonly hasOldGame: boolean;
  readonly notes: string[] = [];

  constructor(private readonly storage: KeyValueStore | null, private readonly makeSeed: () => number, private readonly reducedMotion = false) {
    let raw: unknown = null, text: string | null = null;
    try { text = storage?.getItem(SAVE_KEY) ?? null; raw = text ? JSON.parse(text) : null; } catch { raw = null; this.notes.push('Bản lưu hỏng, đã bắt đầu bản mới'); }
    if (text && (raw === null || (isObject(raw) && raw.version !== SAVE_VERSION))) this.write(BACKUP_KEY, text);
    // The untouched original goes to a key of its own first, once, before anything is converted.
    let kept: string | null = null;
    try { kept = storage?.getItem(V1_KEY) ?? null; } catch { kept = null; }
    if (text && !kept && isObject(raw) && (raw.version ?? 0) as number < 2) this.write(V1_KEY, text);
    this.current = parseProfile(raw, makeSeed(), reducedMotion, (m) => this.notes.push(m));
    let old = false;
    try { old = !!storage?.getItem(OLD_SAVE_KEY); } catch { old = false; }
    this.hasOldGame = old;
    try { storage?.setItem(`${SAVE_KEY}.probe`, '1'); storage?.removeItem(`${SAVE_KEY}.probe`); this.persistent = !!storage; } catch { this.persistent = false; }
  }

  private write(key: string, value: string): boolean {
    try { if (!this.storage) return false; this.storage.setItem(key, value); return true; } catch { return false; }
  }

  get(): Readonly<Profile> { return this.current; }
  commit(next: Profile): void { this.current = next; this.persistent = this.write(SAVE_KEY, JSON.stringify(next)); }
  patch(change: Partial<Profile>): void { this.commit({ ...this.current, ...change }); }

  reset(): void {
    const { settings } = this.current;
    this.write(BACKUP_KEY, JSON.stringify(this.current));
    this.commit({ ...newProfile(this.makeSeed(), this.reducedMotion), settings });
  }

  export(): string {
    const body = JSON.stringify(this.current);
    return JSON.stringify({ game: 'crab_td', version: SAVE_VERSION, checksum: checksum(body), profile: this.current }, null, 1);
  }

  /** Checks a file without changing anything, so the player can look before replacing. */
  inspect(text: string): ImportCheck {
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return { ok: false, reason: 'File không phải JSON hợp lệ.' }; }
    if (!isObject(raw) || raw.game !== 'crab_td' || !isObject(raw.profile)) return { ok: false, reason: 'Đây không phải bản lưu Crab TD.' };
    if (typeof raw.version !== 'number' || raw.version > SAVE_VERSION) return { ok: false, reason: 'Bản lưu này mới hơn phiên bản game.' };
    if (checksum(JSON.stringify(raw.profile)) !== raw.checksum) return { ok: false, reason: 'File bị hỏng hoặc thiếu dữ liệu (sai mã kiểm).' };
    const notes: string[] = [];
    return { ok: true, profile: parseProfile(raw.profile, this.makeSeed(), this.reducedMotion, (m) => notes.push(m)), notes };
  }

  replace(profile: Profile): void { this.write(BACKUP_KEY, JSON.stringify(this.current)); this.commit(profile); }
}
