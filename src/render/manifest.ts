/** Reads and checks the art pack's manifest. Pure, so the game, the gallery and `assets:check` share it. */

export type Rect = readonly [number, number, number, number];
export interface AssetEntry {
  id: string; kind: string; source: string; rect: Rect; pivot: readonly [number, number];
  muzzle: readonly [number, number] | null; body: readonly [number, number] | null;
  alphaBounds: Rect | null; generator: string | null; qc: string | null; note: string | null;
}
export interface SourceEntry { id: string; path: string; width: number; height: number }
export interface Manifest { sources: Map<string, SourceEntry>; assets: Map<string, AssetEntry>; issues: string[] }

export const GENERATORS = [
  'slow_ring', 'armor_break', 'lightning_branch', 'upgrade_ring', 'coin_glint', 'star_burst', 'boss_warning', 'horn_wave',
  'aura_ring', 'beam_line', 'portal_swirl', 'shield_pips', 'freeze_shell', 'combo_burst', 'wind_streak', 'tide_line',
] as const;

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const nums = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Number.isFinite(x));

export function readManifest(input: unknown): Manifest {
  const out: Manifest = { sources: new Map(), assets: new Map(), issues: [] };
  if (!isObject(input) || !isObject(input.sources) || !isObject(input.assets)) { out.issues.push('manifest: thiếu sources hoặc assets'); return out; }
  for (const [id, s] of Object.entries(input.sources)) {
    if (!isObject(s) || typeof s.path !== 'string' || s.path.includes('..') || typeof s.width !== 'number' || typeof s.height !== 'number') { out.issues.push(`source ${id}: khai báo hỏng`); continue; }
    out.sources.set(id, { id, path: s.path, width: s.width, height: s.height });
  }
  const raw = input.assets;
  for (const id of Object.keys(raw)) {
    const e = resolve(id, raw, out);
    if (typeof e === 'string') out.issues.push(`${id}: ${e}`); else out.assets.set(id, e);
  }
  return out;
}

function resolve(id: string, raw: Raw, m: Manifest): AssetEntry | string {
  const top = raw[id];
  if (!isObject(top)) return 'khai báo hỏng';
  let e = top, crop: number[] | null = null;
  const seen = new Set([id]);
  while (typeof e.alias === 'string') {
    if (seen.has(e.alias)) return 'alias lặp vòng';
    seen.add(e.alias);
    if (!crop && nums(e.cropNormalized, 4)) crop = e.cropNormalized;
    const next = raw[e.alias];
    if (!isObject(next)) return `alias trỏ tới ${e.alias} không có`;
    e = next;
  }
  const qc = isObject(e.qc) ? e.qc : {};
  const base = {
    id, kind: String(top.kind ?? e.kind ?? ''), pivot: (nums(e.pivot, 2) ? e.pivot : [0.5, 0.5]) as unknown as readonly [number, number],
    qc: typeof qc.status === 'string' ? qc.status : null, note: typeof qc.reason === 'string' ? qc.reason : null,
  };
  if (e.source === 'procedural') {
    if (!(GENERATORS as readonly unknown[]).includes(e.generator)) return `generator ${String(e.generator)} không có`;
    return { ...base, source: 'procedural', rect: [0, 0, 0, 0], muzzle: null, body: null, alphaBounds: null, generator: String(e.generator) };
  }
  const s = typeof e.source === 'string' ? m.sources.get(e.source) : undefined;
  if (!s) return `source ${String(e.source)} không có`;
  if (!nums(e.rect, 4)) return 'rect hỏng';
  let [x, y, w, h] = e.rect as [number, number, number, number];
  if (w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > s.width || y + h > s.height) return 'rect ra ngoài ảnh nguồn';
  if (crop) { x += crop[0]! * w; y += crop[1]! * h; w *= crop[2]!; h *= crop[3]!; }
  const a = isObject(e.anchors) ? e.anchors : {};
  return {
    ...base, source: s.id, rect: [x, y, w, h], generator: null,
    muzzle: nums(a.muzzle, 2) ? (a.muzzle as unknown as readonly [number, number]) : null, body: nums(a.body, 2) ? (a.body as unknown as readonly [number, number]) : null,
    alphaBounds: nums(e.alphaBounds, 4) && !crop ? (e.alphaBounds as unknown as Rect) : null,
  };
}

/**
 * Some delivered cells carry a faint, flat backdrop in their alpha channel. If the frame just inside the
 * cell's alpha bounds is mostly see-through-but-not-empty, returns the two alpha levels that remove it.
 * Clean cells return null, so repaired art is used untouched.
 */
export function backdropLevels(alpha: (x: number, y: number) => number, bounds: Rect): [number, number] | null {
  const [x0, y0, x1, y1] = bounds, ring: number[] = [];
  let max = 0;
  for (let y = y0 + 2; y < y1 - 2; y++) for (let x = x0 + 2; x < x1 - 2; x++) {
    const a = alpha(x, y);
    if (a > max) max = a;
    if (x < x0 + 8 || x >= x1 - 8 || y < y0 + 8 || y >= y1 - 8) ring.push(a);
  }
  if (ring.length < 40) return null;
  ring.sort((a, b) => a - b);
  if (ring[ring.length >> 1]! < 12) return null;
  const top = ring[Math.floor(ring.length * 0.97)]!, lo = top + (max - top) * 0.18;
  return [lo, lo + (max - lo) * 0.45];
}
