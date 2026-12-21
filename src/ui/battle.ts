import { attackCue, comboCue, splashCue, type Cue } from '../audio/audio';
import { answerName, answersTo } from '../data/counters';
import { BOSSES, ENEMIES, foeName, isBossId } from '../data/enemies';
import { MODS } from '../data/mods';
import { DEVOUR, HORN, LEVEL_UNLOCK, PLACE, TICK } from '../data/rules';
import { BOSS_IDS, ENEMY_IDS, TARGET_MODES, type Branch, type FoeId, type UnitId } from '../data/types';
import { UNITS, canCopy, costTo, formName, formOf, isSupport, statsOf } from '../data/units';
import type { SavedRun } from '../meta/profile';
import { noteBranch } from '../meta/progression';
import type { Level } from '../render/fx';
import { propsOf } from '../render/lands';
import { Renderer, type Overlay } from '../render/renderer';
import type { Insets } from '../render/terrain';
import { snap, type Battle, type BattleEvent, type Tower } from '../sim/battle';
import { modelsNear } from '../sim/echo';
import { reached } from '../sim/support';
import type { App } from './app';
import { h, setText, setVar, toggle } from './dom';
import { icon } from './icons';
import { resultScreen } from './result';
import { settingsForm } from './settings';
import { CAP_TEXT, LAND_TEXT, TARGET_TEXT, copyText, effectTags, headline, issueText, lockText, num, picksTargets, waveFoes, weatherTags, windText } from './text';

type Tool = { kind: 'none' } | { kind: 'place'; unit: UnitId; x: number; y: number; shown: boolean; pinned: boolean } | { kind: 'horn'; x: number; y: number; shown: boolean; pinned: boolean };
type Anim = { id: number; last: number; acc: number };
const NONE: Tool = { kind: 'none' };
/** The first ten foes are taught by the stages themselves and only get a small card that does not stop the battle. */
const PLAIN: readonly string[] = [...ENEMY_IDS.slice(0, 10), ...BOSS_IDS.slice(0, 4)];

export class BattleScreen {
  readonly root: HTMLElement;
  readonly renderer: Renderer;
  speed = 1;
  paused = false;
  /** Set by the debug driver; called once before every simulation step. */
  driver: (() => void) | null = null;
  readonly frames: number[] = [];

  private tool: Tool = NONE;
  private selected = 0;
  private previewBranch: Branch | null = null;
  private readonly off = new AbortController();
  private readonly watch: ResizeObserver;
  private loop: Anim = { id: 0, last: 0, acc: 0 };
  private ended = false;
  private timers: number[] = [];
  private mouse: { x: number; y: number } | null = null;
  private shift = false;
  private coachStep = 0;
  private coachSeen = false;
  private slowFor = 0;
  private level: Level = 'medium';
  private keys = { cards: '', panel: '', waves: '', coach: -1, sky: '' };
  private readonly layoutKey: string;

  private readonly canvas = h('canvas.arena', { tabindex: '0', role: 'application', 'aria-label': 'Bãi chiến. Chọn cua bằng các phím số, di chuyển bằng phím mũi tên, Enter để đặt.' });
  private readonly hp = h('b'); private readonly cash = h('b'); private readonly wave = h('b'); private readonly waveNote = h('small');
  private readonly hpBox = h('div.stat.hp', { title: 'Máu tổ' }, icon('heart'), this.hp);
  private readonly cashBox = h('div.stat.sand', { title: 'Xu Cát' }, icon('sand_coin'), this.cash);
  private readonly speedBtn = h('button.sq', { onclick: () => this.setSpeed(this.speed === 1 ? 2 : 1), title: 'Tốc độ (F)' });
  private readonly pauseBtn = h('button.sq', { 'aria-label': 'Tạm dừng (P)', title: 'Tạm dừng (P)', onclick: () => this.pause() }, icon('pause'));
  private readonly top = h('header.top', null, this.hpBox, this.cashBox, h('div.wavebox', null, this.wave, this.waveNote), h('div.spacer'), this.speedBtn, this.pauseBtn);
  private readonly bossName = h('b'); private readonly bossNote = h('span'); private readonly bossBar = h('i');
  private readonly bossBox = h('div.bossbar', { hidden: true }, icon('skull'), h('div', null, h('div.line', null, this.bossName, this.bossNote), h('div.bar', null, this.bossBar)));
  private readonly banner = h('div.banner', { role: 'status', 'aria-live': 'polite' });
  private readonly hint = h('div.hint', { role: 'status', 'aria-live': 'polite' });
  private readonly confirmOk = h('button.cta', { onclick: () => this.confirmTool() });
  private readonly confirmBox = h('div.confirm', { hidden: true }, this.confirmOk, h('button.sq', { 'aria-label': 'Hủy', 'data-back': '1', onclick: () => this.cancel() }, icon('close')));
  private readonly coach = h('div.coach', { hidden: true });
  private readonly intro = h('div.intro', { hidden: true });
  private readonly cards = h('div.cards');
  private readonly panel = h('div.panel', { hidden: true });
  private readonly waves = h('button.waves', { title: 'Xem chi tiết hai đợt tới', onclick: () => this.showWaves() });
  private readonly hornText = h('span'); private readonly hornCount = h('b');
  private readonly horn = h('button.horn', { onclick: () => this.toggleHorn(), title: 'Còi Sóng (H)' }, icon('shell_horn'), this.hornText, this.hornCount);
  private readonly startText = h('span'); private readonly startNote = h('small');
  private readonly start = h('button.cta.start', { onclick: () => this.callWave() }, this.startText, this.startNote);
  private readonly dock = h('aside.dock', null, this.cards, this.panel, this.waves, h('div.actions', null, this.horn, this.start));
  /** The water and the wind right now, on maps that have them. */
  private readonly sky = h('div.sky', { hidden: true });
  private readonly badge: HTMLElement | null;

  constructor(private readonly app: App, readonly battle: Battle, private readonly run: Omit<SavedRun, 'cp'>, resumed: boolean) {
    this.layoutKey = `${run.mode}:${run.ref}${run.difficulty === 'normal' ? '' : `:${run.difficulty}`}`;
    this.badge = resumed ? h('div.badge', null, `Tiếp tục từ đợt ${battle.nextWave + 1}`) : null;
    this.root = h('main.battle', { 'data-biome': battle.map.biome, 'aria-label': battle.config.title }, this.canvas, this.top, this.sky, this.bossBox, this.badge, this.banner, this.hint, this.intro, this.coach, this.confirmBox, this.dock);
    this.renderer = new Renderer(this.canvas, app.assets);
    this.renderer.setBattle(battle);
    this.renderer.showAreas = new URLSearchParams(location.search).has('areas');
    this.watch = new ResizeObserver(() => this.layout());
    this.listen();
    this.applySettings();
    this.setSpeed(1, true);
  }

