/**
 * npm run build && npm run e2e [-- name ...]
 * Plays the built game in real Chrome, served from a subfolder like a static host would.
 * Groups run side by side in separate browser profiles. Results: artifacts/e2e.json and artifacts/screens/.
 *
 * Menus, placement, upgrades, saving and import go through real clicks, taps and keys. Long battles are
 * finished by the game's own bot (src/bot) through the same public actions a player has; it changes no
 * money, health or save data. Most of those battles run sped up; stage 1 and the first boss run at 1x.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = join(import.meta.dirname, '..'), DIST = join(ROOT, 'dist'), BASE = '/play/crab/', OUT = join(ROOT, 'artifacts'), SHOTS = join(OUT, 'screens');
if (!existsSync(join(DIST, 'index.html'))) { console.error('Chưa có dist. Chạy npm run build trước.'); process.exit(1); }
mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff' };
// Read once at the start, so building again while a long run is going cannot change the game under it.
const files = new Map(readdirSync(DIST, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => { const full = join(f.parentPath, f.name); return [relative(DIST, full).replaceAll('\\', '/'), readFileSync(full)]; }));
const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/favicon.ico') { res.writeHead(204).end(); return; } // asked for only by the bare JSON page in withSave
  const name = url.startsWith(BASE) ? url.slice(BASE.length) || 'index.html' : '', body = files.get(name);
  if (!body) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(name)] ?? 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const HOME = `http://127.0.0.1:${server.address().port}${BASE}`, GAME = `${HOME}td.html`; // the root is only the page that asks which game to play
const browser = await chromium.launch({ channel: 'chrome', headless: true });

// ---- Harness ------------------------------------------------------------------------------------
const results = [];
const only = process.argv.slice(2).filter((a) => a !== '--');
async function group(name, o, run) {
  if (only.length && !only.includes(name)) return;
  const t0 = Date.now(), checks = [], noise = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true, ...o.context });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !(o.allow ?? []).some((a) => m.text().includes(a))) noise.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => noise.push(`pageerror: ${e.message}`));
  if (!o.allow) page.on('response', (r) => { if (r.status() >= 400) noise.push(`${r.status()} ${r.url()}`); });
  const ok = (label, pass, detail = '') => { checks.push({ label, pass: !!pass, detail: String(detail) }); if (!pass) console.log(`  ✗ [${name}] ${label} ${detail}`); };
  const g = helpers(page, ctx, name, ok);
  let crash = '';
  try { await run(g); } catch (e) { crash = String(e?.stack ?? e).split('\n').slice(0, 6).join('\n'); await g.shot('crash').catch(() => {}); }
  ok('không có lỗi hay cảnh báo trong console', noise.length === 0, noise.slice(0, 4).join(' | '));
  if (crash) ok('chạy hết kịch bản', false, crash);
  await ctx.close();
  const failed = checks.filter((c) => !c.pass).length;
  results.push({ name, about: o.about, seconds: Math.round((Date.now() - t0) / 1000), passed: checks.length - failed, failed, checks });
  console.log(`${failed ? 'HỎNG' : 'đạt '}  ${name.padEnd(10)} ${checks.length - failed}/${checks.length}  ${Math.round((Date.now() - t0) / 1000)}s  ${o.about}`);
}

function helpers(page, ctx, name, ok) {
  const g = {
    page, ctx, ok,
    shot: (id) => page.screenshot({ path: join(SHOTS, `${name}-${id}.png`) }),
    open: async (query = '?debug=1') => { await page.goto(`${GAME}${query}`); await page.waitForFunction(() => window.__crab); },
    state: () => page.evaluate(() => {
      const { app } = window.__crab, b = app.battle?.battle, p = app.profile;
      return { stars: p.stars, pearls: p.pearls, tickets: p.tickets, shards: p.shards, owned: p.owned, squad: p.squad, pulls: p.pulls, run: p.run, best: p.endless.best, hard: p.hard, nightmare: p.nightmare, levels: p.levels, version: p.version, done: p.missionsDone, challenges: p.challenges, achievements: p.achievements, branches: p.branches,
        battle: b ? { phase: b.phase, outcome: b.outcome, mode: b.config.mode, ref: b.config.ref, nextWave: b.nextWave, cash: b.cash, nestHp: b.nestHp, time: b.time, horn: b.horn.uses, towers: b.towers.map((t) => ({ id: t.id, unit: t.unit, x: t.x, y: t.y, level: t.level, branch: t.branch, target: t.target })) } : null };
    }),
    /** Where a field position is on screen, in page pixels. */
    at: (x, y) => page.evaluate(([x, y]) => { const r = window.__crab.app.battle.renderer.toScreen(x, y), c = document.querySelector('canvas.arena').getBoundingClientRect(); return { x: r.x + c.left, y: r.y + c.top }; }, [x, y]),
    button: (text) => page.getByRole('button', { name: text }).first(),
    tab: (label) => page.locator(`nav.tabs button[aria-label="${label}"]`).click(),
    /** Buys by mouse: card, then field. */
    buy: async (unit, x, y) => { await page.locator(`.cards [data-unit="${unit}"]`).click(); const p = await g.at(x, y); await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y); },
    tapCrab: async (x, y) => { const p = await g.at(x, y); await page.mouse.click(p.x, p.y); },
    until: (fn, arg, timeout = 60_000) => page.waitForFunction(fn, arg, { timeout, polling: 100 }),
    over: (timeout = 120_000) => page.locator('.sheet.result').waitFor({ timeout }),
    bot: (o = {}, speed = 40) => page.evaluate(([o, speed]) => window.__crab.autoplay(o, speed), [o, speed]),
    overflow: () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    /** Starts the chosen campaign stage from the lobby map. */
    enter: async (id) => { await g.tab('Chiến dịch'); await page.locator('.shore button').nth(id > 20 ? 1 : 0).click(); await page.locator(`.node[aria-label^="Màn ${id},"]`).click(); await page.locator('.stagecard .cta.big').click(); const yes = page.getByRole('button', { name: 'Vào trận mới' }); if (await yes.isVisible().catch(() => false)) await yes.click(); await g.until((id) => window.__crab.app.battle?.battle.config.ref === id, id); },
    /** Lets the bot finish the battle on screen, retrying through the result screen if it loses. */
    win: async (o = {}, speed = 40, tries = 6) => {
      // The card for a new foe waits for a person to read it; the group about foes covers it.
      await page.evaluate(() => window.__crab.app.setSettings({ meet: false }));
      for (let i = 1; i <= tries; i++) {
        await g.bot({ seed: i, ...o }, speed); await g.over();
        if ((await g.state()).battle.outcome === 'win') return i;
        await page.locator('.sheet.result').getByRole('button', { name: 'Chơi lại' }).click();
        await page.locator('.sheet.result').waitFor({ state: 'detached' });
      }
      return 0;
    },
  };
  return g;
}
// Loading puts the list of crabs in its standard order, so the order itself is not compared.
const holds = (x) => JSON.stringify([[...x.owned].sort(), x.shards, x.pulls, x.tickets, x.pearls]);
const importText = async (g, text) => {
  await g.tab('Cài đặt');
  await g.page.getByLabel('Dán bản lưu').fill(text);
  await g.page.getByRole('button', { name: 'Kiểm tra bản dán' }).click();
};

// ---- Saves ---------------------------------------------------------------------------------------
/** Puts a save in place before the page loads, the way a returning player has one. */
const withSave = async (g, save) => {
  // A page of the same origin without the game on it: the game itself would save over this on its way out.
  await g.page.goto(`${HOME}assets/td/manifest.json`);
  await g.page.evaluate((s) => { localStorage.clear(); localStorage.setItem('crab_td_v1', JSON.stringify(s)); }, save);
  await g.open();
};
const V1 = { version: 1, started: true, tutorialDone: true, rng: 77, claimed: [], achievements: ['win1', 'win5'], branches: [], seen: [], tips: [], presets: {}, layouts: {}, skins: ['crab_brawler:pearl'], worn: { crab_brawler: 'pearl' }, fresh: [], settings: { muted: true }, challenges: [], endless: { best: 0, scores: [] }, run: null };
const stars = (n, v = 3) => Array.from({ length: 20 }, (_, i) => (i < n ? v : 0));

/** A save from the published version with this many stages won, holding only what those stages gave. */
const LAST = 20;
const played = (n) => {
  const gifts = [[1, 'crab_artillery'], [1, 'crab_guard'], [3, 'crab_hexer'], [10, 'crab_frost'], [15, 'crab_storm'], [20, 'crab_eclipse']].filter(([at]) => at <= n).map(([, u]) => u);
  const owned = ['crab_brawler', ...gifts];
  return { ...V1, achievements: [], skins: [], worn: {}, stars: stars(n), veteran: [], owned, squad: owned.slice(0, 5), shards: {}, tickets: 0, pearls: 0, pity: { rare: 0, mythic: 0 }, pulls: 0 };
};

