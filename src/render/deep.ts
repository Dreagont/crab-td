import { TICK } from '../data/rules';
import type { Battle, Minion, Tide, Tower } from '../sim/battle';
import type { Fx } from './fx';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;
type At = { x: number; y: number };

/** A ray in three strokes: glow, colour, white core. It widens as it grows stronger, so its strength can be read. */
export function drawRay(g: G, a: At, z: At, grown: number, gold: boolean, now: number, calm: boolean): void {
  const w = (gold ? 5 : 3) + grown * (gold ? 2 : 6), flick = calm ? 1 : 1 + Math.sin(now * 40) * 0.08;
  g.lineCap = 'round';
  for (const [k, c, al] of [[2.6, gold ? '#ffb02e' : '#4bb7ff', 0.28], [1, gold ? '#ffd86b' : grown > 0.98 ? '#d58bff' : '#74e4ff', 0.9], [0.4, '#ffffff', 1]] as const) {
    g.globalAlpha = al; g.strokeStyle = c; g.lineWidth = w * k * flick; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(z.x, z.y); g.stroke();
  }
  g.globalAlpha = 0.9; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(z.x, z.y, w * 0.9, 0, TAU); g.fill();
  if (!calm) { g.globalAlpha = 0.6; g.strokeStyle = gold ? '#ffe9a8' : '#bdf3ff'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 5; i++) { const t = now * 9 + (i * TAU) / 5; g.moveTo(z.x + Math.cos(t) * w, z.y + Math.sin(t) * w); g.lineTo(z.x + Math.cos(t) * (w + 7 + grown * 5), z.y + Math.sin(t) * (w + 7 + grown * 5)); } g.stroke(); }
  g.globalAlpha = 1;
}
/** Rays that are still settling on their target are a thin dotted line. */
export function drawBeams(g: G, b: Battle, t: Tower, from: At, foot: (id: number) => At | null, now: number, calm: boolean): void {
  const k = b.statsOf(t).beam;
  if (!k) return;
  for (const r of t.beams) {
    const z = foot(r.id);
    if (!z) continue;
    if (r.wait > 0) { g.globalAlpha = 0.8; g.strokeStyle = '#ffe9a8'; g.lineWidth = 2; g.setLineDash([3, 9]); g.lineDashOffset = -now * 60; g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(z.x, z.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; continue; }
    drawRay(g, from, z, k.to > 1 ? r.t / k.over : 0.5, k.to <= 1, now, calm);
  }
}

/** The lighthouse's beam: a wedge of light over the whole field. Its leading edge is where foes are hit. */
export function drawLight(g: G, at: At, turn: number, arms: number, calm: boolean): void {
  const y = at.y - 34;
  for (let i = 0; i < arms; i++) {
    const a = turn + (i * TAU) / arms, trail = calm ? 0.08 : 0.3, far = 1200;
    const grad = g.createRadialGradient(at.x, y, 20, at.x, y, 700);
    grad.addColorStop(0, 'rgba(255,236,160,.5)'); grad.addColorStop(1, 'rgba(255,236,160,.07)');
    g.globalAlpha = 0.8; g.fillStyle = grad;
    g.beginPath(); g.moveTo(at.x, y); g.arc(at.x, y, far, a - trail, a); g.closePath(); g.fill();
    g.globalAlpha = 0.55; g.strokeStyle = '#fff6d2'; g.lineWidth = 3; g.beginPath(); g.moveTo(at.x + Math.cos(a) * 24, y + Math.sin(a) * 24); g.lineTo(at.x + Math.cos(a) * far, y + Math.sin(a) * far); g.stroke();
  }
  g.globalAlpha = 1;
}

/** The wave crest where it really is on the road, with foam behind it. */
export function drawTide(g: G, f: Fx, b: Battle, q: Tide, alpha: number, calm: boolean): void {
  const path = b.paths[q.route]!, at = path.at(Math.max(0, (q.was + (q.at - q.was) * alpha) * path.length)), big = q.p.form.endsWith('_a') ? 1.35 : 1, dir = Math.atan2(-at.ty, -at.tx);
  if (f.has('fx_tidal_wave')) f.stamp(g, 'fx_tidal_wave', at.x, at.y - 14, 86 * big, 0, false);
  g.save(); g.translate(at.x, at.y); g.rotate(dir);
  g.globalAlpha = 0.9; g.strokeStyle = '#e9fbff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(-26, 0, 36 * big, -0.85, 0.85); g.stroke();
  g.globalAlpha = 0.6; g.strokeStyle = '#35b4e8'; g.lineWidth = 9; g.beginPath(); g.arc(-36, 0, 36 * big, -0.8, 0.8); g.stroke();
  g.restore(); g.globalAlpha = 1;
  if (!calm) for (let i = 0; i < 2; i++) f.particle({ x: at.x + (Math.random() - 0.5) * 40, y: at.y + (Math.random() - 0.5) * 26, vx: at.tx * 40, vy: at.ty * 40 - 20, gravity: 120, life: 0.5, size: 6, color: i ? '#ffffff' : '#9fe2ff' });
}

export function drawBreath(g: G, f: Fx, t: Tower, from: At, cone: number, range: number, now: number, calm: boolean): void {
  const half = (cone * Math.PI) / 360, dir = Math.atan2(t.aimY, t.aimX), grad = g.createRadialGradient(from.x, from.y, 8, from.x, from.y, range);
  grad.addColorStop(0, 'rgba(235,252,255,.85)'); grad.addColorStop(0.5, 'rgba(92,196,242,.5)'); grad.addColorStop(1, 'rgba(92,196,242,.06)');
  g.globalAlpha = 0.85; g.fillStyle = grad; g.beginPath(); g.moveTo(from.x, from.y); g.arc(from.x, from.y, range, dir - half, dir + half); g.closePath(); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) { const k = calm ? (i + 0.5) / 4 : (now * 1.8 + i / 4) % 1; g.globalAlpha = 0.75 * (1 - k); g.beginPath(); g.arc(from.x, from.y, Math.max(6, range * k), dir - half * 0.9, dir + half * 0.9); g.stroke(); }
  g.globalAlpha = 1;
  if (!calm) { const a = dir + (Math.random() - 0.5) * half * 1.8; f.particle({ x: from.x, y: from.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: range / 320, size: 6, color: '#e9fbff' }); }
}

