import type { MapDef } from '../data/types';
import type { Assets, Sprite } from '../render/assets';
import { ArtView } from '../ui/art';
import { BOSSES, BOSS_IDS, CRABS, CRAB_IDS, FOES, FOE_KINDS, type CrabId, type FoeDef, type FoeKind } from './data';
import { REGIONS, regionOf, type StageDef } from './stages';

/** Attack poses are drawn a little smaller in their cell than the walking ones. */
const GROW: Record<string, number> = { soldier_attack: 1.16, shieldman_attack: 1.1 };

/** Effects of this game's own pack, and the ones it borrows from the tower defense. */
const FX = ['fx_arrow', 'fx_cannonball', 'fx_mage_orb', 'fx_cannon_blast', 'fx_slam_shock', 'fx_mud_splat', 'fx_flame_breath', 'fx_phoenix_ember', 'fx_tentacle', 'fx_shadow_claw', 'fx_siege_shell'];
const BORROWED = ['fx_net_web', 'fx_frost_burst', 'fx_slash_dash', 'fx_void_orb', 'fx_tidal_wave', 'fx_sand_clock'];
export const DECOR: Record<StageDef['region'], readonly string[]> = {
  0: ['prop_palm', 'prop_shell_pile', 'prop_rock_reef', 'prop_coral_cluster', 'prop_driftwood'], 1: ['prop_hut', 'prop_crate_stack', 'prop_driftwood', 'prop_rock_mangrove', 'prop_lotus_cluster'],
  2: ['prop_ship_rib', 'prop_rock_wreck', 'prop_crate_stack', 'prop_driftwood', 'prop_palm'], 3: ['prop_rock_storm', 'prop_ruin_pillar', 'prop_coral_cluster', 'prop_rock_storm', 'prop_shell_pile'],
};

/** Pictures of one foe. Bosses and supports each name their poses a little differently. */
export function posesOf(kind: FoeKind, art: string = FOES[kind].art): string[] {
  if (kind === 'mender') return ['mender_walk_1', 'mender_walk_2', 'mender_work'];
  if (kind === 'barrel') return [art];
  const cls = FOES[kind].cls;
  if (cls === 'boss') return [`${art}_idle`, `${art}_attack`];
  if (kind === 'cart' || cls !== 'troop') return [art, `${art}_broken`];
  return [`${art}_walk_1`, `${art}_walk_2`, `${art}_attack`];
}
export const crabArt = (id: CrabId): string[] => ['idle', 'impact', 'portrait'].map((p) => `${CRABS[id].art}_${p}`);
/** The stage's own look of a foe: its region's castle, its region's boss. */
export const artOf = (def: Pick<FoeDef, 'art'>, stage: StageDef): string => (def.art === 'castle_core' ? regionOf(stage).castle : def.art);
export const faceOf = (kind: FoeKind, art: string): string => posesOf(kind, art)[0]!;

/** Every picture the whole game can ask for. */
export const wanted = (): string[] => [...new Set([
  ...CRAB_IDS.flatMap(crabArt), ...FOE_KINDS.flatMap((k) => posesOf(k)), ...BOSS_IDS.flatMap((b) => posesOf('king', BOSSES[b].art)), ...REGIONS.flatMap((r) => [r.scene, r.castle, `${r.castle}_broken`]),
  ...FX, ...BORROWED, ...Object.values(DECOR).flat(), 'prop_flag_crab', 'prop_flag_shell',
])];

/** Two packs behind one door: the invasion pack first, then the crabs and beach props of the tower defense. */
export class SiegeArt {
  private readonly views: { td: ArtView; own: ArtView };
  constructor(readonly td: Assets, readonly own: Assets) { this.views = { td: new ArtView(td), own: new ArtView(own) }; }

  async open(): Promise<void> { await Promise.all([this.td.open(), this.own.open()]); }
  async reload(): Promise<void> { await Promise.all([this.td.reload(), this.own.reload()]); }
  private pack(id: string): Assets { return this.own.entry(id) ? this.own : this.td; }

