import { BOSSES } from '../data/enemies';
import { CAPTAIN, KING, MOTHER, TICK, TITAN } from '../data/rules';
import type { BossPhase } from '../data/types';
import type { Battle } from './battle';
import type { Foe } from './foe';
import { WINDS } from './lands';

const EPS = 1e-9;
const def = (type: string) => BOSSES[type as keyof typeof BOSSES];

export function bossStep(b: Battle): void {
  const s = b.boss;
  if (!s) return;
  const f = b.foe(s.foeId);
  if (!f || !f.alive) return;
  s.addsLeft = s.addsLeft.filter((a) => {
    if (a.at > b.time + EPS) return true;
    let t = b.time;
    for (const g of def(s.type).adds[a.i]!.groups) t = b.queueGroup(g, t, f.wave) + 0.8;
    return false;
  });
  habits(b, f);
  // One warning at a time, so two thresholds crossed by one hit still read clearly.
  const c = s.casts[0];
  if (!c) return;
  if (c.stage === 'warn' && c.phase.kind !== 'hurl' && c.phase.kind !== 'bolt') { c.x = f.x; c.y = f.y; }
  c.left -= TICK;
  if (c.left > EPS) return;
  if (c.stage === 'active') { s.casts.shift(); if (s.casts[0]) announce(b, f, s.casts[0].phase); return; }
  land(b, f, c.phase, c);
  b.emit({ type: 'boss_phase', phase: c.phase, x: c.x, y: c.y });
  c.stage = 'active';
  c.left = Math.max(c.phase.dur, 0.2);
}

/** What a phase does once its warning is over. */
function land(b: Battle, f: Foe, p: BossPhase, at: { x: number; y: number; aims?: number[] }): void {
  switch (p.kind) {
    case 'armor': f.buffPts = p.amount; f.buffLeft = p.dur; break;
    case 'summon': if (p.group && b.config.bossAdds) b.queueGroup(p.group, b.time, f.wave); break;
    case 'jam': jamAround(b, f.x, f.y, p.radius!, p.amount, p.dur, p.maxTargets); break;
    case 'ward': b.wards.push({ x: at.x, y: at.y, r: p.radius!, left: p.dur, amount: p.amount }); break;
    case 'enrage': f.armor = 0; f.speed *= 1 + p.amount; break;
    case 'sprout': {
      // Beside the road and a little ahead, where the crabs that are already shooting can reach it.
      const road = b.track(f);
      const r = b.spawn('foe_scout', f.route, p.amount * (f.maxHp / def(f.type).hp), f.wave, Math.min(road.length - MOTHER.clear, f.dist + MOTHER.ahead), true, 0);
      Object.assign(r, { part: 'root', speed: 0, leak: 0, armor: 0, plates: 0, mend: 0, rage: 0, lane: f.count++ % 2 ? -MOTHER.beside : MOTHER.beside, immune: ['slow', 'freeze', 'root', 'push'] });
      b.emit({ type: 'sprout', foeId: r.id, x: r.x, y: r.y });
      break;
    }
    case 'call': {
      const g = p.group!, exit = b.track(f).jumps.at(-1)?.at ?? 0;
      for (let i = 0; i < g.count; i++) b.spawn(g.foe, f.route, p.amount * b.config.stageHp, f.wave, Math.max(0, exit - i * CAPTAIN.apart), true, i);
      break;
    }
    case 'hurl': case 'bolt': jamAround(b, at.x, at.y, p.radius!, 1, p.dur, 99, at.aims); break;
    case 'soar': {
      const road = b.track(f), to = Math.min(road.length - KING.land, f.dist + road.length * p.amount);
      if (to <= f.dist + 60) break;
      const down = road.at(to);
      f.glide = { ax: f.x, ay: f.y, bx: down.x, by: down.y, from: f.dist, to, k: 0, was: 0 };
      break;
    }
  }
}

function jamAround(b: Battle, x: number, y: number, r: number, pct: number, dur: number, max = 99, only?: readonly number[]): void {
  const hit = b.towers.map((t) => ({ t, d: Math.hypot(t.x - x, t.y - y) })).filter((o) => (only ? only.includes(o.t.id) : o.d <= r)).sort((p, q) => p.d - q.d || p.t.id - q.t.id).slice(0, max);
  for (const { t } of hit) b.jam(t, pct, dur, pct >= 1 ? 'stun' : 'wave');
}

