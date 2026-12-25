import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import type { SiegeApp } from './app';
import { artOf, faceOf } from './art';
import { autoDeck } from './bot';
import { COMBOS, CRABS, CRAB_IDS, DECK_SIZE, ROLE_NAME, XP, atLevel, isMythic, xpFor, type CrabId, type FoeKind, type Role } from './data';
import { SLOTS, Store, furthest, isOpen, type Profile, type Settings, type Slot } from './profile';
import { Match } from './sim';
import { REGIONS, STAGES, stageById, type StageDef } from './stages';
import { RANK, STAR_NAME, clock, dec, download, num, readFile } from './text';

export type Tab = 'map' | 'squad' | 'settings';
const TABS: { id: Tab; name: string; short: string; icon: 'map' | 'crab' | 'gear' }[] = [{ id: 'map', name: 'Bản đồ', short: 'Bản đồ', icon: 'map' }, { id: 'squad', name: 'Đội cua', short: 'Đội', icon: 'crab' }, { id: 'settings', name: 'Cài đặt', short: 'Cài đặt', icon: 'gear' }];
/** The stage that opens a crab; 0 for the ones everyone starts with. */
const opensAt = (c: CrabId): number => STAGES.find((s) => s.unlock.includes(c))?.id ?? 0;

/** Sound, motion and help switches. The same list in the lobby and in a paused match. */
export function settingsPanel(app: SiegeApp): HTMLElement {
  const s = app.store.get().settings, set = (patch: Partial<Settings>) => { app.store.update((p) => ({ ...p, settings: { ...p.settings, ...patch } })); app.applySettings(); };
  const range = (key: 'master' | 'music' | 'sfx', name: string) => { const out = h('output', null, String(Math.round(s[key] * 100))), i = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(s[key] * 100)), oninput: () => { out.textContent = i.value; set({ [key]: Number(i.value) / 100 }); }, onchange: () => app.audio.cue('ui_click') }); return h('label.range', null, name, i, out); };
  const check = (key: 'muted' | 'reducedMotion' | 'effects' | 'follow' | 'combos', name: string, note = '') => { const i = h('input', { type: 'checkbox', checked: s[key], onchange: () => set({ [key]: i.checked }) }); return h('label.check', null, i, h('span', null, name, note ? h('small', null, note) : null)); };
  return h('div.settings', null, range('master', 'Tổng'), range('music', 'Nhạc'), range('sfx', 'Hiệu ứng'), check('muted', 'Tắt hết tiếng'), check('reducedMotion', 'Giảm chuyển động'), check('effects', 'Hiệu ứng phụ', 'Tắt đi vẫn thấy mọi cảnh báo'), check('follow', 'Tự theo đàn trên màn hình nhỏ'), check('combos', 'Phối hợp giữa các cua', 'Áp dụng từ trận sau'));
}

export class Lobby {
  readonly root = h('div.lobby.siege');
  private tab: Tab = 'map';
  private stage = 0;
  private role: Role | 'all' = 'all';

  constructor(private readonly app: SiegeApp) {}
  open(tab: Tab): void { this.tab = tab; this.stage = furthest(this.app.store.get()); this.draw(); }
  private go(tab: Tab): void { this.tab = tab; this.app.audio.cue('ui_click'); this.draw(); this.root.querySelector<HTMLElement>('main')!.scrollTop = 0; }

  draw(): void {
    const app = this.app, p = app.store.get(), at = this.root.querySelector('main')?.scrollTop ?? 0, stars = Object.values(p.stageRecords).reduce((n, r) => n + r.stars, 0);
    this.root.style.setProperty('--cove', app.art.regionUrl(stageById(this.stage || 1).region));
    this.root.replaceChildren(
      h('header.lobbytop', null, h('h1', null, 'Crab Invasion', p.firstClears.includes(20) ? h('small', null, 'Chinh phục') : null), h('div.money', null, h('span', { title: 'Sao đã có' }, icon('star'), h('b', null, `${stars}/60`)), h('span', { title: 'Loài đã mở' }, icon('crab'), h('b', null, `${p.unlockedIds.length}/30`)), h('a.btn', { href: 'index.html' }, 'Đổi game'))),
      h('nav.tabs', { 'aria-label': 'Sảnh' }, TABS.map((t) => h('button', { 'data-tab': t.id, 'data-short': t.short, 'aria-current': this.tab === t.id ? 'page' : null, class: t.id === 'squad' && p.fresh.length ? 'badge' : '', onclick: () => this.go(t.id) }, icon(t.icon), h('span', null, t.name)))),
      h('main', { 'data-page': this.tab }, this.notices(), this.tab === 'map' ? this.map(p) : this.tab === 'squad' ? this.squad(p) : this.settings(p)),
    );
    this.root.querySelector('main')!.scrollTop = at;
  }

