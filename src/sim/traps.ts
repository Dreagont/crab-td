import { SKILL } from '../data/stars';
import { payload, strike } from './attacks';
import type { Battle, Tower } from './battle';
import { aloft } from './foe';

/** A mine lying on the road. It stays there between waves and goes when its crab is sold. */
export interface Trap { id: number; towerId: number; x: number; y: number; big: boolean; born: number }

const TRIGGER = 14, SPREAD = 40, STEP = 12;

/** Where a crab lays its next mine: as far as useful from the ones already down, then as close to itself as possible. */
function spotFor(b: Battle, t: Tower): { x: number; y: number } | null {
  const reach = b.reach(t);
  let best: { x: number; y: number } | null = null, room = -1, far = 0;
  for (const path of b.paths) for (let d = 20; d < path.length - 20; d += STEP) {
    const p = path.at(d, b.pos), away = Math.hypot(p.x - t.x, p.y - t.y);
    if (away > reach) continue;
    let gap = SPREAD;
    for (const o of b.traps) gap = Math.min(gap, Math.hypot(o.x - p.x, o.y - p.y));
    if (gap < 10) continue;
    if (gap > room + 1e-9 || (gap > room - 1e-9 && away < far - 1e-9)) { best = { x: p.x, y: p.y }; room = gap; far = away; }
  }
  return best;
}

/** True when at least one mine went down. */
export function layTraps(b: Battle, t: Tower, count: number, max: number): boolean {
  let laid = false;
  for (let i = 0; i < count && b.traps.filter((o) => o.towerId === t.id).length < max; i++) {
    const at = spotFor(b, t);
    if (!at) break;
    b.traps.push({ id: b.newId(), towerId: t.id, ...at, big: !!b.statsOf(t).heavy, born: b.time });
    b.emit({ type: 'trap', x: at.x, y: at.y, towerId: t.id });
    laid = true;
  }
  return laid;
}

function blow(b: Battle, trap: Trap, boost: number): void {
  if (!b.traps.includes(trap)) return;
  b.traps = b.traps.filter((o) => o !== trap);
  const t = b.tower(trap.towerId);
  if (!t) return;
  const s = b.statsOf(t), p = payload(b, t, s), r = s.radius ?? 0;
  b.emit({ type: 'splash', x: trap.x, y: trap.y, r, form: p.form });
  b.near4(trap.x, trap.y, r, s.maxTargets).filter((f) => !aloft(f) && f.leap <= 0).forEach((f, i) => strike(b, f, p, boost * (i === 0 ? 1 : s.secondary), i === 0));
  if (t.star < 5) return;
  for (const o of b.traps.filter((o) => Math.hypot(o.x - trap.x, o.y - trap.y) <= SKILL.minerChain.radius)) blow(b, o, 1 + SKILL.minerChain.bonus);
}

export function trapStep(b: Battle): void {
  if (!b.traps.length || !b.foes.length) return;
  for (const trap of [...b.traps]) if (b.within(trap.x, trap.y, TRIGGER).some((f) => !aloft(f) && f.leap <= 0)) blow(b, trap, 1);
}
