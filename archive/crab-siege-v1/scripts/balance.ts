import { STAGES, STAGE_IDS } from '../src/data/stages';
import type { AllyId, StageId } from '../src/data/types';
import { Battle } from '../src/sim/battle';
import { Bot, type BotStyle } from '../src/bot/bot';

/** Commons a player is guaranteed to own when first reaching each stage, at level 1. */
const COMMON: Record<StageId, AllyId[]> = {
  1: ['crab_brawler'],
  2: ['crab_brawler', 'crab_guard', 'crab_artillery'],
  3: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer'],
  4: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer'],
  5: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer'],
};
const SEEDS = 40;
const pct = (n: number) => `${Math.round((100 * n) / SEEDS)}%`.padStart(4);

for (const hero of [false, true]) {
  console.log(hero ? '\n== with hero ulti (owned after stage 3)' : '== commons Lv1, no hero');
  for (const id of STAGE_IDS) {
    if (hero && id < 4) continue;
    for (const style of ['active', 'sloppy', 'spam_brawler'] as BotStyle[]) {
      let wins = 0, hp = 0;
      const times: number[] = [];
      const reasons: Record<string, number> = {};
      for (let seed = 1; seed <= SEEDS; seed++) {
        const b = new Battle({ stage: STAGES[id], units: COMMON[id], levels: {}, hero: hero ? 'crab_eclipse' : null, seed });
        const bot = new Bot(style, seed, {
          spawn: (i) => b.spawn(i), ulti: () => b.castUlti(), wallet: () => b.upgradeWallet(),
        });
        while (!b.outcome && b.time < 400) { bot.update(b); b.step(); b.events.length = 0; }
        if (b.outcome === 'win') { wins++; hp += b.base.ally.hp; times.push(b.time); }
        else { const r = b.loseReason ?? 'stuck'; reasons[r] = (reasons[r] ?? 0) + 1; }
      }
      times.sort((a, b) => a - b);
      const t = times.length ? `${times[0]!.toFixed(0)}-${times[times.length >> 1]!.toFixed(0)}-${times.at(-1)!.toFixed(0)}s` : '-';
      console.log(`stage ${id} ${style.padEnd(13)} win ${pct(wins)}  min-med-max ${t.padEnd(13)} base left ${wins ? Math.round(hp / wins) : '-'}`, reasons);
    }
  }
}