  private notices(): HTMLElement[] {
    const app = this.app, out: HTMLElement[] = [], old = app.store.oldLevels();
    if (app.lab.sandbox) out.push(h('div.notice.warn', null, h('span', null, 'Đang bật Sandbox: số đã chỉnh, mọi trận đều không có kinh nghiệm.'), h('button.btn', { onclick: () => app.lab.setSandbox(false) }, 'Tắt')));
    if (app.store.foreign) out.push(h('div.notice.warn', null, h('span', null, 'Không đọc được bản lưu ở ô này, có thể do phiên bản khác ghi. Nó vẫn còn nguyên, và tiến độ lúc này chưa được lưu.'), h('button.btn', { onclick: () => app.ask('Bắt đầu mới?', 'Bản lưu không đọc được ở ô này sẽ bị ghi đè và mất hẳn.', 'Ghi đè', () => { app.store.reset(); this.draw(); }) }, 'Bắt đầu mới')));
    else if (app.store.follower) out.push(h('div.notice.warn', null, h('span', null, 'Game đang mở ở cửa sổ khác. Cửa sổ này chơi được nhưng không lưu. Đóng cửa sổ kia là lưu lại bình thường.')));
    else if (!app.store.saved) out.push(h('div.notice.warn', null, h('span', null, 'Trình duyệt không cho lưu. Tiến độ chỉ giữ tới khi đóng trang.'), h('button.btn', { onclick: () => { if (app.store.write()) app.toast('Đã lưu', 'good'); this.draw(); } }, 'Thử lại')));
    if (old.length) out.push(h('div.notice', null, h('span', null, `Bản trước của game còn kinh nghiệm: ${old.map((o) => `${CRABS[o.crab].name} cấp ${o.growth.level}`).join(', ')}. Mang sang không? Bản cũ vẫn giữ nguyên.`), h('button.btn', { onclick: () => { app.store.takeV1(old); this.draw(); } }, 'Mang sang'), h('button.btn', { onclick: () => { app.store.update((q) => q); this.draw(); } }, 'Chơi từ đầu')));
    return out;
  }

  // ---- Map ---------------------------------------------------------------------------------------------

