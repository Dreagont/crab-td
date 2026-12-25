/** Game icons as vectors, so text and icons stay sharp at any size. Two-tone with a dark outline. */
const S = 'stroke="#141a2e" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
const L = (c = 'currentColor', w = 2.6) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

const ART = {
  sand_coin: `<path d="M12 2.5 20 7.2v9.6L12 21.5 4 16.8V7.2z" fill="#e2ad4c" ${S}/><path d="M12 6.2 16.8 9v6L12 17.8 7.2 15V9z" fill="#ffe49a"/><path d="M9.2 13.6c1.6 1.4 4 1.4 5.6 0M9.4 10.6h.1m5 0h.1" ${L('#8a4b12', 2)}/>`,
  coral_pearl: `<path d="M3 13c2.4 6 15.600 6 18 0-1 7.500-5 8.500-9 8.500S4 20.500 3 13z" fill="#ff8f7a" ${S}/><circle cx="12" cy="10.500" r="7" fill="#fbe3ef" ${S}/><path d="M8.600 9.600c.5-1.800 1.800-2.900 3.600-3" ${L('#fff', 2.2)}/>`,
  summon_ticket: `<path d="M2.500 7.500h19v3a2 2 0 0 0 0 4v3h-19v-3a2 2 0 0 0 0-4z" fill="#35c9b0" ${S}/><path d="m12 8.800 1.200 2.500 2.700.3-2 1.900.5 2.700-2.400-1.300-2.400 1.300.5-2.700-2-1.900 2.700-.3z" fill="#fff6dc"/>`,
  branch_a: `<path d="M12 21V13M12 13 5 6" ${L('#ffb545', 3)}/><path d="M12 13l7-7" ${L('#5d7890', 2.6)}/><path d="M3 10V4h6" ${L('#ffb545', 3)}/>`,
  branch_b: `<path d="M12 21V13M12 13l7-7" ${L('#8fd8ff', 3)}/><path d="M12 13 5 6" ${L('#5d7890', 2.6)}/><path d="M15 4h6v6" ${L('#8fd8ff', 3)}/>`,
  star: `<path d="m12 2.500 2.900 6.100 6.600.8-4.900 4.600 1.300 6.600-5.900-3.300-5.900 3.300 1.300-6.600L2.500 9.400l6.600-.8z" fill="#ffd34d" ${S}/>`,
  star_empty: `<path d="m12 2.500 2.900 6.100 6.600.8-4.900 4.600 1.300 6.600-5.900-3.300-5.900 3.300 1.300-6.600L2.500 9.400l6.600-.8z" fill="#1d3248" stroke="#5d7890" stroke-width="2" stroke-linejoin="round"/>`,
  shell_horn: `<path d="M3 13c0-6 5-10 11-10 4 0 7 2.500 7 6.500 0 5-4 5.500-6 8.500-1 1.600-2.600 3.500-5 3.500-4 0-7-4-7-8.500z" fill="#f6d9b4" ${S}/><path d="M8 12.500c.5-3 3-5 6-4.800M10.500 15c.4-2 2-3.300 4-3.300" ${L('#c9744a', 2.2)}/><path d="M3.400 16c2 .2 4 2 4.600 5" ${L('#c9744a', 2)}/>`,
  heart: `<path d="M12 20.500C5 15.500 2.500 12 2.500 8.500 2.500 5.500 4.800 3.500 7.300 3.500c2 0 3.700 1.200 4.700 3 1-1.800 2.700-3 4.700-3 2.500 0 4.800 2 4.800 5 0 3.500-2.500 7-9.500 12z" fill="#ff6f5e" ${S}/><path d="M6 8.200c.2-1 .9-1.700 1.800-1.800" ${L('#ffd0c6', 2.2)}/>`,
  encyclopedia: `<path d="M3 4.500c3-1.300 6.200-1.200 9 .8 2.800-2 6-2.100 9-.8v14c-3-1.300-6.200-1.200-9 .8-2.800-2-6-2.100-9-.8z" fill="#f6e7c4" ${S}/><path d="M12 5.500v13.500" ${L('#141a2e', 2)}/><path d="M6 9h3M6 12.500h3M15 9h3M15 12.500h3" ${L('#b98a4c', 1.8)}/>`,
  upgrade: `<path d="M12 2.500 21 11h-5v4H8v-4H3z" fill="#8ef0a0" ${S}/><path d="M8 18.500h8v3H8z" fill="#8ef0a0" ${S}/>`,
  sell: `<path d="M12.500 3H21v8.500L11 21.500 2.500 13z" fill="#ffb06b" ${S}/><circle cx="17" cy="7" r="1.700" fill="#141a2e"/><path d="m8.500 12.500 3 3" ${L('#8a4b12', 2)}/>`,
  lock: `<path d="M7 11V8a5 5 0 0 1 10 0v3" ${L('#b9c4dc', 2.6)}/><path d="M4.500 10.500h15v10.500h-15z" fill="#b9c4dc" ${S}/><path d="M12 14.500v2.500" ${L('#141a2e', 2.6)}/>`,
  play: `<path d="M6 3.500 20 12 6 20.500z" fill="currentColor"/>`,
  pause: `<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/>`,
  speed: `<path d="M3 5l8 7-8 7zM12 5l8 7-8 7z" fill="currentColor"/>`,
  gear: `<path d="M10 2.500h4l.6 2.900 2 1.100 2.800-1 2 3.500-2.200 2v2l2.200 2-2 3.500-2.800-1-2 1.100-.6 2.900h-4l-.6-2.900-2-1.100-2.800 1-2-3.500 2.200-2v-2l-2.200-2 2-3.500 2.800 1 2-1.100z" fill="currentColor"/><circle cx="12" cy="12" r="3.200" fill="#16283f"/>`,
  back: `<path d="M14.500 4 6.500 12l8 8" ${L('currentColor', 3.2)}/>`,
  close: `<path d="m5.500 5.500 13 13m0-13-13 13" ${L('currentColor', 3)}/>`,
  check: `<path d="m4 12.500 5.500 5.500L20 6.500" ${L('currentColor', 3.4)}/>`,
  sound: `<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16.500 8.500c2 2 2 5 0 7M19 6c3.300 3.300 3.300 8.700 0 12" ${L()}/>`,
  mute: `<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="m16 9.500 5 5m0-5-5 5" ${L()}/>`,
  skull: `<path d="M12 2.500c5.500 0 9 3.600 9 8.300 0 2.800-1.300 4.500-3 5.700v4h-12v-4c-1.700-1.200-3-2.900-3-5.700 0-4.700 3.500-8.300 9-8.300z" fill="#ffd0c6" ${S}/><circle cx="8.500" cy="11" r="2.200" fill="#141a2e"/><circle cx="15.500" cy="11" r="2.200" fill="#141a2e"/><path d="M10 17.500v2.500m4-2.500v2.500" ${L('#141a2e', 1.8)}/>`,
  target: `<circle cx="12" cy="12" r="8" ${L()}/><path d="M12 1.500v5M12 17.500v5M1.500 12h5M17.500 12h5" ${L()}/>`,
  gift: `<path d="M3.500 10h17v11h-17z" fill="#ff8f7a" ${S}/><path d="M2.500 6.500h19V11h-19z" fill="#ffb06b" ${S}/><path d="M12 6.500V21M12 6.500C9 2 5.500 3 7.500 6.500M12 6.500C15 2 18.500 3 16.500 6.500" ${L('#fff6dc', 2.2)}/>`,
  trophy: `<path d="M7 3.500h10V9a5 5 0 0 1-10 0z" fill="#ffd34d" ${S}/><path d="M7 5H3.500c0 3.500 1.500 5 3.800 5M17 5h3.500c0 3.500-1.500 5-3.800 5" ${L('#e2ad4c', 2.2)}/><path d="M10.500 14h3v3h3v3.500h-9V17h3z" fill="#e2ad4c" ${S}/>`,
  map: `<path d="m2.500 5.500 6-2.500 7 2.500 6-2.500v15.500l-6 2.500-7-2.500-6 2.500z" fill="#8fd8c8" ${S}/><path d="M8.500 3v15.500M15.500 5.500V21" ${L('#141a2e', 1.8)}/>`,
  shard: `<path d="M12 2.500 18.500 9 14 21.500H9L5 10z" fill="#c9a6ff" ${S}/><path d="M12 2.500 11 12l-6-2M11 12l7.500-3M11 12l-1.500 9" ${L('#7a55b8', 1.6)}/>`,
  save: `<path d="M4 3.500h13L20.500 7v13.500H4z" fill="#8fd8c8" ${S}/><path d="M8 3.500h7v5H8zM7.500 13h9.500v7.500H7.500z" fill="#f6e7c4" ${S}/>`,
  shield: `<path d="M12 2.500 20.500 5.500v6c0 5-3.500 8.500-8.500 10.500-5-2-8.500-5.500-8.500-10.500v-6z" fill="#8fd8ff" ${S}/><path d="M12 19V6M12 19 7 8M12 19l5-11" ${L('#2f6592', 1.8)}/>`,
  crab: `<path d="M4 14 8 8l4 2 4-2 4 6-3.500 5.500h-9z" fill="#ff6f5e" ${S}/><path d="M4 9.500C1.500 7 3 3 6.500 4M20 9.500C22.500 7 21 3 17.500 4" ${L('#ff6f5e', 3)}/><circle cx="10" cy="14" r="1.300" fill="#141a2e"/><circle cx="14" cy="14" r="1.300" fill="#141a2e"/>`,
} as const;
export type IconName = keyof typeof ART;
export const ICON_NAMES = Object.keys(ART) as IconName[];

const parsed = new Map<IconName, SVGSVGElement>();
export function icon(name: IconName, cls = ''): SVGSVGElement {
  let base = parsed.get(name);
  if (!base) {
    base = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true">${ART[name]}</svg>`, 'image/svg+xml').documentElement as unknown as SVGSVGElement;
    parsed.set(name, base);
  }
  const el = document.importNode(base, true);
  el.setAttribute('class', `icon ${cls}`.trim());
  return el;
}
