import { BANNER, DUPLICATE_PEARLS, MAX_SQUAD, PROGRESSION } from '../data/rules';
import { STAGES, STAGE_IDS } from '../data/stages';
import { ALLIES, ALLY_IDS, fighterName, isHero, RARITY_LABEL } from '../data/units';
import type { AllyId, StageId } from '../data/types';
import { equip, isUnlocked, levelOf, nextStage, roll, unequip, upgrade, upgradeCost, type RollResult } from '../meta/progression';
import type { App } from './app';
import { h } from './dom';
import { lockReason, rewardParts, stageEnemies } from './text';

export type Tab = 'map' | 'squad' | 'forge' | 'gacha' | 'settings';
const TABS: [Tab, string][] = [['map', 'Bản đồ'], ['squad', 'Đội hình'], ['forge', 'Xưởng'], ['gacha', 'Gọi Cua'], ['settings', 'Cài đặt']];

export class Lobby {
  readonly root = h('div.lobby');
  private tab: Tab;
  private selected: StageId;
  /** Unit waiting for the player to choose which slot it replaces. */
  private swapping: AllyId | null = null;
  private note = '';
  private rolling = false;

  constructor(private readonly app: App, tab: Tab = 'map') {
    this.tab = tab;
    this.selected = nextStage(app.profile);
    this.render();
  }

  go(tab: Tab): void {
    // Having seen the squad screen is enough to drop the "new" marks.
    if (this.tab === 'squad' && this.app.profile.fresh.length) this.app.commit({ ...this.app.profile, fresh: [] });
    this.tab = tab; this.swapping = null; this.note = '';
    this.app.sfx.ui('tap');
    this.render();
    this.root.querySelector('main')?.scrollTo(0, 0);
  }

  render(): void {
    const p = this.app.profile, lib = this.app.lib;
    const badge: Partial<Record<Tab, boolean>> = {
      squad: p.fresh.length > 0 || p.equipNudge,
      gacha: p.tutorialTicket === 'pending' || p.tickets > 0,
      forge: p.owned.some((id) => { const c = upgradeCost(p, id); return c !== null && c <= p.pearls; }),
    };
    const body = { map: () => this.map(), squad: () => this.squad(), forge: () => this.forge(), gacha: () => this.gacha(), settings: () => this.settings() }[this.tab]();
    this.root.style.setProperty('--cove', `url("${lib.imageUrl('lobby_cove')}")`);
    this.root.replaceChildren(
      h('header.lobbytop', null,
        h('h1', null, 'Crab Siege'),
        h('div.money', null,
          h('span', { title: 'Vé Gọi' }, h('img', { src: lib.figureUrl('ticket'), alt: 'Vé Gọi' }), h('b', { 'data-money': 'tickets' }, p.tickets)),
          h('span', { title: 'Ngọc San Hô' }, h('img', { src: lib.figureUrl('pearl'), alt: 'Ngọc San Hô' }), h('b', { 'data-money': 'pearls' }, p.pearls)))),
      h('nav.tabs', { 'aria-label': 'Khu vực' }, TABS.map(([id, label]) =>
        h('button', { type: 'button', 'data-tab': id, 'aria-current': this.tab === id ? 'page' : undefined, class: badge[id] ? 'badge' : '', onclick: () => this.go(id) }, label))),
      h('main', { 'data-view': this.tab },
        !this.app.store.persistent && h('p.warn', null, 'Trình duyệt đang chặn lưu dữ liệu. Vẫn chơi được, nhưng tiến độ sẽ mất khi đóng tab.'),
        this.tab !== 'map' && h('button.back', { type: 'button', onclick: () => this.go('map') }, '‹ Về bản đồ'),
        body),
    );
  }

  // ------------------------------------------------------------ map

