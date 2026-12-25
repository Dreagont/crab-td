import { describe, expect, it } from 'vitest';
import { POLICIES, SiegeBot, autoDeck, dataProblems, deckFor, deckProblems, matchOf, ownedBefore, replayOf, runHeadless, runReplay } from '../src/invasion/bot';
import { BASE, baseConfig, diff, hashOf, patch, problems } from '../src/invasion/config';
import { CRABS, CRAB_IDS, FIRST_DECK, HZ, STARTERS, U, atLevel, starsFor, ticks, xpFor, type CrabId, type FoeKind } from '../src/invasion/data';
import { SAVE_KEY, Store, V1_KEY, advice, grow, isOpen, newProfile, readProfile, readV1, settle, slotKey, xpOf } from '../src/invasion/profile';
import { Match, type Crab, type Foe, type MatchEvent, type MatchResult } from '../src/invasion/sim';
import { STAGES, fieldOf } from '../src/invasion/stages';

const start = (stage = 1, deck: readonly CrabId[] = FIRST_DECK, config = BASE, level = 1) => new Match({ matchId: 't', stage, deck, levels: Object.fromEntries(CRAB_IDS.map((c) => [c, level])), seed: 5, config });
const rich = (count = 12) => ({ ...baseConfig(), endless: true, count });
/** Nobody home: only the road. */
const empty = (deck: readonly CrabId[] = FIRST_DECK, config = BASE) => { const m = start(1, deck, config); m.foes = []; return m; };
const run = (m: Match, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * HZ && !m.over; i++) { m.step(); each?.(); } };
const send = (m: Match, i: number) => m.act({ type: 'deploy', deckIndex: i });
/** Puts a crab on the road for free, wherever the test wants it. */
const put = (m: Match, id: CrabId, d: number): Crab => {
  const old = m.config, i = m.deck.indexOf(id);
  m.config = { ...old, endless: true, count: 99, pop: 99 }; m.readyAt[i] = 0;
  const v = send(m, i); m.config = old;
  if (!v.ok) throw new Error(`${id}: ${v.reasons.join()}`);
  const c = m.crabs.at(-1)!; c.d = c.pd = d;
  return c;
};
const foe = (m: Match, kind: FoeKind): Foe => m.foes.find((f) => f.kind === kind && f.zone === m.zone)!;
const only = (m: Match, ...kinds: FoeKind[]) => { m.foes = m.foes.filter((f) => f.zone !== m.zone || kinds.includes(f.kind)); };
/** Clears gates until this one is the open one. */
const reach = (m: Match, zone: number) => { while (m.zone < zone) m.cheat.jump(); m.drain(); return m; };
const events = (m: Match, type: MatchEvent['type']) => m.drain().filter((e) => e.type === type);

describe('dữ liệu', () => {
  it('30 cua, 20 màn, 8 + 22 loài mở khóa không lặp, loài nào cũng có nội tại', () => expect(dataProblems()).toEqual([]));
  it('bảng số đúng thiết kế ở vài chỗ dễ gõ nhầm', () => {
    expect([CRABS.Red.cost, CRABS.Hermit.hp, CRABS.Bomb.hit, CRABS.Mecha.range, CRABS.WorldCrusher.cost]).toEqual([50, 255, 320, 19, 1200]);
    expect(STAGES.map((s) => s.limit)).toEqual([300, 330, 360, 360, 420, 360, 390, 390, 420, 450, 390, 420, 420, 450, 450, 420, 450, 450, 480, 480]);
  });
  it('đường nào cũng nằm trong sân, tháp không đứng trên đường', () => {
    for (const s of STAGES) {
      const { path, zones } = fieldOf(s);
      for (const p of path.points) expect(p[0] > 0 && p[0] < 1000 && p[1] > 90 && p[1] < 560, `màn ${s.id}`).toBe(true);
      const m = start(s.id);
      for (const f of m.foes) if (f.side) { expect(path.nearest(f.x, f.y).distance, `màn ${s.id} ${f.kind}`).toBeGreaterThan(34); expect(f.y > 60 && f.y < 590 && f.x > 10 && f.x < 990, `màn ${s.id} ${f.kind} ra ngoài`).toBe(true); }
      zones.forEach((z) => expect(z.at).toBeGreaterThan(z.from));
    }
  });
  it('phòng thủ mặc định và ngoại lệ của từng màn', () => {
    const kinds = (stage: number, zone: number) => start(stage).foes.filter((f) => f.zone === zone).map((f) => f.kind).sort().join();
    expect(kinds(2, 0)).toBe('archer,soldier,soldier,village_core'); expect(kinds(4, 2)).toBe('archer,cannon,captain,mender,soldier,soldier,soldier');
    expect(kinds(7, 2)).toContain('sniper'); expect(kinds(7, 2)).not.toContain('archer'); expect(kinds(11, 3)).toContain('mage');
    expect(kinds(17, 2)).toBe('cannon,cannon,captain,soldier,soldier,soldier'); expect(kinds(18, 3)).toContain('archer'); expect(kinds(19, 3).match(/pillar/g)).toHaveLength(2);
  });
});

