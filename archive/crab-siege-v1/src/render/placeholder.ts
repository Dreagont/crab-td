/**
 * Built-in vector art. It follows the same contract as the PNG pack (512 canvas, feet on y=420,
 * centre x=256, allies face right and enemies left), so a real file can replace any of it.
 */
type Pt = [number, number];
type G = CanvasRenderingContext2D;

const hex = (c: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
export function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b);
  return `#${A.map((v, i) => Math.round(v + (B[i]! - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('')}`;
}
const lighten = (c: string, t: number) => mix(c, '#fff4dc', t);
const darken = (c: string, t: number) => mix(c, '#0a0f1e', t);

function poly(g: G, pts: Pt[], fill: string, stroke?: string, width = 4): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(); }
}
function line(g: G, pts: Pt[], color: string, width: number): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round';
  g.stroke();
}

type ClawKind = 'pincer' | 'shield' | 'hammer' | 'scythe' | 'lance' | 'spike' | 'slim';
interface CrabLook {
  shell: string; leg: string; claw: string; trim: string; glow: string;
  rx: number; ry: number; cy: number; tilt: number;
  near: ClawKind; nearScale: number; far: ClawKind; farScale: number;
  legSpread: number; legThick: number;
  top?: (g: G, look: CrabLook) => void;
  front?: (g: G, look: CrabLook) => void;
  body?: 'crab' | 'squid' | 'eye';
}

const INK = '#141a2e';

function crystal(g: G, x: number, y: number, w: number, h: number, rot: number, color: string): void {
  g.save();
  g.translate(x, y); g.rotate(rot);
  poly(g, [[-w / 2, 0], [-w / 2, -h * 0.62], [0, -h], [w / 2, -h * 0.55], [w / 2, 0]], color, INK, 5);
  poly(g, [[-w / 2, 0], [-w / 2, -h * 0.62], [0, -h], [-w * 0.08, -h * 0.5], [-w * 0.12, 0]], lighten(color, 0.45));
  poly(g, [[w / 2, 0], [w / 2, -h * 0.55], [0, -h], [w * 0.18, -h * 0.45], [w * 0.2, 0]], darken(color, 0.25));
  g.restore();
}

function legs(g: G, k: CrabLook, phase: number, far: boolean): void {
  const shade = far ? darken(k.leg, 0.45) : k.leg;
  const hips = far ? [170, 232, 300] : [150, 214, 284];
  const hipY = k.cy + 34;
  const ground = far ? 408 : 420;
  hips.forEach((hx, i) => {
    const swing = Math.sin(phase * Math.PI * 2 + i * 2.1 + (far ? Math.PI : 0));
    const lift = Math.max(0, Math.cos(phase * Math.PI * 2 + i * 2.1 + (far ? Math.PI : 0)));
    const walking = phase >= 0;
    const fx = hx + (i - 1.1) * k.legSpread + (walking ? swing * 26 : 0);
    const fy = ground - (walking ? lift * 22 : 0);
    const knee: Pt = [(hx + fx) / 2 + (i - 1) * 22 - 8, hipY - 26 - (walking ? lift * 8 : 0)];
    const t = k.legThick * (far ? 0.85 : 1);
    line(g, [[hx, hipY], knee, [fx, fy - 4]], INK, t + 9);
    line(g, [[hx, hipY], knee], shade, t);
    poly(g, [[knee[0] - t * 0.55, knee[1]], [knee[0] + t * 0.55, knee[1] - 2], [fx + 3, fy], [fx - 3, fy]], mix(shade, k.trim, 0.12));
    if (!far) poly(g, [[knee[0] - t * 0.6, knee[1] + 5], [knee[0], knee[1] - t * 0.75], [knee[0] + t * 0.65, knee[1] + 3]], k.trim, INK, 3);
  });
}

