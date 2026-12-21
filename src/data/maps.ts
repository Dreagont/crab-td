import { Path } from '../sim/path';
import { Rng } from '../sim/rng';
import { PLACE } from './rules';
import type { Biome, MapDef, Point, PropDef, WavePlan, Wind } from './types';

const join = (a: Point[], b: Point[], tail: Point[]): Point[][] => [[...a, ...tail], [...b, ...tail]];

const ROUTES: [string, string, Biome, Point[][]][] = [
  ['reef_01', 'Bãi Vỏ Sò', 'reef', [[[30, 160], [300, 160], [300, 410], [950, 410]]]],
  ['reef_02', 'Khúc Cua San Hô', 'reef', [[[30, 120], [730, 120], [730, 300], [240, 300], [240, 490], [950, 490]]]],
  ['reef_03', 'Vịnh Hai Nhịp', 'reef', [[[30, 160], [450, 160], [450, 440], [950, 440]]]],
  ['reef_04', 'Lưng Sóng', 'reef', [[[30, 110], [800, 110], [800, 280], [180, 280], [180, 480], [950, 480]]]],
  ['reef_05', 'Cổng Cai Ngục', 'reef', [[[30, 100], [650, 100], [650, 250], [300, 250], [300, 470], [950, 470]]]],
  ['dunes_01', 'Đụn Cát', 'dunes', [[[30, 170], [760, 170], [760, 430], [950, 430]]]],
  ['dunes_02', 'Mạch Ngọc', 'dunes', [[[30, 100], [400, 100], [400, 300], [700, 300], [700, 500], [950, 500]]]],
  ['dunes_03', 'Gọng Kìm', 'dunes', join([[30, 130], [500, 130]], [[30, 470], [500, 470]], [[500, 300], [950, 300]])],
  ['dunes_04', 'Ốc Đảo', 'dunes', [[[30, 90], [820, 90], [820, 250], [200, 250], [200, 460], [950, 460]]]],
  ['dunes_05', 'Hàm Nghiền', 'dunes', [[[30, 120], [720, 120], [720, 320], [280, 320], [280, 500], [950, 500]]]],
  ['frost_01', 'Bờ Băng', 'frost', [[[30, 150], [850, 150], [850, 450], [950, 450]]]],
  ['frost_02', 'Dòng Tan', 'frost', [[[30, 100], [350, 100], [350, 280], [700, 280], [700, 480], [950, 480]]]],
  ['frost_03', 'Hai Nhánh Suối', 'frost', join([[30, 120], [420, 120]], [[30, 480], [420, 480]], [[420, 300], [780, 300], [780, 480], [950, 480]])],
  ['frost_04', 'Hồ Gương', 'frost', [[[30, 100], [820, 100], [820, 300], [180, 300], [180, 500], [950, 500]]]],
  ['frost_05', 'Mẫu Hậu Băng', 'frost', [[[30, 130], [690, 130], [690, 320], [280, 320], [280, 490], [950, 490]]]],
  ['abyss_01', 'Cửa Vực', 'abyss', [[[30, 130], [430, 130], [430, 460], [950, 460]]]],
  ['abyss_02', 'Thành Chìm', 'abyss', [[[30, 100], [800, 100], [800, 270], [240, 270], [240, 480], [950, 480]]]],
  ['abyss_03', 'Giao Lộ', 'abyss', join([[30, 100], [500, 100]], [[30, 500], [500, 500]], [[500, 300], [790, 300], [790, 490], [950, 490]])],
  ['abyss_04', 'Đường Vua', 'abyss', [[[30, 80], [850, 80], [850, 250], [180, 250], [180, 490], [950, 490]]]],
  ['abyss_05', 'Ngai Thủy Triều', 'abyss', join([[30, 100], [430, 100]], [[30, 500], [430, 500]], [[430, 300], [750, 300], [750, 490], [950, 490]])],
];