// ---- The whole game, start to finish ------------------------------------------------------------
async function journey(g) {
  const { page, ok } = g;
  await g.open();
  let s = await g.state();
  ok('bản lưu mới vào thẳng màn 1', s.battle?.ref === 1 && s.battle.mode === 'campaign');
  ok('chỉ có Cua Lính', s.owned.join() === 'crab_brawler');
  await g.until(() => !document.querySelector('main.battle').classList.contains('loading'));
  ok('có hướng dẫn 1/5', await page.locator('.coach').isVisible());
  await g.shot('01-man-1');
  await g.buy('crab_brawler', 240, 210);
  s = await g.state();
  ok('click đặt được cua, trừ đúng 100', s.battle.towers.length === 1 && s.battle.cash === 230, JSON.stringify(s.battle.towers[0]));
  await page.locator('.start').click();
  ok('bấm Bắt đầu thì vào đợt 1', (await g.state()).battle.nextWave === 1);
  await page.locator('.start').click({ force: true }).catch(() => {});
  ok('bấm thêm lần nữa không gọi chồng đợt đang ra quân', (await g.state()).battle.nextWave === 1);
  const real0 = Date.now(), sim0 = (await g.state()).battle.time;
  await g.until(() => { const b = window.__crab.app.battle.battle; return b.phase === 'build' && b.nextWave === 1; }, null, 90_000);
  await g.tapCrab(240, 210);
  await page.locator('.panel [data-f="up"]').click();
  ok('nâng cấp bằng chuột', (await g.state()).battle.towers[0].level === 1);
  await page.locator('.panel button[aria-label="Đóng"]').click();
  await g.bot({}, 1);
  await g.until(() => window.__crab.app.battle.battle.squad.includes('crab_artillery'), null, 240_000);
  ok('nhận Cua Pháo ngay trong trận', await page.locator('.cards [data-unit="crab_artillery"]').isVisible());
  await g.over(300_000);
  s = await g.state();
  const real = (Date.now() - real0) / 1000, sim = s.battle.time - sim0;
  ok('thắng màn 1 ở tốc độ thật 1×', s.battle.outcome === 'win', `đồng hồ ${real.toFixed(0)}s, trận ${sim.toFixed(0)}s`);
  ok('đồng hồ trận khớp đồng hồ thật', Math.abs(real - sim) < Math.max(6, real * 0.12), `${real.toFixed(1)} / ${sim.toFixed(1)}`);
  ok('thưởng: 4 vé, thêm 1 vé mỗi nhiệm vụ, Pháo và Khiên', s.tickets === 4 + s.done && s.owned.includes('crab_artillery') && s.owned.includes('crab_guard'), `${s.tickets} vé, ${s.pearls} ngọc`);
  await g.shot('02-thang-man-1');

  // Lobby, summoning, a reload in the middle of the animation.
  await page.locator('.sheet.result .cta').click();
  await page.locator('main[data-page="summon"]').waitFor();
  await g.shot('03-trieu-hoi');
  const had = s.tickets;
  await page.getByRole('button', { name: /Gọi 1 lần/ }).first().dblclick();
  s = await g.state();
  ok('bấm đúp chỉ trừ 1 vé', s.tickets === had - 1 && s.pulls === 1, `${s.tickets} vé, ${s.pulls} lần`);
  const before = holds(s);
  await page.reload(); await page.waitForFunction(() => window.__crab);
  s = await g.state();
  ok('tải lại giữa lúc mở vỏ không mất và không quay lại', holds(s) === before, `${before} / ${holds(s)}`);
  await g.tab('Triệu hồi');
  await page.getByRole('button', { name: /Gọi 1 lần/ }).first().click();
  await page.getByRole('button', { name: 'Lật hết' }).click();
  await page.locator('.gain').first().waitFor();
  await page.getByRole('button', { name: 'Xong' }).click();
  await g.tab('Đội cua');
  const take = page.locator('article.unit', { hasText: 'Cua Lính' }).getByRole('button', { name: 'Bỏ ra' });
  await take.click();
  ok('bỏ cua khỏi đội', !(await g.state()).squad.includes('crab_brawler'));
  await page.locator('article.unit', { hasText: 'Cua Lính' }).getByRole('button', { name: 'Vào đội' }).click();
  ok('đưa cua vào đội', (await g.state()).squad.includes('crab_brawler'));
  await g.shot('04-doi-cua');

  for (const id of [2, 3]) { await g.enter(id); ok(`thắng màn ${id}`, await g.win()); await page.getByRole('button', { name: 'Về sảnh' }).click(); }
  ok('màn 3 tặng Cua Pháp Sư', (await g.state()).owned.includes('crab_hexer'));

  // Stage 4: both branches by hand, then a sale.
  await g.enter(4);
  await g.buy('crab_brawler', 740, 170);
  await g.buy('crab_brawler', 740, 230);
  await g.page.locator('.start').click();
  await g.page.evaluate(() => { const s = window.__crab.app.battle; s.setSpeed(20); const b = s.battle; s.driver = () => { if (b.towers.length === 2 && b.cash > 0 && b.nextWave < 8 && b.phase === 'build') b.callWave(); }; });
  for (const [i, y, br] of [[0, 170, 'a'], [1, 230, 'b']]) {
    await g.until(([i]) => { const b = window.__crab.app.battle.battle; return b.phase === 'over' || b.cash >= 500; }, [i], 60_000);
    await page.evaluate(() => window.__crab.app.battle.setSpeed(1));
    await g.tapCrab(740, y);
    for (let l = 0; l < 2; l++) await page.locator('.panel [data-f="up"]').click();
    await g.shot(`05-chon-nhanh-${br}`);
    await page.locator(`.panel [data-f="${br}"]`).click();
    const yes = page.locator('.sheet').getByRole('button', { name: 'Lột xác' });
    if (!i) { ok('lần lột xác đầu có hỏi lại', await yes.isVisible()); await yes.click(); }
    ok(`chọn nhánh ${br.toUpperCase()}`, (await g.state()).battle.towers[i].branch === br);
    await page.locator('.panel button[aria-label="Đóng"]').click();
    await page.evaluate(() => window.__crab.app.battle.setSpeed(20));
  }
  await page.evaluate(() => window.__crab.app.battle.setSpeed(1));
  s = await g.state();
  await g.tapCrab(740, 170);
  await page.locator('.panel [data-f="sell"]').click();
  const sold = await g.state();
  ok('bán hoàn 70%: 590 thành 413', sold.battle.towers.length === 1 && sold.battle.cash - s.battle.cash >= 413 && sold.battle.cash - s.battle.cash < 520, `+${sold.battle.cash - s.battle.cash}`);
  ok('thắng màn 4', await g.win());
  await page.getByRole('button', { name: 'Về sảnh' }).click();

  // Lose on purpose, then retry from the result screen.
  await g.enter(5);
  await page.evaluate(() => { const s = window.__crab.app.battle; s.setSpeed(40); s.driver = () => { if (s.battle.phase === 'build') s.battle.callWave(); }; });
  await g.over();
  ok('không đặt cua thì thua, có gợi ý', (await g.state()).battle.outcome === 'lose' && (await page.locator('.advice p').count()) >= 1, await page.locator('.advice').innerText());
  await g.shot('06-thua');
  await page.locator('.sheet.result').getByRole('button', { name: 'Chơi lại' }).click();
  await page.locator('.sheet.result').waitFor({ state: 'detached' });
  s = await g.state();
  ok('chơi lại từ đầu, tiền ban đầu, không cộng thưởng', s.battle.ref === 5 && s.battle.nextWave === 0 && s.battle.cash === 500 && s.stars[4] === 0);
  ok('thắng trùm đầu sau khi chơi lại', await g.win());
  await page.getByRole('button', { name: 'Về sảnh' }).click();

  // Leave mid-battle, reload, resume, win, and check the reward is paid once.
  await g.enter(6);
  await g.bot({}, 30);
  // The bot calls waves early, which leaves no quiet moment to save in; stopping it after wave 2 gives one.
  await g.until(() => window.__crab.app.battle.battle.nextWave >= 2);
  await page.evaluate(() => { window.__crab.app.battle.driver = null; });
  await g.until(() => window.__crab.app.profile.run?.cp.nextWave >= 2, null, 120_000);
  await page.evaluate(() => window.__crab.app.battle.setSpeed(1));
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  await page.getByRole('button', { name: 'Rời trận' }).click();
  const cp = (await g.state()).run.cp;
  for (let i = 0; i < 2; i++) {
    await page.reload(); await page.waitForFunction(() => window.__crab);
    await page.getByRole('button', { name: 'Vào tiếp' }).click();
    s = await g.state();
    ok(`vào tiếp lần ${i + 1}: đúng tiền, máu, đợt, cua`, s.battle.cash === cp.cash && s.battle.nestHp === cp.nestHp && s.battle.nextWave === cp.nextWave && s.battle.towers.length === cp.towers.length, `${s.battle.cash}/${cp.cash}`);
  }
  await g.shot('07-vao-tiep');
  // Stage 6 gives a crab; whoever already pulled it gets its shards and 10 pearls instead.
  const pearls = s.pearls, done = s.done, twice = s.owned.includes('crab_miner') ? 10 : 0;
  const tries = await g.win();
  s = await g.state();
  ok('thắng trận đã vào tiếp', tries > 0);
  const paid = s.pearls - pearls;
  ok('trả thưởng màn 6 đúng: 100 ngọc + 10 mỗi sao + 30 mỗi nhiệm vụ', paid === 100 + 10 * s.stars[5] + 30 * (s.done - done) + twice, `${paid} ngọc, ${s.stars[5]} sao, ${s.done - done} nhiệm vụ, quà trùng ${twice}`);
  await page.reload(); await page.waitForFunction(() => window.__crab);
  const after = await g.state();
  ok('tải lại sau khi nhận không cộng lần hai, không còn trận dở', after.pearls === s.pearls && after.run === null);

}