  begin(): void {
    const { app, battle: b } = this, foes = [...new Set(b.config.waves.flatMap((w) => w.spawns.map((s) => s.foe)))];
    // Whoever only shows up later: larvae, the small ones a splitter leaves, and a boss's own company.
    const brood = foes.flatMap((f): FoeId[] => (isBossId(f) ? [...BOSSES[f].opening, ...BOSSES[f].adds.flatMap((a) => a.groups), ...BOSSES[f].phases.flatMap((x) => (x.group ? [x.group] : []))].map((g) => g.foe) : f === 'foe_carrier' || f === 'foe_hive' ? ['foe_swarm'] : f === 'foe_splitter' ? ['foe_runner'] : []));
    const need = app.assets.battleSources(b.map.biome, [...b.squad, ...b.config.grants.map((g) => g.unit)], [...new Set([...foes, ...brood])], propsOf(b.map));
    // The field stays covered until its own art is in. A slow or broken pack never blocks play: placeholders take over.
    const show = () => this.root.classList.remove('loading');
    this.root.classList.add('loading');
    this.later(5, show);
    void app.assets.load(need.first).then(() => { show(); return app.assets.load(need.later); });
    this.watch.observe(this.root); this.watch.observe(this.dock);
    this.layout();
    this.refresh();
    app.audio.music(b.map.biome); app.audio.ambience(b.map.biome);
    this.say(b.config.title, 'title', 2.2);
    if (this.badge) this.later(6, () => this.badge!.remove());
    this.loop = { id: requestAnimationFrame(this.frame), last: performance.now(), acc: 0 };
    const old = app.profile.layouts[this.layoutKey];
    if (b.nextWave === 0 && old?.length && b.config.mode !== 'sandbox' && !b.config.tutorial) this.offerLayout(old);
    this.showLand();
  }

  destroy(): void {
    this.off.abort();
    cancelAnimationFrame(this.loop.id);
    this.loop.id = -1;
    this.timers.forEach((t) => window.clearTimeout(t));
    this.watch.disconnect();
    this.renderer.dispose();
  }
  private later(seconds: number, fn: () => void): void { this.timers.push(window.setTimeout(fn, seconds * 1000)); }

  applySettings(): void {
    const s = this.app.settings;
    this.level = s.quality === 'auto' ? (this.level === 'high' ? 'medium' : this.level) : s.quality;
    this.renderer.look = { level: this.level, shake: s.shake, reduced: s.reducedMotion, numbers: s.numbers, worn: this.app.profile.worn };
    this.layout();
  }

  // ---- Loop -----------------------------------------------------------------------------------

  private readonly frame = (now: number): void => {
    if (this.loop.id === -1) return;
    this.loop.id = requestAnimationFrame(this.frame);
    const raw = (now - this.loop.last) / 1000, dt = Math.min(0.1, Math.max(0, raw));
    this.loop.last = now;
    const running = !this.paused && !this.ended;
    if (running) {
      this.loop.acc += dt * this.speed;
      // A long stall is dropped, not replayed: coming back never fast-forwards the battle.
      let left = Math.ceil(0.1 * 30 * this.speed) + 1;
      while (this.loop.acc >= TICK && left-- > 0 && this.battle.phase !== 'over') { this.loop.acc -= TICK; this.driver?.(); this.battle.step(); }
      if (left <= 0) this.loop.acc = 0;
    }
    this.pump();
    this.watchSpeed(raw);
    this.renderer.frame(running ? Math.min(1, this.loop.acc / TICK) : 1, this.paused ? 0 : dt * Math.min(2, this.speed), this.overlay());
    this.refresh();
  };

  private pump(): void { for (const e of this.battle.drain()) { this.renderer.handle(e); this.react(e); } }

  /** Drops one quality step only after five seconds of sustained slow frames, and never climbs back mid-battle. */
  private watchSpeed(raw: number): void {
    if (this.frames.length >= 600) this.frames.shift();
    this.frames.push(raw * 1000);
    if (this.app.settings.quality !== 'auto' || this.paused || raw > 0.5) { this.slowFor = 0; return; }
    this.slowFor = raw > 1 / 42 ? this.slowFor + raw : Math.max(0, this.slowFor - raw * 2);
    if (this.slowFor > 5 && this.level !== 'low') { this.level = this.level === 'high' ? 'medium' : 'low'; this.slowFor = 0; this.applySettings(); }
  }

  private overlay(): Overlay {
    const b = this.battle, t = this.tool, sel = this.selected ? b.tower(this.selected) : undefined;
    const hand = t.kind === 'place' && t.shown ? { unit: t.unit, ...this.stand() } : null;
    let nextRange = 0;
    if (sel && sel.level < Math.min(5, b.config.maxLevel) && (sel.level !== 2 || this.previewBranch)) nextRange = b.reach(sel, statsOf(sel.unit, sel.level + 1, sel.level === 2 ? this.previewBranch : sel.branch, sel.star));
    let horn: Overlay['horn'] = null;
    if (t.kind === 'horn' && t.shown) { const at = b.hornIssue(t.x, t.y); horn = { x: at.x, y: at.y, ok: !at.issue }; }
    return {
      ghost: hand ? { ...hand, ok: !b.spotIssue(hand.x, hand.y), range: b.spread(hand.x, hand.y, statsOf(hand.unit, 0, null, this.starOf(hand.unit)).range) } : null,
      selected: this.selected, nextRange, horn, hints: b.phase === 'build', aura: this.auraNow(sel), copies: this.copiesNow(sel),
    };
  }

  /** Where the crab in hand would really stand: on the grid, or on the high ground beside it. */
  private stand(): { x: number; y: number } { const t = this.tool as { x: number; y: number }, [x, y] = this.battle.standAt(t.x, t.y); return { x, y }; }

  /** Whom the mirror in hand would copy from here, or whom the selected one copies. */
  private copiesNow(sel: Tower | undefined): Overlay['copies'] {
    const b = this.battle, t = this.tool;
    if (t.kind === 'place') {
      const s = t.shown ? statsOf(t.unit, 0, null, this.starOf(t.unit)) : null, { x, y } = this.stand();
      return s?.echo ? { x, y, models: modelsNear(b, x, y, b.spread(x, y, s.range), s.echo.count) } : null;
    }
    return sel && b.statsOf(sel).echo ? { x: sel.x, y: sel.y, models: sel.echoes.flatMap((e) => b.tower(e.model) ?? []) } : null;
  }
  /** For a three-star mirror: everyone close enough to be copied, the current ones pressed in. */
  private copyPicker(t: Tower): HTMLElement | null {
    const b = this.battle, s = b.statsOf(t), models = t.echoes.map((e) => e.model);
    if (!s.echo) return null;
    const near = b.towers.filter((o) => canCopy(o.unit) && Math.hypot(o.x - t.x, o.y - t.y) <= b.spread(t.x, t.y, s.range)).sort((p, q) => q.spent - p.spent);
    if (models.length && (t.star < 3 || near.length <= s.echo.count)) return null;
    return h('div.copying', { class: models.length ? '' : 'none' }, models.length ? h('p', null, 'Chọn con để chép') : h('p', null, 'Đặt gương sát một cua đánh, hoặc đặt cua đánh vào tầm chép.'),
      models.length ? h('div.seg', { role: 'group', 'aria-label': 'Chọn cua để chép' }, near.slice(0, 6).map((o) => h('button', {
        'aria-pressed': String(models.includes(o.id)), 'data-f': `copy${o.id}`, title: `Chép ${formName(o.unit, o.branch)}, cấp ${o.level}`,
        onclick: () => { b.setCopies(t.id, [...models.filter((id) => id !== o.id && b.tower(id)?.unit !== o.unit), o.id]); this.keys.panel = ''; this.refresh(); },
      }, this.app.art.portrait(formOf(o.unit, o.branch), 34)))) : null);
  }

  /** Who the support in hand, or the selected one, would help from where it stands. */
  private auraNow(sel: Tower | undefined): Overlay['aura'] {
    const b = this.battle, t = this.tool;
    const show = (s: ReturnType<typeof statsOf>, x: number, y: number, self?: Tower): Overlay['aura'] => {
      if (!s.aura && !s.discount && !s.surge) return null;
      const far = b.spread(x, y, s.range), r = b.dim(far), helped = s.aura || s.surge ? reached(b, x, y, r, self) : b.towers.filter((o) => o !== self && o.level < 5 && Math.hypot(o.x - x, o.y - y) <= far);
      return { x, y, r, helped };
    };
    if (t.kind === 'place') return t.shown ? show(statsOf(t.unit, 0, null, this.starOf(t.unit)), this.stand().x, this.stand().y) : null;
    return sel ? show(b.statsOf(sel), sel.x, sel.y, sel) : null;
  }

