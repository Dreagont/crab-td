import { ASSET_CONTRACT, type AssetEntry, type AssetKind } from '../data/assets';
import { paintPlaceholder } from './placeholder';

export interface Sprite {
  image: CanvasImageSource;
  width: number;
  height: number;
  pivot: [number, number];
  /** False while the built-in drawing stands in for a missing file. */
  real: boolean;
}

const idByPath = new Map(Object.entries(ASSET_CONTRACT).map(([id, e]) => [e.path, id]));
const KINDS: AssetKind[] = ['unit', 'enemy', 'base', 'scene', 'icon', 'fx'];

/** Reads one manifest entry defensively; anything unusable falls back to the contract. */
function readEntry(id: string, raw: unknown): AssetEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const known = ASSET_CONTRACT[id];
  if (typeof r.path !== 'string' || r.path.includes('..') || /^([a-z]+:|\/)/i.test(r.path)) return null;
  const kind = KINDS.includes(r.kind as AssetKind) ? (r.kind as AssetKind) : known?.kind;
  if (!kind) return null;
  const size = (v: unknown, d: number) => (typeof v === 'number' && v > 0 ? v : d);
  const pv = r.pivot;
  const pivot: [number, number] = Array.isArray(pv) && pv.length === 2 && pv.every((n) => typeof n === 'number' && n >= 0 && n <= 1)
    ? [pv[0] as number, pv[1] as number] : known?.pivot ?? [0.5, 0.5];
  return { path: r.path, kind, width: size(r.width, known?.width ?? 512), height: size(r.height, known?.height ?? 512), pivot };
}

/**
 * Finds sprites by ID. Any missing file, manifest or failed load resolves to a drawn placeholder
 * with the same canvas and pivot, so art can arrive in any order and never affects the simulation.
 */
export class AssetLibrary {
  private readonly real = new Map<string, Sprite>();
  private readonly drawn = new Map<string, Sprite | null>();
  private readonly tints = new Map<string, HTMLCanvasElement>();
  private readonly urls = new Map<string, string>();
  readonly problems: string[] = [];
  /** Tests and the settings screen can force placeholders. */
  forcePlaceholder = false;
  revision = 0;

  async load(bust = false): Promise<void> {
    this.problems.length = 0;
    const stamp = bust ? `?v=${Date.now()}` : '';
    const files = new Set<string>();
    try {
      const res = await fetch('/asset_inventory.json', { cache: 'no-store' });
      if (res.ok) for (const f of ((await res.json()) as { files: string[] }).files) files.add(f);
    } catch { /* no inventory: everything stays a placeholder */ }

    const entries = new Map<string, AssetEntry>();
    for (const [id, e] of Object.entries(ASSET_CONTRACT)) if (files.has(e.path)) entries.set(id, e);
    if (files.has('manifest.json')) {
      try {
        const m = (await (await fetch(`/assets/manifest.json${stamp}`, { cache: 'no-store' })).json()) as { schemaVersion?: number; assets?: Record<string, unknown> };
        if (m.schemaVersion !== 1) this.problems.push(`manifest schemaVersion ${String(m.schemaVersion)} chưa hỗ trợ`);
        else for (const [key, raw] of Object.entries(m.assets ?? {})) {
          const e = readEntry(key, raw);
          if (!e || !files.has(e.path)) { this.problems.push(`${key}: thiếu file hoặc mục manifest sai`); continue; }
          // The path is the contract: packs may label the same file differently (e.g. portraits).
          entries.set(idByPath.get(e.path) ?? key, e);
        }
      } catch { this.problems.push('manifest.json không đọc được'); }
    }

    const next = new Map<string, Sprite>();
    await Promise.all([...entries].map(async ([id, e]) => {
      const img = new Image();
      img.src = `/assets/${e.path}${stamp}`;
      try {
        await img.decode();
        next.set(id, { image: img, width: e.width, height: e.height, pivot: e.pivot, real: true });
      } catch { this.problems.push(`${id}: không mở được ${e.path}`); }
    }));
    this.real.clear();
    for (const [k, v] of next) this.real.set(k, v);
    this.tints.clear();
    this.urls.clear();
    this.revision++;
  }

