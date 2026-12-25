import type { Point } from '../data/types';
import { Path } from '../sim/path';
import { FOES, GATES, MENDER, U, type BossId, type CrabId, type FoeKind, type GateId } from './data';

/** What makes a stage its own. Pure data: the rules read it, the picture never asks which stage it is. */
export interface Twists {
  /** A fence on the way to the village. */
  fence?: true;
  /** Hits the last core shrugs off. */
  coreLayers?: number;
  mender?: GateId;
  /** Fixed damage of the sniper here. */
  sniperHit?: number;
  /** Troops at the bridge lose half their armour while the water is out. */
  tide?: { gate: GateId; every: number; lasts: number; cut: number };
  wind?: { gate: GateId; every: number; push: number; times: number };
  current?: { gate: GateId; every: number; lasts: number; slow: number };
  fog?: { gates: GateId[]; every: number; lasts: number; cut: number };
  overload?: { gates: GateId[]; every: number; fast: number; stop: number; power: number };
  carts?: GateId;
  barrels?: true;
  /** Armour of troops and of the guardian. `open` is how long the guardian shows a weak spot after a blow. */
  armor?: { gates: GateId[]; value: number; open?: number; swing?: number };
  banners?: GateId[];
  twin?: GateId;
  pillars?: number;
  boss?: BossId;
  /** Towers standing at the castle. */
  keep?: FoeKind[];
}
export type RouteId = 'A' | 'B' | 'C' | 'D';
export interface StageDef {
  id: number; region: 0 | 1 | 2 | 3; name: string; limit: number; gates: readonly GateId[]; route: RouteId; flip: boolean;
  gimmick: string; script: string; tip: string; unlock: readonly CrabId[]; twists: Twists;
}
export interface RegionDef { name: string; scene: string; /** Drawn while the scene itself is missing. */ spare: string; look: 'reef' | 'wreck' | 'mangrove' | 'storm'; castle: string; music: string }
export const REGIONS: readonly RegionDef[] = [
  { name: 'Bãi biển lâu đài cát', scene: 'arena_reef', spare: 'arena_reef', look: 'reef', castle: 'castle_sand', music: 'reef' },
  { name: 'Làng chài và kênh triều', scene: 'arena_harbor', spare: 'arena_mangrove', look: 'mangrove', castle: 'castle_core', music: 'mangrove' },
  { name: 'Quần đảo hải tặc', scene: 'arena_wreck', spare: 'arena_wreck', look: 'wreck', castle: 'castle_pirate', music: 'wreck' },
  { name: 'Pháo đài thủy triều', scene: 'arena_storm', spare: 'arena_storm', look: 'storm', castle: 'castle_tide', music: 'storm' },
];

/** From the sea to the castle in percent, as the design draws them: sea at the bottom. The field turns them so crabs run left to right. */
const ROUTES: Record<RouteId, readonly Point[]> = {
  A: [[50, 93], [22, 77], [70, 56], [26, 33], [50, 8]],
  B: [[25, 93], [72, 76], [50, 61], [50, 39], [25, 27], [54, 8]],
  C: [[74, 93], [24, 78], [24, 60], [76, 44], [76, 24], [48, 8]],
  D: [[50, 93], [18, 76], [80, 57], [22, 37], [50, 20], [50, 8]],
};
const VK = ['V', 'K'] as const, VBK = ['V', 'B', 'K'] as const, ALL = ['V', 'B', 'M', 'K'] as const;

