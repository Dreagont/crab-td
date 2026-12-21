import { describe, expect, it } from 'vitest';
import { Battle, type BattleEvent } from '../src/sim/battle';
import { config, firstStrike, hitsOn, standoff, wave } from './helpers';

const amounts = (h: { amount: number }[]) => h.map((x) => Number(x.amount.toFixed(3)));

describe('attacks', () => {
  it('a swing hits exactly once: 20 damage every 0.7 s', () => {
    const s = standoff([{ at: 120 }]);
    s.place('crab_brawler', 150, 210);
    const hits = hitsOn(s.step(30 * 7));
    // Ready after 0.2 s, lands 0.12 s later, then every 0.7 s: 10 hits inside 7 s.
    expect(hits).toHaveLength(10);
    expect(new Set(amounts(hits))).toEqual(new Set([20]));
    expect(s.foes[0]!.hp).toBeCloseTo(1000 - 200, 6);
    expect(s.b.stats.damage.crab_brawler_base).toBeCloseTo(200, 6);
  });
  it('the cone reaches three foes and the shell six, all at full damage', () => {
    const cone = standoff([118, 120, 122, 124].map((at) => ({ at })));
    cone.place('crab_guard', 150, 210);
    expect(amounts(firstStrike(cone))).toEqual([11, 11, 11]);
    const shell = standoff(Array.from({ length: 9 }, (_, i) => ({ at: 116 + i })));
    shell.place('crab_artillery', 150, 240);
    expect(amounts(firstStrike(shell))).toEqual([26, 26, 26, 26, 26, 26]);
  });
  it('cone foes behind the crab are left alone', () => {
    const s = standoff([{ at: 100 }, { at: 200 }]);
    s.place('crab_guard', 180, 210);
    const hit = firstStrike(s);
    expect(hit.map((h) => h.foeId)).toEqual([s.foes[1]!.id]);
  });
  it('Pháo Chùm: 72 to the first, 80% to the rest, ten at most', () => {
    const s = standoff(Array.from({ length: 12 }, (_, i) => ({ at: 114 + i })));
    s.place('crab_artillery', 150, 240, 3, 'a');
    const h = amounts(firstStrike(s));
    expect(h).toHaveLength(10);
    expect(h[0]).toBe(72);
    expect(new Set(h.slice(1))).toEqual(new Set([57.6]));
  });
  it('lightning jumps 70 units at most and three foes at most', () => {
    const near = standoff([20, 80, 140, 200].map((at) => ({ at })));
    near.b.setTarget(near.place('crab_storm', 220, 230).id, 'close');
    expect(amounts(firstStrike(near))).toEqual([20, 12, 12]);
    const far = standoff([{ at: 190 }, { at: 110 }]);
    far.place('crab_storm', 220, 230);
    expect(amounts(firstStrike(far))).toEqual([20]);
  });
  it('a needle passes through two foes in line and stops', () => {
    // Three foes shoulder to shoulder: all within the needle's 16-unit width, only two may be hit.
    const s = standoff([{ at: 118 }, { at: 120 }, { at: 122 }]);
    s.place('crab_sand', 150, 230);
    const all = hitsOn(s.step(28));
    expect(amounts(all)).toEqual([18, 10.8]);
    expect(new Set(all.map((h) => h.foeId)).size).toBe(2);
  });
  it('a bolt whose target died picks a neighbour within 60 units, or fizzles', () => {
    const run = (gap: number) => {
      const s = standoff([{ at: 120 }, { at: 120 - gap }]);
      s.place('crab_hexer', 150, 280);
      let ev: BattleEvent[] = [];
      for (let i = 0; i < 60 && !s.b.projectiles.length; i++) s.step();
      s.b.projectiles[0]!.targetId = 987654;
      ev = s.step(40);
      return { s, hit: hitsOn(ev)[0]?.foeId, fizzle: ev.some((e) => e.type === 'fizzle') };
    };
    const a = run(50);
    expect(a.hit).toBe(a.s.foes[0]!.id);
    const lone = standoff([{ at: 120, hp: 5 }, { at: 10 }]);
    lone.place('crab_hexer', 150, 280);
    for (let i = 0; i < 60 && !lone.b.projectiles.length; i++) lone.step();
    lone.foes[0]!.alive = false;
    const ev = lone.step(40);
    expect(ev.some((e) => e.type === 'fizzle')).toBe(true);
    expect(hitsOn(ev)).toHaveLength(0);
  });
  it('every third Lôi Kích hits for 150%, and Nguyệt Thực ramps 8% a hit up to 32%', () => {
    const storm = standoff([{ at: 120, hp: 1e6 }]);
    storm.place('crab_storm', 150, 210, 3, 'b');
    expect(amounts(hitsOn(storm.step(30 * 9))).slice(0, 4)).toEqual([125, 125, 187.5, 125]);
    const moon = standoff([{ at: 120, hp: 1e6 }]);
    moon.place('crab_eclipse', 150, 210, 3, 'b');
    expect(amounts(hitsOn(moon.step(30 * 14))).slice(0, 6)).toEqual([130, 140.4, 150.8, 161.2, 171.6, 171.6]);
  });
  it('Mũi Băng punishes slowed foes with +25%', () => {
    const s = standoff([{ at: 120, hp: 1e6 }]);
    s.place('crab_frost', 150, 210, 3, 'b');
    expect(amounts(firstStrike(s))).toEqual([68]);
    s.foes[0]!.slowPct = 0.2; s.foes[0]!.slowLeft = 5;
    expect(amounts(firstStrike(s))).toEqual([85]);
  });
});

