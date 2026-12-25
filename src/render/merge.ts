/** Folding a delivery of new art into the pack's manifest. Pure, so the script and the tests share it. */

type Entry = Record<string, unknown> & { replace?: boolean };
export interface RawManifest { sources: Record<string, Entry>; assets: Record<string, Entry>; [k: string]: unknown }
export interface Merged { manifest: RawManifest; added: string[]; replaced: string[]; refused: string[] }

/** Procedural effects the art pack leaves to code, so the gallery and the checks list them too. */
export const NEW_GENERATORS = ['aura_ring', 'beam_line', 'portal_swirl', 'shield_pips', 'freeze_shell', 'combo_burst', 'wind_streak', 'tide_line'] as const;

const bare = ({ replace: _, ...e }: Entry): Entry => e;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * `ok(path)` says whether a picture is really there and has the declared size; anything resting on a missing one is left out.
 * An ID that already exists is only taken over when the delivery marks it with `replace`, or when an earlier merge brought it in.
 */
export function mergeManifest(base: RawManifest, more: RawManifest, ok: (path: string, width: number, height: number) => boolean, generators: readonly string[] = NEW_GENERATORS): Merged {
  const out: RawManifest = { ...base, sources: { ...base.sources }, assets: { ...base.assets } };
  const mine = new Set(Array.isArray(base.delivered) ? (base.delivered as string[]) : []);
  const added: string[] = [], replaced: string[] = [], refused: string[] = [], missing = new Set<string>();
  const put = (kind: 'sources' | 'assets', id: string, e: Entry) => {
    const key = `${kind}/${id}`, old = base[kind][id];
    if (old && same(old, bare(e))) { mine.add(key); return; }
    if (old && !e.replace && !mine.has(key)) { refused.push(`${id}: đã có, file giao không ghi replace`); return; }
    out[kind][id] = bare(e);
    mine.add(key);
    (old ? replaced : added).push(id);
  };
  for (const [id, s] of Object.entries(more.sources)) {
    if (typeof s.path !== 'string' || !ok(s.path, Number(s.width), Number(s.height))) { missing.add(id); refused.push(`${id}: chưa có ảnh ${String(s.path)}`); continue; }
    put('sources', id, s);
  }
  const waits = (e: Entry | undefined, depth = 0): boolean => !e || depth > 4 || (typeof e.source === 'string' && missing.has(e.source)) || (typeof e.alias === 'string' && waits(more.assets[e.alias] ?? base.assets[e.alias], depth + 1));
  for (const [id, e] of Object.entries(more.assets)) if (waits(e)) refused.push(`${id}: chờ ảnh nguồn`); else put('assets', id, e);
  for (const g of generators) out.assets[`fx_${g}`] ??= { kind: 'fx', source: 'procedural', generator: g };
  out.delivered = [...mine].sort();
  return { manifest: out, added, replaced, refused };
}
