import { ANCHOR, EMBER, HIVE, INK, JAM, LEAP, RUSH, TOTEM } from '../data/rules';
import type { Battle, Foe, Tower } from '../sim/battle';
import type { Fx } from './fx';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;
type At = { x: number; y: number };

/** How a foe carries its body this frame, on top of the common walk. `spin` turns it around its own middle. */
export interface Pose { lift: number; alpha: number; spin: number; lean: number; kx: number; ky: number; walks: boolean }
const REST: Pose = { lift: 0, alpha: 1, spin: 0, lean: 0, kx: 1, ky: 1, walks: true };

/** How high above its shadow a foe is: fliers all the time, leapers during a jump. */
export function liftOf(f: Foe, now: number, calm: boolean): number {
  if (f.fly) return (f.boss ? 44 : 30) + (calm ? 0 : Math.sin(now * 3.2 + f.id) * 3);
  if (f.type === 'boss_storm_king' && !f.glide) return 14 + (calm ? 0 : Math.sin(now * 2.4) * 4);
  if (f.glide) return 14 + 58 * Math.sin(Math.min(1, Math.max(0, f.glide.k)) * Math.PI) ** 0.5;
  if (f.leap > 0) return Math.sin((1 - f.leap / LEAP.time) * Math.PI) * 48;
  return f.type === 'foe_ghost' ? 5 + (calm ? 0 : Math.sin(now * 2.6 + f.id) * 2.5) : 0;
}

export function poseOf(f: Foe, now: number, calm: boolean): Pose {
  const wave = (speed: number) => (calm ? 0 : Math.sin(now * speed + f.id));
  const base = f.reborn ? { ...REST, alpha: 0.88 } : REST;
  if (f.part === 'root') return { ...base, walks: false, kx: 1 + wave(2.4) * 0.03, ky: 1 - wave(2.4) * 0.03 };
  switch (f.type) {
    case 'boss_ghost_captain': return f.faint ? { ...base, walks: false, alpha: 0.36, ky: 1 + wave(5) * 0.03 } : base;
    case 'boss_storm_king': return { ...base, walks: false, lean: wave(1.8) * 0.05 + (f.glide ? 0.12 * f.facing : 0), ky: 1 + wave(f.glide ? 9 : 4) * 0.035 };
    case 'foe_glider': return { ...base, walks: false, lean: wave(3.2) * 0.07, ky: 1 + wave(11) * 0.05 };
    case 'foe_ghost': return { ...base, walks: false, alpha: f.faint ? 0.34 : 0.95, ky: 1 + wave(5) * 0.04, kx: 1 - wave(5) * 0.03 };
    case 'foe_roller': return { ...base, walks: false, spin: calm ? 0 : (f.dist / 22) * f.facing };
    case 'foe_leaper': {
      if (f.leap > 0) return { ...base, walks: false, lean: (0.5 - f.leap / LEAP.time) * 0.5 * f.facing, ky: 1.08, kx: 0.95 };
      const k = Math.max(0, (f.skillT - LEAP.every + 0.5) / 0.5);
      return { ...base, ky: 1 - k * 0.24, kx: 1 + k * 0.14 };
    }
    case 'foe_hive': { const k = f.count < HIVE.max ? Math.max(0, f.skillT / HIVE.every - 0.75) * 4 : 0; return { ...base, kx: 1 + k * 0.06 * (1 + wave(24)), ky: 1 + k * 0.05 }; }
    case 'foe_parasite': return f.warn === 1 ? { ...base, ky: 0.82 + wave(30) * 0.05, kx: 1.12 } : base;
    case 'foe_inker': return f.warn === 1 ? { ...base, kx: 1 + wave(26) * 0.05, ky: 1.06 } : base;
    default: return base;
  }
}

