import { COMBOS, COMBO_IDS } from '../data/combos';
import { BOSSES, ENEMIES, foeName, isBossId } from '../data/enemies';
import { MAPS } from '../data/maps';
import { MISSION_REWARD, missionById } from '../data/missions';
import { CHALLENGES, ENDLESS, campaignConfig, challengeConfig } from '../data/modes';
import { MODS } from '../data/mods';
import { DIFFICULTY, META } from '../data/rules';
import { STAGES, STAGE_COUNT, WORLDS, stageById } from '../data/stages';
import { BOSS_IDS, DIFFICULTIES, ENEMY_IDS, UNIT_IDS, type BattleConfig, type Difficulty, type FoeId, type UnitId } from '../data/types';
import { COMMONS, UNITS } from '../data/units';
import { squadGaps } from '../meta/advice';
import { boardOf, clearedCount, highestStage, squadSlots } from '../meta/profile';
import { ACHIEVEMENTS, canStar, isOpen } from '../meta/progression';
import type { App } from './app';
import { Collection } from './collection';
import { h } from './dom';
import { icon, type IconName } from './icons';
import { settingsForm } from './settings';
import { Summon } from './summon';
import { modList, num } from './text';

export type Page = 'map' | 'challenges' | 'endless' | 'squad' | 'summon' | 'codex' | 'settings';
/** Page, full label, icon, and the label used where seven tabs must share a phone's width. */
const TABS: [Page, string, IconName, string][] = [['map', 'Chiến dịch', 'map', 'Màn'], ['challenges', 'Thử thách', 'target', 'Thách'], ['endless', 'Viễn Chinh', 'speed', 'Viễn'], ['squad', 'Đội cua', 'crab', 'Đội'], ['summon', 'Triệu hồi', 'summon_ticket', 'Gọi'], ['codex', 'Sổ tay', 'encyclopedia', 'Sổ'], ['settings', 'Cài đặt', 'gear', 'Cài đặt']];

export class Lobby {
  readonly root: HTMLElement;
  private readonly main = h('main');
  private readonly nav = h('nav.tabs', { 'aria-label': 'Khu vực' });
  private readonly money = h('div.money');
  private stage = 1;
  /** Which half of the map is on screen: stages 1 to 20, or 21 to 40. */
  private shore = 0;
  private difficulty: Difficulty = 'normal';
  private readonly collection: Collection;
  private readonly summoning: Summon;
  private alive = true;

  private pick(id: number): void { this.stage = id; this.shore = id > 20 ? 1 : 0; }
  /** Small screens cannot show every region, so the map opens at the one the chosen stage is in. */
  private reveal(): void {
    const at = this.main.querySelector('.node[aria-pressed=true]')?.closest('.world')?.getBoundingClientRect(), card = this.main.querySelector('.stagecard')?.getBoundingClientRect(), top = this.main.getBoundingClientRect().top;
    if (at && card && at.bottom > card.top) this.main.scrollTop += at.top - top - 8;
  }