  private map(): HTMLElement {
    const p = this.app.profile, s = STAGES[this.selected];
    const open = isUnlocked(p, s.id), done = p.cleared.includes(s.id);
    const next = nextStage(p), allDone = p.cleared.length === STAGE_IDS.length;
    const cta = p.tutorialTicket === 'pending'
      ? h('button.cta', { type: 'button', 'data-cta': 'ticket', onclick: () => this.go('gacha') }, 'Dùng vé tân thủ')
      : h('button.cta', { type: 'button', 'data-cta': 'play', disabled: !open, onclick: () => this.app.play(s.id) },
        !open ? `Qua ải ${s.id - 1} để mở` : s.id === next && !allDone ? `Chơi tiếp: ải ${s.id}` : `Chơi lại ải ${s.id}`);
    return h('section.map', null,
      h('ol.route', null, STAGE_IDS.map((id) => {
        const unlocked = isUnlocked(p, id), cleared = p.cleared.includes(id);
        const state = cleared ? 'Đã qua' : unlocked ? 'Mở' : 'Khóa';
        return h('li', { class: cleared ? 'cleared' : unlocked ? 'open' : 'locked' },
          h('button', {
            type: 'button', 'data-stage': id, 'aria-pressed': String(id === this.selected), 'aria-label': `Ải ${id} ${STAGES[id].name}, ${state}`,
            onclick: () => { this.selected = id; this.app.sfx.ui('tap'); this.render(); },
          }, h('b', null, id)),
          h('span', null, STAGES[id].name), h('small', null, state));
      })),
      h('article.stagecard', null,
        h('div.about', null,
          h('h2', null, `Ải ${s.id}: ${s.name}`),
          h('p', null, s.lesson + '.', s.boss ? ' Có trùm.' : ''),
          h('p.reward', null, done ? `Chơi lại nhận ${PROGRESSION.replayPearls} Ngọc San Hô.` : `Thưởng lần đầu: ${rewardParts(s.id).join(', ')}.`)),
        h('div.foes', { 'aria-label': 'Địch trong ải' }, stageEnemies(s.id).map((id) =>
          h('img', { src: this.app.lib.figureUrl(id), alt: fighterName(id), title: fighterName(id) }))),
        cta),
      this.squadStrip(),
      p.equipNudge && this.nudge());
  }

  private squadStrip(): HTMLElement {
    const p = this.app.profile;
    return h('button.strip', { type: 'button', 'aria-label': 'Mở đội hình', onclick: () => this.go('squad') },
      h('span', null, 'Đội hình'),
      [...p.squad, p.hero].map((id) => (id ? h('img', { src: this.app.lib.portraitUrl(id), alt: ALLIES[id].name }) : h('i'))));
  }

  private nudge(): HTMLElement {
    return h('div.nudge', null, h('p', null, `${ALLIES.crab_artillery.name} chưa vào đội. Đem theo để bắn từ sau Cua Khiên.`),
      h('button.btn.gold', { type: 'button', 'data-act': 'equip-nudge', onclick: () => this.tryEquip('crab_artillery') }, 'Trang bị'));
  }

  // ------------------------------------------------------------ squad

  private squad(): HTMLElement {
    const p = this.app.profile, lib = this.app.lib;
    const slot = (i: number) => {
      const id = p.squad[i] ?? null;
      return h('button.slot', {
        type: 'button', 'data-slot': i, class: `${id ? ALLIES[id].rarity : 'empty'} ${this.swapping ? 'target' : ''}`,
        'aria-label': id ? `Ô ${i + 1}: ${ALLIES[id].name}` : `Ô ${i + 1} trống`,
        onclick: () => {
          if (this.swapping) this.tryEquip(this.swapping, i);
          else if (id) this.tryUnequip(id);
        },
      }, id ? h('img', { src: lib.portraitUrl(id), alt: '' }) : h('i'), h('span', null, id ? ALLIES[id].short : 'Trống'));
    };
    return h('section.squad', null,
      h('h2', null, 'Đội hình'),
      h('div.slots', null, Array.from({ length: MAX_SQUAD }, (_, i) => slot(i)),
        h('button.slot.hero', {
          type: 'button', class: p.hero ? 'mythic' : 'empty', 'aria-label': p.hero ? `Ô tướng: ${ALLIES[p.hero].name}` : 'Ô tướng trống',
          onclick: () => { if (p.hero) this.tryUnequip(p.hero); },
        }, p.hero ? h('img', { src: lib.portraitUrl(p.hero), alt: '' }) : h('i'), h('span', null, p.hero ? ALLIES[p.hero].short : 'Ô tướng'))),
      h('p.note', { role: 'status' }, this.note || (this.swapping ? `Chọn ô để thay bằng ${ALLIES[this.swapping].name}.` : 'Chạm cua bên dưới để đưa vào đội, chạm ô phía trên để bỏ ra. Thiếu ô vẫn vào trận được.')),
      p.equipNudge && this.nudge(),
      h('div.roster', null, ALLY_IDS.map((id) => this.unitCard(id))));
  }

