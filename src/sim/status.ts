import { COMBAT, CONTROL, LEAP, RUSH, TICK } from '../data/rules';
import type { Battle } from './battle';
import { DOT_KINDS, type DotKind, type Foe } from './foe';
import type { Immunity } from '../data/types';

const EPS = 1e-9;

/** Whether an effect simply slides off. An anchor keeps itself and everyone near it on their feet. */
export const spares = (f: Foe, what: Immunity): boolean => f.immune.includes(what) || (f.anchored && (what === 'root' || what === 'push'));

/** The strongest slow wins; a weaker one never shortens or replaces it. */
export function slow(f: Foe, pct: number, dur: number): void {
  if (spares(f, 'slow')) return;
  dur *= f.grip;
  if (f.slowLeft > 0 && pct < f.slowPct) return;
  f.slowPct = pct; f.slowLeft = dur;
}

/** Holds a foe in place. Bosses never stop: they walk slower for the same time instead. */
export function root(f: Foe, dur: number, how: 'root' | 'freeze' = 'root'): number {
  if (f.boss) { slow(f, CONTROL.bossSlow, dur); return 0; }
  if (spares(f, how)) return 0;
  const held = dur * f.grip * (f.rootEcho > 0 ? CONTROL.again : 1);
  f.rootLeft = Math.max(f.rootLeft, held);
  f.rootEcho = CONTROL.echo;
  return held;
}

/** A root that also counts as frozen, for the skills and combos that look for it. */
export function freeze(b: Battle, f: Foe, dur: number, towerId: number): void {
  const held = root(f, dur, 'freeze');
  if (!held) return;
  f.freezeLeft = Math.max(f.freezeLeft, held);
  f.frozenBy = towerId;
  b.emit({ type: 'freeze', foeId: f.id, x: f.x, y: f.y });
}

/** Moves a foe back along its road, never past the entry. Returns how far it went. */
export function push(b: Battle, f: Foe, dist: number): number {
  if (f.boss || f.pushFree > 0 || !f.alive || spares(f, 'push')) return 0;
  const back = Math.min(f.dist, dist * f.grip);
  if (back <= 0) return 0;
  f.dist -= back;
  f.pushFree = CONTROL.pushFree;
  f.roll = 1;
  b.settle(f);
  b.emit({ type: 'push', foeId: f.id, x: f.x, y: f.y });
  return back;
}

/** Each tower keeps one burning or corroding effect per foe, refreshed by every hit and stacked only where a skill allows it. */
export function addDot(f: Foe, kind: DotKind, source: { towerId: number; key: string }, unit: string, dps: number, dur: number, maxStacks = 1): void {
  if ((kind === 'acid' || kind === 'fire') && spares(f, kind)) return;
  const mine = f.dots.find((d) => d.towerId === source.towerId && d.kind === kind);
  if (mine) { mine.dps = dps; mine.left = dur; mine.key = source.key; mine.stacks = Math.min(maxStacks, mine.stacks + 1); return; }
  f.dots.push({ towerId: source.towerId, unit: unit as never, kind, dps, left: dur, key: source.key, stacks: 1 });
}

export const burning = (f: Foe): boolean => f.hot > 0 || f.dots.some((d) => d.kind === 'fire');
/** Water and fire cancel out. */
export function douse(f: Foe): void { f.wetLeft = 0; f.soak = 0; f.hot = 0; f.dots = f.dots.filter((d) => d.kind !== 'fire'); }
export function wet(f: Foe, dur: number, soak = 0): void { f.wetLeft = Math.max(f.wetLeft, dur); f.soak = Math.max(f.soak, soak); }
/** The strongest mark wins; an equal one is refreshed. */
export function mark(f: Foe, pct: number, dur: number, towerId: number): void {
  if (f.markLeft > 0 && pct < f.markPct) return;
  f.markPct = pct; f.markLeft = dur; f.markBy = towerId;
}

/** Counts every timed effect on one foe down by a tick. */
export function fade(f: Foe): void {
  if (f.slowLeft > 0 && (f.slowLeft -= TICK) <= EPS) { f.slowLeft = 0; f.slowPct = 0; }
  if (f.breakLeft > 0 && (f.breakLeft -= TICK) <= EPS) { f.breakLeft = 0; f.breakPts = 0; }
  if (f.buffLeft > 0 && (f.buffLeft -= TICK) <= EPS) { f.buffLeft = 0; f.buffPts = 0; }
  if (f.rootLeft > 0 && (f.rootLeft -= TICK) <= EPS) f.rootLeft = 0;
  if (f.freezeLeft > 0 && (f.freezeLeft -= TICK) <= EPS) f.freezeLeft = 0;
  if (f.held > 0 && (f.held -= TICK) <= EPS) f.held = 0;
  if (f.hush > 0) f.hush -= TICK;
  if (f.rootEcho > 0) f.rootEcho -= TICK;
  if (f.wetLeft > 0 && (f.wetLeft -= TICK) <= EPS) { f.wetLeft = 0; f.soak = 0; }
  if (f.markLeft > 0 && (f.markLeft -= TICK) <= EPS) { f.markLeft = 0; f.markPct = 0; }
  if (f.hot > 0 && (f.hot -= TICK) <= EPS) f.hot = 0;
  if (f.pushFree > 0 && (f.pushFree -= TICK) <= EPS) f.pushFree = 0;
}

export function speedOf(f: Foe): number {
  if (f.rootLeft > 0 || f.held > 0) return 0;
  if (f.leap > 0) return LEAP.dist / LEAP.time;
  const floor = f.boss ? COMBAT.bossSlowFloor : COMBAT.creepSlowFloor;
  return f.speed * Math.max(floor, 1 - f.slowPct) * (f.rage && f.hp < f.maxHp * 0.5 ? 1 + f.rage : 1) * (f.type === 'foe_rusher' && f.hp < f.maxHp * RUSH.below ? 1 + RUSH.speed : 1) * (1 + f.urge) * (1 + f.gale) * f.roll;
}

/** Damage over time: of each kind only the strongest effect on a foe counts, whoever put it there. */
export function dotStep(b: Battle): void {
  for (const f of b.foes) {
    if (!f.alive || !f.dots.length) continue;
    for (const kind of DOT_KINDS) {
      let best = null as Foe['dots'][number] | null;
      for (const d of f.dots) if (d.kind === kind && (!best || d.dps * d.stacks > best.dps * best.stacks)) best = d;
      if (!best || best.dps <= 0) continue;
      const amount = best.dps * best.stacks * TICK * (1 - b.armorOf(f) * COMBAT.dotArmorShare);
      f.dotShown += amount;
      b.hurt(f, amount, { key: best.key, towerId: best.towerId, form: '', primary: false, via: kind });
      if (!f.alive) break;
    }
    if (f.dotShown >= 1 && b.tick % 15 === 0) { b.emit({ type: 'dot', x: f.x, y: f.y, foeId: f.id, amount: f.dotShown }); f.dotShown = 0; }
    for (const d of f.dots) d.left -= TICK;
    f.dots = f.dots.filter((d) => d.left > EPS);
  }
}
