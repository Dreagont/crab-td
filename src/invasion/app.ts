import { GameAudio, type Cue } from '../audio/audio';
import { PlayLog } from '../meta/playlog';
import { defaultSettings, type KeyValueStore, type Settings } from '../meta/profile';
import { Assets } from '../render/assets';
import { ArtView } from '../ui/art';
import { h, setText, setVar, toggle } from '../ui/dom';
import { icon } from '../ui/icons';
import { SiegeArt } from './art';
import { CRABS, CRAB_IDS, ECONOMY, FOES, HZ, NEST, NEST_PERK, SKILLS, SKILL_IDS, crabStats, nestPrice, xpFor, type CrabId, type SkillId } from './data';
import { SiegeStore, type Payout } from './profile';
import { SiegeView, type Picked } from './render';
import { Match, type Action, type MatchEvent, type MatchResult, type Refusal } from './sim';

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const num = (n: number): string => Math.round(n).toLocaleString('vi-VN');
const WHY: Record<Refusal, string> = {
  over: 'Trận đã xong', slot: 'Không xây được ở đó', taken: 'Ụ này đã có tổ', locked: 'Chiếm làng trước để mở ụ này', gold: 'Chưa đủ vàng', missing: 'Tổ không còn', max: 'Đã cao nhất', wait: 'Kỹ năng đang hồi', idle: 'Xây tổ đầu tiên đã',
};
const HIT: Record<CrabId, Cue> = { red: 'atk_brawler', hermit: 'atk_guard', medic: 'atk_coral', bomb: 'hit_mine', thunder: 'atk_storm', galaxy: 'atk_abyss' };
/** Key letters only help where there is a keyboard. */
const KEYS = matchMedia('(pointer: fine)').matches;
const box = (): KeyValueStore | null => { try { return window.localStorage; } catch { return null; } };

/** Tutorial lines. Each waits for its own thing to happen, never for a button. */
const LESSONS: { text: string; done: (m: Match) => boolean; when?: (m: Match) => boolean }[] = [
  { text: 'Chọn Cua Lính rồi chạm một ụ cát ở bãi biển. Có tổ là trận bắt đầu.', done: (m) => m.nests.length > 0 },
  { text: 'Cua tự ra và tự đi đánh. Xây thêm một tổ Cua Khiên để đỡ đòn cho cả đàn.', done: (m) => m.nests.length > 1 },
  { text: 'Chạm vào tổ để nâng cấp, hoặc nâng Kinh tế để có vàng nhanh hơn.', done: (m) => m.eco > 1 || m.nests.some((n) => n.level > 1) },
  { text: 'Phá Nhà làng là chiếm được làng: có thưởng và thêm hai ụ gần hơn.', done: (m) => m.zone > 0 },
  { text: 'Vòng đỏ là đạn sắp rơi. Bấm Khiên Vỏ để cả đàn chịu nửa đòn.', when: (m) => m.shots.some((s) => s.kind !== 'arrow'), done: (m) => m.skills.shield.ready > 0 || m.zone > 1 },
];

export class SiegeApp {
  readonly store = new SiegeStore(box(), matchMedia('(prefers-reduced-motion: reduce)').matches);
  readonly log = new PlayLog(box(), () => performance.now(), 'crab_invasion_v1.playlog', 'crab_invasion');
  readonly audio = new GameAudio(() => this.sound());
  readonly art = new SiegeArt(new Assets('td'), new Assets('invasion'));
  match!: Match;
  view!: SiegeView;
  speed = 1;

  private readonly crabArt = new ArtView(this.art.td);
  private readonly foeArt = new ArtView(this.art.own);
  private picked: Picked | null = null;
  private buying: CrabId | null = null;
  private over: CrabId | null = null;
  private paused = false;
  private sheet: HTMLElement | null = null;
  private lesson = -1;
  private sure = 0;
  private last = 0;
  private owed = 0;
  private panelKey = '';
  private bannerOff = 0;
  private hintOff = 0;
  private ui!: ReturnType<SiegeApp['build']>;

  constructor(private readonly root: HTMLElement) {}

  private sound(): Settings { const s = this.store.get().settings; return { ...defaultSettings(s.reducedMotion), master: s.master, music: s.music, sfx: s.sfx, ambience: s.sfx * 0.7, muted: s.muted }; }
  private get calm(): boolean { return this.store.get().settings.reducedMotion; }

