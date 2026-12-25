import type { KeyValueStore } from '../meta/profile';
import { CRAB_IDS, DECK_SIZE, FIRST_DECK, STARTERS, XP, isCrabId, starsFor, xpFor, type CrabId } from './data';
import type { MatchResult } from './sim';
import { STAGES, stageById } from './stages';

export const SAVE_KEY = 'crab_invasion_v2';
export const SAVE_VERSION = 2;
/** The nest game's save. Read once to offer its levels, never written. */
export const V1_KEY = 'crab_invasion_v1';
/** Two campaigns side by side. The first one keeps the plain key. */
export const SLOTS = [1, 2] as const;
export type Slot = (typeof SLOTS)[number];
export const slotKey = (s: Slot): string => (s === 1 ? SAVE_KEY : `${SAVE_KEY}.slot${s}`);

export interface Growth { level: number; xp: number }
export interface Settings { master: number; music: number; sfx: number; muted: boolean; reducedMotion: boolean; effects: boolean; follow: boolean; combos: boolean }
export interface StageRecord { seconds: number; stars: number; noMythic: boolean }
export interface LastResult { matchId: string; stage: number; won: boolean; seconds: number; stars: number }
export interface Profile {
  schemaVersion: number;
  /** Goes up by one on every write, so a second copy can tell it is old. */
  revision: number;
  roster: Record<CrabId, Growth>;
  unlockedIds: CrabId[];
  selectedDeck: CrabId[];
  stageRecords: Record<string, StageRecord>;
  firstClears: number[];
  lastSettledMatchId: string;
  lastResult: LastResult | null;
  /** Species opened but not looked at yet. */
  fresh: CrabId[];
  taught: boolean;
  settings: Settings;
}
export interface Gain { crab: CrabId; xp: number; caughtUp: boolean; before: Growth; after: Growth }
export interface Payout { gains: Gain[]; stars: number; first: boolean; record: boolean; unlocked: CrabId[]; /** Stage that opened. */ opened: number | null; crown: boolean; noMythic: boolean }

export const newProfile = (calm = false): Profile => ({
  schemaVersion: SAVE_VERSION, revision: 0, roster: Object.fromEntries(CRAB_IDS.map((c) => [c, { level: 1, xp: 0 }])) as Record<CrabId, Growth>,
  unlockedIds: [...STARTERS], selectedDeck: [...FIRST_DECK], stageRecords: {}, firstClears: [], lastSettledMatchId: '', lastResult: null, fresh: [], taught: false,
  settings: { master: 0.8, music: 0.5, sfx: 0.7, muted: false, reducedMotion: calm, effects: true, follow: true, combos: true },
});

export function grow(g: Growth, xp: number): Growth {
  let { level } = g, left = g.xp + xp;
  while (level < XP.max && left >= xpFor(level)) { left -= xpFor(level); level++; }
  return { level, xp: level >= XP.max ? 0 : left };
}
/** Stages are walked in order: one is open once the one before it fell. */
export const isOpen = (p: Pick<Profile, 'firstClears'>, stage: number): boolean => stage === 1 || p.firstClears.includes(stage - 1);
export const furthest = (p: Pick<Profile, 'firstClears'>): number => STAGES.filter((s) => isOpen(p, s.id)).at(-1)!.id;

export const xpOf = (r: Pick<MatchResult, 'stage' | 'won' | 'gates'>, first: boolean): number => Math.floor((XP.gate * r.gates + (r.won ? XP.win + (first ? XP.first : 0) : 0)) * XP.region[stageById(r.stage).region]!);
const median = (n: readonly number[]): number => { const s = [...n].sort((a, b) => a - b), h = s.length >> 1; return !s.length ? 1 : s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2; };

