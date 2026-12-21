type Child = Node | string | number | null | undefined | false;
type Props = Record<string, unknown>;

/** h('button.cta', { onclick }, 'Chơi') builds an element; falsy children are skipped. */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props?: Props | null, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag as K);
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style' && typeof v === 'object') for (const [p, val] of Object.entries(v as Record<string, string>)) el.style.setProperty(p, val);
    else if (k === 'class') el.className = `${el.className} ${String(v)}`.trim();
    else if (k === 'value' || k === 'checked' || k === 'disabled') Object.assign(el, { [k]: v });
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

/** Writes only when something changed, so the HUD can be refreshed every frame cheaply. */
export function setText(el: HTMLElement, text: string): void { if (el.textContent !== text) el.textContent = text; }
export function setVar(el: HTMLElement, name: string, value: string): void {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}
export function toggle(el: HTMLElement, cls: string, on: boolean): void { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); }