describe('gọi quân và tiền', () => {
  it('Ẩn Sĩ + Cua Đỏ: còn 30 vàng, 3 điểm, 2 con; 12 giây sau có 150', () => {
    const m = empty();
    expect(send(m, 1).ok && send(m, 0).ok).toBe(true);
    expect([m.gold, m.popUsed, m.crabs.length]).toEqual([30, 3, 2]);
    run(m, 12); expect(m.gold).toBe(150);
  });
  it('chưa gọi con đầu thì không có gì chạy; không bấm thì không có cua mới', () => {
    const m = start(); for (let i = 0; i < 200; i++) m.step();
    expect([m.tick, m.gold, m.phase]).toEqual([0, 200, 'preview']);
    expect(m.act({ type: 'economyUp' }).reasons).toEqual(['idle']);
    const e = empty(); send(e, 0); run(e, 60); expect(e.crabs.length).toBe(1);
  });
  it('Cua Đỏ hồi đúng 40 tick; hai lệnh cùng tick chỉ ăn một', () => {
    const m = empty(FIRST_DECK, rich()); expect(send(m, 0).ok).toBe(true); expect(send(m, 0).reasons).toEqual(['cd']);
    run(m, 39 / HZ); expect(m.tick).toBe(39); expect(send(m, 0).ok).toBe(false); m.step(); expect(send(m, 0).ok).toBe(true);
  });
  it('lệnh bị từ chối không mất gì và nói đủ lý do', () => {
    const m = empty(); send(m, 1); const gold = m.gold, v = send(m, 1);
    expect(v.reasons.sort()).toEqual(['cd', 'gold']); expect([m.gold, m.crabs.length, m.commands.length]).toEqual([gold, 1, 1]);
    expect(send(m, 9).reasons).toEqual(['deck']);
  });
  it('12 con là đầy dù còn điểm; 19 điểm thì không thả được cua 2 điểm', () => {
    const c = rich(); c.crabs.Red.max = 50; c.crabs.Red.cd = 0;
    const m = empty(FIRST_DECK, c); for (let i = 0; i < 12; i++) expect(send(m, 0).ok).toBe(true);
    expect(send(m, 0).reasons).toEqual(['count']);
    const d = rich(40); d.crabs.Red.max = 50; d.crabs.Red.cd = 0;
    const n = empty(FIRST_DECK, d); for (let i = 0; i < 19; i++) send(n, 0);
    expect(send(n, 1).reasons).toEqual(['pop']); expect(send(n, 0).ok).toBe(true);
  });
  it('giới hạn riêng từng loài, và chỉ một Thần thoại sống một lúc', () => {
    const c = rich(); c.crabs.Medic.cd = 0; const m = empty(FIRST_DECK, c); send(m, 2); send(m, 2); expect(send(m, 2).reasons).toEqual(['species']);
    const deck: CrabId[] = ['Red', 'Hermit', 'Galaxy', 'Chronos', 'Medic', 'Bomb'], n = empty(deck, rich()); send(n, 2); expect(send(n, 3).reasons).toEqual(['mythic']);
    n.crabs[0]!.hp = 0; n.step(); expect(send(n, 3).ok).toBe(true);
  });
  it('kinh tế: giá, thu nhập, ví chặn mọi nguồn tiền và đếm phần tràn', () => {
    const m = empty(); send(m, 0); run(m, 10); expect(m.gold).toBe(250); expect(m.act({ type: 'economyUp' }).ok).toBe(true); expect([m.gold, m.rate, m.wallet]).toEqual([50, 15, 800]);
    run(m, 2); expect(m.gold).toBe(80);
    const n = empty(); send(n, 0); run(n, 60); expect(n.gold).toBe(500); expect(Math.round(n.overflow)).toBe(250);
  });
  it('thẻ đắt hơn ví nói rõ là ví quá nhỏ', () => { const m = empty(['Red', 'Hermit', 'Galaxy', 'Medic', 'Bomb', 'Pirate']); expect(send(m, 2).reasons).toEqual(['wallet']); });
  it('mọi cấu hình gốc đều mua được bậc kinh tế kế tiếp bằng ví đang có', () => expect(problems(BASE)).toEqual([]));
});

describe('chiếm chốt', () => {
  it('cua cũ đứng yên tại chỗ, cua mới ra ở cờ vừa chiếm; thưởng một lần', () => {
    const m = start(2); const c = put(m, 'Red', 60); m.step(); const d = c.d, gold = m.gold;
    foe(m, 'village_core').hp = 0; m.step();
    expect(m.zone).toBe(1); expect(c.d - d).toBeLessThan(3); expect(m.gold - gold).toBeGreaterThanOrEqual(200); expect(m.gold - gold).toBeLessThan(203);
    expect(put(m, 'Hermit', m.spawnAt).d).toBe(m.field.zones[0]!.at); expect(m.foes.every((f) => f.zone >= 1)).toBe(true);
  });
  it('cầu cho +5 đúng một lần: Kinh tế II sau cầu là 20 mỗi giây', () => {
    const m = start(2); put(m, 'Red', 60); m.cheat.jump(); m.cheat.gold(500); m.act({ type: 'economyUp' });
    const g = foe(m, 'guardian'); m.hit(null, g, 9999); m.hit(null, g, 9999); m.step();
    expect([m.zone, m.rate]).toEqual([2, 20]);
  });
  it('lâu đài không mất máu khi vua còn sống, kể cả vì cháy', () => {
    const m = reach(start(1), 1), core = foe(m, 'castle_core'), hp = core.hp;
    put(m, 'Red', m.spawnAt); m.burn(core, 100, 4, 'Magma'); m.hit(null, core, 500); run(m, 3); expect(core.hp).toBe(hp);
    foe(m, 'king').hp = 0; m.step(); m.hit(null, core, 500); expect(core.hp).toBe(hp - 500);
  });
  it('thành sụp đúng tick cuối vẫn tính thắng; hết giờ là thua', () => {
    const m = reach(start(1), 1); put(m, 'Red', m.spawnAt); m.tick = 300 * HZ - 1; foe(m, 'king').hp = 0; foe(m, 'castle_core').hp = 0; m.step(); expect(m.phase).toBe('won');
    const n = start(1); put(n, 'Red', 30); n.tick = 300 * HZ - 1; n.step(); expect(n.phase).toBe('lost'); const t = n.tick; n.step(); expect(n.tick).toBe(t); expect(events(n, 'end')).toHaveLength(1);
  });
  it('lính 3 vàng, tháp 25, viện quân không có tiền', () => {
    const m = start(4); put(m, 'Red', 30); m.step(); let g = m.gold; foe(m, 'archer').hp = 0; m.step(); expect(m.gold - g).toBeGreaterThanOrEqual(25);
    reach(m, 2); const captain = foe(m, 'captain'); captain.hp = captain.max * 0.4; m.step(); const called = m.foes.filter((f) => f.kind === 'soldier' && !f.bounty);
    expect(called).toHaveLength(2); g = m.gold; m.step(); expect(m.foes.filter((f) => !f.bounty && f.kind === 'soldier')).toHaveLength(2);
  });
});