describe('armor, slow and acid', () => {
  it('40% armor leaves 12 of 20; 35 points of penetration leave 115.9 of 122', () => {
    const plain = standoff([{ type: 'foe_shellback', at: 120 }]);
    plain.place('crab_brawler', 150, 210);
    expect(amounts(firstStrike(plain))).toEqual([12]);
    const pen = standoff([{ type: 'foe_shellback', at: 120 }]);
    pen.place('crab_brawler', 150, 210, 3, 'b');
    expect(amounts(firstStrike(pen))).toEqual([115.9]);
  });
  it('armor break applies after the hit that caused it, then wears off', () => {
    const s = standoff([{ type: 'foe_shellback', at: 120, hp: 1e6 }]);
    const t = s.place('crab_guard', 150, 210, 3, 'b');
    expect(amounts(firstStrike(s))).toEqual([34.8]);
    expect(amounts(firstStrike(s))).toEqual([49.3]);
    s.b.sell(t.id);
    s.step(61);
    expect(s.foes[0]!.breakPts).toBe(0);
  });
  it('total armor never passes 65%, never drops below zero', () => {
    const s = standoff([{ type: 'foe_shellback', at: 120 }]), f = s.foes[0]!;
    f.buffPts = 0.5;
    expect(s.b.armorOf(f)).toBe(0.65);
    f.buffPts = 0; f.breakPts = 0.25;
    expect(s.b.armorOf(f, 0.35)).toBe(0);
  });
  it('acid ignores half the armor: 9 a second becomes 7.2, for three seconds, refreshed not stacked', () => {
    const s = standoff([{ type: 'foe_shellback', at: 120, hp: 1e6 }]), f = s.foes[0]!;
    f.dots.push({ towerId: 1, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 9, left: 3, key: 'x' });
    s.step(30);
    expect(1e6 - f.hp).toBeCloseTo(7.2, 4);
    f.dots.push({ towerId: 2, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 9, left: 3, key: 'x' });
    s.step(30);
    expect(1e6 - f.hp).toBeCloseTo(14.4, 4);
    s.step(60);
    // The first dose ended at 3 s, the second carries on to 4 s.
    expect(1e6 - f.hp).toBeCloseTo(28.8, 3);
    s.step(30);
    expect(f.dots).toHaveLength(0);
    expect(1e6 - f.hp).toBeCloseTo(28.8, 3);
  });
  it('slow stops at 45% speed for creeps and 75% for bosses; a weaker slow does not replace a stronger one', () => {
    const s = standoff([{ at: 120 }, { type: 'boss_reef_warden', at: 60, hp: 4200 }]), [creep, boss] = s.foes as [typeof s.foes[0], typeof s.foes[0]];
    creep.speed = 100; boss.speed = 100;
    creep.slowPct = boss.slowPct = 0.9; creep.slowLeft = boss.slowLeft = 1;
    expect(s.b.speedOf(creep)).toBeCloseTo(45, 6);
    expect(s.b.speedOf(boss)).toBeCloseTo(75, 6);
    const k = standoff([{ at: 120, hp: 1e6 }]);
    k.place('crab_guard', 150, 210);
    k.foes[0]!.slowPct = 0.4; k.foes[0]!.slowLeft = 5;
    firstStrike(k);
    expect(k.foes[0]!.slowPct).toBe(0.4);
  });
});

