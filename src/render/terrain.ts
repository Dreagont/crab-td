import { PLACE } from '../data/rules';
import type { Biome, MapDef } from '../data/types';
import type { Path } from '../sim/path';
import { TILE_OF, ctxOf, makeCanvas, type Assets, type Canvas } from './assets';
import { paintMud } from './lands';

export interface View {
  /** Backing-store pixels per world unit. */
  scale: number;
  /** World point at the canvas origin. */
  x: number; y: number;
  /** Backing-store size. */
  w: number; h: number;
  /** The part of the canvas no panel covers. */
  seenW: number; seenH: number;
}
export interface Insets { top: number; right: number; bottom: number; left: number }

/** Fits the whole 1000x600 field, with room for tall props, inside what the HUD leaves free. */
export function fitView(w: number, h: number, inset: Insets): View {
  const pad = { l: 8, r: 8, t: 34, b: 14 };
  const aw = Math.max(40, w - inset.left - inset.right), ah = Math.max(40, h - inset.top - inset.bottom);
  const scale = Math.min(aw / (1000 + pad.l + pad.r), ah / (600 + pad.t + pad.b));
  const left = inset.left + (aw - (1000 + pad.l + pad.r) * scale) / 2 + pad.l * scale;
  const top = inset.top + (ah - (600 + pad.t + pad.b) * scale) / 2 + pad.t * scale;
  return { scale, x: -left / scale, y: -top / scale, w, h, seenW: w - inset.right, seenH: h - inset.bottom };
}

const LOOK: Record<Biome, { ground: string; edge: string; rim: string; shade: string; shadeAlpha: number; light: string; chevron: string }> = {
  reef: { ground: '#eccf90', edge: '#8a5a33', rim: '#fbe9bd', shade: '#b4763c', shadeAlpha: 0.3, light: '#d9fff4', chevron: '#8a5a33' },
  dunes: { ground: '#e5a24c', edge: '#6f4426', rim: '#ffd493', shade: '#c08a55', shadeAlpha: 0.34, light: '#d9fff4', chevron: '#5c3a22' },
  frost: { ground: '#bfe6f3', edge: '#3b6f9c', rim: '#ffffff', shade: '#86b4d8', shadeAlpha: 0.22, light: '#f2fffb', chevron: '#2f6592' },
  abyss: { ground: '#3d5a84', edge: '#131c3c', rim: '#8d9bd6', shade: '#1d2450', shadeAlpha: 0.16, light: '#7fe9e0', chevron: '#c6cdfb' },
  mangrove: { ground: '#c09662', edge: '#4a2a18', rim: '#e6bd86', shade: '#7a4726', shadeAlpha: 0.1, light: '#d9fff4', chevron: '#ffd9a6' },
  wreck: { ground: '#c9bda8', edge: '#3a2618', rim: '#e2c79a', shade: '#6b4a2c', shadeAlpha: 0.1, light: '#d9fff4', chevron: '#ffe3b0' },
  volcano: { ground: '#a58a86', edge: '#2c1f26', rim: '#d8b9b0', shade: '#3a3138', shadeAlpha: 0.18, light: '#ffd9a0', chevron: '#ffc48f' },
  storm: { ground: '#b7cf95', edge: '#27384e', rim: '#cfe0ee', shade: '#3f5a78', shadeAlpha: 0.12, light: '#f2fffb', chevron: '#dcecff' },
};
export const lookOf = (b: Biome) => LOOK[b];

export function tracePath(g: CanvasRenderingContext2D, p: Path): void {
  g.beginPath();
  for (const leg of p.legs) leg.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
}

/** Static ground: scene, road and road edges, drawn once per map and window size. */
export class Terrain {
  readonly canvas: Canvas;
  private water: Canvas | null = null;
  private readonly wet: Canvas;
  private lastWater = -1;
  readonly biome: Biome;

