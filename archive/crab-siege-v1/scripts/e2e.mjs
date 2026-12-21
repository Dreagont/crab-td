/**
 * Browser test of the whole loop, through real clicks and keys.
 *   npm run e2e                     builds nothing; expects the URL below to be served
 *   E2E_URL=http://localhost:4173   test another server (e.g. `npm run preview`)
 *   E2E_CHANNEL=msedge              use Edge instead of Chrome
 *   E2E_ONLY=mobile,crowd           run some groups only (journey, art, mobile, crowd)
 * Screenshots land in artifacts/e2e. Battles after the tutorial are played by the bot at high speed.
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const URL_ = `${process.env.E2E_URL ?? 'http://localhost:5173'}/?debug=1`;
const OUT = 'artifacts/e2e';
mkdirSync(OUT, { recursive: true });
const only = process.env.E2E_ONLY?.split(',');
const want = (group) => !only || only.includes(group);
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
const problems = [];
let passed = 0;

async function open(viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: opts.touch ?? false, reducedMotion: opts.reducedMotion });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !opts.allowErrors) problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  if (opts.route) await opts.route(page);
  await page.goto(URL_);
  return { ctx, page };
}
const step = async (name, run) => { const t = Date.now(); await run(); passed++; console.log(`ok  ${name} (${Date.now() - t} ms)`); };
const battle = (page, fn) => page.evaluate(`(() => { const s = window.__crab.screen, b = s.battle; return (${fn})(b, s); })()`);
const profile = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('crab_siege.profile')));
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const fast = (page, scale) => page.evaluate((v) => { window.__crab.screen.debugScale = v; }, scale);
const when = (page, fn, timeout = 30000) => page.waitForFunction(`(() => { const s = window.__crab.screen; return s && (${fn})(s.battle, s); })()`, null, { timeout, polling: 50 });
const money = async (page, key) => Number(await page.locator(`[data-money=${key}]`).textContent());

/** Lets the bot finish the running battle. Returns win or lose. */
async function botPlay(page, style = 'active', scale = 8, seed = 1) {
  await page.evaluate(([st, sc, sd]) => { window.__crab.attachBot(st, sd); window.__crab.screen.debugScale = sc; }, [style, scale, seed]);
  await page.waitForSelector('.battle .sheet', { timeout: 120000 });
  return battle(page, '(b) => b.outcome');
}

