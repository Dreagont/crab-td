import type { Battle, Foe, Trap, Zone } from '../sim/battle';
import { burning } from '../sim/status';
import type { Fx } from './fx';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

/** Patches on the ground, drawn under every body. Their edge is the true edge of the effect. */
export function drawZones(g: G, f: Fx, zones: readonly Zone[], now: number, calm: boolean): void {
  for (const z of zones) if (z.kind === 'thorn') drawSpikes(g, z, now, calm); else if (z.kind === 'hole') drawHole(g, f, z, now, calm); else drawFire(g, f, z, now, calm);
  g.globalAlpha = 1;
}
function drawFire(g: G, f: Fx, z: Zone, now: number, calm: boolean): void {
  const k = Math.min(1, z.left * 3, (z.dur - z.left) * 6 + 0.3), lava = z.unit === 'crab_lava' && f.has('fx_fire_patch');
  if (lava) { g.globalAlpha = 0.92 * k; f.stamp(g, 'fx_fire_patch', z.x, z.y, z.r * 2.25, z.id * 1.9); }
  else {
    g.globalAlpha = 0.5 * k; g.fillStyle = '#c2380f'; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill();
    g.globalAlpha = 0.6 * k; g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(z.x, z.y, z.r * (0.62 + (calm ? 0 : Math.sin(now * 7 + z.id) * 0.05)), 0, TAU); g.fill();
  }
  g.globalAlpha = (lava ? 0.45 : 0.9) * k; g.strokeStyle = '#ffdf8a'; g.lineWidth = 2; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke();
  if (calm) return;
  for (let i = 0; i < 4; i++) {
    const a = z.id * 1.3 + i * 1.7, t = (now * 1.6 + i * 0.27 + z.id * 0.1) % 1, r = z.r * 0.6;
    g.globalAlpha = k * (1 - t); g.fillStyle = i % 2 ? '#ffd56b' : '#ff7a2e';
    g.beginPath(); g.ellipse(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.8 - t * 18, 4 * (1 - t) + 1.5, 7 * (1 - t) + 2, 0, 0, TAU); g.fill();
  }
}
function drawHole(g: G, f: Fx, z: Zone, now: number, calm: boolean): void {
  const k = Math.min(1, z.left * 3, (z.dur - z.left) * 5 + 0.2), turn = calm ? 0 : -now * 2.6;
  const grad = g.createRadialGradient(z.x, z.y, 6, z.x, z.y, z.r);
  grad.addColorStop(0, 'rgba(14,6,34,.95)'); grad.addColorStop(0.55, 'rgba(52,20,110,.6)'); grad.addColorStop(1, 'rgba(120,70,230,.14)');
  g.globalAlpha = k; g.fillStyle = grad; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill();
  g.strokeStyle = '#b48bff'; g.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) { const a = turn + (i * TAU) / 3; g.globalAlpha = 0.75 * k; g.beginPath(); for (let j = 0; j <= 14; j++) { const t = j / 14, r = z.r * (1 - t * 0.8), q = a - t * 2.4; g.lineTo(z.x + Math.cos(q) * r, z.y + Math.sin(q) * r); } g.stroke(); }
  g.globalAlpha = 0.8 * k; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke();
  g.globalAlpha = k;
  if (f.has('fx_void_orb')) f.stamp(g, 'fx_void_orb', z.x, z.y, z.r * 0.95, turn);
}
function drawSpikes(g: G, z: Zone, now: number, calm: boolean): void {
  const k = Math.min(1, z.left * 3, (z.dur - z.left) * 6 + 0.3);
  g.globalAlpha = 0.22 * k; g.fillStyle = '#5b3f7d'; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill();
  g.globalAlpha = 0.95 * k; g.strokeStyle = '#2b1c42'; g.lineWidth = 1.2; g.fillStyle = '#c9a6f2';
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4 + z.id, r = z.r * Math.sqrt((i + 0.5) / 12) * 0.92, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r, h = 11 + (i % 3) * 2 + (calm ? 0 : Math.sin(now * 5 + i) * 1.2);
    g.beginPath(); g.moveTo(x - 3.2, y); g.lineTo(x, y - h); g.lineTo(x + 3.2, y); g.closePath(); g.fill(); g.stroke();
  }
}

