import { describe, expect, it } from 'vitest';
import { mergeManifest, type RawManifest } from '../src/render/merge';

const pic = (path: string) => ({ path, width: 8, height: 8 }), base = (): RawManifest => ({ version: 2, sources: { old: pic('old.png') }, assets: { crab_x_idle: { source: 'old', rect: [0, 0, 8, 8] } } });
const more: RawManifest = { sources: { fresh: pic('new.png'), lost: pic('gone.png') }, assets: { foe_y_idle: { source: 'fresh' }, foe_z_idle: { source: 'lost' }, foe_z_portrait: { alias: 'foe_z_idle' }, crab_x_idle: { source: 'fresh' } } };
const there = (p: string) => p !== 'gone.png';

describe('folding new art into the manifest', () => {
  it('takes what has a real picture, leaves out what rests on a missing one, and never overwrites without being told', () => {
    const r = mergeManifest(base(), more, there);
    expect(r.added).toEqual(['fresh', 'foe_y_idle']);
    expect(Object.keys(r.manifest.sources)).toEqual(['old', 'fresh']);
    expect(r.manifest.assets.crab_x_idle).toEqual({ source: 'old', rect: [0, 0, 8, 8] });
    expect(r.manifest.assets.foe_z_idle).toBeUndefined();
    expect(r.manifest.assets.foe_z_portrait).toBeUndefined();
    expect(r.refused).toHaveLength(4);
  });
  it('replaces an old picture only when the delivery says so, and a second run changes nothing', () => {
    const next = { ...more, assets: { ...more.assets, crab_x_idle: { source: 'fresh', replace: true } } };
    const one = mergeManifest(base(), next, there);
    expect(one.replaced).toEqual(['crab_x_idle']);
    expect(one.manifest.assets.crab_x_idle).toEqual({ source: 'fresh' });
    const two = mergeManifest(one.manifest, next, there);
    expect([two.added, two.replaced]).toEqual([[], []]);
    expect(two.manifest).toEqual(one.manifest);
  });
});
