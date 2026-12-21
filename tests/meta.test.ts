import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/data/missions';
import { PITY, RATES, SHARDS, STAR_COST } from '../src/data/rules';
import { STAGE_COUNT } from '../src/data/stages';
import { RARITIES, UNIT_IDS, type UnitId } from '../src/data/types';
import { UNITS } from '../src/data/units';
import { lossAdvice } from '../src/meta/advice';
import { PlayLog } from '../src/meta/playlog';
import { BACKUP_KEY, OLD_SAVE_KEY, ProfileStore, SAVE_KEY, SAVE_VERSION, V1_KEY, checksum, newProfile, parseProfile, starOf, type KeyValueStore, type Profile } from '../src/meta/profile';
import { buySand, buySkin, canStar, chanceOf, isOpen, loadTeam, noteBranch, pityLeft, poolOf, pull, roll, saveTeam, setWish, settle, starPrice, starUp, starsFor, toggleSquad, wildFor, type Finished } from '../src/meta/progression';
import { standoff } from './helpers';

const won = (o: Partial<Finished> = {}): Finished => ({
  runId: 'r1', mode: 'campaign', difficulty: 'normal', ref: 1, win: true, nestHp: 20, maxNest: 20, clearedWaves: 6, seed: 1, squad: ['crab_brawler'],
  units: ['crab_brawler'], placed: 9, hornUses: 1, leaks: 1, kills: 0, earlyBonus: 0, branches: 0, bosses: [], ...o,
});
const ones = (n: number, v = 1): number[] => Array.from({ length: STAGE_COUNT }, (_, i) => (i < n ? v : 0));
const at = (cleared: number, o: Partial<Profile> = {}): Profile => ({ ...newProfile(7), stars: ones(cleared), ...o });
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
  it('a better replay pays only for the new stars plus 20 pearls; a worse one only the 20', () => {
    const first = settle(newProfile(1), won({ nestHp: 5 }))!.profile;
    expect(first.stars[0]).toBe(1);
    const better = settle(first, won({ runId: 'r2', nestHp: 20 }))!;
    expect([better.rewards.starPearls, better.rewards.replayPearls, better.rewards.firstClear]).toEqual([20, 20, null]);
    const worse = settle(better.profile, won({ runId: 'r3', nestHp: 1 }))!;
    // The third win also finishes the "win three" mission, worth 30 more.
    expect([worse.rewards.missions, worse.profile.pearls - better.profile.pearls]).toEqual([['win3'], 50]);
    expect(worse.profile.stars[0]).toBe(3);
  });
  it('a loss pays nothing in the campaign, but endless pays 5 per cleared wave up to 150', () => {
    const lost = settle(newProfile(1), won({ win: false, nestHp: 0 }))!.profile;
    expect([lost.pearls, lost.tickets, lost.stars[0]]).toEqual([0, 0, 0]);
    const run = (w: number) => settle(at(10), won({ mode: 'endless', ref: 0, win: false, clearedWaves: w }))!.rewards.endlessPearls;
    expect([run(0), run(7), run(30), run(60)]).toEqual([0, 35, 150, 150]);
  });
  it('gives Băng at 10, never an Epic or Mythic, and shards if the crab is already owned', () => {
    const grants = ([10, 15, 20] as const).map((n) => settle(at(n - 1), won({ ref: n }))!.rewards);
    expect(grants.map((g) => g.gains.map((x) => x.unit))).toEqual([['crab_frost'], [], []]);
    // Stages 15 and 20 used to hand out Sấm Sét and Nhật Thực; ten more tickets stand in for each.
    expect(grants.map((g) => g.firstClear!.tickets)).toEqual([4, 14, 16]);
    const again = settle(at(9, { owned: ['crab_brawler', 'crab_frost'] }), won({ ref: 10 }))!;
    expect(again.rewards.gains).toEqual([{ unit: 'crab_frost', duplicate: true, shards: 10, pearls: 10, ready: false }]);
  });
  it('stars: the whole nest, three quarters of it, or anything left', () => {
    expect([20, 19, 15, 14, 1].map((hp) => starsFor(hp, 20))).toEqual([3, 2, 2, 1, 1]);
    // 75% of 15 is 11.25, of 10 is 7.5; both round up.
    expect([15, 14, 12, 11].map((hp) => starsFor(hp, 15))).toEqual([3, 2, 2, 1]);
    expect([10, 9, 8, 7].map((hp) => starsFor(hp, 10))).toEqual([3, 2, 2, 1]);
  });
  it('Khó pays 60 pearls and 2 tickets once, a ticket for its third star, 35 on replay; Ác Mộng 90, 3, 2 and 50', () => {
    const p = at(1, { achievements: ['win1', 'hard5', 'nightmare1'] });
    const hard = settle(p, won({ difficulty: 'hard', nestHp: 15, maxNest: 15 }))!;
    expect(hard.rewards).toMatchObject({ stars: 3, firstClear: { pearls: 60, tickets: 2 }, starPearls: 30, starTickets: 1, replayPearls: 0, gains: [] });
    expect([hard.profile.pearls, hard.profile.tickets, hard.profile.hard[0], hard.profile.stars[0]]).toEqual([90, 3, 3, 1]);
    expect(settle(hard.profile, won({ runId: 'r2', difficulty: 'hard', nestHp: 3, maxNest: 15 }))!.rewards).toMatchObject({ replayPearls: 35, starTickets: 0, firstClear: null });
    const night = settle(hard.profile, won({ runId: 'r3', difficulty: 'nightmare', nestHp: 9, maxNest: 10 }))!;
    expect(night.rewards).toMatchObject({ stars: 2, firstClear: { pearls: 90, tickets: 3 }, starTickets: 0 });
    expect(settle(night.profile, won({ runId: 'r4', difficulty: 'nightmare', nestHp: 10, maxNest: 10 }))!.rewards).toMatchObject({ newStars: 1, starTickets: 2, replayPearls: 50 });
  });
  it('opens stages one at a time and modes at their stage', () => {
    expect([1, 2, 3].map((s) => isOpen.stage(at(1), s))).toEqual([true, true, false]);
    expect([isOpen.endless(at(9)), isOpen.endless(at(10)), isOpen.challenge(at(3), 1), isOpen.challenge(at(4), 1)]).toEqual([false, true, false, true]);
    const p = at(3, { hard: ones(1) });
    expect([1, 2, 3, 4].map((s) => isOpen.stage(p, s, 'hard'))).toEqual([true, true, true, false]);
    expect([1, 2].map((s) => isOpen.stage(p, s, 'nightmare'))).toEqual([true, false]);
  });
});

