import { Rng } from '../sim/rng';
import { BASE, diff, hashOf, patch, type Change, type Config } from './config';
import { CRABS, CRAB_IDS, DECK_SIZE, ENGINE, HZ, STARTERS, U, isMythic, ticks, type CrabId } from './data';
import { PASSIVES, SIEGE, isMelee } from './passives';
import { Match, type Envelope, type MatchResult } from './sim';
import { STAGES } from './stages';

// ---- Squads -------------------------------------------------------------------------------------------

/** A squad can always start and always finish: six different crabs, two of them cheap, one cheap one that hits by itself. */
export function deckProblems(deck: readonly CrabId[], owned: readonly CrabId[], config: Config = BASE): string[] {
  const out: string[] = [], size = Math.min(DECK_SIZE, owned.length), cheap = deck.filter((c) => config.crabs[c].cost <= 200);
  if (deck.length !== size) out.push(`Cần đủ ${size} cua, đang có ${deck.length}`);
  if (new Set(deck).size !== deck.length) out.push('Có cua bị chọn hai lần');
  if (deck.some((c) => !owned.includes(c))) out.push('Có cua chưa mở');
  if (cheap.length < 2) out.push('Cần ít nhất 2 cua giá từ 200 vàng trở xuống');
  if (!cheap.some((c) => c !== 'Medic' && c !== 'Bomb')) out.push('Cần một cua rẻ tự đánh được, không tính Cứu Thương và Cua Mìn');
  return out;
}
const power = (c: CrabId, levels: Partial<Record<CrabId, number>>): number => CRABS[c].stars * 10 + (levels[c] ?? 1);
/** One tank, one cheap fighter, one healer, one that breaks walls, one that clears crowds, and the strongest of the rest. */
export function autoDeck(owned: readonly CrabId[], levels: Partial<Record<CrabId, number>> = {}, options: { mythic?: boolean } = {}): CrabId[] {
  const pool = owned.filter((c) => options.mythic !== false || !isMythic(c)), out: CrabId[] = [];
  const take = (ok: (c: CrabId) => boolean, value: (c: CrabId) => number = (c) => power(c, levels)) => { const c = pool.filter((x) => !out.includes(x) && ok(x)).sort((a, b) => value(b) - value(a) || CRAB_IDS.indexOf(a) - CRAB_IDS.indexOf(b))[0]; if (c) out.push(c); };
  const role = (r: string, most: number) => (c: CrabId) => CRABS[c].role === r && CRABS[c].cost <= most;
  take(role('tank', 260));
  take((c) => CRABS[c].cost <= 100 && c !== 'Mud', (c) => (c === 'Red' ? 99 : power(c, levels)));
  take(role('heal', 200));
  take(role('siege', 400));
  take(role('crowd', 700));
  while (out.length < Math.min(DECK_SIZE, pool.length)) { const mythic = out.some(isMythic), before = out.length; take((c) => !(mythic && isMythic(c)) && CRABS[c].cost <= 700); if (out.length === before) take(() => true); if (out.length === before) break; }
  return out.sort((a, b) => CRABS[a].cost - CRABS[b].cost);
}
/** What a player owns when a stage first opens. */
export const ownedBefore = (stage: number): CrabId[] => [...STARTERS, ...STAGES.filter((s) => s.id < stage).flatMap((s) => s.unlock)];

// ---- Bots -----------------------------------------------------------------------------------------------

