import { FLOOD, PAD, TICK, VENT, WIND } from '../data/rules';
import type { Wind } from '../data/types';
import type { Battle } from './battle';
import { bossThroughGate } from './bosses';
import { aloft, type Foe } from './foe';

const EPS = 1e-9;

/** A crack in the ground that blows up on a clock everybody can see. */
export interface Vent { x: number; y: number; left: number }

export const WINDS: readonly Wind[] = ['e', 's', 'w', 'n'];
export const WIND_DIR: Record<Wind, readonly [number, number]> = { e: [1, 0], s: [0, 1], w: [-1, 0], n: [0, -1] };

/** What the wind does to somebody walking this way: help, hinder, or nothing when it blows from the side. */
export function gust(wind: Wind | null, tx: number, ty: number): number {
  if (!wind) return 0;
  const [x, y] = WIND_DIR[wind], along = tx * x + ty * y;
  return along >= WIND.along ? WIND.push : along <= -WIND.along ? -WIND.push : 0;
}

/** The vents of a map, going off one after another so there is always one to watch. */
export const ventsOf = (b: Battle): Vent[] => (b.map.vents ?? []).map(([x, y], i, all) => ({ x, y, left: VENT.every * (1 - i / all.length) }));

/** The clock only runs while a wave is on, so waiting in peace never costs a crab its beat. */
export function ventStep(b: Battle): void {
  if (b.phase !== 'wave') return;
  for (const v of b.vents) {
    const was = v.left;
    v.left -= TICK;
    if (was > VENT.warn + EPS && v.left <= VENT.warn + EPS) b.emit({ type: 'vent', stage: 'warn', x: v.x, y: v.y });
    if (v.left > EPS) continue;
    v.left = VENT.every;
    b.emit({ type: 'vent', stage: 'on', x: v.x, y: v.y });
    for (const f of [...b.foes]) if (f.alive && !aloft(f) && f.leap <= 0 && Math.hypot(f.x - v.x, f.y - v.y) <= VENT.radius) b.hurt(f, VENT.damage * (1 - b.armorOf(f)), { key: 'vent', towerId: 0, form: 'vent', primary: false, via: 'fire', area: true });
    for (const t of b.towers) if (Math.hypot(t.x - v.x, t.y - v.y) <= VENT.radius) b.jam(t, 1, VENT.stun, 'vent');
  }
}

/** How much slower a crab standing in the mud attacks while the water is up. */
export const bogged = (b: Battle, x: number, y: number): number => (b.flood && inMud(b, x, y) ? FLOOD.slow : 0);
export const inMud = (b: Battle, x: number, y: number): boolean => !!b.map.tide?.mud.some(([mx, my, r]) => Math.hypot(x - mx, y - my) <= r);
/** The high ground a crab would stand on at this point, if any. */
export const padNear = (b: Battle, x: number, y: number): readonly [number, number] | undefined => b.map.pads?.find(([px, py]) => Math.hypot(x - px, y - py) <= PAD.snap);
/** How much farther a crab sees from where it stands. */
export const heightOf = (b: Battle, x: number, y: number): number => (b.map.pads?.some(([px, py]) => px === x && py === y) ? PAD.range : 0);

/** Whether this step took a foe through a gate, with everything that clings to it. */
export function gateStep(b: Battle, f: Foe): void {
  if (f.fly) return;
  for (const j of b.track(f).jumps) if (f.prevDist < j.at && f.dist >= j.at) {
    b.emit({ type: 'gate', foeId: f.id, x: j.from[0], y: j.from[1], tx: j.to[0], ty: j.to[1] });
    bossThroughGate(b, f, j.to[0], j.to[1]);
  }
}
