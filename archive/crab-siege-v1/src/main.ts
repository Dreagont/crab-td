import '@fontsource/baloo-2/vietnamese-600.css';
import '@fontsource/baloo-2/vietnamese-800.css';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/baloo-2/latin-ext-600.css';
import '@fontsource/baloo-2/latin-ext-800.css';
import './style.css';
import { fighterDef } from './data/units';
import { App } from './ui/app';

const app = new App(document.querySelector<HTMLElement>('#app')!);
void app.start();

if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) Object.assign(window, { __crab: app, __crabDef: fighterDef });
import.meta.hot?.on('crab:assets', () => void app.reloadAssets());
