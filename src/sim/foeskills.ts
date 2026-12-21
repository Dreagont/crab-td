import { BOSSES } from '../data/enemies';
import { MEDIC, REGEN, TICK, WARDER } from '../data/rules';
import type { Battle } from './battle';
import type { Foe } from './foe';
import { fade } from './status';

const EPS = 1e-9;

/** Living creeps near `f`, never itself and never a boss. */
export const companions = (b: Battle, f: Foe, r: number): Foe[] => b.foes.filter((o) => o !== f && o.alive && !o.boss && b.gap(f, o) <= r);

/** Everything foes do by themselves in one tick: effects running out, healing, shields, boss phases. */
export function foeStep(b: Battle): void {
  for (const f of b.foes) {
    f.age += TICK;
    f.sinceHit += TICK;
    fade(f);
    if (f.mend && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * f.mend * TICK);
    if (f.type === 'foe_regenerator' && f.sinceHit >= REGEN.delay && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * REGEN.pct * TICK);
    else if (f.type === 'foe_medic') {
      f.skillT += TICK;
      if (f.skillT >= MEDIC.every - EPS) {
        f.skillT -= MEDIC.every;
        const hurt = companions(b, f, MEDIC.radius).filter((o) => o.hp < o.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp || x.id - y.id).slice(0, MEDIC.max);
        for (const o of hurt) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * MEDIC.pct);
        if (hurt.length) b.emit({ type: 'heal', x: f.x, y: f.y, radius: MEDIC.radius });
      }
    } else if (f.type === 'foe_warder') {
      f.skillT += TICK;
      if (f.warn === 0 && f.skillT >= WARDER.every - EPS) { f.warn = 1; b.emit({ type: 'warder', x: f.x, y: f.y, stage: 'warn' }); }
      if (f.warn === 1 && f.skillT >= WARDER.every + WARDER.warn - EPS) {
        f.warn = 0; f.skillT = 0;
        for (const o of companions(b, f, WARDER.radius).sort((x, y) => b.gap(f, x) - b.gap(f, y) || x.id - y.id).slice(0, WARDER.max)) { o.buffPts = WARDER.armor; o.buffLeft = WARDER.dur; }
        b.emit({ type: 'warder', x: f.x, y: f.y, stage: 'on' });
      }
    }
  }
  for (const w of b.wards) w.left -= TICK;
  if (b.wards.length) b.wards = b.wards.filter((w) => w.left > EPS);
  bossStep(b);
}

function bossStep(b: Battle): void {
  const s = b.boss;
  if (!s) return;
  const f = b.foe(s.foeId);
  if (!f || !f.alive) return;
  const def = BOSSES[s.type as keyof typeof BOSSES];
  s.addsLeft = s.addsLeft.filter((a) => {
    if (a.at > b.time + EPS) return true;
    let t = b.time;
    for (const g of def.adds[a.i]!.groups) t = b.queueGroup(g, t, f.wave) + 0.8;
    return false;
  });
  // One warning at a time, so two thresholds crossed by one hit still read clearly.
  const c = s.casts[0];
  if (!c) return;
  if (c.stage === 'warn') { c.x = f.x; c.y = f.y; }
  c.left -= TICK;
  if (c.left > EPS) return;
  if (c.stage === 'active') { s.casts.shift(); if (s.casts[0]) b.emit({ type: 'boss_warn', phase: s.casts[0].phase, x: f.x, y: f.y }); return; }
  const p = c.phase;
  if (p.kind === 'armor') { f.buffPts = p.amount; f.buffLeft = p.dur; }
  else if (p.kind === 'summon' && p.group && b.config.bossAdds) b.queueGroup(p.group, b.time, f.wave);
  else if (p.kind === 'jam') {
    const hit = b.towers.map((t) => ({ t, d: Math.hypot(t.x - f.x, t.y - f.y) })).filter((o) => o.d <= p.radius!).sort((x, y) => x.d - y.d || x.t.id - y.t.id).slice(0, p.maxTargets);
    for (const { t } of hit) b.jam(t, p.amount, p.dur);
  } else if (p.kind === 'ward') b.wards.push({ x: c.x, y: c.y, r: p.radius!, left: p.dur, amount: p.amount });
  else if (p.kind === 'enrage') { f.armor = 0; f.speed *= 1 + p.amount; }
  b.emit({ type: 'boss_phase', phase: p, x: c.x, y: c.y });
  c.stage = 'active';
  c.left = Math.max(p.dur, 0.2);
}

export function bossThresholds(b: Battle, f: Foe): void {
  const s = b.boss;
  if (!s || s.foeId !== f.id) return;
  BOSSES[s.type as keyof typeof BOSSES].phases.forEach((phase, i) => {
    if (s.fired[i] || f.hp > f.maxHp * phase.at + EPS) return;
    s.fired[i] = true;
    s.casts.push({ phase, stage: 'warn', left: phase.telegraph, x: f.x, y: f.y });
    if (s.casts.length === 1) b.emit({ type: 'boss_warn', phase, x: f.x, y: f.y });
  });
}