  private unitCard(id: AllyId): HTMLElement {
    const p = this.app.profile, d = ALLIES[id], owned = p.owned.includes(id);
    const inSquad = p.squad.includes(id) || p.hero === id;
    const lv = levelOf(p, id), mul = 1 + PROGRESSION.statPerLevel * (lv - 1);
    const state = !owned ? lockReason(id) : inSquad ? 'Đang trong đội' : 'Có sẵn';
    return h('button.unit', {
      type: 'button', 'data-unit': id, class: `${d.rarity} ${owned ? (inSquad ? 'picked' : 'owned') : 'locked'} ${p.fresh.includes(id) ? 'fresh' : ''}`,
      onclick: () => {
        if (!owned) { this.note = `${d.name}: ${lockReason(id)}.`; this.app.sfx.ui('deny'); this.render(); } else if (inSquad) this.tryUnequip(id); else this.tryEquip(id);
      },
    },
      h('img', { src: this.app.lib.portraitUrl(id), alt: '' }),
      h('div', null,
        h('strong', null, d.name), h('em', null, `${RARITY_LABEL[d.rarity]} · ${d.role}${owned && !d.isHero ? ` · Cấp ${lv}` : ''}`),
        h('p', null, d.blurb),
        !d.isHero && h('p.stats', null, `Máu ${Math.round(d.hp * mul)} · Đòn ${Math.round(d.damage * mul)} · Tầm ${d.range} · Giá ${d.cost}`),
        h('small', null, state)));
  }

  private tryEquip(id: AllyId, slot?: number): void {
    const next = equip(this.app.profile, id, slot);
    if (next) {
      this.app.commit(next); this.app.log.add('equip', { unit: id }); this.app.sfx.ui('reward');
      this.swapping = null; this.note = `${ALLIES[id].name} đã vào đội.`;
    } else { this.tab = 'squad'; this.swapping = id; this.note = ''; this.app.sfx.ui('tap'); }
    this.render();
  }
  private tryUnequip(id: AllyId): void {
    const next = unequip(this.app.profile, id);
    if (next) { this.app.commit(next); this.note = `${ALLIES[id].name} đã rời đội.`; this.app.sfx.ui('tap'); }
    else { this.note = 'Đội cần ít nhất một cua thường.'; this.app.sfx.ui('deny'); }
    this.swapping = null;
    this.render();
  }

  // ------------------------------------------------------------ forge

