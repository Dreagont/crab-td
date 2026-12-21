import { COMBAT, CONTROL, TICK } from '../data/rules';
import type { UnitId } from '../data/types';
import type { Battle } from './battle';
import { react } from './combo';
import { aloft, type Foe } from './foe';
import { addDot, spares } from './status';

const EPS = 1e-9;

/** A patch of ground that works on every foe standing in it for as long as it lasts. With `linger` its burn follows them out for that long.
 * A hole also drags ordinary foes to its middle, `along` each road, and keeps them there. */
export interface Zone { id: number; towerId: number; unit: UnitId; key: string; kind: 'fire' | 'thorn' | 'hole'; x: number; y: number; r: number; dps: number; left: number; dur: number; linger?: number; along?: readonly number[] }

const DRAG = 90;
/** Whoever has just been pushed cannot be dragged; whoever was dragged cannot be pushed for a while after. */
function drag(b: Battle, f: Foe, z: Zone): void {
  const middle = z.along![f.route]!;
  if (f.boss || spares(f, 'push') || middle < 0 || (f.pushFree > 0 && f.holeId !== z.id)) return;
  f.holeId = z.id; f.pushFree = CONTROL.pushFree;
  if (f.dist < middle - 4) return;
  f.held = TICK * 2.5; f.heldBy = -z.id;
  if (f.dist > middle) { f.dist = Math.max(middle, f.dist - DRAG * f.grip * TICK); b.settle(f); }
}

/** Patches laid by the same kind of crab never add up on one foe: only the strongest under its feet counts. */
export function zoneStep(b: Battle): void {
  if (!b.zones.length) return;
  for (const f of b.foes) {
    if (!f.alive || aloft(f)) continue;
    const best = new Map<UnitId, Zone>();
    for (const z of b.zones) {
      if ((f.x - z.x) ** 2 + (f.y - z.y) ** 2 > z.r * z.r) continue;
      const o = best.get(z.unit);
      if (!o || z.dps > o.dps) best.set(z.unit, z);
    }
    for (const z of best.values()) {
      if (z.kind === 'hole') drag(b, f, z);
      if (z.kind === 'fire') {
        if (spares(f, 'fire')) continue;
        f.hot = Math.max(f.hot, 0.2);
        react(b, f, z);
        if (!f.alive) break;
        if (z.linger) { addDot(f, 'fire', z, z.unit, z.dps, z.linger); continue; }
      }
      const amount = z.dps * TICK * (1 - b.armorOf(f) * COMBAT.dotArmorShare);
      f.dotShown += amount;
      b.hurt(f, amount, { key: z.key, towerId: z.towerId, form: '', primary: false, via: z.kind === 'fire' ? 'fire' : 'zone', area: true });
      if (!f.alive) break;
    }
  }
  for (const z of b.zones) z.left -= TICK;
  b.zones = b.zones.filter((z) => z.left > EPS);
}
