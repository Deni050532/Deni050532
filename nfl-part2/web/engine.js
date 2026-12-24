// 2.5D engine: pinhole camera, stadium bowl, animated crowd, depth-sorted billboard actors.
import { W, H, clamp, lerp, smoother, hash1, hash3, TAU, wob } from './core.js';
export const INK = '#33183a';
let C = null;                       // active camera (resolved)
export const cam = () => C;
// key: {p:[x,y,z], a:[x,y,z] (look-at), f, roll}
export function camAt(keys, t, ease = smoother) {
  let a = keys[0][1], b = a, k = 0;
  for (let i = 0; i < keys.length; i++) {
    if (t >= keys[i][0]) { a = keys[i][1]; const n = keys[i + 1]; b = n ? n[1] : a; k = n ? (n[1].ease || ease)(clamp((t - keys[i][0]) / (n[0] - keys[i][0]))) : 0; }
  }
  const L = (u, v) => u.map((q, i) => lerp(q, v[i], k));
  return { p: L(a.p, b.p), a: L(a.a, b.a), f: lerp(a.f ?? 1500, b.f ?? 1500, k), roll: lerp(a.roll ?? 0, b.roll ?? 0, k) };
}
export function setCam(k, t = 0, sh = { sx: 0, sy: 0, r: 0 }) {
  // hand-held drift keeps every hold alive
  const px = k.p[0] + wob(t, 1, .5) * .06, py = k.p[1] + wob(t, 2, .5) * .04, pz = k.p[2];
  const dx = k.a[0] - px, dy = k.a[1] - py, dz = k.a[2] - pz;
  const yaw = Math.atan2(dx, dz), pit = Math.atan2(dy, Math.hypot(dx, dz));
  C = { px, py, pz, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pit), sp: Math.sin(pit), f: k.f, roll: k.roll + sh.r, ox: sh.sx, oy: sh.sy };
  return C;
}
export function begin(g) { g.translate(W / 2 + C.ox, H / 2 + C.oy); g.rotate(C.roll); g.translate(-W / 2, -H / 2); }
const view = (x, y, z) => {
  x -= C.px; y -= C.py; z -= C.pz;
  const xc = x * C.cy - z * C.sy, z1 = x * C.sy + z * C.cy;
  return [xc, y * C.cp - z1 * C.sp, z1 * C.cp + y * C.sp];
};
export function proj(x, y, z) { const v = view(x, y, z), k = C.f / Math.max(.05, v[2]); return { x: W / 2 + v[0] * k, y: H / 2 - v[1] * k, s: k, z: v[2] }; }
const NEAR = .35;
export function poly(g, pts, fill, stroke, lw = 3) {
  const v = pts.map(p => view(...p)), o = [];
  for (let i = 0; i < v.length; i++) {
    const a = v[i], b = v[(i + 1) % v.length];
    if (a[2] > NEAR) o.push(a);
    if ((a[2] > NEAR) !== (b[2] > NEAR)) { const k = (NEAR - a[2]) / (b[2] - a[2]); o.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k), NEAR]); }
  }
  if (o.length < 3) return;
  g.beginPath();
  for (const q of o) { const k = C.f / q[2]; g.lineTo(W / 2 + q[0] * k, H / 2 - q[1] * k); }
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
}
// flat text painted on a plane: origin + right/down unit vectors
export function ribbonText(g, txt, o, r, d, size, fill) { // one projection per character: correct perspective, no near-plane blowups
  g.font = '800 100px OS'; const w = [...txt].map(c => g.measureText(c).width / 100 * size); let x = -w.reduce((a, b) => a + b, 0) / 2;
  [...txt].forEach((c, i) => { const m = x + w[i] / 2, q = o.map((v, k) => v + r[k] * m); x += w[i]; const p = proj(...q); if (c !== ' ' && p.z > 5 && p.x > -400 && p.x < W + 400 && p.y > -400 && p.y < H + 400) planeText(g, c, q, r, d, size, fill); });
}
export function planeText(g, txt, o, r, d, size, fill) {
  const a = proj(...o), b = proj(o[0] + r[0], o[1] + r[1], o[2] + r[2]), c = proj(o[0] + d[0], o[1] + d[1], o[2] + d[2]);
  if (Math.min(a.z, b.z, c.z) < 1 + size * 1.4) return;
  g.save(); g.transform((b.x - a.x) / 100, (b.y - a.y) / 100, (c.x - a.x) / 100, (c.y - a.y) / 100, a.x, a.y);
  g.font = `800 ${size * 100}px OS`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(txt, 0, 0); g.restore();
}
// ---------- lighting ----------
export const LIGHT = {
  day: { sky: ['#3f8fe0', '#a9dcf8'], mul: '#ffffff', cloud: '#ffffff', beam: 0 },
  gold: { sky: ['#4a5fc0', '#ffb573'], mul: '#ffe6cf', cloud: '#ffe3c4', beam: 0 },
  dusk: { sky: ['#1d2a63', '#c36a8a'], mul: '#cfc4ee', cloud: '#d7a8c6', beam: .5 },
  hush: { sky: ['#3b5a86', '#b9c7d4'], mul: '#c6d1e6', cloud: '#e4ebf2', beam: 0 },
  storm: { sky: ['#1a1f52', '#4f58a6'], mul: '#a8aee6', cloud: '#474d86', beam: .8 },
  night: { sky: ['#0b0922', '#2a1f55'], mul: '#7f7ac0', cloud: '#1a1638', beam: 1 },
  titan: { sky: ['#14213c', '#5b8fae'], mul: '#a6bfdc', cloud: '#38506c', beam: .5 },
  heaven: { sky: ['#5a4aa0', '#ffd98a'], mul: '#ffeccb', cloud: '#fff3d0', beam: 0 },
};
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixH = (a, b, k) => { const p = hx(a), q = hx(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], k)).toString(16).padStart(2, '0')).join(''); };
export function mixLight(a, b, k) { a = LIGHT[a]; b = LIGHT[b]; return { sky: [mixH(a.sky[0], b.sky[0], k), mixH(a.sky[1], b.sky[1], k)], mul: mixH(a.mul, b.mul, k), cloud: mixH(a.cloud, b.cloud, k), beam: lerp(a.beam, b.beam, k) }; }
// ---------- sky ----------
export function cloudShape(g, x, y, s, col, seed = 0) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.roundRect(-150, -20, 300, 60, 30);
  for (let i = 0; i < 4; i++) { const a = -95 + i * 62, r = 46 + 26 * hash1(i, seed); g.moveTo(a + r, -20); g.arc(a, -20, r, 0, TAU); }
  g.strokeStyle = INK; g.lineWidth = 12; g.stroke(); g.fillStyle = col; g.fill();
  g.globalAlpha *= .25; g.fillStyle = '#8f9fd0'; g.beginPath(); g.roundRect(-140, 14, 280, 24, 12); g.fill(); g.restore();
}
export function sky(g, L, t, part = 0) {
  const hz = proj(C.px, 8, C.pz + 900).y;
  const gr = g.createLinearGradient(0, hz - 1500, 0, hz + 100); gr.addColorStop(0, L.sky[0]); gr.addColorStop(1, L.sky[1]);
  g.fillStyle = gr; g.fillRect(-400, -400, W + 800, H + 800);
  for (let i = 0; i < 16; i++) {
    let x = -330 + ((i * 97.3 + t * 5) % 660), y = 70 + 190 * hash1(i, 4); const z = 330;
    if (part) x += Math.sign(x || 1) * part * 200;
    const p = proj(x + C.px, y, z + C.pz); if (p.z < 1) continue;
    cloudShape(g, p.x, p.y, p.s * .17 * (0.7 + .7 * hash1(i, 5)) , L.cloud, i);
  }
}
// ---------- crowd ----------
const SKIN = ['#f2c79c', '#d9a273', '#a86b42', '#7a4a2e', '#e8b48a'];
const atlas = new Map();
function fan(col, sk, up, small) {
  const key = col + sk + up + small; let c = atlas.get(key); if (c) return c;
  const s = small ? .42 : 1; c = document.createElement('canvas'); c.width = 100 * s; c.height = 130 * s;
  const g = c.getContext('2d'); g.scale(s, s);
  const skin = SKIN[sk], dark = 'rgba(20,10,40,.28)';
  g.lineCap = 'round';
  if (up) { for (const d of [-1, 1]) { g.strokeStyle = col; g.lineWidth = 17; g.beginPath(); g.moveTo(50 + d * 20, 88); g.lineTo(50 + d * 35, 52); g.stroke(); g.fillStyle = skin; g.beginPath(); g.arc(50 + d * 37, 42, 9, 0, TAU); g.fill(); } }
  g.fillStyle = col; g.beginPath(); g.roundRect(22, 72, 56, 56, 22); g.fill();
  g.fillStyle = dark; g.beginPath(); g.roundRect(22, 106, 56, 22, 12); g.fill();
  g.fillStyle = skin; g.beginPath(); g.ellipse(50, 48, 23, 25, 0, 0, TAU); g.fill();
  g.save(); g.clip(); g.fillStyle = sk % 2 ? '#2d1d1a' : col; g.fillRect(20, 20, 60, 17); g.restore();
  g.fillStyle = '#1c1020'; g.beginPath(); g.arc(42, 50, 3.2, 0, TAU); g.arc(58, 50, 3.2, 0, TAU); g.fill();
  if (up) { g.beginPath(); g.ellipse(50, 61, 5, 6, 0, 0, TAU); g.fill(); }
  atlas.set(key, c); return c;
}
export const BOWL = { x0: 30, z0: 56, zN: -34, wall: 1.7 };
const decks = [
  { y: 12.8, off: 11.2, rows: 10, dy: 1.0, dz: 1.05, id: 1 },
  { y: 1.7, off: 0, rows: 12, dy: .74, dz: 1.05, id: 0 }];