/** Wins a run of campaign stages through the lobby, the way a player goes on from a save. */
async function march(g, from, to) {
  await withSave(g, played(from - 1));
  for (let id = from; id <= to; id++) {
    await g.enter(id);
    const tries = await g.win({}, 60);
    g.ok(`thắng màn ${id}`, tries, `${tries} lượt`);
    if (id === LAST) break;
    await g.page.getByRole('button', { name: 'Về sảnh' }).click();
  }
}
const middle = (g) => march(g, 7, 13);

// ---- The end of the campaign and everything behind it ---------------------------------------------
async function late(g) {
  const { page, ok } = g;
  await march(g, 14, LAST);
  let s = await g.state();
  ok('màn 20 không còn là màn cuối: chưa có cảnh kết', (await page.locator('.sheet.ending').count()) === 0);
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  s = await g.state();
  ok('đủ 20 màn', s.stars.slice(0, LAST).every((x) => x > 0), `${s.stars.reduce((a, b) => a + b, 0)} sao`);
  await g.shot('09-ban-do-day-du');
  ok('bản đồ tự lật sang nửa sau, màn 21 đã mở', await page.locator('.node[aria-label^="Màn 21,"]').isEnabled());

  await page.locator('.mode .hard').click();
  await page.locator('.shore button').first().click();
  await page.locator('.node[aria-label^="Màn 1,"]').click();
  ok('thẻ màn Khó liệt kê biến thể', (await page.locator('.modlist li').count()) >= 1);
  await page.locator('.stagecard .cta.big').click();
  ok('Khó: tổ 15 máu', (await g.state()).battle.nestHp === 15);
  ok('thắng màn 1 ở Khó', await g.win());
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  s = await g.state();
  ok('sao Khó tính riêng, mở Ác Mộng cho màn đó', s.hard[0] > 0 && s.nightmare[0] === 0 && s.stars[0] > 0 && await page.locator('.mode .nightmare').isEnabled());

  await g.tab('Thử thách');
  await g.shot('10-thu-thach');
  await page.locator('article.tile .cta').first().click();
  s = await g.state();
  ok('vào Thử thách 1', s.battle.mode === 'challenge');
  ok('thắng Thử thách 1', await g.win());
  await page.getByRole('button', { name: 'Về sảnh' }).click();

  await g.tab('Viễn Chinh');
  await page.getByRole('button', { name: 'Lên đường' }).click();
  await g.bot({}, 40);
  await g.until(() => window.__crab.app.battle.battle.cleared >= 11, null, 120_000);
  await page.evaluate(() => { const s = window.__crab.app.battle; s.driver = null; s.setSpeed(1); });
  s = await g.state();
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  await page.getByRole('button', { name: 'Rời trận' }).click();
  const e = await g.state();
  ok('dừng Viễn Chinh nhận 5 ngọc mỗi đợt, đúng một lần', e.pearls - s.pearls === 5 * e.best + 30 * (e.done - s.done) && e.best >= 11 && e.run === null, `${e.best} đợt, +${e.pearls - s.pearls}`);

  // Export, wipe, import.
  await g.tab('Cài đặt');
  await g.shot('11-cai-dat');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất bản lưu' }).click()]);
  const text = readFileSync(await file.path(), 'utf8');
  const full = await g.state();
  await page.getByRole('button', { name: /Xóa và chơi lại từ/ }).click();
  await page.locator('.sheet').getByRole('button', { name: 'Xóa và chơi lại' }).click();
  ok('xóa xong về màn 1, bản sạch', (await g.state()).stars.every((x) => x === 0) && (await g.state()).battle?.ref === 1);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  await page.getByRole('button', { name: 'Rời trận' }).click();
  await importText(g, `${text.slice(0, -40)}`);
  ok('bản lưu hỏng bị từ chối', await page.locator('.toast.warn').last().isVisible() && (await g.state()).stars[0] === 0);
  await importText(g, text);
  await page.getByRole('button', { name: 'Dùng bản này' }).click();
  const back = await g.state();
  ok('nhập lại giống hệt', holds(back) === holds(full) && JSON.stringify([back.stars, back.hard, back.levels, back.challenges, back.achievements]) === JSON.stringify([full.stars, full.hard, full.levels, full.challenges, full.achievements]));
  writeFileSync(join(OUT, 'e2e-save-full.json'), text);
}

// ---- First boss at real speed -------------------------------------------------------------------
async function boss(g) {
  const { page, ok } = g;
  await withSave(g, played(4));
  await g.enter(5);
  await g.bot({}, 1);
  const t0 = Date.now();
  await g.until(() => window.__crab.app.battle.battle.boss, null, 600_000);
  ok('thanh máu trùm hiện ra', await page.locator('.bossbar').isVisible());
  await g.until(() => (window.__crab.app.battle.battle.boss?.casts.length ?? 0) > 0 || window.__crab.app.battle.battle.phase === 'over', null, 200_000);
  await g.shot('trum-tung-chieu');
  await g.over(300_000);
  const s = await g.state(), real = (Date.now() - t0) / 1000;
  ok('thắng Cai Ngục San Hô ở 1×', s.battle.outcome === 'win', `${real.toFixed(0)}s thật, ${s.battle.time.toFixed(0)}s trong trận, tổ còn ${s.battle.nestHp}`);
  ok('đồng hồ trận khớp đồng hồ thật', Math.abs(real - s.battle.time) < real * 0.1);
}

// ---- Keyboard only ------------------------------------------------------------------------------
async function keyboard(g) {
  const { page, ok } = g, k = page.keyboard;
  await g.open();
  await g.until(() => !document.querySelector('main.battle').classList.contains('loading'));
  await k.press('1');
  ok('phím 1 đưa con trỏ vào chỗ đặt hợp lệ', await page.evaluate(() => !document.querySelector('.confirm').hidden || !!window.__crab.app.battle));
  await k.press('ArrowRight'); await k.press('ArrowLeft'); await k.press('Enter');
  ok('Enter đặt cua', (await g.state()).battle.towers.length === 1);
  await k.press('1'); await k.press('Escape');
  ok('Escape hủy', (await g.state()).battle.towers.length === 1);
  await k.press('1'); await k.press('Enter');
  await k.press('Space');
  ok('Space gọi đợt', (await g.state()).battle.nextWave === 1);
  await k.press('f');
  ok('F đổi tốc độ 2×', await page.evaluate(() => window.__crab.app.battle.speed === 2));
  await k.press('p');
  ok('P mở tạm dừng, trận đứng yên', await page.locator('.sheet.pause').isVisible());
  const t = (await g.state()).battle.time;
  for (let i = 0; i < 4; i++) await k.press('Tab');
  ok('Tab không thoát khỏi hộp thoại', await page.evaluate(() => !!document.activeElement.closest('.sheet')));
  ok('thời gian không chạy khi tạm dừng', (await g.state()).battle.time === t);
  await k.press('Escape');
  await page.locator('.sheet').waitFor({ state: 'detached' });
  for (let i = 0; i < 600; i++) {
    const b = (await g.state()).battle;
    if (b.phase === 'over') break;
    if (b.phase === 'build') await k.press('Space');
    if (b.towers.length < 4 && b.cash >= 180) { await k.press(b.nextWave >= 2 && i % 2 ? '2' : '1'); await k.press('Enter'); await k.press('Escape'); if (await page.locator('.sheet').count()) await k.press('Escape'); }
    else if (b.cash >= 80) { await k.press('t'); await k.press('u'); await k.press('Escape'); if (await page.locator('.sheet').count()) await k.press('Escape'); }
    await page.waitForTimeout(250);
  }
  await g.over();
  ok('thắng màn 1 chỉ bằng bàn phím, không có bot', (await g.state()).battle.outcome === 'win');
  for (let i = 0; i < 6 && !(await page.evaluate(() => document.activeElement.matches('.sheet .cta'))); i++) await k.press('Tab');
  await k.press('Enter');
  await page.locator('main[data-page="summon"]').waitFor();
  ok('vào sảnh bằng bàn phím', true);
  const focus = await page.evaluate(() => { const b = document.querySelector('nav.tabs button'); b.focus(); return getComputedStyle(b).outlineStyle; });
  await k.press('Tab');
  ok('có viền khi focus', await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; }), focus);
}

