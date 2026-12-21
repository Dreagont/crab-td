import type { Projectile } from '../sim/battle';
import type { Fx } from './fx';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

/** A shot in flight, drawn at (x, y) and heading `dir`. Only looks; where it really is belongs to the simulation. */
export function drawBolt(g: G, f: Fx, q: Projectile, x: number, y: number, dir: number, now: number): void {
  const unit = q.form.slice(5).split('_')[0], branch = q.form.slice(-2);
  g.save(); g.translate(x, y); g.rotate(dir);
  switch (unit) {
    case 'hexer': {
      const r = branch === '_b' ? 7.5 : branch === '_a' ? 7 : 5.5;
      g.fillStyle = '#4c7a12'; g.beginPath(); g.ellipse(0, 0, r * 1.5, r, 0, 0, TAU); g.fill();
      g.fillStyle = '#b9ee3c'; g.beginPath(); g.ellipse(1, -r * 0.15, r * 1.1, r * 0.65, 0, 0, TAU); g.fill();
      if (Math.random() < 0.6) f.particle({ x, y, vx: 0, vy: 10, gravity: 120, life: 0.35, size: 4, color: branch === '_b' ? '#e0a32b' : '#9fdc2e' });
      break;
    }
    case 'frost': {
      const l = branch === '_b' ? 20 : 13;
      g.fillStyle = '#2b6fb8'; g.beginPath(); g.moveTo(l, 0); g.lineTo(-4, -5.5); g.lineTo(-l * 0.8, 0); g.lineTo(-4, 5.5); g.closePath(); g.fill();
      g.fillStyle = '#d9f6ff'; g.beginPath(); g.moveTo(l * 0.86, 0); g.lineTo(-3, -3.4); g.lineTo(-l * 0.5, 0); g.closePath(); g.fill();
      if (Math.random() < 0.5) f.particle({ x, y, life: 0.3, size: 3, color: '#c9f1ff', shape: 'shard', spin: 6 });
      break;
    }
    case 'sand': {
      const l = branch === '_b' ? 46 : branch === '_a' ? 26 : 20;
      const grad = g.createLinearGradient(-l, 0, 8, 0); grad.addColorStop(0, 'rgba(255,214,140,0)'); grad.addColorStop(1, branch === '_b' ? '#fff0c2' : '#ffe1a6');
      g.strokeStyle = grad; g.lineWidth = branch === '_b' ? 5 : 3.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-l, 0); g.lineTo(6, 0); g.stroke();
      g.fillStyle = '#8c4a22'; g.beginPath(); g.moveTo(11, 0); g.lineTo(-3, -3); g.lineTo(-3, 3); g.closePath(); g.fill();
      break;
    }
    case 'spitter': {
      const l = branch === '_b' ? 30 : 17, w = branch === '_b' ? 5.5 : 6.5;
      const grad = g.createLinearGradient(-l, 0, 6, 0); grad.addColorStop(0, 'rgba(120,214,255,0)'); grad.addColorStop(1, '#5fc4f2');
      g.strokeStyle = grad; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-l, 0); g.lineTo(4, 0); g.stroke();
      g.strokeStyle = '#eafaff'; g.lineWidth = w * 0.35; g.beginPath(); g.moveTo(-l * 0.4, 0); g.lineTo(4, 0); g.stroke();
      break;
    }
    case 'netter': {
      const r = branch === '_a' ? 17 : 12;
      g.rotate(now * 5 - dir);
      if (f.has('fx_net_web')) f.stamp(g, 'fx_net_web', 0, 0, r * 2.4);
      else { g.strokeStyle = '#f3e3bd'; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, r, 0, TAU); for (const k of [-0.5, 0, 0.5]) { g.moveTo(-r, k * r); g.lineTo(r, k * r); g.moveTo(k * r, -r); g.lineTo(k * r, r); } g.stroke(); }
      break;
    }
    case 'hunter': {
      const l = branch === '_b' ? 30 : 23;
      g.strokeStyle = '#5b3a1f'; g.lineWidth = branch === '_b' ? 4 : 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-l, 0); g.lineTo(4, 0); g.stroke();
      g.fillStyle = branch === '_b' ? '#ffd25e' : '#e9eef6'; g.strokeStyle = '#10182c'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(13, 0); g.lineTo(0, -5); g.lineTo(3, 0); g.lineTo(0, 5); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e0553a'; g.fillRect(-l, -3, 6, 6);
      break;
    }
    case 'coral': {
      g.fillStyle = branch === '_b' ? '#7ee0a8' : '#ff9db0'; g.strokeStyle = '#7a2f45'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(10, 0); g.lineTo(-2, -6); g.lineTo(-9, -3); g.lineTo(-5, 0); g.lineTo(-9, 3); g.lineTo(-2, 6); g.closePath(); g.fill(); g.stroke();
      break;
    }
    case 'bubble': {
      const r = branch === '_b' ? 15 : 10;
      g.rotate(-dir);
      if (f.has('fx_bubble')) f.stamp(g, 'fx_bubble', 0, Math.sin(now * 7 + q.id) * 2, r * 2.4);
      else { g.globalAlpha = 0.35; g.fillStyle = '#bfeaff'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#f2fcff'; g.lineWidth = 2; g.stroke(); }
      break;
    }
    case 'hourglass': {
      if (f.has('fx_sand_clock')) { g.rotate(now * 9 - dir); f.stamp(g, 'fx_sand_clock', 0, 0, 24); }
      else { g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); }
      if (Math.random() < 0.6) f.particle({ x, y, life: 0.3, size: 3.4, color: '#f1c777', alpha: 0.8 });
      break;
    }
    case 'abyss': {
      const r = branch === 'se' ? 12 : 16;
      g.rotate(now * 4 - dir);
      if (f.has('fx_void_orb')) f.stamp(g, 'fx_void_orb', 0, 0, r * 2.4);
      else { g.fillStyle = '#7a3cff'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = '#140a2c'; g.beginPath(); g.arc(0, 0, r * 0.65, 0, TAU); g.fill(); }
      f.particle({ x, y, life: 0.35, size: r * 0.8, grow: -12, color: '#6a35d9', alpha: 0.5 });
      break;
    }
    case 'boomer': {
      const r = branch === '_b' ? 21 : 16;
      g.rotate(now * (q.leg === 'back' ? -17 : 17) - dir);
      drawBlade(g, f, r);
      if (q.leg === 'back' && branch === '_b' && Math.random() < 0.7) f.particle({ x, y, life: 0.25, size: 5, color: '#ffce7a', alpha: 0.7 });
      break;
    }
    default: {
      const r = branch === '_a' ? 11 : branch === '_b' ? 9 : 8;
      g.rotate(-dir);
      g.fillStyle = branch === '_a' ? '#ffb02e' : '#b98cff'; g.globalAlpha = 0.4; g.beginPath(); g.arc(0, 0, r * 1.7, 0, TAU); g.fill();
      g.globalAlpha = 1; g.fillStyle = '#23123f'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = '#ffd56b'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, r, now * 9, now * 9 + 4.4); g.stroke();
      f.particle({ x, y, life: 0.32, size: r * 1.1, grow: -14, color: branch === '_a' ? '#ffb545' : '#a77be8', alpha: 0.5 });
    }
  }
  g.restore();
}

