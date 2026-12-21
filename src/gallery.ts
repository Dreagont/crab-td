import './fonts';
import './style.css';
import './gallery.css';
import { CUE_IDS, GameAudio, toWav, type Cue } from './audio/audio';
import { TRACKS, trackSeconds } from './audio/music';
import { Bot } from './bot/bot';
import { foeName } from './data/enemies';
import { campaignConfig } from './data/modes';
import { SKINS, TICK, type SkinId } from './data/rules';
import { WORLDS } from './data/stages';
import { BOSS_IDS, ENEMY_IDS, UNIT_IDS, type Biome } from './data/types';
import { RARITY_NAME, UNITS } from './data/units';
import { newProfile } from './meta/profile';
import { Assets, TILE_OF } from './render/assets';
import { Fx } from './render/fx';
import { GENERATORS } from './render/manifest';
import { propsOf } from './render/lands';
import { NO_OVERLAY, Renderer } from './render/renderer';
import { Battle } from './sim/battle';
import { ArtView } from './ui/art';
import { h } from './ui/dom';

/**
 * Everything the game can draw or play, straight from the runtime tables: no list here is typed by hand,
 * so a missing or broken entry shows up exactly as the player would see it.
 */
const assets = new Assets(), art = new ArtView(assets);
const settings = { ...newProfile(1).settings, master: 0.8, music: 0.6, sfx: 0.8 };
const audio = new GameAudio(() => settings);
addEventListener('pointerdown', () => audio.unlock(), { capture: true });

const section = (id: string, title: string, note: string, ...kids: (Node | null)[]) => h('section', { id }, h('h2', null, title), h('p.note', null, note), ...kids);
const figure = (label: string, ...kids: (Node | null)[]) => h('figure', null, ...kids, h('figcaption', null, label));

function crabs(): HTMLElement {
  const grid = h('div.forms');
  let skin: SkinId | null = null, flip = false;
  const draw = () => grid.replaceChildren(...UNIT_IDS.flatMap((u) => ['base', 'a', 'b'].map((f) => h('article', { class: UNITS[u].rarity },
    h('h3', null, f === 'base' ? UNITS[u].name : UNITS[u].branches[f as 'a' | 'b'].name, h('small', null, ` ${RARITY_NAME[UNITS[u].rarity]}`)),
    h('div.poses', null, ['idle', 'impact', 'portrait'].map((p) => figure(p, art.picture(`${u}_${f}_${p}`, 120, { skin, flip }))))))));
  const pick = h('select', { onchange: (e: Event) => { skin = ((e.target as HTMLSelectElement).value || null) as SkinId | null; draw(); } }, h('option', { value: '' }, 'Nguyên bản'), SKINS.map((s) => h('option', { value: s.id }, s.name)));
  draw();
  return section('crabs', 'Cua', `${UNIT_IDS.length} cua, ${UNIT_IDS.length * 3} dạng, mỗi dạng có tư thế đứng, ra đòn và chân dung.`, h('div.row', null, h('label', null, 'Màu mai ', pick), h('label.check', null, h('input', { type: 'checkbox', onchange: (e: Event) => { flip = (e.target as HTMLInputElement).checked; draw(); } }), h('span', null, 'Quay mặt sang trái'))), grid);
}

function foes(): HTMLElement {
  return section('foes', 'Địch và trùm', 'Ảnh gốc nhìn sang phải; hướng trái được lật bằng code.', h('div.foes2', null, [...ENEMY_IDS, ...BOSS_IDS].map((f) => {
    const size = f.startsWith('boss') ? 150 : 104;
    return figure(foeName(f), h('div.pair', null, art.picture(`${f}_idle`, size), art.picture(`${f}_idle`, size, { flip: true })));
  })));
}