/** Where a small crab is drawn: on its way over from its owner first, then on its post. */
export const minionAt = (m: Minion, alpha: number): At => {
  const k = m.walk > 0 ? Math.min(1, 1 - Math.max(0, m.walkLeft - alpha * TICK) / m.walk) : 1;
  return { x: m.x0 + (m.x - m.x0) * k, y: m.y0 + (m.y - m.y0) * k };
};

/** The one-way line from a mirror to each crab it copies. */
export function drawCopies(g: G, at: At, models: readonly At[], now: number, calm: boolean): void {
  g.lineCap = 'round';
  for (const m of models) {
    g.setLineDash([9, 8]); g.lineDashOffset = calm ? 0 : now * 30;
    for (const [w, c] of [[7, '#1c2646'], [3.4, '#a9ecff']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(m.x, m.y - 14); g.quadraticCurveTo((m.x + at.x) / 2, Math.min(m.y, at.y) - 70, at.x, at.y - 14); g.stroke(); }
    g.setLineDash([]);
    g.strokeStyle = '#a9ecff'; g.lineWidth = 3; g.beginPath(); g.ellipse(m.x, m.y + 6, 32, 23, 0, 0, TAU); g.stroke();
  }
}
/** Over a mirror with nobody to copy. */
export function drawAlone(g: G, x: number, y: number): void {
  g.fillStyle = '#ffdf6b'; g.strokeStyle = '#1b1430'; g.lineWidth = 3; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 11, y + 8); g.lineTo(x - 11, y + 8); g.closePath(); g.stroke(); g.fill();
  g.fillStyle = '#1b1430'; g.fillRect(x - 1.4, y - 4, 2.8, 6); g.fillRect(x - 1.4, y + 3.4, 2.8, 2.6);
}