export const POLICIES = ['rush', 'escort', 'siege', 'greed', 'adaptive'] as const;
export type Policy = (typeof POLICIES)[number];
export const POLICY_NAME: Record<Policy, string> = { rush: 'Ồ ạt cua rẻ', escort: 'Hộ tống', siege: 'Phá nhà', greed: 'Kinh tế trước', adaptive: 'Tùy cơ' };
const WISH: Record<Policy, readonly CrabId[]> = {
  rush: ['Red', 'Sand', 'Tiny', 'Blue', 'Runner', 'Mud', 'Hermit', 'Medic'],
  escort: ['Hermit', 'Medic', 'Red', 'Thunder', 'Knight', 'Pirate', 'Frost', 'Angel', 'Blue'],
  siege: ['Hermit', 'Pirate', 'Bomb', 'Red', 'Medic', 'Mecha', 'Coconut', 'Magma'],
  greed: ['Hermit', 'Red', 'Medic', 'Thunder', 'Dragon', 'Kraken', 'Phoenix', 'Samurai', 'Magma'],
  adaptive: ['Hermit', 'Red', 'Medic', 'Pirate', 'Thunder', 'Bomb'],
};
/** The policy's own favourites as far as they are owned, filled up to a legal squad. */
export function deckFor(policy: Policy, owned: readonly CrabId[], levels: Partial<Record<CrabId, number>> = {}): { deck: CrabId[]; borrowed: number } {
  if (policy === 'adaptive') return { deck: autoDeck(owned, levels, { mythic: false }), borrowed: 0 };
  let list = WISH[policy].filter((c) => owned.includes(c));
  // The dear ones of a greedy bot are the best it owns.
  if (policy === 'greed') list = ['Hermit', 'Red', 'Medic', ...owned.filter((c) => CRABS[c].cost >= 300).sort((a, b) => CRABS[b].cost - CRABS[a].cost).filter((c, i, all) => !isMythic(c) || all.findIndex(isMythic) === i)] as CrabId[];
  const deck = list.slice(0, DECK_SIZE);
  for (const c of autoDeck(owned, levels, { mythic: false })) if (deck.length < Math.min(DECK_SIZE, owned.length) && !deck.includes(c)) deck.push(c);
  for (const c of owned) if (deck.length < Math.min(DECK_SIZE, owned.length) && !deck.includes(c)) deck.push(c);
  return { deck, borrowed: deck.filter((c) => !WISH[policy].includes(c)).length };
}

/** Plays through the same commands a person has, looking only at what the screen shows. */
export class SiegeBot {
  private readonly rng: Rng;
  private next = 0;
  constructor(private readonly m: Match, private readonly policy: Policy, seed = 1, /** Slowest reaction in seconds. */ private readonly delay = 0) { this.rng = new Rng(seed ^ 0x5bd1e995); }

  step(): void {
    const m = this.m;
    if (m.over || (m.phase === 'running' && m.tick < this.next)) return;
    this.next = m.tick + ticks(0.5) + Math.round(this.rng.next() * this.delay * HZ);
    this.skills();
    if (this.wantsEconomy() && m.act({ type: 'economyUp' }).ok) return;
    const i = this.pick();
    if (i >= 0) m.act({ type: 'deploy', deckIndex: i });
  }

