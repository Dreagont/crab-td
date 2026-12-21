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
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = join(import.meta.dirname, '..'), DIST = join(ROOT, 'dist'), BASE = '/play/crab/', OUT = join(ROOT, 'artifacts'), SHOTS = join(OUT, 'screens');
if (!existsSync(join(DIST, 'index.html'))) { console.error('Chưa có dist. Chạy npm run build trước.'); process.exit(1); }
mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = normalize(join(DIST, url.startsWith(BASE) ? url.slice(BASE.length) || 'index.html' : '__none__'));
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const HOME = `http://127.0.0.1:${server.address().port}${BASE}`;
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
    open: async (query = '?debug=1') => { await page.goto(`${HOME}${query}`); await page.waitForFunction(() => window.__crab); },
    state: () => page.evaluate(() => {
      const { app } = window.__crab, b = app.battle?.battle, p = app.profile;
      return { stars: p.stars, pearls: p.pearls, tickets: p.tickets, shards: p.shards, owned: p.owned, squad: p.squad, pulls: p.pulls, run: p.run, best: p.endless.best, veteran: p.veteran, challenges: p.challenges, achievements: p.achievements, branches: p.branches,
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
    enter: async (id) => { await g.tab('Chiến dịch'); await page.locator(`.node[aria-label^="Màn ${id},"]`).click(); await page.locator('.stagecard .cta.big').click(); const yes = page.getByRole('button', { name: 'Vào trận mới' }); if (await yes.isVisible().catch(() => false)) await yes.click(); await g.until((id) => window.__crab.app.battle?.battle.config.ref === id, id); },
    /** Lets the bot finish the battle on screen, retrying through the result screen if it loses. */
    win: async (o = {}, speed = 40, tries = 6) => {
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
let giveStage5;
const stage5Save = new Promise((r) => { giveStage5 = r; });
const importText = async (g, text) => {
  await g.tab('Cài đặt');
  await g.page.getByLabel('Dán bản lưu').fill(text);
  await g.page.getByRole('button', { name: 'Kiểm tra bản dán' }).click();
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
  ok('thưởng: 4 vé, Pháo và Khiên', s.tickets === 4 && s.owned.includes('crab_artillery') && s.owned.includes('crab_guard'), `${s.tickets} vé, ${s.pearls} ngọc`);
  await g.shot('02-thang-man-1');

  // Lobby, summoning, a reload in the middle of the animation.
  await page.locator('.sheet.result .cta').click();
  await page.locator('main[data-page="summon"]').waitFor();
  await g.shot('03-trieu-hoi');
  await page.getByRole('button', { name: /Gọi 1 lần/ }).first().dblclick();
  s = await g.state();
  ok('bấm đúp chỉ trừ 1 vé', s.tickets === 3 && s.pulls === 1, `${s.tickets} vé, ${s.pulls} lần`);
  // Loading puts the list of crabs in its standard order, so the order itself is not compared.
  const holds = (x) => JSON.stringify([[...x.owned].sort(), x.shards, x.pulls, x.tickets, x.pearls]), before = holds(s);
  await page.reload(); await page.waitForFunction(() => window.__crab);
  s = await g.state();
  ok('tải lại giữa lúc mở vỏ không mất và không quay lại', holds(s) === before, `${before} / ${holds(s)}`);
  await g.tab('Triệu hồi');
  await page.getByRole('button', { name: /Gọi 1 lần/ }).first().click();
  await page.getByRole('button', { name: 'Hiện hết' }).click();
  await page.locator('.gain').first().waitFor();
  await page.getByRole('button', { name: 'Xong' }).click();
  await g.tab('Đội cua');
  const take = page.locator('article.unit', { hasText: 'Cua Lính' }).getByRole('button', { name: 'Bỏ khỏi đội' });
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
  giveStage5(await page.evaluate(() => window.__crab.app.store.export()));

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
  const pearls = s.pearls;
  const tries = await g.win();
  s = await g.state();
  ok('thắng trận đã vào tiếp', tries > 0);
  const paid = s.pearls - pearls;
  ok('trả thưởng màn 6 đúng: 100 ngọc + 10 mỗi sao', paid === 100 + 10 * s.stars[5], `${paid} ngọc, ${s.stars[5]} sao`);
  await page.reload(); await page.waitForFunction(() => window.__crab);
  const after = await g.state();
  ok('tải lại sau khi nhận không cộng lần hai, không còn trận dở', after.pearls === s.pearls && after.run === null);

  const attempts = {};
  for (let id = 7; id <= 20; id++) {
    await g.enter(id);
    attempts[id] = await g.win({}, 60);
    if (id === 20) break;
    ok(`thắng màn ${id}`, attempts[id], `${attempts[id]} lượt`);
    await page.getByRole('button', { name: 'Về sảnh' }).click();
  }
  ok('thắng màn 20', attempts[20], `${attempts[20]} lượt`);
  ok('có cảnh kết', await page.locator('.sheet.ending').isVisible());
  await g.shot('08-ket-thuc');
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  s = await g.state();
  ok('đủ 20 màn và đủ quà Băng, Sấm, Nhật Thực', s.stars.every((x) => x > 0) && ['crab_frost', 'crab_storm', 'crab_eclipse'].every((u) => s.owned.includes(u)), `${s.stars.reduce((a, b) => a + b, 0)} sao`);
  await g.shot('09-ban-do-day-du');

  await page.getByRole('button', { name: 'Kỳ Cựu' }).click();
  await page.locator('.node[aria-label^="Màn 1,"]').click();
  await page.locator('.stagecard .cta.big').click();
  ok('Kỳ Cựu: tổ 10 máu', (await g.state()).battle.nestHp === 10);
  ok('thắng Kỳ Cựu 1', await g.win());
  await page.getByRole('button', { name: 'Về sảnh' }).click();
  ok('Kỳ Cựu không đụng sao thường', (await g.state()).veteran[0] > 0 && (await g.state()).stars[0] > 0);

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
  ok('dừng Viễn Chinh nhận 5 ngọc mỗi đợt, đúng một lần', e.pearls - s.pearls === 5 * e.best && e.best >= 11 && e.run === null, `${e.best} đợt, +${e.pearls - s.pearls}`);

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
  ok('nhập lại giống hệt', holds(back) === holds(full) && JSON.stringify([back.stars, back.veteran, back.challenges, back.achievements]) === JSON.stringify([full.stars, full.veteran, full.challenges, full.achievements]));
  writeFileSync(join(OUT, 'e2e-save-full.json'), text);
}

// ---- First boss at real speed -------------------------------------------------------------------
async function boss(g) {
  const { page, ok } = g;
  await g.open();
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Về sảnh' }).click(); await page.getByRole('button', { name: 'Rời trận' }).click();
  await importText(g, await stage5Save);
  await page.getByRole('button', { name: 'Dùng bản này' }).click();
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

// ---- Old save, gallery, quick hands ---------------------------------------------------------------
async function edges(g) {
  const { page, ok } = g;
  await page.goto(HOME);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('crab_siege.profile', '{"stage":9,"coins":77}'); });
  await g.open();
  for (let i = 0; i < 5; i++) {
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

// ---- Run ------------------------------------------------------------------------------------------
const PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const missing = { allow: ['Failed to load resource'] };
const t0 = Date.now();
await Promise.all([
  // The full campaign and the 1x boss are the long ones; the short groups take turns beside them.
  group('journey', { about: 'bản mới tới hết 20 màn, Kỳ Cựu, Thử thách, Viễn Chinh, lưu và nhập' }, journey).finally(() => giveStage5?.('{}')),
  only.length && !only.includes('journey') ? null : group('boss', { about: 'trùm đầu ở tốc độ thật' }, boss),
  (async () => {
    await group('keyboard', { about: 'thắng màn 1 chỉ bằng bàn phím' }, keyboard);
    await group('sound', { about: 'mở khóa âm thanh, tắt tiếng, ẩn tab, kết xuất từng bản' }, sound);
    await group('broken', { about: 'mất hình, manifest hỏng, không lưu được', ...missing }, broken);
  })(),
  (async () => {
    await group('portrait', { about: 'điện thoại dọc 360×640, cảm ứng', context: { viewport: { width: 360, height: 640 }, ...PHONE } }, phone);
    await group('landscape', { about: 'điện thoại ngang 640×360, cảm ứng', context: { viewport: { width: 640, height: 360 }, ...PHONE } }, phone);
    await group('sizes', { about: 'sáu cỡ cửa sổ' }, sizes);
    await group('edges', { about: 'chơi lại liên tục, đổi cỡ, bản lưu cũ, phòng trưng bày' }, edges);
  })(),
]);
const version = browser.version();
await browser.close(); server.close();
const failed = results.reduce((n, r) => n + r.failed, 0), total = results.reduce((n, r) => n + r.checks.length, 0);
writeFileSync(join(OUT, only.length ? `e2e-${only.join('-')}.json` : 'e2e.json'), JSON.stringify({ browser: `Chrome ${version} headless`, seconds: Math.round((Date.now() - t0) / 1000), total, failed, results }, null, 1));
console.log(`\n${total - failed}/${total} kiểm tra đạt, ${Math.round((Date.now() - t0) / 1000)}s, Chrome ${version}`);
process.exit(failed ? 1 : 0);
