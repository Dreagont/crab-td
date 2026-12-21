import { DUPLICATE_PEARLS, MAX_STARS, PITY, PITY_KEYS, RATES, SHARDS, WILD_RATE } from '../data/rules';
import { RARITIES, type Rarity, type UnitId } from '../data/types';
import { RARITY_NAME, UNITS } from '../data/units';
import { canPull, chanceOf, isOpen, pityLeft, poolOf, pull, pullCost, setWish, type Pay, type Pull } from '../meta/progression';
import type { App } from './app';
import { h } from './dom';
import { icon } from './icons';
import { gainCard } from './result';
import { dec, num } from './text';

const RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, mythic: 3 };

/** The summoning page: true odds, three guarantees that are always in view, and one wish per rarity. */
export class Summon {
  constructor(private readonly app: App, private readonly render: () => void) {}

  view(): HTMLElement[] {
    const { app } = this, p = app.profile;
    if (!isOpen.summon(p)) return [h('section', null, h('p.note', null, icon('lock'), ' Thắng màn 1 để mở triệu hồi. Không cần triệu hồi để qua chiến dịch.'))];
    const btn = (pay: Pay, n: number) => h('button', { class: pay === 'ticket' ? 'cta' : 'btn', disabled: !canPull(p, pay, n), onclick: () => (pay === 'pearl' ? app.confirm('Dùng ngọc để gọi?', `Trừ ${num(pullCost(pay, n))} ngọc cho ${n} lần gọi.`, 'Gọi', () => this.pull(pay, n)) : this.pull(pay, n)) }, `Gọi ${n} lần`, h('span.price', null, num(pullCost(pay, n)), icon(pay === 'ticket' ? 'summon_ticket' : 'coral_pearl')));
    return [h('section.summonview', { style: { '--shrine': app.art.sceneUrl('summon_shrine') } },
      h('div.altar', null, h('div.pullrow', null, btn('ticket', 1), btn('ticket', 10)), h('div.pullrow', null, btn('pearl', 1), btn('pearl', 10)),
        h('ul.pity', { 'aria-label': 'Bảo hiểm' }, [...PITY_KEYS].reverse().map((k) => h('li', { class: k, style: { '--p': (p.pity[k] / PITY[k]).toFixed(3) } }, h('b', null, RARITY_NAME[k]), h('small', null, pityLeft(p.pity, k) === 1 ? 'chắc chắn ở lần này' : `chắc chắn trong ${pityLeft(p.pity, k)} lần`))))),
      h('div.rates', null, h('h3', null, 'Tỉ lệ thật, không đổi theo thời gian'), [...RARITIES].reverse().map((r) => this.rarity(r))),
      h('div.note', null, h('p', null, `Cua trùng đổi thành mảnh của chính nó (Thường ${SHARDS.common}, Hiếm ${SHARDS.rare}, Sử thi ${SHARDS.epic}, Thần thoại ${SHARDS.mythic}) và ${DUPLICATE_PEARLS} ngọc. Mảnh dùng để lên sao. Cua đủ ${MAX_STARS}★ thì ${WILD_RATE} mảnh dư đổi 1 Mảnh Vạn Năng.`),
        h('p', null, 'Bảo hiểm cho đúng độ hiếm đó hoặc cao hơn, và đếm lại khi ra. Không có tiền thật ở đây.')))];
  }

