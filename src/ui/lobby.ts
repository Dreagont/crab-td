import { BOSSES, ENEMIES, foeName, isBossId } from '../data/enemies';
import { MAPS } from '../data/maps';
import { CHALLENGES, ENDLESS, campaignConfig, challengeConfig, veteranConfig } from '../data/modes';
import { BANNER, DUPLICATE_PEARLS, META, PITY, SHARDS, SKINS } from '../data/rules';
import { STAGES, WORLDS, stageById } from '../data/stages';
import { BOSS_IDS, ENEMY_IDS, UNIT_IDS, type BattleConfig, type FoeId, type Rarity, type UnitId } from '../data/types';
import { RARITY_NAME, UNITS, areaDps, costTo, singleDps, statsOf } from '../data/units';
import { clearedCount, highestStage, squadSlots } from '../meta/profile';
import { ACHIEVEMENTS, buySand, buySkin, canPull, isOpen, pull, pullCost, sandForSale, toggleSquad, wearSkin, type Pay, type Pull } from '../meta/progression';
import type { App } from './app';
import { h } from './dom';
import { icon, type IconName } from './icons';
import { gainCard } from './result';
import { settingsForm } from './settings';
import { dec, effectTags, num } from './text';

export type Page = 'map' | 'challenges' | 'endless' | 'squad' | 'summon' | 'codex' | 'settings';
/** Page, full label, icon, and the label used where seven tabs must share a phone's width. */
const TABS: [Page, string, IconName, string][] = [['map', 'Chiến dịch', 'map', 'Màn'], ['challenges', 'Thử thách', 'target', 'Thách'], ['endless', 'Viễn Chinh', 'speed', 'Viễn'], ['squad', 'Đội cua', 'crab', 'Đội'], ['summon', 'Triệu hồi', 'summon_ticket', 'Gọi'], ['codex', 'Sổ tay', 'encyclopedia', 'Sổ'], ['settings', 'Cài đặt', 'gear', 'Cài đặt']];
type Filter = { role: 'all' | 'owned' | 'missing'; rarity: Rarity | 'all' };

export class Lobby {
  readonly root: HTMLElement;
  private readonly main = h('main');
  private readonly nav = h('nav.tabs', { 'aria-label': 'Khu vực' });
  private readonly money = h('div.money');
  private stage: number;
  private veteran = false;
  private filter: Filter = { role: 'all', rarity: 'all' };
  private alive = true;