  private have(ok: (c: CrabId) => boolean): number { return this.m.crabs.filter((c) => ok(c.kind)).length; }
  private wantsEconomy(): boolean {
    const m = this.m, price = m.ecoPrice;
    if (price === null || m.phase !== 'running' || m.gold < price) return false;
    if (this.policy === 'greed') return m.eco < 3 ? m.crabs.length >= 2 : m.eco < 5 && m.crabs.length >= 6;
    if (this.policy === 'rush') return m.eco < 2 && m.crabs.length >= 6;
    return m.crabs.length >= (m.eco < 2 ? 3 : m.eco < 3 ? 6 : 9) && m.eco < 5;
  }
  /** Index of the card to play now, or -1 to wait. */
  private pick(): number {
    const m = this.m, open = m.deck.map((_, i) => i).filter((i) => m.canDeploy(i).ok), cost = (i: number) => m.config.crabs[m.deck[i]!].cost;
    if (!open.length) return -1;
    const best = (ok: (c: CrabId) => boolean, dear = true) => open.filter((i) => ok(m.deck[i]!)).sort((a, b) => (dear ? cost(b) - cost(a) : cost(a) - cost(b)))[0] ?? -1;
    const tank = (c: CrabId) => CRABS[c].role === 'tank', heal = (c: CrabId) => CRABS[c].role === 'heal';
    if (this.policy === 'rush') return best(() => true, false);
    // Without a wall in front nothing else lives long enough to matter.
    if (!this.have(tank) || (m.crabs.length > 5 && this.have(tank) < 2)) { const i = best(tank, false); if (i >= 0) return i; if (m.crabs.length < 2) return best((c) => isMelee(c) && c !== 'Bomb', false); if (m.crabs.length < 5 && m.deck.some(tank)) return -1; }
    if (this.policy !== 'siege' && m.crabs.length >= 3 && !this.have(heal)) { const i = best(heal, false); if (i >= 0) return i; }
    const foes = m.targets(), front = m.front(), wall = foes.some((f) => (f.def.cls === 'building' && f.def.blocks) || f.def.cls === 'tower') && !foes.some((f) => f.def.cls === 'troop' && f.def.blocks);
    if (this.policy === 'siege') { const i = wall ? best((c) => SIEGE.has(c)) : -1; if (i >= 0) return i; if (wall && m.gold < 400 && m.crabs.length >= 4) return -1; return best((c) => c !== 'Bomb'); }
    if (this.policy === 'greed') {
      if (m.eco < 3 && m.crabs.length >= 3) return -1;
      const dear = Math.max(...m.deck.map((c) => m.config.crabs[c].cost).filter((n) => n <= m.wallet)), i = best((c) => c !== 'Bomb');
      return i >= 0 && (cost(i) >= dear * 0.6 || m.gold >= m.wallet * 0.9 || m.crabs.length < 5) ? i : -1;
    }
    if (this.policy === 'adaptive') {
      const troops = foes.filter((f) => f.def.cls === 'troop').length;
      if (foes.some((f) => f.kind === 'mender' || f.kind === 'cart') && !this.have((c) => c === 'Pirate')) { const i = best((c) => c === 'Pirate' || c === 'Ninja'); if (i >= 0) return i; }
      if (foes.some((f) => f.layers > 0)) { const i = best((c) => c === 'Sand' || c === 'Red', false); if (i >= 0) return i; }
      if (troops >= 3 && !this.have((c) => CRABS[c].role === 'crowd')) { const i = best((c) => CRABS[c].role === 'crowd'); if (i >= 0) return i; }
      if (wall && front && foes.some((f) => f.d - front.d < 30 * U)) { const i = best((c) => SIEGE.has(c)); if (i >= 0) return i; }
    }
    return best((c) => c !== 'Bomb' && !isMythic(c));
  }
  private skills(): void {
    const m = this.m;
    if (m.phase !== 'running') return;
    const soon = m.shots.some((s) => (s.kind === 'shell' || s.kind === 'slam') && s.at - m.tick <= ticks(1) && m.active().filter((c) => Math.abs(c.d - s.d) <= s.r).length >= 3);
    if (soon) m.act({ type: 'skill', id: 'shield' });
    if (m.active().filter((c) => c.target && c.kind !== 'Bomb').length >= 3) m.act({ type: 'skill', id: 'frenzy' });
  }
}

// ---- Matches without a screen --------------------------------------------------------------------------------

export interface Replay { engineVersion: string; configHash: string; changes: Change[]; levels: Partial<Record<CrabId, number>>; deck: CrabId[]; stage: number; seed: number; ticks: number; checksum: string; commands: Envelope[]; /** Why the commands alone do not tell this match. */ broken?: string }
export function replayOf(m: Match): Replay {
  return { engineVersion: ENGINE, configHash: m.configHash, changes: diff(m.config), levels: { ...m.levels }, deck: [...m.deck], stage: m.stage.id, seed: m.seed, ticks: m.tick, checksum: m.checksum(), commands: structuredClone(m.commands) as Envelope[], ...(m.tampered ? { broken: 'Trận này đã bị chỉnh giữa chừng trong Lab' } : {}) };
}
/** A match that will go the way the recorded one went, given its commands. */
export function matchOf(r: Replay): Match {
  if (r.engineVersion !== ENGINE) throw new Error(`Bản ghi của ${String(r.engineVersion)}, trận hiện tại là ${ENGINE}: không phát lại được`);
  if (r.broken) throw new Error(r.broken);
  const config = r.changes.length ? patch(BASE, r.changes) : BASE;
  if (hashOf(config) !== r.configHash) throw new Error('Số cân bằng đã đổi từ khi ghi trận này');
  return new Match({ matchId: `replay-${r.checksum}`, stage: r.stage, deck: r.deck, levels: r.levels, seed: r.seed, config });
}
/** Feeds the recorded commands on their ticks. Call before every step. */
export class Player {
  private at = 0;
  constructor(private readonly m: Match, private readonly r: Replay) {}
  step(): void { for (let e = this.r.commands[this.at]; e && e.tick <= this.m.tick; e = this.r.commands[++this.at]) this.m.act(e.command); }
}
export function runReplay(r: Replay): Match {
  const m = matchOf(r), p = new Player(m, r);
  m.record = false;
  while (!m.over && m.tick < r.ticks) { p.step(); m.step(); }
  return m;
}

