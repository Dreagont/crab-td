/**
 * npm run build && npm run perf
 * Run it alone: anything else using the processor or the graphics card spoils the numbers.
 *  1. Download size and time until the first battle is playable, then until the lobby is.
 *  2. Three minutes of the heaviest field the rules allow: 18 level-5 crabs, 150 foes, every effect, quality High.
 *  3. Memory after ten rounds of battle, retry and lobby.
 * The heavy field is a staged test scene. It uses a throwaway browser profile and says nothing about balance.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = join(import.meta.dirname, '..'), DIST = join(ROOT, 'dist'), OUT = join(ROOT, 'artifacts');
const MINUTES = Number(process.argv.slice(2).find((a) => a !== '--') ?? 3);
mkdirSync(join(OUT, 'screens'), { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const file = normalize(join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html'));
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const HOME = `http://127.0.0.1:${server.address().port}/td.html?debug=1`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const report = { date: new Date().toISOString(), browser: `Chrome ${browser.version()} headless`, cpu: cpus()[0].model, cores: cpus().length, memoryGB: Math.round(totalmem() / 2 ** 30) };

async function fresh(viewport, scale = 1) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  const net = { bytes: 0, files: 0 };
  cdp.on('Network.loadingFinished', (e) => { net.bytes += e.encodedDataLength; net.files++; });
  return { ctx, page, cdp, net };
}
const mb = (n) => Number((n / 1e6).toFixed(2));
const ready = (page) => page.waitForFunction(() => window.__crab && !document.querySelector('main.battle')?.classList.contains('loading'));

// ---- 1. Loading ---------------------------------------------------------------------------------
{
  const { ctx, page, net } = await fresh({ width: 1280, height: 720 });
  const t0 = performance.now();
  await page.goto(HOME);
  await page.waitForFunction(() => window.__crab);
  const shell = { seconds: Number(((performance.now() - t0) / 1000).toFixed(2)), mb: mb(net.bytes) };
  await ready(page);
  const battle = { seconds: Number(((performance.now() - t0) / 1000).toFixed(2)), mb: mb(net.bytes) };
  // What the field waits for before its cover comes off (the rest streams in while the first crab is placed).
  const need = await page.evaluate(() => { const { app } = window.__crab, b = app.battle.battle, n = app.assets.battleSources(b.map.biome, b.squad, [...new Set(b.config.waves.flatMap((w) => w.spawns.map((s) => s.foe)))], b.map.props.map((p) => p.id)); const path = (id) => app.assets.manifest.sources.get(id).path; return { first: n.first.map(path), later: n.later.map(path) }; });
  const size = (list) => mb(list.reduce((t, f) => t + statSync(join(DIST, 'assets/td', f)).size, 0));
  await page.waitForLoadState('networkidle');
  const settled = { mb: mb(net.bytes), files: net.files };
  const before = net.bytes;
  await page.evaluate(() => window.__crab.app.showLobby('map'));
  await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
  const code = readdirSync(join(DIST, 'app')).filter((f) => !f.endsWith('.woff')).reduce((t, f) => t + statSync(join(DIST, 'app', f)).size, 0) + statSync(join(DIST, 'index.html')).size;
  report.loading = { codeAndFontsMb: mb(code), firstArtMb: size(need.first), firstArtFiles: need.first, laterArtMb: size(need.later), measuredAtShell: shell, firstBattleDrawn: battle, firstBattleSettled: settled, lobbyExtraMb: mb(net.bytes - before) };
  report.gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'), x = gl?.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
  await ctx.close();
}

// ---- 2. Heaviest field ----------------------------------------------------------------------------
async function heavy(label, viewport, scale, throttle, minutes) {
  const { ctx, page, cdp } = await fresh(viewport, scale);
  await page.goto(HOME); await ready(page);
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(async () => {
    const { app } = window.__crab;
    app.setSettings({ quality: 'high' });
    app.play('endless', 0);
    const s = app.battle, b = s.battle;
    // Staged scene only: enough money for 18 finished crabs, all eight kinds, and foes that cannot die.
    b.cash = 1e6; b.config.maxLevel = 5; b.squad.splice(0, b.squad.length, 'crab_storm', 'crab_frost', 'crab_hexer', 'crab_sand', 'crab_artillery', 'crab_guard', 'crab_brawler', 'crab_eclipse');
    let n = 0;
    for (let y = 60; y <= 540 && n < 18; y += 10) for (let x = 120; x <= 880 && n < 18; x += 80) {
      // Next kind that still has a copy left (Nhật Thực allows one).
      const unit = [...Array(8).keys()].map((k) => b.squad[(n + k) % 8]).find((u) => !b.buyIssue(u));
      if (!unit || b.spotIssue(x, y)) continue;
      const r = b.place(unit, x, y);
      if (!r.ok) continue;
      for (let l = 1; l <= 5; l++) b.upgrade(r.tower.id, l === 3 ? (n % 2 ? 'a' : 'b') : undefined);
      n++;
    }
    await app.assets.load(b.squad.flatMap((u) => app.assets.sourcesOf(['base', 'a', 'b'].map((f) => `${u}_${f}_idle`))));
    b.callWave();
    const kinds = ['foe_scout', 'foe_swarm', 'foe_runner', 'foe_shellback', 'foe_medic', 'foe_regenerator', 'foe_warder', 'foe_elite'];
    window.__load = { min: 1e9, max: 0, towers: n };
    s.driver = () => {
      const proto = b.foes[0];
      if (!proto) return;
      while (b.foes.length < 150) b.foes.push({ ...proto, id: 900000 + b.tick * 200 + b.foes.length, type: kinds[b.foes.length % 8], dist: (b.foes.length / 150) * (b.paths[0].length - 80), dots: [], alive: true });
      for (const f of b.foes) { f.hp = f.maxHp = 1e7; if (f.dist > b.paths[0].length - 60) f.dist = 5; }
      if (b.tick % 60 === 0) { window.__load.min = Math.min(window.__load.min, b.foes.length); window.__load.max = Math.max(window.__load.max, b.foes.length); }
    };
  });
  await page.waitForFunction(() => window.__crab.app.battle.battle.foes.length >= 150);
  await page.waitForTimeout(2000);
  const out = await page.evaluate((ms) => new Promise((done) => {
    const frames = [], mem = [], t0 = performance.now();
    const sim0 = window.__crab.app.battle.battle.time;
    let last = t0, longTasks = 0;
    new PerformanceObserver((l) => { longTasks += l.getEntries().length; }).observe({ entryTypes: ['longtask'] });
    const tick = (now) => {
      frames.push(now - last); last = now;
      if (frames.length % 600 === 0) mem.push(Math.round(performance.memory.usedJSHeapSize / 1e6));
      if (now - t0 < ms) requestAnimationFrame(tick);
      else { const f = frames.slice(1).sort((a, b) => a - b), q = (p) => Number(f[Math.floor(f.length * p)].toFixed(1)), b = window.__crab.app.battle.battle;
        done({ frames: f.length, fps: Number((f.length / ((now - t0) / 1000)).toFixed(1)), p50: q(0.5), p95: q(0.95), p99: q(0.99), worst: q(0.9999), over33ms: f.filter((x) => x > 33.4).length, longTasks, heapMb: [Math.min(...mem), Math.max(...mem)], simSeconds: Number((b.time - sim0).toFixed(1)), realSeconds: Number(((now - t0) / 1000).toFixed(1)), ...window.__load }); }
    };
    requestAnimationFrame(tick);
  }), minutes * 60_000);
  await page.screenshot({ path: join(OUT, 'screens', `perf-${label}.png`) });
  await ctx.close();
  return { viewport: `${viewport.width}×${viewport.height} @${scale}x`, quality: 'high', cpuSlowdown: throttle, ...out };
}
report.heavy = { desktop: await heavy('desktop', { width: 1920, height: 1080 }, 1, 1, MINUTES) };
// A rough stand-in for a mid-range phone. It slows the processor only; it is not a real device.
report.heavy.slowPhone = await heavy('phone', { width: 640, height: 360 }, 2, 4, Math.min(1, MINUTES));

// ---- 3. Memory ------------------------------------------------------------------------------------
{
  const { ctx, page, cdp } = await fresh({ width: 1280, height: 720 });
  await page.goto(HOME); await ready(page);
  const measure = async () => { await page.evaluate(() => { for (let i = 0; i < 4; i++) window.gc?.(); }); await page.waitForTimeout(300); const m = await cdp.send('Performance.getMetrics'), v = Object.fromEntries(m.metrics.map((x) => [x.name, x.value])); return { heapMb: mb(v.JSHeapUsedSize), nodes: v.Nodes, listeners: v.JSEventListeners }; };
  await cdp.send('Performance.enable');
  const round = async () => {
    await page.evaluate(() => { window.__crab.app.play('campaign', 1); window.__crab.autoplay({}, 20); });
    await page.waitForFunction(() => window.__crab.app.battle.battle.nextWave >= 3);
    await page.evaluate(() => window.__crab.app.play('campaign', 1));
    await page.waitForFunction(() => window.__crab.app.battle.battle.nextWave === 0);
    await page.evaluate(() => { for (const p of ['map', 'squad', 'codex']) window.__crab.app.showLobby(p); });
    await page.waitForTimeout(250);
  };
  // Two rounds first, so caches that fill once are not mistaken for a leak.
  await round(); await round();
  const rows = [await measure()];
  for (let i = 0; i < 10; i++) { await round(); rows.push(await measure()); }
  const loops = await page.evaluate(() => new Promise((r) => { const real = window.requestAnimationFrame; let n = 0; window.requestAnimationFrame = (f) => { n++; return real(f); }; setTimeout(() => { window.requestAnimationFrame = real; r(n); }, 500); }));
  report.memory = { before: rows[0], afterTenRounds: rows.at(-1), heapByRound: rows.map((r) => r.heapMb), animationCallsWhileInLobby: loops };
  await ctx.close();
}
await browser.close(); server.close();
writeFileSync(join(OUT, 'perf.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