  constructor(private readonly app: App, private page: Page) {
    this.pick(highestStage(app.profile));
    this.collection = new Collection(app, () => this.render());
    this.summoning = new Summon(app, () => this.render());
    this.root = h('div.lobby', { style: { '--cove': app.art.sceneUrl('lobby_cove') } }, h('header.lobbytop', null, h('h1', null, 'Crab TD', h('small', null, 'Molt & Defend')), this.money), this.nav, this.main);
    this.render();
    if (page === 'map') requestAnimationFrame(() => this.reveal());
  }
  destroy(): void { this.alive = false; }
  go(page: Page): void { this.page = page; this.main.scrollTop = 0; this.render(); this.nav.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true }); if (page === 'map') this.reveal(); }

  render(): void {
    if (!this.alive) return;
    const p = this.app.profile, at = this.main.scrollTop;
    this.money.replaceChildren(h('span', { title: 'Vé Gọi' }, icon('summon_ticket'), h('b', null, num(p.tickets)), h('small', null, 'vé')), h('span', { title: 'Ngọc San Hô' }, icon('coral_pearl'), h('b', null, num(p.pearls)), h('small', null, 'ngọc')));
    const dot: Partial<Record<Page, boolean>> = { summon: isOpen.summon(p) && p.tickets > 0, squad: p.fresh.length > 0 || p.owned.some((u) => canStar(p, u)) };
    this.nav.replaceChildren(...TABS.map(([id, text, ic, short]) => h('button', { 'aria-label': text, 'data-short': short, 'aria-current': this.page === id ? 'page' : null, class: dot[id] ? 'badge' : '', onclick: () => this.go(id) }, icon(ic), h('span', null, text))));
    const body = { map: () => this.map(), challenges: () => this.challenges(), endless: () => this.endless(), squad: () => this.collection.view(), summon: () => this.summoning.view(), codex: () => this.codex(), settings: () => this.settings() }[this.page]();
    this.main.dataset.page = this.page;
    this.main.replaceChildren(...this.notices(), ...body);
    this.main.scrollTop = at;
  }

  private notices(): HTMLElement[] {
    const { app } = this, p = app.profile, out: HTMLElement[] = [];
    if (!app.store.persistent) out.push(h('p.notice.warn', null, icon('skull'), 'Trình duyệt này không cho lưu. Tiến trình chỉ giữ tới khi đóng trang; xuất bản lưu ở Cài đặt nếu muốn giữ.'));
    if (app.store.hasOldGame && !p.tips.includes('old_save')) {
      out.push(h('p.notice', null, icon('encyclopedia'), h('span', null, 'Máy này còn bản lưu của game cũ Crab Siege. Nó vẫn được giữ nguyên, không chuyển sang đây vì hai game khác hẳn nhau.'), h('button.btn', { onclick: () => { app.patch({ tips: [...p.tips, 'old_save'] }); this.render(); } }, 'Đã hiểu')));
    }
    return out;
  }

  // ---- Campaign -------------------------------------------------------------------------------

  /** The furthest stage open on a difficulty, or 0 when that difficulty is still closed. */
  private reach(d: Difficulty): number { let top = 0; for (const s of STAGES) if (isOpen.stage(this.app.profile, s.id, d)) top = s.id; return top; }

  private map(): HTMLElement[] {
    const { app } = this, p = app.profile, top = highestStage(p), d = this.difficulty, board = boardOf(p, d), run = p.run;
    const node = (id: number) => {
      const open = isOpen.stage(p, id, d), stars = board[id - 1]!, boss = id % 5 === 0;
      return h('button.node', {
        class: `${open ? (stars ? 'cleared' : 'open') : 'locked'} ${boss ? 'boss' : ''}`, 'aria-pressed': String(this.stage === id), disabled: !open,
        'aria-label': `Màn ${id}, ${MAPS[stageById(id).mapId]!.name}${open ? `, ${stars} sao` : ', chưa mở'}`, onclick: () => { this.pick(id); this.render(); },
      }, h('b', null, open ? String(id) : icon('lock')), h('span.pips', null, [1, 2, 3].map((i) => h('i', { class: stars >= i ? 'on' : '' }))));
    };
    const worlds = h('div.worlds', null, WORLDS.filter((w) => (w.stages[0] > 20 ? 1 : 0) === this.shore).map((w) => {
      const open = top >= w.stages[0]!;
      return h('section.world', { class: `${w.biome} ${open ? '' : 'shut'}`, style: open ? { '--scene': app.art.sceneUrl(`arena_${w.biome}`) } : {} },
        h('h2', null, w.name, h('small', null, open ? `${w.stages.reduce((n, s) => n + board[s - 1]!, 0)}/15 sao` : `Mở sau màn ${w.stages[0]! - 1}`)), h('div.nodes', null, w.stages.map(node)));
    }));
    const resume = run ? h('div.resume', null, h('div', null, h('b', null, 'Trận đang dở'), h('small', null, `${this.runName(run.mode, run.ref, run.difficulty)}, đợt ${run.cp.nextWave + 1}, tổ ${run.cp.nestHp} máu`)),
      h('button.cta', { onclick: () => app.resume(run) }, 'Vào tiếp'), h('button.btn', { 'data-back': '1', onclick: () => this.dropRun() }, 'Bỏ trận')) : null;
    const levels = h('div.seg.mode', { role: 'group', 'aria-label': 'Độ khó' }, DIFFICULTIES.map((x) => {
      const far = this.reach(x), before = DIFFICULTIES[DIFFICULTIES.indexOf(x) - 1];
      return h('button', { class: x, 'aria-pressed': String(d === x), disabled: !far, title: far ? '' : `Thắng một màn ở ${DIFFICULTY[before!].name} để mở`, onclick: () => { this.difficulty = x; this.pick(isOpen.stage(p, this.stage, x) ? this.stage : far); this.render(); } }, far ? null : icon('lock'), DIFFICULTY[x].name);
    }));
    const shores = h('div.seg.shore', { role: 'group', 'aria-label': 'Chặng' }, [[1, 20], [21, 40]].map(([a, z], i) => h('button', { 'aria-label': `Màn ${a} tới ${z}`, 'aria-pressed': String(this.shore === i), onclick: () => { this.shore = i; this.render(); } }, `${a}–${z}`)));
    return [h('section.mapview', null, resume, this.missions(), h('div.picks', null, levels, shores), worlds, this.stageCard(this.stage, d))];
  }
  private missions(): HTMLElement | null {
    const p = this.app.profile;
    if (clearedCount(p) < 1 || !p.missions.length) return null;
    return h('ul.missions', { 'aria-label': `Nhiệm vụ, mỗi cái ${MISSION_REWARD.tickets} vé và ${MISSION_REWARD.pearls} ngọc` }, p.missions.map((m) => {
      const def = missionById(m.id)!;
      return h('li', { style: { '--p': (m.n / def.goal).toFixed(3) } }, h('span', null, def.text), def.goal > 1 ? h('b', null, `${m.n}/${def.goal}`) : null, h('small', null, `+${MISSION_REWARD.tickets}`, icon('summon_ticket'), `+${MISSION_REWARD.pearls}`, icon('coral_pearl')));
    }));
  }
  private runName(mode: string, ref: number, d: Difficulty = 'normal'): string { return mode === 'challenge' ? `Thử thách ${ref}` : mode === 'endless' ? 'Viễn Chinh' : `Màn ${ref}${d === 'normal' ? '' : ` ${DIFFICULTY[d].name}`}`; }
  private dropRun(): void {
    const run = this.app.profile.run;
    if (!run) return;
    // An abandoned expedition still pays for the waves it cleared, exactly once.
    if (run.mode === 'endless') { this.app.confirm('Kết thúc Viễn Chinh?', `Nhận ngọc cho ${run.cp.nextWave} đợt đã sạch.`, 'Kết thúc', () => { this.app.settleAbandoned(run); this.render(); }); return; }
    this.app.confirm('Bỏ trận đang dở?', 'Trận này không được tính thắng hay thua.', 'Bỏ trận', () => { this.app.patch({ run: null }); this.render(); }, true);
  }

  private foesOf(c: BattleConfig): FoeId[] {
    const seen = new Set(c.waves.flatMap((w) => w.spawns.map((s) => s.foe)));
    return [...ENEMY_IDS, ...BOSS_IDS].filter((f) => seen.has(f));
  }
  private foeStrip(foes: FoeId[], size = 46): HTMLElement { return h('div.foestrip', null, foes.map((f) => h('span', { class: isBossId(f) ? 'boss' : '', title: foeName(f) }, this.app.art.picture(`${f}_idle`, isBossId(f) ? size * 1.35 : size, { alt: foeName(f) })))); }

  private stageCard(id: number, d: Difficulty): HTMLElement {
    const { app } = this, p = app.profile, s = stageById(id), m = MAPS[s.mapId]!, rule = DIFFICULTY[d], stars = boardOf(p, d)[id - 1]!;
    const c = campaignConfig(id, { runId: '', seed: 0, squad: p.squad, highest: highestStage(p), stars: p.levels, difficulty: d });
    const first = d === 'normal' ? { pearls: META.firstClearPearls(id), tickets: s.tickets } : rule;
    const doors = ['', 'một cửa vào', 'hai cửa vào', 'ba cửa vào'][new Set(m.routes.map((r) => r[0]!.join())).size] ?? 'nhiều cửa vào';
    const mods = modList(c.waves), gaps = squadGaps(c.waves, p.squad, c.maxLevel, p.levels);
    return h('section.stagecard', { class: d },
      h('div.about', null, h('h2', null, `${id}. ${m.name}`, h('span.stars', { 'aria-label': `${stars} trên 3 sao` }, [1, 2, 3].map((i) => icon(i <= stars ? 'star' : 'star_empty')))),
        h('p', null, d === 'normal' ? s.goal : `Quái thêm ${Math.round((rule.hp - 1) * 100)}% máu, tổ ${rule.nest} máu, một số đợt có biến thể.`),
        h('p.fine', null, `${c.waves.length} đợt · ${doors} · ${num(c.cash)} Xu Cát đầu trận`),
        h('p.rewardline', null, stars ? ['Thắng lại: ', h('b', null, `+${rule.replay}`), icon('coral_pearl')] : ['Thắng lần đầu: ', h('b', null, `+${first.pearls}`), icon('coral_pearl'), h('b', null, `+${first.tickets}`), icon('summon_ticket'), d === 'normal' ? ` · ${s.unlock}` : ''],
          rule.starTickets && stars < 3 ? [' · đủ 3 sao: ', h('b', null, `+${rule.starTickets}`), icon('summon_ticket')] : null)),
      h('div.meets', null, this.foeStrip(this.foesOf(c)), gaps.length ? h('p.gap', null, icon('skull'), h('span', null, gaps.join(' '))) : null, mods.length ? h('ul.modlist', { 'aria-label': 'Biến thể đợt' }, mods.map((x) => h('li', { title: MODS[x.mod].text }, h('b', null, MODS[x.mod].name), h('small', null, `đợt ${x.waves.join(', ')}`)))) : null),
      h('div.go', null, this.squadStrip(), mods.length ? h('button.btn', { onclick: () => this.explain(mods) }, 'Biến thể') : null, h('button.cta.big', { onclick: () => this.launch('campaign', id, d) }, stars ? 'Chơi lại' : 'Vào trận')));
  }
  private explain(mods: ReturnType<typeof modList>): void {
    this.app.dialog({ title: 'Biến thể đợt', cls: 'modsheet', body: [h('ul', null, mods.map((x) => h('li', null, h('b', null, MODS[x.mod].name), h('span', null, MODS[x.mod].text), h('small', null, `Đợt ${x.waves.join(', ')}`)))), h('p.fine', null, 'Biến thể cố định cho từng màn, chơi lại vẫn gặp đúng những đợt này. Trùm không bị ảnh hưởng.')], buttons: [{ label: 'Đã rõ', kind: 'cta' }] });
  }
  private launch(mode: 'campaign' | 'challenge' | 'endless', ref: number, difficulty: Difficulty = 'normal'): void {
    const go = () => this.app.play(mode, ref, { difficulty });
    if (this.app.profile.run) this.app.confirm('Đang có trận dở', 'Vào trận mới sẽ bỏ trận đang dở.', 'Vào trận mới', go, true); else go();
  }
  private squadStrip(fixed?: readonly UnitId[]): HTMLElement {
    const p = this.app.profile, list = fixed ?? p.squad;
    return h('button.strip', { title: fixed ? 'Đội hình cố định' : 'Đổi đội hình', disabled: !!fixed, 'aria-label': `Đội hình: ${list.map((u) => UNITS[u].name).join(', ')}`, onclick: () => this.go('squad') },
      list.map((u) => this.app.art.portrait(`${u}_base`, 44, { skin: p.worn[u] ?? null })), !fixed && list.length < squadSlots(p) ? h('i', null, `+${squadSlots(p) - list.length}`) : null);
  }

  // ---- Challenges and Endless ---------------------------------------------------------------------

  private challenges(): HTMLElement[] {
    const p = this.app.profile;
    return [h('section', null, h('p.note', null, `Luật riêng cho từng bài, chỉ số cua không đổi. Thắng lần đầu nhận ${META.challenge.pearls} ngọc và ${META.challenge.tickets} vé.`),
      h('div.grid', null, CHALLENGES.map((c) => {
        const open = isOpen.challenge(p, c.id), won = p.challenges.includes(c.id), cfg = challengeConfig(c.id, { runId: '', seed: 0, squad: p.squad, highest: highestStage(p) });
        return h('article.tile', { class: open ? (won ? 'won' : '') : 'shut' }, h('h3', null, `${c.id}. ${c.name}`, won ? icon('check') : null), h('p', null, c.rule), h('p.fine', null, open ? `${cfg.waves.length} đợt · ${MAPS[cfg.mapId]!.name} · ${num(cfg.cash)} Xu Cát` : `Mở sau màn ${c.after}`),
          open ? this.foeStrip(this.foesOf(cfg), 38) : null, open ? h('div.go', null, c.squad ? this.squadStrip(c.squad) : null, h('button', { class: won ? 'btn' : 'cta', onclick: () => this.launch('challenge', c.id) }, won ? 'Chơi lại' : 'Thử sức')) : icon('lock', 'biglock'));
      })))];
  }
  private endless(): HTMLElement[] {
    const p = this.app.profile, open = isOpen.endless(p), e = p.endless;
    return [h('section.endless', null,
      h('article.tile', null, h('h2', null, 'Viễn Chinh'), h('p', null, `${ENDLESS.waves} đợt trên một con đường, địch mạnh dần. Trùm ghé ở đợt 10, 20, 30, rồi cứ 10 đợt một lần. Qua đợt ${ENDLESS.waves} là tới đích.`),
        h('p.rewardline', null, h('b', null, `${META.endless.perWave}`), icon('coral_pearl'), ` mỗi đợt sạch, tối đa ${META.endless.cap} mỗi chuyến. Thua hay dừng giữa chừng vẫn nhận.`),
        open ? h('div.go', null, this.squadStrip(), h('button.cta.big', { onclick: () => this.launch('endless', 0) }, 'Lên đường')) : h('p.fine', null, icon('lock'), ` Mở sau màn ${META.endlessStage}`)),
      h('article.tile', null, h('h3', null, `Kỷ lục trên máy này: ${e.best} đợt`), e.scores.length ? h('ol.scores', null, e.scores.map((s) => h('li', null, h('b', null, `${s.wave} đợt`), h('span', null, s.squad.map((u) => this.app.art.portrait(`${u}_base`, 30))), h('small', null, `hạt ${s.seed.toString(36)}`)))) : h('p.fine', null, 'Chưa có chuyến nào.')))];
  }

  // ---- Handbook and settings ------------------------------------------------------------------------

  private codex(): HTMLElement[] {
    const { app } = this, p = app.profile;
    const foe = (id: FoeId) => {
      const met = p.seen.includes(id), d = isBossId(id) ? BOSSES[id] : ENEMIES[id];
      return h('article.tile.foecard', { class: met ? '' : 'unseen' }, app.art.picture(`${id}_idle`, 84), h('div', null, h('h3', null, met ? d.name : 'Chưa gặp'), met ? [h('p', null, d.intro), h('p.tip', null, d.counter), h('p.fine', null, `${num(d.hp)} máu · tốc độ ${d.speed} · giáp ${Math.round(d.armor * 100)}% · lọt mất ${d.leak}`)] : h('p.fine', null, 'Gặp nó trong trận để mở trang này.')));
    };
    return [h('section', null, h('h2', null, 'Thành tựu', h('small', null, ' mỗi cái +2 vé, nhận một lần')),
      h('ul.achievements', null, ACHIEVEMENTS.map((a) => h('li', { class: p.achievements.includes(a.id) ? 'done' : '' }, icon(p.achievements.includes(a.id) ? 'trophy' : 'lock'), h('div', null, h('b', null, a.name), h('small', null, a.id === 'branches' ? `${a.text} (${p.branches.filter((b) => COMMONS.slice(0, 4).includes(b.slice(0, -2) as UnitId)).length}/8)` : a.text))))),
      h('h2', null, 'Combo', h('small', null, ' hai loại cua cùng đánh một con')),
      h('div.grid.combos', null, COMBO_IDS.map((id) => { const c = COMBOS[id], met = p.combos.includes(id); return h('article.tile.combo', { class: met ? '' : 'unseen', style: { '--c': c.color } }, h('h3', null, c.name), h('p.tip', null, c.need), h('p', null, met ? c.result : 'Chưa nổ lần nào. Thử ghép hai thứ trên.')); })),
      h('h2', null, 'Địch'), h('div.grid', null, ENEMY_IDS.map(foe)), h('h2', null, 'Trùm'), h('div.grid', null, BOSS_IDS.map(foe)))];
  }

  private settings(): HTMLElement[] {
    const { app } = this, p = app.profile, stamp = `man${clearedCount(p)}`;
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const f = file.files?.[0]; if (f) void f.text().then((t) => this.importSave(t)); file.value = ''; } });
    const box = h('textarea', { rows: 3, 'aria-label': 'Dán bản lưu', placeholder: 'Hoặc dán nội dung bản lưu vào đây' });
    return [h('section.settingsview', null, settingsForm(app),
      h('fieldset', null, h('legend', null, 'Bản lưu'), h('p.fine', null, `Mọi thứ nằm trên máy này. Đã qua ${clearedCount(p)}/${STAGE_COUNT} màn, ${p.owned.length}/${UNIT_IDS.length} cua.`),
        h('div.row', null, h('button.btn', { onclick: () => app.download(`crab-td-${stamp}.json`, app.store.export()) }, 'Xuất bản lưu'), h('button.btn', { onclick: () => file.click() }, 'Nhập từ file'), file),
        box, h('div.row', null, h('button.btn', { onclick: () => this.importSave(box.value) }, 'Kiểm tra bản dán'), h('button.btn', { onclick: () => void navigator.clipboard?.writeText(app.store.export()).then(() => app.toast('Đã chép bản lưu', 'good'), () => app.toast('Không chép được, hãy dùng Xuất bản lưu', 'warn')) }, 'Chép bản lưu')),
        h('button.btn.danger', { onclick: () => app.confirm('Xóa tiến trình?', 'Bản hiện tại được giữ trong một bản dự phòng cho tới lần xóa hoặc nhập sau.', 'Xóa và chơi lại', () => { app.store.reset(); app.applySettings(); app.play('campaign', 1); }, true) }, 'Xóa và chơi lại từ đầu')),
      h('fieldset', null, h('legend', null, 'Khác'), h('div.row', null,
        h('button.btn', { onclick: () => { app.patch({ tutorialDone: false }); app.play('campaign', 1); } }, 'Xem lại hướng dẫn'),
        h('a.btn', { href: './' }, 'Đổi bản chơi'),
        h('a.btn', { href: 'gallery.html' }, 'Phòng trưng bày hình và nhạc'),
        h('button.btn', { onclick: () => app.download('crab-td-playlog.json', app.log.export()) }, `Xuất nhật ký chơi (${app.log.size})`)),
        h('p.fine', null, 'Nhật ký chơi chỉ nằm trên máy, không có tên hay thông tin cá nhân, và chỉ rời máy khi bạn tự xuất.'),
        app.assets.issues.length ? h('p.fine', null, `Hình còn thiếu hoặc lỗi: ${app.assets.issues.length}. Xem chi tiết ở phòng trưng bày.`) : null)) ];
  }
  private importSave(text: string): void {
    const { app } = this, r = app.store.inspect(text);
    if (!r.ok) { app.audio.cue('ui_error'); app.toast(r.reason, 'warn'); return; }
    const n = r.profile;
    app.dialog({ title: 'Thay bản lưu?', body: [
      h('ul.facts', null, h('li', null, h('b', null, `${clearedCount(n)}/${STAGE_COUNT}`), 'màn'), h('li', null, h('b', null, `${[...n.stars, ...n.hard, ...n.nightmare].reduce((a, b) => a + b, 0)}`), 'sao'), h('li', null, h('b', null, `${n.owned.length}/${UNIT_IDS.length}`), 'cua'), h('li', null, h('b', null, num(n.pearls)), 'ngọc'), h('li', null, h('b', null, num(n.tickets)), 'vé')),
      h('p.fine', null, `Bản đang chơi (màn ${clearedCount(app.profile)}/${STAGE_COUNT}) sẽ được giữ làm bản dự phòng.`), r.notes.length ? h('p.fine', null, r.notes.join('. ')) : null,
    ], buttons: [{ label: 'Thôi' }, { label: 'Dùng bản này', kind: 'cta', act: () => { app.store.replace(n); app.applySettings(); app.toast('Đã nhập bản lưu', 'good'); app.showLobby('map'); } }] });
  }
}
