/**
 * npm run assets:check [-- invasion]
 * Compares the art pack with what the game asks for: files on disk, real PNG sizes, rects, IDs and the artist's own QC marks.
 * Missing or failed art is listed but is not an error, because the game has a fallback for every piece.
 * Broken data (bad rect, wrong size, unreadable file) is an error.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS } from '../src/data/maps';
import { BIOMES, BOSS_IDS, ENEMY_IDS, UNIT_IDS } from '../src/data/types';
import { TILE_OF } from '../src/render/assets';
import { wanted as siegeArt } from '../src/invasion/art';
import { propsOf } from '../src/render/lands';
import { GENERATORS, readManifest } from '../src/render/manifest';

const PACK = process.argv.slice(2).find((a) => /^[a-z]+$/.test(a)) ?? 'td', ROOT = `public/assets/${PACK}`, errors: string[] = [], notes: string[] = [];
const file = join(ROOT, 'manifest.json');
if (!existsSync(file)) { console.log(`Chưa có ${ROOT}/manifest.json. Game chạy bằng hình vẽ thay thế.`); process.exit(0); }

let raw: unknown = null;
try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { errors.push(`manifest không đọc được: ${String(e)}`); }
const m = readManifest(raw);
errors.push(...m.issues);

/** Width, height and alpha flag straight from the PNG header. */
function png(path: string): { w: number; h: number; alpha: boolean } | null {
  const b = readFileSync(path);
  if (b.length < 33 || b.readUInt32BE(0) !== 0x89504e47) return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), alpha: b[25] === 4 || b[25] === 6 };
}
let bytes = 0;
for (const s of m.sources.values()) {
  const path = [join(ROOT, s.path), join('public', s.path), join('public/assets', s.path)].find(existsSync);
  if (!path) { notes.push(`chưa có file: ${s.path}`); continue; }
  bytes += statSync(path).size;
  const p = png(path);
  if (!p) errors.push(`${s.path}: không phải PNG`);
  else if (p.w !== s.width || p.h !== s.height) errors.push(`${s.path}: manifest ghi ${s.width}×${s.height}, file là ${p.w}×${p.h}`);
}

/** The invasion borrows crabs and props from the tower defense, so both packs count as having a picture. */
const borrowed = PACK === 'invasion' ? readManifest(JSON.parse(readFileSync('public/assets/td/manifest.json', 'utf8'))).assets : m.assets;
const group = (name: string, test: RegExp): [string, string[]] => [name, siegeArt().filter((id) => test.test(id))];
const wanted: [string, string[]][] = PACK === 'invasion' ? [group('cua', /^crab_/), group('trùm', /^(boss|guardian|captain|king)_/), group('hiệu ứng', /^fx_/), group('cảnh', /^arena_/), group('trang trí', /^prop_/), group('lính, tháp, thành', /^(?!crab_|boss|guardian|captain|king|fx_|arena_|prop_)/)] : [
  ['dáng cua', UNIT_IDS.flatMap((u) => ['base', 'a', 'b'].flatMap((f) => ['idle', 'impact'].map((p) => `${u}_${f}_${p}`)))],
  ['chân dung', UNIT_IDS.flatMap((u) => ['base', 'a', 'b'].map((f) => `${u}_${f}_portrait`))],
  ['địch', ENEMY_IDS.map((e) => `${e}_idle`)],
  ['trùm', BOSS_IDS.map((b) => `${b}_idle`)],
  ['nền đường', BIOMES.map((b) => TILE_OF[b])],
  ['vật trang trí', [...new Set(Object.values(MAPS).flatMap(propsOf))]],
];
for (const [name, ids] of wanted) {
  const gone = ids.filter((id) => !m.assets.has(id) && !m.assets.has(`prop_${id}`) && !borrowed.has(id));
  console.log(`${name.padEnd(14)} ${ids.length - gone.length}/${ids.length}${gone.length ? `  thiếu: ${gone.join(', ')}` : ''}`);
}
const kinds: Record<string, number> = {};
for (const a of m.assets.values()) kinds[a.kind] = (kinds[a.kind] ?? 0) + 1;
console.log(`\n${m.sources.size} ảnh nguồn, ${m.assets.size} mục (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}), ${(bytes / 1e6).toFixed(1)} MB, ${GENERATORS.length} hiệu ứng vẽ bằng code`);

const failed = [...m.assets.values()].filter((a) => a.qc && a.qc.toLowerCase() !== 'pass');
if (failed.length) {
  console.log(`\nBên vẽ tự đánh dấu chưa đạt (${failed.length}), game vẫn dùng được:`);
  for (const a of failed) console.log(`- ${a.id}: ${a.qc}${a.note ? `, ${a.note}` : ''}`);
}
const listed = new Set([...m.sources.values()].map((s) => s.path.split('/').at(-1)));
const extra = readdirSync(ROOT, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith('.png') && !listed.has(f.name)).map((f) => f.name);
if (extra.length) notes.push(`file không có trong manifest: ${extra.join(', ')}`);
for (const n of notes) console.log(`Lưu ý: ${n}`);
if (PACK === 'invasion') errors.push(...margins());
if (errors.length) { console.error(`\nLỖI (${errors.length}):\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('\nManifest hợp lệ.');

/** Art that touches the edge of its cell shows as a cut line in play. */
function margins(): string[] {
  const out: string[] = [];
  for (const a of m.assets.values()) { const b = a.alphaBounds; if (b && a.kind !== 'scene' && (b[0] < 4 || b[1] < 4 || b[2] > a.rect[2] - 4 || b[3] > a.rect[3] - 4)) out.push(`${a.id}: hình chạm mép ô (${b.join(', ')})`); }
  return out;
}