/** Tells everyone what is coming, and where: some blows are aimed at the crabs, not at the ground under the boss. */
function announce(b: Battle, f: Foe, phase: BossPhase): void {
  const c = b.boss!.casts[0]!;
  c.x = f.x; c.y = f.y;
  if (phase.kind === 'hurl') {
    // Where the most crabs stand close together.
    let best = 0;
    for (const t of b.towers) { const n = b.towers.filter((o) => Math.hypot(o.x - t.x, o.y - t.y) <= phase.radius!).length; if (n > best) { best = n; c.x = t.x; c.y = t.y; } }
  } else if (phase.kind === 'bolt') {
    const aims = [...b.towers].sort((p, q) => q.spent - p.spent || p.id - q.id).slice(0, phase.maxTargets);
    c.aims = aims.map((t) => t.id);
    if (aims[0]) { c.x = aims[0].x; c.y = aims[0].y; }
  }
  b.emit({ type: 'boss_warn', phase, x: c.x, y: c.y, aims: (c.aims ?? []).flatMap((id) => { const t = b.tower(id); return t ? [{ x: t.x, y: t.y }] : []; }) });
}
export function castPhase(b: Battle, f: Foe, phase: BossPhase): void {
  const s = b.boss!;
  s.casts.push({ phase, stage: 'warn', left: phase.telegraph, x: f.x, y: f.y });
  if (s.casts.length === 1) announce(b, f, phase);
}

/** Things a boss keeps doing between its phases. */
function habits(b: Battle, f: Foe): void {
  switch (f.type) {
    case 'boss_root_mother': {
      f.urge = b.flood ? MOTHER.tide : 0;
      const roots = b.foes.filter((o) => o.part === 'root' && o.alive).length;
      if (roots) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * MOTHER.mend * roots * TICK);
      return;
    }
    case 'boss_ghost_captain':
      f.skillT = (f.skillT + TICK) % (CAPTAIN.every + CAPTAIN.dur);
      f.faint = f.skillT >= CAPTAIN.every - EPS;
      return;
    case 'boss_magma_titan':
      // Its shell goes soft over an open crack in the ground.
      if (b.vents.some((v) => Math.hypot(v.x - f.x, v.y - f.y) <= TITAN.near)) { if (f.meltLeft <= 0) b.emit({ type: 'melt', foeId: f.id, x: f.x, y: f.y }); f.meltLeft = TITAN.melt; } else if (f.meltLeft > 0) f.meltLeft -= TICK;
      return;
    case 'boss_storm_king': {
      const hp = f.hp / f.maxHp;
      f.skillT += TICK;
      if (hp > KING.fly) { if (f.skillT >= KING.shift - EPS) { f.skillT = 0; turnWind(b); } } else if (hp <= KING.rage && f.skillT >= KING.every - EPS) { f.skillT = 0; castPhase(b, f, KING_BOLT); }
      return;
    }
    default:
  }
}
/** Lightning on the two crabs that cost the most. Not tied to a threshold, so it lives outside the table of phases. */
const KING_BOLT: BossPhase = { at: 0, kind: 'bolt', telegraph: KING.warn, dur: KING.stun, amount: 1, radius: 40, maxTargets: KING.targets, label: 'Sét nhắm vào 2 cua mạnh nhất' };
function turnWind(b: Battle): void {
  const i = b.wind ? WINDS.indexOf(b.wind) : 0;
  b.setWind(WINDS[(i + 1) % WINDS.length]!);
}

/** The captain's gate leaves a chill where it steps out. */
export function bossThroughGate(b: Battle, f: Foe, x: number, y: number): void {
  if (f.type === 'boss_ghost_captain') jamAround(b, x, y, CAPTAIN.radius, CAPTAIN.jam, CAPTAIN.jamDur);
}

export function bossThresholds(b: Battle, f: Foe): void {
  const s = b.boss;
  if (!s || s.foeId !== f.id) return;
  def(s.type).phases.forEach((phase, i) => {
    if (s.fired[i] || f.hp > f.maxHp * phase.at + EPS) return;
    s.fired[i] = true;
    castPhase(b, f, phase);
  });
}
/** One tick of riding the wind. Nothing on the ground slows it, and it always lands well before the nest. */
export function glideStep(b: Battle, f: Foe): void {
  const g = f.glide!, dx = g.bx - g.ax, dy = g.by - g.ay, long = Math.hypot(dx, dy) || 1;
  g.was = g.k;
  g.k = Math.min(1, g.k + (f.speed * KING.glide * TICK) / Math.max(long, 40));
  f.dist = g.from + (g.to - g.from) * g.k;
  f.x = g.ax + dx * g.k; f.y = g.ay + dy * g.k; f.tx = dx / long; f.ty = dy / long;
  if (Math.abs(dx) > 1) f.facing = dx > 0 ? 1 : -1;
  if (g.k < 1) return;
  f.glide = null;
  b.settle(f);
  b.emit({ type: 'land', foeId: f.id, x: f.x, y: f.y });
}

/** What is left of a boss's work once it falls: roots wither. */
export function bossGone(b: Battle): void { for (const o of b.foes) if (o.part === 'root' && o.alive) b.wither(o); }
