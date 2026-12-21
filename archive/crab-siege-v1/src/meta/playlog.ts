import type { KeyValueStore } from './profile';

export type LogName =
  | 'session' | 'battle_start' | 'first_spawn' | 'first_guard' | 'first_ult' | 'spawn' | 'wallet_up'
  | 'result' | 'retry' | 'roll' | 'equip' | 'upgrade' | 'next_stage';

interface Entry { t: number; name: LogName; data?: Record<string, unknown> }

const KEY = 'crab_siege.playlog';
const LIMIT = 3000;

/** Local, anonymous playtest log. Nothing leaves the browser unless the player exports the file. */
export class PlayLog {
  private entries: Entry[] = [];
  private readonly origin: number;

  constructor(private readonly storage: KeyValueStore | null, private readonly now: () => number) {
    try {
      const raw: unknown = JSON.parse(storage?.getItem(KEY) ?? '[]');
      if (Array.isArray(raw)) this.entries = raw as Entry[];
    } catch { this.entries = []; }
    this.origin = now();
    this.add('session');
  }

  /** `t` is milliseconds since this page load, never a wall-clock time. */
  add(name: LogName, data?: Record<string, unknown>): void {
    this.entries.push({ t: Math.round(this.now() - this.origin), name, ...(data ? { data } : {}) });
    if (this.entries.length > LIMIT) this.entries.splice(0, this.entries.length - LIMIT);
    try { this.storage?.setItem(KEY, JSON.stringify(this.entries)); } catch { /* log is best effort */ }
  }

  get size(): number { return this.entries.length; }
  export(): string { return JSON.stringify({ game: 'crab_siege', schema: 1, entries: this.entries }, null, 2); }
  clear(): void { this.entries = []; try { this.storage?.removeItem(KEY); } catch { /* best effort */ } }
}
