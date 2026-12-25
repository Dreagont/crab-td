import '../fonts';
import '../style.css';
import './siege.css';
import { SiegeApp } from './app';
import { SiegeBot, type Policy } from './bot';

const app = new SiegeApp(document.querySelector<HTMLElement>('#app')!);
void app.start();
// Only for the browser tests: lets a bot play the running match through the same commands a player has.
if (new URLSearchParams(location.search).has('debug')) {
  let bot: SiegeBot | null = null, of = '';
  const autoplay = (policy: Policy, seconds: number) => {
    const m = app.battle!.match;
    if (of !== m.matchId || !bot) { bot = new SiegeBot(m, policy); of = m.matchId; }
    // Nobody watches these seconds, so their sparks are dropped; the end is left for the screen to hear.
    for (let i = 0; i < seconds * 20 && !m.over; i++) { bot.step(); m.step(); if (i % 20 === 19 && !m.over) m.drain(); }
  };
  Object.assign(window, { __siege: { app, autoplay } });
}
import.meta.hot?.on('crab:assets', () => void app.reloadArt());