  private starOf(u: UnitId): number { return this.battle.config.stars[u] ?? 1; }

  // ---- Reactions to the simulation ----------------------------------------------------------------

  private react(e: BattleEvent): void {
    const a = this.app.audio, b = this.battle, log = this.app.log;
    const cue = (c: Cue, x?: number) => a.cue(c, x);
    switch (e.type) {
      case 'place': cue('place', e.tower.x); break;
      case 'upgrade': cue('upgrade'); break;
      case 'molt': cue('molt_start'); this.later(0.3 / this.speed, () => cue('molt_finish')); break;
      case 'sell': cue('sell'); break;
      case 'fire': cue(attackCue(e.form.replace(/_(base|a|b)$/, '') as UnitId), e.x); break;
      case 'splash': cue(splashCue(e.form), e.x); break;
      case 'hit': if (e.primary && e.form.includes('hexer')) cue('hit_acid', e.x); else if (e.primary && e.form.includes('frost')) cue('hit_ice', e.x); break;
      case 'death': if (!isBossId(e.foe)) cue('foe_death', e.x); break;
      case 'split': cue('split', e.x); break;
      case 'plate': cue('shield_up', e.x); break;
      case 'combo': cue(comboCue(e.id), e.x); if (!this.app.profile.combos.includes(e.id)) this.app.patch({ combos: [...this.app.profile.combos, e.id] }); break;
      case 'pop': cue('hit_pop', e.x); break;
      case 'trap': cue('atk_miner', e.x); break;
      case 'surge': case 'stasis': cue('cast_time', e.x); break;
      case 'rewind': cue('cast_time', e.x); this.say('Đồng Hồ Cát kéo một con về giữa đường', 'good', 2); break;
      case 'devour': cue('cast_devour', e.x); break;
      case 'hole': cue('cast_hole', e.x); break;
      case 'flash': cue('cast_flash', e.x); break;
      case 'quell': cue('hit_eclipse', e.x); break;
      case 'minion': cue(e.stage === 'out' ? 'atk_brood' : 'foe_death', e.x); break;
      case 'roll': cue('atk_drummer', e.x); break;
      case 'income': case 'coins': cue('coin', e.x); break;
      case 'ink': if (e.stage === 'on') cue('foe_ink', e.tx); break;
      case 'cling': if (e.stage === 'on') cue('foe_cling', e.tx); break;
      case 'ember': if (e.stage === 'on') cue('foe_ember', e.x); break;
      case 'leap': cue('foe_leap', e.x); break;
      case 'raise': cue('foe_raise', e.x); break;
      case 'shed': cue('foe_shed', e.x); break;
      case 'steal': cue('foe_steal', e.x); if (e.amount) this.say(`Bị cướp ${e.amount} xu`, 'danger', 1.8); break;
      case 'mend': this.say('Tổ được vá lại 1 máu', 'good', 1.6); break;
      case 'freeze': cue('hit_ice', e.x); break;
      case 'sky': cue('hit_eclipse', e.x); break;
      case 'warder': if (e.stage === 'on') cue('shield_up', e.x); break;
      case 'leak': cue('leak'); log.add('leak', { foe: e.foe, wave: b.nextWave }); this.flash(this.hpBox); break;
      case 'horn_cast': cue('horn', e.x); log.add('horn', { wave: b.nextWave }); break;
      case 'spawn': if (e.first) this.meet(e.foe); break;
      case 'wave_start':
        cue('wave_start'); log.add('wave', { wave: e.index + 1, bonus: e.bonus });
        { const mods = b.config.waves[e.index]!.mods; this.say(`Đợt ${e.index + 1}${mods.length ? `: ${mods.map((m) => MODS[m].name).join(' + ')}` : ''}${e.bonus ? `, thưởng +${e.bonus}` : ''}`, mods.length ? 'twist' : '', mods.length ? 2.2 : 1.4); }
        break;
      case 'wave_clear': cue('wave_clear'); this.say(`Sạch đợt ${e.index + 1}: +${e.income} Xu Cát`, 'good', 1.8); this.saveRun(); break;
      case 'boss_spawn': cue('boss_warning'); a.music('boss'); this.say(`Trùm: ${foeName(e.foe)}`, 'danger', 2.6); break;
      case 'boss_warn': cue('boss_warning'); this.say(e.phase.label, 'danger', 2.4); break;
      case 'boss_phase': cue(e.phase.kind === 'bolt' ? 'land_bolt' : e.phase.kind === 'hurl' ? 'land_rock' : e.phase.kind === 'soar' ? 'land_wind' : 'boss_phase'); break;
      case 'vent': cue(e.stage === 'warn' ? 'land_warn' : 'land_vent', e.x); break;
      case 'gate': cue('land_gate', e.tx); break;
      case 'sprout': cue('land_root', e.x); break;
      case 'melt': cue('foe_shed', e.x); break;
      case 'land': cue('land_rock', e.x); break;
      case 'tide': cue('land_tide'); this.later(1.9, () => { if (b.phase === 'build') this.say(e.high ? 'Nước đang lên' : 'Nước đã rút', 'twist', 2); }); break;
      case 'wind': cue('land_wind'); this.say(windText(e.wind).name, 'twist', 1.8); break;
      case 'boss_death': cue('boss_death'); a.music(b.map.biome); this.say(`Hạ được ${foeName(e.foe)}!`, 'good', 2.4); break;
      case 'grant': this.say(`${UNITS[e.unit].name} vào đội!`, 'good', 3); cue('summon_reveal_common'); void this.app.assets.load(this.app.assets.sourcesOf([`${e.unit}_base_idle`])); this.saveRun(); break;
      case 'unlock': this.say('Còi Sóng đã mở: cứu nguy khi địch dồn cụm', 'good', 3.4); cue('summon_reveal_common'); this.saveRun(); break;
      case 'end': this.end(e.outcome); break;
      default: break;
    }
  }

  private saveRun(): void {
    if (this.run.mode === 'sandbox') return;
    const cp = this.battle.checkpoint();
    if (cp) this.app.patch({ run: { ...this.run, cp } });
  }
  private saveLayout(): void {
    if (this.run.mode === 'sandbox' || !this.battle.towers.length) return;
    this.app.patch({ layouts: { ...this.app.profile.layouts, [this.layoutKey]: this.battle.towers.map(({ unit, x, y }) => ({ unit, x, y })) } });
  }

  private end(outcome: 'win' | 'lose'): void {
    if (this.ended) return;
    this.cancel(); this.select(0);
    this.saveLayout();
    const rewards = this.app.finish(this.battle);
    this.app.audio.music(null);
    this.app.audio.cue(outcome === 'win' ? 'victory' : 'defeat');
    this.later(outcome === 'win' ? 0.9 : 0.5, () => { this.ended = true; resultScreen(this.app, this.battle, rewards); });
  }

  /** First meeting with a foe type: a short, non-blocking card. */
  private meet(foe: FoeId): void {
    const { app } = this;
    if (app.profile.seen.includes(foe)) return;
    app.patch({ seen: [...app.profile.seen, foe] });
    const d = isBossId(foe) ? BOSSES[foe] : ENEMIES[foe];
    if (app.settings.meet && !this.battle.config.tutorial && !this.paused && !PLAIN.includes(foe)) { this.introduce(foe); return; }
    this.intro.replaceChildren(app.art.picture(`${foe}_idle`, 62), h('div', null, h('b', null, d.name), h('p', null, d.intro), h('p.tip', null, d.counter)), h('button.sq', { 'aria-label': 'Đóng', 'data-back': '1', onclick: () => { this.intro.hidden = true; } }, icon('close')));
    this.intro.hidden = false;
    this.later(7, () => { this.intro.hidden = true; });
  }