/** The far regions, written the way the design notes write them: `>` is a walk, `=>` a gate, `;` another road, `~` the roads at high water. */
interface Land { id: string; name: string; biome: Biome; road: string; mud?: [number, number, number][]; flow?: string; vents?: Point[]; pads?: Point[]; wind?: string }
const LANDS: Land[] = [
  { id: 'mangrove_01', name: 'Cửa Rừng', biome: 'mangrove', road: '30,120>620,120>620,300>200,300>200,480>950,480', flow: 'llhh', mud: [[545, 212, 58], [275, 390, 54]] },
  { id: 'mangrove_02', name: 'Rễ Đan', biome: 'mangrove', road: '30,300>700,300>700,110>400,110>400,500>950,500', flow: 'llhhl', mud: [[460, 208, 52], [350, 250, 46]] },
  { id: 'mangrove_03', name: 'Hai Dòng', biome: 'mangrove', road: '30,110>560,110>560,300>950,300;30,490>300,490>300,300>950,300', flow: 'lhh', mud: [[640, 236, 60], [520, 356, 48]] },
  { id: 'mangrove_04', name: 'Bãi Triều', biome: 'mangrove', road: '30,150>450,150>450,450>950,450~30,150>800,150>800,300>250,300>250,450>950,450', flow: 'llhh', mud: [[380, 226, 52], [560, 384, 50]] },
  { id: 'mangrove_05', name: 'Lòng Mẹ Rừng', biome: 'mangrove', road: '30,90>800,90>800,230>180,230>180,370>800,370>800,510>950,510', flow: 'llhhh', mud: [[690, 160, 56], [290, 300, 56]] },
  { id: 'wreck_01', name: 'Mạn Thuyền', biome: 'wreck', road: '30,130>450,130=>120,440>950,440' },
  { id: 'wreck_02', name: 'Vòng Neo', biome: 'wreck', road: '30,300>300,300>300,110>700,110>700,490>300,490>300,300>950,300' },
  { id: 'wreck_03', name: 'Hai Kho Báu', biome: 'wreck', road: '30,300>350,300>350,120>950,120;30,300>350,300>350,480>950,480' },
  { id: 'wreck_04', name: 'Khoang Lạc', biome: 'wreck', road: '30,110>600,110=>850,300>200,300=>400,490>950,490' },
  { id: 'wreck_05', name: 'Boong Ma', biome: 'wreck', road: '30,120>780,120>780,300>450,300=>120,300>120,480>950,480' },
  { id: 'volcano_01', name: 'Sườn Than', biome: 'volcano', road: '30,480>350,480>350,130>650,130>650,480>950,480', vents: [[394, 174], [694, 436]] },
  { id: 'volcano_02', name: 'Hai Bờ Lửa', biome: 'volcano', road: '30,120>300,120>300,320>500,320>500,550;970,120>700,120>700,320>500,320>500,550', vents: [[500, 276], [256, 164], [744, 164]] },
  { id: 'volcano_03', name: 'Ngã Ba Dung Nham', biome: 'volcano', road: '30,100>400,100>400,300>950,300;30,300>950,300;30,500>400,500>400,300>950,300', vents: [[444, 256], [700, 344]] },
  { id: 'volcano_04', name: 'Xoắn Ốc', biome: 'volcano', road: '30,80>920,80>920,520>120,520>120,220>760,220>760,380>450,380', vents: [[716, 264], [164, 264], [876, 124]] },
  { id: 'volcano_05', name: 'Tim Núi Lửa', biome: 'volcano', road: '30,110>860,110>860,300>500,300>500,480>950,480', vents: [[816, 154], [544, 344]] },
  { id: 'storm_01', name: 'Răng Cưa', biome: 'storm', road: '30,500>250,500>250,120>500,120>500,500>750,500>750,120>950,120', pads: [[370, 300], [630, 310], [850, 220], [170, 420]], wind: 'esnw' },
  { id: 'storm_02', name: 'Chữ X', biome: 'storm', road: '30,110>480,110>480,490>950,490;30,490>300,490>300,250>720,250>720,490>950,490', pads: [[400, 180], [610, 370], [800, 410], [390, 370]], wind: 'ewsn' },
  { id: 'storm_03', name: 'Đổi Bên', biome: 'storm', road: '30,130>450,130>450,470>950,470;30,470>700,470>700,130>950,130', pads: [[650, 370], [500, 370], [390, 210], [760, 420]], wind: 'ewns' },
  { id: 'storm_04', name: 'Ba Cơn Gió', biome: 'storm', road: '30,90>850,90>850,300>500,300>500,500>950,500;30,300>500,300>500,500>950,500;30,500>950,500', pads: [[670, 400], [440, 410], [760, 190], [830, 440]], wind: 'ewsen' },
  { id: 'storm_05', name: 'Mắt Bão', biome: 'storm', road: '30,90>880,90>880,220>140,220>140,350>880,350>880,500>500,500', pads: [[790, 420], [250, 280], [760, 150], [560, 280], [600, 430]], wind: 'ews' },
];
const roadsOf = (s: string): { routes: Point[][]; gates: number[][] } => {
  const gates: number[][] = [];
  const routes = s.split(';').map((r) => {
    let n = 0;
    const cut: number[] = [], pts = r.split('=>').flatMap((leg) => { const at = leg.split('>').map((p): Point => { const [x, y] = p.split(','); return [Number(x), Number(y)]; }); n += at.length; cut.push(n - 1); return at; });
    gates.push(cut.slice(0, -1));
    return pts;
  });
  return { routes, gates };
};

/** Blocking rocks stay well off the road; small decorations sit on the rim and never block. */
const KIT: Record<Biome, { rock: string; decor: string[] }> = {
  reef: { rock: 'rock_reef', decor: ['coral_cluster', 'shell_pile', 'driftwood', 'palm'] },
  dunes: { rock: 'rock_dunes', decor: ['palm', 'driftwood', 'shell_pile'] },
  frost: { rock: 'rock_frost', decor: ['ice_cluster', 'ice_cluster', 'driftwood'] },
  abyss: { rock: 'rock_abyss', decor: ['ruin_pillar', 'coral_cluster', 'shell_pile'] },
  mangrove: { rock: 'rock_mangrove', decor: ['mangrove_root', 'lotus_cluster', 'lotus_cluster'] },
  wreck: { rock: 'rock_wreck', decor: ['ship_rib', 'driftwood', 'shell_pile'] },
  volcano: { rock: 'rock_volcano', decor: ['obsidian_spire', 'obsidian_spire'] },
  storm: { rock: 'rock_storm', decor: ['wind_totem', 'driftwood'] },
};

