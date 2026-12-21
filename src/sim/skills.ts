import { TICK } from '../data/rules';
import { SKILL } from '../data/stars';
import type { UnitId } from '../data/types';
import { WET } from '../data/combos';
import { formOf, statsOf } from '../data/units';
import { payload, type Payload } from './attacks';
import type { Battle, Blow, Tower } from './battle';
import { react } from './combo';
import type { Foe } from './foe';
import { addDot, freeze, mark, push, root, wet } from './status';
import { bounty, reached } from './support';

/** Star skills that change behaviour. Skills that only change a number are applied in data/stars.ts. */
export const unitOf = (form: string): UnitId => form.replace(/_(base|a|b)$/, '') as UnitId;

/** Called once per shot. True turns this swing into a full circle. */
export function beforeFire(b: Battle, t: Tower, range: number): boolean {
  if (t.unit === 'crab_urchin' && t.star >= 3) {
    const rage = SKILL.urchinRage;
    t.frenzy = Math.min(rage.max, Math.floor(b.within(t.x, t.y, range).length / rage.per) * rage.haste);
    if (t.star >= 5) spikes(b, t);
  }
  return t.unit === 'crab_brawler' && t.star >= 5 && t.shots % SKILL.brawlerSpin.every === 0;
}

/** Spikes left standing on the nearest stretch of road. */
function spikes(b: Battle, t: Tower): void {
  const at = b.paths.map((p) => p.nearest(t.x, t.y)).sort((x, y) => x.distance - y.distance)[0]!, s = b.statsOf(t), k = SKILL.urchinSpikes;
  if (at.distance > b.reach(t, s)) return;
  const old = b.zones.find((z) => z.towerId === t.id && z.kind === 'thorn'), dps = (s.damage * b.powerOf(t) * k.share) / (s.shared ? s.maxTargets : 1);
  if (old) { old.left = k.dur; old.dps = dps; } else b.addZone({ towerId: t.id, unit: t.unit, key: b.keyOf(t), kind: 'thorn', x: at.x, y: at.y, r: k.radius, dps, left: k.dur });
}

export function afterHit(b: Battle, f: Foe, p: Payload, unit: UnitId): void {
  if (p.star < 3) return;
  const t = b.tower(p.towerId);
  if (unit === 'crab_frost' && !f.boss) {
    f.chill++;
    if (f.chill >= SKILL.frostChill.hits) { f.chill = 0; freeze(b, f, SKILL.frostChill.freeze, p.towerId); }
  } else if (unit === 'crab_guard' && p.star >= 5 && t && t.shots % SKILL.guardShove.every === 0) push(b, f, SKILL.guardShove.push);
}

/** Runs right after a foe falls, whatever killed it. `t` is the crab credited with the kill, if it is still standing. */
export function onKill(b: Battle, f: Foe, blow: Blow, t: Tower | undefined): void {
  if (t && t.star >= 3 && blow.via === 'hit') {
    if (t.unit === 'crab_brawler') { t.haste = SKILL.brawlerRush.haste; t.hasteLeft = SKILL.brawlerRush.dur; }
    else if (t.unit === 'crab_eclipse') t.cooldown -= b.statsOf(t).period * SKILL.eclipseRefund;
  }
  if (t && t.unit === 'crab_hexer' && t.star >= 3 && blow.via === 'acid') {
    const s = b.statsOf(t), burst = SKILL.hexerBurst;
    b.emit({ type: 'splash', x: f.x, y: f.y, r: burst.radius, form: formOf(t.unit, t.branch) });
    if (s.dot) for (const o of b.near4(f.x, f.y, burst.radius, burst.max, f)) addDot(o, 'acid', { towerId: t.id, key: blow.key }, t.unit, s.dot.dps * burst.share, burst.dur);
  }
  const hunter = f.markLeft > 0 ? b.tower(f.markBy) : undefined;
  if (hunter && hunter.unit === 'crab_hunter' && hunter.star >= 3) {
    bounty(b, f.x, f.y);
    const next = hunter.star >= 5 ? b.near4(f.x, f.y, SKILL.hunterJump, 9, f).find((o) => o.markLeft <= 0) : undefined;
    if (next) { mark(next, f.markPct, b.statsOf(hunter).mark?.dur ?? 0, hunter.id); b.emit({ type: 'mark', foeId: next.id, x: next.x, y: next.y }); }
  }
  if (f.bubble) {
    const blower = b.tower(f.bubble.towerId), next = blower && blower.star >= 5 ? b.near4(f.x, f.y, SKILL.bubbleEcho, 9, f).find((o) => !o.bubble) : undefined;
    if (next) enclose(b, next, { ...f.bubble, dur: b.statsOf(blower!).bubble?.dur ?? 1 });
  }
  const icy = f.freezeLeft > 0 ? b.tower(f.frozenBy) : undefined;
  if (icy && icy.unit === 'crab_frost' && icy.star >= 5) {
    const p = payload(b, icy, statsOf(icy.unit, icy.level, icy.branch, icy.star)), shard = SKILL.frostShatter;
    b.emit({ type: 'splash', x: f.x, y: f.y, r: shard.radius, form: p.form });
    for (const o of b.near4(f.x, f.y, shard.radius, shard.max, f)) b.hurt(o, p.damage * shard.share * (1 - b.armorOf(o)), { key: p.key, towerId: icy.id, form: p.form, primary: false, via: 'hit' });
  }
}

