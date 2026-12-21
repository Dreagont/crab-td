import { describe, expect, it } from 'vitest';
import { formOf, statsOf } from '../src/data/units';
import { UNIT_IDS, type UnitId } from '../src/data/types';
import { Battle, type BattleEvent, type Tower } from '../src/sim/battle';
import { mark } from '../src/sim/status';
import { config, firstStrike, hitsOn, standoff, wave } from './helpers';

const amounts = (h: { amount: number }[]) => h.map((x) => Number(x.amount.toFixed(3)));
const at = (unit: UnitId, star: number) => ({ stars: { [unit]: star } });
const ALL = { squad: [...UNIT_IDS] };
const big = (n: number, from = 110, gap = 4) => Array.from({ length: n }, (_, i) => ({ at: from + i * gap, hp: 1e6 }));
const shots = (ev: BattleEvent[], t: Tower) => ev.filter((e) => e.type === 'fire' && e.towerId === t.id).length;
const slay = { key: 'x', towerId: 0, form: '', primary: false, via: 'horn' } as const;
/** Seconds between the first and the last of `n` shots, per gap. */
function pace(s: ReturnType<typeof standoff>, t: Tower, n = 6): number {
  const times: number[] = [];
  for (let i = 0; i < 2000 && times.length < n; i++) if (shots(s.step(), t)) times.push(s.b.time);
  return (times.at(-1)! - times[0]!) / (n - 1);
}

describe('Cua Phun Nước', () => {
  it('9 damage per shot and four seconds of Ướt after the last one', () => {
    const s = standoff(big(1, 120), ALL), t = s.place('crab_spitter', 150, 210);
    expect(new Set(amounts(hitsOn(s.step(90))))).toEqual(new Set([9]));
    expect(s.foes[0]!.wetLeft).toBeGreaterThan(3.4);
    s.b.sell(t.id); s.step(20);
    const left = s.foes[0]!.wetLeft;
    s.step(Math.ceil(left * 30) + 1);
    expect(s.foes[0]!.wetLeft).toBe(0);
  });
  it('Vòi Rồng hits four, pushes 18 back, and not again for three seconds', () => {
    const s = standoff(big(6), ALL);
    s.place('crab_spitter', 150, 210, 3, 'a');
    expect(amounts(firstStrike(s))).toEqual([30, 30, 30, 30]);
    const moved = s.foes.filter((x, i) => x.dist < 110 + i * 4);
    expect(moved.map((x) => Number((110 + s.foes.indexOf(x) * 4 - x.dist).toFixed(3)))).toEqual([18, 18, 18, 18]);
    const dist = moved[0]!.dist;
    s.step(80);
    expect(moved[0]!.dist).toBe(dist);
  });
  it('3★ keeps foes wet for seven seconds; 5★ adds 10% to everyone else', () => {
    expect(statsOf('crab_spitter', 0, null, 3).wet).toBe(7);
    const s = standoff(big(1, 120), { ...ALL, ...at('crab_spitter', 5) }), w = s.place('crab_spitter', 200, 210);
    s.step(30);
    s.place('crab_brawler', 120, 210);
    s.b.sell(w.id);
    const hit = hitsOn(s.step(40)).filter((h) => h.form.startsWith('crab_brawler'));
    expect(amounts(hit)[0]).toBe(22);
  });
});

