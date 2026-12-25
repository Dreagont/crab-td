import type { KeyValueStore } from './profile';

export type LogName =
  | 'session' | 'battle_start' | 'place' | 'upgrade' | 'branch' | 'sell' | 'horn' | 'leak' | 'wave' | 'result'
  | 'retry' | 'quit' | 'pull' | 'skip_tutorial' | 'resume' | 'star_up' | 'skill' | 'economy' | 'speed' | 'captured';
interface Entry { t: number; name: LogName; data?: Record<string, unknown> }

const LIMIT = 4000;

/** Local, anonymous playtest log. Nothing leaves the browser unless the player exports the file. */
export class PlayLog {
  private entries: Entry[] = [];
  private readonly origin: number;
  private dirty = 0;

  constructor(private readonly storage: KeyValueStore | null, private readonly now: () => number, private readonly key = 'crab_td_v1.playlog', private readonly game = 'crab_td') {
    try { const raw: unknown = JSON.parse(storage?.getItem(this.key) ?? '[]'); if (Array.isArray(raw)) this.entries = raw as Entry[]; } catch { this.entries = []; }
    this.origin = now();
    this.add('session');
  }

  /** `t` is milliseconds since this page load, never a wall-clock time. */
  add(name: LogName, data?: Record<string, unknown>): void {
    this.entries.push({ t: Math.round(this.now() - this.origin), name, ...(data ? { data } : {}) });
    if (this.entries.length > LIMIT) this.entries.splice(0, this.entries.length - LIMIT);
    if (++this.dirty >= 25 || name === 'result' || name === 'quit') this.flush();
  }
  flush(): void { this.dirty = 0; try { this.storage?.setItem(this.key, JSON.stringify(this.entries)); } catch { /* the log is best effort */ } }
  get size(): number { return this.entries.length; }
  export(): string { return JSON.stringify({ game: this.game, schema: 1, entries: this.entries }, null, 1); }
  clear(): void { this.entries = []; this.flush(); }
}
