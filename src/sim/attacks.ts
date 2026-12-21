import { BURROW, COMBAT, DASH_WIDTH, DEVOUR, JAM, TICK } from '../data/rules';
import { SKILL } from '../data/stars';
import { GROUND_KINDS, type AttackKind, type LevelStats, type UnitId } from '../data/types';
import { broad } from '../data/counters';
import { formOf } from '../data/units';
import type { Battle, Tower } from './battle';
import { onBlow, conducts, react } from './combo';
import { aloft, type Foe } from './foe';
import { broodStep } from './minions';
import { riteStep } from './rites';
import { afterHit, beforeFire, enclose, quell, unitOf } from './skills';
import { addDot, mark, push, root, slow, speedOf, wet } from './status';
import { beamStep, breathStep, callTide } from './steady';
import { layTraps } from './traps';
import { COMBO } from '../data/combos';

const EPS = 1e-9, TURN = Math.PI * 2;
/** How close a flying blade has to pass, and share of damage of one spinning in place. */
const BLADE = 18, SPIN_SHARE = 0.6;
/** Below this share of health an executioner's extra damage on bosses starts. */
const BOSS_LAST = 0.3;

export interface Payload { damage: number; stats: LevelStats; towerId: number; star: number; key: string; form: string }
export interface Projectile extends Payload {
  id: number; kind: 'bolt' | 'pierce' | 'shell' | 'boomerang'; x: number; y: number; px: number; py: number;
  targetId: number; tx: number; ty: number; x0: number; y0: number; dx: number; dy: number;
  left: number; t: number; dur: number; hits: number[]; hops: number; bounced: boolean; done: boolean;
  /** A boomerang's way out, its spin at the far end, its way home. */
  leg: 'out' | 'spin' | 'back';
  /** Every so many shots a five-star crab sends one that does more on landing. */
  special: boolean;
}

export const payload = (b: Battle, t: Tower, s: LevelStats, damage = s.damage): Payload => {
  const form = formOf(t.unit, t.branch);
  return { damage: damage * b.powerOf(t), stats: s, towerId: t.id, star: t.star, key: t.host ? b.keyOf(t) : form, form };
};

/** Whether this kind of attack can touch this foe at all. */
export const canHit = (kind: AttackKind, f: Foe): boolean => !aloft(f) || !GROUND_KINDS.includes(kind);

/** Lower is better. Ties go to the foe closest to the nest, then the oldest. */
function rank(b: Battle, t: Tower, f: Foe): number {
  return t.target === 'first' ? b.remaining(f) : t.target === 'last' ? -b.remaining(f) : t.target === 'strong' ? -f.hp : Math.hypot(f.x - t.x, f.y - t.y);
}
/** Best target in reach for the crab's targeting mode. */
export function acquire(b: Battle, t: Tower, range: number, skip: readonly Foe[] = []): Foe | null {
  const kind = b.statsOf(t).kind;
  let best: Foe | null = null, s0 = 0, s1 = 0;
  for (const f of b.within(t.x, t.y, range)) {
    if (f.under || skip.includes(f) || !canHit(kind, f)) continue;
    const rem = b.remaining(f), a = rank(b, t, f);
    if (!best || a < s0 - EPS || (Math.abs(a - s0) <= EPS && (rem < s1 - EPS || (Math.abs(rem - s1) <= EPS && f.id < best.id)))) { best = f; s0 = a; s1 = rem; }
  }
  return best;
}

export function towerStep(b: Battle, t: Tower): void {
  const rate = b.rateOf(t);
  let jam = 1;
  tire(t);
  if (t.surgeLeft > 0 && (t.surgeLeft -= TICK) <= EPS) { t.surgeLeft = 0; t.surge = 0; }
  if (t.jamLeft > 0) { jam = 1 - t.jamPct; t.jamRun += TICK; if ((t.jamLeft -= TICK) <= EPS) { t.jamLeft = 0; t.jamPct = 0; t.jamRun = 0; t.jamFree = JAM.free; } } else if (t.jamFree > 0) t.jamFree -= TICK;
  if (t.pause > 0) { t.pause = Math.max(0, t.pause - TICK); return; }
  const s = b.statsOf(t);
  riteStep(b, t, s);
  if (!t.echoes.length) { act(b, t, s, rate * jam); return; }
  // A mirror with somebody to copy leaves the fighting to its copies, and only strikes the poses.
  for (const e of t.echoes) {
    e.target = t.target; e.surge = t.surge; e.surgeLeft = t.surgeLeft;
    const fast = b.rateOf(e);
    tire(e);
    act(b, e, b.statsOf(e), fast * jam);
    if (e.firedAt > t.firedAt) { t.firedAt = e.firedAt; t.aimX = e.aimX; t.aimY = e.aimY; }
  }
}
function tire(t: Tower): void { if (t.hasteLeft > 0 && (t.hasteLeft -= TICK) <= EPS) { t.hasteLeft = 0; t.haste = 0; } }