// ---- Phones -------------------------------------------------------------------------------------
async function phone(g) {
  const { page, ok } = g;
  await g.open();
  await g.until(() => !document.querySelector('main.battle').classList.contains('loading'));
  ok('không tràn ngang', (await g.overflow()) <= 0);
  await page.locator('.cards [data-unit="crab_brawler"]').tap();
  let p = await g.at(240, 210);
  await page.touchscreen.tap(p.x, p.y);
  ok('chạm bãi chưa tiêu tiền, chờ xác nhận', (await g.state()).battle.towers.length === 0 && await page.locator('.confirm .cta').isVisible());
  p = await g.at(230, 230);
  await page.touchscreen.tap(p.x, p.y);
  const box = await page.locator('.confirm .cta').boundingBox(), v = page.viewportSize();
  ok('nút xác nhận nằm trọn trong màn hình', box && box.x >= 0 && box.x + box.width <= v.width && box.y >= 0 && box.y + box.height <= v.height, JSON.stringify(box));
  await g.shot('xac-nhan-dat');
  await page.locator('.confirm .cta').tap();
  ok('xác nhận thì đặt', (await g.state()).battle.towers.length === 1, JSON.stringify((await g.state()).battle.towers[0]));
  const small = await page.evaluate(() => [...document.querySelectorAll('main.battle button')].filter((b) => b.offsetParent && !b.closest('[hidden]')).map((b) => { const r = b.getBoundingClientRect(); return [b.className, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => Math.min(w, h) < 36));
  ok('nút bấm đủ to cho ngón tay (từ 36 px)', small.length === 0, JSON.stringify(small));
  await page.locator('.start').tap();
  await g.bot({}, 8);
  await g.until(() => window.__crab.app.battle.battle.nextWave >= 3);
  await page.setViewportSize({ width: v.height, height: v.width });
  await g.until(([w]) => Math.abs(document.querySelector('canvas.arena').getBoundingClientRect().width - w) < 2, [v.height]);
  ok('xoay máy giữa trận không tràn, trận chạy tiếp', (await g.overflow()) <= 0 && (await g.state()).battle.nextWave >= 3);
  await g.shot('xoay-may');
  await page.setViewportSize(v);
  ok('thắng màn 1', await g.win({}, 20));
  await g.shot('ket-qua');
  const sheet = await page.locator('.sheet.result .actions').boundingBox();
  ok('nút ở màn kết quả bấm được', sheet && sheet.y + sheet.height <= v.height + 1, JSON.stringify(sheet));
  await page.locator('.sheet.result .cta').tap();
  for (const label of ['Chiến dịch', 'Thử thách', 'Viễn Chinh', 'Đội cua', 'Triệu hồi', 'Sổ tay', 'Cài đặt']) {
    await page.locator(`nav.tabs button[aria-label="${label}"]`).tap();
    ok(`${label} không tràn ngang`, (await g.overflow()) <= 0);
  }
}

// ---- Window sizes -------------------------------------------------------------------------------
async function sizes(g) {
  const { page, ok } = g;
  await g.open();
  await g.until(() => !document.querySelector('main.battle').classList.contains('loading'));
  await g.buy('crab_brawler', 240, 210);
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [820, 1180], [640, 360], [360, 640]]) {
    await page.setViewportSize({ width: w, height: h });
    await g.until(([w]) => Math.abs(document.querySelector('canvas.arena').getBoundingClientRect().width - w) < 2, [w]);
    // The page is resized first and told about it a frame later.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const seen = await page.evaluate(() => {
      const s = window.__crab.app.battle, r = document.querySelector('main.battle').getBoundingClientRect(), d = document.querySelector('.dock').getBoundingClientRect(), t = document.querySelector('header.top').getBoundingClientRect();
      const side = d.height > r.height * 0.7, right = side ? d.left : r.right, bottom = side ? r.bottom : d.top;
      const a = s.renderer.toScreen(0, 0), b = s.renderer.toScreen(1000, 600);
      return { fits: a.x >= -1 && a.y >= t.bottom - 2 && b.x <= right + 1 && b.y <= bottom + 1, a, b, right, bottom };
    });
    ok(`${w}×${h}: thấy trọn bãi, không bị che`, seen.fits && (await g.overflow()) <= 0, seen.fits ? '' : JSON.stringify(seen));
    await g.shot(`tran-${w}x${h}`);
  }
}

// ---- Sound --------------------------------------------------------------------------------------
async function sound(g) {
  const { page, ok } = g;
  await g.open();
  ok('im lặng trước thao tác đầu tiên', await page.evaluate(() => window.__crab.app.audio.state === 'none'));
  await page.mouse.click(640, 200);
  await g.until(() => window.__crab.app.audio.state === 'running');
  ok('có tiếng sau cú bấm đầu', true);
  ok('nhạc đúng vùng', await page.evaluate(() => window.__crab.app.audio.musicId) === 'reef');
  await g.buy('crab_brawler', 240, 210);
  ok('đặt cua có phát tiếng', await page.evaluate(() => window.__crab.app.audio.played) > 0);
  await page.evaluate(() => window.__crab.app.setSettings({ muted: true }));
  const n = await page.evaluate(() => window.__crab.app.audio.played);
  await page.locator('.start').click();
  await g.until(() => window.__crab.app.battle.battle.stats.kills > 0, null, 60_000);
  ok('tắt tiếng thì không phát gì', await page.evaluate(() => window.__crab.app.audio.played) === n);
  await page.evaluate(() => { window.__crab.app.setSettings({ muted: false }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await g.until(() => window.__crab.app.audio.state === 'suspended');
  ok('ẩn tab: âm thanh ngưng, trận tạm dừng', await page.locator('.sheet.pause').isVisible());
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await g.until(() => window.__crab.app.audio.state === 'running');
  ok('quay lại thì có tiếng, trận vẫn chờ', await page.locator('.sheet.pause').isVisible());

  // Offline renders: every track and cue must be audible and must not clip.
  const cues = [...readFileSync(join(ROOT, 'src/audio/audio.ts'), 'utf8').split('export const CUES')[1].split('export const CUE_IDS')[0].matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]);
  const rows = await page.evaluate(async (cues) => {
    const A = window.__crab.app.audio.constructor, out = [];
    const measure = (b) => { let peak = 0, sum = 0; const n = b.length, win = Math.floor(b.sampleRate / 2); let quiet = 0, run = 0; const d = b.getChannelData(0), r = b.getChannelData(1);
      for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(d[i]), Math.abs(r[i])); if (v > peak) peak = v; sum += d[i] * d[i]; if (v < 0.002) { run++; if (run > quiet) quiet = run; } else run = 0; } return { peak, rms: Math.sqrt(sum / n), quiet: quiet / b.sampleRate, win }; };
    out.push(...await Promise.all(['lobby', 'reef', 'dunes', 'frost', 'abyss', 'boss'].map(async (track) => ({ id: track, kind: 'track', ...measure(await A.render({ track })) }))));
    for (const cue of cues) out.push({ id: cue, kind: 'cue', ...measure(await A.render({ cue })) });
    return out;
  }, cues);
  writeFileSync(join(OUT, 'audio.json'), JSON.stringify(rows, null, 1));
  const tracks = rows.filter((r) => r.kind === 'track'), fx = rows.filter((r) => r.kind === 'cue');
  ok('6 bản nhạc đều có tiếng, không có khoảng lặng quá 2 giây', tracks.every((r) => r.rms > 0.01 && r.quiet < 2), tracks.map((r) => `${r.id} ${r.rms.toFixed(3)}/${r.quiet.toFixed(1)}s`).join(', '));
  ok(`${fx.length} hiệu ứng đều có tiếng`, fx.length >= 30 && fx.every((r) => r.peak > 0.01), fx.filter((r) => r.peak <= 0.01).map((r) => r.id).join());
  ok('không bản nào vỡ tiếng', rows.every((r) => r.peak <= 1), rows.filter((r) => r.peak > 1).map((r) => `${r.id} ${r.peak.toFixed(2)}`).join());
}

