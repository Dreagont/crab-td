import { canCopy, echoOf } from '../data/units';
import type { LevelStats } from '../data/types';
import type { Battle, Tower } from './battle';

/**
 * A mirror fights through copies: hidden crabs standing on its own spot, one per crab it copies. They attack like
 * any crab, and everything they do is written down for the mirror. A copy never copies, so nothing can go round in a circle.
 */

/** Whom a mirror would copy from a spot: hand-picked ones first, then the most expensive, never two of a kind. */
export function modelsNear(b: Battle, x: number, y: number, r: number, count: number, picks: readonly number[] = []): Tower[] {
  const wanted = (o: Tower) => (picks.includes(o.id) ? 1 : 0), out: Tower[] = [];
  const near = b.towers.filter((o) => canCopy(o.unit) && (o.x - x) ** 2 + (o.y - y) ** 2 <= r * r).sort((p, q) => wanted(q) - wanted(p) || q.spent - p.spent || p.id - q.id);
  for (const o of near) if (out.length < count && !out.some((k) => k.unit === o.unit)) out.push(o);
  return out;
}

/** Brings a mirror's copies in line with the crabs around it. A copy of the same kind keeps its rhythm, its mines and its small crabs. */
export function syncEchoes(b: Battle, t: Tower): void {
  const s = b.statsOf(t), e = s.echo;
  if (!e) return;
  const old = t.echoes;
  t.echoes = modelsNear(b, t.x, t.y, b.spread(t.x, t.y, s.range), e.count, t.star >= 3 ? t.picks : []).map((m) => {
    const c = old.find((o) => o.unit === m.unit) ?? b.shade(m.unit, t);
    if (c.branch !== m.branch) { c.windup = 0; c.beams = []; c.shots = 0; }
    c.level = m.level; c.branch = m.branch; c.star = t.star >= 5 ? 3 : 1; c.model = m.id;
    return c;
  });
  for (const o of old) if (!t.echoes.includes(o)) b.forget(o.id);
}

export function echoStats(b: Battle, t: Tower): LevelStats {
  const e = b.statsOf(b.hostOf(t)).echo!;
  return echoOf(t.unit, t.level, t.branch, t.star, e.share, e.effects);
}