  private map(p: Readonly<Profile>): HTMLElement {
    const app = this.app, open = (id: number) => isOpen(p, id) || app.lab.sandbox;
    const worlds = REGIONS.map((r, i) => {
      const list = STAGES.filter((s) => s.region === i), shut = !open(list[0]!.id);
      return h('section.world', { class: shut ? 'shut' : '', style: { '--scene': app.art.regionUrl(i) } }, h('h2', null, r.name, h('small', null, `${list.reduce((n, s) => n + (p.stageRecords[s.id]?.stars ?? 0), 0)}/15`)),
        h('div.nodes', null, list.map((s) => {
          const rec = p.stageRecords[s.id], can = open(s.id);
          return h('button.node', { 'data-stage': String(s.id), class: `${rec ? 'cleared' : can ? 'open' : 'locked'} ${s.twists.boss ? 'boss' : ''}`, 'aria-pressed': String(this.stage === s.id), 'aria-label': `Màn ${s.id}: ${s.name}. ${rec ? `Đã thắng, ${rec.stars} sao` : can ? 'Đã mở' : 'Chưa mở'}`, onclick: () => { this.stage = s.id; app.audio.cue('select'); this.draw(); this.root.querySelector<HTMLElement>(`[data-stage="${s.id}"]`)?.focus({ preventScroll: true }); } },
            h('b', null, can ? s.id : icon('lock')), h('span.pips', { 'aria-hidden': 'true' }, [1, 2, 3].map((n) => h('i', { class: (rec?.stars ?? 0) >= n ? 'on' : '' }))));
        })));
    });
    return h('section.mapview', null, h('div.worlds', null, worlds), this.card(stageById(this.stage), p, open(this.stage)));
  }
  private card(s: StageDef, p: Readonly<Profile>, can: boolean): HTMLElement {
    const app = this.app, rec = p.stageRecords[s.id], seen = new Map<string, FoeKind>();
    for (const f of new Match({ matchId: 'look', stage: s.id, deck: ['Red'], levels: {}, seed: 1 }).foes) { const art = artOf(f.def, s); if (!seen.has(art) && f.kind !== 'barrel') seen.set(art, f.kind); }
    const bad = app.deckIssues(app.deck), gift = s.unlock.filter((c) => !p.unlockedIds.includes(c));
    return h('section.stagecard', { 'aria-label': `Màn ${s.id}` },
      h('div.about', null, h('h2', null, `Màn ${s.id}: ${s.name}`, rec ? h('span.stars', { role: 'img', 'aria-label': `${rec.stars} sao` }, [1, 2, 3].map((n) => icon(rec.stars >= n ? 'star' : 'star_empty'))) : null), h('p', null, h('b', null, `${s.gimmick}. `), s.script), h('p.fine', null, s.tip),
        h('p.rewardline', null, rec ? `Nhanh nhất ${clock(rec.seconds)} trên ${clock(s.limit)}${rec.noMythic && s.id > 5 ? ', không cần Thần thoại' : ''}` : `Có ${clock(s.limit)}. ${gift.length ? 'Thắng thì mở' : s.id === 20 ? 'Thắng là Chinh phục cả chiến dịch' : ''}`, gift.map((c) => h('b', null, CRABS[c].name)))),
      h('div.meets', null, h('div.foestrip', { 'aria-hidden': 'true' }, [...seen].map(([art, kind]) => h('span', null, app.art.picture(faceOf(kind, art), kind === 'king' || kind === 'castle_core' ? 58 : 42))))),
      h('div.go', null, h('button.strip', { 'aria-label': 'Đổi đội cua', onclick: () => this.go('squad') }, app.deck.map((c) => app.art.portrait(c, 36)), h('i', null, 'Đổi')), h('button.cta.big', { 'data-act': 'play', disabled: !can, onclick: () => app.play(s.id) }, can ? 'Đánh thôi' : `Thắng màn ${s.id - 1} trước`), bad.length ? h('p.gap', null, bad[0]!) : null));
  }

  // ---- Squad --------------------------------------------------------------------------------------------------

