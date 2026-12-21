import { BOSSES, ENEMIES, isBossId } from '../data/enemies';
import { MOD } from '../data/mods';
import type { ComboId } from '../data/combos';
import type { FoeId, UnitId, WaveMod } from '../data/types';

export type DotKind = 'acid' | 'fire' | 'thorn' | 'crush';
export const DOT_KINDS: readonly DotKind[] = ['acid', 'fire', 'thorn', 'crush'];
export interface Bubble { towerId: number; left: number; pct: number; cap: number; bossPct: number; bossCap: number }
export interface Dot { towerId: number; unit: UnitId; kind: DotKind; dps: number; left: number; key: string; stacks: number }

export interface Foe {
  id: number; type: FoeId; boss: boolean; route: number;
  dist: number; prevDist: number; x: number; y: number; tx: number; ty: number; facing: 1 | -1;
  hp: number; maxHp: number; armor: number; speed: number; leak: number; wave: number; lane: number; child: boolean; big: boolean;
  slowPct: number; slowLeft: number; breakPts: number; breakLeft: number; buffPts: number; buffLeft: number;
  /** Seconds left standing still. A frozen foe is also rooted; `freezeLeft` is the frozen part. */
  rootLeft: number; freezeLeft: number;
  /** Seconds left being stopped by a small crab, and which one; the pit it is stuck in; seconds during which it cannot disturb crabs. */
  held: number; heldBy: number; holeId: number; hush: number;
  /** A root inside this window lasts half as long. */
  rootEcho: number;
  /** Seconds before this foe can be pushed or pulled again. */
  pushFree: number;
  /** Direct hits this foe still shrugs off completely. */
  plates: number;
  /** Multiplier on every slow, root and push it receives. */
  grip: number;
  /** Extra speed below half health, and share of health healed per second. */
  rage: number; mend: number;
  /** Seconds left being wet, and the extra damage a five-star spitter's water adds meanwhile. */
  wetLeft: number; soak: number;
  /** Above zero while the ground under it burns. */
  hot: number;
  /** Extra damage from every source, and the crab that put the mark there. */
  markPct: number; markLeft: number; markBy: number;
  bubble: Bubble | null;
  /** Battle time from which each combo can catch it again. */
  combos: Partial<Record<ComboId, number>>;
  fly: boolean;
  /** Frost hits taken since the last freeze, and the tower that froze it. */
  chill: number; frozenBy: number;
  dots: Dot[]; sinceHit: number; skillT: number; warn: number; alive: boolean; age: number; dotShown: number;
}

export function makeFoe(id: number, type: FoeId, at: { route: number; dist: number; x: number; y: number; tx: number; ty: number }, hp: number, wave: number, lane: number, child: boolean, mods: readonly WaveMod[], big: boolean): Foe {
  const boss = isBossId(type), def = boss ? BOSSES[type] : ENEMIES[type], has = (m: WaveMod) => !boss && mods.includes(m);
  return {
    id, type, boss, route: at.route, dist: at.dist, prevDist: at.dist, x: at.x, y: at.y, tx: at.tx, ty: at.ty, facing: at.tx < -0.2 ? -1 : 1,
    hp, maxHp: hp, armor: def.armor + (has('stone') ? MOD.stone : 0), speed: def.speed, leak: def.leak, wave, lane, child, big,
    slowPct: 0, slowLeft: 0, breakPts: 0, breakLeft: 0, buffPts: 0, buffLeft: 0,
    rootLeft: 0, freezeLeft: 0, held: 0, heldBy: 0, holeId: 0, hush: 0, rootEcho: 0, pushFree: 0, plates: has('shell') ? MOD.shell : 0,
    grip: has('slick') ? MOD.slick : 1, rage: has('rage') ? MOD.rage.speed : 0, mend: has('regen') ? MOD.regen : 0, chill: 0, frozenBy: 0,
    wetLeft: 0, soak: 0, hot: 0, markPct: 0, markLeft: 0, markBy: 0, bubble: null, combos: {}, fly: !!def.fly,
    dots: [], sinceHit: 99, skillT: 0, warn: 0, alive: true, age: 0, dotShown: 0,
  };
}
