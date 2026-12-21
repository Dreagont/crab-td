import { SKILL } from '../data/stars';
import { costTo, isSupport } from '../data/units';
import type { Battle, Tower } from './battle';

/** What one crab gets from the supports standing near it. Of each kind only the strongest counts. */
export interface Boost { haste: number; damage: number; range: number; steady: number; calm: boolean }
export const NO_BOOST: Boost = { haste: 0, damage: 0, range: 0, steady: 0, calm: false };

const near = (a: Tower, t: Tower, r: number) => a !== t && (a.x - t.x) ** 2 + (a.y - t.y) ** 2 <= r * r;

/** Supports never help each other, so two of them cannot feed one another in a loop. */
export function boostsOf(b: Battle): Map<number, Boost> {
  const out = new Map<number, Boost>();
  const givers = b.towers.map((t) => ({ t, s: b.statsOf(t) })).filter((o) => o.s.aura);
  if (!givers.length) return out;
  const whole = b.nestHp >= b.config.nestHp;
  for (const t of b.towers) {
    if (isSupport(t.unit)) continue;
    const got = { ...NO_BOOST };
    for (const { t: g, s } of givers) {
      if (!near(g, t, b.dim(b.spread(g.x, g.y, s.range)))) continue;
      const a = s.aura!;
      got.haste = Math.max(got.haste, a.haste ?? 0);
      got.damage = Math.max(got.damage, a.damage ?? 0, whole ? a.whole ?? 0 : 0);
      got.range = Math.max(got.range, a.range ?? 0);
      got.steady = Math.max(got.steady, a.steady ?? 0);
      got.calm ||= !!a.calm;
    }
    out.set(t.id, got);
  }
  return out;
}

/** Everyone a support would reach from a spot, for the outlines shown while placing or picking one. */
export function reached(b: Battle, x: number, y: number, r: number, self?: Tower): Tower[] {
  return b.towers.filter((t) => t !== self && !isSupport(t.unit) && (t.x - x) ** 2 + (t.y - y) ** 2 <= r * r);
}

/** Price of a crab's next level after the best trade discount around it. */
export function priceOf(b: Battle, t: Tower): number {
  const full = costTo(t.unit, t.level + 1);
  let off = 0;
  for (const o of b.towers) { const s = b.statsOf(o); if (s.discount && near(o, t, b.spread(o.x, o.y, s.range))) off = Math.max(off, s.discount); }
  return off ? Math.round(full * (1 - off)) : full;
}

/** Coins and nest repairs when a wave is done. A crab placed during a wave is not paid for that wave. */
export function payday(b: Battle, wave: number, leaked: boolean): void {
  for (const t of b.towers) {
    const s = b.statsOf(t);
    if (!s.income || t.since > wave) continue;
    const coins = Math.round(s.income * (t.star >= 5 && !leaked ? 1 + SKILL.jewelerBonus : 1));
    b.cash += coins;
    t.earned += coins;
    b.stats.earned += coins;
    b.stats.income += coins;
    b.emit({ type: 'income', towerId: t.id, x: t.x, y: t.y, amount: coins });
  }
  if (leaked || b.nestHp >= b.config.nestHp) return;
  const cap = Math.max(0, ...b.towers.map((t) => b.statsOf(t).mend ?? 0));
  if (b.stats.mended >= cap) return;
  b.stats.mended++;
  b.nestHp++;
  b.touch();
  b.emit({ type: 'mend', left: cap - b.stats.mended });
}

/** Pearl on a marked foe: a few coins for whoever put the mark there, up to a limit for the whole battle. */
export function bounty(b: Battle, x: number, y: number): void {
  const left = SKILL.hunterBounty.max - b.stats.bounty;
  if (left <= 0) return;
  const coins = Math.min(left, SKILL.hunterBounty.coins);
  b.stats.bounty += coins; b.cash += coins; b.stats.earned += coins;
  b.emit({ type: 'coins', x, y, amount: coins });
}
