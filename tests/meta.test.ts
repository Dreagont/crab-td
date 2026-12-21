import { describe, expect, it } from 'vitest';
import { PITY } from '../src/data/rules';
import type { UnitId } from '../src/data/types';
import { UNITS } from '../src/data/units';
import { lossAdvice } from '../src/meta/advice';
import { PlayLog } from '../src/meta/playlog';
import { BACKUP_KEY, OLD_SAVE_KEY, ProfileStore, SAVE_KEY, newProfile, parseProfile, type KeyValueStore, type Profile } from '../src/meta/profile';
import { buySand, buySkin, isOpen, noteBranch, pull, roll, settle, starsFor, toggleSquad, type Finished } from '../src/meta/progression';
import { standoff } from './helpers';

const won = (o: Partial<Finished> = {}): Finished => ({ runId: 'r1', mode: 'campaign', ref: 1, win: true, nestHp: 20, clearedWaves: 6, seed: 1, squad: ['crab_brawler'], ...o });
const at = (cleared: number, o: Partial<Profile> = {}): Profile => ({ ...newProfile(7), stars: Array.from({ length: 20 }, (_, i) => (i < cleared ? 1 : 0)), ...o });
function memory(init: Record<string, string> = {}): KeyValueStore & { data: Map<string, string>; full: boolean } {
  const data = new Map(Object.entries(init));
  return { data, full: false, getItem: (k) => data.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error('QuotaExceeded'); data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
}

describe('rewards', () => {
  it('first clear of stage 1 with three stars: 50 + 30 pearls, 2 + 2 tickets, Pháo and Khiên', () => {
    const out = settle(newProfile(1), won())!;
    expect(out.rewards).toMatchObject({ stars: 3, newStars: 3, firstClear: { pearls: 50, tickets: 2 }, starPearls: 30, replayPearls: 0, achievements: ['win1'] });
    expect([out.profile.pearls, out.profile.tickets]).toEqual([80, 4]);
    expect(out.profile.owned).toEqual(['crab_brawler', 'crab_artillery', 'crab_guard']);
    expect(out.profile.squad).toEqual(['crab_brawler', 'crab_artillery', 'crab_guard']);
  });
  it('the same battle never pays twice', () => {
    const once = settle(newProfile(1), won())!.profile;
    expect(settle(once, won())).toBeNull();
  });
  it('a better replay pays only for the new stars plus 12 pearls; a worse one only the 12', () => {
    const first = settle(newProfile(1), won({ nestHp: 5 }))!.profile;
    expect(first.stars[0]).toBe(1);
    const better = settle(first, won({ runId: 'r2', nestHp: 20 }))!;
    expect([better.rewards.starPearls, better.rewards.replayPearls, better.rewards.firstClear]).toEqual([20, 12, null]);
    const worse = settle(better.profile, won({ runId: 'r3', nestHp: 1 }))!;
    expect(worse.profile.pearls - better.profile.pearls).toBe(12);
    expect(worse.profile.stars[0]).toBe(3);
  });
  it('a loss pays nothing in the campaign, but endless pays 5 per cleared wave up to 150', () => {
    const lost = settle(newProfile(1), won({ win: false, nestHp: 0 }))!.profile;
    expect([lost.pearls, lost.tickets, lost.stars[0]]).toEqual([0, 0, 0]);
    const run = (w: number) => settle(at(10), won({ mode: 'endless', ref: 0, win: false, clearedWaves: w }))!.rewards.endlessPearls;
    expect([run(0), run(7), run(30), run(60)]).toEqual([0, 35, 150, 150]);
  });
  it('gives Băng at 10, Sấm at 15, Nhật Thực at 20, and as shards if already owned', () => {
    const grants = ([10, 15, 20] as const).map((n) => settle(at(n - 1), won({ ref: n }))!.rewards.gains.map((g) => g.unit));
    expect(grants).toEqual([['crab_frost'], ['crab_storm'], ['crab_eclipse']]);
    const again = settle(at(9, { owned: ['crab_brawler', 'crab_frost'] }), won({ ref: 10 }))!;
    expect(again.rewards.gains).toEqual([{ unit: 'crab_frost', duplicate: true, shards: 10, pearls: 10 }]);
  });
  it('stars: 20 / 15 / any, and 10 / 8 / any for Kỳ Cựu', () => {
    expect([20, 19, 15, 14, 1].map((hp) => starsFor('campaign', hp))).toEqual([3, 2, 2, 1, 1]);
    expect([10, 9, 8, 7].map((hp) => starsFor('veteran', hp))).toEqual([3, 2, 2, 1]);
  });
  it('opens stages one at a time and modes at their stage', () => {
    expect([1, 2, 3].map((s) => isOpen.stage(at(1), s))).toEqual([true, true, false]);
    expect([isOpen.endless(at(9)), isOpen.endless(at(10)), isOpen.veteran(at(19)), isOpen.veteran(at(20)), isOpen.challenge(at(3), 1), isOpen.challenge(at(4), 1)]).toEqual([false, true, false, true, false, true]);
  });
});

describe('summoning', () => {
  it('guarantees a Hiếm on the 21st roll after 20 misses, and Nhật Thực on the 81st', () => {
    for (let s = 0; s < 200; s++) {
      const r = roll(s, { rare: PITY.rare, mythic: 30 });
      expect(r.used).toBe('rare'); expect(UNITS[r.unit].rarity).not.toBe('common'); expect(r.pity.rare).toBe(0);
      expect(roll(s, { rare: PITY.rare - 1, mythic: 30 }).used).toBe('none');
      const m = roll(s, { rare: 0, mythic: PITY.mythic });
      expect([m.unit, m.used, m.pity]).toEqual(['crab_eclipse', 'mythic', { rare: 0, mythic: 0 }]);
    }
  });
  it('matches the published odds over 200,000 rolls without guarantees, within half a point', () => {
    const n: Partial<Record<UnitId, number>> = {};
    let rng = 12345;
    for (let i = 0; i < 200_000; i++) { const r = roll(rng, { rare: 0, mythic: 0 }); rng = r.rng; n[r.unit] = (n[r.unit] ?? 0) + 1; }
    const pct = (u: UnitId) => (n[u]! / 200_000) * 100;
    for (const [u, want] of [['crab_brawler', 20], ['crab_guard', 20], ['crab_frost', 9], ['crab_sand', 7], ['crab_storm', 3], ['crab_eclipse', 1]] as const) expect(Math.abs(pct(u) - want)).toBeLessThan(0.5);
  });
  it('charges before rolling, refuses when short, and turns copies into 5 shards and 10 pearls', () => {
    expect(pull(newProfile(1), 'ticket', 1)).toBeNull();
    expect(pull({ ...newProfile(1), pearls: 999 }, 'pearl', 10)).toBeNull();
    const all = { ...newProfile(3), owned: Object.keys(UNITS) as UnitId[], tickets: 10 };
    const out = pull(all, 'ticket', 10)!;
    expect(out.profile.tickets).toBe(0);
    expect(out.profile.pearls).toBe(100);
    expect(out.pulls.every((p) => p.duplicate)).toBe(true);
    for (const p of out.pulls) expect(p.shards).toBe({ common: 5, rare: 10, epic: 20, mythic: 40 }[UNITS[p.unit].rarity]);
  });
  it('reloading cannot re-roll: the same saved state gives the same crabs', () => {
    const p = { ...newProfile(99), tickets: 10 };
    expect(pull(p, 'ticket', 10)!.pulls).toEqual(pull(p, 'ticket', 10)!.pulls);
    const a = pull(p, 'ticket', 5)!, b = pull(a.profile, 'ticket', 5)!;
    expect([...a.pulls, ...b.pulls].map((x) => x.unit)).toEqual(pull(p, 'ticket', 10)!.pulls.map((x) => x.unit));
  });
  it('sells Lưỡi Cát for 300 after stage 8, once', () => {
    expect(buySand(at(7, { pearls: 900 }))).toBeNull();
    expect(buySand(at(8, { pearls: 299 }))).toBeNull();
    const out = buySand(at(8, { pearls: 900 }))!.profile;
    expect(out.pearls).toBe(600);
    expect(buySand(out)).toBeNull();
  });
  it('a shell colour costs that crab\'s own shards and is bought once', () => {
    const p = { ...newProfile(1), shards: { crab_brawler: 35 } };
    const out = buySkin(p, 'crab_brawler', 'pearl')!;
    expect([out.shards.crab_brawler, out.worn.crab_brawler]).toEqual([5, 'pearl']);
    expect(buySkin(out, 'crab_brawler', 'pearl')).toBeNull();
    expect(buySkin(p, 'crab_brawler', 'lagoon')).toBeNull();
  });
  it('the squad keeps at least one crab and no more than its slots', () => {
    expect(toggleSquad(newProfile(1), 'crab_brawler')).toEqual({ issue: 'last' });
    expect(toggleSquad(newProfile(1), 'crab_storm')).toEqual({ issue: 'unowned' });
    expect(toggleSquad(at(0, { owned: ['crab_brawler', 'crab_guard', 'crab_hexer'], squad: ['crab_brawler', 'crab_guard'] }), 'crab_hexer')).toEqual({ issue: 'full' });
  });
  it('the branch achievement needs all eight Common forms and pays once', () => {
    let p = newProfile(1), got: string[] = [];
    for (const u of ['brawler', 'guard', 'artillery', 'hexer']) for (const b of ['a', 'b']) { const r = noteBranch(p, `crab_${u}_${b}`); p = r.profile; got = [...got, ...r.achievements]; }
    expect(got).toEqual(['branches']);
    expect(p.tickets).toBe(2);
    expect(noteBranch(p, 'crab_hexer_b').achievements).toEqual([]);
  });
});

describe('save file', () => {
  it('drops unknown IDs with a note, clamps numbers and keeps the rest', () => {
    const notes: string[] = [];
    const p = parseProfile({ version: 1, stars: [3, 9, -1, 3], owned: ['crab_hexer', 'crab_unicorn'], squad: ['crab_unicorn', 'crab_hexer', 'crab_storm'], pearls: -50, tickets: 3.7, shards: { crab_hexer: 12, nope: 5 }, settings: { master: 7, music: 0.2, quality: 'ultra' }, seen: ['foe_scout', 'foe_ghost'] }, 1, false, (m) => notes.push(m));
    expect(p.stars.slice(0, 4)).toEqual([3, 3, 0, 0]);
    expect([p.owned, p.squad, p.pearls, p.tickets, p.shards, p.seen]).toEqual([['crab_brawler', 'crab_hexer'], ['crab_hexer'], 0, 3, { crab_hexer: 12 }, ['foe_scout']]);
    expect([p.settings.master, p.settings.music, p.settings.quality]).toEqual([0.8, 0.2, 'auto']);
    expect(notes.some((n) => n.includes('crab_unicorn'))).toBe(true);
  });
  it('migrates version 0 and keeps the untouched original as a backup', () => {
    const old = JSON.stringify({ cleared: [1, 2, 3], pearls: 40, owned: ['crab_guard'] }), s = memory({ [SAVE_KEY]: old });
    const store = new ProfileStore(s, () => 5);
    expect(store.get().stars.slice(0, 4)).toEqual([1, 1, 1, 0]);
    expect([store.get().pearls, s.data.get(BACKUP_KEY)]).toEqual([40, old]);
  });
  it('survives a broken save, a full disk and no storage at all', () => {
    const broken = memory({ [SAVE_KEY]: '{oops' });
    expect(new ProfileStore(broken, () => 1).get().owned).toEqual(['crab_brawler']);
    expect(broken.data.get(BACKUP_KEY)).toBe('{oops');
    const full = memory(), a = new ProfileStore(full, () => 1);
    full.full = true; a.patch({ pearls: 70 });
    expect([a.persistent, a.get().pearls]).toEqual([false, 70]);
    expect(JSON.parse(a.export()).profile.pearls).toBe(70);
    expect(new ProfileStore(null, () => 1).persistent).toBe(false);
  });
  it('exports, refuses damage and strangers, and backs up before replacing', () => {
    const s = memory(), store = new ProfileStore(s, () => 1);
    store.patch({ pearls: 123, tickets: 4 });
    const file = store.export(), seen = store.inspect(file);
    expect(seen.ok && [seen.profile.pearls, seen.profile.tickets]).toEqual([123, 4]);
    for (const bad of [file.replace('123', '999'), file.slice(0, -20), '{}', '{"game":"crab_siege","profile":{}}', 'hello']) expect(store.inspect(bad).ok).toBe(false);
    expect(store.get().pearls).toBe(123);
    store.patch({ pearls: 5 });
    if (seen.ok) store.replace(seen.profile);
    expect([store.get().pearls, JSON.parse(s.data.get(BACKUP_KEY)!).pearls]).toEqual([123, 5]);
  });
  it('notices the old siege save and never touches it', () => {
    const s = memory({ [OLD_SAVE_KEY]: '{"stage":9}' }), store = new ProfileStore(s, () => 1);
    expect(store.hasOldGame).toBe(true);
    store.patch({ pearls: 9 }); store.reset();
    expect(s.data.get(OLD_SAVE_KEY)).toBe('{"stage":9}');
    expect(store.get().stars.every((x) => x === 0)).toBe(true);
  });
  it('drops a damaged mid-battle save instead of opening it', () => {
    const p = parseProfile({ version: 1, run: { runId: 'x', mode: 'campaign', ref: 4, seed: 1, squad: ['crab_brawler'], cp: { nextWave: 2, cash: 10, nestHp: 20, hornCooldown: 0, hornUses: 3, time: 5, squad: ['crab_brawler'], stats: {}, towers: [{ unit: 'crab_brawler', x: 1, y: 1, level: 4, branch: null, target: 'first' }] } } }, 1);
    expect(p.run).toBeNull();
  });
});

describe('loss hints and play log', () => {
  it('names the foe that did the damage and what the team lacked', () => {
    const s = standoff([{ type: 'foe_shellback', at: 100 }], { cash: 200, nestHp: 3 });
    s.place('crab_brawler', 150, 210);
    s.foes[0]!.dist = 1e6; s.step(1);
    const [why, more] = lossAdvice(s.b);
    expect(why).toContain('Bọ Giáp Đá lấy mất 3 máu tổ, từ đợt 1');
    expect(why).toContain('khắc giáp');
    expect(lossAdvice(s.b).length).toBeLessThanOrEqual(2);
    expect(`${why}${more ?? ''}`).not.toMatch(/Thần thoại|Nhật Thực/);
  });
  it('keeps relative times only and stays on the device', () => {
    const s = memory();
    let now = 5000;
    const log = new PlayLog(s, () => now);
    log.add('place', { unit: 'crab_brawler' }); now = 7500; log.add('sell', {}); log.flush();
    const out = log.export();
    expect(out).not.toMatch(/20\d\d-\d\d/);
    const all = JSON.stringify(JSON.parse(out));
    expect(all.indexOf('"place"')).toBeGreaterThan(0);
    expect(all.indexOf('"sell"')).toBeGreaterThan(all.indexOf('"place"'));
    expect(log.size).toBeGreaterThanOrEqual(2);
  });
});