describe('Cua Đặt Mìn', () => {
  it('lays one mine every four seconds inside its range, on the road, three at most, spread out', () => {
    const s = standoff([{ at: 5 }], ALL), t = s.place('crab_miner', 190, 210);
    s.step(30 * 4 + 10);
    expect(s.b.traps).toHaveLength(2);
    s.step(30 * 14);
    expect(s.b.traps).toHaveLength(3);
    for (const m of s.b.traps) {
      expect(s.b.paths[0]!.nearest(m.x, m.y).distance).toBeLessThan(1);
      expect(Math.hypot(m.x - t.x, m.y - t.y)).toBeLessThanOrEqual(110);
    }
    const gaps = s.b.traps.flatMap((a, i) => s.b.traps.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(30);
  });
  it('a mine goes off under the first foe: 55 to everyone within 30, eight at most, and fliers never touch it', () => {
    const s = standoff(Array.from({ length: 10 }, (_, i) => ({ at: 20 + i, hp: 1000 })), ALL);
    s.place('crab_miner', 190, 210);
    s.step(10);
    const d = s.b.traps[0]!.x - 30;
    for (const f of s.foes) { f.fly = true; f.dist = d; }
    s.step(5);
    expect(s.b.traps).toHaveLength(1);
    s.foes.forEach((f, i) => { f.fly = false; f.dist = d + (i - 5) * 2; });
    expect(amounts(hitsOn(s.step()))).toEqual(Array(8).fill(55));
    expect(s.b.traps).toHaveLength(0);
  });
  it('mines stay between waves, survive a checkpoint, and go with their crab when it is sold', () => {
    const b = new Battle(config({ ...ALL, waves: [wave([{}]), wave([{}])] })), t = b.place('crab_miner', 150, 210);
    if (!t.ok) throw new Error();
    b.callWave(); b.step();
    b.foes[0]!.speed = 0;
    for (let i = 0; i < 300; i++) b.step();
    b.hurt(b.foes[0]!, 1e9, slay); b.step();
    expect([b.phase, b.traps.length]).toEqual(['build', 3]);
    const again = Battle.restore(b.config, b.checkpoint()!);
    expect(again.traps.map((o) => [o.x, o.y])).toEqual(b.traps.map((o) => [o.x, o.y]));
    again.sell(again.towers[0]!.id);
    expect(again.traps).toEqual([]);
  });
  it('3★ arrives with a mine; 5★ mines set off the next one, a quarter stronger', () => {
    const s = standoff([{ at: 5 }], { ...ALL, ...at('crab_miner', 3) });
    s.place('crab_miner', 190, 210);
    expect(s.b.traps).toHaveLength(1);
    const five = standoff([{ at: 5, hp: 1e6 }], { ...ALL, ...at('crab_miner', 5) });
    five.place('crab_miner', 190, 210);
    five.step(30 * 13);
    // Three in a row, 25 apart: the first one takes the other two with it, and the foe stands within reach of two.
    five.b.traps.forEach((m, i) => { m.x = 150 + i * 25; m.y = 160; });
    five.foes[0]!.dist = 118;
    const dmg = 55 * 1.12;
    expect(amounts(hitsOn(five.step()))).toEqual([dmg, dmg * 1.25].map((v) => Number(v.toFixed(3))));
    expect(five.b.traps).toHaveLength(0);
  });
});

describe('supports', () => {
  it('Trống: crabs in range attack 12% faster, two drums count once, and drums do not speed each other up', () => {
    const plain = standoff(big(1, 120), ALL), base = pace(plain, plain.place('crab_brawler', 150, 210), 12);
    expect(base).toBeCloseTo(0.7, 1);
    const s = standoff(big(1, 120), ALL), t = s.place('crab_brawler', 150, 210), d = s.place('crab_drummer', 210, 230), e = s.place('crab_drummer', 90, 230);
    expect(s.b.rateOf(t)).toBeCloseTo(1.12, 9);
    expect([s.b.rateOf(d), s.b.rateOf(e)]).toEqual([1, 1]);
    expect(pace(s, t, 12) / base).toBeCloseTo(1 / 1.12, 1);
    s.b.sell(d.id); s.b.sell(e.id);
    expect(s.b.rateOf(t)).toBe(1);
  });
  it('Nhịp Nặng adds 18% damage; Trống 5★ gives everyone near one free attack every 20 seconds', () => {
    const s = standoff(big(1, 120), ALL);
    s.place('crab_drummer', 210, 230, 3, 'b');
    s.place('crab_brawler', 150, 210);
    expect(amounts(hitsOn(s.step(40)).filter((h) => h.form === 'crab_brawler_base'))[0]).toBe(23.6);
    const five = standoff(big(1, 120), { ...ALL, ...at('crab_drummer', 5) });
    five.place('crab_drummer', 210, 230);
    const slowOne = five.place('crab_brawler', 150, 210);
    five.step(30 * 19);
    slowOne.cooldown = 99;
    five.step(40);
    expect(slowOne.cooldown).toBeLessThan(1);
  });
  it('San Hô halves a jam, Rạn Chắn stops it and adds 6% reach', () => {
    const s = standoff(big(1, 120), ALL), t = s.place('crab_brawler', 150, 210), calm = () => { t.jamLeft = 0; t.jamPct = 0; };
    s.b.jam(t, 0.4, 3); expect([t.jamPct, t.jamLeft]).toEqual([0.4, 3]); calm();
    const c = s.place('crab_coral', 210, 230);
    s.b.jam(t, 0.4, 3); expect(t.jamLeft).toBe(1.5); calm();
    for (let l = 1; l <= 3; l++) s.b.upgrade(c.id, l === 3 ? 'a' : undefined);
    s.b.jam(t, 0.4, 3); expect(t.jamLeft).toBe(0);
    expect(s.b.reach(t)).toBeCloseTo(95 * 1.06, 9);
  });
  it('Hồi Tổ mends one point per clean wave, four a battle; a second one does not double it', () => {
    const waves = Array.from({ length: 7 }, () => wave([{ hp: 1 }])), b = new Battle(config({ ...ALL, waves, nestHp: 20 }));
    for (const x of [150, 250]) { const r = b.place('crab_coral', x, 240); if (!r.ok) throw new Error(); for (let l = 1; l <= 3; l++) b.upgrade(r.tower.id, l === 3 ? 'b' : undefined); }
    b.nestHp = 10;
    const after: number[] = [];
    for (let w = 0; w < 7; w++) { b.callWave(); while (b.active.length) b.step(); after.push(b.nestHp); }
    expect(after).toEqual([11, 12, 13, 14, 14, 14, 14]);
  });
  it('San Hô 5★ adds 8% damage only while the nest is whole', () => {
    const s = standoff(big(1, 120), { ...ALL, ...at('crab_coral', 5) }), t = s.place('crab_brawler', 150, 210);
    s.place('crab_coral', 210, 230);
    expect(s.b.powerOf(t)).toBeCloseTo(1.08, 9);
    s.b.nestHp--; s.b.touch();
    expect(s.b.powerOf(t)).toBe(1);
  });
});

describe('Cua Quăng Lưới', () => {
  it('holds a foe for 0.8 s, then half as long, and slows a boss instead', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL);
    s.place('crab_netter', 150, 210);
    const f = s.foes[0]!, held: number[] = [];
    let was = 0;
    for (let i = 0; i < 30 * 8; i++) { s.step(); if (f.rootLeft > was) held.push(Number(f.rootLeft.toFixed(2))); was = f.rootLeft; }
    expect(held.slice(0, 2)).toEqual([0.8, 0.4]);
    const boss = standoff([{ type: 'boss_reef_warden', at: 120, hp: 1e6 }], ALL);
    boss.place('crab_netter', 150, 210);
    firstStrike(boss);
    expect([boss.foes[0]!.rootLeft, boss.foes[0]!.slowPct]).toEqual([0, 0.25]);
  });
  it('Lưới Gai pierces for 40 a second over three seconds', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL), t = s.place('crab_netter', 150, 210, 3, 'b');
    expect(firstStrike(s)[0]!.amount).toBe(60);
    s.b.sell(t.id);
    const hp = s.foes[0]!.hp;
    s.step(120);
    expect(hp - s.foes[0]!.hp).toBeGreaterThan(116);
    expect(hp - s.foes[0]!.hp).toBeLessThan(121.5);
  });
  it('fliers slip out of the net, but 3★ still drags on them; 5★ nets bounce to one more', () => {
    for (const [star, slow] of [[1, 0], [3, 0.4]] as const) {
      const s = standoff([{ at: 120, hp: 1e6 }], { ...ALL, ...at('crab_netter', star) });
      s.foes[0]!.fly = true;
      s.place('crab_netter', 150, 210);
      firstStrike(s);
      expect([s.foes[0]!.rootLeft, s.foes[0]!.slowPct]).toEqual([0, slow]);
    }
    const s = standoff([{ at: 120, hp: 1e6 }, { at: 170, hp: 1e6 }], { ...ALL, ...at('crab_netter', 5) });
    s.place('crab_netter', 150, 210);
    s.step(60);
    expect(s.foes.every((f) => f.sinceHit < 5)).toBe(true);
  });
});

