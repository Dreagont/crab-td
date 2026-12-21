import { MAX_STARS, META, SKINS, SLOT_STAGE, STAR_GAIN } from '../data/rules';
import { SKILLS } from '../data/stars';
import { RARITIES, ROLES, UNIT_IDS, type Rarity, type Role, type UnitId } from '../data/types';
import { COMBOS } from '../data/combos';
import { partnersOf } from '../data/synergy';
import { RARITY_NAME, UNITS, costTo, isSupport, statsOf } from '../data/units';
import { squadSlots, starOf } from '../meta/profile';
import { TEAM_SLOTS, buySand, buySkin, canStar, checkAchievements, loadTeam, sandForSale, saveTeam, starPrice, starUp, toggleSquad, wearSkin, wildFor } from '../meta/progression';
import type { App } from './app';
import { h } from './dom';
import { icon } from './icons';
import { gainCard } from './result';
import { ROLE_NAME, effectTags, headline, num } from './text';

type Sort = 'order' | 'stars' | 'cost';
interface Filter { own: 'all' | 'owned' | 'missing'; role: Role | 'all'; rarity: Rarity | 'all'; sort: Sort }

/** Five small stars, filled up to `n`. */
export const starRow = (n: number, cls = ''): HTMLElement => h('span.starrow', { class: cls, role: 'img', 'aria-label': `${n} trên ${MAX_STARS} sao` }, Array.from({ length: MAX_STARS }, (_, i) => icon(i < n ? 'star' : 'star_empty')));

const HOW: Partial<Record<UnitId, string>> = {
  crab_guard: 'Tặng sau màn 1', crab_artillery: 'Tặng ở màn 1', crab_hexer: 'Tặng sau màn 3', crab_frost: 'Tặng sau màn 10, hoặc triệu hồi',
  crab_spitter: 'Tặng sau màn 2', crab_miner: 'Tặng sau màn 6', crab_drummer: 'Tặng sau màn 12',
  crab_sand: `Triệu hồi, hoặc mua ${META.sandPrice} ngọc sau màn ${META.sandStage}`,
};

/** The squad page: who goes to battle, and everything a player can do with one crab. */
export class Collection {
  private filter: Filter = { own: 'all', role: 'all', rarity: 'all', sort: 'order' };
  constructor(private readonly app: App, private readonly render: () => void) {}

  view(): HTMLElement[] {
    const { app, filter: f } = this, p = app.profile, slots = squadSlots(p);
    const shown = UNIT_IDS.filter((u) => (f.own === 'all' || (f.own === 'owned') === p.owned.includes(u)) && (f.rarity === 'all' || UNITS[u].rarity === f.rarity) && (f.role === 'all' || UNITS[u].roles.includes(f.role)));
    if (f.sort === 'stars') shown.sort((a, b) => Number(p.owned.includes(b)) - Number(p.owned.includes(a)) || starOf(p, b) - starOf(p, a));
    if (f.sort === 'cost') shown.sort((a, b) => costTo(a, 0) - costTo(b, 0));
    const pick = <T extends string>(label: string, now: T, all: [T, string][], set: (v: T) => void) => {
      const el = h('select', { 'aria-label': label, onchange: () => { set(el.value as T); this.render(); } }, all.map(([v, t]) => h('option', { value: v, selected: v === now }, t)));
      return el;
    };
    return [h('section.squadview', null,
      h('div.slots', { style: { '--slots': String(SLOT_STAGE.length) } }, SLOT_STAGE.map((stage, i) => {
        const u = p.squad[i];
        return u ? h('button.slot', { class: UNITS[u].rarity, title: 'Bỏ khỏi đội', 'aria-label': `Bỏ ${UNITS[u].name} khỏi đội`, onclick: () => this.toggle(u) }, app.art.portrait(`${u}_base`, 92, { skin: p.worn[u] ?? null }), h('span', null, UNITS[u].name.replace('Cua ', ''))) : h('div.slot.empty', null, i < slots ? h('span', null, 'Ô trống') : [icon('lock'), h('span', null, `Màn ${stage}`)]);
      })),
      this.teams(),
      h('div.filters', null,
        h('div.seg', { role: 'group', 'aria-label': 'Sở hữu' }, ([['all', 'Tất cả'], ['owned', 'Đã có'], ['missing', 'Chưa có']] as const).map(([v, t]) => h('button', { 'aria-pressed': String(f.own === v), onclick: () => { f.own = v; this.render(); } }, t))),
        pick('Vai trò', f.role, [['all', 'Mọi vai trò'], ...ROLES.map((r) => [r, ROLE_NAME[r]] as [Role, string])], (v) => { f.role = v; }),
        pick('Độ hiếm', f.rarity, [['all', 'Mọi độ hiếm'], ...RARITIES.map((r) => [r, RARITY_NAME[r]] as [Rarity, string])], (v) => { f.rarity = v; }),
        pick('Sắp xếp', f.sort, [['order', 'Theo độ hiếm'], ['stars', 'Nhiều sao trước'], ['cost', 'Rẻ trước']], (v) => { f.sort = v; })),
      h('p.note', null, `Đã có ${p.owned.length}/${UNIT_IDS.length} cua`, ...RARITIES.filter((r) => p.wild[r] > 0).map((r) => h('span.wild', { class: r, title: 'Dùng cho cua cùng độ hiếm hoặc thấp hơn' }, icon('shard'), ` ${p.wild[r]} Mảnh Vạn Năng ${RARITY_NAME[r]}`))),
      h('div.roster', null, shown.map((u) => this.tile(u))), shown.length ? null : h('p.note', null, 'Không có cua nào khớp bộ lọc.'))];
  }