describe('missions', () => {
  it('three at a time, paid once each, and replaced by the next one this player can do', () => {
    const p = newProfile(1);
    expect(p.missions.map((m) => m.id)).toEqual(['win3', 'kills', 'eight']);
    const out = settle(p, won({ placed: 5, kills: 90 }))!;
    expect(out.rewards.missions).toEqual(['eight']);
    // win3 and kills moved on; the four-crab mission needs stage 2, so the clean win comes next.
    expect(out.profile.missions).toEqual([{ id: 'win3', n: 1 }, { id: 'kills', n: 90 }, { id: 'clean', n: 0 }]);
    // Stage 1: 50 + 30 star pearls and 2 + 2 tickets, then 30 pearls and a ticket for the mission.
    expect([out.profile.pearls, out.profile.tickets, out.profile.missionsDone]).toEqual([110, 5, 1]);
  });
  it('a loss still counts kills but never a win, and the sandbox counts nothing', () => {
    const lost = settle(newProfile(1), won({ win: false, nestHp: 0, kills: 400, placed: 3 }))!;
    expect(lost.rewards.missions).toEqual(['kills']);
    for (const m of MISSIONS) expect(m.gain(won({ mode: 'sandbox', units: UNIT_IDS.slice(), branches: 9, leaks: 0 })) === 0 || ['kills', 'early', 'boss2'].includes(m.id)).toBe(true);
  });
});

