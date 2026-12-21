import { foeName } from '../data/enemies';
import { MISSION_REWARD, missionById } from '../data/missions';
import { CHALLENGES } from '../data/modes';
import { DIFFICULTY } from '../data/rules';
import { STAGE_COUNT } from '../data/stages';
import type { FoeId } from '../data/types';
import { RARITY_NAME, UNITS } from '../data/units';
import { lossAdvice } from '../meta/advice';
import { ACHIEVEMENTS, isOpen, type Gain, type Rewards } from '../meta/progression';
import type { Battle } from '../sim/battle';
import type { App, DialogButton } from './app';
import { h } from './dom';
import { icon } from './icons';
import { clock, comboLine, formLabel, num } from './text';

const reward = (text: string, ...parts: (Node | string)[]) => h('li', null, h('span', null, text), h('b', null, ...parts));

function damageTable(b: Battle): HTMLElement {
  const rows = Object.entries(b.stats.damage).filter(([, v]) => v >= 1).sort((x, y) => y[1] - x[1]).slice(0, 6), top = rows[0]?.[1] ?? 1;
  return h('ul.damage', null, rows.map(([k, v]) => h('li', null, h('span', null, formLabel(k)), h('i', { style: { '--p': (v / top).toFixed(3) } }), h('b', null, num(v)))));
}
export function gainCard(app: App, g: Gain): HTMLElement {
  const u = UNITS[g.unit];
  return h('div.gain', { class: u.rarity }, app.art.portrait(`${g.unit}_base`, 96, { alt: u.name }), h('b', null, u.name), h('small', null, g.duplicate ? `+${g.shards} mảnh, +${g.pearls} ngọc` : `Cua mới · ${RARITY_NAME[u.rarity]}`), g.ready ? h('strong.up', null, 'Đủ mảnh lên sao!') : null);
}