  private toggle(u: UnitId): void {
    const r = toggleSquad(this.app.profile, u);
    if ('profile' in r) this.app.commit(r.profile); else { this.app.audio.cue('ui_error'); this.app.toast({ unowned: 'Chưa có cua này', full: 'Đội đầy rồi, bỏ bớt một con trước', last: 'Đội cần ít nhất một con' }[r.issue], 'warn'); }
    this.render();
  }

  /** Three squads worth keeping, each under a name of the player's choosing. */
  private teams(): HTMLElement {
    const { app } = this, p = app.profile;
    return h('div.teams', { role: 'group', 'aria-label': 'Đội hình đã lưu' }, Array.from({ length: TEAM_SLOTS }, (_, i) => {
      const t = p.teams[i], on = !!t && t.units.length === p.squad.length && t.units.every((u) => p.squad.includes(u));
      return h('div.team', { class: on ? 'on' : '' },
        h('button.use', { disabled: !t, onclick: () => { const next = loadTeam(app.profile, i); if (next) { app.commit(next); app.toast(`Đã đổi sang ${t!.name}`, 'good'); this.render(); } } }, h('b', null, t?.name ?? `Đội ${i + 1}`), h('span', null, t ? t.units.map((u) => app.art.portrait(`${u}_base`, 28)) : 'trống')),
        h('button.sq', { 'aria-label': `Lưu đội đang dùng vào ô ${i + 1}`, title: 'Lưu đội đang dùng', onclick: () => this.rename(i) }, icon('save')));
    }));
  }
  private rename(i: number): void {
    const { app } = this, field = h('input', { type: 'text', maxlength: '16', value: app.profile.teams[i]?.name ?? `Đội ${i + 1}`, 'aria-label': 'Tên đội' });
    app.dialog({ title: 'Lưu đội đang dùng', body: [field], buttons: [{ label: 'Thôi' }, { label: 'Lưu', kind: 'cta', act: () => { app.commit(saveTeam(app.profile, i, field.value)); this.render(); } }] });
    field.select();
  }

