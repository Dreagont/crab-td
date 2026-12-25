import { CRABS, U, ticks, type CrabId } from './data';
import type { Crab, Foe, Match } from './sim';

/**
 * What each species does beyond walking up and hitting. Every crab has an entry; an empty one means its trick is
 * a rule of the match itself (shields, dodges, priorities), named here so nothing is missing by accident.
 */
export interface Passive {
  /** Runs every tick while the crab is on its feet. */
  tick?: (m: Match, c: Crab) => void;
  /** Replaces the plain blow. `c.blows` already counts this one. */
  strike?: (m: Match, c: Crab, f: Foe) => void;
  /** Where the trick lives when neither hook is used. */
  rule?: string;
}

const building = (f: Foe) => f.def.cls === 'tower' || f.def.cls === 'building';
const troop = (f: Foe) => f.def.cls === 'troop';
const near = (m: Match, f: Foe, reach: number, pick: (o: Foe) => boolean = () => true): Foe[] =>
  m.targets().filter((o) => o !== f && pick(o) && Math.abs(o.d - f.d) <= reach * U).sort((a, b) => Math.abs(a.d - f.d) - Math.abs(b.d - f.d) || a.id - b.id);
const plain = (m: Match, c: Crab, f: Foe, k = 1, pierce = 0): void => { m.hit(c, f, c.hit * k, { pierce }); };