/** Bevelled dome built from lit panels, each with the recessed square of the art direction. */
function shell(g: G, k: CrabLook, mirror: boolean): void {
  const { rx, ry, cy } = k;
  const cx = 232, depth = rx * 0.3;
  const L = [mirror ? 0.5 : -0.5, 0.72, 0.48];
  const at = (lam: number, phi: number): Pt => [
    cx + rx * Math.sin(lam) * Math.cos(phi),
    cy - ry * Math.sin(phi) + depth * Math.cos(lam) * Math.cos(phi),
  ];
  g.save();
  g.translate(cx, cy); g.rotate(k.tilt); g.translate(-cx, -cy);
  const rim: Pt[] = [];
  for (let i = 0; i <= 12; i++) rim.push(at(-Math.PI / 2 + (Math.PI * i) / 12, 0));
  const dome: Pt[] = [];
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); dome.push([cx + rx * Math.cos(a), cy - ry * Math.sin(a) * 1.02]); }
  poly(g, [...rim, ...dome], darken(k.shell, 0.3), INK, 10);

  const cols = 6, rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const l0 = -Math.PI / 2 + (Math.PI * c) / cols, l1 = -Math.PI / 2 + (Math.PI * (c + 1)) / cols;
      const p0 = (r / rows) * 1.45, p1 = ((r + 1) / rows) * 1.45;
      const lm = (l0 + l1) / 2, pm = (p0 + p1) / 2;
      const n = [Math.sin(lm) * Math.cos(pm), Math.sin(pm), Math.cos(lm) * Math.cos(pm)];
      const lit = Math.max(0, n[0]! * L[0]! + n[1]! * L[1]! + n[2]! * L[2]!);
      const color = lit > 0.55 ? lighten(k.shell, (lit - 0.55) * 0.75) : darken(k.shell, (0.55 - lit) * 0.85);
      poly(g, [at(l0, p0), at(l1, p0), at(l1, p1), at(l0, p1)], color, darken(k.shell, 0.42), 2);
      const ins = 0.3, li = (l1 - l0) * ins, pi = (p1 - p0) * ins;
      if (r < 2) {
        poly(g, [at(l0 + li, p0 + pi), at(l1 - li, p0 + pi), at(l1 - li, p1 - pi), at(l0 + li, p1 - pi)], darken(color, 0.16));
      }
    }
  }
  line(g, rim, INK, 20);
  line(g, rim, k.trim, 12);
  line(g, rim.map(([x, y]): Pt => [x, y - 3]), lighten(k.trim, 0.45), 4);
  g.restore();
}

function face(g: G, k: CrabLook): void {
  const y = k.cy + 34;
  poly(g, [[170, y - 8], [338, y - 14], [330, y + 34], [282, y + 54], [196, y + 44]], darken(k.leg, 0.55), INK, 6);
  // Narrow eyes under the brow, looking at the opponent.
  for (const [x, s] of [[270, 0.8], [314, 1]] as const) {
    poly(g, [[x - 17 * s, y + 2], [x + 15 * s, y + 9], [x + 10 * s, y + 18], [x - 10 * s, y + 13]], k.glow);
    poly(g, [[x - 8 * s, y + 6], [x + 9 * s, y + 10], [x + 5 * s, y + 14], [x - 5 * s, y + 11]], lighten(k.glow, 0.75));
  }
}

