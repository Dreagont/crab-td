/**
 * Headless balance runs. Bots use the same public actions as the player: no extra money, no hidden damage.
 *   npm run balance                        everything below, 40 seeds, writes artifacts/balance.json
 *   npm run balance -- --suite campaign    one suite: campaign policies nohorn bosses branches loadouts crabs hard nightmare challenges endless
 *   npm run balance -- --stages 5,10 --seeds 8
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { POLICIES, playOut, type Policy, type RunReport } from '../src/bot/bot';
import { CHALLENGES, campaignConfig, challengeConfig, endlessConfig, type BuildOptions } from '../src/data/modes';
import { slotsAt } from '../src/data/rules';
import { STAGE_COUNT } from '../src/data/stages';
import { COMMONS } from '../src/data/units';
import { UNIT_IDS, type Branch, type Difficulty, type UnitId } from '../src/data/types';
import { Battle } from '../src/sim/battle';

const C4: UnitId[] = ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer'];
/** A mixed squad someone who pulls and stars up would bring to the harder boards. */
const MIXED: UnitId[] = ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer', 'crab_frost'];
/** What a player owns without a single summon. */
export const freeSquad = (stage: number): UnitId[] => {
  const own: UnitId[] = ['crab_brawler', ...(stage >= 2 ? (['crab_artillery', 'crab_guard'] as UnitId[]) : []), ...(stage >= 4 ? (['crab_hexer'] as UnitId[]) : []), ...(stage >= 7 ? (['crab_miner'] as UnitId[]) : stage >= 3 ? (['crab_spitter'] as UnitId[]) : []), ...(stage >= 12 ? (['crab_drummer'] as UnitId[]) : [])];
  return own.slice(0, slotsAt(stage));
};

const picks = <T>(from: readonly T[], n: number): T[][] => (n === 0 ? [[]] : from.flatMap((x, i) => picks(from.slice(i + 1), n - 1).map((rest) => [x, ...rest])));

interface Job { suite: string; row: string; mode: 'campaign' | 'challenge' | 'endless'; difficulty?: Difficulty; star?: number; ref: number; policy: Policy; seed: number; squad: UnitId[]; horn?: boolean; branches?: Partial<Record<UnitId, Branch>>; focus?: UnitId }
const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const seeds = Number(arg('seeds') ?? 40);
const stages = arg('stages')?.split(',').map(Number) ?? Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);
const suites = arg('suite')?.split(',') ?? ['campaign', 'policies', 'nohorn', 'bosses', 'branches', 'loadouts', 'crabs', 'hard', 'nightmare', 'challenges', 'endless'];

