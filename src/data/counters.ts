import { BOSSES, ENEMIES, isBossId } from './enemies';
import { COMBAT, FROSTLING, GHOST } from './rules';
import { GROUND_KINDS, type AttackKind, type Branch, type FoeId, type LevelStats, type UnitId } from './types';
import { UNITS, isSupport, statsOf } from './units';

/** Attacks that strike a whole patch or line rather than the one they are aimed at. */
const BROAD: readonly AttackKind[] = ['cone', 'nova', 'sweep', 'boomerang', 'dash', 'tide', 'breath', 'whirl', 'trap', 'pool'];
export const broad = (s: LevelStats): boolean => !!s.radius || BROAD.includes(s.kind) || (s.kind === 'pierce' && s.maxTargets > 1);

/**
 * How much of an attack a foe of this kind really feels, armor aside. 1 is an ordinary foe, 0 one it cannot touch.
 * `hit` is for blows, `dot` for acid, fire and burning ground.
 */
export function felt(s: LevelStats, id: FoeId): { hit: number; dot: number } {
  if (s.kind === 'none') return { hit: 0, dot: 0 };
  const d = isBossId(id) ? BOSSES[id] : ENEMIES[id];
  if (d.fly && GROUND_KINDS.includes(s.kind)) return { hit: 0, dot: 0 };
  switch (id) {
    case 'foe_sponge': return broad(s) ? { hit: ENEMIES.foe_sponge.soft!, dot: s.kind === 'pool' ? ENEMIES.foe_sponge.soft! : 1 } : { hit: 1, dot: 1 };
    case 'foe_ghost': return { hit: (GHOST.solid + GHOST.faint * GHOST.share) / (GHOST.solid + GHOST.faint), dot: 1 };
    case 'foe_frostling': return { hit: 1, dot: s.burn || s.kind === 'pool' ? 1 + FROSTLING.fire : 1 };
    case 'foe_magma': return { hit: s.kind === 'pool' ? 0 : 1, dot: 0 };
    // Sees it late: only once it is next to somebody.
    case 'foe_burrower': return broad(s) || s.reveal ? { hit: 1, dot: 1 } : { hit: 0.55, dot: 0.55 };
    default: return { hit: 1, dot: 1 };
  }
}

const strong = (s: LevelStats) => s.damage / s.period, armorless = (s: LevelStats) => !!(s.pen || s.armorBreak || s.dot);
const stops = (s: LevelStats) => !!(s.slow || s.root || s.push || s.bubble || s.minion || s.stasis), quick = (s: LevelStats) => s.period <= 0.75 || (s.volley ?? 1) >= 3 || (s.arms ?? 1) >= 2 || s.kind === 'beam' || s.kind === 'breath' || !!s.dot || s.kind === 'pool' || !!s.burn;
const far = (s: LevelStats) => s.range >= 150 || !!s.everywhere, hits = (s: LevelStats) => s.kind !== 'none' && strong(s) > 0, single = (s: LevelStats) => hits(s) && !broad(s);
/** What it takes to deal with each foe well. Anything not listed falls to plain damage. */
const WANT: Partial<Record<FoeId, (s: LevelStats) => boolean>> = {
  foe_swarm: broad, foe_runner: stops, foe_shellback: armorless, foe_regenerator: (s) => !!(s.dot || s.burn) || s.kind === 'pool', foe_warder: armorless, foe_elite: (s) => single(s) && strong(s) >= 40,
  foe_glider: (s) => hits(s) && !GROUND_KINDS.includes(s.kind),
  foe_burrower: (s) => broad(s) || !!s.reveal,
  foe_shielder: quick,
  foe_inker: (s) => (hits(s) && far(s)) || !!s.aura?.steady || !!s.aura?.calm || !!s.quell,
  foe_sponge: single, foe_thief: stops, foe_leaper: (s) => hits(s) && far(s),
  foe_ghost: (s) => !!(s.dot || s.burn) || s.kind === 'pool',
  foe_totem: (s) => !!(s.mark || s.execute) || (single(s) && far(s)),
  foe_frostling: (s) => !!s.burn || s.kind === 'pool' || (hits(s) && strong(s) >= 40),
  foe_magma: (s) => !!(s.wet || s.cold) || (hits(s) && far(s)),
  foe_hive: (s) => broad(s) || (single(s) && strong(s) >= 40), foe_phalanx: (s) => broad(s) || !!s.push, foe_twin: broad, foe_roller: stops,
  foe_necro: (s) => single(s) && far(s), foe_anchor: (s) => armorless(s) || !!s.slow, foe_parasite: (s) => hits(s) && s.range >= 140,
  foe_rusher: (s) => !!(s.execute || s.slow || s.heavy) || strong(s) >= 40, foe_colossus: (s) => armorless(s) || !!(s.bubble || s.execute),
};

export interface Answer { unit: UnitId; /** The branch it takes, if the plain form does not do. */ branch: Branch | null }
const forms = (u: UnitId, star: number, top: number): [LevelStats, Branch | null][] => [
  [statsOf(u, Math.min(2, top), null, star), null], ...(top >= 3 ? (['a', 'b'] as const).map((b): [LevelStats, Branch] => [statsOf(u, Math.min(5, top), b, star), b]) : []),
];
/** Which of these crabs deal with a foe well, plain forms first. `top` is the highest level they may reach. */
export function answersTo(id: FoeId, squad: readonly UnitId[], top = 5, stars: Partial<Record<UnitId, number>> = {}): Answer[] {
  const want = WANT[id] ?? hits, out: Answer[] = [];
  for (const unit of squad) {
    const f = forms(unit, stars[unit] ?? 1, top).filter(([s]) => { const e = felt(s, id); return want(s) && (isSupport(unit) || Math.max(e.hit, e.dot) > 0.3); });
    if (f.length) out.push({ unit, branch: f.some(([, b]) => !b) || f.length === 2 ? null : f[0]![1] });
  }
  return out.sort((x, y) => Number(!!x.branch) - Number(!!y.branch));
}
export const answerName = (a: Answer): string => (a.branch ? `${UNITS[a.unit].name} (${UNITS[a.unit].branches[a.branch].name})` : UNITS[a.unit].name);

/** Share of its nominal strength a crab keeps against a foe, armor included. For checks and for the bot. */
export function kept(s: LevelStats, id: FoeId): number {
  const d = isBossId(id) ? BOSSES[id] : ENEMIES[id], e = felt(s, id), over = (x: { dps: number; dur: number } | undefined) => (x ? x.dps * Math.min(1, x.dur / s.period) : 0);
  const burn = s.kind === 'pool' ? strong(s) : over(s.dot) + over(s.burn), blow = s.kind === 'pool' ? 0 : strong(s), all = burn + blow;
  if (!all) return 0;
  const armor = Math.max(0, Math.min(COMBAT.armorCap, d.armor) - (s.pen ?? 0) - (s.armorBreak?.pts ?? 0));
  return (blow * e.hit * (1 - armor) + burn * e.dot * (1 - armor * COMBAT.dotArmorShare)) / all;
}