function claw(g: G, kind: ClawKind, x: number, y: number, s: number, rot: number, k: CrabLook, far: boolean, open: number): void {
  const main = far ? darken(k.claw, 0.32) : k.claw;
  const trim = far ? darken(k.trim, 0.3) : k.trim;
  g.save();
  line(g, [[x - 88 * s, y - 12], [x - 18 * s, y]], INK, 38 * s);
  line(g, [[x - 88 * s, y - 12], [x - 18 * s, y]], far ? darken(k.leg, 0.4) : k.leg, 27 * s);
  g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const jaw = (a: number, draw: () => void) => { g.save(); g.rotate(a); draw(); g.restore(); };
  switch (kind) {
    case 'shield': {
      const rays = 7, R = 118;
      const pts: Pt[] = [[-28, 46]];
      for (let i = 0; i <= rays; i++) {
        const a = -2.35 + (i / rays) * 2.75;
        pts.push([Math.cos(a) * R + 12, Math.sin(a) * R + 8]);
        if (i < rays) { const m = a + 1.375 / rays; pts.push([Math.cos(m) * R * 1.09 + 12, Math.sin(m) * R * 1.09 + 8]); }
      }
      pts.push([62, 74]);
      poly(g, pts, main, INK, 11);
      for (let i = 0; i < rays; i++) {
        const a0 = -2.35 + (i / rays) * 2.75, a1 = -2.35 + ((i + 1) / rays) * 2.75;
        poly(g, [[4, 46], [Math.cos(a0) * R * 0.95 + 12, Math.sin(a0) * R * 0.95 + 8], [Math.cos(a1) * R * 0.95 + 12, Math.sin(a1) * R * 0.95 + 8]],
          i % 2 ? darken(main, 0.14) : lighten(main, 0.2));
      }
      line(g, pts.slice(1, -1), trim, 8);
      poly(g, [[-30, 50], [8, 14], [50, 30], [58, 74], [4, 80]], k.shell, INK, 6);
      break;
    }
    case 'hammer':
      poly(g, [[-30, -46], [34, -78], [104, -70], [122, -22], [116, 34], [64, 58], [-20, 44]], main, INK, 10);
      poly(g, [[-22, -42], [36, -70], [98, -63], [72, -30], [-6, -18]], lighten(main, 0.28));
      poly(g, [[104, -62], [116, -20], [110, 28], [84, 10], [80, -32]], darken(main, 0.22));
      for (const py of [-42, -8, 24]) poly(g, [[110, py - 13], [140, py], [110, py + 13]], trim, INK, 5);
      line(g, [[-18, -36], [-12, 40]], trim, 12);
      break;
    case 'scythe':
      jaw(-open * 0.3, () => {
        poly(g, [[-26, -24], [20, -82], [92, -96], [160, -48], [178, 34], [146, -8], [100, -34], [56, -26], [18, 26]], main, INK, 10);
        poly(g, [[-14, -22], [24, -72], [90, -86], [146, -46], [92, -56], [40, -42]], lighten(main, 0.35));
        line(g, [[100, -34], [146, -8], [176, 30]], k.glow, 6);
      });
      poly(g, [[-18, 14], [40, 18], [92, 46], [46, 54], [-8, 44]], darken(main, 0.25), INK, 8);
      line(g, [[-20, -30], [4, 36]], trim, 13);
      break;
    case 'lance':
      jaw(-open * 0.35, () => {
        poly(g, [[-28, -30], [26, -54], [98, -38], [186, 14], [92, 4], [20, 8]], main, INK, 9);
        poly(g, [[-18, -27], [28, -46], [96, -32], [150, -4], [62, -18]], lighten(main, 0.4));
      });
      poly(g, [[-18, 16], [48, 18], [116, 34], [44, 50], [-12, 42]], darken(main, 0.2), INK, 8);
      line(g, [[-20, -28], [-8, 38]], trim, 12);
      break;
    case 'spike':
      poly(g, [[-30, -38], [40, -48], [176, 2], [44, 46], [-24, 40]], main, INK, 10);
      poly(g, [[-20, -32], [40, -40], [158, 0], [30, -6]], lighten(main, 0.35));
      for (const px of [20, 62]) poly(g, [[px, -44], [px + 22, -72], [px + 34, -38]], trim, INK, 5);
      line(g, [[-18, -34], [-14, 36]], trim, 11);
      break;
    case 'slim':
      jaw(-open * 0.5, () => poly(g, [[-18, -16], [28, -32], [96, -14], [132, 12], [70, 2], [10, 6]], main, INK, 8));
      poly(g, [[-14, 8], [46, 12], [108, 24], [42, 34], [-10, 28]], darken(main, 0.2), INK, 7);
      line(g, [[-14, -16], [-8, 28]], trim, 9);
      break;
    default:
      jaw(-open * 0.55, () => {
        poly(g, [[-32, -34], [18, -70], [84, -64], [150, -8], [118, -10], [102, -24], [84, -8], [64, -22], [44, -2], [10, 4]], main, INK, 10);
        poly(g, [[-22, -32], [20, -61], [82, -56], [124, -24], [70, -36], [12, -22]], lighten(main, 0.32));
      });
      jaw(open * 0.22, () => {
        poly(g, [[-26, 10], [34, 4], [78, 24], [132, 14], [92, 52], [34, 58], [-18, 46]], darken(main, 0.16), INK, 9);
      });
      line(g, [[-22, -32], [-12, 44]], trim, 13);
  }
  g.restore();
}

function squid(g: G, k: CrabLook): void {
  // Mantle swept back, spout to the front: reads as a shooter even when tiny.
  for (let i = 0; i < 4; i++) {
    const x = 160 + i * 42;
    line(g, [[x, 330], [x - 22 + i * 10, 376], [x - 8 + i * 12, 418]], INK, 27);
    line(g, [[x, 330], [x - 22 + i * 10, 376], [x - 8 + i * 12, 416]], i % 2 ? k.leg : darken(k.leg, 0.22), 17);
  }
  poly(g, [[86, 170], [150, 196], [232, 178], [306, 214], [322, 290], [276, 346], [178, 350], [122, 292]], k.shell, INK, 10);
  poly(g, [[98, 178], [152, 206], [230, 190], [296, 220], [212, 232], [140, 256]], lighten(k.shell, 0.28));
  for (const [x, y] of [[158, 278], [206, 264], [196, 310]] as Pt[]) poly(g, [[x, y], [x + 24, y - 4], [x + 25, y + 18], [x + 2, y + 22]], darken(k.shell, 0.2));
  poly(g, [[284, 226], [372, 238], [412, 226], [416, 294], [372, 286], [290, 312]], k.claw, INK, 10);
  poly(g, [[292, 234], [370, 246], [406, 236], [406, 254], [300, 262]], lighten(k.claw, 0.35));
  line(g, [[412, 222], [417, 298]], k.trim, 15);
  poly(g, [[250, 226], [288, 236], [282, 250], [254, 244]], k.glow);
  poly(g, [[260, 231], [280, 237], [274, 244]], lighten(k.glow, 0.7));
}

