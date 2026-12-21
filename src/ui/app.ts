import { GameAudio } from '../audio/audio';
import { campaignConfig, challengeConfig, endlessConfig, sandboxConfig } from '../data/modes';
import type { BattleConfig, Difficulty, Mode, UnitId } from '../data/types';
import { PlayLog } from '../meta/playlog';
import { ProfileStore, highestStage, type KeyValueStore, type Profile, type SavedRun, type Settings } from '../meta/profile';
import { settle, type Finished, type Rewards } from '../meta/progression';
import { Assets } from '../render/assets';
import { Battle, emptyStats } from '../sim/battle';
import { ArtView } from './art';
import { BattleScreen } from './battle';
import { h } from './dom';
import { icon } from './icons';
import { Lobby, type Page } from './lobby';

export const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;
function openStorage(): KeyValueStore | null { try { return window.localStorage; } catch { return null; } }

export interface DialogButton { label: string; kind?: 'cta' | 'btn' | 'danger'; act?: () => void; keep?: boolean }

export class App {
  readonly assets = new Assets();
  readonly store: ProfileStore;
  readonly log: PlayLog;
  readonly audio = new GameAudio(() => this.settings);
  readonly art: ArtView;
  battle: BattleScreen | null = null;
  lobby: Lobby | null = null;
  readonly debug = new URLSearchParams(location.search).has('debug');
  private readonly stage = h('div.stage');
  private readonly layer = h('div.layer');
  private readonly toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
  private runs = 0;