/** A real battle with the bot at the controls, drawn by the game's own renderer. */
function fields(): HTMLElement {
  const canvas = h('canvas.field'), renderer = new Renderer(canvas, assets);
  let battle: Battle | null = null, bot: Bot | null = null, last = 0, acc = 0, seen = false;
  const start = (stage: number) => {
    const squad = [...UNIT_IDS.slice(0, 4), 'crab_storm' as const];
    battle = new Battle(campaignConfig(stage, { runId: 'gallery', seed: 7, squad, highest: 20 }));
    bot = new Bot(battle, { policy: 'active', seed: 7 });
    renderer.setBattle(battle); acc = 0;
    const need = assets.battleSources(battle.map.biome, squad, [...new Set(battle.config.waves.flatMap((w) => w.spawns.map((s) => s.foe)))], propsOf(battle.map));
    void assets.load([...need.first, ...need.later]);
  };
  new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; }).observe(canvas);
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!battle || !bot || !seen) return;
    acc += dt;
    while (acc >= TICK && battle.phase !== 'over') { acc -= TICK; bot.step(); battle.step(); }
    for (const e of battle.drain()) renderer.handle(e);
    const r = canvas.getBoundingClientRect();
    renderer.resize(r.width, r.height, { top: 0, right: 0, bottom: 0, left: 0 });
    renderer.frame(battle.phase === 'over' ? 1 : Math.min(1, acc / TICK), dt, NO_OVERLAY);
  };
  requestAnimationFrame(loop);
  const pick = h('select', { 'aria-label': 'Màn', onchange: (e: Event) => start(Number((e.target as HTMLSelectElement).value)) }, WORLDS.map((w) => h('optgroup', { label: w.name }, w.stages.map((s) => h('option', { value: s, selected: s === 3 }, `${s}. ${campaignConfig(s, { runId: '', seed: 0, squad: ['crab_brawler'], highest: 20 }).title.slice(String(s).length + 2)}`)))));
  start(3);
  const tiles = (Object.keys(TILE_OF) as Biome[]).map((b) => figure(`${TILE_OF[b]}`, art.picture(TILE_OF[b], 110)));
  return section('fields', 'Bốn vùng', 'Trận thật do bot điều khiển, vẽ bằng đúng renderer của game. Chọn màn bất kỳ.', h('div.row', null, pick, h('button.btn', { onclick: () => start(Number(pick.value)) }, 'Chạy lại')), canvas, h('div.foes2', null, tiles));
}

function props(): HTMLElement {
  return section('props', 'Đồ trang trí', 'Chỉ để nhìn. Vùng chặn đặt cua lấy từ dữ liệu bản đồ.', h('div.foes2', null, [...assets.manifest.assets.keys()].filter((k) => k.startsWith('prop_')).map((k) => figure(k, art.picture(k, 110)))));
}

function effects(): HTMLElement {
  const sheets = [...assets.manifest.assets.values()].filter((e) => e.kind === 'fx' && e.source !== 'procedural').map((e) => e.id);
  const live: Record<string, (fx: Fx, t: number) => void> = {
    slow_ring: (f) => f.slowRing(60, 66, 40), armor_break: (f) => f.armorBreak(60, 60), lightning_branch: (f) => f.lightning([[14, 30], [62, 70], [106, 40]], '#bfe0ff', 4, 0.5),
    upgrade_ring: (f) => f.upgradeRing(60, 74), coin_glint: (f) => f.coinGlint(60, 60), star_burst: (f) => f.starBurst(60, 60, 44), horn_wave: (f) => f.hornWave(60, 60, 50),
  };
  const cell = (id: string, ground: 'light' | 'dark') => {
    const c = h('canvas', { class: `fx ${ground}`, width: 240, height: 240 }), g = c.getContext('2d')!, fx = new Fx(assets);
    fx.level = 'high';
    let left = Math.random(), seen = false, last = performance.now();
    new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; }).observe(c);
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!seen) return;
      left -= dt;
      if (left <= 0) { left = 0.95; if (live[id]) live[id]!(fx, now); else fx.texture(id, 60, 60, 92, 0.75); }
      fx.step(dt);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 240, 240); g.setTransform(2, 0, 0, 2, 0, 0);
      fx.drawUnder(g); fx.drawOver(g);
    };
    requestAnimationFrame(loop);
    return c;
  };
  void assets.load(assets.sourcesOf(sheets));
  const row = (id: string, label = id) => figure(label, h('div.pair', null, cell(id, 'light'), cell(id, 'dark')));
  return section('fx', 'Hiệu ứng', `${sheets.length} ảnh và ${GENERATORS.length} hiệu ứng vẽ bằng code, trên nền cát sáng và nền vực tối. boss_warning đi kèm trùm, xem ở màn 5, 10, 15 hoặc 20 bên trên.`,
    h('div.foes2', null, sheets.map((id) => row(id)), GENERATORS.filter((id) => live[id]).map((id) => row(id, `${id} (code)`))));
}

