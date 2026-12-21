import type { Battle, Foe, Zone } from '../sim/battle';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

/** Patches on the ground, drawn under every body. Their edge is the true edge of the effect. */
export function drawZones(g: G, zones: readonly Zone[], now: number, calm: boolean): void {
  for (const z of zones) {
    const k = Math.min(1, z.left * 3, (z.dur - z.left) * 6 + 0.3);
    g.globalAlpha = 0.5 * k; g.fillStyle = '#c2380f'; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill();
    g.globalAlpha = 0.6 * k; g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(z.x, z.y, z.r * (0.62 + (calm ? 0 : Math.sin(now * 7 + z.id) * 0.05)), 0, TAU); g.fill();
    g.globalAlpha = 0.9 * k; g.strokeStyle = '#ffdf8a'; g.lineWidth = 2; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke();
    if (calm) continue;
    for (let i = 0; i < 4; i++) {
      const a = z.id * 1.3 + i * 1.7, t = (now * 1.6 + i * 0.27 + z.id * 0.1) % 1, r = z.r * 0.6;
      g.globalAlpha = k * (1 - t); g.fillStyle = i % 2 ? '#ffd56b' : '#ff7a2e';
      g.beginPath(); g.ellipse(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.8 - t * 18, 4 * (1 - t) + 1.5, 7 * (1 - t) + 2, 0, 0, TAU); g.fill();
    }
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
export function drawFoeState(g: G, f: Foe, x: number, y: number, size: number, now: number, calm: boolean): void {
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

export const nightVeil = (b: Battle): boolean => b.active.some((w) => w.plan.mods.includes('night'));
