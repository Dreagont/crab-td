import { MINION, TICK } from '../data/rules';
import { SKILL } from '../data/stars';
import type { LevelStats } from '../data/types';
import { formOf } from '../data/units';
import { payload, strike } from './attacks';
import type { Battle, Tower } from './battle';
import { aloft, type Foe } from './foe';

const EPS = 1e-9;

/** A small crab standing on the road. It stops foes that reach it, fights them, and heals up between waves. */
export interface Minion {
  id: number; towerId: number; form: string; x: number; y: number; x0: number; y0: number;
  hp: number; maxHp: number; big: boolean; facing: 1 | -1;
  /** Seconds left on the way to its post, out of `walk`. */
  walkLeft: number; walk: number; hitT: number; hitAt: number; foes: number[];
}

/** The nearest free stretch of road to the crab. */
function postFor(b: Battle, t: Tower): { x: number; y: number; facing: 1 | -1 } | null {
  const reach = b.reach(t);
  let best: { x: number; y: number; facing: 1 | -1 } | null = null, bd = Infinity;
  for (const path of b.paths) for (let d = 30; d < path.length - 30; d += 10) {
    const p = path.at(d, b.pos), away = Math.hypot(p.x - t.x, p.y - t.y);
    if (away > reach || away >= bd - EPS || b.minions.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < MINION.gap)) continue;
    best = { x: p.x, y: p.y, facing: p.tx > 0 ? -1 : 1 }; bd = away;
  }
  return best;
}

/** Sends the next one out as soon as there is room. The clock of a big one only starts once it has fallen. */
export function broodStep(b: Battle, t: Tower, s: LevelStats): void {
  const mine = b.minions.filter((m) => m.towerId === t.id).length, m = s.minion!;
  if (mine >= m.max) { t.cooldown = m.big ? s.period : Math.max(0, t.cooldown); return; }
  if (t.cooldown > EPS) return;
  const at = postFor(b, t);
  if (!at) { t.cooldown = 0.5; return; }
  t.cooldown = s.period;
  t.shots++;
  t.firedAt = b.time;
  addMinion(b, t, s, at, Math.hypot(at.x - t.x, at.y - t.y) / MINION.walk);
  b.emit({ type: 'minion', stage: 'out', x: at.x, y: at.y, big: !!m.big, form: formOf(t.unit, t.branch) });
}
export function addMinion(b: Battle, t: Tower, s: LevelStats, at: { x: number; y: number; facing: 1 | -1 }, walk: number): void {
  const m = s.minion!;
  b.minions.push({ id: b.newId(), towerId: t.id, form: formOf(t.unit, t.branch), ...at, x0: t.x, y0: t.y, hp: m.hp, maxHp: m.hp, big: !!m.big, walkLeft: walk, walk, hitT: 0, hitAt: -9, foes: [] });
}

/** What a held foe does to the one holding it, per second. */
export const biteOf = (f: Foe): number => Math.min(MINION.biteCap, MINION.bite + f.maxHp * MINION.biteShare);

export function minionStep(b: Battle): void {
  if (!b.minions.length) return;
  for (const m of [...b.minions]) {
    const t = b.tower(m.towerId);
    // Whoever molts sends out a different kind.
    if (!t || m.form !== formOf(t.unit, t.branch)) { b.minions = b.minions.filter((o) => o !== m); if (t) t.cooldown = Math.min(t.cooldown, 0.3); continue; }
    const s = b.statsOf(t), k = s.minion!;
    if (m.maxHp !== k.hp) { m.hp = Math.max(1, m.hp + k.hp - m.maxHp); m.maxHp = k.hp; }
    if (m.walkLeft > 0) { m.walkLeft -= TICK; continue; }
    if (b.phase !== 'wave') m.hp = Math.min(m.maxHp, m.hp + m.maxHp * TICK);
    const near = b.near4(m.x, m.y, MINION.reach + 10, 99);
    if (near.some((f) => f.boss && !aloft(f) && Math.hypot(f.x - m.x, f.y - m.y) <= MINION.reach)) { fall(b, m, t); continue; }
    const holds = (f: Foe) => !f.boss && !f.fly && f.leap <= 0 && (f.held <= 0 || f.heldBy === m.id);
    m.foes = near.filter((f) => m.foes.includes(f.id) && holds(f)).map((f) => f.id);
    for (const f of near) {
      if (m.foes.length >= k.block) break;
      // Only those still coming: whoever is already past walks on.
      if (!m.foes.includes(f.id) && holds(f) && Math.hypot(f.x - m.x, f.y - m.y) <= MINION.reach && (m.x - f.x) * f.tx + (m.y - f.y) * f.ty > -4) m.foes.push(f.id);
    }
    if (!m.foes.length) { m.hitT = Math.min(m.hitT, 0.1); continue; }
    for (const id of m.foes) { const f = b.foe(id)!; f.held = TICK * 2.5; f.heldBy = m.id; m.hp -= biteOf(f) * TICK; }
    const first = b.foe(m.foes[0]!)!;
    if (Math.abs(first.x - m.x) > 3) m.facing = first.x > m.x ? 1 : -1;
    m.hitT -= TICK * b.rateOf(t);
    if (m.hitT <= EPS) { m.hitT += MINION.hit; m.hitAt = b.time; strike(b, first, payload(b, t, s), MINION.hit, true); }
    if (m.hp <= EPS) fall(b, m, t);
  }
}

function fall(b: Battle, m: Minion, t: Tower): void {
  b.minions = b.minions.filter((o) => o !== m);
  b.emit({ type: 'minion', stage: 'fall', x: m.x, y: m.y, big: m.big, form: m.form });
  if (t.star < 3) return;
  const boom = SKILL.broodBoom, p = payload(b, t, b.statsOf(t));
  b.emit({ type: 'splash', x: m.x, y: m.y, r: boom.radius, form: p.form });
  b.near4(m.x, m.y, boom.radius, boom.max).filter((f) => !f.fly).forEach((f, i) => strike(b, f, p, boom.seconds, i === 0));
}