/** The claw a Boomer throws or whirls around itself, centred on the origin. */
export function drawBlade(g: G, f: Fx, r: number): void {
  if (f.has('fx_boomerang_claw')) { f.stamp(g, 'fx_boomerang_claw', 0, 0, r * 2.5); return; }
  g.fillStyle = '#e07a3c'; g.strokeStyle = '#4a1f10'; g.lineWidth = 2; g.lineJoin = 'round';
  g.beginPath(); g.arc(0, 0, r, 0.5, 3.4); g.quadraticCurveTo(-r * 0.2, r * 0.1, r * Math.cos(0.5), r * Math.sin(0.5)); g.closePath(); g.fill(); g.stroke();
}

/** Everything lobbed: a ball in the air, its shadow, and a ring where it will come down. The ring is the true area. */
export function drawLob(g: G, f: Fx, q: Projectile, gx: number, gy: number, arc: number, groundY: number): void {
  const hot = q.form.includes('lava'), big = hot ? 9 : q.form.endsWith('_b') ? 8 : q.form.endsWith('_a') ? 6.5 : 5.5;
  g.globalAlpha = 0.3; g.fillStyle = '#10182c'; g.beginPath(); g.ellipse(gx, groundY + 4, big * 1.1, big * 0.4, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
  if (Math.random() < 0.7) f.particle(hot ? { x: gx, y: gy - arc, life: 0.35, size: big * 0.8, grow: -8, color: '#ff8a34', alpha: 0.7 } : { x: gx, y: gy - arc, life: 0.3, size: big * 0.9, grow: 8, color: '#8f8a86', alpha: 0.45 });
  g.fillStyle = hot ? '#7a1d0a' : '#1d2135'; g.beginPath(); g.arc(gx, gy - arc, big, 0, TAU); g.fill();
  g.fillStyle = hot ? '#ffb02e' : '#f0a35a'; g.beginPath(); g.arc(gx - big * 0.3, gy - arc - big * 0.35, big * (hot ? 0.55 : 0.4), 0, TAU); g.fill();
  g.globalAlpha = 0.35; g.strokeStyle = '#fff1c9'; g.lineWidth = 1.5; g.beginPath(); g.arc(q.tx, q.ty, q.stats.radius ?? 12, 0, TAU); g.stroke(); g.globalAlpha = 1;
}