type Row = [name: string, limit: number, gates: readonly GateId[], route: RouteId, flip: boolean, gimmick: string, script: string, tip: string, unlock: readonly CrabId[], twists: Twists];
const ROWS: Row[] = [
  ['Bãi tập', 300, VK, 'A', false, 'Hàng rào', 'Tháp nỏ chỉ bắn cua đi đầu, có tia ngắm báo trước phát đầu.', 'Thả Ẩn Sĩ trước rồi tới Cua Đỏ.', ['Sand'], { fence: true }],
  ['Bến pháo', 330, VBK, 'B', false, 'Pháo thử', 'Đại bác ở cầu nhắm chỗ cua đông nhất, báo đỏ 1,5 giây.', 'Chờ đạn nổ rồi hãy thả Cứu Thương, hoặc bật Bong Bóng khi đã gom đội.', ['Bucket'], {}],
  ['Đê vỏ sò', 360, VBK, 'C', false, 'Khiên 6 lớp', 'Lâu đài chặn 6 lần đánh đầu tiên, đòn to hay nhỏ đều mất một lớp.', 'Cho cua đánh nhanh bóc lớp trước, đừng phí Cua Mìn vào khiên.', ['Runner'], { coreLayers: 6 }],
  ['Làng thợ mộc', 360, ALL, 'A', true, 'Sửa thành', 'Ở trại lính có thợ sửa, cứ 5 giây hồi 3% máu, tối đa 5 lần.', 'Hải Tặc tự bắn thợ trước. Hoặc bật Cuồng Nộ đánh lấn lượng hồi.', ['Knight'], { mender: 'M' }],
  ['Vua cát', 420, ALL, 'D', false, 'Trùm: Vua Cát', 'Cứ 14 giây đập đất. Còn nửa máu thì gọi 4 lính.', 'Để dành Bong Bóng cho cú đập, Sấm Sét cho đám viện quân.', ['Rock', 'Tiny'], { boss: 'sand' }],
  ['Kênh cạn', 360, ALL, 'B', true, 'Nước rút', 'Lính ở cầu mặc giáp. Cứ 20 giây nước rút 6 giây, giáp còn một nửa.', 'Giữ Cuồng Nộ tới lúc nước rút, hoặc dùng Hải Tặc và phép.', ['Coconut'], { tide: { gate: 'B', every: 20, lasts: 6, cut: 0.5 }, armor: { gates: ['B'], value: 0.4 } }],
  ['Tháp canh', 390, ALL, 'C', true, 'Bắn tỉa', 'Tháp bắn tỉa ở trại lính khóa con đánh đau nhất 2 giây rồi bắn 130.', 'Cua Xô đỡ hộ, hoặc cho Hiệp Sĩ hút khóa trước khi đưa quân đắt vào.', ['Ninja'], { sniperHit: 130 }],
  ['Cầu gió', 390, ALL, 'B', false, 'Gió ngược', 'Ở cầu, cứ 12 giây gió đẩy cả đàn lùi lại. Tối đa 4 lần.', 'Cua Đá không bị đẩy. Hải Tặc bắn từ xa vẫn ổn.', ['Frost'], { wind: { gate: 'B', every: 12, push: 9, times: 4 } }],
  ['Chợ cá', 420, ALL, 'A', false, 'Đoàn xe', 'Ba xe tiếp viện chạy vào trại lính. Xe sống qua 8 giây là chỉ huy có khiên 180.', 'Hải Tặc bắn xe, hoặc chờ khiên hết 6 giây rồi dồn đòn.', ['Toxic'], { carts: 'M' }],
  ['Thuyền trưởng', 450, ALL, 'D', true, 'Trùm: Thuyền Trưởng Chài', 'Quăng lưới khóa đòn 2 con gần nhất 3 giây. Nửa máu thì gọi thợ sửa.', 'Giữ cua trâu ở trước để dính lưới thay, Hải Tặc hoặc Ninja diệt thợ.', ['Samurai', 'Magma'], { boss: 'fisher' }],
  ['Vũng thuốc súng', 390, ALL, 'C', false, 'Thùng nổ', 'Mỗi khu có một thùng thuốc súng, vỡ ra là nổ cả đám địch gần đó.', 'Gọi cua tầm xa sớm để bắn thùng khi lính còn đứng quanh.', ['Angel'], { barrels: true }],
  ['Đồn thiết giáp', 420, ALL, 'A', true, 'Giáp nặng', 'Lính và Người Giữ Cầu có 40% giáp. Sau mỗi cú đánh, Người Giữ Cầu hở điểm yếu 2 giây.', 'Dùng phép, Cua Độc, hoặc canh Cuồng Nộ ngay sau cú đánh.', ['Dragon'], { armor: { gates: ['V', 'B', 'M', 'K'], value: 0.4, open: 2, swing: 4 } }],
  ['Rạn sọ', 420, ALL, 'B', true, 'Cờ hiệu', 'Cờ ở cầu và trại lính làm tháp bắn nhanh hơn 35% tới khi bị phá.', 'Cua phá nhà đánh cờ trước. Không có thì Bong Bóng chịu đợt đầu.', ['Mecha'], { banners: ['B', 'M'] }],
  ['Hẻm sương', 450, ALL, 'C', true, 'Sương mù', 'Ở trại lính và thành, cứ 15 giây có 5 giây sương, tầm đánh hai bên ngắn đi 35%.', 'Đưa cua đánh gần lên trong sương, gọi Hải Tặc khi sương tan.', ['Phoenix'], { fog: { gates: ['M', 'K'], every: 15, lasts: 5, cut: 0.65 }, keep: ['sniper', 'mage'] }],
  ['Đô đốc đen', 450, ALL, 'D', false, 'Trùm: Đô Đốc Đen', 'Cứ 20 giây dựng một khiên 7 giây: khi thì 8 lớp, khi thì 500 máu.', 'Cua Cát bóc khiên lớp, Cua Máy phá khiên máu, hoặc dồn đòn lúc khiên tan.', ['Kraken', 'Galaxy'], { boss: 'pirate' }],
  ['Cổng ngập', 420, ALL, 'B', false, 'Cống nước', 'Ở cầu, cứ 15 giây có 5 giây nước xiết làm cua chạy chậm một nửa.', 'Đưa cua trâu qua trước, để dành vàng cho sau nhịp nước.', ['AbyssalEmperor'], { current: { gate: 'B', every: 15, lasts: 5, slow: 0.5 } }],
  ['Pháo đài đôi', 450, ALL, 'D', true, 'Hai khẩu đội', 'Hai đại bác ở trại lính bắn lệch nhau 3 giây, mỗi khẩu có vòng báo riêng.', 'Bong Bóng che được cả hai đợt. Hoặc chia thời điểm gọi quân.', ['Leviathan'], { twin: 'M' }],
  ['Xưởng đồng hồ', 450, ALL, 'A', false, 'Quá tải', 'Tháp ở trại lính và thành bắn nhanh 6 giây rồi nghỉ 4 giây, lặp lại mỗi 18 giây.', 'Băng Giá ghìm nhịp, chờ tháp nghỉ rồi thả Cua Mìn.', ['Chronos'], { overload: { gates: ['M', 'K'], every: 18, fast: 6, stop: 4, power: 1.5 }, keep: ['archer', 'cannon', 'mage'] }],
  ['Lũy san hô', 480, ALL, 'C', false, 'Trụ san hô', 'Hai trụ đỡ cho lâu đài, mỗi trụ còn đứng giảm 25% sát thương.', 'Cua Máy phá trụ trước, hoặc cứ dồn thẳng vào thành.', ['WorldCrusher'], { pillars: 2 }],
  ['Vương miện thủy triều', 480, ALL, 'D', false, 'Trùm: Hoàng Đế Thủy Triều', 'Trên 65% máu thì đập đất, tới 30% thì thay khiên, cuối cùng là pháo đôi, thợ sửa và 4 lính.', 'Chừa vài điểm quân cho đợt cuối, dồn đòn lúc trùm mất khiên.', [], { boss: 'tide' }],
];
export const STAGES: readonly StageDef[] = ROWS.map(([name, limit, gates, route, flip, gimmick, script, tip, unlock, twists], i) => ({ id: i + 1, region: Math.floor(i / 5) as StageDef['region'], name, limit, gates, route, flip, gimmick, script, tip, unlock, twists }));
export const stageById = (id: number): StageDef => STAGES[id - 1] ?? STAGES[0]!;
export const regionOf = (s: StageDef): RegionDef => REGIONS[s.region]!;

