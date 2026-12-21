import { COMBAT, TUTORIAL_ULTI_HELP_AFTER, WALLET } from '../data/rules';
import { ALLIES, fighterName } from '../data/units';
import type { AllyId } from '../data/types';
import type { Bot } from '../bot/bot';
import type { Battle, BattleEvent } from '../sim/battle';
import { BattleView } from '../render/renderer';
import type { App } from './app';
import { h, setText, setVar, toggle } from './dom';
import { clock } from './text';

const DT = 1 / COMBAT.tickRate;
const HITSTOP = 0.07;
const END_DELAY = 1.1;

interface Card { root: HTMLButtonElement; cost: HTMLElement; unit: AllyId | null }

/** Runs one battle: fixed simulation steps, drawing, HUD and input. */
export class BattleScreen {
  readonly root: HTMLElement;
  readonly view: BattleView;
  /** Test hooks: extra speed and an automatic player. */
  debugScale = 1;
  bot: Bot | null = null;

  private readonly canvas = h('canvas.arena', { 'aria-label': 'Chiến trường' });
  private readonly allyHp = this.keep('ally', 'Thành bạn');
  private readonly enemyHp = this.keep('enemy', 'Thành địch');
  private readonly wave = h('span.wave');
  private readonly clock = h('span.clock');
  private readonly speedBtn = h('button.sq.speed', { type: 'button', 'aria-label': 'Tốc độ', onclick: () => this.setSpeed(this.speed === 1 ? 2 : 1) }, 'x1');
  private readonly bossBars = h('div.bosses');
  private readonly banner = h('div.banner', { role: 'status' });
  private readonly hint = h('div.hint', { role: 'status' });
  private readonly sand = h('b');
  private readonly rate = h('span.rate');
  private readonly troops = h('span.troops');
  private readonly purse = h('div.purse');
  private readonly walletBtn = h('button.walletup', { type: 'button', onclick: () => this.upgradeWallet() }, h('span', null, 'Nâng ví'), h('b', null, WALLET.upgrade.cost));
  private readonly cardRow = h('div.cards');
  private readonly ultiBtn = h('button.ulti', { type: 'button', 'aria-label': 'Nhật Thực (Space)' });
  private readonly ultiLabel = h('span.ultilabel');
  private readonly overlay = h('div.overlay', { hidden: true });
  private cards: Card[] = [];

  private raf = 0;
  private last = 0;
  private acc = 0;
  private hitstop = 0;
  private speed = 1;
  private paused = false;
  private endT = 0;
  private finished = false;
  private bannerT = 0;
  private ultiWait = 0;
  private logged = { spawn: false, guard: false, ult: false };
  private readonly observer: ResizeObserver;

  constructor(private readonly app: App, readonly battle: Battle, private readonly tutorial: boolean, private readonly onEnd: () => void) {
    this.view = new BattleView(this.canvas, app.lib, () => app.settings);
    this.ultiBtn.append(
      h('img', { src: app.lib.figureUrl('skill_eclipse'), alt: '', draggable: 'false' }), this.ultiLabel,
    );
    this.press(this.ultiBtn, () => this.castUlti());
    this.root = h('div.battle', { class: tutorial ? 'tutorial' : '' },
      h('header.top', null,
        this.allyHp.root,
        h('div.mid', null, this.wave, this.clock, this.speedBtn,
          h('button.sq.pause', { type: 'button', 'aria-label': 'Tạm dừng', onclick: () => this.pause() }, h('i'))),
        this.enemyHp.root),
      h('div.field', null, this.canvas, this.bossBars, this.banner, this.hint),
      h('footer.deck', null,
        h('div.wallet', null,
          h('div.sandline', null, h('i.sandicon'), this.sand, this.rate, this.troops), this.purse,
          battle.stage.walletUpgrade && this.walletBtn),
        this.cardRow, this.ultiBtn),
      this.overlay,
    );
    this.buildCards();
    this.observer = new ResizeObserver(() => { this.view.resize(); this.view.render(this.battle, 1, 0); });
  }