  private forge(): HTMLElement {
    const p = this.app.profile;
    return h('section.forge', null,
      h('h2', null, 'Xưởng nâng cấp'),
      h('p.note', { role: 'status' }, this.note || `Mỗi cấp thêm ${PROGRESSION.statPerLevel * 100}% máu và sát thương. Lần nâng đầu tiên tặng ${PROGRESSION.firstUpgradeTickets} Vé Gọi.`),
      h('div.rows', null, p.owned.filter((id) => !isHero(id)).map((id) => {
        const d = ALLIES[id], lv = levelOf(p, id), cost = upgradeCost(p, id);
        const at = (l: number, v: number) => Math.round(v * (1 + PROGRESSION.statPerLevel * (l - 1)));
        const short = cost !== null && cost > p.pearls;
        return h('div.forgerow', { class: d.rarity },
          h('img', { src: this.app.lib.portraitUrl(id), alt: '' }),
          h('div', null, h('strong', null, d.name),
            h('span.pips', { 'aria-label': `Cấp ${lv} trên ${PROGRESSION.maxLevel}` }, Array.from({ length: PROGRESSION.maxLevel }, (_, i) => h('i', { class: i < lv ? 'on' : '' }))),
            h('small', null, cost === null ? `Máu ${at(lv, d.hp)}, đòn ${at(lv, d.damage)}` : `Máu ${at(lv, d.hp)} → ${at(lv + 1, d.hp)}, đòn ${at(lv, d.damage)} → ${at(lv + 1, d.damage)}`)),
          cost === null ? h('b.max', null, 'Tối đa') : h('button.btn.gold', {
            type: 'button', 'data-upgrade': id, disabled: short, onclick: () => {
              const r = upgrade(this.app.profile, id);
              if (!r) return;
              this.app.commit(r.profile); this.app.log.add('upgrade', { unit: id, level: lv + 1 }); this.app.sfx.ui('reward');
              this.note = `${d.name} lên cấp ${lv + 1}.${r.bonusTickets ? ' Nhận 1 Vé Gọi cho lần nâng đầu tiên.' : ''}`;
              this.render();
            },
          }, short ? `Thiếu ${cost - p.pearls} Ngọc` : `Nâng · ${cost} Ngọc`));
      })));
  }

  // ------------------------------------------------------------ gacha

  private gacha(): HTMLElement {
    const p = this.app.profile;
    if (!p.cleared.includes(1)) return h('section.gacha', null, h('h2', null, 'Gọi Cua'), h('p.note', null, 'Mở sau khi qua ải 1.'));
    const free = p.tutorialTicket === 'pending';
    return h('section.gacha', null,
      h('h2', null, 'Gọi Cua'),
      h('div.pool', null,
        h('div.summon', null,
          h('div.altar', null, BANNER.map((b) => h('img', { src: this.app.lib.figureUrl(b.id), alt: '' }))),
          free && h('p', null, `Vé tân thủ: chắc chắn nhận ${ALLIES.crab_artillery.name}.`),
          h('button.cta', { type: 'button', 'data-cta': 'roll', disabled: !free && p.tickets < 1, onclick: () => this.doRoll() },
            free ? 'Dùng vé tân thủ' : p.tickets > 0 ? 'Gọi 1 lần (1 vé)' : 'Hết Vé Gọi'),
          !free && p.tickets < 1 && h('p.note', null, p.firstUpgradeBonus ? 'Qua ải mới lần đầu để nhận thêm vé.' : 'Nhận vé khi qua ải mới, hoặc nâng cấp cua lần đầu.')),
        h('table.rates', null, h('caption', null, 'Tỷ lệ mỗi lần gọi'),
          h('tbody', null, BANNER.map((b) => h('tr', { class: ALLIES[b.id].rarity },
            h('td', null, ALLIES[b.id].name), h('td', null, RARITY_LABEL[ALLIES[b.id].rarity]), h('td', null, p.owned.includes(b.id) ? 'Đã có' : ''), h('td', null, `${b.pct}%`)))),
          h('tfoot', null, h('tr', null, h('td', { colspan: 4 }, `Trùng thì đổi thành Ngọc San Hô: Thường ${DUPLICATE_PEARLS.common}, Hiếm ${DUPLICATE_PEARLS.rare}, Sử thi ${DUPLICATE_PEARLS.epic}.`))))));
  }

  private doRoll(): void {
    if (this.rolling) return;
    const r = roll(this.app.profile);
    if (!r) return;
    // Ticket and result are saved together before anything is shown.
    this.rolling = true;
    this.app.commit(r.profile);
    this.app.log.add('roll', { unit: r.result.unit, duplicate: r.result.duplicate, tutorial: r.result.tutorial });
    this.reveal(r.result);
  }