  private squad(p: Readonly<Profile>): HTMLElement {
    const app = this.app, deck = app.deck, owned = app.owned, levels = app.levels, size = Math.min(DECK_SIZE, owned.length), bad = app.deckIssues(deck);
    const swap = (c: CrabId) => {
      if (deck.includes(c)) app.keepDeck(deck.filter((o) => o !== c));
      else if (deck.length >= size) { app.audio.cue('ui_error'); app.toast('Đội đủ 6 rồi, bỏ bớt một con ở trên trước', 'warn'); return; } else app.keepDeck([...deck, c]);
      app.audio.cue('select'); this.draw();
    };
    const slots = h('div.slots', { style: { '--slots': String(size) } }, Array.from({ length: size }, (_, i) => { const c = deck[i]; return c ? h('button.slot', { class: RANK[CRABS[c].stars]!, 'aria-label': `Bỏ ${CRABS[c].name} khỏi đội`, onclick: () => swap(c) }, app.art.portrait(c, 78), CRABS[c].name) : h('div.slot.empty', null, icon('crab'), 'Còn trống'); }));
    const pairs = Object.values(COMBOS).map((c) => ({ c, have: c.pair.filter((x) => deck.includes(x)).length })).filter((x) => x.have);
    const shown = CRAB_IDS.filter((c) => this.role === 'all' || CRABS[c].role === this.role).sort((a, b) => Number(owned.includes(b)) - Number(owned.includes(a)));
    return h('section', null, slots,
      h('div.squadbar', null, h('p', { class: bad.length ? 'gap' : 'good' }, bad.length ? bad.join('. ') : `Đội hợp lệ, giá trung bình ${num(deck.reduce((n, c) => n + app.config.crabs[c].cost, 0) / deck.length)} vàng`), h('button.btn', { 'data-act': 'auto', onclick: () => { app.keepDeck(autoDeck(owned, levels)); app.audio.cue('select'); this.draw(); } }, 'Tự xếp đội')),
      pairs.length ? h('ul.pairs', { 'aria-label': 'Phối hợp' }, pairs.map(({ c, have }) => h('li', { class: have === 2 ? 'on' : '' }, h('b', null, c.name), h('span', null, have === 2 ? c.text : `Cần cả ${c.pair.map((x) => CRABS[x].name).join(' và ')}`)))) : null,
      h('div.filters', null, h('div.seg', { role: 'group', 'aria-label': 'Lọc theo vai' }, (['all', ...Object.keys(ROLE_NAME)] as (Role | 'all')[]).map((r) => h('button', { 'aria-pressed': String(this.role === r), onclick: () => { this.role = r; this.draw(); } }, r === 'all' ? 'Tất cả' : ROLE_NAME[r])))),
      h('div.roster', null, shown.map((c) => {
        const d = CRABS[c], n = app.config.crabs[c], have = owned.includes(c), g = p.roster[c], lv = levels[c] ?? 1, top = g.level >= XP.max;
        return h('article.unit', { 'data-crab': c, class: `${RANK[d.stars]!} ${deck.includes(c) ? 'picked' : ''} ${have ? '' : 'missing'} ${p.fresh.includes(c) ? 'fresh' : ''}` },
          h('button.look', { 'aria-label': `Xem ${d.name}`, onclick: () => this.sheet(c) }, app.art.portrait(c, 84), h('span.who', null, h('b', null, d.name), h('small', null, `${ROLE_NAME[d.role]}, ${STAR_NAME[d.stars]!}`), h('small', null, `${d.perk}`)), h('span.price', null, icon('sand_coin'), num(n.cost))),
          h('div.does', null, have ? h('span.shards', { class: top ? 'full' : '', style: { '--p': String(top ? 1 : g.xp / xpFor(g.level)) } }, top ? `Cấp ${lv}` : `Cấp ${lv}, ${g.xp}/${xpFor(g.level)}`) : h('span.shards.full', null, `Thắng màn ${opensAt(c)} để mở`),
            have ? h('button.btn', { 'aria-pressed': String(deck.includes(c)), onclick: () => swap(c) }, deck.includes(c) ? 'Bỏ ra' : 'Vào đội') : null));
      })));
  }
  private sheet(c: CrabId): void {
    const app = this.app, d = CRABS[c], n = app.config.crabs[c], lv = app.levels[c] ?? 1, row = (k: string, v: string) => h('div', null, h('dt', null, k), h('dd', null, v));
    if (app.store.get().fresh.includes(c)) { app.store.update((p) => ({ ...p, fresh: p.fresh.filter((x) => x !== c) })); this.draw(); }
    app.openSheet(h('section.sheet.unitsheet', { class: RANK[d.stars]!, 'aria-label': d.name }, h('h2', null, d.name),
      h('div.face', null, app.art.portrait(c, 116), h('div', null, h('b.rarity', null, `${d.stars} sao, ${STAR_NAME[d.stars]!}`), h('small', null, ROLE_NAME[d.role]), h('p', null, h('b', null, `${d.perk}. `), d.blurb), isMythic(c) ? h('p.fine', null, 'Chỉ một Thần thoại được sống cùng lúc.') : null)),
      h('div.poses', { 'aria-hidden': 'true' }, app.art.picture(`${d.art}_idle`, 96), app.art.picture(`${d.art}_impact`, 96)),
      h('dl.stats', null, row('Giá', `${num(n.cost)} vàng`), row('Điểm quân', String(n.pop)), row('Tối đa cùng lúc', `${n.max} con`), row('Hồi thẻ', `${n.cd} giây`), row(`Máu ở cấp ${lv}`, num(atLevel(n.hp, lv))), row(c === 'Medic' ? 'Hồi máu' : 'Đòn đánh', `${num(atLevel(n.hit, lv))}${c === 'Bomb' ? '' : ` mỗi ${dec(n.every)} giây`}`), row('Tầm', String(n.range)), row('Tốc độ', dec(n.speed))),
      app.owned.includes(c) ? null : h('p.gap', null, `Thắng màn ${opensAt(c)} để mở`),
      h('div.actions', null, h('button.cta', { onclick: () => app.closeSheet() }, 'Đóng'))), { close: true });
  }