  start(): void {
    this.view.resize();
    this.observer.observe(this.canvas);
    addEventListener('keydown', this.onKey);
    addEventListener('keyup', this.swallowSpace);
    document.addEventListener('visibilitychange', this.onHide);
    addEventListener('blur', this.onBlur);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    if (!this.tutorial) this.announce(`Ải ${this.battle.stage.id} · ${this.battle.stage.name}`, 1.6);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    removeEventListener('keydown', this.onKey);
    removeEventListener('keyup', this.swallowSpace);
    document.removeEventListener('visibilitychange', this.onHide);
    removeEventListener('blur', this.onBlur);
    this.view.reset();
    this.root.remove();
  }

  // ------------------------------------------------------------ loop

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    let dt = 0;
    if (!this.paused) {
      if (this.hitstop > 0) this.hitstop -= real;
      else dt = real * this.speed * this.debugScale;
      this.acc += dt;
      while (this.acc >= DT) {
        this.acc -= DT;
        if (!this.battle.outcome) { this.bot?.update(this.battle); this.battle.step(); }
        this.drain();
        if (this.hitstop > 0) { this.acc = 0; break; }
      }
      this.bannerT -= real;
      if (this.bannerT <= 0) toggle(this.banner, 'show', false);
      if (this.battle.outcome && !this.finished) {
        this.endT += real;
        if (this.endT >= END_DELAY) { this.finished = true; this.onEnd(); }
      }
      if (this.battle.ultiReady) this.ultiWait += dt; else this.ultiWait = 0;
    }
    this.view.render(this.battle, this.battle.outcome ? 1 : this.acc / DT, dt);
    this.refresh();
  };

  private drain(): void {
    const events = this.battle.events;
    if (events.length === 0) return;
    this.battle.events = [];
    this.view.consume(events, this.battle);
    for (const e of events) { this.app.sfx.battle(e); this.onEvent(e); }
  }

  private onEvent(e: BattleEvent): void {
    switch (e.type) {
      case 'wave': if (e.index > 0 || !this.tutorial) this.announce(`Đợt ${e.index + 1}/${this.battle.stage.waves.length}`, 1.1); return;
      case 'boss': this.announce(e.warning, 3, 'danger'); this.buildBossBars(); return;
      case 'boss_down': this.announce('Trùm đã gục! Khiên thành địch vỡ rồi.', 2.2); return;
      case 'time_warning': this.announce('Còn 20 giây!', 2.4, 'danger'); return;
      case 'grant': this.buildCards(); this.announce(`Nhận ${ALLIES[e.unit].name}!`, 1.6); return;
      case 'wallet_up': this.announce(`Ví lớn: +${WALLET.upgrade.income}/s, trần ${WALLET.upgrade.cap}`, 1.5); this.app.log.add('wallet_up', { at: this.battle.time }); return;
      case 'ulti_blast': if (!this.app.settings.reducedMotion) this.hitstop = HITSTOP; return;
      case 'spawn':
        if (e.side !== 'ally') return;
        this.app.log.add('spawn', { unit: e.def, at: round(this.battle.time) });
        if (!this.logged.spawn) { this.logged.spawn = true; this.app.log.add('first_spawn', { stage: this.battle.stage.id, at: round(this.battle.time) }); }
        if (e.def === 'crab_guard' && !this.logged.guard) { this.logged.guard = true; this.app.log.add('first_guard', { stage: this.battle.stage.id, at: round(this.battle.time) }); }
        return;
      case 'ulti_cast':
        if (!this.logged.ult) { this.logged.ult = true; this.app.log.add('first_ult', { stage: this.battle.stage.id, at: round(this.battle.time) }); }
        return;
      default: return;
    }
  }

  // ------------------------------------------------------------ input

  private press(el: HTMLElement, run: () => void): void {
    // Act on touch-down so a tap feels immediate; keyboard activation still arrives as a click.
    el.addEventListener('pointerdown', (ev) => { if (ev.button === 0) { ev.preventDefault(); run(); } });
    el.addEventListener('click', (ev) => { if (ev.detail === 0) run(); });
  }

  private readonly onKey = (ev: KeyboardEvent): void => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.code === 'Escape' || ev.code === 'KeyP') {
      ev.preventDefault();
      if (!ev.repeat && !this.finished) { if (this.paused) this.resume(); else this.pause(); }
      return;
    }
    if (!this.overlay.hidden) return; // dialogs keep normal keyboard behaviour
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(ev.code)) ev.preventDefault();
    if (ev.repeat) return;
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(ev.code);
    if (digit) this.spawn(Number(digit[1]) - 1);
    else if (ev.code === 'Space') this.castUlti();
  };
  private readonly swallowSpace = (ev: KeyboardEvent): void => {
    if (ev.code === 'Space' && this.overlay.hidden) ev.preventDefault();
  };

  spawn(slot: number): void {
    if (this.paused) return;
    const fail = this.battle.spawn(slot);
    this.drain();
    if (!fail) { this.pop(this.cards[slot]?.root, 'pop'); return; }
    if (fail === 'over' || fail === 'empty') return;
    this.app.sfx.ui('deny');
    this.pop(this.cards[slot]?.root, 'deny');
    if (fail === 'cap') this.announce(`Sân đã đủ ${COMBAT.unitCap} quân, chưa trừ Xu Cát`, 1.6);
  }
  castUlti(): void {
    if (this.paused) return;
    const fail = this.battle.castUlti();
    this.drain();
    if (!fail || fail === 'over' || fail === 'none' || fail === 'active') return;
    this.app.sfx.ui('deny');
    this.pop(this.ultiBtn, 'deny');
    if (fail === 'no_target') this.announce('Chưa có địch gần tuyến đầu, giữ lại đã', 1.4);
  }
  upgradeWallet(): void {
    if (this.paused) return;
    if (!this.battle.upgradeWallet()) { this.app.sfx.ui('deny'); this.pop(this.walletBtn, 'deny'); }
    this.drain();
  }
  private pop(el: HTMLElement | undefined, cls: string): void {
    if (!el) return;
    el.classList.remove('pop', 'deny');
    void el.offsetWidth;
    el.classList.add(cls);
  }

  setSpeed(v: 1 | 2): void {
    this.speed = v;
    setText(this.speedBtn, `x${v}`);
    toggle(this.speedBtn, 'on', v === 2);
  }

  // ------------------------------------------------------------ pause

  private readonly onHide = (): void => { if (document.hidden) this.pause('Trận tạm dừng khi bạn rời tab.'); };
  private readonly onBlur = (): void => this.pause('Trận tạm dừng khi bạn rời cửa sổ.');

  get isPaused(): boolean { return this.paused; }

  pause(note = ''): void {
    if (this.paused || this.battle.outcome) return;
    this.paused = true;
    this.acc = 0;
    this.hitstop = 0;
    const go = h('button.cta', { type: 'button', onclick: () => this.resume() }, 'Tiếp tục');
    this.showOverlay(h('section.sheet', { role: 'dialog', 'aria-label': 'Tạm dừng' },
      h('h2', null, 'Tạm dừng'), note && h('p', null, note), go,
      h('div.row', null,
        h('button.btn', { type: 'button', onclick: () => this.app.retry() }, 'Chơi lại'),
        h('button.btn', { type: 'button', onclick: () => this.app.abandon() }, 'Bỏ trận')),
      h('p.fine', null, 'Bỏ trận thì không có thưởng.')));
    go.focus();
  }
  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.last = performance.now();
    this.hideOverlay();
  }
  showOverlay(content: HTMLElement): void { this.overlay.replaceChildren(content); this.overlay.hidden = false; }
  hideOverlay(): void { this.overlay.hidden = true; this.overlay.replaceChildren(); }

  // ------------------------------------------------------------ HUD

  private keep(side: 'ally' | 'enemy', label: string) {
    const fill = h('i'), num = h('b');
    const root = h('div.keep', { class: side, 'aria-label': label }, h('span.name', null, label), h('div.bar', null, fill), num);
    return { root, fill, num };
  }

  private buildCards(): void {
    const b = this.battle;
    const slots = this.tutorial ? b.slots.filter((s) => s.unit) : b.slots;
    this.cards = slots.map((s, i) => {
      const cost = h('b.cost');
      if (!s.unit) return { root: h('button.card.empty', { type: 'button', disabled: true, 'aria-label': `Ô ${i + 1} trống` }, h('span', null, 'Trống')), cost, unit: null };
      const d = ALLIES[s.unit];
      cost.textContent = String(d.cost);
      const root = h('button.card', { type: 'button', class: d.rarity, 'data-unit': d.id, 'aria-label': `${d.name}, ${d.cost} Xu Cát, phím ${i + 1}` },
        h('img', { src: this.app.lib.portraitUrl(d.id), alt: '', draggable: 'false' }),
        h('span.key', null, i + 1), h('span.name', null, d.short), cost, h('i.cool'), h('i.tip', null, '!'));
      this.press(root, () => this.spawn(i));
      return { root, cost, unit: s.unit };
    });
    this.cardRow.replaceChildren(...this.cards.map((c) => c.root));
  }

  private buildBossBars(): void {
    this.bossBars.replaceChildren(...(this.battle.stage.boss?.units ?? []).map((id) =>
      h('div.boss', { 'data-boss': id }, h('span', null, fighterName(id)), h('div.bar', null, h('i')))));
  }

  private announce(text: string, seconds: number, kind = ''): void {
    this.banner.className = `banner show ${kind}`;
    this.banner.textContent = text;
    this.bannerT = seconds;
  }

  private refresh(): void {
    const b = this.battle;
    for (const [side, ui] of [['ally', this.allyHp], ['enemy', this.enemyHp]] as const) {
      const { hp, maxHp } = b.base[side];
      setVar(ui.fill, '--p', (hp / maxHp).toFixed(3));
      setText(ui.num, String(Math.ceil(hp)));
      toggle(ui.root, 'guarded', b.baseGuard(side) === 'immune' || (b.baseGuard(side) === 'floor' && hp <= 1));
      toggle(ui.root, 'low', hp / maxHp < 0.3);
    }
    setText(this.wave, b.bossActive ? 'Trùm' : `Đợt ${Math.max(1, b.wavesReleased)}/${b.stage.waves.length}`);
    setText(this.clock, b.timeLeft === null ? '' : clock(b.timeLeft));
    toggle(this.clock, 'hot', b.timeLeft !== null && b.timeLeft <= 20);

    setText(this.sand, String(Math.floor(b.sand)));
    setText(this.rate, `+${b.income}/s`);
    const troops = b.count('ally');
    setText(this.troops, troops >= COMBAT.unitCap ? `Quân ${troops}/${COMBAT.unitCap} đầy` : `Quân ${troops}/${COMBAT.unitCap}`);
    toggle(this.troops, 'full', troops >= COMBAT.unitCap);
    setVar(this.purse, '--p', (b.sand / b.sandCap).toFixed(3));
    if (b.stage.walletUpgrade) {
      toggle(this.walletBtn, 'ready', b.canUpgradeWallet());
      if (b.walletUpgraded && !this.walletBtn.classList.contains('done')) { this.walletBtn.classList.add('done'); this.walletBtn.textContent = 'Ví lớn'; }
    }

    const guide = this.guidance();
    this.cards.forEach((c, i) => {
      if (!c.unit) return;
      const s = b.slots[i]!, fail = b.spawnCheck(i);
      toggle(c.root, 'ready', fail === null);
      toggle(c.root, 'poor', b.sand < ALLIES[c.unit].cost);
      toggle(c.root, 'cooling', s.cdT > 0);
      setVar(c.root, '--cd', (s.cdT / s.cdDur).toFixed(3));
      toggle(c.root, 'guide', guide.slot === i);
      toggle(c.root, 'suggest', guide.suggest === i);
    });

    this.ultiBtn.hidden = !b.ultiUsable && !b.ulti;
    toggle(this.ultiBtn, 'ready', b.ultiReady);
    toggle(this.ultiBtn, 'guide', guide.ulti);
    setVar(this.ultiBtn, '--p', b.ultiCharge.toFixed(3));
    setText(this.ultiLabel, b.ultiReady ? 'Tung!' : `${Math.floor(b.ultiCharge * 100)}%`);

    if (guide.text) setText(this.hint, guide.text); // keeps its words while fading out
    toggle(this.hint, 'show', guide.text !== '');
    toggle(this.hint, 'strong', guide.strong);

    for (const el of this.bossBars.children) {
      const f = b.fighters.find((x) => x.def.id === (el as HTMLElement).dataset.boss);
      const pending = !f && b.bossActive && b.bosses.length === 0;
      setVar(el as HTMLElement, '--p', (f ? f.hp / f.maxHp : pending ? 1 : 0).toFixed(3));
      toggle(el as HTMLElement, 'down', !f && !pending);
      toggle(el as HTMLElement, 'casting', f?.usingSkill === true && f.state === 'windup');
    }
  }

  /** At most one short line and one highlighted button at a time. */
  private guidance(): { text: string; slot: number; suggest: number; ulti: boolean; strong: boolean } {
    const b = this.battle, none = { text: '', slot: -1, suggest: -1, ulti: false, strong: false };
    if (b.outcome) return none;
    const guard = b.slots.findIndex((s) => s.unit === 'crab_guard');
    if (this.tutorial) {
      if (b.firstSpawnTick === null) return { ...none, text: 'Chạm Cua Lính để thả quân', slot: 0, strong: true };
      if (b.ultiReady && b.stats.ultis === 0) {
        if (this.ultiWait > TUTORIAL_ULTI_HELP_AFTER) return { ...none, text: 'Chạm nút hố đen (phím Space): hút cả cụm địch rồi nổ', ulti: true, strong: true };
        if (b.ultiAim() !== null) return { ...none, text: 'Địch dồn cục rồi, tung Nhật Thực!', ulti: true };
      }
      if (guard >= 0 && !b.stats.spawned.crab_guard) {
        return b.spawnCheck(guard) === null
          ? { ...none, text: 'Cua Khiên chặn đạn cho cả đội, thả đi!', slot: guard }
          : { ...none, text: `Đợi đủ ${ALLIES.crab_guard.cost} Xu Cát để thả Cua Khiên`, slot: guard };
      }
      if (b.base.enemy.hp <= 1) return { ...none, text: 'Vỏ thành địch sẽ vỡ khi hết đợt quân' };
      return none;
    }
    const alive = (id: AllyId) => b.fighters.some((f) => f.def.id === id);
    const shooters = b.fighters.some((f) => f.side === 'enemy' && f.def.attack === 'projectile');
    if (guard >= 0 && shooters && !alive('crab_guard') && b.spawnCheck(guard) === null) {
      return { ...none, suggest: guard, text: b.stage.id === 2 ? 'Có xạ thủ: Cua Khiên chặn được đạn' : '' };
    }
    const ranged = b.slots.findIndex((s) => s.unit === 'crab_artillery');
    if (ranged >= 0 && alive('crab_guard') && !alive('crab_artillery') && b.spawnCheck(ranged) === null) {
      return { ...none, suggest: ranged, text: b.stage.id === 2 ? 'Khiên đã đứng trước, thả Pháo phía sau' : '' };
    }
    return none;
  }
}

const round = (v: number) => Math.round(v * 10) / 10;