/** One tick of a crab's own attack. */
function act(b: Battle, t: Tower, s: LevelStats, rate: number): void {
  // A boss on the field makes the sea answer sooner.
  t.cooldown -= TICK * rate * (t.unit === 'crab_leviathan' && t.star >= 5 && b.boss ? SKILL.leviathanBoss : 1);
  const range = b.reach(t, s);
  switch (s.kind) {
    case 'none': return;
    case 'sweep': sweepStep(b, t, s, range, rate); return;
    case 'trap': trapperStep(b, t, s); return;
    case 'brood': broodStep(b, t, s); return;
    case 'beam': beamStep(b, t, s, range); return;
    case 'tide': callTide(b, t, s); return;
    case 'breath': if (t.breathLeft > EPS) { breathStep(b, t, s, range); return; } break;
    case 'charge': if (t.windup <= 0) { gather(b, t, s, range, rate); return; } break;
    default:
  }
  if (t.windup > 0) {
    t.windup -= TICK * rate;
    if (t.windup <= EPS) { t.windup = 0; fire(b, t, s, range); }
    return;
  }
  if (t.cooldown > EPS) return;
  const target = b.foes.length ? acquire(b, t, range) : null;
  if (!target) { t.cooldown = 0; t.frenzy = 0; return; }
  t.cooldown += s.period;
  t.windup = s.windup;
  t.targetId = target.id;
  aim(t, target.x, target.y);
  b.emit({ type: 'windup', towerId: t.id });
}

/** The blade turns only while somebody is close enough to be hit. It meets everyone in reach once per turn. */
function sweepStep(b: Battle, t: Tower, s: LevelStats, range: number, rate: number): void {
  const near = b.within(t.x, t.y, range).filter((f) => canHit(s.kind, f));
  // The turning blade still cuts whoever is dug in, but only somebody in the open sets it off.
  t.spinning = near.some((f) => !f.under);
  if (!t.spinning) return;
  const from = t.angle, step = (TURN * TICK * rate) / s.period, arms = s.arms ?? 1, p = payload(b, t, s);
  t.angle = (from + step) % TURN;
  t.turn += step;
  if (t.turn >= TURN) { t.turn -= TURN; t.shots++; t.firedAt = b.time; b.emit({ type: 'fire', towerId: t.id, form: p.form, kind: s.kind, x: t.x, y: t.y, tx: t.x + Math.cos(t.angle) * range, ty: t.y + Math.sin(t.angle) * range, range, cone: 360, big: false }); }
  for (const f of near) {
    const at = Math.atan2(f.y - t.y, f.x - t.x);
    for (let k = 0; k < arms; k++) if ((((at - from - (k * TURN) / arms) % TURN) + TURN) % TURN < step) strike(b, f, p, 1, true);
  }
}

function trapperStep(b: Battle, t: Tower, s: LevelStats): void {
  if (t.cooldown > EPS) return;
  if (!layTraps(b, t, s.trap!.count, s.trap!.max)) { t.cooldown = 0.1; return; }
  t.cooldown = s.period;
  t.firedAt = b.time;
  t.shots++;
}

export function aim(t: Tower, x: number, y: number): void {
  const d = Math.hypot(x - t.x, y - t.y) || 1;
  t.aimX = (x - t.x) / d; t.aimY = (y - t.y) / d;
}

