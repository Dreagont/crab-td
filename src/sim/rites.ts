import { DEVOUR, TICK } from '../data/rules';
import { SKILL } from '../data/stars';
import type { LevelStats } from '../data/types';
import { acquire } from './attacks';
import type { Battle, Tower } from './battle';
import { aloft, type Foe } from './foe';
import { freeze } from './status';
import { reached } from './support';

const EPS = 1e-9;
/** Too big to swallow, whatever its health. */
const HUGE: readonly string[] = ['foe_colossus'];

/** Powers with a clock of their own next to the crab's attack. They only charge while a wave is on the field, and wait for somebody to use them on. */
export function riteStep(b: Battle, t: Tower, s: LevelStats): void {
  const every = s.surge?.every ?? s.stasis?.every ?? s.devour?.every;
  if (!every || b.phase !== 'wave') return;
  t.castT = Math.min(every, t.castT + TICK);
  if (t.castT >= every - EPS && (s.surge ? surge(b, t, s) : s.stasis ? stasis(b, t, s) : devour(b, t, s))) t.castT = 0;
  if (!s.hole) return;
  t.holeT = Math.min(s.hole.every, t.holeT + TICK);
  if (t.holeT >= s.hole.every - EPS && openHole(b, t, s)) t.holeT = 0;
}

/** Of two hourglasses, and of an hourglass and a drum, only the stronger one counts. See `rateOf`. */
function surge(b: Battle, t: Tower, s: LevelStats): boolean {
  const list = reached(b, t.x, t.y, b.reach(t, s), t);
  if (!list.some((o) => { const r = b.reach(o); return b.foes.some((f) => f.alive && Math.hypot(f.x - o.x, f.y - o.y) <= r); })) return false;
  for (const o of list) if (o.surgeLeft <= 0 || s.surge!.haste >= o.surge) { o.surge = s.surge!.haste; o.surgeLeft = s.surge!.dur; }
  b.emit({ type: 'surge', towerId: t.id, x: t.x, y: t.y, r: b.reach(t, s) });
  return true;
}
function stasis(b: Battle, t: Tower, s: LevelStats): boolean {
  const list = b.near4(t.x, t.y, b.reach(t, s), 999).filter((f) => !f.boss);
  if (!list.length) return false;
  b.emit({ type: 'stasis', towerId: t.id, x: t.x, y: t.y, r: b.reach(t, s) });
  for (const f of list) freeze(b, f, s.stasis!.dur, t.id);
  return true;
}
function devour(b: Battle, t: Tower, s: LevelStats): boolean {
  let best: Foe | null = null;
  for (const f of b.within(t.x, t.y, b.reach(t, s))) if (!f.boss && !f.child && !f.under && !HUGE.includes(f.type) && f.hp < s.devour!.below && (!best || f.hp > best.hp + EPS || (f.hp > best.hp - EPS && f.id < best.id))) best = f;
  if (!best) return false;
  b.swallow(best, t);
  t.fed = Math.min(DEVOUR.max, t.fed + 1);
  if (t.star >= 3) { b.cash += SKILL.abyssCoins; b.stats.earned += SKILL.abyssCoins; b.emit({ type: 'coins', x: best.x, y: best.y, amount: SKILL.abyssCoins }); }
  return true;
}
function openHole(b: Battle, t: Tower, s: LevelStats): boolean {
  const f = acquire(b, t, b.reach(t, s)), k = s.hole!;
  if (!f || aloft(f)) return false;
  // Where the road runs through it, for everyone who has to be dragged along that road.
  const along = b.paths.map((p) => { const n = p.nearest(f.x, f.y); return n.distance <= k.radius ? n.along : -1; });
  b.addZone({ towerId: t.id, unit: t.unit, key: b.keyOf(t), kind: 'hole', x: f.x, y: f.y, r: k.radius, dps: k.dps * b.powerOf(t), left: k.dur, along });
  b.emit({ type: 'hole', x: f.x, y: f.y, r: k.radius });
  return true;
}