describe('nội tại', () => {
  const duel = (id: CrabId, kind: FoeKind = 'village_core', stage = 1, zone = 0) => { const m = reach(start(stage, [id, 'Red', 'Hermit', 'Medic', 'Bomb', 'Pirate'].filter((c, i, a) => a.indexOf(c) === i).slice(0, 6) as CrabId[]), zone); only(m, kind); const f = foe(m, kind); m.foes = m.foes.filter((o) => o === f || o.zone > m.zone); f.def = { ...f.def, every: 0 }; f.d = f.post; const c = put(m, id, f.d - (f.def.r + 3) * U); return { m, c, f }; };
  const blow = (d: ReturnType<typeof duel>, n = 1) => { const hp = d.f.hp; let k = d.c.blows; for (let i = 0; i < 400 && d.c.blows < k + n; i++) d.m.step(); return hp - d.f.hp; };
  it('Cua Đỏ: đòn thứ 3 thêm 12', () => { const d = duel('Red'); expect([blow(d), blow(d), blow(d), blow(d)]).toEqual([13, 13, 25, 13]); });
  it('Cua Dừa: đòn đầu vào mỗi nhà gấp đôi', () => { const d = duel('Coconut'); expect([blow(d), blow(d)]).toEqual([72, 36]); });
  it('Cua Chạy: chạy đủ 2 giây thì đòn kế gấp đôi', () => { const d = duel('Runner'); expect(blow(d)).toBe(16); d.c.run = ticks(2); expect([blow(d), blow(d)]).toEqual([32, 16]); });
  it('Cua Máy và Nghiền Thế Giới đau hơn với nhà', () => { expect(blow(duel('Mecha'))).toBeCloseTo(261); expect(blow(duel('WorldCrusher'))).toBe(520); });
  it('Hoàng Đế Vực Sâu: đòn thứ 4 thêm hai càng, không thêm quân', () => { const d = duel('AbyssalEmperor'); expect([blow(d), blow(d), blow(d), blow(d)]).toEqual([115, 115, 115, 285]); expect(d.m.crabs).toHaveLength(1); });
  it('Hải Tặc: đòn thứ 4 xuyên giáp; Cua Cát xuyên nửa giáp hai nhát đầu', () => {
    const p = duel('Pirate', 'guardian', 12, 1); p.f.armor = 0.5; expect([blow(p), blow(p), blow(p), blow(p)]).toEqual([16, 16, 16, 32]);
    const s = duel('Sand', 'guardian', 12, 1); s.f.armor = 0.5; expect([blow(s), blow(s), blow(s)].map((n) => Math.round(n * 100) / 100)).toEqual([6.75, 6.75, 4.5]);
  });
  it('Cua Độc bớt 10 điểm giáp, Dung Nham đốt nhà 16 mỗi giây', () => {
    const t = duel('Toxic', 'guardian', 12, 1); t.f.armor = 0.4; blow(t); expect(t.m.armorOf(t.f)).toBeCloseTo(0.3);
    const g = duel('Magma'); blow(g); g.c.hp = 0; const hp = g.f.hp; run(g.m, 5); expect(hp - g.f.hp).toBeGreaterThan(60); expect(hp - g.f.hp).toBeLessThanOrEqual(64.01);
  });
  it('Cua Mìn nổ đúng một lần, bị chặn 2 giây hoặc gặp trùm thì còn 60%, chết dọc đường không nổ', () => {
    const d = duel('Bomb'), hp = d.f.hp; run(d.m, 5); expect(hp - d.f.hp).toBe(320); expect(d.m.crabs).toHaveLength(0); expect(events(d.m, 'boom')).toHaveLength(1);
    const b = duel('Bomb', 'guardian', 2, 1), h = b.f.hp; run(b.m, 1); expect(h - b.f.hp).toBe(192);
    const s = duel('Bomb', 'soldier'); s.f.hp = s.f.max = 1000; run(s.m, 1.5); expect(s.f.hp).toBe(1000); run(s.m, 2); expect(s.f.hp).toBe(808);
    const k = duel('Bomb'); k.c.hp = 0; run(k.m, 1); expect(k.f.hp).toBe(k.f.max);
  });
  it('Cứu Thương hồi người yếu nhất, không tự hồi, rảnh thì bắn 8', () => {
    const d = duel('Medic'), pal = put(d.m, 'Hermit', d.c.d); d.c.hp = 10; pal.hp = 100; run(d.m, 0.2); expect(pal.hp).toBe(124); expect(d.c.hp).toBe(10); pal.hp = pal.max; expect(d.m.tally.Medic.healed).toBe(24);
    const s = duel('Medic'); expect(blow(s)).toBe(8);
  });
  it('Phượng Hoàng sống lại một lần, giữ chỗ khi chờ', () => {
    const m = empty(['Phoenix', 'Red', 'Hermit', 'Medic', 'Bomb', 'Pirate']), c = put(m, 'Phoenix', 100); c.hp = 0; m.step(); expect([m.crabs.length, m.popUsed, m.active().length]).toEqual([1, 4, 0]);
    run(m, 2.1); expect(c.hp).toBe(128); c.hp = 0; m.step(); expect(m.crabs).toHaveLength(0); expect(m.popUsed).toBe(0);
  });
  it('Sấm Sét nảy 3 mục tiêu khác nhau 1 / 0,7 / 0,5', () => {
    const m = start(1, ['Thunder', ...STARTERS.slice(0, 5)]); only(m, 'soldier'); const a = foe(m, 'soldier'); const b = { ...a, id: 901, hp: 1000 }, c = { ...a, id: 902, hp: 1000 }; a.hp = 1000; m.foes = [a, b, c]; for (const f of m.foes) f.def = { ...f.def, every: 0 };
    put(m, 'Thunder', a.d - 20); m.step(); expect(m.foes.map((f) => 1000 - f.hp)).toEqual([60, 42, 30]);
  });
  it('Băng Giá đóng băng lính ở đòn 3 và chỉ ghìm trùm 10%', () => {
    const d = duel('Frost', 'soldier'); d.f.hp = d.f.max = 5000; blow(d, 3); expect(d.f.frozenUntil).toBeGreaterThan(d.m.tick);
    const b = duel('Frost', 'guardian', 2, 1); blow(b, 3); expect([b.f.chill, b.f.frozenUntil]).toEqual([0.1, 0]);
  });
  it('Thiên Hà gom lính về một chỗ, không qua chốt; Bạch Tuộc giữ chân lính', () => {
    const g = duel('Galaxy', 'soldier'); g.f.hp = g.f.max = 9000; const mate = { ...g.f, id: 950, d: g.f.d + 24, post: g.f.d + 24 }; g.m.foes.push(mate); blow(g, 3); expect(Math.abs(mate.d - g.f.d)).toBeLessThan(3);
    const k = duel('Kraken', 'soldier'); k.f.hp = k.f.max = 9000; run(k.m, 0.2); expect(k.f.rootUntil).toBeGreaterThan(k.m.tick); expect(k.m.crabs[0]!.castAt).toBeGreaterThan(0);
  });
  it('Thời Gian làm chậm tối đa 3 tháp', () => { const m = start(4, ['Chronos', 'Red', 'Hermit', 'Medic', 'Bomb', 'Pirate']), a = foe(m, 'archer'); put(m, 'Chronos', a.d); m.step(); expect(a.dragUntil).toBe(m.tick + ticks(4)); });
});

