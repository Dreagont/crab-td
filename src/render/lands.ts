import { VENT } from '../data/rules';
import type { MapDef } from '../data/types';
import { WIND_DIR, gust } from '../sim/lands';
import type { Battle, Foe } from '../sim/battle';
import type { Path } from '../sim/path';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

/** Pictures a map needs besides its scattered rocks and plants. */
export const propsOf = (m: MapDef): string[] => [...new Set([...m.props.map((p) => p.id), ...(m.gates ? ['portal_gate'] : []), ...(m.vents ? ['lava_vent'] : []), ...(m.pads ? ['high_pad'] : []), ...(m.tide ? ['mangrove_root'] : [])])];

/** Each pair of gates has its own colour, so two pairs on one map are never mixed up. */
export const GATE_COLOR = ['#5fe6e0', '#d59bff', '#ffd36b'] as const;
export const gatesOf = (paths: readonly Path[]) => paths.flatMap((p) => p.jumps).map((j, i) => ({ ...j, color: GATE_COLOR[i % GATE_COLOR.length]! }));

/** A soft-edged puddle outline that never looks like a plain circle. */
function puddle(g: G, x: number, y: number, r: number, wobble = 0): void {
  g.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU, k = r * (0.95 + 0.05 * Math.sin(a * 3 + x) + 0.035 * Math.sin(a * 5 + y + wobble));
    const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k * 0.86;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
}

/** Mud flats, part of the ground picture. */
export function paintMud(g: G, m: MapDef): void {
  for (const [x, y, r] of m.tide?.mud ?? []) {
    g.globalAlpha = 0.5; g.fillStyle = '#5b3d26'; puddle(g, x, y + 2, r + 4); g.fill();
    g.globalAlpha = 0.85; g.fillStyle = '#7d5735'; puddle(g, x, y, r); g.fill();
    g.globalAlpha = 0.55; g.fillStyle = '#946b43'; puddle(g, x - r * 0.12, y - r * 0.12, r * 0.72); g.fill();
    g.fillStyle = '#5b3d26';
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + x, d = r * (0.25 + 0.09 * i); g.globalAlpha = 0.4; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 6 - i * 0.5, 3, 0, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;
}

/** The water standing on the mud while the tide is up. `k` runs from 0 to 1 as it rises. */
export function drawFlood(g: G, b: Battle, k: number, now: number, calm: boolean): void {
  if (k <= 0) return;
  const t = calm ? 0 : now;
  for (const [x, y, r] of b.map.tide?.mud ?? []) {
    const size = r * (0.55 + 0.5 * k);
    g.globalAlpha = 0.66 * k; g.fillStyle = '#2f8f8a'; puddle(g, x, y, size, t); g.fill();
    g.globalAlpha = 0.9 * k; g.strokeStyle = '#d9fff2'; g.lineWidth = 2.6; puddle(g, x, y, size, t); g.stroke();
    g.lineCap = 'round'; g.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.25 + i * 0.27) % 1, px = x + Math.sin(i * 2.3 + x) * size * 0.45, py = y - size * 0.5 + p * size;
      g.globalAlpha = 0.6 * k * Math.sin(p * Math.PI); g.beginPath(); g.moveTo(px - 11, py); g.quadraticCurveTo(px, py - 5, px + 11, py); g.stroke();
    }
  }
  g.globalAlpha = 1;
}

/** Which way the pairs of gates lead: a dotted arc from the way in to the way out. */
export function drawGateLinks(g: G, paths: readonly Path[], now: number, strong: boolean, calm: boolean): void {
  for (const j of gatesOf(paths)) {
    const [ax, ay] = j.from, [bx, by] = j.to, mx = (ax + bx) / 2, my = (ay + by) / 2 - 40;
    g.globalAlpha = strong ? 0.75 : 0.32; g.strokeStyle = j.color; g.lineWidth = strong ? 4 : 3; g.lineCap = 'round'; g.setLineDash([2, 13]); g.lineDashOffset = calm ? 0 : -now * 34;
    g.beginPath(); g.moveTo(ax, ay - 26); g.quadraticCurveTo(mx, my, bx, by - 26); g.stroke(); g.setLineDash([]);
  }
  g.globalAlpha = 1;
}
/** Water turning inside a gate. The way in turns inward, the way out turns outward. */
export function drawSwirl(g: G, x: number, y: number, color: string, out: boolean, now: number, calm: boolean): void {
  const t = calm ? 0.6 : now * (out ? -2.6 : 2.6), rx = 24, ry = 27;
  g.save(); g.translate(x, y);
  g.globalAlpha = 0.82; g.fillStyle = '#17364e'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.5; g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, rx * 0.8, ry * 0.8, 0, 0, TAU); g.fill();
  g.strokeStyle = '#f2ffff'; g.lineWidth = 2.4; g.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    g.globalAlpha = 0.85; g.beginPath();
    for (let i = 0; i <= 12; i++) { const k = i / 12, a = t + (arm * TAU) / 3 + k * 3.4 * (out ? -1 : 1); const px = Math.cos(a) * rx * k * 0.92, py = Math.sin(a) * ry * k * 0.92; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  }
  g.restore(); g.globalAlpha = 1;
}
/** How much of a foe shows while it slips through a gate. */
export function slipOf(path: Path, dist: number): number {
  for (const j of path.jumps) { const d = Math.abs(dist - j.at); if (d < 18) return 0.15 + 0.85 * (d / 18); }
  return 1;
}

