import { MEDIC, REGEN, TICK, WARDER } from '../data/rules';
import type { Battle } from './battle';
import { bossStep } from './bosses';
import { ventStep } from './lands';
import { fade } from './status';
import { afterlife, bonds, companions, trickStep } from './tricks';

const EPS = 1e-9;

/** Everything foes do by themselves in one tick: effects running out, healing, shields, boss phases. */
export function foeStep(b: Battle): void {
  afterlife(b);
  bonds(b);
  for (const f of [...b.foes]) {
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
    } else trickStep(b, f);
  }
  for (const w of b.wards) w.left -= TICK;
  if (b.wards.length) b.wards = b.wards.filter((w) => w.left > EPS);
  bossStep(b);
  ventStep(b);
}