  /** The battle waits while the card is up. Several kinds in one wave come one after another. */
  private introduce(foe: FoeId): void {
    const { app, battle: b } = this, d = isBossId(foe) ? BOSSES[foe] : ENEMIES[foe];
    const have = answersTo(foe, b.squad, b.config.maxLevel, b.config.stars).slice(0, 3);
    app.audio.cue('boss_warning');
    this.hold(() => {
      app.dialog({
        title: d.name, cls: 'meet', onClose: () => this.release(),
        body: [h('div.meetrow', null, app.art.picture(`${foe}_idle`, 112), h('div', null, h('p', null, d.intro), h('p.tip', null, d.counter))),
          have.length ? h('div.have', null, h('small', null, 'Đội đang có cua trị được'), h('ul', null, have.map((a) => h('li', null, app.art.portrait(`${a.unit}_${a.branch ?? 'base'}`, 40), h('span', null, answerName(a)))))) : h('p.fine', null, 'Đội này chưa có cua chuyên trị nó.'),
          h('label.check', null, h('input', { type: 'checkbox', onchange: (e: Event) => app.setSettings({ meet: !(e.target as HTMLInputElement).checked }) }), h('span', null, 'Đừng dừng trận để giới thiệu nữa'))],
        buttons: [{ label: 'Đánh tiếp', kind: 'cta' }],
      });
    });
  }

