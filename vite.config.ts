import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const ASSET_ROOT = join(import.meta.dirname, 'public', 'assets');
/** The packs the two games draw with. Other folders there belong to the archived game: kept in the repo, left out of the build. */
const PACKS = ['td', 'invasion'];

/** Lists the files that really exist, so the game never requests art that is not there. */
function listAssets(): string[] {
  if (!existsSync(ASSET_ROOT)) return [];
  return readdirSync(ASSET_ROOT, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && (f.name.endsWith('.png') || f.name === 'manifest.json'))
    .map((f) => relative(ASSET_ROOT, join(f.parentPath, f.name)).split(sep).join('/'))
    .filter((f) => PACKS.includes(f.split('/')[0]!))
    .sort();
}

function assetInventory(): Plugin {
  const body = () => JSON.stringify({ files: listAssets() });
  return {
    name: 'crab-asset-inventory',
    configureServer(server) {
      server.middlewares.use('/asset_inventory.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body());
      });
      const notify = (file: string) => {
        if (file.startsWith(ASSET_ROOT)) server.ws.send({ type: 'custom', event: 'crab:assets' });
      };
      server.watcher.on('add', notify).on('change', notify).on('unlink', notify);
    },
    // Dropped-in art is picked up by the game itself while in the lobby, without a page reload.
    handleHotUpdate({ file }) {
      return file.split('/').join(sep).startsWith(ASSET_ROOT) ? [] : undefined;
    },
    writeBundle(options) {
      const out = join(options.dir ?? 'dist', 'assets');
      if (existsSync(out)) for (const name of readdirSync(out)) if (!PACKS.includes(name)) rmSync(join(out, name), { recursive: true });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'asset_inventory.json', source: body() });
    },
  };
}

export default defineConfig({
  plugins: [assetInventory()],
  // Relative addresses, so the build also works from a subfolder of any static host.
  base: './',
  // Keeps bundled code apart from the art pack, which owns /assets.
  build: { assetsDir: 'app', target: 'es2022', rollupOptions: { input: Object.fromEntries(['index', 'invasion', 'td', 'gallery'].map((p) => [p, join(import.meta.dirname, `${p}.html`)])) } },
  server: { port: 5173 },
  preview: { port: 4173 },
  test: { include: ['tests/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
