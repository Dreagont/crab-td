import { describe, expect, it } from 'vitest';
import { Bot } from '../src/bot/bot';
import { COMBAT, ULTI, WALLET } from '../src/data/rules';
import { STAGES, STAGE_IDS } from '../src/data/stages';
import type { AllyId, EnemyId, StageDef } from '../src/data/types';
import { ALLIES, ENEMIES, fighterDef } from '../src/data/units';
import { Battle, type BattleEvent, type Fighter } from '../src/sim/battle';

const EMPTY: StageDef = {
  ...STAGES[2], waves: [], reinforce: undefined, boss: undefined, timeLimit: null, walletUpgrade: true, enemyBaseHp: 100000,
};
const make = (stage: StageDef, units: (AllyId | null)[] = ['crab_brawler'], hero: AllyId | null = null, seed = 7) =>
  new Battle({ stage, units, levels: {}, hero, seed });

/** Places a fighter directly, so a test can set up one exact situation. */
function put(b: Battle, id: AllyId | EnemyId, x: number): Fighter {
  const side = id in ALLIES ? 'ally' : 'enemy';
  const f = (b as unknown as { addFighter(s: string, d: unknown, l: number): Fighter }).addFighter(side, fighterDef(id), 1);
  f.x = f.prevX = x;
  f.state = 'advance';
  return f;
}
const run = (b: Battle, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * COMBAT.tickRate && !b.outcome; i++) { b.step(); each?.(); }
};
const ofType = <T extends BattleEvent['type']>(b: Battle, type: T) =>
  b.events.filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);

describe('money, cooldown, cap', () => {
  it('charges and starts the cooldown together, and refuses without charging', () => {
    const b = make(EMPTY);
    expect(b.spawn(0)).toBeNull();
    expect(b.sand).toBe(WALLET.start - ALLIES.crab_brawler.cost);
    const after = b.sand;
    expect(b.spawn(0)).toBe('cooldown');
    expect(b.sand).toBe(after);
    b.slots[0]!.cdT = 0;
    expect(b.spawn(0)).toBe('money');
    expect(b.sand).toBe(after);
    expect(b.slots[0]!.cdT).toBe(0);
    expect(b.spawn(1)).toBe('empty');
  });

  it('refuses at the unit cap without charging', () => {
    const b = make(EMPTY);
    for (let i = 0; i < COMBAT.unitCap; i++) put(b, 'crab_brawler', 10);
    expect(b.spawn(0)).toBe('cap');
    expect(b.sand).toBe(WALLET.start);
    expect(b.slots[0]!.cdT).toBe(0);
  });

  it('refuses after the battle has ended', () => {
    const b = make(EMPTY);
    b.abandon();
    expect(b.spawn(0)).toBe('over');
    expect(b.sand).toBe(WALLET.start);
  });

  it('caps income, and the wallet upgrade works once', () => {
    const b = make(EMPTY);
    run(b, 60);
    expect(b.sand).toBe(WALLET.cap);
    expect(b.upgradeWallet()).toBe(true);
    expect(b.upgradeWallet()).toBe(false);
    expect(b.sand).toBe(WALLET.cap - WALLET.upgrade.cost);
    const before = b.sand;
    run(b, 1);
    expect(b.sand - before).toBeCloseTo(WALLET.upgrade.income, 5);
  });

  it('keeps capped enemies waiting instead of dropping them', () => {
    const b = make({ ...EMPTY, waves: [{ at: 0, anchor: 'start', spacing: 0, units: ['foe_runner', 'foe_runner'] }] });
    const blockers = Array.from({ length: COMBAT.unitCap }, () => put(b, 'foe_brute', 900));
    b.step();
    expect(b.count('enemy')).toBe(COMBAT.unitCap);
    expect(b.queued).toBe(2);
    blockers[0]!.hp = 0; blockers[0]!.state = 'dead';
    b.step(); b.step();
    expect(b.queued).toBe(1);
    expect(b.count('enemy')).toBe(COMBAT.unitCap);
  });
});

