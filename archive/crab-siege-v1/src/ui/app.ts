import { Sfx } from '../audio/audio';
import { Bot, type BotStyle } from '../bot/bot';
import { LAST_STAGE, STAGES } from '../data/stages';
import { ALLIES, isHero } from '../data/units';
import type { AllyId, StageId } from '../data/types';
import { explainLoss } from '../meta/lossAdvice';
import { PlayLog } from '../meta/playlog';
import { ProfileStore, type KeyValueStore, type Profile, type Settings } from '../meta/profile';
import { claimWin, equip, nextStage, type BattleReward } from '../meta/progression';
import { AssetLibrary } from '../render/assets';
import { Battle } from '../sim/battle';
import { BattleScreen } from './battleScreen';
import { h } from './dom';
import { Lobby, type Tab } from './lobby';

const randomSeed = (): number => (Math.random() * 0xffffffff) >>> 0;
function openStorage(): KeyValueStore | null { try { return window.localStorage; } catch { return null; } }

export class App {
  readonly lib = new AssetLibrary();
  readonly store: ProfileStore;
  readonly log: PlayLog;
  readonly sfx = new Sfx(() => (this.settings.muted ? 0 : this.settings.volume));
  screen: BattleScreen | null = null;
  lobby: Lobby | null = null;
  private stage: StageId = 1;
  private runId = '';
  private runs = 0;
  private assetsDirty = false;