function eyeTower(g: G, k: CrabLook, phase: number, charge: number): void {
  legs(g, k, phase, true);
  legs(g, k, phase, false);
  poly(g, [[168, 372], [154, 268], [196, 148], [268, 102], [338, 140], [356, 236], [322, 366]], k.shell, INK, 11);
  poly(g, [[180, 262], [206, 160], [266, 116], [286, 124], [226, 206], [206, 320]], lighten(k.shell, 0.22));
  for (const [x, y, r] of [[196, 150, -0.5], [262, 106, -0.1], [326, 138, 0.35]] as const) crystal(g, x, y + 8, 34, 64, r, k.claw);
  poly(g, [[222, 214], [280, 168], [350, 196], [362, 252], [308, 292], [240, 274]], INK, k.trim, 10);
  const r = 34 + charge * 8;
  const grad = g.createRadialGradient(306, 230, 2, 306, 230, r);
  grad.addColorStop(0, '#fff6e8'); grad.addColorStop(0.35, k.glow); grad.addColorStop(1, darken(k.glow, 0.5));
  g.fillStyle = grad;
  g.beginPath(); g.ellipse(306, 230, r, r * 0.78, 0, 0, Math.PI * 2); g.fill();
  poly(g, [[318, 208], [326, 230], [318, 252], [310, 230]], INK);
}