export const PASSIVES: Record<CrabId, Passive> = {
  Red: { strike: (m, c, f) => { plain(m, c, f); if (c.blows % 3 === 0) m.hit(c, f, 12, { proc: true }); } },
  Blue: { rule: 'absorb: 35 sát thương của đòn đầu' },
  Sand: { strike: (m, c, f) => plain(m, c, f, 1, c.blows <= 2 ? 0.5 : 0) },
  Mud: { strike: (m, c, f) => { plain(m, c, f); if (troop(f)) f.slow = { share: 0.25, until: m.tick + ticks(2) }; m.emit({ type: 'fx', id: 'mud', x: f.x, y: f.y }); } },
  Tiny: { rule: 'dodgeAt: né một đòn đơn mỗi 8 giây' },
  Hermit: { rule: 'giảm 25% sát thương vật lý' },
  Coconut: { strike: (m, c, f) => { const fresh = building(f) && !c.seen.has(f.id); c.seen.add(f.id); plain(m, c, f, fresh ? 2 : 1); } },
  Bucket: { rule: 'guardAt: đỡ thay một phát đạn mỗi 7 giây' },
  Rock: { rule: 'miễn đẩy lùi, giảm 35% sát thương vùng' },
  Runner: { strike: (m, c, f) => { const dash = c.run >= ticks(2); c.run = 0; plain(m, c, f, dash ? 2 : 1); if (dash) m.emit({ type: 'fx', id: 'dash', x: f.x, y: f.y }); } },
  Bomb: { rule: 'tự nổ, xem Match.fuse' },
  Medic: { rule: 'hồi máu, xem Match.tend' },
  Knight: {
    tick: (m, c) => {
      if (c.met || !m.targets().some((f) => f.def.cls === 'tower' && Math.abs(f.d - c.d) <= 20 * U)) return;
      c.met = true; c.tauntUntil = m.tick + ticks(4);
      m.emit({ type: 'cast', crab: c, name: 'taunt' });
    },
  },
  Pirate: { strike: (m, c, f) => plain(m, c, f, 1, c.blows % 4 === 0 ? 1 : 0) },
  Ninja: { strike: (m, c, f) => plain(m, c, f, c.blows === 1 ? 2 : 1) },
  Thunder: {
    strike: (m, c, f) => {
      const chain = [f];
      while (chain.length < 3) { const next = near(m, chain.at(-1)!, 8, (o) => !chain.includes(o))[0]; if (!next) break; chain.push(next); }
      m.emit({ type: 'chain', points: [[c.x, c.y - 30], ...chain.map((o): [number, number] => [o.x, o.y - 14])], to: chain.map((o) => o.id), from: c.id });
      chain.forEach((o, i) => m.hit(c, o, c.hit * [1, 0.7, 0.5][i]! * (i === 0 && m.combo('conduct', o.chillUntil > m.tick, o) ? 1.2 : 1)));
    },
  },
  Magma: { strike: (m, c, f) => { plain(m, c, f); if (building(f)) m.burn(f, 16, 4, 'Magma'); } },
  Frost: {
    strike: (m, c, f) => {
      plain(m, c, f);
      if (c.blows % 3) return;
      if (troop(f)) { f.frozenUntil = m.tick + ticks(1.5); f.chillUntil = f.frozenUntil; } else { f.chillUntil = m.tick + ticks(3); f.chill = f.def.cls === 'boss' ? 0.1 : 0.25; }
      m.emit({ type: 'fx', id: 'frost', x: f.x, y: f.y });
    },
  },
  Toxic: { strike: (m, c, f) => { plain(m, c, f); f.poison = { dps: 9, until: m.tick + ticks(4), by: 'Toxic' }; } },
  Samurai: {
    strike: (m, c, f) => {
      const ahead = m.targets().filter((o) => o !== f && troop(o) && o.d - c.d >= 0 && o.d - o.def.r * U - c.d <= 6 * U).sort((a, b) => a.d - b.d || a.id - b.id).slice(0, 2);
      for (const o of [f, ...ahead]) plain(m, c, o, troop(o) && o.hp < o.max * 0.4 ? 1.35 : 1);
      m.emit({ type: 'fx', id: 'slash', x: f.x, y: f.y });
    },
  },
  Dragon: {
    strike: (m, c, f) => {
      const reach = m.reach(c.def.range) * U, more = m.targets().filter((o) => o !== f && o.d - o.def.r * U - c.d <= reach && o.d >= c.d).sort((a, b) => a.d - b.d || a.id - b.id).slice(0, 3);
      for (const o of [f, ...more]) { plain(m, c, o); m.burn(o, 12, 3, 'Dragon'); }
      m.emit({ type: 'fx', id: 'flame', x: f.x, y: f.y, from: c });
    },
  },
  Phoenix: { rule: 'reviveAt: sống lại một lần, xem Match.fall' },
  Mecha: { strike: (m, c, f) => plain(m, c, f, building(f) ? 1.8 : 1) },
  Angel: {
    tick: (m, c) => {
      if (m.tick < c.castAt) return;
      const pals = m.active().filter((o) => o !== c && Math.abs(o.d - c.d) <= 16 * U).sort((a, b) => Math.abs(a.d - c.d) - Math.abs(b.d - c.d) || a.id - b.id).slice(0, 3);
      if (!pals.length || !m.engaged()) return;
      c.castAt = m.tick + ticks(7);
      for (const o of pals) m.cover(o, 'angel', 55, 4, 'Angel');
      m.emit({ type: 'cast', crab: c, name: 'dome' });
    },
  },
  Kraken: {
    tick: (m, c) => {
      if (m.tick < c.castAt) return;
      const held = m.targets().filter((f) => troop(f) && Math.abs(f.d - c.d) <= 10 * U).sort((a, b) => Math.abs(a.d - c.d) - Math.abs(b.d - c.d) || a.id - b.id).slice(0, 2);
      if (!held.length) return;
      c.castAt = m.tick + ticks(5);
      for (const f of held) { f.rootUntil = m.tick + ticks(1); m.emit({ type: 'fx', id: 'tentacle', x: f.x, y: f.y }); }
      m.mend(c, c, c.max * 0.03);
    },
  },
  Galaxy: {
    strike: (m, c, f) => {
      plain(m, c, f);
      if (c.blows % 3) return;
      const pulled = near(m, f, 9, (o) => o.kind === 'soldier' || o.kind === 'guard').slice(0, 4);
      // Nobody is dragged past the gate they guard.
      for (const o of pulled) o.d = Math.min(m.gateFace(), f.d);
      for (const o of [f, ...near(m, f, 9)]) m.hit(c, o, 110, { proc: true });
      m.emit({ type: 'boom', x: f.x, y: f.y, r: 9 * U, by: 'galaxy' });
    },
  },
  AbyssalEmperor: { strike: (m, c, f) => { plain(m, c, f); if (c.blows % 4) return; for (let i = 0; i < 2; i++) m.hit(c, f, 85, { proc: true }); m.emit({ type: 'fx', id: 'shadow', x: f.x, y: f.y }); } },
  Leviathan: {
    tick: (m, c) => {
      if (c.met || c.hp >= c.max * 0.5) return;
      c.met = true;
      for (const o of m.active()) if (Math.abs(o.d - c.d) <= 12 * U) o.waveUntil = m.tick + ticks(5);
      m.emit({ type: 'cast', crab: c, name: 'wave' });
    },
  },
  Chronos: {
    tick: (m, c) => {
      if (m.tick < c.castAt) return;
      const slowed = m.targets().filter((f) => f.def.cls === 'tower' && Math.abs(f.d - c.d) <= 18 * U).sort((a, b) => Math.abs(a.d - c.d) - Math.abs(b.d - c.d) || a.id - b.id).slice(0, 3);
      if (!slowed.length) return;
      c.castAt = m.tick + ticks(10);
      for (const f of slowed) f.dragUntil = m.tick + ticks(4);
      m.emit({ type: 'cast', crab: c, name: 'time' });
    },
  },
  WorldCrusher: { strike: (m, c, f) => { m.hit(c, f, c.hit * (building(f) ? 2 : 1), c.blows % 3 === 0 ? { layers: 2, ward: 300 } : {}); if (c.blows % 3 === 0) m.emit({ type: 'boom', x: f.x, y: f.y, r: 34, by: 'quake' }); } },
};

/** Crabs that would rather break something than fight soldiers. */
export const SIEGE: ReadonlySet<CrabId> = new Set<CrabId>(['Coconut', 'Mecha', 'WorldCrusher', 'Bomb']);
export const isMelee = (id: CrabId): boolean => CRABS[id].range <= 8;