describe('đỡ đòn', () => {
  /** One arrow, straight at the only crab in front. */
  const shot = (id: CrabId, kind: 'arrow' | 'shell' = 'arrow', hit = 100) => { const m = empty([id, 'Red', 'Hermit', 'Medic', 'Bucket', 'Knight'].filter((c, i, a) => a.indexOf(c) === i) as CrabId[]), c = put(m, id, 100); c.max = c.hp = 1000; const fire = () => { m.shots.push({ id: 99, kind, from: 0, source: 'archer', zone: 0, target: c.id, d: c.d, r: 40, hit, magic: false, born: m.tick, at: m.tick + 1, x0: 0, y0: 0, side: 0 }); const hp = c.hp; m.step(); return hp - c.hp; }; return { m, c, fire }; };
  it('Ẩn Sĩ giảm 25%, Mai Xanh nuốt 35 của đòn đầu, Cua Đá chịu vùng tốt', () => {
    expect(shot('Hermit').fire()).toBe(75); const b = shot('Blue'); expect([b.fire(), b.fire()]).toEqual([65, 100]);
    expect(shot('Rock', 'shell').fire()).toBe(65); expect(shot('Rock').fire()).toBe(100);
  });
  it('Tí Hon né một đòn đơn mỗi 8 giây, không né được pháo', () => { const t = shot('Tiny'); expect([t.fire(), t.fire()]).toEqual([0, 100]); run(t.m, 8); expect(t.fire()).toBe(0); expect(shot('Tiny', 'shell').fire()).toBe(100); });
  it('Cua Xô đỡ thay đạn đơn, không đỡ thay đạn vùng', () => {
    const a = shot('Red'), b = put(a.m, 'Bucket', 100); b.max = b.hp = 1000; expect(a.fire()).toBe(0); expect(b.hp).toBe(940); expect(a.fire()).toBe(100);
    const s = shot('Red', 'shell'), p = put(s.m, 'Bucket', 100); p.hp = p.max = 1000; expect(s.fire()).toBe(100); expect(p.hp).toBe(900);
  });
  it('Bong Bóng giảm nửa, che cả cua gọi sau; không gì giảm quá 80%', () => {
    const s = shot('Hermit'); s.m.act({ type: 'skill', id: 'shield' }); expect(s.fire()).toBe(37.5); expect(s.m.act({ type: 'skill', id: 'shield' }).reasons).toEqual(['wait']);
    s.c.waveUntil = 9999; const w = s.fire(); expect(w).toBeGreaterThanOrEqual(20);
  });
  it('Hiệp Sĩ hút tháp; Bắn Tỉa đang khóa không đổi mục tiêu', () => {
    const m = reach(start(7, ['Knight', 'Thunder', 'Bucket', 'Red', 'Hermit', 'Medic']), 2); only(m, 'sniper', 'captain'); const s = foe(m, 'sniper');
    const t = put(m, 'Thunder', s.d - 24 * U); run(m, 2); const first = m.shots.find((x) => x.kind === 'snipe')!; expect(first.target).toBe(t.id);
    const k = put(m, 'Knight', s.d - 15 * U); m.step(); expect(k.tauntUntil).toBeGreaterThan(m.tick); expect(first.target).toBe(t.id); s.clock = 0; m.step(); expect(m.shots.filter((x) => x.kind === 'snipe').at(-1)!.target).toBe(k.id);
  });
  it('Cuồng Nộ cộng tốc đánh cho cua, không cho Cua Mìn nổ thêm', () => { const m = start(1, ['Red', 'Hermit', 'Medic', 'Bomb', 'Pirate', 'Thunder']); only(m, 'village_core'); const f = foe(m, 'village_core'), c = put(m, 'Red', f.d - 8 * U); m.step(); m.act({ type: 'skill', id: 'frenzy' }); run(m, 7); expect(c.blows).toBeGreaterThanOrEqual(10); });
});

