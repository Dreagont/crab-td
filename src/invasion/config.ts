import { CRABS, CRAB_IDS, FOES, FOE_KINDS, type CrabId, type CrabNumbers, type FoeKind, type FoeNumbers } from './data';

/** Every number a match reads that the Lab may change. A match never looks at the tables behind it. */
export interface Config {
  version: 2;
  crabs: Record<CrabId, CrabNumbers>;
  foes: Record<FoeKind, FoeNumbers>;
  economy: { start: number; rate: number[]; cap: number[]; price: number[] };
  /** Room for the squad: points, and crabs in sight. */
  pop: number; count: number;
  combos: boolean; catchUp: boolean; endless: boolean;
  /** Health and hit of stage n are base × (a + b × (n − 1)). */
  scale: { hp: [number, number]; hit: [number, number] };
  /** Troops a gate sends again while it stands; 0 turns them off. Nothing is paid for them. */
  relief: { every: number; count: number; most: number };
}

const CRAB_KEYS = ['cost', 'cd', 'pop', 'max', 'hp', 'hit', 'every', 'speed', 'range'] as const, FOE_KEYS = ['hp', 'hit', 'every', 'range'] as const;
const pick = <K extends string>(o: Record<K, number>, keys: readonly K[]): Record<K, number> => Object.fromEntries(keys.map((k) => [k, o[k]])) as Record<K, number>;

export const baseConfig = (): Config => ({
  version: 2,
  crabs: Object.fromEntries(CRAB_IDS.map((c) => [c, pick(CRABS[c], CRAB_KEYS)])) as Config['crabs'],
  foes: Object.fromEntries(FOE_KINDS.map((f) => [f, pick(FOES[f], FOE_KEYS)])) as Config['foes'],
  economy: { start: 200, rate: [10, 15, 20, 25, 30, 40], cap: [500, 800, 1200, 1600, 2000, 3000], price: [0, 200, 400, 600, 800, 1200] },
  pop: 20, count: 12, combos: true, catchUp: true, endless: false,
  scale: { hp: [0.75, 0.12], hit: [0.7, 0.05] },
  relief: { every: 0, count: 0, most: 0 },
});
export const BASE: Config = baseConfig();

/** Stable text of a config: same numbers, same text. */
const canon = (v: unknown): string => (Array.isArray(v) ? `[${v.map(canon).join()}]` : typeof v === 'object' && v ? `{${Object.keys(v).sort().map((k) => `${k}:${canon((v as Record<string, unknown>)[k])}`).join()}}` : JSON.stringify(v));
export function fnv(text: string): string { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); }
export const hashOf = (c: Config): string => fnv(canon(c));

export interface Change { path: string; from: unknown; to: unknown }
/** What differs from the shipped numbers, as `crabs.Red.hp`. */
export function diff(c: Config, base: Config = BASE): Change[] {
  const out: Change[] = [];
  const walk = (a: unknown, b: unknown, path: string) => {
    if (typeof b === 'object' && b) { for (const k of Object.keys(b)) walk((a as Record<string, unknown>)?.[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k); return; }
    if (a !== b) out.push({ path, from: b, to: a });
  };
  walk(c, base, '');
  return out;
}
export function patch(base: Config, changes: readonly Pick<Change, 'path' | 'to'>[]): Config {
  const c = structuredClone(base);
  for (const { path, to } of changes) {
    const keys = path.split('.'), last = keys.pop()!;
    let at: Record<string, unknown> = c as unknown as Record<string, unknown>;
    for (const k of keys) { if (!Object.hasOwn(at, k)) throw new Error(`Không có mục ${path}`); at = at[k] as Record<string, unknown>; }
    if (typeof at !== 'object' || !at || !Object.hasOwn(at, last)) throw new Error(`Không có mục ${path}`);
    at[last] = to;
  }
  return c;
}

/** Everything wrong with a config, in words. Empty means a match can run on it. */
export function problems(v: unknown): string[] {
  const out: string[] = [];
  const compare = (a: unknown, b: unknown, path: string) => {
    if (typeof b === 'object' && b) {
      if (typeof a !== 'object' || !a || Array.isArray(a) !== Array.isArray(b)) { out.push(`${path || 'config'}: thiếu hoặc sai kiểu`); return; }
      if (Array.isArray(b) && (a as unknown[]).length !== b.length) { out.push(`${path}: phải có ${b.length} số`); return; }
      for (const k of Object.keys(b)) compare((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k);
      for (const k of Object.keys(a)) if (!Object.hasOwn(b, k)) out.push(`${path ? `${path}.` : ''}${k}: mục lạ`);
    } else if (typeof a !== typeof b) out.push(`${path}: phải là ${typeof b === 'number' ? 'số' : 'có/không'}`);
    else if (typeof a === 'number' && (!Number.isFinite(a) || a < 0)) out.push(`${path}: số không hợp lệ`);
  };
  compare(v, BASE, '');
  if (out.length) return out;
  const c = v as Config;
  if (c.version !== 2) out.push('version: chỉ đọc được bản 2');
  for (const id of CRAB_IDS) {
    const n = c.crabs[id];
    if (n.hp < 1 || n.every < 0.1 || n.speed <= 0 || n.range <= 0) out.push(`${id}: máu, nhịp đánh, tốc độ và tầm phải lớn hơn 0`);
    if (!Number.isInteger(n.pop) || n.pop < 1 || !Number.isInteger(n.max) || n.max < 1) out.push(`${id}: điểm quân và số tối đa phải là số nguyên từ 1`);
    if (!Number.isInteger(n.cost)) out.push(`${id}: giá phải là số nguyên`);
    if (n.cost > Math.max(...c.economy.cap)) out.push(`${id}: giá ${n.cost} cao hơn ví lớn nhất`);
    if (n.pop > c.pop) out.push(`${id}: cần ${n.pop} điểm quân, trần chỉ có ${c.pop}`);
  }
  for (const f of FOE_KINDS) if (c.foes[f].hp < 1) out.push(`${f}: máu phải từ 1`);
  for (const list of [c.economy.rate, c.economy.cap, c.economy.price]) if (list.some((n) => !Number.isInteger(n))) out.push('economy: chỉ nhận số nguyên');
  for (let i = 1; i < 6; i++) if (c.economy.price[i]! > c.economy.cap[i - 1]!) out.push(`economy: ví cấp ${i} không đủ chứa giá cấp ${i + 1}`);
  if (!Number.isInteger(c.pop) || c.pop < 1 || c.pop > 60) out.push('pop: từ 1 tới 60');
  if (!Number.isInteger(c.count) || c.count < 1 || c.count > 40) out.push('count: từ 1 tới 40');
  return out;
}
