// PART 2 scenes. Everything is a pure function of time, cued to the narration's word timestamps.
import { W, H, clamp, lerp, smooth, smoother, easeOut, easeIn, backOut, range, shake, hash1, TAU, wob } from './core.js';
import * as E from './engine.js';
import * as C from './cast.js';
import * as D from './cast2.js';
import * as Q from './cast3.js';
import * as F from './fx.js';
import * as T from './text.js';
const { actor: A, proj } = E, K = C.CAST;
export const DUR = 74;
const TEAMS = ['#1546b5,#d8232f', '#19b5b5,#ff8a2a', '#17305f,#d8232f', '#17734b,#ffffff', '#4a2d91,#241f2b', '#ff7a1f,#241f2b', '#5b3a24,#ff7a1f', '#241f2b,#ffc531', '#17305f,#ffffff', '#2456b8,#ffffff', '#0f6a74,#d9a53a', '#4f9be0,#d8232f', '#ff7a1f,#17305f', '#d8232f,#ffc531', '#241f2b,#c3cbd8', '#3fa3ea,#ffd23f', '#1d2f5e,#c3cbd8', '#1546b5,#e23140', '#0f6a57,#c3cbd8', '#6e1f2b,#ffc531', '#1e2c4f,#e8712b', '#3f8fd6,#c3cbd8', '#1f5a3a,#ffc531', '#5a2d91,#ffc531', '#d8232f,#241f2b', '#2f8fd0,#241f2b', '#241f2b,#d9b25f', '#c6202c,#4a3f3a', '#a3203f,#ffffff', '#1f55c0,#ffc531', '#c92a2a,#c9a86a', '#17305f,#6ad04a'].map(s => s.split(','));
const mixP = (...k) => k.map(i => TEAMS[i]).flat().concat('#fff');
const ALL = [mixP(0, 1, 4, 13, 22), mixP(5, 9, 16, 18, 28), mixP(11, 13, 23, 29, 31)];
let s, e;                        // word start/end lookup
let extraMul = null, tint = '#ffffff';
export const getTint = () => tint;
// screen position including camera roll/shake
const scr = (x, y, z) => { const p = proj(x, y, z), c = E.cam(), a = c.roll, dx = p.x - W / 2, dy = p.y - H / 2; return { x: W / 2 + c.ox + dx * Math.cos(a) - dy * Math.sin(a), y: H / 2 + c.oy + dx * Math.sin(a) + dy * Math.cos(a), s: p.s }; };
// shared world pass
function world(g, t, k, o, cast) {
  E.setCam(k, o.camT ?? t, o.sh); const L = typeof o.light === 'string' ? E.LIGHT[o.light] : o.light; tint = L.mul;
  g.save(); E.begin(g); E.sky(g, L, o.crowdT ?? t, o.part || 0); if (o.sky) o.sky(g); E.lightTowers(g, L.beam); if (o.behind) o.behind(g);
  E.stands(g, o.crowdT ?? t, { pal: ALL, beam: L.beam, ...o.st }); E.field(g, t, o.fd); if (t > CR && o.crack !== false) crackField(g, o.crackK ?? 1); if (o.ground) o.ground(g); if (o.post !== false) E.goalPost(g);
  cast(); E.flush(g); if (o.tufts !== false) E.tufts(g, o.crowdT ?? t, o.wind); g.restore(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.restore(); if (o.top) { g.save(); E.begin(g); o.top(g); g.restore(); }
}
const H_ = (n, p) => g => C.human(g, { ...K[n], ...p });
const key = (p, a, f = 1500, roll = 0) => ({ p, a, f, roll });
const step = (t, ...ks) => { let v = ks[0][1]; for (const [a, b] of ks) if (t >= a) v = b; return v; };
const v3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));


const P = C.pose;
// lips move while a speech bubble is being said
const talk = (t, a, n, k = ['shout', 'o']) => t > a && t < a + n ? { mouth: k[Math.floor((t - a) * 12) % 2] } : {};
const slow = (t, a, b, r) => t < a ? t : t < b ? a + (t - a) * r : t - (b - a) * (1 - r);
const wallPanels = cols => A(0, 52.2, 1, g => { for (let i = -5; i < 5; i++) { g.beginPath(); g.rect(i * 1700 - 850, -1560, 1700, 4200); C.ink(g, cols[((i % cols.length) + cols.length) % cols.length], 40); g.beginPath(); g.rect(i * 1700 - 850, 900, 1700, 1740); g.fillStyle = 'rgba(12,8,40,.28)'; g.fill(); F.stars(g, .3, i * 1700, 450, 0, 11); } g.beginPath(); g.rect(-9000, -1560, 18000, 260); C.ink(g, '#f2f0ff', 40); }, { sh: 0 });
function brawl(g, t, limbs, heads) { const f = Math.floor(t * 14); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; C.circ(g, Math.cos(a) * 330 + (hash1(i, f) - .5) * 70, -420 + Math.sin(a) * 270 + (hash1(i, f + 1) - .5) * 70, 135); C.ink(g, '#e9e4f2', 16); } C.ell(g, 0, -420, 360, 300); g.fillStyle = '#e9e4f2'; g.fill();
  for (let i = 0; i < 9; i++) { const a = hash1(i, f) * TAU, c = limbs[i % limbs.length]; g.save(); g.translate(Math.cos(a) * 330, -420 + Math.sin(a) * 270); g.rotate(a + Math.PI / 2); C.rr(g, -30, -170, 60, 190, 30); C.ink(g, c); C.circ(g, 0, -178, 40); C.ink(g, i % 3 ? '#f0c096' : '#9a623e'); g.restore(); }
  heads.forEach(([n, x], i) => { const q = Math.sin(t * 7 + i * 2.1); if (q > 0) { g.save(); g.translate(x, -400 - q * 330); g.scale(.6, .6); g.translate(0, 575); g.beginPath(); g.rect(-400, -1300, 800, 800); g.clip(); C.human(g, { ...K[n], t, seed: i, face: { eye: 1.5, look: [Math.sin(t * 9 + i), 0], brow: i % 2 ? -.9 : 1, mouth: i % 2 ? 'shout' : 'teeth' } }); g.restore(); } });
  F.burst(g, (hash1(1, f) - .5) * 520, -420 + (hash1(2, f) - .5) * 340, 110, t, '#ffd23f', 9); F.burst(g, (hash1(3, f) - .5) * 520, -420 + (hash1(4, f) - .5) * 340, 80, t, '#ff5d6c', 8); }
// ---------- Part 2 helpers ----------
// something far bigger than the stadium, painted between the sky and the stands
const far = (g, x, y, z, h, fn, flip) => { const p = proj(x, y, z); if (p.z < 1) return; g.save(); g.translate(p.x, p.y); const k = p.s * h / 1000; g.scale(flip ? -k : k, k); fn(g); g.restore(); };
const sun = (g, x, y, r, a = 1) => { const p = proj(x, y, 240), R = p.s * r; g.save(); g.globalAlpha = a; const gl = g.createRadialGradient(p.x, p.y, R * .5, p.x, p.y, R * 4); gl.addColorStop(0, 'rgba(255,240,170,.8)'); gl.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gl; g.fillRect(p.x - R * 4, p.y - R * 4, R * 8, R * 8); C.circ(g, p.x, p.y, R); C.ink(g, '#ffe27a', 9); g.restore(); };
const thief = o => g => D.raven(g, { thief: true, seed: 7, fly: 0, ...o });
const glowAt = (g, y, r, col, a) => { const gl = g.createRadialGradient(0, y, 40, 0, y, r); gl.addColorStop(0, `rgba(${col},${a})`); gl.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gl; g.fillRect(-r, y - r, 2 * r, 2 * r); };
// a Giant hanging from two colossal fingers. (x,y,z) = pinch point
const PIN = -1010;                                  // top of the helmet in design units
function hung(x, y, z, h, t, o = {}) { A(x, z, h, g => { const sw = o.swing ?? Math.sin(t * 4.2) * .13; g.save(); g.scale(o.hs || 2.0, o.hs || 2.0); g.rotate(sw * .12); D.pinch(g, 'back', { t, open: o.open || 0 }); g.restore(); if (o.giant !== false) { g.save(); g.rotate(sw); g.translate(0, -PIN + (o.drop || 0)); const k = t * 11; C.human(g, { ...K[o.who || 'giant'], t, seed: 6, armsTop: true, fl: [-26 + 30 * Math.sin(k), 46 + 40 * Math.sin(k)], fr: [26 - 30 * Math.sin(k + 1), 46 - 40 * Math.sin(k)], hl: [-290, -330 + 60 * Math.sin(k * .8)], hr: [290, -330 - 60 * Math.sin(k * .8)], cl: 0, cr: 0, ...o.giant }); g.restore(); } g.save(); g.scale(o.hs || 2.0, o.hs || 2.0); g.rotate(sw * .12); D.pinch(g, 'front', { t, open: o.open || 0 }); g.restore(); }, { y, sh: 0 }); }
// three fans in the lens
function fans(g, t, t0, t1, o) {
  const k = E.camAt([[t0, key([0, 2.0, 47], [0, 2.0, 54], 1500, -.05)], [t1, key([0, 2.0, 47.6], [0, 2.05, 54], 1620, .03)]], t);
  world(g, t, k, { light: o.light || 'gold', st: { ex: 1, pal: o.pal, still: o.still, ribbon: o.ribbon }, post: false, tufts: false, sh: shake(t, [[t0, 30, .4]]) }, () => { [[-1.75, 53.6, 'cowboy', '#f3c6a0', o.tops[0], 0], [0, 53, 'cowboy', '#7a4a2e', o.tops[1], 1], [1.75, 53.7, 'cowboy', '#eab88c', o.tops[2], 2]].forEach(([x, z, n, sk, top, i]) => { const j = Math.abs(Math.sin(t * 11 + i * 1.3)); A(x, z, 2.35, H_(n, { t, seed: i * 3, skin: sk, top, top2: '#fff', hat: 'bald', stache: i === 2 ? '#6b4126' : null, armsTop: true, hl: i === 1 ? [-150, -640] : [-230, -800 + j * 60], hr: i === 1 ? [150, -640] : [230, -800 + j * 60], cl: 0, cr: 0, tilt: (i - 1) * .07 + Math.sin(t * 24 + i) * .03, face: { eye: 1.65, look: [.1, -.75], brow: -1, browY: .3, mouth: 'shout', sweat: true } }), { y: 1.0 + j * .14, sh: 0 }); }); wallPanels(o.tops); if (o.extra) o.extra(); });
}
const storm = (g, t, k) => { for (let i = 0; i < 9; i++) { const p = proj((i - 4) * 26, 58 + 16 * hash1(i, 1), 150); E.cloudShape(g, p.x + Math.sin(t + i) * 24 + (1 - k) * (i - 4) * 160, p.y - (1 - k) * 1500, 1.6 + hash1(i, 3), i % 2 ? '#3b3f78' : '#4b5190', i); } };