  // ---- Settings -----------------------------------------------------------------------------------------------------

  private settings(p: Readonly<Profile>): HTMLElement {
    const app = this.app, st = app.store, missing = app.art.missing(), issues = app.art.issues();
    const slot = (s: Slot) => { const q = s === st.slot ? p : st.peek(s); return h('button', { 'aria-pressed': String(s === st.slot), onclick: () => { if (s === st.slot) return; st.use(s); app.applySettings(); this.stage = furthest(st.get()); this.draw(); } }, `Ô ${s}: ${q && (q.firstClears.length || s === st.slot) ? `màn ${furthest(q)}` : 'trống'}`); };
    return h('section.settingsview', null,
      h('fieldset', null, h('legend', null, 'Âm thanh và hiển thị'), settingsPanel(app)),
      h('fieldset', null, h('legend', null, 'Chiến dịch'), h('p.note', null, 'Hai ô lưu tách nhau, muốn chơi lại từ đầu mà giữ bản cũ thì sang ô kia.'), h('div.seg', { role: 'group', 'aria-label': 'Ô lưu' }, SLOTS.map(slot)),
        h('div.row', null, h('button.btn', { 'data-act': 'export', onclick: () => download('crab-invasion-save.json', st.export()) }, icon('save'), 'Xuất bản lưu'),
          h('button.btn', { onclick: () => readFile((t) => { const q = Store.parse(t); if (!q) { app.toast('File này không phải bản lưu của Crab Invasion', 'warn'); return; } app.ask('Nhập bản lưu?', `File ở màn ${furthest(q)}, ${q.unlockedIds.length} loài. Nó sẽ thay tiến độ đang ở ô ${st.slot} (màn ${furthest(st.get())}).`, 'Thay', () => { st.replace(q); app.applySettings(); app.toast('Đã nhập bản lưu', 'good'); this.open('map'); }); }) }, 'Nhập bản lưu'),
          h('button.btn.danger', { 'data-act': 'reset', onclick: () => app.ask('Xóa tiến độ?', `Ô ${st.slot} sẽ về màn 1, mọi cua về cấp 1. Không lấy lại được trừ khi đã xuất bản lưu.`, 'Xóa hết', () => { st.reset(); app.toast('Đã xóa tiến độ'); this.open('map'); }) }, 'Xóa tiến độ'))),
      h('fieldset', null, h('legend', null, 'Thử nghiệm'), h('p.note', null, 'Lab xem số liệu trong trận, chỉnh cân bằng, cho bot đánh hàng loạt. Phím F2.'), h('div.row', null, h('button.btn', { 'data-act': 'lab', onclick: () => app.lab.toggle(true) }, 'Mở Lab'), h('button.btn', { disabled: !app.replay, onclick: () => app.watch() }, 'Xem lại trận gần nhất'), h('button.btn', { onclick: () => download('crab-invasion-log.json', app.log.export()) }, 'Xuất nhật ký chơi'))),
      h('fieldset', null, h('legend', null, 'Hình ảnh'), h('p.note', null, missing.length ? `Còn thiếu ${missing.length} hình, game đang dùng hình tạm.` : 'Đủ hình cho cả 20 màn.'), missing.length || issues.length ? h('details', null, h('summary', null, 'Danh sách'), h('ul.compact', null, [...missing.map((m) => `Thiếu ${m}`), ...issues].map((t) => h('li', null, t)))) : null));
  }
}
