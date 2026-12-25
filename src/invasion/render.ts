import { Fx, easeOut } from '../render/fx';
import type { Sprite } from '../render/assets';
import { Terrain, fitView, type View } from '../render/terrain';
import { asMap, type SiegeArt } from './art';
import { CRABS, FOES, HZ, U, type CrabId } from './data';
import type { Crab, Foe, Match, MatchEvent, Nest, Shot } from './sim';

const TAU = Math.PI * 2;
export const NEST_SIZE = 92;
export interface Picked { kind: 'nest' | 'foe' | 'slot'; id: number }
interface Body { y: number; draw: () => void }
interface Corpse { id: string; x: number; y: number; size: number; t: number; max: number; flip: boolean }

/** A picture that swells and fades where something landed. */
interface Puff { id: string; x: number; y: number; size: number; t: number; max: number }

/** Draws a match and never changes it. */
export class SiegeView {
  readonly fx: Fx;
  calm = false;
  private readonly g: CanvasRenderingContext2D;
  private view: View = { scale: 1, x: 0, y: 0, w: 1, h: 1, seenW: 1, seenH: 1 };
  private terrain: Terrain | null = null;
  private corpses: Corpse[] = [];
  private now = 0;
  private shake = 0;
  private top = 0;
  private puffs: Puff[] = [];
  /** Where each fighter leans while it hits something beside the road. */
  private readonly reach = new Map<number, { x: number; y: number }>();

  constructor(readonly canvas: HTMLCanvasElement, private readonly art: SiegeArt, private m: Match) {
    this.g = canvas.getContext('2d')!;
    this.fx = new Fx(art.td);
  }
  setMatch(m: Match): void { this.m = m; this.corpses = []; this.puffs = []; this.reach.clear(); this.fx.clear(); }