const planks = (g, t, t0, p, n = 12, sd = 4) => { const b = t - t0; if (b < 0 || b > 1.4) return; for (let i = 0; i < n; i++) { const vx = (hash1(i, sd) - .5) * 1700, vy = -900 * hash1(i, sd + 1) - 250; g.save(); g.translate(p.x + vx * b, p.y + vy * b + 1500 * b * b); g.rotate(b * 14 * (hash1(i, sd + 2) - .5) * 3); C.rr(g, -60, -13, 120, 26, 5); C.ink(g, i % 2 ? '#9a6234' : '#6e3b26', 8); g.restore(); } };let CR = 1e9;                    // the moment the stadium lost; the crack stays for the rest of the film
const zig = i => Math.sin(i * 2.3) * 1.5 + Math.sin(i * 5.1) * .7;
function crackField(g, k = 1) {
  const main = [], N = 22; for (let i = 0; i <= N; i++) { const z = lerp(54, -30, i / N); main.push([zig(i) + Math.max(0, 17 - z) * .42, z]); }
  const strip = (pts, w, col) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], a = w * k * (.7 + .6 * hash1(i, 3)), b = w * k * (.7 + .6 * hash1(i + 1, 3)); E.poly(g, [[x0 - a, .02, z0], [x0 + a, .02, z0], [x1 + b, .02, z1], [x1 - b, .02, z1]], col); } };
  const br = [[[0, 14], [3.2, 12.6], [6.0, 14.8], [10, 13.2], [15, 16], [24, 14]], [[0, 9], [-3, 10.2], [-6.4, 8.4], [-11, 11], [-17, 9], [-26, 12]], [[0, 26], [-4, 28], [-9, 25.5], [-15, 30], [-26, 28]], [[0, 32], [5, 34], [11, 31], [19, 36], [27, 34]]];
  strip(main, .5, '#6b4428'); for (const b of br) stripX(g, b, .5 * k, '#6b4428'); strip(main, .3, '#1a0f16'); for (const b of br) stripX(g, b, .28 * k, '#1a0f16');
}
function stripX(g, p, w, col) { for (let i = 0; i + 1 < p.length; i++) { const u = 1 - i / p.length, v = 1 - (i + 1) / p.length; E.poly(g, [[p[i][0], .02, p[i][1] - w * u], [p[i][0], .02, p[i][1] + w * u], [p[i + 1][0], .02, p[i + 1][1] + w * v], [p[i + 1][0], .02, p[i + 1][1] - w * v]], col); } }
const LT = (a, b, k) => E.mixLight(a, b, k);
// articulated animal in the world: x,z ground, h metres per 1000 units
const QA = (t, x, z, h, o, a = {}) => A(x, z, h, g => Q.quad(g, { t, ...o }), { sh: .36, ...a });
const titanFar = (g, t, o = {}, z = 120, h = 92, y = -26) => far(g, o.x || 0, y, z, h, g => D.titan(g, { t, ...o }));
const saintGlow = (g, t, a = .8) => { glowAt(g, -520, 1150, '255,232,150', a); g.save(); g.translate(0, -560); for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.globalAlpha = .28 + .1 * Math.sin(t * 3 + i); g.fillStyle = '#ffe9a8'; g.beginPath(); g.moveTo(-26, -300); g.lineTo(26, -300); g.lineTo(70, -980); g.lineTo(-70, -980); g.fill(); } g.restore(); };
// divine energy beam between two screen points
const ray2 = (g, t, a, b, w, k = 1) => { const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), n = Math.atan2(y - a.y, x - a.x), len = Math.hypot(x - a.x, y - a.y); g.save(); g.translate(a.x, a.y); g.rotate(n); g.globalCompositeOperation = 'lighter'; for (const [c, q] of [['rgba(255,170,40,.35)', 2.1], ['rgba(255,214,90,.6)', 1.35], ['rgba(255,250,220,.95)', .7]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -w * .25 * q); for (let i = 0; i <= 14; i++) g.lineTo(len * i / 14, -w * q * .5 * (1 + .22 * Math.sin(i * 1.7 - t * 40))); for (let i = 14; i >= 0; i--) g.lineTo(len * i / 14, w * q * .5 * (1 + .22 * Math.sin(i * 2.1 - t * 37))); g.lineTo(0, w * .25 * q); g.fill(); } g.restore(); };
// flying wreckage: seats, cones, popcorn, helmets. k = height multiplier
const wreck = (g, t, t0, p, n = 16, sd = 3, s = 1) => { const u = t - t0; if (u < 0 || u > 2.2) return; for (let i = 0; i < n; i++) { const vx = (hash1(i, sd) - .5) * 1900 * s, vy = -(900 + 1100 * hash1(i, sd + 1)) * s, x = p.x + (hash1(i, sd + 4) - .5) * 700 + vx * u, y = p.y + vy * u + 1500 * u * u; if (y > 2100) continue; g.save(); g.translate(x, y); g.rotate(u * 9 * (hash1(i, sd + 2) - .5) * 3); const q = (.5 + .7 * hash1(i, sd + 3)) * s; g.scale(q, q); if (i % 4 === 3) { C.pth(g, [[-60, 60], [0, -90], [60, 60]]); C.ink(g, '#ff8a2a', 12); g.fillStyle = '#fff'; g.fillRect(-32, -8, 64, 22); } else if (i % 4 === 2) { C.rr(g, -60, -50, 120, 110, 10); C.ink(g, '#fff', 12); g.fillStyle = '#d8232f'; for (const x of [-46, -8, 30]) g.fillRect(x, -44, 18, 98); for (let j = 0; j < 5; j++) { C.circ(g, -48 + j * 24, -58 - (j % 2) * 14, 19); C.ink(g, '#fff3b8', 7); } } else Q.seat(g, ['#1f55c0', '#d8232f', '#ffc531'][i % 3]); g.restore(); } };
// spinning victim: arcs from (x0,y0,z0) toward the lens
const flung = (t, t0, x0, z0, vx, vy, vz, h, fn, sp = 9, y0 = .4) => { const u = t - t0; if (u < 0 || u > 2.4) return; const y = y0 + vy * u - 5.5 * u * u, z = z0 + vz * u; if (z < .9 || y < -2) return; A(x0 + vx * u, z, h, g => { g.save(); g.translate(0, -400); g.rotate(u * sp); g.translate(0, 400); fn(g); g.restore(); }, { y, sh: .2 }); };
const lasso = (g, t, x0, y0, x1, y1, r) => { for (const [c, w] of [['#33183a', 26], ['#e2c07a', 13]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 90 + Math.sin(t * 8) * 30, x1, y1); g.stroke(); C.ell(g, x1, y1 - r * .3, r, r * .42, Math.sin(t * 9) * .2); g.stroke(); } };
// something enormous, only its outline and its eyes. a: opacity, k: how far the eyes are lit
const lurker = (g, t, x, y, a, k, o = {}) => far(g, x, y, 125, 88, g => { g.save(); g.globalAlpha = a; g.filter = 'brightness(.09)'; D.titan(g, { t, ...o }); g.restore(); if (k > .02) { g.save(); g.shadowColor = '#4df3ff'; g.shadowBlur = 60; g.fillStyle = '#8ffaff'; g.globalAlpha = Math.min(1, a * 1.6) * k; for (const d of [-1, 1]) { C.ell(g, d * 77 + (o.look || [0])[0] * 14, -986, 44, 34 * k); g.fill(); } g.restore(); } });
export function build(tl) {
  const nrm = w => w.replace(/[^A-Za-z']/g, '').toLowerCase();
  const find = (w, n) => { let c = 0; for (const x of tl.words) if (nrm(x.w) === w.toLowerCase() && ++c === n) return x; throw new Error('word ' + w + n); };
  s = (w, n = 1) => find(w, n).s; e = (w, n = 1) => find(w, n).e;
  const S = []; const scene = (t0, draw, over) => S.push({ t0, draw, over: over || (() => {}) });
  const hitB = s('Buffalo', 2);
  // ================= HOOK =================
  const cA2 = 1.45, cA3 = 2.3, foot0 = 2.78, cA4 = 3.62, cB1 = s('Bengals') - .16;
  const HEAD = (g, t) => { T.pill(g, t, -1, cB1 - .16, '32 NFL TEAMS.', 262, 100, '#fff', '#0d0f16', -.012); T.pill(g, t, -1, cB1 - .16, 'ONLY ONE SURVIVES.', 408, 100, '#dc2430', '#fff', .01); T.badge(g, t, cB1 - .16, 'PART 2', 748, 526); };
  // frame one AND the last half second: a tiger in mid-air, a buffalo that is not slowing down. t may be negative
  const hook = (g, t) => {
    const u = range(t, -.5, cA2), k = E.camAt([[-.5, key([-.5, .85, .9], [0, 2.45, 7], 1420, .08)], [cA2, key([.35, .8, 1.5], [.1, 2.3, 7], 1450, -.05)]], t);
    world(g, t, k, { light: 'gold', st: { ex: 1, ribbon: 'WHO SURVIVES?' }, wind: 1.3, sh: { sx: wob(t, 1, 15) * 9, sy: wob(t, 2, 18) * 13, r: 0 } }, () => {
      QA(t, lerp(-1.9, -.2, u), 6.7, 2.35, { kind: 'tiger', leap: 1, claws: 1, roar: .8 + .2 * Math.sin(t * 20), pitch: lerp(-.3, .12, u), look: [.9, .1], brow: 1.2, seed: 1 }, { y: .55 + Math.sin(lerp(.25, 2.5, u)) * 1.25, sh: .3 });
      A(lerp(2.5, 1.05, u), 7.3, 2.75, g => C.buffalo(g, { t, run: t * 2.6, look: [.9, -.35] }), { flip: true, y: Math.abs(Math.sin(t * 8)) * .16, sh: .4 });
      for (const [x, z, i] of [[-3.2, 13, 2], [-1.2, 15, 3]]) QA(t, x + u * 1.2, z, 2.1, { kind: 'tiger', run: t * 2.7 + i * .3, seed: i, brow: 1.2 });
      for (let i = 0; i < 7; i++) A(2 + i * 1.5 - u * 1.4, 14 + (i % 3) * 2.4, 2.7, g => C.buffalo(g, { t: t + i, run: t * 2.7 + i * .37 }), { flip: true, sh: .36 });
    });
    for (let i = 0; i < 12; i++) { const ti = -.6 + i * .18, p = scr(lerp(2.6, 1.1, u) + .5, 0, 7.4); F.kickGrass(g, t, ti, p.x + 60, p.y, 1.3, 10); F.dust(g, t, ti, p.x + 90, p.y, 110, 6, '#e2d2b4', .5); } F.streaks(g, t, .14, 1);
  };
  scene(0, hook, HEAD);
  const rider = (n, o = {}) => g => { g.save(); g.scale(.86, .86); g.translate(0, 150); C.human(g, { ...K[n], armsTop: true, stance: 70, crouch: .2, ...o }); g.restore(); };
  scene(cA2, (g, t) => {       // rodeo
    const u = t - cA2, b = .5 + .5 * Math.sin(u * 15), k = E.camAt([[cA2, key([.3, .7, 1.1], [.1, 2.35, 8], 1450, -.07)], [cA3, key([-.3, .8, 1.9], [-.1, 2.4, 8], 1500, .06)]], t);
    world(g, t, k, { light: 'dusk', st: { ex: 1, pal: [mixP(12)], ribbon: 'HOLD ON TIGHT' }, sh: { sx: wob(t, 1, 17) * 12, sy: wob(t, 2, 20) * 16, r: 0 } }, () => {
      QA(t, -.45, 8, 2.1, { kind: 'horse', ...(b > .5 ? { buck: (b - .5) * 2 } : { rear: (1 - b * 2) * .8 }), mouth: 'teeth', brow: 1.2, look: [.4, 0], steam: 1, rider: rider('raider', { t, seed: 2, hl: [-300, -820 + 60 * Math.sin(t * 25)], hr: [120, -330], cl: 0, cr: 1, lean: -.25 + .4 * b, face: { eye: 1.6, look: [0, 0], brow: -1, mouth: 'shout' } }) }, { y: b * .35 });
      QA(t, 2.6, 14, 2.1, { kind: 'horse', rear: .7, mouth: 'shout', seed: 4 }, { flip: true });
    });
    const p = scr(-.3, 0, 8); for (let i = 0; i < 4; i++) F.dust(g, t, cA2 + i * .22, p.x, p.y, 160, 8, '#d9c2a8', .5);
  }, HEAD);
  scene(cA3, (g, t) => {       // something lands. nobody says what.
    const u = t - foot0, dn = easeIn(range(t, cA3 - .1, foot0)), k = E.camAt([[cA3, key([-1.6, .9, 1.5], [.2, 5.2, 30], 1250, .05)], [cA4, key([-1.0, .9, 3.4], [.4, 4.8, 30], 1300, -.03)]], t);
    world(g, t, k, { light: 'titan', st: { ex: .02, still: true, ribbon: '? ? ?' }, wind: .9, sh: shake(t, [[foot0, 120, .8]]) }, () => {
      A(5.0, 31, 24, g => { g.translate(0, -(1 - dn) * 1000); Q.foot(g, 1.4); }, { sh: .12 + .16 * dn });
      A(-3.3 - Math.max(0, u) * .5, 28, 6.6, H_('giant', { t, seed: 6, armsTop: true, hl: u > 0 ? [-230, -800] : [-215, -300], hr: u > 0 ? [230, -800] : [215, -300], cl: 0, cr: 0, yaw: .6, tilt: u > 0 ? -.12 : 0, crouch: u > 0 ? .8 : 0, face: { eye: 1.7, look: [.7, -.95], brow: -1, mouth: u > 0 ? 'shout' : 'wob', sweat: true } }), { y: u > 0 ? Math.abs(Math.sin(u * 11)) * 1.5 * Math.exp(-u * 4) : 0, sh: .24 });
    });
    const p = scr(5, 0, 30); for (const q of [-1, 0, 1]) F.dust(g, t, foot0, p.x + q * 210, p.y, 340, 9, '#d8d4c4', .8); F.kickGrass(g, t, foot0, p.x, p.y, 1.7, 30); F.flash(g, u > 0 ? .4 * Math.exp(-u * 12) : 0);
  }, HEAD);
  scene(cA4, (g, t) => {       // the new arrivals, straight at the lens
    const u = t - cA4, k = E.camAt([[cA4, key([.4, .8, 1.2], [0, 2.1, 9], 1500, .05)], [cB1, key([-.3, .9, -.8], [0, 2.0, 9], 1500, -.03)]], t), z = q => q - 1.4 - u * 4.6, r = t * 2.7;
    world(g, t, k, { light: 'day', st: { ex: 1, ribbon: 'PART TWO!' }, wind: .8, sh: { sx: wob(t, 3, 12) * 6, sy: wob(t, 4, 15) * 9, r: 0 } }, () => {
      QA(t, -1.15, z(12.6), 2.0, { kind: 'tiger', run: r, roar: .7 + .3 * Math.sin(t * 16), look: [0, 0], seed: 1 }); QA(t, 1.35, z(12.9), 2.0, { kind: 'ram', run: r + .3, look: [0, 0], brow: 1.3, mouth: 'teeth' }, { flip: true });
      QA(t, -2.7, z(16.6), 2.2, { kind: 'longhorn', run: r + .5, look: [0, 0], brow: 1.2, mouth: 'shout' }); QA(t, 2.75, z(16.2), 2.0, { kind: 'panther', run: r + .7, roar: .8, look: [0, 0] }, { flip: true });
      A(.1, z(17), 2.15, H_('raider', { t, seed: 3, run: t * 3.2, dir: 1, armsTop: true, hr: [240, -800], cr: 1, face: { look: [0, 0], brow: 1.1, mouth: 'shout' }, over: g => { g.save(); g.translate(240, -800); g.rotate(.4); C.rr(g, -18, -330, 36, 330, 14); C.ink(g, '#d3dce9', 11); C.rr(g, -60, -20, 120, 30, 12); C.ink(g, '#ffc531', 10); g.restore(); C.gripFingers(g, 240, -806, 1, '#d9a273', .7); } }), { sh: .24 });
      QA(t, -4.6, z(20), 2.1, { kind: 'jaguar', run: r + .2, roar: .6, look: [.2, 0] }); QA(t, 4.4, z(20.5), 2.1, { kind: 'horse', run: r + .4, mouth: 'shout', look: [-.2, 0] }, { flip: true });
      for (let i = 0; i < 8; i++) A((i - 3.5) * 1.5 + Math.sin(t * 3 + i) * .2, z(17 + (i % 3) * 2), 1.5, g => i % 2 ? D.raven(g, { t, seed: i, caw: .8, brow: 1.1, look: [0, .2] }) : C.eagle(g, { t, seed: i, scream: 1, look: [0, .2] }), { y: 3.9 + (i % 2) * .9, sh: .2 });
    });
    for (let i = 0; i < 9; i++) { const p = scr((i % 2 ? 1 : -1) * (1 + (i % 4) * .3), 0, z(12.4)); F.kickGrass(g, t, cA4 + i * .16, p.x, p.y, 1.1, 10); F.dust(g, t, cA4 + i * .16, p.x, p.y, 100, 6, '#cfe8b8', .5); } F.flash(g, .5 * Math.exp(-u * 14));
  }, HEAD);

  // ================= 1 — BENGALS v ONE BUFFALO =================
  const cB2 = s('one') + .12, cB3 = s('think') - .16, tUn = s('Unfortunately') - .1, cB4 = hitB - .12, rise = s('entire') - .25, cB5 = s('Mafia') - .22, launch = s('Mafia') + .34, cB6 = launch + 1.0, slam = cB6 + .62, cC1 = s('Raiders') - .2;
  scene(cB1, (g, t) => {       // three heads in the tall grass
    const u = t - cB1, k = E.camAt([[cB1, key([-.6, 1.05, 2.5], [0, 1.35, 7], 1500, -.04)], [cB2, key([.2, 1.0, 3.2], [0, 1.3, 7], 1560, .02)]], t);
    world(g, t, k, { light: 'gold', st: { ex: .4, pal: [mixP(5)], ribbon: 'SHHH... HUNTING' } }, () => {
      for (const [i, x, z] of [[0, -1.45, 7.6], [1, 1.5, 7.7], [2, 0, 7]]) { const up = backOut(range(t, cB1 + .05 + i * .1, cB1 + .35 + i * .1), 1.6), j = Math.sin(t * 5 + i) * .03; const yy = -.95 + .78 * up + j; A(x - .62, z, 2.2, g => { g.save(); g.beginPath(); g.rect(-3000, -4000, 6000, 4000 + yy / 2.2 * 1000); g.clip(); Q.quad(g, { t, kind: 'tiger', crouch: 1 - .5 * up, seed: i * 2, look: [i === 0 ? .8 : i === 1 ? -.8 : 0, -.1], brow: .9, eye: 1.15, mouth: 'grin', lick: i === 2 && t > cB1 + .4 }); g.restore(); }, { y: yy, sh: 0 }); }
      for (let i = 0; i < 40; i++) { const x = (i / 39 - .5) * 6.4; A(x, 6.3 + .5 * hash1(i, 3), 1.1, g => { const w = Math.sin(t * 3 + i) * 40; for (const q of [-60, 0, 60]) { C.pth(g, [[q - 34, 40], [q + w - 10, -200, q + w * 1.6, -420 - 200 * hash1(i, q + 80)], [q + w + 26, -240, q + 34, 40]]); C.ink(g, (i + q) % 3 ? '#3f9a45' : '#58b04f', 12); } }, { sh: 0 }); }
    });
  }, (g, t) => T.pill(g, t, cB1 + .1, cB2 + .1, 'CINCINNATI', 470, 70, '#e8651f', '#fff', -.012));
  scene(cB2, (g, t) => {       // target acquired
    const u = t - cB2, k = E.camAt([[cB2, key([0, 1.4, 0], [0, 1.25, 12], 2050, .02)], [cB3, key([0, 1.4, 1.4], [0, 1.2, 12], 2150, -.01)]], t), j = [wob(t, 4, 3) * 16, wob(t, 5, 3) * 14];
    world(g, t, k, { light: 'day', tufts: false, st: { ex: .3, pal: [mixP(0)], ribbon: 'JUST ONE' } }, () => { A(-.45, 12, 2.6, g => C.buffalo(g, { t, run: 0, calm: 1, chew: 1, eye: 1, squint: .45, brow: 0, look: [Math.sin(t) * .3, .2] }), { sh: .4 }); });
    g.save(); g.translate(j[0], j[1]); g.beginPath(); g.rect(-400, -400, W + 800, H + 800); g.arc(W / 2 - 40, 900, 455, 0, TAU); g.fillStyle = '#07060f'; g.fill('evenodd'); g.beginPath(); g.arc(W / 2 - 40, 900, 455, 0, TAU); g.strokeStyle = '#5b3b2a'; g.lineWidth = 34; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 8; g.beginPath(); g.arc(W / 2 - 40, 900, 420, 3.5, 4.4); g.stroke(); g.globalCompositeOperation = 'source-over'; g.restore();
    g.save(); g.translate(W / 2 - 40 + j[0], 900 + j[1]); g.strokeStyle = '#ff4b55'; g.lineWidth = 9; const q = 210 + 14 * Math.sin(t * 14); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(q - 90, -q); g.lineTo(q, -q); g.lineTo(q, -q + 90); g.stroke(); } g.restore();
  }, (g, t) => T.pill(g, t, cB2 + .06, cB3, 'STEAK: 2,000 LBS', 470, 74, '#d8232f', '#fff', -.01));
  const circle3 = (t, i, sp = .5) => { const a = i / 3 * TAU + t * sp + 1.1; return [Math.cos(a) * 2.15, 9.2 + Math.sin(a) * 1.5, -Math.sin(a) * Math.sign(sp)]; };
  scene(cB3, (g, t) => {       // surrounded. unbothered.
    const k = E.camAt([[cB3, key([-.9, 1.1, .6], [0, 1.65, 9.2], 1420, .05)], [tUn, key([.8, 1.2, 1.2], [0, 1.6, 9.2], 1480, -.04)]], t);
    world(g, t, k, { light: 'day', st: { ex: .5, pal: [mixP(5)], ribbon: 'DINNER IS SERVED' } }, () => {
      A(-.25, 9.2, 2.9, g => C.buffalo(g, { t, run: 0, calm: 1, chew: 1, eye: 1, squint: .5, brow: -.05, look: [Math.sin(t * .8) * .2, .05] }), { sh: .42 });
      for (let i = 0; i < 3; i++) { const [x, z, d] = circle3(t, i, .62); QA(t, x, z, 1.95, { kind: 'tiger', run: t * 1.05 + i * .33, seed: i * 2, look: [x * d > 0 ? -.7 : .7, -.2], brow: 1, mouth: 'grin', lick: i !== 1, headOver: Q.bib, over: i === 0 ? undefined : undefined }, { flip: d < 0 }); }
    });
  }, (g, t) => { const [x, z] = circle3(t, t < 8 ? 0 : 0, .62), p = scr(x, 1.5, z); T.bubble(g, t, cB3 + .3, tUn - .06, 'TABLE FOR 3?', 485, 560, p.x, p.y - 40, 92); });
  scene(tUn, (g, t) => {       // the smile leaves first
    const w = tUn + .52, sk = t > w - .12, q = smooth(range(t, w, w + .35)), k = E.camAt([[tUn, key([.3, 1.35, 3.0], [.05, 1.42, 7], 1600, .03)], [w, key([.1, 1.35, 3.3], [.05, 1.42, 7], 1650, 0)], [cB4, key([0, 1.4, 4.0], [.05, 1.42, 7], 1620, -.03)]], t);
    world(g, t, k, { light: LT('day', 'hush', q * .8), st: { ex: .1, still: sk, pal: [mixP(5)], ribbon: 'UH OH' }, sh: { sx: sk ? wob(t, 1, 22) * 12 : 0, sy: sk ? wob(t, 2, 26) * 20 : 0, r: 0 } }, () => {
      const p = P(t, [[-1, { eye: 1, look: [.2, .1], brow: .9, tilt: 0 }], [w, { eye: 1.55, look: [0, -.55], brow: -.9, tilt: .05 }, .18], [w + .42, { eye: 1.7, look: [0, -.8], brow: -1, tilt: -.04 }, .16]], .2);
      QA(t, -.58, 7, 2.05, { kind: 'tiger', seed: 0, ...p, mouth: q > .4 ? 'wob' : 'grin', lick: q < .2, sweat: q > .6, headOver: Q.bib, tail: 'tuck', over: g => { g.save(); g.translate(-40, -300 + (sk ? Math.sin(t * 60) * 8 : 0)); g.restore(); } }, { sh: .3 });
      for (const [i, x] of [[1, -2.0], [2, 1.05]]) QA(t, x, 9.2, 1.95, { kind: 'tiger', seed: i, eye: 1 + .6 * q, look: [q > .4 ? 0 : i === 1 ? .8 : -.8, -.7 * q], brow: lerp(.9, -1, q), mouth: q > .5 ? 'o' : 'grin', headOver: Q.bib });
    });
    if (sk) for (let i = 0; i < 14; i++) { const j = ((t * 3.1 + hash1(i, 1)) % 1), x = 60 + 960 * hash1(i, 2); g.save(); g.translate(x, 1560 - 130 * Math.sin(j * Math.PI)); g.rotate(j * 4 + i); C.rr(g, -14, -11, 28, 22, 6); C.ink(g, '#8a6a48', 6); g.restore(); }
  });
  const buf = [0, 1, 2, 3, 4, 5].map(q => g => D.sprite('bf' + q, g => C.buffalo(g, { t: q * .11, run: q / 6 }), .42, 1300, 1150, 60)(g)), bfr = (t, i) => buf[Math.floor(((t * 3.1 + hash1(i, 3)) % 1 + 1) % 1 * 6)];
  scene(cB4, (g, t) => {       // he brought friends
    const r = smooth(range(t, cB4 + .25, cB5 - .1)), k = E.camAt([[cB4, key([0, 1.5, 1.6], [0, 1.9, 10], 1500, .02)], [cB4 + .35, key([0, 1.8, 1.0], [0, 2.1, 10], 1480, 0)], [cB5, key([0, 6.2, -5.5], [0, 2.6, 22], 1180, -.03)]], t);
    world(g, t, k, { light: 'day', st: { ex: r, pal: [mixP(0)], ribbon: 'BUFFALO. ALL OF IT.' }, sh: { sx: wob(t, 1, 20) * 14 * r, sy: wob(t, 2, 24) * 20 * r, r: 0 } }, () => {
      A(-.3, 10, 2.9, g => C.buffalo(g, { t, run: 0, calm: r < .5, chew: r < .3, eye: 1.05, squint: lerp(.5, .2, r), brow: lerp(0, 1.2, r), look: [0, .1], mouth: 'smirk' }), { sh: .42 });
      for (let i = 0; i < 230; i++) { const row = Math.floor(i / 17), z = 15 + row * 2.75, c = (i % 17) - 8, x = c * (2.5 + row * .12) + (row % 2) * 1.2, ap = range(t, cB4 + .15 + row * .045, cB4 + .5 + row * .045); if (ap <= 0) continue; A(x, z, 2.75, bfr(t * (.5 + .5 * r), i), { y: Math.abs(Math.sin(t * 11 + i)) * .3 * r - (1 - backOut(ap, 1.4)) * 2.6, sh: ap > .8 ? .34 : 0, flip: c > 0 }); }
      for (const [x, z] of [[-6, 17], [6, 17], [-11, 26], [11, 26], [0, 30]]) A(x, z, 4.6, g => C.flag(g, '#1546b5', '#e23140', t, x), { sh: .06 });
      for (let i = 0; i < 3; i++) QA(t, [-2.7, 0, 1.6][i] - .5, 5.2 - (i === 1 ? .4 : 0), 1.7, { kind: 'tiger', seed: i, eye: 1.7, look: [0, -.9], brow: -1, mouth: 'wob', sweat: 1, tail: 'puff' });
    });
    for (let i = 0; i < 10; i++) { const p = scr((i - 4.5) * 3, 0, 15 + (i % 3) * 5); F.dust(g, t, cB4 + .3 + i * .1, p.x, p.y, 120, 7, '#e2d2b4', .7); }
  });
  scene(cB5, (g, t) => {       // run.
    const u = t - launch, k = E.camAt([[cB5, key([-1.2, 1.0, .8], [0, 2.0, 9], 1320, .06)], [launch, key([-.2, 1.0, -.6], [0, 2.2, 9], 1300, -.02)], [cB6, key([.8, .9, -2.2], [0, 3.4, 9], 1250, -.05)]], t), zb = q => q - (t - cB5) * 7.5;
    world(g, t, k, { light: 'day', st: { ex: 1, pal: [mixP(0)], ribbon: 'BILLS MAFIA' }, wind: 1.6, sh: { sx: wob(t, 1, 20) * 20, sy: wob(t, 2, 24) * 26, r: wob(t, 5, 9) * .008 } }, () => {
      for (let i = 0; i < 64; i++) { let z = zb(13 + 34 * hash1(i, 31)); const x = (hash1(i, 32) - .5) * 17; if (z < 1.4) z += 34; A(x, z, 2.8 + .4 * hash1(i, 34), bfr(t, i), { y: Math.abs(Math.sin(t * 13 + i)) * .35, sh: .36, flip: x > 0 }); }
      const pn = { eye: 1.7, look: [0, 0], brow: -1, mouth: 'shout', sweat: 1, tail: 'puff' };
      if (u < 0) for (let i = 0; i < 3; i++) QA(t, [-1.7, 1.1, -.35][i] - .4, [7.4, 7.6, 6.4][i] - (t - cB5) * 1.2, 1.95, { kind: 'tiger', seed: i, run: t * 4 + i * .3, ...pn }, { flip: i === 1 });
      const TG = o => g => Q.quad(g, { kind: 'tiger', t, fl4: 1, ...pn, ...o });
      flung(t, launch, -.5, 6, -1.5, 8.6, -1.0, 1.95, TG({ headOver: Q.bib }), 7); flung(t, launch + .07, .6, 6.4, 1.9, 9.6, -.4, 1.95, TG({ seed: 2 }), -8); flung(t, launch + .14, -1.4, 6.2, .6, 7.4, 2.4, 1.95, TG({ seed: 4 }), 10);
      flung(t, launch + .2, 2.4, 9, -1.2, 9, -1.5, 1.8, g => C.dolphin(g, { t, face: { open: 1, look: [0, 0] } }), 8); flung(t, launch + .3, -3, 10, 1.6, 10, -1, 2.2, H_('giant', { t, hat: 'cowboy', hatCol: '#17305f', hatBand: '#d8232f', top: '#17305f', top2: '#d8232f', num: null, pants: '#c3cbd8', glove: null, armsTop: true, hl: [-290, -700], hr: [290, -700], cl: 0, cr: 0, face: { eye: 1.6, mouth: 'shout', brow: -1 } }), -9); flung(t, launch + .26, 3.6, 12, -2.6, 10, 0, 2.0, g => { g.translate(0, -300); C.jetSide(g, { t, trail: 1, pilot: { face: { eye: 1.7, mouth: 'o' } } }); }, 6);
    });
    for (let i = 0; i < 14; i++) { const p = scr((hash1(i, 4) - .5) * 10, 0, 5 + 5 * hash1(i, 5)); F.dust(g, t, cB5 - .2 + i * .11, p.x, p.y, 120, 6, '#e2d2b4', .5); } const p = scr(0, 1, 6); if (u > 0 && u < .16) F.burst(g, p.x, p.y, 420 * easeOut(u / .1), t, '#ffd23f', 15); F.grass(g, t, .7, 1);
  }, (g, t) => { T.pill(g, t, s('Mafia') + .02, slam - .1, 'BILLS MAFIA.', 500, 128, '#1546b5', '#fff', -.02); });
  scene(cB6, (g, t) => {       // of course there is a table
    const u = t - slam, up = range(t, cB6 - .05, cB6 + .36), dn = easeIn(range(t, slam - .16, slam)), hitd = u > 0, y = hitd ? .1 + Math.abs(Math.sin(u * 10)) * .3 * Math.exp(-u * 5) : dn > 0 ? lerp(4.2, .7, dn) : lerp(1, 4.2, easeOut(up)), k = E.camAt([[cB6, key([-.4, 1.0, .2], [0, 2.4, 8], 1300, .05)], [slam - .16, key([0, 1.0, 0], [.1, 3.4, 8], 1330, -.03)], [slam, key([.1, 1.0, .5], [.1, 1.5, 8], 1400, .02)], [cC1, key([0, 1.05, 1.5], [.1, 1.35, 8], 1500, -.02)]], t);
    world(g, t, k, { light: 'day', st: { ex: 1, pal: [mixP(0)], ribbon: hitd ? 'EVERY. SINGLE. TIME.' : 'TABLE SPOTTED' }, sh: shake(t, [[slam, 115, .7]]) }, () => {
      A(.1, 8, 2.1, g => D.table(g, hitd ? easeOut(clamp(u / .1)) : 0, t), { sh: .5 });
      A(lerp(-1.4, 0, up), 7.9, 2.5, g => { g.save(); g.translate(0, -400); g.rotate(hitd ? 0 : lerp(-.5, .35, up)); g.translate(0, 400); C.buffalo(g, { t, run: hitd ? 0 : t * 3, look: [0, 0], brow: hitd ? .2 : 1, squint: hitd ? .25 : 0, calm: hitd, mouth: hitd ? 'grin' : 'shout' }); g.restore(); if (hitd) F.stars(g, t, 260, -830, 170, 1.3); }, { y, sh: .4 });
      for (let i = 0; i < 11; i++) { const x = (i - 5) * .95, z = 11.5 + (i % 3) * 1.1; if (i % 3 === 2) A(x, z, 2.5, bfr(t, i), { sh: .3, y: Math.abs(Math.sin(t * 9 + i)) * .3 }); else A(x, z, 2.05, H_('bfan', { t, seed: i, skin: ['#f0c096', '#9a623e', '#d9a273'][i % 3], num: ['17', '78', '34'][i % 3], armsTop: true, hl: [-200, -820], hr: [200, -820], cl: 0, cr: 0, face: { eye: 1.2, look: [0, 0], brow: .3, mouth: 'shout' } }), { y: Math.abs(Math.sin(t * 10 + i * 1.7)) * .35, sh: .24 }); }
    });
    if (hitd) { const p = scr(.1, .7, 8); if (u < .14) F.burst(g, p.x, p.y, 430 * easeOut(u / .1), t, '#ffd23f', 15); planks(g, t, slam, p, 20, 12); F.dust(g, t, slam, p.x, p.y + 120, 270, 11, '#f4efe2', .8); }
  }, (g, t) => { T.pill(g, t, s('Mafia') + .02, slam - .1, 'BILLS MAFIA.', 500, 128, '#1546b5', '#fff', -.02); T.comic(g, t, slam, .55, 'CRUNCH!', 620, 520, 140, '#ffd23f', .1); });

  // ================= 2 — RAIDERS v BRONCOS =================
  const cC2 = s("Denver's") - .28, cC3 = s("There's") - .14, cC4 = s('just') + .28, cC5 = s('Nobody') - .08, toss = s('Broncos') + .28, cC6 = toss + .55, brd = cC6 + .5, cC7 = brd + .55, hatOn = cC7 + .62, cD1 = s('Rams') - .2;
  const sabre = (x, y, r, sk) => g => { g.save(); g.translate(x, y); g.rotate(r); C.pth(g, [[-20, 0], [-26, -220, 40, -380], [70, -200, 22, 0]]); C.ink(g, '#d3dce9', 12); C.rr(g, -64, -14, 128, 30, 12); C.ink(g, '#ffc531', 10); g.restore(); C.gripFingers(g, x, y - 6, 1, sk, .75); };
  scene(cC1, (g, t) => {       // the most intimidating walk in football
    const u = t - cC1, r = t * 1.9, k = E.camAt([[cC1, key([-1.0, .45, .8], [0, 2.1, 8], 1450, .07)], [cC2, key([.3, .5, 2.2], [0, 2.0, 8], 1500, -.03)]], t);
    world(g, t, k, { light: 'dusk', st: { ex: .8, pal: [mixP(14)], ribbon: 'ARRR. ARRR. ARRR.' }, sh: shake(t, [0, .27, .53, .8].map(q => [cC1 + .1 + q, 22, .2])) }, () => {
      for (const [i, n, x, z, h] of [[0, 'raider', 0, 8, 2.3], [1, 'raider2', -1.65, 9.2, 2.2], [2, 'raider3', 1.65, 9.2, 2.15], [3, 'raider3', -3.3, 11.5, 2.2], [4, 'raider', 3.3, 11.5, 2.2], [5, 'raider2', .8, 13, 2.2]]) A(x, z - u * .9, h, H_(n, { t, seed: i * 2, walk: r + i * .12, armsTop: true, armW: 90, hr: i ? [250, -640 + 30 * Math.sin(t * 5 + i)] : [270, -760], cr: 1, hl: [-245, -310], cl: 1, face: { look: [0, 0], brow: 1.3, squint: .2, mouth: i % 2 ? 'teeth' : 'smirk' }, over: sabre(i ? 250 : 270, i ? -640 + 30 * Math.sin(t * 5 + i) : -760, .25 + .1 * Math.sin(t * 5 + i), K[n].skin) }), { sh: .26 });
    });
    for (let i = 0; i < 5; i++) { const p = scr((i - 2) * 1.3, 0, 7.4); F.dust(g, t, cC1 + .1 + i * .24, p.x, p.y, 90, 6, '#b9aecb', .6); }
  }, (g, t) => T.pill(g, t, cC1 + .1, cC2, 'LAS VEGAS', 470, 74, '#17131f', '#d5dbe8', -.012));
  scene(cC2, (g, t) => {       // grand theft bronco
    const u = t - cC2, th = clamp(range(t, cC2 + .1, cC2 + .5)), on = th >= 1, tug = on ? Math.sin(t * 11) * .12 : 0, k = E.camAt([[cC2, key([.6, 1.1, .4], [.1, 1.95, 8], 1400, -.05)], [cC3, key([-.3, 1.15, 1.2], [.1, 1.9, 8], 1450, .03)]], t);
    world(g, t, k, { light: 'gold', st: { ex: .7, pal: [mixP(12)], ribbon: 'DENVER STABLES' } }, () => {
      QA(t, .75, 8.2, 2.15, { kind: 'horse', seed: 1, brow: on ? .5 : -.1, squint: on ? .35 : .15, look: [on ? -.7 : .2, on ? .3 : 0], mouth: 'flat', tilt: tug * .4 }, { sh: .34 });
      for (const [x, z, i, f] of [[3.0, 12, 2, 1], [-2.7, 12.6, 3, 0], [.4, 15, 4, 1]]) QA(t, x, z, 2.1, { kind: 'horse', seed: i * 2, look: [f ? .7 : .7, 0], brow: 0, squint: .2 }, { flip: !!f });
      A(-1.35 - tug, 7.6, 2.1, H_('raider3', { t, seed: 4, armsTop: true, stance: 40, crouch: on ? .9 : .2, lean: on ? -.28 + tug : .1, hl: on ? [10, -420] : [-150, -900 + 40 * Math.sin(t * 20)], hr: on ? [160, -470] : [180, -560], cl: 1, cr: 1, face: { look: [.8, -.3], brow: on ? 1 : .4, mouth: on ? 'teeth' : 'grin', sweat: on } }), { sh: .26 });
      A(-.6, 11, 2.1, H_('raider', { t, seed: 6, armsTop: true, run: t * 2.6, dir: 1, hl: [-150, -800], hr: [180, -820], cl: 0, cr: 0, face: { look: [.8, 0], brow: .3, mouth: 'grin' } }), { sh: .24 });
    });
    const a = scr(-1.35 + .33 - tug, .98, 7.6), b = scr(lerp(-1.3, 1.45, easeOut(th)), lerp(2.2, 1.55, th) + Math.sin(th * Math.PI) * .9, 8); lasso(g, t, a.x, a.y, b.x, b.y, lerp(60, 92, th));
  }, (g, t) => { T.comic(g, t, cC2 + .5, .55, 'GOTCHA!', 660, 520, 110, '#ffd23f', .08); });
  const heroRider = (t, o = {}) => rider('raider', { t, seed: 2, hl: [-250, -850 + 40 * Math.sin(t * 13)], hr: [250, -850 - 40 * Math.sin(t * 13)], cl: 1, cr: 1, tilt: Math.sin(t * 7) * .1, face: { look: [0, 0], brow: .2, mouth: 'grin' }, ...o });
  scene(cC3, (g, t) => {       // celebrating a little early
    const k = E.camAt([[cC3, key([-.5, 1.6, .5], [-.1, 2.35, 8], 1400, .04)], [cC4, key([.1, 1.7, 1.4], [-.1, 2.3, 8], 1450, -.02)]], t);
    world(g, t, k, { light: 'gold', st: { ex: 1, pal: [mixP(14)], ribbon: 'MISSION ACCOMPLISHED' } }, () => {
      QA(t, -.35, 8, 2.15, { kind: 'horse', seed: 1, look: [0, 0], brow: .1, squint: .45, mouth: 'flat', rider: heroRider(t) });
      for (const [x, z, n, i] of [[-2.7, 11, 'raider2', 3], [2.2, 11.4, 'raider3', 4]]) QA(t, x, z, 2.1, { kind: 'horse', seed: i, brow: .1, squint: .4, look: [0, 0], rider: rider(n, { t, seed: i, hl: [-240, -800], hr: [240, -800], cl: 1, cr: 1, face: { mouth: 'grin', brow: .2 } }) });
    }); F.confetti(g, t, cC3 - .3, 60, ['#c3cbd8', '#2b2f3a', '#fff']);
  }, (g, t) => { const p = scr(-.45, 2.9, 8); T.bubble(g, t, cC3 + .06, cC4 + .02, 'TOO EASY!', 600, 520, p.x + 60, p.y - 30, 100); });
  scene(cC4, (g, t) => {       // the problem
    const w = cC4 + .3, k = E.camAt([[cC4, key([.45, 2.2, 5.0], [.5, 2.12, 8], 1550, 0)], [cC5, key([.5, 2.05, 5.7], [.5, 2.1, 8], 1650, .05)]], t), p = P(t, [[-1, { look: [0, 0], brow: .1, squint: .45, eye: 1 }], [w, { look: [0, 0], brow: 1.5, squint: .22, eye: 1.05 }, .3]], .3);
    world(g, t, k, { light: LT('gold', 'storm', smooth(range(t, w, cC5)) * .7), st: { ex: .3, pal: [mixP(12)], ribbon: '...' }, sh: t > w ? { sx: wob(t, 1, 22) * 7, sy: wob(t, 2, 22) * 7, r: 0 } : undefined }, () => QA(t, -.35, 8, 2.15, { kind: 'horse', seed: 1, ...p, steam: t > w, mouth: t > w + .15 ? 'teeth' : 'flat', rider: heroRider(t) }));
    if (t > w) F.speedLines(g, t, .3 * range(t, w, w + .2), W / 2, 900, '#fff', 40, 560);
  });
  scene(cC5, (g, t) => {       // the Broncos find out
    const u = t - cC5, off = t > toss, k = E.camAt([[cC5, key([.7, .7, -.6], [0, 2.5, 9], 1330, -.07)], [toss, key([-.5, .75, 0], [0, 2.6, 9], 1360, .06)], [cC6, key([-.6, .8, -.8], [0, 4.6, 9], 1250, -.04)]], t), osc = i => .5 + .5 * Math.sin(u * 12.5 + i * 1.9);
    world(g, t, k, { light: 'gold', st: { ex: 1, pal: [mixP(12)], ribbon: 'YEEEE-HAAAW' }, sh: { sx: wob(t, 1, 18) * 13, sy: wob(t, 2, 22) * 18, r: 0 } }, () => {
      for (const [i, x, z, n, f] of [[0, -.3, 9, 'raider', 0], [1, -3.0, 12.5, 'raider2', 0], [2, 3.1, 12.2, 'raider3', 1]]) { const b = off && t < toss + .25 ? 1 : osc(i); QA(t, x, z, 2.15, { kind: 'horse', seed: i, ...(b > .5 ? { buck: (b - .5) * 2 } : { rear: (1 - b * 2) }), mouth: b > .5 ? 'teeth' : 'shout', brow: 1.4, look: [0, 0], steam: 1, rider: off ? undefined : rider(n, { t, seed: i, hl: [-330, -760 + 90 * Math.sin(t * 24)], hr: [330, -760 - 90 * Math.sin(t * 22)], cl: 0, cr: 0, fl: [-60 * osc(i), 90 * osc(i)], fr: [60 * osc(i), 60], lean: -.45 + .9 * b, face: { eye: 1.6, look: [0, 0], brow: -1, mouth: 'shout' } }) }, { flip: !!f, y: b * .45 }); }
      const pr = n => H_(n, { t, armsTop: true, hl: [-300, -700 + 60 * Math.sin(t * 25)], hr: [300, -700 - 60 * Math.sin(t * 25)], cl: 0, cr: 0, fl: [-60, 50], fr: [60, 80], face: { eye: 1.7, look: [0, 0], brow: -1, mouth: 'shout' } });
      flung(t, toss, -.5, 8.6, .9, 9.5, .6, 2.1, pr('raider'), 8, 1.9); flung(t, toss + .05, -3, 12, 1.2, 10, -5, 2.1, pr('raider2'), -9, 1.9); flung(t, toss + .1, 3, 12, -.8, 11, -3, 2.1, pr('raider3'), 7, 1.9);
    });
    for (let i = 0; i < 9; i++) { const p = scr([-.3, -3, 3.1][i % 3], 0, [9, 12.5, 12.2][i % 3]); F.dust(g, t, cC5 + i * .19, p.x, p.y, 170, 8, '#e2c9a0', .5); F.kickGrass(g, t, cC5 + i * .19, p.x, p.y, 1.1, 9); }
  }, (g, t) => T.comic(g, t, toss, .5, 'YEET!', 700, 640, 150, '#ff9a4a', .1));
  const hatFn = g => { g.save(); g.translate(0, 420); C.HATS.pirate.front(g, { hatCol: '#20232c', hatBand: '#c3cbd8' }); g.restore(); };
  const stuck = (g, t) => { g.save(); g.translate(0, -1330); g.scale(1.55, 1.55); const k = Math.sin(t * 12); for (const d of [-1, 1]) D.tube(g, [[d * 60, -10], [d * 92 + 20 * k * d, 120], [d * 74 + 46 * k, 236]], 62, '#565d6e', 20); for (const d of [-1, 1]) { C.pth(g, [[d * 74 + 46 * k - 56, 220], [d * 74 + 46 * k + 50, 220], [d * 74 + 46 * k + 62, 280], [d * 74 + 46 * k - 60, 280]]); C.ink(g, '#17131f', 13); } C.ell(g, 0, 0, 150, 78); C.ink(g, '#565d6e', 16); g.restore(); };
  scene(cC6, (g, t) => {       // touchdown, technically
    const u = t - brd, q = range(t, cC6 - .15, brd), k = E.camAt([[cC6, key([-3.2, 9.5, 2], [-.6, 12.2, 32], 1350, .07)], [brd, key([0, 7.5, 9], [0, 10.0, 32], 1400, 0)], [cC7, key([0, 7, 14], [0, 9.6, 32], 1500, -.02)]], t);
    world(g, t, k, { light: 'gold', tufts: false, st: { ex: 1, pal: [mixP(12)], ribbon: 'MILE HIGH' }, sh: shake(t, [[brd, 105, .6]]) }, () => {
      A(0, 32, 7.4, g => { g.save(); if (u > 0) g.rotate(Math.sin(u * 22) * .03 * Math.exp(-u * 3)); Q.bigBoard(g, 'RAIDERS 0', 'HORSES 1', t, u); if (u > 0) stuck(g, t); g.restore(); }, { sh: .4 });
      if (u < 0) A(lerp(-5.5, 0, q), lerp(13, 31.4, q), 2.6, g => { g.save(); g.translate(0, -400); g.rotate(q * 11); g.translate(0, 400); C.human(g, { ...K.raider, t, armsTop: true, hl: [-300, -700], hr: [300, -700], cl: 0, cr: 0, fl: [-60, 50], fr: [60, 80], face: { eye: 1.7, look: [0, 0], brow: -1, mouth: 'shout' } }); g.restore(); }, { y: 6 + Math.sin(q * 2.2) * 4.2, sh: 0 });
      else A(.7 + u * .9, 31, 3.2, g => { g.save(); g.rotate(u * 5); hatFn(g); g.restore(); }, { y: 10.5 + u * 5.5 - u * u * 6, sh: 0 });
    });
    if (u > 0) { const p = scr(0, 9.5, 31.8); if (u < .13) F.burst(g, p.x, p.y, 420 * easeOut(u / .1), t, '#ffd23f', 15); F.sparks(g, t, p.x, p.y, 260, 7); for (let i = 0; i < 26; i++) { const a = hash1(i, 2) * TAU, v = 380 + 700 * hash1(i, 3), x = p.x + Math.cos(a) * v * u, y = p.y + Math.sin(a) * v * u + 900 * u * u; g.save(); g.translate(x, y); g.rotate(u * 12 + i); C.pth(g, [[-26, 18], [0, -30], [24, 16]]); C.ink(g, i % 3 ? '#2b3048' : '#ffd23f', 7); g.restore(); } }
  }, (g, t) => { T.comic(g, t, brd, .5, 'KRRRZT!', 640, 560, 128, '#6fe3ff', .08); });
  scene(cC7, (g, t) => {       // the hat takes its time
    const f = range(t, cC7 - .1, hatOn), on = t > hatOn, u = t - hatOn, k = E.camAt([[cC7, key([.3, 1.7, 3.2], [.35, 2.55, 8], 1420, -.02)], [cD1, key([.4, 1.75, 4.1], [.42, 2.4, 8], 1520, .02)]], t), hx = -.35 + 2.15 * .4, bump = on ? Math.exp(-u * 9) * Math.sin(u * 30) * 30 : 0;
    world(g, t, k, { light: 'gold', st: { ex: .9, pal: [mixP(12)], ribbon: 'NICE HAT' } }, () => {
      A(-3.4, 32, 6.6, g => { Q.bigBoard(g, 'RAIDERS 0', 'HORSES 1', t, 1 + t - brd); stuck(g, t); }, { sh: .4 });
      QA(t, -.35, 8, 2.15, { kind: 'horse', seed: 1, hl: bump, look: on ? [0, 0] : [Math.sin(t * 5) * .5, -.9], brow: on ? .5 : 0, squint: on ? .35 : 0, mouth: on ? 'smirk' : 'flat', headOver: on ? g => { g.save(); g.translate(0, -165); g.rotate(-.12); g.scale(.92, .92); g.translate(0, -100); hatFn(g); g.restore(); } : undefined });
      if (!on) A(hx + Math.sin(t * 6) * .42 * (1 - f), 7.9, 2.0, g => { g.save(); g.rotate(Math.sin(t * 6 + 1) * .5 * (1 - f)); hatFn(g); g.restore(); }, { y: lerp(4.9, 2.62, f), sh: 0 });
      QA(t, 3.1, 12.5, 2.1, { kind: 'horse', seed: 3, look: [.7, 0], mouth: 'grin', brow: .2 }, { flip: true });
    }); if (on) F.stars(g, t, ...(q => [q.x, q.y])(scr(hx, 3.2, 8)), 150, .9 * Math.exp(-u * 3));
  }, (g, t) => T.stamp(g, t, cC7 + .1, cD1 + .02, 'BAD IDEA.', 500, 520, 128, -.05));

  // ================= 3 — RAMS v TEXANS. THE STADIUM LOSES. =================
  const cD2 = s('Texans') + .3, cD3 = e('headbutt') - .12, cD4 = cD3 + .62, hitH = s('stadium') - .22, cD5 = hitH, cD6 = s('loses') + .1, cE1 = s('Jacksonville') - .14; CR = hitH;
  const pawD = (t, x) => { const p = scr(x, 0, 8); for (let i = 0; i < 4; i++) F.dust(g_, t, cD1 + i * .36, p.x, p.y, 80, 5, '#d9c9a4', .4); }; let g_;
  scene(cD1, (g, t) => {
    g_ = g; const u = t - cD1, k = E.camAt([[cD1, key([-1.6, .55, .6], [.1, 1.75, 8.4], 1300, .06)], [cD2, key([1.1, .55, 1.5], [0, 1.65, 8.4], 1360, -.05)]], t);
    world(g, t, k, { light: LT('gold', 'storm', .35), wind: 1, st: { ex: .15, pal: [mixP(29), mixP(29, 8), mixP(8)], ribbon: 'RAMS vs TEXANS' }, sh: shake(t, [[cD1 + .5, 14, .2], [cD1 + .95, 16, .2], [cD1 + 1.35, 18, .2]]) }, () => {
      QA(t, -1.85, 8.4, 2.35, { kind: 'ram', seed: 1, paw: t * 2.3, look: [.8, 0], brow: 1.3, squint: .15, mouth: 'teeth', steam: 1 }); QA(t, 1.85, 8.4, 2.45, { kind: 'longhorn', seed: 2, paw: t * 2.3 + .5, look: [.8, 0], brow: 1.3, squint: .15, mouth: 'flat', steam: 1 }, { flip: true });
      A(0, 34, 6.2, g => { Q.bigBoard(g, 'RAIDERS 0', 'HORSES 1', t, 4); stuck(g, t); }, { sh: .4 });
    });
    for (const x of [-1.3, 1.3]) pawD(t, x); for (let i = 0; i < 3; i++) { const q = ((t * .35 + i / 3) % 1); const p = scr(-4 + 8 * q, .25 + .12 * Math.abs(Math.sin(t * 9 + i)), 6 + i * 1.5); g.save(); g.translate(p.x, p.y); g.rotate(t * 5 + i); g.strokeStyle = '#8a6a3a'; g.lineWidth = 6; for (let j = 0; j < 7; j++) { C.ell(g, 0, 0, p.s * .24, p.s * (.05 + .03 * j), j * .5); g.stroke(); } g.restore(); }
  }, (g, t) => { T.pill(g, t, cD1 + .1, cD2 - .1, 'LOS ANGELES', 470, 62, '#1f55c0', '#ffc531', -.012); T.pill(g, t, s('Texans') - .05, cD2 - .02, 'HOUSTON', 570, 62, '#17305f', '#ff7a72', .012); });
  const stare = (g, t, k, u, a, b, dir) => { const A0 = a < 500 ? -100 : a, B0 = a < 500 ? b : H + 100; g.save(); g.beginPath(); g.rect(-100, A0, W + 200, B0 - A0); g.clip(); const gr = g.createLinearGradient(0, A0, 0, B0); (k === 'ram' ? ['#1f55c0', '#ffd98a'] : ['#5a1420', '#ff9a4a']).forEach((c, i) => gr.addColorStop(i, c)); g.fillStyle = gr; g.fillRect(-100, A0, W + 200, B0 - A0); F.speedLines(g, t, .2, W / 2, (a + b) / 2, '#fff', 44, 520); const z = 3.0 + .5 * u; g.translate(W / 2 + dir * 30 * u + wob(t, 3, 20) * 5, (a + b) / 2 + wob(t, 4, 20) * 5); g.scale(z * dir, z); g.translate(k === 'ram' ? -330 : -330, k === 'ram' ? 636 : 616); Q.quad(g, { kind: k, t, seed: k === 'ram' ? 1 : 2, look: [.15, 0], brow: 1.4, squint: .18 + .12 * u, dart: .03, mouth: 'teeth', steam: 1 }); g.restore(); };
  scene(cD2, (g, t) => { const u = range(t, cD2, cD3), off = easeOut(range(t, cD2 - .02, cD2 + .16)); g.fillStyle = '#05060f'; g.fillRect(-100, -100, W + 200, H + 200); g.save(); g.translate(-(1 - off) * W, 0); stare(g, t, 'ram', u, 330, 850, 1); g.restore(); g.save(); g.translate((1 - off) * W, 0); stare(g, t, 'longhorn', u, 870, 1530 - 140, -1); g.restore(); g.fillStyle = '#ffd23f'; g.fillRect(-100, 850, W + 200, 20); });
  scene(cD3, (g, t) => {       // full speed
    const u = t - cD3, gap = lerp(3.3, 2.1, easeIn(range(t, cD3, cD4)) * .5 + .5 * range(t, cD3, cD4)), k = E.camAt([[cD3, key([-1.2, .5, .2], [0, 1.7, 9], 1050, -.09)], [cD4, key([.4, .5, 1.6], [0, 1.7, 9], 1200, .05)]], t);
    world(g, t, k, { light: LT('gold', 'storm', .55), wind: 1.6, st: { ex: .1, still: true, pal: [mixP(29), mixP(29, 8), mixP(8)], ribbon: 'BRACE!' }, sh: { sx: wob(t, 1, 24) * 22, sy: wob(t, 2, 26) * 28, r: 0 } }, () => { QA(t, -gap, 9, 2.4, { kind: 'ram', seed: 1, run: t * 4.2, hl: 90, look: [.9, .1], brow: 1.5, mouth: 'shout', tilt: .2 }); QA(t, gap, 9, 2.5, { kind: 'longhorn', seed: 2, run: t * 4.0 + .4, hl: 80, look: [.9, .1], brow: 1.5, mouth: 'shout', tilt: .15 }, { flip: true }); });
    for (let i = 0; i < 12; i++) for (const d of [-1, 1]) { const ti = cD3 - .2 + i * .07, g0 = lerp(3.3, 2.1, clamp((ti - cD3) / (cD4 - cD3))), p = scr(d * (g0 + .7), 0, 9); F.dust(g, t, ti, p.x, p.y, 120, 6, '#d9c9a4', .5); F.kickGrass(g, t, ti, p.x, p.y, 1.1, 7); } F.streaks(g, t, .3, 1); F.streaks(g, t + .5, .2, -1);
  });
  scene(cD4, (g, t) => {       // nothing in the stadium breathes
    const u = range(t, cD4, hitH), ts = cD4 + (t - cD4) * .16, gap = lerp(2.25, 1.5, u), k = E.camAt([[cD4, key([-1.1, 1.0, 1.6], [0, 1.6, 9], 1350, .06)], [hitH, key([.5, 1.0, 3.8], [0, 1.65, 9], 1600, -.03)]], t);
    world(g, t, k, { light: LT('gold', 'storm', .8), crowdT: ts, wind: .1, st: { ex: .02, still: true, pal: [mixP(29), mixP(29, 8), mixP(8)], ribbon: 'OH NO' } }, () => {
      QA(ts, -gap - .05, 9, 2.4, { kind: 'ram', seed: 1, leap: .85, pitch: .12, hl: 70, look: [.9, 0], brow: 1.5, mouth: 'shout', tilt: .22 }, { y: .4 }); QA(ts, gap + .1, 9, 2.5, { kind: 'longhorn', seed: 2, leap: .85, pitch: .12, hl: 60, look: [.9, 0], brow: 1.5, mouth: 'shout', tilt: .15 }, { flip: true, y: .35 });
      A(.02, 8.4, .8, thief({ t: ts, fly: 0, eye: 1.7, look: [Math.sin(t * 22) * .9, 0], brow: -1, dart: 0 }), { sh: .3 });
    });
    for (let i = 0; i < 26; i++) { g.save(); g.translate(60 + 960 * hash1(i, 2) + wob(ts, i, 2) * 14, 560 + 900 * hash1(i, 3) - u * 60); g.rotate(i + u * .7); C.pth(g, [[-14, 5], [0, -12, 14, 4], [0, 8, -14, 5]]); C.ink(g, i % 2 ? '#58b04f' : '#8a6a48', 5); g.restore(); } g.save(); g.globalAlpha = .16; g.fillStyle = '#1b2a6a'; g.fillRect(-60, -60, W + 120, H + 120); g.restore(); F.speedLines(g, 1, .25, W / 2, 900);
  });
  scene(cD5, (g, t) => {       // the stadium loses
    const u = t - hitH, ck = easeOut(range(t, hitH, hitH + .45)), k = E.camAt([[cD5, key([0, 1.2, 1.4], [0, 1.9, 9], 1350, .05)], [cD5 + .25, key([0, 3.4, -9], [0, 5.6, 20], 1000, -.05)], [cD6, key([.6, 3.6, -11], [0, 6.2, 20], 1000, .03)]], t);
    world(g, t, k, { light: LT('gold', 'storm', .6), crackK: ck, wind: 2, st: { ex: 1, pal: ALL, ribbon: 'STRUCTURAL DAMAGE' }, sh: shake(t, [[hitH, 130, 1.0]]), ground: g => { for (const d of [0, .1]) { const r = (u - d) * 46; if (r > 0 && r < 60) { const P1 = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; P1.push([Math.cos(a) * r, .1, 9 + Math.sin(a) * r]); } g.save(); g.globalAlpha = clamp(1 - r / 55); g.lineWidth = 34 * (1 - r / 70); g.strokeStyle = d ? '#ffd23f' : '#fff'; g.beginPath(); let on = 0; for (const q of P1) { const p = proj(...q); if (p.z < 1.2) { on = 0; continue; } on ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); on = 1; } g.stroke(); g.restore(); } } } }, () => {
      const O = { look: [0, 0], eye: 1.7, brow: -1, mouth: 'shout', fl4: 1 }; for (const [d, kd] of [[-1, 'ram'], [1, 'longhorn']]) A(d * (1 + Math.min(u, .6) * 7), 9, 2.4, g => { g.save(); g.translate(0, -350); g.rotate(d * u * 5); g.translate(0, 350); Q.quad(g, { kind: kd, t, seed: d, ...O }); g.restore(); }, { y: .3 + u * 7 - u * u * 8 > 0 ? .3 + u * 7 - u * u * 8 : 0, flip: d > 0, sh: .3 });
      A(0, 34, 6.2, g => { g.save(); g.translate(500, 0); g.rotate(easeIn(range(t, hitH + .15, cD6 + .2)) * 1.25); g.translate(-500, 0); Q.bigBoard(g, 'RAIDERS 0', 'HORSES 1', t, 4); stuck(g, t); g.restore(); }, { sh: .4 });
      for (let i = 0; i < 26; i++) { const x = zig(i * .8) + (i % 2 ? 1 : -1) * (.9 + hash1(i, 4)), z = 4 + i * 1.7, v = 6 + 7 * hash1(i, 5), y = v * (u - i * .012) - 8 * u * u; if (y < 0 || u < .03) continue; A(x * (1 + u), z, .9 + .8 * hash1(i, 6), g => { g.save(); g.rotate(u * 8 * (hash1(i, 7) - .5) * 2); C.pth(g, [[-300, 0], [-240, -260, 40, -240], [330, -200, 280, 40], [0, 150, -300, 0]]); C.ink(g, '#8a5f3c', 20); C.pth(g, [[-290, -20], [-230, -260, 40, -240], [310, -200, 290, -30], [0, -120, -290, -20]]); C.ink(g, '#2c9434', 16); g.restore(); }, { y, sh: .2 }); }
    });
    const p = scr(0, 1.4, 9); if (u < .12) F.burst(g, p.x, p.y, 700 * easeOut(u / .1), t, '#fff', 18); wreck(g, t, hitH + .05, { x: W / 2, y: 1000 }, 22, 3, 1); wreck(g, t, hitH + .25, { x: 200, y: 900 }, 10, 9, .8); wreck(g, t, hitH + .3, { x: 900, y: 900 }, 10, 14, .8); for (let i = 0; i < 9; i++) { const q = scr((i - 4) * 5, 0, 20); F.dust(g, t, hitH + .1 + i * .03, q.x, q.y, 200, 8, '#d9c9a4', .9); } F.flash(g, .8 * Math.exp(-u * 11));
  }, (g, t) => T.comic(g, t, hitH + .04, .55, 'KA-BOOM!', 485, 560, 126, '#ffd23f', -.05));
  scene(cD6, (g, t) => {       // both sorry
    const u = t - cD6, k = E.camAt([[cD6, key([-.5, 1.3, 1.2], [0, 2.1, 9], 1350, .03)], [cE1, key([.3, 1.3, 2.0], [0, 2.0, 9], 1400, -.02)]], t), far_ = cD6 + .62;
    world(g, t, k, { light: LT('gold', 'storm', .5), st: { ex: .1, still: true, pal: ALL, ribbon: t > far_ + .1 ? 'DID YOU FEEL THAT?' : 'CLOSED FOR REPAIRS' }, sh: shake(t, [[far_, 40, .4]]) }, () => {
      const lk = t > far_; QA(t, -1.75, 9, 2.35, { kind: 'ram', seed: 1, dizzy: 1, tilt: Math.sin(t * 4) * .16, look: [lk ? 0 : .7, lk ? -.8 : 0], eye: 1.35, brow: -.8, mouth: 'wob' }); QA(t, 1.75, 9, 2.45, { kind: 'longhorn', seed: 2, dizzy: 1, tilt: -Math.sin(t * 4 + 1) * .14, look: [lk ? 0 : .7, lk ? -.8 : 0], eye: 1.35, brow: -.8, mouth: 'wob' }, { flip: true });
      for (let i = 0; i < 9; i++) A((i - 4) * 1.5, 13 + (i % 3) * 2, 2.0, g => { g.save(); g.rotate((hash1(i, 3) - .5) * 2.4); Q.seat(g, ['#1f55c0', '#d8232f', '#ffc531'][i % 3]); g.restore(); }, { sh: .2 }); A(-6, 33, 6.2, g => { g.save(); g.translate(500, 0); g.rotate(1.3); g.translate(-500, 0); Q.bigBoard(g, 'RAIDERS 0', 'HORSES 1', t, 4); g.restore(); }, { sh: .4 });
    });
    for (let i = 0; i < 3; i++) { const p = scr((i - 1) * 7, 0, 30); F.smoke(g, t + i, p.x, p.y, 1.5, 5, '#8d86a0'); }
  }, (g, t) => { T.stamp(g, t, cD6 + .04, cE1 + .02, 'STADIUM ELIMINATED.', 485, 520, 66, -.03); });

  // ================= 4 — JAGUARS v PANTHERS (v BUFFALO, AGAIN) =================
  const cE2 = s('spend') - .1, cE3 = s('trying') - .06, cE4 = e('other') - .1, tSee = s('sees') + .1, sweep = s('Buffalo', 3) + .28, cE5 = sweep + .95, cF1 = s('Eagles') - .3;
  const clock = (g, t, a, b, y = 500) => { const v = range(t, a, b), m = Math.floor(v * 10), ss = v >= 1 ? 0 : Math.floor((v * 600) % 60); g.save(); g.translate(485, y); g.rotate(-.01); g.fillStyle = '#090c1c'; g.beginPath(); g.roundRect(-190, -72, 380, 144, 24); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.stroke(); g.font = '800 116px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = v >= 1 ? '#ff4b55' : '#ffd23f'; g.fillText(`${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, 0, 6); T.rec(g, 'clock', 'clock', -190, -72, 190, 72); g.restore(); };
  scene(cE1, (g, t) => {       // two bushes. suspicious ones.
    const u = t - cE1, w = clamp(u / (cE2 - cE1)), hop = i => Math.max(0, Math.sin(t * 9 + i * 1.6)), k = E.camAt([[cE1, key([-.4, 1.0, .3], [0, 1.6, 8.5], 1250, -.03)], [cE2, key([.3, 1.0, 1.3], [0, 1.5, 8.5], 1330, .02)]], t);
    world(g, t, k, { light: 'gold', st: { ex: .05, still: true, pal: [mixP(10), mixP(10, 25), mixP(25)], ribbon: 'NOTHING BUT BUSHES' } }, () => {
      for (const [i, x0, x1, kd, d] of [[0, -3.0, -1.55, 'jaguar', 1], [1, 3.0, 1.55, 'panther', -1]]) { const x = lerp(x0, x1, w); A(x, 8.5, 2.3, g => { const c = kd === 'jaguar' ? '#e2a63a' : '#2b2f45', q = Math.sin(t * 7 + i) * 40; D.tube(g, [[-d * 250, -160], [-d * 470, -260, -d * (500 + q * .4), -560 + q]], 46, c); for (const s of [-1, 1]) { C.ell(g, s * 150 + Math.sin(t * 9 + s) * 26, -8 - 40 * Math.max(0, Math.sin(t * 9 + s * 1.5)), 76, 40); C.ink(g, c, 13); } g.translate(0, -56 - hop(i) * 40); Q.bush(g, t, i * 3 + 1, { look: [d * .85, 0], brow: .9, squint: .15 }, i ? '#3a8f55' : '#4aa045'); for (const s of [-1, 1]) { C.circ(g, s * 120, -505, 52); C.ink(g, c, 13); } }, { sh: .4 }); }
      A(-4.6, 17, 1.9, H_('worker', { t, seed: 2, face: { look: [.5, 0], brow: -.4, mouth: 'flat' } }), { sh: .24 });
    });
  }, (g, t) => { T.pill(g, t, cE1 + .08, cE2, 'JAGUARS', 470, 66, '#0f6a74', '#ffd98a', -.012); T.pill(g, t, s('Carolina') - .05, cE2, 'PANTHERS', 572, 66, '#1b1d2e', '#6fc4ff', .012); });
  const shadow = t => smooth(range(t, cE2 + .35, cE2 + .6)) * (1 - smooth(range(t, cE3 - .3, cE3 - .1)));
  scene(cE2, (g, t) => {       // ten minutes, sped up. something large walks past.
    const v = range(t, cE2, cE3), ts = t * 4, st3 = Math.floor(v * 4.99), k = E.camAt([[cE2, key([0, 2.2, 1.5], [0, 4.6, 26], 1150, .02)], [cE3, key([0, 2.2, 3.0], [0, 4.6, 26], 1180, -.02)]], t);
    const Jp = [[-7, 14], [-3.2, 20], [2.5, 12], [-5.5, 28], [-1.8, 13]][st3], Pp = [[6, 24], [3.4, 13], [-3, 26], [5, 18], [1.6, 13]][st3], sh_ = shadow(t);
    world(g, t, k, { light: LT('gold', v > .5 ? 'dusk' : 'day', Math.abs(Math.sin(v * 6)) * .7), crowdT: ts, st: { ex: .1, still: true, pal: [mixP(10, 25)], ribbon: 'STILL HIDING' }, behind: g => { if (sh_ > .02) lurker(g, t, lerp(-30, 34, range(t, cE2 + .3, cE3)), -38, sh_ * .75, 1, { walk: t * 1.1, look: [.5, .3] }); } }, () => {
      const pop = 1 - Math.abs(((v * 4.99) % 1) - .5) * 2, hd = -.6 + Math.min(1, pop * 3) * .6;
      A(Jp[0], Jp[1], 2.6, g => Q.quad(g, { kind: 'jaguar', t, crouch: 1, seed: st3, look: [.9, 0], brow: 1, squint: .1 }), { y: 0, sh: .3 * (hd > -.2) }); A(Pp[0], Pp[1], 2.6, g => Q.quad(g, { kind: 'panther', t, crouch: 1, seed: st3 + 3, look: [.9, 0], brow: 1, squint: .1 }), { flip: true, sh: .3 });
      A(Jp[0] + .7, Jp[1] - .6, 1.7, g => st3 % 2 ? Q.bush(g, ts, 1) : D.table(g, 0, t), { sh: .3 }); A(Pp[0] - .7, Pp[1] - .6, 1.7, g => Q.bush(g, ts, 5), { sh: .3 });
    });
  }, (g, t) => clock(g, t, cE2, cE3 - .14));
  const lurk = (g, t, kd, a, b, u, d) => { g.save(); g.beginPath(); const A0 = a < 500 ? -100 : a, B0 = a < 500 ? b : H + 100; g.rect(-100, A0, W + 200, B0 - A0); g.clip(); const gr = g.createLinearGradient(0, A0, 0, b); (kd === 'jaguar' ? ['#0f6a74', '#ffd98a'] : ['#1b2a5a', '#7cc8f0']).forEach((c, i) => gr.addColorStop(i, c)); g.fillStyle = gr; g.fillRect(-100, A0, W + 200, B0 - A0); g.fillStyle = kd === 'jaguar' ? '#2c9434' : '#1c6a3a'; g.fillRect(-100, b - 46, W + 200, 900); const wig = Math.sin(t * 24) * 12 * clamp(u * 2); g.translate(W / 2 - d * 60 + wig, b - 12); g.scale(.74 * d, .74); Q.quad(g, { kind: kd, t, seed: 3, crouch: .9 + .1 * Math.sin(t * 24), look: [.85, 0], brow: 1.2, squint: .12, mouth: 'grin', claws: 1, pitch: .06 }); g.restore(); };
  scene(cE3, (g, t) => { const u = range(t, cE3, cE4), off = easeOut(range(t, cE3 - .02, cE3 + .14)); g.fillStyle = '#05060f'; g.fillRect(-100, -100, W + 200, H + 200); g.save(); g.translate(-(1 - off) * W, 0); lurk(g, t, 'jaguar', 330, 860, u, 1); g.restore(); g.save(); g.translate((1 - off) * W, 0); lurk(g, t, 'panther', 880, 1420, u, -1); g.restore(); g.fillStyle = '#ffd23f'; g.fillRect(-100, 860, W + 200, 20); });
  scene(cE4, (g, t) => {       // the perfect ambush. and then the ground starts.
    const fz = t < sweep - .1 ? cE4 + (t - cE4) * .22 : t, u = range(t, cE4, sweep), seen = t > tSee, k = E.camAt([[cE4, key([-.9, .8, 1.6], [0, 2.3, 9], 1330, .06)], [tSee, key([0, .9, 2.3], [0, 2.3, 9], 1380, -.01)], [sweep, key([.4, 1.0, 1.4], [0, 2.2, 9], 1300, .02)], [cE5, key([.8, 1.2, -1], [0, 2.4, 9], 1250, -.02)]], t), hv = t > sweep;
    const X = q => -17 + (t - sweep + .55) * 21 - q;
    world(g, t, k, { light: 'gold', wind: hv ? 1.6 : .2, st: { ex: hv ? 1 : .05, still: !hv, pal: [hv ? mixP(0) : mixP(10, 25)], ribbon: hv ? 'BUFFALO. AGAIN.' : seen ? '...' : 'AMBUSH!' }, sh: seen ? { sx: wob(t, 1, 22) * (hv ? 24 : 9), sy: wob(t, 2, 25) * (hv ? 30 : 15), r: 0 } : undefined }, () => {
      const ex = seen ? { look: [0, 0], eye: 1.7, brow: -1, mouth: 'o', roar: 0 } : { look: [.8, 0], brow: 1.3, roar: 1 };
      if (t < sweep + .1) { const y = 1.15 + Math.sin(u * 2.2 + .4) * .45; QA(fz, lerp(-2.4, -1.45, u), 9, 2.15, { kind: 'jaguar', leap: 1, claws: 1, pitch: -.12, seed: 1, ...ex, look: seen ? [-.9, .1] : [.8, 0] }, { y }); QA(fz, lerp(2.4, 1.45, u), 9, 2.15, { kind: 'panther', leap: 1, claws: 1, pitch: -.12, seed: 2, ...ex, look: seen ? [.95, .1] : [.8, 0] }, { flip: true, y }); }
      else { const PN = { fl4: 1, eye: 1.7, brow: -1, mouth: 'shout', look: [0, 0] }; flung(t, sweep + .1, -1.2, 8.4, 3.2, 8, -.6, 2.1, g => Q.quad(g, { kind: 'jaguar', t, ...PN }), 8, 1.2); flung(t, sweep + .16, 1.2, 8.4, 2.4, 9.5, .8, 2.1, g => Q.quad(g, { kind: 'panther', t, seed: 3, ...PN }), -9, 1.2); }
      for (let i = 0; i < 58; i++) { const x = X(20 * hash1(i, 31)), z = 6.2 + 11 * hash1(i, 32); if (x < -15 || x > 17) continue; A(x, z, 2.7 + .4 * hash1(i, 34), bfr(t, i), { y: Math.abs(Math.sin(t * 13 + i)) * .35, sh: .36 }); }
    });
    if (hv) { for (let i = 0; i < 26; i++) { const ti = sweep - .15 + i * .04, p = scr((hash1(i, 4) - .5) * 9 + 1, 0, 5 + 4 * hash1(i, 5)); F.dust(g, t, ti, p.x, p.y, 230, 9, '#e2d2b4', .8); } const q = range(t, sweep + .3, cE5); for (let i = 0; i < 26; i++) { const r = (190 + 170 * hash1(i, 3)) * easeOut(q * 1.6), x = -40 + 1160 * hash1(i, 1), y = 560 + 1100 * hash1(i, 2); C.circ(g, x + Math.sin(t * 3 + i) * 26, y, Math.max(1, r)); g.fillStyle = i % 3 ? '#e2d2b4' : '#d2bf9c'; g.globalAlpha = clamp(q * 3) * .97; g.fill(); g.globalAlpha = 1; } F.streaks(g, t, .25, 1); }
  }, (g, t) => { if (t > sweep) T.comic(g, t, sweep + .1, .7, 'NOT AGAIN!', 485, 540, 116, '#6aa8ff', -.05); });
  scene(cE5, (g, t) => {       // the dust settles. he's still chewing.
    const q = range(t, cE5, cE5 + .5), k = E.camAt([[cE5, key([.2, 1.2, 1.0], [0, 1.8, 8.5], 1350, -.02)], [cF1, key([0, 1.25, 1.8], [0, 1.7, 8.5], 1400, .01)]], t);
    world(g, t, k, { light: 'gold', st: { ex: .6, pal: [mixP(0)], ribbon: 'BUFFALO 2, CATS 0' } }, () => {
      A(-.3, 8.5, 2.9, g => C.buffalo(g, { t, run: 0, calm: 1, chew: 1, eye: 1, squint: .5, brow: 0, look: [0, .05], headOver: g => { Q.bib(g); } }), { sh: .42 });
      A(-2.3, 10.5, 1.9, g => { for (const s of [-1, 1]) D.tube(g, [[s * 70, 0], [s * 90, -160 + 20 * Math.sin(t * 5 + s)], [s * 80, -260]], 60, '#e2a63a'); C.ell(g, 0, 0, 250, 60); C.ink(g, '#7a5a38', 14); }, { sh: 0 }); A(2.2, 10.5, 1.9, g => { for (const s of [-1, 1]) D.tube(g, [[s * 70, 0], [s * 90, -170 + 20 * Math.sin(t * 6 + s)], [s * 80, -270]], 60, '#2b2f45'); C.ell(g, 0, 0, 250, 60); C.ink(g, '#7a5a38', 14); }, { sh: 0 });
    });
    for (let i = 0; i < 20; i++) { g.globalAlpha = (1 - q) * .95; C.circ(g, -40 + 1160 * hash1(i, 1) + (hash1(i, 1) - .5) * 700 * q, 560 + 1100 * hash1(i, 2) - 200 * q, 210 + 170 * hash1(i, 3)); g.fillStyle = i % 3 ? '#e2d2b4' : '#d2bf9c'; if (q < 1) g.fill(); g.globalAlpha = 1; }
  });

  // ================= 5 — EAGLES v RAVENS (one of them isn't fighting) =================
  const cF2 = s('control') + .2, cF3 = s('But') - .1, cF4 = s("They're") - .12, cF5 = s('trophy') - .1, cG1 = s('Giants') - .24;
  const dog = (t, i) => { const a = t * (1.5 + .5 * hash1(i, 1)) + i * 1.7, r = 4 + 5 * hash1(i, 2); return { x: Math.cos(a) * r, y: 9 + 7 * hash1(i, 3) + Math.sin(a * 1.6) * 2, z: 24 + Math.sin(a) * 7, d: -Math.sin(a) }; };
  const feathers = (g, t, n = 22) => { for (let i = 0; i < n; i++) { const q = (t * (.25 + .2 * hash1(i, 1)) + hash1(i, 2)) % 1; g.save(); g.translate(1080 * hash1(i, 3) + Math.sin(t * 3 + i) * 50, -60 + 2000 * q); g.rotate(Math.sin(t * 3 + i) * .9 + i); C.pth(g, [[-34, 0], [0, -18, 40, 0], [0, 18, -34, 0]]); C.ink(g, i % 2 ? '#2b2340' : '#0f6a57', 6); g.restore(); } };
  scene(cF1, (g, t) => {       // the squadron comes over the roof
    const u = range(t, cF1 - .2, cF2), k = E.camAt([[cF1, key([1.4, 1.2, -3], [0, 15, 36], 1200, .09)], [cF2, key([-.6, 1.3, 1], [0, 17, 32], 1300, -.05)]], t);
    world(g, t, k, { light: 'gold', st: { ex: 1, pal: [mixP(18)], ribbon: 'FLY FLY FLY' }, sky: g => sun(g, 30, 74, 7) }, () => {
      for (let i = 0; i < 17; i++) { const r = Math.ceil(i / 2), d = i % 2 ? -1 : 1; A(d * r * 2.7 + Math.sin(t * 2 + i) * .3, lerp(54, 17, u) + r * 2.4, 5, g => C.eagle(g, { t, seed: i * .6, rate: 10, dive: .25, look: [0, .3], brow: 1.1, scream: i % 3 === 0 }), { y: lerp(27, 12, u) + r * .8 + Math.sin(t * 3 + i) * .4, sh: 0 }); }
    }); F.streaks(g, t, .15, 1);
  }, (g, t) => T.pill(g, t, cF1 + .15, cF2 + .1, 'PHILADELPHIA', 470, 70, '#0f6a57', '#fff', -.012));
  const ram_ = cF2 + .42;
  scene(cF2, (g, t) => {       // inside the dogfight
    const u = t - cF2, k = E.camAt([[cF2, key([-3, 13, 6], [0, 14, 22], 1250, -.12)], [cF3, key([3, 13.6, 8], [0, 13.6, 22], 1350, .1)]], t), hit = t > ram_;
    world(g, t, k, { light: 'gold', tufts: false, post: false, st: { ex: 1, pal: [mixP(18, 4)], ribbon: 'EAGLES IN CONTROL' }, sh: shake(t, [[ram_, 46, .35]]) }, () => {
      for (let i = 0; i < 16; i++) { const p = dog(t, i); A(p.x, p.z, i % 2 ? 2.9 : 3.6, g => i % 2 ? D.raven(g, { t, seed: i, rate: 20, eye: 1.4, brow: -.8, caw: .8, look: [p.d * .6, 0] }) : C.eagle(g, { t, seed: i, rate: 14, brow: 1.2, scream: 1, look: [p.d * .6, 0] }), { y: p.y, sh: 0 }); }
      const q = clamp((t - cF2) / .42), v = Math.max(0, t - ram_); A(lerp(-5, -.6, easeIn(q)) + v * 1.5, 18, 4.6, g => C.eagle(g, { t, seed: 3, dive: hit ? 0 : .9, rate: 14, brow: 1.3, scream: 1, look: [.8, 0], tilt: .15 }), { y: lerp(18, 13, easeIn(q)) + v * 1.4, sh: 0, rot: hit ? 0 : .3 });
      A(1.2 + v * 9, 18.2, 3.2, g => { g.save(); g.translate(0, -400); g.rotate(v * 12); g.translate(0, 400); D.raven(g, { t, seed: 5, rate: 22, eye: 1.6, brow: -1, caw: 1, look: [-.8, 0] }); g.restore(); }, { y: 12.6 + v * 5, sh: 0 });
    }); if (hit && t < ram_ + .14) { const p = scr(.6, 14, 18); F.burst(g, p.x, p.y, 260, t, '#ffd23f', 13); } feathers(g, t, 26);
  }, (g, t) => { T.comic(g, t, ram_, .5, 'WHAP!', 640, 560, 140, '#4fe0a0', .1); });
  scene(cF3, (g, t) => {       // meanwhile, at ground level
    const u = range(t, cF3, cF4), stp = Math.floor(t * 3.2) / 3.2, kx = lerp(-1.9, .9, u), k = E.camAt([[cF3, key([-1.6, .55, 2.6], [-1.5, 1.35, 8], 1500, .03)], [cF4, key([.7, .55, 2.9], [.8, 1.3, 8], 1500, -.02)]], t);
    world(g, t, k, { light: 'gold', st: { ex: 1, pal: [mixP(18, 4)], ribbon: 'LOOK UP HERE!' } }, () => {
      A(kx, 8, 1.35, thief({ t, walk: t * 1.6, dir: 1, squash: .18 + .1 * Math.sin(t * 20), look: [t % 1.1 < .55 ? .9 : -.9, 0], eye: 1.15, brow: .7, lean: .1 }), { sh: .3 });
      for (let i = 0; i < 13; i++) { const p = dog(t, i); A(p.x * 1.1, p.z + 6, i % 2 ? 2.8 : 3.4, g => i % 2 ? D.raven(g, { t, seed: i, rate: 20, eye: 1.3, brow: 1, caw: .8 }) : C.eagle(g, { t, seed: i, rate: 14, brow: 1.2, scream: 1 }), { y: p.y - 3.4, sh: 0 }); }
      flung(t, cF3 + .7, 2.2, 11, .4, 0, 0, 2.2, g => D.raven(g, { t, eye: 1.6, brow: -1, caw: 1 }), 0, 6); A(-3.6, 13, 2.2, g => { g.save(); g.translate(0, -200); g.rotate(1.5); g.translate(0, 300); D.raven(g, { t, fly: 0, eye: 1.3, brow: -1 }); g.restore(); F.stars(g, t, -200, -500, 170, 1.4); }, { sh: .3 });
    }); feathers(g, t, 12);
  }, (g, t) => { const p = scr(lerp(-1.9, .9, range(t, cF3, cF4)), 1.15, 8); T.bubble(g, t, cF3 + .35, cF4 - .05, 'TIP. TOE.', 560, 640, p.x + 30, p.y - 20, 80); });
  scene(cF4, (g, t) => {       // the trophy. and, far behind it, two lights nobody mentions
    const k = E.camAt([[cF4, key([-.3, .8, 1.9], [0, 1.35, 8], 1500, .03)], [cF5, key([.1, .8, 2.9], [0, 1.3, 8], 1560, -.01)]], t), ig = smooth(range(t, cF4 + .15, cF5 - .1));
    world(g, t, k, { light: 'dusk', st: { ex: .1, still: true, ribbon: 'GRAND PRIZE' }, behind: g => lurker(g, t, 13, -42, .8, ig) }, () => {
      A(-.1, 8, 2.0, g => { D.pedestal(g); glowAt(g, -540, 760, '255,232,140', .8 + .15 * Math.sin(t * 5)); C.trophy(g, 0, -545, 1.15, 0); for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.6, z = 34 + 16 * Math.sin(t * 8 + i); g.save(); g.translate(Math.cos(a) * 230, -620 + Math.sin(a * 1.3) * 170); C.pth(g, [[0, -z], [z * .2, -z * .2], [z, 0], [z * .2, z * .2], [0, z], [-z * .2, z * .2], [-z, 0], [-z * .2, -z * .2]]); C.ink(g, '#fff6c8', 7); g.restore(); } }, { sh: .22 });
    });
  });
  scene(cF5, (g, t) => {       // a plan forms
    const u = t - cF5, q = smooth(range(t, cF5 + .3, cF5 + .65)), k = E.camAt([[cF5, key([.05, .72, 4.9], [0, .85, 8], 1650, -.03)], [cG1, key([0, .74, 5.6], [0, .86, 8], 1700, .03)]], t);
    world(g, t, k, { light: 'dusk', tufts: false, st: { ex: .1, still: true, pal: [mixP(4)], ribbon: 'HMMMM' } }, () => {
      A(0, 8, 1.35, thief({ t, look: [lerp(.1, .75, range(t, cF5 + .75, cF5 + .85)) * 1, 0], eye: lerp(1.5, 1, q), brow: lerp(-.2, 1.4, q), squint: .34 * q, grin: q > .7 ? 1 : 0, tilt: .1 * q, carry: g => { g.save(); g.translate(0, -190 + Math.sin(t * 16) * 4); for (const d of [-1, 1]) { g.save(); g.scale(d, 1); g.rotate(.5 + Math.sin(t * 16) * .06 * d); C.rr(g, -150, -30, 170, 60, 30); C.ink(g, '#6a48bd', 12); g.restore(); } g.restore(); } }), { sh: .3 });
    }); const p = scr(0, .9, 8); for (const d of [-1, 1]) { g.save(); g.globalAlpha = .9 * (1 - q); g.translate(p.x + d * 45, p.y - 30); g.scale(.12, .12); g.restore(); }
  });

  // ================= 6 — THE GIANTS. THEN... =================
  const cG2 = s('biggest') - .12, cG3 = e('field') + .02, hits = [0, .36, .72, 1.08].map(q => cG3 + .28 + q), cG4 = hits[3] + .42, tUp = s('Then') + .32, last = s('Tennessee') - .62, cH1 = s('Tennessee') - .3, tTi = s('Titans') - .02, cH2 = s('showed') - .08, stomp = s('up') + .24, cH3 = stomp + .42, cH4 = s('And', 3) - .06, cH5 = s('Giants', 2) - .1, cH6 = s('so') + .42, cS1 = s('But', 2) - .1;
  const G3 = ['giant', 'giant2', 'giant']; K.giant3 = K.giant3 || { ...K.giant, skin: '#d9a273', num: '3', beard: '#5a3420' }; G3[2] = 'giant3';
  scene(cG1, (g, t) => {       // three skyscrapers in shoulder pads
    const u = t - cG1, st = [.2, .62, 1.04].map(q => cG1 + q), k = E.camAt([[cG1, key([-1.8, .7, 2], [0, 6.2, 34], 1150, .07)], [cG2, key([.9, .8, 7], [0, 6.6, 34], 1250, -.03)]], t), run = t * 3.2;
    world(g, t, k, { light: 'gold', st: { ex: .9, pal: [mixP(17)], ribbon: 'GIANTS. OBVIOUSLY.' }, fd: { ez: '#1546b5', ezText: 'GIANTS' }, sh: shake(t, st.map(q => [q, 44, .3])) }, () => {
      for (const [i, x, z, h] of [[0, 0, 32, 13.5], [1, -6.4, 37, 13], [2, 6.4, 37, 13]]) A(x, z - u * 1.6, h, H_(G3[i], { t, seed: i * 3, walk: t * 1.2 + i * .33, armsTop: true, L1: 185, L2: 185, armW: 96, hl: [-270, -330 + 40 * Math.sin(t * 7.5 + i)], hr: [270, -330 - 40 * Math.sin(t * 7.5 + i)], cl: 1, cr: 1, face: { look: [0, -.05], squint: .15, brow: .8, mouth: i ? 'smirk' : 'grin' } }), { sh: .24 });
      A(-2.0, 16 - u * 2.2, 2.7, g => C.buffalo(g, { t, run, eye: 1.6, brow: -1, look: [0, -.6] }), { sh: .36 }); QA(t, 2.5, 17 - u * 2.4, 2.1, { kind: 'horse', run, eye: 1.6, brow: -1, look: [0, -.5], mouth: 'shout', headOver: g => { g.translate(0, -265); hatFn(g); } }, { flip: true });
      A(.4, 14 - u * 2.2, 2.05, H_('worker', { t, seed: 3, run, dir: 1, face: { eye: 1.6, look: [0, -.7], brow: -1, mouth: 'shout' } }), { sh: .24 }); for (let i = 0; i < 4; i++) A([-8.5, -6.4, 6.6, 8.8][i], 24 + (i % 2) * 2, 3, g => C.eagle(g, { t, seed: i, rate: 22, eye: 1.6, brow: -1, look: [.3, 0], scream: 1 }), { y: 9 + Math.sin(t * 5 + i), sh: 0 });
    });
    for (const h of st) for (const x of [-4, 0, 4]) { const p = scr(x, 0, 30); F.dust(g, t, h, p.x, p.y, 150, 7, '#cfe8b8', .5); }
  }, (g, t) => T.pill(g, t, cG1 + .15, cG2 - .02, 'NEW YORK GIANTS', 470, 74, '#1a4fc9', '#fff', -.01));
  scene(cG2, (g, t) => {       // everything else is a toy
    const pt = Math.max(0, Math.sin((t - cG2) * 11)), k = E.camAt([[cG2, key([1.1, .8, 4], [.6, 5.6, 22], 1180, -.05)], [cG3, key([-.6, .85, 6], [.1, 5.2, 22], 1230, .03)]], t), sh_ = smooth(range(t, cG3 - .35, cG3 + .1));
    world(g, t, k, { light: LT('gold', 'hush', sh_), st: { ex: .8, pal: [mixP(17)], ribbon: 'BIGGEST ON THE FIELD' }, fd: { ez: '#1546b5', ezText: 'GIANTS' }, post: false }, () => {
      const crouch = 1.4; A(-1.6, 24, 11.5, H_('giant', { t, seed: 0, armsTop: true, L1: 200, L2: 200, crouch, lean: .1, stance: 40, hr: [250, -150 - pt * 60], cr: .1, hl: [-250, -330], cl: 1, tilt: .06, pit: .5, face: { look: [.6, .8], squint: .1, brow: .1, mouth: 'grin' } }), { sh: .24 });
      A(1.9, 22, 2.7, g => { g.scale(1 + pt * .06, 1 - pt * .1); C.buffalo(g, { t, run: 0, calm: 1, chew: 1, squint: .5, brow: -.1, look: [0, 0] }); }, { sh: .42 });
      A(5.8, 34, 12.5, H_('giant2', { t, seed: 3, armsTop: true, L1: 200, L2: 200, hl: [-330, -640, 1], hr: [190, -520], cl: 1, cr: 1, face: { look: [-.3, .1], squint: .3, brow: .4, mouth: 'teeth' }, over: g => { g.save(); g.translate(150, -640); g.rotate(-.5 + Math.sin(t * 13) * .12); for (const [c, w] of [['#33183a', 38], ['#ffd23f', 22]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 230); g.lineTo(0, 0); g.moveTo(-90, -210); g.lineTo(-90, 0); g.lineTo(90, 0); g.lineTo(90, -210); g.stroke(); } g.restore(); } }), { sh: .24 });
      for (const [i, x, z] of [[0, 4.4, 15], [1, -3.2, 15.5]]) A(x, z, 2.05, H_(i ? 'worker' : 'viking', { t, seed: i, pit: -1, tilt: i ? .05 : -.05, face: { eye: 1.4, look: [i ? .4 : -.4, -.9], brow: -.8, mouth: 'o' } }), { sh: .24 });
    });
  }, (g, t) => { const p = scr(-1.6, 10.6, 24); T.bubble(g, t, cG2 + .4, cG3 - .1, 'AWW. TINY.', 560, 470, p.x + 60, p.y + 30, 96); });
  const OUT5 = ['STEELERS', 'COWBOYS', 'PACKERS', 'BEARS', 'LIONS', 'VIKINGS', 'CHIEFS', 'CHARGERS', 'COMMANDERS', 'BRONCOS', 'EAGLES', 'BILLS'].map(T.team);
  scene(cG3, (g, t) => {       // footsteps. everybody small leaves at once.
    const k = E.camAt([[cG3, key([0, 1.4, -6], [0, 10, 40], 1150, -.03)], [cG4, key([0, 1.4, -3], [0, 11, 40], 1230, .03)]], t), r = t * 3.4, fr = q => q - (t - cG3) * 5;
    world(g, t, k, { light: LT('hush', 'storm', range(t, cG3, cG4) * .7), st: { ex: .02, still: true, ribbon: 'PLEASE REMAIN CALM' }, wind: .5, sh: shake(t, hits.map((h, i) => [h, 70 + 20 * i, .34])) }, () => {
      const FC = { eye: 1.7, look: [0, -.2], brow: -1, mouth: 'shout' }; A(-2.4, fr(11), 2.7, g => C.buffalo(g, { t, run: r * .8, ...FC }), { sh: .36 }); QA(t, 2.4, fr(12), 2.1, { kind: 'horse', run: r * .8, ...FC }, { flip: true });
      for (let i = 0; i < 10; i++) A((i - 4.5) * 1.5, fr(13 + (i % 3) * 2), 2.05, H_(['worker', 'cowboy', 'viking', 'bfan'][i % 4], { t, seed: i, run: r + i * .3, dir: i % 2 ? 1 : -1, armsTop: true, hl: [-150, -820], hr: [150, -820], cl: 0, cr: 0, face: { ...FC, sweat: true } }), { y: Math.abs(Math.sin(t * 12 + i)) * .3, sh: .24 }); for (let i = 0; i < 6; i++) A((i - 2.5) * 2, fr(16), 2.4, g => C.eagle(g, { t, seed: i, rate: 24, ...FC, scream: 1 }), { y: 4 + (i % 2), sh: 0 });
    });
    for (const h of hits) for (let i = 0; i < 5; i++) { const p = scr((i - 2) * 3, 0, 11); F.dust(g, t, h, p.x, p.y, 100, 5, '#d8d4c4', .4); }
  }, (g, t) => T.board(g, t, cG3 + .02, cG4 + .02, OUT5, hits));
  const gaze = (t, i) => P(t, [[-1, { pit: 0, tilt: 0, face: { look: [[0, .6, -.6][i], 0], squint: .1, brow: .1, mouth: 'flat' } }], [tUp + i * .12, { pit: -.4, tilt: [0, -.05, .05][i], face: { eye: 1.15, look: [0, -.45], squint: 0, brow: -.3, mouth: 'flat' } }, .5], [tUp + .62 + i * .07, { pit: -1, tilt: 0, face: { eye: 1.7, look: [0, -.98], brow: -1, browY: .35, mouth: ['wob', 'o', 'wob'][i], sweat: true } }, .4]], .3);
  scene(cG4, (g, t) => {       // silence. the shadow gets here first.
    const sh_ = smooth(range(t, cG4 + .1, tUp + .3)), k = E.camAt([[cG4, key([0, 7.6, 24.5], [0, 8.0, 42], 1300, 0)], [tUp, key([0, 7.6, 26], [0, 8.2, 42], 1360, .01)], [cH1, key([0, 7.0, 28.3], [0, 8.6, 42], 1400, -.015)]], t);
    world(g, t, k, { light: LT('hush', 'titan', sh_), tufts: false, post: false, crowdT: 5, st: { ex: .02, still: true, pal: [mixP(17)], ribbon: '. . .' }, wind: .1, sh: shake(t, [[last, 50, .5]]) }, () => { for (const [i, x, z, h] of [[0, 0, 41, 10.6], [1, -4.6, 43, 10.6], [2, 4.6, 43, 10.6]]) A(x, z, h, H_(G3[i], { t, seed: i * 3, ...gaze(t, i) }), { sh: .24, y: t > last ? Math.abs(Math.sin((t - last) * 13)) * .5 * Math.exp(-(t - last) * 5) : 0 }); });
    const s0 = lerp(-400, 2300, sh_); g.save(); const gr = g.createLinearGradient(0, s0 - 900, 0, s0); gr.addColorStop(0, 'rgba(6,10,34,.5)'); gr.addColorStop(1, 'rgba(6,10,34,0)'); g.fillStyle = gr; g.fillRect(-100, -100, W + 200, H + 200); g.restore();
    for (let i = 0; i < 24; i++) { const q = ((t * .12 + hash1(i, 1)) % 1); g.save(); g.globalAlpha = .5 * Math.sin(q * Math.PI); C.circ(g, 1080 * hash1(i, 2) + Math.sin(t + i) * 30, 1700 - 1300 * q, 4 + 5 * hash1(i, 3)); g.fillStyle = '#cfe4f4'; g.fill(); g.restore(); }
  });
  // atmosphere for everything the Titan stands in
  const ash = (g, t, n = 26) => { for (let i = 0; i < n; i++) { const q = ((t * (.16 + .2 * hash1(i, 5)) + hash1(i, 1)) % 1); g.save(); g.globalAlpha = .8 * (1 - q); g.translate(1080 * hash1(i, 2) + Math.sin(t * 1.4 + i) * 60, 1700 - 1500 * q); g.rotate(t * 2 + i); const z = 5 + 9 * hash1(i, 3); g.fillStyle = i % 4 ? '#b9d2e6' : '#6ff4ff'; g.fillRect(-z / 2, -z / 2, z, z * .8); g.restore(); } };
  const skyBolt = (g, t, t0, x) => { const u = t - t0; if (u < 0 || u > .2) return; g.save(); g.globalAlpha = 1 - u / .2; F.bolt(g, x, -50, x + 120 * Math.sin(x), 760, Math.floor(t * 20) + x, 20, 3); g.restore(); };
  scene(cH1, (g, t) => {       // THE REVEAL
    const k = E.camAt([[cH1, key([0, 1.1, 16], [0, 4, 44], 1450, .03)], [tTi - .05, key([0, 1.1, 9], [0, 37, 80], 1150, -.04)], [cH2, key([0, 1.1, 5], [0, 40, 80], 1040, .015)]], t), on = range(t, tTi - .1, tTi + .14), tp = P(t, [[-1, { hl: [-430, -350], hr: [430, -350], look: [0, .6], brow: 1.1, glow: .3, squint: .85, mouth: 'flat' }], [tTi - .1, { hl: [-520, -590], hr: [520, -590], cl: 1, cr: 1, squint: 0, glow: 1.8, look: [0, .5], brow: 1.2, mouth: 'teeth' }, .22]], .2);
    world(g, t, k, { light: 'titan', st: { ex: .02, still: true, ribbon: 'OH NO OH NO OH NO' }, wind: .9, sh: shake(t, [[tTi, 125, .9]]), sky: g => { storm(g, t, 1); const p = proj(0, 74, 130); g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(p.x, p.y, 40, p.x, p.y, 1000); gl.addColorStop(0, `rgba(90,220,255,${.55 * on})`); gl.addColorStop(1, 'rgba(60,160,255,0)'); g.fillStyle = gl; g.fillRect(-300, -300, W + 600, H + 600); g.restore(); skyBolt(g, t, tTi - .05, 190); skyBolt(g, t, tTi + .12, 880); }, behind: g => titanFar(g, t, tp, 120, 100, -26) }, () => {
      for (const [i, x] of [[0, 0], [1, -6.8], [2, 6.8]]) A(x, 45, 11, H_(G3[i], { t, seed: i * 3, armsTop: true, hl: [-170, -800], hr: [170, -800], cl: 0, cr: 0, crouch: .8, pit: -1, face: { eye: 1.7, look: [0, -.98], brow: -1, mouth: 'shout', sweat: true } }), { sh: .24, y: Math.sin(t * 40 + i) * .05 });
    });
    const p = scr(0, 64, 120); if (t > tTi && t < tTi + .55) F.speedLines(g, t, .5 * (1 - (t - tTi) / .55), p.x, p.y, '#bff4ff', 50, 560); ash(g, t); F.flash(g, t > tTi ? .6 * Math.exp(-(t - tTi) * 9) : 0, '#c8f6ff');
  });
  // inside the bowl from here on: 45 m per 1000 units puts his kneecaps at eleven metres. so are the Giants.
  const TH = 47, TZ = 46, hero = (t, o, a = {}) => A(a.x ?? 2, a.z ?? TZ, TH, g => D.titan(g, { t, ...o }), { sh: .3, ...a });
  scene(cH2, (g, t) => {       // one step over the wall
    const u = t - stomp, k = E.camAt([[cH2, key([-3.4, .9, 2], [1.4, 14, 44], 900, -.06)], [cH3, key([-3.2, .9, 4], [1.6, 11.5, 44], 930, -.02)]], t), dn = easeIn(range(t, cH2, stomp));
    world(g, t, k, { light: 'titan', post: false, st: { ex: .02, still: true, ribbon: 'RUN' }, wind: 1, sh: shake(t, [[stomp, 150, .9]]), sky: g => { storm(g, t, 1); skyBolt(g, t, cH2 + .2, 200); } }, () => {
      A(4.2, 32, 30, g => { g.save(); g.translate(0, -(1 - dn) * 900); Q.foot(g, 1.6); g.restore(); }, { sh: .22 + .12 * dn }); A(16, 52, 32, g => Q.foot(g, 1), { sh: .3 });
      for (const [i, x, z] of [[0, -4.2, 28], [1, -8.4, 32], [2, -1.6, 38]]) A(x - Math.max(0, u) * 1.2, z, 7.4, H_(G3[i], { t, seed: i * 3, armsTop: true, hl: [-170, -800], hr: [170, -800], cl: 0, cr: 0, yaw: .5, run: u > 0 ? t * 2 : undefined, dir: -1, face: { eye: 1.7, look: [.5, -.9], brow: -1, mouth: 'shout', sweat: true } }), { sh: .24, y: u > 0 ? Math.abs(Math.sin(u * 12)) * 2.4 * Math.exp(-u * 4) : 0 });
      if (u > 0) for (let i = 0; i < 16; i++) { const a = -Math.PI * hash1(i, 2), v = 9 + 9 * hash1(i, 3), y = v * u * .9 - 10 * u * u; if (y < 0) continue; A(4.2 + Math.cos(a) * v * u, 30 - 6 * hash1(i, 4) * u, 1.3 + hash1(i, 6), g => { g.save(); g.rotate(u * 9 * (hash1(i, 7) - .5) * 2); C.pth(g, [[-300, 0], [-240, -260, 40, -240], [330, -200, 280, 40], [0, 150, -300, 0]]); C.ink(g, i % 2 ? '#8a5f3c' : '#2c9434', 20); g.restore(); }, { y, sh: .2 }); }
    });
    const p = scr(4.2, 0, 31); for (const q of [-1, 0, 1]) F.dust(g, t, stomp, p.x + q * 230, p.y, 400, 10, '#d8d4c4', .9); F.kickGrass(g, t, stomp, p.x, p.y, 1.9, 40); ash(g, t, 18); F.flash(g, u > 0 ? .45 * Math.exp(-u * 12) : 0);
  }, (g, t) => T.comic(g, t, stomp, .42, 'BOOOOM!', 470, 560, 126, '#6fe3ff', -.08));
  scene(cH3, (g, t) => {       // and the camera keeps going up
    const q = smoother(range(t, cH3 + .1, cH4 - .25)), k = E.camAt([[cH3, key([-1.5, 3.5, 14], [1.5, 6.5, TZ], 1250, .02)], [cH3 + .22, key([-1.5, 3.5, 13], [1.5, 7, TZ], 1230, .01)], [cH4 - .15, key([-4, 5, -27], [1.2, 27.5, TZ], 1400, -.03)], [cH4, key([-4, 5, -28], [1.2, 27.8, TZ], 1400, -.03)]], t);
    world(g, t, k, { light: 'titan', post: false, st: { ex: .02, still: true, ribbon: 'TENNESSEE TITANS' }, wind: .8, sh: { sx: wob(t, 1, 12) * 5, sy: wob(t, 2, 12) * 5, r: 0 }, sky: g => { storm(g, t, 1); skyBolt(g, t, cH3 + .55, 850); } }, () => {
      hero(t, { hl: [-470, -480], hr: [470, -480], cl: 1, cr: 1, look: [-.1, .7], brow: 1.1, mouth: 'flat', glow: 1.7 });
      for (const [i, x, z] of [[0, 2, 37], [1, -8.5, 40], [2, 12, 40]]) A(x, z, 11, H_(G3[i], { t, seed: i * 3, pit: -1, face: { eye: 1.65, look: [i === 1 ? .5 : i === 2 ? -.5 : 0, -.95], brow: -1, mouth: i ? 'o' : 'wob', sweat: true } }), { sh: .24 });
    }); ash(g, t);
    if (q > .5) { const p = scr(-1, 11.2, 40); g.save(); g.globalAlpha = range(t, cH4 - .75, cH4 - .55); g.restore(); }
  }, (g, t) => T.pill(g, t, cH3 + .12, cH4 - .04, 'TENNESSEE TITANS', 470, 80, '#16294f', '#6fe3ff', -.01));
  const GT = cH4 + .46;
  scene(cH4, (g, t) => {       // two fingers
    const dn = easeOut(range(t, cH4 - .05, GT - .08)), shut = smooth(range(t, GT - .12, GT + .04)), lift = easeIn(range(t, GT + .08, cH5 + .25)), h = 12.5, top = -PIN * h / 1000, k = E.camAt([[cH4, key([0, 7.5, 9], [0, 9.4, 26], 1250, .03)], [GT, key([0, 7.2, 10.5], [0, 10.2, 26], 1230, -.02)], [cH5, key([0, 6.6, 8.5], [0, 15.5, 26], 1200, .03)]], t);
    world(g, t, k, { light: 'titan', tufts: false, st: { ex: .02, still: true, pal: [mixP(17)], ribbon: 'PICK UP LINE' }, sky: g => storm(g, t, 1), sh: shake(t, [[GT, 46, .35]]) }, () => {
      const fc = { eye: 1.7, look: [0, -.95], brow: -1, mouth: 'wob', sweat: true };
      for (const [i, x] of [[1, -7.2], [2, 7.2]]) A(x, 31, 11.5, H_(G3[i], { t, seed: i * 3, armsTop: true, hl: [-190, -640], hr: [190, -640], cl: .2, cr: .2, yaw: i === 1 ? .5 : -.5, face: { eye: 1.6, look: [i === 1 ? .8 : -.8, -.6], brow: -1, mouth: 'o' } }), { sh: .24 });
      if (t < GT) { A(0, 26, h, H_('giant', { t, seed: 6, pit: -1, crouch: .3 + .5 * dn, face: fc }), { sh: .24 }); hung(0, lerp(38, top + 1.3, dn), 25.9, h, t, { giant: false, open: 1 - shut, swing: 0 }); }
      else hung(0, top + 1.3 + lift * 13, 26, h, t, { drop: 104, swing: Math.sin((t - GT) * 10) * .13 * clamp((t - GT) * 3), giant: { face: { eye: 1.7, look: [0, 0], brow: -1, mouth: 'shout', sweat: true } } });
    }); ash(g, t, 14);
  }, (g, t) => T.comic(g, t, GT, .45, 'YOINK!', 720, 560, 140, '#6fe3ff', .1));
  // colossal hand holding a Giant like a toy (Titan units)
  const toy = (t, hx, hy, wig, o = {}) => g => { g.save(); g.translate(hx - 40, hy + 90); g.scale(.25, .25); g.rotate(wig); g.save(); g.translate(0, -PIN * .98); const q = t * 13; C.human(g, { ...K.giant, t, seed: 6, armsTop: true, fl: [-26 + 30 * Math.sin(q), 46 + 40 * Math.sin(q)], fr: [26 - 30 * Math.sin(q + 1), 46 - 40 * Math.sin(q)], hl: [-290, -420 + 60 * Math.sin(q)], hr: [290, -420 - 60 * Math.sin(q)], cl: 0, cr: 0, face: { eye: 1.6, look: [-.3, 0], brow: -.9, mouth: 'wob', sweat: true, ...o } }); g.restore(); g.restore(); g.save(); g.translate(hx - 40, hy + 92); D.tube(g, [[62, -96], [70, -40], [16, 2]], 52, '#9fb4ca', 18); D.tube(g, [[-52, -96], [-64, -40], [-14, 2]], 56, '#9fb4ca', 18); g.restore(); };
  scene(cH5, (g, t) => {       // eye to eye
    const up = backOut(range(t, cH5 - .15, cH5 + .4), 1.15), k = E.camAt([[cH5, key([4, 33, 6], [9.4, 38, TZ], 1450, -.05)], [cH6, key([4, 34, 10], [10, 38.4, TZ], 1540, .02)]], t), hx = 330, hy = lerp(-420, -880, up);
    world(g, t, k, { light: 'titan', tufts: false, post: false, wind: 0, st: { ex: .02, still: true }, sky: g => { storm(g, t, 1); skyBolt(g, t, cH5 + .5, 160); } }, () => hero(t, { hl: [-430, -350], hr: [hx, hy - 60, 1], cr: .75, look: [.8, .2], tilt: .12, pit: .4, brow: t > cH5 + .7 ? -.2 : .5, browY: .5, mouth: t > cH5 + .7 ? 'smirk' : 'flat', glow: 1.3, over: toy(t, hx, hy, Math.sin(t * 7) * .22, talk(t, cH5 + .3, .8)) })); ash(g, t);
  }, (g, t) => T.bubble(g, t, cH5 + .28, cH6 - .02, "I'M THE\nGIANT HERE!", 290, 1150, 640, 1000, 74));
  const pun = [cH6 + .62, cH6 + .92];
  scene(cH6, (g, t) => {       // the other two have pride
    const go = smooth(range(t, cH6 + .28, cH6 + .6)), k = E.camAt([[cH6, key([-3.4, 1.6, 8], [-1, 6.4, 34], 1150, .06)], [cH6 + .5, key([-1.8, 1.6, 12], [2, 7.2, 40], 1180, -.02)], [cS1, key([0, 1.8, 14], [3, 9.2, 42], 1150, -.04)]], t), hitP = i => pun[i] - .06, pk = i => pulseP(t, pun[i] - .16, .34);
    world(g, t, k, { light: 'titan', post: false, st: { ex: .15, still: false, pal: [mixP(17)], ribbon: 'GET HIM' }, wind: .8, sky: g => storm(g, t, 1), sh: shake(t, pun.map(q => [q, 50, .28])) }, () => {
      A(10.5, 45, 47, g => D.titan(g, { t, hl: [-430, -350], hr: [430, -760], look: [-.4, .9], mouth: 'smirk' }), { sh: .3 });
      for (const [i, n, x0, x1, d] of [[0, 'giant2', -10, -5.0, 1], [1, 'giant3', 19, 10.8, -1]]) { const x = lerp(x0, x1, go), wind = go < .12 ? 1 : 0, back = wind ? [-120 * d, -620] : [-60 * d, -470], hit = [lerp(130, 350, pk(i)) * d, lerp(-560, -470, pk(i))]; A(x, 40 - i * 1.5, 11, H_(n, { t, seed: i * 3 + 3, armsTop: true, L1: 190, L2: 190, armW: 100, run: go > .02 && go < .98 ? t * 2.4 : undefined, dir: d, lean: d * (.1 + pk(i) * .22), crouch: wind * .6, hl: d > 0 ? back : hit, hr: d > 0 ? hit : back, cl: 1, cr: 1, face: { look: [.8 * d, -.2], brow: 1.4, mouth: pk(i) > .3 ? 'shout' : 'teeth' } }), { sh: .24 }); }
    });
    for (const [i, x] of [[0, -.8], [1, 6.8]]) { const v = t - pun[i]; if (v > 0 && v < .2) { const p = scr(x, 5.2, 40); F.burst(g, p.x, p.y, 150 * easeOut(v / .08), t, '#ffd23f', 12); } } ash(g, t, 14);
  }, (g, t) => { T.comic(g, t, pun[0], .26, 'POW!', 420, 640, 130, '#ffd23f', -.1); T.comic(g, t, pun[1], .3, 'BONK!', 660, 560, 130, '#ff9a4a', .1); });

  // ================= 7 — DIVINE INTERVENTION =================
  const tSt = s('Saints') - .02, cS2 = s('Apparently') - .34, cS3 = s('Saints') - .1, cS4 = e('Saints') - .02, blast = cS4 + .26, block = blast + .2, cS5 = block + .5, cV = s('And', 4) - .12;
  scene(cS1, (g, t) => {       // nothing they do matters
    const u = t - cS1, lt = smooth(range(t, cS2 - .75, cS2)), k = E.camAt([[cS1, key([-5, 4, -20], [1, 25, TZ], 1350, .04)], [cS2, key([-2, 5, -16], [1.5, 28.5, TZ], 1450, -.02)]], t), n = Math.floor(t * 6), hold = Math.sin(t * 6) * .2;
    world(g, t, k, { light: LT('titan', 'heaven', lt * .5), post: false, st: { ex: .1, pal: [mixP(11), mixP(17), mixP(17)], ribbon: 'ANY IDEAS?' }, part: lt * .9, wind: .8, sh: shake(t, [[cS1 + .3, 30, .25], [cS1 + .62, 30, .25], [cS1 + .94, 34, .25]]), sky: g => { storm(g, t, 1 - lt * .6); if (lt > .02) { const p = proj(14, 70, 120); F.rays(g, t, p.x, -400, lt); } } }, () => {
      hero(t, { hl: [-300, -620 + 20 * Math.sin(t * 9)], cl: .6, hr: [330, -900, 1], cr: .75, look: lt > .35 ? [.4, -.8] : [-.3, .75], tilt: lt > .35 ? .08 : -.05, pit: lt > .35 ? -.6 : .3, brow: lt > .35 ? -.2 : .7, browY: lt > .35 ? .5 : 0, mouth: lt > .35 ? 'o' : Math.sin(t * 14) > 0 ? 'grin' : 'smile', glow: 1.4, over: toy(t, 330, -840, hold) });
      for (const [i, x, y] of [[1, -7.5, 0], [2, 11.2, 0]]) { const j = Math.abs(Math.sin(t * 9 + i)); A(x, 41, 11, H_(G3[i], { t, seed: i * 3, armsTop: true, L1: 190, L2: 190, armW: 100, lean: (i === 1 ? 1 : -1) * (.1 + .12 * j), hl: i === 1 ? [-60, -470] : [lerp(-140, -350, j), -520], hr: i === 1 ? [lerp(140, 350, j), -520] : [60, -470], cl: 1, cr: 1, face: { look: [i === 1 ? .8 : -.8, -.2], brow: 1.4, mouth: 'shout' } }), { sh: .24, y }); }
    }); ash(g, t, 20); if (lt > 0) F.motes(g, t, '255,236,170', 34, .8 * lt);
  }, (g, t) => T.bubble(g, t, cS1 + .3, cS2 - .55, 'HA. HA.', 235, 700, 470, 800, 70));
  const saintsAt = (t, dn) => [[0, 0, 0, 4.6], [1, -2.9, 1.0, 4.0], [2, 2.9, 1.0, 4.0], [3, -4.9, 3.6, 3.7], [4, 4.9, 3.6, 3.7]].map(([i, x, y, h]) => [i, x, lerp(20 + i * 2, 5.2 + y, easeOut(clamp(dn * 1.25 - i * .06))) + Math.sin(t * 3 + i) * .14, h]);
  const skins = ['#a86b42', '#f0c096', '#7a4a2e', '#d9a273', '#9a623e'];
  scene(cS2, (g, t) => {       // plural
    const dn = range(t, cS2, cS3 + .1), k = E.camAt([[cS2, key([-1.2, .9, -5], [0, 12, 18], 1100, .05)], [cS3, key([.4, 1.0, -2], [0, 9.6, 18], 1180, -.02)]], t);
    world(g, t, k, { light: 'heaven', st: { ex: .03, still: true, pal: [mixP(26)], ribbon: 'HALLELUJAH' }, part: 1.2, sky: g => { const p = proj(0, 60, 120); F.rays(g, t, p.x, -500, 1); } }, () => { for (const [i, x, y, h] of saintsAt(t, dn)) A(x, 18 + i * .3, h, g => { if (!i) saintGlow(g, t); else glowAt(g, -520, 760, '255,232,150', .6); C.human(g, { ...K.saint, t, seed: i * 4 + 5, skin: skins[i], beard: i === 3 ? '#e9e4f2' : null, wings: C.wingsFn(t * 1.5 + i), armsTop: true, hl: [-300, -420], hr: [300, -420], cl: .1, cr: .1, face: { look: [0, .3], squint: .2, brow: .2, mouth: 'smirk' } }); E.cloudShape(g, 0, 60, 2.0, '#fff6dc', i); }, { y, sh: .12 }); });
    F.motes(g, t, '255,236,170', 50, .9);
  }, (g, t) => T.pill(g, t, cS2 + .5, cS3, 'NEW ORLEANS', 470, 74, '#241f2b', '#f0cd7a', -.01));
  scene(cS3, (g, t) => {       // halos on, gloves off
    const u = range(t, cS3, cS4), k = E.camAt([[cS3, key([.3, 8.0, 10.2], [0, 8.15, 18], 1400, .04)], [cS4, key([0, 8.0, 11.4], [0, 8.1, 18], 1450, -.02)]], t), ch = smooth(range(t, cS3 + .2, cS4));
    world(g, t, k, { light: 'heaven', tufts: false, post: false, st: { ex: .03, still: true, pal: [mixP(26)] }, part: 1.2, sky: g => { const p = proj(0, 60, 120); F.rays(g, t, p.x, -500, 1); }, sh: { sx: wob(t, 1, 20) * 9 * ch, sy: wob(t, 2, 20) * 9 * ch, r: 0 } }, () => { for (const [i, x, y, h] of saintsAt(t, 1).slice(0, 3)) A(x * .92, 18 + i * .3, h, g => { if (!i) saintGlow(g, t, .7); C.human(g, { ...K.saint, t, seed: i * 4 + 5, skin: skins[i], wings: C.wingsFn(t * 1.8 + i), armsTop: true, hl: [lerp(-300, -95, ch), lerp(-420, -350, ch)], hr: [lerp(300, 95, ch), lerp(-420, -350, ch)], cl: 0, cr: 0, face: { look: [0, 0], squint: .25, brow: lerp(.2, 1.2, ch), mouth: ch > .6 ? 'teeth' : 'smirk' }, over: g => { if (ch > .05) { glowAt(g, -350, 420 * ch, '255,236,150', .95); C.circ(g, 0, -350, 78 * ch * (1 + .1 * Math.sin(t * 30))); g.fillStyle = '#fffbe0'; g.fill(); } } }); }, { y, sh: 0 }); });
    F.motes(g, t, '255,236,170', 50, .9);
  });
  // everyone at once. mode 0: beam lands, 1: the long shove, 2: chaos
  const war = (g, t, t0, t1, mode, k, sk) => {
    const b = clamp((t - blast) / (block - blast)), push = Math.sin(t * 2.3) * .5, sx = [-17, -24, -15.5], sy = [30, 22.5, 17], P0 = { x: 11, z: TZ };
    world(g, t, k, { light: LT('titan', 'heaven', .5), post: false, st: { ex: .6, pal: [mixP(26), mixP(11), mixP(17)], ribbon: mode === 2 ? 'WHO IS WINNING???' : 'SAINTS vs TITANS vs GIANTS' }, part: .7, wind: 1.4, sh: { sx: wob(t, 1, 18) * (8 + 8 * mode) + sk.sx, sy: wob(t, 2, 20) * (8 + 8 * mode) + sk.sy, r: 0 }, sky: g => { storm(g, t, .9); const p = proj(-24, 70, 120); F.rays(g, t, p.x, -400, .9); skyBolt(g, t, t0 + .25, 900); skyBolt(g, t, t0 + .8, 760); } }, () => {
      A(P0.x, P0.z, TH, g => D.titan(g, { t, headTop: true, hl: [-330 + push * 22, -640], cl: 0, hr: mode === 2 ? [420, -760 + 60 * Math.sin(t * 6)] : [430, -540], cr: 1, look: b < 1 ? [-.9, -.3] : [-.85, 0], lean: b >= 1 ? -.05 + push * .03 : .03, brow: 1.3, mouth: b >= 1 ? 'teeth' : 'o', glow: 1.9, stance: 40 }), { sh: .3 });
      for (let i = 0; i < 3; i++) A(sx[i], 44 - i, 14 - i, g => { saintGlow(g, t, .55); C.human(g, { ...K.saint, t, seed: i * 4 + 5, skin: skins[i], wings: C.wingsFn(t * 2.2 + i), armsTop: true, lean: .12, hl: [240, -420], hr: [330, -500], cl: 0, cr: 0, face: { look: [.9, .1], brow: 1.2, mouth: 'shout' } }); }, { y: sy[i] + Math.sin(t * 4 + i) * .7 - 5, sh: 0 });
      const j = Math.abs(Math.sin(t * 9)); A(1.2, 41.5, 11, H_('giant2', { t, seed: 3, armsTop: true, L1: 190, L2: 190, armW: 100, lean: .2, hl: [40, -480], hr: [lerp(150, 350, j), -480], cl: 1, cr: 1, face: { look: [.8, -.1], brow: 1.4, mouth: 'shout' } }), { sh: .24 });
      A(21, 41.5, 11, g => { g.save(); C.human(g, { ...K.giant3, t, seed: 6, armsTop: true, L1: 200, L2: 200, armW: 100, lean: -.3 + .06 * Math.sin(t * 13), hl: [-330, -500], hr: [-300, -380], cl: 1, cr: 1, face: { look: [-.8, 0], brow: 1.4, mouth: 'teeth', sweat: true } }); g.restore(); }, { sh: .24 }); A(9.6, 42, 9.5, H_('giant', { t, seed: 9, armsTop: true, hl: [-210, -760 + 60 * Math.sin(t * 15)], hr: [210, -760 - 60 * Math.sin(t * 15)], cl: 1, cr: 1, face: { look: [0, -.6], brow: 1.3, mouth: 'shout' } }), { y: 0, sh: .24 });
    });
    const hand = scr(P0.x - .36 * TH + push * 1.0, .655 * TH, TZ); for (let i = 0; i < 3; i++) { const a = scr(sx[i] + 4.6, sy[i] + 1.4, 43 - i); if (t > blast) ray2(g, t + i, a, hand, 74 - i * 10, b); }
    if (b >= 1) { F.burst(g, hand.x, hand.y, 120 + 34 * Math.sin(t * 43), t * 4, '#fffbd8', 14); F.sparks(g, t, hand.x, hand.y, 330, 8); for (let i = 0; i < 26; i++) { const q = ((t * 1.8 + hash1(i, 2)) % 1), an = -2.2 + 2.6 * hash1(i, 5), v = 380 + 560 * hash1(i, 6); g.save(); g.globalAlpha = 1 - q; g.fillStyle = i % 2 ? '#ffd23f' : '#fff'; C.circ(g, hand.x + Math.cos(an) * v * q, hand.y + Math.sin(an) * v * q + 500 * q * q, 9); g.fill(); g.restore(); } }
    ash(g, t, 24); F.motes(g, t, '255,236,170', 30, .8);
  };
  scene(cS4, (g, t) => { const k = E.camAt([[cS4, key([-3, 6, -24], [-3, 24, TZ], 1250, .04)], [blast, key([-3, 6, -22], [-3, 24, TZ], 1250, .02)], [cS5, key([1, 7, -16], [-2.5, 25, TZ], 1330, -.03)]], t); war(g, t, cS4, cS5, 0, k, shake(t, [[block, 120, .6]])); F.flash(g, t > blast ? .5 * Math.exp(-(t - blast) * 8) : 0, '#fff3c8'); F.flash(g, t > block ? .6 * Math.exp(-(t - block) * 9) : 0); }, (g, t) => T.comic(g, t, block, .42, 'DENIED!', 330, 560, 112, '#6fe3ff', .06));
  scene(cS5, (g, t) => { const k = E.camAt([[cS5, key([-12, 18, -8], [-1.5, 29, TZ], 1180, .08)], [cV, key([-6, 20, -4], [-1.5, 29.5, TZ], 1230, -.05)]], t); war(g, t, cS5, cV, 1, k, shake(t, [[cS5 + .5, 40, .3]])); F.speedLines(g, t, .2, W / 2, 900, '#fff', 40, 560); });

  // ================= 8 — THE HEIST =================
  const cV2 = s("who's") - .1, cW1 = s('stronger') + .62, step1 = cW1 + .1, reach = s('stole') - .16, cW2 = e('trophy', 2) + .02, wink = cW2 + .22, fly = cW2 + .5, cW3 = cW2 + .92, cX = s('Be') - .12;
  scene(cV, (g, t) => { const k = E.camAt([[cV, key([8, 5, -30], [0, 23, TZ], 1250, -.05)], [cV2, key([3, 5, -34], [0, 22, TZ], 1300, .02)]], t); war(g, t, cV, cV2, 2, k, shake(t, [[cV + .3, 60, .4], [cV + .9, 60, .4]])); wreck(g, t, cV + .28, { x: 300, y: 1250 }, 9, 5, .7); }, (g, t) => { T.bubble(g, t, cV + .18, cV2 - .04, "WE'RE STRONGER!", 300, 480, 250, 720, 48); T.bubble(g, t, cV + .55, cV2 - .04, 'NO. ME.', 730, 690, 690, 800, 74); });
  const band = (g, t, a, b, i) => { g.save(); g.beginPath(); g.rect(-100, a, W + 200, b - a); g.clip(); const gr = g.createLinearGradient(0, a, 0, b); [['#0c1630', '#2f6f96'], ['#6a4aa0', '#ffd98a'], ['#12307a', '#6aa8ff']][i].forEach((c, q) => gr.addColorStop(q, c)); g.fillStyle = gr; g.fillRect(-100, a, W + 200, b - a); F.speedLines(g, t + i, .22, W / 2, (a + b) / 2, '#fff', 40, 420); const j = Math.sin(t * 24 + i) * 8, m = Math.sin(t * 17 + i * 2) > -.2 ? 'shout' : 'teeth', fc = { look: [[.2, -.5, .3][i], [.4, 0, -.6][i]], brow: 1.4, mouth: m }; g.translate(W / 2 + [90, -80, 60][i], [400, (a + b) / 2, 1215][i] + j); g.scale(1.25, 1.25); if (i === 0) { g.scale(.8, .8); g.translate(0, 950); D.titan(g, { t, ...fc, glow: 1.8 }); } else { g.translate(0, i === 1 ? 760 : 750); C.human(g, { ...K[i === 1 ? 'saint' : 'giant'], t, seed: 5, ...(i === 1 ? { wings: C.wingsFn(t * 2) } : {}), hr: [330, -640], hl: [-240, -330], cr: .4, face: { ...fc } }); } g.restore(); };
  scene(cV2, (g, t) => { const y = [200, 595, 985, 1530], f = i => easeOut(range(t, cV2 + i * .04 - .08, cV2 + i * .04 + .06)); g.fillStyle = '#05060f'; g.fillRect(-100, -100, W + 200, H + 200); for (let i = 0; i < 3; i++) { g.save(); g.translate((i % 2 ? 1 : -1) * (1 - f(i)) * W, 0); band(g, t, i ? y[i] : -100, i === 2 ? H + 100 : y[i + 1], i); g.fillStyle = '#ffd23f'; if (i < 2) g.fillRect(-100, y[i + 1] - 8, W + 200, 16); g.restore(); } });
  scene(cW1, (g, t) => {       // complete calm
    const u = range(t, cW1, reach), got = t > reach + .12, x = lerp(-2.1, -.72, smooth(u)), k = E.camAt([[cW1, key([-.15, .9, .9], [-.15, 1.15, 8], 1800, 0)], [reach, key([-.2, .9, 1.4], [-.2, 1.12, 8], 1880, 0)], [cW2, key([-.35, .9, 2.2], [-.35, 1.1, 8], 1880, .01)]], t), hop = got ? 0 : Math.abs(Math.sin(t * 7.5)) * .06;
    world(g, t, k, { light: 'day', st: { ex: .02, still: true, ribbon: 'MEANWHILE' }, wind: .12 }, () => {
      A(.25, 8, 1.85, g => { D.pedestal(g); if (!got) { glowAt(g, -540, 420, '255,232,140', .45); C.trophy(g, 0, -545, .95, 0); } }, { sh: .22 });
      const tp = range(t, reach - .1, reach + .12); A(x, 7.8, 1.15, thief({ t, walk: u < 1 ? t * 1.9 : undefined, dir: 1, squash: u < 1 ? .1 * Math.sin(t * 19) : 0, look: u < .8 ? [Math.sin(t * 6) * .9, 0] : [.8, -.2], eye: 1.1, brow: .5, grin: got ? 1 : 0, lean: got ? -.06 : .06, carry: got ? g => { g.save(); g.translate(300, -330); g.rotate(.16); g.scale(1.5, 1.5); C.trophy(g, 0, -140, 1); g.restore(); C.rr(g, 60, -300, 240, 66, 33); C.ink(g, '#6a48bd', 12); } : tp > 0 ? g => { g.save(); g.translate(100, -380); g.rotate(-.5); C.rr(g, 0, -33, 300 * tp, 66, 33); C.ink(g, '#6a48bd', 12); g.restore(); } : undefined }), { y: hop, sh: .3 });
    });
  }, (g, t) => T.comic(g, t, reach + .1, .4, 'YOINK.', 660, 640, 90, '#b592ff', .05));
  scene(cW2, (g, t) => {       // eye contact. gone.
    const up = easeIn(range(t, fly, cW3)), k = E.camAt([[cW2, key([-.5, .72, 4.7], [-.48, .92, 7.8], 1500, 0)], [fly, key([-.5, .72, 5.0], [-.48, .92, 7.8], 1520, .01)], [cW3, key([-.6, .72, 4.4], [-.4, 1.7, 7.8], 1420, -.03)]], t), bl = t > wink && t < wink + .16;
    world(g, t, k, { light: 'day', st: { ex: .02, still: true, ribbon: 'MEANWHILE' }, tufts: false }, () => A(-.72 + up * 1.3, 7.8 + up * 1.2, 1.15, thief({ t, fly: t > fly ? 1 : 0, rate: 26, look: [0, 0], dart: 0, eye: 1.1, brow: 1, grin: 1, squint: bl ? .95 : .12, tilt: .08, carry: g => { g.save(); g.translate(300, -330); g.rotate(.16); g.scale(1.5, 1.5); C.trophy(g, 0, -140, 1); g.restore(); C.rr(g, 60, -300, 240, 66, 33); C.ink(g, '#6a48bd', 12); } }), { y: up * 4.4, sh: .3 }));
    if (t > fly) { const p = scr(-.72, 0, 7.8); F.dust(g, t, fly, p.x, p.y, 170, 9, '#e6e2d0', .6); }
  });
  scene(cW3, (g, t) => {       // everybody, slowly
    const q = smooth(range(t, cW3 + .02, cW3 + .26)), k = E.camAt([[cW3, key([-2, 6, -24], [0, 23, TZ], 1330, 0)], [cX, key([-2, 6, -20], [0, 23, TZ], 1380, 0)]], t);
    world(g, t, k, { light: LT('titan', 'heaven', .5), post: false, st: { ex: .02, still: true, ribbon: 'WAIT' }, part: .7, sky: g => storm(g, t, .9) }, () => {
      A(11, TZ, TH, g => D.titan(g, { t, hl: [-330, -640], cl: lerp(0, .5, q), hr: [430, -400], look: [lerp(-.85, 0, q), lerp(0, .9, q)], pit: q * .5, eye: 1 + .3 * q, brow: lerp(1.2, -.9, q), browY: q * .5, mouth: q > .5 ? 'o' : 'teeth', glow: 1.2 }), { sh: .3 });
      for (let i = 0; i < 3; i++) A([-17, -24, -15.5][i], 44 - i, 14 - i, g => { saintGlow(g, t, .4); C.human(g, { ...K.saint, t, seed: i * 4 + 5, skin: skins[i], wings: C.wingsFn(t), armsTop: true, hl: [-200, -330], hr: [230, -350], cl: .2, cr: .2, pit: .5 * q, face: { eye: 1 + .6 * q, look: [lerp(.9, .2, q), lerp(0, .8, q)], brow: lerp(1.2, -.9, q), mouth: q > .5 ? 'o' : 'teeth' } }); }, { y: [30, 22.5, 17][i] - 5, sh: 0 });
      for (const [i, n, x] of [[0, 'giant2', 1.2], [1, 'giant3', 21], [2, 'giant', 9.6]]) A(x, 41.5, 11 - (i === 2 ? 1.5 : 0), H_(n, { t, seed: i * 3, hr: [230, -330], face: { eye: 1 + .6 * q, look: [0, .5 * q], brow: lerp(1.3, -.9, q), mouth: q > .5 ? 'o' : 'teeth' } }), { sh: .24 });
    });
  }, (g, t) => T.bubble(g, t, cW3 + .22, cX - .01, 'HEY!!!', 380, 560, 640, 760, 130));

  // ================= 9 — VOTE, AND STRAIGHT BACK INTO FRAME ONE =================
  const pick = s('Be') + .42, FR = DUR - .4, VE = FR - .04;
  const finaleText = (g, t) => { T.pill(g, t, cX + .1, VE, 'WHO ACTUALLY WINS?', 262, 92, '#dc2430', '#fff', -.01); T.vote(g, t, pick, VE, [['TENNESSEE', 'TITANS', '#16294f', '#6fe3ff'], ['NEW YORK', 'GIANTS', '#1a4fc9', '#e23140'], ['NEW ORLEANS', 'SAINTS', '#241f2b', '#d9b25f'], ['BALTIMORE', 'RAVENS', '#4a2d91', '#ffc531']]); };
  scene(cX, (g, t) => {
    const u = t - cX, a = u * 2.3 + .3, bx = Math.sin(a) * 17, by = 23 + Math.sin(a * 2) * 6 + 1.4 * Math.sin(u * 7), gx = bx / 17, k = E.camAt([[cX, key([0, 2, -22], [0, 22, TZ], 950, .03)], [cX + .6, key([0, 2, -26], [0, 17.5, TZ], 1090, -.01)], [FR - .5, key([.5, 2, -24], [.2, 17.6, TZ], 1110, .01)], [FR, key([0, 2, -20], [0, 18, TZ], 1150, 0)]], t), st = [.1, .9, 1.7, 2.5, 3.3, 4.1];
    world(g, t, k, { light: LT('gold', 'titan', .35), post: false, st: { ex: 1, ribbon: 'WHO SURVIVES?' }, wind: .5, sh: shake(t, st.map((q, i) => [cX + q, i ? 26 : 46, .3])), sky: g => { sun(g, -30, 78, 8, .8); } }, () => {
      A(0, TZ, TH * .93, g => D.titan(g, { t, hl: [-400 + gx * 60, -860 + 60 * Math.sin(u * 5)], cl: .2 + .5 * Math.abs(Math.sin(u * 5)), hr: [360 + gx * 120, -840 - 60 * Math.sin(u * 5)], cr: .2 + .5 * Math.abs(Math.cos(u * 5)), look: [gx * .9, -.1], lean: gx * .05, brow: 1.1, mouth: Math.sin(t * 8) > 0 ? 'shout' : 'teeth', glow: 1.4, headTop: true }), { sh: .3 });
      for (const [i, n, x] of [[0, 'giant2', -10.5], [1, 'giant', 0], [2, 'giant3', 10.5]]) { const j = Math.abs(Math.sin(t * 6 + i)); A(x, 38 - (i === 1 ? 2 : 0), 10.5, H_(n, { t, seed: i * 3, armsTop: true, crouch: .5 * (1 - j), hl: [-240, -820 + 90 * Math.sin(t * 12 + i)], hr: [240, -820 - 90 * Math.sin(t * 12 + i)], cl: 0, cr: 0, pit: -.5, face: { eye: 1.15, look: [gx * .7, -.8], brow: .9, mouth: 'shout' } }), { sh: .24, y: j * 1.2 }); }
      for (let i = 0; i < 3; i++) A([-20, -25.5, 24][i] + Math.sin(t * 1.3 + i * 2) * 1.6, 41 - i, 11 - i * .6, g => { glowAt(g, -520, 900, '255,232,150', .6); C.human(g, { ...K.saint, t, seed: i * 4 + 5, skin: skins[i], wings: C.wingsFn(t * 2.6 + i), armsTop: true, lean: (i > 1 ? -1 : 1) * .12, hr: [i > 1 ? 220 : 350, -640], hl: [i > 1 ? -350 : -220, -640], cl: 0, cr: 0, face: { look: [gx * .9, .1], brow: .9, mouth: Math.sin(t * 9 + i) > 0 ? 'shout' : 'teeth' } }); }, { y: [26, 13, 20][i] + Math.sin(t * 2.4 + i * 2) * 1.6, sh: 0 });
      A(bx, 35, 8.6, thief({ t, fly: 1, rate: 20, look: [Math.cos(a) * -.7, .1], brow: 1.1, eye: 1.1, caw: Math.sin(t * 7) > .2 ? .8 : 0, lean: Math.cos(a) * .2, carry: g => { g.save(); g.translate(0, 210); g.rotate(Math.sin(t * 6) * .16); C.trophy(g, 0, 0, 2.1); g.restore(); } }), { y: by, sh: .1 });
    }); ash(g, t, 16); F.flash(g, .6 * Math.exp(-u * 9)); F.flash(g, .35 * range(t, FR - .06, FR));
  }, finaleText);
  scene(FR, (g, t) => { hook(g, t - DUR); F.flash(g, .35 * Math.exp(-(t - FR) * 12)); }, () => {});

  // ---------- eliminations: 32 teams, every drop has a cause on screen, nobody returns afterwards ----------
  const o1 = launch + .12, o2 = brd, o3 = hitH + .5, o4 = sweep + .3, OUT = (...n) => n.map(T.team);
  S.counter = [[0, 32], [o1, 28, .4], [o2, 27, .001], [o3, 21, .5], [o4, 16, .5], ...hits.map((h, i) => [h, 13 - i * 3, .001])];
  S.cVis = t => smooth(range(t, cB1 + .05, cB1 + .25)) * (1 - range(t, cS1 - .1, cS1));
  S.hud = (g, t) => { T.outCard(g, t, o1, OUT('BENGALS', 'DOLPHINS', 'JETS', 'PATRIOTS'), 1.1); T.outCard(g, t, o2, OUT('RAIDERS'), .8); T.outCard(g, t, o3, OUT('RAMS', 'TEXANS', 'CARDINALS', 'SEAHAWKS', '49ERS', 'COLTS'), 1.25); T.outCard(g, t, o4, OUT('JAGUARS', 'PANTHERS', 'FALCONS', 'BUCS', 'BROWNS'), 1.05);
    T.finalFour(g, t, cS1 + .06, cX - .15, [['TITANS', '#2a5f96', cS1 + .2], ['GIANTS', '#1a4fc9', cS1 + .4], ['SAINTS', '#241f2b', tSt], ['RAVENS', '#4a2d91', reach + .1]]); };
  S.subY = t => t > cX ? -402 : 1385;
  S.forEach((x, i) => { if (i && !(x.t0 > S[i - 1].t0 + .3)) throw new Error('scene order ' + i + ' ' + S[i - 1].t0 + ' ' + x.t0); });
  S.cues = { cA2, cA3, foot0, cA4, cB1, cB2, cB3, tUn, cB4, rise, cB5, launch, cB6, slam, cC1, cC2, cC3, cC4, cC5, toss, cC6, brd, cC7, hatOn, cD1, cD2, cD3, cD4, hitH, cD5, cD6, cE1, cE2, cE3, cE4, tSee, sweep, cE5, cF1, cF2, ram: ram_, cF3, cF4, cF5, cG1, cG2, cG3, hits, cG4, tUp, last, cH1, tTi, cH2, stomp, cH3, cH4, GT, cH5, cH6, pun, cS1, cS2, tSt, cS3, cS4, blast, block, cS5, cV, cV2, cW1, reach, cW2, wink, fly, cW3, cX, pick, FR, DUR };
  S.whips = [[cC1, 1], [cD1, -1], [cE1, 1], [cF1, -1], [cG1, 1]];
  S.blur = [[cA2, cA3], [launch - .1, launch + .5], [slam - .2, slam + .1], [cC5, cC6], [brd - .3, brd + .1], [cD3, cD4], [hitH, hitH + .4], [sweep - .1, sweep + .6], [cF2, cF2 + .6], [tTi - .5, tTi + .1], [stomp - .2, stomp + .2], [GT, GT + .5], [blast, block + .2], [cX, cX + .4]];
  S.impacts = [hitH, tTi, block]; S.cuts = S.map(x => x.t0);
  return S;
}
const pulseP = (t, a, d) => t < a || t > a + d ? 0 : Math.sin(Math.PI * (t - a) / d);