function fire(b: Battle, t: Tower, s: LevelStats, range: number): void {
  let target = b.foe(t.targetId) ?? null;
  if (!target || !target.alive || target.under || Math.hypot(target.x - t.x, target.y - t.y) > range + 12) target = acquire(b, t, range);
  // Nothing left to hit: the swing never happened, so the crab is ready again at once.
  if (!target) { t.cooldown = 0; return; }
  t.targetId = target.id;
  aim(t, target.x, target.y);
  t.firedAt = b.time;
  t.shots++;
  let damage = s.kind === 'charge' ? s.damage * t.charge : s.damage, big = false;
  if (s.nth && t.shots % s.nth.every === 0) { damage *= 1 + s.nth.bonus; big = true; }
  if (s.ramp) {
    t.rampHits = t.rampId === target.id ? t.rampHits + 1 : 0;
    t.rampId = target.id;
    damage *= 1 + Math.min(s.ramp.cap, s.ramp.step * t.rampHits);
  }
  // A fed Vực Thẳm hits everyone around its target.
  const p = payload(b, t, t.unit === 'crab_abyss' && t.star >= 5 && t.fed >= DEVOUR.max ? wide(s) : s, damage), spin = beforeFire(b, t, range);
  b.emit({ type: 'fire', towerId: t.id, form: p.form, kind: s.kind, x: t.x, y: t.y, tx: target.x, ty: target.y, range, cone: spin ? 360 : s.cone ?? 0, big: big || spin });
  if (spin) { swing(b, t, target, p, range, 360, Math.max(s.maxTargets, SKILL.brawlerSpin.max)); return; }
  switch (s.kind) {
    case 'claw': case 'echo': strike(b, target, p, 1, true); return;
    case 'whirl': whirl(b, t, target, p); return;
    case 'dash': case 'charge': cut(b, t, target, p, range); return;
    case 'breath': t.breathLeft = s.breath!; t.tickT = TICK; return;
    case 'cone': swing(b, t, target, p, range, s.cone ?? 60, s.maxTargets); return;
    case 'nova': swing(b, t, target, p, range, 360, s.maxTargets); return;
    case 'chain': zap(b, t, target, p); return;
    case 'boomerang': throwBlades(b, t, target, p, range); return;
    default: {
      launch(b, t, target, p, range);
      if (t.unit === 'crab_artillery' && t.star >= 5 && t.shots % SKILL.artilleryTwin.every === 0) launch(b, t, acquire(b, t, range, [target]) ?? target, p, range);
      const picked = [target];
      for (let i = 1; i < (s.volley ?? 1); i++) {
        const next = acquire(b, t, range, picked);
        if (!next) break;
        picked.push(next);
        launch(b, t, next, { ...p, damage: p.damage * s.secondary }, range);
      }
    }
  }
}

const WIDE = new WeakMap<LevelStats, LevelStats>();
function wide(s: LevelStats): LevelStats {
  let x = WIDE.get(s);
  if (!x) { x = { ...s, radius: SKILL.abyssSplash.radius, maxTargets: SKILL.abyssSplash.max }; WIDE.set(s, x); }
  return x;
}

/** The pool opens where the target stands. Everyone caught is hit first and then dragged. */
function whirl(b: Battle, t: Tower, target: Foe, p: Payload): void {
  const s = p.stats, r = s.radius! * (t.star >= 5 && t.shots % SKILL.whirlWide.every === 0 ? SKILL.whirlWide.size : 1);
  const { x, y } = target;
  b.emit({ type: 'splash', x, y, r, form: p.form });
  b.near4(x, y, r, s.maxTargets).forEach((f, i) => strike(b, f, p, i ? s.secondary : 1, i === 0));
}

const alone = (b: Battle, f: Foe): boolean => !b.within(f.x, f.y, SKILL.roninLone.radius).some((o) => o !== f);