describe('Cua Thợ Ngọc', () => {
  const field = (n: number, star = 1) => new Battle(config({ ...ALL, ...at('crab_jeweler', star), cash: 5000, waves: Array.from({ length: n }, () => wave([{ hp: 1 }])) }));
  const clear = (b: Battle) => { while (b.active.length) { b.step(); for (const f of [...b.foes]) b.hurt(f, 99, slay); } };
  const play = (b: Battle) => { b.callWave(); clear(b); };
  it('pays 25 after each wave it stood through, never for the one it was placed in', () => {
    const b = field(4), r = b.place('crab_jeweler', 150, 240); if (!r.ok) throw new Error();
    let cash = b.cash;
    play(b); expect(b.cash - cash).toBe(25);
    b.callWave(); b.step();
    const late = b.place('crab_jeweler', 250, 240); if (!late.ok) throw new Error();
    cash = b.cash; clear(b);
    expect(b.cash - cash).toBe(25);
    b.countdown = null; cash = b.cash; b.callWave(); cash = b.cash; clear(b);
    expect(b.cash - cash).toBe(50);
    expect([r.tower.earned, late.tower.earned, b.stats.income]).toEqual([75, 25, 100]);
  });
  it('is not paid again after loading a checkpoint', () => {
    const b = field(3); b.place('crab_jeweler', 150, 240); play(b);
    const again = Battle.restore(b.config, b.checkpoint()!);
    expect(again.cash).toBe(b.cash);
    for (let i = 0; i < 60; i++) again.step();
    expect(again.cash).toBe(b.cash);
    again.callWave(); const cash = again.cash; clear(again);
    expect(again.cash).toBe(cash + 25);
    expect(again.towers[0]!.earned).toBe(50);
  });
  it('Thương Hội takes 8% off upgrades around it; 3★ refunds 85%; 5★ pays a quarter more for a clean wave', () => {
    const b = field(3, 5), j = b.place('crab_jeweler', 150, 240), t = b.place('crab_brawler', 210, 240), far = b.place('crab_brawler', 600, 300);
    if (!j.ok || !t.ok || !far.ok) throw new Error();
    expect([b.priceOf(t.tower), b.refundOf(j.tower)]).toEqual([80, 170]);
    for (let l = 1; l <= 3; l++) b.upgrade(j.tower.id, l === 3 ? 'b' : undefined);
    expect([b.priceOf(t.tower), b.priceOf(far.tower)]).toEqual([74, 80]);
    const wage = statsOf('crab_jeweler', 3, 'b', 5).income!, cash = b.cash;
    play(b);
    expect(b.cash - cash).toBe(Math.round(wage * 1.25));
  });
});