  async start(): Promise<void> {
    this.match = this.fresh();
    const boot = this.root.querySelector('.boot');
    await this.art.open(this.match.stage, 'reef', (k) => { if (boot) boot.textContent = `Đang gọi đàn cua… ${Math.round(k * 100)}%`; });
    await document.fonts.ready;
    this.ui = this.build();
    this.root.replaceChildren(this.ui.root);
    this.view = new SiegeView(this.ui.canvas, this.art, this.match);
    this.applySettings();
    this.bind();
    this.begin(this.match);
    this.fit();
    new ResizeObserver(() => this.fit()).observe(this.ui.root);
    requestAnimationFrame((t) => { this.last = t; this.frame(t); });
  }
  async reloadArt(): Promise<void> { await Promise.all([this.art.td.reload(), this.art.own.reload()]); this.view?.paintGround(); }

  // ---- A match ----------------------------------------------------------------------------------

  private fresh(): Match {
    const r = this.store.get().roster, seed = (Math.random() * 0x7fffffff) | 0;
    return new Match(`${Date.now().toString(36)}-${seed.toString(36)}`, 1, Object.fromEntries(CRAB_IDS.map((c) => [c, r[c].level])), seed);
  }
  private begin(m: Match): void {
    this.match = m;
    this.view.setMatch(m);
    this.close();
    this.picked = null; this.buying = null; this.owed = 0; this.panelKey = '';
    this.lesson = this.store.get().taught ? -1 : 0;
    if (!this.store.get().taught) this.buying = 'red';
    this.log.add('battle_start', { stage: m.stage.id, levels: m.levels });
    this.audio.music('reef'); this.audio.ambience('reef');
    this.refreshDock();
  }
  restart(): void { if (!this.match.over && this.match.tick) this.log.add('retry', { at: Math.round(this.match.seconds), zone: this.match.zone }); this.begin(this.fresh()); }

  do(a: Action): boolean {
    const r = this.match.act(a);
    if (!r.ok) { this.audio.cue('ui_error'); this.hint(WHY[r.why], true); return false; }
    const at = Math.round(this.match.seconds);
    if (a.type === 'build') this.log.add('place', { at, crab: a.crab, slot: a.slot });
    else if (a.type === 'upgrade') { const n = this.match.nest(a.nest)!; this.log.add('upgrade', { at, crab: n.crab, level: n.level }); }
    else if (a.type === 'sell') this.log.add('sell', { at });
    else if (a.type === 'economy') this.log.add('economy', { at, level: this.match.eco });
    else this.log.add('skill', { at, id: a.id });
    this.take();
    return true;
  }