function ring(g, o1, y1, o2, y2, fill, stroke, lw) {
  const { x0, z0, zN } = BOWL;
  for (const d of [-1, 1]) poly(g, [[d * (x0 + o1), y1, zN], [d * (x0 + o1), y1, z0 + o1], [d * (x0 + o2), y2, z0 + o2], [d * (x0 + o2), y2, zN]], fill, stroke, lw);
  poly(g, [[-x0 - o1, y1, z0 + o1], [x0 + o1, y1, z0 + o1], [x0 + o2, y2, z0 + o2], [-x0 - o2, y2, z0 + o2]], fill, stroke, lw);
}
// o: {pal:[left,back,right palettes], ex: excitement 0..1, still, ribbon, look}
export function stands(g, t, o = {}) {
  const pal = o.pal || [['#1f59b8', '#fff', '#d8452e']], ex = o.ex ?? .4, { x0, z0, zN } = BOWL;
  // roof lip
  ring(g, 22.4, 22.6, 22.4, 24.8, '#c9cfe0', INK, 3); ring(g, 21, 24.8, 24, 25.3, '#8f97b5', INK, 3);
  for (const D of decks) {
    for (let r = D.rows - 1; r >= 0; r--) {
      const o1 = D.off + r * D.dz, y1 = D.y + r * D.dy;
      ring(g, o1, y1, o1 + D.dz, y1 + D.dy + .05, r % 2 ? '#172148' : '#1c2857');
      const seat = (x, z, side, i) => {
        const p = proj(x, 0, z); if (p.z < 2 || p.x < -40 || p.x > W + 40) return;
        const h = hash3(i, r + D.id * 40, side), h2 = hash3(i, r + D.id * 40, side + 9);
        if (h2 > .94) return;
        const P = pal[side % pal.length], col = P[Math.floor(h * 97) % P.length];
        const ph = h * TAU, on = h2 < ex * 1.05;
        const jump = o.still ? 0 : on ? Math.abs(Math.sin(t * (5 + h * 2.5) + ph)) * .42 * ex : Math.sin(t * 1.6 + ph) * .03;
        const up = !o.still && on && ex > .35;
        const q = proj(x, y1 + .1 + jump, z), s = q.s * 1.28 / 130; if (q.y < -60 || q.y - 130 * s > H + 60) return;
        const im = fan(col, Math.floor(h2 * 53) % 5, up, s < .42), w = 100 * s, hh = 130 * s;
        g.drawImage(im, q.x - w / 2, q.y - hh, w, hh);
      };
      const zz = z0 + o1 + .5, xx = x0 + o1 + .5; let i = 0;
      for (let x = -xx + .6 + (r % 2) * .5; x < xx; x += 1.08) seat(x, zz, 1, i++);
      for (let z = zN; z < zz - .8; z += 1.08) { i++; if (C.px - (-xx) < 60) seat(-xx, z, 0, i); seat(xx, z, 2, i); }
    }
    if (D.id === 1) { // LED ribbon between decks
      ring(g, 11.2, 10.4, 11.2, 13.0, '#dfe4f2', INK, 3); ring(g, 11.15, 10.9, 11.15, 12.5, '#10163a');
      const txt = o.ribbon || 'BATTLE OF THE TEAM NAMES'; const col = o.ribCol || '#ffd23f';
      for (let k = -2; k < 3; k++) ribbonText(g, txt, [((k * 27 + t * 3 + 60) % 135) - 67, 11.7, z0 + 11.1], [1, 0, 0], [0, -1, 0], 1.25, col);
      for (const d of [-1, 1]) for (let k = 0; k < 3; k++) ribbonText(g, '★ ' + txt + ' ★', [d * (x0 + 11.1), 11.7, 2 + k * 27], [0, 0, -d], [0, -1, 0], 1.2, col);
    }
  }
  // field wall
  ring(g, 0, 0, 0, 1.7, '#e6eaf5', INK, 3); ring(g, -.02, .1, -.02, .85, '#1c2857');
  if (o.beam) for (const d of [-1, 1]) { const p = proj(d * 34, 27, 70); g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 420); gr.addColorStop(0, `rgba(255,250,220,${.8 * o.beam})`); gr.addColorStop(.12, `rgba(200,215,255,${.35 * o.beam})`); gr.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = gr; g.fillRect(p.x - 420, p.y - 420, 840, 840); g.restore(); }
}
export function lightTowers(g, on = 0) {
  for (const d of [-1, 1]) {
    const x = d * 34, z = 82; poly(g, [[x - .5, 20, z], [x + .5, 20, z], [x + .5, 33, z], [x - .5, 33, z]], '#5a628a', INK, 4);
    poly(g, [[x - 5, 33, z], [x + 5, 33, z], [x + 5, 38, z], [x - 5, 38, z]], '#39406b', INK, 5);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const p = proj(x - 3.6 + i * 2.4, 34.3 + j * 2.3, z); g.beginPath(); g.arc(p.x, p.y, p.s * .9, 0, TAU); g.fillStyle = on > .2 ? '#fffbe0' : '#dfe8ff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
  }
}
export function field(g, t, o = {}) {
  poly(g, [[-30, 0, -34], [30, 0, -34], [30, 0, 56], [-30, 0, 56]], '#1c6e2a');
  for (let i = -8; i < 10; i++) poly(g, [[-24, 0, i * 5], [24, 0, i * 5], [24, 0, i * 5 + 5], [-24, 0, i * 5 + 5]], i & 1 ? '#2c9434' : '#25852e');
  // end zone
  poly(g, [[-24, 0, 45], [24, 0, 45], [24, 0, 54], [-24, 0, 54]], o.ez || '#c22a2a'); planeText(g, o.ezText || 'END ZONE', [0, 0, 49.3], [1, 0, 0], [0, 0, -1], 7, 'rgba(255,255,255,.92)');
  const ln = '#eef3ee';
  for (const d of [-1, 1]) poly(g, [[d * 24, 0, -34], [d * 24.7, 0, -34], [d * 24.7, 0, 54.5], [d * 24, 0, 54.5]], ln);
  for (let i = -7; i <= 9; i++) { poly(g, [[-24, 0, i * 5 - .11], [24, 0, i * 5 - .11], [24, 0, i * 5 + .11], [-24, 0, i * 5 + .11]], ln);
    for (let k = 1; k < 5; k++) for (const x of [-7, 7]) poly(g, [[x - .35, 0, i * 5 + k - .06], [x + .35, 0, i * 5 + k - .06], [x + .35, 0, i * 5 + k + .06], [x - .35, 0, i * 5 + k + .06]], ln); }
  for (const [n, z] of [['10', 35], ['20', 25], ['30', 15], ['40', 5]]) for (const d of [-1, 1]) planeText(g, n, [d * 15, 0, z], [1, 0, 0], [0, 0, -1], 2.6, 'rgba(240,246,240,.9)');
}
// swaying tufts right in front of the lens: near parallax layer
export function tufts(g, t, wind = .15) { if (C.py > 5) return; for (let i = 0; i < 26; i++) { const z = C.pz + 1.9 + 3.6 * hash1(i, 21), gx = Math.floor(C.px / 9) * 9 + (hash1(i, 22) * 9), p = proj(gx - 4.5 + (gx - 4.5 < C.px - 4.5 ? 9 : 0) - (gx - 4.5 > C.px + 4.5 ? 9 : 0), 0, z); if (p.z < .8 || p.y > H + 200 || p.x < -80 || p.x > W + 80) continue; const h = p.s * .13 * (.7 + .6 * hash1(i, 23)), b = (Math.sin(t * (2.4 + wind * 9) + i) * .25 + wind * 1.6) * h; g.fillStyle = i % 2 ? '#3fae49' : '#54c45c'; g.strokeStyle = '#17602a'; g.lineWidth = 4; for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(p.x + k * h * .3 - h * .12, p.y); g.quadraticCurveTo(p.x + k * h * .4, p.y - h * .6, p.x + k * h * .55 - b, p.y - h * (1 - Math.abs(k) * .25)); g.quadraticCurveTo(p.x + k * h * .5, p.y - h * .4, p.x + k * h * .3 + h * .12, p.y); g.fill(); g.stroke(); } } }
export function goalPost(g) {
  const z = 54.5, s = '#ffd23f';
  const bar = (a, b, w) => { const p = proj(...a), q = proj(...b); g.lineCap = 'round'; for (const [c, k] of [[INK, w * 1.7], [s, w]]) { g.strokeStyle = c; g.lineWidth = Math.max(2, p.s * k); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); } };
  bar([0, 0, z], [0, 3.4, z], .35); bar([-3.2, 3.4, z], [-3.2, 11, z], .25); bar([3.2, 3.4, z], [3.2, 11, z], .25); bar([-3.2, 3.4, z], [3.2, 3.4, z], .28);
}
// ---------- actors ----------
let Q = [];
// billboard: x,z ground position, y lift, h = metres per 1000 design units
export function actor(x, z, h, fn, o = {}) { Q.push({ x, z, h, fn, y: o.y || 0, sh: o.sh ?? .3, flip: o.flip ? -1 : 1, rot: o.rot || 0, bias: o.bias || 0 }); }
export function flush(g) {
  Q.sort((a, b) => (proj(b.x, 0, b.z).z - b.bias) - (proj(a.x, 0, a.z).z - a.bias));
  for (const a of Q) if (a.sh > 0) {
    const p = proj(a.x, 0, a.z); if (p.z < .8) continue;
    const rx = a.sh * a.h * p.s / (1 + a.y * .08), ry = rx * clamp((C.py) / p.z + .02, .05, .9), al = .34 / (1 + a.y * .12);
    g.fillStyle = `rgba(12,24,30,${al})`; g.beginPath(); g.ellipse(p.x, p.y, rx, ry, 0, 0, TAU); g.fill();
    if (a.y < 3) { g.fillStyle = `rgba(12,24,30,${al * .6})`; g.beginPath(); g.ellipse(p.x + rx * 1.15, p.y - ry * .35, rx * 1.5, ry * .7, -.06, 0, TAU); g.fill(); }
  }
  for (const a of Q) {
    const p = proj(a.x, a.y, a.z); if (p.z < .8) continue;
    const s = p.s * a.h / 1000; g.save(); g.translate(p.x, p.y); g.rotate(a.rot); g.scale(s * a.flip, s); a.fn(g); g.restore();
  }
  Q = [];
}
// world position of a point given in an actor's design units
export const local = (x, z, h, ux, uy, y = 0) => proj(x + ux * h / 1000, y - uy * h / 1000, z);