describe('contact and targeting', () => {
  it('never lets the two lines cross', () => {
    for (const id of STAGE_IDS) {
      const b = make(STAGES[id], ['crab_brawler', 'crab_sand', 'crab_guard', 'crab_storm'], 'crab_eclipse', id);
      const bot = new Bot('sloppy', id, { spawn: (i) => b.spawn(i), ulti: () => b.castUlti(), wallet: () => b.upgradeWallet() });
      run(b, 150, () => {
        bot.update(b);
        const a = b.front('ally'), e = b.front('enemy');
        if (a !== null && e !== null) expect(e - a).toBeGreaterThan(0);
      });
    }
  });

  it('hits the base only when no defender is left', () => {
    const b = make(EMPTY);
    put(b, 'crab_brawler', 970);
    const foe = put(b, 'foe_brute', 1000);
    run(b, 3);
    expect(ofType(b, 'base_hit')).toHaveLength(0);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    foe.state = 'dead';
    run(b, 3);
    expect(ofType(b, 'base_hit').length).toBeGreaterThan(0);
  });

  it('prefers a blocker standing right behind the nearest target', () => {
    const b = make(EMPTY);
    put(b, 'crab_brawler', 500);
    const guard = put(b, 'crab_guard', 490);
    const shooter = put(b, 'foe_shooter', 600);
    b.step();
    expect(shooter.target).toBe(guard.id);
  });

  it('picks a new target when the old one dies in the windup, and hits once', () => {
    const b = make(EMPTY);
    const me = put(b, 'crab_brawler', 500);
    const first = put(b, 'foe_brute', 530);
    const second = put(b, 'foe_brute', 532);
    b.step();
    expect(me.target).toBe(first.id);
    first.state = 'dead';
    run(b, ALLIES.crab_brawler.windup + 0.2);
    expect(second.maxHp - second.hp).toBe(ALLIES.crab_brawler.damage);
  });

  it('resolves each attack once per cycle', () => {
    const b = make(EMPTY);
    put(b, 'crab_brawler', 500);
    const foe = put(b, 'foe_brute', 530);
    foe.stunT = 9999;
    run(b, 5 * ALLIES.crab_brawler.period);
    const hits = ofType(b, 'hit').filter((e) => e.id === foe.id).length;
    expect(hits).toBeGreaterThanOrEqual(4);
    expect(hits).toBeLessThanOrEqual(5);
  });
});

describe('projectiles and shields', () => {
  it('a guard between shooter and target takes the shot at 65%', () => {
    const b = make(EMPTY);
    const art = put(b, 'crab_artillery', 400);
    const guard = put(b, 'crab_guard', 440);
    const shooter = put(b, 'foe_shooter', 520);
    for (const f of [art, guard, shooter]) f.stunT = 9999;
    (b as unknown as { shoot(...a: unknown[]): void }).shoot(shooter, art, 100, null, false, 0);
    run(b, 1);
    expect(ofType(b, 'block')).toHaveLength(1);
    expect(guard.maxHp - guard.hp).toBeCloseTo(65, 5);
    expect(art.hp).toBe(art.maxHp);
  });

  it('a shot whose target died lands at most once', () => {
    const b = make(EMPTY);
    const art = put(b, 'crab_artillery', 400);
    const a = put(b, 'foe_runner', 560), c = put(b, 'foe_brute', 570);
    for (const f of [art, a, c]) f.stunT = 9999;
    (b as unknown as { shoot(...x: unknown[]): void }).shoot(art, a, 40, null, false, 0);
    b.step();
    a.state = 'dead';
    run(b, 2);
    expect(c.maxHp - c.hp).toBe(40);
    expect(b.projectiles).toHaveLength(0);
  });

  it('slows do not stack: the strongest one wins', () => {
    const b = make(EMPTY);
    const foe = put(b, 'foe_brute', 600);
    const land = (b as unknown as { land(p: unknown, f: Fighter, d: number): void }).land.bind(b);
    land({ source: 'crab_frost', third: ALLIES.crab_frost.thirdHit }, foe, 1);
    land({ source: 'crab_hexer', third: ALLIES.crab_hexer.thirdHit }, foe, 1);
    expect(foe.slowMul).toBe(0.65);
    run(b, 1.6);
    expect(foe.slowMul).toBe(1);
  });
});

