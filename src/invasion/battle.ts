import { h, setText, setVar, toggle } from '../ui/dom';
import { icon } from '../ui/icons';
import type { SiegeApp } from './app';
import { artOf, faceOf } from './art';
import { Player, matchOf, type Replay } from './bot';
import type { Config } from './config';
import { COMBOS, CRABS, GATES, HZ, ROLE_NAME, SKILLS, SKILL_IDS, XP, isMythic, xpFor, type CrabId, type SkillId } from './data';
import { advice, type Payout } from './profile';
import { SiegeView, type Picked } from './render';
import { Match, type Command, type MatchEvent, type MatchResult } from './sim';
import { regionOf, stageById } from './stages';
import { RANK, SKY, STAR_NAME, clock, dec, num, voiceOf, whyLong, whyShort } from './text';

export interface Setup { stage: number; deck: readonly CrabId[]; levels: Partial<Record<CrabId, number>>; config: Config; /** No reward, and a banner that says so. */ sandbox: boolean; replay?: Replay }
export const SPEEDS = [0.5, 1, 2, 5, 10] as const;
/** Key letters only help where there is a keyboard. */
const KEYS = matchMedia('(pointer: fine)').matches;
const HOLD = 380;
const TAPE = 'SANDBOX: trận này không có kinh nghiệm';

/** Tutorial lines. Each waits for its own thing to happen, never for a button. */
const LESSONS: { text: string; done: (m: Match) => boolean; when?: (m: Match) => boolean }[] = [
  { text: 'Bấm thẻ Cua Ẩn Sĩ để gọi một con. Nó trâu, nên cho đi đầu.', done: (m) => m.tally.Hermit.sent > 0 || m.crabs.length > 1 },
  { text: 'Mỗi lần bấm ra đúng một con. Gọi thêm Cua Đỏ đánh cùng.', done: (m) => m.crabs.length > 1 || m.tick > 15 * HZ },
  { text: 'Vàng tự về mỗi giây. Nâng Kinh tế một lần, 40 giây là hoàn vốn.', done: (m) => m.eco > 1 || m.zone > 0 },
  { text: 'Phá Nhà làng để chiếm chốt. Cua gọi sau đó sẽ ra ngay tại cờ mới.', done: (m) => m.zone > 0 },
  { text: 'Đàn đang giáp chiến. Bấm Cuồng Nộ cho đánh nhanh, Bong Bóng khi sắp dính đòn đau.', when: (m) => m.active().filter((c) => c.target).length > 2, done: (m) => m.skills.shield.ready > 0 || m.skills.frenzy.ready > 0 },
];

/** One match on screen: the loop, the head-up display, and everything a player can press. */
export class Battle {
  match!: Match;
  view: SiegeView;
  speed = 1;
  paused = false;
  readonly root: HTMLElement;
  private player: Player | null = null;
  private picked: Picked | null = null;
  private owed = 0;
  private last = 0;
  private alive = true;
  private lesson = -1;
  private bannerOff = 0;
  private hintOff = 0;

  private endTimer = 0;
  private held = false;
  private holdTimer = 0;
  private tipFor: { kind: 'card'; i: number } | { kind: 'eco' } | null = null;
  private tipKey = '';
  private readonly ui: ReturnType<Battle['build']>;
  private readonly watch: ResizeObserver;
  private readonly off = new AbortController();

  constructor(private readonly app: SiegeApp, private setup: Setup) {
    this.match = this.fresh();
    this.ui = this.build(); this.root = this.ui.root;
    this.view = new SiegeView(this.ui.canvas, app.art, this.match);
    this.watch = new ResizeObserver(() => this.fit());
  }
  /** Once it is part of the page and its pictures are in memory. */
  start(): void {
    this.bind(); this.fit(); this.watch.observe(this.root); this.watch.observe(this.ui.dock);
    this.begin(this.match);
    requestAnimationFrame((t) => { this.last = t; this.frame(t); });
  }
  destroy(): void { this.alive = false; clearTimeout(this.endTimer); this.watch.disconnect(); this.off.abort(); this.app.closeSheet(); this.app.audio.music(null); }

  // ---- A match ------------------------------------------------------------------------------------

  private fresh(): Match {
    const s = this.setup;
    if (s.replay) { const m = matchOf(s.replay); m.cheated = true; this.player = new Player(m, s.replay); return m; }
    const seed = (Math.random() * 0x7fffffff) | 0, m = new Match({ matchId: `${Date.now().toString(36)}-${seed.toString(36)}`, stage: s.stage, deck: s.deck, levels: s.levels, seed, config: s.config });
    m.cheated = s.sandbox; this.player = null;
    return m;
  }
  private begin(m: Match): void {
    clearTimeout(this.endTimer);
    this.match = m; this.view.setMatch(m); this.app.closeSheet();
    this.picked = null; this.owed = 0; this.paused = false; this.tipFor = null; this.held = false;
    const p = this.app.store.get();
    this.lesson = p.taught || this.setup.sandbox || this.setup.replay ? -1 : 0;
    this.view.look(this.view.tight && p.settings.follow ? 'follow' : 'all');
    this.app.log.add('battle_start', { stage: m.stage.id, deck: m.deck, levels: m.levels, ...(this.setup.sandbox ? { sandbox: true } : {}) });
    this.app.audio.music(regionOf(m.stage).music); this.app.audio.ambience(regionOf(m.stage).music);
    this.dress();
  }
  /** Again with what the player has now: levels and squad may have changed since. */
  restart(): void {
    if (!this.match.over && this.match.tick) this.app.log.add('retry', { at: Math.round(this.match.seconds), gate: this.match.gate });
    if (!this.setup.replay) {
      const next = this.app.setupFor(this.setup.stage);
      if (next.deck.some((c) => !this.setup.deck.includes(c)) || this.app.deckIssues(next.deck).length) { this.app.play(this.setup.stage); return; }
      this.setup = next;
    }
    this.begin(this.fresh());
  }

