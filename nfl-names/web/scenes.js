// The twelve scenes. Everything is a pure function of time, cued to the narration's word timestamps.
import { W, H, clamp, lerp, smooth, smoother, easeOut, easeIn, backOut, range, shake, hash1, TAU, wob } from './core.js';
import * as E from './engine.js';
import * as C from './cast.js';
import * as F from './fx.js';
import * as T from './text.js';
const { actor: A, proj } = E, K = C.CAST;
export const DUR = 69;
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
// jet held in a giant's hand: drawn in the giant's own space, so palm, fuselage and fingers stay in contact
const HJ = .385;
function heldJet(g, hx, hy, o, k, skin = '#fff') { g.save(); g.translate(hx + 380 * HJ + (o.dx || 0), hy - 22 + (o.dy || 0)); g.rotate(o.rot || 0); g.scale(HJ, HJ); C.jetSide(g, o); g.restore(); if (k > 0) C.gripFingers(g, hx, hy - 12, k, skin, 1.05); }
// ---------- hook (shared by the opening and the loop-out) ----------
const HOOK_SEED = 6, HOOK_CAM = key([0, 2.2, 0], [0, 8.1, 24], 2250, .03), CATCH = .5, GX = -2.85, HAND = [330, -640];
// slow motion only around the impact: real seconds -> story seconds
const slow = (t, a, b, r) => t < a ? t : t < b ? a + (t - a) * r : t - (b - a) * (1 - r);
const HK = t => slow(t, .47, .86, .2);
function hookCast(t, real) {
  const c = t - CATCH, hit = c > 0 ? Math.exp(-c * 5.5) * Math.cos(c * 24) : 0, rec = c > 0 ? easeOut(c / .45) : 0;
  const far = Math.max(0, -c) * 560, st = c > .02 ? clamp((c - .02) / .5) : 0;                    // far: distance still to fly; st: stagger step
  const p = P(t, [[-9, { hl: [-250, -300], hr: [235, -470], lean: .0, crouch: .1, tilt: .03, face: { look: [.8, -.1], brow: .9, mouth: 'flat' } }], [-.5, { crouch: .55, lean: -.05, hr: [205, -400], face: { look: [.95, -.15], brow: 1, mouth: 'flat' } }, .32], [.08, { crouch: .15, lean: .05, hr: HAND, hl: [-265, -350], face: { look: [.95, -.1], brow: 1, mouth: 'teeth' } }, .3], [CATCH, { crouch: .8, lean: -.1, hl: [-300, -520], tilt: -.05, face: { look: [.9, 0], brow: .8, eye: 1.1, mouth: 'teeth' } }, .12], [CATCH + .5, { crouch: .1, lean: -.02, hl: [-235, -330], tilt: .08, face: { look: [.85, 0], brow: .3, browY: .25, mouth: 'grin' } }, .35]], .3);
  const gx = GX - rec * .5, h = c > 0 ? [HAND[0] + hit * 16, HAND[1] - hit * 14] : p.hr;
  A(gx, 24, 13, H_('giant', { t: real, seed: HOOK_SEED, armsTop: true, L1: 172, L2: 178, ...p, hr: h, cr: 0, cl: c > 0 && c < .5 ? 0 : .6, squash: Math.max(0, hit) * .14, stance: 14 + 12 * rec, fl: [-34 * Math.sin(st * Math.PI) - 16 * st, 46 * Math.sin(st * Math.PI)], fr: [c > 0 ? -22 * easeOut(c / .2) : 0, 0],
    over: g => heldJet(g, h[0] + far, h[1] - far * .16, { t: real, trail: c > 0 ? .5 * Math.exp(-c * 5) : 1.15, burn: c > 0 ? .3 + .6 * Math.abs(Math.sin(real * 30)) * Math.exp(-c * 2) : 1.8, crumple: Math.max(0, hit), rot: c > 0 ? hit * .07 + Math.sin(real * 38) * .012 * Math.exp(-c * 1.2) : -.12, dx: c > 0 ? -hit * 26 : 0, pilot: { seed: 2, tilt: hit * .2, face: t > CATCH - .28 ? { eye: 1.75, look: [-.7, -.05 + .1 * Math.sin(real * 30)], mouth: c > .9 ? 'wob' : 'o', brow: -.9, browY: .3, sweat: c > .15 } : { brow: .7, look: [-.5, 0], mouth: 'smirk' } } }, c > 0 ? clamp(c / .09) : 0) }), { sh: .24 });
}
const HOOK_ENV = { light: 'gold', st: { ribbon: 'WHO SURVIVES?' } };
// head-on close-up: the pilot flies straight at the lens while the giant's glove reaches in. r = 0 is the first frame of the film,
// so the last 0.6 s of the film (r < 0) runs straight into it.
function frontShot(g, r, o = {}) {
  const S = 1 / (.302 + .2037 * (1.1 - r) + 1.15 * Math.min(0, r) ** 2) * 1.16, z = 16.5 / S, bank = Math.sin(r * 5.2 + .6) * .07, k = key([0, 14, 0], [wob(r, 5, .8) * .5, 14.6, 20], 1500, .05 * Math.sin(r * 2.2));
  const fy = 830 + 26 * Math.sin(r * 7), sh = { sx: wob(r, 3, 17) * 11, sy: wob(r, 4, 19) * 11, r: 0 };
  world(g, r, k, { light: 'gold', camT: r, crowdT: r, tufts: false, post: false, sh, st: { ex: 1, ribbon: o.ribbon || 'INCOMING!' } }, () => {
    A((Math.sin(r * 3.1) * 30) / 1500 * z, z, 11, g => C.jetFront(g, { t: r, bank, pilot: { seed: 2, tilt: Math.sin(r * 31) * .018 + Math.sin(r * 4) * .06, squash: .12 * Math.sin(r * 27), face: { eye: 1.75, look: [-.42 + .12 * Math.sin(r * 23), .3 + .08 * Math.sin(r * 29)], brow: -1, browY: .32, mouth: r > .42 ? 'shout' : 'o', sweat: true } } }), { y: 14 - (fy + 165 * S - 960) / 1500 * z, sh: 0 });
  });
  F.speedLines(g, r + 9, .55, 540, fy, '#fff', 44, 640); F.grass(g, r + 9, .25, -1);
  // the glove: comes in from the lower left, fingers spread, then starts to close
  const q = clamp((r + .45) / 1.45), e = q * q * (3 - 2 * q), hx = lerp(-330, 118, e), hy = lerp(1960, 1560, e) + 14 * Math.sin(r * 9), c = lerp(.05, .3, clamp((r - .55) / .45));
  g.save(); g.translate(hx, hy); g.rotate(.5 + .05 * Math.sin(r * 6)); g.scale(4.7 + 1.5 * e, 4.7 + 1.5 * e); C.rr(g, -50, 40, 100, 420, 30); C.ink(g, '#1546b5', 5); C.rr(g, -54, 46, 108, 26, 9); C.ink(g, '#e23140', 5); C.rr(g, -54, 86, 108, 16, 7); C.ink(g, '#fff', 4); C.hand(g, 0, 0, -Math.PI / 2, c, '#fff', -1, 1); g.restore();
}
// padded wall under the front row, in the fans' colours
const wallPanels = cols => A(0, 52.2, 1, g => { for (let i = -5; i < 5; i++) { g.beginPath(); g.rect(i * 1700 - 850, -1560, 1700, 4200); C.ink(g, cols[((i % cols.length) + cols.length) % cols.length], 40); g.beginPath(); g.rect(i * 1700 - 850, 900, 1700, 1740); g.fillStyle = 'rgba(12,8,40,.28)'; g.fill(); F.stars(g, .3, i * 1700, 450, 0, 11); } g.beginPath(); g.rect(-9000, -1560, 18000, 260); C.ink(g, '#f2f0ff', 40); }, { sh: 0 });
// three fans straight in the lens
function fans(g, t, t0, t1, o) {
  const k = E.camAt([[t0, key([0, 2.0, 47], [0, 2.0, 54], 1500, -.05)], [t1, key([0, 2.0, 47.5], [0, 2.05, 54], 1600, .03)]], t);
  world(g, t, k, { light: o.light || 'day', st: { ex: 1, pal: o.pal }, post: false, tufts: false, sh: shake(t, [[t0, 30, .4]]) }, () => { [[-1.75, 53.6, 'miner', '#f3c6a0', o.tops[0], 0], [0, 53, 'steel', '#7a4a2e', o.tops[1], 1], [1.75, 53.7, 'fan', '#eab88c', o.tops[2], 2]].forEach(([x, z, n, sk, top, i]) => { const j = Math.abs(Math.sin(t * 9 + i * 1.3)), gs = o.gasp; A(x, z, 2.35, H_(n === 'fan' ? 'cowboy' : n, { t, seed: i * 3, skin: sk, top, top2: '#fff', hat: 'bald', beard: null, stache: i === 2 ? '#6b4126' : null, armsTop: true, hl: gs || i === 1 ? [-150, -640] : [-250, -800 + j * 60], hr: gs || i === 1 ? [150, -640] : [250, -800 + j * 60], cl: 0, cr: 0, tilt: gs ? (i - 1) * .06 : 0, face: { eye: 1.6, look: [gs ? .2 : Math.sin(t * 6 + i) * .4, gs ? -.5 : .3], brow: -1, browY: .3, mouth: gs || i === 1 ? 'o' : 'shout' } }), { y: 1.0 + j * (gs ? .07 : .18), sh: 0 }); }); wallPanels(o.tops); });
}
// cartoon fight cloud
function brawl(g, t, limbs, heads) { const f = Math.floor(t * 14); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; C.circ(g, Math.cos(a) * 330 + (hash1(i, f) - .5) * 70, -420 + Math.sin(a) * 270 + (hash1(i, f + 1) - .5) * 70, 135); C.ink(g, '#e9e4f2', 16); } C.ell(g, 0, -420, 360, 300); g.fillStyle = '#e9e4f2'; g.fill();
  for (let i = 0; i < 9; i++) { const a = hash1(i, f) * TAU, c = limbs[i % limbs.length]; g.save(); g.translate(Math.cos(a) * 330, -420 + Math.sin(a) * 270); g.rotate(a + Math.PI / 2); C.rr(g, -30, -170, 60, 190, 30); C.ink(g, c); C.circ(g, 0, -178, 40); C.ink(g, i % 3 ? '#f0c096' : '#9a623e'); g.restore(); }
  heads.forEach(([n, x], i) => { const q = Math.sin(t * 7 + i * 2.1); if (q > 0) { g.save(); g.translate(x, -400 - q * 330); g.scale(.6, .6); g.translate(0, 575); g.beginPath(); g.rect(-400, -1300, 800, 800); g.clip(); C.human(g, { ...K[n], t, seed: i, face: { eye: 1.5, look: [Math.sin(t * 9 + i), 0], brow: i % 2 ? -.9 : 1, mouth: i % 2 ? 'shout' : 'teeth' } }); g.restore(); } });
  F.burst(g, (hash1(1, f) - .5) * 520, -420 + (hash1(2, f) - .5) * 340, 110, t, '#ffd23f', 9); F.burst(g, (hash1(3, f) - .5) * 520, -420 + (hash1(4, f) - .5) * 340, 80, t, '#ff5d6c', 8); }
const planks = (g, t, t0, p, n = 12, sd = 4) => { const b = t - t0; if (b < 0 || b > 1.4) return; for (let i = 0; i < n; i++) { const vx = (hash1(i, sd) - .5) * 1700, vy = -900 * hash1(i, sd + 1) - 250; g.save(); g.translate(p.x + vx * b, p.y + vy * b + 1500 * b * b); g.rotate(b * 14 * (hash1(i, sd + 2) - .5) * 3); C.rr(g, -60, -13, 120, 26, 5); C.ink(g, i % 2 ? '#9a6234' : '#6e3b26', 8); g.restore(); } };
// THE shot: used cut short in the hook and completed after the Giants reveal. t: story time (slow motion), t0: screen time
const HC = [305, -770];
function catchShot(g, t, t0, cat, tuck, k, sh, o = {}) {
    const c = t - cat, back = clamp(range(t, cat + .04, cat + .62)), hit = c > 0 ? Math.exp(-c * 5) * Math.cos(c * 20) : 0, far = Math.max(0, -c) * 1500, tk = smooth(range(t0, tuck, tuck + .28)), gx = -1.2 - smooth(back) * 2.1, sB = Math.sin(back * Math.PI * 3);
    const p = P(t, [[-1, { hl: [-235, -420], hr: [235, -420], crouch: 0, lean: 0, face: { look: [.9, -.5], brow: .7, mouth: 'flat' } }], [cat - .62, { crouch: .8, lean: -.08, hl: [-240, -380], hr: [180, -420], face: { look: [.95, -.5], brow: 1, mouth: 'flat' } }, .3], [cat - .25, { crouch: .05, lean: .09, hl: [-270, -330], hr: HC, face: { eye: 1.1, look: [.9, -.35], brow: 1, mouth: 'teeth' } }, .24], [cat, { crouch: .7, lean: -.17, hl: [-310, -600], cl: 0, face: { eye: 1.3, look: [.8, -.2], brow: -.2, mouth: 'shout' } }, .12], [cat + .6, { crouch: .15, lean: 0, hl: [-240, -350], face: { look: [.7, -.1], brow: .6, mouth: 'grin' } }, .3]], .3);
    const h = c > 0 ? [lerp(HC[0] + hit * 14, 70, tk), lerp(HC[1] - hit * 10, -300, tk)] : p.hr, face = tk > .5 ? { look: [.1, .35], brow: .6, mouth: 'grin' } : p.face;
    world(g, t, k, { light: 'gold', st: { ex: c > 0 ? 1 : .6, ribbon: c > 0 ? 'WHAT A CATCH!' : 'INCOMING!' }, wind: c > 0 && c < 1 ? 1.4 : .3, sh }, () => {
      A(gx, 25, 13, H_('giant', { t: t0, seed: 14, armsTop: true, L1: 195, L2: 195, ...p, face, hr: h, cr: 0, stance: 16, squash: Math.max(0, hit) * .12, fl: [-26 * Math.max(0, sB), 60 * Math.max(0, sB)], fr: [26 * Math.max(0, -sB), 60 * Math.max(0, -sB)],
        over: g => heldJet(g, h[0] + far, h[1] - far * .13, { t: t0, burn: c < 0 ? 1.8 : .4 * Math.exp(-c * 2), trail: c < 0 ? 1.2 : .4 * Math.exp(-c * 4), crumple: Math.max(0, hit), rot: c < 0 ? -.12 : lerp(hit * .08, .1, tk) + Math.sin(t0 * 30) * .012, noGlass: c > .55, pilotUp: c > .55 ? 60 : 0, pilot: { armsTop: true, hr: c > .55 ? [230, -900 + Math.sin(t0 * 13) * 40] : undefined, cr: 1, over: c > .55 ? g => { g.save(); g.translate(230, -900 + Math.sin(t0 * 13) * 40); g.rotate(Math.sin(t0 * 13) * .35); C.rr(g, -9, -330, 18, 350, 8); C.ink(g, '#c9a06a', 9); C.pth(g, [[8, -330], [130, -360 + Math.sin(t0 * 15) * 20, 260, -320], [260, -160], [130, -200 + Math.sin(t0 * 15) * 20, 8, -160]]); C.ink(g, '#fff'); g.restore(); } : undefined, face: { eye: 1.7, look: c < 0 ? [-.6, 0] : [-.3, -.4], brow: -1, mouth: c < 0 ? 'o' : 'wob', sweat: c > 0 } } }, c > 0 ? clamp(c / .08) : 0) }), { sh: .24 });
      A(3.4, 20, 2.0, H_('ref', { t: t0, seed: 3, armsTop: true, crouch: c > 0 ? .6 : 0, hl: [-150, -860], hr: [150, -860], cl: 0, cr: 0, face: { eye: 1.5, look: [-.7, -.8], brow: -.9, mouth: 'o' } }), { sh: .22, y: c > 0 ? Math.max(0, Math.sin(c * 9)) * .3 * Math.exp(-c * 2) : 0 });
    });
    if (c > 0 && c < .035) { const q = scr(gx + h[0] * .013, -h[1] * .013, 25), z = c / .035; g.save(); g.globalAlpha = 1 - z * z; F.burst(g, q.x, q.y, 80 + 120 * easeOut(z), t0); g.restore(); } F.flash(g, c > 0 ? .4 * Math.exp(-c * 40) : 0); if (c < 0) F.speedLines(g, t0, .3, 700, 640);
    for (const [q, x] of [[.02, -1.6], [.3, -2.6], [.55, -3.4]]) { const r = scr(x, 0, 25); F.kickGrass(g, t, cat + q, r.x, r.y, 1.2, 16); F.dust(g, t, cat + q, r.x, r.y, 130, 7, '#bfe6a8', .6); }
    if (c > 0 && c < .8) { const p = scr(gx + 4, 9.6, 25), u = c / .8; g.save(); g.globalAlpha = .8 * (1 - u); for (const q of [1, .66]) { C.ell(g, p.x, p.y, 980 * easeOut(u) * q, 700 * easeOut(u) * q); g.strokeStyle = '#fff'; g.lineWidth = 40 * (1 - u) + 3; g.stroke(); } g.restore(); F.grass(g, t0, 1 - u, 1); }
}
// knocked-out character lying on its back with stars
const KO = (x, z, h, fn, t, up = .9) => A(x, z, h, g => { g.save(); g.rotate(Math.PI); g.translate(0, 640); fn(g); g.restore(); F.stars(g, t, 0, -640 * .2 - 40, 210, 1.5); }, { y: 0, sh: .4 });
const jetShadow = (g, x, z, s, a) => { g.save(); g.globalAlpha = a; for (const pts of [[[-1, 0], [.9, -.13], [.9, .13]], [[-.1, 0], [.5, -.75], [.7, -.75], [.45, 0], [.7, .75], [.5, .75]]]) E.poly(g, pts.map(q => [x + q[0] * s, .02, z + q[1] * s]), '#0b1a2e'); g.restore(); };

