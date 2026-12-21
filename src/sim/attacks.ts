import { COMBAT, TICK } from '../data/rules';
import { SKILL } from '../data/stars';
import type { LevelStats, UnitId } from '../data/types';
import { formOf } from '../data/units';
import type { Battle, Tower } from './battle';
import type { Foe } from './foe';
import { afterHit, beforeFire, unitOf } from './skills';
import { addDot, slow, speedOf } from './status';

const EPS = 1e-9;

export interface Payload { damage: number; stats: LevelStats; towerId: number; star: number; key: string; form: string }
export interface Projectile extends Payload {
  id: number; kind: 'bolt' | 'pierce' | 'shell'; x: number; y: number; px: number; py: number;
  targetId: number; tx: number; ty: number; x0: number; y0: number; dx: number; dy: number;
  left: number; t: number; dur: number; hits: number[]; hops: number; bounced: boolean; done: boolean;
}

export const payload = (b: Battle, t: Tower, s: LevelStats, damage = s.damage): Payload => {
  const form = formOf(t.unit, t.branch);
  return { damage: damage * b.powerOf(t), stats: s, towerId: t.id, star: t.star, key: form, form };
};

/** Best target in reach for the crab's targeting mode. Ties go to the foe closest to the nest, then the oldest. */
export function acquire(b: Battle, t: Tower, range: number, skip?: Foe): Foe | null {
  let best: Foe | null = null, s0 = 0, s1 = 0;
  for (const f of b.within(t.x, t.y, range)) {
    if (f === skip) continue;
    const rem = b.remaining(f);
    const a = t.target === 'first' ? rem : t.target === 'last' ? -rem : t.target === 'strong' ? -f.hp : Math.hypot(f.x - t.x, f.y - t.y);
    if (!best || a < s0 - EPS || (Math.abs(a - s0) <= EPS && (rem < s1 - EPS || (Math.abs(rem - s1) <= EPS && f.id < best.id)))) { best = f; s0 = a; s1 = rem; }
  }
  return best;
}

export function towerStep(b: Battle, t: Tower): void {
  if (t.hasteLeft > 0 && (t.hasteLeft -= TICK) <= EPS) { t.hasteLeft = 0; t.haste = 0; }
  let rate = b.rateOf(t);
  if (t.jamLeft > 0) { rate *= 1 - t.jamPct; if ((t.jamLeft -= TICK) <= EPS) { t.jamLeft = 0; t.jamPct = 0; } }
  if (t.pause > 0) { t.pause = Math.max(0, t.pause - TICK); return; }
  t.cooldown -= TICK * rate;
  const s = b.statsOf(t), range = b.reach(t, s);
  if (t.windup > 0) {
    t.windup -= TICK * rate;
    if (t.windup <= EPS) { t.windup = 0; fire(b, t, s, range); }
    return;
  }
  if (t.cooldown > EPS) return;
  const target = b.foes.length ? acquire(b, t, range) : null;
  if (!target) { t.cooldown = 0; return; }
  t.cooldown += s.period;
  t.windup = s.windup;
  t.targetId = target.id;
  aim(t, target.x, target.y);
  b.emit({ type: 'windup', towerId: t.id });
}

function aim(t: Tower, x: number, y: number): void {
  const d = Math.hypot(x - t.x, y - t.y) || 1;
  t.aimX = (x - t.x) / d; t.aimY = (y - t.y) / d;
}