export function resultScreen(app: App, b: Battle, r: Rewards | null): void {
  const c = b.config, win = b.outcome === 'win', again = () => app.play(c.mode, c.ref, { difficulty: c.difficulty, ...(c.mode === 'sandbox' ? { trial: c.squad[0]! } : {}) });
  const home = () => app.showLobby(c.mode === 'challenge' ? 'challenges' : c.mode === 'endless' ? 'endless' : c.mode === 'sandbox' ? 'squad' : 'map');
  if (c.mode === 'campaign' && c.difficulty === 'normal' && c.ref === STAGE_COUNT && win && r?.firstClear) { ending(app, b, r); return; }
  const leaks = new Map<FoeId, number>();
  for (const l of b.stats.leaks) leaks.set(l.foe, (leaks.get(l.foe) ?? 0) + 1);
  const coin = () => icon('coral_pearl'), ticket = () => icon('summon_ticket');
  const starred = c.mode === 'campaign';

  const stars = win && starred ? h('div.stars', { role: 'img', 'aria-label': `${r?.stars ?? 0} trên 3 sao` }, [1, 2, 3].map((i) => icon(i <= (r?.stars ?? 0) ? 'star' : 'star_empty', `s${i}`))) : null;
  if (win && r) for (let i = 1; i <= r.stars; i++) window.setTimeout(() => app.audio.cue('star', 500, i * 2), 350 + i * 260);
  const loot = r ? h('ul.loot', null,
    r.firstClear ? reward('Thắng lần đầu', `+${r.firstClear.pearls}`, coin(), ` +${r.firstClear.tickets}`, ticket()) : null,
    r.starPearls ? reward(`${r.newStars} sao mới`, `+${r.starPearls}`, coin()) : null,
    r.starTickets ? reward(`Đủ 3 sao ở ${DIFFICULTY[c.difficulty].name}`, `+${r.starTickets}`, ticket()) : null,
    r.replayPearls ? reward('Thắng lại', `+${r.replayPearls}`, coin()) : null,
    c.mode === 'endless' ? reward(`${b.cleared} đợt đã sạch${r.best ? ', kỷ lục mới' : ''}`, `+${r.endlessPearls}`, coin()) : null,
    r.achievements.map((id) => reward(`Thành tựu: ${ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id}`, '+2', ticket())),
    r.missions.map((id) => reward(`Nhiệm vụ: ${missionById(id)?.text ?? id}`, `+${MISSION_REWARD.pearls}`, coin(), ` +${MISSION_REWARD.tickets}`, ticket()))) : null;
  const facts = h('ul.facts', null,
    h('li', null, h('b', null, `${b.nestHp}/${c.nestHp}`), 'máu tổ'), h('li', null, h('b', null, clock(b.time)), 'thời gian'), h('li', null, h('b', null, num(b.stats.kills)), 'hạ gục'),
    b.stats.bossTime > 0 && win ? h('li', null, h('b', null, `${Math.round(b.stats.bossTime)}s`), 'hạ trùm') : null);
  const saver = Object.entries(b.stats.saves).sort((x, y) => y[1] - x[1])[0], combos = comboLine(b.stats);
  const notes = [
    saver ? h('p.fine', null, `Cứu trận: ${formLabel(saver[0])} chặn ${num(saver[1])} máu tổ sát cửa.`) : null,
    combos ? h('p.fine', null, `Combo: ${combos}`) : null,
    b.stats.stolen ? h('p.fine', null, `Bọ Trộm Ngọc cướp mất ${num(b.stats.stolen)} xu.`) : null,
    b.stats.income || b.stats.bounty ? h('p.fine', null, `Cua kiếm thêm ${num(b.stats.income + b.stats.bounty)} xu${b.stats.mended ? `, vá tổ ${b.stats.mended} máu` : ''}.`) : null,
  ];
  const leaked = leaks.size ? h('p.fine', null, `Lọt lưới: ${[...leaks].map(([f, n]) => `${foeName(f)} ×${n}`).join(', ')}`) : win ? h('p.fine', null, 'Không con nào lọt lưới.') : null;

  const next = c.mode === 'campaign' && c.ref < STAGE_COUNT && isOpen.stage(app.profile, c.ref + 1, c.difficulty) ? c.ref + 1 : 0;
  const buttons: DialogButton[] = win
    ? [next ? { label: `Màn ${next}`, kind: 'cta', act: () => app.play(c.mode, next, { difficulty: c.difficulty }) } : { label: 'Về sảnh', kind: 'cta', act: home }, { label: 'Đội hình', act: () => app.showLobby('squad') }, next ? { label: 'Về sảnh', act: home } : { label: 'Chơi lại', act: again }]
    : [{ label: 'Chơi lại', kind: 'cta', act: () => { app.log.add('retry', { mode: c.mode, ref: c.ref, wave: b.nextWave }); again(); } }, { label: 'Đội hình', act: () => app.showLobby('squad') }, { label: 'Về sảnh', act: home }];
  // A fresh crab is worth a look before the next stage.
  if (win && c.mode === 'campaign' && c.difficulty === 'normal' && c.ref === 1 && r?.firstClear) buttons.splice(0, 3, { label: `Vào sảnh: có ${r.firstClear.tickets} vé gọi`, kind: 'cta', act: () => app.showLobby('summon') }, { label: 'Màn 2', act: () => app.play('campaign', 2) });

  // Crabs already have their own picture above.
  const opened = (r?.unlocks ?? []).flatMap((t) => t.split(', ')).filter((t) => !t.startsWith('Nhận Cua')).map((t) => t[0]!.toUpperCase() + t.slice(1));
  const title = c.mode === 'endless' ? (win ? 'Viễn Chinh hoàn tất!' : `Dừng ở đợt ${b.nextWave}`) : c.mode === 'sandbox' ? 'Xong buổi thử' : win ? 'Giữ được tổ!' : 'Tổ vỡ rồi';
  app.dialog({
    title, cls: `result ${win ? 'win' : 'lose'}`, locked: true, buttons,
    body: [
      h('p.fine', null, c.mode === 'challenge' ? CHALLENGES[c.ref - 1]!.name : c.title), stars,
      win || c.mode === 'endless' ? null : h('div.advice', null, lossAdvice(b).map((t) => h('p', null, t))),
      r?.gains.length ? h('div.gains', null, r.gains.map((g) => gainCard(app, g))) : null,
      opened.length ? h('p.unlock', null, icon('gift'), ' ', opened.join(', ')) : null,
      loot?.childElementCount ? loot : null, facts, leaked, ...notes,
      h('details', null, h('summary', null, 'Sát thương theo cua'), damageTable(b)),
    ],
  });
}

/** Short closing scene for the campaign, skippable at any moment. */
function ending(app: App, b: Battle, r: Rewards): void {
  app.audio.music('lobby');
  const lines = ['Vua Thủy Triều lùi về đáy vực.', 'Nước rút, tổ còn nguyên, và cả bãi lại đầy vỏ sò.', 'Ai muốn thử sức thật thì vào Khó, rồi Ác Mộng.'];
  app.dialog({
    title: 'Thủy triều đã yên', cls: 'result win ending', locked: true,
    body: [
      h('div.parade', null, b.config.squad.map((u) => app.art.portrait(`${u}_base`, 84, { skin: app.profile.worn[u] ?? null, alt: UNITS[u].name }))),
      ...lines.map((t, i) => h('p', { style: { '--i': String(i) } }, t)),
      h('div.gains', null, r.gains.map((g) => gainCard(app, g))),
      h('ul.facts', null, h('li', null, h('b', null, `${app.profile.stars.reduce((x, y) => x + y, 0)}/${STAGE_COUNT * 3}`), 'sao'), h('li', null, h('b', null, num(b.stats.kills)), 'hạ gục trận cuối'), h('li', null, h('b', null, clock(b.time)), 'thời gian')),
      h('ul.loot', null, r.firstClear ? reward('Thắng lần đầu', `+${r.firstClear.pearls}`, icon('coral_pearl'), ` +${r.firstClear.tickets}`, icon('summon_ticket')) : null, r.achievements.map((id) => reward(`Thành tựu: ${ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id}`, '+2', icon('summon_ticket')))),
    ],
    buttons: [{ label: 'Về sảnh', kind: 'cta', act: () => app.showLobby('map') }, { label: 'Chơi lại màn cuối', act: () => app.play('campaign', STAGE_COUNT) }],
  });
}