describe('cơ chế màn', () => {
  it('màn 3: 6 lớp khiên, đòn phá lớp cuối không lọt; cháy và đòn phụ không bóc', () => {
    const m = reach(start(3), 2); put(m, 'Red', m.spawnAt); foe(m, 'king').hp = 0; m.step(); const f = foe(m, 'castle_core'); expect(f.layers).toBe(6);
    m.burn(f, 10, 4, 'Magma'); run(m, 1); m.hit(null, f, 50, { proc: true }); expect(f.layers).toBe(6); f.burn = null;
    for (let i = 0; i < 6; i++) expect(m.hit(null, f, 500)).toBe(0); expect([f.layers, f.hp]).toEqual([0, f.max]); expect(m.hit(null, f, 50)).toBe(50);
  });
  it('màn 4: thợ sửa hồi tối đa 5 lần', () => {
    const m = reach(start(4), 2); only(m, 'mender', 'captain'); const f = foe(m, 'captain'), c = put(m, 'Red', f.d - 12 * U); c.max = c.hp = 1e9; c.hit = 0; f.hp = f.max * 0.6; const at = f.hp; f.def = { ...f.def, blocks: true }; foe(m, 'mender').hp = 1e9; foe(m, 'mender').def = { ...foe(m, 'mender').def };
    run(m, 60); expect((f.hp - at) / f.max).toBeCloseTo(0.15, 5); expect(foe(m, 'mender').mends).toBe(5);
  });
  it('màn 5: đập đất sau 2 giây báo, còn nửa máu gọi 4 lính một lần', () => {
    const m = reach(start(5), 3); only(m, 'king', 'castle_core'); const k = foe(m, 'king'), c = put(m, 'Red', k.d - 10 * U); c.max = c.hp = 1e9; c.hit = 0;
    run(m, 8); const s = m.drain().flatMap((e) => (e.type === 'shot' && e.shot.kind === 'slam' ? [e.shot] : [])); expect(s).toHaveLength(1); expect(s[0]!.at - s[0]!.born).toBe(40); expect(k.def.name).toBe('Vua Cát');
    k.hp = k.max * 0.4; m.step(); expect(m.foes.filter((f) => f.kind === 'soldier')).toHaveLength(4); k.hp = k.max; m.step(); k.hp = k.max * 0.4; run(m, 1); expect(m.foes.filter((f) => f.kind === 'soldier')).toHaveLength(4);
  });
  it('màn 6: nước rút thì giáp ở cầu còn một nửa', () => { const m = reach(start(6), 1); put(m, 'Red', m.spawnAt); m.step(); const f = foe(m, 'soldier'); expect(m.armorOf(f)).toBeCloseTo(0.4); run(m, 14.5); expect(m.armorOf(f)).toBeCloseTo(0.2); run(m, 6); expect(m.armorOf(f)).toBeCloseTo(0.4); });
  it('màn 8: gió đẩy lùi 4 lần, không qua điểm gọi, Cua Đá đứng yên', () => {
    const m = reach(start(8, ['Rock', 'Red', 'Hermit', 'Medic', 'Bomb', 'Pirate']), 1); only(m, 'guardian'); const at = m.spawnAt, rock = put(m, 'Rock', at + 50), red = put(m, 'Red', at + 50), late = put(m, 'Hermit', at + 4); for (const c of [rock, red, late]) c.def.speed = 0.0001;
    run(m, 12.2); expect(rock.d).toBeCloseTo(at + 50, 1); expect(red.d).toBeCloseTo(at + 14, 1); expect(late.d).toBeCloseTo(at, 1); run(m, 60); expect(m.drain().filter((e) => e.type === 'pushed')).toHaveLength(4);
  });
  it('màn 9: xe sống qua 8 giây thì chỉ huy có khiên 180 trong 6 giây; chiếm chốt rồi hết xe', () => {
    const m = reach(start(9), 2); only(m, 'captain'); const c = put(m, 'Red', m.spawnAt); c.def.speed = 0.0001; const f = foe(m, 'captain'); run(m, 5); expect(m.foes.some((x) => x.kind === 'cart')).toBe(true); run(m, 7.2); expect(f.ward).toBe(180); run(m, 6.2); expect(f.wardUntil <= m.tick).toBe(true);
    m.cheat.jump(); run(m, 30); expect(m.foes.some((x) => x.kind === 'cart')).toBe(false);
  });
  it('màn 10: lưới khóa đòn 2 con gần nhất 3 giây', () => { const m = reach(start(10), 3); only(m, 'king', 'castle_core'); const k = foe(m, 'king'), cs = (['Red', 'Hermit', 'Pirate'] as const).map((c, i) => { const x = put(m, c, k.d - (12 + i * 3) * U); x.max = x.hp = 1e9; return x; }); for (let i = 0; i < 300 && !cs.some((c) => c.netUntil > m.tick); i++) m.step(); expect(cs.filter((c) => c.netUntil > m.tick)).toHaveLength(2); });
  it('màn 11: thùng vỡ, một giây sau nổ địch, không đụng cua', () => { const m = start(11), c = put(m, 'Red', 40), b = foe(m, 'barrel'), core = foe(m, 'village_core'); c.def.speed = 0.0001; expect(b.max).toBe(120); core.d = b.d + 20; b.hp = 0; m.step(); expect(core.hp).toBe(core.max); run(m, 1.1); expect(core.max - core.hp).toBe(220); expect(c.hp).toBe(c.max); });
  it('màn 12: Người Giữ Cầu đánh xong thì hở giáp 2 giây', () => { const m = reach(start(12), 1); only(m, 'guardian'); const f = foe(m, 'guardian'), c = put(m, 'Hermit', f.d - 8 * U); c.max = c.hp = 1e9; expect(m.armorOf(f)).toBe(0.4); for (let i = 0; i < 200 && f.hitAt < 0; i++) m.step(); expect(m.armorOf(f)).toBe(0); run(m, 2.1); expect(m.armorOf(f)).toBe(0.4); });
  it('màn 14: sương giảm tầm 35%, tan là như cũ, không dưới 4', () => { const m = reach(start(14), 2); put(m, 'Red', m.spawnAt); m.step(); expect(m.reach(20)).toBe(20); run(m, 11); expect(m.reach(20)).toBeCloseTo(13); expect(m.reach(5)).toBe(4); run(m, 5); expect(m.reach(20)).toBe(20); });
  it('màn 15: đổi khiên lớp và khiên máu, không chồng', () => { const m = reach(start(15), 3); only(m, 'king', 'castle_core'); const k = foe(m, 'king'), c = put(m, 'Red', k.d - 12 * U); c.max = c.hp = 1e9; c.hit = 0; const seen: string[] = []; run(m, 50, () => { expect(k.layers > 0 && k.layersUntil > m.tick && k.ward > 0 && k.wardUntil > m.tick).toBe(false); for (const e of m.drain()) if (e.type === 'ward' && e.kind !== 'broken') seen.push(e.kind); }); expect(seen.slice(0, 3)).toEqual(['layers', 'hp', 'layers']); });
  it('màn 17: hai pháo lệch nhau 3 giây', () => { const m = reach(start(17), 2); only(m, 'cannon', 'captain'); const f = foe(m, 'cannon'), c = put(m, 'Red', f.d - 30); c.max = c.hp = 1e9; c.def.speed = 0.0001; const at: number[] = []; run(m, 20, () => { for (const e of m.drain()) if (e.type === 'shot') at.push(m.tick); }); expect(at.slice(1, 5).map((t, i) => t - at[i]!)).toEqual([60, 100, 60, 100]); });
  it('màn 19: mỗi trụ còn đứng đỡ 25%', () => { const m = reach(start(19), 3), f = foe(m, 'castle_core'); put(m, 'Red', m.spawnAt); foe(m, 'king').hp = 0; m.step(); expect(m.hit(null, f, 100)).toBe(50); foe(m, 'pillar').hp = 0; m.step(); expect(m.hit(null, f, 100)).toBe(75); foe(m, 'pillar').hp = 0; m.step(); expect(m.hit(null, f, 100)).toBe(100); });
  it('màn 20: qua pha là bỏ lịch cũ, không quay lại pha trước khi được hồi', () => {
    const m = reach(start(20), 3); only(m, 'king', 'castle_core'); const k = foe(m, 'king'), c = put(m, 'Red', k.d - 12 * U); c.max = c.hp = 1e9; c.hit = 0; for (let i = 0; i < 400 && !m.shots.some((s) => s.kind === 'slam'); i++) m.step();
    k.hp = k.max * 0.6; m.step(); expect(k.phase).toBe(2); expect(m.shots.some((s) => s.kind === 'slam')).toBe(false); k.hp = k.max; m.step(); expect(k.phase).toBe(2);
    run(m, 3); k.hp = k.max * 0.2; m.step(); expect([k.phase, k.layers, k.ward]).toEqual([3, 0, 0]); expect(m.foes.filter((f) => f.kind === 'soldier' || f.kind === 'mender').map((f) => f.kind).sort().join()).toBe('mender,soldier,soldier,soldier,soldier'); expect(m.foes.some((f) => f.kind === 'cannon')).toBe(false);
  });
});