describe('stars', () => {
  it('costs the table price, takes own shards first, then universal ones from the lowest rarity that fits', () => {
    const p = at(5, { owned: ['crab_brawler', 'crab_frost'], shards: { crab_frost: 12 }, wild: { common: 50, rare: 3, epic: 4, mythic: 10 } });
    expect(starPrice(p, 'crab_frost')).toEqual({ need: 20, own: 12, wild: 8 });
    // Common universal shards cannot pay for a Rare crab: 3 + 4 + 10 can.
    expect(wildFor(p, 'rare')).toBe(17);
    const up = starUp(p, 'crab_frost')!;
    expect([starOf(up, 'crab_frost'), up.shards.crab_frost, up.wild]).toEqual([2, 0, { common: 50, rare: 0, epic: 0, mythic: 9 }]);
    expect(starUp(at(5, { shards: { crab_brawler: 14 } }), 'crab_brawler')).toBeNull();
    expect(canStar(at(5, { shards: { crab_storm: 99 } }), 'crab_storm')).toBe(false);
  });
  it('five stars take the published number of copies: 28, 15, 10 and 6', () => {
    const copies = RARITIES.map((r) => Math.ceil(STAR_COST[r].reduce((a, b) => a + b, 0) / SHARDS[r]));
    expect(copies).toEqual([28, 15, 10, 6]);
  });
  it('a finished crab melts leftovers two for one, also for every copy that comes later', () => {
    let p = at(5, { shards: { crab_brawler: 67 }, levels: { crab_brawler: 4 }, tickets: 1 });
    p = starUp(p, 'crab_brawler')!;
    expect([starOf(p, 'crab_brawler'), p.shards.crab_brawler, p.wild.common]).toEqual([5, 1, 3]);
    expect(starPrice(p, 'crab_brawler')).toBeNull();
    for (let s = 0; s < 60; s++) {
      const out = pull({ ...p, rng: s }, 'ticket', 1)!;
      if (out.pulls[0]!.unit !== 'crab_brawler') continue;
      // One shard was left over, so 1 + 5 becomes exactly 3 more.
      expect([out.profile.shards.crab_brawler, out.profile.wild.common]).toEqual([0, 6]);
      return;
    }
    throw new Error('no brawler in 60 seeds');
  });
});