/** The full journey of one player, in order. */
async function journey() {
  const { page, ctx } = await open({ width: 1280, height: 720 });

  await step('new save opens stage 1 directly with one button and one instruction', async () => {
    const t0 = Date.now();
    await page.waitForSelector('.battle .card');
    assert.ok(Date.now() - t0 < 10000);
    assert.equal(await page.locator('.card').count(), 1);
    assert.equal(await page.locator('.ulti').isVisible(), false);
    assert.match(await page.locator('.hint').textContent(), /Cua Lính/);
    await shot(page, '01-cold-open');
  });

  await step('keyboard: 1 spawns, a second press during cooldown costs nothing', async () => {
    await page.keyboard.press('1');
    const a = await battle(page, '(b) => ({ n: b.count("ally"), sand: b.sand })');
    await page.keyboard.press('1');
    const c = await battle(page, '(b) => ({ n: b.count("ally"), sand: b.sand })');
    assert.equal(a.n, 1); assert.equal(c.n, 1);
    assert.ok(c.sand >= a.sand);
  });

  await step('losing focus pauses the battle; nothing is simulated meanwhile', async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const t = await battle(page, '(b) => b.tick');
    await page.waitForTimeout(400);
    assert.equal(await battle(page, '(b) => b.tick'), t);
    await shot(page, '02-paused');
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await when(page, `(b) => b.tick > ${t}`);
  });

  await step('the guard arrives mid-battle and can be spawned with a click', async () => {
    await page.locator('.speed').click();
    while (!(await battle(page, '(b) => b.slots[1].unit'))) { await page.keyboard.press('1'); await page.waitForTimeout(300); }
    assert.equal(await page.locator('.card').count(), 2);
    await when(page, '(b) => b.spawnCheck(1) === null');
    await shot(page, '03-guard');
    await page.locator('[data-unit=crab_guard]').click();
    assert.equal(await battle(page, '(b) => b.stats.spawned.crab_guard'), 1);
  });

  await step('the borrowed ulti works with Space', async () => {
    await when(page, '(b) => b.ultiReady && b.ultiAim() !== null');
    await shot(page, '04-ulti-ready');
    await page.keyboard.press('Space');
    assert.equal(await battle(page, '(b) => b.stats.ultis'), 1);
    await when(page, '(b) => b.ulti && b.ulti.phase === "pull" && b.ulti.t < 8', 5000);
    await shot(page, '05-ulti-pull');
    await when(page, '(b) => !b.ulti', 5000);
    await shot(page, '06-ulti-blast');
  });

  await step('stage 1 is won by hand and pays the tutorial ticket', async () => {
    while (!(await battle(page, '(b) => b.outcome'))) { await page.keyboard.press('1'); await page.keyboard.press('2'); await page.waitForTimeout(150); }
    await page.waitForSelector('.sheet.win');
    await shot(page, '07-win');
    assert.equal((await profile(page)).tutorialTicket, 'pending');
  });

  await step('a reload keeps the pending ticket; the roll gives the artillery; a reload does not give the ticket back', async () => {
    await page.reload();
    await page.waitForSelector('.gacha');
    await shot(page, '08-gacha');
    await page.locator('[data-cta=roll]').dblclick({ delay: 5 }).catch(() => {});
    await page.waitForSelector('.reveal');
    await page.waitForTimeout(650);
    await shot(page, '09-reveal');
    const p = await profile(page);
    assert.equal(p.tutorialTicket, 'used');
    assert.equal(p.owned.filter((u) => u === 'crab_artillery').length, 1);
    await page.reload();
    await page.waitForSelector('.lobby');
    assert.equal((await profile(page)).tutorialTicket, 'used');
    assert.equal(await page.locator('[data-act=equip-nudge]').count(), 1);
    await shot(page, '10-map-nudge');
  });

  await step('equip the artillery and start stage 2', async () => {
    await page.locator('[data-act=equip-nudge]').click();
    assert.ok((await profile(page)).squad.includes('crab_artillery'));
    await page.locator('[data-cta=play]').click();
    await page.waitForSelector('.battle .card');
    assert.equal(await battle(page, '(b) => b.stage.id'), 2);
  });

  await step('a loss explains itself and retries at once', async () => {
    await fast(page, 20);
    await page.waitForSelector('.sheet.lose', { timeout: 60000 });
    await shot(page, '11-loss');
    await page.locator('[data-cta=retry]').click();
    await page.waitForSelector('.battle .card');
    assert.equal(await battle(page, '(b) => b.stage.id * 1000 + b.tick < 2010'), true);
  });

  await step('abandoning pays nothing', async () => {
    const before = await profile(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Bỏ trận' }).click();
    await page.waitForSelector('.lobby');
    const after = await profile(page);
    assert.deepEqual([after.tickets, after.pearls, after.cleared], [before.tickets, before.pearls, before.cleared]);
  });

  for (const id of [2, 3, 4, 5]) {
    await step(`stage ${id} is cleared with Common Lv1 crabs`, async () => {
      if (!(await page.locator('.battle').count())) await page.locator('[data-cta=play]').click();
      await page.waitForSelector('.battle .card');
      assert.equal(await battle(page, '(b) => b.stage.id'), id);
      let outcome = '', tries = 0;
      while (outcome !== 'win' && tries++ < 4) {
        if (tries > 1) await page.locator('[data-cta=retry]').click();
        await page.evaluate((sd) => { window.__crab.attachBot('active', sd); window.__crab.screen.debugScale = 6; }, tries);
        if (id === 3 || id === 5) {
          await when(page, '(b) => b.bosses.some((f) => f.usingSkill && f.state === "windup") || b.outcome', 60000);
          await fast(page, 1); await page.waitForTimeout(350);
          await shot(page, `12-stage${id}-boss`);
        } else { await when(page, '(b) => b.time > 30 || b.outcome', 60000); await shot(page, `12-stage${id}`); }
        outcome = await botPlay(page, 'active', 8, tries);
      }
      assert.equal(outcome, 'win');
      assert.deepEqual((await battle(page, '(b) => b.slots.map((s) => s.level)')), [1, 1, 1, 1]);
      await shot(page, `13-stage${id}-win`);
      const offer = page.locator('[data-act^=equip-]');
      if ((await offer.count()) && id < 4) await offer.first().click();
      const next = page.locator('[data-cta=next]');
      if (await next.count()) await next.click(); else await page.locator('[data-cta=home]').click();
    });
  }

  await step('replay pays 8 pearls and no tickets', async () => {
    await page.waitForSelector('.lobby');
    const before = await profile(page);
    await page.locator('[data-stage="2"]').click();
    await page.locator('[data-cta=play]').click();
    await page.waitForSelector('.battle .card');
    assert.equal(await botPlay(page), 'win');
    const after = await profile(page);
    assert.equal(after.pearls - before.pearls, 8);
    assert.equal(after.tickets, before.tickets);
    await page.locator('[data-act=squad]').click();
  });

  await step('squad, forge and regular rolls', async () => {
    await page.waitForSelector('.squad');
    await shot(page, '14-squad');
    await page.locator('[data-unit=crab_frost]').click();
    assert.equal(await page.locator('.slot.target').count(), 4);
    await page.locator('[data-slot="0"]').click();
    let p = await profile(page);
    assert.equal(p.squad[0], 'crab_frost');
    assert.equal(new Set(p.squad).size, 4);
    await page.locator('[data-tab=forge]').click();
    const pearls = await money(page, 'pearls'), tickets = await money(page, 'tickets');
    await page.locator('[data-upgrade=crab_brawler]').click();
    assert.equal(await money(page, 'pearls'), pearls - 25);
    assert.equal(await money(page, 'tickets'), tickets + 1);
    await shot(page, '15-forge');
    await page.locator('[data-tab=gacha]').click();
    for (let left = tickets + 1; left > 0; left--) {
      await page.locator('[data-cta=roll]').click();
      await page.waitForSelector('.reveal');
      assert.equal((await profile(page)).tickets, left - 1);
      await page.locator('[data-act=roll-close]').click();
    }
    assert.equal(await page.locator('[data-cta=roll]').isDisabled(), true);
    p = await profile(page);
    await page.reload();
    await page.waitForSelector('.lobby');
    assert.deepEqual(await profile(page), p);
  });

  await step('settings: toggles persist, log exports, reset asks first', async () => {
    await page.locator('[data-tab=settings]').click();
    await page.locator('[data-setting=lowFx]').check();
    await page.locator('[data-setting=shake]').check();
    assert.deepEqual([(await profile(page)).settings.lowFx, (await profile(page)).settings.shake], [true, false]);
    await shot(page, '16-settings');
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act=export-log]').click()]);
    assert.equal(file.suggestedFilename(), 'crab_siege_playlog.json');
    const log = JSON.parse(await page.evaluate(() => window.__crab.log.export()));
    const names = new Set(log.entries.map((e) => e.name));
    for (const n of ['first_spawn', 'first_guard', 'first_ult', 'result', 'retry', 'roll', 'next_stage']) assert.ok(names.has(n), n);
    await page.locator('[data-act=reset]').click();
    assert.equal((await profile(page)).cleared.length, 5);
    await page.locator('[data-act=reset-yes]').click();
    await page.waitForSelector('.battle.tutorial');
    assert.deepEqual((await profile(page)).cleared, []);
  });
  await ctx.close();
}