  /** `rest` are roads the map has but nobody walks right now: the water covers them. */
  constructor(readonly map: MapDef, readonly paths: readonly Path[], assets: Assets, readonly view: View, private readonly rest: readonly Path[] = []) {
    this.biome = map.biome;
    this.canvas = makeCanvas(view.w, view.h);
    const g = ctxOf(this.canvas), look = LOOK[map.biome];
    g.imageSmoothingQuality = 'high';
    g.fillStyle = look.ground; g.fillRect(0, 0, view.w, view.h);
    const img = assets.image(`arena_${map.biome}`);
    if (img) this.scene(g, img);
    this.wet = makeCanvas(320, Math.max(2, Math.round((320 * view.h) / view.w)));
    if (img && map.biome !== 'abyss') this.water = waterMask(this.canvas, this.wet.width, this.wet.height);
    g.setTransform(view.scale, 0, 0, view.scale, -view.x * view.scale, -view.y * view.scale);
    paintMud(g, map);
    this.sunken(g);
    this.road(g, assets);
  }

  /** A road left to the water: its shape still shows, so the way it takes at the next tide is no surprise. */
  private sunken(g: CanvasRenderingContext2D): void {
    if (!this.rest.length) return;
    const line = (width: number, style: string, alpha: number) => { g.globalAlpha = alpha; g.strokeStyle = style; g.lineWidth = width; for (const p of this.rest) { tracePath(g, p); g.stroke(); } };
    g.lineJoin = 'round'; g.lineCap = 'round';
    line(PLACE.pathHalf * 2 + 4, '#d9fff2', 0.4); line(PLACE.pathHalf * 2, '#3b8d86', 0.72);
    g.setLineDash([2, 18]); line(5, '#d9fff2', 0.5); g.setLineDash([]);
    g.globalAlpha = 1;
  }

  /**
   * The painted scene is wider than the field. Its left half is laid against the left edge and its right half
   * against the right edge, blended over the quiet middle, so all four decorated corners stay in sight.
   */
  private scene(g: CanvasRenderingContext2D, img: ImageBitmap): void {
    const v = this.view, k = Math.max(v.seenW / img.width, v.seenH / img.height, (1120 * v.scale) / img.width);
    const w = img.width * k, h = img.height * k, spare = w - v.seenW, y = (v.seenH - h) / 2, hide = Math.min(spare / 2, w * 0.02);
    g.drawImage(img, -hide, y, w, h);
    if (spare > w * 0.04) {
      const c = makeCanvas(v.seenW, v.h), o = ctxOf(c), fade = o.createLinearGradient(v.seenW * 0.3, 0, v.seenW * 0.7, 0);
      o.imageSmoothingQuality = 'high';
      o.drawImage(img, v.seenW - w + hide, y, w, h);
      fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000');
      o.globalCompositeOperation = 'destination-in'; o.fillStyle = fade; o.fillRect(0, 0, c.width, c.height);
      g.drawImage(c, 0, 0);
    }
  }

  private road(g: CanvasRenderingContext2D, assets: Assets): void {
    const look = LOOK[this.biome], wide = PLACE.pathHalf * 2;
    g.lineJoin = 'round'; g.lineCap = 'round';
    const each = (fn: (p: Path) => void) => this.paths.forEach(fn);
    const line = (width: number, style: string | CanvasPattern, alpha: number, dy = 0) => {
      g.globalAlpha = alpha; g.strokeStyle = style; g.lineWidth = width;
      each((p) => { g.save(); g.translate(0, dy); tracePath(g, p); g.stroke(); g.restore(); });
    };
    line(wide + 16, look.edge, 0.14, 3);
    line(wide + 7, look.edge, 0.62, 2);
    line(wide + 4, look.rim, 0.75, -1.5);
    line(wide + 1, look.edge, 0.5);
    const tile = this.tile(g, assets);
    line(wide - 1, tile ?? look.shade, 1);
    line(wide - 1, look.shade, look.shadeAlpha);
    // Worn centre, so the direction of travel reads even without units on the road.
    line(wide - 18, look.rim, 0.16);
    g.globalAlpha = 1;
  }

