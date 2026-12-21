import type { AllyId } from '../data/types';
import { ULTI, WALLET } from '../data/rules';
import { ALLIES } from '../data/units';
import type { Battle } from '../sim/battle';
import { Rng } from '../sim/rng';

export type BotStyle = 'active' | 'spam_brawler' | 'sloppy';

/**
 * A scripted player for balance runs and browser tests. It only uses inputs a person has.
 * A win here says the stage is beatable, not that it is fun.
 */
export class Bot {
  private readonly rng: Rng;
  private nextAct = 0;
  constructor(
    readonly style: BotStyle,
    seed: number,
    private readonly act: { spawn: (slot: number) => void; ulti: () => void; wallet: () => void },
  ) { this.rng = new Rng(seed ^ 0x51ab); }

  update(b: Battle): void {
    if (b.tick < this.nextAct || b.outcome) return;
    const sloppy = this.style === 'sloppy';
    this.nextAct = b.tick + (sloppy ? 25 : 8) + this.rng.int(sloppy ? 50 : 14);

    const slot = (id: AllyId) => b.slots.findIndex((s) => s.unit === id);
    const alive = (id: AllyId) => b.fighters.filter((f) => f.def.id === id).length;
    const tryId = (id: AllyId): boolean => {
      const i = slot(id);
      if (i < 0 || b.spawnCheck(i)) return false;
      this.act.spawn(i);
      return true;
    };

    if (this.style === 'spam_brawler') { tryId('crab_brawler'); return; }
    if (sloppy) {
      const filled = b.slots.map((s, i) => (s.unit ? i : -1)).filter((i) => i >= 0);
      const pick = filled[this.rng.int(filled.length)]!;
      if (!b.spawnCheck(pick)) this.act.spawn(pick);
      if (b.ultiReady && this.rng.next() < 0.1) this.act.ulti();
      return;
    }

    const aim = b.ultiReady ? b.ultiAim() : null;
    if (aim !== null) {
      const caught = b.fighters.filter((f) => f.side === 'enemy' && Math.abs(f.x - aim) <= ULTI.radius);
      if (caught.length >= 3 || caught.some((f) => f.def.boss) || (b.front('ally') ?? 0) < 250) this.act.ulti();
    }
    if (b.canUpgradeWallet() && b.time > 12 && b.time < 60 && b.count('ally') >= 3
      && b.sand > WALLET.upgrade.cost + 40) { this.act.wallet(); return; }

    if (alive('crab_guard') < 2 && slot('crab_guard') >= 0) {
      if (tryId('crab_guard')) return;
      if (alive('crab_guard') === 0 && b.sand < ALLIES.crab_guard.cost && alive('crab_brawler') > 0) return;
    }
    if (alive('crab_artillery') < 4 && b.count('ally') > 0 && tryId('crab_artillery')) return;
    if (alive('crab_hexer') < 2 && b.count('ally') > 1 && tryId('crab_hexer')) return;
    tryId('crab_brawler');
  }
}