/** The one place a finished match turns into progress. Pays each match once; a match touched by the Lab pays nothing. */
export function settle(p: Profile, r: MatchResult, catchUp = true): { profile: Profile; payout: Payout } | null {
  if (r.cheated || p.lastSettledMatchId === r.matchId) return null;
  const stage = stageById(r.stage), first = r.won && !p.firstClears.includes(r.stage), base = xpOf(r, first), mid = median(r.deck.map((c) => r.levels[c] ?? 1)), stars = r.won ? starsFor(r.seconds, stage.limit) : 0;
  const gains = r.joined.map((crab): Gain => { const caughtUp = catchUp && (r.levels[crab] ?? 1) <= mid - XP.behind, xp = caughtUp ? Math.floor(base * XP.catchUp) : base; return { crab, xp, caughtUp, before: p.roster[crab], after: grow(p.roster[crab], xp) }; });
  const old = p.stageRecords[r.stage], unlocked = first ? stage.unlock.filter((c) => !p.unlockedIds.includes(c)) : [];
  return {
    profile: {
      ...p, lastSettledMatchId: r.matchId, lastResult: { matchId: r.matchId, stage: r.stage, won: r.won, seconds: r.seconds, stars },
      roster: { ...p.roster, ...Object.fromEntries(gains.map((g) => [g.crab, g.after])) },
      unlockedIds: [...p.unlockedIds, ...unlocked], fresh: [...p.fresh, ...unlocked], firstClears: first ? [...p.firstClears, r.stage] : p.firstClears,
      stageRecords: r.won ? { ...p.stageRecords, [r.stage]: { seconds: Math.min(old?.seconds ?? Infinity, r.seconds), stars: Math.max(old?.stars ?? 0, stars), noMythic: !!old?.noMythic || !r.mythic } } : p.stageRecords,
    },
    payout: { gains, stars, first, record: r.won && !!old && r.seconds < old.seconds, unlocked, opened: first && r.stage < STAGES.length ? r.stage + 1 : null, crown: first && r.stage === STAGES.length, noMythic: r.won && r.stage > 5 && !r.mythic && !old?.noMythic },
  };
}

