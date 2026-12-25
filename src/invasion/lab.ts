import { h, setText } from '../ui/dom';
import { icon } from '../ui/icons';
import type { SiegeApp } from './app';
import { POLICIES, POLICY_NAME, csvOf, middle, ownedBefore, runReplay, type Job, type Policy, type Replay, type Summary } from './bot';
import { baseConfig, diff, hashOf, patch, problems, type Config } from './config';
import { CRABS, CRAB_IDS, FOES, FOE_KINDS, SKILLS, SKILL_IDS, type CrabId, type FoeKind } from './data';
import { STAGES } from './stages';
import { clock, dec, download, num, readFile } from './text';

const KEY_NAME: Record<string, string> = { cost: 'Giá', cd: 'Hồi thẻ', pop: 'Điểm quân', max: 'Tối đa', hp: 'Máu', hit: 'Đòn', every: 'Nhịp đánh', speed: 'Tốc độ', range: 'Tầm', start: 'Vàng đầu', rate: 'Vàng/giây cấp', cap: 'Ví cấp', price: 'Giá lên cấp', count: 'Số con', most: 'Nhiều nhất', 0: 'gốc', 1: 'mỗi màn' };
/** About the level a squad has when it reaches a stage. */
const levelAt = (stage: number): number => Math.max(1, Math.min(20, Math.round(1 + (stage - 1) * 0.68)));
type Side = 'A' | 'B';

/** F2. Reading is free; changing any number switches to the sandbox, where nothing is paid. */
export class Lab {
  readonly el = h('aside.lab', { hidden: true, 'aria-label': 'Lab cân bằng' });
  sandbox = false;
  config: Config = baseConfig();
  unlockAll = false;
  level = 0;
  deck: CrabId[] | null = null;
  private undo: Config[] = [];
  private group = 'crabs.Red';
  private readonly read = h('div.labread');
  private readonly crew = h('table.labcrew');
  private readonly edit = h('div.labedit');
  private readonly runs = h('div.labruns');
  private frames: number[] = [];
  private seen = 0;
  private worker: Worker | null = null;
  private rows: Summary[] = [];
  private lost: Replay | null = null;
  private batch = { stages: '5,10,15,20', seeds: 4, level: 0, delay: 1, ab: false, policies: new Set<Policy>(POLICIES) };
  private progress = '';

  constructor(private readonly app: SiegeApp) {}
  get open(): boolean { return !this.el.hidden; }
  toggle(on = this.el.hidden): void {
    this.el.hidden = !on;
    if (!on) { this.view((d) => { d.path = d.targets = d.hp = false; }); this.app.onFrame = null; return; }
    this.build(); this.watch();
  }
  private view(change: (d: { path: boolean; targets: boolean; hp: boolean }) => void): void { const v = this.app.battle?.view; if (v) change(v.debug); }
  /** A new match forgets who listens, so the panel asks again every so often. */
  private watch(): void {
    if (!this.open) return;
    this.app.onFrame ??= (dt) => { this.frames.push(dt * 1000); if (this.frames.length > 240) this.frames.shift(); };
    this.refresh();
    setTimeout(() => this.watch(), 250);
  }

  setSandbox(on: boolean): void {
    this.sandbox = on;
    if (!on) { this.deck = null; this.unlockAll = false; this.level = 0; }
    const b = this.app.battle;
    if (b && on) { b.match.cheated = true; b.markSandbox(); if (hashOf(this.config) !== b.match.configHash) b.match.cheat.retune(structuredClone(this.config)); }
    this.app.redraw(); if (this.open) this.build();
  }
  private need(): boolean { if (this.sandbox) return true; this.app.toast('Bật Sandbox trước đã. Trận sandbox không có kinh nghiệm.', 'warn'); return false; }
  /** The only door for new numbers. Bad ones never replace good ones. */
  private take(next: unknown, note = true): boolean {
    if (!this.need()) return false;
    const bad = problems(next);
    if (bad.length) { this.app.toast(bad.slice(0, 2).join('. '), 'warn'); this.app.audio.cue('ui_error'); this.drawEdit(); return false; }
    if (note) this.undo.push(this.config);
    this.config = structuredClone(next) as Config;
    this.app.battle?.match.cheat.retune(structuredClone(this.config));
    this.app.redraw(); this.drawEdit();
    return true;
  }
  private set(path: string, to: unknown): void { try { this.take(patch(this.config, [{ path, to }])); } catch (e) { this.app.toast((e as Error).message, 'warn'); } }