  private tile(u: UnitId): HTMLElement {
    const { app } = this, p = app.profile, d = UNITS[u], own = p.owned.includes(u), on = p.squad.includes(u), star = starOf(p, u), c = own ? starPrice(p, u) : null, ready = canStar(p, u);
    return h('article.unit', { class: `${d.rarity} ${own ? '' : 'missing'} ${on ? 'picked' : ''} ${p.fresh.includes(u) ? 'fresh' : ''} ${ready ? 'ready' : ''}`, 'data-unit': u },
      h('button.look', { 'aria-label': `${d.name}, ${RARITY_NAME[d.rarity]}${own ? `, ${star} sao${ready ? ', đủ mảnh lên sao' : ''}` : ', chưa có'}`, onclick: () => this.open(u) },
        app.art.portrait(`${u}_base`, 84, { skin: p.worn[u] ?? null }),
        h('span.who', null, h('b', null, d.name), h('small', null, d.role), own ? starRow(star) : h('small.how', null, icon('lock'), RARITY_NAME[d.rarity])),
        h('span.price', null, icon('sand_coin'), String(costTo(u, 0)))),
      h('div.does', null, c ? h('span.shards', { title: 'Mảnh để lên sao kế', style: { '--p': Math.min(1, (p.shards[u] ?? 0) / c.need).toFixed(3) } }, `${p.shards[u] ?? 0}/${c.need} mảnh`) : h('span.shards.full', null, own ? 'Đủ 5 sao' : 'Chưa có'),
        own ? h('button', { class: on ? 'btn' : 'cta', onclick: () => this.toggle(u) }, on ? 'Bỏ ra' : 'Vào đội') : h('button.btn', { onclick: () => app.play('sandbox', 0, { trial: u }) }, 'Dùng thử')));
  }