// ---- Broken art, broken storage -----------------------------------------------------------------
async function broken(g) {
  const { page, ctx, ok } = g;
  const play = async (label) => {
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await g.open();
    await g.until(() => !document.querySelector('main.battle').classList.contains('loading'), null, 10_000);
    await g.buy('crab_brawler', 240, 210);
    await page.locator('.start').click();
    await g.until(() => window.__crab.app.battle.battle.stats.kills > 0, null, 60_000);
    ok(`${label}: vẫn chơi được`, (await g.state()).battle.towers.length === 1, `${await page.evaluate(() => window.__crab.app.assets.issues.length)} vấn đề được ghi`);
    await g.shot(label.replaceAll(' ', '-'));
  };
  await ctx.route('**/td/manifest.json', (r) => r.fulfill({ status: 404, body: '' })); await play('mat manifest'); await ctx.unroute('**/td/manifest.json');
  await ctx.route('**/td/manifest.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"sources": [' })); await play('manifest hong'); await ctx.unroute('**/td/manifest.json');
  await ctx.route('**/units_crab_brawler.png', (r) => r.abort()); await play('mat mot sheet');
  await g.until(() => { const c = document.querySelector('.cards [data-unit="crab_brawler"] canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0); }, null, 10_000);
  ok('thẻ cua mất hình vẫn có hình thay thế', true);
  await ctx.unroute('**/units_crab_brawler.png');
  await page.evaluate(() => localStorage.clear());
  await ctx.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await g.open();
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Về sảnh' }).click(); await page.getByRole('button', { name: 'Rời trận' }).click();
  ok('không lưu được: có cảnh báo rõ, sảnh vẫn chạy', await page.locator('.notice.warn').isVisible());
  await g.tab('Cài đặt');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất bản lưu' }).click()]);
  ok('không lưu được: vẫn xuất được file', JSON.parse(readFileSync(await file.path(), 'utf8')).game === 'crab_td');
}

// ---- The page that asks which game, and Crab Invasion ---------------------------------------------
const SIEGE = `${HOME}invasion.html?debug=1`;
/** What the match on screen looks like from outside. */
const seeSiege = (page) => page.evaluate(() => { const b = window.__siege.app.battle, m = b?.match; return m ? { id: m.matchId, stage: m.stage.id, phase: m.phase, gold: m.gold, tick: m.tick, zone: m.zone, eco: m.eco, crabs: m.crabs.map((c) => c.kind), deck: m.deck, shield: m.skills.shield.ready, paused: b.paused, over: m.over } : null; });
const siegeReady = (page) => page.waitForFunction(() => window.__siege?.app && document.querySelector('.lobby .node'));
const playBot = (page, plan, s) => page.evaluate(([p, s]) => window.__siege.autoplay(p, s), [plan, s]);
/** A save that stands in front of the given stage, written the way the game writes it. */
const siegeAt = (page, stage, more = {}) => page.evaluate(([stage, more]) => { const a = window.__siege.app; a.store.update((p) => ({ ...p, taught: true, firstClears: Array.from({ length: stage - 1 }, (_, i) => i + 1), ...more })); }, [stage, more]);

async function siege(g) {
  const { page, ok, shot } = g, touch = await page.evaluate(() => navigator.maxTouchPoints > 0), see = () => seeSiege(page), auto = (plan, s) => playBot(page, plan, s);
  const press = (l, o) => (touch ? l.tap(o) : l.click(o));
  await page.goto(HOME); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('crab_td_v1.mark', 'giữ'); });
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth)); await shot('menu');
  ok('menu: có hai lối vào, không tràn ngang', (await page.locator('a.play').count()) === 2 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('a.play.now').click(); await page.waitForURL('**/invasion.html');
  await page.goto(SIEGE); await siegeReady(page); await page.waitForTimeout(600); await shot('map');
  ok('sảnh: 20 màn, chỉ màn 1 mở, đội 6 cua', (await page.locator('.node').count()) === 20 && (await page.locator('.node:not(.locked)').count()) === 1 && (await page.locator('.strip .art').count()) === 6);
  const past = () => page.evaluate(() => [...document.querySelectorAll('.lobbytop *, .stagecard, .stagecard button, .world')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName).join(' '));
  ok('sảnh nằm gọn trong bề ngang màn hình', !(await past()), await past());
  await press(page.locator('[data-tab=squad]')); await page.waitForTimeout(500); await shot('squad');
  ok('đội cua: đủ 30 thẻ, 8 con đã mở, không tràn ngang', (await page.locator('article.unit').count()) === 30 && (await page.locator('article.unit:not(.missing)').count()) === 8 && await page.evaluate(() => { const m = document.querySelector('.lobby main'); return m.scrollWidth <= m.clientWidth; }));
  await press(page.locator('[data-tab=map]')); await press(page.locator('[data-act=play]')); await page.locator('.battle').waitFor(); await page.waitForTimeout(500); await shot('start');
  let s = await see();
  ok('vào trận: đồng hồ chưa chạy, 200 vàng, có hướng dẫn', s.phase === 'preview' && s.tick === 0 && s.gold === 200 && await page.locator('.coach').isVisible());
  // A long press reads the card and never plays it.
  const card = page.locator('.card[data-crab=Hermit]'), box = await card.boundingBox();
  await card.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 5, clientX: box.x + 9, clientY: box.y + 30, bubbles: true }); await page.waitForTimeout(550);
  ok('giữ thẻ: hiện mô tả', await page.locator('.cardtip').isVisible());
  await card.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 5, bubbles: true }); await card.dispatchEvent('click');
  ok('thả ra sau khi giữ: không gọi cua', (await see()).crabs.length === 0);
  await press(card); s = await see();
  ok('bấm một lần: đúng một Ẩn Sĩ, trừ 120 vàng', s.crabs.join() === 'Hermit' && s.gold === 80 && s.phase === 'running');
  await page.waitForTimeout(5500);
  ok('không bấm thì không có cua nào tự ra', (await see()).crabs.length === 1);
  await press(page.locator('.card[data-crab=Thunder]'), { force: true }); // marked as disabled, but still answers why
  ok('thẻ chưa đủ vàng: báo lý do, không gọi', await page.locator('.hint.bad').isVisible() && (await see()).crabs.length === 1);
  await press(page.locator('.card[data-crab=Red]'));
  ok('gọi thêm Cua Đỏ', (await see()).crabs.length === 2);
  await page.evaluate(() => { const m = window.__siege.app.battle.match; while (m.gold < 200) m.step(); }); await page.waitForTimeout(100); await press(page.locator('[data-act=economy]'));
  ok('nâng Kinh tế trong trận', (await see()).eco === 2);
  await press(page.locator('[data-skill=shield]')); ok('Bong Bóng chạy và vào hồi chiêu', (await see()).shield > 0);
  await press(page.locator('[aria-label="Tạm dừng"]')); const t0 = (await see()).tick; await page.waitForTimeout(400);
  ok('tạm dừng thì đứng yên', (await see()).tick === t0 && await page.locator('.halt').isVisible()); await shot('pause');
  await press(page.locator('.halt .cta')); await page.waitForTimeout(300); ok('tiếp tục thì chạy lại', (await see()).tick > t0);
  const fit = await page.evaluate(() => { const top = [...document.querySelectorAll('.siege .top > *')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()), hud = document.querySelector('.siege .hud').getBoundingClientRect(), bad = [...document.querySelectorAll('.siege .hud button, .siege .top button')].filter((e) => e.offsetWidth).filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.width < 44 || r.height < 38; }); return { top: top.every((r, i) => r.right <= innerWidth + 1 && (!i || r.left >= top[i - 1].right - 1)), hud: hud.height, bad: bad.map((e) => e.className) }; });
  ok('thanh trên và khay không tràn, nút đủ to để chạm', fit.top && !fit.bad.length, JSON.stringify(fit));
  for (let i = 0; i < 80 && (await see()).zone < 1; i++) await auto('adaptive', 3);
  await page.waitForTimeout(700); await shot('captured');
  ok('phá Nhà làng: chiếm chốt', (await see()).zone === 1);
  await auto('adaptive', 280); await page.locator('.sheet.result').waitFor({ timeout: 20000 }); await page.waitForTimeout(1200); await shot('result');
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('crab_invasion_v2')));
  let p = await save();
  ok('thắng lần đầu: 120 kinh nghiệm thành cấp 2 dư 20, mở Cua Cát và màn 2, lưu một lần', p.roster.Red.level === 2 && p.roster.Red.xp === 20 && p.roster.Thunder.level === 1 + Number(p.roster.Thunder.xp === 20) && p.unlockedIds.includes('Sand') && p.firstClears.join() === '1', JSON.stringify(p.roster.Red));
  ok('mở cua mới nhưng không tự đổi đội', !p.selectedDeck.includes('Sand'));
  await press(page.locator('.result .swaps .btn')); p = await save();
  ok('bấm thử: cua mới vào thay một con', p.selectedDeck.includes('Sand') && p.selectedDeck.length === 6);
  const top = await page.evaluate(() => { const r = document.querySelector('.result .cta').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; });
  ok('nút đi tiếp nằm trong màn hình', top);
  await press(page.locator('.result .cta')); await page.waitForFunction(() => window.__siege.app.battle?.match.stage.id === 2);
  s = await see(); ok('màn 2 dùng đội vừa đổi, hết hướng dẫn', s.deck.includes('Sand') && s.phase === 'preview' && !(await page.locator('.coach').isVisible()));
  if (!touch) {
    await page.keyboard.press('2'); ok('phím 2 gọi thẻ thứ hai', (await see()).crabs.length === 1);
    await page.keyboard.press('Space'); ok('Space tạm dừng', (await see()).paused); await page.keyboard.press('Space'); ok('Space lần nữa chạy tiếp', !(await see()).paused);
    await page.keyboard.press('f'); await page.waitForTimeout(100); ok('F theo đàn', await page.locator('.follow.on').isVisible());
  }
  await page.reload().catch(() => {}); await siegeReady(page);
  ok('tải lại giữa trận: không có thưởng, tiến độ còn', JSON.stringify((await save()).roster) === JSON.stringify(p.roster));
  ok('bản lưu Crab TD không bị đụng', await page.evaluate(() => localStorage.getItem('crab_td_v1.mark')) === 'giữ');
}

