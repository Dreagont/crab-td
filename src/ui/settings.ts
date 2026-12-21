import type { Quality, Settings } from '../meta/profile';
import type { App } from './app';
import { h } from './dom';

const QUALITY: [Quality, string][] = [['auto', 'Tự động'], ['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao']];

/** Shared by the lobby page and the pause menu. Every change is saved and heard at once. */
export function settingsForm(app: App, compact = false): HTMLElement {
  const s = app.settings;
  const slider = (key: 'master' | 'music' | 'sfx' | 'ambience', label: string) => {
    const out = h('output', null, `${Math.round(s[key] * 100)}`);
    return h('label.range', null, h('span', null, label), h('input', { type: 'range', min: 0, max: 100, step: 5, value: String(Math.round(s[key] * 100)), oninput: (e: Event) => { const v = Number((e.target as HTMLInputElement).value); out.textContent = String(v); app.setSettings({ [key]: v / 100 }); }, onchange: () => { if (key === 'sfx' || key === 'master') app.audio.cue('place'); } }), out);
  };
  const check = (key: 'muted' | 'shake' | 'reducedMotion' | 'numbers' | 'quickPlace' | 'meet', label: string, note?: string) =>
    h('label.check', null, h('input', { type: 'checkbox', checked: s[key], onchange: (e: Event) => app.setSettings({ [key]: (e.target as HTMLInputElement).checked } as Partial<Settings>) }), h('span', null, label, note ? h('small', null, note) : null));
  return h('div.settings', { class: compact ? 'compact' : '' },
    h('fieldset', null, h('legend', null, 'Âm thanh'), slider('master', 'Tổng'), slider('music', 'Nhạc'), slider('sfx', 'Hiệu ứng'), slider('ambience', 'Nền biển'), check('muted', 'Tắt hết tiếng')),
    h('fieldset', null, h('legend', null, 'Hình ảnh và điều khiển'),
      h('label.range', null, h('span', null, 'Chất lượng'), h('select', { onchange: (e: Event) => app.setSettings({ quality: (e.target as HTMLSelectElement).value as Quality }) }, QUALITY.map(([v, t]) => h('option', { value: v, selected: s.quality === v }, t))), h('output', null, '')),
      check('numbers', 'Hiện số sát thương'), check('shake', 'Rung nhẹ khi trùm tung chiêu'),
      check('reducedMotion', 'Giảm chuyển động', 'Tắt rung, nhún và sóng nước'), check('quickPlace', 'Đặt nhanh', 'Chạm vào bãi là đặt luôn, không hỏi lại'), check('meet', 'Dừng lại khi gặp địch mới', 'Hiện thẻ giới thiệu một lần cho mỗi loại')));
}
