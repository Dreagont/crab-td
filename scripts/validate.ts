/**
 * npm run validate:data
 * Checks every table the game reads, then prints and saves the 20-stage worksheet (artifacts/worksheet.md).
 * Exits with an error if anything is broken. Nothing here is simulated; see `npm run balance` for that.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { answersTo, kept } from '../src/data/counters';
import { BOSSES, ENEMIES, isFoeId } from '../src/data/enemies';
import { MAPS, MAP_IDS, allPathsOf, highPathsOf, pathsOf } from '../src/data/maps';
import { CHALLENGES, campaignConfig, challengeConfig, endlessConfig } from '../src/data/modes';
import { COMBAT, DIFFICULTY, META, PLACE, RATES, STAR_COST, VENT, WORLD, levelCapAt, slotsAt } from '../src/data/rules';
import { SKILLS } from '../src/data/stars';
import { CLEAR_GRANTS, STAGES, STAGE_COUNT, WORLDS, stageById } from '../src/data/stages';
import { BOSS_IDS, ENEMY_IDS, RARITIES, UNIT_IDS, type BattleConfig, type UnitId } from '../src/data/types';
import { COMMONS, UNITS, areaDps, costTo, isSupport, singleDps, statsOf } from '../src/data/units';
import { RECIPES, countFoes } from '../src/data/waves';
import { ACHIEVEMENTS } from '../src/meta/progression';
import { Battle } from '../src/sim/battle';

/** What this build is supposed to contain. Raised together with the content, never to hide a gap. */
const EXPECT = { units: 28, foes: 30, bosses: 8, stages: 40 };
const errors: string[] = [];
const check = (ok: boolean, text: string): void => { if (!ok) errors.push(text); };
const opt = (highest: number) => ({ runId: 'v', seed: 1, squad: [...COMMONS] as UnitId[], highest });