/** All there is to see of a digger: a moving heap of sand. */
export function drawMound(g: G, x: number, y: number, size: number, dx: number, now: number, calm: boolean): void {
  const w = size * 0.44, back = Math.sign(dx || 1);
  g.globalAlpha = 0.28; g.fillStyle = '#10182c'; g.beginPath(); g.ellipse(x, y + 2, w * 1.05, w * 0.4, 0, 0, TAU); g.fill();
  g.globalAlpha = 1; g.lineJoin = 'round';
  g.fillStyle = '#c99a58'; g.strokeStyle = '#4a3320'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x - w, y + 2); g.quadraticCurveTo(x - w * 0.5, y - w * 0.75, x + back * 2, y - w * 0.8); g.quadraticCurveTo(x + w * 0.6, y - w * 0.7, x + w, y + 2); g.quadraticCurveTo(x, y + w * 0.4, x - w, y + 2); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e4bd7c'; g.beginPath(); g.ellipse(x + back * w * 0.12, y - w * 0.42, w * 0.42, w * 0.2, 0, 0, TAU); g.fill();
  for (let i = 0; i < 3; i++) { const t = calm ? 0.4 : (now * 1.5 + i * 0.33) % 1; g.globalAlpha = 1 - t; g.fillStyle = '#e4bd7c'; g.beginPath(); g.arc(x - back * (w * 0.7 + t * 16) + i * 3, y - 3 - t * 12 + t * t * 14, 3.2 * (1 - t) + 1, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}

/** Rings, threads and heaps on the ground: who protects whom, who will come back, where it is about to burst. */
export function drawBonds(g: G, fx: Fx, b: Battle, feet: (f: Foe) => At, now: number, calm: boolean): void {
  const ring = (at: At, r: number, color: string, dash: number[], speed: number, fill: number) => {
    g.globalAlpha = fill; g.fillStyle = color; g.beginPath(); g.arc(at.x, at.y, r, 0, TAU); g.fill();
    g.globalAlpha = 0.7; g.strokeStyle = color; g.lineWidth = 2.4; g.setLineDash(dash); g.lineDashOffset = calm ? 0 : -now * speed; g.beginPath(); g.arc(at.x, at.y, r, 0, TAU); g.stroke(); g.setLineDash([]);
  };
  for (const f of b.foes) {
    if (f.type === 'foe_totem') ring(feet(f), TOTEM.radius, '#ff8a5c', [10, 7], 40, 0.08);
    else if (f.type === 'foe_anchor') ring(feet(f), ANCHOR.radius, '#a8b8d8', [3, 8], 0, 0.1);
    if (f.reborn) { const p = feet(f); g.globalAlpha = 0.45; g.fillStyle = '#8bea5a'; g.beginPath(); g.ellipse(p.x, p.y, 24, 10, 0, 0, TAU); g.fill(); }
    const mate = f.twin && f.id < f.twin ? b.foe(f.twin) : undefined;
    if (mate?.alive) { const p = feet(f), q = feet(mate); thread(g, { x: p.x, y: p.y - 14 }, { x: q.x, y: q.y - 14 }, '#ffd0a0', now, calm); }
  }
  for (const v of b.graves) {
    const by = b.foe(v.by), k = 1 - v.left / v.full, x = v.x, y = v.y + 8;
    if (by) thread(g, { x: feet(by).x, y: feet(by).y - 18 }, { x, y: y - 6 }, v.twin ? '#ffd0a0' : '#8bea5a', now, calm);
    g.globalAlpha = 0.5; g.fillStyle = v.twin ? '#ffb56b' : '#4f9a34'; g.beginPath(); g.ellipse(x, y, 22, 10, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.95; g.strokeStyle = v.twin ? '#ffe0b8' : '#b9ff8a'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(x, y, 24, 11, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke();
    if (!calm) for (let i = 0; i < 2; i++) { const t = (now * 1.2 + i * 0.5) % 1; g.globalAlpha = (1 - t) * 0.8; g.fillStyle = v.twin ? '#ffe0b8' : '#c8ff9c'; g.beginPath(); g.arc(x + (i ? 9 : -8), y - t * 30, 3 * (1 - t) + 1, 0, TAU); g.fill(); }
  }
  for (const e of b.embers) {
    const k = 1 - e.left / JAM.warn, y = e.y + 6;
    g.globalAlpha = 0.16 + k * 0.2; g.fillStyle = '#ff6a2a'; g.beginPath(); g.arc(e.x, y, EMBER.radius * k, 0, TAU); g.fill();
    g.globalAlpha = 0.95; g.strokeStyle = '#ffb868'; g.lineWidth = 3; g.setLineDash([9, 6]); g.beginPath(); g.arc(e.x, y, EMBER.radius, 0, TAU); g.stroke(); g.setLineDash([]);
    if (fx.has('fx_ember_burst')) { g.globalAlpha = 0.5 + k * 0.5; fx.stamp(g, 'fx_ember_burst', e.x, y - 4, 26 + k * 26, k * 2); }
  }
  g.globalAlpha = 1;
}
function thread(g: G, a: At, z: At, color: string, now: number, calm: boolean): void {
  const mx = (a.x + z.x) / 2, my = (a.y + z.y) / 2 - 12 + (calm ? 0 : Math.sin(now * 5) * 4);
  g.lineCap = 'round'; g.globalAlpha = 0.9;
  for (const [w, c] of [[5, '#2a1a30'], [2.4, color]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, z.x, z.y); g.stroke(); }
}

/** Marks right on a foe's body that tell its state without words. `y` is the ground under it. */
export function drawTraits(g: G, f: Foe, x: number, y: number, size: number, now: number, calm: boolean): void {
  const rush = f.type === 'foe_rusher' && f.hp < f.maxHp * RUSH.below, fast = f.type === 'foe_roller' ? (f.roll - 1) / 2 : rush ? 1 : f.urge ? 0.45 : 0;
  if (fast > 0.12) {
    g.lineCap = 'round'; g.strokeStyle = rush ? '#ff5a3c' : f.type === 'foe_roller' ? '#ffe6b0' : '#ffb868'; g.lineWidth = 2.4; g.globalAlpha = 0.35 + 0.6 * Math.min(1, fast);
    for (let i = 0; i < 3; i++) { const o = calm ? 0 : (now * 70 + i * 11) % 14, bx = x - f.tx * (size * 0.4 + o), by = y - size * 0.18 * (i + 0.6) - f.ty * (size * 0.4 + o), len = 7 + fast * 9; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - f.tx * len, by - f.ty * len); g.stroke(); }
  }
  if (f.anchored && f.type !== 'foe_anchor') { g.globalAlpha = 0.9; g.strokeStyle = '#d5e0f5'; g.lineWidth = 2; const ax = x, ay = y + 1; g.beginPath(); g.moveTo(ax, ay - 7); g.lineTo(ax, ay + 3); g.moveTo(ax - 5, ay); g.quadraticCurveTo(ax, ay + 7, ax + 5, ay); g.moveTo(ax - 3, ay - 5); g.lineTo(ax + 3, ay - 5); g.stroke(); }
  if (f.faint) { g.globalAlpha = 0.7; g.strokeStyle = '#d9c2ff'; g.lineWidth = 1.8; g.setLineDash([4, 5]); g.beginPath(); g.ellipse(x, y - size * 0.4, size * 0.42, size * 0.46, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
  if (f.type === 'foe_thief' && !calm) { const t = (now * 1.4 + f.id * 0.3) % 1; g.globalAlpha = 1 - t; g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(x - f.tx * (10 + t * 16) , y - size * 0.5 + t * t * 26, 2.6, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}

/** Slabs a colossus still wears, and larvae a hive still holds. */
export function drawStock(g: G, f: Foe, x: number, y: number): void {
  if (f.type === 'foe_colossus') for (let i = 0; i < 3; i++) {
    const px = x + (i - 1) * 13; g.fillStyle = i < 3 - f.count ? '#b9b2a2' : 'rgba(16,24,44,.55)'; g.strokeStyle = '#10182c'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(px - 5, y - 4); g.lineTo(px + 4, y - 5); g.lineTo(px + 5, y + 3); g.lineTo(px - 3, y + 5); g.closePath(); g.fill(); g.stroke();
  } else if (f.type === 'foe_hive') { const w = 46, k = 1 - f.count / HIVE.max; g.fillStyle = 'rgba(16,24,44,.75)'; g.fillRect(x - w / 2, y, w, 4); g.fillStyle = '#ffe0a0'; g.fillRect(x - w / 2, y, w * k, 4); }
}

/** Who is about to be disturbed: a line from the foe to that crab, filling up until it happens. */
export function drawThreats(g: G, b: Battle, feet: (f: Foe) => At, now: number, calm: boolean): void {
  for (const f of b.foes) {
    if (f.warn !== 1 || (f.type !== 'foe_inker' && f.type !== 'foe_parasite')) continue;
    const t = b.tower(f.aimAt);
    if (!t) continue;
    const ink = f.type === 'foe_inker', p = feet(f), k = Math.min(1, ink ? 1 - (INK.every - f.skillT) / JAM.warn : f.skillT / JAM.warn), color = ink ? '#b98cff' : '#ff9ac0', x0 = p.x, y0 = p.y - 26, x1 = t.x, y1 = t.y - 14;
    g.globalAlpha = 0.9; g.lineCap = 'round'; g.setLineDash([8, 7]); g.lineDashOffset = calm ? 0 : -now * 60;
    for (const [w, c] of [[6, '#1b1430'], [3, color]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    g.setLineDash([]); g.strokeStyle = '#1b1430'; g.lineWidth = 7; g.beginPath(); g.arc(x1, y1, 26, 0, TAU); g.stroke();
    g.strokeStyle = color; g.lineWidth = 4; g.beginPath(); g.arc(x1, y1, 26, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke();
  }
  g.globalAlpha = 1;
}

/** What sits on a disturbed crab: ink over its eyes, a parasite on its shell, or coal dust. */
export function drawJam(g: G, fx: Fx, t: Tower, bite: (x: number, y: number) => void, now: number, calm: boolean): void {
  const k = Math.min(1, t.jamLeft * 4);
  if (t.jamHow === 'ink') {
    g.globalAlpha = 0.92 * k;
    if (fx.has('fx_ink_splat')) fx.stamp(g, 'fx_ink_splat', t.x + 2, t.y - 16, 46, t.id);
    else { g.fillStyle = '#1b1430'; for (let i = 0; i < 5; i++) { const a = i * 1.3 + t.id; g.beginPath(); g.arc(t.x + Math.cos(a) * 11, t.y - 16 + Math.sin(a) * 8, 7 - i * 0.6, 0, TAU); g.fill(); } }
  } else if (t.jamHow === 'cling') { g.globalAlpha = k; bite(t.x + 10, t.y - 18 + (calm ? 0 : Math.sin(now * 16) * 1.5)); }
  else if (t.jamHow === 'ember') for (let i = 0; i < 3; i++) { const u = calm ? 0.4 : (now * 0.8 + i * 0.33) % 1; g.globalAlpha = 0.55 * (1 - u) * k; g.fillStyle = '#4a4048'; g.beginPath(); g.arc(t.x + (i - 1) * 14, t.y - 6 - u * 26, 9 + u * 6, 0, TAU); g.fill(); }
  else if (t.jamHow === 'vent') for (let i = 0; i < 4; i++) { const u = calm ? 0.4 : (now * 1.1 + i * 0.25) % 1; g.globalAlpha = 0.9 * (1 - u) * k; g.fillStyle = i % 2 ? '#ffb347' : '#ff6a2a'; g.beginPath(); g.arc(t.x + (i - 1.5) * 12, t.y + 4 - u * 34, 4.5 * (1 - u) + 1, 0, TAU); g.fill(); }
  else if (t.jamHow === 'stun') for (let i = 0; i < 3; i++) {
    const a = (calm ? 0 : now * 4) + (i * TAU) / 3, x = t.x + Math.cos(a) * 22, y = t.y - 40 + Math.sin(a) * 7;
    g.globalAlpha = k; g.fillStyle = '#ffe37a'; g.strokeStyle = '#3a2408'; g.lineWidth = 1.6; g.beginPath();
    for (let j = 0; j < 10; j++) { const c = -Math.PI / 2 + (j * Math.PI) / 5, r = j % 2 ? 2.6 : 6; g.lineTo(x + Math.cos(c) * r, y + Math.sin(c) * r); }
    g.closePath(); g.stroke(); g.fill();
  }
  g.globalAlpha = 1;
}