/** Through everyone in a line, or one foe with everything that was gathered. The crab itself never leaves its spot. */
function cut(b: Battle, t: Tower, target: Foe, p: Payload, range: number): void {
  const s = p.stats, line = s.kind === 'dash';
  const list = !line ? [target] : b.near4(t.x, t.y, range, 999).map((f) => ({ f, along: (f.x - t.x) * t.aimX + (f.y - t.y) * t.aimY, off: Math.abs((f.x - t.x) * -t.aimY + (f.y - t.y) * t.aimX) }))
    .filter((o) => o.along > 0 && o.off <= DASH_WIDTH).sort((x, y) => x.along - y.along || x.f.id - y.f.id).slice(0, s.maxTargets).map((o) => o.f);
  const far = line ? range : Math.hypot(target.x - t.x, target.y - t.y);
  b.emit({ type: 'dash', x: t.x, y: t.y, tx: t.x + t.aimX * far, ty: t.y + t.aimY * far, form: p.form });
  // Judged before the first blow, so a foe does not become a lone one because its neighbour just fell.
  const lone = t.star >= 3 && unitOf(p.form) === 'crab_ronin' ? list.map((f) => alone(b, f)) : [];
  let kills = 0;
  list.forEach((f, i) => { strike(b, f, p, (i ? s.secondary : 1) * (lone[i] ? 1 + SKILL.roninLone.bonus : 1), i === 0); if (!f.alive) kills++; });
  if (s.refund && kills >= s.refund.kills) t.cooldown -= s.period * s.refund.share;
  if (t.star >= 5 && kills && t.again < SKILL.roninAgain) {
    const next = acquire(b, t, range);
    if (next) { t.again++; t.windup = 0.12; t.targetId = next.id; aim(t, next.x, next.y); return; }
  }
  t.again = 0; t.charge = 0;
}

/** Gathers until the blow would finish its target, or until it can hold no more, or the target is about to walk out of reach. */
function gather(b: Battle, t: Tower, s: LevelStats, range: number, rate: number): void {
  t.cooldown = 0;
  t.charge = Math.min(s.charge!, t.charge + (TICK * rate) / s.period);
  if (t.charge < 0.5) return;
  const f = b.foes.length ? acquire(b, t, range) : null;
  if (!f) return;
  const blow = s.damage * t.charge * b.powerOf(t) * (1 - b.armorOf(f, s.pen)) * (t.star >= 3 && alone(b, f) ? 1 + SKILL.roninLone.bonus : 1);
  const ahead = b.track(f).at(f.dist + speedOf(f) * (s.windup + 0.3), b.pos), leaving = t.charge >= 2 && Math.hypot(ahead.x - t.x, ahead.y - t.y) > range;
  if (blow < f.hp && t.charge < s.charge! - EPS && !leaving) return;
  t.windup = s.windup; t.targetId = f.id;
  aim(t, f.x, f.y);
  b.emit({ type: 'windup', towerId: t.id });
}

/** Everything in an arc toward the target, closest to the nest first. */
function swing(b: Battle, t: Tower, target: Foe, p: Payload, range: number, arc: number, max: number): void {
  const half = Math.cos((Math.min(360, arc) * Math.PI) / 360);
  const others = b.within(t.x, t.y, range).filter((f) => {
    if (f === target || !canHit(p.stats.kind, f)) return false;
    const d = Math.hypot(f.x - t.x, f.y - t.y) || 1;
    return ((f.x - t.x) * t.aimX + (f.y - t.y) * t.aimY) / d >= half - EPS;
  }).sort((x, y) => b.remaining(x) - b.remaining(y) || x.id - y.id).slice(0, max - 1);
  const part = p.stats.shared ? 1 / (others.length + 1) : 1;
  strike(b, target, p, part, true);
  for (const f of others) strike(b, f, p, part * p.stats.secondary, false);
}

/** Boomerangs fly straight at where the target will be; a second one takes another target, or goes off to the side. */
function throwBlades(b: Battle, t: Tower, target: Foe, p: Payload, range: number): void {
  const picked: Foe[] = [target];
  launch(b, t, target, p, range);
  for (let i = 1; i < (p.stats.arms ?? 1); i++) {
    const other = acquire(b, t, range, picked);
    launch(b, t, other ?? target, p, range);
    if (other) { picked.push(other); continue; }
    const q = b.projectiles[b.projectiles.length - 1]!, a = Math.atan2(q.dy, q.dx) + SKILL.boomerTwin;
    q.dx = Math.cos(a); q.dy = Math.sin(a);
  }
}

