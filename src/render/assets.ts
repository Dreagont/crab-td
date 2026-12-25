import { SKINS, type SkinId } from '../data/rules';
import type { Biome, FoeId, UnitId } from '../data/types';
import { backdropLevels, readManifest, type AssetEntry, type Manifest } from './manifest';

export type Canvas = HTMLCanvasElement;
export interface Sprite {
  image: Canvas;
  /** Pivot inside the image, in image pixels. */
  px: number; py: number;
  w: number; h: number;
  placeholder: boolean;
}
export interface SpriteOptions { flip?: boolean; skin?: SkinId | null; white?: boolean }

export function makeCanvas(w: number, h: number): Canvas {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
export function ctxOf(c: Canvas, readback = false): CanvasRenderingContext2D { return c.getContext('2d', readback ? { willReadFrequently: true } : undefined)!; }

export const TILE_OF: Record<Biome, string> = { reef: 'tile_path_sand', dunes: 'tile_path_stone', frost: 'tile_path_snow', abyss: 'tile_path_basalt', mangrove: 'tile_path_mud', wreck: 'tile_path_plank', volcano: 'tile_path_ash', storm: 'tile_path_slate' };
/** Kinds cut out of their background. Scenes and tiles are opaque on purpose. */
const CUTOUT = new Set(['unit', 'portrait', 'fx']);
/** The same for foes whose tricks show something else than themselves. */
export const ART_OF: Partial<Record<FoeId, readonly string[]>> = { boss_root_mother: ['prop_mangrove_root'], boss_magma_titan: ['prop_rock_volcano', 'fx_ember_burst'], boss_storm_king: ['fx_storm_cloud'] };
/** Art outside a crab's own sheet that its attacks need, fetched only when it is in the squad. */
export const FX_OF: Partial<Record<UnitId, readonly string[]>> = {
  crab_spitter: ['fx_water_jet'], crab_miner: ['trap_mine_idle', 'trap_mine_heavy_idle'], crab_netter: ['fx_net_web'], crab_boomer: ['fx_boomerang_claw'],
  crab_lava: ['fx_fire_patch', 'fx_ember_burst'], crab_hunter: ['fx_mark_sigil'], crab_bubble: ['fx_bubble'], crab_urchin: ['fx_spike_burst'],
  crab_brood: ['minion_crablet_idle', 'minion_guardian_idle'], crab_whirl: ['fx_whirlpool'], crab_hourglass: ['fx_sand_clock'], crab_ronin: ['fx_slash_dash'],
  crab_beacon: ['fx_mark_sigil'], crab_leviathan: ['fx_tidal_wave'], crab_abyss: ['fx_void_orb'],
};
const ROOT = `${import.meta.env.BASE_URL}assets/`;

export class Assets {
  manifest: Manifest = { sources: new Map(), assets: new Map(), issues: [] };
  /** Everything wrong with the pack, in words. Shown in the gallery and in the lobby footer. */
  issues: string[] = [];
  private files: Set<string> | null = null;
  private readonly images = new Map<string, ImageBitmap>();
  private readonly loading = new Map<string, Promise<void>>();
  /** Sheets that cannot be had this session. Their pictures settle for a placeholder instead of waiting forever. */
  private readonly lost = new Set<string>();
  private readonly cells = new Map<string, Canvas>();
  private sprites = new Map<string, Sprite>();
  private version = 0;
  private readonly listeners = new Set<() => void>();
  /** `pack` is the folder in public/assets this one reads from. */
  constructor(readonly pack = 'td') {}

  async open(): Promise<void> {
    this.version++;
    this.issues = [];
    const grab = async (url: string): Promise<unknown> => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    try {
      const inv = await grab(`${import.meta.env.BASE_URL}asset_inventory.json`) as { files?: string[] };
      this.files = Array.isArray(inv.files) ? new Set(inv.files) : null;
    } catch { this.files = null; }
    let raw: unknown = null;
    if (!this.files || this.files.has(`${this.pack}/manifest.json`)) { try { raw = await grab(`${ROOT}${this.pack}/manifest.json`); } catch { raw = null; } }
    this.manifest = raw ? readManifest(raw) : { sources: new Map(), assets: new Map(), issues: [`Chưa có public/assets/${this.pack}/manifest.json`] };
    this.issues.push(...this.manifest.issues);
  }

  /** Re-reads the pack after files changed on disk. Anything already loaded is fetched again when next needed. */
  async reload(): Promise<void> {
    const had = [...this.images.keys()];
    for (const i of this.images.values()) i.close();
    this.images.clear(); this.loading.clear(); this.lost.clear(); this.cells.clear(); this.sprites.clear();
    await this.open();
    await this.load(had);
  }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  entry(id: string): AssetEntry | undefined { return this.manifest.assets.get(id); }
  ready(id: string): boolean { const e = this.entry(id); return !e || this.images.has(e.source) || this.lost.has(e.source) || !this.manifest.sources.has(e.source); }

  /** The real picture is in memory, not a stand-in. */
  drawable(id: string): boolean { const e = this.entry(id); return !!e && this.images.has(e.source); }

  /** Loads source sheets, each at most once. Never rejects: a missing sheet becomes placeholders and an issue. */
  async load(sources: Iterable<string>, progress?: (done: number, total: number) => void): Promise<void> {
    const list = [...new Set(sources)].filter((s) => this.manifest.sources.has(s));
    let done = 0;
    await Promise.all(list.map(async (id) => { await this.loadOne(id); progress?.(++done, list.length); }));
  }
  private loadOne(id: string): Promise<void> {
    const old = this.loading.get(id);
    if (old) return old;
    const s = this.manifest.sources.get(id)!, version = this.version;
    const tell = () => { for (const fn of this.listeners) fn(); };
    const give = (why: string) => { if (version !== this.version) return; this.issues.push(why); this.lost.add(id); tell(); };
    const grab = async () => { const r = await fetch(`${ROOT}${this.pack}/${s.path}`); if (!r.ok) throw new Error(String(r.status)); return createImageBitmap(await r.blob()); };
    const job = (async () => {
      if (this.files && !this.files.has(`${this.pack}/${s.path}`)) { give(`Thiếu ảnh ${s.path}`); return; }
      // Decoded off the main thread; unlike Image.decode() this also finishes while the page is in the background.
      let img: ImageBitmap;
      try {
        // One more try after a short pause covers a hiccup in the connection.
        img = await grab().catch(() => new Promise((r) => setTimeout(r, 1200)).then(grab));
      } catch { give(`Không đọc được ${s.path}`); return; }
      if (version !== this.version) return;
      if (img.width !== s.width || img.height !== s.height) this.issues.push(`${s.path}: cỡ thật ${img.width}×${img.height}, manifest ghi ${s.width}×${s.height}`);
      this.images.set(id, img);
      this.sprites = new Map([...this.sprites].filter(([, v]) => !v.placeholder));
      tell();
    })();
    this.loading.set(id, job);
    return job;
  }

  sourcesOf(ids: Iterable<string>): string[] { return [...new Set([...ids].map((id) => this.entry(id)?.source).filter((s): s is string => !!s && s !== 'procedural'))]; }
  /** `first` is needed before the field can be shown; `later` arrives while the player places the first crab. */
  battleSources(biome: Biome, squad: readonly UnitId[], foes: readonly FoeId[], props: readonly string[]): { first: string[]; later: string[] } {
    const first = this.sourcesOf([...squad.map((u) => `${u}_base_idle`), ...foes.slice(0, 1).map((f) => `${f}_idle`), 'prop_nest', TILE_OF[biome], `arena_${biome}`]);
    const all = this.sourcesOf([...foes.map((f) => `${f}_idle`), ...props.map((p) => `prop_${p}`), 'fx_hit_slash', ...squad.flatMap((u) => FX_OF[u] ?? []), ...foes.flatMap((f) => ART_OF[f] ?? []), ...(biome === 'volcano' ? ['fx_ember_burst'] : [])]);
    return { first, later: all.filter((s) => !first.includes(s)) };
  }

  image(source: string): ImageBitmap | undefined { return this.images.get(source); }

  /** One cell at source resolution, with any leftover backdrop removed. Null while its sheet is not loaded. */
  private cell(e: AssetEntry): Canvas | null {
    const hit = this.cells.get(e.id);
    if (hit) return hit;
    const img = this.images.get(e.source);
    if (!img) return null;
    const [x, y, w, h] = e.rect, c = makeCanvas(w, h), g = ctxOf(c, true);
    g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
    const bounds = e.alphaBounds ?? ([0, 0, c.width, c.height] as const);
    if (CUTOUT.has(e.kind)) {
      const data = g.getImageData(0, 0, c.width, c.height), d = data.data;
      const levels = backdropLevels((px, py) => d[(py * c.width + px) * 4 + 3]!, bounds);
      if (levels) {
        const [lo, hi] = levels, k = 255 / (hi - lo);
        for (let i = 3; i < d.length; i += 4) d[i] = (d[i]! - lo) * k;
        g.putImageData(data, 0, 0);
      }
    }
    this.cells.set(e.id, c);
    return c;
  }

  /** A cell scaled to `size` pixels wide. Results are cached, so per-frame drawing is a plain blit. */
  sprite(id: string, size: number, o: SpriteOptions = {}): Sprite {
    const px = Math.max(4, Math.round(size)), key = `${id}|${px}|${o.flip ? 1 : 0}|${o.skin ?? ''}|${o.white ? 1 : 0}`;
    const hit = this.sprites.get(key);
    if (hit) return hit;
    const e = this.entry(id), cell = e ? this.cell(e) : null;
    const w = px, h = cell ? Math.round((px * cell.height) / cell.width) : px;
    const image = makeCanvas(w, h), g = ctxOf(image);
    g.imageSmoothingQuality = 'high';
    if (o.flip) { g.translate(w, 0); g.scale(-1, 1); }
    if (cell) shrink(g, cell, w, h); else drawPlaceholder(g, id, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const skin = o.skin ? SKINS.find((s) => s.id === o.skin) : null;
    if (skin) tint(image, skin.tint, skin.strength, 'color');
    if (o.white) tint(image, '#fff6dc', 1, 'source-atop');
    const pv = e?.pivot ?? [0.5, 0.828125];
    const s: Sprite = { image, w, h, px: (o.flip ? 1 - pv[0] : pv[0]) * w, py: pv[1] * h, placeholder: !cell };
    this.sprites.set(key, s);
    return s;
  }

  /** Where shots leave the crab, relative to its pivot, as a share of the sprite's width. */
  muzzle(id: string, flip: boolean): readonly [number, number] {
    const e = this.entry(id), m = e?.muzzle ?? [0.68, 0.55], p = e?.pivot ?? [0.5, 0.828125];
    return [(m[0] - p[0]) * (flip ? -1 : 1), m[1] - p[1]];
  }

  /** Drops scaled copies, for example after the window changed size. Source sheets stay. */
  trim(): void { this.sprites.clear(); }
  get stats(): { images: number; sprites: number } { return { images: this.images.size, sprites: this.sprites.size }; }
}

/** Halves step by step, so small sprites stay crisp instead of shimmering. */
function shrink(g: CanvasRenderingContext2D, src: Canvas, w: number, h: number): void {
  let cur = src;
  while (cur.width > w * 2) {
    const half = makeCanvas(cur.width / 2, cur.height / 2), hg = ctxOf(half);
    hg.imageSmoothingQuality = 'high';
    hg.drawImage(cur, 0, 0, half.width, half.height);
    cur = half;
  }
  g.drawImage(cur, 0, 0, w, h);
}

function tint(c: Canvas, color: string, strength: number, mode: GlobalCompositeOperation): void {
  const g = ctxOf(c), keep = makeCanvas(c.width, c.height);
  ctxOf(keep).drawImage(c, 0, 0);
  g.globalCompositeOperation = mode; g.globalAlpha = strength; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(keep, 0, 0);
  g.globalCompositeOperation = 'source-over';
}

const HUE: Record<string, string> = {
  crab_brawler: '#d8493a', crab_guard: '#2f8f83', crab_artillery: '#35508f', crab_hexer: '#7a4a94', crab_frost: '#6db7e8', crab_sand: '#dd9a5c', crab_storm: '#5a50c0', crab_eclipse: '#d8a53a',
  crab_spitter: '#3fa7d6', crab_miner: '#8d7a4c', crab_drummer: '#c2603a', crab_netter: '#5d8a4e', crab_jeweler: '#d6b23c', crab_boomer: '#b9763a', crab_lava: '#d2491f', crab_hunter: '#6f7d3a',
  crab_coral: '#e07f8f', crab_bubble: '#8fc7e6', crab_urchin: '#5b3f7d', crab_mirror: '#a9b8c9', crab_brood: '#c98a6b', crab_whirl: '#2d7fa8', crab_prism: '#b678d8', crab_hourglass: '#c9a25a',
  crab_ronin: '#3b3f55', crab_beacon: '#e8c65a', crab_leviathan: '#1f6f78', crab_abyss: '#3a2a6e', minion: '#d9a06a', trap: '#6b5b3a',
  foe: '#8c3550', boss: '#a4433f', prop: '#8a8f86', fx: '#ffd98a', tile: '#c9a878', arena: '#d9bf8b',
};
/** Labelled stand-in for art that has not arrived: plainly a placeholder, but still readable in play. */
function drawPlaceholder(g: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const key = Object.keys(HUE).find((k) => id.startsWith(k)) ?? 'prop', unit = id.startsWith('crab') || id.startsWith('foe') || id.startsWith('boss');
  g.save();
  g.lineJoin = 'round'; g.lineWidth = w * 0.03; g.strokeStyle = '#141a2e'; g.fillStyle = HUE[key]!;
  if (unit) {
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w * (0.5 + s * 0.3), h * 0.66, w * 0.11, h * 0.13, 0, 0, 7); g.fill(); g.stroke(); }
    g.beginPath(); g.moveTo(w * 0.2, h * 0.62); g.lineTo(w * 0.3, h * 0.34); g.lineTo(w * 0.5, h * 0.24); g.lineTo(w * 0.7, h * 0.34); g.lineTo(w * 0.8, h * 0.62); g.lineTo(w * 0.5, h * 0.8); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff6dc';
    for (const x of [0.43, 0.57]) { g.beginPath(); g.arc(w * x, h * 0.6, w * 0.045, 0, 7); g.fill(); }
  } else { g.globalAlpha = 0.85; g.beginPath(); g.roundRect(w * 0.15, h * 0.25, w * 0.7, h * 0.55, w * 0.1); g.fill(); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = `700 ${Math.max(7, w * 0.09)}px sans-serif`; g.textAlign = 'center';
  g.fillText(id.replace(/^(crab|foe|boss|prop|fx|tile)_/, '').replace(/_(idle|impact)$/, ''), w / 2, h * 0.96, w);
  g.restore();
}