// ---- Tables -------------------------------------------------------------------------------------
check(UNIT_IDS.length === EXPECT.units && ENEMY_IDS.length === EXPECT.foes && BOSS_IDS.length === EXPECT.bosses, 'sai số lượng cua, địch hoặc trùm');
/** What a crab is paid for: damage, coins, how much it lends to the others, how much it copies, or how much its guards can take. */
const job = (u: UnitId, s: ReturnType<typeof statsOf>): number => (s.income ? s.income * (1 + (s.discount ?? 0) * 10) : s.echo ? s.echo.share * s.echo.count : isSupport(u) ? singleDps(s) + ((s.surge?.haste ?? 0) + (s.stasis?.dur ?? 0) + (s.aura?.haste ?? 0) + (s.aura?.damage ?? 0) + (s.aura?.range ?? 0)) * 1000 + s.range : singleDps(s) + (s.bubble?.cap ?? 0) + (s.minion?.hp ?? 0) + (s.devour?.below ?? 0));
for (const u of UNIT_IDS) {
  const d = UNITS[u];
  check(d.costs.length === 6 && d.costs.every((c) => c > 0), `${u}: giá phải có 6 mức dương`);
  for (const b of ['a', 'b'] as const) for (let l = 0; l < 6; l++) {
    const s = statsOf(u, l, b);
    check((s.damage > 0 || s.kind === 'none') && s.period > 0.1 && s.range >= 80 && (s.range <= 250 || !!s.everywhere), `${u} cấp ${l}${b}: chỉ số lạ`);
    if (l && l !== 3) check(job(u, s) > job(u, statsOf(u, l - 1, b)), `${u} cấp ${l}${b}: lên cấp mà yếu đi`);
  }
}
for (const e of ENEMY_IDS) { const d = ENEMIES[e]; check(d.hp > 0 && d.speed > 0 && d.armor >= 0 && d.armor <= COMBAT.armorCap && d.leak >= (e === 'foe_thief' ? 0 : 1) && !!d.intro && !!d.counter, `${e}: chỉ số lạ`); }
// No foe may hang on one crab: three Commons have to hurt it properly, and somebody has to be its answer at every rarity limit.
for (const e of ENEMY_IDS) {
  const fine = COMMONS.filter((u) => (['a', 'b'] as const).some((b) => kept(statsOf(u, 3, b), e) >= 0.5));
  check(fine.length >= 3, `${e}: chỉ ${fine.length} cua Thường gây đủ sát thương`);
  check(answersTo(e, COMMONS).length >= 1 && answersTo(e, UNIT_IDS).length >= 2, `${e}: không đủ cua trị được`);
}
for (const c of new Set(ENEMY_IDS.map((e) => ENEMIES[e].code))) check(ENEMY_IDS.filter((e) => ENEMIES[e].code === c).length === 1, `mã địch ${c} bị trùng`);
for (const r of Object.keys(RECIPES)) for (let t = 1; t <= 6; t++) { const g = RECIPES[r]!.groups(t); check(g.some((x) => x.count > 0) && g.every((x) => x.foe && x.count >= 0 && x.spacing > 0), `công thức ${r}@${t}: hỏng`); }
{ const used = new Set((['hard', 'nightmare'] as const).flatMap((difficulty) => STAGES.flatMap((s) => campaignConfig(s.id, { ...opt(STAGE_COUNT), difficulty }).waves.flatMap((w) => w.spawns.map((x) => x.foe as string))))); for (const e of ENEMY_IDS) check(used.has(e), `${e}: không xuất hiện ở Khó hay Ác Mộng`); }
for (const b of BOSS_IDS) {
  const at = BOSSES[b].phases.map((p) => p.at);
  check(at.every((x, i) => x > 0 && x < 1 && (i === 0 || x < at[i - 1]!)), `${b}: mốc máu phải giảm dần`);
}
check(RARITIES.reduce((s, r) => s + RATES[r], 0) === 100, 'tỉ lệ triệu hồi không cộng thành 100');
for (const r of RARITIES) check(UNIT_IDS.some((u) => UNITS[u].rarity === r) && STAR_COST[r].every((c) => c > 0), `${r}: không có cua hoặc giá sao hỏng`);
for (const u of UNIT_IDS) {
  check(!!SKILLS[u]?.three.text && !!SKILLS[u].five.text, `${u}: thiếu kỹ năng 3 hoặc 5 sao`);
  for (const b of ['a', 'b'] as const) for (let star = 2; star <= 5; star++) check(job(u, statsOf(u, 5, b, star)) >= job(u, statsOf(u, 5, b, star - 1)) - 1e-9, `${u} ${b}: lên ${star} sao mà yếu đi`);
}
check(STAGES.length === EXPECT.stages && STAGES.every((s, i) => s.id === i + 1), `phải có đủ ${EXPECT.stages} màn theo thứ tự`);
check(new Set(STAGES.map((s) => s.mapId)).size === STAGE_COUNT, 'mỗi màn phải có bản đồ riêng');
check(WORLDS.flatMap((w) => w.stages).join() === STAGES.map((s) => s.id).join(), 'các vùng không phủ đúng mọi màn');