describe('ulti', () => {
  const cast = () => {
    const b = make(EMPTY, ['crab_brawler'], 'crab_eclipse');
    const me = put(b, 'crab_guard', 500);
    me.stunT = 9999;
    b.ultiCharge = 1;
    return b;
  };

  it('damages every enemy in range exactly once and never drags them through the line', () => {
    const b = cast();
    const foes = [530, 560, 600, 660].map((x) => put(b, 'foe_brute', x));
    const outside = put(b, 'foe_brute', 570 + ULTI.radius + 60);
    for (const f of [...foes, outside]) f.stunT = 9999;
    expect(b.castUlti()).toBeNull();
    run(b, 2, () => { for (const f of foes) expect(f.x).toBeGreaterThanOrEqual(500 + COMBAT.contactGap); });
    for (const f of foes) expect(f.maxHp - f.hp).toBe(ULTI.damage);
    expect(outside.hp).toBe(outside.maxHp);
    expect(ofType(b, 'ulti_blast')).toHaveLength(1);
    expect(b.castUlti()).toBe('charging');
  });

  it('does not pull a boss and only staggers it briefly', () => {
    const b = cast();
    const boss = put(b, 'boss_reef_warden', 640);
    boss.state = 'recover'; boss.stateT = boss.stateDur = 9999;
    b.castUlti();
    run(b, ULTI.gather + ULTI.pull + 0.05);
    expect(boss.x).toBe(640);
    expect(boss.hp).toBe(boss.maxHp - ULTI.damage);
    expect(boss.stunT).toBeLessThanOrEqual(Math.round(ULTI.bossStun * COMBAT.tickRate));
  });

  it('keeps the charge when nobody is in range', () => {
    const b = cast();
    put(b, 'foe_brute', 900);
    expect(b.castUlti()).toBe('no_target');
    expect(b.ultiCharge).toBe(1);
  });

  it('charges only while both sides are fighting', () => {
    const b = make(EMPTY, ['crab_brawler'], 'crab_eclipse');
    run(b, 10);
    expect(b.ultiCharge).toBe(0);
  });
});