describe('phối hợp', () => {
  const combos = (m: Match) => m.drain().filter((e) => e.type === 'combo').length;
  it('Dẫn điện chỉ khi mục tiêu đang lạnh, tắt được', () => {
    for (const [cold, on, want] of [[true, true, 72], [false, true, 60], [true, false, 60]] as const) { const m = start(2, ['Thunder', 'Frost', 'Red', 'Hermit', 'Medic', 'Bomb'], { ...baseConfig(), combos: on }); only(m, 'village_core'); const f = foe(m, 'village_core'); if (cold) f.chillUntil = 9999; put(m, 'Thunder', f.d - 15 * U); m.step(); expect(f.max - f.hp).toBe(want); expect(combos(m)).toBe(want === 72 ? 1 : 0); }
  });
  it('Phá giáp: Cua Mìn vào nhà nhiễm độc', () => { const m = start(2); only(m, 'village_core'); const f = foe(m, 'village_core'); f.hp = f.max = 5000; f.poison = { dps: 0, until: 9999, by: 'Toxic' }; put(m, 'Bomb', f.d - 11 * U); m.step(); expect(f.max - f.hp).toBeCloseTo(384); expect(combos(m)).toBe(1); });
  it('Hộ tống: hồi riêng 10 giây trên mỗi Ẩn Sĩ', () => { const m = empty(), h = put(m, 'Hermit', 200); put(m, 'Medic', 180); let n = 0; run(m, 9, () => { h.hp = 20; n += combos(m); }); expect(n).toBe(1); run(m, 3, () => { h.hp = 20; n += combos(m); }); expect(n).toBe(2); });
});

describe('chạy lại giống hệt', () => {
  it('cùng lệnh, từng tick hay từng mẻ 10 tick, đều ra một kết quả', () => {
    const a = runHeadless({ stage: 5, policy: 'adaptive', seed: 3, level: 4, delay: 2 }), b = runHeadless({ stage: 5, policy: 'adaptive', seed: 3, level: 4, delay: 2 });
    expect(a.replay).toEqual(b.replay); expect(runReplay(a.replay).checksum()).toBe(a.replay.checksum);
    const m = matchOf(a.replay), list = [...a.replay.commands]; while (!m.over && m.tick < a.replay.ticks) for (let i = 0; i < 10 && !m.over && m.tick < a.replay.ticks; i++) { while (list[0] && list[0].tick <= m.tick) m.act(list.shift()!.command); m.step(); } expect(m.checksum()).toBe(a.replay.checksum);
  });
  it('trận thua cũng xem lại được; bản ghi lệch số thì từ chối', () => {
    const lost = runHeadless({ stage: 12, policy: 'rush', seed: 1, level: 1, delay: 0 }); expect(lost.result.won).toBe(false); expect(runReplay(lost.replay).phase).toBe('lost');
    expect(() => matchOf({ ...lost.replay, configHash: 'khác' })).toThrow(); expect(() => matchOf({ ...lost.replay, engineVersion: 'crab-invasion-1' })).toThrow();
  });
  it('bản ghi giữ cả số đã đổi trong Lab', () => { const r = runHeadless({ stage: 1, policy: 'rush', seed: 1, level: 1, delay: 0, changes: [{ path: 'crabs.Red.hit', from: 13, to: 30 }] }); expect(r.replay.changes).toHaveLength(1); expect(runReplay(r.replay).checksum()).toBe(r.replay.checksum); });
});