  // ---- Page ------------------------------------------------------------------------------------------------

  private build(): void {
    const app = this.app, live = (fn: (b: NonNullable<SiegeApp['battle']>) => void) => () => { if (app.battle) fn(app.battle); else app.toast('Vào trận trước đã', 'warn'); }, cheat = (fn: (b: NonNullable<SiegeApp['battle']>) => void) => live((b) => { if (this.need()) fn(b); });
    const tick = (name: string, key: 'path' | 'targets' | 'hp') => { const i = h('input', { type: 'checkbox', checked: app.battle?.view.debug[key] ?? false, onchange: () => this.view((d) => { d[key] = i.checked; }) }); return h('label', null, i, name); };
    const flip = (name: string, on: boolean, fn: (v: boolean) => void) => { const i = h('input', { type: 'checkbox', checked: on, onchange: () => fn(i.checked) }); return h('label', null, i, name); };
    const seg = (name: string, list: readonly number[], now: number, fn: (n: number) => void) => h('div.labseg', { role: 'group', 'aria-label': name }, h('span', null, name), list.map((n) => h('button', { 'aria-pressed': String(n === now), onclick: () => { fn(n); this.build(); } }, n ? String(n) : 'Thật')));
    const b = this.batch, box = (name: string, value: string | number, fn: (v: string) => void) => { const i = h('input', { type: 'text', value: String(value), inputmode: 'decimal', onchange: () => fn(i.value) }); return h('label.labfield', null, name, i); };
    this.el.replaceChildren(
      h('header', null, h('h2', null, 'Lab'), h('button.sq', { 'aria-label': 'Đóng Lab', onclick: () => this.toggle(false) }, icon('close'))),
      h('section', null, h('h3', null, 'Trận đang chạy'), this.read,
        h('div.row', null, h('button.btn', { onclick: live((x) => x.togglePause()) }, 'Dừng / chạy'), h('button.btn', { onclick: live((x) => { x.togglePause(true); x.stepTicks(1); }) }, '+1 tick'), h('button.btn', { onclick: live((x) => { x.togglePause(true); x.stepTicks(20); }) }, '+1 giây')),
        h('div.labchecks', null, tick('Đường đi', 'path'), tick('Mục tiêu', 'targets'), tick('Mọi thanh máu', 'hp')), this.crew),
      h('section', { class: this.sandbox ? 'hot' : '' }, h('h3', null, 'Sandbox'), h('div.labchecks', null, flip('Bật Sandbox (không có kinh nghiệm)', this.sandbox, (v) => this.setSandbox(v))),
        this.sandbox ? h('div.labsand', null,
          h('div.labchecks', null, flip('Mở cả 30 cua', this.unlockAll, (v) => { this.unlockAll = v; if (!v) this.deck = null; app.redraw(); }), flip('Vàng vô hạn', this.config.endless, (v) => this.set('endless', v)), flip('Phối hợp', this.config.combos, (v) => this.set('combos', v)), flip('Bắt kịp cấp', this.config.catchUp, (v) => this.set('catchUp', v))),
          seg('Cấp cua (trận sau)', [0, 1, 5, 10, 15, 20], this.level, (n) => { this.level = n; app.redraw(); }), seg('Số cua tối đa', [8, 10, 12], this.config.count, (n) => this.set('count', n)), seg('Điểm quân', [16, 20, 24], this.config.pop, (n) => this.set('pop', n)),
          h('div.row', null, h('button.btn', { onclick: cheat((x) => x.match.cheat.gold(1000)) }, '+1.000 vàng'), h('button.btn', { onclick: cheat((x) => x.match.cheat.jump()) }, 'Phá chốt này'), h('button.btn', { onclick: cheat((x) => x.match.cheat.hurt(0.3)) }, 'Đàn còn 30% máu'))) : null),
      h('section', null, h('h3', null, 'Số cân bằng'), this.edit),
      h('section', null, h('h3', null, 'Xem lại'), h('div.row', null, h('button.btn', { onclick: () => app.watch() }, 'Phát trận gần nhất'), h('button.btn', { onclick: () => this.verify(app.replay) }, 'Kiểm khớp'), h('button.btn', { onclick: () => { if (app.replay) download('crab-invasion-replay.json', JSON.stringify(app.replay, null, 1)); } }, 'Xuất'),
        h('button.btn', { onclick: () => readFile((t) => { try { const r = JSON.parse(t) as Replay; if (!Array.isArray(r.commands) || !Array.isArray(r.changes)) throw new Error('File này không phải bản ghi trận'); app.watch(r); } catch (e) { app.toast((e as Error).message, 'warn'); } }) }, 'Mở file'))),
      h('section', null, h('h3', null, 'Bot đánh hàng loạt'), h('div.labfields', null, box('Màn', b.stages, (v) => { b.stages = v; }), box('Seed mỗi ô', b.seeds, (v) => { b.seeds = Math.max(1, Math.min(50, Math.round(Number(v)) || 1)); }), box('Cấp (0: theo màn)', b.level, (v) => { b.level = Math.max(0, Math.min(20, Math.round(Number(v)) || 0)); }), box('Chậm tay (giây)', b.delay, (v) => { b.delay = Math.max(0, Math.min(2, Number(v) || 0)); })),
        h('div.labchecks', null, POLICIES.map((p) => flip(POLICY_NAME[p], b.policies.has(p), (v) => { if (v) b.policies.add(p); else b.policies.delete(p); })), flip('So A (số gốc) với B (số đang chỉnh)', b.ab, (v) => { b.ab = v; })), this.runs));
    this.drawEdit(); this.drawRuns(); this.refresh();
  }

