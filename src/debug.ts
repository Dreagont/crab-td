import { Bot, type BotOptions } from './bot/bot';
import type { App } from './ui/app';

/**
 * Test handle, loaded only with ?debug=1. The bot plays through the same public actions as the buttons;
 * nothing here edits money, hit points or the save.
 */
export function expose(app: App): void {
  const autoplay = (o: Partial<BotOptions> = {}, speed = 1) => {
    const s = app.battle;
    if (!s) throw new Error('no battle on screen');
    const bot = new Bot(s.battle, { policy: 'active', seed: 1, ...o });
    s.driver = () => bot.step();
    s.setSpeed(speed);
  };
  Object.assign(window, { __crab: { app, autoplay } });
}