  /** One rarity: its rate, its crabs with their own odds, and the wish. */
  private rarity(r: Rarity): HTMLElement {
    const { app } = this, p = app.profile, wish = p.wish[r], pool = poolOf(r);
    return h('details.rate', { class: r, open: r === 'mythic' },
      h('summary', null, h('b', null, RARITY_NAME[r]), h('strong', null, `${dec(RATES[r])}%`), h('small', null, `${pool.length} cua`),
        h('button.wish', { 'aria-label': `Cua mong muốn bậc ${RARITY_NAME[r]}: ${wish ? UNITS[wish].name : 'chưa chọn'}`, onclick: (e: Event) => { e.preventDefault(); this.wish(r); } }, wish ? app.art.portrait(`${wish}_base`, 34) : icon('star_empty'), wish ? 'Mong muốn' : 'Chọn cua')),
      h('ul', null, pool.map((u) => h('li', { class: p.owned.includes(u) ? 'own' : '' }, app.art.portrait(`${u}_base`, 34), h('span', null, UNITS[u].name), h('b', null, `${chanceOf(u, p.wish).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`)))));
  }
  private wish(r: Rarity): void {
    const { app } = this, p = app.profile;
    const choose = (u: UnitId) => { app.commit(setWish(app.profile, u)); d.close(); this.render(); };
    const d = app.dialog({
      title: `Cua mong muốn: ${RARITY_NAME[r]}`, body: [h('p.fine', null, `Khi ra bậc ${RARITY_NAME[r]}, một nửa số lần sẽ là con đã chọn. Đổi lúc nào cũng được.`),
        h('div.wishes', null, poolOf(r).map((u) => h('button', { class: p.wish[r] === u ? 'on' : '', 'aria-pressed': String(p.wish[r] === u), onclick: () => choose(u) }, app.art.portrait(`${u}_base`, 72), h('span', null, UNITS[u].name), p.owned.includes(u) ? h('small', null, 'đã có') : null)))],
      buttons: [{ label: 'Đóng', kind: 'btn' }],
    });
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
  /** Shells lie face down. Each opens on its own tap, or all together. */
  private reveal(pulls: Pull[]): void {
    const { app } = this, calm = app.settings.reducedMotion, timers: number[] = [];
    const best = pulls.reduce((a, b) => (RANK[UNITS[b.unit].rarity] > RANK[UNITS[a.unit].rarity] ? b : a));
    const sound = (x: Pull) => { const ra = UNITS[x.unit].rarity; app.audio.cue(ra === 'common' ? 'summon_reveal_common' : ra === 'mythic' ? 'summon_reveal_mythic' : 'summon_reveal_rare'); };
    const cells = pulls.map((x, i) => {
      const cell = h('div.flip', null, h('button.back', { class: UNITS[x.unit].rarity, 'aria-label': `Vỏ sò ${i + 1}, bấm để mở`, 'data-quiet': '1', onclick: () => show(i, true) }, icon('coral_pearl')));
      return cell;
    });
    const show = (i: number, loud: boolean) => {
      const cell = cells[i]!, x = pulls[i]!;
      if (cell.classList.contains('open')) return;
      const card = gainCard(app, x);
      if (x.used !== 'none') card.append(h('em', null, 'Bảo hiểm'));
      cell.classList.add('open'); if (!x.duplicate) cell.classList.add('new'); else if (x.ready) cell.classList.add('ready');
      cell.replaceChildren(card);
      if (loud) sound(x);
      if (cells.every((c) => c.classList.contains('open'))) sheet.el.classList.add('done');
    };
    const all = () => { timers.forEach((t) => window.clearTimeout(t)); shell.remove(); grid.hidden = false; const left = pulls.filter((_, i) => !cells[i]!.classList.contains('open')); cells.forEach((_, i) => show(i, false)); if (left.length) sound(left.reduce((a, b) => (RANK[UNITS[b.unit].rarity] > RANK[UNITS[a.unit].rarity] ? b : a))); };
    const grid = h('div.gains.pulls', { class: pulls.length > 1 ? 'many' : '' }, cells);
    const shell = h('div.shellcharge', { class: UNITS[best.unit].rarity }, icon('coral_pearl'));
    grid.hidden = !calm;
    app.audio.cue('summon_charge');
    const sheet = app.dialog({ title: 'Vỏ sò mở ra', cls: 'reveal', locked: true, body: [shell, grid], onClose: () => { timers.forEach((t) => window.clearTimeout(t)); this.render(); }, buttons: [{ label: 'Lật hết', keep: true, act: all }, { label: 'Xong', kind: 'cta' }] });
    if (calm) { all(); return; }
    timers.push(window.setTimeout(() => { shell.remove(); grid.hidden = false; if (pulls.length === 1) show(0, true); }, 750));
  }
}
