import './fonts';
import './style.css';
import { App } from './ui/app';

const app = new App(document.querySelector<HTMLElement>('#app')!);
void app.start().then(async () => {
  if (app.debug) (await import('./debug')).expose(app);
});
// Art dropped into public/assets/td shows up without a page reload while developing.
import.meta.hot?.on('crab:assets', () => void app.assets.reload());