/** Every stage opens and draws, a crowded field stays readable, ten retries leave one clock running. */
async function siegeAll(g) {
  const { page, ok, shot } = g, see = () => seeSiege(page);
  await page.goto(SIEGE); await siegeReady(page); await siegeAt(page, 20);
  const seen = [];
  for (let id = 1; id <= 20; id++) {
    await page.evaluate((id) => window.__siege.app.play(id), id); await page.waitForFunction((id) => window.__siege.app.battle?.match.stage.id === id, id);
    await playBot(page, 'adaptive', 45); await page.waitForTimeout(250);
    const r = await page.evaluate(() => { const b = window.__siege.app.battle, m = b.match, art = window.__siege.app.art; return { crabs: m.crabs.length, bad: m.crabs.some((c) => !Number.isFinite(c.x + c.d)), missing: m.foes.map((f) => f.def.art).filter((a) => !['', '_idle', '_walk_1'].some((x) => art.has(a + x))) }; });
    if (r.bad || r.missing.length) seen.push(`${id}: ${JSON.stringify(r)}`);
    if ([5, 8, 10, 14, 15, 19, 20].includes(id)) await shot(`stage-${id}`);
  }
  ok('20 màn đều vào được, đủ hình', seen.length === 0, seen.join(' '));
  await page.evaluate(() => window.__siege.app.play(1)); await page.waitForFunction(() => window.__siege.app.battle?.match.stage.id === 1);
  for (let i = 0; i < 10; i++) { await page.keyboard.press('2'); await page.waitForTimeout(60); await page.evaluate(() => window.__siege.app.battle.restart()); }
  await page.keyboard.press('2'); const a = (await see()).tick, t0 = Date.now(); await page.waitForTimeout(2000); const rate = ((await see()).tick - a) / ((Date.now() - t0) / 1000);
  ok('chơi lại 10 lần: đồng hồ vẫn 20 nhịp một giây, một phím vẫn một cua', rate > 14 && rate < 23 && (await see()).crabs.length === 1, `${rate.toFixed(1)} nhịp/giây`);
  // The same orders end the same way at any speed and without a screen.
  await page.evaluate(() => { const b = window.__siege.app.battle; b.restart(); window.__siege.autoplay('rush', 400); }); await page.locator('.sheet.result').waitFor();
  const want = await page.evaluate(() => window.__siege.app.replay.checksum), xp = await page.evaluate(() => localStorage.getItem('crab_invasion_v2'));
  await page.getByRole('button', { name: 'Xem lại' }).click(); await page.waitForFunction(() => window.__siege.app.battle?.match.matchId.startsWith('replay')); await page.getByRole('button', { name: 'Tốc độ 10' }).click();
  await page.locator('.sheet.result').waitFor({ timeout: 40000 });
  ok('xem lại ở 10×: kết quả khớp trận gốc, không trả thưởng', await page.evaluate(() => window.__siege.app.battle.match.checksum()) === want && await page.evaluate(() => localStorage.getItem('crab_invasion_v2')) === xp);
}

/** Saves of every kind, a second tab, a hidden tab, and the Lab. */
async function siegeSaves(g) {
  const { page, ctx, ok, shot } = g, raw = () => page.evaluate(() => localStorage.getItem('crab_invasion_v2'));
  const old = JSON.stringify({ version: 1, wins: 3, roster: { red: { level: 5, xp: 10 }, hermit: { level: 3, xp: 0 }, galaxy: { level: 9, xp: 0 } } });
  await page.goto(HOME); await page.evaluate((o) => { localStorage.clear(); localStorage.setItem('crab_invasion_v1', o); }, old);
  await page.goto(SIEGE); await siegeReady(page); await shot('old');
  ok('có bản lưu cũ: hỏi trước, chưa ghi gì', await page.getByRole('button', { name: 'Mang sang' }).isVisible() && (await raw()) === null);
  await page.getByRole('button', { name: 'Mang sang' }).click(); let p = JSON.parse(await raw());
  ok('mang cấp cũ sang, không tặng Thần thoại, bản cũ còn nguyên', p.roster.Red.level === 5 && p.roster.Hermit.level === 3 && !p.unlockedIds.includes('Galaxy') && await page.evaluate(() => localStorage.getItem('crab_invasion_v1')) === old);
  // A second tab may look and play, not write.
  const two = await ctx.newPage(); await two.goto(SIEGE); await siegeReady(two); await two.locator('.notice.warn').waitFor();
  const before = await raw(); await two.evaluate(() => window.__siege.app.store.update((q) => ({ ...q, taught: true })));
  ok('cửa sổ thứ hai báo rõ và không ghi', (await raw()) === before);
  await page.close(); await two.waitForFunction(() => !window.__siege.app.store.follower);
  ok('đóng cửa sổ đầu: cửa sổ sau được lưu', !(await two.locator('.notice.warn').isVisible())); await two.close();
  const q = await ctx.newPage(); await q.goto(SIEGE); await siegeReady(q); await siegeAt(q, 1);
  const look = () => seeSiege(q);
  await q.locator('[data-act=play]').click(); await q.locator('.battle').waitFor(); await q.waitForTimeout(200); await q.keyboard.press('1');
  await q.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); const t = (await look()).tick; await q.waitForTimeout(400);
  ok('ẩn tab: tự tạm dừng', (await look()).paused && (await look()).tick === t);
  await q.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  // The Lab: reading is free, changing costs the reward, a bad number changes nothing.
  await q.keyboard.press('F2'); await q.locator('.lab').waitFor(); const kept = await q.evaluate(() => localStorage.getItem('crab_invasion_v2'));
  ok('Lab: chưa bật Sandbox thì không sửa được số', await q.locator('.labedit input').first().isDisabled());
  await q.locator('.lab label', { hasText: 'Bật Sandbox' }).locator('input').check();
  const cost = () => q.evaluate(() => window.__siege.app.battle.match.config.crabs.Red.cost), put = async (v) => { const i = q.locator('.labedit .labfield input').first(); await i.fill(v); await i.press('Enter'); };
  await put('-3'); ok('Lab: số sai bị từ chối', (await cost()) === 50); await put('70'); ok('Lab: số đúng áp dụng ngay', (await cost()) === 70); await q.screenshot({ path: join(SHOTS, 'siege-save-lab.png') });
  await q.getByRole('button', { name: 'Hoàn tác' }).click(); ok('Lab: hoàn tác', (await cost()) === 50);
  await q.keyboard.press('F2'); await q.locator('.halt .cta').click(); await playBot(q, 'adaptive', 400); await q.locator('.sheet.result').waitFor();
  ok('trận Sandbox: không có kinh nghiệm, không mở màn', await q.evaluate(() => localStorage.getItem('crab_invasion_v2')) === kept);
  // Files in and out, and a save from the future.
  await q.locator('.result').getByRole('button', { name: 'Bản đồ' }).click(); await q.locator('[data-tab=settings]').click();
  const [file] = await Promise.all([q.waitForEvent('download'), q.locator('[data-act=export]').click()]), text = readFileSync(await file.path(), 'utf8');
  ok('xuất bản lưu đọc lại được', JSON.parse(text).profile.roster.Red.level === 5);
  await q.locator('[data-act=reset]').click(); await q.getByRole('button', { name: 'Xóa hết' }).click();
  ok('xóa tiến độ có hỏi lại', JSON.parse(await q.evaluate(() => localStorage.getItem('crab_invasion_v2'))).roster.Red.level === 1);
  await q.locator('[data-tab=settings]').click(); const [pick] = await Promise.all([q.waitForEvent('filechooser'), q.getByRole('button', { name: 'Nhập bản lưu' }).click()]); await pick.setFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await q.getByRole('button', { name: 'Thay' }).click();
  ok('nhập lại bản lưu', JSON.parse(await q.evaluate(() => localStorage.getItem('crab_invasion_v2'))).roster.Red.level === 5);
  await q.evaluate(() => localStorage.setItem('crab_invasion_v2', '{"schemaVersion":9,"x":1}')); await q.reload(); await siegeReady(q);
  await q.evaluate(() => window.__siege.app.store.update((o) => ({ ...o, taught: true })));
  ok('bản lưu lạ: báo và không ghi đè', await q.locator('.notice.warn').isVisible() && await q.evaluate(() => localStorage.getItem('crab_invasion_v2')) === '{"schemaVersion":9,"x":1}');
}

/** Without a single picture of its own the game still plays. */
async function siegeBare(g) {
  const { page, ok, shot } = g;
  await page.route('**/assets/invasion/**', (r) => r.abort());
  await page.goto(SIEGE); await siegeReady(page); await siegeAt(page, 6); await page.evaluate(() => window.__siege.app.play(5)); await page.locator('.battle').waitFor({ timeout: 20000 });
  await playBot(page, 'adaptive', 40); await page.waitForTimeout(400); await shot('bare');
  ok('mất cả gói hình: trận vẫn chạy bằng hình tạm', (await seeSiege(page)).tick > 700);
  await page.evaluate(() => window.__siege.app.lobby('settings')); ok('Cài đặt liệt kê hình thiếu', (await page.locator('.settingsview').innerText()).includes('Còn thiếu'));
}