  /** Everything one match draws. Safe to ask again: a sheet is fetched once. */
  async load(stage: StageDef, deck: readonly CrabId[], foes: readonly { kind: FoeKind; art: string }[], progress: (k: number) => void = () => {}): Promise<void> {
    const r = regionOf(stage), ids = [
      ...deck.flatMap(crabArt), ...foes.flatMap((f) => posesOf(f.kind, f.art === 'castle_core' ? r.castle : f.art)), ...posesOf('soldier'), ...posesOf('mender'), ...(stage.twists.carts ? posesOf('cart') : []),
      ...FX, ...BORROWED, ...DECOR[stage.region], 'prop_flag_crab', 'prop_flag_shell', 'tile_path_sand', 'tile_path_plank', 'tile_path_mud', 'tile_path_slate', this.scene(stage),
    ];
    const parts = [this.td, this.own].map((a) => ({ a, list: a.sourcesOf(ids.filter((id) => this.pack(id) === a)), done: 0 })), all = Math.max(1, parts.reduce((n, p) => n + p.list.length, 0));
    await Promise.all(parts.map((p) => p.a.load(p.list, (done) => { p.done = done; progress(parts.reduce((n, o) => n + o.done, 0) / all); })));
  }
  private scene(s: StageDef): string { const r = regionOf(s); return this.pack(r.scene).entry(r.scene) ? r.scene : r.spare; }

  has(id: string): boolean { return this.pack(id).drawable(id); }
  sprite(id: string, size: number, o: { flip?: boolean; white?: boolean } = {}): Sprite {
    // An attack pose that never came is better played with the standing one than with a grey box.
    const at = this.has(id) ? id : this.has(id.replace(/_(impact|attack|work)$/, '_idle')) ? id.replace(/_(impact|attack|work)$/, '_idle') : id;
    return this.pack(at).sprite(at, size * (GROW[at] ?? 1), o);
  }
  /** A picture for the page. It fills in by itself once its sheet arrives. */
  picture(id: string, size: number, o: { cls?: string; alt?: string; flip?: boolean } = {}): HTMLCanvasElement { return (this.own.entry(id) ? this.views.own : this.views.td).picture(id, size, o); }
  portrait(c: CrabId, size: number, cls = ''): HTMLCanvasElement { return this.picture(`${CRABS[c].art}_portrait`, size, { cls }); }
  sceneUrl(id: string): string {
    const a = this.pack(id), s = a.manifest.sources.get(a.entry(id)?.source ?? '');
    return s ? `url("${new URL(`${import.meta.env.BASE_URL}assets/${a.pack}/${s.path}`, document.baseURI).href}")` : 'none';
  }
  regionUrl(region: number): string { const r = REGIONS[region]!; return this.sceneUrl(this.pack(r.scene).entry(r.scene) ? r.scene : r.spare); }

  /** The terrain painter asks for `arena_<look>`; it gets this region's scene. */
  ground(stage: StageDef): Assets {
    const scene = this.scene(stage), look = `arena_${regionOf(stage).look}`, a = this.pack(scene);
    return { image: (id: string) => (id === look ? a.image(a.entry(scene)?.source ?? scene) : this.td.image(id)), entry: (id: string) => this.td.entry(id) } as unknown as Assets;
  }
  /** Pictures the game wants and no pack has. */
  missing(): string[] { return wanted().filter((id) => !this.own.entry(id) && !this.td.entry(id)); }
  issues(): string[] { return [...this.own.issues, ...this.td.issues]; }
  onChange(fn: () => void): void { this.td.onChange(fn); this.own.onChange(fn); }
  trim(): void { this.td.trim(); this.own.trim(); }
}

/** The terrain painter only knows tower defense maps; this is the least of one. */
export const asMap = (s: StageDef): MapDef => ({ id: `siege_${s.id}`, name: s.name, biome: regionOf(s).look, routes: [[]], props: [] });