  constructor(host: HTMLElement) {
    const storage = openStorage();
    this.store = new ProfileStore(storage, randomSeed, matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.log = new PlayLog(storage, () => performance.now());
    this.art = new ArtView(this.assets);
    host.replaceChildren(this.stage, this.layer, this.toasts);
    const unlock = () => this.audio.unlock();
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    addEventListener('pagehide', () => this.log.flush());
    document.addEventListener('visibilitychange', () => this.audio.setHidden(document.hidden));
    // One listener covers every button, so no screen can forget its click sound.
    host.addEventListener('click', (e) => {
      const b = (e.target as Element).closest('button');
      if (b && !b.disabled && !b.dataset.quiet) this.audio.cue(b.dataset.back ? 'ui_back' : 'ui_click');
    });
    host.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && (e.target as Element).closest('button:not(:disabled)')) this.audio.cue('ui_hover'); });
  }

  get profile(): Readonly<Profile> { return this.store.get(); }
  get settings(): Settings { return this.profile.settings; }

  commit(p: Profile): void {
    const was = this.store.persistent;
    this.store.commit(p);
    if (was && !this.store.persistent) this.toast('Trình duyệt không cho lưu. Hãy xuất bản lưu trong Cài đặt.', 'warn');
  }
  patch(change: Partial<Profile>): void { this.commit({ ...this.profile, ...change }); }
  setSettings(change: Partial<Settings>): void { this.patch({ settings: { ...this.settings, ...change } }); this.applySettings(); }
  applySettings(): void {
    document.documentElement.classList.toggle('calm', this.settings.reducedMotion);
    this.audio.refresh();
    this.battle?.applySettings();
  }

  async start(): Promise<void> {
    await this.assets.open();
    this.applySettings();
    // A new save opens straight into stage 1; afterwards the lobby is home.
    if (!this.profile.started) this.play('campaign', 1); else this.showLobby('map');
    for (const n of this.store.notes) this.toast(n, 'warn');
  }

  showLobby(page: Page = 'map'): void {
    this.leaveBattle();
    this.closeDialogs();
    this.lobby = new Lobby(this, page);
    this.stage.replaceChildren(this.lobby.root);
    this.audio.music('lobby'); this.audio.ambience('lobby');
  }
  private leaveBattle(): void { this.battle?.destroy(); this.battle = null; this.lobby?.destroy(); this.lobby = null; }

  private config(mode: Mode, ref: number, o: Omit<SavedRun, 'cp'>): BattleConfig {
    switch (mode) {
      case 'challenge': return challengeConfig(ref, o);
      case 'endless': return endlessConfig(o);
      case 'sandbox': return sandboxConfig(o.squad[0]!, o);
      default: return campaignConfig(ref, o);
    }
  }

  /** Starts a fresh battle. Squad and stars are copied here, so later menu changes cannot reach into it. */
  play(mode: Mode, ref: number, o: { trial?: UnitId; difficulty?: Difficulty } = {}): void {
    const p = this.profile;
    const run: Omit<SavedRun, 'cp'> = {
      runId: `${Date.now().toString(36)}-${++this.runs}-${randomSeed().toString(36)}`, mode, difficulty: o.difficulty ?? 'normal', ref, seed: randomSeed(),
      squad: o.trial ? [o.trial] : [...p.squad], stars: { ...p.levels }, highest: highestStage(p), tutorial: mode === 'campaign' && ref === 1 && !p.tutorialDone,
    };
    if (!p.started || (mode !== 'sandbox' && p.run)) this.patch({ started: true, ...(mode === 'sandbox' ? {} : { run: null }) });
    this.enter(new Battle(this.config(mode, ref, run)), run, false);
  }
  resume(saved: SavedRun): void {
    this.log.add('resume', { mode: saved.mode, ref: saved.ref, wave: saved.cp.nextWave });
    this.enter(Battle.restore(this.config(saved.mode, saved.ref, saved), saved.cp), saved, true);
  }
  private enter(b: Battle, run: Omit<SavedRun, 'cp'>, resumed: boolean): void {
    this.leaveBattle();
    this.closeDialogs();
    this.log.add('battle_start', { mode: run.mode, difficulty: run.difficulty, ref: run.ref, seed: run.seed, squad: run.squad, resumed });
    this.battle = new BattleScreen(this, b, run, resumed);
    this.stage.replaceChildren(this.battle.root);
    this.battle.begin();
  }

  /** Pays out a finished battle and saves before anything is shown. */
  finish(b: Battle): Rewards | null {
    const c = b.config;
    this.log.add('result', { mode: c.mode, difficulty: c.difficulty, ref: c.ref, seed: c.seed, win: b.outcome === 'win', nestHp: b.nestHp, wave: b.nextWave, time: Math.round(b.time), cash: Math.floor(b.cash), leaks: b.stats.leaks.length, horn: b.stats.hornUses });
    if (c.mode === 'sandbox') return null;
    const st = b.stats, f: Finished = {
      runId: c.runId, mode: c.mode, difficulty: c.difficulty, ref: c.ref, win: b.outcome === 'win', nestHp: b.nestHp, maxNest: c.nestHp, clearedWaves: b.cleared, seed: c.seed, squad: c.squad,
      units: st.units, placed: st.placed, hornUses: st.hornUses, leaks: st.leaks.length, kills: st.kills, earlyBonus: st.earlyBonus, branches: st.branches.length, bosses: st.bosses,
    };
    const out = settle(this.profile, f);
    if (!out) return null;
    this.commit(out.profile);
    return out.rewards;
  }

  /** Closes a saved expedition without reopening it: pays for its cleared waves, once. */
  settleAbandoned(run: SavedRun): void {
    const st = { ...emptyStats(), ...run.cp.stats };
    const out = settle(this.profile, {
      runId: run.runId, mode: run.mode, difficulty: run.difficulty, ref: run.ref, win: false, nestHp: run.cp.nestHp, maxNest: run.cp.nestHp, clearedWaves: run.cp.nextWave, seed: run.seed, squad: run.squad,
      units: st.units, placed: st.placed, hornUses: st.hornUses, leaks: st.leaks.length, kills: st.kills, earlyBonus: st.earlyBonus, branches: st.branches.length, bosses: st.bosses,
    });
    if (out) { this.commit(out.profile); this.toast(`Viễn Chinh: +${out.rewards.endlessPearls} ngọc`, 'good'); } else this.patch({ run: null });
  }

  // ---- Dialogs and toasts -----------------------------------------------------------------------

  get hasDialog(): boolean { return this.layer.childElementCount > 0; }
  closeDialogs(): void { for (const el of [...this.layer.children]) (el as HTMLElement & { shut?: () => void }).shut?.(); this.layer.replaceChildren(); }

  /** A modal sheet. Focus moves in, stays in, and returns to where it was. */
  dialog(o: { title?: string; cls?: string; body?: (Node | string | null)[]; buttons?: DialogButton[]; onClose?: () => void; locked?: boolean }): { close: () => void; el: HTMLElement } {
    const back = document.activeElement as HTMLElement | null;
    let open = true;
    const close = () => { if (!open) return; open = false; veil.remove(); o.onClose?.(); back?.isConnected && back.focus(); };
    const sheet = h('div.sheet', { class: o.cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title ?? 'Hộp thoại', tabindex: '-1' },
      o.title ? h('h2', null, o.title) : null,
      ...(o.body ?? []),
      o.buttons?.length ? h('div.actions', null, o.buttons.map((b) => h('button', { class: b.kind === 'cta' ? 'cta' : `btn ${b.kind === 'danger' ? 'danger' : ''}`, onclick: () => { if (!b.keep) close(); b.act?.(); } }, b.label))) : null);
    const veil = h('div.veil', { onclick: (e: Event) => { if (e.target === veil && !o.locked) close(); } }, sheet) as HTMLElement & { shut?: () => void };
    veil.shut = () => { open = false; };
    veil.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !o.locked) { e.stopPropagation(); close(); }
      if (e.key !== 'Tab') return;
      const f = [...sheet.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, [tabindex="0"]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0]!, last = f[f.length - 1]!, at = document.activeElement;
      if (e.shiftKey && (at === first || at === sheet)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    });
    this.layer.append(veil);
    sheet.focus({ preventScroll: true });
    return { close, el: sheet };
  }
  confirm(title: string, text: string, yes: string, act: () => void, danger = false, onClose?: () => void): void {
    this.dialog({ title, body: [h('p', null, text)], buttons: [{ label: 'Thôi', kind: 'btn' }, { label: yes, kind: danger ? 'danger' : 'cta', act }], ...(onClose ? { onClose } : {}) });
  }
  toast(text: string, kind: 'info' | 'warn' | 'good' = 'info'): void {
    const el = h('div.toast', { class: kind }, icon(kind === 'warn' ? 'skull' : kind === 'good' ? 'star' : 'crab'), h('span', null, text));
    this.toasts.append(el);
    if (this.toasts.childElementCount > 3) this.toasts.firstElementChild!.remove();
    window.setTimeout(() => el.remove(), 4200);
  }
  download(name: string, data: string | Blob): void {
    const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type: 'application/json' }) : data), a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}