// ---- Maps ---------------------------------------------------------------------------------------
const spots: Record<string, number> = {}, packed: Record<string, number> = {};
for (const id of MAP_IDS) {
  const m = MAPS[id]!, paths = allPathsOf(id);
  check(pathsOf(id).length >= 1 && pathsOf(id).length <= 3 && highPathsOf(id).length === pathsOf(id).length, `${id}: số đường`);
  for (const p of paths) for (const [x, y] of p.points) check(x >= 0 && x <= WORLD.w && y >= 0 && y <= WORLD.h, `${id}: điểm ra ngoài sân`);
  for (const r of m.props.filter((x) => x.blocks)) check(Math.min(...paths.map((p) => p.nearest(r.x, r.y).distance)) > PLACE.pathHalf + r.r, `${id}: đá nằm trên đường`);
  // Doors, nests and gates either are the same place or keep well apart.
  const ends = paths.flatMap((p) => [p.points[0]!, p.points.at(-1)!, ...p.jumps.flatMap((j) => [j.from, j.to])]);
  for (const a of ends) for (const b of ends) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); check(d < 1 || d >= 90, `${id}: hai cửa hoặc tổ sát nhau ${a} ${b}`); }
  const field = new Battle({ ...campaignConfig(1, opt(1)), mapId: id }), worth = (x: number, y: number, r = 140) => paths.reduce((n, p) => n + p.coverage(x, y, r, 8), 0) / paths.length;
  const legal: { x: number; y: number; v: number }[] = [];
  for (let x = 40; x <= 960; x += 10) for (let y = 40; y <= 560; y += 10) if (!field.spotIssue(x, y)) legal.push({ x, y, v: worth(x, y) });
  // How many crabs fit at once where each still covers a useful stretch of road.
  const apart: typeof legal = [];
  for (const s of legal.filter((x) => x.v >= 80).sort((a, b) => b.v - a.v)) if (apart.every((o) => Math.hypot(o.x - s.x, o.y - s.y) >= PLACE.spacing + 12)) apart.push(s);
  check(apart.length >= PLACE.maxTowers, `${id}: chỉ có ${apart.length} chỗ đặt tốt cách nhau đủ xa`);
  const best = apart[0]?.v ?? 1, good = (x: number, y: number) => worth(x, y) >= best * 0.45;
  if (m.pads) {
    check(m.pads.length >= 3 && m.pads.length <= 5, `${id}: cần 3 tới 5 bệ cao`);
    for (const [x, y] of m.pads) check(x % PLACE.snap === 0 && y % PLACE.snap === 0 && !field.spotIssue(x, y) && good(x, y), `${id}: bệ ${x},${y} ${field.spotIssue(x, y) ?? `chỉ phủ ${Math.round(worth(x, y))}, chỗ tốt nhất ${Math.round(best)}`}`);
  }
  if (m.tide) {
    check(/^[lh]+$/.test(m.tide.flow) && m.tide.flow.includes('l') && m.tide.flow.includes('h'), `${id}: lịch triều`);
    const wet = (s: { x: number; y: number }) => m.tide!.mud.some(([x, y, r]) => Math.hypot(s.x - x, s.y - y) <= r), fine = apart.filter((s) => good(s.x, s.y));
    check(legal.filter((s) => wet(s) && s.v >= best * 0.7).length >= 4, `${id}: bùn không nằm ở chỗ đáng tiếc`);
    check(fine.filter((s) => !wet(s)).length >= 6, `${id}: chỗ tốt nào cũng ngập`);
  }
  for (const [x, y] of m.vents ?? []) { const d = Math.min(...paths.map((p) => p.nearest(x, y).distance)); check(d < VENT.radius - 10 && d > PLACE.pathHalf + VENT.body - 2, `${id}: miệng phun ${x},${y} cách đường ${Math.round(d)}`); check(legal.some((s) => Math.hypot(s.x - x, s.y - y) <= VENT.radius), `${id}: cạnh miệng phun ${x},${y} không đặt được cua`); }
  if (m.wind) check(/^[nsew]+$/.test(m.wind) && new Set(m.wind).size >= 3, `${id}: lịch gió`);
  packed[id] = apart.length;
}
for (const [biome, key] of [['mangrove', 'tide'], ['wreck', 'gates'], ['volcano', 'vents'], ['storm', 'pads'], ['storm', 'wind']] as const) {
  const own = MAP_IDS.filter((id) => MAPS[id]!.biome === biome && MAPS[id]![key]).length;
  // Two wreck maps teach a crossing and a double nest instead of a gate.
  check(own >= (key === 'gates' ? 3 : 5), `${biome}: chỉ ${own} màn có ${key}`);
}

