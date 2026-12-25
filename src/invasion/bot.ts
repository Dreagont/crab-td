import { NEST, HZ, type CrabId } from './data';
import { Match, type Action, type MatchResult } from './sim';

/** Ways to play a siege, all through the same actions a person has. They only differ in what they buy. */
export const PLANS = ['red', 'tank', 'siege', 'save', 'mixed', 'idle'] as const;
export type Plan = (typeof PLANS)[number];

const BUYS: Record<Plan, (CrabId | 'eco' | 'up')[]> = {
  red: ['red', 'red', 'red', 'red', 'red', 'red'],
  tank: ['red', 'hermit', 'eco', 'hermit', 'medic', 'up', 'hermit', 'medic'],
  siege: ['red', 'hermit', 'eco', 'bomb', 'up', 'hermit', 'bomb', 'bomb'],
  save: ['red', 'eco', 'eco', 'galaxy', 'hermit', 'galaxy'],
  mixed: ['red', 'hermit', 'eco', 'medic', 'hermit', 'thunder', 'eco', 'bomb', 'thunder'],
  idle: ['red'],
};

export class SiegeBot {
  private at = 0;
  constructor(private readonly m: Match, private readonly plan: Plan) {}

  /** Thinks three times two seconds; between that it waits like a person would. */
  step(): void {
    const m = this.m;
    if (m.phase !== 'preview' && m.tick % 20) return;
    this.skills();
    const next = this.wish();
    if (next && m.act(next).ok) this.at++;
  }

  private slot(): number { let best = -1; m: for (const [i] of this.m.stage.slots.entries()) { if (!this.m.open(i) || this.m.nestAt(i)) continue m; best = i; } return best; }
  private weakest(): Action | null {
    const n = [...this.m.nests].filter((x) => x.level < NEST.max).sort((a, b) => a.level - b.level || b.join - a.join)[0];
    return n ? { type: 'upgrade', nest: n.id } : null;
  }
  private wish(): Action | null {
    const list = BUYS[this.plan], want = list[this.at];
    if (this.plan === 'idle' && this.at >= 1) return null;
    if (want === 'eco') return { type: 'economy' };
    if (want === 'up') return this.weakest();
    if (want) { const slot = this.slot(); if (slot >= 0) return { type: 'build', slot, crab: want }; }
    return this.weakest() ?? { type: 'economy' };
  }
  private skills(): void {
    const m = this.m;
    if (m.phase !== 'running') return;
    if (m.shots.some((s) => s.kind !== 'arrow' && m.crabs.filter((c) => Math.hypot(c.x - s.x, c.y - s.y) <= s.r).length >= 3)) m.act({ type: 'skill', id: 'shield' });
    if (m.crabs.filter((c) => c.target).length >= 4) m.act({ type: 'skill', id: 'frenzy' });
  }
}

export function playOut(plan: Plan, seed: number, levels: Partial<Record<CrabId, number>> = {}, stage = 1): { result: MatchResult; marks: number[]; full: number } {
  const m = new Match(`bot-${plan}-${seed}`, stage, levels, seed), bot = new SiegeBot(m, plan), marks: number[] = [];
  let peak = 0, zone = 0;
  while (!m.over && m.tick <= m.stage.limit * HZ + 5) {
    bot.step(); m.step(); m.drain();
    if (m.zone !== zone) { zone = m.zone; marks.push(Math.round(m.seconds)); }
    peak = Math.max(peak, m.crabs.length);
  }
  return { result: m.result(), marks, full: peak };
}
