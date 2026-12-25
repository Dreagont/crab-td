/**
 * npm run siege:balance [-- seeds]
 * Lets every bot plan play Crab Invasion without a screen. Bots show whether a plan can win, not whether it is fun.
 */
import { PLANS, playOut } from '../src/invasion/bot';

const seeds = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 10);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
for (const level of [1, 5]) {
  console.log(`\nCua cấp ${level}, ${seeds} seed mỗi dòng`);
  for (const plan of PLANS) {
    const lv = Object.fromEntries(['red', 'hermit', 'medic', 'bomb', 'thunder', 'galaxy'].map((c) => [c, level]));
    const runs = Array.from({ length: seeds }, (_, i) => playOut(plan, i + 1, lv)), won = runs.filter((r) => r.result.won), times = won.map((r) => r.result.seconds).sort((a, b) => a - b);
    const mark = (i: number) => { const v = runs.map((r) => r.marks[i]).filter((x): x is number => x !== undefined).sort((a, b) => a - b); return v.length ? clock(v[v.length >> 1]!) : '-'; };
    const all = runs[0]!.result.tally;
    console.log(`${plan.padEnd(6)} thắng ${String(Math.round((won.length / seeds) * 100)).padStart(3)}%  giữa ${times.length ? clock(times[times.length >> 1]!) : 'N/A '}  làng ${mark(0)}  cầu ${mark(1)}  đông nhất ${runs[0]!.full}  sát thương ${Object.entries(all).filter(([, t]) => t.damage || t.healed).map(([k, t]) => `${k} ${Math.round(t.damage || t.healed)}`).join(', ')}`);
  }
}