export function build(tl) {
  const nrm = w => w.replace(/[^A-Za-z']/g, '').toLowerCase();
  const find = (w, n) => { let c = 0; for (const x of tl.words) if (nrm(x.w) === w.toLowerCase() && ++c === n) return x; throw new Error('word ' + w + n); };
  s = (w, n = 1) => find(w, n).s; e = (w, n = 1) => find(w, n).e;
  const S = []; const scene = (t0, draw, over) => S.push({ t0, draw, over: over || (() => {}) });

  // 1 — HOOK: pilot close-up -> giant reaches -> freeze, cut away before the catch -> crowd
  const cut1b = 1.0, FZ = 1.92, cut1c = 2.36, cutA = s('who') - .08, cut2 = s('Miami') - .4;
  scene(0, (g, t) => { frontShot(g, t); F.flash(g, .55 * range(t, cut1b - .1, cut1b)); }, (g, t) => { T.pill(g, t, -1, 9, '32 NFL TEAMS.', 262, 92, '#fff', '#0d0f16', -.012); T.pill(g, t, -1, 9, 'ONLY ONE SURVIVES.', 404, 92, '#dc2430', '#fff', .01); });
  scene(cut1b, (g, t) => {
    const f = clamp((t - FZ) / .05), st = Math.min(t, FZ) + Math.max(0, Math.min(t - FZ, 9)) * .012, cat = FZ + .05, z = range(t, FZ, cut1c);
    const k = E.camAt([[cut1b, key([0, .7, 2], [.9, 7.6, 25], 1420, .07)], [FZ, key([0, .7, 2], [2.2, 9.3, 25], 1600, -.04)]], t); k.f *= 1 + .1 * f + .05 * z;
    catchShot(g, st, st, cat, 99, k, shake(t, [[cut1b, 26, .3], [FZ, 60, .3]]), { freeze: t > FZ });
    if (t > FZ) { F.flash(g, .75 * Math.exp(-(t - FZ) * 16)); F.speedLines(g, .4 + Math.floor((t - FZ) * 8) * .1, .8, 620, 690, '#fff', 60, 700); }
  }, (g, t) => { T.pill(g, t, -1, cut1c, '32 NFL TEAMS.', 262, 92, '#fff', '#0d0f16', -.012); T.pill(g, t, -1, cut1c, 'ONLY ONE SURVIVES.', 404, 92, '#dc2430', '#fff', .01); });
  scene(cut1c, (g, t) => fans(g, t, cut1c, cutA, { gasp: true, light: 'gold', pal: ALL, tops: ['#1546b5', '#17734b', '#d8232f'] }));

  // 2 — EVERYBODY SQUARES UP (32 flags, no empty stadium)
  const sq = s('survive') + .02;
  scene(cutA, (g, t) => {
    const u = t - cutA, k = E.camAt([[cutA, key([-2.6, 1.2, -.6], [-.4, 1.7, 9], 1500, .09)], [cut2, key([1.6, 1.0, 1.0], [.1, 1.75, 9], 1500, -.05)]], t, easeOut);
    const F1 = (d, m = 'teeth') => [[-1, { crouch: 0, face: { look: [d, 0], brow: .6, mouth: 'flat' } }], [cutA + .3, { face: { look: [-d, 0], brow: 1, mouth: 'flat' } }, .2], [sq, { crouch: .75, lean: d * .08, hl: [-235, -430], hr: [235, -430], cl: 1, cr: 1, face: { look: [d, 0], brow: 1.1, mouth: m } }, .22]];
    world(g, t, k, { light: 'dusk', st: { ex: .85, ribbon: '32 TEAMS. 1 SURVIVOR.' }, sh: shake(t, [[cutA, 20, .3], [sq, 34, .5]]) }, () => {
      for (let i = 0; i < 32; i++) { const row = i % 2, a = Math.PI * (.04 + .92 * i / 31), q = backOut(range(u, i * .006, .18 + i * .006), 2); A(-Math.cos(a) * (8 + row * 2.5), 12.5 + Math.sin(a) * (4 + row * 5), 4.6 + row * 1.4 * Math.max(.02, q), g => C.flag(g, ...TEAMS[i], t, i), { sh: .1 }); }
      A(-1.55, 7.2, 2.05, H_('viking', { t, seed: 1, ...P(t, F1(1, 'shout')) }), { sh: .25 }); A(1.6, 7.3, 2.05, H_('pirate', { t, seed: 4, ...P(t, F1(-1)) }), { sh: .25 }); A(0, 8.6, 2.05, H_('cowboy', { t, seed: 2, ...P(t, F1(.5)) }), { sh: .25 });
      const j = t > sq ? easeOut((t - sq) / .2) : 0; A(-3.4, 10.4, 2.5, g => C.beast(g, { kind: 'lion', t, roar: j, crouch: j * .5, look: [.8, 0] }), { sh: .34 }); A(3.5, 10.4, 2.6, g => C.beast(g, { kind: 'bear', t, seed: 2, roar: j * .8, stand: j * .8, look: [.8, 0] }), { flip: true, sh: .34 });
      A(.9, 11, 2.2, g => C.eagle(g, { t, scream: t > sq, look: [Math.sin(t * 5) * .8, .4] }), { y: 3.0 + Math.sin(t * 4) * .2, sh: .2 }); A(-1.6, 11.6, 2.6, g => C.dolphin(g, { t, bend: Math.sin(t * 5) * .1, face: { eye: 1.35, look: [Math.sin(t * 7), 0], brow: -.9, sweat: true } }), { sh: .25 });
    });
  }, (g, t) => T.pill(g, t, cutA + .08, cut2 - .28, '32 ENTER...', 440, 92, '#dc2430', '#fff', -.015));

  // 3 — DOLPHIN
  const land = s('Dolphins') - .02, grass = s('grass'), run3 = s("We're") - .02, bot = run3 + .12, still = e('on') - .12, faint = grass + .5, cut3 = s('Detroit') + .04;
  scene(cut2, (g, t) => {
    const l = t - land, f = clamp(range(t, cut2 - .05, land)), fl = range(t, run3, still), h1 = Math.abs(Math.sin(fl * Math.PI * 2)), dn = easeIn(range(t, faint, faint + .24)), zoom = grass + .1;
    const k = E.camAt([[cut2, key([0, 1.3, 1.6], [.7, 2.5, 8], 1600, .06)], [land, key([0, 1.4, 1.7], [0, 1.75, 8], 1950, .02)], [run3 - .05, key([.05, 1.5, 2.3], [0, 1.85, 8], 2100, -.02)], [run3 + .28, key([.4, 1.6, .6], [.25, 1.55, 8], 1750, .03)], [zoom - .1, key([.4, 1.6, .7], [.25, 1.5, 8], 1780, .03)], [zoom + .1, key([.2, 1.55, 2.6], [.32, 1.68, 8], 2350, -.04)], [faint, key([.2, 1.55, 2.7], [.32, 1.68, 8], 2400, -.05)], [faint + .2, key([-.2, 1.7, .5], [-.55, 1.45, 8], 1700, 0)], [cut3, key([-.2, 1.7, .8], [-.5, 1.45, 8], 1760, .02)]], t);
    const fc = P(t, [[-1, { eye: 1.4, look: [0, .7], brow: -.8, open: 1 }], [land + .08, { eye: 1, squint: .3, look: [.2, -.1], brow: .5, open: .1 }, .12], [land + .55, { eye: 1.1, squint: 0, look: [-.95, .1], brow: .1, open: .1 }, .14], [land + .84, { eye: 1.25, look: [.95, .3], brow: -.5, open: .2 }, .15], [land + 1.1, { eye: 1.15, look: [0, .7], brow: -.7, open: 0 }, .15], [land + 1.42, { eye: 1.4, look: [0, -.1], brow: -1, open: .8, sweat: true }, .16], [run3, { eye: 1.5, look: [0, -.4], brow: -1, open: 1, sweat: true }], [still, { eye: 1.2, look: [0, 0], brow: -.5, open: 0 }, .16], [still + .55, { eye: 1.15, look: [.95, -.3], brow: -.4, open: 0 }, .14], [grass + .02, { eye: 1.15, look: [.95, .75], brow: -.2, open: 0 }, .16], [grass + .32, { eye: 1.05, look: [0, 0], brow: .05, open: 0 }, .16]], .15);
    const bl = Math.max(C.pulseAt(t, land + 1.16, .12), C.pulseAt(t, still + .22, .13), C.pulseAt(t, still + .5, .13)); fc.blink = bl; if (bl) fc.eye = 1.15;
    if (t > grass + .3 && t < faint) fc.squint = .42;
    const tw = t - faint - .34, twitch = [0, .26, .62, .84].reduce((a, q) => { const u = tw - q; return u > 0 && u < .2 ? Math.sin(u / .2 * Math.PI) * (q === .26 || q === .84 ? -1 : 1) : a; }, 0);
    const x = lerp(2.9, 0, f) - dn * .0 + Math.sin(fl * 9) * .12;
    world(g, t, k, { light: 'day', st: { ex: (l > 0 && l < .7) || dn > 0 ? .95 : .35, pal: [mixP(1), mixP(1, 0), mixP(1)], ribbon: 'MIAMI: NO WATER DETECTED' }, sh: shake(t, [[land, 50, .5], [run3 + .24, 16, .25], [run3 + .52, 16, .25], [faint + .22, 34, .4]]) }, () => {
      A(x, 8, 2.35, g => C.dolphin(g, { t, squash: l > 0 ? Math.exp(-l * 6) * Math.cos(l * 22) + (fl > 0 && fl < 1 ? .45 * Math.cos(fl * TAU * 2) : 0) : -.28, bend: twitch ? twitch * .34 : l < 0 ? -.25 : fl > 0 && fl < 1 ? .42 * Math.sin(fl * TAU * 2) : dn ? .1 : .08 * (fc.look?.[0] || 0), flap: twitch ? 1 : l < 0 ? 1 : fl > 0 && fl < 1 ? 1 : .15, lean: l < 0 ? lerp(-1.1, .25, f) : -dn * 1.5 + twitch * .06, face: fc }), { y: Math.abs(twitch) * .16 + (l < 0 ? Math.sin(f * Math.PI * .82 + .55) * 4.2 * (1 - f) * .75 + Math.sin(f * Math.PI) * 1.5 : 0) + h1 * .75 * (fl < 1 ? 1 : 0), sh: .24 });
      // the referee has no idea what the rule is
      const rf = P(t, [[-1, { hl: [-214, -272], hr: [214, -272], face: { look: [-.9, .2], brow: 0, mouth: 'flat' } }], [land + .9, { hr: [96, -640], cr: .1, tilt: .1, face: { look: [-.9, .1], brow: -.5, mouth: 'flat' } }, .25], [still + .1, { hl: [-300, -520], hr: [300, -520], cl: 0, cr: 0, tilt: -.1, crouch: -.1, face: { eye: 1.2, look: [0, 0], brow: -.7, browY: .3, mouth: 'wob' } }, .2], [faint + .22, { hl: [-190, -640], hr: [190, -640], cl: 0, cr: 0, tilt: .08, face: { eye: 1.4, look: [-.95, .7], brow: -.9, mouth: 'o' } }, .16]], .25);
      const ra = easeOut(range(t, land + .2, land + .9)); if (t > land + .2) A(lerp(4, 1.62, ra), 9.7, 2.0, H_('ref', { t, seed: 3, walk: ra < .97 ? t * 2.2 : undefined, dir: -1, armsTop: true, ...rf }), { sh: .24 });
      const b = range(t, bot, bot + .5), bb = 1 - b; if (t > bot) A(1.08 + bb * bb * 2.4, 7.6, .8, g => { g.save(); g.translate(0, -300); g.rotate(bb * 9 * (b < 1 ? 1 : 0)); g.translate(0, 300); C.rr(g, -90, -500, 180, 500, 46); C.ink(g, 'rgba(214,240,255,.95)', 26); g.save(); C.rr(g, -76, -190 + Math.sin(t * 5) * 6, 152, 176, 36); g.fillStyle = '#3fb4f0'; g.fill(); g.restore(); C.rr(g, -92, -370, 184, 130, 8); C.ink(g, '#fff', 20); g.font = '800 92px OS'; g.fillStyle = '#1b6fc4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H2O', 0, -302); C.rr(g, -46, -590, 92, 96, 18); C.ink(g, '#2f7fe0', 22); g.restore(); }, { sh: .22, y: Math.abs(Math.sin(b * Math.PI * 2.5)) * .5 * bb });
    });
    const p = scr(x, 0, 8); F.dust(g, t, land, p.x, p.y, 170, 11, '#bfe6a8'); F.kickGrass(g, t, land, p.x, p.y, 1); for (const q of [.24, .52]) F.kickGrass(g, t, run3 + q, p.x, p.y, .9, 14); F.dust(g, t, faint + .22, p.x - 160, p.y + 95, 170, 9, '#bfe6a8', .5); F.kickGrass(g, t, faint + .22, p.x - 120, p.y, 1.1, 18); for (const q of [.34, .6, .96, 1.18]) F.kickGrass(g, t, faint + q + .1, p.x - 180, p.y + 20, .5, 7); if (dn >= 1) F.stars(g, t, p.x - 330, p.y - 210, 100, 1);
  }, (g, t) => { const p = scr(0, 2.0, 8); T.bubble(g, t, land + 1.38, still + .02, "WHERE'S THE\nWATER?!", 520, Math.max(p.y - 408, 452), p.x + 40, p.y - 106, 78); T.stamp(g, t, faint + .2, cut3 + .1, 'ELIMINATED', 485, 640, 104); });

  // 4 — LIONS v BEARS
  const tL = s('Detroit') + .1, tB = s('Chicago') - .1, r1 = s('bears') - .08, r2 = r1 + .4, circ = e('bears') + .02, bang = s('NFC') - .22, chg = bang - .26, tAnd = bang + .1, crowd = s('North') - .2, tDoc = s('wildlife') - .12, quit = s('documentary') + .1, clear4 = quit + .3, cut4 = s('Dallas') - .1;
  scene(cut3, (g, t) => {
    const k = E.camAt([[cut3, key([1.2, .9, .5], [-3.0, 1.7, 9], 1450, -.07)], [tL + 1.2, key([.7, 1.0, 1.0], [-1.7, 1.75, 9], 1620, -.03)], [tB, key([.4, 1.1, 1.9], [-1.5, 1.8, 9], 1750, -.01)], [tB + .4, key([-.7, 1.0, .9], [1.9, 2.0, 9], 1520, .05)], [r1 - .1, key([-.5, 1.1, .8], [1.4, 2.1, 9], 1500, .03)], [r1 + .12, key([0, 1.2, -.6], [0, 2.0, 9], 1400, -.02)], [circ, key([0, 1.2, -.2], [0, 1.95, 9], 1430, .02)], [bang + .1, key([0, 1.3, -.5], [0, 2.1, 9], 1400, 0)], [cut4, key([0, 1.3, -.1], [0, 1.8, 9], 1480, 0)]], t);
    world(g, t, k, { light: 'day', st: { ex: .65, pal: [mixP(21), mixP(20, 21), mixP(20)], ribbon: 'NFC NORTH' }, sh: shake(t, [[r1, 50, .5], [r2, 56, .5], [bang, 80, .8], ...[.35, .7, 1.05, 1.4, 1.75].map(q => [bang + q, 14, .25])]) }, () => {
      const cg = range(t, chg, bang), c1 = easeIn(cg), up = smooth(range(t, tB + .72, tB + 1.0)) * (1 - smooth(range(t, chg - .06, chg + .08)));
      const roarL = clamp(range(t, r1, r1 + .1)) * (1 - range(t, r1 + .42, r1 + .5)), roarB = clamp(range(t, r2, r2 + .1)) * (1 - range(t, r2 + .4, r2 + .5));
      if (t < bang) for (const [kd, x, z, d] of [['lion', -1.55, 8.6, 0], ['lion', -2.7, 11, .16], ['lion', -1.25, 13.4, .34], ['bear', 1.6, 8.6, 0], ['bear', 2.75, 11, .14], ['bear', 1.25, 13.4, .28]]) {
        const sd = Math.sign(x), l = sd < 0, st = (l ? tL : tB) - .3 + d, u = l ? smooth(range(t, st, st + 1.75)) * .35 + .65 * easeOut(range(t, st, st + 1.75)) : easeOut(range(t, st, st + 1.05)), snarl = l ? C.pulseAt(t, s('lions') - .05 + d * .5, .62) : 0, m = u < .985, lead = z < 9, shove = lead ? (l ? -roarB * .22 : roarL * .3) : 0;   // each roar physically blows the other one back
        A(lerp(lerp(sd * 9, x, u) + shove + (l ? roarL * .22 : -roarB * .2), 0, c1), lerp(z, 10.5, c1), l ? 2.45 : 2.6, g => C.beast(g, { kind: kd, t, seed: x * 3 + z, run: m ? t * 2.7 + d * 3 : cg > 0 ? t * 3.2 + d : undefined, stand: l ? 0 : up * (lead ? 1 : .8), crouch: l && t > r2 ? roarB * .9 : snarl > 0 ? snarl * .8 : cg > 0 && cg < .2 ? 1 : 0, roar: snarl > 0 ? snarl * .8 : lead ? (l ? roarL : roarB) : (l ? roarL : roarB) * .6, look: (l && t > r2 && t < chg) ? [.6, -.3] : [.85, l && t > tB ? -.2 : 0], eye: lead && ((l && roarB > .2) || (!l && roarL > .2)) ? 1.35 : 1, brow: lead && ((l && roarB > .2) || (!l && roarL > .2)) ? -.6 : .9, mouth: 'smile' }), { flip: sd > 0, sh: .34, y: cg > 0 ? Math.sin(c1 * Math.PI) * .5 : 0 }); }
      // the brawl
      const cl = backOut(range(t, bang, bang + .16), 1.8) * (1 - easeIn(range(t, clear4 - .1, clear4 + .16)));
      if (cl > .02) A(Math.sin(t * 9) * .15, 10.5, 4.3 * cl, g => { const f = Math.floor(t * 14); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; C.circ(g, Math.cos(a) * 330 + (hash1(i, f) - .5) * 70, -420 + Math.sin(a) * 270 + (hash1(i, f + 1) - .5) * 70, 135); C.ink(g, '#e9e4f2', 16); } C.ell(g, 0, -420, 360, 300); g.fillStyle = '#e9e4f2'; g.fill();
        for (let i = 0; i < 6; i++) { const a = hash1(i, f) * TAU, c = i % 2 ? '#3f8fd6' : '#1e2c4f'; g.save(); g.translate(Math.cos(a) * 330, -420 + Math.sin(a) * 270); g.rotate(a + Math.PI / 2); C.rr(g, -36, -170, 72, 190, 36); C.ink(g, c); C.ell(g, 0, -165, 52, 34); C.ink(g, c); g.restore(); }
        for (const [i, kd] of [[0, 'lion'], [1, 'bear']]) { const q = Math.sin(t * 8 + i * 2.6); if (q > .2) { g.save(); g.translate((i ? 1 : -1) * 210, -430 - q * 260); g.scale(.62, .62); g.translate(-250, 640); g.beginPath(); g.arc(250, -640, 262, 0, TAU); g.clip(); C.beast(g, { kind: kd, t, eye: 1.4, look: [0, 0], brow: -.8, roar: .5 }); g.restore(); } }
        F.burst(g, (hash1(1, f) - .5) * 420, -420 + (hash1(2, f) - .5) * 280, 110, t, '#ffd23f', 9); F.burst(g, (hash1(3, f) - .5) * 420, -420 + (hash1(4, f) - .5) * 280, 80, t, '#ff5d6c', 8); }, { sh: .42 });
      if (t > clear4 - .05) { KO(-1.45, 10.4, 2.2, g => C.beast(g, { kind: 'lion', t, eye: 1.2, look: [Math.sin(t * 6) * .6, Math.cos(t * 6) * .6], brow: -.8, mouth: 'wob', run: t * .5 }), t); KO(1.75, 11, 2.3, g => C.beast(g, { kind: 'bear', t, eye: 1.2, look: [-Math.sin(t * 6) * .6, Math.cos(t * 6) * .6], brow: -.8, mouth: 'wob', run: t * .5 }), t + 1); }
      // referee: watches, panics, sprints for his life
      const ra = t > r1 + .1 && t < bang, rr = range(t, tAnd, crowd), q2 = range(t, quit - .1, cut4 + .25);
      if (ra) A(0, 12.4, 1.95, H_('ref', { t, armsTop: true, crouch: .4, hl: [-170, -640 + Math.sin(t * 40) * 14], hr: [170, -640 - Math.sin(t * 40) * 14], cl: 0, cr: 0, tilt: Math.sin(t * 30) * .04, face: { eye: 1.55, look: [Math.sin(t * 14), 0], brow: -1, mouth: 'wob', sweat: true } }), { sh: .24 });
      if (t > bang && t < crowd + .1) A(lerp(-3.4, 3.6, rr), 5.6, 1.9, H_('ref', { t, run: t * 3.4, dir: 1, face: { eye: 1.55, look: [-.95, 0], brow: -1, mouth: 'shout', sweat: true }, yaw: -.9 }), { sh: .24 });
      if (t > quit - .1) A(lerp(3.0, -1.1, easeOut(q2)), 5.0, 1.75, H_('ref', { t, run: t * 3.4, dir: -1, armsTop: true, hl: [-130, -760 + Math.sin(t * 22) * 40], hr: [170, -760 - Math.sin(t * 22) * 40], cl: 0, cr: 0, face: { eye: 1.55, look: [-.4, 0], brow: -1, mouth: 'shout', sweat: true } }), { sh: .24 });
      if (t > tDoc && t < quit + .55) { const q = backOut(range(t, tDoc, tDoc + .25), 1.8) - easeIn(range(t, quit + .25, quit + .5)) * 1.1; A(-.95, 5.2, 1.95, g => { g.save(); g.translate(0, (1 - q) * 900 + 210); C.human(g, { ...K.safari, t, armsTop: true, hl: [-75, -735], hr: [75, -735], cl: .8, cr: .8, tilt: Math.sin(t * 5) * .05, face: { mouth: t > quit - .2 ? 'grin' : 'o' }, over: g => { for (const d of [-1, 1]) { C.rr(g, d * 72 - 56, -850, 112, 130, 30); C.ink(g, '#2b2f45'); C.circ(g, d * 72, -782, 38); C.ink(g, '#9fd8ff', 9); } } }); g.restore(); for (let i = 0; i < 7; i++) { C.circ(g, -270 + i * 90, -60 - 50 * hash1(i, 2) + Math.sin(t * 3 + i) * 8, 105); C.ink(g, i % 2 ? '#1c6a35' : '#237a3d'); } }, { sh: .3 }); }
    });
    const p = scr(0, 1.2, 10.5), q = scr(0, 0, 10.5); if (t > r1 && t < chg) F.speedLines(g, t, .35, 540, 860, '#fff', 40, 520); for (let i = 0; i < 6; i++) { const w = scr(lerp(-8, -1.6, Math.min(1, i / 5)), 0, 8.6), ti = tL - .1 + i * .24; F.dust(g, t, ti, w.x, w.y, 80, 5, '#bfe6a8', .6); F.kickGrass(g, t, ti, w.x, w.y, .7, 8); } F.kickGrass(g, t, s('lions'), scr(-1.2, 0, 8.6).x, scr(0, 0, 8.6).y, .9, 14); F.kickGrass(g, t, bang, q.x, q.y, 1.4, 30); F.kickGrass(g, t, bang + .5, q.x, q.y, 1.1, 18); F.kickGrass(g, t, bang + 1.3, q.x, q.y, 1.1, 18); F.grass(g, t, t > r1 && t < clear4 ? .5 : 0, t < r2 ? 1 : -1);
    const hc = [['#3f8fd6', '#cfdcea'], ['#1e2c4f', '#e8712b']]; F.helmets(g, t, bang + .04, p.x, p.y, [...hc, ...hc, hc[0]], 1); F.helmets(g, t, tDoc + .1, p.x, p.y, [hc[1], hc[0]], .9, .8);
  }, (g, t) => {
    T.comic(g, t, r1 + .02, .4, 'ROAR!', 330, 560, 150, '#6fc0ff', -.1); T.comic(g, t, r2 + .02, .42, 'ROAAAR!', 560, 520, 134, '#ff9a4a', .08);
    if (t > tDoc) { const q = easeOut(range(t, tDoc, tDoc + .25)); g.save(); g.globalAlpha = q; g.strokeStyle = '#fff'; g.lineWidth = 9; for (const [x, y, a, b] of [[60, 180, 1, 1], [1020, 180, -1, 1], [60, 1740, 1, -1], [1020, 1740, -1, -1]]) { g.beginPath(); g.moveTo(x, y + b * 90); g.lineTo(x, y); g.lineTo(x + a * 90, y); g.stroke(); } if (Math.sin(t * 9) > -.4) { C.circ(g, 734, 236, 17); g.fillStyle = '#ff2d3c'; g.fill(); } g.font = '800 52px OS'; g.lineJoin = 'round'; g.strokeStyle = '#0b1022'; g.lineWidth = 12; g.textBaseline = 'middle'; g.strokeText('REC', 766, 238); g.fillStyle = '#fff'; g.fillText('REC', 766, 238); g.restore();
      g.save(); g.globalAlpha = q; g.translate(0, -368); T.rec(g, 'title', 'WILD NFC NORTH', 90, 1540, 724, 1658); g.fillStyle = '#f6c431'; g.fillRect(90, 1540, 14, 118); g.fillStyle = 'rgba(12,20,16,.85)'; g.fillRect(104, 1540, 620, 118); g.fillStyle = '#fff'; g.font = '800 46px OS'; g.textBaseline = 'alphabetic'; g.fillText('WILD NFC NORTH', 130, 1590); g.fillStyle = '#f6c431'; g.font = '800 31px OS'; g.fillText('EPISODE 1: DO NOT PET', 130, 1638); g.restore(); }
    if (t > quit) { const p = scr(lerp(3.0, -1.1, easeOut(range(t, quit - .1, cut4 + .25))), 1.95, 5); T.bubble(g, t, quit + .32, cut4, 'I QUIT!', clamp(p.x + 60, 330, 720), p.y - 200, p.x + 10, p.y - 10, 100); }
  });
  // overhead: the pride closes the ring
  scene(circ, (g, t) => {
    const u = range(t, circ, bang), jump = easeIn(range(t, bang - .24, bang)), k = E.camAt([[circ, key([0, 6.4, -2.4], [0, .5, 10.6], 1720, -.09)], [bang, key([0, 5.6, -.8], [0, .7, 10.6], 1850, .09)]], t);
    world(g, t, k, { light: 'day', st: { ex: .9, pal: [mixP(21), mixP(20, 21), mixP(20)], ribbon: 'NFC NORTH' }, tufts: true, wind: .5, sh: shake(t, [[circ, 24, .3]]) }, () => {
      for (const [i, x, z, d] of [[0, -1.15, 10.2, -1], [1, 1.15, 10.2, 1], [2, 0, 11.9, 1]]) A(x + Math.sin(t * 11 + i) * .05, z, 2.5, g => C.beast(g, { kind: 'bear', t, seed: 2 + i * 3, stand: .6 + .2 * Math.sin(t * 9 + i), roar: 0, eye: 1.4, look: [Math.sin(t * 8 + i * 2) * .9, .2], brow: -.8, mouth: 'wob' }), { flip: d < 0, sh: .34 });
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU - (t - circ) * 2.9, R = lerp(3.5, .5, jump), dx = Math.sin(a), x = Math.cos(a) * R, z = 10.6 + Math.sin(a) * R * .95; A(x, z, 2.05, g => C.beast(g, { kind: 'lion', t, seed: i * 2.3, run: t * 3 + i * .37, roar: jump > 0 ? 1 : .25 + .3 * Math.max(0, Math.sin(t * 7 + i * 2)), look: [.7, 0], brow: 1.1, mouth: 'smile' }), { flip: dx < 0, sh: .34, y: Math.sin(jump * Math.PI) * 1.3 }); }
    });
    for (let i = 0; i < 9; i++) { const t0 = circ - .3 + i * .15, a = i * 2.1, p = scr(Math.cos(a) * 3.6, 0, 10.6 + Math.sin(a) * 3.3); F.dust(g, t, t0, p.x, p.y, 90, 6, '#cfe8b8', .6); F.kickGrass(g, t, t0, p.x, p.y, .7, 9); }
    F.flash(g, .5 * range(t, bang - .06, bang));
  }, (g, t) => T.pill(g, t, circ + .1, bang - .16, 'SURROUNDED.', 460, 84, '#3f8fd6', '#fff', -.012));
  scene(bang, S[S.length - 2].draw, S[S.length - 2].over);
  // shocked fans, straight in the lens
  scene(crowd, (g, t) => fans(g, t, crowd, tDoc, { pal: [mixP(21), mixP(20, 21), mixP(20)], tops: ['#3f8fd6', '#1e2c4f', '#e8712b'] }));
  scene(tDoc, S[S.length - 2].draw, S[S.length - 2].over);

  // 5 — COWBOYS v EAGLES
  const hatT = e('cowboys') - .5, shd = s('Philly') - .36, cu = s('Philly') + .02, dive = s('sends') + .1, sw1 = s('army') + .22, steal = s('eagles') + .4, ser = s('And', 2) + .06, flee = s('Dallas', 2) + .04, cutF = s('finds') + .04, o5 = s('lose') + .04, cut5 = s('Minnesota') - .12;
  scene(cut4, (g, t) => {
    const w = easeOut(range(t, cut4 - .2, hatT)), wk = w < .97 ? t * 1.9 : undefined, dark = smooth(range(t, shd, shd + .3)) * (1 - smooth(range(t, steal + .2, steal + .8))), st = t - steal, gone = st > 0, run = t > flee;
    const k = E.camAt([[cut4, key([.5, .5, .4], [0, 1.45, 8], 1650, .07)], [shd, key([.2, .55, .9], [0, 1.5, 8], 1750, .02)], [cu, key([.1, .7, 1.2], [0, 1.6, 8], 1750, 0)], [cu + .02, key([0, 1.2, 3.1], [0, 1.72, 7], 2350, -.05), 0], [dive - .02, key([0, 1.2, 3.4], [0, 1.76, 7], 2450, -.07)], [dive, key([0, .8, -.4], [0, 5.0, 12], 1080, .04)], [steal - .5, key([0, .9, -.3], [0, 3.5, 11], 1200, -.03)], [steal - .1, key([0, 1.1, .5], [0, 2.0, 7], 1450, 0)], [ser, key([0, 1.3, 1.3], [0, 1.8, 7], 1700, .01)], [ser + .3, key([0, 1.4, 1.8], [0, 1.85, 7], 1950, .03)], [flee, key([0, 1.4, 1.8], [0, 1.85, 7], 1950, .03)], [flee + .25, key([0, 1.3, .2], [0, 1.7, 7], 1500, -.02)], [cut5, key([0, 1.3, .4], [0, 1.7, 7], 1520, -.03)]], t);
    if (t > cu && t < cu + .02) Object.assign(k, key([0, 1.2, 3.1], [0, 1.72, 7], 2350, -.05));
    world(g, t, k, { light: E.mixLight('gold', 'dusk', dark), st: { ex: run ? 1 : .5, pal: [mixP(16), mixP(16, 18), mixP(18)], ribbon: 'DALLAS vs PHILADELPHIA' }, sh: shake(t, [[sw1 + .3, 22, .3], [steal, 40, .5], [flee + .1, 14, .3]]), wind: t > dive && t < ser ? .8 : .2, ground: g => { if (t > shd) { const q = range(t, shd, dive); g.save(); g.globalAlpha = .46 * dark; const cx = lerp(-14, 0, easeOut(q)); E.poly(g, [[-7, 0], [-2, 1.4], [-1, 3.4], [0, 1.2], [1, 3.4], [2, 1.4], [7, 0], [2, -1], [0, -3], [-2, -1]].map(a => [cx + a[0] * 1.9, .02, 9 + a[1] * 2.1]), '#0a1024'); g.restore(); } } }, () => {
      const up = { eye: 1.4, look: [.05, -.9], brow: -.8, browY: .2, mouth: 'o' };
      const lead = P(t, [[-1, { hl: [-218, -262], hr: [218, -262], cr: .55, face: { look: [.1, 0], brow: .7, squint: .15, mouth: 'smirk' }, tilt: 0 }], [hatT, { hr: [212, -960], cr: .35, tilt: .07, face: { look: [.3, -.1], brow: .5, squint: .3, mouth: 'smirk' } }, .22], [hatT + .55, { hr: [212, -880], tilt: -.03, face: { look: [-.3, .1], brow: .2, mouth: 'flat' } }, .2], [shd + .22, { hr: [218, -262], cr: 0, tilt: -.05, pit: -.3, face: { look: [0, -.4], brow: -.2, mouth: 'flat' } }, .3], [cu, { pit: -.8, tilt: -.09, face: up }, .3], [steal, { crouch: .5, hr: [150, -850], hl: [-150, -850], cl: 0, cr: 0, face: { eye: 1.5, look: [.3, -.9], brow: -.9, mouth: 'shout' } }, .12], [ser, { crouch: 0, hl: [-215, -265], hr: [215, -265], cl: .5, cr: .5, tilt: 0, pit: 0, face: { look: [0, 0], squint: .38, brow: 0, mouth: 'flat' } }, .22], [flee, { tilt: .04, face: { look: [.9, 0], squint: .3, brow: .3, mouth: 'flat' } }, .2], [flee + .42, { tilt: 0, face: { look: [0, 0], squint: .4, brow: -.1, mouth: 'flat' } }, .15]], .25);
      const hatTilt = t > hatT + .1 && t < shd + .1 ? Math.sin((t - hatT) * 16) * .05 : 0;
      A(0, lerp(9.5, 7, w), 2.05, H_('cowboy', { t, seed: 2, walk: wk, armsTop: true, ...lead, hat: gone ? 'bald' : 'cowboy', tilt: lead.tilt + hatTilt, squash: gone ? .35 * Math.exp(-st * 7) * Math.cos(st * 24) : 0, face: { ...lead.face, sweat: t > cu + .1 && t < ser } }), { sh: .24 });
      // second cowboy ducks under the swoop, then runs; third aims a lasso, gives up, runs
      const duck = smooth(range(t, sw1 + .12, sw1 + .28)) * (1 - smooth(range(t, ser - .2, ser))), rx = run ? easeIn(range(t, flee - .02, flee + 1.1)) * 9 : 0;
      A(-1.75 - rx * .9, 9.2, 2.05, H_('cowboy', { t, seed: 5, skin: '#a86b42', stache: '#2b1a18', walk: run ? undefined : wk, run: run ? t * 3.2 : undefined, dir: -1, crouch: duck * 1.6, armsTop: true, ...(duck > .3 ? { hl: [-130, -860], hr: [130, -860], cl: 0, cr: 0 } : {}), face: run ? { eye: 1.5, look: [.9, -.3], brow: -1, mouth: 'shout', sweat: true } : t > shd + .3 ? (duck > .3 ? { eye: 1.3, look: [0, .8], brow: -.9, mouth: 'teeth' } : up) : { brow: .6, mouth: 'flat' } }), { sh: .24 });
      const thr = ser + .1; A(1.8 + rx, 9.0, 2.05, g => { C.human(g, { ...K.cowboy, t, seed: 8, stache: '#d9a441', walk: run ? undefined : wk, run: run ? t * 3.2 + .3 : undefined, dir: 1, armsTop: true, hr: run ? [230, -820] : t > thr ? [250, -640] : [150, -800], cr: t > thr ? 0 : 1, crouch: t > dive && t < steal ? .4 : 0, face: run ? { eye: 1.5, look: [-.9, -.3], brow: -1, mouth: 'shout', sweat: true } : t > thr ? { eye: 1.4, look: [.2, -.8], mouth: 'wob', brow: -.9 } : t > shd + .3 ? up : { look: [0, -.6], brow: .5, mouth: 'grin' } });
        const rope = (x, y, a, b, r = 0) => { C.ell(g, x, y, a, b, r); for (const [c, q] of [[E.INK, 34], ['#d9a86a', 18]]) { g.strokeStyle = c; g.lineWidth = q; g.stroke(); } }; if (t < thr) rope(150 + Math.cos(t * 12) * 40, -1010, 230, 62, Math.sin(t * 12) * .15); else { const q = range(t, thr, thr + .6); if (q < 1) rope(150 + q * 120, -1010 - Math.sin(q * Math.PI) * 900 * (1 - q * .3), 150, 60, q * 5); } }, { sh: .24 });
      // the army dives in one after another, pulls up over their heads
      for (let i = 0; i < 20; i++) { const t0 = dive - .2 + i * .075, u = (t - t0) / 1.15; if (u < 0 || u > 1.25) continue; const lane = ((i * 5) % 7 - 3) * .95, z = lerp(34, 4.2, u), y = u < .72 ? lerp(19, 3.3 + (i % 3) * .5, smooth(u / .72)) : 3.3 + (i % 3) * .5 + (u - .72) * 9; A(lerp(lane * 3.2, lane, smooth(u)), z, 2.2, g => C.eagle(g, { t, seed: i * 1.7, dive: u < .68 ? 1 : 0, rate: 15, scream: i % 2 === 0 || u > .5, look: [0, .5] }), { y, sh: .3, rot: lane * -.06 }); }
      // circling overhead afterwards
      if (t > steal) for (let i = 0; i < 6; i++) { const a = t * 1.5 + i / 6 * TAU, q = easeOut(range(t, steal, steal + .5)); A(Math.cos(a) * 3.2, 11 + Math.sin(a) * 2, 1.8, g => C.eagle(g, { t, seed: i, scream: i % 3 === 0, look: [0, .8] }), { y: 6 + (1 - q) * 6 + Math.sin(t * 3 + i) * .3, sh: .2 }); }
      // hat thief
      const d = range(t, steal - .5, steal), o = range(t, steal, steal + 1.6); if (d > 0 && o < 1) { const x = lerp(-3.4, 0, smooth(d)) + easeIn(o) * 3.2 + (gone ? Math.sin(st * 5) * .25 : 0), y = lerp(5.4, 1.78, smooth(d)) + smooth(o) * 2.6; A(x, 6.8, 1.75, g => C.eagle(g, { t, rate: 17, seed: 3, dive: d < .75 ? 1 : 0, scream: st > -.3 && st < .6, brow: gone ? .3 : 1, look: gone ? [-.6, .6] : [.2, .9], tilt: gone ? Math.sin(t * 9) * .08 : 0, carry: gone ? g => { g.save(); g.translate(0, 330 + Math.sin(t * 8) * 12); g.rotate(Math.sin(t * 7) * .16); g.scale(1.15, 1.15); C.HATS.cowboy.front(g, { hatCol: K.cowboy.hatCol, hatBand: K.cowboy.hatBand }); g.restore(); } : null }), { y, sh: 0 }); }
    });
    const p = scr(0, 1.9, 7); if (gone && st < .18) F.burst(g, p.x, p.y, 190 * backOut(clamp(st / .08), 2), t); F.dust(g, t, steal, p.x, p.y, 100, 7, '#fff', .5); if (t > dive && t < steal) F.speedLines(g, t, .3, 540, 700); F.grass(g, t, t > sw1 && t < ser + .3 ? .7 : 0, 1);
    for (const [x, dd] of [[-1.75, -1], [1.8, 1]]) { const q = scr(x, 0, 9.1); F.kickGrass(g, t, flee, q.x, q.y, .9, 14); F.dust(g, t, flee + .05, q.x, q.y, 100, 7, '#bfe6a8'); }
  }, (g, t) => { const p = scr(0, 1.45, 7); T.comic(g, t, steal + .02, .42, 'YOINK!', 700, 600, 130, '#4fe0a0', .1); T.bubble(g, t, ser + .12, cut5, 'SERIOUSLY?', 500, Math.max(560, p.y - 330), p.x + 30, p.y - 150, 86); });

  // every Dallas fan knows this feeling
  scene(cutF, (g, t) => {
    const k = E.camAt([[cutF, key([0, 2.5, 47.6], [0, 2.45, 54], 1750, .04)], [o5, key([0, 2.5, 48.2], [0, 2.45, 54], 2000, -.02)], [cut5, key([0, 2.5, 48.9], [0, 2.45, 54], 2200, -.04)]], t), sb = Math.sin(t * 7), lo = t > o5;
    world(g, t, k, { light: 'gold', st: { ex: .1, pal: [mixP(16), mixP(16), mixP(16)], ribbon: 'MAYBE NEXT YEAR' }, post: false, tufts: false, sh: shake(t, [[o5, 24, .3]]) }, () => {
      const fp = P(t, [[-1, { hl: [-140, -430], hr: [140, -430], tilt: 0, face: { eye: 1.15, look: [.2, -.2], brow: -.7, mouth: 'flat' } }], [o5, { crouch: .35, tilt: .16, hl: [-205, -275], hr: [205, -275], face: { eye: 1, look: [0, .75], brow: -1, squint: .35, mouth: 'frown' } }, .3]]);
      A(-1.75, 53.7, 2.3, H_('cowboy', { t, seed: 5, skin: '#a86b42', stache: null, armsTop: true, hl: [-110, -690], hr: [110, -690], cl: .1, cr: .1, tilt: -.1 + sb * .03, face: { eye: 1, blink: lo ? 1 : 0, look: [.3, .4], brow: -1, mouth: 'wob' } }), { y: 1.0, sh: 0 });
      A(1.75, 53.7, 2.3, H_('cowboy', { t, seed: 9, stache: '#d9a441', armsTop: true, hl: [-190, -470], hr: [200, lo ? -760 : -520], cr: 0, tilt: .08, face: { eye: 1.1, look: [-.5, -.4], brow: -.9, mouth: lo ? 'shout' : 'frown' } }), { y: 1.0, sh: 0 });
      A(0, 53, 2.45, H_('cowboy', { t, seed: 2, hat: 'bag', stache: null, armsTop: true, ...fp, crouch: (fp.crouch || 0) + .1 * Math.max(0, sb), front: g => { g.font = '800 92px OS'; g.textAlign = 'center'; g.fillStyle = '#c3cbd8'; g.fillText('DALLAS', 0, -330); } }), { y: 1.0, sh: 0 });
      wallPanels(['#1d2f5e', '#c3cbd8']);
    });
  }, (g, t) => T.score(g, t, cutF + .1, cut5, 'DALLAS', 'ELIMINATED', '#ff3b4e', 560, 96));

  // 6 — VIKINGS v PIRATES
  const crash = s('brings', 4) - .06, tP = s('Tampa'), pin = tP + .2, can = s('pirates') + .16, chit = can + .2, ram = can + .82, cutR = ram + .42;
  scene(cut5, (g, t) => {
    const a = t - crash, b = t - ram, bump = b > 0 ? Math.exp(-b * 4) * Math.sin(b * 20) : 0, ch = easeIn(range(t, ram - .4, ram)), e1 = easeOut(range(t, crash - .12, crash + .8)), p1 = easeOut(range(t, pin - .25, pin + .5)), hb = t > chit ? Math.exp(-(t - chit) * 5) * Math.sin((t - chit) * 24) : 0;
    const vx = lerp(lerp(-4.6, -3.9, e1), -3.05, ch) - (b > 0 ? easeOut(b / .3) * .55 : 0), vz = lerp(31, 17, e1), px = lerp(lerp(17, 4.3, p1), 3.15, ch) + (b > 0 ? easeOut(b / .3) * .55 : 0) + (t > can ? Math.exp(-(t - can) * 6) * .6 * (b < 0 ? 1 : 0) : 0);
    const k = E.camAt([[cut5, key([.6, 1.1, 5], [-4.2, 4.2, 20], 1250, -.08)], [crash - .02, key([.6, 1.1, 5.6], [-4.2, 4.3, 20], 1330, -.05)], [crash + .5, key([.8, 1.1, 1], [-3.8, 4.2, 17], 1260, .05)], [tP - .05, key([.6, 1.2, 2], [-3.5, 4.1, 17], 1330, -.02)], [pin + .1, key([-1, 1.2, 1.4], [3.4, 4.1, 17], 1260, .07)], [can - .05, key([-.8, 1.2, 1.8], [2.7, 4.1, 17], 1300, .02)], [chit + .08, key([0, 1.2, .4], [-.6, 4.2, 17], 1180, -.04)], [ram, key([0, 1.2, .8], [0, 4.2, 17], 1230, -.02)], [cutR, key([0, 1.3, 1.6], [0, 4.0, 17], 1300, .01)]], t);
    world(g, t, k, { light: 'day', st: { ex: .85, pal: [mixP(23), mixP(23, 27), mixP(27)], ribbon: 'HISTORY CLASS' }, sh: shake(t, [[cut5 + .12, 26, .2], [crash, 90, .7], [pin, 70, .6], [can, 40, .3], [chit, 60, .5], [ram, 90, .8]]), wind: .5 }, () => {
      const crew = (n, x, d, hurt) => g => { const f = b > 0 ? range(b, .02, .5) : 0, bal = b > 0 ? 1 : 0, wow = hurt && t > chit && !bal; g.save(); g.translate(x + f * d * 330, -262 - Math.sin(f * Math.PI) * 330 + f * f * 60); g.rotate(d * f * 2.4); g.scale(.42, .42); C.human(g, { ...K[n], t, armsTop: true, air: bal * .8, cl: bal ? 0 : 1, cr: bal ? 0 : 1, ...(bal || wow ? { hl: [-290, -700 + Math.sin(t * 40) * 80], hr: [290, -700 - Math.sin(t * 40) * 80] } : { hr: [250, -780 + Math.sin(t * 9) * 50], hl: [-215, -300], lean: ch * .2, crouch: ch * .5 }), face: bal || wow ? { eye: 1.6, look: [d, -.3], brow: -1, mouth: 'shout' } : { brow: .9, mouth: 'shout' } }); g.restore(); };
      if (t < can) A(-4.4, 24, 9.5, g => C.gate(g, t, a), { sh: .4, rot: a < 0 ? Math.sin(t * 70) * .012 * range(t, cut5 + .05, crash) : 0 });
      if (a > -.12) A(vx, vz, 7.2, g => C.ship(g, { kind: 'viking', t, roll: vx * 1.6 + e1 * 4, crew: crew('viking', 225, 1, 1) }), { sh: .5, y: Math.sin(range(a, -.1, .5) * Math.PI) * 1.2, rot: hb * .1 + (b > 0 ? -.16 * Math.exp(-b * 3) - bump * .1 : -.04 * ch - .12 * Math.exp(-Math.max(0, a) * 4) * Math.cos(a * 14)) });
      if (t > pin - .3) A(px, 17.2, 7.2, g => C.ship(g, { kind: 'pirate', t, roll: px * -1.6, crew: crew('pirate', 215, 1) }), { flip: true, sh: .5, y: Math.sin(range(t, pin - .2, pin + .3) * Math.PI) * .9, rot: b > 0 ? .16 * Math.exp(-b * 3) + bump * .1 : .04 * ch + .1 * Math.exp(-Math.max(0, t - pin) * 4) * Math.cos((t - pin) * 14) + (t > can ? .08 * Math.exp(-(t - can) * 6) : 0) });
      const cb = range(t, can, chit); if (cb > 0 && cb < 1) A(lerp(px - 3.0, vx + 1.2, cb), 16.4, 1, g => { C.circ(g, 0, 0, 420); C.ink(g, '#2a2438', 60); C.circ(g, -130, -140, 90); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); }, { y: 2.7 + Math.sin(cb * Math.PI) * .7, sh: .2 });
    });
    const G0 = scr(-4.4, 3.4, 20); planks(g, t, crash, G0, 16, 21); if (a > 0 && a < .16) F.burst(g, G0.x, G0.y, 280 * backOut(clamp(a / .08), 2), t); F.dust(g, t, crash + .02, G0.x, scr(0, 0, 18).y, 210, 11, '#d9ecc4');
    const G1 = scr(6.6, 0, 17); F.dust(g, t, pin - .05, G1.x, G1.y, 230, 11, '#d9ecc4'); F.kickGrass(g, t, pin, G1.x, G1.y, 1.4, 26); planks(g, t, pin - .02, scr(7.4, 3, 17), 9, 33);
    const m = scr(px - 3.2, 2.7, 16.6); if (t > can && t < can + .12) F.burst(g, m.x, m.y, 170, t, '#ffb03a'); for (let i = 0; i < 7; i++) { const u = (t - can) / .95 - i * .03; if (u > 0 && u < 1) { g.save(); g.globalAlpha = clamp((1 - u) * 2.4); C.circ(g, m.x - easeOut(u) * (60 + i * 46), m.y - u * 90 + (hash1(i, 5) - .5) * 130 * u, 40 + 70 * easeOut(u) * (.6 + hash1(i, 6))); C.ink(g, '#f1edf7', 9); g.restore(); } }
    const v = scr(vx + 1, 3, 16.6); planks(g, t, chit, v, 10, 45); if (t > chit && t < chit + .13) F.burst(g, v.x, v.y, 210, t);
    if (b > 0) { const p = scr(0, 3.2, 16.5), q = scr(0, 0, 16.5); if (b < .16) F.burst(g, p.x, p.y, 260 * backOut(clamp(b / .08), 2), t); F.kickGrass(g, t, ram, q.x, q.y, 1.4, 26); planks(g, t, ram, p); }
  }, (g, t) => { T.comic(g, t, can, .42, 'BOOM!', 640, 560, 140, '#ff9a4a', .08); T.comic(g, t, ram, .42, 'CRUNCH!', 485, 560, 140, '#ffd23f'); });
  // the referee looks it up
  const bd = e('rules') + .04, up1 = s('even') - .08, up2 = s('refs') + .3, thr = s('know') - .02;
  scene(cutR, (g, t) => {
    const k = E.camAt([[cutR, key([0, 1.35, .3], [0, 1.7, 7], 1620, -.04)], [up1 - .1, key([0, 1.35, .8], [0, 1.72, 7], 1720, -.02)], [up1 + .14, key([0, 1.55, 2.3], [0, 1.72, 7], 2350, .04)], [thr - .3, key([0, 1.55, 2.5], [0, 1.72, 7], 2400, .03)], [thr, key([0, 1.35, .7], [0, 1.85, 7], 1600, -.03)], [bd, key([0, 1.35, 1.0], [0, 1.8, 7], 1680, -.04)]], t), u = t - thr, th = u > 0;
    world(g, t, k, { light: 'day', st: { ex: .4, pal: [mixP(23), mixP(23, 27), mixP(27)], ribbon: 'HISTORY CLASS' }, sh: shake(t, [[cutR, 16, .25]]) }, () => {
      A(-5.3, 17, 7, g => C.ship(g, { kind: 'viking', t }), { sh: .5, rot: -.06 }); A(5.3, 17.2, 7, g => C.ship(g, { kind: 'pirate', t }), { flip: true, sh: .5, rot: .06 });
      const peek = d => P(t, [[-1, { lean: d * .06, face: { look: [d * .9, .5], brow: -.3, mouth: 'flat' } }], [cutR + .35, { lean: d * .2, tilt: d * .1, face: { eye: 1.2, look: [d * .85, .75], brow: d > 0 ? .5 : -.6, mouth: 'o' } }, .3], [thr, { lean: -d * .1, tilt: -d * .06, hl: [-250, -560], hr: [250, -560], cl: 0, cr: 0, face: { eye: 1.55, look: [d * .3, -.9], brow: -.9, mouth: 'o' } }, .16]]);
      A(-1.32, 7.9, 2.1, H_('viking', { t, seed: 1, armsTop: true, ...peek(1) }), { sh: .25 }); A(1.32, 7.9, 2.1, H_('pirate', { t, seed: 4, armsTop: true, ...peek(-1) }), { sh: .25 });
      const rp = P(t, [[-1, { hl: [-135, -400], hr: [135, -400], cl: .8, cr: .8, pit: .7, face: { look: [-.3, .9], brow: .5, mouth: 'flat' } }], [cutR + .45, { tilt: .07, face: { look: [.45, .9], brow: -.4, mouth: 'wob' } }, .2], [up1, { pit: 0, tilt: 0, face: { eye: 1.1, look: [0, 0], brow: -.2, mouth: 'flat' } }, .16], [up2, { tilt: -.1, face: { look: [.5, .1], brow: -.6, browY: .2, squint: .15, mouth: 'frown' } }, .2], [thr - .34, { crouch: .4, lean: -.08, hl: [-150, -330], hr: [150, -330], face: { look: [0, .2], brow: .6, mouth: 'flat' } }, .2], [thr - .04, { crouch: -.1, lean: .06, hl: [-290, -640], hr: [290, -640], cl: 0, cr: 0, face: { look: [0, 0], brow: .3, squint: .25, mouth: 'smile' } }, .14], [thr + .4, { hl: [-300, -500], hr: [300, -500], tilt: .1, lean: 0, face: { look: [0, 0], brow: -.5, browY: .3, squint: .3, mouth: 'smirk' } }, .2]], .25);
      const fp = Math.max(0, Math.sin(t * 13)) * (t < up1 ? 1 : 0);
      A(0, 6.6, 2.1, H_('ref', { t, seed: 3, armsTop: true, ...rp, over: th ? undefined : g => { C.book(g, (rp.hl[0] + rp.hr[0]) / 2, rp.hl[1] - 25, Math.sin(t * 5) * .04, 1.02 + fp * .03, 1, t); for (const d of [-1, 1]) { g.save(); g.translate(d * 180, rp.hl[1] + 10); for (let i = 0; i < 3; i++) { C.rr(g, -26 - d * 14, -52 + i * 34, 52, 30, 15); C.ink(g, '#f0c096', 8); } g.restore(); } } }), { sh: .25 });
      if (th && u < 1) A(u * .5, 6.6 + u * 5, 2.1, g => C.book(g, 0, 0, u * 13, .95, .5 + .5 * Math.abs(Math.sin(u * 9)), t), { y: 1.0 + 5.4 * u - 6.2 * u * u, sh: .1 });
    });
    if (th && u < .8) for (let i = 0; i < 9; i++) { const p = scr(0, 2.2, 7), a = -Math.PI * (.2 + .6 * hash1(i, 3)); g.save(); g.translate(p.x + Math.cos(a) * 520 * u, p.y + Math.sin(a) * 700 * u + 700 * u * u); g.rotate(u * 9 + i); g.fillStyle = '#fff'; g.strokeStyle = E.INK; g.lineWidth = 6; g.beginPath(); g.rect(-34, -44, 68, 88); g.fill(); g.stroke(); g.restore(); }
  }, (g, t) => { const q = scr(1.32, 2.1, 7.9); T.bubble(g, t, cutR + .3, up1 + .04, 'WRONG\nCENTURY?', 600, q.y - 230, q.x - 20, q.y + 10, 84); });
  // 6c — THE MONTAGE: 28 -> 4
  const cut6 = s('And', 3) - .06, bOut = T.batchT(4, bd) + .34, bn = bOut + .06;
  scene(bd, (g, t) => {
    const u = range(t, bd, cut6), k = E.camAt([[bd, key([-1.2, 1.6, 0], [0, 2.4, 11], 1250, -.09)], [bOut, key([1.2, 1.5, 1.4], [0, 2.4, 11], 1400, .08)], [cut6, key([0, 1.5, 2.6], [0, 2.2, 11], 1500, 0)]], t), out = easeIn(range(t, bn + .3, cut6 + .1));
    world(g, t, k, { light: 'gold', st: { ex: 1, ribbon: 'LAST TEAMS STANDING' }, wind: .8, sh: shake(t, [...[0, 1, 2, 3, 4].map(i => [T.batchT(i, bd), 30 + i * 8, .2]), [bn, 60, .4]]) }, () => {
      const L = [['#5a2d91', '#c6202c', '#0f6a57'], ['#e8651f', '#17305f', '#c92a2a'], ['#1f5a3a', '#2f8fd0', '#ffc531']], Hd = [[['viking', -170], ['steel', 190]], [['pirate', -190], ['miner', 160]], [['cowboy', 0], ['steel', -220]]];
      [[-2.5, 12.6, 4.4], [2.5, 12.2, 4.6], [0, 9.8, 4.2]].forEach(([x, z, h], i) => A(x + Math.sin(t * 8 + i * 2) * .2, z, h * (1 - out * .4), g => brawl(g, t + i * .37, L[i], Hd[i]), { sh: .42, y: Math.abs(Math.sin(t * 7 + i)) * .2 }));
      for (const [i, x, z] of [[0, -3.6, 8.2], [1, 3.4, 8]]) A(lerp(x, -x, range(t, bd + i * .7, bd + 1.1 + i * .7)), z, 1.9, H_(i ? 'safari' : 'ref', { t, run: t * 3.3 + i, dir: i ? -1 : 1, face: { eye: 1.6, look: [0, 0], brow: -1, mouth: 'shout', sweat: true } }), { sh: .24 });
    });
    const cl = T.OTHERS.map((o, i) => [o[1], i % 2 ? '#fff' : '#ffc531']); let n = 0; T.STEPS.forEach((c, i) => { F.helmets(g, t, T.batchT(i, bd), [240, 800, 400, 720, 540][i], 1330, cl.slice(n, n + c), 1); n += c; }); F.grass(g, t, .6, 1);
  }, (g, t) => { T.board(g, t, bd, bOut); T.pill(g, t, bn, cut6 + .5, 'ONLY 4 TEAMS', 600, 110, '#dc2430', '#fff', -.012); T.pill(g, t, bn + .14, cut6 + .5, 'REMAIN', 760, 110, '#fff', '#0d0f16', .012); });

  // 7a — SILENCE. (only teams that are still alive: eagle, cardinal, viking, pirate, miner, steelworker)
  // (already out, still fighting: nobody told them)
  const cut7 = s('New') - .16, look1 = s('then') + .02, hush = look1 + .36, shadow = cut7 - .74;
  const gang = (t, md, w = 0) => {      // md: 'fight' | 'look' | 'run'; w = 0..1 blown away
    const fg = clamp(1 - range(t, cut6 + .12, look1)), up = { eye: 1.32, look: [0, -.88], brow: -.8, browY: .2, mouth: 'o' }, lk = i => t > look1 + i * .07;
    const B = (i, x, z, h, fn, o = {}) => { const k = easeIn(range(w, .08 + i * .06, .8 + i * .06)); if (k >= 1) return; const sd = i % 2 ? 1 : -1; A(x + sd * k * 5, z - k * 3.4, h, g => fn(g, k), { ...o, y: Math.sin(k * 2.2) * 4.4 + (o.y || 0), rot: k * sd * 7, sh: .25 * (1 - k) }); };
    const Hm = (i, n, d, seed) => (g, k) => { const q = Math.sin(t * 17 + i); C.human(g, { ...K[n], t, seed, armsTop: true, front: g => C.outTag(g, 0, -345, .95), ...(k > 0 ? { air: 1, hl: [-270, -760 + q * 90], hr: [270, -760 - q * 90], cl: 0, cr: 0, face: { eye: 1.7, look: [0, -.4], brow: -1, mouth: 'shout' } } : md === 'run' ? { run: t * 3.3 + i * .3, dir: d, face: { eye: 1.55, look: [-d * .6, -.5], brow: -1, mouth: 'shout', sweat: true } } : !lk(i) ? { crouch: .4 * fg, lean: d * .1 * fg + q * .06 * fg, hl: [-190 - 40 * q * fg, -440 + 60 * q * fg], hr: [190 + 60 * q * fg, -470 - 80 * q * fg], cl: 1, cr: 1, face: { look: [d * .9, 0], brow: 1.1, mouth: 'teeth' } } : P(t, [[-1, { hl: [-200, -430], hr: [200, -450], cl: 1, cr: 1, pit: 0, face: { look: [d * .9, 0], brow: .6, mouth: 'flat' } }], [look1 + i * .07, { hl: [-214, -272], hr: [i % 3 === 0 ? 170 : 214, i % 3 === 0 ? -900 : -272], cl: .3, cr: .15, pit: -.6, face: up }, .34]])) }); };
    const bird = (i, c) => (g, k) => { C.eagle(g, { t, seed: i, ...c, perch: k > 0 || md === 'run' ? 0 : lk(i) ? 1 : 0, rate: 16, scream: k > 0 || md === 'run' || !lk(i), eye: 1.2, look: lk(i) ? [0, -.8] : [.7, 0], brow: lk(i) ? -.6 : .9 }); C.outTag(g, 0, -250, .9); };
    B(4, -2.35, 9.8, 2.1, bird(4, {})); B(5, 2.4, 9.8, 2.1, bird(5, { col: '#c6203a', dk: '#8a1228', head: '#c6203a' })); B(3, -.42, 9.4, 2.05, Hm(3, 'steel', 1, 6)); B(2, .42, 10.3, 2.05, Hm(2, 'miner', -1, 8)); B(0, -1.18, 7.4, 2.0, Hm(0, 'viking', 1, 1)); B(1, 1.18, 7.4, 2.0, Hm(1, 'pirate', -1, 4));
  };
  scene(cut6, (g, t) => {
    const w = smooth(range(t, hush, cut7)), sx = lerp(16, -16, range(t, shadow, shadow + .55)), sd = Math.exp(-(sx * sx) / 60) * (t > shadow ? 1 : 0);
    const k = E.camAt([[cut6, key([0, 1.4, -.1], [0, 1.6, 8], 1450, .02)], [hush, key([0, 1.35, .9], [0, 1.7, 8], 1600, .03)], [shadow + .3, key([0, 1.3, 1.0], [0, 1.9, 8], 1600, .02)], [cut7, key([0, 1.3, 1.0], [0, 9, 20], 1250, .02)]], t);
    world(g, t, k, { light: E.mixLight('day', 'hush', clamp(range(t, cut6, look1 + .3) * .8 + sd * .6)), st: { ex: 0, still: t > look1, ribbon: '. . .' }, part: w * .5, wind: w * 1.6, sh: { sx: wob(t, 1, 30) * 6 * w, sy: wob(t, 2, 30) * 6 * w, r: 0 }, ground: g => jetShadow(g, sx, 9, 9, .42) }, () => { gang(t, 'look');
      const x = lerp(4.6, -4.8, range(t, look1, look1 + 1.7)); A(x, 5.4, .55, g => { g.translate(0, -430); g.rotate(-t * 9); for (let i = 0; i < 7; i++) { C.ell(g, 0, 0, 400 - i * 34, 210 + i * 22, i * .9); g.strokeStyle = i % 2 ? '#8a5f3c' : '#c08a4a'; g.lineWidth = 34; g.stroke(); } }, { y: Math.abs(Math.sin(t * 6)) * .35, sh: .4 }); });
    F.grass(g, t, w * .9, -1); if (sd > .01) { g.fillStyle = `rgba(10,14,40,${.4 * sd})`; g.fillRect(0, 0, W, H); }
  });
  // 7b — JETS EMERGE
  const cut8 = s('With') - .04;
  scene(cut7, (g, t) => {
    const u = range(t, cut7, cut8), q = Math.pow(u, 1.5), k = E.camAt([[cut7, key([0, 1.5, 0], [0, 17, 40], 1250, .05)], [cut8, key([0, 1.5, 0], [0, 15, 40], 1500, -.08)]], t);
    world(g, t, k, { light: E.mixLight('hush', 'gold', smooth(u * 1.6)), part: .5 + smooth(u * 1.8), st: { ex: .2, still: u < .5, ribbon: 'INCOMING' }, sh: { sx: wob(t, 1, 26) * 18 * u, sy: wob(t, 2, 26) * 18 * u, r: 0 }, sky: g => { const p = proj(0, 130, 320); F.rays(g, t, p.x, -450, .7); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 520); gr.addColorStop(0, 'rgba(255,244,200,.95)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(-300, -300, W + 600, H + 600); } }, () => {
      const v = scr(0, 128, 320); for (const [x, y, z, d] of [[-9, 4, 34, .05], [9, 4, 34, .05], [0, 0, 0, 0]]) { const zz = Math.max(9, (170 + z) / (1 + 15 * Math.pow(clamp(u - d + .02), 1.7)) - 3); A(x * (.3 + zz * .011), zz, 11, g => { for (const d of [-1, 1]) { g.save(); const gr = g.createLinearGradient(0, 70, -x * 40, -900); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(d * 500, 80); g.lineTo(d * 470, 80); g.lineTo(d * 90 - x * 40, -900); g.lineTo(d * 96 - x * 40, -900); g.fill(); g.restore(); } C.jetFront(g, { t, bank: Math.sin(t * 3 + x) * .16 }); }, { y: 1.5 + zz * lerp(.41, .36, q) + y * (.2 + zz * .012), sh: 0 }); }
    });
    F.speedLines(g, t, .35 * range(u, .35, .8), 540, 800); F.grass(g, t, u * .7, -1);
  });
  // 7c — FLYBY, PANIC, SCOREBOARD
  const cut9 = s('fighter') + .06, cut10 = s("You're") - .06, tOver = cut9 + .75;
  scene(cut8, (g, t) => {
    const u = range(t, cut8, cut9), jx = lerp(24, -26, u), k = key([0, 1.5, 2], [jx * .92, 4.5, 20], 1150 + 250 * Math.sin(u * Math.PI), lerp(.2, -.2, u));
    world(g, t, k, { light: 'gold', st: { ex: 1, ribbon: 'JETS! JETS! JETS!' }, wind: 1.5, ground: g => jetShadow(g, jx, 14, 7, .35), sh: { sx: wob(t, 3, 28) * 24, sy: wob(t, 4, 28) * 24, r: 0 } }, () => {
      for (const [dx, y, z, h, d] of [[0, 6, 20, 10, 0], [10, 9.8, 29, 10, .1], [14, 4, 14, 8, .2]]) { const arc = Math.sin((u + d) * Math.PI); A(jx + dx, z, h, g => C.jetSide(g, { t, burn: 1.9, trail: 1.4, pilot: { seed: dx, face: { shades: true, mouth: 'grin' } } }), { y: y + (1 - arc) * 2.6, sh: 0, rot: lerp(-.16, .16, u + d) }); }
      gang(t, 'run'); });
    F.streaks(g, t, .5, 1); F.grass(g, t, 1, 1);
  });
  scene(cut9, (g, t) => {
    const k = E.camAt([[cut9, key([0, 1.2, .3], [0, 2.3, 8], 1300, .06)], [tOver, key([0, 1.1, .9], [0, 2.7, 8], 1400, -.05)], [cut10, key([0, 1.1, .5], [0, 5, 14], 1300, .03)]], t), w = range(t, cut9 + .12, cut9 + 1.1);
    world(g, t, k, { light: 'gold', st: { ex: 1, ribbon: 'JETS! JETS! JETS!' }, wind: 1.8, sh: shake(t, [[cut9 + .1, 80, .8], [cut9 + .5, 50, .5], [cut9 + 1, 34, .4]]) }, () => { gang(t, 'run', w);
      for (const [i, x, y, a] of [[0, 0, 5.6, .0], [1, -3.4, 7.2, .25], [2, 3.6, 6.8, .4], [3, 0, 9, .9], [4, 3, 7.5, 1.15]]) { const u = (t - cut9 - a) / .42; if (u > 0 && u < 1) A(x * (1 + u), lerp(1.4, 60, u * u), 6.5, g => { g.save(); g.scale(1, 1); C.jetFront(g, { t, bank: x * .05 + Math.sin(t * 6) * .1, face: { shades: true, mouth: 'grin' } }); g.restore(); }, { y: y + u * 9, sh: 0 }); } });
    F.streaks(g, t, .6 * (1 - range(t, cut10 - .25, cut10)), 1, '#eafff0'); F.grass(g, t, 1, 1); { const u = (t - cut9 - .02) / .5; if (u > 0 && u < 1) { const p = scr(0, 3.2, 14); g.save(); g.globalAlpha = 1 - u; for (const [q, w] of [[1, 46], [.72, 22]]) { C.ell(g, p.x, p.y, 1100 * easeOut(u) * q, 760 * easeOut(u) * q); g.strokeStyle = '#fff'; g.lineWidth = w * (1 - u) + 4; g.stroke(); } g.restore(); } F.flash(g, .5 * Math.exp(-Math.max(0, t - cut9) * 12)); }
  }, (g, t) => T.comic(g, t, cut9 + .06, .7, 'SONIC BOOM!', 485, 520, 96, '#4fe0a0', -.06));

  // 7d/8a — SMUG PILOT -> SHADOW
  const tBut = s('But'), cupT = s('massive') - .06, tMass = tBut + .5, shT = s('problem') - .04, cut11 = s('New', 2) - .16, tG = s('Giants'), cut12 = s("They're") - .06, stp = [tBut + .34, cupT + .1, shT + .1, shT + .58, cut11 + .14, cut11 + .58, cupT + .46];
  scene(cut10, (g, t) => {
    const sh = smooth(range(t, tBut + .1, cupT)), bad = t > tBut + .28, k = E.camAt([[cut10, key([0, 36, 0], [-.9, 37.0, 12], 1450, .07)], [tBut, key([0, 36, 1.2], [-1.0, 37.15, 12], 1650, -.02)], [cupT, key([0, 36, 2.2], [-1.15, 37.3, 12], 1900, -.05)]], t);
    const pl = P(t, [[-1, { hr: [260, -480], tilt: 0, face: { shades: true, mouth: 'smirk' } }], [s('thinking') - .1, { tilt: .1, hr: [200, -640], cr: .1, face: { shades: true, mouth: 'grin' } }, .3], [tBut + .28, { tilt: -.05, hr: [230, -420], face: { eye: 1.4, look: [0, -.4], brow: -.6, mouth: 'flat' } }, .2], [tBut + .5, { tilt: .08, face: { eye: 1.7, look: [.1, -.85], brow: -1, browY: .25, mouth: 'wob', sweat: true } }, .25], [s('problem') + .1, { tilt: -.1, face: { eye: 1.7, look: [-.9, -.5], brow: -1, browY: .25, mouth: 'teeth', sweat: true } }, .18], [s('problem') + .4, { tilt: .1, face: { eye: 1.75, look: [.9, -.7], brow: -1, browY: .3, mouth: 'o', sweat: true } }, .18]]);
    world(g, t, k, { light: E.mixLight('gold', 'dusk', sh), camT: t * 2, tufts: false, st: { ex: .7 }, sh: shake(t, [[stp[0], 44, .42]]), sky: g => { for (let i = 0; i < 7; i++) { const x = ((i * 260 + t * 700) % 1900) - 400; E.cloudShape(g, x, 380 + 230 * i % 1300, .8 + .5 * hash1(i, 2), sh > .5 ? '#c9b4d8' : '#fff3e2', i); } } }, () => {
      A(0, 12, 7.2, g => C.jetSide(g, { t, burn: 1.1, trail: .5, pilot: { seed: 3, armsTop: true, ...pl, tilt: pl.tilt + (bad ? Math.sin(t * 40) * .012 : Math.sin(t * 5) * .05) } }), { y: 36 + Math.sin(t * 2.6) * .16, sh: 0, rot: Math.sin(t * 1.9) * .035 }); });
    if (sh > 0) { g.save(); const gr = g.createLinearGradient(0, 0, 0, H * (.35 + sh)); gr.addColorStop(0, `rgba(14,8,40,${.5 * sh})`); gr.addColorStop(.8, `rgba(14,8,40,${.26 * sh})`); gr.addColorStop(1, 'rgba(14,8,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); } else F.streaks(g, t, .28, 1);
  }, (g, t) => { const p = scr(-1.15, 38.3, 12); T.bubble(g, t, s('probably'), tBut + .02, 'EASY WIN.', 560, p.y - 330, p.x, p.y - 50, 84); T.comic(g, t, stp[0], .42, 'BOOM', 300, 500, 120, '#ff7a4a', -.15); });

  // footsteps, told by three cups of water
  const foot = (t, q = 5) => stp.reduce((a, x) => t > x ? Math.max(a, Math.exp(-(t - x) * q) * Math.min(1, (t - x) / .04)) : a, 0);
  scene(cupT, (g, t) => {
    const k = E.camAt([[cupT, key([0, 1.5, -.3], [0, 1.45, 5], 1500, -.05)], [shT, key([0, 1.48, .5], [0, 1.45, 5], 1700, .04)]], t), v = foot(t);
    world(g, t, k, { light: 'dusk', st: { ex: .15, still: true, ribbon: 'UH... DO YOU FEEL THAT?' }, post: false, tufts: false, sh: shake(t, [[stp[1], 60, .4], [stp[6], 74, .45]]) }, () => {
      A(0, 5.6, 2.1, H_('ref', { t, seed: 3, armsTop: true, hl: [-150, -640], hr: [150, -640], cl: 0, cr: 0, tilt: Math.sin(t * 40) * .03 * v, face: { eye: 1.6, look: [0, .8], brow: -1, mouth: v > .4 ? 'o' : 'wob', sweat: true } }), { sh: .25, y: .42 + v * .16 });
      A(0, 3.2, 1, g => { C.rr(g, -1500, -640, 3000, 120, 20); C.ink(g, '#c9ced9', 12); C.rr(g, -1500, -530, 3000, 900, 0); C.ink(g, '#1546b5', 12); g.font = '800 150px OS'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('SIDELINE', 0, -120); }, { sh: 0 });
      [[-.62, 0], [0, 1], [.62, 2]].forEach(([x, i]) => A(x, 3.1 - i * .001, 1, g => C.cup(g, 0, -600, 1.5, t, v, i), { sh: 0 }));
    });
  }, (g, t) => { T.comic(g, t, stp[1], .36, 'BOOM', 300, 520, 130, '#ff7a4a', -.12); T.comic(g, t, stp[6], .36, 'BOOM', 680, 500, 150, '#ff7a4a', .1); });
  // aerial: the shadow crosses the whole field
  scene(shT, (g, t) => {
    const u = range(t, shT, cut11), k = E.camAt([[shT, key([-3, 17, -8], [0, 1, 20], 1150, -.08)], [cut11, key([2, 14, -5], [0, 1.5, 20], 1250, .05)]], t), y0 = lerp(-26, 9, smooth(u));
    world(g, t, k, { light: E.mixLight('gold', 'dusk', .3 + .5 * u), st: { ex: .25, still: true, ribbon: 'LOOK UP.' }, wind: .3, sh: shake(t, [[stp[2], 70, .45], [stp[3], 80, .4]]), ground: g => { g.save(); g.globalAlpha = .5; const sw = Math.sin(t * 6) * .8, q = [[-2.2, 0], [-2.2, 9], [-7, 5], [-8.6, 7], [-3.6, 15], [-2, 16], [-2.6, 18], [-2.4, 22], [0, 23.4], [2.4, 22], [2.6, 18], [2, 16], [3.6, 15], [8.6, 7], [7, 5], [2.2, 9], [2.2, 0], [.6, 0], [0, 7], [-.6, 0]]; E.poly(g, q.map(a => [a[0] * 1.15 + sw + 1, .02, y0 + a[1] * 1.25]), '#0a1024'); g.restore(); } }, () => {
      for (const [i, n, x, z] of [[0, 'ref', -2.6, 13], [1, 'safari', 2.4, 12], [2, 'pirate', -4.6, 19], [3, 'viking', 4.8, 20], [4, 'steel', .4, 17], [5, 'miner', -.6, 24]]) { const hp = foot(t - i * .015, 7); A(x, z, 2.2, H_(n, { t, seed: i, armsTop: true, pit: -1, hl: i % 2 ? [-214, -272] : [-150, -700], hr: i % 2 ? [214, -272] : [150, -700], cl: 0, cr: 0, face: { eye: 1.5, look: [0, -.9], brow: -1, mouth: 'o' } }), { y: hp * .8, sh: .25 }); }
    });
    for (const x of [stp[2], stp[3]]) for (const X of [-5, 0, 5]) { const p = scr(X, 0, 16); F.dust(g, t, x, p.x, p.y, 95, 5, '#cfe0b8', .4); }
  }, (g, t) => { T.comic(g, t, stp[2], .38, 'BOOM', 640, 560, 160, '#ff7a4a', .1); T.comic(g, t, stp[3], .36, 'BOOM!', 340, 640, 176, '#ff7a4a', -.1); });

  // 8b — GIANTS RISE: ground level, everyone on the field looks up
  scene(cut11, (g, t) => {
    const r1 = smooth(range(t, cut11 - .25, tG)), r2 = smooth(range(t, cut11 + .1, tG + .35)), k = E.camAt([[cut11, key([.5, .55, 9], [0, 5, 24], 1000, -.04)], [cut11 + .4, key([.5, .55, 8.6], [0, 7, 24], 1000, -.03)], [cut12, key([0, .6, 8], [0, 14.5, 32], 1080, .03)]], t);
    const hop = i => stp.reduce((a, x) => { const u = t - x - i * .02; return u > 0 && u < .32 ? Math.max(a, Math.sin(u / .32 * Math.PI) * .42) : a; }, 0);
    world(g, t, k, { light: 'gold', st: { ex: .95, ribbon: 'OH. NO.' }, sh: shake(t, [[stp[4], 60, .5], [stp[5], 60, .5], [tG, 80, .8], [tG + .4, 44, .6]]), behind: g => {
      const G = (x, r, n, sd, ph) => { const stepk = 1 - range(t, tG, tG + .3), p = proj(x + Math.sin(t * 5 + ph) * 1.2 * stepk, lerp(-75, -4, r) + Math.abs(Math.sin(t * 5 + ph)) * 3 * stepk, 92), q = p.s * 78 / 1000, f = P(t, [[-1, { hl: [-250, -480], hr: [250, -480], face: { look: [0, .2], brow: 1, mouth: 'flat' } }], [tG - .1 + sd * .15, { hl: [-240, -560], hr: [240, -560], cl: 1, cr: 1, tilt: sd === 1 ? .06 : -.06, face: { look: [0, .75], brow: 1, mouth: 'grin' } }, .3]]); g.save(); g.translate(p.x, p.y); g.scale(q, q); C.human(g, { ...K[n], t, seed: sd, armsTop: true, cl: .7, cr: .7, ...f, lean: Math.sin(t * 5 + ph) * .05 * stepk }); g.restore(); }; G(23, r2, 'giant2', 2, 1.5); G(-20, r1, 'giant', 1, 0);
    } }, () => { for (const [i, n, x, z] of [[0, 'ref', -1.35, 15.2], [1, 'safari', 1.5, 15.6], [2, 'pilot', .2, 17.5]]) A(x, z, 2.1, H_(n, { t, seed: i * 2, armsTop: true, yaw: 0, pit: -1, air: hop(i) > .02 ? 1 : 0, ...(i === 0 ? { hl: [-140, -880], hr: [140, -880], cl: 0, cr: 0 } : {}), tilt: -.06, face: { eye: 1.45, look: [0, -.95], brow: -1, mouth: i === 1 ? 'shout' : 'o', sweat: true } }), { y: hop(i), sh: .25 });
      for (const [i, x] of [[0, -8], [1, 9]]) A(x + Math.sin(t * 2 + i) * 2, 44, 7, g => C.jetSide(g, { t, burn: 1, trail: .6, pilot: { face: { eye: 1.7, look: [0, -.8], mouth: 'o' } } }), { y: 15 + i * 5 + Math.sin(t * 5 + i), flip: i === 1, sh: 0 }); });
    F.speedLines(g, t, .3 * range(t, tG, tG + .15) * (1 - range(t, tG + .5, cut12)), 540, 600); for (const x of [stp[4], stp[5], tG]) { const p = scr(.5, 0, 14); F.kickGrass(g, t, x, p.x, p.y, 1.1, 18); }
  });

  // 8c — THE OPENING SHOT AGAIN, AND THIS TIME THE GIANT CATCHES IT
  const cut12b = s('literally') + .3, C0 = s('airplanes') + .24, SL = .32, RT = .28, CT = t => slow(t, C0 - SL, C0 + .1, RT), cat = CT(C0), tuck = C0 + .42, cutRef = s('footballs') + .2, cut13 = e('footballs') + .16;
  scene(cut12, (g, t) => { const r = lerp(-.12, 1.0, range(t, cut12, cut12b)); frontShot(g, r); F.flash(g, .55 * range(t, cut12b - .08, cut12b)); });
  scene(cut12b, (g, t0) => {
    const t = CT(t0), k = E.camAt([[cut12b, key([0, .7, 2], [.9, 7.6, 25], 1420, .07)], [C0 - .1, key([0, .7, 2], [2.1, 8.4, 25], 1650, -.03)], [C0 + .1, key([0, .8, 2], [1.2, 8.1, 25], 1600, -.05)], [cutRef, key([0, 1.2, 3], [-.6, 7.6, 25], 1700, .02)]], t0);
    catchShot(g, t, t0, cat, tuck, k, shake(t0, [[C0, 95, .8], [C0 + .5, 34, .3]]));
  }, (g, t) => T.comic(g, t, C0 + .06, .5, 'SNAG!', 660, 500, 150, '#ffd23f', .1));
  // referee makes it official
  scene(cutRef, (g, t) => {
    const u = t - cutRef, k = E.camAt([[cutRef, key([0, 1.0, 1.2], [0, 1.9, 7], 1500, .06)], [cut13, key([0, 1.0, 1.9], [0, 1.95, 7], 1750, -.03)]], t), pp = P(t, [[-1, { hl: [-130, -470], hr: [130, -470], cl: 1, cr: 1, crouch: .4, face: { look: [0, 0], brow: .7, mouth: 'flat' } }], [cutRef + .1, { hl: [-190, -860], hr: [190, -860], cl: 0, cr: 0, crouch: 0, face: { look: [0, 0], brow: .6, mouth: 'shout' } }, .22], [cutRef + .52, { hl: [-215, -270], hr: [330, -600], cr: .1, lean: .1, face: { look: [.5, 0], brow: .9, mouth: 'shout' } }, .2]], .2);
    world(g, t, k, { light: 'gold', st: { ex: 1, ribbon: 'WHAT A CATCH!' }, wind: .7, sh: shake(t, [[cutRef + .1, 22, .3], [cutRef + .52, 16, .2]]) }, () => {
      const wv = t => [230, -900 + Math.sin(t * 13) * 40]; A(-3.2, 27, 13, H_('giant', { t, seed: 1, armsTop: true, L1: 195, L2: 195, hl: [-250, -480 - 260 * Math.abs(Math.sin(t * 6))], hr: [70, -300], cl: 1, cr: 0, crouch: .25 * (1 + Math.sin(t * 12)), face: { look: [.2, 0], brow: .4, mouth: 'grin' }, over: g => heldJet(g, 70, -300, { t, burn: 0, rot: .1, noGlass: true, pilotUp: 60, pilot: { armsTop: true, hr: wv(t), cr: 1, over: g => { const w = wv(t); g.save(); g.translate(...w); g.rotate(Math.sin(t * 13) * .35); C.rr(g, -9, -330, 18, 350, 8); C.ink(g, '#c9a06a', 9); C.pth(g, [[8, -330], [130, -360 + Math.sin(t * 15) * 20, 260, -320], [260, -160], [130, -200 + Math.sin(t * 15) * 20, 8, -160]]); C.ink(g, '#fff'); g.restore(); }, face: { eye: 1.7, look: [.3, .4], brow: -1, mouth: 'wob', sweat: true } } }, 1) }), { sh: .24 });
      A(1.0, 7, 2.05, H_('ref', { t, seed: 3, armsTop: true, ...pp }), { sh: .24, y: .12 * Math.abs(Math.sin(u * 8)) * Math.exp(-u * 2) });
    });
    F.confetti(g, t, cutRef - .2, 70, ['#1546b5', '#e23140', '#fff', '#ffd23f']);
  }, (g, t) => T.score(g, t, cutRef + .04, cut13, 'PASS', 'COMPLETE.', '#6ad04a', 470, 92));

  // 8d/9 — TOUCHDOWN PARTY -> STORM -> STRIKE -> GAME OVER
  const calm = s('forgot') - .1, tT = s("They're", 2) - .08, tall = s('tallest'), tHere = s('Here') - .06, tT2 = tHere - .34, tCh = s('Chargers'), hit = e('Chargers') + .1, ZD = .55, tGO = hit + .62, cut14 = s('finally') - .5, dark = t => smooth(range(t, calm - .1, calm + 1.1));
  scene(cut13, (g, t) => {
    const D = dark(t), scared = t > calm, z = t - hit, zap = z > 0 && z < ZD, sil = zap && z > .1 && z < .4 && Math.floor(z * 11) % 4 !== 3, soot = z >= ZD, fallK = easeIn(range(t, tGO + .1, tGO + .55));
    const k = E.camAt([[cut13, key([.6, 1.4, 12], [0, 7.6, 44], 1850, -.06)], [calm - .1, key([-.5, 1.4, 14], [0, 7.6, 44], 2000, .05)], [calm + .3, key([0, 1.5, 15.5], [0, 8.6, 44], 2100, .02)], [tT, key([0, 1.5, 16], [0, 9, 44], 2150, 0)], [tHere - .3, key([0, 1.5, 15.5], [0, 9, 44], 2100, 0)], [tHere + .45, key([0, 1.8, 14], [0, 19.5, 40], 1700, -.02)], [tCh + .5, key([0, 1.8, 14], [0, 19.4, 40], 2050, .03)], [hit - .2, key([0, 1.8, 13], [0, 12, 44], 1650, 0)], [hit + .6, key([0, 1.8, 14], [0, 9.2, 44], 1900, -.03)], [tGO, key([0, 1.8, 14], [0, 8.4, 44], 1900, 0)], [tGO + .5, key([0, 1.8, 14], [0, 6.0, 44], 1850, 0)], [cut14, key([0, 1.8, 14], [0, 6.0, 44], 1950, .02)]], t);
    world(g, t, k, { light: E.mixLight('gold', 'storm', D * (soot ? 1 - .35 * range(z, ZD, 1.2) : 1)), st: { ex: D > .5 ? (zap ? .9 : .05) : 1, still: D > .5 && !zap, ribbon: D > .5 ? 'HIGH VOLTAGE' : 'TOUCHDOWN!!!' }, fd: { ez: '#1546b5', ezText: 'GIANTS' }, wind: scared ? .8 : .2, sh: shake(t, [[cut13 + .35, 30, .3], [cut13 + .8, 30, .3], [hit, 90, .9], [hit + .5, 50, .6], [tGO + .5, 70, .5]]), sky: g => { if (D > 0) for (let i = 0; i < 9; i++) { const p = proj((i - 4) * 26, 62 + 16 * hash1(i, 1), 150); E.cloudShape(g, p.x + Math.sin(t + i) * 20 + (1 - D) * (i - 4) * 160, p.y - (1 - D) * 1500, 1.5 + hash1(i, 3), i % 2 ? '#3b3f78' : '#4b5190', i); g.globalAlpha = 1; } } }, () => {
      for (const [i, n, x] of [[0, 'giant', -3.6], [1, 'giant2', 3.7]]) {
        const tt = Math.min(t, calm), b = tt * 2.5 + i * .5, hop = Math.abs(Math.sin(b * Math.PI)), td = i === 1 && tt < cut13 + 1.05, sw = Math.sin(b * Math.PI);
        const party = { hl: td ? [-205, -830 - 30 * hop] : [-255 + sw * 40, -480 - sw * 260], hr: td ? [205, -830 - 30 * hop] : [255 + sw * 40, -480 + sw * 260], cl: td ? 0 : 1, cr: td ? 0 : 1, lean: td ? 0 : sw * .12, tilt: -sw * .12, crouch: .5 * (1 - hop), air: hop > .25 ? 1 : 0, face: { look: [i ? -.6 : .6, 0], brow: .3, squint: .1, mouth: 'grin' } };
        const stun = P(t, [[-1, { hl: [-230, -420], hr: [230, -420], pit: 0, face: { look: [0, 0], brow: .2, mouth: 'flat' } }], [calm + .1 + i * .08, { hl: [-222, -300], hr: [222, -300], cl: .4, cr: .4, tilt: -.05, pit: -.5, face: { look: [i ? -.2 : .2, -.5], brow: -.4, mouth: 'flat' } }, .5], [tHere + .2, { pit: -.8, face: { eye: 1.4, look: [i ? -.2 : .2, -.9], brow: -.9, mouth: 'o' } }, .3]]);
        const sk = '#160c2c', silP = { skin: sk, top: sk, top2: sk, pants: sk, sock: sk, shoe: sk, glove: sk, helm: sk, stripe: sk, mask: '#3a2a6a', num: null }, ash = { hat: 'fried', skin: '#5c5468', top: '#3a3550', top2: '#5c5468', pants: '#6a6378', sock: '#4a4360', shoe: '#2a2438', glove: '#6a6378', numCol: '#8a849a', numOut: '#2a2438' };
        const p = { ...K[n], ...(sil ? silP : soot || (zap && z > .1) ? ash : {}), t, seed: i * 3, armsTop: true, L1: 185, L2: 185, ...(zap ? { hl: [-300, -760 + Math.sin(t * 70) * 26], hr: [300, -760 - Math.sin(t * 70) * 26], cl: 0, cr: 0, air: 1, tilt: Math.sin(t * 80) * .06, hat: 'fried', face: { eye: 1.7, look: [0, 0], mouth: 'teeth', brow: -1, browCol: '#fff', dart: 0 } } : soot ? { hl: [-215, -265], hr: [215, -265], cl: .2, cr: .2, crouch: .15, lean: Math.sin(t * 3 + i) * .04 * (1 - fallK), face: { eye: 1.15, look: [0, 0], brow: -.6, mouth: t > tGO ? 'wob' : 'flat', blink: C.pulseAt(t, hit + ZD + .06 + i * .05, .13) } } : scared ? stun : party) };
        const fk = clamp(range(fallK, i * .12, .88 + i * .12)); const bn = i ? Math.abs(Math.sin(range(t, tGO + .55, tGO + .85) * Math.PI)) * 1.1 : 0; A(x + (i ? -1 : 1) * 9.9 * fk, 44 - i * fk * 2.5, 13, g => C.human(g, p), { y: zap ? .5 + Math.abs(Math.sin(t * 60)) * .25 : soot || scared ? fk * (i ? 6.4 : 2.4) + bn : hop * 1.5, sh: .24, rot: (i ? 1 : -1) * fk * 1.5 });
        if (z > 0 && z < 1.6) A(x + (i ? 1 : -1) * z * 3, 43.5, 13, g => { g.save(); g.translate(0, -575); g.rotate(z * 7 * (i ? 1 : -1)); g.translate(0, 230); C.HATS.helmet.front(g, { helm: '#1a4fc9', stripe: '#e23140', mask: '#c9cedd' }); g.restore(); }, { y: 24 * z - 17 * z * z, sh: 0 });
      }
      if (!scared || t < tHere + .1) { const j = scared ? 0 : Math.abs(Math.sin(t * 8)); A(0, 34, 2.6, H_('ref', { t, armsTop: true, hl: scared ? [-215, -270] : [-150, -830], hr: scared ? [215, -270] : [150, -830], cl: 0, cr: 0, air: j > .2 ? 1 : 0, face: scared ? { eye: 1.4, look: [0, -.9], brow: -.9, mouth: 'o' } : { mouth: 'shout', brow: .2 } }), { y: j * .5, sh: .2 }); }
      const dn = easeOut(range(t, tHere - .1, tHere + .5)), ch = P(t, [[-1, { hl: [-120, -400], hr: [120, -400], cl: 1, cr: 1, face: { brow: 1, look: [0, .4], mouth: 'smirk' } }], [tCh + .25, { hl: [-250, -330], hr: [230, -820], cr: 0, cl: 1, face: { brow: 1, look: [0, .5], mouth: 'grin' } }, .3], [hit - .14, { hr: [170, -300], cr: 0, crouch: .4, lean: .1, face: { brow: 1, look: [0, .7], mouth: 'shout' } }, .14]]); if (t > tHere - .1 && t < hit + .2) A(0, 40, 8.4, g => { const gl = g.createRadialGradient(0, -500, 60, 0, -500, 950); gl.addColorStop(0, 'rgba(150,210,255,.85)'); gl.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = gl; g.fillRect(-950, -1450, 1900, 1900); C.human(g, { ...K.charger, t, armsTop: true, ...ch }); E.cloudShape(g, 0, 40, 2.6, '#4b5190', 3); }, { y: lerp(34, 15.2, dn), sh: 0 });
    });
    if (!scared) { F.fireworks(g, t, cut13 + .1); F.grass(g, t, .25, 1); }
    if (t > calm + .15 && t < hit) for (let i = 0; i < 7; i++) { const f = Math.floor(t * 12); if (hash1(i, f) > .3 + .5 * range(t, calm, hit)) continue; const x = -16 + i * 5.3, p = scr(x, 0, 40 + 8 * hash1(i, 3)), q = scr(x + 5.3, 0, 40 + 8 * hash1(i + 1, 3)); F.bolt(g, p.x, p.y, q.x, q.y - 60, f * 3 + i, 9, 0); }
    if (t > tHere && t < hit + .1) { const p = scr(0, 19.5, 40); F.sparks(g, t, p.x, p.y, 330, 7); }
    if (z > -.04 && z < .7) for (const [i, x] of [[0, -3.6], [1, 3.7]]) { if (z < i * .14 || Math.sin(z * 22 + i * .4) < -.6) continue; const p = scr(x, 13.2, 44); F.bolt(g, 540 + (i ? 120 : -120), -60, p.x, p.y, Math.floor(z * 14) + i * 9, 40); }
    if (zap) for (const x of [-3.6, 3.7]) { const p = scr(x, 7, 44); F.sparks(g, t, p.x, p.y, 330, 5, x > 0 ? 40 : 0); } if (soot) for (const x of [-3.6, 3.7]) { const p = scr(x, 12.6 * (1 - fallK * .5), 44); F.smoke(g, t, p.x + (x > 0 ? 1 : -1) * fallK * 90, p.y, 1.1); }
    F.flash(g, z > 0 ? .8 * Math.exp(-z * 14) : 0, '#e8f3ff'); for (const q of [-1, 0, 1]) F.dust(g, t, tGO + .46 + .06 * Math.abs(q), 540 + q * 430, scr(0, 0, 44).y + 150, 170, 6, '#8f94b8', .4);
  }, (g, t) => { T.comic(g, t, cut13 + .1, 1.0, 'TOUCHDOWN!', 485, 470, 94, '#ffd23f', -.05); if (t < calm + .2) F.confetti(g, t, cut13 - .3, 110, ['#1546b5', '#e23140', '#fff', '#ffd23f']); T.comic(g, t, hit + .02, .6, 'ZAP!', 680, 500, 170, '#ffe04a', .12);
  });
  // the tallest targets on the field work it out
  const base = S[S.length - 1];
  scene(tT, (g, t) => {
    const k = E.camAt([[tT, key([0, 11.5, 24], [0, 11.2, 44], 1900, -.05)], [tall + .2, key([0, 11.3, 25.5], [0, 10.2, 44], 2000, .03)], [tall + .5, key([0, 11.2, 25.3], [0, 10.1, 44], 2000, .02)], [tall + .95, key([0, 5.2, 24.5], [0, 4.2, 44], 1750, -.02)], [tT2, key([0, 5.2, 25.5], [0, 4.2, 44], 1850, .01)]], t), q = smooth(range(t, tall + .5, tall + .85));
    world(g, t, k, { light: E.mixLight('gold', 'storm', dark(t)), tufts: false, post: false, st: { ex: .1, still: true, ribbon: 'HIGH VOLTAGE' }, sh: shake(t, [[tT + .1, 24, .4], [tall + .05, 30, .4], [tall + .85, 40, .4]]), sky: g => { for (let i = 0; i < 9; i++) { const p = proj((i - 4) * 26, 58 + 16 * hash1(i, 1), 150); E.cloudShape(g, p.x + Math.sin(t + i) * 24, p.y, 1.6 + hash1(i, 3), i % 2 ? '#3b3f78' : '#4b5190', i); } } }, () => {
      for (const [i, n, x] of [[0, 'giant', -3.6], [1, 'giant2', 3.7]]) { const d = i ? -1 : 1, p = P(t, [[-1, { hl: [-222, -300], hr: [222, -300], cl: .4, cr: .4, pit: -.6, face: { eye: 1.25, look: [d * .2, -.9], brow: -.7, mouth: 'flat' } }], [tT + .3 + i * .12, { pit: 0, tilt: d * .05, face: { eye: 1.3, look: [d * .95, 0], brow: -.8, mouth: 'flat' } }, .22], [tall + .02, { face: { eye: 1.6, look: [0, .1], brow: -1, browY: .3, mouth: 'wob', sweat: true } }, .2], [tall + .5 + i * .06, { hl: [-125, -850], hr: [125, -850], cl: 0, cr: 0, crouch: 2.6, tilt: d * .08, face: { eye: 1.4, look: [d * .5, -.8], brow: -1, mouth: 'teeth', sweat: true } }, .3]], .25); A(x, 44, 13, H_(n, { t, seed: i * 3, armsTop: true, L1: 185, L2: 185, ...p }), { sh: .24, y: -2.6 * q + Math.sin(t * 34 + i) * .05 * q }); }
    });
    for (let i = 0; i < 6; i++) { const f = Math.floor(t * 11); if (hash1(i, f) > .55) continue; const p = proj(-16 + i * 6, 34 + 6 * hash1(i, 3), 90); F.bolt(g, p.x, p.y, p.x + 170, p.y + 120, f * 3 + i, 9, 0); }
    F.flash(g, .35 * Math.exp(-Math.max(0, t - tall - .02) * 9) * (t > tall ? 1 : 0), '#dfe8ff');
  }, (g, t) => T.bubble(g, t, tall + .72, tT2, 'GET SMALLER!', 440, 560, 330, 800, 78));
  scene(tT2, base.draw, base.over);

  // 10/11 — CHARGERS WIN SOMETHING -> SAINTS
  const fin = s('finally'), tSome = s('something'), lol = e('something') + .04, tWait = s('wait'), tDid = s('Did'), tSt = s('Saints'), tDiv = s('divine'), cut15 = s('Be') - .1;
  scene(cut14, (g, t) => {
    const go = smooth(range(t, tWait, tWait + .7)), fade = t > tWait - .06, sy = lerp(8.6, .25, easeOut(range(t, tDid + .15, tDiv - .05))), two = smooth(range(t, tSt + .05, tDiv - .1)), cx = lerp(0, -1.0, two), beat = t * 1.75;
    const k = E.camAt([[cut14, key([.4, .9, 0], [0, 1.9, 6.5], 1500, -.06)], [fin, key([0, 1.2, .5], [0, 1.95, 6.5], 1650, .02)], [lol, key([0, 1.3, 1.2], [0, 2.05, 6.5], 1800, .03)], [tWait - .1, key([0, 1.3, 1.4], [0, 2.05, 6.5], 1850, .03)], [tWait + .15, key([0, 1.4, 2.4], [0, 1.65, 6.5], 2300, 0)], [tDid, key([0, 1.4, 2.3], [0, 1.45, 6.5], 2200, 0)], [tDid + .5, key([-.3, 1.0, .2], [.35, 3.4, 9], 1250, .04)], [tSt + .3, key([-.1, 1.1, .2], [.2, 2.7, 8], 1350, .01)], [tDiv, key([0, 1.3, .6], [0, 1.75, 6.6], 1520, 0)], [cut15, key([0, 1.35, 1.1], [0, 1.75, 6.6], 1640, -.02)]], t);
    // the trophy leaves the Charger's hand and drifts to the Saint; the Charger grabs after it
    const fly = smooth(range(t, tDiv + .1, tDiv + .95)), tug = t > tDiv + .1;
    world(g, t, k, { light: E.mixLight('day', 'heaven', go), part: smooth(range(t, tWait + .3, tDid + .7)) * 1.2, st: { ex: fade ? .1 : t > lol ? .5 : 1, still: fade, pal: [mixP(15), mixP(15), go > .5 ? mixP(26) : mixP(15)], ribbon: fade ? 'UHHH...' : 'CHARGERS WIN?!' }, sky: g => { if (go > 0) { const p = proj(1.5, 60, 120); F.rays(g, t, p.x, -500, go); } } }, () => {
      const pp = P(t, [[-1, { tr: [-240, -380], hr: [230, -330], crouch: .7, face: { look: [-.5, -.2], brow: -.3, mouth: 'smile' } }], [cut14 + .06, { tr: [-285, -800], hr: [250, -760], cr: 1, crouch: 0, face: { look: [0, -.1], brow: -.35, browY: .3, mouth: 'grin' } }, .3], [fin + .12, { tr: [-265, -700], hr: [240, -560], face: { look: [-.5, -.3], brow: -.3, browY: .3, mouth: 'grin' } }, .25], [tSome, { tr: [-285, -810], hr: [250, -800], face: { look: [0, 0], brow: -.35, browY: .3, squint: .12, mouth: 'grin' } }, .22], [tWait, { hr: [235, -600], face: { look: [0, 0], brow: 0, mouth: 'smile' } }, .15], [tWait + .5, { tr: [-255, -420], hr: [215, -280], cr: .4, tilt: .04, face: { eye: 1.1, look: [.2, -.4], brow: -.2, mouth: 'flat' } }, .4], [tDid + .1, { pit: -.7, face: { eye: 1.3, look: [.4, -.9], brow: -.8, mouth: 'frown' } }, .3], [tSt + .2, { tilt: .08, face: { eye: 1.45, look: [.9, -.25], brow: -.95, mouth: 'wob', sweat: true } }, .3], [tDiv + .1, { tr: [-255, -420], hr: [270, -470], lean: .06, cr: 0, face: { eye: 1.6, look: [.6, -.5], brow: -1, mouth: 'o', sweat: true } }, .2], [tDiv + .45, { hr: [345, -520], lean: .15, crouch: .2, face: { eye: 1.6, look: [.95, -.2], brow: -1, mouth: 'shout', sweat: true } }, .25]], .25);
      const hop = fade ? 0 : Math.abs(Math.sin(beat * Math.PI)), T0 = [cx + pp.tr[0] * .00205, -(pp.tr[1] - 105) * .00205], T1 = [.26, 1.62], tx = lerp(T0[0], T1[0], smooth(range(fly, .22, 1))), ty = lerp(T0[1], T1[1], fly) + Math.sin(Math.pow(fly, .55) * Math.PI) * 1.35;
      A(cx, 6.5, 2.05, H_('charger', { t, seed: 2, armsTop: true, ...pp, hl: tug ? [lerp(-255, 60, fly), lerp(-420, -400, fly)] : [pp.tr[0], pp.tr[1]], cl: tug ? 0 : .9, crouch: (pp.crouch || 0) + (fade ? 0 : .35 * (1 - hop)), air: hop > .3 ? 1 : 0, squash: fade ? 0 : (1 - hop) * .12, tilt: (pp.tilt || 0) + (fade ? 0 : Math.sin(beat * Math.PI) * .07), over: tug ? undefined : g => C.trophy(g, pp.tr[0], pp.tr[1] - 105, .92, -.1 + Math.sin(beat * Math.PI) * (fade ? .02 : .1)) }), { y: hop * .3, sh: .25 });
      if (t > tDid) A(lerp(.9, 1.0, two), 6.7, 2.05, g => { const gl = g.createRadialGradient(0, -520, 50, 0, -520, 900); gl.addColorStop(0, 'rgba(255,232,150,.75)'); gl.addColorStop(1, 'rgba(255,232,150,0)'); g.fillStyle = gl; g.fillRect(-900, -1420, 1800, 1800); const q = P(t, [[-1, { hl: [-300, -420], hr: [300, -420], face: { look: [0, .4], brow: -.2, browY: .1, squint: .2, mouth: 'smile' } }], [tDiv - .1, { hl: [-320, -500], hr: [300, -400], face: { look: [-.7, .05], brow: -.1, squint: .2, mouth: 'smile' } }, .35], [tDiv + .7, { hl: [-335, -560], hr: [290, -330], face: { look: [-.85, 0], brow: .3, squint: .25, mouth: 'smirk' } }, .3]]); C.human(g, { ...K.saint, t, seed: 5, wings: C.wingsFn(t), armsTop: true, cl: .1, cr: .1, ...q }); }, { y: sy + Math.sin(t * 3) * .07, sh: .25 });
      if (tug) A(tx, 6.4, 2.05, g => { const gl = g.createRadialGradient(0, 0, 20, 0, 0, 330); gl.addColorStop(0, 'rgba(255,240,170,.9)'); gl.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = gl; g.fillRect(-340, -340, 680, 680); C.trophy(g, 0, 0, .92, Math.sin(t * 5) * .16); }, { y: ty, sh: 0 });
    });
    F.motes(g, t, '255,236,170', 40, .8 * go);
  }, (g, t) => { g.save(); g.globalAlpha = 1 - range(t, tWait + .1, tDid + .1); if (g.globalAlpha > 0) F.confetti(g, Math.min(t, tWait + .02) + Math.max(0, t - tWait) * .25, cut14 + .1, 150); g.restore(); const p = scr(0, 1.75, 6.5); T.bubble(g, t, tSome - .05, tWait - .02, 'FINALLY!', 632, p.y - 470, p.x + 150, p.y - 150, 89); const q = scr(-1, 1.95, 6.5); T.bubble(g, t, tDiv + .32, cut15, 'OH NO.', 360, q.y - 260, q.x + 30, q.y - 20, 92); });

  // 12 — WHO'S ACTUALLY WINNING -> flies straight back into frame one
  const pick = cut15 + .12, FR = DUR - .62;
  const finaleText = (g, t) => { T.pill(g, t, cut15 + .04, DUR - .3, 'WHO ACTUALLY WINS?', 262, 92, '#dc2430', '#fff', -.01); T.vote(g, t, pick, DUR - .3, [['NEW YORK', 'JETS', '#17734b', '#ffffff'], ['NEW YORK', 'GIANTS', '#1a4fc9', '#e23140'], ['LOS ANGELES', 'CHARGERS', '#1f86d0', '#ffd23f'], ['NEW ORLEANS', 'SAINTS', '#241f2b', '#d9b25f']]); };
  scene(cut15, (g, t) => {
    const r = t - DUR, a0 = key([0, 1.75, -4], [0, 2.7, 24], 1480, -.02), k = E.camAt([[cut15, key([0, 2.0, -7], [0, 3.2, 24], 1400, -.05)], [cut15 + .5, a0], [FR, key([.2, 1.7, -2.6], [.3, 3.6, 24], 1600, .03)]], t);
    world(g, t, k, { ...HOOK_ENV, camT: r, crowdT: r, st: { ...HOOK_ENV.st, ex: lerp(.7, .3, range(t, DUR - .6, DUR)) }, wind: .2 }, () => {
      const lap = range(t, cut15, FR - .7); // jet screams past behind the giant, loops round, comes back as the opening jet
      if (lap < 1) A(lerp(-13, 15, lap), 31, 6, g => C.jetSide(g, { t, burn: 1.9, trail: 1, pilot: { face: { brow: .9, look: [-.7, 0], mouth: 'teeth' } } }), { y: 9.5 + Math.sin(lap * 5) * 1.6, sh: .2, rot: -Math.cos(lap * 5) * .14, flip: true });
      hookCast(Math.min(r + 1.02, .44), r);
      const off = 0, z = Math.sin(t * 7), cz = 5;
      const co = P(t, [[-1, { hl: [-230, -430], hr: [230, -430], cl: 1, cr: 1, crouch: .4, face: { look: [.7, 0], brow: .9, mouth: 'teeth' } }], [cut15 + .55, { hl: [-250, -760], hr: [250, -760], cl: 0, cr: 0, crouch: 0, face: { look: [0, 0], brow: 1, mouth: 'shout' } }, .25], [cut15 + 1.25, { hl: [-230, -430], hr: [260, -560], cl: 1, cr: 0, crouch: .3, face: { look: [.8, -.2], brow: 1, mouth: 'grin' } }, .25]]);
      A(-1.35 - off, cz, 2.05, g => { C.human(g, { ...K.charger, t, seed: 2, armsTop: true, ...co, lean: z * .03 }); for (const h of [co.hl, co.hr]) F.sparks(g, t + h[0], h[0], h[1], 120, 4, h[0] > 0 ? 30 : 0); }, { sh: .25 });
      A(1.45 + off, cz, 2.05, g => { const a = .55 + .25 * Math.sin(t * 6), gl = g.createRadialGradient(0, -520, 50, 0, -520, 800); gl.addColorStop(0, `rgba(255,232,150,${a})`); gl.addColorStop(1, 'rgba(255,232,150,0)'); g.fillStyle = gl; g.fillRect(-800, -1320, 1600, 1600); const q = P(t, [[-1, { hl: [-120, -430], hr: [120, -430], face: { look: [-.7, 0], brow: .2, squint: .15, mouth: 'smirk' } }], [cut15 + .8, { hl: [-280, -640], hr: [280, -640], face: { look: [0, -.2], brow: .1, mouth: 'smile' } }, .35], [cut15 + 1.5, { hl: [-250, -480], hr: [250, -480], face: { look: [-.8, -.1], brow: .4, squint: .2, mouth: 'smirk' } }, .3]]); C.human(g, { ...K.saint, t, seed: 5, wings: C.wingsFn(t * 1.4), armsTop: true, cl: .1, cr: .1, ...q }); }, { y: .2 + Math.sin(t * 4) * .12, sh: .25 });
    });
    F.flash(g, .5 * range(t, FR - .07, FR));
  }, finaleText);
  // the pilot again, straight at the lens: this move continues in the first frame
  scene(FR, (g, t) => frontShot(g, t - DUR), finaleText);

  // ---------- eliminations: every number change has a cause on screen ----------
  const o4 = clear4 + .1; S.counter = [[0, 32], [faint + .22, 31, .1], [o4, 29, .001], [o5, 28, .1], ...T.LEFT.map((n, k) => [T.batchT(k, bd), n, .001])];
  S.cVis = t => smooth(range(t, cutA + .1, cutA + .3)) * (1 - range(t, bn - .02, bn + .08)) * (t > cut1c && t < cutA ? 0 : 1);
  S.hud = (g, t) => { T.outCard(g, t, faint + .22, [['DOLPHINS', '#19b5b5']]); T.outCard(g, t, o4, [['LIONS', '#3f8fd6'], ['BEARS', '#1e2c4f']]);
    T.finalFour(g, t, bn + .3, cut15 - .1, [['JETS', '#17734b', s('Jets'), [C0 + .1, cut15, 'CAUGHT!']], ['GIANTS', '#1a4fc9', tG, [hit, cut15, 'ZAPPED!']], ['CHARGERS', '#1f86d0', tCh], ['SAINTS', '#241f2b', tSt]]); };
  S.subY = t => t > cut15 ? -402 : 1385;      // negative: one line, at that height
  S.forEach((x, i) => { if (i && !(x.t0 > S[i - 1].t0 + .35)) throw new Error('scene order ' + i + ' ' + S[i - 1].t0 + ' ' + x.t0); });
  S.cues = { cut1b, FZ, cut1c, cutA, sq, cut2, land, run3, bot, still, grass, faint, cut3, tL, tB, r1, r2, circ, bang, crowd, tDoc, quit, clear4, o4, cut4, hatT, shd, cu, dive, sw1, steal, ser, flee, cutF, o5, cut5, crash, tP, pin, can, chit, ram, cutR, up1, thr, bd, bOut, bn, cut6, look1, hush, shadow, cut7, cut8, cut9, cut10, tBut, cupT, shT, cut11, tG, stp, cut12, cut12b, C0, tuck, cutRef, cut13, calm, tT, tall, tT2, tHere, tCh, hit, soot: hit + ZD, tGO, fallGO: tGO + .5, cut14, fin, tSome, lol, tWait, tDid, tSt, tDiv, cut15, pick, FR, DUR };
  S.cues.batch = T.LEFT.map((_, k) => T.batchT(k, bd)); S.cuts = S.map(x => x.t0);
  return S;
}