  private refresh(): void {
    const b = this.app.battle, m = b?.match;
    if (!m || !b) { setText(this.read, 'Chưa vào trận.'); this.crew.replaceChildren(); return; }
    const r = m.result(), part = (n: number) => `${Math.round((n / Math.max(1, m.seconds)) * 100)}%`, f = [...this.frames].sort((x, y) => x - y), mid = f.reduce((n, x) => n + x, 0) / Math.max(1, f.length);
    const rows: [string, string][] = [
      ['Tick / giây', `${m.tick} / ${dec(m.seconds)}`], ['Seed', String(m.seed)], ['Bộ số', m.configHash], ['Vàng', `${num(m.gold)}/${num(m.wallet)}, +${m.rate}`], ['Điểm quân, số cua', `${m.popUsed}/${m.config.pop}, ${m.crabs.length}/${m.config.count}`], ['Kỹ năng hồi', SKILL_IDS.map((s) => `${SKILLS[s].key} ${Math.max(0, Math.ceil((m.skills[s].ready - m.tick) / 20))}s`).join(', ')],
      ['Thời gian đầy điểm', part(r.full.pop)], ['Thời gian đầy số con', part(r.full.count)], ['Thời gian đầy ví', part(r.full.wallet)], ['Vàng tràn', num(m.overflow)], ['Sprite chồng nhau', `${Math.round(b.view.overlap() * 100)}%`], ['Khung hình', f.length ? `${Math.round(1000 / mid)} FPS, p95 ${dec(f[Math.floor(f.length * 0.95)]!)} ms` : 'chưa đo'], ['Dấu kiểm', m.checksum()],
    ];
    if (this.read.childElementCount !== rows.length) this.read.replaceChildren(...rows.map(([k]) => h('div', null, h('span', null, k), h('b'))));
    rows.forEach(([, v], i) => setText(this.read.children[i]!.lastElementChild as HTMLElement, v));
    if (this.seen++ % 2) return;
    this.crew.replaceChildren(h('tr', null, ['Cua', 'Gọi', 'Sát thương', 'Mỗi vàng', 'Hồi', 'Đỡ', 'Thẻ'].map((t) => h('th', null, t))), ...m.deck.map((c, i) => { const t = m.tally[c]; return h('tr', null, [CRABS[c].name, String(t.sent), num(t.damage), t.spent ? dec(t.damage / t.spent) : '0', num(t.healed), num(t.absorbed), `${Math.max(0, Math.ceil((m.readyAt[i]! - m.tick) / 20))}s`].map((x) => h('td', null, x))); }));
  }