function fire(b: Battle, t: Tower, s: LevelStats, range: number): void {
  let target = b.foe(t.targetId) ?? null;
  if (!target || !target.alive || Math.hypot(target.x - t.x, target.y - t.y) > range + 12) target = acquire(b, t, range);
  // Nothing left to hit: the swing never happened, so the crab is ready again at once.
  if (!target) { t.cooldown = 0; return; }
  t.targetId = target.id;
  aim(t, target.x, target.y);
  t.firedAt = b.time;
  t.shots++;
  let damage = s.damage, big = false;
  if (s.nth && t.shots % s.nth.every === 0) { damage *= 1 + s.nth.bonus; big = true; }
  if (s.ramp) {
    t.rampHits = t.rampId === target.id ? t.rampHits + 1 : 0;
    t.rampId = target.id;
    damage *= 1 + Math.min(s.ramp.cap, s.ramp.step * t.rampHits);
  }
  const p = payload(b, t, s, damage), spin = beforeFire(t);
  b.emit({ type: 'fire', towerId: t.id, form: p.form, kind: s.kind, x: t.x, y: t.y, tx: target.x, ty: target.y, range, cone: spin ? 360 : s.cone ?? 0, big: big || spin });
  if (spin) { swing(b, t, target, p, range, 360, Math.max(s.maxTargets, SKILL.brawlerSpin.max)); return; }
  switch (s.kind) {
    case 'claw': strike(b, target, p, 1, true); return;
    case 'cone': swing(b, t, target, p, range, s.cone ?? 60, s.maxTargets); return;
    case 'chain': zap(b, t, target, p); return;
    default:
      launch(b, t, target, p, range);
      if (t.unit === 'crab_artillery' && t.star >= 5 && t.shots % SKILL.artilleryTwin.every === 0) launch(b, t, acquire(b, t, range, target) ?? target, p, range);
  }
}

/** Everything in an arc toward the target, closest to the nest first. */
function swing(b: Battle, t: Tower, target: Foe, p: Payload, range: number, arc: number, max: number): void {
  const half = Math.cos((Math.min(360, arc) * Math.PI) / 360);
  const others = b.within(t.x, t.y, range).filter((f) => {
    if (f === target) return false;
    const d = Math.hypot(f.x - t.x, f.y - t.y) || 1;
    return ((f.x - t.x) * t.aimX + (f.y - t.y) * t.aimY) / d >= half - EPS;
  }).sort((x, y) => b.remaining(x) - b.remaining(y) || x.id - y.id).slice(0, max - 1);
  strike(b, target, p, 1, true);
  for (const f of others) strike(b, f, p, p.stats.secondary, false);
}

function zap(b: Battle, t: Tower, target: Foe, p: Payload): void {
  const s = p.stats, hit: Foe[] = [target], pts: [number, number][] = [[t.x, t.y], [target.x, target.y]];
  while (hit.length < s.maxTargets) {
    const from = hit[hit.length - 1]!;
    let next: Foe | null = null, nd = Infinity;
    for (const f of b.within(from.x, from.y, s.bounce ?? 0)) {
      if (hit.includes(f)) continue;
      const d = b.gap(from, f);
      if (d < nd - EPS || (Math.abs(d - nd) <= EPS && next && f.id < next.id)) { next = f; nd = d; }
    }
    if (!next) break;
    hit.push(next);
    pts.push([next.x, next.y]);
  }
  b.emit({ type: 'chain', points: pts, form: p.form });
  const tail = p.star >= 5 && unitOf(p.form) === 'crab_storm' && hit.length > 1 ? SKILL.stormTail : 1;
  hit.forEach((f, i) => strike(b, f, p, (i === 0 ? 1 : s.secondary) * (i === hit.length - 1 ? tail : 1), i === 0));
}