/** Blast circles on the ground: faint while the vent sleeps, filling up over the last three seconds. */
export function drawVents(g: G, b: Battle, now: number, calm: boolean): void {
  for (const v of b.vents) {
    const warn = b.phase === 'wave' && v.left <= VENT.warn;
    if (!warn) {
      g.globalAlpha = 0.34; g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.setLineDash([5, 9]); g.beginPath(); g.arc(v.x, v.y, VENT.radius, 0, TAU); g.stroke(); g.setLineDash([]);
      continue;
    }
    const k = 1 - v.left / VENT.warn, beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * (8 + k * 14));
    g.globalAlpha = 0.18 + 0.2 * k; g.fillStyle = '#ff5a1f'; g.beginPath(); g.arc(v.x, v.y, VENT.radius * k, 0, TAU); g.fill();
    g.globalAlpha = 0.7 + 0.3 * beat; g.strokeStyle = '#ffd36b'; g.lineWidth = 4; g.beginPath(); g.arc(v.x, v.y, VENT.radius, 0, TAU); g.stroke();
  }
  g.globalAlpha = 1;
}
/** Seconds left, above a vent that is about to go off. */
export function drawVentClocks(g: G, b: Battle): void {
  if (b.phase !== 'wave') return;
  for (const v of b.vents) {
    if (v.left > VENT.warn) continue;
    g.font = '800 20px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#2b0d12'; g.fillStyle = '#ffdf6b';
    const s = String(Math.max(1, Math.ceil(v.left)));
    g.strokeText(s, v.x, v.y - 42); g.fillText(s, v.x, v.y - 42);
  }
}

/** Streaks blown across the whole field. */
export function drawWind(g: G, b: Battle, now: number, count: number): void {
  if (!b.wind || count <= 0) return;
  const [dx, dy] = WIND_DIR[b.wind], along = dx ? 1160 : 760, across = dx ? 600 : 1000;
  g.strokeStyle = '#ffffff'; g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const speed = 190 + (i % 5) * 34, u = ((now * speed + i * 397) % along) - 80, w = ((i * 211 + Math.floor((now * speed + i * 397) / along) * 97) % across), long = 46 + (i % 4) * 16;
    const x = dx ? (dx > 0 ? u : 1000 - u) : w, y = dx ? w : dy > 0 ? u : 600 - u, sway = Math.sin(now * 2 + i) * 5;
    g.globalAlpha = 0.34 * Math.min(1, (u + 80) / 120, (along - 80 - u) / 120); g.lineWidth = 2 + (i % 3) * 0.6;
    g.beginPath(); g.moveTo(x - dx * long, y - dy * long); g.quadraticCurveTo(x - (dx * long) / 2 + dy * sway, y - (dy * long) / 2 + dx * sway, x, y); g.stroke();
  }
  g.globalAlpha = 1;
}
/** Arrows on the road tell where the wind pushes and where it holds back. */
export const windTint = (b: Battle, tx: number, ty: number): string | null => { const k = gust(b.wind, tx, ty); return k > 0 ? '#e8502a' : k < 0 ? '#2f7fd6' : null; };

/** The vine through which a root feeds its boss. */
export function drawVines(g: G, b: Battle, at: (f: Foe) => { x: number; y: number }, now: number, calm: boolean): void {
  const boss = b.foes.find((f) => f.type === 'boss_root_mother' && f.alive);
  if (!boss) return;
  const to = at(boss);
  for (const f of b.foes) {
    if (f.part !== 'root' || !f.alive) continue;
    const a = at(f), mx = (a.x + to.x) / 2, my = (a.y + to.y) / 2 + 18;
    g.globalAlpha = 0.8; g.strokeStyle = '#4f7f2a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y - 6); g.quadraticCurveTo(mx, my, to.x, to.y - 14); g.stroke();
    g.strokeStyle = '#c8ff8a'; g.lineWidth = 3; g.setLineDash([4, 16]); g.lineDashOffset = calm ? 0 : -now * 60; g.beginPath(); g.moveTo(a.x, a.y - 6); g.quadraticCurveTo(mx, my, to.x, to.y - 14); g.stroke(); g.setLineDash([]);
  }
  g.globalAlpha = 1;
}