describe('Cua Phi Càng', () => {
  it('hits each foe once on the way out and once on the way home, four per leg', () => {
    const s = standoff(big(6, 112, 3), ALL), t = s.place('crab_boomer', 150, 230), ev = s.step(48);
    expect(shots(ev, t)).toBe(1);
    expect(amounts(hitsOn(ev))).toEqual(Array(8).fill(18));
  });
  it('Càng Nặng comes home 60% harder', () => {
    const s = standoff(big(1, 120), ALL);
    s.place('crab_boomer', 150, 230, 3, 'b');
    expect(amounts(hitsOn(s.step(60))).slice(0, 2)).toEqual([80, 128]);
  });
  it('Càng Lượn meets every foe around it once per turn, 1.1 seconds each', () => {
    const s = standoff(big(5, 100, 10), ALL);
    s.place('crab_boomer', 150, 210, 3, 'a');
    const hit = hitsOn(s.step(33 * 4));
    expect(new Set(amounts(hit))).toEqual(new Set([40]));
    for (const f of s.foes) expect(hit.filter((h) => h.foeId === f.id).length).toBe(4);
  });
  it('3★ spins at the far end; 5★ throws two', () => {
    const s = standoff(big(1, 120), { ...ALL, ...at('crab_boomer', 5) });
    s.place('crab_boomer', 150, 230);
    let most = 0; const legs = new Set<string>();
    for (let i = 0; i < 60; i++) { s.step(); most = Math.max(most, s.b.projectiles.length); for (const q of s.b.projectiles) legs.add(q.leg); }
    expect(most).toBe(2);
    expect([...legs]).toEqual(['out', 'spin', 'back']);
  });
});