const LOOKS: Record<string, CrabLook> = {
  crab_brawler: {
    shell: '#d9533a', leg: '#a5382f', claw: '#f0784a', trim: '#f2d3a0', glow: '#ffd45c',
    rx: 122, ry: 84, cy: 302, tilt: 0.04, near: 'pincer', nearScale: 0.92, far: 'pincer', farScale: 0.72, legSpread: 40, legThick: 20,
  },
  crab_guard: {
    shell: '#1f8a86', leg: '#17656b', claw: '#f0dfba', trim: '#d9a94a', glow: '#7dfbe6',
    rx: 128, ry: 96, cy: 298, tilt: 0.02, near: 'shield', nearScale: 1.04, far: 'slim', farScale: 0.7, legSpread: 52, legThick: 25,
    top: (g) => { crystal(g, 176, 218, 34, 56, -0.35, '#3fd9cf'); crystal(g, 226, 206, 42, 66, -0.05, '#3fd9cf'); },
  },
  crab_artillery: {
    shell: '#2f5fc4', leg: '#33477f', claw: '#8fb4e8', trim: '#e0b45a', glow: '#8be9ff',
    rx: 112, ry: 78, cy: 306, tilt: -0.03, near: 'slim', nearScale: 0.82, far: 'slim', farScale: 0.66, legSpread: 38, legThick: 18,
    top: (g, k) => {
      // Three-barrel crystal mortar aimed forward.
      for (const [x, y, s] of [[176, 206, 0.8], [212, 172, 1], [244, 214, 0.92]] as const) {
        g.save(); g.translate(x, y); g.rotate(-0.36); g.scale(s, s);
        poly(g, [[-46, -26], [102, -34], [124, -22], [124, 22], [102, 32], [-46, 26]], '#4b7fe0', INK, 10);
        poly(g, [[-40, -20], [102, -28], [118, -18], [-36, -4]], '#b9dcff');
        poly(g, [[108, -27], [128, -20], [128, 20], [108, 25]], k.trim, INK, 5);
        poly(g, [[120, -12], [130, -10], [130, 11], [120, 13]], k.glow);
        g.restore();
      }
    },
  },
  crab_hexer: {
    shell: '#5a3a86', leg: '#41305f', claw: '#8a5bc0', trim: '#c9a2e6', glow: '#f08bff',
    rx: 108, ry: 74, cy: 310, tilt: 0, near: 'pincer', nearScale: 0.72, far: 'pincer', farScale: 0.66, legSpread: 36, legThick: 17,
    top: (g) => {
      crystal(g, 170, 254, 40, 78, -0.5, '#a64fe0'); crystal(g, 286, 250, 38, 72, 0.5, '#a64fe0');
      crystal(g, 228, 250, 58, 122, 0, '#c86bff');
    },
    front: (g, k) => { poly(g, [[232, 256], [254, 284], [232, 314], [210, 284]], k.trim, INK, 5); poly(g, [[232, 270], [244, 284], [232, 300], [220, 284]], k.glow); },
  },
  crab_frost: {
    shell: '#6fb4d6', leg: '#47789a', claw: '#d6f3ff', trim: '#f0fbff', glow: '#a8f4ff',
    rx: 118, ry: 72, cy: 310, tilt: 0.02, near: 'spike', nearScale: 0.86, far: 'spike', farScale: 0.66, legSpread: 48, legThick: 22,
    top: (g) => { crystal(g, 196, 250, 62, 98, -0.3, '#9fe4ff'); crystal(g, 262, 250, 50, 78, 0.22, '#c9f3ff'); },
  },
  crab_sand: {
    shell: '#d4953a', leg: '#8a5526', claw: '#f7dc9a', trim: '#fff0c4', glow: '#ffb02e',
    rx: 138, ry: 54, cy: 316, tilt: 0.09, near: 'lance', nearScale: 0.98, far: 'lance', farScale: 0.8, legSpread: 50, legThick: 17,
    top: (g, k) => { poly(g, [[96, 270], [64, 206], [180, 262], [150, 190], [252, 264]], k.shell, INK, 9); poly(g, [[78, 220], [150, 258], [110, 262]], lighten(k.shell, 0.35)); },
  },
  crab_storm: {
    shell: '#3b3fae', leg: '#5f6796', claw: '#c9d2f0', trim: '#e6ebff', glow: '#5fe0ff',
    rx: 114, ry: 78, cy: 306, tilt: 0, near: 'lance', nearScale: 0.9, far: 'slim', farScale: 0.8, legSpread: 42, legThick: 18,
    top: (g) => { crystal(g, 156, 258, 54, 164, -0.28, '#8fc4ff'); crystal(g, 284, 256, 50, 156, 0.24, '#8fc4ff'); },
  },
  crab_eclipse: {
    shell: '#33246b', leg: '#d8cdb4', claw: '#f2e8d2', trim: '#f0b13e', glow: '#c46bff',
    rx: 136, ry: 98, cy: 294, tilt: 0, near: 'scythe', nearScale: 1, far: 'pincer', farScale: 0.82, legSpread: 50, legThick: 24,
    top: (g, k) => {
      poly(g, [[108, 268], [70, 170], [152, 214], [232, 168], [312, 214], [390, 168], [356, 270], [232, 226]], k.trim, INK, 9);
      poly(g, [[86, 188], [150, 224], [232, 182], [232, 206], [150, 240], [112, 258]], lighten(k.trim, 0.45));
    },
    front: (g, k) => { poly(g, [[232, 220], [262, 262], [232, 306], [204, 262]], k.trim, INK, 6); poly(g, [[232, 240], [248, 262], [232, 288], [217, 262]], k.glow); },
  },
  foe_runner: {
    shell: '#8c3b30', leg: '#6b2a26', claw: '#a85540', trim: '#c98a5a', glow: '#ff5a3c',
    rx: 106, ry: 50, cy: 326, tilt: 0.16, near: 'slim', nearScale: 0.86, far: 'slim', farScale: 0.7, legSpread: 56, legThick: 13,
    top: (g, k) => { for (const [x, y] of [[138, 292], [186, 272], [236, 268]] as Pt[]) poly(g, [[x, y + 10], [x - 22, y - 42], [x + 34, y + 2]], k.trim, INK, 6); },
  },
  foe_shooter: {
    shell: '#b0485f', leg: '#8c3350', claw: '#d98a4a', trim: '#ffbe6b', glow: '#ffe14d',
    rx: 0, ry: 0, cy: 0, tilt: 0, near: 'slim', nearScale: 1, far: 'slim', farScale: 1, legSpread: 0, legThick: 0, body: 'squid',
  },
  foe_brute: {
    shell: '#6e7383', leg: '#4a4e5e', claw: '#8d93a3', trim: '#b9a07a', glow: '#ff7a45',
    rx: 140, ry: 116, cy: 300, tilt: 0, near: 'hammer', nearScale: 1.08, far: 'hammer', farScale: 0.82, legSpread: 34, legThick: 31,
    top: (g, k) => { poly(g, [[104, 254], [92, 178], [160, 164], [192, 214]], k.shell, INK, 9); poly(g, [[270, 212], [304, 164], [372, 184], [358, 256]], k.shell, INK, 9); poly(g, [[100, 190], [156, 174], [178, 204], [120, 222]], lighten(k.shell, 0.25)); },
  },
  foe_breaker: {
    shell: '#6f7a34', leg: '#4d5527', claw: '#c9b84e', trim: '#e6d98a', glow: '#e8ff5a',
    rx: 136, ry: 58, cy: 318, tilt: 0.05, near: 'spike', nearScale: 1.1, far: 'spike', farScale: 0.82, legSpread: 46, legThick: 20,
    top: (g, k) => { poly(g, [[254, 270], [300, 214], [352, 284]], k.trim, INK, 8); },
  },
  boss_reef_warden: {
    shell: '#4a2740', leg: '#3a2436', claw: '#b0553f', trim: '#a9793f', glow: '#ff5d4a',
    rx: 146, ry: 108, cy: 290, tilt: 0, near: 'scythe', nearScale: 1.16, far: 'hammer', farScale: 0.76, legSpread: 48, legThick: 27,
    top: (g) => { for (const [x, y, h, r] of [[128, 226, 84, -0.6], [186, 196, 104, -0.2], [252, 192, 96, 0.15], [312, 222, 74, 0.5]] as const) { crystal(g, x, y, 34, h, r, '#c4503f'); crystal(g, x + 18, y + 8, 22, h * 0.6, r + 0.5, '#e07a52'); } },
  },
  boss_twin_claw: {
    shell: '#2b2a38', leg: '#3d2a2c', claw: '#7c3a30', trim: '#c9803f', glow: '#ff8a3c',
    rx: 144, ry: 100, cy: 296, tilt: 0, near: 'shield', nearScale: 1.24, far: 'pincer', farScale: 0.9, legSpread: 52, legThick: 29,
    top: (g, k) => { for (const x of [146, 216, 286]) poly(g, [[x - 30, 226], [x - 6, 152], [x + 30, 220]], k.claw, INK, 8); },
  },
  boss_twin_eye: {
    shell: '#4a2560', leg: '#5c2f58', claw: '#9c3a6a', trim: '#c98a5a', glow: '#ff4d7a',
    rx: 0, ry: 0, cy: 318, tilt: 0, near: 'slim', nearScale: 1, far: 'slim', farScale: 1, legSpread: 54, legThick: 17, body: 'eye',
  },
};