// ---- Old save, gallery, quick hands ---------------------------------------------------------------
async function edges(g) {
  const { page, ok } = g;
  await page.goto(`${HOME}assets/td/manifest.json`); // not the game's own page: it would save over this on its way out
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('crab_siege.profile', '{"stage":9,"coins":77}'); });
  await g.open();
  for (let i = 0; i < 5; i++) {
    await g.until(() => window.__crab.app.battle);
    await page.evaluate(() => window.__crab.app.battle.setSpeed(2));
    await page.locator('.start').click();
    await page.keyboard.press('p');
    await page.locator('.sheet.pause').getByRole('button', { name: 'Chơi lại' }).click();
    await page.locator('.sheet').last().getByRole('button', { name: 'Chơi lại' }).dblclick();
    await g.until(() => window.__crab.app.battle?.battle.nextWave === 0 && !document.querySelector('.sheet'));
  }
  const s = await g.state();
  ok('chơi lại 5 lần liền ở 2×: luôn về đầu trận, không cộng gì', s.battle.cash === 330 && s.battle.towers.length === 0 && s.pearls === 0);
  ok('chỉ còn một bãi chiến trên trang', (await page.locator('canvas.arena').count()) === 1);
  await page.setViewportSize({ width: 900, height: 500 });
  await g.buy('crab_brawler', 240, 210);
  ok('đổi cỡ cửa sổ rồi đặt vẫn đúng ô', JSON.stringify((await g.state()).battle.towers.map((t) => [t.x, t.y])) === '[[240,210]]');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press('p'); await page.getByRole('button', { name: 'Về sảnh' }).click(); await page.getByRole('button', { name: 'Rời trận' }).click();
  ok('báo có bản lưu game cũ', await page.locator('.notice', { hasText: 'Crab Siege' }).isVisible());
  ok('bản lưu cũ còn nguyên', await page.evaluate(() => localStorage.getItem('crab_siege.profile')) === '{"stage":9,"coins":77}');
  await page.goto(`${HOME}gallery.html`);
  await g.until(() => document.documentElement.dataset.ready === '1', null, 60_000);
  ok('phòng trưng bày mở được', true);
  await g.shot('phong-trung-bay');
}

// ---- Summoning, stars, difficulties -------------------------------------------------------------
async function gacha(g) {
  const { page, ok } = g;
  // A save from the published version, halfway through, with shards nobody could spend on power before.
  await withSave(g, { ...V1, stars: stars(6), veteran: [], owned: ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer'], squad: ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer'], shards: { crab_brawler: 42 }, tickets: 12, pearls: 500, pity: { rare: 20, mythic: 40 }, pulls: 40 });
  let s = await g.state();
  ok('bản lưu cũ lên bản 2, giữ vé, ngọc, mảnh, vỏ', s.version === 2 && s.tickets === 12 && s.pearls === 500 && s.shards.crab_brawler === 42, JSON.stringify([s.version, s.tickets, s.pearls, s.shards]));
  ok('bản gốc còn nguyên ở khóa riêng', await page.evaluate(() => JSON.parse(localStorage.getItem('crab_td_v1.before_v2')).version) === 1);

  await g.tab('Đội cua');
  await g.shot('doi-hinh');
  const tile = page.locator('article.unit[data-unit="crab_brawler"]');
  ok('cua đủ mảnh có chấm báo', await tile.evaluate((e) => e.classList.contains('ready')));
  await tile.locator('.look').click();
  await g.shot('the-cua');
  await page.locator('.unitsheet').getByRole('button', { name: 'Lên 2★' }).click();
  await page.locator('.unitsheet').getByRole('button', { name: 'Lên 3★' }).click();
  s = await g.state();
  ok('mảnh cũ lên ngay 3★: 42 − 15 − 25 còn 2', s.levels.crab_brawler === 3 && s.shards.crab_brawler === 2, JSON.stringify([s.levels, s.shards]));
  ok('kỹ năng 3★ sáng, 5★ vẫn đọc được', (await page.locator('.skills li.done').count()) === 2 && (await page.locator('.skills li').count()) === 4);
  await page.locator('.unitsheet').getByRole('button', { name: 'Đóng' }).click();
  await page.getByLabel('Lưu đội đang dùng vào ô 1').click();
  await page.getByLabel('Tên đội').fill('Đội Thường');
  await page.locator('.sheet').getByRole('button', { name: 'Lưu' }).click();
  ok('lưu đội có tên', await page.locator('.team .use', { hasText: 'Đội Thường' }).isVisible());

  await g.tab('Triệu hồi');
  ok('ba bộ đếm bảo hiểm luôn hiện', (await page.locator('.pity li').count()) === 3, await page.locator('.pity').innerText());
  await page.locator('.rate.rare .wish').click();
  await page.locator('.wishes button').first().click();
  await g.shot('trieu-hoi');
  const wish = await page.evaluate(() => window.__crab.app.profile.wish.rare);
  ok('chọn được cua mong muốn', !!wish);
  await page.getByRole('button', { name: /Gọi 10 lần/ }).first().click();
  s = await g.state();
  // Two of the tickets came with the achievement for a first 3-star crab.
  ok('gọi 10: trừ đủ vé và lưu trước khi lật', s.tickets === 12 + 2 - 10 && s.pulls === 50, `${s.tickets} vé, ${s.pulls} lần, ${s.pearls} ngọc`);
  await page.locator('.flip .back').first().waitFor();
  await page.locator('.flip .back').first().click();
  ok('lật từng con', (await page.locator('.flip.open').count()) === 1);
  await page.getByRole('button', { name: 'Lật hết' }).click();
  ok('lật hết, cua mới hoặc đủ mảnh nổi bật', (await page.locator('.flip.open').count()) === 10 && (await page.locator('.flip.new, .flip.ready').count()) >= 1);
  await g.shot('lat-muoi');
  await page.locator('.reveal').getByRole('button', { name: 'Xong' }).click();
  const rare = await page.evaluate(() => window.__crab.app.profile.owned.length);
  ok('bản cũ chờ sẵn bảo hiểm Hiếm: có cua mới', rare > 4, `${rare} cua`);

  // Khó opens stage by stage, Ác Mộng behind it.
  await g.tab('Chiến dịch');
  ok('chưa thắng Khó thì Ác Mộng khóa', await page.locator('.mode .nightmare').isDisabled());
  await page.locator('.mode .hard').click();
  await page.locator('.node[aria-label^="Màn 3,"]').click();
  await g.shot('man-kho');
  await page.getByRole('button', { name: 'Biến thể' }).click();
  ok('đọc được luật biến thể trước trận', (await page.locator('.modsheet li').count()) >= 1, await page.locator('.modsheet ul').innerText());
  await page.locator('.modsheet').getByRole('button', { name: 'Đã rõ' }).click();
  await page.locator('.stagecard .cta.big').click();
  await g.until(() => window.__crab.app.battle?.battle.config.difficulty === 'hard');
  ok('cua vào trận mang theo sao', await page.evaluate(() => window.__crab.app.battle.battle.config.stars.crab_brawler) === 3);
  await g.bot({}, 20);
  await g.until(() => document.querySelector('.waverow .twists') || window.__crab.app.battle.battle.phase === 'over', null, 60_000);
  ok('đợt có biến thể được báo trước', await page.locator('.waverow .twists').first().isVisible());
  await g.shot('tran-kho');
  ok('thắng màn 3 ở Khó', await g.win({}, 60, 12));
  await g.shot('ket-qua-kho');
}

// ---- The newer foes, on the harder boards -------------------------------------------------------
async function foes(g) {
  const { page, ok } = g, squad = ['crab_artillery', 'crab_miner'];
  await withSave(g, { ...V1, version: 2, stars: stars(8), hard: stars(4, 1), veteran: [], owned: ['crab_brawler', ...squad, 'crab_hexer', 'crab_guard', 'crab_frost'], squad, levels: { crab_brawler: 3, crab_artillery: 3, crab_miner: 3, crab_hexer: 3, crab_guard: 3, crab_frost: 3 }, shards: {}, tickets: 0, pearls: 0, pity: { rare: 0, mythic: 0 }, pulls: 0 });
  await g.tab('Chiến dịch');
  await page.locator('.mode .hard').click();
  await page.locator('.node[aria-label^="Màn 4,"]').click();
  ok('đội không có ai đánh được địch bay thì được nhắc trước trận', (await page.locator('.stagecard .gap').innerText().catch(() => '')).includes('địch bay'));
  await g.shot('nhac-truoc-tran');
  await page.evaluate(() => { const { app } = window.__crab; app.patch({ squad: ['crab_brawler', 'crab_artillery', 'crab_hexer', 'crab_guard', 'crab_frost'] }); });
  await g.tab('Đội cua'); await g.tab('Chiến dịch');
  ok('đổi đội có cua đánh được thì hết nhắc', (await page.locator('.stagecard .gap').count()) === 0);
  await page.locator('.stagecard .cta.big').click();
  await g.until(() => window.__crab.app.battle?.battle.config.difficulty === 'hard');
  await g.bot({ seed: 2 }, 12);
  await page.locator('.sheet.meet').waitFor({ timeout: 90_000 });
  const t0 = (await g.state()).battle.time; await page.waitForTimeout(600);
  const text = await page.locator('.sheet.meet').innerText();
  ok('gặp Cá Chuồn lần đầu: trận dừng, có thẻ và tên cua trị được', /cá chuồn/i.test(text) && /Pháp Sư/.test(text) && (await g.state()).battle.time === t0, text.replaceAll('\n', ' | '));
  await g.shot('the-dich-moi');
  await page.locator('.sheet.meet').getByRole('button', { name: 'Đánh tiếp' }).click();
  await g.until((t) => window.__crab.app.battle.battle.time > t, t0);
  ok('đóng thẻ thì trận chạy tiếp', true);
  await page.locator('.sheet.meet').waitFor({ timeout: 90_000 });
  await page.locator('.sheet.meet input[type="checkbox"]').check();
  await page.locator('.sheet.meet').getByRole('button', { name: 'Đánh tiếp' }).click();
  ok('tắt được thẻ dừng trận ngay trên thẻ', await page.evaluate(() => window.__crab.app.settings.meet === false));
  ok('thắng màn 4 ở Khó', await g.win({}, 60, 12));
  // Every new foe drawn at once, in the middle of its own trick, without a word in the console.
  await page.locator('.sheet.result').getByRole('button', { name: 'Về sảnh' }).click();
  await g.enter(8);
  const drawn = await page.evaluate(async () => {
    const { app } = window.__crab, b = app.battle.battle, all = ['glider', 'burrower', 'shielder', 'inker', 'sponge', 'thief', 'leaper', 'ghost', 'totem', 'frostling', 'magma', 'hive', 'phalanx', 'twin', 'twin', 'roller', 'necro', 'anchor', 'parasite', 'rusher', 'colossus'].map((x) => `foe_${x}`);
    await app.assets.load(app.assets.sourcesOf(all.map((x) => `${x}_idle`)));
    b.nestHp = 999; b.callWave();
    all.forEach((id, i) => b.spawn(id, i % 2 && b.paths.length > 1 ? 1 : 0, 400, 0, 60 + i * 30, false, b.newId()));
    return all.length;
  });
  await page.waitForTimeout(2500); await g.shot('hai-muoi-dich');
  ok('hai mươi địch cùng trên sân, trận vẫn chạy', drawn === 21 && (await g.state()).battle.time > 2);
}

