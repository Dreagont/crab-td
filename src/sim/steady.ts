import { BEAM_HZ, TICK, TIDE } from '../data/rules';
import { SKILL } from '../data/stars';
import type { LevelStats } from '../data/types';
import { acquire, aim, canHit, payload, strike, type Payload } from './attacks';
import type { Battle, Tower } from './battle';
import type { Foe } from './foe';

const EPS = 1e-9;

/** One ray: whom it is on, for how long, and seconds until it is steady on a new target. */
export interface Beam { id: number; t: number; wait: number }

/** The ordinary rays follow the crab's targeting; one that reaches everywhere always goes for the most health. */
function nextFor(b: Battle, t: Tower, s: LevelStats, range: number, skip: readonly Foe[]): Foe | null {
  if (!s.everywhere) return acquire(b, t, range, skip);
  let best: Foe | null = null;
  for (const f of b.foes) if (f.alive && (!f.under || s.reveal) && !skip.includes(f) && (!best || f.hp > best.hp + EPS)) best = f;
  return best;
}

const SHARP = new WeakMap<LevelStats, LevelStats>();
const sharp = (s: LevelStats): LevelStats => { let x = SHARP.get(s); if (!x) { x = { ...s, pen: 1 }; SHARP.set(s, x); } return x; };

/** A ray stays on its foe until that foe falls or leaves, and grows meanwhile. */
export function beamStep(b: Battle, t: Tower, s: LevelStats, range: number): void {
  const k = s.beam!, held: Foe[] = [];
  for (const r of t.beams) {
    const f = b.foe(r.id);
    if (f && f.alive && (!f.under || s.reveal) && !held.includes(f) && (s.everywhere || Math.hypot(f.x - t.x, f.y - t.y) <= range + 12)) held.push(f); else r.id = 0;
  }
  for (const r of t.beams) if (!r.id) {
    const f = nextFor(b, t, s, range, held);
    if (f) { r.id = f.id; r.t *= t.star >= 3 ? SKILL.prismKeep : 0; r.wait = k.aim ?? 0; held.push(f); }
  }
  t.beams = t.beams.filter((r) => r.id);
  while (t.beams.length < k.arms) {
    const f = nextFor(b, t, s, range, held);
    if (!f) break;
    t.beams.push({ id: f.id, t: 0, wait: k.aim ?? 0 }); held.push(f);
  }
  const lead = t.beams[0] && b.foe(t.beams[0].id);
  if (!lead) { t.cooldown = Math.max(0, t.cooldown); return; }
  for (const r of t.beams) if (r.wait > 0) r.wait -= TICK; else r.t = Math.min(k.over, r.t + TICK);
  aim(t, lead.x, lead.y);
  if (t.cooldown > EPS) return;
  t.cooldown += s.period / BEAM_HZ;
  if (t.beams.every((r) => r.wait > EPS)) return;
  t.firedAt = b.time;
  const p = payload(b, t, s, s.damage / BEAM_HZ);
  if (t.shots++ % 3 === 0) b.emit({ type: 'fire', towerId: t.id, form: p.form, kind: s.kind, x: t.x, y: t.y, tx: lead.x, ty: lead.y, range, cone: 0, big: false });
  for (const [i, r] of [...t.beams].entries()) {
    const f = b.foe(r.id);
    if (r.wait > EPS || !f?.alive) continue;
    const grown = Math.min(1, r.t / k.over), full = t.star >= 5 && t.unit === 'crab_prism' && grown >= 1 - EPS;
    strike(b, f, full ? { ...p, stats: sharp(s) } : p, 1 + (k.to - 1) * grown, i === 0);
  }
}

/** Breath: a cone held on its target. Its damage is one amount, split between everyone in it. */
export function breathStep(b: Battle, t: Tower, s: LevelStats, range: number): void {
  t.breathLeft -= TICK;
  const now = b.foe(t.targetId), target = now?.alive && !now.under && Math.hypot(now.x - t.x, now.y - t.y) <= range + 12 ? now : acquire(b, t, range);
  if (target) { t.targetId = target.id; aim(t, target.x, target.y); }
  t.firedAt = b.time;
  t.tickT -= TICK;
  if (t.tickT > EPS || !target) return;
  t.tickT += 1 / BEAM_HZ;
  const half = Math.cos(((s.cone ?? 60) * Math.PI) / 360);
  const list = b.near4(t.x, t.y, range, 99).filter((f) => {
    const d = Math.hypot(f.x - t.x, f.y - t.y) || 1;
    return canHit(s.kind, f) && (f === target || ((f.x - t.x) * t.aimX + (f.y - t.y) * t.aimY) / d >= half - EPS);
  }).slice(0, s.maxTargets), p = payload(b, t, s, s.damage / BEAM_HZ);
  list.forEach((f, i) => strike(b, f, p, 1 / list.length, i === 0));
}

/** A wave running a road backwards. Everyone it meets is hit once. */
export interface Tide { id: number; route: number; at: number; was: number; p: Payload; hit: Set<number> }

export function callTide(b: Battle, t: Tower, s: LevelStats): void {
  if (t.cooldown > EPS) return;
  // Not worth it for somebody who has only just come in.
  if (!b.foes.some((f) => f.alive && f.dist > 80)) { t.cooldown = 0; return; }
  t.cooldown += s.period;
  t.firedAt = b.time; t.shots++;
  const p = payload(b, t, s);
  b.paths.forEach((_, route) => b.tides.push({ id: b.newId(), route, at: 1, was: 1, p, hit: new Set() }));
  b.emit({ type: 'fire', towerId: t.id, form: p.form, kind: s.kind, x: t.x, y: t.y, tx: t.x, ty: t.y, range: 0, cone: 0, big: true });
}
/** `at` is a share of the road, so foes that take a shortcut through the air meet the wave at the same height. */
export function tideStep(b: Battle): void {
  if (!b.tides.length) return;
  for (const q of b.tides) {
    q.was = q.at;
    q.at -= (TIDE.speed * TICK) / b.paths[q.route]!.length;
    for (const f of [...b.foes]) {
      if (!f.alive || f.route !== q.route || q.hit.has(f.id) || f.dist / b.track(f).length < q.at) continue;
      q.hit.add(f.id);
      strike(b, f, q.p, 1, q.hit.size === 1);
    }
  }
  b.tides = b.tides.filter((q) => q.at > 0);
}