function sounds(): HTMLElement {
  const state = h('p.note', { role: 'status' }, 'Chưa phát gì.');
  let ctx: AudioContext | null = null, playing: AudioBufferSourceNode | null = null;
  const stop = () => { audio.music(null); audio.ambience(null); try { playing?.stop(); } catch { /* already over */ } playing = null; state.textContent = 'Đã dừng.'; };
  const save = async (what: { track: string } | { cue: Cue }, name: string) => {
    state.textContent = `Đang dựng ${name}…`;
    const url = URL.createObjectURL(toWav(await GameAudio.render(what))), a = h('a', { href: url, download: `${name}.wav` });
    document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    state.textContent = `Đã xuất ${name}.wav`;
  };
  const cue = async (id: Cue) => {
    stop();
    ctx ??= new AudioContext();
    const b = await GameAudio.render({ cue: id });
    playing = ctx.createBufferSource(); playing.buffer = b; playing.connect(ctx.destination); playing.start();
    state.textContent = `Đang phát ${id}`;
  };
  const line = (name: string, note: string, play: () => void, wav: () => void) => h('li', null, h('b', null, name), h('small', null, note), h('button.btn', { 'aria-label': `Phát ${name}`, onclick: play }, 'Phát'), h('button.btn', { 'aria-label': `Xuất ${name}`, onclick: wav }, 'WAV'));
  return section('audio', 'Âm thanh', 'Nhạc và tiếng đều do code tổng hợp lúc chạy. WAV được dựng từ đúng bản phối đó.', h('div.row', null, h('button.cta', { onclick: stop }, 'Dừng hết'), state),
    h('h3', null, 'Nhạc'), h('ul.sounds', null, Object.values(TRACKS).map((t) => line(t.id, `${t.bpm} nhịp/phút, ${Math.round(trackSeconds(t))} giây một vòng`, () => { stop(); audio.music(t.id); state.textContent = `Đang phát ${t.id}`; }, () => void save({ track: t.id }, t.id)))),
    h('h3', null, `Tiếng (${CUE_IDS.length})`), h('ul.sounds', null, CUE_IDS.map((id) => line(id, '', () => void cue(id), () => void save({ cue: id }, id)))));
}

async function open(): Promise<void> {
  await assets.open();
  const bad = h('ul.issues');
  const refresh = () => bad.replaceChildren(...(assets.issues.length ? [...new Set(assets.issues)].map((t) => h('li', null, t)) : [h('li', null, 'Không có lỗi manifest hay file nào.')]));
  const parts = [fields(), crabs(), foes(), props(), effects(), sounds(), section('issues', 'Lỗi manifest và file', `${assets.manifest.sources.size} file nguồn, ${assets.manifest.assets.size} mục trong manifest.`, bad)];
  document.querySelector('#gallery')!.replaceChildren(h('header', null, h('h1', null, 'Phòng trưng bày'), h('nav', null, h('a.btn', { href: './index.html' }, 'Về game'), parts.map((p) => h('a', { href: `#${p.id}` }, p.querySelector('h2')!.textContent)))), ...parts);
  refresh();
  assets.onChange(refresh);
  await assets.load(assets.manifest.sources.keys());
  refresh();
  document.documentElement.dataset.ready = '1';
}
void open();
import.meta.hot?.on('crab:assets', () => location.reload());