describe('Cua Dung Nham', () => {
  it('leaves a pool of 14 a second for four seconds, two at most, and fliers pass over it', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL);
    s.place('crab_lava', 150, 230);
    while (!s.b.zones.length) s.step();
    const z = s.b.zones[0]!, f = s.foes[0]!;
    f.dist = z.x - 30; s.step();
    const hp = f.hp; s.step(30);
    expect(hp - f.hp).toBeCloseTo(14, 1);
    f.fly = true; const same = f.hp; s.step(10); expect(f.hp).toBe(same); f.fly = false;
    s.step(30 * 12);
    expect(s.b.zones.length).toBeLessThanOrEqual(2);
  });
  it('pools of two lava crabs do not add up on one foe', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL);
    for (const [towerId, dps] of [[1, 30], [2, 50]] as const) s.b.addZone({ towerId, unit: 'crab_lava', key: 'x', kind: 'fire', x: 150, y: 160, r: 30, dps, left: 9 });
    s.step(); const hp = s.foes[0]!.hp; s.step(30);
    expect(hp - s.foes[0]!.hp).toBeCloseTo(50, 1);
  });
  it('Phun Trào blasts for 140 and burns 20 a second for three seconds; 5★ leaves a pool on the fourth shot', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL), t = s.place('crab_lava', 150, 240, 3, 'b');
    expect(firstStrike(s)[0]!.amount).toBe(140);
    s.b.sell(t.id); const hp = s.foes[0]!.hp; s.step(100);
    expect(Math.abs(hp - s.foes[0]!.hp - 60)).toBeLessThan(1.5);
    const five = standoff([{ at: 120, hp: 1e6 }], { ...ALL, ...at('crab_lava', 5) }), v = five.place('crab_lava', 150, 240, 3, 'b');
    let first = 0;
    for (let i = 0; i < 400 && !first; i++) { five.step(); if (five.b.zones.length) first = v.shots; }
    expect(first).toBe(4);
  });
  it('3★ foes keep burning two seconds after leaving the pool', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], { ...ALL, ...at('crab_lava', 3) }), t = s.place('crab_lava', 150, 230), f = s.foes[0]!;
    while (!s.b.zones.length) s.step();
    f.dist = s.b.zones[0]!.x - 30; s.step(5);
    s.b.sell(t.id); f.dist = 10; s.step();
    const hp = f.hp; s.step(90);
    expect(Math.abs(hp - f.hp - statsOf('crab_lava', 0, null, 3).damage * 2)).toBeLessThan(1.5);
  });
});

