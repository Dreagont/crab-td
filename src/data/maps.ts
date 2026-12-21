import { Path } from '../sim/path';
import { Rng } from '../sim/rng';
import { PLACE } from './rules';
import type { Biome, MapDef, Point, PropDef } from './types';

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

/** Blocking rocks stay well off the road; small decorations sit on the rim and never block. */
const KIT: Record<Biome, { rock: string; decor: string[] }> = {
  reef: { rock: 'rock_reef', decor: ['coral_cluster', 'shell_pile', 'driftwood', 'palm'] },
  dunes: { rock: 'rock_dunes', decor: ['palm', 'driftwood', 'shell_pile'] },
  frost: { rock: 'rock_frost', decor: ['ice_cluster', 'ice_cluster', 'driftwood'] },
  abyss: { rock: 'rock_abyss', decor: ['ruin_pillar', 'coral_cluster', 'shell_pile'] },
};

/** Deterministic scatter: a map always gets the same rocks, and none of them takes a good spot by the road. */
function scatter(seed: number, biome: Biome, paths: Path[]): PropDef[] {
  const rng = new Rng(seed * 7919 + 13), kit = KIT[biome], out: PropDef[] = [];
  const nest = paths[0]!.points.at(-1)!;
  const roadGap = (x: number, y: number) => Math.min(...paths.map((p) => p.nearest(x, y).distance));
  const free = (x: number, y: number, r: number) => out.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 26);
  const put = (id: string, n: number, r: number, gap: number, blocks: boolean) => {
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const x = Math.round(40 + rng.next() * 920);
      const y = Math.round(blocks ? 60 + rng.next() * 480 : rng.next() < 0.5 ? 18 + rng.next() * 20 : 562 + rng.next() * 22);
      if (roadGap(x, y) < gap || !free(x, y, r) || Math.hypot(x - nest[0], y - nest[1]) < 110) continue;
      out.push({ id, x, y, r, scale: Number((0.85 + rng.next() * 0.35).toFixed(2)), flip: rng.next() < 0.5, blocks });
      i++;
    }
  };
  put(kit.rock, 4, 28, PLACE.pathHalf + 88, true);
  for (const d of kit.decor) put(d, 2, 16, PLACE.pathHalf + 20, false);
  return out;
}

export const MAPS: Record<string, MapDef> = {};
export const MAP_IDS: string[] = ROUTES.map(([id]) => id);
const PATHS = new Map<string, Path[]>();
ROUTES.forEach(([id, name, biome, routes], i) => {
  const paths = routes.map((r) => new Path(r));
  PATHS.set(id, paths);
  MAPS[id] = { id, name, biome, routes, props: scatter(i + 1, biome, paths) };
});
export const pathsOf = (mapId: string): Path[] => PATHS.get(mapId)!;