  constructor(private readonly app: App, private page: Page) {
    this.stage = highestStage(app.profile);
    this.root = h('div.lobby', { style: { '--cove': app.art.sceneUrl('lobby_cove') } }, h('header.lobbytop', null, h('h1', null, 'Crab TD', h('small', null, 'Molt & Defend')), this.money), this.nav, this.main);
    this.render();
  }
  destroy(): void { this.alive = false; }
  go(page: Page): void { this.page = page; this.main.scrollTop = 0; this.render(); this.nav.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true }); }

  render(): void {
    if (!this.alive) return;
    const p = this.app.profile, at = this.main.scrollTop;
    this.money.replaceChildren(h('span', { title: 'Vé Gọi' }, icon('summon_ticket'), h('b', null, num(p.tickets)), h('small', null, 'vé')), h('span', { title: 'Ngọc San Hô' }, icon('coral_pearl'), h('b', null, num(p.pearls)), h('small', null, 'ngọc')));
    const dot: Partial<Record<Page, boolean>> = { summon: isOpen.summon(p) && p.tickets > 0, squad: p.fresh.length > 0 };
    this.nav.replaceChildren(...TABS.map(([id, text, ic, short]) => h('button', { 'aria-label': text, 'data-short': short, 'aria-current': this.page === id ? 'page' : null, class: dot[id] ? 'badge' : '', onclick: () => this.go(id) }, icon(ic), h('span', null, text))));
    const body = { map: () => this.map(), challenges: () => this.challenges(), endless: () => this.endless(), squad: () => this.squad(), summon: () => this.summon(), codex: () => this.codex(), settings: () => this.settings() }[this.page]();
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

  private map(): HTMLElement[] {
    const { app } = this, p = app.profile, top = highestStage(p), vet = this.veteran && isOpen.veteran(p), board = vet ? p.veteran : p.stars;
    const run = p.run;
    const node = (id: number) => {
      const open = isOpen.stage(p, id), stars = board[id - 1]!, boss = id % 5 === 0;
      return h('button.node', {
        class: `${open ? (stars ? 'cleared' : 'open') : 'locked'} ${boss ? 'boss' : ''}`, 'aria-pressed': String(this.stage === id), disabled: !open,
        'aria-label': `Màn ${id}, ${MAPS[stageById(id).mapId]!.name}${open ? `, ${stars} sao` : ', chưa mở'}`, onclick: () => { this.stage = id; this.render(); },
      }, h('b', null, open ? String(id) : icon('lock')), h('span.pips', null, [1, 2, 3].map((i) => h('i', { class: stars >= i ? 'on' : '' }))));
    };
    const worlds = h('div.worlds', null, WORLDS.map((w, i) => {
      const open = top >= w.stages[0];
      return h('section.world', { class: `${w.biome} ${open ? '' : 'shut'}`, style: open ? { '--scene': app.art.sceneUrl(`arena_${w.biome}`) } : {} },
        h('h2', null, w.name, h('small', null, open ? `${w.stages.reduce((n, s) => n + board[s - 1]!, 0)}/15 sao` : `Mở sau màn ${i * 5}`)), h('div.nodes', null, w.stages.map(node)));
    }));
    const resume = run ? h('div.resume', null, h('div', null, h('b', null, 'Trận đang dở'), h('small', null, `${this.runName(run.mode, run.ref)}, đợt ${run.cp.nextWave + 1}, tổ ${run.cp.nestHp} máu`)),
      h('button.cta', { onclick: () => app.resume(run) }, 'Vào tiếp'), h('button.btn', { 'data-back': '1', onclick: () => this.dropRun() }, 'Bỏ trận')) : null;
    return [h('section.mapview', null, resume, worlds,
      isOpen.veteran(p) ? h('div.seg.mode', { role: 'group', 'aria-label': 'Độ khó' }, h('button', { 'aria-pressed': String(!vet), onclick: () => { this.veteran = false; this.render(); } }, 'Thường'), h('button', { 'aria-pressed': String(vet), onclick: () => { this.veteran = true; this.render(); } }, 'Kỳ Cựu')) : null,
      this.stageCard(this.stage, vet))];
  }
  private runName(mode: string, ref: number): string { return mode === 'challenge' ? `Thử thách ${ref}` : mode === 'endless' ? 'Viễn Chinh' : `Màn ${ref}${mode === 'veteran' ? ' Kỳ Cựu' : ''}`; }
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

  private stageCard(id: number, vet: boolean): HTMLElement {
    const { app } = this, p = app.profile, s = stageById(id), m = MAPS[s.mapId]!, stars = (vet ? p.veteran : p.stars)[id - 1]!;
    const c = (vet ? veteranConfig : campaignConfig)(id, { runId: '', seed: 0, squad: p.squad, highest: highestStage(p) });
    const first = vet ? { pearls: META.veteran.pearls, tickets: META.veteran.tickets } : { pearls: META.firstClearPearls(id), tickets: s.tickets };
    return h('section.stagecard', null,
      h('div.about', null, h('h2', null, `${id}. ${m.name}`, h('span.stars', { 'aria-label': `${stars} trên 3 sao` }, [1, 2, 3].map((i) => icon(i <= stars ? 'star' : 'star_empty')))),
        h('p', null, vet ? `Quái trâu hơn ${Math.round((META.veteran.hp - 1) * 100)}%, tổ chỉ ${META.veteran.nest} máu. Sao 2 cần ${META.veteran.star2} máu, sao 3 cần đủ ${META.veteran.star3}.` : s.goal),
        h('p.fine', null, `${c.waves.length} đợt · ${m.routes.length > 1 ? 'hai cửa vào' : 'một cửa vào'} · ${num(c.cash)} Xu Cát đầu trận`),
        h('p.rewardline', null, stars ? ['Thắng lại: ', h('b', null, `+${META.replayPearls}`), icon('coral_pearl')] : ['Thắng lần đầu: ', h('b', null, `+${first.pearls}`), icon('coral_pearl'), h('b', null, `+${first.tickets}`), icon('summon_ticket'), vet ? '' : ` · ${s.unlock}`])),
      this.foeStrip(this.foesOf(c)),
      h('div.go', null, this.squadStrip(), h('button.cta.big', { onclick: () => this.launch(vet ? 'veteran' : 'campaign', id) }, stars ? 'Chơi lại' : 'Vào trận')));
  }
  private launch(mode: 'campaign' | 'veteran' | 'challenge' | 'endless', ref: number): void {
    const go = () => this.app.play(mode, ref);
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

  // ---- Squad and collection -----------------------------------------------------------------------

  private squad(): HTMLElement[] {
    const { app } = this, p = app.profile, slots = squadSlots(p);
    const shown = UNIT_IDS.filter((u) => (this.filter.role === 'all' || (this.filter.role === 'owned') === p.owned.includes(u)) && (this.filter.rarity === 'all' || UNITS[u].rarity === this.filter.rarity));
    const seg = <T extends string>(label: string, now: T, all: [T, string][], set: (v: T) => void) => h('div.seg', { role: 'group', 'aria-label': label }, all.map(([v, t]) => h('button', { 'aria-pressed': String(now === v), onclick: () => { set(v); this.render(); } }, t)));
    return [h('section.squadview', null,
      h('div.slots', null, Array.from({ length: 5 }, (_, i) => {
        const u = p.squad[i];
        return u ? h('button.slot', { class: UNITS[u].rarity, title: 'Bỏ khỏi đội', 'aria-label': `Bỏ ${UNITS[u].name} khỏi đội`, onclick: () => this.toggle(u) }, app.art.portrait(`${u}_base`, 92, { skin: p.worn[u] ?? null }), h('span', null, UNITS[u].name)) : h('div.slot.empty', null, i < slots ? h('span', null, 'Ô trống') : [icon('lock'), h('span', null, `Màn ${i === 2 ? 2 : i === 3 ? 3 : 4}`)]);
      })),
      h('div.filters', null, seg('Sở hữu', this.filter.role, [['all', 'Tất cả'], ['owned', 'Đã có'], ['missing', 'Chưa có']], (v) => { this.filter.role = v; }),
        seg('Độ hiếm', this.filter.rarity, [['all', 'Mọi bậc'], ['common', 'Thường'], ['rare', 'Hiếm'], ['epic', 'Sử thi'], ['mythic', 'Thần thoại']], (v) => { this.filter.rarity = v; })),
      h('div.roster', null, shown.map((u) => this.unitCard(u))), shown.length ? null : h('p.note', null, 'Không có cua nào khớp bộ lọc.'))];
  }
  private toggle(u: UnitId): void {
    const r = toggleSquad(this.app.profile, u);
    if ('profile' in r) this.app.commit(r.profile); else { this.app.audio.cue('ui_error'); this.app.toast({ unowned: 'Chưa có cua này', full: 'Đội đầy rồi, bỏ bớt một con trước', last: 'Đội cần ít nhất một con' }[r.issue], 'warn'); }
    this.render();
  }
  private unitCard(u: UnitId): HTMLElement {
    const { app } = this, p = app.profile, d = UNITS[u], own = p.owned.includes(u), on = p.squad.includes(u), s = statsOf(u, 0, null), skin = p.worn[u] ?? null, shards = p.shards[u] ?? 0;
    const how = u === 'crab_sand' ? `Triệu hồi, hoặc mua ${META.sandPrice} ngọc sau màn ${META.sandStage}` : { crab_frost: 'Tặng sau màn 10, hoặc triệu hồi', crab_storm: 'Tặng sau màn 15, hoặc triệu hồi', crab_eclipse: 'Tặng sau màn 20, hoặc triệu hồi', crab_guard: 'Tặng sau màn 1', crab_artillery: 'Tặng ở màn 1', crab_hexer: 'Tặng sau màn 3', crab_brawler: '' }[u];
    return h('article.unit', { class: `${d.rarity} ${own ? '' : 'missing'} ${on ? 'picked' : ''} ${p.fresh.includes(u) ? 'fresh' : ''}` },
      h('div.face', null, app.art.portrait(`${u}_base`, 96, { skin, alt: d.name }), h('small', null, RARITY_NAME[d.rarity])),
      h('div.info', null, h('h3', null, d.name, h('span', null, icon('sand_coin'), String(costTo(u, 0)))), h('p', null, `${d.role}. ${d.blurb}`), h('p.fine', null, `Tầm ${s.range} · ${dec(singleDps(s))}/giây lên 1 con${s.maxTargets > 1 ? ` · ${dec(areaDps(s))} khi đủ ${s.maxTargets}` : ''}`)),
      h('div.forks', null, (['a', 'b'] as const).map((b) => { const x = statsOf(u, 3, b); return h('div', { class: b }, app.art.portrait(`${u}_${b}`, 52, { skin }), h('div', null, h('b', null, icon(`branch_${b}`), d.branches[b].name), h('small', null, d.branches[b].role), h('small.fine', null, effectTags(x).slice(1, 4).join(' · ') || 'Một mục tiêu'))); })),
      h('div.does', null,
        own ? h('button', { class: on ? 'btn' : 'cta', onclick: () => this.toggle(u) }, on ? 'Bỏ khỏi đội' : 'Vào đội') : h('small.how', null, icon('lock'), how),
        h('button.btn', { onclick: () => app.play('sandbox', 0, u) }, 'Dùng thử'),
        own ? h('button.btn', { onclick: () => this.skins(u) }, `Màu mai · ${shards} mảnh`) : null,
        u === 'crab_sand' && sandForSale(p) ? h('button.cta', { disabled: p.pearls < META.sandPrice, onclick: () => app.confirm('Mua Cua Lưỡi Cát?', `Trừ ${META.sandPrice} ngọc.`, 'Mua', () => this.buySand()) }, `Mua ${META.sandPrice}`, icon('coral_pearl')) : null));
  }
  private buySand(): void {
    const r = buySand(this.app.profile);
    if (!r) return;
    this.app.commit(r.profile); this.app.audio.cue('summon_reveal_rare'); this.render();
    this.app.dialog({ title: 'Cua mới!', body: [h('div.gains', null, gainCard(this.app, r.gain))], buttons: [{ label: 'Tuyệt', kind: 'cta' }] });
  }
  private skins(u: UnitId): void {
    const { app } = this, p = app.profile, shards = p.shards[u] ?? 0;
    const set = (next: ReturnType<typeof wearSkin>) => { if (!next) return; app.commit(next); d.close(); this.render(); this.skins(u); };
    const row = (id: (typeof SKINS)[number]['id'] | null, name: string, cost: number) => {
      const has = !id || p.skins.includes(`${u}:${id}`), worn = (p.worn[u] ?? null) === id;
      return h('div.skin', null, app.art.portrait(`${u}_base`, 92, { skin: id }), h('b', null, name), h('button', { class: worn || has ? 'btn' : 'cta', disabled: worn || (!has && shards < cost), onclick: () => set(has ? wearSkin(p, u, id) : buySkin(p, u, id!)) }, worn ? 'Đang dùng' : has ? 'Dùng' : `${cost} mảnh`));
    };
    const d = app.dialog({ title: `Màu mai: ${UNITS[u].name}`, body: [h('p.fine', null, `Chỉ đổi màu, không đổi chỉ số. Đang có ${shards} mảnh; mảnh đến từ cua trùng khi triệu hồi.`), h('div.skins', null, row(null, 'Nguyên bản', 0), SKINS.map((s) => row(s.id, s.name, s.cost)))], buttons: [{ label: 'Xong', kind: 'btn' }] });
  }

  // ---- Summoning ------------------------------------------------------------------------------

  private summon(): HTMLElement[] {
    const { app } = this, p = app.profile;
    if (!isOpen.summon(p)) return [h('section', null, h('p.note', null, icon('lock'), ' Thắng màn 1 để mở triệu hồi. Không cần triệu hồi để qua chiến dịch.'))];
    const btn = (pay: Pay, n: number) => h('button', { class: pay === 'ticket' ? 'cta' : 'btn', disabled: !canPull(p, pay, n), onclick: () => (pay === 'pearl' ? app.confirm('Dùng ngọc để gọi?', `Trừ ${num(pullCost(pay, n))} ngọc cho ${n} lần gọi.`, 'Gọi', () => this.pull(pay, n)) : this.pull(pay, n)) }, `Gọi ${n} lần`, h('span.price', null, num(pullCost(pay, n)), icon(pay === 'ticket' ? 'summon_ticket' : 'coral_pearl')));
    const total = BANNER.reduce((s, b) => s + b.weight, 0);
    return [h('section.summonview', { style: { '--shrine': app.art.sceneUrl('summon_shrine') } },
      h('div.altar', null, h('div.pullrow', null, btn('ticket', 1), btn('ticket', 10)), h('div.pullrow', null, btn('pearl', 1), btn('pearl', 10)),
        h('p', null, `Chắc chắn Hiếm trở lên sau ${PITY.rare - p.pity.rare} lần gọi nữa không ra · Thần thoại sau ${PITY.mythic - p.pity.mythic}`)),
      h('table.rates', null, h('caption', null, 'Tỉ lệ ra cua, không đổi theo thời gian'), h('tbody', null, BANNER.map((b) => h('tr', { class: UNITS[b.id].rarity }, h('td', null, app.art.portrait(`${b.id}_base`, 40)), h('td', null, UNITS[b.id].name, p.owned.includes(b.id) ? h('small', null, ' đã có') : null), h('td', null, RARITY_NAME[UNITS[b.id].rarity]), h('td', null, `${dec((b.weight / total) * 100)}%`))))),
      h('div.note', null, h('p', null, `Cua trùng đổi thành mảnh của chính nó (Thường ${SHARDS.common}, Hiếm ${SHARDS.rare}, Sử thi ${SHARDS.epic}, Thần thoại ${SHARDS.mythic}) và ${DUPLICATE_PEARLS} ngọc. Mảnh chỉ dùng để đổi màu mai.`),
        h('p', null, `Sau ${PITY.rare} lần không ra Hiếm trở lên, lần kế chắc chắn ra: Băng 45%, Lưỡi Cát 35%, Sấm Sét 15%, Nhật Thực 5%. Sau ${PITY.mythic} lần không ra Thần thoại, lần kế chắc chắn là Nhật Thực.`),
        h('p', null, 'Băng, Sấm Sét và Nhật Thực được tặng trong chiến dịch; Lưỡi Cát mua được bằng ngọc. Không có tiền thật ở đây.')))];
  }
  private pull(pay: Pay, n: number): void {
    const { app } = this, r = pull(app.profile, pay, n);
    if (!r) return;
    // Saved first: closing the page during the animation loses nothing and re-rolls nothing.
    app.commit(r.profile);
    app.log.add('pull', { pay, n, got: r.pulls.map((x) => x.unit) });
    this.render();
    this.reveal(r.pulls);
  }
  private reveal(pulls: Pull[]): void {
    const { app } = this, rank = { common: 0, rare: 1, epic: 2, mythic: 3 }, best = pulls.reduce((a, b) => (rank[UNITS[b.unit].rarity] > rank[UNITS[a.unit].rarity] ? b : a));
    const grid = h('div.gains.pulls', { class: pulls.length > 1 ? 'many' : '' }), timers: number[] = [];
    const cards = pulls.map((x) => { const el = gainCard(app, x); if (x.used !== 'none') el.append(h('em', null, 'Bảo hiểm')); return el; });
    const sound = (x: Pull) => { const ra = UNITS[x.unit].rarity; app.audio.cue(ra === 'common' ? 'summon_reveal_common' : ra === 'mythic' ? 'summon_reveal_mythic' : 'summon_reveal_rare'); };
    const show = (i: number) => { if (cards[i]!.isConnected) return; grid.append(cards[i]!); sound(pulls[i]!); };
    const all = () => { timers.forEach((t) => window.clearTimeout(t)); shell.remove(); cards.forEach((c) => { if (!c.isConnected) grid.append(c); }); };
    const shell = h('div.shellcharge', { class: UNITS[best.unit].rarity }, icon('coral_pearl'));
    app.audio.cue('summon_charge');
    app.dialog({ title: 'Vỏ sò mở ra', cls: 'reveal', locked: true, body: [shell, grid], onClose: () => timers.forEach((t) => window.clearTimeout(t)), buttons: [{ label: 'Hiện hết', keep: true, act: all }, { label: 'Xong', kind: 'cta' }] });
    const calm = app.settings.reducedMotion, lead = calm ? 0 : 750;
    timers.push(window.setTimeout(() => shell.remove(), lead));
    pulls.forEach((_, i) => timers.push(window.setTimeout(() => show(i), lead + i * (calm ? 0 : 230))));
  }

  // ---- Handbook and settings ------------------------------------------------------------------------

  private codex(): HTMLElement[] {
    const { app } = this, p = app.profile;
    const foe = (id: FoeId) => {
      const met = p.seen.includes(id), d = isBossId(id) ? BOSSES[id] : ENEMIES[id];
      return h('article.tile.foecard', { class: met ? '' : 'unseen' }, app.art.picture(`${id}_idle`, 84), h('div', null, h('h3', null, met ? d.name : 'Chưa gặp'), met ? [h('p', null, d.intro), h('p.tip', null, d.counter), h('p.fine', null, `${num(d.hp)} máu · tốc độ ${d.speed} · giáp ${Math.round(d.armor * 100)}% · lọt mất ${d.leak}`)] : h('p.fine', null, 'Gặp nó trong trận để mở trang này.')));
    };
    return [h('section', null, h('h2', null, 'Thành tựu', h('small', null, ' mỗi cái +2 vé, nhận một lần')),
      h('ul.achievements', null, ACHIEVEMENTS.map((a) => h('li', { class: p.achievements.includes(a.id) ? 'done' : '' }, icon(p.achievements.includes(a.id) ? 'trophy' : 'lock'), h('div', null, h('b', null, a.name), h('small', null, a.id === 'branches' ? `${a.text} (${p.branches.filter((b) => UNITS[b.slice(0, -2) as UnitId]?.rarity === 'common').length}/8)` : a.text))))),
      h('h2', null, 'Địch'), h('div.grid', null, ENEMY_IDS.map(foe)), h('h2', null, 'Trùm'), h('div.grid', null, BOSS_IDS.map(foe)))];
  }

  private settings(): HTMLElement[] {
    const { app } = this, p = app.profile, stamp = `man${clearedCount(p)}`;
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const f = file.files?.[0]; if (f) void f.text().then((t) => this.importSave(t)); file.value = ''; } });
    const box = h('textarea', { rows: 3, 'aria-label': 'Dán bản lưu', placeholder: 'Hoặc dán nội dung bản lưu vào đây' });
    return [h('section.settingsview', null, settingsForm(app),
      h('fieldset', null, h('legend', null, 'Bản lưu'), h('p.fine', null, `Mọi thứ nằm trên máy này. Đã qua ${clearedCount(p)}/${STAGES.length} màn, ${p.owned.length}/8 cua.`),
        h('div.row', null, h('button.btn', { onclick: () => app.download(`crab-td-${stamp}.json`, app.store.export()) }, 'Xuất bản lưu'), h('button.btn', { onclick: () => file.click() }, 'Nhập từ file'), file),
        box, h('div.row', null, h('button.btn', { onclick: () => this.importSave(box.value) }, 'Kiểm tra bản dán'), h('button.btn', { onclick: () => void navigator.clipboard?.writeText(app.store.export()).then(() => app.toast('Đã chép bản lưu', 'good'), () => app.toast('Không chép được, hãy dùng Xuất bản lưu', 'warn')) }, 'Chép bản lưu')),
        h('button.btn.danger', { onclick: () => app.confirm('Xóa tiến trình?', 'Bản hiện tại được giữ trong một bản dự phòng cho tới lần xóa hoặc nhập sau.', 'Xóa và chơi lại', () => { app.store.reset(); app.applySettings(); app.play('campaign', 1); }, true) }, 'Xóa và chơi lại từ đầu')),
      h('fieldset', null, h('legend', null, 'Khác'), h('div.row', null,
        h('button.btn', { onclick: () => { app.patch({ tutorialDone: false }); app.play('campaign', 1); } }, 'Xem lại hướng dẫn'),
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
      h('ul.facts', null, h('li', null, h('b', null, `${clearedCount(n)}/${STAGES.length}`), 'màn'), h('li', null, h('b', null, `${n.stars.reduce((a, b) => a + b, 0)}`), 'sao'), h('li', null, h('b', null, `${n.owned.length}/8`), 'cua'), h('li', null, h('b', null, num(n.pearls)), 'ngọc'), h('li', null, h('b', null, num(n.tickets)), 'vé')),
      h('p.fine', null, `Bản đang chơi (màn ${clearedCount(app.profile)}/${STAGES.length}) sẽ được giữ làm bản dự phòng.`), r.notes.length ? h('p.fine', null, r.notes.join('. ')) : null,
    ], buttons: [{ label: 'Thôi' }, { label: 'Dùng bản này', kind: 'cta', act: () => { app.store.replace(n); app.applySettings(); app.toast('Đã nhập bản lưu', 'good'); app.showLobby('map'); } }] });
  }
}
