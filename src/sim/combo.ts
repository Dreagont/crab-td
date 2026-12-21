import { COMBO, COMBO_COOLDOWN, type ComboId } from '../data/combos';
import type { Battle } from './battle';
import type { Payload } from './attacks';
import type { Foe } from './foe';
import { addDot, burning, douse, freeze, slow } from './status';

const EPS = 1e-9;

const ready = (b: Battle, f: Foe, id: ComboId): boolean => (f.combos[id] ?? 0) <= b.time + EPS;
function pop(b: Battle, f: Foe, id: ComboId): void {
  f.combos[id] = b.time + COMBO_COOLDOWN;
  b.stats.combos[id] = (b.stats.combos[id] ?? 0) + 1;
  b.emit({ type: 'combo', id, foeId: f.id, x: f.x, y: f.y });
}
const acid = (f: Foe) => f.dots.filter((d) => d.kind === 'acid').sort((x, y) => y.dps * y.stacks - x.dps * x.stacks)[0];

/** Asked once per lightning bolt, about its first target: do wet foes carry it further? */
export function conducts(b: Battle, f: Foe): boolean {
  if (f.wetLeft <= 0 || !ready(b, f, 'shock')) return false;
  pop(b, f, 'shock');
  return true;
}

/** Combos that change the blow itself: extra damage, extra armor ignored. */
export function onBlow(b: Battle, f: Foe, p: Payload, raw: number): { raw: number; pen: number } {
  const s = p.stats;
  let pen = 0;
  if (f.freezeLeft > 0 && (s.heavy || s.kind === 'shell' || s.kind === 'trap') && ready(b, f, 'shatter')) {
    pop(b, f, 'shatter');
    raw += Math.min(COMBO.shatter.cap, raw * COMBO.shatter.bonus);
    f.freezeLeft = 0; f.rootLeft = 0;
  }
  if (s.kind === 'trap' && f.rootLeft > 0 && ready(b, f, 'snare')) { pop(b, f, 'snare'); raw *= 1 + COMBO.snare.bonus; }
  if (s.pen && f.markLeft > 0 && ready(b, f, 'weak')) { pop(b, f, 'weak'); pen = COMBO.weak.pen; }
  return { raw, pen };
}

/** Combos that follow from what a foe is covered in. Call after any of these changed: wet, burning, acid, or a hit of cold or lightning. */
export function react(b: Battle, f: Foe, source: { towerId: number; key: string }, hit: { cold?: boolean; chain?: boolean } = {}): void {
  if (!f.alive) return;
  if (hit.cold && f.wetLeft > 0 && ready(b, f, 'deepfreeze')) {
    pop(b, f, 'deepfreeze');
    f.wetLeft = 0;
    freeze(b, f, COMBO.deepfreeze.dur, source.towerId);
  }
  if (hit.chain && f.dots.length) {
    const from = acid(f);
    if (from && ready(b, f, 'spread')) {
      const near = b.near4(f.x, f.y, COMBO.spread.radius, COMBO.spread.targets, f);
      if (near.length) {
        pop(b, f, 'spread');
        // Acid that was just passed on waits like any other combo, or one bolt would run through the whole crowd.
        for (const o of near) { addDot(o, 'acid', { towerId: from.towerId, key: from.key }, from.unit, from.dps, from.left); o.combos.spread = b.time + COMBO_COOLDOWN; }
      }
    }
  }
  if (!burning(f)) return;
  if (f.wetLeft > 0 && ready(b, f, 'steam')) {
    pop(b, f, 'steam');
    douse(f);
    for (const o of b.near4(f.x, f.y, COMBO.steam.radius, 99)) slow(o, COMBO.steam.slow, COMBO.steam.dur);
  } else if (acid(f) && ready(b, f, 'gas')) {
    pop(b, f, 'gas');
    for (const o of b.near4(f.x, f.y, COMBO.gas.radius, 99)) b.hurt(o, COMBO.gas.damage * (1 - b.armorOf(o)), { key: source.key, towerId: source.towerId, form: '', primary: false, via: 'combo' });
  }
}