function paintCrab(id: string, pose: string): HTMLCanvasElement {
  const k = LOOKS[id]!;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const mirror = !id.startsWith('crab_');
  if (mirror) { g.translate(512, 0); g.scale(-1, 1); }
  const phase = pose.startsWith('run') ? Number(pose.slice(3) || 0) / 4 : -1;
  const raise = pose === 'windup' ? 1 : 0, thrust = pose === 'attack' ? 1 : 0;
  if (k.body === 'squid') {
    g.save();
    if (phase >= 0) { g.translate(0, Math.sin(phase * Math.PI * 2) * 5); }
    if (raise) { g.translate(256, 420); g.scale(1.04, 0.95); g.translate(-266, -420); }
    squid(g, k);
    if (raise) { g.globalAlpha = 0.85; poly(g, [[414, 238], [440, 260], [414, 284]], k.glow); }
    g.restore();
    return c;
  }
  if (k.body === 'eye') { eyeTower(g, k, phase, raise); return c; }

  const step = phase >= 0 ? Math.sin(phase * Math.PI * 2) : 0;
  const reach = thrust * 22 - raise * 34;
  claw(g, k.far, 356 + reach * 0.6 - step * 8, k.cy + 26 - raise * 26, k.farScale, -0.12 - raise * 0.5 + thrust * 0.1, k, true, 0.35 + raise * 0.6 - thrust * 0.35);
  legs(g, k, phase, true);
  legs(g, k, phase, false);
  face(g, k);
  shell(g, k, mirror);
  k.top?.(g, k);
  k.front?.(g, k);
  const nx = k.near === 'shield' ? 338 : 330;
  const lift = k.near === 'shield' ? 10 : 46;
  claw(g, k.near, nx + reach + step * 9, k.cy + 64 - raise * lift, k.nearScale,
    0.12 - raise * (k.near === 'shield' ? 0.18 : 0.72) + thrust * 0.1, k, false, 0.3 + raise * 0.7 - thrust * 0.3);
  return c;
}