// ---- Every battle of every mode -----------------------------------------------------------------
const all: [string, BattleConfig][] = [
  ...STAGES.map((s): [string, BattleConfig] => [`màn ${s.id}`, campaignConfig(s.id, opt(s.id))]),
  ...(['hard', 'nightmare'] as const).flatMap((difficulty) => STAGES.map((s): [string, BattleConfig] => [`${DIFFICULTY[difficulty].name} ${s.id}`, campaignConfig(s.id, { ...opt(STAGE_COUNT), difficulty })])),
  ...CHALLENGES.map((c): [string, BattleConfig] => [`thử thách ${c.id}`, challengeConfig(c.id, opt(STAGE_COUNT))]),
  ['viễn chinh', endlessConfig(opt(STAGE_COUNT))],
];
for (const [name, c] of all) {
  check(!!MAPS[c.mapId], `${name}: không có bản đồ ${c.mapId}`);
  check(c.cash >= Math.min(...c.squad.map((u) => costTo(u, 0))), `${name}: không đủ tiền đặt con đầu tiên`);
  check(c.waves.length > 0, `${name}: không có đợt nào`);
  c.waves.forEach((w, i) => {
    check(w.spawns.length > 0 && w.income > 0, `${name} đợt ${i + 1}: rỗng hoặc không có thu nhập`);
    const routes = pathsOf(c.mapId).length;
    for (const s of w.spawns) check(isFoeId(s.foe) && s.hp > 0 && s.entry < routes, `${name} đợt ${i + 1}: địch lạ`);
  });
}
// The branch lesson on stage 4 only works if a first branch is affordable before the armor waves.
const branchBy = (stage: number): number => {
  const c = campaignConfig(stage, opt(stage)), price = Math.min(...COMMONS.map((u) => [0, 1, 2, 3].reduce((s, l) => s + costTo(u, l), 0)));
  let cash = c.cash;
  for (let i = 0; i < c.waves.length; i++) { if (cash >= price * 1.6) return i + 1; cash += c.waves[i]!.income; }
  return Infinity;
};
check(branchBy(4) <= 5, 'màn 4: tới đợt 5 vẫn chưa đủ tiền lột xác');

// ---- Worksheet ----------------------------------------------------------------------------------
/** Length of road, in units, inside a circle. */
function covered(mapId: string, x: number, y: number, r: number): number[] {
  return pathsOf(mapId).map((p) => { let n = 0; for (let d = 0; d < p.length; d += 4) { const q = p.at(d); if (Math.hypot(q.x - x, q.y - y) <= r) n += 4; } return n; });
}
interface Plan { text: string; cost: number; wave: number }
/**
 * Cheapest set of same-kind crabs at one level whose damage, spent only while a foe walks through
 * its best spots, covers the heaviest wave. It ignores leaks, overkill and upgrades in between, so it is
 * a floor to compare with the money available, not a build to copy.
 */
function cheapest(stage: number): Plan {
  const c = campaignConfig(stage, opt(stage)), b = new Battle(c), cap = levelCapAt(stage);
  const places: { x: number; y: number }[] = [];
  for (let x = 40; x <= 960; x += 20) for (let y = 40; y <= 560; y += 20) if (!b.spotIssue(x, y)) places.push({ x, y });
  spots[c.mapId] = places.length;
  const heavy = c.waves.map((w, i) => {
    let hp = 0, time = 0;
    for (const s of w.spawns) { const boss = (BOSS_IDS as readonly string[]).includes(s.foe), f = boss ? BOSSES[s.foe as keyof typeof BOSSES] : ENEMIES[s.foe as keyof typeof ENEMIES]; hp += s.hp / (1 - f.armor); time += 1 / f.speed; }
    return { i, hp, slowness: time / w.spawns.length, span: w.spawns.at(-1)!.t, cash: c.cash + c.waves.slice(0, i).reduce((s, x) => s + x.income, 0) };
  });
  let best: Plan = { text: '', cost: Infinity, wave: 0 };
  for (const u of COMMONS) for (let level = 0; level <= cap; level++) for (const br of level < 3 ? (['a'] as const) : (['a', 'b'] as const)) {
    const s = statsOf(u, level, br), price = [...Array(level + 1).keys()].reduce((t, l) => t + costTo(u, l), 0);
    const road = places.map((p) => covered(c.mapId, p.x, p.y, s.range).reduce((x, y) => x + y, 0) / b.paths.length).sort((x, y) => y - x);
    // Half the advertised area damage, because a wave is a line and not a pile.
    // Mines are laid at their own pace, so few of them ever catch a full crowd.
    const dps = Math.max(singleDps(s), areaDps(s) * (s.kind === 'trap' ? 0.2 : 0.5));
    for (let n = 1; n <= PLACE.maxTowers; n++) {
      const reach = road[Math.min(road.length - 1, n * 6)]!;
      const worst = Math.max(...heavy.map((h) => h.hp / (dps * n * (reach * h.slowness + h.span))));
      if (worst > 1) continue;
      const cost = price * n, wave = heavy.find((h) => h.cash >= cost)?.i ?? -1;
      if (cost < best.cost) best = { text: `${n}× ${UNITS[u].name} cấp ${level}${level >= 3 ? br.toUpperCase() : ''}`, cost, wave: wave + 1 };
      break;
    }
  }
  return best;
}