function zap(b: Battle, t: Tower, target: Foe, p: Payload): void {
  const s = p.stats, hit: Foe[] = [target], pts: [number, number][] = [[t.x, t.y], [target.x, target.y]];
  // Water under the first target carries the bolt further and makes it stronger.
  const live = conducts(b, target), max = s.maxTargets + (live ? COMBO.shock.jumps : 0), bounce = s.bounce ?? (live ? COMBO.shock.bounce : 0);
  if (live) p = { ...p, damage: p.damage * (1 + COMBO.shock.bonus) };
  while (hit.length < max) {
    const from = hit[hit.length - 1]!;
    let next: Foe | null = null, nd = Infinity;
    for (const f of b.within(from.x, from.y, bounce)) {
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
  hit.forEach((f, i) => strike(b, f, p, (i === 0 ? 1 : s.maxTargets === 1 ? 0.65 : s.secondary) * (i === hit.length - 1 ? tail : 1), i === 0));
}

function launch(b: Battle, t: Tower, target: Foe, p: Payload, range: number): void {
  const s = p.stats, path = b.track(target);
  const base = {
    ...p, id: b.newId(), x: t.x, y: t.y, px: t.x, py: t.y, x0: t.x, y0: t.y, targetId: target.id, tx: target.x, ty: target.y,
    dx: 0, dy: 0, left: 0, t: 0, dur: 0, hits: [] as number[], hops: s.hops ?? 0, bounced: false, done: false, leg: 'out' as const,
    special: t.unit === 'crab_lava' && t.star >= 5 && t.shots % SKILL.lavaErupt.every === 0,
  };
  if (s.kind === 'bolt') { b.projectiles.push({ ...base, kind: 'bolt' }); return; }
  const d = Math.hypot(target.x - t.x, target.y - t.y);
  if (s.kind === 'shell' || s.kind === 'pool') {
    const [lo, hi] = COMBAT.shellTime;
    const dur = lo + (hi - lo) * Math.min(1, d / range);
    // A pool aims a little ahead, so its target walks through all of it.
    const lead = path.at(target.dist + Math.min(speedOf(target), COMBAT.shellLead) * dur + (s.kind === 'pool' ? s.pool!.radius * 0.7 : 0), b.pos);
    b.projectiles.push({ ...base, kind: 'shell', tx: lead.x, ty: lead.y, dur });
    return;
  }
  const lead = path.at(target.dist + (speedOf(target) * d) / s.speed!, b.pos);
  const ld = Math.hypot(lead.x - t.x, lead.y - t.y) || 1;
  b.projectiles.push({ ...base, kind: s.kind === 'boomerang' ? 'boomerang' : 'pierce', dx: (lead.x - t.x) / ld, dy: (lead.y - t.y) / ld, left: range + (s.kind === 'boomerang' ? 0 : 20) });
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
      if (q.t >= q.dur - EPS) { q.done = true; land(b, q); }
    } else if (q.kind === 'boomerang') bladeStep(b, q);
    else pierceStep(b, q);
  }
  b.projectiles = b.projectiles.filter((q) => !q.done);
}

/** A lobbed shot touching down: an explosion, a patch of lava, or both. */
function land(b: Battle, q: Projectile): void {
  const s = q.stats;
  if (s.kind !== 'pool') {
    splash(b, q, q.tx, q.ty, null);
    if (q.special) b.addZone({ towerId: q.towerId, unit: 'crab_lava', key: q.key, kind: 'fire', x: q.tx, y: q.ty, r: s.radius ?? 30, dps: q.damage * SKILL.lavaErupt.share, left: 4 });
    return;
  }
  const mine = b.zones.filter((z) => z.towerId === q.towerId && z.kind === 'fire');
  if (mine.length >= s.pool!.max) { const old = mine.reduce((a, z) => (z.left < a.left ? z : a)); b.zones = b.zones.filter((z) => z !== old); }
  b.addZone({ towerId: q.towerId, unit: 'crab_lava', key: q.key, kind: 'fire', x: q.tx, y: q.ty, r: s.pool!.radius, dps: q.damage, left: s.pool!.dur, ...(q.star >= 3 ? { linger: SKILL.lavaLinger } : {}) });
  b.emit({ type: 'splash', x: q.tx, y: q.ty, r: s.pool!.radius, form: q.form });
  if (q.special) for (const f of b.near4(q.tx, q.ty, s.pool!.radius, 99)) if (canHit('pool', f)) strike(b, f, q, SKILL.lavaErupt.seconds, false);
}