  private drawEdit(): void {
    const c = this.config, keys = this.group.split('.'), at = keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], c) as Record<string, unknown>, changes = diff(c);
    const list: [string, unknown][] = Object.entries(at).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x, i): [string, unknown] => [`${k}.${i}`, x]) : [[k, v] as [string, unknown]]));
    const name = (k: string) => { const [a, i] = k.split('.'); return `${KEY_NAME[a!] ?? a!}${i === undefined ? '' : this.group === 'economy' ? ` ${Number(i) + 1}` : ` (${KEY_NAME[i] ?? i})`}`; };
    const pick = h('select', { 'aria-label': 'Nhóm số', onchange: () => { this.group = pick.value; this.drawEdit(); } }, h('optgroup', { label: 'Chung' }, h('option', { value: 'economy' }, 'Kinh tế'), h('option', { value: 'scale' }, 'Độ khó theo màn'), h('option', { value: 'relief' }, 'Quân cứu viện')), h('optgroup', { label: 'Cua' }, CRAB_IDS.map((id) => h('option', { value: `crabs.${id}` }, CRABS[id].name))), h('optgroup', { label: 'Địch' }, FOE_KINDS.map((id: FoeKind) => h('option', { value: `foes.${id}` }, FOES[id].name))));
    pick.value = this.group;
    this.edit.replaceChildren(pick, h('div.labfields', null, list.map(([k, v]) => { const path = `${this.group}.${k}`, changed = changes.some((x) => x.path === path), i = h('input', { type: 'text', inputmode: 'decimal', value: String(v), disabled: !this.sandbox, onchange: () => { const n = Number(i.value.replace(',', '.')); if (i.value.trim() === '' || !Number.isFinite(n)) { this.app.toast('Nhập một con số', 'warn'); this.drawEdit(); return; } this.set(path, n); } }); return h('label.labfield', { class: changed ? 'changed' : '' }, name(k), i); })),
      h('p.fine', null, this.sandbox ? 'Giá đổi từ lần gọi kế, máu giữ nguyên tỷ lệ, giảm trần không giết con nào.' : 'Bật Sandbox để sửa.'),
      changes.length ? h('ul.labdiff', { 'aria-label': 'Đang khác số gốc' }, changes.slice(0, 30).map((x) => h('li', null, h('code', null, x.path), `${String(x.from)} → ${String(x.to)}`))) : h('p.fine', null, 'Đang đúng số gốc.'),
      h('div.row', null, h('button.btn', { disabled: !this.undo.length, onclick: () => { const old = this.undo.pop(); if (old) this.take(old, false); } }, 'Hoàn tác'), h('button.btn', { disabled: !changes.length, onclick: () => this.take(baseConfig()) }, 'Về số gốc'), h('button.btn', { onclick: () => download('crab-invasion-config.json', JSON.stringify({ game: 'crab_invasion', kind: 'balance', unit: { every: 'giây', cd: 'giây', range: 'đơn vị đường' }, hash: hashOf(c), config: c }, null, 1)) }, 'Xuất'),
        h('button.btn', { onclick: () => readFile((t) => { try { const raw = JSON.parse(t) as { kind?: string; config?: unknown }; if (raw.kind !== 'balance') throw new Error('File này không phải bộ số cân bằng'); if (this.take(raw.config)) this.app.toast('Đã nhập bộ số', 'good'); } catch (e) { this.app.toast((e as Error).message, 'warn'); } }) }, 'Nhập')));
  }

  /** Plays the commands again without a screen and compares the ends. */
  private verify(r: Replay | null): void {
    if (!r) { this.app.toast('Chưa có trận nào', 'warn'); return; }
    try { const same = runReplay(r).checksum() === r.checksum; this.app.toast(same ? `Khớp: ${r.checksum}` : 'Không khớp, luật trận có chỗ phụ thuộc ngoài lệnh', same ? 'good' : 'warn'); } catch (e) { this.app.toast((e as Error).message, 'warn'); }
  }

  // ---- Batches -------------------------------------------------------------------------------------------------------

  private startBatch(): void {
    const b = this.batch, stages = b.stages.split(/[ ,]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= STAGES.length), changes = diff(this.config);
    if (!stages.length || !b.policies.size) { this.app.toast('Chọn ít nhất một màn và một kiểu bot', 'warn'); return; }
    if (b.ab && !changes.length) { this.app.toast('B đang giống hệt A, chỉnh số trước đã', 'warn'); return; }
    // Both sides get the same seeds, so a difference comes from the numbers.
    const sides: Side[] = b.ab ? ['A', 'B'] : [changes.length && this.sandbox ? 'B' : 'A'], jobs: Job[] = [];
    for (const stage of stages) for (const policy of POLICIES) if (b.policies.has(policy)) for (let seed = 1; seed <= b.seeds; seed++) for (const tag of sides) jobs.push({ stage, policy, seed, level: b.level || levelAt(stage), delay: b.delay, owned: ownedBefore(stage), tag, ...(tag === 'B' ? { changes } : {}) });
    this.rows = []; this.lost = null; this.progress = `0/${jobs.length}`;
    const w = new Worker(new URL('./batch.worker.ts', import.meta.url), { type: 'module' });
    this.worker = w;
    w.onmessage = (e: MessageEvent<{ summary?: Summary; replay?: Replay | null; done?: boolean; error?: string }>) => {
      if (this.worker !== w) return;
      const d = e.data;
      if (d.summary) { this.rows.push(d.summary); if (d.replay) this.lost ??= d.replay; this.progress = `${this.rows.length}/${jobs.length}`; if (this.rows.length % 5 === 0) this.drawRuns(); return; }
      if (d.error) this.app.toast(d.error, 'warn');
      this.stopBatch();
    };
    w.onerror = () => { this.app.toast('Bot dừng vì lỗi', 'warn'); this.stopBatch(); };
    w.postMessage(jobs);
    this.drawRuns();
  }
  private stopBatch(): void { this.worker?.terminate(); this.worker = null; this.drawRuns(); }
  private drawRuns(): void {
    const groups = new Map<string, Summary[]>();
    for (const r of this.rows) { const k = `${r.stage}|${r.policy}|${r.tag}`; groups.set(k, [...(groups.get(k) ?? []), r]); }
    const mean = (l: Summary[], f: (r: Summary) => number) => Math.round(l.reduce((n, r) => n + f(r), 0) / l.length);
    this.runs.replaceChildren(h('div.row', null, this.worker ? h('button.btn.danger', { onclick: () => this.stopBatch() }, `Dừng (${this.progress})`) : h('button.btn', { 'data-act': 'batch', onclick: () => this.startBatch() }, 'Chạy'),
      h('button.btn', { disabled: !this.rows.length, onclick: () => download('crab-invasion-batch.csv', csvOf(this.rows), 'text/csv') }, 'CSV'), h('button.btn', { disabled: !this.rows.length, onclick: () => download('crab-invasion-batch.json', JSON.stringify(this.rows, null, 1)) }, 'JSON'), h('button.btn', { disabled: !this.lost, onclick: () => this.app.watch(this.lost) }, 'Xem một trận thua')),
      groups.size ? h('div.labscroll', null, h('table', null, h('tr', null, ['Màn', 'Bot', '', 'Thắng', 'Giữa', 'Kẹt trần', 'Ví đầy', 'Mượn'].map((t) => h('th', null, t))), [...groups.values()].map((l) => { const won = l.filter((r) => r.won), t = middle(won.map((r) => r.seconds)), x = l[0]!; return h('tr', null, [String(x.stage), POLICY_NAME[x.policy], x.tag, `${Math.round((won.length / l.length) * 100)}%`, t === null ? 'N/A' : clock(t), `${mean(l, (r) => r.stuck)}%`, `${mean(l, (r) => r.fullWallet)}%`, x.borrowed ? `${x.borrowed} con` : ''].map((v) => h('td', null, v))); }))) : h('p.fine', null, 'Bot chỉ cho biết màn có qua được không, không cho biết có vui không.'));
  }
}