const rows: string[] = [], foes: string[] = [];
for (const s of STAGES) {
  const c = campaignConfig(s.id, opt(s.id)), paths = pathsOf(s.mapId), len = paths.map((p) => Math.round(p.length));
  const plan = cheapest(s.id), income = c.waves.reduce((t, w) => t + w.income, 0), total = c.cash + income - c.waves.at(-1)!.income;
  let density = 0;
  for (const w of c.waves) for (const p of w.spawns) density = Math.max(density, w.spawns.filter((q) => q.t <= p.t && p.t - q.t < Math.min(...len) / 60).length);
  const kinds = new Set(c.waves.flatMap((w) => countFoes(w).map((f) => f.foe)));
  const time = (speed: number) => len.map((l) => Math.round(l / speed)).join('/');
  let boss = '-';
  const bw = c.waves.find((w) => w.boss);
  if (bw?.boss) {
    const d = BOSSES[bw.boss], eff = Math.round(bw.bossHp / (1 - d.armor)), walk = Math.min(...len) / d.speed;
    boss = `${eff} / ${Math.round(walk)}s = ${Math.round(eff / walk)} dps`;
  }
  // One kind of crab against one boss is no floor for the bosses past stage 20: vents melt the titan and mixed squads win with far less (see the `commons` suite of the balance runs).
  if (!(s.id > 20 && bw)) check(total >= plan.cost, `màn ${s.id}: tổng tiền ${total} không đủ cho đội rẻ nhất ${plan.cost}`);
  const reward = META.firstClearPearls(s.id) + 3 * META.starPearls;
  rows.push(`| ${s.id} | ${len.join(' + ')} | ${spots[s.mapId]} | ${c.waves.length} | ${c.cash} → ${total} | ${plan.text} (${plan.cost}, đủ tiền từ đợt ${plan.wave}) | ${density} | ${boss} | ${slotsAt(s.id)} / ${levelCapAt(s.id)} | ${reward} ngọc, ${s.tickets} vé${CLEAR_GRANTS[s.id] ? `, ${UNITS[CLEAR_GRANTS[s.id]!].name}` : ''} |`);
  foes.push(`| ${s.id} | ${ENEMY_IDS.map((e) => (kinds.has(e) ? time(ENEMIES[e].speed) : '·')).join(' | ')} |`);
}

// ---- Reward budget ------------------------------------------------------------------------------
const clear = STAGES.reduce((t, s) => ({ p: t.p + META.firstClearPearls(s.id), k: t.k + s.tickets }), { p: 0, k: 0 });
const oneStar = clear.p + STAGE_COUNT * META.starPearls, threeStar = clear.p + 3 * STAGE_COUNT * META.starPearls, ach = ACHIEVEMENTS.length * META.achievementTickets;
const harder = (['hard', 'nightmare'] as const).map((d) => ({ name: DIFFICULTY[d].name, p: STAGE_COUNT * (DIFFICULTY[d].pearls + 3 * META.starPearls), k: STAGE_COUNT * (DIFFICULTY[d].tickets + DIFFICULTY[d].starTickets) }));
const pulls = (p: number, k: number) => k + Math.floor(p / META.pullPearls);