describe('summoning', () => {
  const calm = { rare: 0, epic: 0, mythic: 0 };
  it('the 10th, 40th and 80th dry pull is guaranteed, the rarest promise first', () => {
    const rank = (u: UnitId) => RARITIES.indexOf(UNITS[u].rarity);
    for (let s = 0; s < 300; s++) {
      expect(roll(s, { ...calm, rare: PITY.rare - 2 }).used).toBe('none');
      const r = roll(s, { rare: PITY.rare - 1, epic: 5, mythic: 5 });
      expect(r.used).toBe('rare'); expect(rank(r.unit)).toBeGreaterThanOrEqual(1); expect(r.pity.rare).toBe(0);
      const e = roll(s, { rare: 9, epic: PITY.epic - 1, mythic: 50 });
      expect(e.used).toBe('epic'); expect(rank(e.unit)).toBeGreaterThanOrEqual(2); expect([e.pity.rare, e.pity.epic]).toEqual([0, 0]);
      const m = roll(s, { rare: 9, epic: 39, mythic: PITY.mythic - 1 });
      expect([m.used, UNITS[m.unit].rarity, m.pity]).toEqual(['mythic', 'mythic', calm]);
    }
    expect([pityLeft(calm, 'rare'), pityLeft({ ...calm, mythic: 79 }, 'mythic')]).toEqual([10, 1]);
  });
  it('no player ever waits longer than 10, 40 and 80 pulls', () => {
    let rng = 4242, pity = calm, dry = { rare: 0, epic: 0, mythic: 0 }, worst = { rare: 0, epic: 0, mythic: 0 };
    for (let i = 0; i < 60_000; i++) {
      const r = roll(rng, pity); rng = r.rng; pity = r.pity;
      for (const k of ['rare', 'epic', 'mythic'] as const) { dry[k] = RARITIES.indexOf(UNITS[r.unit].rarity) >= RARITIES.indexOf(k) ? 0 : dry[k] + 1; worst[k] = Math.max(worst[k], dry[k]); }
    }
    expect(worst.rare).toBeLessThan(10); expect(worst.epic).toBeLessThan(40); expect(worst.mythic).toBeLessThan(80);
  });
  it('matches the published odds over 200,000 rolls without guarantees, within half a point', () => {
    const wish = { rare: poolOf('rare')[0]! }, n: Record<string, number> = {}, k: Record<string, number> = {};
    let rng = 12345;
    for (let i = 0; i < 200_000; i++) { const r = roll(rng, calm, wish); rng = r.rng; n[r.unit] = (n[r.unit] ?? 0) + 1; const ra = UNITS[r.unit].rarity; k[ra] = (k[ra] ?? 0) + 1; }
    for (const r of RARITIES) expect(Math.abs((k[r]! / 200_000) * 100 - RATES[r])).toBeLessThan(0.5);
    for (const u of UNIT_IDS) expect(Math.abs(((n[u] ?? 0) / 200_000) * 100 - chanceOf(u, wish))).toBeLessThan(0.5);
    expect(chanceOf(wish.rare, wish)).toBeCloseTo(15.5, 6);
    for (const w of [{}, wish]) expect(UNIT_IDS.reduce((s, u) => s + chanceOf(u, w), 0)).toBeCloseTo(100, 6);
  });
  it('a wish is one crab per rarity and taps off again', () => {
    const [a, b] = poolOf('common') as [UnitId, UnitId], p = setWish(setWish(newProfile(1), a), b);
    expect(p.wish).toEqual({ common: b });
    expect(setWish(p, b).wish).toEqual({});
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
  it('a shell colour costs pearls, leaves shards alone and is bought once', () => {
    const p = { ...newProfile(1), pearls: 350, shards: { crab_brawler: 35 } };
    const out = buySkin(p, 'crab_brawler', 'pearl')!;
    expect([out.pearls, out.shards.crab_brawler, out.worn.crab_brawler]).toEqual([50, 35, 'pearl']);
    expect(buySkin(out, 'crab_brawler', 'pearl')).toBeNull();
    expect(buySkin(p, 'crab_brawler', 'lagoon')).toBeNull();
  });
  it('the squad keeps at least one crab and no more than its slots', () => {
    expect(toggleSquad(newProfile(1), 'crab_brawler')).toEqual({ issue: 'last' });
    expect(toggleSquad(newProfile(1), 'crab_storm')).toEqual({ issue: 'unowned' });
    expect(toggleSquad(at(0, { owned: ['crab_brawler', 'crab_guard', 'crab_hexer'], squad: ['crab_brawler', 'crab_guard'] }), 'crab_hexer')).toEqual({ issue: 'full' });
  });
  it('keeps three named squads and cuts one to the slots open today', () => {
    const p = at(5, { owned: ['crab_brawler', 'crab_guard', 'crab_hexer', 'crab_artillery'], squad: ['crab_brawler', 'crab_guard', 'crab_hexer', 'crab_artillery'] });
    const kept = saveTeam(p, 1, '  Đội Giáp dài quá mức cho phép ');
    expect(kept.teams[1]).toEqual({ name: 'Đội Giáp dài quá', units: p.squad });
    expect(loadTeam({ ...kept, squad: ['crab_guard'] }, 1)!.squad).toEqual(p.squad);
    expect(loadTeam({ ...kept, stars: ones(0) }, 1)!.squad).toEqual(['crab_brawler', 'crab_guard']);
    expect(loadTeam(kept, 0)).toBeNull();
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
    const p = parseProfile({ version: 1, stars: [3, 9, -1, 3], owned: ['crab_hexer', 'crab_unicorn'], squad: ['crab_unicorn', 'crab_hexer', 'crab_storm'], pearls: -50, tickets: 3.7, shards: { crab_hexer: 12, nope: 5 }, settings: { master: 7, music: 0.2, quality: 'ultra' }, seen: ['foe_scout', 'foe_unicorn'] }, 1, false, (m) => notes.push(m));
    expect(p.stars.slice(0, 4)).toEqual([3, 3, 0, 0]);
    expect([p.owned, p.squad, p.pearls, p.tickets, p.shards, p.seen]).toEqual([['crab_brawler', 'crab_guard', 'crab_hexer', 'crab_spitter'], ['crab_hexer'], 0, 3, { crab_hexer: 12 }, ['foe_scout']]);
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

describe('saves from version 1', () => {
  const base = { version: 1, started: true, tutorialDone: true, rng: 77, claimed: [], achievements: ['win1'], branches: [], seen: [], tips: [], presets: {}, layouts: {}, skins: [], worn: {}, fresh: [], settings: {} };
  const stars = (n: number) => Array.from({ length: 20 }, (_, i) => (i < n ? 3 : 0));
  const run = (mode: string) => ({
    runId: 'old', mode, ref: 4, seed: 5, squad: ['crab_brawler'], highest: 9, tutorial: false,
    cp: { nextWave: 2, cash: 300, nestHp: 18, hornCooldown: 0, hornUses: 3, hornOpen: true, time: 60, squad: ['crab_brawler'], stats: {}, towers: [{ unit: 'crab_brawler', x: 150, y: 210, level: 1, branch: null, spent: 180, target: 'first', damage: 5 }] },
  });
  const open = (raw: object) => { const text = JSON.stringify(raw), s = memory({ [SAVE_KEY]: text }), store = new ProfileStore(s, () => 1); return { p: store.get(), store, s, text }; };

  it('a beginner after stage 2 keeps everything and starts at one star', () => {
    const { p, s, text } = open({ ...base, stars: stars(2), veteran: Array(20).fill(0), challenges: [], owned: ['crab_brawler', 'crab_artillery', 'crab_guard'], squad: ['crab_guard', 'crab_brawler'], shards: {}, tickets: 4, pearls: 210, pity: { rare: 3, mythic: 3 }, pulls: 3, endless: { best: 0, scores: [] }, run: null });
    expect([p.version, p.stars.length, p.stars.slice(0, 3), p.tickets, p.pearls, p.squad, p.pity]).toEqual([SAVE_VERSION, STAGE_COUNT, [3, 3, 0], 4, 210, ['crab_guard', 'crab_brawler'], { rare: 3, epic: 3, mythic: 3 }]);
    expect(UNIT_IDS.every((u) => starOf(p, u) === 1)).toBe(true);
    // The original stays under its own key, byte for byte, and later saves leave it alone.
    expect(s.data.get(V1_KEY)).toBe(text);
  });
  it('halfway: shards buy stars at once, twenty dry pulls become a due guarantee, the battle goes on', () => {
    const { p, store, s, text } = open({ ...base, stars: stars(9), veteran: [], challenges: [1, 2], owned: ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer', 'crab_sand'], squad: ['crab_brawler'], shards: { crab_brawler: 45 }, skins: ['crab_brawler:pearl'], worn: { crab_brawler: 'pearl' }, tickets: 11, pearls: 40, pity: { rare: 20, mythic: 33 }, pulls: 40, endless: { best: 0, scores: [] }, run: run('campaign') });
    expect([p.pity, p.worn.crab_brawler, p.shards.crab_brawler, p.challenges]).toEqual([{ rare: 9, epic: 20, mythic: 33 }, 'pearl', 45, [1, 2]]);
    expect(p.run).toMatchObject({ mode: 'campaign', difficulty: 'normal', stars: {}, ref: 4 });
    expect(starOf(starUp(starUp(p, 'crab_brawler')!, 'crab_brawler')!, 'crab_brawler')).toBe(3);
    store.patch({ pearls: 1 }); store.reset();
    expect(s.data.get(V1_KEY)).toBe(text);
    expect(new ProfileStore(s, () => 1).get().stars[0]).toBe(0);
    expect(s.data.get(V1_KEY)).toBe(text);
  });
  it('after stage 20: Kỳ Cựu stars become Khó stars without a second reward, and its battle is dropped with a note', () => {
    const { p, store } = open({ ...base, stars: stars(20), veteran: [3, 2, 1, ...Array(17).fill(0)], challenges: [1, 2, 3, 4, 5, 6, 7, 8], owned: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_frost', 'crab_sand', 'crab_storm', 'crab_eclipse'], squad: ['crab_eclipse', 'crab_storm', 'crab_frost'], shards: { crab_eclipse: 40 }, tickets: 30, pearls: 5000, pity: { rare: 0, mythic: 79 }, pulls: 300, endless: { best: 41, scores: [{ wave: 41, seed: 9, squad: ['crab_storm'] }] }, run: run('veteran') });
    expect([p.hard.slice(0, 4), p.nightmare.every((s) => s === 0), p.tickets, p.pearls, p.pity.mythic, p.endless.best]).toEqual([[3, 2, 1, 0], true, 30, 5000, 79, 41]);
    expect(p.owned).toEqual(expect.arrayContaining(['crab_storm', 'crab_eclipse', 'crab_spitter', 'crab_miner', 'crab_drummer']));
    expect(p.owned).toHaveLength(11);
    expect(store.notes.filter((n) => n.startsWith('Nhận bù'))).toHaveLength(3);
    expect(p.run).toBeNull();
    expect(store.notes.join()).toContain('Kỳ Cựu');
    expect([1, 2, 3, 4].map((n) => isOpen.stage(p, n, 'nightmare'))).toEqual([true, true, true, false]);
  });
  it('an exported version 1 file still imports', () => {
    const fresh = new ProfileStore(memory(), () => 1), old = { ...base, stars: stars(4), veteran: [], owned: ['crab_brawler'], squad: ['crab_brawler'], shards: {}, tickets: 1, pearls: 2, pity: { rare: 0, mythic: 0 } };
    const file = JSON.stringify({ game: 'crab_td', version: 1, checksum: checksum(JSON.stringify(old)), profile: old });
    const seen = fresh.inspect(file);
    expect(seen.ok && [seen.profile.version, seen.profile.stars.filter((x) => x === 3).length]).toEqual([SAVE_VERSION, 4]);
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