  private frame(t: number): void {
    const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000));
    this.last = t;
    if (!this.paused && !this.sheet && this.match.phase === 'running') {
      this.owed += dt * this.speed * HZ;
      while (this.owed >= 1) { this.owed--; this.match.step(); if (this.match.over) { this.owed = 0; break; } }
    }
    this.take();
    const still = this.paused || (this.sheet && !this.match.over);
    this.view.calm = this.calm;
    this.view.draw(this.match.phase === 'running' ? Math.min(1, this.owed) : 1, still ? 0 : dt * (this.match.over ? 1 : this.speed), this.picked, this.buying);
    this.refresh(t);
    requestAnimationFrame((n) => this.frame(n));
  }

  /** Turns what happened into sound, words and pictures. */
  private take(): void {
    const events = this.match.drain(), a = this.audio;
    if (!events.length) return;
    this.view.take(events);
    for (const e of events) this.hear(e, a);
  }
  private hear(e: MatchEvent, a: GameAudio): void {
    const m = this.match;
    switch (e.type) {
      case 'build': a.cue('place', e.nest.x); break;
      case 'upgrade': a.cue('upgrade', e.nest.x); break;
      case 'sell': a.cue('sell', e.nest.x); break;
      case 'economy': a.cue('coin'); this.banner(`Kinh tế cấp ${e.level}: ${m.rate} vàng mỗi giây`, 'good'); break;
      case 'skill': a.cue(e.id === 'shield' ? 'shield_up' : 'horn'); break;
      case 'strike': if (e.crab.kind !== 'bomb') a.cue(HIT[e.crab.kind], e.crab.x); break;
      case 'heal': a.cue(HIT.medic, e.x); break;
      case 'boom': if (e.by !== 'galaxy') a.cue(HIT.bomb, e.x); break;
      case 'shot': if (e.shot.kind === 'slam') { a.cue('boss_warning'); this.banner('Vua sắp đập đất!', 'danger'); } else if (e.shot.kind === 'cannon') a.cue('atk_artillery', e.shot.x0); break;
      case 'foe_down': a.cue(e.foe.kind === 'king' ? 'boss_death' : 'foe_death', e.foe.x); if (this.picked?.kind === 'foe' && this.picked.id === e.foe.id) this.pick(null); break;
      case 'exposed': this.banner('Vua đã ngã, lâu đài hết khiên!', 'good'); break;
      case 'captured': {
        const z = m.stage.zones[e.zone]!;
        a.cue('wave_clear'); this.banner(`Chiếm ${z.name.toLowerCase()}! ${z.reward.text}`, 'good');
        this.log.add('captured', { zone: z.id, at: Math.round(m.seconds) });
        if (e.zone === m.stage.zones.length - 2) a.music('boss');
        break;
      }
      case 'end': this.finish(); break;
      default:
    }
  }

  private finish(): void {
    const r = this.match.result(), pay = this.store.settle(r);
    this.log.add('result', { won: r.won, seconds: Math.round(r.seconds), zones: r.zones, where: r.where, stars: pay?.stars ?? 0, spent: r.spent, damage: Object.fromEntries(r.joined.map((c) => [c, Math.round(r.tally[c].damage)])) });
    if (r.won && this.lesson >= 0) this.taught();
    this.audio.music(null); this.audio.cue(r.won ? 'victory' : 'defeat');
    this.picked = null; this.buying = null;
    // A moment to see the castle fall before the sheet covers it.
    window.setTimeout(() => { if (this.match.matchId === r.matchId) this.showResult(r, pay); }, this.calm ? 200 : 1100);
  }

  // ---- Dialogs ----------------------------------------------------------------------------------

  private open(sheet: HTMLElement, back?: () => void): void {
    this.sheet?.remove();
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.tabIndex = -1;
    this.sheet = h('div.veil', { onclick: (e: Event) => { if (e.target === this.sheet) back?.(); } }, sheet);
    this.ui.root.append(this.sheet);
    sheet.focus({ preventScroll: true });
  }
  private close(): void { this.sheet?.remove(); this.sheet = null; this.paused = false; }

  private showResult(r: MatchResult, pay: Payout | null): void {
    const most = Math.max(1, ...r.joined.map((c) => r.tally[c].damage + r.tally[c].healed)), stars = pay?.stars ?? 0;
    this.open(h('section.sheet.result', { class: r.won ? 'win' : 'lose', 'aria-label': r.won ? 'Thắng' : 'Thua' },
      h('h2', null, r.won ? 'Lâu đài sụp rồi!' : 'Hết giờ'),
      r.won ? h('div.stars', { role: 'img', 'aria-label': `${stars} sao` }, [1, 2, 3].map((i) => h('span', { class: `s${i}` }, icon(stars >= i ? 'star' : 'star_empty')))) : h('p.advice', null, this.advice(r)),
      h('ul.facts', null, h('li', null, h('b', null, clock(r.seconds)), pay?.record && !pay.first ? 'kỷ lục mới' : 'thời gian'), h('li', null, h('b', null, `${r.zones}/2`), 'điểm chiếm'), h('li', null, h('b', null, String(r.towers)), 'tháp phá'), h('li', null, h('b', null, num(r.spent)), 'vàng đã tiêu')),
      pay?.gains.length ? h('ul.xp', { 'aria-label': 'Kinh nghiệm' }, pay.gains.map((g) => {
        const up = g.after.level > g.before.level, need = xpFor(g.after.level), top = g.after.level >= 20;
        return h('li', null, this.crabArt.portrait(`${CRABS[g.crab].art}_base`, 44), h('b', null, `${CRABS[g.crab].name} `, h('em', null, up ? `lên cấp ${g.after.level}!` : `+${g.xp}`)),
          h('div.bar', { title: top ? 'Cấp cao nhất' : `${g.after.xp}/${need}`, style: { '--p': String(top ? 1 : g.after.xp / need), '--from': String(up ? 0 : g.before.xp / need) } }, h('i')));
      })) : null,
      h('details', null, h('summary', null, 'Ai làm được gì'), h('ul.damage', null, r.joined.map((c) => { const t = r.tally[c], v = t.damage + t.healed; return h('li', null, h('span', null, `${CRABS[c].name}${c === 'medic' ? ' (hồi máu)' : ''}`), h('i', { style: { '--p': String(v / most) } }), h('b', null, num(v))); }))),
      this.store.saved ? null : h('p.fine', null, 'Trình duyệt không cho lưu, kinh nghiệm chỉ giữ tới khi đóng trang.'),
      h('div.actions', null, h('button.cta', { onclick: () => { this.audio.cue('ui_click'); this.restart(); } }, r.won ? 'Đánh lại nhanh hơn' : 'Thử lại'), h('a.btn', { href: './' }, 'Đổi bản chơi'), h('button.btn', { onclick: () => this.export() }, 'Xuất nhật ký'))));
  }
  /** One thing to try next, picked from how this match went. */
  private advice(r: MatchResult): string {
    const kinds = r.joined.length, hermit = r.tally.hermit.sent > 0;
    if (this.match.eco === 1) return 'Bạn chưa nâng Kinh tế lần nào. Nâng một lần sớm là hoàn vốn sau một phút.';
    if (!hermit) return 'Đàn chưa có ai đỡ đòn. Thử xây Cua Khiên trước khi tới cầu.';
    if (r.where === 'Thành' && !this.match.skills.shield.ready) return 'Để dành Khiên Vỏ cho lúc Vua giơ búa, cả đàn sẽ sống sót.';
    if (kinds < 3) return 'Trộn thêm loài khác: Cua Mìn phá nhà nhanh, Cua Sấm Sét dọn lính.';
    return `Dừng ở ${r.where}. Nâng tổ lên cấp 3 trở lên trước khi đánh khu cuối.`;
  }

  private showPause(): void {
    if (this.match.over) return;
    this.paused = true;
    const s = this.store.get().settings, roster = this.store.get().roster;
    const set = (patch: Partial<typeof s>) => { this.store.update((p) => ({ ...p, settings: { ...p.settings, ...patch } })); this.applySettings(); };
    const slider = (key: 'master' | 'music' | 'sfx', label: string) => { const out = h('output', null, String(Math.round(s[key] * 100))); return h('label', null, label, h('input', { type: 'range', min: 0, max: 100, step: 5, value: String(Math.round(s[key] * 100)), oninput: (e: Event) => { const v = Number((e.target as HTMLInputElement).value); out.textContent = String(v); set({ [key]: v / 100 }); } }), out); };
    const check = (key: 'muted' | 'reducedMotion', label: string) => h('label.check', null, h('input', { type: 'checkbox', checked: s[key], onchange: (e: Event) => set({ [key]: (e.target as HTMLInputElement).checked }) }), label);
    this.open(h('section.sheet.pause', { 'aria-label': 'Tạm dừng' }, h('h2', null, 'Tạm dừng'),
      h('div.settings', null, slider('master', 'Tổng'), slider('music', 'Nhạc'), slider('sfx', 'Hiệu ứng'), check('muted', 'Tắt hết tiếng'), check('reducedMotion', 'Giảm chuyển động')),
      h('details', null, h('summary', null, 'Cấp của đàn cua'), h('ul.xp', null, CRAB_IDS.map((c) => h('li', null, this.crabArt.portrait(`${CRABS[c].art}_base`, 44), h('b', null, `${CRABS[c].name} `, h('em', null, `cấp ${roster[c].level}`)), h('div.bar', { style: { '--p': String(roster[c].level >= 20 ? 1 : roster[c].xp / xpFor(roster[c].level)) } }, h('i')))))),
      h('div.actions', null, h('button.cta', { onclick: () => this.close() }, 'Đánh tiếp'), h('button.btn', { onclick: () => this.restart() }, 'Chơi lại từ đầu'), h('a.btn', { href: './', onclick: () => this.log.add('quit', { at: Math.round(this.match.seconds), zone: this.match.zone }) }, 'Đổi bản chơi'), h('button.btn', { onclick: () => this.export() }, 'Xuất nhật ký')),
      h('p.fine', null, 'Bỏ trận giữa chừng thì không có kinh nghiệm.')), () => this.close());
  }
  private export(): void {
    const a = h('a', { href: URL.createObjectURL(new Blob([this.log.export()], { type: 'application/json' })), download: 'crab-invasion-playlog.json' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  private applySettings(): void { this.audio.refresh(); toggle(document.documentElement, 'calm', this.calm); }

  // ---- Screen -----------------------------------------------------------------------------------

  private build() {
    const m = this.match, canvas = h('canvas.arena', { tabindex: '0', role: 'application', 'aria-label': 'Chiến trường. Phím 1 tới 6 chọn cua, Enter xây ở ụ trống đầu tiên, Q và E dùng kỹ năng, R nâng kinh tế.' });
    const gold = h('b', { 'data-gold': '' }), rate = h('small'), time = h('b'), zones = m.stage.zones.map((z) => h('li', null, h('span', null, z.name)));
    const speed = h('button.sq', { 'aria-label': 'Tốc độ', onclick: () => this.toggleSpeed() }), pause = h('button.sq', { 'aria-label': 'Tạm dừng', onclick: () => this.showPause() }, icon('pause'));
    const clockBox = h('div.stat.clock', { title: 'Thời gian còn lại' }, time), goldBox = h('div.stat.sand', { title: 'Vàng' }, icon('sand_coin'), gold, rate);
    const top = h('div.top', null, goldBox, clockBox, h('ol.wavebox.zones', { 'aria-label': 'Các điểm phải chiếm' }, zones), h('div.spacer'), speed, pause);
    const foeName = h('b'), foeHp = h('span'), foeFill = h('div.bar', null, h('i')), bossbar = h('div.bossbar', null, icon('target'), h('div', null, h('div.line', null, foeName, foeHp), foeFill));
    const slot = h('div.panel'), ecoText = h('span'), ecoPrice = h('b.price');
    const eco = h('button.btn.eco', { 'data-act': 'economy', onclick: () => this.do({ type: 'economy' }) }, ecoText, ecoPrice);
    const skills = Object.fromEntries(SKILL_IDS.map((id) => { const wait = h('i'), b = h('button.horn.skill', { 'data-skill': id, title: SKILLS[id].blurb, onclick: () => this.do({ type: 'skill', id }) }, icon(id === 'shield' ? 'shield' : 'shell_horn'), h('b', null, SKILLS[id].name), wait); return [id, { b, wait }]; })) as Record<SkillId, { b: HTMLButtonElement; wait: HTMLElement }>;
    const about = h('p.about', { 'aria-live': 'polite' }), dock = h('div.dock', null, slot, about, h('div.tools', null, eco, h('div.actions', null, skills.shield.b, skills.frenzy.b)));
    const banner = h('div.banner', { role: 'status' }), hint = h('div.hint', { role: 'status' }), coachText = h('p'), coach = h('div.coach', { hidden: true }, coachText, h('button.btn.skip', { onclick: () => { this.log.add('skip_tutorial', { step: this.lesson }); this.taught(); } }, 'Bỏ qua'));
    const root = h('div.battle.siege', null, canvas, top, bossbar, banner, hint, coach, dock);
    return { root, canvas, top, gold, goldBox, rate, time, clockBox, zones, speed, bossbar, foeName, foeHp, foeFill, slot, eco, ecoText, ecoPrice, skills, about, dock, banner, hint, coach, coachText };
  }

  private fit(): void {
    const { root, dock, top } = this.ui, W = root.clientWidth, H = root.clientHeight, tray = dock.offsetWidth >= W - 1;
    root.style.setProperty('--dock-w', tray ? '0px' : `${dock.offsetWidth}px`); root.style.setProperty('--dock-h', tray ? `${dock.offsetHeight}px` : '0px');
    root.style.setProperty('--top-h', `${top.offsetHeight}px`);
    this.view.resize(tray ? W : W - dock.offsetWidth, tray ? H - dock.offsetHeight : H, top.offsetHeight);
  }

  private banner(text: string, cls = ''): void { const b = this.ui.banner; b.className = `banner show ${cls}`; b.textContent = text; this.bannerOff = performance.now() + 2400; }
  private hint(text: string, bad = false): void { const b = this.ui.hint; b.className = `hint show ${bad ? 'bad' : ''}`; b.textContent = text; this.hintOff = performance.now() + 1500; }
  private taught(): void { this.lesson = -1; this.store.update((p) => ({ ...p, taught: true })); }

  /** Cheap work for every frame: only what changed reaches the page. */
  private refresh(now: number): void {
    const u = this.ui, m = this.match;
    if (now > this.bannerOff) toggle(u.banner, 'show', false);
    if (now > this.hintOff) toggle(u.hint, 'show', false);
    setText(u.gold, num(m.gold)); setText(u.rate, `+${m.rate}/s`);
    setText(u.time, clock(Math.ceil(m.left))); toggle(u.clockBox, 'low', m.left < 60);
    u.zones.forEach((li, i) => { toggle(li, 'done', i < m.zone || m.phase === 'won'); toggle(li, 'now', i === m.zone); });
    setText(u.speed, `${this.speed}×`); toggle(u.speed, 'on', this.speed > 1);
    const foe = this.picked?.kind === 'foe' ? m.foes.find((f) => f.id === this.picked!.id) : m.king && m.zone === m.stage.zones.length - 1 ? m.king : m.key;
    u.bossbar.hidden = !foe || m.over;
    if (foe) { const sealed = m.immune(foe); setText(u.foeName, FOES[foe.kind].name); setText(u.foeHp, sealed ? 'Khiên của Vua' : `${num(Math.max(1, foe.hp))} / ${num(foe.max)}`); setVar(u.foeFill, '--p', String(Math.max(0, foe.hp / foe.max))); toggle(u.foeFill, 'sealed', sealed); }
    const price = m.ecoPrice;
    toggle(u.eco, 'can', price !== null && m.gold >= price && m.phase === 'running');
    const label = price === null ? `Kinh tế cấp ${m.eco}|cao nhất|` : `Kinh tế cấp ${m.eco}|lên +${m.rate + ECONOMY.rate[m.eco]! - ECONOMY.rate[m.eco - 1]!}/s|${price}`;
    if (u.eco.dataset.key !== label) { u.eco.dataset.key = label; const [a, b, c] = label.split('|'); u.ecoText.replaceChildren(a!, h('small', null, b!)); u.ecoPrice.replaceChildren(...(c ? [icon('sand_coin'), num(Number(c))] : [icon('check')])); }
    for (const id of SKILL_IDS) {
      const s = m.skills[id], { b, wait } = u.skills[id], left = Math.max(0, s.ready - m.tick), total = SKILLS[id].wait * HZ, on = m.on(id);
      toggle(b, 'ready', !left); toggle(b, 'on', on); setVar(b, '--p', (1 - left / total).toFixed(2)); setText(wait, left ? String(Math.ceil(left / HZ)) : KEYS ? SKILLS[id].key : '');
    }
    toggle(u.skills.shield.b, 'nudge', !m.skills.shield.ready && m.shots.some((s) => s.kind !== 'arrow'));
    this.teach();
    this.refreshDock();
  }
  private teach(): void {
    const u = this.ui, m = this.match;
    while (this.lesson >= 0 && LESSONS[this.lesson]?.done(m)) { this.lesson++; if (this.lesson >= LESSONS.length) this.taught(); }
    const l = LESSONS[this.lesson], show = !!l && !m.over && !this.sheet && (!l.when || l.when(m) || !u.coach.hidden);
    if (u.coach.hidden === show) u.coach.hidden = !show;
    if (l) setText(u.coachText, l.text);
  }

  // ---- Dock ---------------------------------------------------------------------------------------

  private refreshDock(): void {
    const m = this.match, u = this.ui, n = this.picked?.kind === 'nest' ? m.nest(this.picked.id) : undefined, f = this.picked?.kind === 'foe' ? m.foes.find((o) => o.id === this.picked!.id) : undefined;
    const key = n ? `n${n.id}.${n.level}.${this.sure === n.id}` : f ? `f${f.id}` : `c${m.matchId}`;
    if (key !== this.panelKey) { this.panelKey = key; u.slot.className = n || f ? 'panel' : 'cards'; u.slot.replaceChildren(...(n ? this.nestPanel(n.id) : f ? this.foePanel(f.id) : this.cards())); }
    const told = n || f ? null : this.over ?? this.buying;
    if (u.about.dataset.id !== (told ?? '')) { u.about.dataset.id = told ?? ''; u.about.replaceChildren(...(told ? [h('b', null, CRABS[told].role), ` ${CRABS[told].blurb}`] : [])); }
    if (n) {
      const cta = u.slot.querySelector<HTMLButtonElement>('[data-act=upgrade]');
      if (cta) { const poor = m.gold < nestPrice(n.crab, n.level + 1); if (cta.disabled !== poor) cta.disabled = poor; }
      const live = u.slot.querySelector<HTMLElement>('[data-live]'); if (live) setText(live, `${m.alive(n.id)}/${CRABS[n.crab].cap}`);
    } else if (!f) for (const el of u.slot.children) {
      const id = (el as HTMLElement).dataset.crab as CrabId, poor = m.gold < CRABS[id].cost;
      toggle(el as HTMLElement, 'poor', poor); toggle(el as HTMLElement, 'off', poor); toggle(el as HTMLElement, 'on', this.buying === id);
      if (el.getAttribute('aria-pressed') !== String(this.buying === id)) el.setAttribute('aria-pressed', String(this.buying === id));
    }
  }
  private cards(): HTMLElement[] {
    return CRAB_IDS.map((id, i) => { const d = CRABS[id]; return h('button.card', { 'data-crab': id, title: `${d.role}. ${d.blurb}`, 'aria-label': `${d.name}, ${d.cost} vàng. ${d.role}. ${d.blurb}`, onclick: () => this.choose(id), onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') this.over = id; }, onpointerleave: () => { this.over = null; } }, this.crabArt.portrait(`${d.art}_base`, 92), h('span.key', { 'aria-hidden': 'true' }, String(i + 1)), h('span.name', null, d.name), h('span.cost', null, icon('sand_coin'), num(d.cost))); });
  }
  private nestPanel(id: number): HTMLElement[] {
    const m = this.match, n = m.nest(id)!, d = CRABS[n.crab], s = crabStats(n.crab, m.level(n.crab), n.level), next = n.level < NEST.max ? crabStats(n.crab, m.level(n.crab), n.level + 1) : null;
    const row = (name: string, a: number, b: number | undefined, unit = '') => { const x = Math.round(a * 10) / 10, y = b === undefined ? x : Math.round(b * 10) / 10; return h('div', null, h('dt', null, name), h('dd', null, `${num(x) === num(y) && x !== y ? x : x % 1 ? x.toLocaleString('vi-VN') : num(x)}${unit}`, y !== x ? h('em.tip', null, ` → ${y.toLocaleString('vi-VN')}${unit}`) : null)); };
    return [
      h('div.head', null, this.crabArt.portrait(`${d.art}_${n.level >= 3 ? 'a' : 'base'}`, 64), h('div', null, h('b', null, d.name), h('small', null, `${d.role}, cấp ${m.level(n.crab)}`), h('div.pips', { 'aria-label': `Tổ cấp ${n.level}/${NEST.max}` }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= n.level ? 'on' : '' })))), h('button.sq', { 'aria-label': 'Đóng', onclick: () => this.pick(null) }, icon('close'))),
      h('dl.stats', null, row('Máu', s.hp, next?.hp), row(n.crab === 'medic' ? 'Hồi máu' : 'Đòn', s.hit, next?.hit), row('Ra quân', s.spawn / HZ, next ? next.spawn / HZ : undefined, 's'), h('div', null, h('dt', null, 'Đang sống'), h('dd', { 'data-live': '' }))),
      h('p.tags', null, d.blurb),
      h('div.deal', null, next ? h('button.cta', { 'data-act': 'upgrade', onclick: () => this.do({ type: 'upgrade', nest: id }) }, h('span', null, `Nâng cấp ${n.level + 1}`, h('small', null, NEST_PERK[n.level]!)), h('span.price', null, icon('sand_coin'), num(nestPrice(n.crab, n.level + 1)))) : h('p.max', null, icon('star'), 'Tổ đã cao nhất'),
        h('button.btn.sell', { 'data-act': 'sell', class: this.sure === id ? 'sure' : '', onclick: () => this.sell(id) }, this.sure === id ? 'Bán thật?' : `Bán +${num(m.refund(n))}`)),
      h('p.fine', null, 'Cua đang đi giữ sức cũ, con mới ra mới mạnh hơn.'),
    ];
  }
  private foePanel(id: number): HTMLElement[] {
    const f = this.match.foes.find((o) => o.id === id)!, d = FOES[f.kind];
    return [
      h('div.head', null, this.foeArt.picture(d.building ? f.kind : `${f.kind}_${d.speed ? 'walk_1' : 'idle'}`, 72), h('div', null, h('b', null, d.name), h('small', null, d.building ? 'Công trình' : 'Quân rái cá')), h('button.sq', { 'aria-label': 'Đóng', onclick: () => this.pick(null) }, icon('close'))),
      h('dl.stats', null, h('div', null, h('dt', null, 'Máu'), h('dd', null, num(f.max))), d.hit ? h('div', null, h('dt', null, 'Đòn'), h('dd', null, `${num(f.hit)} mỗi ${d.every.toLocaleString('vi-VN')}s`)) : null, d.bounty ? h('div', null, h('dt', null, 'Tiền thưởng'), h('dd', null, `+${d.bounty}`)) : null),
      h('p.tags', null, d.tip),
    ];
  }
  /** Selling takes the crabs along, so it asks once in place. */
  private sell(id: number): void { if (this.sure !== id) { this.sure = id; this.hint('Bán tổ thì đàn cua của tổ biến mất'); return; } if (this.do({ type: 'sell', nest: id })) this.pick(null); }

  private pick(p: Picked | null): void { this.picked = p; this.sure = 0; if (p) this.buying = null; if (p) this.audio.cue('select'); }
  private choose(id: CrabId): void {
    this.audio.cue('ui_click');
    if (this.picked?.kind === 'slot') { if (this.do({ type: 'build', slot: this.picked.id, crab: id })) this.pick(null); return; }
    this.buying = this.buying === id ? null : id;
    if (this.buying) this.hint(this.match.gold < CRABS[id].cost ? `Cần ${num(CRABS[id].cost)} vàng` : 'Chạm một ụ trống để xây');
  }
  private tap(x: number, y: number): void {
    const f = this.view.toField(x, y), p = this.view.pick(f.x, f.y);
    if (p?.kind === 'slot') {
      if (!this.match.open(p.id)) { this.hint(WHY.locked, true); return; }
      if (this.buying) { if (this.do({ type: 'build', slot: p.id, crab: this.buying })) this.buying = null; return; }
      this.pick(p); this.hint('Chọn cua cho ụ này'); return;
    }
    if (!p && this.buying) { this.hint('Chỉ xây được trên ụ có vòng sáng', true); return; }
    this.pick(p);
  }
  private toggleSpeed(): void { this.speed = this.speed === 1 ? 2 : 1; this.audio.cue('ui_click'); this.log.add('speed', { x: this.speed }); }

  private bind(): void {
    const c = this.ui.canvas;
    c.addEventListener('pointerdown', (e) => { if (e.button) return; const r = c.getBoundingClientRect(); this.tap(e.clientX - r.left, e.clientY - r.top); });
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => this.audio.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => { this.audio.setHidden(document.hidden); if (document.hidden) { this.log.flush(); if (this.match.phase === 'running' && !this.sheet) this.showPause(); } });
    window.addEventListener('pagehide', () => this.log.flush());
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(), m = this.match;
      if (this.sheet) { if (k === 'escape' && !m.over) this.close(); return; }
      const n = Number(k);
      if (n >= 1 && n <= CRAB_IDS.length) { if (this.picked?.kind !== 'slot') this.pick(null); this.choose(CRAB_IDS[n - 1]!); }
      else if (k === 'q') this.do({ type: 'skill', id: 'shield' });
      else if (k === 'e') this.do({ type: 'skill', id: 'frenzy' });
      else if (k === 'r') this.do({ type: 'economy' });
      else if (k === 'u' && this.picked?.kind === 'nest') this.do({ type: 'upgrade', nest: this.picked.id });
      else if (k === 'f') this.toggleSpeed();
      else if (k === 'escape' && (this.buying || this.picked)) { this.buying = null; this.pick(null); }
      else if (k === 'escape' || k === 'p' || (k === ' ' && !(e.target instanceof HTMLButtonElement))) { e.preventDefault(); this.showPause(); }
      else if (k === 'enter' && this.buying && !(e.target instanceof HTMLButtonElement)) { const slot = m.stage.slots.findIndex((_, i) => m.open(i) && !m.nestAt(i)); if (slot < 0) this.hint('Hết ụ trống', true); else if (this.do({ type: 'build', slot, crab: this.buying })) this.buying = null; }
    });
  }
}