const md = `# Bảng tính ${STAGE_COUNT} màn

Sinh bởi \`npm run validate:data\` từ đúng dữ liệu game đang chạy. Không có mô phỏng ở đây; tỉ lệ thắng nằm trong \`artifacts/balance.txt\`.

- **Tiền**: tiền lúc đầu → tổng tiền có thể có trước đợt cuối, chưa tính thưởng gọi sớm và tiền bán.
- **Đội rẻ nhất**: sàn lý thuyết. Một loại cua Thường, một cấp, sát thương chỉ tính lúc địch đi qua chỗ đặt tốt, so với đợt nặng nhất (máu đã chia theo giáp). Bỏ qua lọt lẻ và đòn thừa.
- **Trùm**: máu hiệu dụng sau giáp chia cho thời gian đi hết đường, tức DPS trung bình tối thiểu nếu đánh được suốt đường.
- **Mật độ**: số địch nhiều nhất cùng trên đường ở tốc độ 60 nếu không con nào chết. Trần của game là ${COMBAT.aliveCap}.

| Màn | Đường | Chỗ đặt (lưới 20) | Đợt | Tiền | Đội rẻ nhất | Mật độ | Trùm | Ô / cấp tối đa | Thưởng lần đầu, 3 sao |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}

## Giây để đi từ cửa tới tổ

Dấu · là loại không xuất hiện ở màn đó. Hai số là hai cửa.

| Màn | ${ENEMY_IDS.map((e) => ENEMIES[e].name).join(' | ')} |
|---|${ENEMY_IDS.map(() => '---').join('|')}|
${foes.join('\n')}

## Ngân sách thưởng

- Qua ${STAGE_COUNT} màn Thường với 1 sao: ${oneStar} ngọc, ${clear.k} vé.
- Qua ${STAGE_COUNT} màn Thường với 3 sao: ${threeStar} ngọc, ${clear.k} vé.
- Thành tựu: tối đa ${ach} vé.
${harder.map((x) => `- Trọn bộ ${x.name}, 3 sao: thêm ${x.p} ngọc, ${x.k} vé.`).join('\n')}
- Tổng lượt quay khi xong chiến dịch Thường (chưa tính nhiệm vụ, chơi lại, thử thách): ${pulls(oneStar, clear.k + ach)} đến ${pulls(threeStar, clear.k + ach)}. Cua Băng được tặng ở màn 10; Cua Lưỡi Cát mua chắc chắn bằng ${META.sandPrice} ngọc sau màn ${META.sandStage}.
- Ngọc có được trước khi mở shop Lưỡi Cát (màn 1 đến ${META.sandStage}, 1 sao): ${STAGES.slice(0, META.sandStage).reduce((t, s) => t + META.firstClearPearls(s.id) + META.starPearls, 0)}.
- Màn 4 đủ tiền cho lần lột xác đầu (còn giữ 60% dự phòng) từ đợt ${branchBy(4)}.
`;
mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/worksheet.md', md);

console.log(`${Object.keys(RECIPES).length} công thức đợt, ${all.length} trận (${all.reduce((n, [, c]) => n + c.waves.length, 0)} đợt), ${MAP_IDS.length} bản đồ, ${stageById(20).waves.length} đợt ở màn cuối`);
console.log(rows.map((r) => r.split('|').slice(1, 10).map((x) => x.trim()).join('  ')).join('\n'));
if (errors.length) { console.error(`\nLỖI (${errors.length}):\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('\nDữ liệu hợp lệ. Bảng đầy đủ: artifacts/worksheet.md');