function paintBase(ally: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 768;
  const g = c.getContext('2d')!;
  if (!ally) { g.translate(768, 0); g.scale(-1, 1); }
  const wall = ally ? '#e6d8b8' : '#3a3440', roof = ally ? '#1f8a86' : '#8c2f35', trim = ally ? '#e0ae4e' : '#b0703a', glow = ally ? '#8dfcec' : '#ff6a4a';
  const tower = (x: number, w: number, top: number, dark: number) => {
    const body = darken(wall, dark);
    poly(g, [[x - w / 2, 640], [x - w / 2 + 14, top], [x + w / 2 - 14, top], [x + w / 2, 640]], body, INK, 12);
    poly(g, [[x - w / 2 + 8, 634], [x - w / 2 + 22, top + 8], [x - w / 6, top + 8], [x - w / 5, 634]], lighten(body, 0.25));
    for (let y = top + 56; y < 600; y += 86) poly(g, [[x - 18, y], [x + 22, y], [x + 22, y + 38], [x - 18, y + 38]], darken(body, 0.16));
    poly(g, [[x - w / 2 - 20, top + 12], [x - w / 2 - 6, top - 46], [x, top - 128], [x + w / 2 + 6, top - 46], [x + w / 2 + 20, top + 12]], darken(roof, dark), INK, 12);
    poly(g, [[x - w / 2 - 8, top + 2], [x - w / 2 + 4, top - 42], [x, top - 116], [x - 8, top + 2]], lighten(darken(roof, dark), 0.25));
    line(g, [[x - w / 2 - 18, top + 12], [x + w / 2 + 18, top + 12]], trim, 14);
    crystal(g, x, top - 108, 34, 72, 0, glow);
  };
  tower(206, 170, 284, 0.2);
  poly(g, [[190, 640], [190, 360], [560, 380], [560, 640]], darken(wall, 0.12), INK, 12);
  for (let i = 0; i < 5; i++) poly(g, [[196 + i * 72, 366 + i * 4], [196 + i * 72, 326 + i * 4], [240 + i * 72, 328 + i * 4], [240 + i * 72, 368 + i * 4]], darken(wall, 0.05), INK, 8);
  // Open gate facing the middle of the arena.
  poly(g, [[330, 640], [330, 500], [384, 432], [452, 432], [504, 502], [504, 640]], INK, trim, 16);
  poly(g, [[356, 636], [356, 520], [394, 466], [440, 466], [476, 520], [476, 636]], darken(glow, 0.72));
  tower(580, 150, 340, 0);
  return c;
}

