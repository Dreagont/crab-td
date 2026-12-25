/**
 * npm run assets:merge [-- invasion]
 * Folds manifest.additions.json of a pack (public/assets/td unless named) into its manifest.json. Only the manifest is written; pictures are never touched.
 * Safe to run again after every delivery.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readManifest } from '../src/render/manifest';
import { mergeManifest, type RawManifest } from '../src/render/merge';

const PACK = process.argv.slice(2).find((a) => /^[a-z]+$/.test(a)) ?? 'td', ROOT = `public/assets/${PACK}`, BASE = join(ROOT, 'manifest.json'), MORE = join(ROOT, 'manifest.additions.json');
if (!existsSync(MORE)) { console.log('Chưa có manifest.additions.json, không có gì để gộp.'); process.exit(0); }
const read = (p: string): RawManifest => {
  let v: RawManifest;
  try { v = JSON.parse(readFileSync(p, 'utf8')) as RawManifest; } catch (e) { console.error(`${p} không đọc được, để nguyên: ${String(e)}`); process.exit(1); }
  if (!v.sources || !v.assets) { console.error(`${p}: thiếu sources hoặc assets`); process.exit(1); }
  return v;
};
const sized = (path: string, w: number, h: number): boolean => {
  const file = join(ROOT, path);
  if (path.includes('..') || !existsSync(file)) return false;
  const b = readFileSync(file);
  return b.length > 33 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(16) === w && b.readUInt32BE(20) === h;
};
const r = mergeManifest(read(BASE), read(MORE), sized, PACK === 'td' ? undefined : []), issues = readManifest(r.manifest).issues;
if (issues.length) { console.error(`Gộp xong lại hỏng nên không ghi:\n- ${issues.join('\n- ')}`); process.exit(1); }
writeFileSync(BASE, `${JSON.stringify(r.manifest, null, 2)}\n`);
console.log(`Thêm ${r.added.length} mục, thay ${r.replaced.length}, bỏ qua ${r.refused.length}.`);
for (const x of r.refused) console.log(`- ${x}`);
