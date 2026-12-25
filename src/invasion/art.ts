import type { Biome, MapDef } from '../data/types';
import type { Assets, Sprite } from '../render/assets';
import { CRABS, CRAB_IDS, type StageDef } from './data';

/** Attack poses are drawn a little smaller in their cell than the walking ones. */
const GROW: Record<string, number> = { soldier_attack: 1.16, shieldman_attack: 1.1 };

/** Two packs behind one door: the invasion pack first, then the crabs and beach props of the tower defense. */
export class SiegeArt {
  constructor(readonly td: Assets, readonly own: Assets) {}

  async open(stage: StageDef, biome: Biome, progress: (k: number) => void): Promise<void> {
    await Promise.all([this.td.open(), this.own.open()]);
    const ids = [...CRAB_IDS.map((c) => `${CRABS[c].art}_base_idle`), ...stage.decor.map((d) => `prop_${d.id}`), 'tile_path_sand', `arena_${biome}`];
    const sheets = [...this.own.manifest.sources.keys()].filter((s) => !/^(arena|menu)_/.test(s)), done = [0, 0], all = [1, 1];
    const tell = (i: number) => (a: number, b: number) => { done[i] = a; all[i] = b; progress((done[0]! + done[1]!) / (all[0]! + all[1]!)); };
    await Promise.all([this.td.load(this.td.sourcesOf(ids), tell(0)), this.own.load(sheets, tell(1))]);
  }
  has(id: string): boolean { return this.own.drawable(id); }
  sprite(id: string, size: number, o: { flip?: boolean; white?: boolean } = {}): Sprite {
    const px = size * (GROW[id] ?? 1);
    return this.own.entry(id) ? this.own.sprite(id, px, o) : this.td.sprite(id, px, o);
  }
  trim(): void { this.td.trim(); this.own.trim(); }
}

/** The terrain painter only knows tower defense maps; this is the least of one. */
export const asMap = (s: StageDef): MapDef => ({ id: `siege_${s.id}`, name: s.name, biome: 'reef', routes: [s.route], props: [] });