function jobs(): Job[] {
  const out: Job[] = [];
  const add = (j: Omit<Job, 'seed'>, n = seeds) => { for (let seed = 0; seed < n; seed++) out.push({ ...j, seed }); };
  const few = Math.max(4, Math.round(seeds / 4));
  for (const suite of suites) {
    if (suite === 'campaign') for (const s of stages) add({ suite, row: `${s}`, mode: 'campaign', ref: s, policy: 'active', squad: freeSquad(s), ...(s > 20 ? { star: 2 } : {}) });
    if (suite === 'policies') for (const s of stages) for (const p of POLICIES) if (p !== 'active') add({ suite, row: `${s}|${p}`, mode: 'campaign', ref: s, policy: p, squad: freeSquad(s) });
    if (suite === 'nohorn') for (const s of stages) if (s >= 3) add({ suite, row: `${s}`, mode: 'campaign', ref: s, policy: 'active', squad: freeSquad(s), horn: false });
    if (suite === 'bosses') for (const s of [5, 10, 15, 20]) {
      const plans: [string, UnitId[], Job['branches'], UnitId?][] = [
        ['vùng + đại bác', ['crab_artillery', 'crab_brawler', 'crab_guard', 'crab_hexer'], { crab_artillery: 'b', crab_brawler: 'b', crab_guard: 'a', crab_hexer: 'a' }],
        ['axit + phá giáp', ['crab_hexer', 'crab_guard', 'crab_brawler', 'crab_artillery'], { crab_hexer: 'b', crab_guard: 'b', crab_brawler: 'b', crab_artillery: 'a' }, 'crab_hexer'],
        ['Lính + Khiên, không Pháo', ['crab_hexer', 'crab_guard', 'crab_brawler'], undefined, 'crab_brawler'],
      ];
      for (const [row, squad, branches, focus] of plans) add({ suite, row: `${s}|${row}`, mode: 'campaign', ref: s, policy: 'active', squad, ...(branches ? { branches } : {}), ...(focus ? { focus } : {}) }, few);
    }
    if (suite === 'branches') for (const u of C4) for (const b of ['a', 'b'] as Branch[]) for (const s of [4, 7, 9, 12, 14, 17]) add({ suite, row: `${u}_${b}|${s}`, mode: 'campaign', ref: s, policy: 'active', squad: C4, branches: { [u]: b }, focus: u }, few);
    if (suite === 'loadouts') for (const [name, squad] of Object.entries({
      'Băng + Cát': ['crab_frost', 'crab_sand', 'crab_brawler', 'crab_hexer'],
      'Sét + Nhật Thực': ['crab_storm', 'crab_eclipse', 'crab_guard', 'crab_hexer'],
      'Đủ 5 hiếm': ['crab_frost', 'crab_sand', 'crab_storm', 'crab_eclipse', 'crab_artillery'],
    } as Record<string, UnitId[]>)) for (const s of [5, 8, 11, 14, 17, 20]) add({ suite, row: `${name}|${s}`, mode: 'campaign', ref: s, policy: 'active', squad }, few);
    if (suite === 'hard') for (const s of stages) add({ suite, row: `${s}`, mode: 'campaign', difficulty: 'hard', star: 3, ref: s, policy: 'active', squad: MIXED }, few);
    if (suite === 'nightmare') for (const s of stages) add({ suite, row: `${s}`, mode: 'campaign', difficulty: 'nightmare', star: 4, ref: s, policy: 'active', squad: MIXED }, few);
    if (suite === 'challenges') for (const c of CHALLENGES) add({ suite, row: `${c.id}`, mode: 'challenge', ref: c.id, policy: 'active', squad: C4 }, few);
    // One crab at a time next to the four a player always has, with the fifth place for it, and the same squad without it to compare.
    if (suite === 'crabs') for (const s of arg('stages') ? stages : [8, 11, 14, 17, 19]) for (const u of [null, ...UNIT_IDS.filter((x) => !C4.includes(x))]) add({ suite, row: `${s}|${u ?? 'chỉ C4'}`, mode: 'campaign', ref: s, policy: 'active', squad: u ? [...C4, u] : C4, ...(u ? { focus: u } : {}) }, few);
    // Every six Commons a player could bring, to see that no stage hangs on one crab or one line-up.
    if (suite === 'commons') for (const s of arg('stages') ? stages : [21, 25, 30, 35, 40]) for (const squad of picks(COMMONS, slotsAt(s))) add({ suite, row: `${s}|${squad.map((u) => u.slice(5, 9)).join(' ')}`, mode: 'campaign', ref: s, policy: 'active', star: s > 20 ? 2 : 1, squad }, few);
    if (suite === 'endless') add({ suite, row: 'C4', mode: 'endless', ref: 0, policy: 'active', squad: C4 }, few);
  }
  return out;
}

function run(j: Job): RunReport {
  const o: BuildOptions = { runId: 'bot', seed: j.seed, squad: j.squad, highest: j.mode === 'campaign' ? (j.difficulty ? STAGE_COUNT : j.ref) : j.mode === 'challenge' ? CHALLENGES[j.ref - 1]!.after : 20,
    ...(j.difficulty ? { difficulty: j.difficulty } : {}), stars: Object.fromEntries(j.squad.map((u) => [u, j.star ?? 1])) };
  const c = j.mode === 'campaign' ? campaignConfig(j.ref, o) : j.mode === 'challenge' ? challengeConfig(j.ref, o) : endlessConfig(o);
  return playOut(new Battle(c), { policy: j.policy, seed: j.seed, ...(j.horn === false ? { horn: false } : {}), ...(j.branches ? { branches: j.branches } : {}), ...(j.focus ? { focus: j.focus } : {}) }, 7200);
}

