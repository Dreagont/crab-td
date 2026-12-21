import { describe, expect, it } from 'vitest';
import { Bot, playOut } from '../src/bot/bot';
import { campaignConfig } from '../src/data/modes';
import { Battle } from '../src/sim/battle';
import { Path } from '../src/sim/path';
import { config, standoff, wave } from './helpers';

describe('path', () => {
  const p = new Path([[0, 0], [100, 0], [100, 100]]);
  it('measures distance along the road, not across it', () => {
    expect(p.at(50)).toMatchObject({ x: 50, y: 0, tx: 1, ty: 0 });
    expect(p.at(p.length - 20)).toMatchObject({ tx: 0, ty: 1 });
    expect(p.at(p.length - 20).y).toBeCloseTo(80, 6);
    // Two 74-unit straights and a rounded corner between a chord (36.8) and the sharp corner (52).
    expect(p.length).toBeGreaterThan(148 + 36.7);
    expect(p.length).toBeLessThan(200);
  });
  it('never jumps in a corner', () => {
    let last = p.at(0, { x: 0, y: 0, tx: 1, ty: 0, seg: 0 }), prev = { x: last.x, y: last.y };
    for (let d = 1; d <= p.length; d++) { last = p.at(d); expect(Math.hypot(last.x - prev.x, last.y - prev.y)).toBeLessThanOrEqual(1.0001); prev = { x: last.x, y: last.y }; }
  });
  it('finds the closest point on a segment, not the closest vertex', () => {
    expect(p.nearest(40, 20)).toMatchObject({ distance: 20, along: 40, x: 40, y: 0 });
  });
});

describe('placement', () => {
  const b = () => new Battle(config());
  it('keeps 48 units from the middle of the road, measured to the segment', () => {
    expect(b().spotIssue(150, 207)).toBe('path');
    expect(b().spotIssue(150, 208)).toBeNull();
  });
  it('refuses the rim, the entrances, rocks and other crabs', () => {
    const g = b();
    expect(g.spotIssue(20, 300)).toBe('bounds');
    expect(g.spotIssue(60, 215)).toBe('end');
    const rock = g.map.props.find((p) => p.blocks)!;
    expect(g.spotIssue(rock.x, rock.y)).toBe('prop');
    expect(g.place('crab_brawler', 150, 210).ok).toBe(true);
    expect(g.spotIssue(197, 210)).toBe('overlap');
    expect(g.spotIssue(198, 210)).toBeNull();
  });
  it('snaps to the ten-unit grid', () => {
    const r = b().place('crab_brawler', 153, 214);
    expect(r.ok && [r.tower.x, r.tower.y]).toEqual([150, 210]);
  });
});