/** Mines lie flat on the road, so they are drawn on the ground. A fresh one drops in; every one blinks. */
export function drawTraps(g: G, f: Fx, traps: readonly Trap[], time: number, now: number): void {
  for (const t of traps) {
    const id = t.big ? 'trap_mine_heavy_idle' : 'trap_mine_idle', size = t.big ? 46 : 34, k = Math.min(1, (time - t.born) * 6 + 0.1), drop = (1 - k) * 18;
    g.globalAlpha = 0.3 * k; g.fillStyle = '#10182c'; g.beginPath(); g.ellipse(t.x, t.y + 3, size * 0.34, size * 0.14, 0, 0, TAU); g.fill(); g.globalAlpha = k;
    if (f.has(id)) f.stampPivot(g, id, t.x, t.y + size * 0.14 - drop, size);
    else { g.fillStyle = t.big ? '#4a3a2a' : '#6b5b3a'; g.strokeStyle = '#1b1430'; g.lineWidth = 2; g.beginPath(); g.ellipse(t.x, t.y - drop, size * 0.3, size * 0.2, 0, 0, TAU); g.fill(); g.stroke(); }
    if (Math.sin(now * 5 + t.id * 1.3) > 0.55) { g.globalAlpha = 0.9; g.fillStyle = '#ff5a3c'; g.beginPath(); g.arc(t.x, t.y - size * 0.16 - drop, t.big ? 3.4 : 2.4, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;
}

/** Ring of a supporting crab, with a small chevron over every crab it lifts. */
export function drawAura(g: G, at: { x: number; y: number }, r: number, helped: readonly { x: number; y: number }[], now: number, calm: boolean): void {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.globalAlpha = 0.9; g.strokeStyle = '#ffd98a'; g.lineWidth = 3; g.setLineDash([3, 11]); g.lineDashOffset = calm ? 0 : -now * 22;
  g.beginPath(); g.arc(at.x, at.y, r, 0, TAU); g.stroke(); g.setLineDash([]);
  for (const t of helped) {
    const lift = calm ? 0 : Math.sin(now * 5) * 2;
    g.globalAlpha = 0.28; g.fillStyle = '#ffd98a'; g.beginPath(); g.ellipse(t.x, t.y + 6, 32, 23, 0, 0, TAU); g.fill();
    g.globalAlpha = 1; g.strokeStyle = '#ffd98a'; g.lineWidth = 2.5; g.stroke();
    for (const [w, c] of [[7, '#3a2408'], [3.6, '#ffe08a']] as const) { g.strokeStyle = c; g.lineWidth = w; for (const d of [0, 7]) { g.beginPath(); g.moveTo(t.x - 8, t.y - 50 + d + lift); g.lineTo(t.x, t.y - 57 + d + lift); g.lineTo(t.x + 8, t.y - 50 + d + lift); g.stroke(); } }
  }
  g.globalAlpha = 1;
}

/** Ice around a frozen foe: a hard, faceted block, so it never reads as a mere slow. */
export function drawFreezeShell(g: G, x: number, y: number, size: number, left: number): void {
  const w = size * 0.42, h = size * 0.5, k = Math.min(1, left * 5);
  g.globalAlpha = 0.5 * k; g.fillStyle = '#9fe2ff';
  g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.8, y - h); g.lineTo(x - w * 0.2, y - h * 1.45); g.lineTo(x + w * 0.55, y - h * 1.25); g.lineTo(x + w, y - h * 0.4); g.lineTo(x + w * 0.7, y + 4); g.closePath(); g.fill();
  g.globalAlpha = 0.95 * k; g.strokeStyle = '#eefbff'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  g.beginPath(); g.moveTo(x - w * 0.8, y - h); g.lineTo(x - w * 0.1, y - h * 0.4); g.lineTo(x + w * 0.55, y - h * 1.25); g.moveTo(x - w * 0.1, y - h * 0.4); g.lineTo(x + w * 0.1, y + 2); g.stroke();
  g.globalAlpha = 1;
}

/** One small shell per blocked hit left. Counting them needs no reading. */
export function drawPlates(g: G, x: number, y: number, n: number): void {
  const shown = Math.min(8, n), gap = 8;
  for (let i = 0; i < shown; i++) {
    const px = x + (i - (shown - 1) / 2) * gap;
    g.fillStyle = '#f4e2b8'; g.strokeStyle = '#10182c'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(px - 3.4, y - 3); g.lineTo(px + 3.4, y - 3); g.lineTo(px + 2.8, y + 1.4); g.lineTo(px, y + 4); g.lineTo(px - 2.8, y + 1.4); g.closePath(); g.fill(); g.stroke();
  }
}

/** Everything a foe carries on its body that is worth seeing at a glance. Drawn over it, under its health bar. */
export function drawFoeState(g: G, fx: Fx, f: Foe, x: number, y: number, size: number, now: number, calm: boolean): void {
  if (f.wetLeft > 0) for (let i = 0; i < 3; i++) {
    const t = calm ? 0.4 : (now * 1.3 + i * 0.34 + f.id * 0.17) % 1, px = x + (i - 1) * size * 0.24, py = y - size * 0.46 + t * size * 0.4;
    g.globalAlpha = 0.95 * (1 - t); g.fillStyle = '#7fd0ff'; g.beginPath(); g.moveTo(px, py - 5); g.quadraticCurveTo(px + 4, py + 1, px, py + 3); g.quadraticCurveTo(px - 4, py + 1, px, py - 5); g.fill();
  }
  if (burning(f)) for (let i = 0; i < 3; i++) {
    const t = calm ? 0.3 : (now * 1.9 + i * 0.35 + f.id * 0.21) % 1, px = x + (i - 1) * size * 0.2, py = y - size * 0.2 - t * size * 0.36;
    g.globalAlpha = 0.95 * (1 - t); g.fillStyle = i % 2 ? '#ffd56b' : '#ff7a2e'; g.beginPath(); g.ellipse(px, py, 4.4 * (1 - t) + 1, 7.5 * (1 - t) + 2, 0, 0, TAU); g.fill();
  }
  if (f.bubble) {
    const s = size * 1.15, wob = calm ? 1 : 1 + Math.sin(now * 9 + f.id) * 0.03;
    g.globalAlpha = 0.92;
    if (fx.has('fx_bubble')) fx.stamp(g, 'fx_bubble', x, y - size * 0.36, s * wob);
    else { g.globalAlpha = 0.3; g.fillStyle = '#bfeaff'; g.beginPath(); g.arc(x, y - size * 0.36, s * 0.46 * wob, 0, TAU); g.fill(); g.globalAlpha = 0.9; g.strokeStyle = '#f2fcff'; g.lineWidth = 2; g.stroke(); }
  } else if (f.rootLeft > 0 && f.freezeLeft <= 0 && fx.has('fx_net_web')) { g.globalAlpha = 0.95; fx.stamp(g, 'fx_net_web', x, y - size * 0.24, size * 0.98); }
  g.globalAlpha = 1;
  if (f.freezeLeft > 0) drawFreezeShell(g, x, y, size, f.freezeLeft);
  if (f.rage && f.hp < f.maxHp * 0.5) {
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 2.4; g.lineCap = 'round'; g.globalAlpha = 0.85;
    for (let i = 0; i < 3; i++) { const o = calm ? 0 : (now * 60 + i * 11) % 14, bx = x - f.tx * (size * 0.4 + o), by = y - size * 0.18 * (i + 0.6) - f.ty * (size * 0.4 + o); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - f.tx * 9, by - f.ty * 9); g.stroke(); }
    g.globalAlpha = 1;
  }
  if (f.mend && f.hp < f.maxHp) {
    const t = calm ? 0.4 : (now * 0.9 + f.id * 0.13) % 1; g.globalAlpha = 1 - t; g.fillStyle = '#8ef0a0';
    const px = x + size * 0.28, py = y - size * 0.4 - t * 14; g.fillRect(px - 4, py - 1.3, 8, 2.6); g.fillRect(px - 1.3, py - 4, 2.6, 8); g.globalAlpha = 1;
  }
}

/** Star level under a crab's feet: gold pips, only from two stars up. */
export function drawStars(g: G, x: number, y: number, star: number): void {
  if (star < 2) return;
  for (let i = 0; i < star; i++) {
    const px = x + (i - (star - 1) / 2) * 8;
    g.fillStyle = '#ffd34d'; g.strokeStyle = '#10182c'; g.lineWidth = 1;
    g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 1.8 : 4, a = -Math.PI / 2 + (k * Math.PI) / 5; g.lineTo(px + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill();
  }
}

/** Sign over a marked foe. Red corners, so it reads apart from every shield and slow. */
export function drawMark(g: G, fx: Fx, x: number, y: number, now: number, calm: boolean): void {
  const s = 20 + (calm ? 0 : Math.sin(now * 6) * 1.5);
  if (fx.has('fx_mark_sigil')) { fx.stamp(g, 'fx_mark_sigil', x, y, s * 1.3); return; }
  g.strokeStyle = '#ff5a3c'; g.lineWidth = 2.4; const r = s * 0.42;
  g.beginPath(); g.arc(x, y, r * 0.55, 0, TAU); for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; g.moveTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); g.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25); } g.stroke();
}

export const nightVeil = (b: Battle): boolean => b.active.some((w) => w.plan.mods.includes('night'));