  /** Everything about one crab. Skills that are still closed can be read before anyone pays for them. */
  open(u: UnitId): void {
    const { app } = this, p = app.profile, d = UNITS[u], own = p.owned.includes(u), on = p.squad.includes(u), star = starOf(p, u), skin = p.worn[u] ?? null, c = own ? starPrice(p, u) : null, s = statsOf(u, 0, null, star);
    if (p.fresh.includes(u)) app.patch({ fresh: p.fresh.filter((x) => x !== u) });
    const again = () => { sheet.close(); this.render(); this.open(u); };
    const gain = isSupport(u) ? `+${STAR_GAIN.range} tầm` : d.roles[0] === 'income' ? `+${Math.round(STAR_GAIN.income * 100)}% tiền làm ra` : `+${Math.round(STAR_GAIN.damage * 100)}% sát thương`;
    const step = (n: number, text: string) => h('li', { class: star >= n ? 'done' : '' }, h('b', null, `${n}★`), h('span', null, text));
    const raise = c ? h('div.raise', null,
      h('span.shards', { style: { '--p': Math.min(1, (p.shards[u] ?? 0) / c.need).toFixed(3) } }, `${p.shards[u] ?? 0}/${c.need} mảnh`),
      h('button.cta', { disabled: !canStar(p, u), 'data-quiet': '1', onclick: () => this.raise(u, again) }, `Lên ${star + 1}★`),
      c.wild && canStar(p, u) ? h('small', null, `Dùng thêm ${c.wild} Mảnh Vạn Năng`) : !canStar(p, u) ? h('small', null, `Thiếu ${c.need - c.own - Math.min(c.wild, wildFor(p, d.rarity))} mảnh. Mảnh đến từ cua trùng khi triệu hồi.`) : null) : null;
    const fork = (b: 'a' | 'b') => { const x = statsOf(u, 3, b, star); return h('div', { class: b }, app.art.portrait(`${u}_${b}`, 56, { skin }), h('div', null, h('b', null, icon(`branch_${b}`), d.branches[b].name), h('small', null, d.branches[b].blurb), h('small.fine', null, effectTags(x).slice(1).join(' · ') || 'Một mục tiêu'))); };
    const pals = partnersOf(u);
    const sheet = app.dialog({
      title: d.name, cls: `unitsheet ${d.rarity}`,
      body: [
        h('div.face', null, app.art.portrait(`${u}_base`, 116, { skin, alt: d.name }), h('div', null, h('small.rarity', null, RARITY_NAME[d.rarity]), own ? starRow(star) : null, h('p', null, d.blurb), h('p.fine', null, `${d.roles.map((r) => ROLE_NAME[r]).join(', ')}, tối đa ${d.maxCopies} con`), h('p.fine', null, headline(u, s).map((r) => `${r.label}: ${r.value}`).join(' · ')))),
        raise, own ? null : h('p.how', null, icon('lock'), ` ${HOW[u] ?? 'Triệu hồi'}`),
        h('ul.skills', null, step(2, gain), step(3, SKILLS[u].three.text), step(4, gain), step(5, SKILLS[u].five.text)),
        h('div.forks', null, fork('a'), fork('b')),
        pals.length ? h('div.pals', null, h('b', null, 'Combo hợp'), pals.map((r) => h('div', { title: COMBOS[r.combo].result }, h('em', { style: { '--c': COMBOS[r.combo].color } }, COMBOS[r.combo].name), h('span', null, r.units.slice(0, 5).map((x) => app.art.portrait(`${x}_base`, 30, { alt: UNITS[x].name })))))) : null,
        h('div.does', null,
          own ? h('button', { class: on ? 'btn' : 'cta', onclick: () => { this.toggle(u); again(); } }, on ? 'Bỏ khỏi đội' : 'Vào đội') : null,
          h('button.btn', { onclick: () => app.play('sandbox', 0, { trial: u }) }, 'Dùng thử'),
          own ? h('button.btn', { onclick: () => { sheet.close(); this.skins(u); } }, 'Màu mai') : null,
          u === 'crab_sand' && sandForSale(p) ? h('button.cta', { disabled: p.pearls < META.sandPrice, onclick: () => app.confirm('Mua Cua Lưỡi Cát?', `Trừ ${META.sandPrice} ngọc.`, 'Mua', () => { sheet.close(); this.buySand(); }) }, `Mua ${META.sandPrice}`, icon('coral_pearl')) : null),
      ],
      buttons: [{ label: 'Đóng', kind: 'btn' }],
    });
  }
  private raise(u: UnitId, again: () => void): void {
    const { app } = this, next = starUp(app.profile, u);
    if (!next) { app.audio.cue('ui_error'); return; }
    const done = checkAchievements(next);
    app.commit(done.profile);
    app.log.add('star_up', { unit: u, star: starOf(done.profile, u) });
    app.audio.cue('star');
    if (done.achievements.length) app.toast(`Thành tựu mới: +${done.achievements.length * META.achievementTickets} vé`, 'good');
    again();
  }
  private buySand(): void {
    const r = buySand(this.app.profile);
    if (!r) return;
    this.app.commit(r.profile); this.app.audio.cue('summon_reveal_rare'); this.render();
    this.app.dialog({ title: 'Cua mới!', body: [h('div.gains', null, gainCard(this.app, r.gain))], buttons: [{ label: 'Tuyệt', kind: 'cta' }] });
  }
  private skins(u: UnitId): void {
    const { app } = this, p = app.profile;
    const set = (next: ReturnType<typeof wearSkin>) => { if (!next) return; app.commit(next); d.close(); this.render(); this.skins(u); };
    const row = (id: (typeof SKINS)[number]['id'] | null, name: string, cost: number) => {
      const has = !id || p.skins.includes(`${u}:${id}`), worn = (p.worn[u] ?? null) === id;
      return h('div.skin', null, app.art.portrait(`${u}_base`, 92, { skin: id }), h('b', null, name), h('button', { class: worn || has ? 'btn' : 'cta', disabled: worn || (!has && p.pearls < cost), onclick: () => set(has ? wearSkin(p, u, id) : buySkin(p, u, id!)) }, worn ? 'Đang dùng' : has ? 'Dùng' : [num(cost), icon('coral_pearl')]));
    };
    const d = app.dialog({ title: `Màu mai: ${UNITS[u].name}`, body: [h('p.fine', null, `Chỉ đổi màu, không đổi chỉ số. Đang có ${num(p.pearls)} ngọc.`), h('div.skins', null, row(null, 'Nguyên bản', 0), SKINS.map((s) => row(s.id, s.name, s.cost)))], buttons: [{ label: 'Xong', kind: 'btn' }] });
  }
}