function rand(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function ridge(g: G, y: number, amp: number, color: string, seed: number, stepX = 80): void {
  const r = rand(seed);
  const pts: Pt[] = [[-20, 900]];
  for (let x = -20; x <= 1640; x += stepX) pts.push([x, y - r() * amp], [x + stepX * 0.45, y - r() * amp * 0.55]);
  pts.push([1640, 900]);
  poly(g, pts, color);
}

function paintArena(id: string): HTMLCanvasElement {
  const ruins = id === 'arena_ruins', lobby = id === 'lobby_cove';
  const c = document.createElement('canvas');
  c.width = 1600; c.height = 900;
  const g = c.getContext('2d')!;
  const r = rand(ruins ? 77 : lobby ? 31 : 12);
  const sky = g.createLinearGradient(0, 0, 0, 600);
  const stops = ruins ? ['#2a2250', '#7a4a78', '#e0986a'] : lobby ? ['#12355c', '#2a7c96', '#f2c98c'] : ['#0f4a72', '#2597ab', '#a9e2cf'];
  stops.forEach((s, i) => sky.addColorStop(i / 2, s));
  g.fillStyle = sky; g.fillRect(0, 0, 1600, 900);
  const sun = g.createRadialGradient(800, 470, 10, 800, 470, 420);
  sun.addColorStop(0, ruins ? 'rgba(255,214,150,.75)' : 'rgba(255,248,214,.7)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = sun; g.fillRect(0, 0, 1600, 900);
  ridge(g, 470, 130, ruins ? '#6d4668' : lobby ? '#2a7188' : '#2f8fa0', 5, 150);
  ridge(g, 520, 110, ruins ? '#543558' : lobby ? '#1f5a74' : '#237789', 9, 110);

  if (ruins) {
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 185 + r() * 50, h = 110 + r() * 170;
      poly(g, [[x, 590], [x + 6, 590 - h], [x + 46, 580 - h - r() * 20], [x + 54, 590]], '#46304e');
      poly(g, [[x + 6, 590 - h], [x + 46, 580 - h], [x + 20, 590]], '#5a3f5e');
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const x = i * 104 + r() * 50, h = 60 + r() * 110;
      for (let b = 0; b < 3; b++) line(g, [[x, 600], [x + (b - 1) * 16, 600 - h * 0.5], [x + (b - 1) * 34, 600 - h * (0.75 + r() * 0.25)]], ['#1d6679', '#2b5f84', '#3a5a86'][i % 3]!, 15);
    }
  }
  const floorTop = lobby ? 620 : 572;
  const floor = g.createLinearGradient(0, floorTop, 0, 900);
  (ruins ? ['#d3a06e', '#a87350', '#4a3040'] : lobby ? ['#8a6a4c', '#6b4c3a', '#33283a'] : ['#f0dca6', '#d8b87e', '#5d6a6e'])
    .forEach((s, i) => floor.addColorStop(i / 2, s));
  g.fillStyle = floor; g.fillRect(0, floorTop, 1600, 900 - floorTop);
  g.fillStyle = ruins ? 'rgba(255,220,170,.35)' : 'rgba(255,255,235,.4)';
  g.fillRect(0, floorTop, 1600, 5);
  if (lobby) {
    for (let x = -800; x < 2400; x += 92) line(g, [[800 + (x - 800) * 0.55, 624], [x, 900]], 'rgba(30,18,28,.5)', 4);
    for (const x of [130, 420, 1180, 1470]) { poly(g, [[x - 20, 720], [x - 16, 560], [x + 16, 560], [x + 20, 720]], '#5a4034', INK, 5); poly(g, [[x - 26, 566], [x, 544], [x + 26, 566]], '#e0ae4e', INK, 5); }
  } else {
    // Wide flat slabs keep the lane readable; nothing tall stands on it.
    for (let i = 0; i < 34; i++) {
      const y = 596 + r() * 170, x = r() * 1600, w = 60 + r() * 130;
      g.fillStyle = ruins ? 'rgba(90,50,50,.16)' : 'rgba(140,105,60,.16)';
      g.beginPath(); g.ellipse(x, y, w, 5 + (y - 590) * 0.04, 0, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

function paintIcon(id: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  if (id === 'ticket') {
    g.translate(128, 128); g.rotate(-0.22); g.translate(-128, -128);
    poly(g, [[26, 74], [230, 74], [230, 108], [208, 128], [230, 148], [230, 182], [26, 182], [26, 148], [48, 128], [26, 108]], '#f2b84a', INK, 12);
    poly(g, [[38, 84], [218, 84], [218, 102], [38, 102]], '#ffe09a');
    poly(g, [[84, 152], [96, 108], [134, 98], [166, 122], [146, 124], [134, 116], [126, 130], [152, 138], [128, 158]], '#c9432f', INK, 6);
  } else if (id === 'pearl') {
    poly(g, [[128, 26], [206, 82], [222, 164], [128, 232], [34, 164], [50, 82]], '#ff7d8f', INK, 12);
    poly(g, [[128, 36], [196, 86], [128, 120], [60, 86]], '#ffd0cf');
    poly(g, [[60, 86], [128, 120], [128, 220], [44, 160]], '#ff9aa4');
    poly(g, [[196, 86], [128, 120], [128, 220], [212, 160]], '#d4476a');
  } else if (id === 'skill_eclipse') {
    const a = g.createRadialGradient(128, 128, 50, 128, 128, 120);
    a.addColorStop(0, '#ffcf6a'); a.addColorStop(0.45, '#b04dff'); a.addColorStop(1, 'rgba(80,20,160,0)');
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#120b2a'; g.beginPath(); g.arc(128, 128, 58, 0, Math.PI * 2); g.fill();
    g.lineWidth = 15; g.strokeStyle = '#ffc95a'; g.beginPath(); g.arc(128, 128, 70, 2.2, 5.6); g.stroke();
    g.lineWidth = 6; g.strokeStyle = '#fff2cf'; g.beginPath(); g.arc(128, 128, 72, 2.6, 4.9); g.stroke();
  }
  return c;
}

/** Null means the ID has no drawing; callers then use their own procedural effect. */
export function paintPlaceholder(id: string, pose: string): HTMLCanvasElement | null {
  if (LOOKS[id]) return paintCrab(id, pose);
  if (id === 'base_ally' || id === 'base_enemy') return paintBase(id === 'base_ally');
  if (id === 'arena_reef' || id === 'arena_ruins' || id === 'lobby_cove') return paintArena(id);
  if (id === 'ticket' || id === 'pearl' || id === 'skill_eclipse') return paintIcon(id);
  return null;
}

export const glowOf = (id: string): string => LOOKS[id]?.glow ?? '#ffffff';
export const accentOf = (id: string): string => LOOKS[id]?.claw ?? '#ffffff';