describe('spending', () => {
  it('a refused action changes nothing', () => {
    const b = new Battle(config({ cash: 150, squad: ['crab_brawler'] }));
    const before = () => [b.cash, b.towers.length, b.stats.spent];
    expect(b.place('crab_hexer', 150, 210)).toEqual({ ok: false, issue: 'squad' });
    expect(b.place('crab_brawler', 150, 170)).toEqual({ ok: false, issue: 'path' });
    expect(before()).toEqual([150, 0, 0]);
    const r = b.place('crab_brawler', 150, 210);
    expect(before()).toEqual([50, 1, 100]);
    expect(b.place('crab_brawler', 250, 220)).toEqual({ ok: false, issue: 'cash' });
    expect(r.ok && b.upgrade(r.tower.id)).toEqual({ ok: false, issue: 'cash' });
    expect(before()).toEqual([50, 1, 100]);
  });
  it('upgrades cost 80, 150, 260 and selling returns 70% of everything spent, rounded down', () => {
    const b = new Battle(config({ cash: 1000 }));
    const r = b.place('crab_brawler', 150, 210);
    if (!r.ok) throw new Error();
    b.upgrade(r.tower.id); b.upgrade(r.tower.id);
    expect(b.cash).toBe(1000 - 100 - 80 - 150);
    expect(b.upgrade(r.tower.id)).toEqual({ ok: false, issue: 'branch' });
    expect(b.upgrade(r.tower.id, 'a').ok).toBe(true);
    expect(b.upgradeIssue(r.tower.id, 'b')).toBe('branch');
    // 100 + 80 + 150 + 260 = 590, of which 413 comes back.
    expect(b.sell(r.tower.id)).toEqual({ ok: true, refund: 413 });
    expect(b.cash).toBe(1000 - 590 + 413);
    expect(b.sell(r.tower.id)).toEqual({ ok: false, issue: 'missing' });
  });
  it('respects the level cap, the copy limit and the field limit', () => {
    const b = new Battle(config({ maxLevel: 2, maxTowers: 6 }));
    const ids: number[] = [];
    for (const x of [100, 150, 200, 250]) { const r = b.place('crab_brawler', x, 215); if (r.ok) ids.push(r.tower.id); }
    expect(ids).toHaveLength(4);
    expect(b.place('crab_brawler', 100, 300)).toEqual({ ok: false, issue: 'copies' });
    expect(b.place('crab_eclipse', 100, 300).ok).toBe(true);
    expect(b.place('crab_eclipse', 160, 300)).toEqual({ ok: false, issue: 'copies' });
    expect(b.place('crab_guard', 160, 300).ok).toBe(true);
    expect(b.place('crab_guard', 220, 300)).toEqual({ ok: false, issue: 'cap' });
    b.upgrade(ids[0]!); b.upgrade(ids[0]!);
    expect(b.upgrade(ids[0]!, 'a')).toEqual({ ok: false, issue: 'locked' });
  });
});

describe('waves', () => {
  it('pays income once per cleared wave and the early bonus once per early call', () => {
    const b = new Battle(config({ cash: 0, waves: [wave([{ hp: 1 }], 50), wave([{ hp: 1 }], 60), wave([{ hp: 1 }], 70)] }));
    expect(b.callWave()).toEqual({ ok: true, bonus: 0 });
    expect(b.callWave()).toEqual({ ok: false, issue: 'spawning' });
    b.step();
    b.foes[0]!.hp = 0.0001; b.foes[0]!.dots.push({ towerId: 1, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 90, left: 1, key: 'x' });
    b.step();
    expect(b.cash).toBe(50);
    expect(b.countdown).toBe(8);
    // Eight seconds left, two sand each.
    expect(b.callWave()).toEqual({ ok: true, bonus: 16 });
    expect(b.cash).toBe(66);
    expect(b.callWave()).toEqual({ ok: false, issue: 'spawning' });
    expect(b.cash).toBe(66);
    b.step();
    expect(b.callWave()).toEqual({ ok: true, bonus: 16 });
    b.step();
    expect(b.callWave()).toEqual({ ok: false, issue: 'no_wave' });
  });
  it('gifts arrive when their wave is clear, also for a player who always calls the next wave early', () => {
    const b = new Battle(config({ squad: ['crab_brawler'], horn: false, grants: [{ wave: 2, unit: 'crab_artillery' }], unlocks: [{ wave: 2, feature: 'horn' }], waves: [wave([{ hp: 1e6 }]), wave([{ hp: 1e6 }]), wave([{ hp: 1e6 }])] }));
    const kill = (index: number) => { b.foes.find((f) => f.wave === index)!.dots.push({ towerId: 1, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 1e9, left: 1, key: 'x' }); b.step(); };
    b.callWave(); b.step(); b.callWave(); b.step();
    // Wave 2 falls first: wave 1 is still walking, so nothing is due yet.
    kill(1);
    expect([b.squad, b.horn.open]).toEqual([['crab_brawler'], false]);
    b.callWave(); b.step(); kill(0);
    expect(b.phase).toBe('wave');
    expect([b.squad, b.horn.open]).toEqual([['crab_brawler', 'crab_artillery'], true]);
    expect(b.drain().filter((e) => e.type === 'grant' || e.type === 'unlock')).toHaveLength(2);
  });
  it('starts the next wave by itself after eight seconds, with no bonus', () => {
    const b = new Battle(config({ waves: [wave([{ hp: 1 }]), wave([{ hp: 1 }])] }));
    b.callWave(); b.step();
    b.foes[0]!.dots.push({ towerId: 1, unit: 'crab_hexer', kind: 'acid', stacks: 1, dps: 90, left: 1, key: 'x' });
    b.step();
    for (let i = 0; i < 239; i++) b.step();
    expect(b.nextWave).toBe(1);
    b.step(); b.step();
    expect(b.nextWave).toBe(2);
    expect(b.stats.earlyBonus).toBe(0);
  });
  it('losing wins over winning when the last foe empties the nest; a survivable last leak is a win', () => {
    const last = (nestHp: number) => {
      const s = standoff([{ type: 'foe_elite', at: 120 }], { nestHp });
      s.foes[0]!.dist = s.b.paths[0]!.length - 0.1; s.foes[0]!.speed = 39;
      s.step(1);
      return [s.b.outcome, s.b.nestHp];
    };
    expect(last(4)).toEqual(['lose', 0]);
    expect(last(5)).toEqual(['win', 1]);
  });
  it('nothing can be done once the battle is over', () => {
    const s = standoff([{ type: 'foe_elite', at: 120 }], { nestHp: 4 });
    const t = s.place('crab_brawler', 150, 210);
    s.foes[0]!.dist = 1e6; s.step(1);
    const cash = s.b.cash;
    expect([s.b.place('crab_brawler', 250, 220), s.b.upgrade(t.id), s.b.sell(t.id), s.b.callWave()].map((r) => !r.ok && r.issue)).toEqual(['over', 'over', 'over', 'over']);
    expect(s.b.cash).toBe(cash);
  });
});