export interface Post { kind: FoeKind; /** Field pixels along the road. */ d: number; /** -1 or 1 beside the road, 0 on it. */ side: -1 | 0 | 1; twin?: 0 | 1 }
export interface Zone { gate: GateId; /** Where the flag stands and crabs come out. */ from: number; /** Where the thing to beat stands. */ at: number; posts: Post[] }
export interface Field { path: Path; route: Point[]; zones: Zone[] }

/** How far the gates sit along the road. */
const SPREAD: Record<number, readonly number[]> = { 2: [0.47, 0.965], 3: [0.32, 0.64, 0.965], 4: [0.23, 0.49, 0.74, 0.965] };
const BESIDE = 66;

const cache = new Map<number, Field>();
/** Road and garrison of a stage. The same for everyone, so matches share it. */
export function fieldOf(s: StageDef): Field {
  const old = cache.get(s.id);
  if (old) return old;
  // Corners shift a little from stage to stage, so two stages on one route do not feel the same.
  const base = ROUTES[s.route], route = base.map(([px, py], i): Point => {
    const y = 305 + (px - 50) * 6.6 * (s.flip ? -1 : 1), inner = i > 0 && i < base.length - 1, sway = inner ? (((s.id * 7 + i * 5) % 9) - 4) * 4 : 0;
    return [58 + ((93 - py) / 85) * 862 + sway, Math.max(112, Math.min(505, y - sway))];
  });
  const path = new Path(route, 40), zones: Zone[] = [];
  let from = 6 * U;
  s.gates.forEach((gate, z) => {
    const at = SPREAD[s.gates.length]![z]! * path.length;
    zones.push({ gate, from, at, posts: garrison(s, gate, from, at, path) });
    from = at;
  });
  const f = { path, route, zones };
  cache.set(s.id, f);
  return f;
}