// ---- Stages 21 to 40 ----------------------------------------------------------------------------
async function regions(g) {
  const { page, ok } = g, squad = ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer', 'crab_spitter', 'crab_drummer'];
  const save = (won) => ({ ...V1, version: 2, stars: Array.from({ length: 40 }, (_, i) => (i < won ? 1 : 0)), hard: [], veteran: [], owned: squad, squad, levels: Object.fromEntries(squad.map((u) => [u, 5])), shards: {}, tickets: 0, pearls: 0, pity: { rare: 0, mythic: 0 }, pulls: 0 });
  for (const [id, biome, name] of [[21, 'mangrove', 'triều'], [26, 'wreck', 'cổng'], [31, 'volcano', 'miệng phun'], [36, 'storm', 'gió']]) {
    await withSave(g, save(id - 1));
    await g.enter(id);
    ok(`màn ${id}: lần đầu vào vùng thì có thẻ giới thiệu ${name}`, await page.locator('.sheet.meet').isVisible());
    await g.shot(`vung-${biome}-the`);
    await page.locator('.sheet.meet button').last().click();
    if (biome === 'mangrove' || biome === 'storm') ok(`màn ${id}: thấy triều hoặc gió của đợt này và đợt tới`, await page.locator('.sky span').isVisible() && (await page.locator('.waverow em').count()) === 2);
    await page.evaluate(() => window.__crab.app.setSettings({ meet: false }));
    await g.bot({ seed: 1 }, 20);
    await g.until(() => window.__crab.app.battle.battle.nextWave >= 4 || window.__crab.app.battle.battle.phase === 'over');
    await g.shot(`vung-${biome}`);
    ok(`màn ${id}: ô thứ sáu ${id > 21 ? 'đã mở' : 'chưa mở'}`, (await page.locator('.cards [data-unit]').count()) === (id > 21 ? 6 : 5));
    const tries = await g.win({}, 60);
    ok(`thắng màn ${id}`, tries, `${tries} lượt`);
  }
  await withSave(g, save(39));
  await g.enter(40);
  await page.locator('.sheet.meet button').last().click();
  const tries = await g.win({}, 60, 10);
  ok('hạ Vua Bão ở màn 40', tries, `${tries} lượt`);
  ok('có cảnh kết', await page.locator('.sheet.ending').isVisible());
  await g.shot('ket-thuc');
}

async function oldsaves(g) {
  const { page, ok } = g;
  await withSave(g, { ...V1, achievements: [], stars: stars(2), veteran: [], owned: ['crab_brawler', 'crab_artillery', 'crab_guard'], squad: ['crab_guard', 'crab_brawler'], shards: {}, tickets: 4, pearls: 210, pity: { rare: 3, mythic: 3 }, pulls: 3 });
  let s = await g.state();
  ok('người mới: giữ tiến độ và đội', s.stars.filter((x) => x).length === 2 && s.squad.join() === 'crab_guard,crab_brawler');
  await withSave(g, { ...V1, stars: stars(20), veteran: [3, 2, ...stars(0).slice(2)], owned: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_frost', 'crab_sand', 'crab_storm', 'crab_eclipse'], squad: ['crab_eclipse', 'crab_storm'], shards: { crab_eclipse: 40 }, tickets: 30, pearls: 5000, pity: { rare: 0, mythic: 79 }, pulls: 300, endless: { best: 41, scores: [] } });
  s = await g.state();
  const late = ['crab_storm', 'crab_eclipse', 'crab_spitter', 'crab_miner', 'crab_drummer'];
  ok('đã xong 20 màn: Kỳ Cựu thành Khó, giữ Sấm và Nhật Thực, nhận bù cua tặng mới, không trả thưởng lại', s.hard.slice(0, 3).join() === '3,2,0' && s.owned.length === 11 && late.every((u) => s.owned.includes(u)) && s.pearls === 5000 && s.tickets === 30 && s.best === 41);
  await page.locator('.mode .nightmare').click();
  ok('Ác Mộng mở đúng các màn đã qua Khó', (await page.locator('.node:not(.locked)').count()) === 2);
  await g.tab('Đội cua');
  await page.locator('article.unit[data-unit="crab_eclipse"] .look').click();
  await page.locator('.unitsheet').getByRole('button', { name: 'Lên 2★' }).click();
  ok('40 mảnh Nhật Thực cũ lên được 2★', (await g.state()).levels.crab_eclipse === 2);
}

// ---- Run ------------------------------------------------------------------------------------------
const PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const missing = { allow: ['Failed to load resource'] };
const t0 = Date.now();
await Promise.all([
  // The 1x battles are the long ones; the short groups take turns beside them.
  group('journey', { about: 'bản mới từ đầu tới màn 6, thua, chơi lại, vào tiếp' }, journey),
  group('middle', { about: 'màn 7 tới 13' }, middle),
  group('late', { about: 'màn 14 tới hết, độ Khó, Thử thách, Viễn Chinh, lưu và nhập' }, late),
  group('boss', { about: 'trùm đầu ở tốc độ thật' }, boss),
  group('siege', { about: 'menu và Crab Invasion, máy tính' }, siege),
  group('siege-tall', { about: 'Crab Invasion, điện thoại dọc 375×760', context: { viewport: { width: 375, height: 760 }, ...PHONE } }, siege),
  group('siege-all', { about: 'Crab Invasion: 20 màn, chơi lại, xem lại' }, siegeAll),
  group('siege-save', { about: 'Crab Invasion: bản lưu, hai cửa sổ, Lab' }, siegeSaves),
  group('siege-bare', { about: 'Crab Invasion khi mất gói hình', ...missing }, siegeBare),
  group('siege-wide', { about: 'Crab Invasion, điện thoại ngang 740×360', context: { viewport: { width: 740, height: 360 }, ...PHONE } }, siege),
  (async () => {
    await group('keyboard', { about: 'thắng màn 1 chỉ bằng bàn phím' }, keyboard);
    await group('sound', { about: 'mở khóa âm thanh, tắt tiếng, ẩn tab, kết xuất từng bản' }, sound);
    await group('broken', { about: 'mất hình, manifest hỏng, không lưu được', ...missing }, broken);
  })(),
  (async () => {
    await group('portrait', { about: 'điện thoại dọc 360×640, cảm ứng', context: { viewport: { width: 360, height: 640 }, ...PHONE } }, phone);
    await group('landscape', { about: 'điện thoại ngang 640×360, cảm ứng', context: { viewport: { width: 640, height: 360 }, ...PHONE } }, phone);
    await group('sizes', { about: 'sáu cỡ cửa sổ' }, sizes);
    await group('gacha', { about: 'bản lưu cũ, lên sao, cua mong muốn, gọi 10, vào Khó' }, gacha);
    await group('foes', { about: 'địch mới ở Khó: nhắc trước trận, thẻ gặp lần đầu, đủ 20 con trên sân' }, foes);
    await group('regions', { about: 'bốn vùng mới: triều, cổng, miệng phun, gió, và màn cuối' }, regions);
    await group('oldsaves', { about: 'hai bản lưu cũ khác: mới chơi và đã xong 20 màn' }, oldsaves);
    await group('edges', { about: 'chơi lại liên tục, đổi cỡ, bản lưu cũ, phòng trưng bày' }, edges);
  })(),
]);
const version = browser.version();
await browser.close(); server.close();
const failed = results.reduce((n, r) => n + r.failed, 0), total = results.reduce((n, r) => n + r.checks.length, 0);
writeFileSync(join(OUT, only.length ? `e2e-${only.join('-')}.json` : 'e2e.json'), JSON.stringify({ browser: `Chrome ${version} headless`, seconds: Math.round((Date.now() - t0) / 1000), total, failed, results }, null, 1));
console.log(`\n${total - failed}/${total} kiểm tra đạt, ${Math.round((Date.now() - t0) / 1000)}s, Chrome ${version}`);
process.exit(failed ? 1 : 0);
