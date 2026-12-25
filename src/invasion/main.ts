import '../fonts';
import '../style.css';
import './siege.css';
import { SiegeApp } from './app';

const app = new SiegeApp(document.querySelector<HTMLElement>('#app')!);
void app.start();
// Only for the browser tests: lets a bot play the running match through the same actions a player has.
if (new URLSearchParams(location.search).has('debug')) void import('./bot').then(({ SiegeBot }) => {
  let bot: InstanceType<typeof SiegeBot> | null = null, of = '';
  const autoplay = (plan: ConstructorParameters<typeof SiegeBot>[1], seconds: number) => {
    const m = app.match;
    if (of !== m.matchId || !bot) { bot = new SiegeBot(m, plan); of = m.matchId; }
    for (let i = 0; i < seconds * 30 && !m.over; i++) { m.drain(); bot.step(); m.step(); }
  };
  (window as unknown as { __siege: unknown }).__siege = { app, autoplay };
});
import.meta.hot?.on('crab:assets', () => void app.reloadArt());