/** How much room there is beside the road here, away from its other bends and from the edge. */
function room(path: Path, d: number, side: number): number { const p = path.at(d), x = p.x - p.ty * BESIDE * side, y = p.y + p.tx * BESIDE * side; return Math.min(path.nearest(x, y).distance, (y - 92) * 1.4, (572 - y) * 2); }
const freeSide = (path: Path, d: number): -1 | 1 => (room(path, d, 1) >= room(path, d, -1) ? 1 : -1);
/** A spot for something beside the road: where it was asked for, or a few steps off when a bend or a neighbour is in the way there. */
function spotBeside(path: Path, d: number, lo: number, hi: number, taken: readonly Point[], first?: -1 | 1): { d: number; side: -1 | 1 } {
  let best: { d: number; side: -1 | 1 } = { d, side: first ?? 1 }, most = -Infinity;
  const lean = first ?? freeSide(path, d);
  for (let off = 0; off <= 120; off += 8) for (const at of off ? [d - off, d + off] : [d]) for (const side of [lean, -lean as -1 | 1]) {
    if (at < lo || at > hi) continue;
    const [x, y] = beside(path, at, side), r = Math.min(room(path, at, side), ...taken.map((p) => Math.hypot(p[0] - x, p[1] - y) * 0.68));
    if (r >= 54) return { d: at, side };
    if (r > most) { most = r; best = { d: at, side }; }
  }
  return best;
}
export function beside(path: Path, d: number, side: number): Point { const p = path.at(d); return [p.x - p.ty * BESIDE * side, p.y + p.tx * BESIDE * side]; }

function garrison(s: StageDef, gate: GateId, from: number, at: number, path: Path): Post[] {
  const t = s.twists, key = GATES[gate].key, posts: Post[] = [], late = s.region >= 1;
  const on = (kind: FoeKind, d: number) => posts.push({ kind, d, side: 0 }), taken: Point[] = [];
  const off = (kind: FoeKind, spot: { d: number; side: -1 | 1 }, twin?: 0 | 1) => { posts.push({ kind, ...spot, ...(twin === undefined ? {} : { twin }) }); taken.push(beside(path, spot.d, spot.side)); };
  /** The thing crabs meet first at this gate. */
  let face = at - FOES[key].r * U;
  if (gate === 'K') { const king = face - (FOES.king.r + 3) * U; on('king', king); face = king - FOES.king.r * U; }
  on(key, at);
  const gatePos = path.at(at); taken.push([gatePos.x, gatePos.y]);
  if (gate === 'K' && t.pillars) for (let i = 0; i < t.pillars; i++) off('pillar', { d: at - (FOES.castle_core.r + 1) * U, side: i ? 1 : -1 });
  const soldiers = gate === 'M' ? 3 : 2;
  for (let i = 0; i < soldiers; i++) on(gate === 'K' ? 'guard' : 'soldier', face - (9 + i * 4) * U);
  if (t.mender === gate) on('mender', face - (MENDER.gap - 5) * U);
  // Towers stand at 55 to 80% of the way, not at the same share in every stage.
  let towers: FoeKind[] = gate === 'V' ? ['archer'] : gate === 'B' ? ['cannon'] : gate === 'M' ? [late ? 'sniper' : 'archer', 'cannon'] : t.keep ? [...t.keep] : s.region >= 2 ? ['mage'] : [];
  if (t.twin === gate) towers = ['cannon', 'cannon'];
  const n = towers.length;
  let side: -1 | 1 = 1;
  towers.forEach((kind, i) => {
    const share = 0.55 + 0.25 * (n > 1 ? i / (n - 1) : ((s.id * 3 + s.gates.indexOf(gate)) % 5) / 4), lo = from + (at - from) * 0.5, hi = from + (at - from) * 0.82;
    if (t.twin === gate) off(kind, { d: from + (at - from) * 0.7, side: i ? 1 : -1 }, i as 0 | 1); else off(kind, spotBeside(path, from + (at - from) * share, lo, hi, taken, i % 2 ? (-side as -1 | 1) : undefined));
    side = posts.at(-1)!.side as -1 | 1;
  });
  if (t.fence && gate === 'V') on('barricade', from + (at - from) * 0.45);
  if (t.banners?.includes(gate)) off('banner', spotBeside(path, from + (at - from) * 0.42, from + (at - from) * 0.28, from + (at - from) * 0.52, taken));
  if (t.barrels) { const d = face - 11 * U; off('barrel', spotBeside(path, d, d - 5 * U, d + 5 * U, taken)); }
  return posts;
}