  /** Delivered tiles do not match at their edges, so each copy is mirrored against its neighbours. */
  private tile(g: CanvasRenderingContext2D, assets: Assets): CanvasPattern | null {
    const e = assets.entry(TILE_OF[this.biome]), img = e && assets.image(e.source);
    if (!e || !img) return null;
    const size = Math.max(16, Math.round(150 * this.view.scale)), c = makeCanvas(size * 2, size * 2), t = ctxOf(c), [x, y, w, h] = e.rect;
    t.imageSmoothingQuality = 'high';
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      t.setTransform(sx, 0, 0, sy, sx > 0 ? 0 : size * 2, sy > 0 ? 0 : size * 2);
      t.drawImage(img, x + 2, y + 2, w - 4, h - 4, 0, 0, size, size);
    }
    const p = g.createPattern(c, 'repeat');
    p?.setTransform(new DOMMatrix().scale(1 / this.view.scale));
    return p;
  }

  /** Moving light on the scene's own water. Redrawn a few times a second at low resolution, then stretched. */
  drawWater(g: CanvasRenderingContext2D, now: number, fps: number, at = { x: 0, y: 0, w: this.view.w, h: this.view.h }): void {
    if (!this.water || fps <= 0) return;
    const frame = Math.floor(now * fps);
    if (frame !== this.lastWater) {
      this.lastWater = frame;
      const c = this.wet, w = ctxOf(c), t = frame / fps, tile = caustics();
      const wash = (dx: number, dy: number, k: number) => {
        const p = w.createPattern(tile, 'repeat')!;
        p.setTransform(new DOMMatrix().translate(dx, dy).scale(k));
        w.fillStyle = p; w.fillRect(0, 0, c.width, c.height);
      };
      w.globalCompositeOperation = 'source-over'; w.clearRect(0, 0, c.width, c.height);
      wash(t * 3.2, t * 1.7, 0.5);
      w.globalCompositeOperation = 'destination-in'; wash(-t * 2.4, t * 2.1, 0.62);
      w.globalCompositeOperation = 'source-in'; w.fillStyle = LOOK[this.biome].light; w.fillRect(0, 0, c.width, c.height);
      w.globalCompositeOperation = 'destination-in'; w.drawImage(this.water, 0, 0);
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.62;
    g.drawImage(this.wet, at.x, at.y, at.w, at.h);
    g.restore();
  }
}

/** Finds the painted water by colour, once, on a small copy of the scene. */
function waterMask(scene: Canvas, w: number, h: number): Canvas {
  const c = makeCanvas(w, h), g = ctxOf(c, true);
  g.drawImage(scene, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!, gr = d[i + 1]!, b = d[i + 2]!, max = Math.max(r, gr, b), sat = max ? (max - Math.min(r, gr, b)) / max : 0;
    const water = gr - r > 34 && b - r > 22 && gr > b - 22 && sat > 0.33;
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = water ? 255 : 0;
  }
  g.putImageData(img, 0, 0);
  return c;
}

let causticTile: Canvas | null = null;
/** Seamless web of light, from warped waves whose periods all divide the tile. */
function caustics(): Canvas {
  if (causticTile) return causticTile;
  const n = 128, c = makeCanvas(n, n), g = ctxOf(c), img = g.createImageData(n, n), q = (Math.PI * 2) / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x * q + 0.9 * Math.sin(y * q * 2 + 1), v = y * q + 0.9 * Math.sin(x * q * 2 + 2.2);
    const a = Math.abs(Math.sin(u * 2 + Math.sin(v * 3))) , b = Math.abs(Math.sin(v * 2 + Math.cos(u * 3)));
    const i = (y * n + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = 255 * Math.min(1, (1 - Math.min(a, b)) ** 3 * 1.25);
  }
  g.putImageData(img, 0, 0);
  return (causticTile = c);
}