describe('Cua Thợ Săn', () => {
  it('a mark adds 10% from everyone for three seconds, strongest only', () => {
    const s = standoff([{ at: 120, hp: 1e6 }], ALL);
    s.place('crab_brawler', 150, 210);
    mark(s.foes[0]!, 0.1, 3, 0); mark(s.foes[0]!, 0.05, 9, 0);
    expect(amounts(hitsOn(s.step(30)))[0]).toBe(22);
    s.step(90);
    expect(amounts(hitsOn(s.step(30)))[0]).toBe(20);
  });
  it('Điểm Huyệt marks three at once; Kết Liễu ends an ordinary foe under 10% but never a boss', () => {
    const s = standoff(big(5), ALL);
    s.place('crab_hunter', 150, 240, 3, 'a');
    s.step(40);
    expect(s.foes.filter((f) => f.markPct === 0.18)).toHaveLength(3);
    const k = standoff([{ at: 120, hp: 100_000 }], ALL);
    k.place('crab_hunter', 150, 240, 3, 'b');
    k.foes[0]!.hp = 10_100;
    firstStrike(k);
    expect(k.foes[0]!.alive).toBe(false);
    const boss = standoff([{ type: 'boss_reef_warden', at: 120, hp: 100_000 }], ALL);
    boss.place('crab_hunter', 150, 240, 3, 'b');
    boss.foes[0]!.hp = 5000;
    const hit = firstStrike(boss)[0]!;
    expect(boss.foes[0]!.alive).toBe(true);
    // 145 raised by 30% under 30% health, through the warden's own armor.
    expect(hit.amount).toBeCloseTo(145 * 1.3 * (1 - boss.b.armorOf(boss.foes[0]!)), 6);
  });
  it('3★ pays three coins for a marked kill, sixty a battle; 5★ hands the mark on', () => {
    const s = standoff([{ at: 120, hp: 1000 }, { at: 150, hp: 1e6 }], { ...ALL, ...at('crab_hunter', 5) }), t = s.place('crab_hunter', 150, 240);
    const [a, b] = [s.foes[0]!, s.foes[1]!];
    mark(a, 0.1, 3, t.id);
    const cash = s.b.cash; s.b.hurt(a, 1e9, slay);
    expect([s.b.cash - cash, b.markLeft > 0]).toEqual([3, true]);
    s.b.stats.bounty = 58;
    const more = s.b.cash; s.b.hurt(b, 1e9, slay);
    expect(s.b.cash - more).toBe(2);
  });
});

describe('Cua Bọt', () => {
  it('holds one foe a second, then takes 5% of its health, 150 at most, through any armor', () => {
    for (const [hp, loss] of [[2000, 100], [9000, 150]] as const) {
      const s = standoff([{ at: 120, hp }], ALL);
      s.place('crab_bubble', 150, 210);
      expect(firstStrike(s)[0]!.amount).toBe(10);
      const f = s.foes[0]!; f.armor = 0.5;
      const before = f.hp; let held = 0;
      while (f.bubble) { s.step(); held++; }
      expect(held).toBeGreaterThanOrEqual(29); expect(held).toBeLessThanOrEqual(31);
      expect(before - f.hp).toBeCloseTo(loss, 6);
    }
  });
  it('bosses only slow down for the plain bubble and lose 1% to Bọt Nén, 180 at most', () => {
    for (const [branch, hp, loss] of [[null, 50_000, 0], ['b', 10_000, 100], ['b', 50_000, 180]] as const) {
      const s = standoff([{ type: 'boss_reef_warden', at: 120, hp }], ALL);
      s.place('crab_bubble', 150, 210, branch ? 3 : 0, branch ?? undefined);
      firstStrike(s);
      const f = s.foes[0]!, before = f.hp;
      expect(f.rootLeft).toBe(0);
      while (f.bubble) s.step();
      expect(before - f.hp).toBeCloseTo(loss, 6);
    }
  });
  it('3★ bubbles wet their neighbours; 5★ passes the bubble on when its foe dies inside', () => {
    const s = standoff([{ at: 120, hp: 2000 }, { at: 150, hp: 2000 }], { ...ALL, ...at('crab_bubble', 5) });
    s.place('crab_bubble', 150, 210);
    firstStrike(s);
    const [a, b] = [s.foes.find((f) => f.bubble)!, s.foes.find((f) => !f.bubble)!];
    s.b.hurt(a, 1e9, slay);
    expect(b.bubble).not.toBeNull();
    const u = standoff([{ at: 120, hp: 2000 }, { at: 150, hp: 2000 }], { ...ALL, ...at('crab_bubble', 3) });
    u.place('crab_bubble', 150, 210);
    firstStrike(u); u.step(35);
    expect(u.foes.every((f) => f.wetLeft > 0)).toBe(true);
  });
});