const shard = arg('shard');
if (shard) {
  const [i, n] = shard.split('/').map(Number) as [number, number];
  process.stdout.write(JSON.stringify(jobs().map((j, k) => [k, j] as const).filter(([k]) => k % n === i).map(([k, j]) => [k, run(j)])));
} else {
  const all = jobs(), n = Math.max(1, Math.min(12, cpus().length - 4, Math.ceil(all.length / 4)));
  const started = Date.now();
  const bin = join('node_modules', 'vite-node', 'dist', 'cli.mjs');
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise<[number, RunReport][]>((res, rej) => {
    const p = spawn(process.execPath, [bin, 'scripts/balance.ts', ...process.argv.slice(2), '--shard', `${i}/${n}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.on('close', (code) => (code === 0 ? res(JSON.parse(out)) : rej(new Error(`shard ${i} exited with ${code}`))));
  })));
  const reports: RunReport[] = [];
  for (const part of parts) for (const [k, r] of part) reports[k] = r;

  const rows = new Map<string, { j: Job; r: RunReport[] }>();
  all.forEach((j, k) => { const key = `${j.suite}|${j.row}`; const v = rows.get(key) ?? { j, r: [] }; v.r.push(reports[k]!); rows.set(key, v); });
  const mean = (r: RunReport[], f: (x: RunReport) => number) => r.reduce((s, x) => s + f(x), 0) / (r.length || 1);
  const sum = (r: RunReport[], f: (x: RunReport) => Record<string, number>) => { const m: Record<string, number> = {}; for (const x of r) for (const [k, v] of Object.entries(f(x))) m[k] = (m[k] ?? 0) + v; return m; };
  const short = (k: string) => k.replace(/^(crab|foe|boss)_/, '');
  const top = (m: Record<string, number>, total: number, n = 4) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${short(k)} ${total ? `${Math.round((v / total) * 100)}%` : v}`).join(', ');
  const summary = [...rows].map(([key, { j, r }]) => {
    const dmg = sum(r, (x) => x.damage), spent = sum(r, (x) => x.spentOn), total = Object.values(dmg).reduce((a, b) => a + b, 0);
    const perCoin = Object.fromEntries(Object.entries(dmg).filter(([k]) => k !== 'horn').map(([k, v]) => {
      // Damage of a branch is paid for by the base levels under it as well.
      const unit = k.replace(/_(a|b|base)$/, '');
      const cost = Object.entries(spent).filter(([x]) => x.startsWith(unit)).reduce((a, [, c]) => a + c, 0);
      const all = Object.entries(dmg).filter(([x]) => x.startsWith(unit)).reduce((a, [, d]) => a + d, 0);
      return [unit, Number((all / (cost || 1)).toFixed(1)), v];
    }));
    return {
      key, suite: j.suite, row: j.row, mode: j.mode, ref: j.ref, policy: j.policy, runs: r.length,
      win: mean(r, (x) => +x.win), hp: mean(r.filter((x) => x.win), (x) => x.nestHp), time: mean(r, (x) => x.time), cash: mean(r, (x) => x.cash), horn: mean(r, (x) => x.horn),
      wave: mean(r, (x) => x.wave), towers: mean(r, (x) => x.towers), boss: mean(r, (x) => x.bossTime), maxAlive: Math.max(...r.map((x) => x.maxAlive)),
      damage: top(dmg, total), perCoin, leaks: top(sum(r, (x) => x.leaks), 0),
      branches: top(r.flatMap((x) => x.branches).reduce<Record<string, number>>((m, b) => ({ ...m, [b]: (m[b] ?? 0) + 1 }), {}), 0, 6),
    };
  });
  const hash = createHash('sha256');
  for (const f of readdirSync('src/data').sort()) hash.update(readFileSync(join('src/data', f)));
  for (const f of readdirSync('src/sim').sort()) hash.update(readFileSync(join('src/sim', f)));
  hash.update(readFileSync('src/bot/bot.ts'));
  const configHash = hash.digest('hex').slice(0, 12);
  const brief = process.argv.includes('--brief');
  let last = '';
  for (const s of summary) {
    if (s.suite !== last) { console.log(`\n== ${s.suite}`); last = s.suite; }
    if (brief) { process.stdout.write(`${s.row} ${Math.round(s.win * 100)}%/${s.hp.toFixed(0)}hp/${Math.round(s.time)}s  `); continue; }
    console.log(`${s.row.padEnd(26)} thắng ${`${Math.round(s.win * 100)}%`.padStart(4)}  máu ${s.hp.toFixed(1).padStart(4)}  ${Math.round(s.time)}s  đợt ${s.wave.toFixed(1)}  cua ${s.towers.toFixed(1)}  dư ${Math.round(s.cash)}  còi ${s.horn.toFixed(1)}${s.boss ? `  trùm ${Math.round(s.boss)}s` : ''}  | ${s.damage} | lọt: ${s.leaks || 'không'} | ${s.branches}`);
  }
  console.log(`\nconfig ${configHash}, ${all.length} trận, ${((Date.now() - started) / 1000).toFixed(0)}s, node ${process.version}`);
  mkdirSync('artifacts', { recursive: true });
  const file = arg('out') ?? 'artifacts/balance.json';
  writeFileSync(file, JSON.stringify({ configHash, command: `npm run balance -- ${process.argv.slice(2).join(' ')}`.trim(), seeds, date: new Date().toISOString(), summary }, null, 1));
}
