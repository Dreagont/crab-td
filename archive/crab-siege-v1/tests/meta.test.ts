import { describe, expect, it } from 'vitest';
import { BANNER } from '../src/data/rules';
import { ALLIES } from '../src/data/units';
import type { AllyId } from '../src/data/types';
import { newProfile, parseProfile, PROFILE_KEY, ProfileStore, type KeyValueStore } from '../src/meta/profile';
import { claimWin, equip, isUnlocked, nextStage, pickFromBanner, roll, unequip, upgrade } from '../src/meta/progression';

const memory = (initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } => ({
  data: { ...initial },
  getItem(k) { return this.data[k] ?? null; },
  setItem(k, v) { this.data[k] = v; },
  removeItem(k) { delete this.data[k]; },
});
const afterStage1 = () => claimWin(newProfile(1), 1, 'a')!.profile;

describe('banner', () => {
  it('adds up to 100 and leaves out the hero and the frost crab', () => {
    expect(BANNER.reduce((s, e) => s + e.pct, 0)).toBe(100);
    expect(BANNER.map((e) => e.id)).not.toContain('crab_eclipse');
    expect(BANNER.map((e) => e.id)).not.toContain('crab_frost');
  });

  it('maps the whole range onto the published rates', () => {
    const seen: Partial<Record<AllyId, number>> = {};
    for (let i = 0; i < 10000; i++) { const id = pickFromBanner(i / 10000); seen[id] = (seen[id] ?? 0) + 1; }
    for (const e of BANNER) expect(seen[e.id]).toBe(e.pct * 100);
  });

  it('seeded rolls match the rates and repeat exactly', () => {
    const play = () => {
      let p = { ...newProfile(1234), tickets: 20000 };
      const got: Partial<Record<AllyId, number>> = {};
      for (let i = 0; i < 20000; i++) { const r = roll(p)!; p = r.profile; got[r.result.unit] = (got[r.result.unit] ?? 0) + 1; }
      return got;
    };
    const a = play();
    expect(play()).toEqual(a);
    for (const e of BANNER) expect(Math.abs(a[e.id]! / 200 - e.pct)).toBeLessThan(1.2);
  });
});

describe('rewards', () => {
  it('pays a first clear once, then the fixed replay reward, and one claim per run', () => {
    let p = afterStage1();
    expect(p.tutorialTicket).toBe('pending');
    expect(p.squad).toContain('crab_guard');
    const win = claimWin(p, 2, 'b')!;
    p = win.profile;
    expect([p.tickets, p.pearls]).toEqual([2, 30]);
    expect(p.owned).toContain('crab_hexer');
    expect(claimWin(p, 2, 'b')).toBeNull();
    const again = claimWin(p, 2, 'c')!;
    expect(again.reward).toMatchObject({ firstClear: false, tickets: 0, pearls: 8, newUnits: [] });
    expect(again.profile.tickets).toBe(2);
  });

  it('unlocks stages in order', () => {
    const p = afterStage1();
    expect(isUnlocked(p, 2)).toBe(true);
    expect(isUnlocked(p, 3)).toBe(false);
    expect(nextStage(p)).toBe(2);
  });

  it('the tutorial ticket always gives the artillery crab, once', () => {
    const first = roll(afterStage1())!;
    expect(first.result).toMatchObject({ unit: 'crab_artillery', tutorial: true, duplicate: false });
    expect(first.profile.tutorialTicket).toBe('used');
    expect(first.profile.equipNudge).toBe(true);
    expect(roll(first.profile)).toBeNull();
    expect(claimWin(first.profile, 1, 'z')!.reward.tutorialTicket).toBe(false);
    expect(equip(first.profile, 'crab_artillery')!.equipNudge).toBe(false);
  });

  it('turns duplicates into pearls by rarity', () => {
    for (let seed = 0; seed < 60; seed++) {
      const p = { ...newProfile(seed), tickets: 1, owned: Object.keys(ALLIES) as AllyId[] };
      const r = roll(p)!;
      const expected = { common: 12, rare: 24, epic: 40, mythic: 0 }[ALLIES[r.result.unit].rarity];
      expect(r.result).toMatchObject({ duplicate: true, pearls: expected });
      expect(r.profile.owned).toHaveLength(p.owned.length);
      expect(r.profile.pearls).toBe(expected);
    }
  });
});