export interface Job { stage: number; policy: Policy; seed: number; level: number; levels?: Partial<Record<CrabId, number>>; delay: number; owned?: CrabId[]; deck?: CrabId[]; changes?: Change[]; tag?: string }
export interface Summary { stage: number; policy: Policy; seed: number; tag: string; level: number; won: boolean; seconds: number; stars: number; gates: number; marks: number[]; commands: number; sent: number; eco: number; borrowed: number; deck: CrabId[]; overflow: number; fullPop: number; fullCount: number; fullWallet: number; stuck: number; worst: string }
export function runHeadless(job: Job): { result: MatchResult; summary: Summary; replay: Replay } {
  const config = job.changes?.length ? patch(BASE, job.changes) : BASE, owned = job.owned ?? ownedBefore(job.stage), levels = job.levels ?? Object.fromEntries(CRAB_IDS.map((c) => [c, job.level]));
  const pick = job.deck ? { deck: job.deck, borrowed: 0 } : deckFor(job.policy, owned, levels);
  const m = new Match({ matchId: `bot-${job.policy}-${job.seed}`, stage: job.stage, deck: pick.deck, levels, seed: job.seed, config }), bot = new SiegeBot(m, job.policy, job.seed, job.delay);
  m.record = false;
  // A bot that cannot open the match at all is a loss, not an endless loop.
  for (let i = 0; !m.over && i <= m.stage.limit * HZ + 5; i++) { bot.step(); m.step(); if (m.phase === 'preview') break; }
  const r = m.result(), part = (n: number) => Math.round((n / Math.max(1, r.seconds)) * 100), left = 1 - r.seconds / m.stage.limit;
  return {
    result: r, replay: replayOf(m),
    summary: {
      stage: job.stage, policy: job.policy, seed: job.seed, tag: job.tag ?? '', level: job.level, won: r.won, seconds: Math.round(r.seconds), stars: r.won ? (left >= 0.4 ? 3 : left >= 0.2 ? 2 : 1) : 0, gates: r.gates, marks: r.marks, commands: m.commands.length, sent: r.deck.reduce((n, c) => n + r.tally[c].sent, 0), eco: r.eco, borrowed: pick.borrowed, deck: pick.deck,
      overflow: r.overflow, fullPop: part(r.full.pop), fullCount: part(r.full.count), fullWallet: part(r.full.wallet), stuck: part(r.full.stuck), worst: Object.entries(r.wounds).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '',
    },
  };
}
export const csvOf = (rows: readonly Summary[]): string => {
  const keys = ['tag', 'stage', 'policy', 'seed', 'level', 'won', 'seconds', 'stars', 'gates', 'commands', 'sent', 'eco', 'borrowed', 'overflow', 'fullPop', 'fullCount', 'fullWallet', 'stuck', 'worst'] as const;
  return [[...keys, 'marks', 'deck'].join(), ...rows.map((r) => [...keys.map((k) => String(r[k])), r.marks.join(' '), r.deck.join(' ')].join())].join('\n');
};
/** Typical length of the matches that were won; null when none was. */
export const middle = (n: readonly number[]): number | null => (n.length ? [...n].sort((a, b) => a - b)[n.length >> 1]! : null);

/** Everything a stage list, squad table or trick table could get wrong. */
export function dataProblems(): string[] {
  const out: string[] = [], opened = STAGES.flatMap((s) => s.unlock);
  if (CRAB_IDS.length !== 30 || new Set(CRAB_IDS).size !== 30) out.push('phải có đúng 30 loài khác nhau');
  if (STAGES.length !== 20 || STAGES.some((s, i) => s.id !== i + 1)) out.push('phải có 20 màn liên tục');
  if (new Set([...STARTERS, ...opened]).size !== 30 || STARTERS.length + opened.length !== 30) out.push('8 loài đầu và 22 loài mở khóa phải phủ đủ 30, không lặp');
  for (const c of CRAB_IDS) if (!PASSIVES[c] || (!PASSIVES[c].tick && !PASSIVES[c].strike && !PASSIVES[c].rule)) out.push(`${c}: chưa có nội tại`);
  for (const s of STAGES) {
    if (s.gates[0] !== 'V' || s.gates.at(-1) !== 'K' || s.gates.some((g, i) => i > 0 && 'VBMK'.indexOf(g) <= 'VBMK'.indexOf(s.gates[i - 1]!))) out.push(`màn ${s.id}: thứ tự chốt sai`);
  }
  return out;
}