function launch(b: Battle, t: Tower, target: Foe, p: Payload, range: number): void {
  const s = p.stats, path = b.track(target);
  const base = {
    ...p, id: b.newId(), x: t.x, y: t.y, px: t.x, py: t.y, x0: t.x, y0: t.y, targetId: target.id, tx: target.x, ty: target.y,
    dx: 0, dy: 0, left: 0, t: 0, dur: 0, hits: [] as number[], hops: s.hops ?? 0, bounced: false, done: false,
  };
  if (s.kind === 'bolt') { b.projectiles.push({ ...base, kind: 'bolt' }); return; }
  const d = Math.hypot(target.x - t.x, target.y - t.y);
  if (s.kind === 'shell') {
    const [lo, hi] = COMBAT.shellTime;
    const dur = lo + (hi - lo) * Math.min(1, d / range);
    const lead = path.at(target.dist + Math.min(speedOf(target), COMBAT.shellLead) * dur, b.pos);
    b.projectiles.push({ ...base, kind: 'shell', tx: lead.x, ty: lead.y, dur });
    return;
  }
  const lead = path.at(target.dist + (speedOf(target) * d) / s.speed!, b.pos);
  const ld = Math.hypot(lead.x - t.x, lead.y - t.y) || 1;
  b.projectiles.push({ ...base, kind: 'pierce', dx: (lead.x - t.x) / ld, dy: (lead.y - t.y) / ld, left: range + 20 });
}

export function projectileStep(b: Battle): void {
  if (!b.projectiles.length) return;
  for (const q of b.projectiles) {
    q.px = q.x; q.py = q.y;
    if (q.kind === 'bolt') boltStep(b, q);
    else if (q.kind === 'shell') {
      q.t += TICK;
      const k = Math.min(1, q.t / q.dur);
      q.x = q.x0 + (q.tx - q.x0) * k; q.y = q.y0 + (q.ty - q.y0) * k;
      if (q.t >= q.dur - EPS) { q.done = true; splash(b, q, q.tx, q.ty, null); }
    } else pierceStep(b, q);
  }
  b.projectiles = b.projectiles.filter((q) => !q.done);
}

function nearestTo(b: Battle, x: number, y: number, r: number, skip: readonly number[] = []): Foe | undefined {
  let best: Foe | undefined, bd = Infinity;
  for (const o of b.within(x, y, r)) {
    if (skip.includes(o.id)) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bd - EPS || (Math.abs(d - bd) <= EPS && best && o.id < best.id)) { best = o; bd = d; }
  }
  return best;
}

function boltStep(b: Battle, q: Projectile): void {
  let f = b.foe(q.targetId);
  if (!f || !f.alive) {
    const best = nearestTo(b, q.tx, q.ty, COMBAT.retarget, q.hits);
    if (!best) { q.done = true; b.emit({ type: 'fizzle', x: q.x, y: q.y, form: q.form }); return; }
    f = best; q.targetId = f.id;
  }
  q.tx = f.x; q.ty = f.y;
  const d = Math.hypot(f.x - q.x, f.y - q.y), go = q.stats.speed! * TICK;
  if (d > go) { q.x += ((f.x - q.x) / d) * go; q.y += ((f.y - q.y) / d) * go; return; }
  q.x = f.x; q.y = f.y;
  const first = q.hits.length === 0 && !q.bounced;
  q.hits.push(f.id);
  if (q.stats.radius) { q.done = true; splash(b, q, f.x, f.y, f); return; }
  strike(b, f, q, first ? 1 : q.stats.secondary, first);
  // Lưỡi Cát's sniper needle carries on to a neighbour, and with five stars comes back once more.
  if (q.hops > 0) {
    let next = nearestTo(b, q.x, q.y, SKILL.sandHop, q.hits);
    if (next) q.hops--;
    else if (q.star >= 5 && !q.bounced) { q.bounced = true; q.hits = []; q.hops--; next = nearestTo(b, q.x, q.y, SKILL.sandHop); }
    if (next) { q.targetId = next.id; q.tx = next.x; q.ty = next.y; return; }
  } else if (q.star >= 5 && q.stats.hops && !q.bounced) {
    q.bounced = true;
    const next = nearestTo(b, q.x, q.y, SKILL.sandHop, [f.id]);
    if (next) { q.targetId = next.id; q.tx = next.x; q.ty = next.y; q.hits = []; return; }
  }
  q.done = true;
}