  /** IDs from the contract that still use a placeholder (optional poses are not counted). */
  missing(): string[] {
    return Object.keys(ASSET_CONTRACT).filter((id) => !/_(run|attack)$/.test(id) && !this.real.has(id));
  }

  has(id: string): boolean { return !this.forcePlaceholder && this.real.has(id); }

  /** `pose` picks an optional pose: real pose file, then real idle, then the drawn pose. */
  sprite(id: string, pose = 'idle'): Sprite | null {
    if (!this.forcePlaceholder) {
      const file = pose === 'idle' ? id : `${id}_${pose.startsWith('run') ? 'run' : pose}`;
      const found = this.real.get(file) ?? this.real.get(id);
      if (found) return found;
    }
    const key = `${id}|${pose}`;
    let s = this.drawn.get(key);
    if (s === undefined) {
      const canvas = paintPlaceholder(id, pose);
      const e = ASSET_CONTRACT[id];
      s = canvas ? { image: canvas, width: canvas.width, height: canvas.height, pivot: e?.pivot ?? [0.5, 0.5], real: false } : null;
      this.drawn.set(key, s);
    }
    return s;
  }

  /** A flat-coloured copy of a sprite for hit flashes. */
  tint(id: string, pose: string, color: string): HTMLCanvasElement | null {
    const s = this.sprite(id, pose);
    if (!s) return null;
    const key = `${id}|${s.real ? 'real' : pose}|${color}|${this.forcePlaceholder}`;
    let c = this.tints.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d')!;
      g.drawImage(s.image, 0, 0, 256, 256);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 256);
      this.tints.set(key, c);
    }
    return c;
  }

  /** Whole figure on a transparent square, for lists and rewards. */
  figureUrl(id: string): string {
    const key = `figure|${id}|${this.forcePlaceholder}`;
    let url = this.urls.get(key);
    if (!url) {
      const s = this.sprite(id);
      if (!s) return '';
      const c = document.createElement('canvas');
      c.width = c.height = 192;
      c.getContext('2d')!.drawImage(s.image, s.width * 0.06, s.height * 0.07, s.width * 0.88, s.height * 0.88, 0, 0, 192, 192);
      url = c.toDataURL();
      this.urls.set(key, url);
    }
    return url;
  }

  /** Close-up that fills a 3:2 frame edge to edge: the icon file if present, else a sprite crop. */
  portraitUrl(id: string): string {
    const key = `portrait|${id}|${this.forcePlaceholder}`;
    let url = this.urls.get(key);
    if (!url) {
      const c = document.createElement('canvas');
      c.width = 288; c.height = 192;
      const g = c.getContext('2d')!;
      const icon = this.has(`icon_${id}`) ? this.sprite(`icon_${id}`) : null, s = icon ?? this.sprite(id);
      // Delivered portraits are a band across the middle of their square canvas.
      const [x, y, w] = icon ? [0.04, 0.2, 0.92] : [0.2, 0.28, 0.76];
      if (s) g.drawImage(s.image, s.width * x, s.height * y, s.width * w, (s.height * w) / 1.5, 0, 0, 288, 192);
      url = c.toDataURL();
      this.urls.set(key, url);
    }
    return url;
  }

  imageUrl(id: string): string {
    const key = `image|${id}|${this.forcePlaceholder}`;
    let url = this.urls.get(key);
    if (!url) {
      const s = this.sprite(id);
      if (!s) return '';
      if (s.real) url = (s.image as HTMLImageElement).src;
      else url = (s.image as HTMLCanvasElement).toDataURL();
      this.urls.set(key, url);
    }
    return url;
  }
}
