import { COMBO_IDS, type ComboId } from './combos';
import { UNIT_IDS, type LevelStats, type UnitId } from './types';
import { statsOf } from './units';

/** What a crab can bring to a combo in any of its forms, stars included. */
type Part = 'wet' | 'spark' | 'cold' | 'freeze' | 'heavy' | 'burn' | 'acid' | 'trap' | 'root' | 'mark' | 'pen';
const PAIRS: Record<ComboId, readonly [Part, Part]> = {
  shock: ['wet', 'spark'], deepfreeze: ['wet', 'cold'], shatter: ['freeze', 'heavy'], steam: ['burn', 'wet'],
  gas: ['burn', 'acid'], spread: ['acid', 'spark'], snare: ['root', 'trap'], weak: ['mark', 'pen'],
};
/** Parts that only a star skill adds, so no stat row shows them. */
const BY_SKILL: Partial<Record<UnitId, readonly Part[]>> = { crab_frost: ['freeze'], crab_artillery: ['burn'], crab_bubble: ['wet'], crab_beacon: ['freeze'] };

function partsIn(s: LevelStats): Part[] {
  const has: [Part, unknown][] = [
    ['wet', s.wet], ['spark', s.kind === 'chain'], ['cold', s.cold], ['freeze', s.stasis], ['heavy', s.heavy || s.kind === 'shell' || s.kind === 'trap'], ['burn', s.burn || s.kind === 'pool'],
    ['acid', s.dot], ['trap', s.kind === 'trap'], ['root', s.root || s.bubble], ['mark', s.mark], ['pen', s.pen],
  ];
  return has.filter(([, on]) => on).map(([p]) => p);
}
export function partsOf(u: UnitId): Set<Part> {
  return new Set([...partsIn(statsOf(u, 0, null, 5)), ...partsIn(statsOf(u, 5, 'a', 5)), ...partsIn(statsOf(u, 5, 'b', 5)), ...(BY_SKILL[u] ?? [])]);
}

/** Every combo this crab can take part in, with the crabs that bring the other half. */
export function partnersOf(u: UnitId): { combo: ComboId; units: UnitId[] }[] {
  const mine = partsOf(u);
  return COMBO_IDS.map((combo) => {
    const [a, b] = PAIRS[combo], units = new Set<UnitId>();
    for (const [x, y] of [[a, b], [b, a]] as const) if (mine.has(x)) for (const o of UNIT_IDS) if (o !== u && partsOf(o).has(y)) units.add(o);
    return { combo, units: [...units] };
  }).filter((r) => r.units.length > 0);
}