  do(c: Command): boolean {
    const m = this.match;
    if (this.setup.replay) { this.hint('Đang xem lại, không điều khiển được', true); return false; }
    if (this.paused) { this.hint('Đang tạm dừng'); return false; }
    const v = m.act(c);
    if (!v.ok) { this.app.audio.cue('ui_error'); this.hint(v.reasons.map((r) => whyLong(r, m, c.type === 'deploy' ? c.deckIndex : 0)).join('. '), true); return false; }
    const at = Math.round(m.seconds * 10) / 10;
    if (c.type === 'deploy') this.app.log.add('place', { at, crab: m.deck[c.deckIndex], gold: m.gold }); else if (c.type === 'economyUp') this.app.log.add('economy', { at, level: m.eco }); else this.app.log.add('skill', { at, id: c.id });
    this.take();
    return true;
  }
  /** The Lab touched this match: from here on it says so and pays nothing. */
  markSandbox(): void { this.setup = { ...this.setup, sandbox: true }; this.ui.tape.hidden = false; this.ui.tape.textContent = TAPE; }
  /** One tick at a time, for the Lab. */
  stepTicks(n: number): void { for (let i = 0; i < n && !this.match.over; i++) { this.player?.step(); this.match.step(); } this.take(); }

  private frame(t: number): void {
    if (!this.alive) return;
    const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)), m = this.match, going = !this.paused && !this.app.sheetOpen;
    this.last = t;
    // A replay carries its own first command, so it starts by itself.
    if (going && this.player && m.phase === 'preview') this.player.step();
    if (going && m.phase === 'running') {
      this.owed += dt * this.speed * HZ;
      while (this.owed >= 1) { this.owed--; this.player?.step(); m.step(); if (m.over) { this.owed = 0; break; } }
    }
    this.take();
    const s = this.app.store.get().settings;
    this.view.calm = s.reducedMotion; this.view.effects = s.effects; this.view.speed = this.speed;
    this.view.draw(m.phase === 'running' ? Math.min(1, this.owed) : 1, going || m.over ? dt * (m.over ? 1 : this.speed) : 0, this.picked, dt);
    this.refresh(t);
    this.app.onFrame?.(dt);
    requestAnimationFrame((n) => this.frame(n));
  }

  /** Turns what happened into sound, words and pictures. */
  private take(): void {
    const events = this.match.drain();
    if (!events.length) return;
    this.view.take(events);
    for (const e of events) this.hear(e);
  }
  private hear(e: MatchEvent): void {
    const m = this.match, a = this.app.audio;
    switch (e.type) {
      case 'spawn': a.cue(isMythic(e.crab.kind) ? 'summon_reveal_mythic' : 'place', e.crab.x); if (isMythic(e.crab.kind)) this.banner(`${CRABS[e.crab.kind].name} ra trận!`, 'good'); break;
      case 'economy': a.cue('coin'); this.banner(`Kinh tế cấp ${e.level}: ${m.rate} vàng mỗi giây, ví ${num(m.wallet)}`, 'good'); break;
      case 'skill': a.cue(e.id === 'shield' ? 'shield_up' : 'horn'); break;
      case 'swing': if (e.crab.kind !== 'Bomb') a.cue(voiceOf(e.crab.kind), e.crab.x); break;
      case 'heal': if (e.from.kind === 'Medic') a.cue('atk_coral', e.crab.x); break;
      case 'boom': if (e.by !== 'galaxy') a.cue('hit_mine', e.x); else a.cue('cast_hole', e.x); break;
      case 'shot':
        if (e.shot.kind === 'slam') { a.cue('boss_warning'); this.banner('Trùm sắp đập đất!', 'danger'); } else if (e.shot.kind === 'net') { a.cue('boss_warning'); this.banner('Coi chừng lưới!', 'danger'); } else if (e.shot.kind === 'shell') a.cue('atk_artillery', e.shot.x0); else if (e.shot.kind === 'snipe') a.cue('land_warn', e.shot.x0);
        break;
      case 'weather': if (e.on) { a.cue(e.id === 'tide' || e.id === 'current' ? 'land_tide' : e.id === 'wind' || e.id === 'fog' ? 'land_wind' : 'land_warn'); } break;
      case 'call': this.banner(e.foe.kind === 'cart' ? 'Xe tiếp viện tới, bắn trước khi nó đến nơi!' : `${e.foe.def.name} gọi viện quân!`, 'danger'); a.cue('horn'); break;
      case 'ward': a.cue(e.kind === 'broken' ? 'star' : 'shield_up'); break;
      case 'phase': a.cue('boss_phase'); this.banner(e.phase === 2 ? 'Pha 2: trùm dựng khiên luân phiên' : 'Pha cuối: pháo đôi và viện quân!', 'danger'); break;
      case 'foe_down': a.cue(e.foe.kind === 'king' ? 'boss_death' : 'foe_death', e.foe.x); break;
      case 'crab_down': if (this.picked?.kind === 'crab' && this.picked.id === e.crab.id && e.how !== 'egg') this.picked = null; break;
      case 'exposed': this.banner(`${this.kingName()} đã ngã, lâu đài hết miễn nhiễm!`, 'good'); break;
      case 'captured': {
        const g = GATES[m.field.zones[e.zone]!.gate];
        a.cue('wave_clear'); this.banner(`Chiếm ${g.name}! ${g.reward}${e.lost >= 1 ? `, tràn ví mất ${num(e.lost)}` : ''}`, 'good');
        this.app.log.add('captured', { gate: g.name, at: Math.round(m.seconds), lost: Math.round(e.lost) });
        if (m.gate === 'K') a.music('boss');
        break;
      }
      case 'end': this.finish(); break;
      default:
    }
  }
  private kingName(): string { return this.match.stage.twists.boss ? this.match.stage.gimmick.replace('Trùm: ', '') : 'Vua Rái Cá'; }

  private finish(): void {
    const r = this.match.result(), pay = this.app.store.settle(r, this.match.config.catchUp);
    if (!this.setup.replay) this.app.keepReplay(this.match);
    this.app.log.add('result', { stage: r.stage, won: r.won, seconds: Math.round(r.seconds), gates: r.gates, where: r.where, stars: pay?.stars ?? 0, spent: r.spent, overflow: r.overflow, eco: r.eco, full: r.full, wounds: r.wounds, damage: Object.fromEntries(r.joined.map((c) => [c, Math.round(r.tally[c].damage)])), ...(r.cheated ? { sandbox: true } : {}) });
    if (this.lesson >= 0 && r.won) this.taught();
    this.app.audio.music(null); this.app.audio.cue(r.won ? 'victory' : 'defeat');
    this.picked = null;
    // A moment to see the castle fall before the sheet covers it.
    this.endTimer = window.setTimeout(() => { if (this.alive && this.match.matchId === r.matchId && this.match.over) this.showResult(r, pay); }, this.view.calm ? 200 : 1100);
  }

  // ---- Result --------------------------------------------------------------------------------------------

  private showResult(r: MatchResult, pay: Payout | null): void {
    const app = this.app, stage = stageById(r.stage), stars = pay?.stars ?? 0, next = r.won && r.stage < 20 ? stageById(r.stage + 1) : null, worth = (c: CrabId) => r.tally[c].damage + r.tally[c].healed + r.tally[c].absorbed;
    const most = Math.max(1, ...r.deck.map(worth)), hurt = Object.entries(r.wounds).sort((a, b) => b[1] - a[1])[0], best = [...r.deck].sort((a, b) => r.tally[b].damage - r.tally[a].damage)[0]!;
    const swap = h('div.swaps');
    for (const c of pay?.unlocked ?? []) {
      const deck = app.store.get().selectedDeck, out = this.partner(c, deck);
      swap.append(h('div.fresh', { class: RANK[CRABS[c].stars]! }, app.art.portrait(c, 64), h('div', null, h('b', null, `Mở được ${CRABS[c].name}`), h('small', null, CRABS[c].blurb)),
        out ? h('button.btn', { onclick: (e: Event) => { const b = e.currentTarget as HTMLButtonElement; if (app.setDeck(app.store.get().selectedDeck.map((o) => (o === out ? c : o)))) { b.disabled = true; b.textContent = 'Đã vào đội'; } } }, `Thử, thay ${CRABS[out].name}`) : null));
    }
    app.openSheet(h('section.sheet.result', { class: r.won ? 'win' : 'lose', 'aria-label': r.won ? 'Thắng' : 'Thua' },
      h('h2', null, r.won ? (pay?.crown ? 'Chinh phục cả 20 màn!' : 'Lâu đài sụp rồi!') : 'Hết giờ'),
      r.won && pay ? h('div.stars', { role: 'img', 'aria-label': `${stars} sao` }, [1, 2, 3].map((i) => h('span', { class: `s${i}` }, icon(stars >= i ? 'star' : 'star_empty')))) : null,
      r.won ? null : h('p.advice', null, advice(r)),
      r.cheated ? h('p.fine', null, this.setup.replay ? 'Đây là trận xem lại.' : 'Trận Sandbox: không có kinh nghiệm.') : null,
      h('ul.facts', null, h('li', null, h('b', null, clock(r.seconds)), pay?.record ? 'kỷ lục mới' : 'thời gian'), h('li', null, h('b', null, `${r.gates + (r.won ? 1 : 0)}/${stage.gates.length}`), 'chốt'), h('li', null, h('b', null, num(r.spent)), 'vàng tiêu'), h('li', null, h('b', null, num(r.overflow)), 'vàng tràn ví')),
      pay?.noMythic ? h('p.tip', null, icon('trophy'), ' Huy hiệu: thắng không cần Thần thoại') : null,
      swap.childElementCount ? swap : null,
      pay?.gains.length ? h('ul.xp', { 'aria-label': 'Kinh nghiệm' }, pay.gains.map((g) => {
        const up = g.after.level > g.before.level, need = xpFor(g.after.level), top = g.after.level >= XP.max;
        return h('li', null, app.art.portrait(g.crab, 44), h('b', null, CRABS[g.crab].name, h('em', null, up ? `Cấp ${g.before.level} → ${g.after.level}` : `Cấp ${g.after.level}, +${g.xp}`)),
          h('div.bar', { title: top ? 'Cấp cao nhất' : `${g.after.xp}/${need} kinh nghiệm`, style: { '--p': String(top ? 1 : g.after.xp / need), '--from': String(up || top ? 0 : g.before.xp / Math.max(1, g.after.xp)) } }, h('i')), g.caughtUp ? h('small', null, 'bắt kịp ×1,5') : null);
      })) : null,
      h('details', null, h('summary', null, 'Ai làm được gì'),
        h('ul.damage', null, r.deck.map((c) => { const t = r.tally[c]; return h('li', { title: `${num(t.damage)} sát thương, hồi ${num(t.healed)}, đỡ ${num(t.absorbed)}, chịu ${num(t.taken)}` }, h('span', null, `${CRABS[c].name} ×${t.sent}`), h('i', { style: { '--p': String(worth(c) / most) } }), h('b', null, num(worth(c)))); })),
        h('p.fine', null, `Đánh đau nhất: ${CRABS[best].name}.${hurt ? ` Đàn mất máu nhiều nhất vì ${this.woundName(hurt[0])} (${num(hurt[1])}).` : ''}`)),
      app.store.saved ? null : h('p.fine', null, app.store.follower ? 'Trò chơi đang mở ở cửa sổ khác nên kết quả này không được lưu.' : 'Chưa lưu được, kinh nghiệm chỉ giữ tới khi đóng trang.'),
      h('div.actions', null,
        next && !r.cheated ? h('button.cta', { onclick: () => app.play(next.id) }, `Màn ${next.id}: ${next.name}`) : h('button.cta', { onclick: () => this.restart() }, r.won ? 'Đánh lại' : 'Thử lại'),
        next && !r.cheated ? h('button.btn', { onclick: () => this.restart() }, 'Đánh lại') : null,
        this.setup.replay ? null : h('button.btn', { onclick: () => app.watch() }, 'Xem lại'),
        h('button.btn', { onclick: () => app.lobby('squad') }, 'Đổi đội'), h('button.btn', { onclick: () => app.lobby('map') }, 'Bản đồ'))));
  }
  private woundName(k: string): string { return { slam: 'cú đập đất', king: 'trùm', guard: 'cận vệ', soldier: 'lính giáo', archer: 'tháp nỏ', cannon: 'đại bác', sniper: 'tháp bắn tỉa', mage: 'tháp phép', guardian: 'Người Giữ Cầu', captain: 'Đội Trưởng' }[k] ?? k; }
  /** Whom a new crab could stand in for: same job first, and the squad has to stay legal. */
  private partner(c: CrabId, deck: readonly CrabId[]): CrabId | null {
    const ok = (o: CrabId) => !this.app.deckIssues(deck.map((x) => (x === o ? c : x))).length;
    return deck.filter((o) => o !== c && ok(o)).sort((a, b) => Number(CRABS[b].role === CRABS[c].role) - Number(CRABS[a].role === CRABS[c].role) || Math.abs(CRABS[a].cost - CRABS[c].cost) - Math.abs(CRABS[b].cost - CRABS[c].cost))[0] ?? null;
  }

  // ---- Screen -------------------------------------------------------------------------------------------------

  private build() {
    const app = this.app, canvas = h('canvas.arena', { tabindex: '0', role: 'application', 'aria-label': 'Chiến trường. Phím 1 tới 6 gọi cua, Q và E dùng kỹ năng, R nâng kinh tế, Space tạm dừng, F theo dõi đàn.' });
    const time = h('b'), clockBox = h('div.stat.clock', { title: 'Thời gian còn lại' }, time), gates = h('ol.wavebox.zones', { 'aria-label': 'Các chốt phải chiếm' }), sky = h('div.weather', { 'aria-live': 'off' });
    const speeds = SPEEDS.map((s) => h('button', { 'aria-pressed': 'false', 'aria-label': `Tốc độ ${String(s)}`, onclick: () => this.setSpeed(s) }, `${dec(s)}×`)), speed = h('button.sq.cycle', { 'aria-label': 'Đổi tốc độ', onclick: () => this.setSpeed(SPEEDS[(SPEEDS.indexOf(this.speed as 1) + 1) % SPEEDS.length]!) });
    const follow = h('button.sq.follow', { 'aria-label': 'Theo dõi đàn cua', title: 'Theo đàn hoặc xem cả sân (F)', onclick: () => this.toggleFollow() }, icon('target')), pause = h('button.sq', { 'aria-label': 'Tạm dừng', title: 'Tạm dừng (Space)', onclick: () => this.togglePause() }, icon('pause'));
    const top = h('div.top', null, clockBox, gates, h('div.spacer'), h('div.seg.speeds', { role: 'group', 'aria-label': 'Tốc độ' }, speeds), speed, follow, pause);
    const foeName = h('b'), foeHp = h('span'), foeFill = h('div.bar', null, h('i')), bossbar = h('div.bossbar', null, icon('target'), h('div', null, h('div.line', null, foeName, foeHp), foeFill));
    const gold = h('b', { 'data-gold': '' }), wallet = h('small'), rate = h('em'), purse = h('div.purse', null, icon('sand_coin'), h('div', null, h('div', null, gold, wallet), rate));
    const ecoText = h('span'), ecoPrice = h('b.price'), eco = h('button.btn.eco', { 'data-act': 'economy', onclick: () => { if (!this.swallow()) this.do({ type: 'economyUp' }); } }, ecoText, ecoPrice);
    const cards = h('div.cards'), pop = h('b'), count = h('b'), popBox = h('span.meter', { title: 'Điểm quân đang dùng' }, h('i.pip'), pop, h('small', null, 'điểm')), countBox = h('span.meter', { title: 'Số cua đang sống' }, icon('crab'), count, h('small', null, 'cua'));
    const skills = Object.fromEntries(SKILL_IDS.map((id) => { const wait = h('i'), b = h('button.horn.skill', { 'data-skill': id, title: SKILLS[id].blurb, 'aria-label': `${SKILLS[id].name}. ${SKILLS[id].blurb}`, onclick: () => this.do({ type: 'skill', id }) }, icon(id === 'shield' ? 'shield' : 'shell_horn'), h('b', null, SKILLS[id].name), wait); return [id, { b, wait }]; })) as Record<SkillId, { b: HTMLButtonElement; wait: HTMLElement }>;
    const dock = h('div.hud', null, h('div.bank', null, purse, eco), cards, h('div.powers', null, h('div.meters', null, popBox, countBox), h('div.pair', null, skills.shield.b, skills.frenzy.b)));
    const banner = h('div.banner', { role: 'status' }), hint = h('div.hint', { role: 'status' }), coachText = h('p'), coach = h('div.coach', { hidden: true }, coachText, h('button.btn.skip', { onclick: () => { app.log.add('skip_tutorial', { step: this.lesson }); this.taught(); } }, 'Bỏ qua'));
    const intro = h('div.brief', { hidden: true }), tip = h('div.cardtip', { hidden: true, role: 'tooltip' }), about = h('div.aboutfoe', { hidden: true });
    const halt = h('div.halt', { hidden: true, role: 'group', 'aria-label': 'Đang tạm dừng' }, h('b', null, 'Đang tạm dừng'), h('div.row', null, h('button.cta', { onclick: () => this.togglePause() }, icon('play'), 'Tiếp tục'), h('button.btn', { onclick: () => this.restart() }, 'Chơi lại'), h('button.btn', { onclick: () => app.openSettings() }, 'Cài đặt'), h('button.btn', { onclick: () => this.leave() }, 'Bỏ trận')), h('small', null, 'Bỏ trận giữa chừng thì không có kinh nghiệm.'));
    const tape = h('div.tape', { hidden: true });
    const root = h('div.battle.siege', null, canvas, top, sky, bossbar, banner, hint, coach, intro, about, halt, dock, tip, tape);
    return { root, canvas, top, time, clockBox, gates, sky, speeds, speed, follow, pause, bossbar, foeName, foeHp, foeFill, gold, wallet, rate, purse, eco, ecoText, ecoPrice, cards, pop, popBox, count, countBox, skills, dock, banner, hint, coach, coachText, intro, tip, about, halt, tape };
  }
  /** The parts that depend on the stage and the squad. */
  private dress(): void {
    const u = this.ui, m = this.match, app = this.app, s = m.stage;
    u.gates.replaceChildren(...s.gates.map((g) => h('li', null, h('span', null, GATES[g].name))));
    u.cards.replaceChildren(...m.deck.map((id, i) => {
      const d = CRABS[id], b = h('button.card', { 'data-crab': id, class: RANK[d.stars]!, onclick: () => { if (!this.swallow()) this.do({ type: 'deploy', deckIndex: i }); }, oncontextmenu: (e: Event) => e.preventDefault() }, app.art.portrait(id, 92), h('i.cool', { 'aria-hidden': 'true' }), h('span.key', { 'aria-hidden': 'true' }, String(i + 1)), h('span.pips', { 'aria-hidden': 'true' }, Array.from({ length: m.config.crabs[id].pop }, () => h('i'))), h('span.live'), h('span.name', null, d.name.startsWith('Cua ') ? [h('i', null, 'Cua '), d.name.slice(4)] : d.name), h('span.cost', null, icon('sand_coin'), h('span')), h('span.why'));
      this.holdable(b, { kind: 'card', i });
      return b;
    }));
    const key = m.key, face = key ? faceOf(key.kind, artOf(key.def, s)) : '';
    u.intro.replaceChildren(h('div', null, h('b', null, `Màn ${s.id}: ${s.name}`), h('p', null, s.script), h('p.tip', null, s.tip)), ...(face ? [app.art.picture(face, 76)] : []));
    const note = this.setup.replay ? 'Đang xem lại trận trước' : this.setup.sandbox ? TAPE : '';
    u.tape.hidden = !note; u.tape.textContent = note;
    this.tipKey = '';
    this.fit();
  }
  /** A long press shows what the card is and never plays it; the mouse shows it by resting there. */
  private holdable(b: HTMLElement, what: NonNullable<Battle['tipFor']>): void {
    const stop = () => clearTimeout(this.holdTimer), hide = () => { stop(); if (this.tipFor && JSON.stringify(this.tipFor) === JSON.stringify(what)) this.tipFor = null; };
    b.addEventListener('pointerdown', () => { stop(); this.held = false; this.holdTimer = window.setTimeout(() => { this.held = true; this.tipFor = what; }, HOLD); });
    b.addEventListener('pointerup', (e) => { stop(); if (e.pointerType !== 'mouse') window.setTimeout(hide, this.held ? 1800 : 0); });
    b.addEventListener('pointercancel', hide);
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { stop(); this.holdTimer = window.setTimeout(() => { this.tipFor = what; }, 260); } });
    b.addEventListener('pointerleave', hide);
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) this.tipFor = what; }); b.addEventListener('blur', hide);
  }
  private swallow(): boolean { const h = this.held; this.held = false; return h; }

  fit(): void {
    const { root, dock, top } = this.ui, W = root.clientWidth, H = root.clientHeight;
    if (!W || !H) return;
    root.style.setProperty('--dock-h', `${dock.offsetHeight}px`); root.style.setProperty('--dock-w', '0px'); root.style.setProperty('--top-h', `${top.offsetHeight}px`);
    this.view.resize(W, Math.max(80, H - dock.offsetHeight), top.offsetHeight);
  }

  banner(text: string, cls = ''): void { const b = this.ui.banner; b.className = `banner show ${cls}`; b.textContent = text; this.bannerOff = performance.now() + 2400; }
  hint(text: string, bad = false): void { const b = this.ui.hint; b.className = `hint show ${bad ? 'bad' : ''}`; b.textContent = text; this.hintOff = performance.now() + 1700; }
  private taught(): void { this.lesson = -1; this.app.store.update((p) => ({ ...p, taught: true })); }

  /** Cheap work for every frame: only what changed reaches the page. */
  private refresh(now: number): void {
    const u = this.ui, m = this.match;
    if (now > this.bannerOff) toggle(u.banner, 'show', false);
    if (now > this.hintOff) toggle(u.hint, 'show', false);
    setText(u.gold, num(m.gold)); setText(u.wallet, ` / ${num(m.wallet)}`); toggle(u.purse, 'full', m.gold >= m.wallet); setText(u.rate, m.gold >= m.wallet ? 'Ví đầy, tiêu bớt đi' : `+${m.rate} mỗi giây`);
    setText(u.time, clock(Math.ceil(m.left))); toggle(u.clockBox, 'low', m.left < 60);
    [...u.gates.children].forEach((li, i) => { const el = li as HTMLElement; toggle(el, 'done', i < m.zone || m.phase === 'won'); toggle(el, 'now', i === m.zone && m.phase !== 'won'); });
    const reward = GATES[m.gate].gold, spill = Math.max(0, m.gold + reward - m.wallet), told = m.over ? '' : reward && spill ? `Chiếm được sẽ tràn ví ${num(spill)}` : GATES[m.gate].reward;
    const now_ = u.gates.children[m.zone] as HTMLElement | undefined; if (now_ && now_.dataset.reward !== told) { now_.dataset.reward = told; now_.title = told; now_.querySelector('small')?.remove(); if (told) now_.append(h('small', null, told)); }
    if (now_) toggle(now_, 'spill', !!(reward && spill));
    u.speeds.forEach((b, i) => { const on = String(this.speed === SPEEDS[i]); if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on); });
    setText(u.speed, `${dec(this.speed)}×`); toggle(u.speed, 'on', this.speed > 1); toggle(u.follow, 'on', this.view.mode === 'follow');
    this.weather(); this.boss(); this.economy(); this.powers(); this.cards(); this.teach(); this.tip(); this.about();
    if (u.halt.hidden === this.paused) u.halt.hidden = !this.paused;
    const brief = m.phase === 'preview' && !this.paused && !this.setup.replay && this.lesson < 0; if (u.intro.hidden === brief) u.intro.hidden = !brief;
  }
  private weather(): void {
    const list = this.match.over ? [] : this.match.weather(), key = list.map((w) => `${w.id}${String(w.on)}`).join(), el = this.ui.sky;
    if (el.dataset.key !== key) { el.dataset.key = key; el.replaceChildren(...list.map((w) => h('span', { class: `${w.on ? 'on' : ''} ${SKY[w.id].good ? 'good' : 'bad'}` }, h('b'), h('i')))); }
    list.forEach((w, i) => { const s = el.children[i] as HTMLElement; setText(s.firstElementChild as HTMLElement, `${w.on ? SKY[w.id].on : SKY[w.id].wait} ${Math.ceil(w.left)}s`); setVar(s, '--p', (1 - w.left / w.of).toFixed(2)); });
  }
  private boss(): void {
    const u = this.ui, m = this.match, f = this.picked?.kind === 'foe' ? m.foes.find((o) => o.id === this.picked!.id) ?? m.main : m.main;
    u.bossbar.hidden = !f || m.over || m.phase === 'preview';
    if (!f) return;
    const sealed = m.immune(f), layers = f.layers > 0 && f.layersUntil > m.tick, ward = f.ward > 0 && f.wardUntil > m.tick;
    setText(u.foeName, f.def.name); setText(u.foeHp, sealed ? 'Miễn nhiễm khi trùm còn sống' : layers ? `Khiên còn ${f.layers} lớp` : ward ? `Khiên ${num(f.ward)}` : `${num(Math.max(1, f.hp))} / ${num(f.max)}`);
    setVar(u.foeFill, '--p', Math.max(0, f.hp / f.max).toFixed(3)); toggle(u.foeFill, 'sealed', sealed || layers || ward);
  }
  private economy(): void {
    const u = this.ui, m = this.match, price = m.ecoPrice, c = m.config.economy;
    toggle(u.eco, 'can', price !== null && m.gold >= price && m.phase === 'running');
    const label = price === null ? `Kinh tế ${m.eco}|cao nhất|` : `Kinh tế ${m.eco}|+${c.rate[m.eco]! - c.rate[m.eco - 1]!}/s, ví ${num(c.cap[m.eco]!)}|${price}`;
    if (u.eco.dataset.key !== label) { u.eco.dataset.key = label; const [a, b, p] = label.split('|'); u.ecoText.replaceChildren(a!, h('small', null, b!)); u.ecoPrice.replaceChildren(...(p ? [icon('sand_coin'), num(Number(p))] : [icon('check')])); }
  }
  private powers(): void {
    const u = this.ui, m = this.match, used = m.popUsed;
    setText(u.pop, `${used}/${m.config.pop}`); setText(u.count, `${m.crabs.length}/${m.config.count}`); toggle(u.popBox, 'full', used >= m.config.pop); toggle(u.countBox, 'full', m.crabs.length >= m.config.count);
    for (const id of SKILL_IDS) {
      const s = m.skills[id], { b, wait } = u.skills[id], left = Math.max(0, s.ready - m.tick), total = SKILLS[id].wait * HZ, on = m.on(id);
      toggle(b, 'ready', !left); toggle(b, 'on', on); setVar(b, '--p', (1 - left / total).toFixed(2)); setText(wait, on ? `${Math.ceil((s.until - m.tick) / HZ)}s` : left ? String(Math.ceil(left / HZ)) : KEYS ? SKILLS[id].key : '');
    }
    const danger = m.shots.some((s) => (s.kind === 'shell' || s.kind === 'slam') && m.active().filter((c) => Math.abs(c.d - s.d) <= s.r).length >= 3);
    toggle(u.skills.shield.b, 'nudge', danger && m.tick >= m.skills.shield.ready && !m.on('shield'));
  }
  private cards(): void {
    const m = this.match;
    m.deck.forEach((id, i) => {
      const el = this.ui.cards.children[i] as HTMLElement, v = m.canDeploy(i), n = m.config.crabs[id], alive = m.crabs.filter((c) => c.kind === id).length, left = Math.max(0, m.readyAt[i]! - m.tick), why = v.ok ? '' : whyShort(v.reasons, m, i);
      toggle(el, 'off', !v.ok); toggle(el, 'poor', v.reasons.includes('gold') || v.reasons.includes('wallet')); toggle(el, 'cooling', left > 0); toggle(el, 'can', v.ok);
      setVar(el, '--cool', (left / Math.max(1, n.cd * HZ)).toFixed(3));
      setText(el.querySelector('.live')!, `${alive}/${n.max}`); toggle(el.querySelector('.live')!, 'some', alive > 0); setText(el.querySelector('.why')!, why); setText(el.querySelector('.cost span')!, num(n.cost));
      const label = `${CRABS[id].name}, ${n.cost} vàng, ${n.pop} điểm quân. ${v.ok ? 'Bấm để gọi một con' : v.reasons.filter((r) => r !== 'gold' && r !== 'cd').map((r) => whyLong(r, m, i)).join('. ') || 'Chưa gọi được'}`;
      if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
      if (el.getAttribute('aria-disabled') !== String(!v.ok)) el.setAttribute('aria-disabled', String(!v.ok));
    });
  }
  private teach(): void {
    const u = this.ui, m = this.match;
    while (this.lesson >= 0 && LESSONS[this.lesson]?.done(m)) { this.lesson++; if (this.lesson >= LESSONS.length) this.taught(); }
    const l = LESSONS[this.lesson], show = !!l && !m.over && !this.paused && !this.app.sheetOpen && (!l.when || l.when(m) || !u.coach.hidden);
    if (u.coach.hidden === show) u.coach.hidden = !show;
    if (l) setText(u.coachText, l.text);
    const want = this.lesson === 0 ? 'Hermit' : this.lesson === 1 ? 'Red' : '';
    for (const c of u.cards.children) toggle(c as HTMLElement, 'point', (c as HTMLElement).dataset.crab === want && (c as HTMLElement).classList.contains('can'));
    toggle(u.eco, 'point', this.lesson === 2 && u.eco.classList.contains('can'));
  }

  // ---- What a thing is -------------------------------------------------------------------------------------------

  private tip(): void {
    const u = this.ui, m = this.match, t = this.tipFor;
    if (!t || t.kind !== 'card') { if (!u.tip.hidden) u.tip.hidden = true; this.tipKey = ''; return; }
    const id = m.deck[t.i]!, d = CRABS[id], n = m.config.crabs[id], lv = m.levels[id] ?? 1, v = m.canDeploy(t.i), key = `${id}|${v.reasons.join()}|${v.reasons.includes('gold') ? m.gold : ''}|${Math.ceil(m.readyAt[t.i]! / HZ) - Math.ceil(m.tick / HZ)}`, k = 1 + 0.03 * (lv - 1);
    if (key !== this.tipKey) {
      this.tipKey = key;
      const pal = Object.values(COMBOS).filter((c) => (c.pair as readonly string[]).includes(id) && c.pair.every((p) => m.deck.includes(p)) && m.config.combos);
      u.tip.replaceChildren(h('div.head', null, h('b', null, d.name), h('small', null, `${ROLE_NAME[d.role]}, ${STAR_NAME[d.stars]!}, cấp ${lv}`)),
        h('p.nums', null, `Máu ${num(n.hp * k)}`, h('span', null, id === 'Medic' ? `Hồi ${num(n.hit * k)} mỗi ${dec(n.every)}s` : id === 'Bomb' ? `Nổ ${num(n.hit * k)}` : `Đòn ${num(n.hit * k)} mỗi ${dec(n.every)}s`), h('span', null, `Tầm ${n.range}`), h('span', null, `Hồi thẻ ${n.cd}s`)),
        h('p', null, h('b', null, `${d.perk}. `), d.blurb), ...pal.map((c) => h('p.good', null, `${c.name}: ${c.text}`)), ...(v.ok ? [] : [h('p.bad', null, v.reasons.map((r) => whyLong(r, m, t.i)).join('. '))]));
    }
    if (u.tip.hidden) u.tip.hidden = false;
    const card = u.cards.children[t.i]!.getBoundingClientRect(), box = this.root.getBoundingClientRect(), w = u.tip.offsetWidth;
    setVar(u.tip, '--x', `${Math.round(Math.max(6, Math.min(box.width - w - 6, card.left - box.left + card.width / 2 - w / 2)))}px`);
  }
  /** Whoever was tapped on the field. */
  private about(): void {
    const u = this.ui, m = this.match, p = this.picked, c = p?.kind === 'crab' ? m.crabs.find((o) => o.id === p.id) : undefined, f = p?.kind === 'foe' ? m.foes.find((o) => o.id === p.id) : undefined;
    const show = !!(c || f) && !m.over; if (u.about.hidden === show) u.about.hidden = !show;
    if (!show) { if (p && !c && !f) this.picked = null; u.about.dataset.key = ''; return; }
    const key = `${p!.kind}${p!.id}`;
    if (u.about.dataset.key !== key) {
      u.about.dataset.key = key;
      const pic = f ? this.app.art.picture(faceOf(f.kind, artOf(f.def, m.stage)), 56) : this.app.art.portrait(c!.kind, 56);
      u.about.replaceChildren(pic, h('div', null, h('b', null, f ? f.def.name : c!.def.name), h('small'), h('p', null, f ? f.def.tip : c!.def.blurb)), h('button.sq', { 'aria-label': 'Đóng', onclick: () => { this.picked = null; } }, icon('close')));
    }
    const line = f ? `${num(Math.max(0, f.hp))}/${num(f.max)} máu${f.hit ? `, đòn ${num(f.hit)}, tầm ${dec(m.reach(f.def.range))}` : ''}${m.armorOf(f) ? `, giáp ${Math.round(m.armorOf(f) * 100)}%` : ''}` : `${num(Math.max(0, c!.hp))}/${num(c!.max)} máu, đòn ${num(c!.hit)}`;
    setText(u.about.querySelector('small')!, line);
  }

  // ---- Hands --------------------------------------------------------------------------------------------------------

  setSpeed(s: number): void { this.speed = s; this.app.audio.cue('ui_click'); this.app.log.add('speed', { x: s }); }
  togglePause(on = !this.paused): void { if (this.match.over || this.paused === on) return; this.paused = on; this.app.audio.cue('ui_click'); }
  toggleFollow(): void { this.view.look(this.view.mode === 'follow' ? 'all' : 'follow'); }
  private leave(): void { if (this.match.tick && !this.match.over) this.app.log.add('quit', { at: Math.round(this.match.seconds), stage: this.match.stage.id, gate: this.match.gate }); this.app.lobby('map'); }

  private bind(): void {
    const c = this.ui.canvas, o = { signal: this.off.signal }, touches = new Map<number, { x: number; y: number }>();
    let moved = 0, spread = 0;
    const at = (e: PointerEvent | WheelEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.addEventListener('pointerdown', (e) => { if (e.button) return; c.setPointerCapture(e.pointerId); touches.set(e.pointerId, at(e)); if (touches.size === 1) moved = 0; const [a, b] = [...touches.values()]; spread = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }, o);
    c.addEventListener('pointermove', (e) => {
      const old = touches.get(e.pointerId); if (!old) return;
      const p = at(e); moved += Math.hypot(p.x - old.x, p.y - old.y);
      if (touches.size === 1 && moved > 7) this.view.pan(p.x - old.x, p.y - old.y);
      touches.set(e.pointerId, p);
      if (touches.size === 2) { const [a, b] = [...touches.values()] as [{ x: number; y: number }, { x: number; y: number }], d = Math.hypot(a.x - b.x, a.y - b.y); if (spread) this.view.zoom(d / spread, (a.x + b.x) / 2, (a.y + b.y) / 2); spread = d; moved = 99; }
    }, o);
    c.addEventListener('pointerup', (e) => { const p = at(e); if (touches.delete(e.pointerId) && !touches.size && moved <= 7) { const f = this.view.toField(p.x, p.y), hit = this.view.pick(f.x, f.y); this.picked = hit; if (hit) this.app.audio.cue('select'); } }, o);
    c.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); }, o);
    c.addEventListener('wheel', (e) => { e.preventDefault(); const p = at(e); this.view.zoom(Math.exp(-e.deltaY * 0.0014), p.x, p.y); }, { ...o, passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.match.phase === 'running') this.togglePause(true); }, o);
    window.addEventListener('beforeunload', (e) => { if (this.match.phase === 'running' && !this.match.cheated && this.match.seconds > 20) e.preventDefault(); }, o);
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.app.sheetOpen || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase(), n = Number(k);
      if (n >= 1 && n <= this.match.deck.length) this.do({ type: 'deploy', deckIndex: n - 1 });
      else if (k === 'q') this.do({ type: 'skill', id: 'shield' });
      else if (k === 'e') this.do({ type: 'skill', id: 'frenzy' });
      else if (k === 'r') this.do({ type: 'economyUp' });
      else if (k === 'f') this.toggleFollow();
      else if (k === ' ' || k === 'p') { e.preventDefault(); if (e.target instanceof HTMLElement) e.target.blur(); this.togglePause(); }
      else if (k === 'escape') { if (this.picked) this.picked = null; else this.togglePause(); }
    }, o);
    // A focused button would answer the space bar a second time.
    window.addEventListener('keyup', (e) => { if (e.key === ' ' && !this.app.sheetOpen) e.preventDefault(); }, o);
  }
}
