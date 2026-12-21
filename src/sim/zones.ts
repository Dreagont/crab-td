import { COMBAT, TICK } from '../data/rules';
import type { UnitId } from '../data/types';
import type { Battle } from './battle';
import { react } from './combo';
import { addDot } from './status';

const EPS = 1e-9;

/** A patch of ground that works on every foe standing in it for as long as it lasts. With `linger` its burn follows them out for that long. */
export interface Zone { id: number; towerId: number; unit: UnitId; key: string; kind: 'fire' | 'thorn'; x: number; y: number; r: number; dps: number; left: number; dur: number; linger?: number }

/** Patches laid by the same kind of crab never add up on one foe: only the strongest under its feet counts. */
export function zoneStep(b: Battle): void {
  if (!b.zones.length) return;
  for (const f of b.foes) {
    if (!f.alive || f.fly) continue;
    const best = new Map<UnitId, Zone>();
    for (const z of b.zones) {
      if ((f.x - z.x) ** 2 + (f.y - z.y) ** 2 > z.r * z.r) continue;
      const o = best.get(z.unit);
      if (!o || z.dps > o.dps) best.set(z.unit, z);
    }
    for (const z of best.values()) {
      if (z.kind === 'fire') {
        f.hot = Math.max(f.hot, 0.2);
        react(b, f, z);
        if (!f.alive) break;
        if (z.linger) { addDot(f, 'fire', z, z.unit, z.dps, z.linger); continue; }
      }
      const amount = z.dps * TICK * (1 - b.armorOf(f) * COMBAT.dotArmorShare);
      f.dotShown += amount;
      b.hurt(f, amount, { key: z.key, towerId: z.towerId, form: '', primary: false, via: 'zone' });
      if (!f.alive) break;
    }
  }
  for (const z of b.zones) z.left -= TICK;
  b.zones = b.zones.filter((z) => z.left > EPS);
}