describe('creature rules', () => {
  it('the regenerator heals 4% a second after two quiet seconds, never past full and never when dead', () => {
    const s = standoff([{ type: 'foe_regenerator', at: 120, hp: 200 }]), f = s.foes[0]!;
    f.hp = 100; f.sinceHit = 0;
    s.step(59);
    expect(f.hp).toBe(100);
    s.step(31);
    expect(f.hp).toBeCloseTo(100 + 200 * 0.04 * (31 / 30), 4);
    f.hp = 199.9; s.step(30);
    expect(f.hp).toBe(200);
    f.hp = 1; f.sinceHit = 0; f.dots.push({ towerId: 9, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 60, left: 3, key: 'x' });
    s.step(1);
    expect(f.alive).toBe(false);
    s.step(90);
    expect(f.hp).toBe(0);
    expect(s.b.foes).not.toContain(f);
  });
  it('the medic heals the four worst neighbours by 5% every two seconds, not itself', () => {
    const s = standoff([{ type: 'foe_medic', at: 120, hp: 100 }, ...Array.from({ length: 6 }, (_, i) => ({ at: 110 + i, hp: 100 })), { at: 10, hp: 100 }]);
    s.foes.forEach((f, i) => { f.hp = i === 0 ? 50 : 10 * i; });
    s.foes[0]!.skillT = 0;
    s.step(60);
    expect(s.foes.map((f) => Math.round(f.hp))).toEqual([50, 15, 25, 35, 45, 50, 60, 70]);
  });
  it('a splitter comes apart once at half health, with two 19 HP runners, even from a killing blow', () => {
    const s = standoff([{ type: 'foe_splitter', at: 120, hp: 110 }]);
    s.place('crab_brawler', 150, 210, 5, 'b');
    const ev: BattleEvent[] = [];
    for (let i = 0; i < 40 && s.b.foes.some((f) => f.type === 'foe_splitter'); i++) ev.push(...s.step());
    expect(ev.filter((e) => e.type === 'split')).toHaveLength(1);
    expect(s.b.foes.map((f) => [f.type, f.hp, f.child])).toEqual([['foe_runner', 19, true], ['foe_runner', 19, true]]);
    expect(s.b.stats.kills).toBe(1);
    const gap = Math.abs(s.b.foes[0]!.dist - s.b.foes[1]!.dist);
    expect(gap).toBeCloseTo(14, 1);
  });
  it('a carrier drops two larvae when it dies, and they belong to the same wave', () => {
    const s = standoff([{ type: 'foe_carrier', at: 120, hp: 1 }]);
    s.place('crab_brawler', 150, 210);
    for (let i = 0; i < 40 && s.b.foes.some((f) => f.type === 'foe_carrier'); i++) s.step();
    expect(s.b.foes.map((f) => [f.type, f.hp, f.wave])).toEqual([['foe_swarm', 18, 0], ['foe_swarm', 18, 0]]);
    expect(s.b.phase).toBe('wave');
  });
  it('the warder warns for 0.6 s, then shields four neighbours for two seconds', () => {
    const s = standoff([{ type: 'foe_warder', at: 120 }, ...Array.from({ length: 5 }, (_, i) => ({ at: 100 + i * 2 }))]);
    s.foes[0]!.skillT = 0;
    const ev = s.step(30 * 6 + 18);
    expect(ev.filter((e) => e.type === 'warder').map((e) => (e as { stage: string }).stage)).toEqual(['warn', 'on']);
    expect(s.foes.filter((f) => f.buffPts === 0.15)).toHaveLength(4);
    expect(s.foes[0]!.buffPts).toBe(0);
    s.step(61);
    expect(s.foes.every((f) => f.buffPts === 0)).toBe(true);
  });
});