describe('upgrade and squad', () => {
  it('costs 25 then 45, stops at Lv3, and gives one ticket the first time only', () => {
    let p = { ...newProfile(1), pearls: 100 };
    const a = upgrade(p, 'crab_brawler')!;
    expect([a.profile.pearls, a.profile.tickets, a.bonusTickets]).toEqual([75, 1, 1]);
    const b = upgrade(a.profile, 'crab_brawler')!;
    expect([b.profile.pearls, b.profile.tickets, b.profile.levels.crab_brawler]).toEqual([30, 1, 3]);
    expect(upgrade(b.profile, 'crab_brawler')).toBeNull();
    p = { ...p, pearls: 24 };
    expect(upgrade(p, 'crab_brawler')).toBeNull();
    expect(upgrade({ ...p, pearls: 99 }, 'crab_storm')).toBeNull();
  });

  it('never holds a unit twice, keeps the hero in its own slot and one crab in the squad', () => {
    const owned: AllyId[] = ['crab_brawler', 'crab_guard', 'crab_eclipse'];
    let p = { ...newProfile(1), owned };
    p = equip(p, 'crab_guard')!;
    expect(equip(p, 'crab_guard')).toBeNull();
    p = equip(p, 'crab_guard', 0)!;
    expect(p.squad).toEqual(['crab_guard', 'crab_brawler', null, null]);
    p = equip(p, 'crab_eclipse')!;
    expect(p.hero).toBe('crab_eclipse');
    expect(p.squad).not.toContain('crab_eclipse');
    p = unequip(p, 'crab_guard')!;
    expect(unequip(p, 'crab_brawler')).toBeNull();
    expect(equip(p, 'crab_storm')).toBeNull();
  });
});

describe('save', () => {
  it('a reload keeps the roll: no ticket back, no second reward', () => {
    const disk = memory();
    const s1 = new ProfileStore(disk, () => 5);
    s1.commit(afterStage1());
    s1.commit(roll(s1.get())!.profile);
    const s2 = new ProfileStore(disk, () => 999);
    expect(s2.get()).toEqual(s1.get());
    expect(roll(s2.get())).toBeNull();
    expect(claimWin(s2.get(), 1, 'a')).toBeNull();
  });

  it('a pending tutorial ticket survives a reload', () => {
    const disk = memory();
    new ProfileStore(disk, () => 5).commit(afterStage1());
    expect(new ProfileStore(disk, () => 6).get().tutorialTicket).toBe('pending');
  });

  it('a reload cannot change the next random roll', () => {
    const disk = memory();
    const s = new ProfileStore(disk, () => 5);
    s.commit({ ...newProfile(77), tickets: 3 });
    const next = roll(s.get())!.result.unit;
    expect(roll(new ProfileStore(disk, () => 1).get())!.result.unit).toBe(next);
  });

  it.each(['', '{', 'null', '[]', '"x"', '{"version":99}', '{"version":"1"}'])('falls back on broken data %j', (text) => {
    const p = new ProfileStore(memory({ [PROFILE_KEY]: text }), () => 3).get();
    expect(p).toEqual(newProfile(3));
  });

  it('repairs individual bad fields and keeps the good ones', () => {
    const p = parseProfile({
      version: 1, started: true, owned: ['crab_guard', 'nope', 'crab_guard'], levels: { crab_guard: 99, crab_brawler: -4 },
      squad: ['crab_guard', 'crab_guard', 'crab_storm', 5, 'x'], hero: 'crab_eclipse', cleared: [1, 2, 4],
      tickets: -5, pearls: 12.9, settings: { volume: 7, muted: true },
    }, 1);
    expect(p.owned).toEqual(['crab_brawler', 'crab_guard']);
    expect(p.levels).toEqual({ crab_brawler: 1, crab_guard: 3 });
    expect(p.squad).toEqual(['crab_guard', null, null, null]);
    expect(p.hero).toBeNull();
    expect(p.cleared).toEqual([1, 2]);
    expect([p.tickets, p.pearls]).toEqual([0, 12]);
    expect(p.tutorialTicket).toBe('pending');
    expect(p.settings).toMatchObject({ volume: 0.6, muted: true, shake: true });
  });

  it('keeps playing when storage throws', () => {
    const broken: KeyValueStore = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); }, removeItem() {} };
    const s = new ProfileStore(broken, () => 1);
    s.commit({ ...newProfile(1), pearls: 9 });
    expect(s.get().pearls).toBe(9);
    expect(s.persistent).toBe(false);
  });
});
