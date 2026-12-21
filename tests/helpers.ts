import { PLACE } from '../src/data/rules';
import type { BattleConfig, FoeId, SpawnEvent, UnitId, WaveMod, WavePlan } from '../src/data/types';
import { Battle, type BattleEvent, type Foe, type Tower } from '../src/sim/battle';

/** A single wave with exactly these spawns; nothing from the stage tables leaks into a rule test. */
export const wave = (spawns: Partial<SpawnEvent>[], income = 0, mods: WaveMod[] = []): WavePlan => ({
  token: 'test', tier: 1, income, boss: null, bossHp: 0, mods, spawns: spawns.map((s, index) => ({ t: 0, foe: 'foe_scout', entry: 0, hp: 1000, index, ...s })),
});
export const config = (o: Partial<BattleConfig> = {}): BattleConfig => ({
  runId: 't', mode: 'campaign', difficulty: 'normal', stars: {}, ref: 1, title: 't', mapId: 'reef_01', seed: 1, cash: 100_000, nestHp: 20, waves: [wave([{}])], stageHp: 1,
  squad: ['crab_brawler', 'crab_guard', 'crab_artillery', 'crab_hexer', 'crab_frost', 'crab_sand', 'crab_storm', 'crab_eclipse'],
  maxTowers: PLACE.maxTowers, maxLevel: 5, horn: true, bossAdds: true, bossAddRounds: 99, waveDelay: 8, tutorial: false, grants: [], unlocks: [], ...o,
});

/**
 * A battle on map 1 with foes standing still at chosen distances along the first straight
 * (which runs from x=30 to x=274 at y=160, so distance d is the point x = 30 + d).
 */
export function standoff(foes: { type?: FoeId; at: number; hp?: number }[], o: Partial<BattleConfig> = {}, mods: WaveMod[] = []): { b: Battle; foes: Foe[]; step: (n?: number) => BattleEvent[]; place: (u: UnitId, x: number, y: number, level?: number, branch?: 'a' | 'b') => Tower } {
  const b = new Battle(config({ waves: [wave(foes.map((f) => ({ foe: f.type ?? 'foe_scout', hp: f.hp ?? 1000 })), 0, mods)], ...o }));
  b.callWave();
  b.step();
  const list = [...b.foes];
  list.forEach((f, i) => { f.speed = 0; f.dist = foes[i]!.at; });
  b.step();
  b.drain();
  return {
    b, foes: list,
    step: (n = 1) => { const out: BattleEvent[] = []; for (let i = 0; i < n; i++) { b.step(); out.push(...b.drain()); } return out; },
    place: (u, x, y, level = 0, branch) => {
      const r = b.place(u, x, y);
      if (!r.ok) throw new Error(`place: ${r.issue}`);
      for (let l = 1; l <= level; l++) { const up = b.upgrade(r.tower.id, l === 3 ? branch : undefined); if (!up.ok) throw new Error(`upgrade: ${up.issue}`); }
      r.tower.pause = 0;
      b.drain();
      return r.tower;
    },
  };
}
export const hitsOn = (events: BattleEvent[], id?: number) => events.filter((e): e is Extract<BattleEvent, { type: 'hit' }> => e.type === 'hit' && (id === undefined || e.foeId === id));

/** Steps until the first direct hits land and returns only those. */
export function firstStrike(s: ReturnType<typeof standoff>, limit = 120): Extract<BattleEvent, { type: 'hit' }>[] {
  for (let i = 0; i < limit; i++) { const h = hitsOn(s.step()); if (h.length) return h; }
  return [];
}