  resize(cssW: number, cssH: number, top: number): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    this.canvas.style.width = `${cssW}px`; this.canvas.style.height = `${cssH}px`;
    if (this.terrain && w === this.view.w && h === this.view.h && top === this.top) return;
    this.top = top;
    this.canvas.width = w; this.canvas.height = h;
    this.view = fitView(w, h, { top: Math.round(top * dpr), right: 0, bottom: 0, left: 0 });
    this.art.trim();
    this.paintGround();
  }
  paintGround(): void {
    this.terrain = new Terrain(asMap(this.m.stage), [this.m.path], this.art.td, this.view);
    const g = this.terrain.canvas.getContext('2d')!, { x, w } = this.m.stage.river, [top, bottom] = this.banks(g, x);
    // The river runs over the painted road; planks carry the road back across it.
    const bank = (dx: number, wide: number) => { g.beginPath(); for (let y = top; y <= bottom; y += 12) g.lineTo(x - wide / 2 + Math.sin(y * 0.021) * 9 + dx, y); for (let y = bottom; y >= top; y -= 12) g.lineTo(x + wide / 2 + Math.sin(y * 0.021 + 0.7) * 9 + dx, y); g.closePath(); };
    g.save();
    for (const [grow, color] of [[20, '#c99f5f'], [10, '#fbe9bd'], [0, '#2fa79f']] as const) { g.fillStyle = color; bank(0, w + grow); g.fill(); }
    bank(0, w); g.clip();
    g.strokeStyle = 'rgba(217,255,244,.5)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const y = i * 26 - 10, ox = x + Math.sin(i * 2.4) * w * 0.28; g.beginPath(); g.moveTo(ox - 8, y); g.quadraticCurveTo(ox, y - 5, ox + 8, y); g.stroke(); }
    g.restore();
    const road = this.m.path.nearest(x, 420).y, half = 27, a = x - w / 2 - 16, b = x + w / 2 + 16;
    g.save();
    g.fillStyle = 'rgba(20,26,46,.3)'; g.fillRect(a, road + half - 2, b - a, 9);
    for (let px = a; px < b; px += 9) { g.fillStyle = Math.round((px - a) / 9) % 2 ? '#a97b4d' : '#b98a59'; g.fillRect(px, road - half, 8, half * 2); }
    for (const y of [road - half - 3, road + half - 3]) { g.fillStyle = '#6b4a2c'; g.fillRect(a - 3, y, b - a + 6, 6); for (const px of [a, (a + b) / 2 - 4, b - 8]) { g.fillStyle = '#8a6238'; g.fillRect(px, y - 8, 8, 16); } }
    g.restore();
  }

  /** How far the river runs each way before it meets the painted sea. */
  private banks(g: CanvasRenderingContext2D, x: number): [number, number] {
    const v = this.view, px = Math.round((x - v.x) * v.scale), mid = Math.round((300 - v.y) * v.scale), col = g.getImageData(px, 0, 1, v.h).data;
    const sea = (y: number) => col[y * 4 + 2]! > col[y * 4]! + 30, run = (dir: 1 | -1) => { let y = mid; while (y > 0 && y < v.h - 1 && !(sea(y) && sea(Math.max(0, Math.min(v.h - 1, y + dir * 4))))) y += dir; return y / v.scale + v.y + dir * 14; };
    return [run(-1), run(1)];
  }

  toField(cssX: number, cssY: number): { x: number; y: number } { const k = this.canvas.width / this.canvas.clientWidth; return { x: (cssX * k) / this.view.scale + this.view.x, y: (cssY * k) / this.view.scale + this.view.y }; }
  toScreen(x: number, y: number): { x: number; y: number } { const k = this.canvas.clientWidth / this.canvas.width; return { x: (x - this.view.x) * this.view.scale * k, y: (y - this.view.y) * this.view.scale * k }; }

  /** What a tap at this point means. Reach is generous, since fingers are. */
  pick(x: number, y: number): Picked | null {
    const m = this.m, k = this.canvas.clientWidth / this.canvas.width, finger = Math.max(0, 22 / (this.view.scale * k) - 34);
    let best: Picked | null = null, near = Infinity;
    const offer = (p: Picked, dx: number, dy: number, r: number) => { const d = Math.hypot(dx, dy); if (d < r + finger && d < near) { near = d; best = p; } };
    m.stage.slots.forEach((s, i) => { const n = m.nestAt(i); offer(n ? { kind: 'nest', id: n.id } : { kind: 'slot', id: i }, x - s.at[0], y - s.at[1], 46); });
    for (const f of m.foes) { const s = FOES[f.kind].size; offer({ kind: 'foe', id: f.id }, x - f.x, y - (f.y - s * 0.25), Math.max(20, s * 0.4)); }
    return best;
  }

  // ---- What just happened -----------------------------------------------------------------------

  take(events: readonly MatchEvent[]): void {
    const fx = this.fx, m = this.m;
    for (const e of events) switch (e.type) {
      case 'build': fx.burst(14, e.nest.x, e.nest.y + 14, 90, { color: '#f3dca6', size: 6, life: 0.5 }); fx.ring(e.nest.x, e.nest.y + 8, 52, '#fff3b8', 0.45, { priority: true }); break;
      case 'upgrade': fx.upgradeRing(e.nest.x, e.nest.y); fx.text(e.nest.x, e.nest.y - 52, `Cấp ${e.nest.level}`, '#ffe08a', 18, 0, 0, 1.1); break;
      case 'sell': fx.coinGlint(e.nest.x, e.nest.y - 20); fx.text(e.nest.x, e.nest.y - 30, `+${e.gold}`, '#ffe08a', 18, 0, 0, 1); break;
      case 'strike': {
        const f = e.foe, s = FOES[f.kind].size;
        if (e.crab.kind !== 'thunder' && e.crab.kind !== 'bomb') fx.burst(2, f.x - s * 0.18, f.y - s * 0.25, 90, { color: FOES[f.kind].building ? '#d8cfc0' : '#ffd98a', size: 4, life: 0.25, shape: 'spark' });
        if (e.amount >= 1) fx.number(f.id, f.x, f.y - s * 0.62, e.amount, e.crab.kind === 'galaxy' ? '#c9a6ff' : e.crab.kind === 'thunder' ? '#9fd0ff' : '#fff6dc');
        break;
      }
      case 'chain': fx.lightning(e.points, '#8fb8ff', 5); break;
      case 'boom': {
        const color = e.by === 'galaxy' ? '#a77bff' : e.by === 'slam' ? '#ff7a5e' : '#ffb545';
        fx.ring(e.x, e.y, e.r, color, 0.45, { priority: true, fill: 0.35, width: 7 });
        fx.burst(e.by === 'slam' ? 26 : 14, e.x, e.y, 170, { color: e.by === 'galaxy' ? '#d6c2ff' : '#e8c58a', size: 7, life: 0.5, gravity: 120 });
        if (e.by === 'slam') this.puffs.push({ id: 'fx_slam_shock', x: e.x, y: e.y, size: e.r * 2.3, t: 0, max: 0.6 });
        else if (e.by !== 'galaxy') this.puffs.push({ id: 'fx_cannon_blast', x: e.x, y: e.y - 8, size: e.by === 'bomb' ? 78 : 92, t: 0, max: 0.4 });
        if (e.by !== 'galaxy') fx.decal(e.x, e.y, e.r * 1.3, { alpha: 0.35, max: 3 });
        if (e.by === 'slam' || e.by === 'bomb') this.shake = Math.max(this.shake, e.by === 'slam' ? 0.35 : 0.16);
        break;
      }
      case 'heal': fx.text(e.x, e.y - 26, `+${Math.round(e.amount)}`, '#8ef0a0', 13); fx.burst(3, e.x, e.y - 8, 40, { color: '#8ef0a0', size: 4, life: 0.5, gravity: -60 }); break;
      case 'crab_down': if (e.crab.max > 0) { const d = CRABS[e.crab.kind]; this.corpses.push({ id: `${d.art}_${e.crab.form ? 'a' : 'base'}_idle`, x: e.crab.x, y: e.crab.y, size: d.size, t: 0, max: 0.35, flip: e.crab.tx < 0 }); } this.reach.delete(e.crab.id); break;
      case 'foe_down': {
        const f = e.foe, d = FOES[f.kind];
        if (e.bounty) fx.text(f.x, f.y - d.size * 0.5, `+${e.bounty}`, '#ffe08a', 14, 0, 0, 0.9);
        fx.burst(d.building ? 22 : 8, f.x, f.y - 12, d.building ? 180 : 90, { color: d.building ? '#c9c3b8' : '#e8d3b0', size: d.building ? 9 : 5, life: 0.7, gravity: 320, shape: 'shard' });
        if (d.building || d.size > 100) this.shake = Math.max(this.shake, 0.25);
        if (!d.building) this.corpses.push({ id: `${f.kind}_${d.speed ? 'walk_1' : 'idle'}`, x: f.x, y: f.y, size: d.size, t: 0, max: 0.45, flip: false });
        break;
      }
      case 'captured': { const f = m.stage.zones[e.zone]!, k = f.posts.find((p) => p.kind === f.key)!; fx.starBurst(k.at[0], k.at[1] - 20, 90); fx.ring(k.at[0], k.at[1], 120, '#ffe08a', 0.8, { priority: true }); break; }
      case 'exposed': fx.ring(e.foe.x, e.foe.y - 20, 110, '#ff9c7a', 0.9, { priority: true }); break;
      case 'skill': for (const c of m.crabs) fx.ring(c.x, c.y, 24, e.id === 'shield' ? '#8fd8ff' : '#ff7a5e', 0.5); break;
      case 'spawn': fx.burst(3, e.crab.x, e.crab.y + 6, 50, { color: '#f3dca6', size: 4, life: 0.3 }); break;
      default:
    }
  }

  // ---- One frame --------------------------------------------------------------------------------

  draw(alpha: number, dt: number, picked: Picked | null, buying: CrabId | null): void {
    const g = this.g, v = this.view, m = this.m;
    this.now += dt; this.fx.reduced = this.calm; this.fx.step(dt);
    this.shake = Math.max(0, this.shake - dt);
    const jolt = this.calm ? 0 : Math.sin(this.now * 70) * this.shake * 9;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.terrain) g.drawImage(this.terrain.canvas, 0, 0); else { g.fillStyle = '#eccf90'; g.fillRect(0, 0, v.w, v.h); }
    if (!this.calm) this.terrain?.drawWater(g, this.now, 10);
    g.setTransform(v.scale, 0, 0, v.scale, (-v.x + jolt) * v.scale, -v.y * v.scale);
    this.marks(picked, buying);
    this.fx.drawUnder(g);
    for (const s of m.shots) if (s.kind !== 'arrow') this.warning(s, alpha);
    const list: Body[] = [];
    for (const d of m.stage.decor) list.push({ y: d.y, draw: () => { this.shadow(d.x, d.y, d.size * 0.36, 0.2); this.put(this.sprite(`prop_${d.id}`, d.size, !!d.flip), d.x, d.y + 3); } });
    for (const r of m.ruins) { const size = FOES[r.kind].size; list.push({ y: r.y - 6, draw: () => { g.globalAlpha = 0.9; this.put(this.sprite(`${r.kind}_broken`, size), r.x, r.y + 12); g.globalAlpha = 1; } }); }
    m.stage.zones.forEach((z, i) => { if (i === m.stage.zones.length - 1) return; const k = z.posts.find((p) => p.kind === z.key)!; list.push({ y: k.at[1] - 34, draw: () => this.put(this.sprite(i < m.zone ? 'prop_flag_crab' : 'prop_flag_shell', 62), k.at[0] + 6, k.at[1] - 32) }); });
    for (const n of m.nests) list.push({ y: n.y + 16, draw: () => this.nest(n, alpha) });
    for (const c of m.crabs) list.push({ y: c.y, draw: () => this.crab(c, alpha, dt) });
    for (const f of m.foes) list.push({ y: f.y + (FOES[f.kind].building ? 6 : 0), draw: () => this.foe(f, alpha) });
    for (const c of this.corpses) { c.t += dt; list.push({ y: c.y, draw: () => { const k = Math.min(1, c.t / c.max); g.globalAlpha = 1 - k; this.put(this.sprite(c.id, c.size, c.flip, k < 0.2), c.x, c.y + 8, 1 + k * 0.2, Math.max(0.08, 1 - easeOut(k) * 0.8)); g.globalAlpha = 1; } }); }
    this.corpses = this.corpses.filter((c) => c.t < c.max);
    list.sort((a, b) => a.y - b.y);
    for (const b of list) b.draw();
    this.air(alpha);
    for (const p of this.puffs) { p.t += dt; const k = Math.min(1, p.t / p.max), s = 0.55 + 0.5 * easeOut(k); g.globalAlpha = 1 - k * k; this.put(this.sprite(p.id, p.size), p.x, p.y, s, s); g.globalAlpha = 1; }
    this.puffs = this.puffs.filter((p) => p.t < p.max);
    this.fx.drawOver(g);
    for (const f of m.foes) this.bar(f);
    this.fx.drawTexts(g);
    if (this.reach.size > 600) this.reach.clear();
  }

  private sprite(id: string, size: number, flip = false, white = false): Sprite { return this.art.sprite(id, size * this.view.scale, { flip, white }); }
  private put(s: Sprite, x: number, y: number, kx = 1, ky = 1, rot = 0): void {
    const g = this.g, k = 1 / this.view.scale;
    if (rot || kx !== 1 || ky !== 1) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(k * kx, k * ky); g.drawImage(s.image, -s.px, -s.py); g.restore(); } else g.drawImage(s.image, x - s.px * k, y - s.py * k, s.w * k, s.h * k);
  }
  private shadow(x: number, y: number, rx: number, alpha = 0.24): void { const g = this.g; g.globalAlpha = alpha; g.fillStyle = '#10182c'; g.beginPath(); g.ellipse(x, y, rx, rx * 0.36, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }

  private marks(picked: Picked | null, buying: CrabId | null): void {
    const g = this.g, m = this.m, pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.now * 5);
    m.stage.slots.forEach((s, i) => {
      if (m.nestAt(i)) return;
      const open = m.open(i), [x, y] = s.at;
      g.globalAlpha = open ? 1 : 0.35;
      this.put(this.sprite('prop_slot_pad', 104), x, y + 38);
      if (open) {
        const hot = buying || (picked?.kind === 'slot' && picked.id === i);
        if (hot) { g.globalAlpha = 0.5 + pulse * 0.5; g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y + 6, 42 + pulse * 3, 26 + pulse * 2, 0, 0, TAU); g.stroke(); }
        g.globalAlpha = 0.85; g.strokeStyle = '#8a5a33'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 9, y + 6); g.lineTo(x + 9, y + 6); g.moveTo(x, y - 3); g.lineTo(x, y + 15); g.stroke();
      }
      g.globalAlpha = 1;
    });
    if (picked?.kind === 'foe') {
      const f = m.foes.find((o) => o.id === picked.id), range = f ? FOES[f.kind].range * U : 0;
      if (f && range) { g.fillStyle = 'rgba(255,111,94,.14)'; g.strokeStyle = '#ff6f5e'; g.lineWidth = 2.5; g.beginPath(); g.arc(f.x, f.y, range, 0, TAU); g.fill(); g.stroke(); }
    }
    if (picked?.kind === 'nest') { const n = m.nest(picked.id); if (n) { g.strokeStyle = '#fff3b8'; g.lineWidth = 4; g.beginPath(); g.ellipse(n.x, n.y + 12, 48, 24, 0, 0, TAU); g.stroke(); } }
  }

  /** The circle fills up until the blow lands. */
  private warning(s: Shot, alpha: number): void {
    const g = this.g, k = Math.min(1, (this.m.tick - s.born + alpha) / (s.at - s.born));
    g.fillStyle = 'rgba(226,60,48,.2)'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(226,60,48,.34)'; g.beginPath(); g.arc(s.x, s.y, s.r * k, 0, TAU); g.fill();
    g.strokeStyle = '#d9402f'; g.lineWidth = s.kind === 'slam' ? 5 : 3; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.stroke();
  }

  private nest(n: Nest, alpha: number): void {
    const g = this.g, m = this.m, age = (m.tick - n.born + alpha) / HZ, pop = this.calm || age > 0.35 ? 1 : 0.6 + 0.4 * easeOut(age / 0.35) + Math.sin((age / 0.35) * Math.PI) * 0.12;
    const full = m.alive(n.id) >= CRABS[n.crab].cap, size = NEST_SIZE * (1 + (n.level - 1) * 0.035);
    this.put(this.sprite(`nest_${n.crab}`, size), n.x, n.y + 18, pop, pop);
    for (let i = 0; i < n.level; i++) { g.fillStyle = '#ffd34d'; g.strokeStyle = '#141a2e'; g.lineWidth = 2; g.beginPath(); g.arc(n.x + (i - (n.level - 1) / 2) * 11, n.y + 30, 4.2, 0, TAU); g.fill(); g.stroke(); }
    // How long until the next one; a full nest says so.
    const wait = CRABS[n.crab].spawn * HZ * (n.level >= 4 ? 0.8 : 1), k = full ? 1 : 1 - Math.max(0, n.clock - alpha) / wait;
    g.fillStyle = 'rgba(16,26,46,.8)'; g.beginPath(); g.roundRect(n.x - 24, n.y + 38, 48, 7, 3); g.fill();
    g.fillStyle = full ? '#9fb3bf' : '#8ef0a0'; g.beginPath(); g.roundRect(n.x - 22.5, n.y + 39.5, 45 * Math.max(0.04, k), 4, 2); g.fill();
  }

  private crab(c: Crab, alpha: number, dt: number): void {
    const def = CRABS[c.kind], m = this.m, g = this.g, x = c.px + (c.x - c.px) * alpha, y = c.py + (c.y - c.py) * alpha;
    const since = (m.tick - c.hitAt + alpha) / HZ, hurt = m.tick - c.hurtAt < 3, walking = Math.hypot(c.x - c.px, c.y - c.py) > 0.05;
    // Those who fight something beside the road step out toward it.
    const lean = this.reach.get(c.id) ?? { x: 0, y: 0 }, foe = c.target ? m.foes.find((f) => f.id === c.target) : undefined;
    let gx = 0, gy = 0;
    if (foe && def.range < 8) { const dx = foe.x - x, dy = foe.y - y, d = Math.hypot(dx, dy) || 1, go = Math.max(0, d - FOES[foe.kind].size * 0.3 - (c.id % 5) * 5); if (FOES[foe.kind].building && !FOES[foe.kind].blocks) { gx = (dx / d) * go; gy = (dy / d) * go + ((c.id % 7) - 3) * 4; gx += ((c.id % 9) - 4) * 6; } }
    const ease = Math.min(1, dt * 5);
    lean.x += (gx - lean.x) * ease; lean.y += (gy - lean.y) * ease; this.reach.set(c.id, lean);
    const px = x + lean.x, py = y + lean.y, face = foe ? (foe.x < px - 4 ? -1 : 1) : c.tx, hit = since >= 0 && since < 0.22;
    const beat = this.now * def.speed * 1.1 + c.id * 1.7, hop = this.calm || !walking ? 0 : Math.abs(Math.sin(beat)), roll = this.calm || !walking ? 0 : Math.sin(beat) * 0.07;
    const punch = hit && !this.calm ? Math.sin((since / 0.22) * Math.PI) * (def.range < 8 ? 7 : -4) : 0;
    this.shadow(px, py + 4, def.size * 0.32, 0.22);
    if (m.on('frenzy')) { g.globalAlpha = 0.35; g.fillStyle = '#ff5a3c'; g.beginPath(); g.ellipse(px, py + 4, def.size * 0.42, def.size * 0.17, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    this.put(this.sprite(`${def.art}_${c.form ? 'a' : 'base'}_${hit ? 'impact' : 'idle'}`, def.size, face < 0, hurt), px + punch * face, py + 8 - hop * 3, 1, 1, roll);
    if (m.on('shield')) { g.globalAlpha = 0.55; g.strokeStyle = '#8fd8ff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py - def.size * 0.2, def.size * 0.46, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (c.hp < c.max - 0.5) { const w = def.size * 0.6; g.fillStyle = 'rgba(16,26,46,.8)'; g.fillRect(px - w / 2, py - def.size * 0.62, w, 4); g.fillStyle = '#8ef0a0'; g.fillRect(px - w / 2 + 0.7, py - def.size * 0.62 + 0.8, (w - 1.4) * Math.max(0, c.hp / c.max), 2.4); }
  }

  private foe(f: Foe, alpha: number): void {
    const def = FOES[f.kind], m = this.m, x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha, since = (m.tick - f.hitAt + alpha) / HZ, hurt = m.tick - f.hurtAt < 2;
    const moving = Math.hypot(f.x - f.px, f.y - f.py) > 0.05, slam = f.kind === 'king' ? m.shots.find((s) => s.kind === 'slam') : undefined;
    this.shadow(x, y + 4, def.size * (def.building ? 0.38 : 0.3));
    if (def.building) {
      const kick = since < 0.2 && !this.calm ? (1 - since / 0.2) * 4 : 0, s = this.sprite(f.kind, def.size, false, hurt && !this.calm);
      this.put(s, x + kick, y + (f.kind === 'castle_core' ? 22 : 12));
      if (m.immune(f) && f.zone === m.zone) { const g = this.g; g.globalAlpha = 0.35 + (this.calm ? 0 : Math.sin(this.now * 3) * 0.1); g.strokeStyle = '#8fd8ff'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y - 34, 92, 84, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
      return;
    }
    const pose = def.speed ? (since < 0.25 ? 'attack' : moving && Math.floor(this.now * 6 + f.id) % 2 ? 'walk_2' : 'walk_1') : since < 0.35 ? 'attack' : 'idle';
    // A raised hammer is the second warning, next to the circle.
    const up = slam && !this.calm ? Math.sin(Math.min(1, (m.tick - slam.born) / (slam.at - slam.born)) * Math.PI) * 12 : 0;
    const breath = this.calm ? 0 : Math.sin(this.now * 2.4 + f.id) * 0.012;
    this.put(this.sprite(`${f.kind}_${pose}`, def.size, false, hurt), x, y + 8 - up, 1 - breath, 1 + breath);
  }

  private air(alpha: number): void {
    const m = this.m;
    for (const s of m.shots) {
      const k = Math.min(1, (m.tick - s.born + alpha) / (s.at - s.born));
      if (s.kind === 'arrow') {
        const c = m.crabs.find((o) => o.id === s.target), tx = c?.x ?? s.x, ty = (c?.y ?? s.y) - 10, x = s.x0 + (tx - s.x0) * k, y = s.y0 + (ty - s.y0) * k, a = Math.atan2(ty - s.y0, tx - s.x0);
        this.put(this.sprite('fx_arrow', 30), x, y, 1, 1, a + Math.PI);
      } else if (s.kind === 'cannon') {
        const x = s.x0 + (s.x - s.x0) * k, y = s.y0 + (s.y - s.y0) * k - Math.sin(k * Math.PI) * 60;
        this.shadow(s.x0 + (s.x - s.x0) * k, s.y0 + 40 + (s.y - s.y0 - 40) * k, 9);
        this.put(this.sprite('fx_cannonball', 20), x, y, 1, 1, this.calm ? 0 : k * 9);
      }
    }
  }

  private bar(f: Foe): void {
    const m = this.m, def = FOES[f.kind], big = def.size > 100;
    if (f.zone !== m.zone || (!big && f.hp >= f.max)) return;
    const g = this.g, w = big ? 92 : def.building ? 54 : 32, h = big ? 9 : 5, x = f.x - w / 2, y = f.y - def.size * (f.kind === 'castle_core' ? 0.66 : 0.78);
    g.fillStyle = 'rgba(16,26,46,.88)'; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
    g.fillStyle = m.immune(f) ? '#8fd8ff' : '#ff6f5e'; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, Math.max(0, (w - 3) * Math.max(0, f.hp / f.max)), h - 3, 2); g.fill();
  }
}
