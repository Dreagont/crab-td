import { GameAudio } from '../audio/audio';
import { PlayLog } from '../meta/playlog';
import { defaultSettings, type KeyValueStore, type Settings as SoundSettings } from '../meta/profile';
import { Assets } from '../render/assets';
import { h } from '../ui/dom';
import { SiegeArt } from './art';
import { Battle, type Setup } from './battle';
import { deckProblems, matchOf, replayOf, type Replay } from './bot';
import { BASE, type Config } from './config';
import { CRAB_IDS, type CrabId } from './data';
import { Lab } from './lab';
import { Lobby, settingsPanel, type Tab } from './lobby';
import { SAVE_KEY, Store } from './profile';
import { Match } from './sim';
import { stageById } from './stages';

const box = (): KeyValueStore | null => { try { return window.localStorage; } catch { return null; } };
const REPLAY_KEY = `${SAVE_KEY}.replay`;

/** The shell: one save, one sound desk, one art store, and either the lobby or a match on screen. */
export class SiegeApp {
  readonly store = new Store(box(), matchMedia('(prefers-reduced-motion: reduce)').matches);
  readonly audio = new GameAudio(() => this.sound());
  readonly art = new SiegeArt(new Assets('td'), new Assets('invasion'));
  readonly log = new PlayLog(box(), () => performance.now(), `${SAVE_KEY}.playlog`, 'crab_invasion_v2');
  readonly lab: Lab;
  readonly stageEl = h('div.stage');
  private readonly toasts = h('div.toasts', { role: 'status' });
  battle: Battle | null = null;
  private lobbyView: Lobby | null = null;
  replay: Replay | null = null;
  /** Called on every drawn frame of a match. */
  onFrame: ((dt: number) => void) | null = null;
  private veil: HTMLElement | null = null;
  private opener: Element | null = null;
  /** Goes up with every change of screen, so a slow load cannot open an old one. */
  private turn = 0;

  constructor(readonly root: HTMLElement) {
    this.lab = new Lab(this);
    try { const r = JSON.parse(box()?.getItem(REPLAY_KEY) ?? 'null') as Replay | null; if (r && Array.isArray(r.commands)) this.replay = r; } catch { this.replay = null; }
  }
  private sound(): SoundSettings { const s = this.store.get().settings; return { ...defaultSettings(s.reducedMotion), master: s.master, music: s.music, sfx: s.sfx, ambience: s.sfx * 0.7, muted: s.muted }; }