  constructor(private readonly host: HTMLElement) {
    const storage = openStorage();
    this.store = new ProfileStore(storage, randomSeed, matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.log = new PlayLog(storage, () => performance.now());
    addEventListener('pointerdown', () => this.sfx.unlock(), { capture: true });
    addEventListener('keydown', () => this.sfx.unlock(), { capture: true });
  }

  get profile(): Readonly<Profile> { return this.store.get(); }
  get settings(): Settings { return this.profile.settings; }
  commit(p: Profile): void { this.store.commit(p); this.applySettings(); }
  private applySettings(): void { document.documentElement.classList.toggle('calm', this.settings.reducedMotion); }

  async start(): Promise<void> {
    await this.lib.load();
    this.applySettings();
    // A new save drops straight into stage 1; afterwards the lobby is home.
    if (!this.profile.started) this.play(1); else this.openLobby(this.homeTab());
  }
  private homeTab(): Tab { return this.profile.tutorialTicket === 'pending' ? 'gacha' : 'map'; }

  openLobby(tab: Tab = 'map'): void {
    this.leaveBattle();
    this.lobby = new Lobby(this, tab);
    this.host.replaceChildren(this.lobby.root);
    if (this.assetsDirty) void this.reloadAssets();
  }
  private leaveBattle(): void { this.screen?.destroy(); this.screen = null; }

  play(stage: StageId): void {
    this.leaveBattle();
    this.lobby = null;
    if (!this.profile.started) this.commit({ ...this.profile, started: true });
    this.stage = stage;
    this.runId = `${Date.now().toString(36)}-${++this.runs}`;
    const p = this.profile, seed = randomSeed();
    const tutorial = stage === 1 && !p.cleared.includes(1);
    // The battle owns copies, so nothing in the lobby can change a running fight.
    const battle = new Battle({ stage: STAGES[stage], units: [...p.squad], levels: { ...p.levels }, hero: p.hero, seed });
    this.log.add('battle_start', { stage, squad: p.squad.filter(Boolean), hero: p.hero, seed });
    this.screen = new BattleScreen(this, battle, tutorial, () => this.showResult());
    this.host.replaceChildren(this.screen.root);
    this.screen.start();
  }
  retry(): void { this.log.add('retry', { stage: this.stage }); this.play(this.stage); }
  abandon(): void {
    this.screen?.battle.abandon();
    this.log.add('result', { stage: this.stage, outcome: 'abandon' });
    this.openLobby('map');
  }

  // ------------------------------------------------------------ result

  private showResult(): void {
    const s = this.screen;
    if (!s || s.battle.outcome === 'abandon') return;
    const b = s.battle, win = b.outcome === 'win';
    this.log.add('result', {
      stage: this.stage, outcome: b.outcome, reason: b.loseReason, seconds: Math.round(b.time),
      spawned: b.stats.spawned, lost: b.stats.lost, blocked: b.stats.blocked, ultis: b.stats.ultis, baseHp: Math.round(b.base.ally.hp),
    });
    if (!win) { s.showOverlay(this.lossSheet(b)); return; }
    const claim = claimWin(this.profile, this.stage, this.runId);
    if (!claim) return;
    this.commit(claim.profile);
    s.showOverlay(this.winSheet(b, claim.reward));
  }

  private winSheet(b: Battle, r: BattleReward): HTMLElement {
    const lib = this.lib;
    const items = [
      ...r.newUnits.map((id) => h('li', null, h('img', { src: lib.figureUrl(id), alt: '' }), h('span', null, ALLIES[id].name))),
      r.tutorialTicket && h('li', null, h('img', { src: lib.figureUrl('ticket'), alt: '' }), h('span', null, 'Vé tân thủ')),
      r.tickets > 0 && h('li', null, h('img', { src: lib.figureUrl('ticket'), alt: '' }), h('span', null, `+${r.tickets} Vé Gọi`)),
      r.pearls > 0 && h('li', null, h('img', { src: lib.figureUrl('pearl'), alt: '' }), h('span', null, `+${r.pearls} Ngọc`)),
    ];
    const last = this.stage === LAST_STAGE, next = last ? null : ((this.stage + 1) as StageId);
    const main = this.profile.tutorialTicket === 'pending'
      ? h('button.cta', { type: 'button', 'data-cta': 'ticket', onclick: () => this.openLobby('gacha') }, 'Dùng vé gọi cua mới')
      : next
        ? h('button.cta', { type: 'button', 'data-cta': 'next', onclick: () => { this.log.add('next_stage', { stage: next }); this.play(next); } }, `Vào ải ${next}`)
        : h('button.cta', { type: 'button', 'data-cta': 'home', onclick: () => this.openLobby('map') }, 'Về bản đồ');
    return h('section.sheet.win', { role: 'dialog', 'aria-label': 'Chiến thắng' },
      h('h2', null, last && r.firstClear ? 'Phá xong cả 5 ải!' : 'Chiến thắng!'),
      h('p', null, `Hạ thành trong ${Math.round(b.time)} giây, thành bạn còn ${Math.ceil(b.base.ally.hp)} máu.`),
      h('ul.loot', null, items),
      ...r.newUnits.filter((id) => !this.profile.squad.includes(id) && this.profile.hero !== id).map((id) => this.equipOffer(id)),
      main,
      h('div.row', null,
        h('button.btn', { type: 'button', 'data-act': 'squad', onclick: () => this.openLobby('squad') }, 'Đội hình'),
        h('button.btn', { type: 'button', 'data-act': 'replay', onclick: () => this.retry() }, 'Chơi lại')));
  }

  private equipOffer(id: AllyId): HTMLElement {
    const room = isHero(id) || this.profile.squad.includes(null);
    const box = h('div.nudge', null, h('p', null, ALLIES[id].blurb),
      h('button.btn.gold', {
        type: 'button', 'data-act': `equip-${id}`, onclick: () => {
          const p = equip(this.profile, id);
          if (!p) { this.openLobby('squad'); return; }
          this.commit(p); this.log.add('equip', { unit: id }); this.sfx.ui('reward');
          box.replaceChildren(h('p', null, `${ALLIES[id].name} đã vào đội.`));
        },
      }, room ? `Trang bị ${ALLIES[id].short}` : 'Đổi đội hình'));
    return box;
  }

  private lossSheet(b: Battle): HTMLElement {
    const { why, tip } = explainLoss(b);
    return h('section.sheet.lose', { role: 'dialog', 'aria-label': 'Thất bại' },
      h('h2', null, b.loseReason === 'timeout' ? 'Hết giờ' : 'Thành đã vỡ'), h('p', null, why), h('p.tipline', null, tip),
      h('button.cta', { type: 'button', 'data-cta': 'retry', onclick: () => this.retry() }, 'Thử lại ngay'),
      h('div.row', null, h('button.btn', { type: 'button', 'data-act': 'squad', onclick: () => this.openLobby(this.profile.cleared.length ? 'squad' : 'map') }, this.profile.cleared.length ? 'Đổi đội' : 'Về bản đồ')));
  }

  // ------------------------------------------------------------ data and dev

  resetSave(): void { this.store.reset(); this.store.commit({ ...this.profile }); this.log.clear(); this.play(1); }

  exportLog(): void {
    const url = URL.createObjectURL(new Blob([this.log.export()], { type: 'application/json' }));
    h('a', { href: url, download: 'crab_siege_playlog.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** New art is swapped in only while in the lobby; a running battle keeps its pictures. */
  async reloadAssets(): Promise<void> {
    if (this.screen) { this.assetsDirty = true; return; }
    this.assetsDirty = false;
    await this.lib.load(true);
    this.lobby?.render();
  }

  /** Used by browser tests: plays the current battle through the same entry points as the buttons. */
  attachBot(style: BotStyle, seed = 1): void {
    const s = this.screen;
    if (s) s.bot = new Bot(style, seed, { spawn: (i) => s.spawn(i), ulti: () => s.castUlti(), wallet: () => s.upgradeWallet() });
  }
  get next(): StageId { return nextStage(this.profile); }
}