// ---- Reading what is on disk ----------------------------------------------------------------------------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
const share = (v: unknown, d: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
const growth = (g: unknown): Growth => { if (!isObject(g)) return { level: 1, xp: 0 }; const level = whole(g.level, 1, XP.max); return { level, xp: level >= XP.max ? 0 : whole(g.xp, 0, xpFor(level) - 1) }; };

/** Null when this is not a save of this version. Odd parts fall back one by one; a good part is never thrown out with a bad one. */
export function readProfile(raw: unknown, calm = false): Profile | null {
  if (!isObject(raw) || raw.schemaVersion !== SAVE_VERSION) return null;
  const p = newProfile(calm), roster = isObject(raw.roster) ? raw.roster : {}, records = isObject(raw.stageRecords) ? raw.stageRecords : {}, s = isObject(raw.settings) ? raw.settings : {}, d = p.settings;
  for (const c of CRAB_IDS) p.roster[c] = growth(roster[c]);
  // Clears count only as an unbroken run from the first stage.
  const clears = new Set(Array.isArray(raw.firstClears) ? raw.firstClears : []);
  for (const stage of STAGES) { if (!clears.has(stage.id)) break; p.firstClears.push(stage.id); }
  const earned = new Set<CrabId>([...STARTERS, ...p.firstClears.flatMap((id) => stageById(id).unlock)]);
  p.unlockedIds = CRAB_IDS.filter((c) => earned.has(c));
  for (const id of p.firstClears) { const b = records[id]; p.stageRecords[id] = isObject(b) && typeof b.seconds === 'number' && b.seconds > 0 ? { seconds: b.seconds, stars: whole(b.stars, 1, 3), noMythic: b.noMythic === true } : { seconds: stageById(id).limit, stars: 1, noMythic: false }; }
  const deck = Array.isArray(raw.selectedDeck) ? [...new Set(raw.selectedDeck.filter(isCrabId))].filter((c) => p.unlockedIds.includes(c)) : [];
  if (deck.length) p.selectedDeck = deck.slice(0, DECK_SIZE);
  const last = raw.lastResult;
  return {
    ...p, revision: whole(raw.revision, 0, 1e9), lastSettledMatchId: typeof raw.lastSettledMatchId === 'string' ? raw.lastSettledMatchId : '',
    lastResult: isObject(last) && typeof last.matchId === 'string' ? { matchId: last.matchId, stage: whole(last.stage, 1, 20), won: last.won === true, seconds: typeof last.seconds === 'number' ? last.seconds : 0, stars: whole(last.stars, 0, 3) } : null,
    fresh: Array.isArray(raw.fresh) ? raw.fresh.filter(isCrabId).filter((c) => p.unlockedIds.includes(c)) : [], taught: raw.taught === true,
    settings: { master: share(s.master, d.master), music: share(s.music, d.music), sfx: share(s.sfx, d.sfx), muted: s.muted === true, reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : calm, effects: s.effects !== false, follow: s.follow !== false, combos: s.combos !== false },
  };
}

/** Crabs of the nest game that are plainly the same species here. Its abyss crab is left out: it would hand a mythic to stage 1. */
const FROM_V1: Record<string, CrabId> = { red: 'Red', hermit: 'Hermit', medic: 'Medic', bomb: 'Bomb', thunder: 'Thunder' };
export interface OldLevels { crab: CrabId; growth: Growth }
export function readV1(text: string | null): OldLevels[] {
  let raw: unknown;
  try { raw = JSON.parse(text ?? 'null'); } catch { return []; }
  if (!isObject(raw) || !isObject(raw.roster)) return [];
  const roster = raw.roster;
  return Object.entries(FROM_V1).map(([old, crab]) => ({ crab, growth: growth(roster[old]) })).filter((o) => o.growth.level > 1 || o.growth.xp > 0);
}

export class Store {
  private p: Profile;
  /** False once the browser refused to keep a save; play goes on in memory and the change waits here. */
  saved = true;
  /** A save this build cannot read. It stays as it is and nothing is written over it. */
  foreign = false;
  /** Another tab holds the pen. */
  follower = false;
  slot: Slot;
  constructor(private readonly storage: KeyValueStore | null, private readonly calm = false) {
    this.slot = this.text(`${SAVE_KEY}.slot`) === '2' ? 2 : 1;
    this.p = this.load();
  }
  private text(key: string): string | null { try { return this.storage?.getItem(key) ?? null; } catch { return null; } }
  private load(): Profile {
    const text = this.text(slotKey(this.slot));
    this.foreign = false;
    if (text === null) return newProfile(this.calm);
    let raw: unknown = null;
    try { raw = JSON.parse(text); } catch { raw = null; }
    const p = readProfile(raw, this.calm);
    if (p) return p;
    this.foreign = true; this.saved = false;
    return newProfile(this.calm);
  }
  get(): Readonly<Profile> { return this.p; }
  /** Nothing has been played or kept in this slot yet. */
  get blank(): boolean { return this.text(slotKey(this.slot)) === null; }
  /** Levels of the old game worth offering to a new campaign. */
  oldLevels(): OldLevels[] { return this.blank ? readV1(this.text(V1_KEY)) : []; }

  /** One change, one write, on top of the newest copy. */
  update(change: (p: Profile) => Profile): void {
    let base = this.p;
    if (!this.foreign && this.saved) { try { const now = readProfile(JSON.parse(this.text(slotKey(this.slot)) ?? 'null'), this.calm); if (now && now.revision > base.revision) base = now; } catch { /* keep ours */ } }
    this.p = { ...change(base), revision: base.revision + 1 };
    this.write();
  }
  /** Tries again to put down what the browser refused before. */
  write(): boolean {
    if (this.foreign || this.follower) return false;
    try { if (!this.storage) throw new Error('no storage'); this.storage.setItem(slotKey(this.slot), JSON.stringify(this.p)); this.saved = true; } catch { this.saved = false; }
    return this.saved;
  }
  settle(r: MatchResult, catchUp = true): Payout | null {
    if (r.cheated) return null;
    let payout: Payout | null = null;
    this.update((p) => { const out = settle(p, r, catchUp); payout = out?.payout ?? null; return out?.profile ?? p; });
    return payout;
  }
  takeV1(levels: readonly OldLevels[]): void { this.update((p) => ({ ...p, roster: { ...p.roster, ...Object.fromEntries(levels.map((o) => [o.crab, o.growth])) } })); }
  use(slot: Slot): void { const settings = this.p.settings; this.slot = slot; try { this.storage?.setItem(`${SAVE_KEY}.slot`, String(slot)); } catch { /* the slot is only remembered for this visit */ } this.saved = true; const blank = this.blank; this.p = this.load(); if (blank) this.p = { ...this.p, settings }; }
  peek(slot: Slot): Profile | null { try { return readProfile(JSON.parse(this.text(slotKey(slot)) ?? 'null')); } catch { return null; } }
  /** Another tab wrote, or this one just took over the pen: read again. */
  refresh(): void { if (this.saved) this.p = this.load(); }
  reset(): void { this.foreign = false; this.p = { ...newProfile(this.calm), revision: this.p.revision + 1, settings: this.p.settings }; this.write(); }
  export(): string { return JSON.stringify({ game: 'crab_invasion', kind: 'profile', profile: this.p }, null, 1); }
  /** Null when the text is not a campaign of this game. */
  static parse(text: string): Profile | null { try { const raw: unknown = JSON.parse(text); return isObject(raw) && raw.game === 'crab_invasion' && raw.kind === 'profile' ? readProfile(raw.profile) : null; } catch { return null; } }
  replace(p: Profile): void { this.foreign = false; this.p = { ...p, revision: Math.max(this.p.revision, p.revision) + 1 }; this.write(); }
}

/** One thing to try next, from what hurt most and how the match went. */
const BLAME: Record<string, string> = {
  archer: 'Tháp nỏ gây nhiều sát thương nhất. Luôn giữ một cua đỡ đòn đi đầu.', cannon: 'Đại bác gây nhiều sát thương nhất. Đợi vòng đỏ nổ xong rồi hãy gọi quân.', sniper: 'Tháp bắn tỉa gây nhiều sát thương nhất. Nó nhắm con đánh đau nhất, cho Cua Mai Xanh hoặc Hiệp Sĩ vào cùng.',
  mage: 'Tháp phép gây nhiều sát thương nhất. Vỏ ốc không cản được phép, hãy mang thêm Cứu Thương.', soldier: 'Lính giáo cầm chân đàn quá lâu. Mang thêm cua đánh lan như Sấm Sét.', guard: 'Cận vệ cầm chân đàn quá lâu. Mang thêm cua đánh lan như Sấm Sét.', guardian: 'Người Giữ Cầu quét 3 con một lúc. Cho một cua trâu vào trước, số còn lại đánh từ xa.',
  captain: 'Đội Trưởng gây nhiều sát thương nhất. Giữ hai cua đỡ đòn và một Cứu Thương phía sau.', king: 'Trùm gây nhiều sát thương nhất. Giữ hai cua đỡ đòn và dồn Cuồng Nộ khi vào thành.', slam: 'Cú đập đất gây nhiều sát thương nhất. Để dành Bong Bóng cho lúc vòng đỏ hiện.',
};
export function advice(r: MatchResult): string {
  if (r.eco === 1) return 'Trận này chưa nâng Kinh tế lần nào. Nâng lên cấp II là hoàn vốn sau 40 giây.';
  if (r.overflow >= 300) return `Ví đầy nên rơi mất ${r.overflow} vàng. Tiêu trước khi chiếm chốt, hoặc nâng Kinh tế để ví to hơn.`;
  if (!r.deck.some((c) => ['Hermit', 'Blue', 'Rock', 'Knight', 'Bucket', 'Kraken', 'Leviathan'].includes(c) && r.tally[c].sent)) return 'Đàn chưa có ai đỡ đòn. Thả một cua trâu trước khi gọi cua đánh xa.';
  const worst = Object.entries(r.wounds).sort((a, b) => b[1] - a[1])[0]?.[0];
  return (worst && BLAME[worst]) || `Dừng ở ${r.where}. ${stageById(r.stage).tip}`;
}
