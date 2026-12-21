import { ENEMIES } from '../data/enemies';
import { ANCHOR, BURROW, CLING, COLOSSUS, COMBAT, EMBER, GHOST, HIVE, INK, JAM, LEAP, NECRO, PHALANX, ROLLER, THIEF, TICK, TOTEM, TWIN } from '../data/rules';
import type { EnemyId } from '../data/types';
import type { Battle, Tower } from './battle';
import type { Foe } from './foe';

const EPS = 1e-9;

/** A fallen foe that somebody still walking is about to bring back. Nobody comes back a second time. */
export interface Grave { type: EnemyId; by: number; twin: boolean; route: number; dist: number; x: number; y: number; hp: number; wave: number; left: number; full: number }
/** What a coal beetle leaves behind: glows for a moment, then chokes the crabs around it. */
export interface Ember { x: number; y: number; left: number }

/** Living ordinary foes near `f`, never itself, a boss or a piece of one. */
export const companions = (b: Battle, f: Foe, r: number): Foe[] => b.foes.filter((o) => o !== f && o.alive && !o.boss && !o.part && b.gap(f, o) <= r);
export const stuck = (f: Foe): boolean => f.rootLeft > 0 || f.held > 0;

/** Who lends what to whom right now. None of it adds up: two totems push no harder than one. */
export function bonds(b: Battle): void {
  for (const f of b.foes) { f.urge = 0; f.wall = 0; f.anchored = f.type === 'foe_anchor'; }
  for (const f of b.foes) {
    if (!f.alive) continue;
    if (f.type === 'foe_totem') for (const o of companions(b, f, TOTEM.radius)) o.urge = TOTEM.speed;
    else if (f.type === 'foe_anchor') for (const o of companions(b, f, ANCHOR.radius)) o.anchored = true;
    else if (f.type === 'foe_phalanx') f.wall = Math.min(PHALANX.max, companions(b, f, PHALANX.radius).filter((o) => o.type === 'foe_phalanx').length * PHALANX.each);
  }
}

/** The closest crab within `r` that can be disturbed at all right now. */
function victim(b: Battle, f: Foe, r: number): Tower | undefined {
  let best: Tower | undefined, bd = r + EPS;
  for (const t of b.towers) { const d = Math.hypot(t.x - f.x, t.y - f.y); if (d <= bd - (best ? EPS : 0) && t.jamFree <= 0 && t.jamLeft <= 0) { best = t; bd = d; } }
  return best;
}
const seen = (b: Battle, f: Foe): boolean => b.towers.some((t) => {
  const d = Math.hypot(t.x - f.x, t.y - f.y);
  if (d <= BURROW.near) return true;
  const s = b.statsOf(t);
  return !!s.reveal && !s.everywhere && d <= b.reach(t, s);
});

/** What one foe does by itself in a tick, apart from walking. */
export function trickStep(b: Battle, f: Foe): void {
  switch (f.type) {
    case 'foe_burrower':
      if (f.shown > 0) f.shown -= TICK;
      f.under = f.shown <= 0 && !seen(b, f);
      return;
    case 'foe_inker': {
      if (f.hush > 0) { f.warn = 0; f.skillT = Math.min(f.skillT + TICK, INK.every - JAM.warn - TICK); return; }
      f.skillT += TICK;
      if (f.warn === 0) {
        if (f.skillT < INK.every - JAM.warn - EPS) return;
        const t = victim(b, f, INK.radius);
        if (!t) { f.skillT = INK.every - JAM.warn - TICK; return; }
        f.warn = 1; f.aimAt = t.id; f.skillT = INK.every - JAM.warn;
        b.emit({ type: 'ink', stage: 'warn', x: f.x, y: f.y, tx: t.x, ty: t.y });
      } else if (f.skillT >= INK.every - EPS) {
        const t = b.tower(f.aimAt);
        f.warn = 0; f.skillT = 0;
        if (t && b.jam(t, INK.pct, INK.dur, 'ink')) b.emit({ type: 'ink', stage: 'on', x: f.x, y: f.y, tx: t.x, ty: t.y });
      }
      return;
    }
    case 'foe_leaper':
      if (f.leap > 0) { f.leap = Math.max(0, f.leap - TICK); if (f.leap <= EPS) f.leap = 0; return; }
      f.skillT = Math.min(LEAP.every, f.skillT + TICK);
      if (f.skillT < LEAP.every - EPS || stuck(f)) return;
      f.skillT = 0; f.leap = LEAP.time;
      b.emit({ type: 'leap', foeId: f.id, x: f.x, y: f.y });
      return;
    case 'foe_ghost': f.skillT = (f.skillT + TICK) % (GHOST.solid + GHOST.faint); f.faint = f.skillT >= GHOST.solid - EPS; return;
    case 'foe_hive':
      if (f.count >= HIVE.max || f.freezeLeft > 0) return;
      f.skillT += TICK;
      if (f.skillT < HIVE.every - EPS || b.foes.length >= COMBAT.aliveCap) return;
      f.skillT = 0; f.count++;
      b.spawn('foe_swarm', f.route, ENEMIES.foe_swarm.hp * b.config.stageHp, f.wave, Math.max(0, f.dist - 12), true, f.count);
      b.emit({ type: 'hatch', x: f.x, y: f.y });
      return;
    case 'foe_roller': f.roll = f.slowLeft > 0 || stuck(f) ? 1 : Math.min(ROLLER.max, f.roll + ROLLER.grow * TICK); return;
    case 'foe_parasite': {
      if (f.hush > 0 || stuck(f)) { f.warn = 0; f.skillT = 0; return; }
      if (f.warn === 0) {
        const t = victim(b, f, CLING.reach);
        if (!t || b.foes.some((o) => o !== f && o.type === 'foe_parasite' && o.warn === 1 && o.aimAt === t.id)) return;
        f.warn = 1; f.aimAt = t.id; f.skillT = 0;
        b.emit({ type: 'cling', stage: 'warn', x: f.x, y: f.y, tx: t.x, ty: t.y });
        return;
      }
      f.skillT += TICK;
      if (f.skillT < JAM.warn - EPS) return;
      const t = b.tower(f.aimAt);
      f.warn = 0;
      if (!t || t.jamFree > 0) return;
      b.jam(t, CLING.pct, CLING.dur, 'cling', CLING.dur);
      f.alive = false;
      b.emit({ type: 'cling', stage: 'on', x: f.x, y: f.y, tx: t.x, ty: t.y });
      return;
    }
    default:
  }
}