describe('bosses', () => {
  const boss = (o = {}) => { const s = standoff([{ type: 'boss_reef_warden', at: 120, hp: 4200 }], o); return s; };
  it('each threshold fires once, one after the other, after its 0.9 s warning', () => {
    const s = boss({ bossAdds: false }), f = s.foes[0]!;
    s.place('crab_brawler', 150, 210);
    f.hp = 1000;
    const ev = s.step(30 * 12);
    const phases = ev.filter((e) => e.type === 'boss_phase').map((e) => (e as { phase: { kind: string } }).phase.kind);
    expect(phases).toEqual(['armor', 'summon']);
    expect(ev.filter((e) => e.type === 'boss_warn')).toHaveLength(2);
  });
  it('adds come in two rounds of ten and no more, however long it lives', () => {
    const total = (o = {}) => boss(o).step(30 * 60).filter((e) => e.type === 'spawn').length;
    expect(total()).toBe(20);
    expect(total({ bossAddRounds: 1 })).toBe(10);
    expect(total({ bossAdds: false })).toBe(0);
  });
  it('the sand ring slows at most three crabs by a quarter for three seconds', () => {
    const s = standoff([{ type: 'boss_dune_crusher', at: 120, hp: 6500 }], { bossAdds: false });
    for (const [x, y] of [[150, 210], [200, 210], [100, 210], [150, 260]] as const) s.place('crab_brawler', x, y);
    s.foes[0]!.hp = 4000;
    let jammed = 0;
    for (let i = 0; i < 90; i++) { s.step(); jammed = Math.max(jammed, s.b.towers.filter((t) => t.jamPct === 0.25).length); }
    expect(jammed).toBe(3);
    s.step(120);
    expect(s.b.towers.every((t) => t.jamPct === 0)).toBe(true);
  });
  it('a boss that reaches the nest ends the battle at once', () => {
    const s = boss();
    s.foes[0]!.dist = s.b.paths[0]!.length - 0.1; s.foes[0]!.speed = 18;
    s.step(1);
    expect(s.b.nestHp).toBe(0);
    expect(s.b.outcome).toBe('lose');
  });
});

describe('targeting', () => {
  it('"first" means least road left, also across two entrances', () => {
    const b = new Battle(config({ mapId: 'dunes_03', waves: [wave([{ entry: 0 }, { entry: 1 }])] }));
    b.callWave(); b.step();
    const [a, c] = b.foes as [typeof b.foes[0], typeof b.foes[0]];
    expect([a.route, c.route]).toEqual([0, 1]);
    for (const f of b.foes) f.speed = 0;
    a.dist = 560; c.dist = 575;
    const t = b.place('crab_artillery', 420, 300);
    expect(t.ok).toBe(true);
    b.step();
    if (!t.ok) return;
    expect(b.acquire(t.tower, 400)).toBe(c);
    b.setTarget(t.tower.id, 'last');
    expect(b.acquire(t.tower, 400)).toBe(a);
  });
  it('"strong" takes the most health left, "close" the nearest', () => {
    const s = standoff([{ at: 120, hp: 50 }, { at: 150, hp: 900 }, { at: 90, hp: 400 }]);
    const t = s.place('crab_brawler', 120, 210);
    s.step();
    s.b.setTarget(t.id, 'strong'); expect(s.b.acquire(t, 200)).toBe(s.foes[1]);
    s.b.setTarget(t.id, 'close'); expect(s.b.acquire(t, 200)).toBe(s.foes[2]);
    s.b.setTarget(t.id, 'first'); expect(s.b.acquire(t, 200)).toBe(s.foes[1]);
  });
});

describe('horn', () => {
  it('a refused horn costs nothing; a good one deals 80, slows 30% and starts a 45 s wait', () => {
    const s = standoff([{ type: 'foe_shellback', at: 120 }]);
    expect(s.b.blowHorn(150, 160)).toEqual({ ok: false, issue: 'horn_wait' });
    s.b.horn.cooldown = 0;
    expect(s.b.blowHorn(150, 400)).toMatchObject({ ok: false, issue: 'horn_path' });
    expect(s.b.blowHorn(900, 410)).toMatchObject({ ok: false, issue: 'horn_empty' });
    expect(s.b.horn).toMatchObject({ uses: 3, cooldown: 0 });
    expect(s.b.blowHorn(150, 170).ok).toBe(true);
    expect(s.b.horn.uses).toBe(2);
    s.step(6);
    expect(1000 - s.foes[0]!.hp).toBeCloseTo(48, 6);
    expect(s.foes[0]!.slowPct).toBe(0.3);
    expect(s.b.blowHorn(150, 170)).toMatchObject({ ok: false, issue: 'horn_wait' });
    expect(s.b.horn.uses).toBe(2);
  });
});