async function missingArt() {
  await step('all art missing: placeholders, the battle still plays through', async () => {
    const t = await open({ width: 1280, height: 720 }, { allowErrors: true, route: async (pg) => { await pg.route('**/assets/**', (r) => r.abort()); } });
    await t.page.waitForSelector('.battle .card');
    assert.ok(await t.page.evaluate(() => window.__crab.lib.missing().length >= 34));
    await t.page.evaluate(() => { window.__crab.attachBot('active'); window.__crab.screen.debugScale = 4; });
    await when(t.page, '(b) => b.count("enemy") >= 3 && b.count("ally") >= 3');
    await shot(t.page, '17-placeholder');
    assert.equal(await botPlay(t.page), 'win');
    await t.ctx.close();
  });

  await step('broken manifest: files are still found by their contract path', async () => {
    const t = await open({ width: 1280, height: 720 }, { allowErrors: true, route: async (pg) => { await pg.route('**/manifest.json*', (r) => r.fulfill({ body: '{"schemaVersion":' })); } });
    await t.page.waitForSelector('.battle .card');
    const r = await t.page.evaluate(() => ({ missing: window.__crab.lib.missing(), problems: window.__crab.lib.problems }));
    assert.deepEqual(r.missing, []);
    assert.equal(r.problems.length, 1);
    await t.ctx.close();
  });
}