/** A colossus sheds a slab of armor for every quarter of its health, and walks faster without it. */
export function shed(b: Battle, f: Foe): void {
  const due = Math.min(3, Math.floor((1 - f.hp / f.maxHp) / COLOSSUS.every + EPS));
  while (f.count < due) {
    f.count++;
    f.armor = Math.max(0, f.armor - COLOSSUS.armor);
    f.speed += ENEMIES.foe_colossus.speed * COLOSSUS.speed;
    b.emit({ type: 'shed', foeId: f.id, x: f.x, y: f.y });
  }
}

/** Called for every foe that is killed, before it is swept off the field. Of one that is `gone` nothing is left to burst or to call back. */
export function onFall(b: Battle, f: Foe, gone: boolean): void {
  if (f.boss) return;
  if (f.type === 'foe_magma' && !gone && f.hush <= 0) { b.embers.push({ x: f.x, y: f.y, left: JAM.warn }); b.emit({ type: 'ember', stage: 'warn', x: f.x, y: f.y }); }
  if (f.type === 'foe_thief' && !f.reborn) b.reward(THIEF.reward, f.x, f.y);
  if (gone || f.child || f.reborn) return;
  const twin = f.twin ? b.foe(f.twin) : undefined;
  if (twin?.alive) { bury(b, f, twin, TWIN.after, TWIN.hp, true); return; }
  if (f.type === 'foe_necro') return;
  let caller: Foe | undefined;
  for (const o of b.foes) if (o.type === 'foe_necro' && o.alive && o.hush <= 0 && o.count < NECRO.max && b.gap(f, o) <= NECRO.radius && (!caller || b.gap(f, o) < b.gap(f, caller) - EPS)) caller = o;
  if (caller) { caller.count++; bury(b, f, caller, NECRO.after, NECRO.hp, false); }
}

function bury(b: Battle, f: Foe, by: Foe, left: number, share: number, twin: boolean): void {
  b.graves.push({ type: f.type as EnemyId, by: by.id, twin, route: f.route, dist: f.dist, x: f.x, y: f.y, hp: f.maxHp * share, wave: by.wave, left, full: left });
}

/** Graves open only if the one who called is still walking; embers go off on their own. */
export function afterlife(b: Battle): void {
  if (b.graves.length) {
    const due: Grave[] = [];
    b.graves = b.graves.filter((g) => {
      if (!b.foe(g.by)?.alive) return false;
      if ((g.left -= TICK) > EPS || b.foes.length >= COMBAT.aliveCap) return true;
      due.push(g);
      return false;
    });
    for (const g of due) {
      const f = b.spawn(g.type, g.route, g.hp, g.wave, g.dist, false, b.newId()), by = b.foe(g.by)!;
      f.reborn = true; f.plates = 0;
      if (g.twin) { f.twin = by.id; by.twin = f.id; }
      b.emit({ type: 'raise', x: g.x, y: g.y });
    }
  }
  if (!b.embers.length) return;
  for (const e of b.embers) {
    if ((e.left -= TICK) > EPS) continue;
    for (const t of b.towers) if (Math.hypot(t.x - e.x, t.y - e.y) <= EMBER.radius) b.jam(t, EMBER.pct, EMBER.dur, 'ember');
    b.emit({ type: 'ember', stage: 'on', x: e.x, y: e.y });
  }
  b.embers = b.embers.filter((e) => e.left > EPS);
}

/** Twins find each other as they walk in: each one takes the first of its wave and road that is still alone. */
export function pairUp(b: Battle, f: Foe): void {
  const other = b.foes.find((o) => o !== f && o.type === 'foe_twin' && o.alive && !o.twin && !o.reborn && o.wave === f.wave && o.route === f.route);
  if (other) { other.twin = f.id; f.twin = other.id; }
}