describe('bot', () => {
  it('đội của bot luôn hợp lệ với cua có trước màn đó', () => { for (const s of STAGES) for (const p of POLICIES) { const owned = ownedBefore(s.id); expect(deckProblems(deckFor(p, owned).deck, owned), `màn ${s.id} ${p}`).toEqual([]); } });
  it('đội tự xếp luôn hợp lệ, kể cả khi có đủ 30 cua', () => { for (const s of STAGES) expect(deckProblems(autoDeck(ownedBefore(s.id)), ownedBefore(s.id))).toEqual([]); expect(deckProblems(autoDeck(CRAB_IDS), CRAB_IDS)).toEqual([]); });
  it('màn nào cũng có ít nhất một cách thắng bằng cua có trước màn', () => { for (const s of STAGES) expect(POLICIES.some((policy) => [1, 2].some((seed) => runHeadless({ stage: s.id, policy, seed, level: Math.min(20, Math.round(1 + (s.id - 1) * 0.68)), delay: 1 }).result.won)), `màn ${s.id}`).toBe(true); }, 60_000);
  it('không vượt giới hạn quân ở bất kỳ tick nào', () => { const m = start(5, deckFor('rush', ownedBefore(5)).deck, BASE, 5), b = new SiegeBot(m, 'rush'); for (let i = 0; i < 6000 && !m.over; i++) { b.step(); m.step(); expect(m.crabs.length).toBeLessThanOrEqual(12); expect(m.popUsed).toBeLessThanOrEqual(20); expect(m.foes.filter((f) => f.zone === m.zone && (f.kind === 'soldier' || f.kind === 'guard')).length).toBeLessThanOrEqual(8); } });
});

describe('cấu hình Lab', () => {
  it('đổi, so, gộp lại ra đúng bản cũ; số sai bị chặn', () => {
    const c = baseConfig(); c.crabs.Red.hp = 80; c.pop = 24; expect(diff(c).map((d) => d.path)).toEqual(['crabs.Red.hp', 'pop']); expect(hashOf(patch(BASE, diff(c)))).toBe(hashOf(c)); expect(hashOf(c)).not.toBe(hashOf(BASE));
    expect(problems({ ...c, pop: 'x' })).not.toEqual([]); expect(problems({ ...c, count: 0 })).not.toEqual([]); expect(problems(null)).not.toEqual([]); const poor = baseConfig(); poor.economy.cap[0] = 100; expect(problems(poor).join()).toContain('ví cấp 1'); expect(() => patch(BASE, [{ path: 'crabs.Nope.hp', to: 1 }])).toThrow();
  });
  it('đụng vào số giữa trận thì trận đó hết thưởng và không phát lại', () => { const m = start(1); const c = put(m, 'Hermit', 50); c.hp = c.max / 2; const n = baseConfig(); n.crabs.Hermit.hp = 510; n.count = 1; put(m, 'Red', 50); m.cheat.retune(n); expect([c.hp, c.max, m.crabs.length]).toEqual([255, 510, 2]); expect(m.result().cheated).toBe(true); expect(() => matchOf(replayOf(m))).toThrow(); });
});

