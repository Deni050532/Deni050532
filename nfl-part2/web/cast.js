// Original cartoon cast in the channel style: rounded-box heads, tiny bodies, plum ink, ringed eyes.
import { clamp, lerp, TAU, hash1, smooth, wob } from './core.js';
export const FACES = { on: false, list: [] };
const face_ = (g, x, y, rad) => { if (!FACES.on) return; const m = g.getTransform(), s = Math.hypot(m.a, m.b); FACES.list.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, rad * s]); };
import { INK } from './engine.js';
const LW = 13;
export const ink = (g, fill, lw = LW) => { g.lineJoin = 'round'; g.lineCap = 'round'; if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); };
export const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
export const ell = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), r, 0, TAU); };
export const pth = (g, pts, close = true) => { g.beginPath(); pts.forEach(p => p.length === 2 ? g.lineTo(...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.bezierCurveTo(...p)); if (close) g.closePath(); };
export const shade = (g, x, y, w, h, a = .16) => { g.save(); g.clip(); g.fillStyle = `rgba(30,10,50,${a})`; g.fillRect(x, y, w, h); g.restore(); };
export const blinkAt = (t, seed = 0) => { const p = 2.3 + hash1(seed, 3) * 1.7, u = (((t + hash1(seed, 4) * p) % p) + p) % p; return u < .13 ? Math.sin(Math.PI * u / .13) : 0; };
// pose track: [[time, {pose}], ...]; numbers/arrays ease between poses with a little anticipation and overshoot, words switch early in the move
export function pose(t, keys, d = .28) {
  let i = 0; while (i + 1 < keys.length && t >= keys[i + 1][0]) i++; const b = keys[i][1]; if (!i) return b; const a = pose(keys[i][0], keys.slice(0, i), d), live = pose(t, keys.slice(0, i), d), u = clamp((t - keys[i][0]) / (keys[i][2] || d)); if (u >= 1) return { ...live, ...b };
  const k = u < .18 ? -.1 * Math.sin(u / .18 * Math.PI) : (q => 1 + 2.3 * (q - 1) ** 3 + 1.3 * (q - 1) ** 2)((u - .18) / .82), mixv = (x, y) => typeof y === 'number' ? lerp(typeof x === 'number' ? x : 0, y, k) : Array.isArray(y) && Array.isArray(x) ? y.map((v, j) => lerp(x[j] ?? v, v, k)) : y && typeof y === 'object' && !Array.isArray(y) ? Object.fromEntries([...new Set([...Object.keys(x || {}), ...Object.keys(y)])].map(q => [q, y[q] === undefined ? (typeof x[q] === 'number' ? lerp(x[q], q === 'eye' ? 1 : 0, k) : u > .3 ? undefined : x[q]) : mixv(x?.[q] ?? (q === 'eye' ? 1 : undefined), y[q])])) : u > .3 ? y : x ?? y;
  return { ...live, ...Object.fromEntries(Object.keys(b).map(q => [q, mixv(a[q], b[q])])) };
}
export const pulseAt = (t, a, d) => t < a || t > a + d ? 0 : Math.sin(Math.PI * (t - a) / d);
// ---------- face ----------  f:{eye,look:[x,y],blink,brow(angry+ / worried-),browY,mouth,sweat}
export function eyes(g, f, x, y, gap, r, lid = '#e0a878') {
  const big = f.eye || 1, L0 = f.look || [0, 0], sc = f.dart ?? .1, tt = f.t || 0, n = Math.floor(tt * 1.7 + (f.seed || 0)), q = smooth(clamp((tt * 1.7 + (f.seed || 0) - n) * 9)), dj = k => sc * (lerp(hash1(n - 1, k), hash1(n, k), q) - .5) * 2, lx = clamp(L0[0] + dj(1), -1, 1), ly = clamp(L0[1] + dj(2) * .6, -1, 1), R = r * Math.min(big, 1.75), b = clamp(f.blink || 0);
  for (const d of [-1, 1]) {
    const ex = x + d * gap * (1 + (big - 1) * .28);
    ell(g, ex, y, R, R * 1.06); ink(g, '#fff', 9);
    g.save(); ell(g, ex, y, R, R * 1.06); g.clip();
    const pr = r * (big > 1.25 ? .26 : .42); circ(g, ex + lx * R * .5, y + ly * R * .5, pr); g.fillStyle = '#140c18'; g.fill();
    circ(g, ex + lx * R * .5 - pr * .35, y + ly * R * .5 - pr * .35, pr * .36); g.fillStyle = '#fff'; g.fill();
    const h = Math.max(b, f.squint || 0); if (h > .02) { g.fillStyle = lid; g.fillRect(ex - R * 1.2, y - R * 1.2, R * 2.4, R * 2.4 * h); g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(ex - R * 1.2, y - R * 1.2 + R * 2.4 * h); g.lineTo(ex + R * 1.2, y - R * 1.2 + R * 2.4 * h); g.stroke(); }
    g.restore();
    if (f.brow !== null) { const br = f.brow || 0, by = y - R * 1.28 - (f.browY || 0) * r; g.strokeStyle = f.browCol || INK; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex - d * r * .75, by + br * r * .55); g.lineTo(ex + d * r * .75, by - br * r * .55); g.stroke(); }
  }
}
export function mouth(g, kind, x, y, w, t = 0) {
  const T = () => { g.save(); g.clip(); g.fillStyle = '#e8657e'; ell(g, x, y + w * .62, w * .42, w * .3); g.fill(); g.restore(); };
  if (kind === 'flat') { g.beginPath(); g.moveTo(x - w * .4, y); g.lineTo(x + w * .4, y); ink(g, null, 10); }
  else if (kind === 'smile') { g.beginPath(); g.arc(x, y - w * .35, w * .6, .55, Math.PI - .55); ink(g, null, 11); }
  else if (kind === 'smirk') { g.beginPath(); g.moveTo(x - w * .4, y + 4); g.quadraticCurveTo(x + w * .1, y + w * .22, x + w * .5, y - w * .18); ink(g, null, 11); }
  else if (kind === 'frown') { g.beginPath(); g.arc(x, y + w * .5, w * .55, Math.PI + .6, -.6); ink(g, null, 11); }
  else if (kind === 'wob') { g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(x - w * .6 + i * w * .1, y + Math.sin(i * 1.6 + t * 22) * 9); ink(g, null, 10); }
  else if (kind === 'grin') { pth(g, [[x - w * .7, y - w * .2], [x, y + w * .02, x + w * .7, y - w * .2], [x + w * .5, y + w * .75, x, y + w * .7], [x - w * .5, y + w * .75, x - w * .7, y - w * .2]]); g.fillStyle = '#5e1326'; g.fill(); T(); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(x - w, y - w * .3, w * 2, w * .36); g.restore(); pth(g, [[x - w * .7, y - w * .2], [x, y + w * .02, x + w * .7, y - w * .2], [x + w * .5, y + w * .75, x, y + w * .7], [x - w * .5, y + w * .75, x - w * .7, y - w * .2]]); ink(g, null, 10); }
  else if (kind === 'o') { ell(g, x, y + w * .15, w * .32, w * .46); ink(g, '#5e1326', 10); }
  else if (kind === 'shout') { const j = Math.sin(t * 40) * w * .05; ell(g, x, y + w * .25, w * .6, w * .66 + j); g.fillStyle = '#5e1326'; g.fill(); T(); ell(g, x, y + w * .25, w * .6, w * .66 + j); ink(g, null, 11); }
  else if (kind === 'teeth') { rr(g, x - w * .6, y - w * .2, w * 1.2, w * .45, 16); ink(g, '#fff', 10); for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x - w * .6 + i * w * .24, y - w * .2); g.lineTo(x - w * .6 + i * w * .24, y + w * .25); ink(g, null, 6); } }
}
export function sweat(g, x, y, t, s = 1, w = 30) { for (let i = 0; i < 3; i++) { const k = (((t * 1.5 + i / 3) % 1) + 1) % 1, d = i % 2 ? 1 : -1; g.save(); g.globalAlpha *= 1 - k; g.translate(x + d * (w + k * 90) * s, y - Math.sin(k * 3) * 70 * s + i * 8); g.rotate(d * .6); pth(g, [[0, -26 * s], [22 * s, 10 * s, 0, 16 * s], [-22 * s, 10 * s, 0, -26 * s]]); ink(g, '#8fdcff', 6); g.restore(); } }
// cartoon hand: palm + three fingers + thumb. curl 0 = open, 1 = fist; ang = forearm direction, side = body side
export function hand(g, x, y, ang, curl, skin, side = 1, s = 1) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  const c = clamp(curl), len = lerp(72, 24, c);
  for (const [i, o] of [[-1, 0], [0, .06], [1, .12]]) { const cc = clamp(c * 1.25 - o), a = i * lerp(.42, .1, cc); g.save(); g.translate(22, i * 24); g.rotate(a); rr(g, -8, -15, len + 22, 30, 15); ink(g, skin, 9); if (cc > .55) { g.beginPath(); g.moveTo(len * .7, -13); g.lineTo(len * .7, 13); ink(g, null, 5); } g.restore(); }
  g.save(); g.translate(2, side * -26); g.rotate(side * lerp(-1.15, -.25, c)); rr(g, -8, -15, lerp(60, 46, c), 30, 15); ink(g, skin, 9); g.restore();
  circ(g, 0, 0, 40); g.fillStyle = skin; g.fill(); g.beginPath(); g.arc(0, 0, 40, Math.PI * .5, Math.PI * 1.5); ink(g, null, 9);
  g.restore();
}
// fingers wrapped over a held object, seen from the front: drawn after the object. k 0..1 closes them one by one
export function gripFingers(g, x, y, k, skin, s = 1, up = 1) { g.save(); g.translate(x, y); g.scale(s, s * up); for (let i = 0; i < 4; i++) { const q = clamp(k * 1.9 - i * .28), h = lerp(20, 112, q); rr(g, -76 + i * 38, 44 - h, 36, h, 17); ink(g, skin, 9); if (q > .7) { g.beginPath(); g.moveTo(-70 + i * 38, 44 - h * .55); g.lineTo(-46 + i * 38, 44 - h * .55); ink(g, null, 5); } } g.restore(); }
// two-bone limb with IK
export function limb(g, sx, sy, hx, hy, L1, L2, bend, w, col, tip, tipR, cuff, curl = .6, side = 1) {
  let dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 1; const m = L1 + L2 - 1; if (d > m) { hx = sx + dx / d * m; hy = sy + dy / d * m; dx = hx - sx; dy = hy - sy; d = m; }
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), b = Math.atan2(dy, dx) + bend * a, ex = sx + Math.cos(b) * L1, ey = sy + Math.sin(b) * L1;
  hand(g, hx, hy, Math.atan2(hy - ey, hx - ex), curl, tip, side, tipR / 44);
  const P = () => { g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx - (hx - ex) / L2 * tipR * .7, hy - (hy - ey) / L2 * tipR * .7); };
  g.lineJoin = 'round'; g.lineCap = 'round'; P(); g.strokeStyle = INK; g.lineWidth = w + 22; g.stroke(); P(); g.strokeStyle = col; g.lineWidth = w; g.stroke();
  if (cuff) { const cx = lerp(ex, hx, .45), cy = lerp(ey, hy, .45), n = Math.atan2(hy - ey, hx - ex); g.save(); g.translate(cx, cy); g.rotate(n); g.fillStyle = cuff; g.fillRect(-7, -w / 2, 14, w); g.restore(); }
}
// ---------- humanoid ----------
/* p:{skin,top,top2,pants,sock,shoe,glove,num,hat,face,hl,hr,lean,tilt,hy,walk,squash,t,prop...} feet at 0,0 height ~1000 */
export function human(g, p) {
  const t = p.t || 0, br = Math.sin(t * 2.6 + (p.seed || 0)) * 6, sq = p.squash || 0;
  g.save(); g.scale(1 + sq * .3, 1 - sq * .3);
  if (p.wings) p.wings(g);
  const wk = p.walk, rn = p.run, mv = rn !== undefined ? rn : wk, ph = mv === undefined ? 0 : mv * TAU, dir = p.dir || 1, idleS = Math.sin(t * 1.15 + (p.seed || 0) * 2) * 9;
  const cr = (p.crouch || 0) * 90 + (mv === undefined ? Math.max(0, -br) * .6 : 0), bob = mv === undefined ? cr : -Math.abs(Math.sin(ph)) * (rn !== undefined ? 46 : 24) + (rn !== undefined ? 22 : 8) + cr;
  const hipX = (p.hipX || 0) + (mv === undefined ? idleS : Math.sin(ph) * (rn !== undefined ? 0 : 16));
  for (const d of (rn !== undefined && Math.sin(ph) > 0 ? [1, -1] : [-1, 1])) {
    const a = ph + (d > 0 ? Math.PI : 0), ov = (d < 0 ? p.fl : p.fr) || [0, 0]; let fx = d * (74 + (p.stance || 0)), fy = 0, foot = 0;
    if (rn !== undefined) { fx = d * 26 + Math.cos(a) * 128 * dir; fy = -Math.max(0, Math.sin(a)) * 105; foot = Math.max(0, Math.sin(a)) * .8 * dir; }      // side-on run cycle
    else if (wk !== undefined) { fx = d * 70 + Math.cos(a) * 14; fy = -Math.max(0, Math.sin(a)) * 74; }
    fx += ov[0]; fy -= ov[1] || 0; if (p.air) fy = -p.air * 60 * (d > 0 ? 1 : .55);
    const hx = d * 62 + hipX, hy = -212 + bob, dx = fx - hx, dy = fy - 34 - hy, D = Math.max(20, Math.hypot(dx, dy)), Lg = 92, aa = Math.acos(clamp(D / (2 * Lg), 0, 1)), bs = rn !== undefined ? -dir : -d, th = Math.atan2(dy, dx) + bs * aa, kx = hx + Math.cos(th) * Lg, ky = hy + Math.sin(th) * Lg, ex = hx + dx / D * Math.min(D, 2 * Lg), ey = hy + dy / D * Math.min(D, 2 * Lg);
    const Pp = (x0, y0, x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); }; g.lineCap = 'butt'; g.lineJoin = 'round';
    Pp(hx, hy, kx, ky, ex, ey + 18); g.strokeStyle = INK; g.lineWidth = 104; g.stroke(); Pp(hx, hy, kx, ky, ex, ey + 18); g.strokeStyle = p.pants || '#fff'; g.lineWidth = 78; g.stroke();
    const sx = lerp(kx, ex, .22), sy = lerp(ky, ey, .22); g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey + 18); g.strokeStyle = p.sock || p.top; g.lineWidth = 78; g.stroke(); const na = Math.atan2(ey - ky, ex - kx) + Math.PI / 2; g.beginPath(); g.moveTo(sx - Math.cos(na) * 44, sy - Math.sin(na) * 44); g.lineTo(sx + Math.cos(na) * 44, sy + Math.sin(na) * 44); g.strokeStyle = INK; g.lineWidth = 9; g.stroke();
    const td = rn !== undefined ? dir : d; g.save(); g.translate(ex, fy); g.rotate(foot); pth(g, [[-52, 0], [-56, -48, -8, -48], [50 + td * 12, -48, 58 + td * 16, 0]]); ink(g, p.shoe || '#2a1530'); g.restore();
  }
  g.translate(hipX, bob); g.rotate((p.lean || 0) + (mv === undefined ? idleS * .0011 : rn !== undefined ? .13 * dir : Math.sin(ph) * .035)); const bs = br * .0016; g.scale(1 + bs, 1 - bs * .6);
  if (p.back) p.back(g);
  if (p.cape) { const w = Math.sin(t * 5) * 22; pth(g, [[-120, -520], [120, -520], [190 + w, -260, 175 + w, -90], [0, -50 + w, -175 + w, -90], [-190 + w, -260, -120, -520]]); ink(g, p.cape); }
  // torso
  const T = () => pth(g, p.robe ? [[-150, -545], [150, -545], [205, -60], [0, -20, -205, -60]] : [[-168, -530], [-160, -560, -130, -560], [130, -560], [160, -560, 168, -530], [140, -190], [136, -162, 108, -162], [-108, -162], [-136, -162, -140, -190]]);
  T(); g.fillStyle = p.top; g.fill(); shade(g, -220, -235, 440, 230); T(); shade(g, 95, -600, 160, 600, .1);
  g.save(); T(); g.clip();
  if (p.top2) { g.fillStyle = p.top2; g.fillRect(-200, -452, 400, 16); }
  if (p.deco) p.deco(g); g.restore();
  if (p.neck !== false) { pth(g, [[-62, -560], [0, -495], [62, -560]], false); ink(g, null, 8); }
  if (p.num) { g.font = '800 170px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = p.numOut || INK; g.lineWidth = 22; g.strokeText(p.num, 0, -335); g.fillStyle = p.numCol || '#fff'; g.fillText(p.num, 0, -335); }
  T(); ink(g);
  // arms
  const aw = p.armW || 72, idle = Math.sin(t * 2.6 + 1 + (p.seed || 0)) * 8;
  const pump = rn === undefined ? 0 : Math.sin(ph), sw2 = wk === undefined ? 0 : Math.sin(ph) * 46; const hl = p.hl || (rn !== undefined ? [-150 + pump * 110 * dir, -330 - pump * 90] : [-218, -262 + idle + sw2]), hr = p.hr || (rn !== undefined ? [150 - pump * 110 * dir, -330 + pump * 90] : [218, -262 - idle - sw2]), rest = p.glove || p.skin;
  const arm = (d, h) => limb(g, d * 142, -500 + br * .4, h[0], h[1], p.L1 || 165, p.L2 || 165, d * (h[2] ?? (h[1] < -520 ? 1 : -1)) , aw, p.sleeve || p.top, rest, 44, p.top2, d < 0 ? p.cl ?? .55 : p.cr ?? .55, d);
  if (!p.armsTop) { arm(-1, hl); arm(1, hr); }
  if (p.front) p.front(g);
  // head
  g.save(); g.translate(p.hx || 0, -575 + br * .7 + (p.hy || 0)); g.rotate((p.tilt || 0) + Math.sin(t * 1.7 + (p.seed || 0)) * .022 + (mv === undefined ? 0 : Math.sin(ph * (rn !== undefined ? 2 : 1) + .8) * .045)); g.scale(1 - sq * .12, 1 + sq * .1);
  head(g, p, t); g.restore();
  if (p.armsTop) { arm(-1, hl); arm(1, hr); if (p.over) p.over(g); }
  g.restore();
}
function headShape(g) { pth(g, [[-172, -330], [-172, -372, -130, -372], [130, -372], [172, -372, 172, -330], [168, -120], [160, 12, 0, 16], [-160, 12, -168, -120]]); }
function head(g, p, t) {
  const f = p.face || {}, H = p.hat, lk = f.look || [0, 0], yaw = clamp(p.yaw ?? lk[0] * .75, -1, 1), pit = clamp(p.pit ?? lk[1] * .6, -1, 1), mv = p.run ?? p.walk, lag = (p.squash || 0) * -46 + (mv === undefined ? Math.sin(t * 1.7 + (p.seed || 0) - .7) * 2.5 : Math.abs(Math.sin(mv * TAU + .9)) * -13);
  const feat = fn => { g.save(); g.translate(yaw * 30, pit * 16); g.transform(1 - Math.abs(yaw) * .05, 0, 0, 1, 0, 0); fn(); g.restore(); };
  if (HATS[H]?.back) HATS[H].back(g, p, t);
  if (!['helmet', 'pilot'].includes(H)) for (const d of [-1, 1]) { circ(g, d * 176 - yaw * 14, -170 - pit * 8, 34 * (1 - d * yaw * .18)); ink(g, p.skin, 11); }
  headShape(g); g.fillStyle = p.skin; g.fill();
  if (p.beard) { g.save(); g.clip(); g.fillStyle = p.beard; g.beginPath(); g.moveTo(-200, -150); g.quadraticCurveTo(0, -60, 200, -150); g.lineTo(200, 60); g.lineTo(-200, 60); g.fill(); g.restore(); headShape(g); }
  shade(g, 108, -400, 120, 440, .1); headShape(g); ink(g);
  if (p.beardLong) { pth(g, [[-165, -110], [-120, -70, 0, -80], [120, -70, 165, -110], [150, 90, 60, 100], [40, 190, 0, 200], [-40, 190, -60, 100], [-150, 90, -165, -110]]); ink(g, p.beardLong); }
  feat(() => {
  g.globalAlpha *= .5; g.fillStyle = '#ff8d8d'; for (const d of [-1, 1]) { ell(g, d * 118, -108, 30, 17); g.fill(); } g.globalAlpha *= 2;
  if (f.shades) { for (const d of [-1, 1]) { rr(g, d * 78 - 66, -240, 132, 86, 26); ink(g, '#15101f', 10); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(d * 78 - 40, -222, 44, 12); } g.beginPath(); g.moveTo(-14, -212); g.lineTo(14, -212); ink(g, null, 12); }
  else face_(g, 0, -150, 130), eyes(g, { ...f, t, seed: p.seed || 0, blink: f.eye > 1.3 ? 0 : Math.max(f.blink || 0, blinkAt(t, p.seed || 0)) }, 0, -195, 80, 58, p.skin);
  if (p.patch) { circ(g, 80, -195, 66); ink(g, '#1d1420'); g.beginPath(); g.moveTo(-170, -285); g.lineTo(172, -170); ink(g, null, 12); }
  g.beginPath(); g.arc(0, -138, 15, .2, 2.4); ink(g, null, 9);
  mouth(g, f.mouth || 'flat', 0, -72, 92, t);
  if (p.stache) { pth(g, [[0, -112], [70, -128, 128, -84], [70, -78, 0, -92], [-70, -78, -128, -84], [-70, -128, 0, -112]]); ink(g, p.stache, 9); }
  });
  g.save(); g.translate(yaw * (['helmet', 'pilot'].includes(H) ? 13 : 8), lag); if (HATS[H]?.front) HATS[H].front(g, p, t); g.restore();
  if (f.sweat) sweat(g, 0, H && H !== 'bald' ? -250 : -400, t, 1.2, H && H !== 'bald' ? 150 : 30);
}
export const HATS = {
  helmet: { front(g, p) {
    const P = () => pth(g, [[-140, 10], [-232, 14, -226, -110], [-236, -330], [-210, -470, 0, -474], [210, -470, 236, -330], [226, -110], [232, 14, 140, 10], [150, -130], [152, -300], [140, -318, 120, -318], [-120, -318], [-140, -318, -152, -300], [-150, -130]]);
    P(); g.fillStyle = p.helm; g.fill(); g.save(); g.clip(); g.fillStyle = p.stripe; g.fillRect(-26, -480, 52, 170); g.fillStyle = 'rgba(255,255,255,.4)'; ell(g, -120, -405, 62, 26, -.5); g.fill(); g.fillStyle = 'rgba(30,10,50,.16)'; g.fillRect(172, -480, 90, 500); g.restore(); P(); ink(g);
    for (const d of [-1, 1]) { circ(g, d * 190, -110, 17); ink(g, '#8b90a8', 7); }
    const m = p.mask || '#c5cad8'; for (const [c, w] of [[INK, 28], [m, 14]]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); g.moveTo(-152, -122); g.lineTo(152, -122); g.moveTo(-150, -118); g.lineTo(-92, -20); g.lineTo(92, -20); g.lineTo(150, -118); g.moveTo(0, -122); g.lineTo(0, -20); g.stroke(); }
  } },
  pilot: { front(g, p) {
    const P = () => pth(g, [[-150, -20], [-216, -20, -214, -120], [-222, -330], [-200, -462, 0, -466], [200, -462, 222, -330], [214, -120], [216, -20, 150, -20], [156, -270], [120, -310, 0, -310], [-120, -310, -156, -270]]);
    P(); ink(g, p.helm); rr(g, -110, -420, 220, 60, 28); ink(g, '#1c2b38', 9); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-84, -408, 70, 12);
  } },
  cowboy: { front(g, p) {
    pth(g, [[-150, -340], [-150, -540, -70, -545], [0, -500, 70, -545], [150, -540, 150, -340]]); ink(g, p.hatCol); rr(g, -152, -385, 304, 44, 8); ink(g, p.hatBand, 10);
    pth(g, [[-330, -400], [-240, -290, 0, -300], [240, -290, 330, -400], [330, -270, 0, -262], [-330, -270, -330, -400]]); ink(g, p.hatCol);
  } },
  viking: { front(g, p) {
    for (const d of [-1, 1]) { pth(g, [[d * 160, -330], [d * 290, -330, d * 300, -520], [d * 210, -440, d * 150, -430]]); ink(g, '#fff3d8'); }
    pth(g, [[-196, -268], [-196, -480, 0, -486], [196, -480, 196, -268]]); ink(g, p.helm); rr(g, -206, -312, 412, 52, 14); ink(g, p.stripe); rr(g, -24, -486, 48, 180, 10); ink(g, p.stripe, 9); for (const x of [-150, -80, 80, 150]) { circ(g, x, -286, 9); ink(g, '#fff', 5); }
  } },
  pirate: { back(g, p) { for (const d of [-1, 1]) { pth(g, [[d * 150, -300], [d * 240, -160, d * 190, 20], [d * 120, 0]]); ink(g, '#3a2320'); } }, front(g, p) {
    pth(g, [[-310, -300], [-260, -500, -80, -470], [0, -590, 80, -470], [260, -500, 310, -300], [150, -350, 0, -350], [-150, -350, -310, -300]]); ink(g, p.hatCol); pth(g, [[-310, -300], [-150, -350, 0, -350], [150, -350, 310, -300]], false); g.strokeStyle = p.hatBand; g.lineWidth = 12; g.stroke();
    circ(g, 0, -435, 32); ink(g, '#fff', 8); rr(g, -18, -412, 36, 24, 6); ink(g, '#fff', 7); g.fillStyle = INK; circ(g, -11, -438, 7); g.fill(); g.fillRect(4, -441, 16, 6);
  } },
  ref: { front(g) { pth(g, [[-182, -300], [-190, -440, 0, -446], [190, -440, 182, -300]]); ink(g, '#f4f4f8'); pth(g, [[-190, -300], [0, -345, 190, -300], [130, -235, 0, -250], [-130, -235, -190, -300]]); ink(g, '#17131f'); } },
  safari: { front(g) { pth(g, [[-170, -320], [-170, -480, 0, -486], [170, -480, 170, -320]]); ink(g, '#d9c08a'); rr(g, -174, -350, 348, 34, 6); ink(g, '#8a5f34', 9); ell(g, 0, -306, 265, 40); ink(g, '#e6d09c'); } },
  bolt: { back(g, p, t) { const j = Math.sin(t * 18) * 10; pth(g, [[-215, -210], [-260, -400 + j], [-165, -370], [-150, -560 - j], [-50, -430], [30, -640 + j], [80, -440], [185, -570 - j], [180, -380], [275, -420 + j], [215, -200]]); ink(g, '#ffc91f'); }, front(g, p) { pth(g, [[-174, -270], [-175, -372, -120, -372], [-60, -300], [-10, -385], [50, -298], [110, -380], [174, -350], [174, -270], [0, -315, -174, -270]]); ink(g, '#ffdc4a'); } },
  bald: { front(g, p, t) { for (const i of [-1, 0, 1]) { g.beginPath(); g.moveTo(i * 26, -372); g.quadraticCurveTo(i * 34, -420, i * 60 + Math.sin(t * 6 + i) * 10, -446); ink(g, null, 10); } } },
  fried: { back(g, p, t) { for (let i = 0; i < 9; i++) { const x = -150 + i * 37, a = (i - 4) * .13, j = Math.sin(t * 34 + i * 2) * 9; g.save(); g.translate(x, -400); g.rotate(a); pth(g, [[-24, 60], [-14 + j, -110 - 50 * hash1(i, 2), j * 1.5, -190 - 50 * hash1(i, 2)], [18 + j, -100, 24, 60]]); ink(g, '#2b2436', 10); g.restore(); } }, front(g, p, t) { pth(g, [[-176, -300], [-178, -395, 0, -398], [178, -395, 176, -300], [120, -340], [60, -300], [0, -342], [-60, -300], [-120, -342]]); ink(g, '#2b2436'); } },
  hard: { front(g, p) { pth(g, [[-186, -290], [-186, -470, 0, -476], [186, -470, 186, -290]]); ink(g, p.hatCol); rr(g, -30, -476, 60, 180, 14); ink(g, p.hatCol, 9); pth(g, [[-230, -290], [0, -330, 230, -290], [150, -250, 0, -262], [-150, -250, -230, -290]]); ink(g, p.hatCol); circ(g, 0, -380, 30); ink(g, '#fff6c8', 9); } },
  halo: { front(g, p, t) { pth(g, [[-178, -240], [-200, -420, 0, -424], [200, -420, 178, -240], [150, -330, 40, -335], [-90, -325, -178, -240]]); ink(g, p.hair || '#2b1a18'); const y = -500 + Math.sin(t * 3) * 10; g.save(); g.shadowColor = '#ffe27a'; g.shadowBlur = 50; ell(g, 0, y, 150, 38); g.strokeStyle = INK; g.lineWidth = 42; g.stroke(); g.strokeStyle = '#ffd94a'; g.lineWidth = 22; g.stroke(); g.restore(); } },
};
// ---------- cast presets ----------
export const CAST = {
  giant: { skin: '#f0c096', top: '#1546b5', top2: '#e23140', pants: '#eef1f8', sock: '#e23140', shoe: '#20264a', glove: '#fff', hat: 'helmet', helm: '#1a4fc9', stripe: '#e23140', mask: '#c9cedd', num: '1', numOut: '#e23140', armW: 84 },
  giant2: { skin: '#9a623e', top: '#1546b5', top2: '#e23140', pants: '#eef1f8', sock: '#e23140', shoe: '#20264a', glove: '#fff', hat: 'helmet', helm: '#1a4fc9', stripe: '#e23140', mask: '#c9cedd', num: '2', numOut: '#e23140', armW: 84 },
  cowboy: { skin: '#eab88c', top: '#1d2f5e', top2: '#c3cbd8', pants: '#aab4c6', sock: '#8b95a8', shoe: '#5b3b2a', hat: 'cowboy', hatCol: '#cfd6e2', hatBand: '#1d2f5e', stache: '#6b4126' },
  viking: { skin: '#f3c6a0', top: '#5a2d91', top2: '#ffc531', pants: '#8a5f3c', sock: '#6b4326', shoe: '#3a2320', hat: 'viking', helm: '#b9bfd0', stripe: '#ffc531', beardLong: '#e2903a', cape: '#3f1d6b' },
  pirate: { skin: '#c98b5e', top: '#c6202c', top2: '#4a3f3a', pants: '#4a3f3a', sock: '#efe6d6', shoe: '#2a1d1a', hat: 'pirate', hatCol: '#3b322f', hatBand: '#ff8a2a', beard: '#3a2320', patch: true },
  ref: { skin: '#f0c096', top: '#fff', pants: '#17131f', sock: '#17131f', shoe: '#17131f', hat: 'ref', neck: false, deco: g => { g.fillStyle = '#17131f'; for (let i = -4; i < 5; i += 2) g.fillRect(i * 38 - 19, -600, 38, 500); } },
  safari: { skin: '#e2ab7c', top: '#c8a86a', top2: '#8a5f34', pants: '#c8a86a', sock: '#8a5f34', shoe: '#5b3b2a', hat: 'safari', stache: '#b9b0a4' },
  miner: { skin: '#eab88c', top: '#b3282d', top2: '#d8b25a', pants: '#d8b25a', sock: '#b3282d', shoe: '#5b3b2a', hat: 'safari', beard: '#8a5a34' },
  steel: { skin: '#9a623e', top: '#241f2b', top2: '#ffc531', pants: '#ffc531', sock: '#241f2b', shoe: '#17131f', hat: 'hard', hatCol: '#ffc531' },
  pilot: { skin: '#eab88c', top: '#14613f', top2: '#fff', pants: '#14613f', hat: 'pilot', helm: '#1a7a50' },
  charger: { skin: '#ffd75a', top: '#3fa3ea', top2: '#ffd23f', pants: '#fff', sock: '#ffd23f', shoe: '#1d4f94', glove: '#ffe27a', hat: 'bolt', deco: g => { g.beginPath(); [[30, -430], [-60, -300], [-5, -300], [-40, -185], [70, -335], [10, -335], [60, -430]].forEach(q => g.lineTo(...q)); g.closePath(); ink(g, '#ffd23f', 9); } },
  saint: { skin: '#a86b42', top: '#241f2b', top2: '#d9b25f', sleeve: '#241f2b', pants: '#241f2b', shoe: '#d9b25f', hat: 'halo', robe: true, deco: g => { g.fillStyle = '#d9b25f'; g.fillRect(-30, -560, 60, 560); g.fillRect(-240, -110, 480, 24); } },
};
export function wingsFn(t, col = '#fff8e2', edge = '#e6c16a') { return g => { const fl = Math.sin(t * 5) * .16; for (const d of [-1, 1]) { g.save(); g.translate(d * 110, -440); g.scale(d, 1); g.rotate(-.25 + fl); for (let i = 3; i >= 0; i--) { g.save(); g.rotate(-.2 + i * .3); rr(g, 0, -44, 400 - i * 58, 88, 44); ink(g, i % 2 ? edge : col); g.restore(); } g.restore(); } }; }
// ---------- lions & bears ----------  side body, front-facing head; faces +x
export function beast(g, o) {
  const t = o.t || 0, lion = o.kind === 'lion', fur = lion ? '#3f8fd6' : '#1e2c4f', dk = lion ? '#1c5fa8' : '#121b36', lt = lion ? '#cfdcea' : '#e8712b', run = o.run, roar = o.roar || 0;
  const ph = run === undefined ? 0 : run * TAU, bob = run === undefined ? Math.sin(t * 2.8 + (o.seed || 0)) * 6 : Math.sin(ph * 2) * 22;
  const st = o.stand || 0, cr = o.crouch || 0; g.save(); g.translate(0, bob * .4 + cr * 40); g.scale(1 + cr * .06, 1 - cr * .1); if (run !== undefined) { g.translate(0, -200); g.rotate(Math.sin(ph + .6) * .07); g.scale(1 + Math.cos(ph * 2) * .035, 1 - Math.cos(ph * 2) * .03); g.translate(0, 200); } else { const b = Math.sin(t * 2.8 + (o.seed || 0)) * .008; g.scale(1 + b, 1 - b); } if (st) { g.translate(-200, -40); g.rotate(-st * .95); g.translate(200, 40); }
  const leg = (x, p, c) => { const front = x > 0, a = run === undefined ? (front ? -st * (.9 + .55 * Math.sin(t * 13 + p)) : st * .95) : Math.sin(ph + p) * .8; g.save(); g.translate(x, -230); g.rotate(a); rr(g, -46, -30, 92, 252 - bob * .4 - (run === undefined ? 0 : Math.max(0, Math.cos(ph + p)) * 40), 40); ink(g, c); ell(g, 10, 196 - bob * .4 - (run === undefined ? 0 : Math.max(0, Math.cos(ph + p)) * 40), 58, 32); ink(g, c); g.restore(); };
  leg(-205, 2.2, dk); leg(175, 5.2, dk);
  // tail
  const tw = Math.sin(t * 6 + (o.seed || 0)) * 40; if (lion) { g.beginPath(); g.moveTo(-290, -380); g.quadraticCurveTo(-420, -420 + tw, -430, -600 + tw); g.strokeStyle = INK; g.lineWidth = 46; g.stroke(); g.strokeStyle = fur; g.lineWidth = 24; g.stroke(); circ(g, -430, -620 + tw, 46); ink(g, dk); } else { circ(g, -310, -440, 46); ink(g, fur); }
  const B = () => pth(g, [[-310, -330], [-330, -560, -120, -540], [120, -520, 280, -560], [370, -380, 260, -220], [0, -160, -230, -205], [-300, -230, -310, -330]]);
  B(); g.fillStyle = fur; g.fill(); shade(g, -400, -275, 800, 160, .2); B(); ink(g); if (!lion) { g.save(); B(); g.clip(); g.fillStyle = lt; g.fillRect(-60, -600, 26, 500); g.fillRect(-10, -600, 26, 500); g.restore(); B(); ink(g); }
  leg(-150, 0, fur); leg(230, 3, fur);
  // head
  g.save(); g.translate(250 + roar * 30, -640 + bob * .6 - roar * 25); g.rotate(st * .95 + (o.tilt || 0) - roar * .12 + Math.sin(t * 2 + (o.seed || 0)) * .03); const hs = 1 + roar * .1; g.scale(hs, hs);
  if (lion) { const n = 14; g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 262 + Math.sin(t * 7 + i * 2) * 8; g.moveTo(Math.cos(a) * r * .74 + 78, Math.sin(a) * r * .74); g.arc(Math.cos(a) * r * .74, Math.sin(a) * r * .74, 78, 0, TAU); } g.strokeStyle = INK; g.lineWidth = 26; g.stroke(); g.fillStyle = dk; g.fill(); circ(g, 0, 0, 210); g.fill(); }
  for (const d of [-1, 1]) { circ(g, d * 135, -150, lion ? 48 : 62); ink(g, fur); circ(g, d * 135, -150, 26); g.fillStyle = lt; g.fill(); }
  ell(g, 0, 0, 192, 178); g.fillStyle = fur; g.fill(); shade(g, 100, -200, 200, 400, .14); ell(g, 0, 0, 192, 178); ink(g);
  const my = 68; if (roar > .05) { const h = 40 + 95 * roar; const M = () => rr(g, -95, my - 18, 190, h + 34, 60); M(); g.fillStyle = '#5e1326'; g.fill(); g.save(); g.clip(); g.fillStyle = '#e8657e'; ell(g, 0, my + h, 62, 34); g.fill(); g.restore(); M(); ink(g); for (const d of [-1, 1]) { pth(g, [[d * 74, my - 6], [d * 56, my + 46], [d * 36, my - 6]]); ink(g, '#fff', 7); } }
  const yw = (o.look || [.4, 0])[0] * 26; g.save(); g.translate(yw, (o.look || [0, 0])[1] * 12); ell(g, 0, my - 20, 98, 56); ink(g, lt, 10); pth(g, [[-34, my - 58], [0, my - 70, 34, my - 58], [20, my - 22, 0, my - 20], [-20, my - 22, -34, my - 58]]); ink(g, '#1b1020', 8); if (roar <= .05) mouth(g, o.mouth || 'smile', 0, my + 22, 74, t);
  eyes(g, { eye: o.eye || 1, look: o.look || [.4, 0], brow: o.brow ?? .8, t, seed: o.seed || 0, blink: Math.max(roar > .5 ? .35 : 0, blinkAt(t, o.seed || 0)) }, 0, -62, 74, 50, fur); g.restore();
  g.restore(); g.restore();
}
// ---------- dolphin ----------
export function dolphin(g, o) {
  const t = o.t || 0, c = '#19b5b5', d = '#0f8b93', b = Math.sin(t * 3) * 8, fl = o.flap ?? 0;
  g.save(); g.scale(1 + (o.squash || 0) * .35, 1 - (o.squash || 0) * .35); g.rotate(o.lean || 0); g.transform(1, 0, (o.bend || 0) + Math.sin(t * 2.4) * .02, 1, 0, 0);
  for (const s of [-1, 1]) { pth(g, [[0, -60], [s * 90, -90, s * 190, -20], [s * 150, 10, s * 60, 0], [0, 0]]); ink(g, d); }
  pth(g, [[-90, -470], [-230, -560, -250, -420], [-190, -400, -120, -330]]); ink(g, d);
  const B = () => pth(g, [[-70, -40], [-190, -260, -190, -560], [-190, -930, 10, -930], [200, -930, 190, -560], [190, -260, 70, -40], [0, -10, -70, -40]]);
  B(); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.fillStyle = '#e9fbf6'; ell(g, 40, -280, 130, 330); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; ell(g, -90, -800, 30, 70, .3); g.fill(); g.fillStyle = '#ff8a2a'; g.fillRect(-220, -470, 440, 0); g.restore(); B(); ink(g);
  for (const s of [-1, 1]) { g.save(); g.translate(s * 165, -440 + b); g.rotate(s * (-.5 - fl * 1.6 + Math.sin(t * 9) * .12 * (1 + fl))); pth(g, [[0, -40], [s * 150, -20, s * 190, 90], [s * 80, 70, 0, 40]]); ink(g, d); g.restore(); }
  // snout
  const f = o.face || {}; const open = f.open || 0; if (open) { ell(g, 20, -565, 96, 40 + 46 * open); ink(g, '#5e1326'); g.fillStyle = '#e8657e'; ell(g, 20, -540 + open * 20, 52, 20); g.fill(); }
  pth(g, [[-110, -640], [20, -720, 160, -640], [220, -590, 150, -575], [20, -550, -100, -580], [-150, -600, -110, -640]]); ink(g, '#5fd6cf'); 
  face_(g, 0, -720, 130); eyes(g, { ...f, t, seed: 5, blink: Math.max(f.blink || 0, f.eye > 1.3 ? 0 : blinkAt(t, 5)) }, 10 + (f.look || [0])[0] * 22, -755, 84, 60, c); if (f.sweat) sweat(g, 0, -940, t, 1.3);
  g.restore();
}
// ---------- eagle ----------  faces +x when gliding, front head
export function eagle(g, o) {
  const t = o.t || 0, w = Math.sin(t * (o.rate || 11) + (o.seed || 0)), c = o.col || '#0f6a57', d = o.dk || '#0a4a40', hd = o.head || '#f8f9fd';
  const wing = (s, dk) => { g.save(); g.translate(s * 110, -500); g.scale(s, 1); g.rotate(o.dive ? -1.05 * o.dive + w * .06 : o.perch ? 1.15 + w * .05 : -w * .6); for (let i = 3; i >= 0; i--) { g.save(); g.rotate(i * .24 - .1); rr(g, -20, -52, 520 - i * 70, 100, 48); ink(g, i === 0 ? c : i % 2 ? d : c); g.restore(); } rr(g, -30, -75, 260, 120, 55); ink(g, dk ? d : c); g.restore(); };
  g.save(); g.translate(0, w * -22); wing(-1); wing(1);
  pth(g, [[-60, -260], [-110, -120], [-40, -150], [0, -90], [40, -150], [110, -120], [60, -260]]); ink(g, '#f4f6fa');
  const B = () => ell(g, 0, -420, 150, 210); B(); g.fillStyle = c; g.fill(); shade(g, -200, -330, 400, 200, .2); B(); ink(g);
  for (const s of [-1, 1]) { g.save(); g.translate(s * 62, -240); for (const k of [-1, 0, 1]) { g.save(); g.rotate(k * .5); rr(g, -13, 0, 26, 78, 13); ink(g, '#ffc531', 8); g.restore(); } g.restore(); }
  if (o.carry) o.carry(g);
  g.save(); g.translate(0, -640); g.rotate((o.tilt || 0)); pth(g, [[-150, 60], [-185, -210, 0, -220], [185, -210, 150, 60], [110, 40], [80, 95], [36, 55], [0, 105], [-36, 55], [-80, 95], [-110, 40]]); ink(g, hd);
  eyes(g, { eye: o.eye || 1, look: o.look || [0, .2], t, seed: o.seed || 0, brow: o.brow ?? .9, blink: blinkAt(t, o.seed || 0) }, (o.look || [0])[0] * 18, -90, 66, 48, hd);
  if (o.scream) { pth(g, [[-46, -36], [0, 70, 46, -36]]); ink(g, '#5e1326', 9); pth(g, [[-30, 14], [0, 74, 30, 14]]); ink(g, '#ffb21f', 8); }
  pth(g, [[-60, -44], [0, -90, 60, -44], [30, -10, 6, 42], [-20, -10, -60, -44]]); ink(g, '#ffc531'); g.restore(); g.restore();
}
// ---------- jets ----------  side view, nose to -x, length ~1000, centre 0,0
export function jetSide(g, o) {
  const t = o.t || 0, G = '#17734b', D = '#0e4a31', L = '#2fa06c', cr = o.crumple || 0;
  if (o.trail) { for (const [y0, w0, a0] of [[-300, 9, .7], [245, 11, .75], [-20, 34, .3], [30, 26, .3]]) { const L = 1700 * o.trail, gr = g.createLinearGradient(300, 0, 300 + L, 0); gr.addColorStop(0, `rgba(255,255,255,${a0})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); const N = 14; for (let i = 0; i <= N; i++) g.lineTo(300 + L * i / N, y0 + Math.sin(i * .9 - t * 26) * i * 1.6 - w0 * (.4 + i / N)); for (let i = N; i >= 0; i--) g.lineTo(300 + L * i / N, y0 + Math.sin(i * .9 - t * 26) * i * 1.6 + w0 * (.4 + i / N)); g.fill(); } for (let i = 0; i < 6; i++) { const k = (((t * 5 + i / 6) % 1) + 1) % 1; g.save(); g.globalAlpha *= (1 - k) * .55; circ(g, 640 + k * 620, (hash1(i, 3) - .5) * 90 * (1 + k), 36 + k * 90); g.fillStyle = '#e9e4f2'; g.fill(); g.restore(); } }
  g.save(); g.scale(1 - cr * .12, 1 + cr * .1);
  if (o.burn !== 0) { const b = (o.burn ?? 1) * (1 + .25 * Math.sin(t * 60)); pth(g, [[470, -52], [560 + 190 * b, 0], [470, 52]]); ink(g, '#ff7a1f'); pth(g, [[470, -28], [510 + 110 * b, 0], [470, 28]]); g.fillStyle = '#fff2a8'; g.fill(); }
  pth(g, [[300, -80], [420, -330], [500, -330], [470, -70]]); ink(g, G); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(380, -290, 160, 34); g.restore();
  const hd = () => { if (!o.pilot) return; g.save(); g.translate(-160, -78); g.scale(.62, .62); if (o.pilotUp) g.translate(0, -o.pilotUp); 
    g.save(); g.translate(0, 575); human(g, { ...CAST.pilot, t, ...o.pilot }); g.restore(); g.restore(); };
  // canopy back glass
  const Cn = () => pth(g, [[-330, -70], [-300, -400, -150, -404], [40, -400, 110, -80]]);
  if (!o.noGlass) { Cn(); g.fillStyle = '#cfeaff'; g.fill(); }
  g.save(); if (!o.pilotUp) { g.beginPath(); g.rect(-460, -900, 900, 840); g.clip(); } hd(); g.restore();
  if (!o.noGlass) { Cn(); ink(g, null); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 14; g.beginPath(); g.moveTo(-285, -190); g.quadraticCurveTo(-268, -310, -210, -350); g.stroke(); }
  const F = () => pth(g, [[-640, 12], [-480, -66, -330, -84], [120, -96, 480, -76], [500, 0, 480, 76], [100, 110, -330, 78], [-520, 60, -640, 12]]);
  F(); g.fillStyle = G; g.fill(); shade(g, -700, 22, 1300, 120, .25); g.save(); F(); g.clip(); g.fillStyle = '#fff'; g.fillRect(-700, -18, 1240, 22); g.fillStyle = D; g.fillRect(-700, -60, 150, 160); g.restore(); F(); ink(g);
  rr(g, 455, -66, 46, 132, 14); ink(g, '#596080'); rr(g, -120, 20, 150, 66, 26); ink(g, D, 10);
  // wing toward camera
  pth(g, [[-70, 14], [250, 14], [330, 230], [210, 250]]); ink(g, L); pth(g, [[190, 200], [325, 214], [330, 230], [210, 250]]); ink(g, '#fff', 8);
  // painted grin
  if (o.shark !== false) { pth(g, [[-560, 26], [-480, 60, -370, 24], [-450, 92, -560, 26]]); ink(g, '#fff', 8); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-530 + i * 36, 34); g.lineTo(-516 + i * 34, 58); ink(g, null, 5); } }
  g.restore();
}
export function jetFront(g, o) { // head-on
  const t = o.t || 0, G = '#17734b', D = '#0e4a31'; g.save(); g.rotate(o.bank || 0);
  for (const d of [-1, 1]) { pth(g, [[d * 60, 10], [d * 520, 70], [d * 520, 96], [d * 60, 90]]); ink(g, G); rr(g, d * 340 - 30, 70, 60, 90, 28); ink(g, '#f0f3f8', 10); pth(g, [[d * 70, -40], [d * 150, -270], [d * 178, -270], [d * 130, -10]]); ink(g, G); rr(g, d * 118 - 48, -10, 96, 100, 24); ink(g, '#0b1d1a'); }
  ell(g, 0, 20, 128, 118); g.fillStyle = G; g.fill(); shade(g, -200, 50, 400, 120, .25); ell(g, 0, 20, 128, 118); ink(g); circ(g, 0, 40, 46); ink(g, D);
  const Cn = () => pth(g, [[-112, -50], [-120, -270, 0, -276], [120, -270, 112, -50], [0, -84, -112, -50]]); Cn(); g.fillStyle = '#cfeaff'; g.fill();
  g.save(); g.translate(0, -70); g.scale(.4, .4); g.beginPath(); g.rect(-400, -700, 800, 740); g.clip(); g.translate(0, 575); human(g, { ...CAST.pilot, t, face: o.face || { shades: true, mouth: 'smirk' }, ...o.pilot }); g.restore();
  Cn(); g.fillStyle = 'rgba(150,215,255,.2)'; g.fill(); ink(g); g.restore();
}
// ---------- ships ----------  bow to +x, 1000 units long, keel at 0
export function ship(g, o) {
  const t = o.t || 0, vk = o.kind === 'viking', rock = Math.sin(t * 2.2 + (vk ? 0 : 2)) * .035; g.save(); g.rotate(rock);
  const wood = vk ? '#9a6234' : '#6e3b26', dk = vk ? '#74461f' : '#4c2618', bl = Math.sin(t * 3) * 14;
  // mast + sail
  rr(g, -36, -1180, 34, 960, 12); ink(g, dk);
  const S = () => vk ? pth(g, [[-300, -1090], [-20, -1110, 260, -1090], [330 + bl, -860, 240, -600], [-20, -640, -280, -600], [-340 + bl, -860, -300, -1090]]) : pth(g, [[-280, -1100], [240, -1100], [300 + bl, -860, 270, -590], [-10, -650, -300, -590], [-220 + bl, -860, -280, -1100]]);
  S(); g.fillStyle = vk ? '#5a2d91' : '#c6202c'; g.fill(); g.save(); g.clip(); if (vk) { g.fillStyle = '#ffc531'; for (let i = -3; i < 4; i += 2) g.fillRect(i * 90 - 24, -1200, 46, 700); } else { circ(g, -10, -880, 92); ink(g, '#fff'); rr(g, -62, -826, 104, 62, 14); ink(g, '#fff'); g.fillStyle = INK; circ(g, -44, -886, 23); g.fill(); g.fillRect(4, -894, 52, 14); for (const x of [-30, -8, 14]) { g.beginPath(); g.moveTo(x, -800); g.lineTo(x, -766); ink(g, null, 7); } } g.restore(); S(); ink(g);
  pth(g, [[-20, -1180], [-20, -1270], [-150 + bl, -1250], [-110, -1215 + bl * .5], [-150 + bl, -1180]]); ink(g, vk ? '#ffc531' : '#241a20');
  if (o.crew) o.crew(g);
  if (vk) { // dragon prow
    pth(g, [[420, -250], [560, -330, 520, -560], [500, -690, 610, -700], [740, -700, 730, -630], [650, -600], [610, -560, 625, -480], [650, -250, 470, -120]]); ink(g, wood); circ(g, 606, -650, 20); ink(g, '#fff', 8); circ(g, 612, -648, 8); g.fillStyle = INK; g.fill(); pth(g, [[530, -690], [500, -780], [585, -705]]); ink(g, '#ffc531'); pth(g, [[-430, -250], [-560, -330, -540, -520], [-480, -560, -470, -480], [-450, -350, -380, -280]]); ink(g, wood);
  } else { rr(g, -520, -430, 220, 230, 14); ink(g, dk); rr(g, -480, -380, 60, 60, 8); ink(g, '#ffd880', 9); rr(g, -395, -380, 60, 60, 8); ink(g, '#ffd880', 9); g.save(); g.translate(440, -290); g.rotate(-.35); rr(g, 0, -16, 300, 32, 12); ink(g, dk); g.restore(); }
  const Hl = () => pth(g, [[-520, -300], [-20, -230, 520, -310], [480, -90, 330, -34], [0, 0, -350, -34], [-490, -100, -520, -300]]); Hl(); g.fillStyle = wood; g.fill(); g.save(); g.clip(); g.fillStyle = dk; g.fillRect(-600, -205, 1200, 12); g.fillRect(-600, -120, 1200, 12); g.fillStyle = 'rgba(30,10,50,.2)'; g.fillRect(-600, -80, 1200, 100); g.restore(); Hl(); ink(g);
  if (vk) for (let i = 0; i < 6; i++) { circ(g, -370 + i * 150, -210, 62); ink(g, i % 2 ? '#ffc531' : '#5a2d91'); circ(g, -370 + i * 150, -210, 18); ink(g, '#dfe4f2', 8); }
  else for (let i = 0; i < 4; i++) { rr(g, -310 + i * 180, -190, 74, 66, 10); ink(g, '#241a20'); rr(g, -290 + i * 180, -178, 90, 42, 18); ink(g, '#4a4f66', 9); }
  g.restore();
  for (const x of [-300, 0, 300]) { g.save(); g.translate(x, -8); g.rotate((o.roll || 0)); circ(g, 0, 0, 74); ink(g, '#8a5f3c'); for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-64, 0); g.lineTo(64, 0); ink(g, null, 9); } circ(g, 0, 0, 18); ink(g, '#ffd23f', 8); g.restore(); }
}
export function mapProp(g, x, y, r = 0, s = 1, kind = 0) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); pth(g, [[-150, -100], [-60, -84, 0, -100], [60, -116, 150, -100], [150, 100], [60, 84, 0, 100], [-60, 116, -150, 100]]); ink(g, kind ? '#bfe3ee' : '#f3dfae', 10); if (kind) { g.save(); pth(g, [[-110, -50], [-40, -80, 0, -40], [-20, 20, -90, 20]]); ink(g, '#8fcf7a', 7); pth(g, [[30, -10], [110, -50, 115, 40], [60, 80, 20, 50]]); ink(g, '#8fcf7a', 7); g.restore(); } g.rotate(Math.PI); g.setLineDash([16, 14]); g.beginPath(); g.moveTo(-105, 50); g.quadraticCurveTo(-30, -60, 40, 20); g.lineTo(90, -40); g.strokeStyle = '#c6202c'; g.lineWidth = 9; g.stroke(); g.setLineDash([]); g.font = '800 54px OS'; g.fillStyle = '#c6202c'; g.textAlign = 'center'; g.fillText('X', 95, -30); g.font = '800 30px OS'; g.fillStyle = INK; g.fillText('MAP', -90, -48); g.restore(); }
export function trophy(g, x, y, s = 1, r = 0) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); pth(g, [[-26, 10], [26, 10], [70, 150], [-70, 150]]); ink(g, '#ffc531'); rr(g, -92, 142, 184, 50, 10); ink(g, '#8a4b1f'); for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 96, -80, 46, 0, TAU); g.strokeStyle = INK; g.lineWidth = 38; g.stroke(); g.strokeStyle = '#ffc531'; g.lineWidth = 16; g.stroke(); } pth(g, [[-110, -170], [110, -170], [110, 10, 0, 24], [-110, 10, -110, -170]]); ink(g, '#ffd94a'); g.fillStyle = 'rgba(255,255,255,.7)'; ell(g, -62, -100, 14, 46, .1); g.fill(); g.font = '800 92px OS'; g.fillStyle = '#b06a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', 12, -86); g.restore(); }
export function flag(g, c1, c2, t, seed) { rr(g, -10, -1000, 20, 1000, 8); ink(g, '#dfe4f2', 9); circ(g, 0, -1010, 24); ink(g, '#ffd23f', 8); const w = (k) => Math.sin(t * 7 - k * 3 + seed) * 34 * k; const P = () => { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(10 + i * 62, -970 + w(i / 8)); for (let i = 8; i >= 0; i--) g.lineTo(10 + i * 62, -600 + w(i / 8)); g.closePath(); }; P(); g.fillStyle = c1; g.fill(); g.save(); g.clip(); g.fillStyle = c2; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(10 + i * 62, -850 + w(i / 8)); for (let i = 8; i >= 0; i--) g.lineTo(10 + i * 62, -720 + w(i / 8)); g.fill(); g.restore(); P(); ink(g, null, 12); }
// ---------- V3 props ----------
export function jetBack(g, o) { // seen from behind: exhausts, tail fins, the pilot's helmet above the canopy
  const t = o.t || 0, G = '#17734b', D = '#0e4a31'; g.save(); g.rotate(o.bank || 0);
  for (const d of [-1, 1]) { pth(g, [[d * 90, 0], [d * 540, 60], [d * 540, 92], [d * 90, 84]]); ink(g, '#2fa06c'); pth(g, [[d * 480, 50], [d * 540, 60], [d * 540, 92], [d * 480, 88]]); ink(g, '#fff', 8); }
  const Cn = () => pth(g, [[-112, -40], [-116, -262, 0, -270], [116, -262, 112, -40]]); Cn(); g.fillStyle = '#cfeaff'; g.fill(); circ(g, (o.hx || 0), -140, 84); ink(g, D); rr(g, -16 + (o.hx || 0), -222, 32, 150, 12); g.fillStyle = '#fff'; g.fill(); Cn(); g.fillStyle = 'rgba(150,215,255,.25)'; g.fill(); ink(g);
  ell(g, 0, 30, 158, 112); ink(g, G);
  for (const d of [-1, 1]) { pth(g, [[d * 84, -30], [d * 150, -300], [d * 186, -300], [d * 164, 0]]); ink(g, G); pth(g, [[d * 138, -250], [d * 150, -300], [d * 186, -300], [d * 182, -250]]); ink(g, '#fff', 8); circ(g, d * 66, 36, 62); ink(g, '#596080'); const b = 40 + 7 * Math.sin(t * 60 + d); circ(g, d * 66, 36, b + 8); g.fillStyle = '#ff7a1f'; g.fill(); circ(g, d * 66, 36, b * .66); g.fillStyle = '#fff2a8'; g.fill(); }
  g.restore();
}
export function cup(g, x, y, s, t, shk, seed = 0) { // paper cup of water that jumps and spills with every footstep
  const h = shk * (.6 + .4 * hash1(seed, 3)); g.save(); g.translate(x + Math.sin(t * 61 + seed) * 10 * h, y - Math.abs(Math.sin(t * 23 + seed)) * 90 * h); g.rotate(Math.sin(t * 47 + seed * 2) * .1 * h); g.scale(s, s);
  for (let i = 0; i < 5; i++) { const k = (t * 2.6 + i / 5 + seed * .3) % 1; if (h < .15) break; g.save(); g.globalAlpha = clamp((1 - k) * 2) * clamp(h * 2); circ(g, (hash1(i, seed) - .5) * 260 * k, -330 - Math.sin(k * Math.PI) * 230 * h, 17); ink(g, '#7fd0ff', 7); g.restore(); }
  pth(g, [[-100, -320], [100, -320], [74, 0], [-74, 0]]); ink(g, '#fff', 13); pth(g, [[-94, -240], [94, -240], [83, -110], [-83, -110]]); g.fillStyle = '#1546b5'; g.fill(); ell(g, 0, -320, 100, 26); ink(g, '#7fd0ff', 11); for (let i = 1; i < 3; i++) { ell(g, 0, -320, 100 * ((i / 3 + t * 2) % 1), 26 * ((i / 3 + t * 2) % 1)); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 5; g.stroke(); } g.restore();
}
export function book(g, x, y, r, s, open, t) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); // rulebook, cover to the camera
  for (const d of [-1, 1]) { g.save(); g.transform(1, d * .1, 0, 1, 0, 0); g.scale(lerp(.12, 1, open), 1); rr(g, d > 0 ? 0 : -190, -130, 190, 260, 12); ink(g, '#d8232f', 13); g.restore(); } rr(g, -13, -134, 26, 268, 8); ink(g, '#8f1520', 9);
  g.font = '800 44px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; if (open > .6) { g.fillText('RULE', -98, -20, 150); g.fillText('BOOK', 98, -20, 150); g.font = '800 26px OS'; g.fillText('2,000 PAGES', -98, 50, 150); } g.restore(); }
export function gate(g, t, u) { // stadium entrance; u = seconds since the ship came through (<0: intact)
  for (const d of [-1, 1]) { rr(g, d * 470 - 80, -900, 160, 900, 10); ink(g, '#b9a7c9'); } rr(g, -580, -1080, 1160, 210, 16); ink(g, '#241f4f'); g.font = '800 110px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23f'; g.fillText('ENTRANCE', 0, -970);
  for (let i = 0; i < 8; i++) { const x = -340 + i * 97, f = u < 0 ? 0 : u; if (f > 1.3) continue; g.save(); g.translate(x + f * (900 + 900 * hash1(i, 1)), -430 - f * (900 * hash1(i, 2) + 200) + 1500 * f * f); g.rotate(f * 9 * (hash1(i, 3) - .3)); rr(g, -46, -420, 92, 840, 8); ink(g, i % 2 ? '#a86c3c' : '#8a542c'); g.restore(); } }
export function outTag(g, x, y, s = 1) { g.save(); g.translate(x, y); g.rotate(-.18); g.scale(s, s); rr(g, -92, -42, 184, 84, 16); ink(g, '#d8232f', 10); g.font = '800 62px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('OUT', 0, 4); g.restore(); }
HATS.bag = { front(g, p, t) { const f = p.face || {}; pth(g, [[-196, 30], [-204, -400], [-150, -372], [-100, -404], [-50, -374], [0, -404], [50, -374], [100, -404], [150, -372], [204, -400], [196, 30]]); ink(g, '#c99a63'); g.beginPath(); g.moveTo(-150, -340); g.lineTo(-140, -20); g.moveTo(150, -340); g.lineTo(138, -20); g.strokeStyle = 'rgba(80,45,20,.35)'; g.lineWidth = 8; g.stroke(); for (const d of [-1, 1]) { ell(g, d * 76, -178, 66, 62); ink(g, '#3b2412', 10); } eyes(g, { ...f, t, seed: p.seed || 0 }, 0, -178, 76, 50, p.skin); pth(g, [[-46, -62], [0, -92, 46, -62]]); ink(g, null, 11); circ(g, 128, -90 + ((t * 1.1) % 1) * 110, 14); ink(g, '#8fdcff', 7); } };

// ---------- V4 props ----------
export function buffalo(g, o) { // original bison: shaggy hump, tiny angry eyes, side body with the head turned to the lens
  const t = o.t || 0, ph = (o.run || 0) * TAU, fur = '#7a4a2c', dk = '#3d241a', bob = Math.sin(ph * 2) * 26; g.save(); g.translate(0, -200 + bob * .4); g.rotate(Math.sin(ph + .5) * .09); g.scale(1 + Math.cos(ph * 2) * .05, 1 - Math.cos(ph * 2) * .05); g.translate(0, 200);
  const leg = (x, q, c) => { g.save(); g.translate(x, -220); g.rotate(Math.sin(ph + q) * .95); rr(g, -38, -30, 76, 215 - Math.max(0, Math.cos(ph + q)) * 50, 32); ink(g, c); g.restore(); };
  leg(-230, 2.2, dk); leg(170, 5.2, dk); g.beginPath(); g.moveTo(-320, -420); g.quadraticCurveTo(-440, -480 + Math.sin(t * 20) * 40, -470, -360); ink(g, null, 34);
  const B = () => pth(g, [[-330, -320], [-360, -560, -120, -560], [20, -820, 250, -660], [400, -480, 280, -220], [0, -150, -240, -200], [-320, -230, -330, -320]]); B(); g.fillStyle = fur; g.fill(); g.save(); g.clip(); g.fillStyle = '#1546b5'; g.fillRect(-190, -900, 90, 900); g.fillStyle = '#e23140'; g.fillRect(-100, -900, 26, 900); g.fillStyle = 'rgba(30,10,50,.2)'; g.fillRect(-400, -270, 900, 200); g.restore(); B(); ink(g);
  leg(-150, 0, fur); leg(240, 3, fur);
  g.save(); g.translate(290, -470 + bob * .5); g.rotate(.1 + Math.sin(ph) * .08); g.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, r = (i % 2 ? 225 : 262) + Math.sin(t * 12 + i) * 6; g.lineTo(Math.cos(a) * r, -30 + Math.sin(a) * r * 1.02); } g.closePath(); ink(g, dk);
  for (const d of [-1, 1]) { pth(g, [[d * 130, -150], [d * 300, -150, d * 290, -330], [d * 220, -230, d * 110, -235]]); ink(g, '#fff3d8'); }
  pth(g, [[-130, -150], [0, -220, 130, -150], [140, 60, 90, 150], [0, 200, -90, 150], [-140, 60, -130, -150]]); ink(g, fur); ell(g, 0, 105, 100, 66); ink(g, '#c08a68', 10); for (const d of [-1, 1]) { ell(g, d * 42, 96, 17, 22); g.fillStyle = INK; g.fill(); }
  for (const d of [-1, 1]) { const k = ((t * 3) % 1 + 1) % 1; if (o.calm) break; g.save(); g.globalAlpha *= 1 - k; circ(g, d * (60 + k * 150), 130 + k * 60, 24 + 34 * k); ink(g, '#f4f0fa', 7); g.restore(); }
  face_(g, 0, -40, 130); if (o.mouth || o.chew) { const cw = o.chew ? Math.sin(t * 9) * 14 : 0; mouth(g, o.mouth || 'flat', cw, 146, 70, t); if (o.chew) { g.beginPath(); for (const q of [-1, 0, 1]) { g.moveTo(24 + cw, 146); g.quadraticCurveTo(70 + cw, 150 + q * 20, 104 + cw * 1.6, 150 + q * 34); } g.strokeStyle = '#3f9a45'; g.lineWidth = 11; g.stroke(); } } eyes(g, { eye: o.eye ?? 1.2, look: o.look || [.5, .1], brow: o.brow ?? 1.3, squint: o.squint, blink: o.blink, t, seed: 3 }, 0, -52, 70, 44, fur); if (o.headOver) o.headOver(g); g.restore(); g.restore();
}
export function box(g, open, label, t = 0) { // moving box; open 1..0 folds the flaps shut
  rr(g, -330, -420, 660, 420, 10); ink(g, '#c8955c', 16); g.fillStyle = 'rgba(60,30,20,.16)'; g.fillRect(190, -412, 132, 404);
  for (const d of [-1, 1]) { g.save(); g.translate(d * 330, -420); g.rotate(d * (open * 2.2 - 1.57 + (open < .05 ? 1.57 : 0)) * (open < .05 ? 0 : 1)); if (open >= .05) { rr(g, d < 0 ? -20 : -250, -26, 270, 40, 8); ink(g, '#dba970', 13); } g.restore(); }
  if (open < .05) { rr(g, -340, -452, 680, 50, 8); ink(g, '#dba970', 13); g.fillStyle = 'rgba(255,240,190,.9)'; g.fillRect(-60, -456, 120, 190); g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(-60, -456, 120, 190); }
  g.font = '800 96px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5b3420'; g.fillText(label, 0, -170, 600);
}
export function steelPlate(g, x, y, r, dent = 0) { g.save(); g.translate(x, y); g.rotate(r); rr(g, -270, -400, 540, 760, 40); ink(g, '#b9c1d0', 18); g.fillStyle = 'rgba(255,255,255,.5)'; pth(g, [[-200, 330], [40, -380], [130, -380], [-110, 330]]); g.fill(); for (const [a, b] of [[-220, -350], [220, -350], [-220, 310], [220, 310]]) { circ(g, a, b, 22); ink(g, '#8a93a8', 9); } if (dent) { circ(g, 0, -60, 105 * dent); ink(g, '#8f98ac', 12); circ(g, 18, -44, 62 * dent); g.fillStyle = '#717a90'; g.fill(); } g.restore(); }
export function football(g, s = 1) { g.save(); g.scale(s, s); pth(g, [[-130, 0], [-60, -92, 0, -86], [60, -92, 130, 0], [60, 92, 0, 86], [-60, 92, -130, 0]]); ink(g, '#8a4a2a', 13); g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.moveTo(-46, 0); g.lineTo(46, 0); for (const x of [-30, 0, 30]) { g.moveTo(x, -20); g.lineTo(x, 20); } g.stroke(); g.restore(); }
export function whistle(g, s = 1) { g.save(); g.scale(s, s); rr(g, -10, -62, 170, 52, 10); ink(g, '#d5dbe8', 12); circ(g, 0, 0, 68); ink(g, '#d5dbe8', 12); circ(g, 0, 0, 24); ink(g, '#2b2f45', 9); g.restore(); }
export function wedge(g) { pth(g, [[-130, 60], [120, -70], [140, 60]]); ink(g, '#ffcf3a', 13); for (const [x, y, r] of [[-10, 32, 17], [60, 8, 22], [98, 40, 12]]) { circ(g, x, y, r); g.fillStyle = '#d99a1c'; g.fill(); } }
CAST.packer = { skin: '#f0c096', top: '#1f5a3a', top2: '#ffc531', pants: '#ffc531', sock: '#1f5a3a', shoe: '#17131f', hat: 'hard', hatCol: '#ffc531', stache: '#8a5a34' };
CAST.rookie = { skin: '#eab88c', top: '#8a93a8', top2: '#fff', pants: '#eef1f8', sock: '#8a93a8', shoe: '#20264a', hat: 'helmet', helm: '#c3cbd8', stripe: '#fff', mask: '#8a93a8', num: '00', numOut: '#5b6378' };