describe('stages', () => {
  it('spawns a boss once, by time or by base HP, and guards the base meanwhile', () => {
    for (const trigger of ['time', 'hp'] as const) {
      const b = make({ ...STAGES[3], waves: [], reinforce: undefined });
      if (trigger === 'hp') b.base.enemy.hp = b.base.enemy.maxHp * 0.5;
      run(b, trigger === 'hp' ? 2 : 37);
      expect(b.fighters.filter((f) => f.def.id === 'boss_reef_warden')).toHaveLength(1);
      expect(b.baseGuard('enemy')).toBe('immune');
      run(b, 40);
      expect(ofType(b, 'boss')).toHaveLength(1);
      expect(ofType(b, 'spawn').filter((e) => e.def === 'boss_reef_warden')).toHaveLength(1);
    }
  });

  it('drops the base guard when every boss is down', () => {
    const b = make({ ...STAGES[5], waves: [], reinforce: undefined });
    run(b, 42);
    expect(b.bosses).toHaveLength(2);
    b.bosses[0]!.state = 'dead';
    b.step();
    expect(b.baseGuard('enemy')).toBe('immune');
    b.bosses[0]!.state = 'dead';
    b.step();
    expect(b.baseGuard('enemy')).toBe('none');
    expect(ofType(b, 'boss_down')).toHaveLength(1);
  });

  it('a telegraph always precedes the boss sweep by the configured time', () => {
    const b = make({ ...EMPTY });
    const boss = put(b, 'boss_reef_warden', 560);
    boss.skillCd = 0;
    const guard = put(b, 'crab_guard', 500);
    let warned = -1, struck = -1;
    run(b, 2, () => {
      if (warned < 0 && ofType(b, 'telegraph').length) warned = b.tick;
      if (struck < 0 && ofType(b, 'strike').some((e) => e.skill)) struck = b.tick;
    });
    expect((struck - warned) / COMBAT.tickRate).toBeCloseTo(0.9, 1);
    expect(guard.hp).toBeLessThan(guard.maxHp);
  });

  it('the tutorial waits for the player and cannot be lost or won before it has been played', () => {
    const b = make(STAGES[1]);
    run(b, 120);
    expect(b.outcome).toBeNull();
    expect(b.wavesReleased).toBe(1);
    expect(b.base.ally.hp).toBe(800);
    b.base.enemy.hp = 5;
    (b as unknown as { hurtBase(s: string, d: number, f: string): void }).hurtBase('enemy', 99, 'crab_brawler');
    expect(b.base.enemy.hp).toBe(1);
  });

  it('grants the guard and one trial ulti', () => {
    const b = make(STAGES[1]);
    b.spawn(0);
    run(b, 14);
    expect(b.slots[1]!.unit).toBe('crab_guard');
    run(b, 10);
    expect(b.ultiReady).toBe(true);
    for (let i = 0; i < 600 && b.castUlti() !== null; i++) b.step();
    expect(b.stats.ultis).toBe(1);
    run(b, 5);
    expect(b.ultiUsable).toBe(false);
  });

  it('warns 20s before the limit, then loses by timeout', () => {
    const b = make({ ...EMPTY, timeLimit: 30 });
    run(b, 11);
    expect(ofType(b, 'time_warning')).toHaveLength(1);
    run(b, 30);
    expect(b.outcome).toBe('lose');
    expect(b.loseReason).toBe('timeout');
  });

  it('is deterministic for the same seed and inputs', () => {
    const play = () => {
      const b = make(STAGES[5], ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer'], 'crab_eclipse', 99);
      const bot = new Bot('active', 3, { spawn: (i) => b.spawn(i), ulti: () => b.castUlti(), wallet: () => b.upgradeWallet() });
      run(b, 200, () => bot.update(b));
      return JSON.stringify([b.tick, b.outcome, b.base, b.stats, b.events]);
    };
    expect(play()).toBe(play());
  });

  it('runs with 48 units alive', () => {
    const b = make(EMPTY);
    for (let i = 0; i < COMBAT.unitCap; i++) { put(b, 'crab_guard', 400 - i); put(b, 'foe_brute', 500 + i); }
    run(b, 10);
    expect(b.count('ally') + b.count('enemy')).toBeGreaterThan(20);
  });
});

describe('a Common Lv1 squad', () => {
  it.each(STAGE_IDS)('can beat stage %i without owning the hero', (id) => {
    const squads: Record<number, AllyId[]> = { 1: ['crab_brawler'], 2: ['crab_brawler', 'crab_guard', 'crab_artillery'] };
    let wins = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const b = make(STAGES[id], squads[id] ?? ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer'], null, seed);
      const bot = new Bot('active', seed, { spawn: (i) => b.spawn(i), ulti: () => b.castUlti(), wallet: () => b.upgradeWallet() });
      run(b, 200, () => bot.update(b));
      if (b.outcome === 'win') wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(6);
  });
});

describe('config sanity', () => {
  it('every attack cycle has room for its phases', () => {
    for (const d of [...Object.values(ALLIES), ...Object.values(ENEMIES)]) {
      expect(d.period - d.windup - d.impactHold, d.id).toBeGreaterThan(0.1);
      if (d.attack === 'projectile') expect(d.projectileSpeed, d.id).toBeGreaterThan(0);
    }
  });
});