  private sayTimer = 0;
  private say(text: string, kind: string, seconds: number): void {
    this.banner.className = `banner show ${kind}`;
    setText(this.banner, text);
    window.clearTimeout(this.sayTimer);
    this.sayTimer = window.setTimeout(() => this.banner.classList.remove('show'), seconds * 1000);
    this.timers.push(this.sayTimer);
  }
  private hintTimer = 0;
  private tell(text: string, bad = false): void {
    this.hint.className = `hint show ${bad ? 'bad' : ''}`;
    setText(this.hint, text);
    if (bad) this.app.audio.cue('ui_error');
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.hint.classList.remove('show'), 2200);
    this.timers.push(this.hintTimer);
  }
  private flash(el: HTMLElement): void { el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); }

  // ---- Actions --------------------------------------------------------------------------------

  private get live(): boolean { return !this.ended && this.battle.phase !== 'over' && !this.app.hasDialog; }
  setSpeed(v: number, quiet = false): void {
    this.speed = v;
    this.speedBtn.replaceChildren(icon('speed'), h('b', null, `${v}×`));
    this.speedBtn.setAttribute('aria-label', `Tốc độ ${v} lần. Nhấn để đổi`);
    toggle(this.speedBtn, 'on', v > 1);
    if (!quiet) this.refresh();
  }

  callWave(): void {
    if (!this.live) return;
    const r = this.battle.callWave();
    if (!r.ok) this.tell(issueText(r.issue), true);
    this.pump();
  }

  pick(unit: UnitId, fromKeyboard = false): void {
    if (!this.live) return;
    if (this.tool.kind === 'place' && this.tool.unit === unit) { this.cancel(); return; }
    const issue = this.battle.buyIssue(unit);
    if (issue) { this.tell(issue === 'cash' ? `Thiếu ${num(Math.ceil(costTo(unit, 0) - this.battle.cash))} Xu Cát` : issue === 'copies' ? copyText(unit) : issue === 'cap' ? CAP_TEXT : issueText(issue), true); return; }
    this.select(0);
    const at = this.mouse && !fromKeyboard ? this.mouse : this.mouse ?? this.suggest(unit);
    this.tool = { kind: 'place', unit, x: snap(at.x), y: snap(at.y), shown: fromKeyboard || !!this.mouse, pinned: false };
    this.app.audio.cue('select');
    if (fromKeyboard) this.canvas.focus({ preventScroll: true });
    this.refresh();
  }
  private toggleHorn(): void {
    if (!this.live) return;
    if (this.tool.kind === 'horn') { this.cancel(); return; }
    const b = this.battle, lead = b.foes.reduce<(typeof b.foes)[number] | null>((m, f) => (!m || b.remaining(f) < b.remaining(m) ? f : m), null);
    if (!b.horn.open) { this.tell(issueText('horn_off'), true); return; }
    if (b.horn.uses <= 0) { this.tell(issueText('horn_used'), true); return; }
    if (b.horn.cooldown > 0) { this.tell(`Còi hồi sau ${Math.ceil(b.horn.cooldown)} giây${b.nextWave === 0 ? ' kể từ đợt 1' : ''}`, true); return; }
    if (!lead) { this.tell(issueText('horn_empty'), true); return; }
    this.select(0);
    const at = this.mouse ?? lead;
    this.tool = { kind: 'horn', x: at.x, y: at.y, shown: true, pinned: !this.mouse };
    this.refresh();
  }
  cancel(): void { this.tool = NONE; this.refresh(); }
  select(id: number): void {
    if (this.selected === id) return;
    this.selected = id; this.previewBranch = null;
    if (id) { this.tool = NONE; this.app.audio.cue('select'); }
    this.refresh();
  }

  private confirmTool(): void {
    const t = this.tool, b = this.battle;
    if (!this.live) return;
    if (t.kind === 'place') {
      const r = b.place(t.unit, t.x, t.y);
      if (!r.ok) { this.tell(issueText(r.issue), true); return; }
      this.app.log.add('place', { unit: t.unit, x: t.x, y: t.y, wave: b.nextWave });
      const preset = this.app.profile.presets[t.unit];
      if (preset) b.setTarget(r.tower.id, preset);
      if (this.shift && !b.buyIssue(t.unit)) this.tool = { ...t, pinned: false }; else this.tool = NONE;
    } else if (t.kind === 'horn') {
      const r = b.blowHorn(t.x, t.y);
      if (!r.ok) { this.tell(issueText(r.issue), true); return; }
      this.tool = NONE;
    }
    this.pump(); this.refresh();
  }

  buyUpgrade(t: Tower, branch?: Branch): void {
    if (!this.live) return;
    const b = this.battle, app = this.app, issue = b.upgradeIssue(t.id, branch);
    if (issue) { this.tell(issue === 'cash' ? `Thiếu ${num(Math.ceil(b.priceOf(t) - b.cash))} Xu Cát` : issueText(issue), true); return; }
    const go = () => {
      const r = b.upgrade(t.id, branch);
      if (!r.ok) { this.tell(issueText(r.issue), true); return; }
      app.log.add(branch ? 'branch' : 'upgrade', { unit: t.unit, level: t.level, ...(branch ? { branch } : {}), wave: b.nextWave });
      this.previewBranch = null;
      if (branch && b.config.mode !== 'sandbox') {
        const n = noteBranch(app.profile, formOf(t.unit, branch));
        if (n.profile !== app.profile) app.commit(n.profile);
        if (n.achievements.length) app.toast('Thành tựu: Đủ Hai Mai, +2 vé', 'good');
      }
      this.pump(); this.refresh();
    };
    if (branch && !app.profile.tips.includes('branch')) {
      this.hold(() => app.confirm('Lột xác', `${UNITS[t.unit].name} sẽ thành ${formName(t.unit, branch)} tới hết trận. Muốn đổi nhánh thì phải bán và đặt lại.`, 'Lột xác', () => { app.patch({ tips: [...app.profile.tips, 'branch'] }); go(); }, false, () => this.release()));
    } else go();
  }
  private sell(t: Tower): void {
    if (!this.live) return;
    const r = this.battle.sell(t.id);
    if (r.ok) { this.app.log.add('sell', { unit: t.unit, level: t.level, refund: r.refund }); this.selected = 0; }
    this.pump(); this.refresh();
  }

  /** Stops the clock behind a dialog without showing the pause menu. */
  private held = false;
  private hold(open: () => void): void { this.held = !this.paused; this.paused = true; open(); }
  private release(): void { if (this.held) { this.held = false; this.paused = false; this.loop.last = performance.now(); } }

  private menu: { close: () => void } | null = null;
  pause(): void {
    if (this.ended || this.menu || this.battle.phase === 'over') return;
    this.paused = true; this.held = false;
    const { app } = this, mode = this.run.mode;
    const resume = () => { this.menu = null; this.paused = false; this.loop.last = performance.now(); };
    const leaveText = mode === 'endless' ? `Kết thúc chuyến đi và nhận ngọc cho ${this.battle.cleared} đợt đã sạch.` : mode === 'sandbox' ? 'Sân thử không lưu gì.' : 'Trận được giữ lại từ đầu đợt gần nhất, vào lại được ở sảnh.';
    this.menu = app.dialog({
      title: 'Tạm dừng', cls: 'pause',
      body: [h('p.fine', null, this.battle.config.title), settingsForm(app, true)],
      buttons: [
        { label: 'Tiếp tục', kind: 'cta' },
        { label: 'Chơi lại', act: () => this.ask('Chơi lại từ đầu?', 'Tiến trình trận này sẽ mất.', 'Chơi lại', () => this.restart()) },
        { label: 'Về sảnh', act: () => this.ask('Rời trận?', leaveText, 'Rời trận', () => this.quit()) },
      ],
      onClose: resume,
    });
  }
  /** A second question on top of the pause menu; the battle stays stopped whatever the answer is. */
  private ask(title: string, text: string, yes: string, act: () => void): void {
    this.paused = true;
    this.app.confirm(title, text, yes, act, true, () => this.pause());
  }
  private restart(): void { this.app.log.add('retry', { mode: this.run.mode, ref: this.run.ref, wave: this.battle.nextWave }); this.saveLayout(); this.app.play(this.run.mode, this.run.ref, { difficulty: this.run.difficulty, ...(this.run.mode === 'sandbox' ? { trial: this.run.squad[0]! } : {}) }); }
  private quit(): void {
    this.app.log.add('quit', { mode: this.run.mode, ref: this.run.ref, wave: this.battle.nextWave });
    this.saveLayout();
    if (this.run.mode === 'endless') {
      const r = this.app.finish(this.battle);
      this.app.showLobby('endless');
      if (r) this.app.toast(`Viễn Chinh: ${this.battle.cleared} đợt, +${r.endlessPearls} ngọc`, 'good');
    } else this.app.showLobby(this.run.mode === 'challenge' ? 'challenges' : this.run.mode === 'sandbox' ? 'squad' : 'map');
  }

  private offerLayout(old: { unit: UnitId; x: number; y: number }[]): void {
    const b = this.battle, fit: typeof old = [];
    let cash = b.cash;
    for (const t of old) { const c = costTo(t.unit, 0); if (b.squad.includes(t.unit) && c <= cash && fit.filter((f) => f.unit === t.unit).length < UNITS[t.unit].maxCopies) { fit.push(t); cash -= c; } }
    if (!fit.length) return;
    const box = h('div.replay', null, h('span', null, `Đặt lại ${fit.length} cua ở chỗ cũ: ${num(b.cash - cash)} Xu Cát`),
      h('button.btn', { onclick: () => { box.remove(); for (const t of fit) b.place(t.unit, t.x, t.y); this.pump(); this.refresh(); } }, 'Đặt lại'),
      h('button.sq', { 'aria-label': 'Bỏ qua', 'data-back': '1', onclick: () => box.remove() }, icon('close')));
    this.root.append(box);
    this.replay = box;
  }
  private replay: HTMLElement | null = null;

  /** A good legal spot: the one whose range covers the most road. */
  private suggest(unit: UnitId): { x: number; y: number } {
    const b = this.battle, range = statsOf(unit, 0, null, this.starOf(unit)).range;
    let best = { x: 500, y: 300, v: -1 };
    for (let y = 60; y <= 540; y += 20) for (let x = 60; x <= 940; x += 20) {
      if (b.spotIssue(x, y)) continue;
      const v = b.paths.reduce((s, p) => s + p.coverage(x, y, range, 20), 0) - Math.abs(x - 420) * 0.02;
      if (v > best.v) best = { x, y, v };
    }
    for (const [x, y] of b.map.pads ?? []) {
      const v = b.spotIssue(x, y) ? -1 : b.paths.reduce((s, p) => s + p.coverage(x, y, b.spread(x, y, range), 20), 0);
      if (v > best.v) best = { x, y, v };
    }
    return best;
  }

  // ---- Input ----------------------------------------------------------------------------------

  private listen(): void {
    const signal = this.off.signal, c = this.canvas;
    const world = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return this.renderer.toWorld(e.clientX - r.left, e.clientY - r.top); };
    const overField = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY) === c;
    let drag: { unit: UnitId; x: number; y: number; moved: boolean } | null = null;
    const follow = (e: PointerEvent) => {
      const p = world(e), t = this.tool;
      if (e.pointerType === 'mouse') this.mouse = p;
      if (t.kind === 'none') return;
      // A finger hides what is under it, so the crab floats a little above while dragging.
      const lift = e.pointerType === 'mouse' ? 0 : 34 / (this.renderer.toScreen(1, 0).x - this.renderer.toScreen(0, 0).x);
      if (t.kind === 'place') this.tool = { ...t, x: snap(p.x), y: snap(p.y - lift), shown: true, pinned: false }; else this.tool = { ...t, x: p.x, y: p.y, shown: true, pinned: false };
    };
    c.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || (e.buttons && this.tool.kind !== 'none')) follow(e); }, { signal });
    c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag) { this.mouse = null; if (this.tool.kind !== 'none' && !this.tool.pinned) this.tool = { ...this.tool, shown: false }; } }, { signal });
    c.addEventListener('pointerup', (e) => {
      if (!this.live || (e.button !== 0 && e.pointerType === 'mouse')) return;
      const p = world(e), t = this.tool, direct = e.pointerType === 'mouse' || this.app.settings.quickPlace;
      this.shift = e.shiftKey;
      if (t.kind === 'none') { this.tap(p.x, p.y); return; }
      if (!t.shown || direct) follow(e);
      if (t.kind === 'place' && !t.shown) this.tool = { ...t, x: snap(p.x), y: snap(p.y), shown: true, pinned: true };
      if (direct) this.confirmTool();
      else {
        if (this.tool.kind !== 'none') this.tool = { ...this.tool, pinned: true };
        // Tapping a new place moves the ghost there; only the button spends money.
        this.refresh();
      }
    }, { signal });
    c.addEventListener('contextmenu', (e) => { e.preventDefault(); this.cancel(); this.select(0); }, { signal });

    this.cards.addEventListener('pointerdown', (e) => { const u = (e.target as Element).closest<HTMLElement>('[data-unit]')?.dataset.unit as UnitId | undefined; if (u && e.button === 0) drag = { unit: u, x: e.clientX, y: e.clientY, moved: false }; }, { signal });
    addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) {
        drag.moved = true;
        if (!(this.tool.kind === 'place' && this.tool.unit === drag.unit)) this.pick(drag.unit);
      }
      if (drag.moved) follow(e);
    }, { signal });
    addEventListener('pointerup', (e) => {
      const d = drag; drag = null;
      if (!d?.moved) return;
      this.cards.dataset.dragged = '1'; window.setTimeout(() => delete this.cards.dataset.dragged, 0);
      if (this.tool.kind !== 'place') return;
      if (!overField(e)) { this.cancel(); return; }
      this.shift = e.shiftKey;
      if (e.pointerType === 'mouse' || this.app.settings.quickPlace) this.confirmTool(); else { this.tool = { ...this.tool, pinned: true }; this.refresh(); }
    }, { signal });
    addEventListener('pointercancel', () => { drag = null; }, { signal });

    addEventListener('keydown', (e) => this.key(e), { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }, { signal });
  }

  private tap(x: number, y: number): void {
    const px = this.renderer.toScreen(1, 0).x - this.renderer.toScreen(0, 0).x, reach = Math.max(30, 24 / px);
    let best: Tower | null = null, bd = reach;
    for (const t of this.battle.towers) { const d = Math.hypot(t.x - x, t.y - 8 - y); if (d < bd) { best = t; bd = d; } }
    this.select(best?.id ?? 0);
  }

  private key(e: KeyboardEvent): void {
    if (this.app.hasDialog || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).matches?.('input, select, textarea')) return;
    const t = this.tool, k = e.key, sel = this.selected ? this.battle.tower(this.selected) : undefined;
    const done = () => e.preventDefault();
    if (/^[1-9]$/.test(k)) { const u = this.battle.squad[Number(k) - 1]; if (u) { done(); this.pick(u, true); } return; }
    if (k === 'Escape') { done(); if (t.kind !== 'none') this.cancel(); else if (this.selected) this.select(0); else this.pause(); return; }
    if (k.startsWith('Arrow') && t.kind !== 'none') {
      done();
      const s = e.shiftKey ? 50 : PLACE.snap, dx = k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0, dy = k === 'ArrowUp' ? -s : k === 'ArrowDown' ? s : 0;
      this.tool = { ...t, x: Math.max(30, Math.min(970, t.x + dx)), y: Math.max(30, Math.min(570, t.y + dy)), shown: true, pinned: true };
      const bad = t.kind === 'place' ? this.battle.spotIssue(this.stand().x, this.stand().y) : null;
      if (bad) setText(this.hint, issueText(bad));
      return;
    }
    if (k === 'Enter' && t.kind !== 'none') { done(); this.shift = e.shiftKey; this.confirmTool(); return; }
    if (k === ' ') {
      // Space always means the one big action on screen; on a focused button it stays a button press.
      if ((e.target as Element).closest?.('button')) return;
      done();
      if (!e.repeat) { if (t.kind !== 'none') this.confirmTool(); else this.callWave(); }
      return;
    }
    if (e.repeat) return;
    switch (k.toLowerCase()) {
      case 'f': this.setSpeed(this.speed === 1 ? 2 : 1); break;
      case 'p': this.pause(); break;
      case 'h': this.toggleHorn(); break;
      case 't': { const l = this.battle.towers; if (l.length) this.select(l[(l.findIndex((x) => x.id === this.selected) + 1) % l.length]!.id); break; }
      case 'u': if (sel && sel.level !== 2) this.buyUpgrade(sel, sel.branch ?? undefined); break;
      case 'a': case 'b': if (sel && sel.level === 2) this.buyUpgrade(sel, k.toLowerCase() as Branch); break;
      default: return;
    }
    done();
  }

  // ---- Layout and HUD -----------------------------------------------------------------------------

  layout(): void {
    if (!this.root.isConnected) return;
    const r = this.root.getBoundingClientRect(), d = this.dock.getBoundingClientRect(), t = this.top.getBoundingClientRect();
    const side = d.height > r.height * 0.7;
    const inset: Insets = { top: t.height, right: side ? d.width : 0, bottom: side ? 0 : d.height, left: 0 };
    setVar(this.root, '--dock-w', `${side ? d.width : 0}px`); setVar(this.root, '--dock-h', `${side ? 0 : d.height}px`); setVar(this.root, '--top-h', `${t.height}px`);
    this.renderer.resize(r.width, r.height, inset);
  }

  private refresh(): void {
    const b = this.battle, t = this.tool;
    setText(this.hp, `${b.nestHp}`); toggle(this.hpBox, 'low', b.nestHp <= b.config.nestHp * 0.35);
    setText(this.cash, num(b.cash));
    setText(this.wave, b.config.mode === 'endless' ? `Đợt ${b.cleared}/${b.config.waves.length}` : `Đợt ${Math.max(b.nextWave, 0)}/${b.config.waves.length}`);
    setText(this.waveNote, b.phase === 'build' ? (b.countdown === null ? 'Chờ bạn' : `Còn ${Math.ceil(b.countdown)} giây`) : `${b.foes.length} địch`);
    this.bossHud(); this.drawSky();
    this.drawCards(); this.drawPanel(); this.drawWaves(); this.drawActions(); this.drawCoach();
    if (b.nextWave > 0 && this.replay) { this.replay.remove(); this.replay = null; }
    const pinned = t.kind !== 'none' && t.pinned && t.shown;
    if (this.confirmBox.hidden === pinned) this.confirmBox.hidden = !pinned;
    if (pinned) {
      const issue = t.kind === 'place' ? b.spotIssue(this.stand().x, this.stand().y) ?? b.buyIssue(t.unit) : b.hornIssue(t.x, t.y).issue;
      setText(this.confirmOk, issue ? issueText(issue) : t.kind === 'place' ? `Đặt ${num(costTo(t.unit, 0))}` : 'Thổi còi');
      this.confirmOk.disabled = !!issue;
      const p = this.renderer.toScreen(t.x, t.y), w = this.root.clientWidth - parseFloat(this.root.style.getPropertyValue('--dock-w') || '0'), up = p.y > this.root.clientHeight * 0.5;
      setVar(this.confirmBox, 'left', `${Math.max(96, Math.min(w - 96, p.x))}px`); setVar(this.confirmBox, 'top', `${p.y + (up ? -104 : 34)}px`);
    }
    toggle(this.root, 'aiming', t.kind !== 'none');
  }

  private drawSky(): void {
    const b = this.battle, key = `${b.map.tide ? (b.flood ? 'high' : 'low') : ''}${b.wind ?? ''}`;
    if (key === this.keys.sky) return;
    this.keys.sky = key;
    this.sky.hidden = !key;
    this.sky.replaceChildren(...weatherTags({ ...(b.map.tide ? { tide: b.flood ? 'high' as const : 'low' as const } : {}), ...(b.wind ? { wind: b.wind } : {}) }).map((w) => h('span', { class: w.cls, title: w.long }, w.short)));
  }
  /** A new region explains its one trick the first time, and stays quiet afterwards. */
  private showLand(): void {
    const { app } = this, biome = this.battle.map.biome, d = LAND_TEXT[biome], id = `land_${biome}`;
    if (!d || app.profile.tips.includes(id)) return;
    app.patch({ tips: [...app.profile.tips, id] });
    this.hold(() => app.dialog({
      title: d.name, cls: 'meet', onClose: () => this.release(),
      body: [h('div.meetrow', null, app.art.picture(d.art, 104), h('div', null, h('p', null, d.text), h('p.tip', null, d.tip)))],
      buttons: [{ label: 'Đã rõ', kind: 'cta' }],
    }));
  }

  private bossHud(): void {
    const b = this.battle, f = b.boss && b.foe(b.boss.foeId);
    if (this.bossBox.hidden === !!f) this.bossBox.hidden = !f;
    if (!f || !b.boss) return;
    const c = b.boss.casts[0];
    setText(this.bossName, foeName(b.boss.type));
    setText(this.bossNote, c ? c.phase.label : `${num(Math.ceil(f.hp))} máu, giáp ${Math.round(b.armorOf(f) * 100)}%`);
    toggle(this.bossBox, 'casting', !!c);
    setVar(this.bossBar, '--p', (f.hp / f.maxHp).toFixed(3));
  }

  private drawCards(): void {
    const b = this.battle, picked = this.tool.kind === 'place' ? this.tool.unit : '';
    const state = b.squad.map((u) => { const i = b.buyIssue(u); return `${u}:${i ?? 'ok'}:${b.towers.filter((t) => t.unit === u).length}`; });
    const key = `${state.join()}|${picked}`;
    if (key === this.keys.cards) return;
    this.keys.cards = key;
    const had = (document.activeElement as HTMLElement | null)?.dataset.unit;
    this.cards.replaceChildren(...b.squad.map((u, i) => {
      const d = UNITS[u], issue = b.buyIssue(u), n = b.towers.filter((t) => t.unit === u).length;
      const why = issue === 'cash' ? 'Thiếu xu' : issue === 'copies' || issue === 'cap' ? 'Đủ số' : '';
      return h('button.card', {
        class: `${d.rarity} ${issue ? 'off' : ''} ${issue === 'cash' ? 'poor' : ''} ${picked === u ? 'on' : ''}`, 'data-unit': u, 'data-quiet': '1', 'aria-pressed': String(picked === u),
        'aria-label': `${d.name}, ${costTo(u, 0)} Xu Cát, ${d.role}${why ? `, ${why}` : ''}`, title: `${d.name}: ${d.role}`,
        onclick: () => { if (!this.cards.dataset.dragged) this.pick(u); },
      }, this.app.art.portrait(`${u}_base`, 76, { skin: this.app.profile.worn[u] ?? null }), h('span.key', null, String(i + 1)), h('span.name', null, d.name.replace('Cua ', '')), h('span.cost', null, icon('sand_coin'), String(costTo(u, 0))), why ? h('span.why', null, why) : h('span.count', null, `${n}/${d.maxCopies}`));
    }), ...b.config.grants.filter((g) => !b.squad.includes(g.unit)).map((g) => h('div.card.off.soon', null, this.app.art.portrait(`${g.unit}_base`, 76), h('span.name', null, UNITS[g.unit].name.replace('Cua ', '')), h('span.why', null, icon('lock'), `Đợt ${g.wave + 1}`))));
    if (had) this.cards.querySelector<HTMLElement>(`[data-unit="${had}"]`)?.focus({ preventScroll: true });
  }

  private drawPanel(): void {
    const b = this.battle, t = this.selected ? b.tower(this.selected) : undefined;
    if (!t && this.selected) this.selected = 0;
    if (this.panel.hidden === !!t) { this.panel.hidden = !t; this.cards.hidden = !!t; this.waves.hidden = !!t; toggle(this.root, 'inspecting', !!t); }
    if (!t) { this.keys.panel = ''; return; }
    const next = t.level + 1, price = b.priceOf(t), rich = b.cash >= price, full = costTo(t.unit, next);
    const key = [t.id, t.level, t.branch, t.target, rich, price, this.previewBranch, Math.round(t.damage / 50), t.kills, t.earned, t.fed, t.echoes.map((e) => `${e.model}${e.level}${e.branch}`).join('+')].join();
    if (key === this.keys.panel) return;
    const sameTower = this.keys.panel.startsWith(`${t.id},${t.level},`), top = this.panel.scrollTop, focus = (document.activeElement as HTMLElement | null)?.dataset.f;
    this.keys.panel = key;
    const u = UNITS[t.unit], s = b.statsOf(t), form = formOf(t.unit, t.branch), skin = this.app.profile.worn[t.unit] ?? null;
    const stats = (x: typeof s, was?: typeof s) => {
      const old = was ? headline(t.unit, was) : [];
      return h('dl.stats', null, headline(t.unit, x).map((r) => { const b4 = old.find((o) => o.label === r.label)?.value; return h('div', null, h('dt', null, r.label), h('dd', null, b4 && b4 !== r.value ? `${b4.replace('/giây', '')} → ${r.value.replace('/giây', '')}` : r.value)); }));
    };
    const cost = () => h('span.price', null, icon('sand_coin'), price < full ? h('s', null, num(full)) : null, num(price));
    let buy: HTMLElement;
    if (next > 5) buy = h('p.max', null, icon('star'), 'Đã cấp tối đa');
    else if (next > b.config.maxLevel) buy = h('p.max', null, icon('lock'), b.config.mode === 'challenge' ? 'Thử thách này dừng ở cấp 2' : LEVEL_UNLOCK[next] ? lockText(next) : 'Cấp này chưa mở');
    else if (next === 3) {
      buy = h('div.branches', null, (['a', 'b'] as const).map((br) => {
        const info = u.branches[br], x = statsOf(t.unit, 3, br, t.star), all = [3, 4, 5].reduce((n, l) => n + costTo(t.unit, l), 0);
        return h('div.branch', { class: br, 'data-branch': br, onpointerenter: () => { this.previewBranch = br; }, onpointerleave: () => { this.previewBranch = null; }, onfocusin: () => { this.previewBranch = br; } },
          this.app.art.portrait(`${t.unit}_${br}`, 70, { skin }),
          h('div.who', null, h('b', null, icon(`branch_${br}`), info.name), h('small', null, info.role)),
          h('p', null, effectTags(x).slice(1).join(' · ') || 'Một mục tiêu'),
          h('p.fine', null, `${headline(t.unit, x).filter((r) => r.label !== 'Tầm').slice(0, 2).map((r) => `${r.label}: ${r.value}`).join(', ')}. Tới cấp 5: ${num(all)}`),
          h('button.cta', { disabled: !rich, 'data-f': br, 'data-quiet': '1', onclick: () => this.buyUpgrade(t, br) }, rich ? `Lột xác ${br.toUpperCase()}` : 'Thiếu xu', cost()));
      }));
    } else {
      buy = h('div.up', null, stats(statsOf(t.unit, next, t.branch, t.star), s),
        h('button.cta', { disabled: !rich, 'data-f': 'up', 'data-quiet': '1', onclick: () => this.buyUpgrade(t, t.branch ?? undefined) }, rich ? `Nâng cấp ${next}` : `Cấp ${next}: thiếu xu`, cost()));
    }
    const fork = next === 3 && b.config.maxLevel >= 3;
    this.panel.replaceChildren(
      h('div.head', null, this.app.art.portrait(form, 54, { skin }), h('div', null, h('b', null, formName(t.unit, t.branch)), h('small', null, `Cấp ${t.level}${t.star > 1 ? ` · ${t.star}★` : ''} · ${s.echo ? (t.echoes.length ? `Chép ${t.echoes.map((e) => formName(e.unit, e.branch)).join(', ')}` : 'Chưa có cua để chép') : t.branch ? u.branches[t.branch].role : u.role}`)), h('button.sq', { 'aria-label': 'Đóng', 'data-back': '1', onclick: () => this.select(0) }, icon('close'))),
      next > 5 || next > b.config.maxLevel ? stats(s) : '',
      buy,
      this.copyPicker(t) ?? '',
      fork ? '' : h('p.tags', null, effectTags(s).join(' · ')),
      picksTargets(s) ? h('div.seg', { role: 'group', 'aria-label': 'Ưu tiên mục tiêu' }, TARGET_MODES.map((m) => h('button', { 'aria-pressed': String(t.target === m), title: TARGET_TEXT[m].hint, 'data-f': m, onclick: () => { b.setTarget(t.id, m); this.app.patch({ presets: { ...this.app.profile.presets, [t.unit]: m } }); } }, TARGET_TEXT[m].name))) : '',
      h('div.foot', null, h('small', null, s.income ? `Đã kiếm ${num(t.earned)} xu` : isSupport(t.unit) ? `Đang giúp ${this.auraNow(t)?.helped.length ?? 0} cua, tự gây ${num(t.damage)}` : t.fed ? `Đã nuốt ${t.fed}, đang +${Math.round(t.fed * DEVOUR.bonus * 100)}%. Đã gây ${num(t.damage)}` : `Đã gây ${num(t.damage)}, hạ ${t.kills}`), h('button.btn.sell', { 'data-f': 'sell', 'data-quiet': '1', title: `Hoàn ${Math.round((b.refundOf(t) / Math.max(1, t.spent)) * 100)}% tổng đã chi`, onclick: () => this.sell(t) }, icon('sell'), `Bán +${num(b.refundOf(t))}`)));
    if (sameTower) this.panel.scrollTop = top;
    if (focus) this.panel.querySelector<HTMLElement>(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
  }

  private drawWaves(): void {
    const b = this.battle, key = String(b.nextWave);
    if (key === this.keys.waves) return;
    this.keys.waves = key;
    const rows = [0, 1].map((i) => { const w = b.config.waves[b.nextWave + i]; return w ? { n: b.nextWave + i + 1, foes: waveFoes(w), income: w.income, mods: w.mods, sky: weatherTags(w) } : null; });
    this.waves.replaceChildren(...rows.flatMap((r, i) => (r ? [h('div.waverow', { class: i ? 'then' : '' }, h('b', null, i ? `Sau: ${r.n}` : `Đợt ${r.n}`, r.sky.map((s) => h('em', { class: s.cls, title: s.long }, s.short))), h('span.foes', null, r.foes.map((f) => h('span.foe', { class: isBossId(f.foe) ? 'boss' : '', title: `${foeName(f.foe)} ×${f.count}` }, this.app.art.picture(`${f.foe}_idle`, 42, { alt: foeName(f.foe) }), String(f.count)))), r.mods.length ? h('span.twists', null, r.mods.map((m) => h('em', { title: MODS[m].text }, MODS[m].name))) : null)] : i === 0 ? [h('div.waverow', null, h('b', null, 'Đợt cuối rồi'))] : [])));
  }
  private showWaves(): void {
    const b = this.battle, rows = [0, 1].map((i) => b.config.waves[b.nextWave + i]).filter((w) => !!w);
    if (!rows.length || !this.live) return;
    this.hold(() => this.app.dialog({
      title: 'Hai đợt tới', cls: 'wavesheet',
      body: rows.map((w, i) => h('section', null, h('h3', null, `Đợt ${b.nextWave + i + 1}`, h('small', null, `Sạch đợt: +${w.income} Xu Cát`)), ...weatherTags(w).map((s) => h('p.twist', { class: s.cls }, `${s.long}.`)), ...w.mods.map((m) => h('p.twist', null, h('b', null, MODS[m].name), ` ${MODS[m].text}.`)), h('ul', null, waveFoes(w).map((f) => { const d = isBossId(f.foe) ? BOSSES[f.foe] : ENEMIES[f.foe]; return h('li', null, this.app.art.picture(`${f.foe}_idle`, 52), h('div', null, h('b', null, `${d.name} ×${f.count}`), h('small', null, `${d.intro} ${d.counter}`))); })))),
      buttons: [{ label: 'Đã rõ', kind: 'cta' }], onClose: () => this.release(),
    }));
  }

  private drawActions(): void {
    const b = this.battle, hn = b.horn, waits = hn.cooldown > 0;
    const can = hn.open && hn.uses > 0 && !waits;
    if (this.horn.hidden !== !(b.config.horn || b.config.unlocks.length || hn.open)) this.horn.hidden = !this.horn.hidden;
    toggle(this.horn, 'ready', can && b.foes.length > 0); toggle(this.horn, 'on', this.tool.kind === 'horn');
    setText(this.hornText, !hn.open ? 'Khóa' : hn.uses <= 0 ? 'Hết lượt' : waits ? `${Math.ceil(hn.cooldown)} giây` : 'Còi Sóng');
    setText(this.hornCount, hn.open ? `${hn.uses}` : '');
    setVar(this.horn, '--p', (hn.open ? 1 - hn.cooldown / HORN.cooldown : 0).toFixed(2));
    this.horn.setAttribute('aria-label', `Còi Sóng, còn ${hn.uses} lượt${waits ? `, hồi sau ${Math.ceil(hn.cooldown)} giây` : ''}`);
    const issue = b.callIssue(), bonus = b.earlyBonus();
    this.start.disabled = !!issue;
    setText(this.startText, b.nextWave === 0 ? 'Bắt đầu' : issue === 'no_wave' ? 'Đợt cuối' : b.phase === 'build' ? `Gọi đợt ${b.nextWave + 1}` : 'Gọi sớm');
    setText(this.startNote, issue === 'no_wave' ? 'Giữ tổ!' : issue === 'spawning' ? 'Đang ra quân' : issue === 'two_waves' ? 'Đủ 2 đợt' : issue === 'tide' ? 'Đợi nước đổi' : bonus ? `+${bonus} Xu Cát` : b.nextWave === 0 && !matchMedia('(pointer: coarse)').matches ? 'Phím Space' : '');
  }

  // ---- First-battle coaching --------------------------------------------------------------------

  private drawCoach(): void {
    const b = this.battle;
    const hide = () => { if (!this.coach.hidden) { this.coach.hidden = true; this.keys.coach = -1; this.root.dataset.coach = ''; } };
    if (!b.config.tutorial || this.coachStep > 4) { hide(); return; }
    const placed = b.stats.placed > 0, art = b.squad.includes('crab_artillery');
    if (this.selected) this.coachSeen = true;
    const done = [placed, this.coachSeen || b.nextWave > 0, b.nextWave > 0, b.stats.upgraded > 0, b.towers.some((t) => t.unit === 'crab_artillery')];
    while (this.coachStep < 5 && done[this.coachStep]) this.coachStep++;
    const step = this.coachStep, waiting = step === 4 && !art, key = step + (this.tool.kind === 'place' ? 10 : 0);
    if (step > 4 || waiting || (step === 3 && b.cash < costTo('crab_brawler', 1))) { hide(); return; }
    if (key === this.keys.coach) return;
    this.keys.coach = key;
    const text = [
      this.tool.kind === 'place' ? 'Đặt sát khúc cua, chỗ vòng sáng phủ được nhiều đường nhất. Xanh là đặt được.' : 'Chọn Cua Lính, rồi đặt nó cạnh đường.',
      'Chạm vào cua để xem vòng tầm đánh. Địch đi qua đoạn đường sáng là bị kẹp.',
      'Bấm Bắt đầu để gọi đợt 1. Giữa các đợt cứ thong thả.',
      'Đủ tiền rồi: chạm vào cua và nâng lên cấp 1.',
      'Cua Pháo vừa vào đội. Nó bắn xa và nổ cả cụm, đặt thử một con.',
    ][step]!;
    this.coach.replaceChildren(h('b', null, `${step + 1}/5`), h('p', null, text),
      step === 1 ? h('button.btn', { onclick: () => { this.coachSeen = true; } }, 'Đã hiểu') : '',
      h('button.btn.skip', { 'data-back': '1', onclick: () => { this.coachStep = 9; this.app.log.add('skip_tutorial', { step }); } }, 'Bỏ qua'));
    this.root.dataset.coach = String(step);
    this.coach.hidden = false;
  }
}