/** Shuts a foe in a bubble: it stands still until the bubble bursts and takes a share of its health. */
export function enclose(b: Battle, f: Foe, s: { towerId: number; dur: number; pct: number; cap: number; bossPct: number; bossCap: number }): void {
  if (f.bubble || !f.alive) return;
  root(f, s.dur);
  f.bubble = { towerId: s.towerId, left: s.dur, pct: s.pct, cap: s.cap, bossPct: s.bossPct, bossCap: s.bossCap };
  b.emit({ type: 'bubble', foeId: f.id, x: f.x, y: f.y });
}
export function bubbleStep(b: Battle): void {
  for (const f of b.foes) {
    const u = f.bubble;
    if (!u || !f.alive || (u.left -= TICK) > 1e-9) continue;
    const t = b.tower(u.towerId), loss = f.boss ? Math.min(u.bossCap, f.maxHp * u.bossPct) : Math.min(u.cap, f.maxHp * u.pct), key = t ? b.keyOf(t) : 'crab_bubble_base';
    b.emit({ type: 'pop', x: f.x, y: f.y });
    b.hurt(f, loss, { key, towerId: u.towerId, form: loss ? 'crab_bubble_base' : '', primary: false, via: 'pop' });
    f.bubble = null;
    if (t && t.star >= 3) for (const o of b.near4(f.x, f.y, SKILL.bubbleWet, 99)) { wet(o, WET); react(b, o, { towerId: t.id, key }); }
  }
}

/** Water over a foe that is about to disturb the crabs: the attempt is off, and it stays quiet for a while. */
export function quell(b: Battle, f: Foe): void {
  f.hush = SKILL.leviathanHush;
  const s = b.boss, c = s?.foeId === f.id ? s.casts[0] : undefined;
  if (!c || c.stage !== 'warn' || c.phase.kind !== 'jam') return;
  s!.casts.shift();
  b.emit({ type: 'quell', foeId: f.id, x: f.x, y: f.y });
}

/** Skills on a clock. They only count time while a wave is on the field, so waiting never charges them. */
export function skillStep(b: Battle, t: Tower): void {
  if (t.star < 5 || b.phase !== 'wave') return;
  if (t.unit === 'crab_drummer') {
    t.skillT += TICK;
    if (t.skillT < SKILL.drummerRoll - 1e-9) return;
    t.skillT = 0;
    for (const o of reached(b, t.x, t.y, b.reach(t), t)) o.cooldown = Math.min(o.cooldown, 0);
    b.emit({ type: 'roll', towerId: t.id, x: t.x, y: t.y });
    return;
  }
  if (t.unit === 'crab_beacon') {
    t.skillT += TICK;
    const list = t.skillT < SKILL.beaconFlash.every - 1e-9 ? [] : b.foes.filter((f) => f.alive && !f.boss);
    if (!list.length) return;
    t.skillT = 0;
    b.emit({ type: 'flash', x: t.x, y: t.y });
    for (const f of list) freeze(b, f, SKILL.beaconFlash.freeze, t.id);
    return;
  }
  if (t.unit !== 'crab_eclipse') return;
  t.skillT += TICK;
  if (t.skillT < SKILL.eclipseSky.every - 1e-9 || !b.foes.some((f) => f.alive)) return;
  t.skillT = 0;
  const p = payload(b, t, b.statsOf(t), SKILL.eclipseSky.damage);
  b.emit({ type: 'sky', x: t.x, y: t.y });
  for (const f of [...b.foes]) if (f.alive) b.hurt(f, p.damage * (1 - b.armorOf(f)), { key: p.key, towerId: t.id, form: p.form, primary: false, via: 'hit' });
}