async function mobile(name, size) {
    await step(`mobile ${name}: everything fits and is tappable`, async () => {
      const t = await open(size, { touch: true });
      const pg = t.page, tag = name.split(' ')[0];
      await pg.waitForSelector('.battle .card');
      await pg.locator('.card').first().tap();
      assert.equal(await battle(pg, '(b) => b.count("ally")'), 1);
      await shot(pg, `18-${tag}-start`);
      // Jump to a full squad on stage 5 to check the busiest HUD.
      await pg.evaluate(() => {
        const a = window.__crab, p = a.profile;
        a.commit({ ...p, owned: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_eclipse'], squad: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer'], hero: 'crab_eclipse', cleared: [1, 2, 3, 4], tutorialTicket: 'used' });
        a.play(5); a.attachBot('active'); a.screen.debugScale = 5;
      });
      await when(pg, '(b) => b.bosses.length === 2 || b.outcome', 60000);
      await fast(pg, 1);
      await shot(pg, `19-${tag}-boss`);
      const layout = await pg.evaluate(() => {
        const r = (q) => [...document.querySelectorAll(q)].map((e) => { const b = e.getBoundingClientRect(); return { q, l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; });
        return { vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, field: r('.field')[0], buttons: [...r('.card'), ...r('.ulti'), ...r('.sq'), ...r('.walletup:not(.done)')] };
      });
      assert.ok(layout.sw <= layout.vw);
      for (const b of layout.buttons) {
        assert.ok(b.l >= 0 && b.r <= layout.vw && b.t >= 0 && b.b <= layout.vh + 0.5, `outside: ${JSON.stringify(b)}`);
        assert.ok(b.w >= 40 && b.h >= 34, `too small: ${JSON.stringify(b)}`);
        assert.ok(b.b <= layout.field.t + 0.5 || b.t >= layout.field.b - 0.5, `covers the lane: ${JSON.stringify(b)}`);
      }
      await pg.evaluate(() => window.__crab.openLobby('map'));
      for (const tab of ['map', 'squad', 'forge', 'gacha', 'settings']) {
        await pg.locator(`[data-tab=${tab}]`).tap();
        assert.ok(await pg.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth), `${tab} scrolls sideways`);
        await shot(pg, `20-${tag}-${tab}`);
      }
      await t.ctx.close();
    });
}

async function crowd() {
  await step('48 units alive: frame time', async () => {
    const t = await open({ width: 1280, height: 720 });
    await t.page.waitForSelector('.battle .card');
    const r = await t.page.evaluate(async () => {
      const s = window.__crab.screen, b = s.battle;
      b.spawn(0);
      const proto = b.fighters[0];
      const ids = ['crab_guard', 'crab_brawler', 'crab_artillery', 'crab_hexer'], foes = ['foe_brute', 'foe_shooter', 'foe_runner', 'foe_breaker'];
      const clone = (def, side, i) => ({ ...proto, id: 9000 + i, side, def, hp: 1e6, maxHp: 1e6, x: side === 'ally' ? 420 - i * 6 : 520 + i * 6, prevX: 0, skillTargets: [] });
      b.fighters = [];
      for (let i = 0; i < 24; i++) {
        b.fighters.push(clone(window.__crabDef(ids[i % 4]), 'ally', i));
        b.fighters.push(clone(window.__crabDef(foes[i % 4]), 'enemy', i + 24));
      }
      const times = [];
      let last = performance.now();
      await new Promise((done) => { const f = (n) => { times.push(n - last); last = n; if (times.length < 180) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      times.sort((x, y) => x - y);
      return { alive: b.fighters.length, median: times[90], p95: times[171] };
    });
    await shot(t.page, '21-crowd');
    console.log('    ', JSON.stringify(r));
    assert.equal(r.alive, 48);
    assert.ok(r.median < 34, 'slower than 30 fps');
    await t.ctx.close();
  });
}

try {
  // Independent players run side by side; the frame-time check runs alone so nothing skews it.
  const runs = await Promise.allSettled([
    want('journey') && journey(), want('art') && missingArt(),
    want('mobile') && mobile('portrait 360x640', { width: 360, height: 640 }),
    want('mobile') && mobile('landscape 640x360', { width: 640, height: 360 }),
  ]);
  const failed = runs.filter((x) => x.status === 'rejected').map((x) => x.reason);
  for (const extra of failed.slice(1)) console.error('\nALSO FAILED', extra);
  if (failed.length) throw failed[0];
  if (want('crowd')) await crowd();

  assert.deepEqual([...new Set(problems)], [], 'console problems');
  console.log(`\n${passed} steps passed, no console errors or warnings`);
} catch (err) {
  console.error('\nFAILED', err);
  if (problems.length) console.error('console:', [...new Set(problems)]);
  for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${OUT}/failure.png` }).catch(() => {});
  process.exitCode = 1;
} finally { await browser.close(); }