function nearestTo(b: Battle, x: number, y: number, r: number, skip: readonly number[] = []): Foe | undefined {
  let best: Foe | undefined, bd = Infinity;
  for (const o of b.within(x, y, r)) {
    if (skip.includes(o.id) || o.under) continue;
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
  if (q.stats.radius) {
    const caught = splash(b, q, f.x, f.y, f), next = q.hops > 0 ? nearestTo(b, f.x, f.y, SKILL.netterHop, caught.map((o) => o.id)) : undefined;
    if (!next) { q.done = true; return; }
    q.hops--; q.targetId = next.id; q.tx = next.x; q.ty = next.y;
    return;
  }
  strike(b, f, q, first ? 1 : q.stats.secondary, first);
  if (unitOf(q.form) === 'crab_netter') {
    const next = q.hops > 0 ? nearestTo(b, q.x, q.y, SKILL.netterHop, q.hits) : undefined;
    if (!next) { q.done = true; return; }
    q.hops--; q.targetId = next.id; q.tx = next.x; q.ty = next.y;
    return;
  }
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

/** Foes a straight flight crosses during this tick, in the order it meets them. */
function crossed(b: Battle, q: Projectile, go: number, width: number): Foe[] {
  const mx = q.x + (q.dx * go) / 2, my = q.y + (q.dy * go) / 2;
  return b.within(mx, my, go / 2 + width + 2)
    .filter((f) => !q.hits.includes(f.id))
    .map((f) => ({ f, along: (f.x - q.x) * q.dx + (f.y - q.y) * q.dy, off: Math.abs((f.x - q.x) * -q.dy + (f.y - q.y) * q.dx) }))
    .filter((o) => o.off <= width && o.along >= -width / 2 && o.along <= go)
    .sort((x, y) => x.along - y.along || x.f.id - y.f.id).map((o) => o.f);
}

function pierceStep(b: Battle, q: Projectile): void {
  const go = Math.min(q.left, q.stats.speed! * TICK);
  let last: Foe | null = null;
  for (const f of crossed(b, q, go, COMBAT.pierceWidth)) {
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

/** Out in a straight line, a short spin at the far end with three stars, then home to the crab. Every leg can hit everyone again. */
function bladeStep(b: Battle, q: Projectile): void {
  const s = q.stats;
  if (q.leg === 'spin') {
    q.t += TICK;
    for (const f of b.near4(q.x, q.y, SKILL.boomerSpin.radius, 99)) if (!q.hits.includes(f.id)) { q.hits.push(f.id); strike(b, f, q, SPIN_SHARE, false); }
    if (q.t >= SKILL.boomerSpin.dur - EPS) { q.leg = 'back'; q.hits = []; }
    return;
  }
  let go = s.speed! * TICK;
  if (q.leg === 'out') go = Math.min(go, q.left);
  else {
    const t = b.tower(q.towerId), hx = t?.x ?? q.x0, hy = t?.y ?? q.y0, d = Math.hypot(hx - q.x, hy - q.y);
    if (d <= go) { q.done = true; return; }
    q.dx = (hx - q.x) / d; q.dy = (hy - q.y) / d;
  }
  for (const f of crossed(b, q, go, BLADE)) {
    if (q.hits.length >= s.maxTargets) break;
    strike(b, f, q, (q.hits.length ? s.secondary : 1) * (q.leg === 'back' ? 1 + (s.back ?? 0) : 1), q.hits.length === 0);
    q.hits.push(f.id);
  }
  q.x += q.dx * go; q.y += q.dy * go;
  if (q.leg !== 'out') return;
  q.left -= go;
  if (q.left <= EPS) { q.leg = q.star >= 3 ? 'spin' : 'back'; q.hits = []; q.t = 0; }
}

/** Everyone within the blast, nearest first, up to the attack's target limit. Returns who was caught. */
export function splash(b: Battle, p: Payload, x: number, y: number, primary: Foe | null): Foe[] {
  const r = p.stats.radius ?? 0;
  const list = b.within(x, y, r).filter((f) => canHit(p.stats.kind, f)).sort((a, z) => (a === primary ? -1 : z === primary ? 1 : 0) || Math.hypot(a.x - x, a.y - y) - Math.hypot(z.x - x, z.y - y) || a.id - z.id).slice(0, p.stats.maxTargets);
  b.emit({ type: 'splash', x, y, r, form: p.form });
  if (unitOf(p.form) === 'crab_artillery' && p.star >= 3) {
    b.addZone({ towerId: p.towerId, unit: 'crab_artillery', key: p.key, kind: 'fire', x, y, r: Math.max(r, 22), dps: p.damage * SKILL.artilleryFire.share, left: SKILL.artilleryFire.dur });
  }
  list.forEach((f, i) => strike(b, f, p, i === 0 ? 1 : p.stats.secondary, i === 0));
  return list;
}

/** One direct hit: damage first, then the attack's lasting effects. A plate swallows all of it. */
export function strike(b: Battle, f: Foe, p: Payload, share: number, primary: boolean): void {
  if (!f.alive) return;
  // Whatever finds a digger drags it out. The one turning light on the field keeps it in sight for a whole turn.
  if (f.type === 'foe_burrower') { f.shown = Math.max(f.shown, p.stats.reveal && p.stats.everywhere ? p.stats.period + 1 : BURROW.shown); f.under = false; }
  if (f.plates > 0) { f.plates--; f.sinceHit = 0; b.emit({ type: 'plate', foeId: f.id, x: f.x, y: f.y, left: f.plates }); return; }
  const s = p.stats, unit = unitOf(p.form) as UnitId, blow = { key: p.key, towerId: p.towerId, form: p.form, primary, via: 'hit' as const, area: !primary || broad(s) };
  let raw = p.damage * share;
  if (s.vsSlowed && f.slowLeft > 0) raw *= 1 + s.vsSlowed;
  if (s.execute && f.boss && f.hp <= f.maxHp * BOSS_LAST) raw *= 1 + s.execute.boss;
  const c = onBlow(b, f, p, raw);
  b.hurt(f, c.raw * (1 - b.armorOf(f, (s.pen ?? 0) + c.pen)), blow);
  if (!f.alive) return;
  if (s.execute && !f.boss && f.hp <= f.maxHp * s.execute.at) { b.hurt(f, f.hp, { ...blow, sure: true }); return; }
  if (s.slow) slow(f, s.slow.pct, s.slow.dur);
  if (s.armorBreak && s.armorBreak.pts >= f.breakPts) { f.breakPts = s.armorBreak.pts; f.breakLeft = s.armorBreak.dur; }
  // Lasting burns were written down for the crab's own damage; auras and shares carry over to them.
  const scale = s.damage ? p.damage / s.damage : 1;
  if (s.dot) addDot(f, 'acid', p, unit, s.dot.dps * scale, s.dot.dur, unit === 'crab_hexer' && p.star >= 5 ? SKILL.hexerStacks : 1);
  if (s.burn) addDot(f, 'fire', p, unit, s.burn.dps * scale, s.burn.dur);
  if (s.thorn) addDot(f, 'thorn', p, unit, s.thorn.dps * scale, s.thorn.dur);
  if (s.crush) addDot(f, 'crush', p, unit, s.crush.dps * scale, s.crush.dur);
  if (s.quell) quell(b, f);
  if (s.wet) wet(f, s.wet, unit === 'crab_spitter' && p.star >= 5 ? SKILL.spitterSoak : 0);
  if (s.mark) mark(f, s.mark.pct, s.mark.dur, p.towerId);
  if (s.push) push(b, f, s.push);
  // A net falls through the wings: with three stars it at least drags on them.
  if (s.root && !f.fly) root(f, s.root); else if (s.root && p.star >= 3) slow(f, SKILL.netterFly.slow, SKILL.netterFly.dur);
  if (s.bubble) enclose(b, f, { towerId: p.towerId, ...s.bubble });
  if (s.dot || s.burn || s.wet || s.cold || s.kind === 'chain') react(b, f, p, { cold: !!s.cold, chain: s.kind === 'chain' });
  if (f.alive) afterHit(b, f, p, unit);
}