  private reveal(r: RollResult): void {
    const d = ALLIES[r.unit], p = this.app.profile;
    const inSquad = p.squad.includes(r.unit), room = p.squad.includes(null);
    const close = (tab: Tab) => { this.rolling = false; layer.remove(); this.go(tab); };
    const actions = h('div.row', null,
      !r.duplicate && !inSquad && h('button.cta', {
        type: 'button', 'data-cta': 'equip', onclick: () => { this.rolling = false; layer.remove(); this.tab = room ? 'map' : 'squad'; this.selected = nextStage(p); this.tryEquip(r.unit); },
      }, room ? 'Trang bị ngay' : 'Đổi vào đội'),
      h('button.btn', { type: 'button', 'data-act': 'roll-close', onclick: () => close('gacha') }, r.duplicate ? 'Nhận Ngọc' : 'Để sau'));
    const layer = h('div.overlay.reveal', { class: d.rarity },
      h('section.sheet', { role: 'dialog', 'aria-label': 'Kết quả gọi cua' },
        h('div.shellbox', null, h('img', { src: this.app.lib.imageUrl(r.unit), alt: d.name })),
        h('h2', null, d.name), h('em', null, `${RARITY_LABEL[d.rarity]} · ${d.role}`),
        h('p', null, r.duplicate ? `Bạn đã có cua này, đổi thành ${r.pearls} Ngọc San Hô.` : d.blurb), actions));
    this.root.append(layer);
    this.app.sfx.ui('reveal');
    actions.querySelector('button')?.focus();
  }

  // ------------------------------------------------------------ settings

  private settings(): HTMLElement {
    const s = this.app.settings, missing = this.app.lib.missing();
    const set = (patch: Partial<typeof s>) => { this.app.commit({ ...this.app.profile, settings: { ...this.app.settings, ...patch } }); this.app.sfx.refresh(); };
    const check = (label: string, key: 'muted' | 'shake' | 'reducedMotion' | 'lowFx', invert = false) =>
      h('label.check', null, h('input', { type: 'checkbox', 'data-setting': key, checked: invert ? !s[key] : s[key], onchange: (e: Event) => { const on = (e.target as HTMLInputElement).checked; set({ [key]: invert ? !on : on }); } }), h('span', null, label));
    const confirmBox = h('div.confirm', { hidden: true }, h('p', null, 'Xóa toàn bộ cua, vé, Ngọc và tiến độ ải? Không khôi phục được.'),
      h('div.row', null,
        h('button.btn.danger', { type: 'button', 'data-act': 'reset-yes', onclick: () => this.app.resetSave() }, 'Xóa tiến độ'),
        h('button.btn', { type: 'button', onclick: () => { confirmBox.hidden = true; } }, 'Giữ lại')));
    return h('section.settings', null, h('h2', null, 'Cài đặt'),
      h('label.range', null, h('span', null, 'Âm lượng'), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: String(s.volume), oninput: (e: Event) => set({ volume: Number((e.target as HTMLInputElement).value) }), onchange: () => this.app.sfx.ui('reward') })),
      check('Tắt tiếng', 'muted'), check('Tắt rung màn hình', 'shake', true),
      check('Giảm chuyển động: không rung, không phóng, không chớp', 'reducedMotion'), check('Hiệu ứng nhẹ cho máy yếu', 'lowFx'),
      h('h3', null, 'Dữ liệu'),
      h('p', null, 'Nhật ký chơi thử nằm trong máy bạn, không có tên hay tài khoản, và không tự gửi đi đâu.'),
      h('div.row', null,
        h('button.btn', { type: 'button', 'data-act': 'export-log', onclick: () => this.app.exportLog() }, 'Xuất nhật ký JSON'),
        h('button.btn', { type: 'button', 'data-act': 'reset', onclick: () => { confirmBox.hidden = false; } }, 'Xóa tiến độ…')),
      confirmBox,
      h('p.fine', null, missing.length ? `Đang dùng hình tạm cho: ${missing.join(', ')}.` : 'Đã nạp đủ hình.', this.app.lib.problems.length ? ` Lỗi: ${this.app.lib.problems.join('; ')}.` : ''));
  }
}
