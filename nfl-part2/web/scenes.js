// PART 2 scenes. Everything is a pure function of time, cued to the narration's word timestamps.
import { W, H, clamp, lerp, smooth, smoother, easeOut, easeIn, backOut, range, shake, hash1, TAU, wob } from './core.js';
import * as E from './engine.js';
import * as C from './cast.js';
import * as D from './cast2.js';
import * as F from './fx.js';
import * as T from './text.js';
const { actor: A, proj } = E, K = C.CAST;
export const DUR = 72;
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
  E.stands(g, o.crowdT ?? t, { pal: ALL, beam: L.beam, ...o.st }); E.field(g, t, o.fd); if (o.ground) o.ground(g); if (o.post !== false) E.goalPost(g);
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
// frame one AND the last half second: terrified Giant straight in the lens, eyes creeping upward. t may be negative
const GRAB = .72, SH0 = -.6;
function faceShot(g, t) {
  const up = smooth(range(t, .05, .62)), q = easeOut(range(t, GRAB, GRAB + .4)), shut = smooth(range(t, GRAB + .32, GRAB + .5)), lift = easeIn(range(t, GRAB + .5, 1.56)), dk = smooth(range(t, SH0, .7));
  const k = E.camAt([[SH0, key([0, 8.8, 10], [0, 9.2, 24], 1500, -.03)], [0, key([0, 9.3, 16.2], [0, 9.35, 24], 1500, 0)], [GRAB - .06, key([0, 9.5, 17.2], [0, 9.6, 24], 1560, .03)], [GRAB + .22, key([0, 8.4, 5.4], [0, 11.0, 24], 1420, -.02)], [1.56, key([0, 8.6, 6.6], [0, 12.6, 24], 1450, .02)]], t), hx = 13 / 1000, top = -PIN * hx;
  world(g, t, k, { light: E.mixLight('gold', 'titan', dk * .8), camT: t, crowdT: t, tufts: false, st: { ex: .25, still: t > .3, ribbon: 'LOOK UP' }, sh: shake(t, [[-.42, 14, .3], [.3, 16, .3], [GRAB + .36, 46, .4]]) }, () => {
    const p = P(t, [[-9, { hl: [-215, -330], hr: [215, -330], cl: .3, cr: .3, face: { eye: 1.45, look: [0, .12], brow: -.8, browY: .1, mouth: 'flat', sweat: true } }], [.1, { pit: -.25, face: { eye: 1.6, look: [0, -.95], brow: -1, browY: .35, mouth: 'wob', sweat: true } }, .52], [GRAB + .3, { hl: [-280, -560], hr: [280, -560], cl: 0, cr: 0, face: { eye: 1.7, look: [0, -.9], brow: -1, mouth: 'shout', sweat: true } }, .16]]);
    if (t < GRAB + .5) { A(0, 24, 13, H_('giant', { t, seed: 6, armsTop: true, ...p, crouch: .5 * smooth(range(t, .3, GRAB)) }), { sh: .24 }); if (t > GRAB) hung(0, lerp(38, top, q), 23.9, 13, t, { giant: false, open: 1 - shut, swing: 0 }); }
    else hung(0, top + lift * 9, 24, 13, t, { swing: Math.sin((t - GRAB) * 9) * .1 * range(t, GRAB + .5, GRAB + .8), giant: { ...p } });
  });
  // the hand's shadow slides down the picture before anything is seen
  const s0 = lerp(-300, 1150, dk); g.save(); const gr = g.createLinearGradient(0, s0 - 500, 0, s0 + 300); gr.addColorStop(0, `rgba(8,12,40,${.42 * dk})`); gr.addColorStop(1, 'rgba(8,12,40,0)'); if (t < GRAB + .1) { g.fillStyle = gr; g.fillRect(-100, -100, W + 200, H + 200); } g.restore();
}
// three fans in the lens
function fans(g, t, t0, t1, o) {
  const k = E.camAt([[t0, key([0, 2.0, 47], [0, 2.0, 54], 1500, -.05)], [t1, key([0, 2.0, 47.6], [0, 2.05, 54], 1620, .03)]], t);
  world(g, t, k, { light: o.light || 'gold', st: { ex: 1, pal: o.pal, still: o.still, ribbon: o.ribbon }, post: false, tufts: false, sh: shake(t, [[t0, 30, .4]]) }, () => { [[-1.75, 53.6, 'cowboy', '#f3c6a0', o.tops[0], 0], [0, 53, 'cowboy', '#7a4a2e', o.tops[1], 1], [1.75, 53.7, 'cowboy', '#eab88c', o.tops[2], 2]].forEach(([x, z, n, sk, top, i]) => { const j = Math.abs(Math.sin(t * 11 + i * 1.3)); A(x, z, 2.35, H_(n, { t, seed: i * 3, skin: sk, top, top2: '#fff', hat: 'bald', stache: i === 2 ? '#6b4126' : null, armsTop: true, hl: i === 1 ? [-150, -640] : [-230, -800 + j * 60], hr: i === 1 ? [150, -640] : [230, -800 + j * 60], cl: 0, cr: 0, tilt: (i - 1) * .07 + Math.sin(t * 24 + i) * .03, face: { eye: 1.65, look: [.1, -.75], brow: -1, browY: .3, mouth: 'shout', sweat: true } }), { y: 1.0 + j * .14, sh: 0 }); }); wallPanels(o.tops); if (o.extra) o.extra(); });
}
const storm = (g, t, k) => { for (let i = 0; i < 9; i++) { const p = proj((i - 4) * 26, 58 + 16 * hash1(i, 1), 150); E.cloudShape(g, p.x + Math.sin(t + i) * 24 + (1 - k) * (i - 4) * 160, p.y - (1 - k) * 1500, 1.6 + hash1(i, 3), i % 2 ? '#3b3f78' : '#4b5190', i); } };