  async start(): Promise<void> {
    this.oneWriter();
    await Promise.all([this.art.open(), document.fonts.ready]);
    this.root.replaceChildren(this.stageEl, this.toasts, this.lab.el);
    this.applySettings();
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => this.audio.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => { this.audio.setHidden(document.hidden); if (document.hidden) this.log.flush(); });
    window.addEventListener('pagehide', () => this.log.flush());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F2') { e.preventDefault(); this.lab.toggle(); }
      if (e.key === 'Escape' && this.veil?.dataset.close) { e.preventDefault(); e.stopImmediatePropagation(); this.closeSheet(); }
    }, { capture: true });
    this.lobby('map');
  }
  /** Only one tab writes the save. A second one plays along in memory and takes over when the first closes. */
  private oneWriter(): void {
    if (!navigator.locks) return;
    const hold = () => new Promise<void>(() => {});
    void navigator.locks.request(SAVE_KEY, { ifAvailable: true }, (lock) => {
      if (lock) return hold();
      this.store.follower = true; this.lobbyView?.draw();
      void navigator.locks.request(SAVE_KEY, () => { this.store.follower = false; this.store.refresh(); this.lobbyView?.draw(); return hold(); });
      return undefined;
    });
    window.addEventListener('storage', (e) => { if (e.key?.startsWith(SAVE_KEY) && this.store.follower) { this.store.refresh(); this.lobbyView?.draw(); } });
  }
  async reloadArt(): Promise<void> { await this.art.reload(); if (this.battle) this.battle.view.paintGround(); else this.lobbyView?.draw(); }

  // ---- What the player owns, as the Lab may bend it --------------------------------------------------

  get owned(): readonly CrabId[] { return this.lab.sandbox && this.lab.unlockAll ? CRAB_IDS : this.store.get().unlockedIds; }
  get deck(): readonly CrabId[] { return this.lab.sandbox && this.lab.deck ? this.lab.deck : this.store.get().selectedDeck; }
  get levels(): Partial<Record<CrabId, number>> { const p = this.store.get(); return Object.fromEntries(CRAB_IDS.map((c) => [c, this.lab.sandbox && this.lab.level ? this.lab.level : p.roster[c].level])); }
  get config(): Config { if (this.lab.sandbox) return this.lab.config; const { combos } = this.store.get().settings; return combos === BASE.combos ? BASE : { ...BASE, combos }; }
  deckIssues(deck: readonly CrabId[]): string[] { return deckProblems(deck, this.owned, this.config); }
  /** Keeps a squad even while it is unfinished; only a match asks for a complete one. */
  keepDeck(deck: readonly CrabId[]): void { if (this.lab.sandbox) this.lab.deck = [...deck]; else this.store.update((p) => ({ ...p, selectedDeck: [...deck] })); }
  setDeck(deck: readonly CrabId[]): boolean { const bad = this.deckIssues(deck); if (bad.length) { this.toast(bad[0]!, 'warn'); return false; } this.keepDeck(deck); return true; }

  // ---- Screens ---------------------------------------------------------------------------------------------

  private leave(): void { this.turn++; this.closeSheet(); this.battle?.destroy(); this.battle = null; this.onFrame = null; }
  lobby(tab: Tab = 'map'): void {
    this.leave();
    this.lobbyView ??= new Lobby(this);
    this.lobbyView.open(tab);
    this.stageEl.replaceChildren(this.lobbyView.root);
    this.audio.music('lobby'); this.audio.ambience('lobby');
  }
  setupFor(stage: number): Setup { return { stage, deck: this.deck, levels: this.levels, config: this.config, sandbox: this.lab.sandbox }; }
  play(stage: number): void {
    const bad = this.deckIssues(this.deck);
    if (bad.length) { this.toast(`${bad[0]!}. Sửa đội trước đã.`, 'warn'); this.lobby('squad'); return; }
    void this.enter(this.setupFor(stage));
  }
  watch(r: Replay | null = this.replay): void {
    if (!r) { this.toast('Chưa có trận nào để xem lại', 'warn'); return; }
    try { matchOf(r); } catch (e) { this.toast((e as Error).message, 'warn'); return; }
    void this.enter({ stage: r.stage, deck: r.deck, levels: r.levels, config: BASE, sandbox: false, replay: r });
  }
  private async enter(setup: Setup): Promise<void> {
    this.leave();
    const turn = this.turn, b = new Battle(this, setup), wait = h('div.boot.loadsiege', null, h('p', null, h('b', null, `Màn ${setup.stage}: ${stageById(setup.stage).name}`), h('span', null, 'Đang dọn bãi…')));
    this.audio.music(null);
    this.stageEl.replaceChildren(wait);
    await this.art.load(b.match.stage, b.match.deck, b.match.foes.map((f) => ({ kind: f.kind, art: f.def.art })), (k) => { wait.querySelector('span')!.textContent = `Đang dọn bãi… ${Math.round(k * 100)}%`; });
    if (turn !== this.turn) { b.destroy(); return; }
    this.battle = b;
    this.stageEl.replaceChildren(b.root);
    b.start();
  }
  keepReplay(m: Match): void { this.replay = replayOf(m); try { box()?.setItem(REPLAY_KEY, JSON.stringify(this.replay)); } catch { /* kept for this visit only */ } }

  // ---- Sheets and words ---------------------------------------------------------------------------------------

  get sheetOpen(): boolean { return !!this.veil; }
  openSheet(sheet: HTMLElement, o: { close?: boolean } = {}): void {
    this.closeSheet();
    this.opener = document.activeElement;
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.tabIndex = -1;
    this.veil = h('div.veil.siege', { 'data-close': o.close ? '1' : null, onclick: (e: Event) => { if (o.close && e.target === this.veil) this.closeSheet(); } }, sheet);
    this.stageEl.inert = true;
    this.stageEl.after(this.veil);
    sheet.focus({ preventScroll: true });
  }
  closeSheet(): void { if (!this.veil) return; this.veil.remove(); this.veil = null; this.stageEl.inert = false; if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus({ preventScroll: true }); this.opener = null; }
  openSettings(): void { this.openSheet(h('section.sheet', { 'aria-label': 'Cài đặt' }, h('h2', null, 'Cài đặt'), settingsPanel(this), h('div.actions', null, h('button.cta', { onclick: () => this.closeSheet() }, 'Xong'))), { close: true }); }
  /** Asks once before something that cannot be taken back. */
  ask(title: string, text: string, yes: string, then: () => void): void {
    this.openSheet(h('section.sheet', { 'aria-label': title }, h('h2', null, title), h('p', null, text), h('div.actions', null, h('button.btn.danger', { onclick: () => { this.closeSheet(); then(); } }, yes), h('button.btn', { onclick: () => this.closeSheet() }, 'Thôi'))), { close: true });
  }
  toast(text: string, cls = ''): void { const t = h('div.toast', { class: cls }, text); this.toasts.append(t); while (this.toasts.childElementCount > 3) this.toasts.firstElementChild!.remove(); setTimeout(() => t.remove(), 3400); }
  applySettings(): void { this.root.classList.toggle('calm', this.store.get().settings.reducedMotion); this.audio.refresh(); }
  redraw(): void { if (!this.battle) this.lobbyView?.draw(); }
}
