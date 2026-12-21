import type { Point } from '../data/types';

export interface PathPos { x: number; y: number; tx: number; ty: number; seg: number }
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A route turned into a dense polyline with rounded corners. Drawing and simulation share it. */
export class Path {
  readonly points: Point[];
  /** The same points, one list per stretch walked on foot: a gate takes no time and has no length. */
  readonly legs: Point[][];
  /** Where a gate takes over: how far along, from where, to where. */
  readonly jumps: { at: number; from: Point; to: Point }[] = [];
  private readonly acc: number[];
  /** Pieces that are a step through a gate, not road. */
  private readonly gaps = new Set<number>();
  readonly length: number;

  /** `gates` lists the corners after which the road continues behind a gate. */
  constructor(route: readonly Point[], cornerRadius = 26, gates: readonly number[] = []) {
    const cuts = [-1, ...gates, route.length - 1];
    this.legs = cuts.slice(1).map((end, i) => roundCorners(route.slice(cuts[i]! + 1, end + 1), cornerRadius));
    this.points = this.legs.flat();
    this.acc = [0];
    let next = 0;
    for (const leg of this.legs) {
      if (next) {
        const at = this.acc[next - 1]!;
        this.gaps.add(next - 1); this.acc.push(at);
        this.jumps.push({ at, from: this.points[next - 1]!, to: leg[0]! });
      }
      for (let i = 1; i < leg.length; i++) this.acc.push(this.acc.at(-1)! + dist(leg[i - 1]!, leg[i]!));
      next += leg.length;
    }
    this.length = this.acc[this.acc.length - 1]!;
  }

  private segment(d: number): number {
    let lo = 0, hi = this.acc.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.acc[mid]! <= d) lo = mid; else hi = mid - 1; }
    return lo;
  }

  /** Position and unit tangent at a distance from the entry. */
  at(d: number, out: PathPos = { x: 0, y: 0, tx: 1, ty: 0, seg: 0 }): PathPos {
    const c = Math.max(0, Math.min(this.length, d));
    const i = this.segment(c), a = this.points[i]!, b = this.points[i + 1]!;
    const len = this.acc[i + 1]! - this.acc[i]!;
    const t = len > 0 ? (c - this.acc[i]!) / len : 0;
    out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * t;
    out.tx = len > 0 ? (b[0] - a[0]) / len : 1; out.ty = len > 0 ? (b[1] - a[1]) / len : 0;
    out.seg = i;
    return out;
  }

  /** Closest point on the route: how far away it is, and how far along. */
  nearest(x: number, y: number): { distance: number; along: number; x: number; y: number } {
    let best = { distance: Infinity, along: 0, x: 0, y: 0 };
    for (let i = 0; i < this.points.length - 1; i++) {
      if (this.gaps.has(i)) continue;
      const a = this.points[i]!, b = this.points[i + 1]!;
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
      const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py);
      if (d < best.distance) best = { distance: d, along: this.acc[i]! + Math.sqrt(l2) * t, x: px, y: py };
    }
    return best;
  }

  /** Length of route that lies inside a circle. */
  coverage(x: number, y: number, range: number, step = 10): number {
    let n = 0;
    const p: PathPos = { x: 0, y: 0, tx: 1, ty: 0, seg: 0 };
    for (let d = step / 2; d < this.length; d += step) { this.at(d, p); if (Math.hypot(p.x - x, p.y - y) <= range) n++; }
    return n * step;
  }
}

function roundCorners(route: readonly Point[], radius: number): Point[] {
  const out: Point[] = [route[0]!];
  for (let i = 1; i < route.length - 1; i++) {
    const a = route[i - 1]!, b = route[i]!, c = route[i + 1]!;
    const la = dist(a, b), lc = dist(b, c), r = Math.min(radius, la / 2, lc / 2);
    const p: Point = [b[0] + ((a[0] - b[0]) / la) * r, b[1] + ((a[1] - b[1]) / la) * r];
    const q: Point = [b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      out.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]);
    }
  }
  out.push(route[route.length - 1]!);
  return out;
}