describe('determinism and checkpoints', () => {
  const cfg = () => campaignConfig(4, { runId: 'd', seed: 11, squad: ['crab_brawler', 'crab_artillery', 'crab_guard', 'crab_hexer'], highest: 4 });
  it('the same seed and actions give the same battle, whatever the batch size', () => {
    const one = playOut(new Battle(cfg()), { policy: 'active', seed: 3 }, 2000), two = playOut(new Battle(cfg()), { policy: 'active', seed: 3 }, 2000);
    expect(two).toEqual(one);
    const a = new Battle(cfg()), b = new Battle(cfg());
    for (const g of [a, b]) { g.place('crab_artillery', 400, 190); g.place('crab_brawler', 300, 170); g.callWave(); }
    b.record = false;
    for (let i = 0; i < 900; i++) { a.step(); a.drain(); }
    for (let i = 0; i < 450; i++) { b.step(); b.step(); }
    expect([b.cash, b.nestHp, b.time, b.foes.map((f) => [f.type, f.dist, f.hp])]).toEqual([a.cash, a.nestHp, a.time, a.foes.map((f) => [f.type, f.dist, f.hp])]);
  });
  it('only saves between waves, and restoring twice gives the same battle both times with no extra money', () => {
    // This policy never overlaps waves, so there is a quiet moment after each one.
    const b = new Battle(cfg()), bot = new Bot(b, { policy: 'spam', seed: 3 });
    expect(b.checkpoint()).toBeNull();
    bot.step(); b.step();
    while (!(b.phase === 'build' && b.nextWave >= 3)) {
      if (b.phase === 'over') throw new Error('lost');
      if (b.phase === 'wave') expect(b.checkpoint()).toBeNull();
      bot.step(); b.step();
    }
    const n = b.nextWave;
    const cp = JSON.parse(JSON.stringify(b.checkpoint()!)) as NonNullable<ReturnType<Battle['checkpoint']>>;
    const r1 = Battle.restore(cfg(), cp), r2 = Battle.restore(cfg(), cp);
    expect([r1.cash, r1.nestHp, r1.nextWave]).toEqual([b.cash, b.nestHp, n]);
    expect(r1.checkpoint()).toEqual(r2.checkpoint());
    expect(r1.checkpoint()!.towers).toEqual(cp.towers);
    for (const r of [r1, r2]) { r.callWave(); for (let i = 0; i < 600; i++) r.step(); }
    expect(r1.cash).toBe(r2.cash);
    // The restored copy owns its data: playing it on does not reach back into the save.
    expect(cp.nextWave).toBe(n);
  });
});