describe('Cua Nhím', () => {
  it('spikes eight around it for 13; Dồn Gai shares 230 between whoever it hits', () => {
    const s = standoff(big(10, 100, 5), ALL);
    s.place('crab_urchin', 150, 210);
    expect(amounts(firstStrike(s))).toEqual(Array(8).fill(13));
    for (const n of [1, 2, 5]) {
      const d = standoff(big(n, 110, 5), ALL);
      d.place('crab_urchin', 150, 210, 3, 'b');
      expect(amounts(firstStrike(d))).toEqual(Array(n).fill(Number((230 / n).toFixed(3))));
    }
  });
  it('3★ speeds up 10% per three foes in reach; 5★ plants spikes on the road', () => {
    const s = standoff(big(7, 105, 4), { ...ALL, ...at('crab_urchin', 5) }), t = s.place('crab_urchin', 150, 210);
    s.step(20);
    expect(t.frenzy).toBeCloseTo(0.2, 9);
    expect(s.b.zones.map((z) => [z.kind, z.r])).toEqual([['thorn', 40]]);
    s.step(120);
    expect(s.b.zones).toHaveLength(1);
  });
});

describe('every crab', () => {
  it('fights to the same result from the same seed and never leaves a broken number behind', () => {
    const run = () => {
      const s = standoff([60, 90, 120, 150].map((d) => ({ at: d, hp: 4000 })), { ...ALL, stars: Object.fromEntries(UNIT_IDS.map((u) => [u, 5])) });
      s.foes.forEach((f) => { f.speed = 12; });
      const spots = [100, 220, 280].flatMap((y) => [50, 100, 150, 200].map((x) => [x, y] as const)).filter(([x, y]) => !s.b.spotIssue(x, y));
      expect(spots.length).toBeGreaterThan(8);
      spots.forEach(([x, y], i) => s.place(UNIT_IDS[(i * 2 + 1) % UNIT_IDS.length]!, x, y, 3, i % 2 ? 'a' : 'b'));
      s.step(900);
      return [s.b.stats.damage, s.b.cash, s.b.stats.combos];
    };
    const a = run();
    expect(run()).toEqual(a);
    for (const v of Object.values(a[0] as Record<string, number>)) expect(Number.isFinite(v)).toBe(true);
  });
  it.each(UNIT_IDS)('%s works at every level, branch and star', (u) => {
    for (const branch of ['a', 'b'] as const) for (const star of [1, 5]) {
      const s = standoff(big(6, 100, 8).map((f) => ({ ...f, hp: 1e5 })), { ...ALL, stars: { [u]: star } });
      const t = s.place(u, 150, 210);
      for (let l = 0; l < 6; l++) { s.step(200); if (l < 5) expect(s.b.upgrade(t.id, l === 2 ? branch : undefined).ok).toBe(true); t.pause = 0; }
      const total = Object.entries(s.b.stats.damage).filter(([k]) => k.startsWith(u)).reduce((n, [, v]) => n + v, 0);
      if (u === 'crab_jeweler') expect(total).toBe(0); else expect(total).toBeGreaterThan(0);
      expect(formOf(t.unit, t.branch)).toBe(`${u}_${branch}`);
    }
  });
});