describe('kinh nghiệm và bản lưu', () => {
  const result = (o: Partial<MatchResult> = {}): MatchResult => ({ ...start(1).result(), won: true, seconds: 100, gates: 1, joined: ['Red', 'Medic'], matchId: 'a', ...o });
  const box = () => { const v = new Map<string, string>(); return { v, getItem: (k: string) => v.get(k) ?? null, setItem: (k: string, s: string) => { v.set(k, s); }, removeItem: (k: string) => { v.delete(k); } }; };
  it('màn 1 lần đầu 120: lên cấp 2 dư 20; đánh lại thắng 80; thua màn 8 sau hai chốt 50; màn 20 lần đầu 280', () => {
    let p = settle(newProfile(), result())!.profile; expect(p.roster.Red).toEqual({ level: 2, xp: 20 }); expect(p.roster.Hermit).toEqual({ level: 1, xp: 0 });
    p = settle(p, result({ matchId: 'b' }))!.profile; expect(p.roster.Medic).toEqual({ level: 2, xp: 100 });
    expect(xpOf({ stage: 8, won: false, gates: 2 }, false)).toBe(50); expect(xpOf({ stage: 20, won: true, gates: 3 }, true)).toBe(280); expect(grow({ level: 1, xp: 0 }, 280)).toEqual({ level: 3, xp: 55 });
  });
  it('trả một lần cho mỗi trận; trận Lab không trả', () => { const p = settle(newProfile(), result())!.profile; expect(settle(p, result())).toBeNull(); expect(settle(newProfile(), result({ cheated: true }))).toBeNull(); });
  it('bắt kịp ×1,5 cho cua kém trung vị từ 3 cấp', () => { const levels = { Red: 2, Hermit: 6, Medic: 6, Bomb: 6, Pirate: 6, Thunder: 6 }, s = settle(newProfile(), result({ levels, joined: ['Red', 'Hermit'], won: false, gates: 3, stage: 6, matchId: 'x' }))!; expect(s.payout.gains.map((g) => g.xp)).toEqual([112, 75]); expect(settle(newProfile(), result({ levels, joined: ['Red'], won: false, gates: 3, stage: 6 }), false)!.payout.gains[0]!.xp).toBe(75); });
  it('đi hết 5 màn có 14 loài, 10 màn 20, 15 màn 26, 19 màn đủ 30, màn 20 không thêm', () => {
    let p = newProfile(); const seen: number[] = [];
    for (const s of STAGES) { expect(isOpen(p, s.id)).toBe(true); expect(isOpen(p, s.id + 1)).toBe(false); p = settle(p, result({ stage: s.id, gates: s.gates.length - 1, matchId: `m${s.id}` }))!.profile; seen.push(p.unlockedIds.length); }
    expect([seen[4], seen[9], seen[14], seen[18], seen[19]]).toEqual([14, 20, 26, 30, 30]); expect(new Set(p.unlockedIds).size).toBe(30);
  });
  it('sao, kỷ lục và huy hiệu không Thần thoại chỉ có tiến', () => { expect([starsFor(180, 300), starsFor(240, 300), starsFor(241, 300)]).toEqual([3, 2, 1]); let p = settle(newProfile(), result({ seconds: 100, mythic: true }))!.profile; p = settle(p, result({ seconds: 290, matchId: 'b' }))!.profile; expect(p.stageRecords[1]).toEqual({ seconds: 100, stars: 3, noMythic: true }); });
  it('cấp 20 là trần; máu và đòn tăng 3% mỗi cấp, làm tròn từ nửa lên', () => { expect(xpFor(1)).toBe(100); expect(grow({ level: 19, xp: 0 }, 99999)).toEqual({ level: 20, xp: 0 }); expect(atLevel(65, 2)).toBe(67); expect(atLevel(100, 20)).toBe(157); });
  it('ai hồi máu, đỡ đòn hay sống đủ 10 giây đều được tính tham chiến; chưa gọi thì không', () => { const m = empty(); send(m, 0); run(m, 9.5); expect(m.joined()).toEqual([]); run(m, 1); expect(m.joined()).toEqual(['Red']); });
  it('lưu, đọc lại; bản hỏng hay lạ thì để yên và không ghi đè', () => {
    const b = box(), s = new Store(b); s.settle(result()); expect(new Store(b).get().roster.Red.level).toBe(2); expect(s.settle(result())).toBeNull();
    b.v.set(SAVE_KEY, '{"schemaVersion":9,"x":1}'); const f = new Store(b); expect(f.foreign).toBe(true); f.settle(result({ matchId: 'z' })); expect(b.v.get(SAVE_KEY)).toBe('{"schemaVersion":9,"x":1}'); f.reset(); expect(f.foreign).toBe(false); expect(new Store(b).get().schemaVersion).toBe(2);
    b.v.set(SAVE_KEY, '{hỏng'); expect(new Store(b).foreign).toBe(true);
  });
  it('trình duyệt đầy: vẫn chơi, giữ bản chờ rồi ghi lại được', () => { const b = box(); let full = true; const s = new Store({ ...b, setItem: (k, v) => { if (full) throw new Error('quota'); b.setItem(k, v); } }); s.settle(result()); expect([s.saved, s.get().roster.Red.level]).toEqual([false, 2]); full = false; expect(s.write()).toBe(true); expect(new Store(b).get().roster.Red.level).toBe(2); });
  it('hai cửa sổ: ghi sau không xóa mất phần ghi trước', () => { const b = box(), one = new Store(b), two = new Store(b); one.settle(result()); two.update((p) => ({ ...p, taught: true })); const p = new Store(b).get(); expect([p.taught, p.roster.Red.level]).toEqual([true, 2]); });
  it('bản V1: chỉ đọc, chỉ đề nghị 5 loài khớp chắc chắn, không đụng khóa cũ', () => { const b = box(), old = JSON.stringify({ schemaVersion: 1, roster: { red: { level: 4, xp: 10 }, galaxy: { level: 9, xp: 0 }, hermit: { level: 1, xp: 0 } } }); b.v.set(V1_KEY, old); const s = new Store(b); expect(s.oldLevels()).toEqual([{ crab: 'Red', growth: { level: 4, xp: 10 } }]); s.takeV1(s.oldLevels()); expect(s.get().roster.Red.level).toBe(4); expect(s.get().unlockedIds).not.toContain('Galaxy'); expect(b.v.get(V1_KEY)).toBe(old); expect(readV1('{lỗi')).toEqual([]); });
  it('hai ô lưu tách nhau; xuất rồi nhập ra đúng bản cũ; sửa tay không mở lậu', () => {
    const b = box(), s = new Store(b); s.settle(result()); s.use(2); expect(s.get().firstClears).toEqual([]); expect(b.v.has(slotKey(2))).toBe(false); s.update((p) => p); s.use(1); expect(s.get().firstClears).toEqual([1]);
    const p = Store.parse(s.export())!; expect({ ...p, revision: 0 }).toEqual({ ...s.get(), revision: 0 }); expect(Store.parse('{"game":"crab_td"}')).toBeNull();
    const sly = readProfile({ ...JSON.parse(JSON.stringify(s.get())), firstClears: [1, 5, 20], unlockedIds: ['Galaxy'], selectedDeck: ['Galaxy', 'Red'] })!; expect(sly.firstClears).toEqual([1]); expect(sly.unlockedIds).not.toContain('Galaxy'); expect(sly.selectedDeck).toEqual(['Red']);
  });
  it('gợi ý sau thua nói theo nguồn sát thương', () => { const r = result({ won: false, eco: 3, overflow: 0 }); r.tally.Hermit.sent = 1; expect(advice({ ...r, wounds: { cannon: 50, archer: 10 } })).toContain('Đại bác'); expect(advice({ ...r, eco: 1 })).toContain('Kinh tế'); });
});