/** Deterministic scatter: a map always gets the same rocks, and none of them takes a good spot by the road. */
function scatter(seed: number, biome: Biome, paths: Path[], keep: readonly (readonly [number, number, number])[] = []): PropDef[] {
  const rng = new Rng(seed * 7919 + 13), kit = KIT[biome], out: PropDef[] = [];
  const ends = paths.map((p) => p.points.at(-1)!);
  const roadGap = (x: number, y: number) => Math.min(...paths.map((p) => p.nearest(x, y).distance));
  const free = (x: number, y: number, r: number) => out.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 26);
  const put = (id: string, n: number, r: number, gap: number, blocks: boolean) => {
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const x = Math.round(40 + rng.next() * 920);
      const y = Math.round(blocks ? 60 + rng.next() * 480 : rng.next() < 0.5 ? 18 + rng.next() * 20 : 562 + rng.next() * 22);
      if (roadGap(x, y) < gap || !free(x, y, r) || ends.some((e) => Math.hypot(x - e[0], y - e[1]) < 110) || (blocks && keep.some((k) => Math.hypot(x - k[0], y - k[1]) < k[2] + r + 24))) continue;
      out.push({ id, x, y, r, scale: Number((0.85 + rng.next() * 0.35).toFixed(2)), flip: rng.next() < 0.5, blocks });
      i++;
    }
  };
  put(kit.rock, 4, 28, PLACE.pathHalf + 88, true);
  for (const d of kit.decor) put(d, 2, 16, PLACE.pathHalf + 20, false);
  return out;
}

export const MAPS: Record<string, MapDef> = {};
export const MAP_IDS: string[] = [...ROUTES.map(([id]) => id), ...LANDS.map((l) => l.id)];
const PATHS = new Map<string, Path[]>(), HIGH = new Map<string, Path[]>();
ROUTES.forEach(([id, name, biome, routes], i) => {
  const paths = routes.map((r) => new Path(r));
  PATHS.set(id, paths);
  MAPS[id] = { id, name, biome, routes, props: scatter(i + 1, biome, paths) };
});
LANDS.forEach((l, i) => {
  const [low, up] = l.road.split('~').map(roadsOf) as [ReturnType<typeof roadsOf>, ReturnType<typeof roadsOf>?];
  const make = (r: ReturnType<typeof roadsOf>) => r.routes.map((x, k) => new Path(x, 26, r.gates[k])), paths = make(low), high = up && make(up);
  PATHS.set(l.id, paths);
  if (high) HIGH.set(l.id, high);
  const keep: [number, number, number][] = [...(l.pads ?? []).map(([x, y]): [number, number, number] => [x, y, 30]), ...(l.vents ?? []).map(([x, y]): [number, number, number] => [x, y, 60]), ...(l.mud ?? []), ...paths.flatMap((p) => p.jumps.flatMap((j) => [j.from, j.to].map(([x, y]): [number, number, number] => [x, y, 60])))];
  MAPS[l.id] = {
    id: l.id, name: l.name, biome: l.biome, routes: low.routes, props: scatter(ROUTES.length + i + 1, l.biome, [...paths, ...(high ?? [])], keep),
    ...(low.gates.some((x) => x.length) ? { gates: low.gates } : {}), ...(up ? { high: up.routes } : {}), ...(l.flow ? { tide: { flow: l.flow, mud: l.mud! } } : {}),
    ...(l.vents ? { vents: l.vents } : {}), ...(l.pads ? { pads: l.pads } : {}), ...(l.wind ? { wind: l.wind } : {}),
  };
});
export const pathsOf = (mapId: string): Path[] => PATHS.get(mapId)!;
/** The roads while the water is up; the usual ones where it changes nothing. */
export const highPathsOf = (mapId: string): Path[] => HIGH.get(mapId) ?? PATHS.get(mapId)!;
/** Every road a map can have, whatever the water does. */
export const allPathsOf = (mapId: string): Path[] => [...pathsOf(mapId), ...(HIGH.get(mapId) ?? [])];

const at = (s: string, i: number): string => s[i % s.length]!;
/** The water and the wind of wave number `index` on a map. */
export function weatherOf(mapId: string, index: number): Pick<WavePlan, 'tide' | 'wind'> {
  const m = MAPS[mapId]!;
  return { ...(m.tide ? { tide: at(m.tide.flow, index) === 'h' ? 'high' as const : 'low' as const } : {}), ...(m.wind ? { wind: at(m.wind, index) as Wind } : {}) };
}
