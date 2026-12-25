/**
 * npm run siege:balance [-- --stages 1,5 --seeds 4 --level 3 --delay 1 --caps 8,10,12 --set relief.every=12,scale.hp.1=0.1]
 * Every bot policy plays every stage of Crab Invasion with the crabs a player owns by then. Writes artifacts/invasion_balance.csv and .json.
 *
 * npm run siege:balance -- --campaign
 * One clean save walks all 20 stages, paid only by the matches it plays. Writes artifacts/invasion_campaign.json.
 *
 * Bots show whether a stage can be won, not whether it is fun.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { POLICIES, POLICY_NAME, csvOf, middle, runHeadless, type Policy, type Summary } from '../src/invasion/bot';
import { BASE, type Change } from '../src/invasion/config';
import { CRABS, type CrabId } from '../src/invasion/data';
import { newProfile, settle } from '../src/invasion/profile';
import { STAGES } from '../src/invasion/stages';

const has = (name: string) => process.argv.includes(`--${name}`);
const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const list = (name: string) => arg(name)?.split(',').map(Number).filter((n) => n > 0);
const stages = list('stages') ?? STAGES.map((s) => s.id), seeds = Number(arg('seeds') ?? 4), level = Number(arg('level') ?? 0), delay = Number(arg('delay') ?? 1), caps = list('caps') ?? [BASE.count];
const extra: Change[] = (arg('set') ?? '').split(',').filter(Boolean).map((s) => { const [path, to] = s.split('=') as [string, string]; return { path, from: null, to: to === 'true' ? true : to === 'false' ? false : Number(to) }; });
const clock = (s: number | null) => (s === null ? 'N/A' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
/** A squad that won every stage before this one about once. */
const levelAt = (stage: number) => Math.max(1, Math.min(20, Math.round(1 + (stage - 1) * 0.68)));
mkdirSync('artifacts', { recursive: true });

if (has('campaign')) {
  let p = newProfile();
  const log: unknown[] = [];
  console.log('màn  thử  đội                 cấp      thời gian sao  đội hình');
  for (const s of STAGES) {
    let tries = 0, won: { policy: Policy; seconds: number; stars: number; deck: CrabId[]; levels: number[] } | null = null;
    const lost: string[] = [];
    // The way a player goes on: try something else after a loss, and keep what the loss paid.
    while (!won && tries < 25) {
      const policy = (['adaptive', 'escort', 'greed', 'siege', 'rush'] as const)[tries % 5]!, levels = Object.fromEntries(p.unlockedIds.map((c) => [c, p.roster[c].level]));
      const run = runHeadless({ stage: s.id, policy, seed: 100 * s.id + ++tries, level: 1, levels, delay, owned: p.unlockedIds, ...(extra.length ? { changes: extra } : {}) });
      const paid = settle(p, { ...run.result, matchId: `c${s.id}.${tries}` })!;
      p = paid.profile;
      if (run.result.won) won = { policy, seconds: run.result.seconds, stars: paid.payout.stars, deck: run.result.deck, levels: run.result.deck.map((c) => run.result.levels[c]!) }; else lost.push(`${policy}@${run.result.where}`);
    }
    log.push({ stage: s.id, tries, lost, ...won });
    console.log(`${String(s.id).padStart(3)}  ${String(tries).padStart(3)}  ${(won ? POLICY_NAME[won.policy] : 'KHÔNG QUA').padEnd(18)} ${won ? `${Math.min(...won.levels)}-${Math.max(...won.levels)}`.padEnd(8) : ''.padEnd(8)} ${clock(won?.seconds ?? null).padEnd(9)} ${'*'.repeat(won?.stars ?? 0).padEnd(4)} ${won?.deck.map((c) => CRABS[c].name).join(', ') ?? ''}${lost.length ? `  | thua: ${lost.join(' ')}` : ''}`);
    if (!won) break;
  }
  writeFileSync('artifacts/invasion_campaign.json', `${JSON.stringify(log, null, 1)}\n`);
  process.exit(0);
}

const rows: Summary[] = [];
for (const cap of caps) {
  console.log(`\nTối đa ${cap} cua, ${seeds} seed mỗi ô, bot chậm tay tới ${delay}s${extra.length ? `, đổi ${extra.map((c) => `${c.path}=${String(c.to)}`).join(' ')}` : ''}`);
  console.log(`màn cấp ${POLICIES.map((p) => p.padEnd(17)).join('')}kẹt  đánh đau nhất`);
  for (const stage of stages) {
    const lv = level || levelAt(stage), cells: string[] = [], mine: Summary[] = [];
    const changes = [...extra, ...(cap === BASE.count ? [] : [{ path: 'count', from: BASE.count, to: cap }])];
    for (const policy of POLICIES) {
      const runs = Array.from({ length: seeds }, (_, i) => runHeadless({ stage, policy, seed: i + 1, level: lv, delay, tag: `cap${cap}`, ...(changes.length ? { changes } : {}) }).summary), won = runs.filter((r) => r.won);
      mine.push(...runs);
      cells.push(`${String(Math.round((won.length / seeds) * 100)).padStart(3)}% ${clock(middle(won.map((r) => r.seconds))).padEnd(5)} ${'*'.repeat(middle(won.map((r) => r.stars)) ?? 0).padEnd(6)}`);
    }
    rows.push(...mine);
    const worst = new Map<string, number>(); for (const r of mine) worst.set(r.worst, (worst.get(r.worst) ?? 0) + 1);
    console.log(`${String(stage).padStart(3)} ${String(lv).padStart(3)} ${cells.join('')}${String(Math.round(mine.reduce((n, r) => n + r.stuck, 0) / mine.length)).padStart(3)}%  ${[...worst].sort((a, b) => b[1] - a[1])[0]![0]}`);
  }
}
writeFileSync('artifacts/invasion_balance.csv', `${csvOf(rows)}\n`);
writeFileSync('artifacts/invasion_balance.json', `${JSON.stringify(rows, null, 1)}\n`);