const planks = (g, t, t0, p, n = 12, sd = 4) => { const b = t - t0; if (b < 0 || b > 1.4) return; for (let i = 0; i < n; i++) { const vx = (hash1(i, sd) - .5) * 1700, vy = -900 * hash1(i, sd + 1) - 250; g.save(); g.translate(p.x + vx * b, p.y + vy * b + 1500 * b * b); g.rotate(b * 14 * (hash1(i, sd + 2) - .5) * 3); C.rr(g, -60, -13, 120, 26, 5); C.ink(g, i % 2 ? '#9a6234' : '#6e3b26', 8); g.restore(); } };
export function build(tl) {
  const nrm = w => w.replace(/[^A-Za-z']/g, '').toLowerCase();
  const find = (w, n) => { let c = 0; for (const x of tl.words) if (nrm(x.w) === w.toLowerCase() && ++c === n) return x; throw new Error('word ' + w + n); };
  s = (w, n = 1) => find(w, n).s; e = (w, n = 1) => find(w, n).e;
  const S = []; const scene = (t0, draw, over) => S.push({ t0, draw, over: over || (() => {}) });

  // ================= 1 — HOOK: who can pick up a Giant? =================
  const cutB = 1.5, cutC = 2.3, cutD = 2.9, cut2 = s('Philadelphia') - .12;
  const HEAD = (g, t) => { T.pill(g, t, -1, cutD - .16, '32 NFL TEAMS.', 262, 100, '#fff', '#0d0f16', -.012); T.pill(g, t, -1, cutD - .16, 'ONLY ONE SURVIVES.', 408, 100, '#dc2430', '#fff', .01); T.badge(g, t, cutD - .16, 'PART 2', 748, 526); };
  scene(0, faceShot, HEAD);
  scene(cutB, (g, t) => {     // high above the bowl, dangling
    const u = t - cutB, k = E.camAt([[cutB, key([-1.0, 34, -7], [2.6, 33.4, 24], 1480, .07)], [cutC, key([1.5, 34.4, -5], [2.4, 33.2, 24], 1600, -.05)]], t);
    world(g, t, k, { light: E.mixLight('gold', 'titan', .35), tufts: false, st: { ex: .5, ribbon: 'LOOK UP' } }, () => hung(0, 39.2 + Math.sin(t * 5) * .25, 24, 13, t, { swing: Math.sin(u * 7 + .4) * .2, giant: P(t, [[-1, { face: { eye: 1.5, look: [.2, -.9], brow: -.9, mouth: 'o', sweat: true } }], [cutB + .16, { tilt: .07, face: { eye: 1.35, look: [0, 0], brow: -.6, mouth: 'flat', ...talk(t, cutB + .2, .4) } }, .16]], .2) }));
    F.streaks(g, t, .18, 1);
  }, (g, t) => { HEAD(g, t); const p = scr(0, 33, 24); T.bubble(g, t, cutB + .1, cutC, 'WAIT...', 815, 800, p.x + 175, p.y + 40, 92); });
  scene(cutC, (g, t) => fans(g, t, cutC, cutD, { tops: ['#4a2d91', '#ffc531', '#c8202f'], pal: ALL, ribbon: 'AAAAAAH!', extra: () => A(1.02, 52, .8, thief({ t, look: [-.9 + 1.8 * (t > cutC + .3), 0], brow: 1, grin: 1 }), { y: 1.5, sh: 0 }) }), HEAD);
  scene(cutD, (g, t) => {     // the new arrivals
    const u = t - cutD, k = E.camAt([[cutD, key([.5, .8, 1.4], [0, 2.0, 9], 1560, .06)], [cut2, key([-.3, .9, -.6], [0, 1.9, 9], 1560, -.03)]], t), z = q => q - 1.6 - u * 5.0, r = t * 3.3;
    world(g, t, k, { light: 'day', st: { ex: 1, ribbon: 'PART TWO!' }, wind: .8, sh: { sx: wob(t, 3, 12) * 6, sy: wob(t, 4, 15) * 9, r: 0 } }, () => {
      A(-1.0, z(12.4), 2.1, H_('worker', { t, seed: 1, run: r, dir: 1, armsTop: true, hr: [230, -800], hl: [120, -640], cr: 1, cl: 1, face: { look: [0, 0], brow: 1.1, mouth: 'shout' }, over: g => { D.hammer(g, 170, -700, .5, .8); C.gripFingers(g, 170, -716, 1, '#ffc531', .7); } }), { sh: .24 });
      A(1.0, z(12.0), 2.1, H_('texan', { t, seed: 2, run: r + .3, dir: -1, armsTop: true, hr: [270, -900 + 50 * Math.sin(t * 20)], cr: 0, face: { look: [0, 0], brow: .3, mouth: 'grin' } }), { sh: .24 });
      A(-2.5, z(15), 2.15, g => { C.human(g, { ...K.viking, t, seed: 3, run: r + .5, dir: 1, armsTop: true, hr: [260, -780], cr: 1, hl: [-120, -420], face: { look: [0, 0], brow: 1.2, mouth: 'shout' }, over: g => D.shield(g, -110, -390, 0, .95) }); }, { sh: .24 });
      A(2.35, z(14.6), 2.6, g => C.beast(g, { kind: 'lion', t, seed: 1, run: r * .8, roar: .7 + .3 * Math.sin(t * 16), look: [0, 0] }), { flip: true, sh: .34 });
      A(0, z(16.5), 2.1, H_('worker2', { t, seed: 7, run: r + .2, dir: 1, face: { look: [0, 0], brow: 1.1, mouth: 'teeth' } }), { sh: .24 });
      for (let i = 0; i < 9; i++) A((i - 4) * 1.15 + Math.sin(t * 3 + i) * .2, z(13.6 + (i % 3) * 2), 1.5, g => D.raven(g, { t, seed: i, caw: i % 2 ? .9 : 0, brow: 1.1, look: [0, .2] }), { y: 3.4 + (i % 2) * .8 + Math.abs(i - 4) * .16, sh: .2 });
    });
    for (let i = 0; i < 6; i++) { const p = scr((i % 2 ? 1 : -1) * (1 + i * .3), 0, z(12)); F.kickGrass(g, t, cutD + i * .15, p.x, p.y, 1.1, 10); F.dust(g, t, cutD + i * .15, p.x, p.y, 100, 6, '#cfe8b8', .5); } F.flash(g, .5 * Math.exp(-u * 14));
  });

  // ================= 2 — EAGLES v RAVENS =================
  const cut2b = s('army') - .12, tBal = s('Baltimore') - .06, cut2c = s('Ravens') - .06, tSun = s('sun'), dk1 = e('disappears') - .5, lamp = dk1 + .12, cutF1 = e('disappears') - .1, reveal = s('football') - .18, oE = e('football') - .2, cut3 = s('Pittsburgh') - .1;
  const eagleV = (t, i) => { const r = Math.ceil(i / 2), d = i % 2 ? -1 : 1; return [d * r * 3.4, r * 2.6, r]; };
  scene(cut2, (g, t) => {
    const u = range(t, cut2 - .3, cut2b + .3), k = E.camAt([[cut2, key([0, 1.2, -4], [0, 17, 40], 1150, -.07)], [cut2b, key([0, 1.4, 2], [0, 19, 34], 1300, .03)]], t);
    world(g, t, k, { light: 'gold', st: { ex: .9, pal: [mixP(18)], ribbon: 'FLY PHILLY FLY' }, sky: g => sun(g, 34, 74, 7) }, () => {
      for (let i = 0; i < 26; i++) { const [x, dz, r] = eagleV(t, i % 13), b = i > 12; A(x * (b ? 1.5 : 1) + Math.sin(t * 2 + i) * .3, lerp(56, 19, u) + dz + (b ? 14 : 0), b ? 4.4 : 5.2, g => C.eagle(g, { t, seed: i * .6, rate: 9, look: [0, .3], brow: .9, scream: i % 5 === 1 && Math.sin(t * 6 + i) > .3 }), { y: lerp(27, 12.5, u) + r * .9 + (b ? 5 : 0) + Math.sin(t * 3 + i) * .4, sh: 0 }); }
    });
  });
  const flockSky = (t, t0, dur, spread) => i => { const a = hash1(i, 1), u = (t - t0 - hash1(i, 5) * dur) / 1.0; if (u < 0) return null; const dp = hash1(i, 3), S = 46 + 190 * dp ** 3, tx = -80 + 1240 * hash1(i, 2) + Math.sin(t * (1 + dp) + i) * 40, ty = -60 + spread * hash1(i, 4) + Math.cos(t * 1.3 + i * 2) * 26, q = easeOut(Math.min(1, u)); return { x: lerp(tx * .3 + (a < .5 ? -300 : 900), tx, q), y: lerp(1150 + 200 * a, ty, q), s: S * lerp(.5, 1, q), r: Math.sin(t * 2 + i) * .2 }; };
  scene(cut2b, (g, t) => {     // the squadron leader, very sure of himself, until...
    const turn = t > tBal + .5, seen = t > s('so') + .05, k = E.camAt([[cut2b, key([-.7, 21, 12], [.3, 21.2, 24], 1450, .06)], [tBal, key([.5, 21, 13.2], [0, 21.2, 24], 1500, -.03)], [s('so'), key([.3, 21.2, 13], [0, 21.7, 24], 1450, 0)], [cut2c, key([0, 21.4, 11.6], [0, 22.2, 24], 1330, .03)]], t);
    world(g, t, k, { light: E.mixLight('gold', 'dusk', smooth(range(t, tBal, cut2c))), tufts: false, post: false, st: { ex: .8, pal: [mixP(18)] }, sky: g => { sun(g, 30, 62, 7); if (t > tBal - .1) D.flock(g, t, 420, flockSky(t, tBal - .1, 1.5, 1050)); } }, () => {
      const lp = P(t, [[-1, { look: [.1, 0], brow: .9, tilt: -.05 }], [cut2b + .5, { look: [-.5, .1], tilt: .06 }, .25], [tBal, { look: [0, 0], tilt: 0 }, .2], [tBal + .5, { look: [.95, -.5], tilt: .12, brow: .1 }, .2], [s('so') + .05, { look: [0, -.1], eye: 1.7, tilt: -.05, brow: -1 }, .16]], .2), jit = seen ? Math.sin(t * 50) * .04 : 0;
      A(jit, 24, 4.6, g => C.eagle(g, { t, rate: seen ? 24 : 9, seed: 0, ...lp, scream: seen }), { y: 19 + Math.sin(t * 4) * .15, sh: 0 });
      for (const [i, x, y, z] of [[1, -2.6, .7, 26.5], [2, 2.7, .9, 27], [3, -3.6, 2.6, 31], [4, 3.8, 2.9, 31]]) A(x + Math.sin(t * 2 + i) * .15, z, 4.2, g => C.eagle(g, { t, rate: seen ? 22 : 9, seed: i * 1.3, look: turn ? [x > 0 ? -.4 : .4, -.8] : [0, 0], eye: turn ? 1.5 : 1, brow: turn ? -1 : .9, scream: seen && i % 2 }), { y: 19 + y + Math.sin(t * 4 + i) * .2, sh: 0 });
    });
    if (t < tBal) F.streaks(g, t, .22, -1);
  }, (g, t) => T.pill(g, t, cut2b + .1, tBal + .1, 'TOP OF THE FOOD CHAIN', 470, 64, '#0f6a57', '#fff', -.012));
  const night = t => smooth(range(t, cut2c + .4, dk1));
  scene(cut2c, (g, t) => {     // the sun goes out
    const n = night(t), on = t > lamp, k = E.camAt([[cut2c, key([0, 1.4, -14], [0, 17.5, 40], 1120, .03)], [cutF1, key([0, 1.4, -8], [0, 19, 40], 1220, -.03)]], t), L = E.mixLight('dusk', 'night', n); L.beam = on ? 1.3 : 0;
    world(g, t, k, { light: L, st: { ex: on ? .2 : .6, still: on, ribbon: on ? 'WHO TURNED IT OFF?' : 'BALTIMORE' }, sh: shake(t, [[lamp, 16, .25]]), sky: g => { sun(g, 0, 78, 10, 1 - .9 * smooth(range(t, tSun + .1, dk1))); D.flock(g, t, 1500, flockSky(t, cut2c - .7, dk1 - cut2c, 1020)); } }, () => {
      for (const [i, n_, x, z] of [[0, 'ref', 0, 8], [1, 'worker', -2.3, 12], [2, 'texan', 2.4, 12]]) A(x, z, 2.05, H_(n_, { t, seed: i, armsTop: i === 0, pit: -1, ...(i === 0 ? { hl: [-150, -860], hr: [150, -860], cl: 0, cr: 0 } : {}), face: { eye: 1.5, look: [Math.sin(t * 3 + i) * .4, -.9], brow: -.9, mouth: 'o' } }), { sh: .24 });
      for (let i = 0; i < 5; i++) A((i - 2) * 3.2 + Math.sin(t * 5 + i) * .8, 22, 3.4, g => C.eagle(g, { t, rate: 22, seed: i, eye: 1.6, brow: -1, look: [Math.sin(t * 7 + i), 0], scream: true }), { y: 7 + Math.sin(t * 6 + i * 2) * 1.4, sh: 0 });
    });
    if (t > dk1 - .25 && t < lamp) { g.save(); g.globalAlpha = .55 * range(t, dk1 - .25, dk1); g.fillStyle = '#05040f'; g.fillRect(-50, -50, W + 100, H + 100); g.restore(); }
    F.flash(g, on ? .45 * Math.exp(-(t - lamp) * 10) : 0, '#fff6d8');
  });
  // torch-lit field: first the panic, then the culprit
  const beamCone = (g, x0, y0, x1, y1, w) => { const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a); g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(255,244,190,.75)'); gr.addColorStop(1, 'rgba(255,240,170,.22)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x0 + nx * 18, y0 + ny * 18); g.lineTo(x1 + nx * w, y1 + ny * w); g.lineTo(x1 - nx * w, y1 - ny * w); g.lineTo(x0 - nx * 18, y0 - ny * 18); g.fill(); g.restore(); };
  const eyesInDark = (g, t) => { for (let i = 0; i < 16; i++) { const x = 60 + 960 * hash1(i, 61), y = 420 + 520 * hash1(i, 62), b = C.blinkAt(t, i + 50); if (b > .5) continue; for (const d of [-1, 1]) { C.ell(g, x + d * 15, y, 11, 12 * (1 - b)); g.fillStyle = '#e9e0ff'; g.fill(); C.circ(g, x + d * 15 + 3, y, 4); g.fillStyle = '#140c18'; g.fill(); } } };
  scene(cutF1, (g, t) => {
    const L = { ...E.LIGHT.night, mul: '#8d88cf', beam: 0 }, sw = Math.sin((t - cutF1) * 5.4), k = E.camAt([[cutF1, key([-.4, 1.0, .9], [0, 1.35, 8], 1450, -.06)], [reveal, key([.3, 1.1, 1.5], [0, 1.3, 8], 1520, .03)]], t);
    world(g, t, k, { light: L, st: { ex: .05, still: true, ribbon: 'LIGHTS PLEASE' } }, () => {
      const cx = lerp(-1.3, -.1, range(t, cutF1, reveal)); A(cx, 7, 2.05, H_('ref', { t, seed: 3, walk: t * 2, crouch: 1.6, lean: .12, armsTop: true, hl: [-240, -230 + 50 * Math.sin(t * 15)], hr: [260, -230 - 50 * Math.sin(t * 15)], cl: 0, cr: 0, pit: .2, tilt: sw * .08, face: { eye: 1.55, look: [sw, .6], brow: -1, mouth: 'wob', ...talk(t, cutF1 + .2, .8), sweat: true } }), { sh: .26 });
      A(1.75, 9.4, 2.3, g => C.eagle(g, { t, perch: 1, seed: 2, eye: 1.5, brow: -.9, look: [-.6 + sw * .4, .5], carry: g => D.flashlight(g, -150, -330, Math.PI - .5 + sw * .35, 1.1) }), { y: .35, sh: .3 });
    });
    const p = scr(1.75 - .45, .35 + .8, 9.4), a = Math.PI - .5 + sw * .35; beamCone(g, p.x, p.y, p.x + Math.cos(a) * 900, p.y + Math.sin(a) * 900, 190); g.save(); g.globalAlpha = .9; eyesInDark(g, t); g.restore();
  }, (g, t) => { const p = scr(lerp(-1.3, -.1, range(t, cutF1, reveal)), 1.6, 7); T.bubble(g, t, cutF1 + .12, reveal - .02, "WHERE'S\nTHE BALL?", 430, 560, p.x, p.y - 150, 92); });
  scene(reveal, (g, t) => {
    const u = t - reveal, k = E.camAt([[reveal, key([.5, .55, 3.2], [.1, .62, 8], 2150, .05)], [oE, key([0, .6, 4.1], [0, .55, 8], 2150, 0)], [cut3, key([0, .6, 4.5], [0, .5, 8], 2150, -.03)]], t), on = smooth(range(t, reveal + .05, reveal + .22)), away = easeIn(range(t, cut3 - .28, cut3 + .05));
    world(g, t, k, { light: { ...E.LIGHT.night, beam: 0 }, st: { ex: .05, still: true } }, () => {
      const p = P(t, [[-1, { look: [-.9, 0], brow: 1.1, grin: 0, squash: 0, tilt: 0 }], [reveal + .2, { look: [0, -.1], eye: 1.7, brow: -.9, squash: .15, tilt: 0 }, .1], [reveal + .62, { look: [.5, 0], eye: 1, brow: 1.2, squash: 0, tilt: .14, squint: .22 }, .16]], .16);
      A(-.05, 8, 1.12, g => { glowAt(g, -300, 900, '255,240,180', .5 * on); D.raven(g, { t, thief: true, fly: away > 0 ? 1 : 0, seed: 7, hug: true, grin: u > .6 ? 1 : 0, ...p, carry: g => { g.save(); g.translate(0, -215); g.rotate(-.2 + Math.sin(t * 5) * .05); C.football(g, 1.25); g.restore(); } }); }, { y: away * 3, sh: .3 });
    });
    const p = scr(-.05, .4, 8); beamCone(g, 1120, 260, p.x + 20, p.y + 40, 300 * on + 40); const v = g.createRadialGradient(p.x, p.y, 330, p.x, p.y, 760); v.addColorStop(0, 'rgba(6,4,20,0)'); v.addColorStop(1, `rgba(6,4,20,${.78 * on + .1})`); g.fillStyle = v; g.fillRect(-60, -60, W + 120, H + 120); eyesInDark(g, t);
  }, (g, t) => { T.comic(g, t, reveal + .2, .42, 'GOTCHA!', 660, 480, 120, '#ffe04a', .08); T.stamp(g, t, oE, cut3 + .02, 'EAGLES ELIMINATED', 485, 560, 80); });

  // ================= 3 — STEEL FORTRESS / UNION BREAK =================
  const h1 = cut3 + .24, h2 = cut3 + .56, cut3b = s('entire') - .06, clk1 = cut3b + .24, cut3c = s('steel') - .16, up0 = cut3c, up1 = s('fortress') + .5, tW = e('fortress') + .1, cutL = s("it's") - .06, cut4 = s('Houston') - .11;
  scene(cut3, (g, t) => {     // muscle and hammer
    const k = E.camAt([[cut3, key([.7, .9, 1.4], [.1, 1.75, 7], 1500, .07)], [cut3b, key([-.2, 1.0, 2.0], [.1, 1.7, 7], 1650, -.04)]], t), sw = P(t, [[-1, { a: -1.2 }], [h1 - .2, { a: -1.5 }, .1], [h1 - .02, { a: .95 }, .12], [h1 + .12, { a: -1.4 }, .16], [h2 - .02, { a: .95 }, .12], [h2 + .16, { a: -1.1 }, .2]], .12).a;
    world(g, t, k, { light: 'gold', st: { ex: .8, pal: [mixP(7)], ribbon: 'PITTSBURGH STEEL' }, sh: shake(t, [[h1, 40, .3], [h2, 46, .3]]) }, () => {
      A(-.15, 7, 2.15, H_('worker', { t, seed: 1, armsTop: true, armW: 134, lean: sw * .09, crouch: .3 + .3 * Math.max(0, sw), hl: [235, -455 + sw * 80], hr: [290, -640 + sw * 190], cl: 1, cr: 1, face: { look: [.6, .4], brow: 1.2, mouth: 'teeth' }, over: g => { const x = 290, y = -640 + sw * 190; D.hammer(g, x, y, sw, .95); C.gripFingers(g, x, y - 14, 1, '#ffc531', .8); } }), { sh: .26 });
      A(1.35, 6.8, 1, g => { D.beam(g, 900, 200); C.rr(g, -330, 100, 660, 440, 20); C.ink(g, '#4b5470', 18); }, { y: .55, sh: .4 });
      A(-2.0, 12, 2.1, H_('worker2', { t, seed: 5, walk: t * 2, armsTop: true, hl: [-130, -820], hr: [130, -820], cl: 1, cr: 1, over: g => { g.save(); g.translate(0, -900); D.beam(g, 1100); g.restore(); }, face: { brow: .8, mouth: 'flat' } }), { sh: .24 });
    });
    for (const h of [h1, h2]) if (t > h && t < h + .3) { const p = scr(1.12, .85, 6.8); F.burst(g, p.x, p.y, 190 * Math.exp(-(t - h) * 5), t, '#ffe04a', 11); for (let i = 0; i < 18; i++) { const u = t - h, a = -Math.PI * hash1(i, h), v = 900 + 900 * hash1(i, 3); g.fillStyle = i % 2 ? '#ffd23f' : '#ff8a2a'; C.circ(g, p.x + Math.cos(a) * v * u, p.y + Math.sin(a) * v * u + 1800 * u * u, 9); g.fill(); } }
  }, (g, t) => { T.comic(g, t, h1, .28, 'CLANG!', 660, 560, 130, '#ffd23f', .1); T.comic(g, t, h2, .28, 'CLANG!', 380, 500, 130, '#ff9a4a', -.1); });
  scene(cut3b, (g, t) => {    // beams snap together, welder's sparks
    const q = easeIn(range(t, cut3b, clk1)), k = E.camAt([[cut3b, key([0, 5.4, 3], [0, 5.6, 12], 1500, -.05)], [cut3c, key([0, 5.6, 4.4], [0, 5.7, 12], 1600, .05)]], t);
    world(g, t, k, { light: 'gold', tufts: false, st: { ex: .9, pal: [mixP(7)], ribbon: 'PITTSBURGH STEEL' }, sh: shake(t, [[clk1, 44, .3]]) }, () => {
      A(-2.05, 12, 2.4, g => D.beam(g, 1500, 170), { y: 4.6, sh: 0 }); A(lerp(9, 1.95, q), 12, 2.4, g => D.beam(g, 1500, 170), { y: 4.6, sh: 0 });
      A(-1.4, 11.8, 2.05, H_('worker2', { t, seed: 5, armsTop: true, armW: 130, hr: t > clk1 ? [300, -160] : [230, -420], hl: [-230, -420], cr: 1, crouch: t > clk1 ? 1.4 : .2, lean: .14, face: { look: [.7, .5], brow: 1, mouth: 'teeth' }, hat: 'hard' }), { y: 4.8, sh: 0 });
      A(lerp(9.6, 2.3, q), 11.8, 2.05, H_('worker', { t, seed: 6, armsTop: true, armW: 130, hr: [240, -820], hl: [-240, -820], cr: 1, cl: 1, face: { look: [-.5, 0], brow: .9, mouth: 'shout' } }), { y: 4.8, sh: 0 });
    });
    if (t > clk1) { const p = scr(0, 4.65, 11.8); F.burst(g, p.x, p.y, 90 + 40 * Math.sin(t * 60), t * 9, '#eafcff', 9); for (let i = 0; i < 34; i++) { const u = ((t * 2.2 + hash1(i, 2)) % 1), a = -Math.PI * hash1(i, 5), v = 420 + 460 * hash1(i, 6); g.globalAlpha = 1 - u; g.fillStyle = i % 2 ? '#ffd23f' : '#fff'; C.circ(g, p.x + Math.cos(a) * v * u, p.y + Math.sin(a) * v * u + 700 * u * u, 8); g.fill(); } g.globalAlpha = 1; }
  });
  const FZF = 24;               // fortress depth
  scene(cut3c, (g, t) => {    // it rises; then the whistle
    const kf = range(t, up0, up1), froz = t > tW + .12, tt = froz ? tW + .12 : t, k = E.camAt([[cut3c, key([1.6, .9, .4], [0, 5.5, 24], 1050, .06)], [up1, key([-.6, 1.0, -.6], [0, 6.4, 24], 1150, -.02)], [tW, key([0, 1.0, .4], [.4, 7.6, 24], 1300, 0)], [tW + .3, key([.2, 1.0, 3], [1.2, 9.0, 24], 1900, .03)], [cutL, key([.2, 1.0, 2.4], [.2, 6.4, 24], 1500, 0)]], t);
    world(g, t, k, { light: 'gold', crowdT: t, st: { ex: froz ? .1 : 1, still: froz, pal: [mixP(7)], ribbon: froz ? '12:00' : 'UNSTOPPABLE' }, sh: shake(t, [...[0, .16, .3, .45, .6, .74, .9, 1.02].map(q => [up0 + q * (up1 - up0) + .1, 26, .18]), [tW, 20, .5]]) }, () => {
      A(0, FZF, 11.5, g => { D.fortress(g, kf, t); if (t > tW) { const v = t - tW; for (let i = 0; i < 7; i++) { const u = v * 1.5 - i * .1; if (u < 0 || u > 1) continue; g.save(); g.globalAlpha = 1 - u; C.circ(g, 330 + 420 * u * (i % 2 ? 1 : -.6), -960 - 260 * u, 50 + 110 * u); C.ink(g, '#fff', 10); g.restore(); } } }, { sh: .8 });
      for (const [i, n, x, z] of [[0, 'worker', -1.5, 9.5], [1, 'worker2', 1.6, 9.9], [2, 'worker', -3.3, 13], [3, 'worker2', 3.4, 13]]) { const dn = froz, w = Math.sin(tt * 15 + i * 2); A(x, z, 2.1, H_(n, { t, seed: i, armsTop: true, armW: 124, dir: x > 0 ? -1 : 1, hr: dn ? [220, -640] : [210, -640 + 190 * w], cr: 1, hl: [-60, -430], cl: 1, lean: dn ? 0 : w * .07, face: dn ? { eye: 1.35, look: [x > 0 ? -.4 : .4, -.7], brow: -.4, browY: .3, mouth: 'smile' } : { look: [0, 0], brow: 1.2, mouth: i % 2 ? 'teeth' : 'shout' }, over: g => { const y = dn ? -640 : -640 + 190 * w; D.hammer(g, 210, y, .3 + (dn ? 0 : w * .6), .72); C.gripFingers(g, 210, y - 12, 1, '#ffc531', .7); } }), { sh: .24 }); }
      A(4.3, 20, .95, thief({ t, look: [-.9, 0], brow: 1.1, grin: 1 }), { y: 0, sh: .3 });
    });
    if (kf < 1) for (let i = 0; i < 9; i++) { const p = scr((hash1(i, 3) - .5) * 14, 0, FZF - 1); F.dust(g, t, up0 + i * .12, p.x, p.y, 150, 7, '#d9d3e6', .5); }
  }, (g, t) => T.comic(g, t, tW, .62, 'TWEEEET!', 640, 640, 112, '#ffd23f', .08));
  const stl = e('lunchtime') + .28;
  scene(cutL, (g, t) => {     // lunch on a girder, legs dangling
    const k = E.camAt([[cutL, key([.3, 9.0, 2.5], [0, 8.55, 12], 1600, .03)], [cutL + .5, key([0, 9.0, 3.2], [0, 8.55, 12], 1680, 0)], [cut4, key([0, 9.0, 4.0], [0, 8.6, 12], 1720, -.01)]], t), bite = t > cutL + .5 ? 1 : 0, ch = Math.abs(Math.sin(t * 9));
    world(g, t, k, { light: 'day', tufts: false, st: { ex: .02, still: true, pal: [mixP(7)], ribbon: 'OUT TO LUNCH' } }, () => {
      A(0, 12.2, 2.4, g => { for (const x of [-820, 780]) { g.beginPath(); g.moveTo(x, -20); g.lineTo(x * .3, -2600); C.ink(g, null, 14); } }, { y: 7.2, sh: 0 });
      for (const [i, n, x] of [[0, 'worker', -1.72], [2, 'worker2', 1.72], [1, 'worker', 0]]) { const mid = i === 1, L = Math.sin(t * 3 + i * 1.7) * 34;
        A(x, 11.9, 2.15, H_(n, { t, seed: i * 2 + 1, armsTop: true, armW: 128, stance: -10, fl: [L * .8 - 14, -10 - Math.abs(L) * .7], fr: [L * .8 + 14, -10 - Math.abs(L) * .3], hl: mid ? [-170, -580 - ch * 14] : i ? [-190, -330] : [-150, -560 + 30 * ch], hr: mid ? [170, -580 - ch * 14] : i ? [150, -600 + 20 * ch] : [200, -320], cl: 1, cr: 1, tilt: mid ? 0 : Math.sin(t * 2 + i) * .06, stache: mid ? '#3a2320' : n === 'worker' ? '#8a5a34' : null, face: mid ? { eye: 1, look: [0, 0], blink: t > stl + .2 && t < stl + .32 ? 1 : 0, squint: .34, brow: 0, mouth: bite && ch > .5 ? 'o' : 'flat' } : { look: [i ? -.2 : .3, .1], squint: .2, brow: 0, mouth: ch > .5 ? 'smile' : 'flat' }, over: g => { if (mid) { g.save(); g.translate(0, -590 - ch * 14); g.rotate(-.03); D.sandwich(g, bite, .74); g.restore(); for (const d of [-1, 1]) C.gripFingers(g, d * 165, -575 - ch * 14, 1, '#ffc531', .62); } else if (i) { g.save(); g.translate(150, -630 + 20 * ch); g.rotate(-.5); C.rr(g, -42, -110, 84, 170, 18); C.ink(g, '#3f8fd6', 13); C.rr(g, -28, -140, 56, 40, 10); C.ink(g, '#c3cbd8', 11); g.restore(); C.gripFingers(g, 150, -600 + 20 * ch, 1, '#ffc531', .6); } else { g.save(); g.translate(-150, -600 + 30 * ch); g.rotate(.4); C.circ(g, 0, 0, 58); C.ink(g, '#d8232f', 12); C.pth(g, [[0, -56], [20, -96], [40, -70]]); C.ink(g, '#4fc258', 8); g.restore(); } } }), { y: 7.2, sh: 0 }); }
      A(0, 11.6, 2.4, g => D.beam(g, 3400, 96), { y: 7.5, sh: 0 });
      for (const [x, o] of [[-.92, 1]]) A(x, 11.95, 1.6, g => D.lunchbox(g, o), { y: 7.62, sh: 0 });
      // the bolt goes missing, very quietly
      const hp = range(t, stl - .5, stl), gb = stl + .1, off = easeIn(range(t, gb + .22, cut4 + .1)); if (t > stl - .55) { const fl = hp < 1 || off > 0, y = 7.62 + Math.sin(hp * Math.PI) * 1.3 + off * 3.4; A(lerp(4.4, .88, smooth(hp)) + off * 1.0, 11.5, .95, thief({ t, fly: fl ? 1 : 0, rate: 18, look: t > gb + .1 ? [-.8, .1] : [.2, .9], brow: 1.1, tilt: t > stl && t < gb ? .5 : 0, grin: t > gb ? 1 : 0, carry: t > gb ? g => { g.save(); g.translate(0, -180); D.bolt(g, 1.5); g.restore(); } : undefined }), { y, sh: 0 }); }
    });
  }, (g, t) => { const p = scr(0, 9.0, 11.9); T.bubble(g, t, stl - .06, cut4 - .02, 'UNION BREAK.', 470, 480, p.x, p.y - 190, 90); });

  // ================= 4 — HOUSTON / DALLAS AGAIN =================
  const zo = s('entire', 2) - .1, cut4b = s('And') - .06, tNot = s('somehow') + .18, run = s('Dallas') - .1, cutF = s('AGAIN') - .1, o5 = s('AGAIN') + .06, cut5 = s('Buffalo') - .1;
  const txSp = ['texan', 'texan2', 'texan3'].map((n, j) => [0, 1, 2, 3].map(q => (g) => D.sprite(`tx${j}${q}`, g => C.human(g, { ...K[n], t: q * .1, seed: j, run: q / 4, dir: 1, armsTop: true, hr: j === 1 ? [240, -860] : undefined, cr: j === 1 ? 0 : .5, face: { look: [0, 0], brow: .6, mouth: 'shout' } }), .3, 1100, 1500, 60)(g)));
  const txRow = (t, i, sp = 3) => txSp[i % 3][Math.floor(((t * sp + hash1(i, 7)) % 1 + 1) % 1 * 4)];
  scene(cut4, (g, t) => {
    const u = smoother(range(t, zo, e('Texas') - .1)), k = E.camAt([[cut4, key([.35, 1.5, 2.9], [0, 1.75, 7], 1650, .06)], [zo, key([-.1, 1.6, 3.2], [0, 1.8, 7], 1700, -.02)], [e('Texas') - .15, key([0, 8.6, -13], [0, 3.6, 24], 1180, .02)], [cut4b, key([0, 9.2, -15.5], [0, 3.8, 24], 1150, 0)]], t), pp = P(t, [[-1, { hl: [-215, -265], hr: [205, -960], cr: .3, tilt: .06, face: { look: [.2, 0], squint: .25, brow: .5, mouth: 'smirk' } }], [cut4 + .42, { hr: [215, -265], tilt: -.03, face: { look: [0, 0], brow: .4, mouth: 'grin' } }, .25], [zo - .05, { hl: [-330, -640], hr: [330, -640], cl: 0, cr: 0, face: { look: [0, 0], brow: .3, mouth: 'grin' } }, .25]], .25), bz = i => Math.abs(Math.sin(t * 8 + i * 1.9)) * .3;
    world(g, t, k, { light: 'gold', tufts: u < .5, st: { ex: 1, pal: [mixP(24)], ribbon: "EVERYTHING'S BIGGER" }, sh: shake(t, [[zo + .2, 14, .9]]) }, () => {
      A(0, 7, 2.1, H_('texan', { t, seed: 2, armsTop: true, ...pp }), { sh: .25 });
      if (t > zo - .1) for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) { const i = r * 15 + c, x = (c - 7) * 2.05 + (r % 2) * 1 + (hash1(i, 1) - .5) * .5, z = 9.5 + r * 2.5; if (r % 4 === 2 && c % 4 === 1) { A(x, z, 2.7, g => D.truck(g, { t, seed: i, col: ['#c8202f', '#17305f', '#f4f1ea'][i % 3] }), { sh: .42 }); continue; } if (r % 3 === 1 && c % 5 === 3) A(x + .8, z + .2, 3.0, g => D.txFlag(g, t, i), { sh: 0 }); A(x, z, 2.05, txRow(t, i, 1.4), { y: bz(i), sh: .2 }); }
      A(-7.6, 8.2, .95, thief({ t, look: [.9, -.3], brow: .8, back: undefined }), { sh: .3 });
    });
    if (u > .05 && u < .9) F.speedLines(g, t, .35, 540, 800); if (u > .7) F.confetti(g, t, e('Texas') - .45, 90, ['#c8202f', '#17305f', '#fff']);
  }, (g, t) => T.pill(g, t, s('state') + .1, cut4b - .06, 'POPULATION: ALL OF IT', 480, 66, '#c8202f', '#fff', .01));
  scene(cut4b, (g, t) => {    // Dallas can feel it coming
    const rn = t - run, k = E.camAt([[cut4b, key([.2, 1.3, 1.9], [0, 1.6, 7], 1500, .03)], [run, key([0, 1.35, 2.6], [0, 1.7, 7], 1700, 0)], [run + .2, key([0, 1.4, 1.0], [0, 1.7, 7], 1350, -.02)], [cutF, key([0, 1.4, 1.2], [0, 1.6, 7], 1400, .03)]], t), hit = rn > .16;
    world(g, t, k, { light: 'gold', st: { ex: .8, pal: [mixP(16), mixP(24), mixP(24)], ribbon: 'UH OH, DALLAS' }, wind: hit ? 1.4 : .2, sh: { sx: wob(t, 1, 16) * (6 + 20 * range(t, tNot, run + .2)), sy: wob(t, 2, 19) * (6 + 24 * range(t, tNot, run + .2)), r: 0 } }, () => {
      const sp = hit ? (t - run - .16) : 0, p = P(t, [[-1, { hl: [-218, -262], hr: [218, -262], tilt: 0, face: { look: [.5, 0], squint: .2, brow: .3, mouth: 'smirk' } }], [cut4b + .22, { tilt: .05, face: { look: [.9, -.1], brow: -.2, squint: 0, mouth: 'flat' } }, .2], [tNot, { tilt: 0, face: { look: [0, 0], squint: .4, brow: -.3, mouth: 'flat', ...talk(t, tNot + .04, .5, ['o', 'flat']) } }, .2], [run + .1, { hl: [-280, -760], hr: [280, -760], cl: 0, cr: 0, face: { eye: 1.6, look: [0, 0], brow: -1, mouth: 'shout' } }, .12]], .2);
      A(Math.sin(sp * 16) * .4, 7 - .02, 2.05, g => { g.save(); if (hit) g.scale(Math.cos(sp * 24), 1); C.human(g, { ...K.cowboy, t, seed: 2, armsTop: true, ...p, hat: hit ? 'bald' : 'cowboy' }); g.restore(); if (hit) F.stars(g, t, 0, -980, 190, 1.4); }, { sh: .24, y: hit ? Math.abs(Math.sin(sp * 11)) * .5 : 0 });
      if (hit) A(sp * 1.6 - .2, 6.9, 2.05, g => { g.save(); g.translate(0, -600); g.rotate(sp * 9); g.translate(0, 420); C.HATS.cowboy.front(g, { hatCol: K.cowboy.hatCol, hatBand: K.cowboy.hatBand }); g.restore(); }, { y: 1.8 + sp * 5 - sp * sp * 5, sh: 0 });
      for (let i = 0; i < 90; i++) { const z = 9 + 40 * hash1(i, 21) - Math.max(0, rn + .25) * 26 + (i % 3) * 3, zz = z < 1.6 ? z + 38 : z, x = (hash1(i, 22) - .5) * 15; if (t < tNot - .1 || Math.abs(x) < .75 + (zz < 8 ? .45 : 0) || (rn < 0 && zz < 12)) continue; if (i % 17 === 5) A(x * 1.1, zz, 2.7, g => D.truck(g, { t, seed: i, col: ['#c8202f', '#17305f'][i % 2] }), { sh: .4 }); else A(x, zz, 2.1, txRow(t, i, 3.6), { y: Math.abs(Math.sin(t * 11 + i)) * .16, sh: .22, flip: i % 2 }); }
    });
    if (hit) { for (let i = 0; i < 9; i++) { const p = scr((hash1(i, 4) - .5) * 5, 0, 6); F.dust(g, t, run + .1 + i * .1, p.x, p.y, 190, 7, '#ecdcbc', .6); } F.streaks(g, t, .2, 1); }
  }, (g, t) => { const p = scr(0, 1.6, 7); T.bubble(g, t, tNot, run + .24, 'NOT AGAIN.', 500, 560, p.x, p.y - 180, 104); T.comic(g, t, run + .28, .6, 'YEEEHAW!', 600, 500, 118, '#ff7a72', .08); });
  scene(cutF, (g, t) => {     // the same fan. of course.
    const k = E.camAt([[cutF, key([0, 2.5, 47.8], [0, 2.66, 54], 1800, .04)], [o5 + .1, key([0, 2.5, 48.5], [0, 2.68, 54], 2000, -.02)], [cut5, key([0, 2.5, 49.4], [0, 2.7, 54], 2200, -.03)]], t), sb = Math.sin(t * 9), cry = smooth(range(t, o5, o5 + .2));
    world(g, t, k, { light: 'gold', st: { ex: .1, pal: [mixP(16)], ribbon: 'MAYBE NEXT YEAR (AGAIN)' }, post: false, tufts: false, sh: shake(t, [[o5, 30, .3]]) }, () => {
      A(-1.75, 53.7, 2.3, H_('cowboy', { t, seed: 5, skin: '#a86b42', stache: null, armsTop: true, hl: [-110, -690], hr: [110, -690], cl: .1, cr: .1, tilt: -.12 + sb * .04, face: { blink: 1, look: [.3, .4], brow: -1, mouth: 'wob' } }), { y: 1.0, sh: 0 });
      A(1.75, 53.7, 2.3, H_('cowboy', { t, seed: 9, stache: '#d9a441', hat: 'bald', armsTop: true, hl: [-190, -470], hr: [120, -780], cr: 0, tilt: .16, face: { blink: 1, look: [-.5, -.4], brow: -.9, mouth: 'frown' } }), { y: 1.0, sh: 0 });
      A(0, 53, 2.45, g => { C.human(g, { ...K.cowboy, t, seed: 2, hat: 'bag', stache: null, armsTop: true, crouch: .3 + .14 * Math.max(0, sb), tilt: lerp(.03, .2, cry) + sb * .03, hl: [-180, -330 + cry * 30], hr: [180, -330 + cry * 30], face: { eye: lerp(1.1, 1.35, cry), look: [0, lerp(-.1, .55, cry)], brow: -1, squint: .25 * cry, mouth: 'frown' }, front: g => { g.font = '800 92px OS'; g.textAlign = 'center'; g.fillStyle = '#c3cbd8'; g.fillText('DALLAS', 0, -330); } }); if (cry > .1) for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { const q = ((t * 1.9 + i / 5) % 1), sx = d * (96 + q * 250), sy = -745 - Math.sin(q * 2.4) * 150 + q * q * 420; g.save(); g.globalAlpha = 1 - q * .6; C.ell(g, sx, sy, 20, 30, d * -.7); C.ink(g, '#8fdcff', 8); g.restore(); } }, { y: 1.0, sh: 0 });
      wallPanels(['#1d2f5e', '#c3cbd8']);
    });
  }, (g, t) => T.score(g, t, cutF + .02, cut5, 'DALLAS ELIMINATED.', 'AGAIN.', '#ff3b4e', 560, 82));

  // ================= 5 — STAMPEDE / THE TABLE =================
  const cut5b = s('stampede') - .1, smash = s('stampede') + .16, cut5c = s('And', 2) + .02, tTab = s('table') - .05, jump = s('they') + .1, fzA = jump + .3, imp = s('yet') + .14, cut6 = imp + .8;
  const buf = [0, 1, 2, 3, 4, 5].map(q => g => D.sprite('bf' + q, g => C.buffalo(g, { t: q * .11, run: q / 6 }), .42, 1300, 1150, 60)(g)), bfr = (t, i) => buf[Math.floor(((t * 3.1 + hash1(i, 3)) % 1 + 1) % 1 * 6)];
  scene(cut5, (g, t) => {
    const u = t - cut5, k = E.camAt([[cut5, key([-2.4, .8, 0], [1.4, 1.9, 12], 1600, .08)], [cut5b, key([1.6, .7, -.8], [-1.2, 1.9, 12], 1640, -.06)]], t);
    world(g, t, k, { light: 'day', st: { ex: 1, pal: [mixP(0)], ribbon: 'LET THEM RUN' }, wind: 1.5, sh: { sx: wob(t, 1, 18) * 18, sy: wob(t, 2, 21) * 24, r: wob(t, 5, 9) * .006 } }, () => {
      for (let i = 0; i < 46; i++) { const z = 4.8 + 24 * hash1(i, 31), x = -26 + ((hash1(i, 32) * 40 + (u + .5) * (15 + 3 * hash1(i, 33))) % 44); A(x, z, 2.7 + .4 * hash1(i, 34), bfr(t, i), { y: Math.abs(Math.sin(t * 13 + i)) * .3, sh: .36 }); }
      A(lerp(-2, 5, range(t, cut5, cut5b)) + 1, 7.2, 2.0, H_('ref', { t, seed: 3, run: t * 4.4, dir: 1, armsTop: true, hl: [-120, -820], hr: [170, -820 + 60 * Math.sin(t * 24)], cl: 0, cr: 0, yaw: -.8, face: { eye: 1.7, look: [-.95, 0], brow: -1, mouth: 'shout', sweat: true } }), { sh: .24 });
    });
    for (let i = 0; i < 16; i++) { const ti = cut5 - .3 + i * .1, p = scr((hash1(i, 4) - .5) * 10, 0, 6 + 5 * hash1(i, 5)); F.dust(g, t, ti, p.x, p.y, 105, 6, '#e2d2b4', .5); F.kickGrass(g, t, ti, p.x, p.y, 1.2, 9); } F.grass(g, t, .8, 1); F.streaks(g, t, .22, 1);
  });
  scene(cut5b, (g, t) => {    // through the wall. lunch continues.
    const u = t - smash, k = E.camAt([[cut5b, key([-.6, 1.3, .6], [.3, 3.4, 16], 1250, -.04)], [cut5c, key([.3, 1.3, 1.4], [0, 3.0, 16], 1320, .03)]], t), ch = Math.abs(Math.sin(t * 8));
    world(g, t, k, { light: 'day', st: { ex: 1, pal: [mixP(0)], ribbon: 'LET THEM RUN' }, wind: .9, sh: shake(t, [[smash, 95, .9], [smash + .35, 40, .4]]) }, () => {
      A(.4, 22, 8.6, g => D.fortress(g, 1, t, u), { sh: u > .2 ? 0 : .7 });
      if (u > -.5) for (let i = 0; i < 26; i++) { const z = 25 + 14 * hash1(i, 41) - Math.max(0, u + .1) * 15, x = (hash1(i, 42) - .5) * 15 + (u + .4) * 2; if (z < 9.6 || (u < 0 && z < 24)) continue; A(x, z, 3.0, bfr(t, i), { y: Math.abs(Math.sin(t * 13 + i)) * .5, sh: .36, flip: x > 1 }); }
      A(0, 7.0, 2.1, H_('worker', { t, seed: 1, armsTop: true, armW: 128, crouch: 1.5, stance: 34, fl: [-30, 0], fr: [30, 0], hl: [-165, -560 - ch * 12], hr: [165, -560 - ch * 12], cl: 1, cr: 1, tilt: u > .1 ? Math.sin(t * 40) * .012 : 0, face: { look: [u > .5 ? .8 : 0, u > .5 ? -.3 : .1], squint: .3, brow: u > .5 ? -.1 : 0, mouth: ch > .5 ? 'o' : 'flat' }, back: g => { g.save(); g.translate(0, -100); C.rr(g, -190, -60, 380, 160, 14); C.ink(g, '#8a5f3c'); g.restore(); }, over: g => { g.save(); g.translate(0, -570 - ch * 12); D.sandwich(g, 1.4, .72); g.restore(); C.gripFingers(g, -165, -556 - ch * 12, 1, '#ffc531', .62); C.gripFingers(g, 100, -556 - ch * 12, 1, '#ffc531', .62); } }), { sh: .27 });
    });
    const p = scr(.4, 2, 20); if (u > 0 && u < .2) F.burst(g, p.x, p.y, 460 * easeOut(u / .15), t, '#ffd23f', 15); for (let i = 0; i < 7; i++) { const q = scr((i - 3) * 1.6, 0, 18); F.dust(g, t, smash + i * .05, q.x, q.y, 240, 8, '#d9d3e6', .8); } F.grass(g, t, u > 0 ? .6 : 0, -1);
  }, (g, t) => { T.comic(g, t, smash, .5, 'CRASH!', 650, 470, 120, '#ff5d6c', .1); });
  scene(cut5c, (g, t) => {    // a table. an untouched table.
    const fr = t > fzA && t < imp - .12, q = fr ? fzA + (t - fzA) * .05 : t < imp - .12 ? t : imp - .12 + (t - imp + .12), up = range(t, jump, fzA), dn = easeIn(range(t, imp - .13, imp)), hitd = t > imp, u = t - imp, Y0 = 2.05, yT = .8, ypk = 4.5, y = hitd ? .12 + Math.abs(Math.sin(u * 9)) * .3 * Math.exp(-u * 5) : dn > 0 ? lerp(ypk, yT, dn) : up > 0 ? lerp(Y0, ypk, easeOut(up)) + (fr ? Math.sin(t * 3) * .05 : 0) : Y0, x = lerp(-1.55, .75, up);
    const k = E.camAt([[cut5c, key([.5, 1.2, .4], [-1.5, 1.9, 8], 1300, -.05)], [tTab - .05, key([.2, 1.1, .9], [-1.0, 2.4, 8], 1450, .02)], [tTab, key([.6, .9, 3.0], [.75, .95, 8], 1900, 0)], [jump - .04, key([.6, .9, 3.4], [.75, .9, 8], 1950, .02)], [jump + .02, key([0, 1.1, -.2], [0, 2.9, 8], 1250, .05)], [fzA, key([.3, 1.0, .4], [.4, 3.6, 8], 1400, .02)], [imp - .13, key([.5, 1.0, 1.2], [.6, 3.7, 8], 1550, -.05)], [imp, key([.4, 1.0, .2], [.6, 1.4, 8], 1400, .02)], [cut6, key([.5, 1.05, 1.0], [.7, 1.3, 8], 1500, -.02)]], t);
    if (t > tTab - .05 && t < tTab) Object.assign(k, key([.6, .9, 3.0], [.75, .95, 8], 1900, 0));
    world(g, t, k, { light: 'day', crowdT: t, st: { ex: fr ? .05 : 1, still: fr, pal: [mixP(0)], ribbon: hitd ? 'SUPER BOWL!!!' : fr ? '...' : 'TABLE SPOTTED' }, sh: shake(t, [[imp, 110, .8]]) }, () => {
      A(.75, 8, 2.1, g => { D.table(g, hitd ? easeOut(clamp(u / .1)) : 0, t); if (!hitd && t > tTab && t < jump) { for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.6; g.save(); g.translate(Math.cos(a) * 420, -560 + Math.sin(a * 1.3) * 70); g.rotate(t * 2); const z = 30 + 14 * Math.sin(t * 8 + i); C.pth(g, [[0, -z], [z * .2, -z * .2], [z, 0], [z * .2, z * .2], [0, z], [-z * .2, z * .2], [-z, 0], [-z * .2, -z * .2]]); C.ink(g, '#fff6c8', 7); g.restore(); } C.rr(g, 180, -404, 130, 70, 8); C.ink(g, '#ffd23f', 9); g.font = '800 44px OS'; g.fillStyle = '#17131f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NEW', 245, -367); } }, { sh: .5 });
      A(-1.65, 8.2, 2.1, g => { C.rr(g, -330, -960, 660, 960, 20); C.ink(g, '#1546b5', 18); for (const yy of [-700, -420]) { C.rr(g, -330, yy, 660, 34, 4); C.ink(g, '#e23140', 10); } g.font = '800 120px OS'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAFIA', 0, -540); }, { sh: .4 });
      const b = P(t, [[-1, { hl: [-230, -760], hr: [230, -760], cl: 1, cr: 1, crouch: .2, face: { look: [.2, 0], brow: .8, mouth: 'shout' } }], [tTab - .4, { hr: [330, -470], hl: [-215, -265], cr: .2, face: { eye: 1.35, look: [.6, .7], brow: .2, browY: .3, mouth: 'grin' } }, .2], [jump - .18, { crouch: 1.7, hl: [-300, -420], hr: [-60, -300], face: { look: [.6, .6], brow: 1, mouth: 'teeth' } }, .14], [jump + .04, { crouch: 0, air: 1, hl: [-330, -760], hr: [330, -760], cl: 0, cr: 0, face: { eye: 1.3, look: [.1, .3], brow: .6, mouth: 'shout' } }, .12]], .2);
      if (!hitd) { const rt = up > 0 ? lerp(0, 1.35, smooth(up)) + dn * .2 : 0; A(x, 7.9, 2.05, g => { g.save(); g.translate(0, -480); g.rotate(rt); g.translate(0, 480); C.human(g, { ...K.bfan, t: fr ? fzA : t, seed: 4, armsTop: true, ...b }); g.restore(); }, { y, sh: .26 }); }
      else { const arm = smooth(range(t, imp + .12, imp + .3)); A(.75, 7.9, 2.05, g => { g.save(); g.translate(0, -60); g.rotate(-1.42); g.translate(0, 330); C.human(g, { ...K.bfan, t, seed: 4, armsTop: true, hl: [-250, -520], hr: [lerp(250, 330, arm), lerp(-400, -520, arm)], cl: .2, cr: 1, face: { look: [.3, 0], brow: .2, mouth: 'grin', eye: 1.05, ...talk(t, imp + .2, .4, ['shout', 'grin']) } }); g.restore(); F.stars(g, t, -390, -330, 150, 1.2); }, { y: y + .25, sh: .4 }); }
      for (let i = 0; i < 9; i++) { const xx = [-3.3, 3.0, 3.8, -2.9, 2.5, 4.4, -4.2, 3.4, 1.9][i], z = 10.2 + (i % 4) * .9, j = fr ? .2 : Math.abs(Math.sin(t * (hitd ? 12 : 7) + i * 1.7)); A(xx, z, 2.0, H_('bfan', { t: fr ? fzA : t, seed: i * 2, skin: ['#f0c096', '#9a623e', '#d9a273'][i % 3], num: ['17', '78', '34'][i % 3], beard: i % 2 ? null : '#6b4126', armsTop: true, hl: [-200, -820], hr: [200, -820], cl: 0, cr: 0, face: { eye: fr ? 1.6 : 1.2, look: fr ? [-.5, -.8] : [0, 0], brow: fr ? -.8 : .3, mouth: fr ? 'o' : 'shout' } }), { y: j * (hitd ? .5 : .22), sh: .24 }); }
      A(2.05, 9.2, .85, thief({ t, look: [-.8, fr ? -.8 : .1], eye: fr ? 1.4 : 1, brow: .8, grin: hitd ? 1 : 0, carry: g => { g.save(); g.translate(30, -170); D.bolt(g, 1.1); g.restore(); } }), { sh: .3 });
    });
    if (hitd) { const p = scr(.75, .7, 8); if (u < .14) F.burst(g, p.x, p.y, 420 * easeOut(u / .1), t, '#ffd23f', 15); planks(g, t, imp, p, 18, 12); F.dust(g, t, imp, p.x, p.y + 120, 260, 11, '#f4efe2', .8); F.confetti(g, t, imp - .1, 130, ['#1546b5', '#e23140', '#fff', '#ffd23f']); } if (fr) { g.save(); g.globalAlpha = .18; g.fillStyle = '#1546b5'; g.fillRect(-60, -60, W + 120, H + 120); g.restore(); F.speedLines(g, 1, .35, 640, 760); }
  }, (g, t) => { T.comic(g, t, imp, .3, 'BOOM!', 660, 500, 170, '#ffd23f', .1); const p = scr(.1, .8, 7.9); T.bubble(g, t, imp + .22, cut6 + .02, 'WORTH IT.', 560, 600, p.x + 60, p.y - 130, 112); });

  // ================= 6 — VIKINGS v LIONS / THE REFEREE HAS HAD ENOUGH =================
  const tDet = s('Detroit') - .06, bang = s('Lions') + .3, cut7 = s('At') + .1, strip = cut7 + .42, toss = strip + .34, drop = s('officially') - .05, tQ = s('resigned') - .1, tw = tQ + .62, cut8 = s('But') - .08;
  const clash = (g, t) => {
    const c1 = easeIn(range(t, tDet + .3, bang)), k = E.camAt([[cut6, key([-2.3, .7, .4], [-1.2, 1.6, 9], 1300, .07)], [tDet - .02, key([-1.2, .8, 1.4], [-1.0, 1.75, 9], 1450, .02)], [tDet, key([1.9, .8, .6], [1.1, 1.8, 9], 1350, -.06)], [s('brings', 5), key([1.2, .9, 1.0], [.8, 1.8, 9], 1450, -.02)], [s('brings', 5) + .02, key([0, 1.1, -1.6], [0, 2.0, 9], 1300, 0)], [bang, key([0, 1.2, -.4], [0, 2.1, 9], 1420, .03)], [cut7, key([0, 1.3, .2], [0, 2.2, 9], 1480, -.02)]], t);
    if (t > tDet - .02 && t < tDet) Object.assign(k, key([1.9, .8, .6], [1.1, 1.8, 9], 1350, -.06));
    world(g, t, k, { light: 'day', st: { ex: t > bang ? .7 : 1, pal: [mixP(23), mixP(23, 21), mixP(21)], ribbon: 'MINNESOTA vs DETROIT' }, wind: .6, sh: shake(t, [[cut6 + .5, 20, .3], [tDet + .5, 34, .4], [bang, 100, .8], [bang + .35, 24, .3], [bang + .7, 24, .3]]) }, () => {
      if (t < bang) {
        const inV = easeOut(range(t, cut6 - .3, cut6 + .7)), inL = easeOut(range(t, tDet - .5, tDet + .4)), roar = C.pulseAt(t, tDet + .28, .62);
        for (const [i, x, z] of [[0, -1.2, 8.6], [1, -2.5, 10], [2, -3.7, 11.6], [3, -2.0, 13], [4, -4.6, 13.6]]) A(lerp(lerp(-8, x, inV), 0, c1), lerp(z, 9.6, c1), 2.15, g => C.human(g, { ...K.viking, t, seed: i * 2, beardLong: ['#e2903a', '#c96a2a', '#e8c46a'][i % 3], run: t * 3.1 + i * .3, dir: 1, armsTop: true, hr: [230, -800 + 70 * Math.sin(t * 16 + i)], cr: 1, hl: [130, -420], cl: 1, face: { look: [.6, 0], brow: 1.2, mouth: Math.sin(t * 9 + i * 2) > -.3 ? 'shout' : 'teeth' }, over: g => { const hy = -800 + 70 * Math.sin(t * 16 + i); g.save(); g.translate(230, hy); g.rotate(.35 + .2 * Math.sin(t * 16 + i)); C.rr(g, -15, -330, 30, 420, 10); C.ink(g, '#8a5f3c', 11); C.pth(g, [[10, -330], [150, -390], [178, -270, 150, -160], [10, -220]]); C.ink(g, '#d3dce9', 13); g.restore(); C.gripFingers(g, 230, hy - 8, 1, '#f3c6a0', .7); D.shield(g, 120, -390, Math.sin(t * 8 + i) * .1, .98); } }), { sh: .25 });
        for (const [i, x, z] of [[0, 1.35, 8.6], [1, 2.7, 10], [2, 4.0, 11.6], [3, 2.1, 13]]) A(lerp(lerp(8.5, x, inL), 0, c1), lerp(z, 9.6, c1), 2.5, g => C.beast(g, { kind: 'lion', t, seed: i * 3, run: t * 2.8 + i * .3, roar: Math.max(roar, c1 > 0 ? .8 : .15), look: [.8, 0], brow: 1.1 }), { flip: true, sh: .34, y: Math.sin(c1 * Math.PI) * .6 });
      } else {
        const cl = backOut(range(t, bang, bang + .16), 1.8);
        A(Math.sin(t * 9) * .2, 9.6, 3.9 * cl, g => { brawl(g, t, ['#5a2d91', '#3f8fd6', '#5a2d91', '#1c5fa8'], [['viking', -180], ['viking', 190]]); for (const [i, x] of [[0, 40], [1, -230]]) { const q = Math.sin(t * 6.5 + i * 2.9 + 1); if (q > .1) { g.save(); g.translate(x, -420 - q * 270); g.scale(.6, .6); g.translate(-250, 640); g.beginPath(); g.arc(250, -640, 262, 0, TAU); g.clip(); C.beast(g, { kind: 'lion', t, eye: 1.4, look: [0, 0], brow: -.8, roar: .5 }); g.restore(); } } }, { sh: .42 });
      }
    });
    const p = scr(0, 1.3, 9.6), q = scr(0, 0, 9.6); if (t > bang) { const u = t - bang; if (u < .18) F.burst(g, p.x, p.y, 420 * easeOut(u / .15), t, '#fff3c4', 15); F.helmets(g, t, bang + .02, p.x, p.y, [['#b9bfd0', '#ffc531'], ['#3f8fd6', '#cfdcea'], ['#b9bfd0', '#ffc531'], ['#3f8fd6', '#cfdcea'], ['#b9bfd0', '#ffc531']], 1);
      for (let i = 0; i < 5; i++) { const v = u - i * .1; if (v < 0) continue; D.shield(g, p.x + (hash1(i, 8) - .5) * 1700 * v, p.y - (1000 + 500 * hash1(i, 9)) * v + 1500 * v * v, v * 9 * (i % 2 ? 1 : -1), .62); } for (const d of [0, .35, .7]) F.kickGrass(g, t, bang + d, q.x, q.y, 1.3, 22); F.speedLines(g, t, .3 * Math.exp(-u * 3), 540, 800); }
    else F.grass(g, t, .4, t < tDet ? 1 : -1);
  };
  scene(cut6, clash, (g, t) => { T.pill(g, t, cut6 + .1, tDet - .1, 'AAAAAAAARGH!', 500, 80, '#5a2d91', '#ffc531', -.02); T.comic(g, t, tDet + .3, .5, 'ROAR!', 600, 520, 150, '#6fc0ff', .08); T.comic(g, t, bang, .42, 'KA-POW!', 620, 470, 118, '#ffd23f', -.08); });
  scene(cut7, (g, t) => {     // the resignation
    const off = t > strip + .16, k = E.camAt([[cut7, key([.3, 1.3, 1.9], [0, 1.65, 7], 1560, -.04)], [drop, key([-.1, 1.3, 2.4], [0, 1.6, 7], 1650, .02)], [tQ, key([0, 1.2, 1.6], [.1, 1.5, 7], 1450, 0)], [cut8, key([0, 1.4, .2], [1.0, 1.7, 9], 1350, .02)]], t), wkT = tQ + .42, wkd = range(t, wkT, cut8 + .5), wx = lerp(0, 3.2, wkd), wz = lerp(7, 12.5, wkd);
    const wh = t < drop ? null : t - drop, take = tw - .16, fl = t - take;
    world(g, t, k, { light: 'day', st: { ex: .3, pal: [mixP(23), mixP(23, 21), mixP(21)], ribbon: 'NOW HIRING: REFEREE' }, sh: shake(t, [[cut7 + .05, 14, .3]]) }, () => {
      A(-2.5 + Math.sin(t * 9) * .15, 15, 3.0, g => brawl(g, t, ['#5a2d91', '#3f8fd6', '#5a2d91', '#1c5fa8'], [['viking', -180], ['viking', 190]]), { sh: .42 });
      A(4.6, 17.5, 2.1, g => C.gate(g, t, 9), { sh: 0 });
      const p = P(t, [[-1, { hl: [-150, -420], hr: [150, -420], cl: 1, cr: 1, crouch: .5, tilt: .1, face: { look: [-.5, .2], squint: .45, brow: -.5, mouth: 'wob' } }], [strip - .12, { hl: [-70, -240, 1], hr: [70, -240, 1], crouch: .5, face: { look: [0, .3], squint: .3, brow: .8, mouth: 'teeth' } }, .14], [strip + .08, { hl: [-130, -930], hr: [130, -930], crouch: 0, tilt: 0 }, .14], [toss + .04, { hl: [-330, -420], hr: [215, -270], cl: 0, cr: .5, lean: -.06, face: { look: [-.6, 0], squint: .3, brow: .6, mouth: 'flat' } }, .16], [drop - .24, { lean: 0, hl: [-215, -270], hr: [190, -600], cr: 1, face: { look: [.4, .1], squint: .35, brow: .2, mouth: 'flat' } }, .2], [drop, { hr: [250, -560], cr: 0, face: { look: [0, 0], squint: .4, brow: 0, mouth: 'flat' } }, .1], [tQ, { hr: [215, -270], face: { look: [0, 0], squint: .3, brow: .3, mouth: 'flat', ...talk(t, tQ, .5) } }, .2]], .2);
      A(wx, wz, 2.05, g => { C.human(g, { ...(off ? K.refOff : K.ref), t, seed: 3, armsTop: true, ...p, walk: wkd > 0 ? t * 2.1 : undefined, dir: 1, sweat: true, over: g => { if (t > strip - .02 && t < toss) { g.save(); g.translate(0, -960 + 330 * (1 - range(t, strip - .02, strip + .12))); D.shirtRag(g, 1.0); g.restore(); } if (t > drop - .3 && t < drop) { g.save(); g.translate(P(t, [[-1, { a: 215 }]]).a - 20, -640); C.whistle(g, .72); g.restore(); } } }); }, { sh: .25 });
      if (t >= toss) { const u = t - toss; A(-.55 - u * 2.6, 6.8, 2.05, g => { g.save(); g.rotate(-u * 5); D.shirtRag(g, .95); g.restore(); }, { y: Math.max(.1, 1.9 + u * 2.4 - 6 * u * u), sh: .15 }); }
      if (wh !== null && fl < 0) A(.5, 6.6, 2.0, g => { g.save(); g.rotate(wh * 4 > 2.2 ? .2 : wh * 4); C.whistle(g, .85); g.restore(); }, { y: Math.max(.1, 1.15 - 5 * wh * wh + (wh > .47 ? Math.abs(Math.sin((wh - .47) * 12)) * .22 * Math.exp(-(wh - .47) * 6) + .0 : 0)), sh: .12 });
      const ap = range(t, take - .5, take); if (t > take - .5) A(lerp(-3, .5, smooth(ap)) + Math.max(0, fl) * 2.6, 6.5, 1.0, thief({ t, fly: 1, rate: 19, look: fl > 0 ? [0, 0] : [.6, .8], brow: 1.1, grin: fl > 0 ? 1 : 0, caw: 0, tilt: .1, lean: .1, carry: fl > 0 ? g => { g.save(); g.translate(30, -500); g.rotate(-.1); C.whistle(g, 1.35); g.restore(); if (t > tw) for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(200, -560 + i * 50); g.lineTo(300 + 30 * Math.sin(t * 40), -580 + i * 90); g.strokeStyle = '#fff'; g.lineWidth = 16; g.stroke(); } } : undefined }), { y: fl < 0 ? lerp(2.4, .15, smooth(ap)) : .15 + easeOut(clamp(fl / .5)) * 1.15 + fl * .9, sh: .22 });
    });
  }, (g, t) => { const p = scr(0, 1.6, 7); T.bubble(g, t, tQ - .24, tw - .02, 'I QUIT.', 560, 560, p.x + 40, p.y - 190, 120); T.comic(g, t, tw, .4, 'TWEET!', 660, 620, 110, '#ffd23f', .1); });

  // ================= 7 — FOOTSTEPS =================
  const st1 = e('then') + .1, cut8b = s('entire', 3) - .12, st2 = cut8b + .1, cut8c = s('starts') - .14, bd = cut8c, hits = [bd + .24, bd + .52, bd + .78, bd + 1.02], cut9 = s('New') - .12;
  scene(cut8, (g, t) => {
    const k = E.camAt([[cut8, key([0, 2.6, -14], [0, 8.4, 40], 1350, .02)], [cut8b, key([0, 2.4, -11.5], [0, 8.6, 40], 1420, -.01)]], t), hs = t > st1;
    world(g, t, k, { light: E.mixLight('gold', 'hush', smooth(range(t, cut8, st1))), crowdT: hs ? t : cut8, st: { ex: .02, still: true, ribbon: '. . .' }, wind: .1, sh: shake(t, [[st1, 46, .5]]) }, () => {
      for (const [i, n, x, z] of [[0, 'worker', -2.6, 9], [1, 'bfan', 2.6, 10], [2, 'texan', -.2, 13]]) A(x, z, 2.05, H_(n, { t, seed: i, yaw: hs ? (i - 1) * .7 : 0, face: { eye: hs ? 1.5 : 1, look: hs ? [(i % 2 ? .9 : -.9), -.3] : [Math.sin(t * 2 + i) * .5, 0], brow: hs ? -.9 : -.2, mouth: hs ? 'o' : 'flat' } }), { sh: .24, y: hs ? Math.exp(-(t - st1) * 7) * .5 * Math.abs(Math.sin((t - st1) * 14)) : 0 });
      A(5.4, 15, .95, thief({ t, look: hs ? [0, -.9] : [-.8, 0], eye: hs ? 1.5 : 1, brow: hs ? -.8 : .8, carry: g => { g.save(); g.translate(20, -170); C.whistle(g, .9); g.restore(); } }), { sh: .3 });
    });
    for (let i = 0; i < 7; i++) { const p = scr((i - 3) * 2.4, 0, 12); F.dust(g, t, st1, p.x, p.y, 70, 5, '#e6e2d0', .5); }
  });
  scene(cut8b, (g, t) => {    // the drink knows first
    const amp = clamp(.35 + 1.1 * Math.exp(-(t - st2) * 3)) * (t > st2 ? 1 : .1), k = E.camAt([[cut8b, key([0, 2.55, 48.6], [.05, 2.5, 54], 2000, -.03)], [cut8c, key([0, 2.55, 49.2], [.05, 2.55, 54], 2150, .03)]], t);
    world(g, t, k, { light: 'hush', st: { ex: .02, still: true, pal: ALL }, post: false, tufts: false, sh: shake(t, [[st2, 60, .6]]) }, () => {
      A(.35, 53, 2.45, H_('cowboy', { t, seed: 4, skin: '#9a623e', top: '#ffc531', top2: '#fff', hat: 'bald', stache: null, armsTop: true, hl: [-245, -520], hr: [180, -250], cl: .8, tilt: -.05, yaw: -.4, face: { eye: 1.55, look: [-.7, .35], brow: -.9, browY: .2, mouth: 'wob', sweat: true }, over: g => { C.cup(g, -247, -460, .84, t, amp, 1); C.gripFingers(g, -247, -520, 1, '#9a623e', .85); } }), { y: 1.0 + amp * .03 * Math.sin(t * 60), sh: 0 });
      A(-1.55, 53.9, 2.3, H_('cowboy', { t, seed: 1, skin: '#f3c6a0', top: '#c8202f', top2: '#fff', hat: 'bald', face: { eye: 1.4, look: [.6, -.5], brow: -.8, mouth: 'o' } }), { y: 1.0, sh: 0 }); A(2.1, 53.9, 2.3, H_('cowboy', { t, seed: 8, skin: '#eab88c', top: '#1546b5', top2: '#fff', hat: 'bald', face: { eye: 1.4, look: [-.6, -.5], brow: -.8, mouth: 'o' } }), { y: 1.0, sh: 0 });
      wallPanels(['#4a2d91', '#ffc531']);
    });
  });
  const OUT3 = ['TEXANS', 'BILLS', 'CHIEFS', 'RAIDERS', 'FALCONS', 'RAMS', 'COMMANDERS', 'PANTHERS', 'CARDINALS', '49ERS', 'SEAHAWKS', 'JAGUARS'].map(T.team);
  scene(cut8c, (g, t) => {    // every footstep takes a row off the board
    const k = E.camAt([[cut8c, key([0, 1.4, -10], [0, 11, 40], 1150, -.03)], [cut9, key([0, 1.4, -6], [0, 13, 40], 1250, .03)]], t);
    world(g, t, k, { light: E.mixLight('hush', 'storm', range(t, cut8c, cut9) * .6), st: { ex: .02, still: true, ribbon: 'PLEASE REMAIN CALM' }, wind: .5, sh: shake(t, hits.map((h, i) => [h, 60 + 14 * i, .3])) }, () => {
      for (let i = 0; i < 7; i++) A((i - 3) * 1.5, 10 + (i % 3) * 2, 2.05, H_(['worker', 'texan', 'bfan', 'viking'][i % 4], { t, seed: i, run: t * 3.6 + i * .3, dir: i % 2 ? 1 : -1, armsTop: true, hl: [-150, -820], hr: [150, -820], cl: 0, cr: 0, face: { eye: 1.6, look: [0, -.4], brow: -1, mouth: 'shout', sweat: true } }), { y: Math.abs(Math.sin(t * 12 + i)) * .3, sh: .24 });
    });
    for (const h of hits) for (let i = 0; i < 5; i++) { const p = scr((i - 2) * 3, 0, 11); F.dust(g, t, h, p.x, p.y, 90, 5, '#d8d4c4', .4); }
  }, (g, t) => T.board(g, t, cut8c + .02, cut9 + .02, OUT3, hits));

  // ================= 8 — GIANTS LOOK UP / THE TITANS =================
  const tBk = s('back') - .08, shade_ = s('And', 3) - .1, cut9b = s('time') + .1, tUp = s('UP') - .28, cut10 = s('Tennessee') - .22, tTi = s('Titans') - .02, cut10b = e('Titans') - .16, cut10c = s('Actual', 2) - .06, cut10d = s('Titans', 2) - .1, cut10e = s('They', 2) - .02, cut10f = s('like') - .02, cut11 = s('Chargers') - .12;
  const gaze = (t, i) => P(t, [[-1, { pit: 0, tilt: 0, face: { look: [i ? -.35 : .35, 0], squint: .15, brow: .5, mouth: 'smirk' } }], [cut9b + .1 + i * .08, { tilt: i ? .05 : -.05, face: { eye: 1.1, look: [0, -.35], squint: 0, brow: 0, mouth: 'flat' } }, .45], [tUp + i * .08, { pit: -1, tilt: 0, face: { eye: 1.65, look: [0, -.98], brow: -1, browY: .35, mouth: i ? 'o' : 'wob', sweat: true } }, .42]], .3);
  scene(cut9, (g, t) => {     // they own the place. they think.
    const sh = smooth(range(t, shade_, cut9b + .1)), stop = t > tBk - .05, walk = clamp(range(t, cut9 - .5, tBk)), k = E.camAt([[cut9, key([-1.6, .9, 3], [0, 6.0, 42], 1300, .06)], [tBk, key([.6, 1.0, 9], [0, 6.8, 42], 1500, -.03)], [tBk + .2, key([.4, 1.0, 11], [0, 7.4, 42], 1600, .02)], [cut9b, key([0, 1.2, 12], [0, 7.6, 42], 1650, 0)]], t);
    world(g, t, k, { light: E.mixLight('gold', 'titan', sh), st: { ex: sh > .4 ? .05 : .8, still: sh > .4, pal: [mixP(17)], ribbon: sh > .4 ? 'WAIT' : 'GIANTS ARE BACK' }, fd: { ez: '#1546b5', ezText: 'GIANTS' }, sh: shake(t, [[cut9 + .3, 26, .25], [cut9 + .75, 26, .25], [cut9 + 1.2, 26, .25], [tBk + .06, 40, .35], [shade_ + .2, 60, .5]]), ground: g => { if (sh > 0) { g.save(); g.globalAlpha = .55; const yy = lerp(75, -20, sh); E.poly(g, [[-60, .03, 80], [60, .03, 80], [60, .03, yy], [16, .03, yy - 8], [9, .03, yy - 16], [-9, .03, yy - 16], [-16, .03, yy - 8], [-60, .03, yy]], '#060a1e'); g.restore(); } } }, () => {
      for (const [i, n, x] of [[0, 'giant', -3.7], [1, 'giant2', 3.8]]) { const flex = P(t, [[-1, { hl: [-240, -300], hr: [240, -300], face: { look: [0, .1], brow: .8, mouth: 'smirk' } }], [tBk, i ? { hl: [-215, -290], hr: [365, -700, 1], cr: 1, cl: 1, tilt: .06, face: { look: [.2, 0], squint: .1, brow: .6, mouth: 'grin' } } : { hl: [-365, -700, 1], hr: [365, -700, 1], cl: 1, cr: 1, tilt: -.05, face: { look: [0, 0], squint: .1, brow: .6, mouth: 'grin' } }, .22], [shade_ + .4, { hl: [-222, -300], hr: [222, -300], cl: .4, cr: .4, tilt: i ? -.07 : .07, face: { look: [i ? -.8 : .8, 0], squint: 0, brow: -.2, mouth: 'flat' } }, .3]], .25); A(x, lerp(56, 42, walk), 13, H_(n, { t, seed: i * 3, armsTop: true, L1: 185, L2: 185, walk: stop ? undefined : t * 1.1 + i * .5, ...flex }), { sh: .24 }); }
      A(0, 26, 2.1, H_('worker', { t, seed: 3, run: t * 3.4, dir: 1, face: { eye: 1.5, look: [0, -.7], brow: -1, mouth: 'shout' } }), { sh: .24 });
    });
    for (const h of [cut9 + .3, cut9 + .75, cut9 + 1.2]) for (const x of [-3.7, 3.8]) { const p = scr(x, 0, 44); F.dust(g, t, h, p.x, p.y, 130, 6, '#cfe8b8', .5); }
  }, (g, t) => T.pill(g, t, cut9 + .3, shade_ + .1, 'UNDEFEATED IN PART 1', 500, 66, '#1a4fc9', '#fff', -.01));
  scene(cut9b, (g, t) => {    // confidence, leaving
    const k = E.camAt([[cut9b, key([0, 9.0, 27.2], [0, 9.2, 42], 1420, 0)], [tUp, key([0, 8.8, 28], [0, 9.3, 42], 1480, .015)], [cut10, key([0, 8.4, 28.8], [0, 9.5, 42], 1470, -.015)]], t);
    world(g, t, k, { light: 'titan', tufts: false, post: false, st: { ex: .02, still: true, pal: [mixP(17)], ribbon: '...' }, wind: .3, sh: shake(t, [[tUp + .1, 14, .4]]) }, () => { for (const [i, n, x] of [[0, 'giant', -2.95], [1, 'giant2', 2.95]]) A(x, 42, 11, H_(n, { t, seed: i * 3, ...gaze(t, i) }), { sh: .24, y: 1.0 }); });
  });
  const titanFar = (g, t, o = {}, z = 120, h = 92, y = -26) => far(g, o.x || 0, y, z, h, g => D.titan(g, { t, ...o }));
  scene(cut10, (g, t) => {    // THE REVEAL
    const k = E.camAt([[cut10, key([0, 1.1, 14], [0, -5, 44], 1500, .02)], [tTi - .06, key([0, 1.1, 10], [0, 38, 80], 1230, -.03)], [cut10b + .1, key([0, 1.1, 8], [0, 40, 80], 1180, .01)]], t, easeInOutQ), on = range(t, tTi - .1, tTi + .12), tp = P(t, [[-1, { hl: [-430, -350], hr: [430, -350], look: [0, .6], brow: 1.1, glow: .3, squint: .8, mouth: 'flat' }], [tTi - .08, { hl: [-500, -560], hr: [500, -560], cl: 1, cr: 1, squint: 0, glow: 1.6, look: [0, .5], brow: 1.1, mouth: 'flat' }, .22]], .2);
    world(g, t, k, { light: 'titan', st: { ex: .02, still: true, ribbon: 'OH NO OH NO OH NO' }, wind: .8, sh: shake(t, [[tTi, 110, .9]]), sky: g => { storm(g, t, 1); const p = proj(0, 74, 130); g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(p.x, p.y, 40, p.x, p.y, 900); gl.addColorStop(0, `rgba(90,220,255,${.5 * on})`); gl.addColorStop(1, 'rgba(60,160,255,0)'); g.fillStyle = gl; g.fillRect(-300, -300, W + 600, H + 600); g.restore(); }, behind: g => titanFar(g, t, tp) }, () => {
      for (const [i, n, x] of [[0, 'giant', -4.3], [1, 'giant2', 4.3]]) A(x, 46, 8, H_(n, { t, seed: i * 3, armsTop: true, ...gaze(t, i), hl: [-150, -800], hr: [150, -800], cl: 0, cr: 0, crouch: .8 }), { sh: .24, y: Math.sin(t * 40 + i) * .05 });
    });
    if (t > tTi && t < tTi + .5) { const p = scr(0, 60, 120); F.speedLines(g, t, .5 * (1 - (t - tTi) / .5), p.x, p.y, '#bff4ff', 50, 560); } F.flash(g, t > tTi ? .5 * Math.exp(-(t - tTi) * 9) : 0, '#c8f6ff');
  });
  scene(cut10b, (g, t) => fans(g, t, cut10b, cut10c, { light: 'titan', tops: ['#16294f', '#4f9be0', '#d3dce9'], pal: [mixP(11)], still: true, ribbon: 'NOPE', extra: () => A(-.95, 52, .8, thief({ t, look: [.3, -.95], eye: 1.6, brow: -1 }), { y: 1.5, sh: 0 }) }));
  scene(cut10c, (g, t) => {   // older than the stadium. older than the hills.
    const ig = smooth(range(t, cut10c + .08, cut10c + .4)), k = E.camAt([[cut10c, key([0, 60, 20], [1.5, 65, 120], 3400, .03)], [cut10d - .3, key([0, 58, 20], [0, 63.5, 120], 2950, -.01)], [cut10d, key([0, 56, 20], [0, 62, 120], 2500, -.02)]], t);
    world(g, t, k, { light: 'titan', tufts: false, post: false, wind: 0, sh: shake(t, [[cut10c + .1, 22, .3]]), sky: g => { storm(g, t, 1); titanFar(g, t, { look: [lerp(-.5, .4, smooth(range(t, cut10c + .3, cut10d))), .2], squint: lerp(.85, 0, ig), glow: .4 + 1.6 * ig, brow: 1.0, mouth: t > cut10d - .35 ? 'smirk' : 'flat' }); } }, () => {});
    for (let i = 0; i < 12; i++) { const q = ((t * .5 + hash1(i, 1)) % 1); g.save(); g.globalAlpha = 1 - q; g.translate(80 + 920 * hash1(i, 2), 500 + 900 * q); g.rotate(q * 5 + i); C.rr(g, -14, -11, 28, 22, 6); C.ink(g, '#9fb4ca', 6); g.restore(); }
  }, (g, t) => T.pill(g, t, cut10c + .35, cut10d, 'AGE: YES', 470, 84, '#16294f', '#6fe3ff', .012));
  const stomp = s('Titans', 2) + .14;
  scene(cut10d, (g, t) => {   // one step over the wall
    const u = t - stomp, k = E.camAt([[cut10d, key([-3, .9, -4], [2, 24, 60], 1000, -.05)], [cut10e, key([-3, .9, -3], [2, 21, 60], 1020, -.02)]], t), dn = easeIn(range(t, cut10d, stomp));
    world(g, t, k, { light: 'titan', st: { ex: .02, still: true, ribbon: 'OH NO OH NO OH NO' }, wind: 1, sh: shake(t, [[stomp, 120, .8]]), sky: g => { storm(g, t, 1); titanFar(g, t, { hl: [-500, -700], hr: [500, -500], cl: 1, cr: 1, look: [0, .7], brow: 1.2, mouth: 'shout', glow: 1.5 }, 120, 78, -26); } }, () => {
      A(4.4, 30, 26, g => { g.save(); g.translate(0, -(1 - dn) * 900); C.pth(g, [[-190, -2400], [190, -2400], [150, -90], [-150, -90]]); C.ink(g, '#16294f', 22); g.fillStyle = '#4f9be0'; g.fillRect(-26, -2300, 52, 2080); C.pth(g, [[-150, -330], [0, -560], [150, -330], [0, -240]]); C.ink(g, '#d3dce9', 18); C.pth(g, [[-215, 0], [-225, -190, 0, -200], [225, -190, 215, 0]]); C.ink(g, '#d3dce9', 22); for (const q of [-90, 0, 90]) { g.beginPath(); g.moveTo(q, -10); g.lineTo(q, -92); C.ink(g, null, 13); } g.restore(); }, { sh: .25 + .1 * dn });
      for (const [i, n, x] of [[0, 'giant', -5.2], [1, 'giant2', -1.6]]) A(x - Math.max(0, u) * .8, 27, 6.2, H_(n, { t, seed: i * 3, armsTop: true, hl: [-150, -800], hr: [150, -800], cl: 0, cr: 0, yaw: .5, run: u > 0 ? t * 2 : undefined, dir: -1, face: { eye: 1.7, look: [.5, -.9], brow: -1, mouth: 'shout', sweat: true } }), { sh: .24, y: u > 0 ? Math.abs(Math.sin(u * 12)) * 1.6 * Math.exp(-u * 4) : 0 });
    });
    const p = scr(4.4, 0, 29); for (const q of [-1, 0, 1]) F.dust(g, t, stomp, p.x + q * 200, p.y, 330, 9, '#d8d4c4', .8); F.kickGrass(g, t, stomp, p.x, p.y, 1.7, 34); F.flash(g, u > 0 ? .35 * Math.exp(-u * 12) : 0);
  }, (g, t) => T.comic(g, t, stomp, .4, 'BOOOOM!', 460, 560, 126, '#6fe3ff', -.08));
  const fair = s('make') + .16;
  scene(cut10e, (g, t) => {   // action figure, limited edition
    const up = backOut(range(t, cut10e - .1, cut10e + .55), 1.2), k = E.camAt([[cut10e, key([4, 42, 20], [8, 50, 120], 1220, -.04)], [cut10f, key([4, 44, 20], [14, 52, 120], 1420, .03)]], t), hx = 330, hy = lerp(-300, -860, up), wig = Math.sin(t * 7) * .22;
    world(g, t, k, { light: 'titan', tufts: false, post: false, wind: 0, sky: g => { storm(g, t, 1); titanFar(g, t, { headTop: false, hl: [-430, -350], hr: [hx, hy - 60, 1], cr: .75, look: [.75, .22], tilt: .1, pit: .4, brow: .1, browY: .6, mouth: t > fair + .3 ? 'smirk' : 'o', glow: 1.1, over: g => { g.save(); g.translate(hx - 40, hy + 90); g.scale(.33, .33); g.rotate(wig); g.save(); g.translate(0, -PIN * .98); const k2 = t * 13; C.human(g, { ...K.giant, t, seed: 6, armsTop: true, fl: [-26 + 30 * Math.sin(k2), 46 + 40 * Math.sin(k2)], fr: [26 - 30 * Math.sin(k2 + 1), 46 - 40 * Math.sin(k2)], hl: [-290, -420 + 60 * Math.sin(k2)], hr: [290, -420 - 60 * Math.sin(k2)], cl: 0, cr: 0, face: { eye: 1.5, look: [-.3, 0], brow: -.9, mouth: 'wob', ...talk(t, fair, .7), sweat: true } }); g.restore(); g.restore(); g.save(); g.translate(hx - 40, hy + 92); D.tube(g, [[62, -96], [70, -40], [16, 2]], 52, '#9fb4ca', 18); D.tube(g, [[-52, -96], [-64, -40], [-14, 2]], 56, '#9fb4ca', 18); g.restore(); } }); } }, () => {});
    F.streaks(g, t, .1, 1);
  }, (g, t) => T.bubble(g, t, fair, cut10f - .02, "THIS ISN'T\nFAIR.", 300, 1175, 640, 1080, 84));
  scene(cut10f, (g, t) => {   // the other one has a plan
    const hide = smooth(range(t, cut10f + .1, cut10f + .62)), peek = t > cut10f + .72, k = E.camAt([[cut10f, key([.8, 1.4, 14], [.4, 7.2, 42], 1500, .04)], [cut11, key([.2, 1.4, 16], [0, 6.8, 42], 1560, -.02)]], t);
    world(g, t, k, { light: 'titan', st: { ex: .02, still: true, ribbon: 'NOBODY SAW THAT' }, sky: g => storm(g, t, 1) }, () => {
      A(lerp(6.4, 1.7, hide), 44, 13, H_('giant2', { t, seed: 3, armsTop: true, walk: hide < 1 ? t * 1.6 : undefined, dir: -1, crouch: 1.6 * hide, hl: [-150, -640], hr: [150, -640], cl: .4, cr: .4, tilt: peek ? .22 : -.06, yaw: -.2, face: { eye: 1.55, look: peek ? [.1, 0] : [-.2, -.9], brow: -1, mouth: peek ? 'wob' : 'teeth', sweat: true } }), { sh: .24 });
      A(-1.0, 41, 5.6, g => D.boardProp(g, 'TITANS 1', 'GIANTS OUCH', t), { sh: .4 });
      for (const [i, x] of [[0, 'ref'], [1, 'worker']].entries()) A(i ? 3.4 : -4.2, 30, 2.1, H_('worker', { t, seed: i, pit: -1, face: { eye: 1.5, look: [0, -.9], brow: -1, mouth: 'o' } }), { sh: .24 });
    });
  }, (g, t) => T.comic(g, t, cut10f + .5, .55, 'SNEAKY.', 640, 520, 96, '#6aa8ff', .06));

  // ================= 9 — THE LIGHTNING TRICK, AGAIN =================
  const bWk = cut11 + .12, chg = s('lightning') - .1, fire = s('again', 2) + .05, cut11b = s('Tennessee', 2) - .14, grab = s('catches') + .1, cut11c = e('catches') + .07, cut11d = s('throws') - .08, thr = s('right', 1) - .02, cut11e = thr + .14, boom = s('back', 2) + .1, oC = boom + .34, cut12 = s('So', 2) - .08;
  const LT = (a, b, k) => E.mixLight(a, b, k);
  scene(cut11, (g, t) => {
    const D1 = smooth(range(t, cut11 + .2, chg + .3)), pw = smooth(range(t, chg, fire)), k = E.camAt([[cut11, key([-.4, 1.2, 1.5], [0, 1.75, 7], 1500, -.05)], [chg, key([.1, 1.25, 2.0], [0, 1.8, 7], 1560, .02)], [fire - .05, key([0, .8, .4], [0, 2.5, 7], 1250, .04)], [fire + .12, key([0, .8, -.6], [0, 3.5, 7], 1100, -.03)], [cut11b, key([0, .8, -.6], [0, 4.6, 7], 1100, -.02)]], t), z = t - fire;
    world(g, t, k, { light: LT('day', 'storm', D1), st: { ex: D1 > .5 ? .2 : .8, pal: [mixP(15)], ribbon: 'HIGH VOLTAGE 2' }, wind: D1, sh: shake(t, [[chg, 24, .4], [fire, 90, .6]]), sky: g => { if (D1 > 0) storm(g, t, D1); } }, () => {
      const p = P(t, [[-1, { hl: [-120, -400], hr: [120, -400], cl: 1, cr: 1, tilt: -.05, face: { look: [.2, 0], squint: .22, brow: .5, mouth: 'smirk' } }], [bWk, { tilt: .06, face: { look: [0, 0], squint: .2, brow: .5, mouth: 'grin', ...talk(t, bWk, .8, ['shout', 'grin']) } }, .2], [chg, { hl: [-260, -700], hr: [260, -700], cl: 0, cr: 0, crouch: .4, tilt: 0, face: { look: [0, -.4], brow: 1.1, mouth: 'teeth' } }, .3], [fire - .16, { crouch: 1.2, hl: [-150, -300], hr: [150, -300], face: { look: [0, -.8], brow: 1.2, mouth: 'teeth' } }, .14], [fire, { crouch: 0, air: 1, hl: [-110, -930], hr: [110, -930], pit: -.6, face: { eye: 1.2, look: [0, -.9], brow: 1, mouth: 'shout' } }, .1]], .2);
      A(0, 7, 2.05, g => { if (pw > 0) glowAt(g, -500, 1000, '110,200,255', .75 * pw); C.human(g, { ...K.charger, t, seed: 2, armsTop: true, ...p }); for (const h of [p.hl, p.hr]) F.sparks(g, t + h[0], h[0], h[1], 90 + 160 * pw, 3 + Math.floor(5 * pw), h[0] > 0 ? 30 : 0); }, { sh: .25, y: z > 0 ? .25 : 0 });
      A(-2.4, 12, .95, thief({ t, look: [.9, 0], brow: .9, carry: g => { g.save(); g.translate(20, -170); C.whistle(g, .9); g.restore(); } }), { sh: .3 });
    });
    const p = scr(0, 2.2, 7); if (z > 0 && z < .5) { F.bolt(g, p.x, p.y, p.x + 60 * Math.sin(z * 30), p.y - 2600 * easeOut(z / .22), 4 + Math.floor(z * 16), 62, 2); F.burst(g, p.x, p.y, 210 * Math.exp(-z * 5), t, '#fffbd0', 12); } if (pw > 0 && z < 0) for (let i = 0; i < 4; i++) { const f = Math.floor(t * 14); if (hash1(i, f) > .6) continue; const q = proj(-12 + i * 8, 34 + 6 * hash1(i, 3), 80); F.bolt(g, q.x, q.y, p.x, p.y, f * 3 + i, 9, 0); } F.flash(g, z > 0 ? .7 * Math.exp(-z * 10) : 0, '#e8f3ff');
  }, (g, t) => { const p = scr(0, 1.65, 7); T.bubble(g, t, bWk, chg - .02, 'WORKED\nLAST TIME.', 560, 600, p.x + 50, p.y - 190, 92); });
  // a live bolt gripped in a fist, drawn in Titan units
  const fistBolt = (g, x, y, t, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); glowAt(g, 0, 300, '140,225,255', .55); F.bolt(g, -330, 150, 330, -150, Math.floor(t * 14), 30, 1); F.sparks(g, t, 0, 0, 210, 6); g.restore(); C.rr(g, x - 92, y - 60, 184, 128, 50); C.ink(g, '#9fb4ca', 17); C.gripFingers(g, x, y - 20, 1, '#9fb4ca', 1.25); };
  scene(cut11b, (g, t) => {   // no.
    const z = t - grab, k = E.camAt([[cut11b, key([0, 40, 20], [6, 57, 120], 1250, .05)], [grab, key([0, 42, 20], [14, 59, 120], 1350, -.03)], [cut11c, key([0, 43, 20], [17, 60, 120], 1520, .01)]], t);
    const tp = P(t, [[-1, { hl: [-430, -350], hr: [430, -350], look: [-.2, .8], brow: .3, squint: .3, mouth: 'flat' }], [grab - .12, { hr: [400, -940, -1], cr: 0, look: [.2, .5], squint: .3 }, .14], [grab, { hr: [380, -900, -1], cr: 1, look: [.5, 0], squint: .35, brow: .2 }, .06], [grab + .4, { look: [.75, -.05], tilt: .06, mouth: 'smirk', squint: .3, brow: .2 }, .25]], .2), sm = t < cut11c - .4 ? 1 : 1;
    world(g, t, k, { light: 'storm', tufts: false, post: false, wind: 0, sh: shake(t, [[grab, 80, .5]]), sky: g => { storm(g, t, 1); titanFar(g, t, { ...tp, glow: 1.1, over: z > 0 ? g => fistBolt(g, 380, -900, t) : undefined }); } }, () => {});
    if (z < 0 && z > -.24) { const q = scr(35, 57, 120); F.bolt(g, 380, 2000, lerp(380, q.x + 60, range(z, -.24, 0)), lerp(2000, q.y, range(z, -.24, 0)), 4 + Math.floor(t * 16), 62, 2); } F.flash(g, z > 0 ? .8 * Math.exp(-z * 12) : 0, '#e8f3ff');
  }, (g, t) => T.comic(g, t, grab, .34, 'CATCH.', 300, 560, 118, '#6fe3ff', -.08));
  scene(cut11c, (g, t) => {   // the smile leaves
    const go = smooth(range(t, cut11c + .04, cut11c + .22)), k = E.camAt([[cut11c, key([0, 1.55, 4.1], [0, 1.72, 7], 1900, -.02)], [cut11d, key([0, 1.55, 4.5], [0, 1.72, 7], 2050, .01)]], t);
    world(g, t, k, { light: 'storm', st: { ex: .02, still: true, pal: [mixP(15)] }, tufts: false }, () => A(0, 7, 2.05, H_('charger', { t, seed: 2, pit: -.5 * go, face: go < .5 ? { look: [0, -.2], squint: .15, brow: .4, mouth: 'grin' } : { eye: 1.4, look: [0, -.8], brow: -.9, browY: .2, mouth: 'flat' } }), { sh: .25 }));
  }, (g, t) => T.bubble(g, t, cut11c + .06, cut11d, 'OH.', 700, 520, 610, 720, 130));
  scene(cut11d, (g, t) => {   // return to sender
    const tp = P(t, [[-1, { hr: [380, -900, -1], hl: [-430, -350], cr: 1, look: [0, .5], brow: 1.1, mouth: 'smirk' }], [cut11d + .04, { hr: [560, -1050, -1], hl: [-420, -640], lean: .12, brow: 1.2, mouth: 'teeth' }, .2], [thr - .06, { hr: [90, -380], hl: [-560, -420], cr: 0, lean: -.2, look: [-.1, .8], brow: 1.2, mouth: 'shout' }, .12]], .2), z = t - thr, k = E.camAt([[cut11d, key([0, 34, 20], [26, 60, 120], 1150, -.05)], [thr - .1, key([0, 34, 20], [22, 58, 120], 1180, -.03)], [thr, key([0, 34, 20], [2, 48, 120], 1250, .07)]], t);
    world(g, t, k, { light: 'storm', tufts: false, post: false, wind: 0, sh: shake(t, [[thr, 70, .4]]), sky: g => { storm(g, t, 1); titanFar(g, t, { ...tp, headTop: true, glow: 1.6, over: z < 0 ? g => fistBolt(g, tp.hr[0], tp.hr[1], t, -.4) : undefined }); } }, () => {});
    F.speedLines(g, t, .35, 560, 800, '#bff4ff'); if (z > 0) { F.bolt(g, 560, 1000, 540 + 40 * Math.sin(t * 90), 2100, Math.floor(t * 20), 90, 2); F.flash(g, .5 * Math.exp(-z * 10), '#e8f3ff'); }
  });
  scene(cut11e, (g, t) => {
    const z = t - boom, soot = z > .16, k = E.camAt([[cut11e, key([.2, 1.1, .6], [0, 2.0, 7], 1300, .05)], [boom, key([0, 1.1, .2], [0, 2.0, 7], 1300, -.02)], [boom + .3, key([0, 1.2, 1.6], [0, 1.7, 7], 1550, .02)], [cut12, key([0, 1.25, 2.4], [0, 1.68, 7], 1650, -.01)]], t);
    const ash = { hat: 'fried', skin: '#5c5468', top: '#3a3550', top2: '#5c5468', pants: '#6a6378', sock: '#4a4360', shoe: '#2a2438', glove: '#6a6378', deco: undefined };
    world(g, t, k, { light: LT('storm', 'day', smooth(range(z, .1, .8)) * .6), st: { ex: z > .3 ? .7 : .1, still: z < .3, pal: [mixP(15), mixP(11), mixP(11)], ribbon: z > 0 ? 'RETURN TO SENDER' : '...' }, wind: z > 0 ? .8 : .1, sh: shake(t, [[boom, 140, 1.0]]) }, () => {
      const p = z < 0 ? { hl: [-150, -640 + 20 * Math.sin(t * 40)], hr: [150, -640 - 20 * Math.sin(t * 40)], cl: 0, cr: 0, crouch: .8, face: { eye: 1.7, look: [0, -.95], brow: -1, mouth: 'wob', sweat: true } } : { ...ash, hl: [-215, -265], hr: [215, -265], cl: .2, cr: .2, lean: Math.sin(t * 3) * .04, face: { eye: 1.15, look: [0, 0], brow: -.6, mouth: 'flat', blink: C.pulseAt(t, boom + .4, .13) } };
      A(0, 7, 2.05, g => { C.human(g, { ...K.charger, t, seed: 2, armsTop: true, ...p }); if (soot) for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const q = ((t * 1.5 + i / 4 + (d > 0 ? .1 : 0)) % 1); g.save(); g.globalAlpha = 1 - q; C.circ(g, d * (200 + q * 330), -760 - q * 130, 24 + 62 * q); C.ink(g, '#d9d3e6', 9); g.restore(); } }, { sh: .25, y: z > 0 ? Math.abs(Math.sin(z * 9)) * .6 * Math.exp(-z * 6) : 0 });
    });
    const p = scr(0, 1.1, 7); if (z > -.1 && z < .24) F.bolt(g, p.x + 90, -80, p.x, p.y, Math.floor(t * 20), 84, 2); if (z > 0) { if (z < .2) F.burst(g, p.x, p.y, 620 * easeOut(z / .16), t, '#ffd23f', 16), F.burst(g, p.x, p.y, 380 * easeOut(z / .16), -t, '#fffbd0', 12); for (let i = 0; i < 14; i++) { const u = clamp(z / 1.0); if (u >= 1) break; const a = i / 14 * TAU, r = 480 * easeOut(u * 1.3); g.save(); g.globalAlpha = 1 - u; C.circ(g, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .7, 95 * (1 - u * .5)); C.ink(g, i % 2 ? '#6a6480' : '#8d87a3', 10); g.restore(); } F.dust(g, t, boom, p.x, p.y + 260, 320, 11, '#8f94b8', .8); F.smoke(g, t, p.x, p.y - 330, 1.1, 5, '#6a6480'); } F.flash(g, z > 0 ? .9 * Math.exp(-z * 11) : 0, '#fff8dc');
  }, (g, t) => { T.comic(g, t, boom, .3, 'KRAKOOM!', 485, 500, 122, '#ffe04a', -.06); T.score(g, t, oC, cut12, 'CHARGERS', 'ELIMINATED.', '#ff3b4e', 610, 90); });

  // ================= 10 — THE TROPHY / DIVINE INTERVENTION =================
  const tWr = s('Wrong') - .05, cut12b = s('Orleans') - .5, tSt = s('Saints') - .04, cut12c = s('divine') - .22, cut12d = s('But', 2) - .06, ey2 = s("everyone's") + .1, ey3 = s('about') - .12, ey4 = s("who's") + .2, cut13 = s('Baltimore', 2) - .1;
  scene(cut12, (g, t) => {
    const dn = smooth(range(t, cut12, tWr - .1)), z = t - tWr, rec = z > 0 ? easeOut(clamp(z / .3)) : 0, k = E.camAt([[cut12, key([.4, 1.2, 1.4], [0, 2.2, 7], 1350, -.05)], [tWr - .06, key([0, 1.3, 2.3], [0, 1.9, 7], 1500, .03)], [cut12b, key([0, 1.2, 1.4], [0, 2.3, 7], 1350, 0)]], t), hy = lerp(5.6, 1.35, dn) + rec * 2.6;
    world(g, t, k, { light: LT('titan', 'heaven', clamp(z * 5)), st: { ex: z > 0 ? .05 : .4, still: z > 0, pal: [mixP(11)], ribbon: z > 0 ? 'HOLD ON' : 'TITANS WIN?' }, part: clamp(z * 2) * .8, sh: shake(t, [[tWr, 80, .6]]), sky: g => { if (z > 0) { const p = proj(0, 60, 120); F.rays(g, t, p.x, -400, clamp(z * 6)); } } }, () => {
      A(0, 7, 2.0, g => { D.pedestal(g); glowAt(g, -540, 420, '255,232,140', .55 + .2 * Math.sin(t * 5)); C.trophy(g, 0, -545, .95, z > 0 && z < .4 ? Math.sin(z * 50) * .08 : 0); }, { sh: .22 });
      hung(.05, hy, 6.9, 2.05, t, { giant: false, open: lerp(.95, .55, dn) + rec * .5, swing: 0, hs: 1.02 });
      A(1.9, 11.5, .95, thief({ t, look: [-.85, .1], eye: 1.15, brow: 1.1, grin: 1 }), { sh: .3 });
    });
    if (z > 0) { const p = scr(0, 1.4, 7); g.save(); g.globalCompositeOperation = 'lighter'; const w = 330 * easeOut(clamp(z / .12)), gr = g.createLinearGradient(p.x - w, 0, p.x + w, 0); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(.5, 'rgba(255,240,180,.75)'); gr.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = gr; g.fillRect(p.x - w, -80, 2 * w, p.y + 240); g.restore(); F.flash(g, .7 * Math.exp(-z * 9), '#fff3c8'); F.motes(g, t, '255,236,170', 34, .8); }
  }, (g, t) => T.comic(g, t, cut12 + .25, .55, 'MINE.', 720, 700, 110, '#6fe3ff', .06));
  const saintGlow = (g, t, a = .8) => { glowAt(g, -520, 1150, '255,232,150', a); g.save(); g.translate(0, -560); for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.globalAlpha = .28 + .1 * Math.sin(t * 3 + i); g.fillStyle = '#ffe9a8'; g.beginPath(); g.moveTo(-26, -300); g.lineTo(26, -300); g.lineTo(70, -980); g.lineTo(-70, -980); g.fill(); } g.restore(); };
  scene(cut12b, (g, t) => {
    const dn = easeOut(range(t, cut12b - .1, tSt + .25)), k = E.camAt([[cut12b, key([-.6, .8, -1], [0, 7.4, 14], 1100, .05)], [tSt, key([0, .9, .6], [0, 5.2, 14], 1350, -.02)], [cut12c, key([0, 1.0, 2.2], [0, 4.9, 14], 1650, .01)]], t);
    world(g, t, k, { light: 'heaven', st: { ex: .03, still: true, pal: [mixP(26)], ribbon: 'HALLELUJAH' }, part: 1.2, sky: g => { const p = proj(0, 60, 120); F.rays(g, t, p.x, -500, 1); } }, () => {
      const q = P(t, [[-1, { hl: [-300, -420], hr: [300, -420], face: { look: [0, .4], blink: 1, brow: -.1, mouth: 'smile' } }], [tSt, { hl: [-330, -640], hr: [330, -640], face: { look: [0, .1], blink: 0, squint: .25, brow: .1, mouth: 'smirk' } }, .35]], .3);
      A(0, 14, 3.9, g => { saintGlow(g, t); C.human(g, { ...K.saint, t, seed: 5, wings: C.wingsFn(t * 1.3), armsTop: true, cl: .1, cr: .1, ...q }); E.cloudShape(g, 0, 60, 2.3, '#fff6dc', 3); }, { y: lerp(13, 2.9, dn) + Math.sin(t * 3) * .12, sh: .2 });
    });
    F.motes(g, t, '255,236,170', 50, .9);
  });
  scene(cut12c, (g, t) => {   // face to face, and somebody underneath
    const k = E.camAt([[cut12c, key([-2, 34, 6], [1, 57, 120], 1420, .03)], [cut12d, key([1, 36, 6], [-1, 59, 120], 1600, -.02)]], t), pu = Math.abs(Math.sin(t * 7));
    world(g, t, k, { light: LT('titan', 'heaven', .5), tufts: false, post: false, wind: 0, sh: { sx: wob(t, 1, 15) * 7, sy: wob(t, 2, 15) * 7, r: 0 }, sky: g => {
      const p = proj(-34, 90, 130); F.rays(g, t, p.x, -300, .9); titanFar(g, t, { x: 21, hl: [-300, -640], cl: 0, hr: [400, -500], cr: 1, look: [-.9, -.05], tilt: -.05, brow: 1.2, mouth: 'teeth', glow: 1.7 }, 120, 78, -14);
      far(g, -20, 48, 116, 21, g => { saintGlow(g, t, .9); C.human(g, { ...K.saint, t, seed: 5, wings: C.wingsFn(t * 1.6), armsTop: true, hr: [330, -560], cr: 0, hl: [-250, -330], cl: .4, face: { look: [.9, -.05], squint: .2, brow: .7, mouth: 'smirk' } }); }); } }, () => {});
    const q = scr(-9, 60, 118); F.burst(g, q.x, q.y, 74 + 40 * pu, t * 4, '#fffbd8', 14); F.sparks(g, t, q.x, q.y, 170, 6); F.motes(g, t, '255,236,170', 34, .8); F.speedLines(g, t, .22, q.x, q.y, '#fff', 40, 480);
  }, (g, t) => T.pill(g, t, cut12c + .08, cut12d, 'TITAN vs. SAINT', 480, 86, '#0d0f16', '#ffd23f', -.012));
  const eyeShot = (g, t, who, u, a = 0, b = H) => { // widescreen stare
    g.save(); g.beginPath(); g.rect(-100, a, W + 200, b - a); g.clip(); const gr = g.createLinearGradient(0, a, 0, b); (who ? ['#6a4aa0', '#ffd98a'] : ['#0c1630', '#2f6f96']).forEach((c, i) => gr.addColorStop(i, c)); g.fillStyle = gr; g.fillRect(-100, a, W + 200, b - a); const cy = (a + b) / 2, z = 1 + .07 * u; g.translate(W / 2 + (who ? -1 : 1) * 14 * u, cy); g.scale(z, z);
    if (who) { g.save(); g.scale(2.5, 2.5); g.translate(0, 770); C.human(g, { ...K.saint, t, seed: 5, yaw: 0, face: { look: [Math.sin(t * 2) * .12, 0], squint: .26 + .08 * u, brow: .9, mouth: 'flat', dart: .02 } }); g.restore(); } else { g.save(); g.scale(2.45, 2.45); g.translate(0, 988); D.titan(g, { t, look: [Math.sin(t * 2) * .12, 0], squint: .2 + .08 * u, brow: 1.2, mouth: 'flat', glow: 1.8 }); g.restore(); }
    g.restore(); F.speedLines(g, t, .16, W / 2, cy, who ? '#fff6d0' : '#bff4ff', 40, 620); };
  const bars = g => { g.fillStyle = '#05060f'; g.fillRect(-100, -100, W + 200, 560); g.fillRect(-100, 1500, W + 200, 560); };
  scene(cut12d, (g, t) => { eyeShot(g, t, 0, range(t, cut12d, ey2)); bars(g); });
  scene(ey2, (g, t) => { eyeShot(g, t, 1, range(t, ey2, ey3)); bars(g); });
  scene(ey3, (g, t) => { eyeShot(g, t, 0, 1.6 + range(t, ey3, ey4)); bars(g); });
  scene(ey4, (g, t) => { const u = range(t, ey4, cut13), off = easeOut(range(t, ey4, ey4 + .16)); g.save(); g.translate(-(1 - off) * W, 0); eyeShot(g, t, 0, 2 + u, 380, 958); g.restore(); g.save(); g.translate((1 - off) * W, 0); eyeShot(g, t, 1, 2 + u, 962, 1540); g.restore(); g.fillStyle = '#ffd23f'; g.fillRect(-100, 950, W + 200, 20); });

  // ================= 11 — THE HEIST =================
  const shh = s('stole') + .02, cut13b = e('trophy') + .06, fly = cut13b + .5, cut14 = fly - .02;
  scene(cut13, (g, t) => {
    const u = t - cut13, stp = t > shh - .06, sx = lerp(-1.5, .05, smooth(range(t, cut13 - .2, shh))), ph = stp ? shh * 2.4 : t * 2.4, k = E.camAt([[cut13, key([-.8, .5, 2.6], [-.7, .95, 8], 1500, .04)], [shh, key([0, .55, 3.4], [.05, .98, 8], 1750, -.02)], [cut13b, key([0, .6, 4.2], [.05, 1.0, 8], 1950, .015)]], t), strain = Math.sin(t * 34) * .02;
    world(g, t, k, { light: 'day', st: { ex: .02, still: true, ribbon: 'NOTHING TO SEE HERE' } }, () => {
      A(2.0, 13.5, 2.0, g => { D.pedestal(g); g.save(); g.globalAlpha = .8; g.setLineDash([26, 20]); g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.moveTo(-90, -690); g.lineTo(90, -690); g.quadraticCurveTo(90, -540, 0, -520); g.quadraticCurveTo(-90, -540, -90, -690); g.moveTo(0, -520); g.lineTo(0, -400); g.stroke(); g.restore(); }, { sh: .22 });
      const p = P(t, [[-1, { look: [.6, 0], brow: .6, eye: 1, tilt: 0 }], [shh - .02, { look: [0, 0], eye: 1.25, brow: .1, tilt: -.06 }, .14], [shh + .5, { look: [0, 0], eye: 1, squint: .25, brow: .9, tilt: .05 }, .2]], .16);
      A(sx, 8, 1.15, g => { D.raven(g, { t, thief: true, seed: 7, fly: 0, walk: ph, dir: 1, lean: stp ? 0 : -.1 + strain, squash: .22 + .06 * Math.sin(ph * TAU * 2), hug: false, grin: stp && u > .5 ? 1 : 0, ...p, back: g => { g.save(); g.translate(-40, -560); g.rotate(-.16 + Math.sin(ph * TAU) * .05); g.scale(3.1, 3.1); C.trophy(g, 0, -140, 1); g.restore(); }, carry: stp ? g => { g.save(); g.translate(175, -320); g.rotate(-2.3); C.rr(g, -20, -36, 190, 72, 36); C.ink(g, '#6a48bd', 12); g.restore(); } : g => { if (Math.sin(t * 6) > -.5) C.sweat(g, 0, -760, t, 1.3, 90); } }); }, { sh: .5 });
    });
    if (!stp) { const p = scr(sx - .4, 0, 8); for (let i = 0; i < 4; i++) F.dust(g, t, cut13 + i * .2, p.x - 60, p.y, 60, 5, '#e6e2d0', .4); }
  }, (g, t) => { const p = scr(.05, .75, 8); T.bubble(g, t, shh, cut13b, 'SHHH...', 770, 470, p.x + 90, p.y - 40, 112); });
  scene(cut13b, (g, t) => {   // two very slow heads
    const q = smooth(range(t, cut13b + .04, cut13b + .34)), k = E.camAt([[cut13b, key([0, 40, 6], [0, 60, 120], 1700, 0)], [cut14, key([0, 41, 6], [0, 60, 120], 1820, 0)]], t);
    world(g, t, k, { light: LT('titan', 'heaven', .5), tufts: false, post: false, wind: 0, sky: g => { titanFar(g, t, { x: 21, hl: [-300, -640], cl: lerp(0, .5, q), look: [lerp(-.9, -.35, q), lerp(-.05, .95, q)], pit: q, eye: lerp(1, 1.3, q), brow: lerp(1.2, -.8, q), browY: q * .5, mouth: q > .5 ? 'o' : 'teeth', glow: 1.2 }, 120, 78, -14);
      far(g, -18, 47, 116, 25, g => { saintGlow(g, t, .7); C.human(g, { ...K.saint, t, seed: 5, wings: C.wingsFn(t * (1.6 - q)), armsTop: true, hr: [lerp(330, 230, q), lerp(-560, -330, q)], cr: 0, pit: q * .9, face: { eye: lerp(1, 1.5, q), look: [lerp(.9, .25, q), lerp(0, .95, q)], squint: .2 * (1 - q), brow: lerp(.7, -.9, q), mouth: q > .5 ? 'o' : 'smirk' } }); }); } }, () => {});
  });

  // ================= 12 — VOTE, AND STRAIGHT BACK INTO FRAME ONE =================
  const pick = s('So', 3) + .1, FR = DUR + SH0, VE = DUR - .14;
  const finaleText = (g, t) => { T.pill(g, t, cut14 + .1, VE, 'WHO ACTUALLY WINS?', 262, 92, '#dc2430', '#fff', -.01); T.vote(g, t, pick, VE, [['TENNESSEE', 'TITANS', '#16294f', '#6fe3ff'], ['NEW ORLEANS', 'SAINTS', '#241f2b', '#d9b25f'], ['BALTIMORE', 'RAVENS', '#4a2d91', '#ffc531'], ['NEW YORK', 'GIANTS', '#1a4fc9', '#e23140']]); };
  scene(cut14, (g, t) => {
    const u = t - cut14, L = FR - cut14, end = smooth(range(t, FR - .7, FR)), k = E.camAt([[cut14, key([0, 1.5, -6], [0, 11, 40], 1000, .03)], [cut14 + .6, key([0, 1.5, -10], [0, 8.6, 40], 1200, -.01)], [FR - .6, key([.4, 1.5, -9], [.2, 8.8, 40], 1240, .01)], [FR, key([0, 2.4, -4], [0, 8.6, 30], 1250, 0)]], t);
    const a = u * 2.5 + .3, bx = Math.sin(a) * 11.5, by = 16.5 + Math.sin(a * 2) * 2.6 + 1.2 * Math.sin(u * 7), bz = 26 + Math.cos(a) * 3, gx = bx / 11.5;
    world(g, t, k, { light: LT('gold', 'titan', .15 + .55 * end), st: { ex: 1, ribbon: 'WHO SURVIVES?' }, wind: .4, sh: shake(t, [[cut14 + .1, 40, .4], [cut14 + 1.1, 24, .3], [cut14 + 2.0, 24, .3]]), behind: g => titanFar(g, t, { hl: end > 0 ? [-430, -420] : [-380 + gx * 60, -900 + 60 * Math.sin(u * 5)], cl: .2 + .5 * Math.abs(Math.sin(u * 5)), hr: [330 + gx * 130, -880 - 60 * Math.sin(u * 5)], cr: .2 + .5 * Math.abs(Math.cos(u * 5)), look: end > .4 ? [0, .95] : [gx * .9, .25], lean: gx * .06, brow: 1.1, mouth: Math.sin(t * 8) > 0 ? 'shout' : 'teeth', glow: 1.3, headTop: true }, 120, 60, -4) }, () => {
      A(0, 24, 13 * .72, H_('giant', { t, seed: 6, armsTop: true, crouch: .4 * (1 - Math.abs(Math.sin(t * 6))), hl: [-240, -820 + 90 * Math.sin(t * 12)], hr: [240, -820 - 90 * Math.sin(t * 12)], cl: 0, cr: 0, tilt: Math.sin(t * 6) * .06, pit: -.5, face: { eye: end > .2 ? 1.5 : 1.15, look: [gx * .6 * (1 - end), -.8], brow: end > .2 ? -1 : .9, mouth: 'shout', ...(end > .2 ? { sweat: true } : {}) } }), { sh: .24, y: (1 - end) * Math.abs(Math.sin(t * 6)) * .9 });
      const sa = a - .75; A(Math.sin(sa) * 10.5, 25 + Math.cos(sa) * 2, 6.6, g => { glowAt(g, -520, 850, '255,232,150', .6); C.human(g, { ...K.saint, t, seed: 5, wings: C.wingsFn(t * 2.6), armsTop: true, lean: Math.cos(sa) * .22, hr: [Math.cos(sa) > 0 ? 350 : 220, -640], hl: [Math.cos(sa) > 0 ? -220 : -350, -640], cl: 0, cr: 0, face: { look: [Math.cos(sa) * .9, -.2], brow: .8, mouth: 'shout' } }); }, { y: 9.6 + Math.sin(sa * 2) * 2.2, sh: .1 });
      A(bx, bz, 5.2, thief({ t, fly: 1, rate: 20, look: [Math.cos(a) * -.7, .1], brow: 1.1, eye: 1.1, caw: Math.sin(t * 7) > .2 ? .8 : 0, lean: Math.cos(a) * .2, carry: g => { g.save(); g.translate(0, 210); g.rotate(Math.sin(t * 6) * .16); C.trophy(g, 0, 0, 2.1); g.restore(); } }), { y: by, sh: .1 });
      if (end > 0) hung(0, lerp(40, 12.5, end), 23.8, 9, t, { giant: false, open: .9, swing: 0 });
    });
    F.flash(g, .6 * Math.exp(-u * 9)); F.flash(g, .4 * range(t, FR - .06, FR));
  }, finaleText);
  scene(FR, (g, t) => faceShot(g, t - DUR), finaleText);

  // ---------- eliminations: 32 teams, every drop has a cause on screen ----------
  const OUT1 = ['STEELERS', 'PATRIOTS', 'BROWNS', 'BENGALS', 'COLTS', 'BRONCOS'].map(T.team), OUT2 = ['VIKINGS', 'LIONS', 'DOLPHINS', 'BEARS', 'PACKERS', 'JETS', 'BUCS'].map(T.team), o3 = smash + .2, o4 = bang + .2;
  S.counter = [[0, 32], [oE, 31, .001], [o5, 30, .001], [o3, 24, .5], [o4, 17, .5], ...hits.map((h, i) => [h, 14 - i * 3, .001]), [oC, 4, .001]];
  S.cVis = t => smooth(range(t, cutD + .1, cutD + .3)) * (1 - range(t, cut12 - .1, cut12));
  S.hud = (g, t) => { T.outCard(g, t, oE, [T.team('EAGLES')], .62); T.outCard(g, t, o5, [T.team('COWBOYS')], .62); T.outCard(g, t, o3, OUT1, .95); T.outCard(g, t, o4, OUT2, .95); T.outCard(g, t, oC, [T.team('CHARGERS')], .5);
    T.finalFour(g, t, cut12 + .06, cut14 - .15, [['GIANTS', '#1a4fc9', cut12 + .3], ['TITANS', '#2a5f96', cut12 + .55], ['SAINTS', '#241f2b', tSt], ['RAVENS', '#4a2d91', shh - .3]]); };
  S.subY = t => t > cut14 ? -402 : 1385;      // negative: one line, at that height
  S.forEach((x, i) => { if (i && !(x.t0 > S[i - 1].t0 + .3)) throw new Error('scene order ' + i + ' ' + S[i - 1].t0 + ' ' + x.t0); });
  S.cues = { GRAB, cutB, cutC, cutD, cut2, cut2b, tBal, cut2c, dk1, lamp, cutF1, reveal, oE, cut3, h1, h2, cut3b, clk1, cut3c, up0, up1, tW, cutL, stl, cut4, zo, cut4b, tNot, run, cutF, o5, cut5, cut5b, smash, cut5c, tTab, jump, fzA, imp, cut6, tDet, bang, cut7, strip, toss, drop, tQ, tw, cut8, st1, cut8b, st2, cut8c, hits, cut9, tBk, shade: shade_, cut9b, tUp, cut10, tTi, cut10b, cut10c, cut10d, stomp, cut10e, fair, cut10f, cut11, bWk, chg, fire, cut11b, grab, cut11c, cut11d, thr, cut11e, boom, oC, cut12, tWr, cut12b, tSt, cut12c, cut12d, ey2, ey3, ey4, cut13, shh, cut13b, cut14, pick, FR, DUR };
  S.whips = [[cut2, 1], [cut3, -1], [cut4, 1], [cut5, 1], [cut6, -1], [cut11, 1]];
  S.blur = [[GRAB, 1.5], [cutD, cut2], [cut3b, cut3c], [zo, zo + .9], [run, run + .6], [cut5, cut5b + .5], [jump, fzA], [bang - .4, bang + .2], [tTi - .5, tTi + .1], [stomp - .2, stomp + .2], [fire, cut11b], [cut11d, cut11e], [boom, boom + .2], [cut14, cut14 + .4]];
  S.impacts = [tTi, imp, boom]; S.cuts = S.map(x => x.t0);
  return S;
}
const easeInOutQ = smoother;