function pierceStep(b: Battle, q: Projectile): void {
  const go = Math.min(q.left, q.stats.speed! * TICK);
  const mx = q.x + (q.dx * go) / 2, my = q.y + (q.dy * go) / 2;
  const row = b.within(mx, my, go / 2 + COMBAT.pierceWidth + 2)
    .filter((f) => !q.hits.includes(f.id))
    .map((f) => ({ f, along: (f.x - q.x) * q.dx + (f.y - q.y) * q.dy, off: Math.abs((f.x - q.x) * -q.dy + (f.y - q.y) * q.dx) }))
    .filter((o) => o.off <= COMBAT.pierceWidth && o.along >= -COMBAT.pierceWidth / 2 && o.along <= go)
    .sort((x, y) => x.along - y.along || x.f.id - y.f.id);
  let last: Foe | null = null;
  for (const { f } of row) {
    if (q.hits.length >= q.stats.maxTargets) break;
    const first = q.hits.length === 0 && !q.bounced;
    strike(b, f, q, first ? 1 : q.stats.secondary, first);
    q.hits.push(f.id);
    last = f;
  }
  if (last && q.hits.length >= q.stats.maxTargets && q.star >= 5 && !q.bounced) {
    // The needle turns around on its last target and can hit everyone it passes on the way back.
    q.bounced = true; q.x = last.x; q.y = last.y; q.dx = -q.dx; q.dy = -q.dy; q.left = q.stats.range; q.hits = [last.id];
    return;
  }
  q.x += q.dx * go; q.y += q.dy * go; q.left -= go;
  if (q.left <= EPS || q.hits.length >= q.stats.maxTargets) q.done = true;
}

/** Everyone within the blast, nearest first, up to the attack's target limit. */
export function splash(b: Battle, p: Payload, x: number, y: number, primary: Foe | null): void {
  const r = p.stats.radius ?? 0;
  const list = [...b.within(x, y, r)].sort((a, z) => (a === primary ? -1 : z === primary ? 1 : 0) || Math.hypot(a.x - x, a.y - y) - Math.hypot(z.x - x, z.y - y) || a.id - z.id).slice(0, p.stats.maxTargets);
  b.emit({ type: 'splash', x, y, r, form: p.form });
  if (unitOf(p.form) === 'crab_artillery' && p.star >= 3) {
    b.addZone({ towerId: p.towerId, unit: 'crab_artillery', key: p.key, kind: 'fire', x, y, r: Math.max(r, 22), dps: p.damage * SKILL.artilleryFire.share, left: SKILL.artilleryFire.dur });
  }
  list.forEach((f, i) => strike(b, f, p, i === 0 ? 1 : p.stats.secondary, i === 0));
}

/** One direct hit: damage first, then the attack's lasting effects. A plate swallows all of it. */
export function strike(b: Battle, f: Foe, p: Payload, share: number, primary: boolean): void {
  if (!f.alive) return;
  if (f.plates > 0) { f.plates--; f.sinceHit = 0; b.emit({ type: 'plate', foeId: f.id, x: f.x, y: f.y, left: f.plates }); return; }
  const s = p.stats;
  let raw = p.damage * share;
  if (s.vsSlowed && f.slowLeft > 0) raw *= 1 + s.vsSlowed;
  b.hurt(f, raw * (1 - b.armorOf(f, s.pen)), { key: p.key, towerId: p.towerId, form: p.form, primary, via: 'hit' });
  if (!f.alive) return;
  if (s.slow) slow(f, s.slow.pct, s.slow.dur);
  if (s.armorBreak && s.armorBreak.pts >= f.breakPts) { f.breakPts = s.armorBreak.pts; f.breakLeft = s.armorBreak.dur; }
  const unit = unitOf(p.form);
  if (s.dot) addDot(f, 'acid', p, unit, s.dot.dps * (s.damage ? p.damage / s.damage : 1), s.dot.dur, unit === 'crab_hexer' && p.star >= 5 ? SKILL.hexerStacks : 1);
  afterHit(b, f, p, unit as UnitId);
}
