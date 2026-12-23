// The twelve scenes. Everything is a pure function of time, cued to the narration's word timestamps.
import { W, H, clamp, lerp, smooth, smoother, easeOut, easeIn, backOut, range, shake, hash1, TAU, wob } from './core.js';
import * as E from './engine.js';
import * as C from './cast.js';
import * as F from './fx.js';
import * as T from './text.js';
const { actor: A, proj } = E, K = C.CAST;
export const DUR = 70;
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
  cast(); E.flush(g); g.restore(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.restore(); if (o.top) { g.save(); E.begin(g); o.top(g); g.restore(); }
}
const H_ = (n, p) => g => C.human(g, { ...K[n], ...p });
const key = (p, a, f = 1500, roll = 0) => ({ p, a, f, roll });
const step = (t, ...ks) => { let v = ks[0][1]; for (const [a, b] of ks) if (t >= a) v = b; return v; };
const v3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));

// ---------- hook (shared by the opening and the loop-out) ----------
const HOOK_CAM = key([0, 2.2, 0], [0, 8.1, 24], 2250, .03), CATCH = .85;
const jetHook = u => v3([5.1, 7.2, 16], [3.95, 8.65, 24.3], u);
function hookCast(t, real) {        // t = time relative to frame 0 (negative = before the loop point)
  const c = t - CATCH, hit = c > 0 ? Math.exp(-c * 6) * Math.cos(c * 26) : 0, rec = c > 0 ? easeOut(c / .3) * .35 : 0;
  const j = jetHook(Math.min(1, t / CATCH)), reach = smooth(range(t, -.25, CATCH - .1));
  const gx = -2.85 - rec, hand = c > 0 ? [(j[0] - 2.35 - rec - gx) / .013, -640 + hit * 14] : v3([260, -330], [330, -650], reach);
  A(j[0] - rec, j[2], 5, g => C.jetSide(g, { t: real, burn: c > 0 ? .25 + .5 * Math.abs(Math.sin(real * 30)) * Math.exp(-c * 2) : 1.1, crumple: Math.max(0, hit), pilot: { face: c > 0 ? { eye: 1.75, look: [-.7, -.1 + .1 * Math.sin(real * 30)], mouth: 'o', brow: -.8, browY: .3, sweat: c > .3 } : { shades: false, brow: .7, look: [-.5, 0], mouth: 'smirk' }, tilt: hit * .12 } }), { y: j[1] + (c > 0 ? Math.sin(c * 5) * .08 : 0), rot: c > 0 ? hit * .05 : -.05, sh: .3 });
  A(gx, 24, 13, H_('giant', { t: real, seed: 1, armsTop: true, L1: 165, L2: 170, hr: hand, hl: c > 0 ? [-235, -330 + Math.sin(real * 3) * 10] : [-250, -300], lean: c > 0 ? -.05 * Math.exp(-c * 3) : .03, tilt: c > 0 ? .07 : .03, squash: c > 0 ? Math.max(0, hit) * .12 : 0, face: c > .12 ? { look: [.85, 0], brow: .3, browY: .2, mouth: c > .5 ? 'grin' : 'smirk' } : { look: [.8, -.1], brow: .9, mouth: 'flat' } }), { sh: .24 });
}
const HOOK_ENV = { light: 'gold', st: { ribbon: 'WHAT IF TEAM NAMES WERE REAL?' } };

export function build(tl) {
  const nrm = w => w.replace(/[^A-Za-z']/g, '').toLowerCase();
  const find = (w, n) => { let c = 0; for (const x of tl.words) if (nrm(x.w) === w.toLowerCase() && ++c === n) return x; throw new Error('word ' + w + n); };
  s = (w, n = 1) => find(w, n).s; e = (w, n = 1) => find(w, n).e;
  const S = []; const scene = (t0, draw, over) => S.push({ t0, draw, over });

  // 1 — HOOK
  const fr0 = 2.12, fr1 = 2.34, cut1 = 3.3, rt = t => t < fr0 ? t : t < fr1 ? fr0 : t - (fr1 - fr0);
  scene(0, (g, t0) => {
    const t = rt(t0), k = E.camAt([[0, HOOK_CAM], [1.15, HOOK_CAM], [1.62, key([.5, 3.2, 3], [2.55, 9.55, 24.3], 5200, -.05)], [3.2, key([.5, 3.2, 3], [2.6, 9.7, 24.3], 6400, -.07)]], t);
    world(g, t, k, { ...HOOK_ENV, st: { ...HOOK_ENV.st, ex: t > CATCH ? .95 : .3 }, sh: shake(t, [[CATCH, 46, .6]], 1) }, () => hookCast(t, t));
    if (t < CATCH) F.speedLines(g, t, .3 * range(t, 0, .2), 420, 860);
    const c = t - CATCH; if (c > 0 && c < .22) { const p = scr(1.4, 8.7, 24); F.burst(g, p.x, p.y, 250 * backOut(clamp(c / .1), 2), t); }
    F.flash(g, .75 * Math.exp(-Math.max(0, c) * 16) * (c > 0 ? 1 : 0)); if (t0 >= fr0 && t0 < fr1) { F.flash(g, .35 * (1 - range(t0, fr0, fr0 + .12))); }
  }, (g, t) => {
    if (t >= fr0 && t < fr1 + .08) { g.strokeStyle = '#fff'; g.lineWidth = 34; g.strokeRect(17, 17, W - 34, H - 34); }
    T.comic(g, t, CATCH, .5, 'GOTCHA!', 800, 610, 106, '#ffd23f'); T.pill(g, t, -1, 2.95, 'IF NFL TEAMS', 262, 84, '#fff', '#0d0f16', -.012); T.pill(g, t, -1, 2.95, 'BECAME REAL...', 400, 98, '#dc2430', '#fff', .012, 1);
  });

  // 2 — ARENA + 32 FLAGS
  const t2 = cut1, cut2 = s('First') - .1;
  scene(t2, (g, t) => {
    const u = t - t2, k = E.camAt([[t2, key([0, 24, -30], [0, 0, 20], 1050, -.09)], [cut2 + .2, key([0, 12, -17], [0, 1.5, 21], 1150, .04, )]], t, easeOut), sand = easeOut(range(u, .35, .95));
    world(g, t, k, { light: 'dusk', st: { ex: .75, ribbon: 'BATTLE ROYALE' }, sh: shake(t, [[t2 + .4, 26, .5]]), ground: g => {
      if (sand > 0) { const R = sand * 14, c = (r, n = 40) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, 0, 20 + Math.sin(i / n * TAU) * r]); E.poly(g, c(R), '#8a5a35', E.INK, 7); E.poly(g, c(R * .95), '#dcb26c'); E.poly(g, c(R * .62), '#c99a55'); E.poly(g, c(R * .57), '#dcb26c'); if (sand > .5) E.planeText(g, 'FIGHT!', [0, 0, 20], [1, 0, 0], [0, 0, -1], 5.4 * sand, '#b3282d'); }
    } }, () => {
      for (let i = 0; i < 32; i++) { const a = i / 32 * TAU + .05, q = backOut(range(u, -.12 + i * .03, .14 + i * .03), 2.2); if (q > 0) A(Math.cos(a) * 16.5, 20 + Math.sin(a) * 17, 4.6 * q, g => C.flag(g, ...TEAMS[i], t, i), { sh: .12 }); }
      for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { const q = backOut(range(u, .5 + i * .07, .8 + i * .07), 1.6); if (q > 0) A(d * 21.5, 4 + i * 9, 5 * q, g => { C.rr(g, -90, -800, 180, 800, 14); C.ink(g, '#8a8fb0', 16); C.rr(g, -130, -860, 260, 90, 14); C.ink(g, '#b9bfd8', 16); F.flame(g, 0, -860, 3, t + i); }, { sh: .15 }); }
    });
  }, () => {});

  // 3 — DOLPHIN
  const land = s('Dolphins') + .02, cut3 = s('Detroit') - .12, grass = s('grass'), run3 = s("We're") + .05;
  scene(cut2, (g, t) => {
    const l = t - land, fall = clamp(range(t, cut2 - .15, land)), q = clamp(range(t, run3 + .2, grass + .1)), hop = Math.abs(Math.sin(q * Math.PI * 2)) * .55;
    const k = E.camAt([[cut2, key([0, 1.5, 1.8], [0, 2.6, 8], 1750, .05)], [land, key([0, 1.5, 1.9], [0, 1.75, 8], 2050, .02)], [run3 - .1, key([.1, 1.6, 2.7], [0, 1.75, 8], 2150, -.03)], [run3 + .3, key([1.5, 3.3, 1.6], [-1.2, 1.1, 14], 1500, .02)], [cut3, key([1.3, 3.1, 2.4], [-1.2, 1.1, 14], 1560, -.02)]], t);
    const flop = easeIn(range(t, grass, grass + .28)), x = lerp(0, -.75, q), z = lerp(8, 10.4, q);
    world(g, t, k, { light: 'day', st: { ex: l > 0 && l < .8 ? .9 : .3, pal: [mixP(1), mixP(1, 0), mixP(1)], ribbon: 'MIAMI: NO WATER DETECTED' }, sh: shake(t, [[land, 50, .5], [grass + .28, 26, .4]]) }, () => {
      A(x, z, 2.35, g => C.dolphin(g, { t, squash: l > 0 ? Math.exp(-l * 7) * Math.cos(l * 24) : -.25, flap: l < 0 ? 1 : q > 0 && q < 1 ? .8 : 0, lean: l < 0 ? Math.sin(t * 16) * .25 : -flop * 1.45 + Math.sin(q * 25) * .1 * (q < 1 && q > 0), face: { eye: l < 0 || l > .9 ? 1.45 : 1.15, look: l < .25 ? [0, .6] : q > 0 ? [-.4, 0] : [Math.sin((t - land) * 5.2) * .95, .1], brow: -.9, browY: .15, open: l < 0 ? 1 : l > .95 && l < 2.3 ? .4 + .5 * Math.abs(Math.sin(t * 13)) : .2, sweat: l > .7 } }), { y: (1 - fall * fall) * 9 + hop, sh: .2 + .14 * fall });
      A(-3.6, 25, 5.4, g => { C.ell(g, 0, -60, 330, 95); C.ink(g, '#ff5d6c', 16); C.ell(g, 0, -92, 292, 68); C.ink(g, '#57c8f2', 10); g.fillStyle = 'rgba(255,255,255,.7)'; C.ell(g, -90 + Math.sin(t * 3) * 20, -100, 70, 9); g.fill(); const b = Math.sin(t * 4) * 8; C.ell(g, 80, -140 + b, 62, 40); C.ink(g, '#ffd23f', 10); C.circ(g, 112, -190 + b, 32); C.ink(g, '#ffd23f', 10); C.circ(g, 122, -194 + b, 6); g.fillStyle = '#111'; g.fill(); }, { sh: .33 });
    });
    if (l > 0) { const p = scr(x, 0, z); F.dust(g, t, land, p.x, p.y, 170, 11, '#bfe6a8'); F.dust(g, t, grass + .28, p.x - 80, p.y, 120, 9, '#bfe6a8'); }
  }, (g, t) => { const p = scr(0, 2.0, 8); T.bubble(g, t, land + .95, run3 + .1, "WHERE'S THE\nWATER?!", 640, p.y - 250, p.x + 40, p.y - 20, 78); T.stamp(g, t, grass + .3, cut3 + .1, 'ELIMINATED', 560, 780, 104);
    if (t > run3 + .35 && t < grass + .25) { const q = scr(-3.6, 1.6, 25), b = Math.sin(t * 9) * 12; g.save(); g.translate(q.x, q.y - 40 + b); C.pth(g, [[-24, -110], [24, -110], [24, -48], [58, -48], [0, 14], [-58, -48], [-24, -48]]); C.ink(g, '#ffd23f', 11); g.restore(); } });

  // 4 — LIONS v BEARS
  const tL = s('Detroit'), tB = s('Chicago'), roar = e('bears') - .5, tAnd = s('suddenly') - .15, tDoc = s('wildlife') - .1, quit = s('documentary') + .05, cut4 = s('Dallas') - .12;
  const beasts = [['lion', -1.75, 8.4, .0], ['lion', -2.7, 11, .14], ['lion', -1.35, 13.4, .3], ['bear', 1.75, 8.4, 0], ['bear', 2.75, 11, .16], ['bear', 1.35, 13.4, .3]];
  scene(cut3, (g, t) => {
    const k = E.camAt([[cut3, key([1.2, 1.0, .5], [-3.4, 1.7, 9], 1500, -.06)], [tL + 1.1, key([.7, 1.1, 1.2], [-1.7, 1.75, 9], 1650, -.03)], [tB - .1, key([.4, 1.2, 1.9], [-1.5, 1.75, 9], 1750, -.01)], [tB + .45, key([-.8, 1.1, 1.0], [2.0, 1.7, 9], 1650, .05)], [roar - .25, key([-.6, 1.1, 1.3], [1.8, 1.7, 9], 1700, .03)], [roar + .1, key([0, 1.35, -.6], [0, 1.95, 9], 1420, 0)], [tAnd + .6, key([0, 1.4, -.2], [0, 1.95, 9], 1500, .02)], [cut4, key([0, 1.4, .9], [0, 1.8, 9], 1620, -.02)]], t);
    const r = clamp(range(t, roar, roar + .12)) * (1 - range(t, tAnd, tAnd + .2)), refK = smooth(range(t, tAnd + .1, quit - .1)), fight = t > tDoc + .25;
    world(g, t, k, { light: 'day', st: { ex: .55, pal: [mixP(21), mixP(20, 21), mixP(20)], ribbon: 'NFC NORTH' }, sh: shake(t, [[roar, 60, 1.1], [roar + .35, 40, .8], [tDoc + .28, 20, .5]]) }, () => {
      for (const [kd, x, z, d] of beasts) { const sd = Math.sign(x), st = (sd < 0 ? tL : tB) - .35 + d, u = easeOut(range(t, st, st + 1.05)), m = u < 1, ch = easeIn(range(t, tDoc - .1 + d * .5, tDoc + .3 + d * .5)); if (ch >= 1) continue;
        A(lerp(lerp(sd * 9, x, u), 0, ch), lerp(z, 11.5, ch), kd === 'lion' ? 2.45 : 2.55, g => C.beast(g, { kind: kd, t, seed: x * 3 + z, run: m || ch > 0 ? t * 2.6 + d : undefined, roar: r, look: r ? [.4, 0] : [.75, 0], mouth: 'smile' }), { flip: sd > 0, sh: .34, y: ch > 0 ? Math.sin(ch * Math.PI) * .8 : 0 }); }
      if (fight) A(0, 11.5, 3.4, g => { const f = Math.floor(t * 14); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; C.circ(g, Math.cos(a) * 330 + (hash1(i, f) - .5) * 60, -420 + Math.sin(a) * 270 + (hash1(i, f + 1) - .5) * 60, 135); C.ink(g, '#e9e4f2', 16); } C.ell(g, 0, -420, 360, 300); g.fillStyle = '#e9e4f2'; g.fill();
        const bits = ['#3f8fd6', '#1e2c4f']; for (let i = 0; i < 5; i++) { const a = hash1(i, f) * TAU; g.save(); g.translate(Math.cos(a) * 330, -420 + Math.sin(a) * 270); g.rotate(a + Math.PI / 2); C.rr(g, -36, -150, 72, 170, 36); C.ink(g, bits[i % 2]); g.restore(); } F.burst(g, (hash1(1, f) - .5) * 380, -420 + (hash1(2, f) - .5) * 260, 100, t, '#ffd23f', 9); F.burst(g, (hash1(3, f) - .5) * 380, -420 + (hash1(4, f) - .5) * 260, 74, t, '#ff5d6c', 8); }, { sh: .42 });
      const rz = lerp(11.8, 6.2, refK); if (t > roar - .6) A(.0 + Math.sin(refK * 9) * .12, rz, 1.95, H_('ref', { t, walk: refK > 0 && refK < 1 ? t * 2.2 : undefined, armsTop: t > quit, hl: t > quit ? [-120, -470] : [-240, -470 + Math.sin(t * 24) * 14], hr: t > quit ? [280, -640] : [240, -470 - Math.sin(t * 24) * 14], tilt: Math.sin(t * 20) * .02, face: t > quit ? { squint: .42, look: [0, 0], brow: -.1, mouth: 'flat' } : { eye: 1.5, look: [Math.sin(t * 8), 0], brow: -1, mouth: 'wob', sweat: true } }), { sh: .24 });
      if (t > tDoc) { const q = backOut(range(t, tDoc, tDoc + .3), 1.8); A(-1.0, 5, 1.95, g => { g.save(); g.translate(0, (1 - q) * 900 + 210); C.human(g, { ...K.safari, t, armsTop: true, hl: [-75, -735], hr: [75, -735], face: { mouth: 'o' }, over: g => { for (const d of [-1, 1]) { C.rr(g, d * 72 - 56, -850, 112, 130, 30); C.ink(g, '#2b2f45'); C.circ(g, d * 72, -782, 38); C.ink(g, '#9fd8ff', 9); } } }); g.restore(); for (let i = 0; i < 7; i++) { C.circ(g, -270 + i * 90, -60 - 50 * hash1(i, 2) + Math.sin(t * 3 + i) * 6, 105); C.ink(g, i % 2 ? '#2f8f3a' : '#3aa548'); } }, { sh: .3 }); }
    });
    if (t > roar && t < tAnd) F.speedLines(g, t, .35 * r, 540, 860, '#fff', 40, 520);
  }, (g, t) => {
    T.comic(g, t, roar + .02, .75, 'ROAAAR!', 540, 560, 170, '#ffd23f');
    if (t > tDoc) { const q = easeOut(range(t, tDoc, tDoc + .25)); g.save(); g.globalAlpha = q; g.strokeStyle = '#fff'; g.lineWidth = 9; for (const [x, y, a, b] of [[60, 330, 1, 1], [1020, 330, -1, 1], [60, 1800, 1, -1], [1020, 1800, -1, -1]]) { g.beginPath(); g.moveTo(x, y + b * 90); g.lineTo(x, y); g.lineTo(x + a * 90, y); g.stroke(); } if (Math.sin(t * 9) > -.4) { C.circ(g, 780, 236, 17); g.fillStyle = '#ff2d3c'; g.fill(); } g.font = '800 52px OS'; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText('REC', 812, 238); g.restore();
      g.save(); g.translate(-700 * (1 - q), 0); g.fillStyle = '#f6c431'; g.fillRect(60, 1610, 14, 132); g.fillStyle = 'rgba(12,20,16,.82)'; g.fillRect(74, 1610, 640, 132); g.fillStyle = '#fff'; g.font = '800 48px OS'; g.fillText('WILD NFC NORTH', 104, 1662); g.fillStyle = '#f6c431'; g.font = '800 32px OS'; g.fillText('EPISODE 1: DO NOT PET', 104, 1716); g.restore(); }
    const p = scr(0, 1.95, 6.2); T.bubble(g, t, quit, cut4, 'I QUIT.', 700, p.y - 170, p.x + 40, p.y + 10, 96);
  });

  // 5 — COWBOYS v EAGLES
  const tE = s('But') - .02, tArmy = s('army'), steal = s('Good') - .5, ser = s('luck') - .12, cut5 = s('Minnesota') - .12, tThrow = s('Good') + .02;
  scene(cut4, (g, t) => {
    const k = E.camAt([[cut4, key([.5, .55, .5], [0, 1.45, 8], 1650, .06)], [tE - .15, key([.2, .6, .9], [0, 1.4, 8], 1720, .02)], [tE + .5, key([0, .9, -.4], [0, 3.7, 12], 1150, -.05)], [tArmy + .35, key([0, .9, -.2], [0, 3.6, 12], 1200, .03)], [steal, key([0, 1.1, .7], [0, 1.9, 7], 1500, 0)], [ser, key([0, 1.3, 1.2], [0, 1.75, 7], 1650, .01)], [ser + .3, key([0, 1.4, 1.7], [0, 1.8, 7], 1950, .03)], [cut5, key([0, 1.4, 1.9], [0, 1.8, 7], 2050, .04)]], t);
    const w = easeOut(range(t, cut4, tE - .1)), up = t > tE - .1 && t < steal, st = t - steal, gone = st > 0;
    world(g, t, k, { light: 'gold', st: { ex: .5, pal: [mixP(16), mixP(16, 18), mixP(18)], ribbon: 'DALLAS vs PHILADELPHIA' }, sh: shake(t, [[steal, 24, .4]]) }, () => {
      const look = up ? [.1, -.85] : null, face = f => look ? { eye: 1.35, look, brow: -.7, mouth: 'o' } : f;
      const hatK = { hatCol: K.cowboy.hatCol, hatBand: K.cowboy.hatBand };
      A(0, lerp(9.5, 7, w), 2.05, H_('cowboy', { t, seed: 2, walk: w < .98 ? t * 1.7 : undefined, turn: 0, hat: gone ? 'bald' : 'cowboy', hl: w < .98 || !gone ? [-190, -300] : [-215, -265], hr: gone && st < .5 ? [190, -760] : [190, -300, -1], armsTop: gone && st < .5, squash: gone ? .1 * Math.exp(-st * 8) * Math.cos(st * 25) : 0, face: face(t > ser ? { look: [0, 0], squint: .36, brow: 0, mouth: 'flat' } : gone ? { eye: 1.3, look: [.3, -.9], brow: -.8, mouth: 'o' } : { look: [.1, 0], brow: .7, squint: .15, mouth: 'smirk' }) }), { sh: .24 });
      A(-1.75, 9.4, 2.05, H_('cowboy', { t, seed: 5, skin: '#a86b42', stache: '#2b1a18', walk: w < .98 ? t * 1.7 + .4 : undefined, face: face(gone ? { look: [.8, 0], mouth: 'teeth', brow: -.4 } : { brow: .6, mouth: 'flat' }) }), { sh: .24 });
      const tied = t > tThrow + .5, sp = tThrow - .0 < t ? 0 : 1; A(1.8, 9.2, 2.05, g => { C.human(g, { ...K.cowboy, t, seed: 8, stache: '#d9a441', walk: w < .98 ? t * 1.7 + .7 : undefined, armsTop: true, hl: tied ? [-130, -330] : undefined, hr: tied ? [130, -330] : [150, -800], tilt: tied ? Math.sin(t * 22) * .05 : 0, face: tied ? { eye: 1.4, look: [0, .7], mouth: 'wob', brow: -.9 } : face({ look: [0, -.7], brow: .5, mouth: 'grin' }) });
        const rope = (x, y, a, b, r = 0) => { C.ell(g, x, y, a, b, r); for (const [c, q] of [[E.INK, 34], ['#d9a86a', 18]]) { g.strokeStyle = c; g.lineWidth = q; g.stroke(); } }; if (tied) for (let i = 0; i < 4; i++) rope(0, -250 - i * 72, 178, 26); else if (sp) rope(150 + Math.cos(t * 12) * 40, -1010, 230, 62, Math.sin(t * 12) * .15); else { const q = range(t, tThrow, tThrow + .5); rope(150 + Math.sin(q * 3) * 260, -1010 - Math.sin(q * Math.PI) * 420, 150, 60, q * 3); } }, { sh: .24 });
      // the army
      for (let i = 0; i < 13; i++) { const row = Math.floor(i / 4), q = easeOut(range(t, tE + .05 + i * .07, tE + .95 + i * .07)); if (q <= 0) continue; const hx = (i % 4 - 1.5) * 2.1 + (row % 2) * .9 + Math.sin(t * 1.7 + i) * .35, hy = 5.2 + row * 2.1 + Math.sin(t * 2.3 + i * 2) * .3, hz = 11 + row * 2.4, off = smooth(range(t, steal + .2, steal + 1.2)); A(lerp(hx * 2.5, hx, q) + off * 2, lerp(20, hy, q) - off * .5, 0, () => {}, { sh: 0 }); 
        A(lerp(hx * 2.5, hx, q), hz, 2.1, g => C.eagle(g, { t, seed: i * 1.7, scream: Math.sin(t * 3 + i * 2) > .3 }), { y: lerp(20, hy, q), sh: .3, rot: (1 - q) * .3 * Math.sign(hx) }); }
      // hat thief
      const d = range(t, steal - .55, steal), o = easeIn(range(t, steal, steal + 1.5)); if (d > 0) { const x = lerp(3.4, .05, smooth(d)) - o * 3.4, y = lerp(6, 1.72, smooth(d)) + o * 2.6 + (gone ? .1 * Math.sin(t * 9) : 0); A(x, 6.8, 1.7, g => C.eagle(g, { t, rate: 16, seed: 3, scream: !gone, brow: gone ? .3 : 1, look: gone ? [.6, .5] : [-.2, .9], carry: gone ? g => { g.save(); g.translate(0, 330); g.scale(1.15, 1.15); C.HATS.cowboy.front(g, hatK); g.restore(); } : null }), { y, sh: 0 }); }
    });
    if (gone && st < .6) { const p = scr(0, 1.9, 7); F.dust(g, t, steal, p.x, p.y, 90, 7, '#fff', .5); }
  }, (g, t) => { const p = scr(0, 1.45, 7); T.bubble(g, t, ser + .05, cut5, 'SERIOUSLY?', 560, p.y - 330, p.x + 30, p.y - 150, 86); });

  // 6 — VIKINGS v PIRATES
  const tP = s('Tampa'), stare = s('And', 2) - .02, maps = s("we've") - .3, wrong = s('into') - .1, bonk = s('football') + .1, cut6 = s('Then') - .12;
  scene(cut5, (g, t) => {
    const vx = lerp(-14, -3.35, easeOut(range(t, cut5 - .1, cut5 + 1.3))), px = lerp(15, 3.35, easeOut(range(t, tP - .35, tP + 1.0)));
    const k = E.camAt([[cut5, key([1.5, 1.3, 1], [-5, 4.0, 17], 1250, -.07)], [tP - .15, key([.6, 1.4, 2], [-3, 4.1, 17], 1330, -.03)], [tP + .5, key([-1, 1.3, 2], [3.2, 4.1, 17], 1330, .06)], [stare, key([0, 1.4, .6], [0, 4.3, 17], 1250, 0)]], t);
    world(g, t, k, { light: 'day', st: { ex: .7, pal: [mixP(23), mixP(23, 27), mixP(27)], ribbon: 'HISTORY CLASS' }, sh: shake(t, [[cut5 + 1.2, 18, .4], [tP + .95, 26, .4]]) }, () => {
      const crew = (n, f, x) => g => { g.save(); g.translate(x, -262); g.scale(.4, .4); C.human(g, { ...K[n], t, armsTop: true, hr: [250, -760 + Math.sin(t * 9) * 40], hl: [-215, -300], face: f }); g.restore(); };
      A(vx, 17, 7.2, g => C.ship(g, { kind: 'viking', t, roll: vx * 1.6, crew: crew('viking', { brow: .9, mouth: 'shout' }, 225) }), { sh: .5 });
      A(px, 17.2, 7.2, g => C.ship(g, { kind: 'pirate', t, roll: px * -1.6, crew: crew('pirate', { brow: .8, mouth: 'shout' }, 215) }), { flip: true, sh: .5 });
      if (vx < -3.6) A(vx - 3.6, 16.8, 2.4, g => { for (let i = 0; i < 4; i++) { C.circ(g, -i * 150 + Math.sin(t * 20 + i) * 20, -70 - i * 16, 110 - i * 16); C.ink(g, '#d9ecc4', 12); } }, { sh: 0 });
    });
  }, () => {});
  scene(stare, (g, t) => {
    const u = t - stare, mp = backOut(range(t, maps, maps + .28), 1.8), bk = t - bonk;
    const k = E.camAt([[stare, key([0, 1.5, 1.2], [0, 1.75, 7], 1900, -.03)], [maps - .1, key([0, 1.5, 2.0], [0, 1.72, 7], 2050, .02)], [maps + .3, key([0, 1.5, .9], [0, 1.4, 7], 1750, 0)], [cut6, key([0, 1.5, 1.4], [0, 1.38, 7], 1800, -.02)]], t);
    const rd = t > wrong; const face = (d, a) => mp > .2 ? (rd ? { eye: 1.2, look: [d * .8, 0], brow: -.7, mouth: 'wob' } : { look: [d * .1, .85], brow: d > 0 ? .3 : -.5, mouth: 'o' }) : { look: [d * .95, 0], brow: 1, squint: .22, mouth: a };
    world(g, t, k, { light: 'day', st: { ex: .4, pal: [mixP(23), mixP(23, 27), mixP(27)], ribbon: 'HISTORY CLASS' }, sh: shake(t, [[stare, 16, .4], [bonk, 26, .35]]) }, () => {
      A(-3.7, 16, 7, g => C.ship(g, { kind: 'viking', t }), { sh: .5 }); A(3.7, 16.2, 7, g => C.ship(g, { kind: 'pirate', t }), { flip: true, sh: .5 });
      const lean = (1 - mp) * .05 * easeOut(u / .4), mh = d => mp > 0 ? { armsTop: true, hl: [-150, -340 - 60 * mp], hr: [150, -340 - 60 * mp], over: g => C.mapProp(g, 0, lerp(-200, -385, mp), d * .05 + Math.sin(t * 6) * .03, 1.05 * clamp(mp, .01, 2)) } : {};
      A(-.88, 7, 2.1, H_('viking', { t, seed: 1, lean, ...mh(-1), squash: bk > 0 ? .35 * Math.exp(-bk * 8) * Math.cos(bk * 26) : 0, face: bk > 0 && bk < .55 ? { eye: 1.4, look: [0, -.8], mouth: 'o', brow: -.8 } : face(1, 'teeth') }), { sh: .25 });
      A(.92, 7, 2.1, H_('pirate', { t, seed: 4, lean: -lean, ...mh(1), face: face(-1, 'teeth') }), { sh: .25 });
      const fx = bk < 0 ? lerp(5, -.8, range(bk, -.42, 0)) : -.8 - bk * 3.2, fy = bk < 0 ? 2.2 + Math.sin(range(bk, -.42, 0) * Math.PI * .5) * .0 + (1 - range(bk, -.42, 0)) * 1.2 : 2.3 + bk * 5 - 9 * bk * bk; if (bk > -.42 && bk < 1) A(fx, 6.9, 1, g => { g.rotate(t * 16); C.pth(g, [[-240, 0], [0, -210, 240, 0], [0, 210, -240, 0]]); C.ink(g, '#8a4b1f', 30); g.beginPath(); g.moveTo(-70, 0); g.lineTo(70, 0); g.strokeStyle = '#fff'; g.lineWidth = 26; g.stroke(); }, { y: fy, sh: 0 });
    });
    if (mp <= 0) { const p = scr(.02, 1.52, 7); F.sparks(g, t, p.x, p.y, 120, 5); }
  }, (g, t) => { T.comic(g, t, bonk, .4, 'BONK!', 330, 640, 120, '#ffd23f'); const p = scr(-.88, 2.1, 7), q = scr(.92, 2.1, 7); T.bubble(g, t, wrong, cut6, 'WRONG\nCENTURY?', 540, p.y - 260, q.x - 60, q.y + 10, 90); });

  // 7a — SILENCE
  const cut7 = s('The') ? s('New') - .12 : 0, crowdFace = (lx = 0) => ({ eye: 1.3, look: [lx, -.85], brow: -.8, browY: .2, mouth: 'o' });
  const gang = (t, blow = 0) => {
    const B = (i, x, z, h, fn, o = {}) => { const k = easeIn(range(blow, .1 + i * .05, 1 + i * .05)); if (k >= 1) return; const sd = x >= 0 ? 1 : -1; A(x + sd * k * 7 + (blow ? 0 : 0), z - k * 4, h, fn, { ...o, y: k * 5 + (o.y || 0), rot: k * sd * 9, sh: (o.sh ?? .25) * (1 - k) }); };
    B(3, -2.25, 9.6, 2.35, g => C.beast(g, { kind: 'lion', t, eye: 1.25, look: [.2, -.85], brow: -.7, mouth: 'o' }), { sh: .33 }); B(4, 2.3, 9.6, 2.45, g => C.beast(g, { kind: 'bear', t, eye: 1.25, look: [.2, -.85], brow: -.7, mouth: 'o' }), { flip: true, sh: .33 });
    B(2, .05, 9.0, 3.7, g => C.dolphin(g, { t, face: { eye: 1.35, look: [0, -.85], brow: -.9, open: .5 } }));
    B(0, -.98, 7, 1.95, H_('viking', { t, seed: 1, face: crowdFace(.2), hl: [-190, -330], hr: [150, -640], armsTop: true })); B(1, 1.0, 7, 1.95, H_('pirate', { t, seed: 4, face: crowdFace(-.2) })); B(5, .02, 6.3, 1.75, H_('cowboy', { t, seed: 2, hat: 'bald', face: crowdFace() }));
  };
  scene(cut6, (g, t) => {
    const k = E.camAt([[cut6, key([0, 1.5, .2], [0, 1.6, 8], 1500, 0)], [e('something') + .05, key([0, 1.4, 1.1], [0, 1.6, 8], 1650, .03)], [cut7 - .55, key([0, 1.4, 1.2], [0, 1.65, 8], 1680, .02)], [cut7, key([0, 1.4, 1.1], [0, 13, 22], 1250, .02)]], t);
    world(g, t, k, { light: E.mixLight('day', 'hush', range(t, cut6, cut6 + .4)), st: { ex: 0, still: true, ribbon: '. . .' }, part: smooth(range(t, e('something'), cut7)) * .5, sh: { sx: wob(t, 1, 30) * 5 * range(t, e('something'), cut7), sy: wob(t, 2, 30) * 5 * range(t, e('something'), cut7), r: 0 } }, () => { gang(t);
      const x = lerp(4.5, -4.5, range(t, cut6, cut6 + 2)); A(x, 5.4, .55, g => { g.translate(0, -430); g.rotate(-t * 7); for (let i = 0; i < 7; i++) { C.ell(g, 0, 0, 400 - i * 34, 210 + i * 22, i * .9); g.strokeStyle = i % 2 ? '#8a5f3c' : '#c08a4a'; g.lineWidth = 34; g.stroke(); } }, { y: Math.abs(Math.sin(t * 6)) * .35, sh: .4 }); });
  }, () => {});
  // 7b — JETS EMERGE
  const cut8 = s('Actual', 2) - .06;
  scene(cut7, (g, t) => {
    const u = range(t, cut7, cut8), q = Math.pow(u, 1.5), k = E.camAt([[cut7, key([0, 1.5, 0], [0, 17, 40], 1250, .05)], [cut8, key([0, 1.5, 0], [0, 15, 40], 1500, -.08)]], t);
    world(g, t, k, { light: E.mixLight('hush', 'gold', smooth(u * 1.6)), part: .5 + smooth(u * 1.8), st: { ex: .2, still: u < .5, ribbon: 'INCOMING' }, sh: { sx: wob(t, 1, 26) * 16 * u, sy: wob(t, 2, 26) * 16 * u, r: 0 }, sky: g => { const p = proj(0, 130, 320); F.rays(g, t, p.x, -450, .7); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 520); gr.addColorStop(0, 'rgba(255,244,200,.95)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(-300, -300, W + 600, H + 600); } }, () => {
      for (const [x, y, z, d] of [[-9, 4, 34, .05], [9, 4, 34, .05], [0, 0, 0, 0]]) { const zz = Math.max(9, (170 + z) / (1 + 15 * Math.pow(clamp(u - d + .02), 1.7)) - 3); A(x * (.3 + zz * .011), zz, 11, g => C.jetFront(g, { t, bank: Math.sin(t * 3 + x) * .14 }), { y: 1.5 + zz * lerp(.41, .36, q) + y * (.2 + zz * .012), sh: 0 }); }
    });
    F.speedLines(g, t, .35 * range(u, .35, .8), 540, 800);
  }, () => {});
  // 7c — FLYBY + BLOWN AWAY
  const cut9 = s('jets', 2) + .06, cut10 = s('point') - .42;
  scene(cut8, (g, t) => {
    const u = range(t, cut8, cut9), jx = lerp(26, -30, u), k = key([0, 2.4, 2], [jx * .92, 6, 20], 1200 + 200 * Math.sin(u * Math.PI), lerp(.16, -.16, u));
    world(g, t, k, { light: 'gold', st: { ex: .9, ribbon: 'JETS! JETS! JETS!' }, sh: { sx: wob(t, 3, 28) * 22, sy: wob(t, 4, 28) * 22, r: 0 } }, () => {
      for (const [dx, y, z, h] of [[0, 6, 20, 10], [9, 9.6, 27, 10], [13, 4, 15, 8]]) A(jx + dx, z, h, g => C.jetSide(g, { t, burn: 1.7, pilot: { face: { shades: true, mouth: 'grin' } } }), { y: y + Math.sin(t * 9 + dx) * .15, sh: .3, rot: .03 });
    });
    F.streaks(g, t, .55, 1);
  }, () => {});
  scene(cut9, (g, t) => {
    const k = E.camAt([[cut9, key([0, 1.4, .4], [0, 2.1, 8], 1400, .05)], [cut10, key([0, 1.3, .8], [0, 2.1, 8], 1500, -.05)]], t);
    world(g, t, k, { light: 'gold', st: { ex: .95, ribbon: 'JETS! JETS! JETS!' }, sh: shake(t, [[cut9, 55, .9]]) }, () => gang(t, clamp(range(t, cut9 - .05, cut9 + 1.15) * 1.35)));
    F.streaks(g, t, .7 * (1 - range(t, cut10 - .25, cut10)), 1, '#eafff0'); for (let i = 0; i < 6; i++) { const q = range(t, cut9 + i * .05, cut9 + .6 + i * .05); if (q > 0 && q < 1) { g.save(); g.translate(lerp(300 + i * 90, i % 2 ? 1300 : -200, q), 900 - Math.sin(q * 2.5) * 700 + i * 60); g.rotate(q * 14); g.scale(.4, .4); C.HATS[['cowboy', 'viking', 'pirate', 'ref', 'cowboy', 'viking'][i]].front(g, { hatCol: '#cfd6e2', hatBand: '#1d2f5e', helm: '#b9bfd0', stripe: '#ffc531' }, t); g.restore(); } }
  }, () => {});

  // 7d/8a — SMUG PILOT → SHADOW
  const tBut = s('But', 2), tMass = s('massive'), cut11 = s('The', 2) ? s('Giants') - .98 : 0;
  scene(cut10, (g, t) => {
    const sh = smooth(range(t, tBut + .1, tMass)), bad = t > tBut + .35, k = E.camAt([[cut10, key([0, 36, 0], [-.9, 37.0, 12], 1450, .07)], [tBut, key([0, 36, 1.2], [-1.0, 37.15, 12], 1650, -.02)], [tMass, key([0, 36, 2.2], [-1.15, 37.3, 12], 1900, -.05)], [cut11, key([0, 36, 2.4], [-1.15, 37.3, 12], 1980, -.07)]], t);
    const st = [tBut + .55, tMass + .12, tMass + .68, tMass + 1.2];
    world(g, t, k, { light: E.mixLight('gold', 'dusk', sh), camT: t * 2, st: { ex: .7 }, sh: shake(t, st.map(x => [x, 44, .4])), sky: g => { for (let i = 0; i < 7; i++) { const x = ((i * 260 + t * 700) % 1900) - 400; E.cloudShape(g, x, 380 + 230 * i % 1300, .8 + .5 * hash1(i, 2), sh > .5 ? '#c9b4d8' : '#fff3e2', i); } } }, () => {
      A(0, 12, 7.2, g => { C.jetSide(g, { t, burn: 1.1, pilotUp: 0, pilot: { seed: 3, armsTop: true, hr: t < tBut ? [260, -480 + Math.sin(t * 8) * 10] : [230, -420], face: bad ? { eye: 1.7, look: [.1 + .12 * Math.sin(t * 34), -.8], brow: -1, browY: .25, mouth: t > tMass ? 'wob' : 'o', sweat: true } : { shades: true, mouth: t > s('over') - .2 ? 'grin' : 'smirk' }, tilt: bad ? .06 : Math.sin(t * 5) * .06 } }); }, { y: 36 + Math.sin(t * 2.6) * .16, sh: 0, rot: Math.sin(t * 1.9) * .035 });
    });
    if (sh > 0) { g.save(); const gr = g.createLinearGradient(0, 0, 0, H * (0.35 + sh)); gr.addColorStop(0, `rgba(14,8,40,${.5 * sh})`); gr.addColorStop(.8, `rgba(14,8,40,${.26 * sh})`); gr.addColorStop(1, 'rgba(14,8,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
    if (t < tBut) F.streaks(g, t, .28, 1);
  }, (g, t) => { const p = scr(-1.15, 38.3, 12); T.bubble(g, t, s('probably'), tBut + .02, 'EASY WIN.', 610, p.y - 330, p.x, p.y - 50, 84); for (const x of [tBut + .55, tMass + .12, tMass + .68]) T.comic(g, t, x, .42, 'BOOM', x % 1 > .5 ? 300 : 760, 520, 120, '#ff7a4a', x % 1 > .5 ? -.15 : .12); });

  // 8b — GIANTS RISE
  const tG = s('Giants'), cut12 = s('These') - .08;
  scene(cut11, (g, t) => {
    const r1 = backOut(range(t, cut11 - .1, tG + .1), 1.1), r2 = backOut(range(t, cut11 + .25, tG + .45), 1.1), k = E.camAt([[cut11, key([0, 2, -14], [0, 17, 60], 1050, -.03)], [cut12, key([0, 2, -8], [0, 25, 60], 1180, .03)]], t, easeOut);
    world(g, t, k, { light: 'gold', st: { ex: .95, ribbon: 'OH. NO.' }, sh: shake(t, [[cut11 + .05, 40, .6], [tG, 60, .8], [tG + .4, 36, .6]]), behind: g => {
      const G = (x, r, n, sd) => { const p = proj(x, lerp(-75, -4, r), 92), q = p.s * 78 / 1000; g.save(); g.translate(p.x, p.y); g.scale(q, q); C.human(g, { ...K[n], t, seed: sd, armsTop: true, hl: [-250, -470 - 60 * Math.sin(t * 4)], hr: [250, -470 - 60 * Math.sin(t * 4 + 1)], face: { look: [0, .55], brow: 1, mouth: t > tG + .1 ? 'grin' : 'flat' } }); g.restore(); }; G(23, r2, 'giant2', 2); G(-20, r1, 'giant', 1);
    } }, () => { for (const [i, x] of [[0, -8], [1, 9]]) A(x + Math.sin(t * 2 + i) * 2, 44, 7, g => C.jetSide(g, { t, burn: 1, pilot: { face: { eye: 1.7, look: [0, -.8], mouth: 'o' } } }), { y: 13 + i * 5 + Math.sin(t * 5 + i), flip: i === 1, sh: 0 }); });
    F.speedLines(g, t, .3 * range(t, tG, tG + .15) * (1 - range(t, tG + .5, cut12)), 540, 700);
  }, () => {});

  // 8c — CATCH LIKE A FOOTBALL
  const cat = s('airplanes') - .06, tuck = s('like') + .05, cut13 = s('And', 3) - .05;
  scene(cut12, (g, t) => {
    const c = t - cat, jump = Math.sin(clamp(range(t, cat - .42, cat + .42)) * Math.PI) * 4.2, run = t < cat - .42 || t > cat + .45, tk = smooth(range(t, cat + .15, cat + .5)), gx = lerp(3.6, -.2, smooth(range(t, cut12, cat))), gz = 25 - 5 * smooth(range(t, cat + .4, cut13));
    const k = E.camAt([[cut12, key([-1, 1.6, 0], [1.2, 7.8, 25], 1850, .07)], [cat, key([0, 1.6, 0], [-.2, 10.2, 25], 1950, -.05)], [tuck, key([0, 1.8, 0], [0, 7.2, 22], 1700, .02)], [cut13, key([0, 1.8, .5], [0, 7.4, 20], 1750, -.03)]], t), y = jump, hd = [-90, -930], ln = cat + .42;
    const hx = gx - 1.6, hy = y + 12.2, q = range(t, cut12 - .1, cat), jp = c < 0 ? [lerp(-13, hx, q), lerp(9, hy, q) + Math.sin(q * Math.PI) * 2.2, lerp(19, gz + .2, q)] : v3([hx, hy, gz + .1], [gx - 2.7, y + 5.0, gz - .2], tk);
    world(g, t, k, { light: 'gold', st: { ex: .9, ribbon: 'WHAT A CATCH!' }, sh: shake(t, [[cat, 40, .4], [ln, 60, .6]]) }, () => {
      A(gx, gz, 13, H_('giant', { t, seed: 1, armsTop: true, L1: 215, L2: 215, walk: run ? t * 1.9 : undefined, lean: c < 0 ? -.08 : .04, squash: t > ln ? .5 * Math.exp(-(t - ln) * 7) * Math.cos((t - ln) * 20) : 0, hl: c < 0 ? v3([-230, -420], hd, smooth(range(t, cat - .5, cat - .1))) : v3(hd, [-245, -350], tk), hr: c < 0 ? v3([230, -420], [80, -900], smooth(range(t, cat - .5, cat - .1))) : v3([80, -900], [250, -640], tk), face: c < 0 ? { eye: 1.15, look: [-.7, -.6], brow: .3, mouth: 'o' } : { look: [tk > .9 ? -.5 : -.3, .3], brow: .7, mouth: 'grin' } }), { y, sh: .24 });
      A(jp[0], jp[2], 5, g => { C.jetSide(g, { t, burn: c < 0 ? 1.3 : 0, noGlass: c > .5, pilotUp: c > .5 ? 60 : 0, pilot: { armsTop: true, hr: c > .5 ? [230, -900 + Math.sin(t * 13) * 40] : undefined, over: c > .5 ? g => { const a = Math.sin(t * 13) * .35; g.save(); g.translate(230, -900 + Math.sin(t * 13) * 40); g.rotate(a); C.rr(g, -9, -330, 18, 350, 8); C.ink(g, '#c9a06a', 9); C.pth(g, [[8, -330], [130, -360 + Math.sin(t * 15) * 20, 260, -320], [260, -160], [130, -200 + Math.sin(t * 15) * 20, 8, -160]]); C.ink(g, '#fff'); g.restore(); } : undefined, face: { eye: 1.7, look: c < 0 ? [-.6, 0] : [.3, -.4], brow: -1, mouth: c < 0 ? 'o' : 'wob', sweat: c > 0 } } }); }, { y: jp[1], flip: true, rot: c < 0 ? .16 - q * .3 : lerp(-.1, .12, tk) + Math.sin(t * 12) * .03 * tk, sh: 0, bias: .8 });
    });
    if (c > 0 && c < .2) { const p = scr(hx, hy, gz); F.burst(g, p.x, p.y, 230 * backOut(clamp(c / .1), 2), t); } F.flash(g, c > 0 ? .5 * Math.exp(-c * 16) : 0); const p = scr(gx, 0, gz); F.dust(g, t, ln, p.x, p.y, 260, 13, '#bfe6a8', .7); if (c < 0) F.speedLines(g, t, .22, 540, 800);
  }, () => {});

  // 8d/9 — END-ZONE DANCE → CHARGERS → STRIKE → GAME OVER
  const tHere = s('Here'), tCh = s('Chargers'), hit = s('strikes') + .03, tGO = s('Game'), cut14 = s('The', 1) && s('finally') - .72, dark = t => smooth(range(t, tHere - .35, tHere + .35));
  const dance = (t, i) => { const b = t * 3.6 + i * .5, d = Math.sin(b * Math.PI); return { hl: d > 0 ? [-190, -840] : [-250, -300], hr: d > 0 ? [250, -300] : [190, -840], lean: d * .13, tilt: -d * .14, hop: Math.abs(Math.sin(b * Math.PI)) * 1.1 }; };
  scene(cut13, (g, t) => {
    const D = dark(t), scared = t > tHere - .15, z = t - hit, zap = z > 0 && z < 1.65, sil = zap && z > .1 && Math.floor(z * 11) % 4 !== 3, soot = z >= 1.65, fallK = easeIn(range(t, tGO + .12, tGO + .55));
    const k = E.camAt([[cut13, key([.6, 1.8, 13], [0, 7.6, 44], 1950, -.05)], [tHere - .1, key([-.5, 1.8, 14.5], [0, 7.4, 44], 2050, .05)], [tHere + .55, key([0, 1.8, 14], [0, 19.5, 40], 1700, -.02)], [tCh + .5, key([0, 1.8, 14], [0, 19.6, 40], 2150, .03)], [hit - .18, key([0, 1.8, 13], [0, 12, 44], 1650, 0)], [hit + .7, key([0, 1.8, 14], [0, 9.2, 44], 1900, -.03)], [tGO, key([0, 1.8, 14], [0, 7.8, 44], 1950, 0)], [cut14, key([0, 1.8, 14], [0, 6.8, 44], 1950, .02)]], t);
    const flick = zap ? .5 + .5 * Math.sin(z * 50) : 0;
    world(g, t, k, { light: E.mixLight('gold', 'storm', D * (soot ? 1 - .35 * range(z, 1.65, 2.4) : 1)), st: { ex: D > .5 ? (zap ? .9 : .05) : 1, still: D > .5 && !zap, ribbon: D > .5 ? 'HIGH VOLTAGE' : 'TOUCHDOWN!!!' }, fd: { ez: '#1546b5', ezText: 'GIANTS' }, sh: shake(t, [[hit, 90, .9], [hit + .5, 50, .7], [tGO + .55, 70, .6]]), sky: g => { if (D > 0) for (let i = 0; i < 9; i++) { const p = proj((i - 4) * 26, 62 + 16 * hash1(i, 1), 150); g.globalAlpha = D; E.cloudShape(g, p.x + Math.sin(t + i) * 20, p.y - (1 - D) * 500, 1.5 + hash1(i, 3), i % 2 ? '#3b3f78' : '#4b5190', i); g.globalAlpha = 1; } } }, () => {
      for (const [i, n, x] of [[0, 'giant', -3.6], [1, 'giant2', 3.7]]) {
        const d = dance(Math.min(t, tHere - .15), i), sk = '#160c2c', silP = { skin: sk, top: sk, top2: sk, pants: sk, sock: sk, shoe: sk, glove: sk, helm: sk, stripe: sk, mask: '#3a2a6a', num: null }, ash = { skin: '#5c5468', top: '#3a3550', top2: '#5c5468', pants: '#6a6378', sock: '#4a4360', shoe: '#2a2438', glove: '#6a6378', helm: '#3a3550', stripe: '#6a6378', mask: '#8a849a', numCol: '#8a849a', numOut: '#2a2438' };
        const p = { ...K[n], ...(sil ? silP : soot ? ash : {}), t, seed: i * 3, armsTop: true, L1: 185, L2: 185, hl: zap ? [-300, -760 + Math.sin(t * 70) * 26] : soot ? [-215, -260] : d.hl, hr: zap ? [300, -760 - Math.sin(t * 70) * 26] : soot ? [215, -260] : d.hr, lean: zap || soot ? 0 : d.lean, tilt: zap ? Math.sin(t * 80) * .06 : d.tilt * (soot ? 0 : 1), face: zap ? { eye: 1.7, look: [0, 0], mouth: 'teeth', brow: -1, browCol: '#fff' } : soot ? { eye: 1.15, look: [0, 0], brow: -.6, mouth: t > tGO ? 'wob' : 'flat', blink: Math.sin(z * 9) > .7 ? 1 : 0 } : scared ? { eye: 1.4, look: [i ? -.2 : .2, -.85], brow: -.9, mouth: 'o' } : { look: [i ? -.6 : .6, 0], brow: .3, squint: .1, mouth: 'grin' } };
        const fk = clamp(range(fallK, i * .12, .88 + i * .12)); A(x + (i ? -1 : 1) * 9 * fk, 44 - i * fk * 2.5, 13, g => C.human(g, p), { y: zap ? .5 + Math.abs(Math.sin(t * 60)) * .25 : soot || scared ? 0 : d.hop, sh: .24, rot: (i ? 1 : -1) * fk * 1.5 });
      }
      if (!scared) A(0, 34, 2.4, H_('ref', { t, armsTop: true, hl: [-150, -830], hr: [150, -830], face: { mouth: 'shout', brow: .2 } }), { sh: .2 });
      const dn = easeOut(range(t, tHere - .1, tHere + .5)); if (t > tHere - .1 && t < hit + .2) A(0, 40, 6.4, g => { const gl = g.createRadialGradient(0, -500, 60, 0, -500, 950); gl.addColorStop(0, 'rgba(150,210,255,.85)'); gl.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = gl; g.fillRect(-950, -1450, 1900, 1900); C.human(g, { ...K.charger, t, armsTop: true, hl: t > tCh + .35 ? [-250, -330] : [-120, -400], hr: t > tCh + .35 ? [170, -200 + 60 * Math.sin(t * 30)] : [120, -400], face: { brow: 1, look: [0, .4], mouth: t > tCh ? 'grin' : 'smirk' } }); E.cloudShape(g, 0, 40, 2.6, '#4b5190', 3); }, { y: lerp(34, 16.2, dn), sh: 0 });
    });
    if (t > tHere && t < hit + .1) { const p = scr(0, 19.5, 40); F.sparks(g, t, p.x, p.y, 330, 7); }
    if (z > -.04 && z < .75) for (const [i, x] of [[0, -3.6], [1, 3.7]]) { if (z < i * .16 || Math.sin(z * 60 + i) < -.6) continue; const p = scr(x, 13.2, 44); F.bolt(g, 540 + (i ? 120 : -120), -60, p.x, p.y, Math.floor(z * 14) + i * 9, 40); }
    if (zap) for (const x of [-3.6, 3.7]) { const p = scr(x, 7, 44); F.sparks(g, t, p.x, p.y, 330, 5, x > 0 ? 40 : 0); }
    if (soot) for (const x of [-3.6, 3.7]) { const p = scr(x, 12.6 * (1 - fallK), 44); F.smoke(g, t, p.x + (x > 0 ? 1 : -1) * fallK * 420, p.y, 1.1); }
    F.flash(g, z > 0 ? .95 * Math.exp(-z * 9) + (zap ? .16 * flick : 0) : 0, '#e8f3ff'); for (const q of [-1, 0, 1]) F.dust(g, t, tGO + .5 + .06 * Math.abs(q), 540 + q * 430, scr(0, 0, 44).y + 150, 170, 6, '#8f94b8', .4);
  }, (g, t) => { T.comic(g, t, s('start') - .15, 1.0, 'TOUCHDOWN!', 540, 470, 116, '#ffd23f', -.06); if (t < tHere) F.confetti(g, t, cut13 - .3, 90, ['#1546b5', '#e23140', '#fff', '#ffd23f']); T.comic(g, t, hit + .02, .7, 'ZAP!', 780, 480, 170, '#ffe04a', .12);
    if (t > tGO - .04) { const q = clamp((t - tGO + .04) / .12); g.save(); g.translate(540, 420); g.scale(lerp(2.4, 1, q), lerp(2.4, 1, q)); g.globalAlpha = q; C.rr(g, -350, -190, 700, 380, 26); g.fillStyle = 'rgba(12,8,30,.9)'; g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 10; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 138px OS'; g.fillStyle = '#ff3b4e'; g.fillText('GAME', 0, -88); g.fillText('OVER', 0, 48); if (Math.sin(t * 12) > -.3) { g.font = '800 36px OS'; g.fillStyle = '#fff'; g.fillText('CONTINUE?  INSERT COIN', 0, 146); } g.restore(); } });

  // 10/11 — CHARGERS WIN SOMETHING → SAINTS
  const fin = s('finally'), tSome = s('something', 2), tWait = s('wait'), tDid = s('Did'), tSt = s('Saints'), tDiv = s('divine'), cut15 = s("Who's") - .1;
  scene(cut14, (g, t) => {
    const go = smooth(range(t, tWait, tWait + .7)), up = range(t, cut14 - .05, cut14 + .4), fade = t > tWait + .1, sy = lerp(8.6, .25, easeOut(range(t, tDid + .15, tDiv + .1))), freeze = Math.min(t, tWait + .02), two = smooth(range(t, tSt + .1, tDiv));
    const k = E.camAt([[cut14, key([.4, 1.0, 0], [0, 1.9, 6.5], 1500, -.06)], [fin, key([0, 1.2, .5], [0, 1.95, 6.5], 1650, .02)], [tSome - .05, key([0, 1.3, 1.1], [0, 2.05, 6.5], 1800, .03)], [tWait - .1, key([0, 1.3, 1.2], [0, 2.05, 6.5], 1850, .03)], [tWait + .15, key([0, 1.4, 2.4], [0, 1.65, 6.5], 2300, 0)], [tDid, key([0, 1.4, 2.3], [0, 1.45, 6.5], 2200, 0)], [tDid + .55, key([-.3, 1.0, .2], [.35, 4.2, 9], 1250, .04)], [tSt + .35, key([-.1, 1.1, .2], [.2, 2.7, 8], 1350, .01)], [tDiv + .15, key([0, 1.3, .6], [0, 1.75, 6.6], 1520, 0)], [cut15, key([0, 1.35, 1.1], [0, 1.75, 6.6], 1640, -.02)]], t);
    world(g, t, k, { light: E.mixLight('day', 'heaven', go), part: smooth(range(t, tWait + .3, tDid + .7)) * 1.2, st: { ex: fade ? .1 : 1, still: fade, pal: [mixP(15), mixP(15), go > .5 ? mixP(26) : mixP(15)], ribbon: fade ? 'UHHH...' : 'CHARGERS WIN?!' }, sky: g => { if (go > 0) { const p = proj(1.5, 60, 120); F.rays(g, t, p.x, -500, go); } } }, () => {
      const cx = lerp(0, -1.0, two), look = t > tSt + .3 ? [.9, -.2 + .1 * Math.sin(t * 20)] : t > tWait + .35 ? [.35, -.85] : [0, 0], slow = range(t, tWait + .1, tDid);
      const face = !fade ? { look: [0, -.1], brow: -.35, browY: .3, mouth: 'grin', squint: t < fin ? 0 : .12 } : t < tWait + .45 ? { look: [0, 0], brow: 0, mouth: 'smile' } : t < tDid + .3 ? { eye: 1.15, look, brow: -.3, mouth: 'flat' } : { eye: 1.45, look, brow: -.9, mouth: t > tDiv ? 'wob' : 'frown', sweat: t > tSt };
      const lift = up * (1 - slow), pump = fade ? 0 : Math.sin(t * 11) * 30, tr = v3([-255, -330], [-285, -800], lift); tr[1] += pump;
      A(cx, 6.5, 2.05, H_('charger', { t, seed: 2, armsTop: true, hl: tr, hr: fade ? (t > tDiv ? [120, -520 + Math.sin(t * 30) * 5] : [215, -265]) : [250, -700 - pump * 2], over: g => C.trophy(g, tr[0], tr[1] - 105, .92, -.1 + Math.sin(freeze * 11) * .08), face, squash: fade ? 0 : Math.sin(t * 11) * .03, tilt: fade && t > tDid ? .08 : 0 }), { y: fade ? 0 : Math.abs(Math.sin(t * 5.5)) * .22, sh: .25 });
      if (t > tDid) A(lerp(.9, 1.0, two), 6.7, 2.05, g => { const gl = g.createRadialGradient(0, -520, 50, 0, -520, 900); gl.addColorStop(0, 'rgba(255,232,150,.75)'); gl.addColorStop(1, 'rgba(255,232,150,0)'); g.fillStyle = gl; g.fillRect(-900, -1420, 1800, 1800); C.human(g, { ...K.saint, t, wings: C.wingsFn(t), armsTop: true, hl: two > .8 ? [-70, -400] : [-300, -420], hr: two > .8 ? [70, -400] : [300, -420], face: { look: two > .8 ? [-.7, .05] : [0, .4], brow: -.2, browY: .1, squint: .2, mouth: two > .8 && t > tDiv + .3 ? 'smirk' : 'smile' } }); }, { y: sy + Math.sin(t * 3) * .07, sh: .25 });
    });
    F.motes(g, t, '255,236,170', 40, .8 * go);
  }, (g, t) => { F.confetti(g, Math.min(t, tWait + .02) + Math.max(0, t - tWait) * .25, cut14 + .1, 150); const p = scr(0, 1.75, 6.5); T.bubble(g, t, tSome - .05, tWait + .05, 'FINALLY!', 720, p.y - 470, p.x + 90, p.y - 90, 92); const q = scr(-1, 1.95, 6.5); T.bubble(g, t, tDiv + .22, cut15, 'OH NO...', 400, q.y - 300, q.x + 30, q.y - 20, 92); });

  // 12 — WHO ACTUALLY WINS? → loops into the hook
  const pick = e('battle') - .5, out = DUR - 1.45;
  scene(cut15, (g, t) => {
    const r = t - DUR, a0 = key([0, 1.75, -4], [0, 3.5, 24], 1500, -.02), k = E.camAt([[cut15, key([0, 2.1, -7], [0, 4.0, 24], 1450, -.05)], [cut15 + .7, a0], [out, key([0, 1.75, -3.6], [0, 3.55, 24], 1540, .02)], [DUR, HOOK_CAM]], t);
    world(g, t, k, { ...HOOK_ENV, camT: r, crowdT: r, st: { ...HOOK_ENV.st, ex: lerp(.7, .3, range(t, DUR - .8, DUR)) } }, () => {
      const away = easeIn(range(t, out - .1, out + .55)); if (t < out + .5) A(3.3 + away * 16, 24.5, 5, g => C.jetSide(g, { t, burn: 1 + away, pilot: { face: { brow: .8, look: [-.5, .2], mouth: 'smirk' } } }), { y: 9.4 + Math.sin(t * 3) * .4, sh: .3, rot: Math.sin(t * 2.4) * .04, flip: away > 0 });
      hookCast(Math.min(r, 0), t);
      const lk = Math.sin(t * 2.3) * .8; const off = easeIn(range(t, out + .5, DUR - .2)) * 2.2; A(-1.35 - off, 5, 2.05, H_('charger', { t, seed: 2, armsTop: true, hl: [-230, -430 + Math.sin(t * 8) * 20], hr: [230, -430 - Math.sin(t * 8) * 20], face: { look: [lk, -.2], brow: .8, mouth: 'teeth' } }), { sh: .25 }); A(1.45 + off, 5, 2.05, H_('saint', { t, seed: 5, wings: C.wingsFn(t), armsTop: true, hl: [-70, -400], hr: [70, -400], face: { look: [-lk, -.1], brow: .2, squint: .15, mouth: 'smirk' } }), { y: .15 + Math.sin(t * 3) * .07, sh: .25 });
    });
  }, (g, t) => {
    T.pill(g, t, s('actually') - .1, out + .05, 'WHO ACTUALLY', 236, 76, '#fff', '#0d0f16', -.012); T.pill(g, t, s('winning') - .1, out + .05, 'WINS?', 362, 94, '#dc2430', '#fff', .012, 1);
    [['GIANTS', '#1a4fc9', 285, 1450], ['JETS', '#17734b', 745, 1450], ['CHARGERS', '#1f86d0', 285, 1588], ['SAINTS', '#241f2b', 745, 1588]].forEach(([n, c, x, y], i) => { const a = pick + i * .11, q = backOut(range(t, a, a + .26), 2), o = easeIn(range(t, out + i * .03, out + .3 + i * .03)); if (q <= 0 || o >= 1) return; const pl = 1 + .045 * Math.max(0, Math.sin(t * 7 - i * 1.57)); g.save(); g.translate(x, y + o * 700); g.scale(q * pl, q * pl); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 16; g.shadowOffsetY = 8; C.rr(g, -215, -60, 430, 120, 30); g.fillStyle = c; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = i === 3 ? '#d9b25f' : i === 2 ? '#ffd23f' : '#fff'; g.lineWidth = 8; g.stroke(); g.font = '800 66px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(n, 0, 4); g.restore(); });
  });

  S.counter = [[0, 32], [grass + .35, 31, .1], [quit + .35, 29, .1], [ser + .6, 28, .1], [wrong + .35, 26, .1], [cut9 + .1, 4, .8]]; S.cVis = t => smooth(range(t, cut2, cut2 + .3)) * (1 - range(t, cut11 - .5, cut11 - .3)) * (1 - range(t, tDoc, tDoc + .01) * 0);
  S.forEach((x, i) => { if (i && !(x.t0 > S[i - 1].t0 + .4)) throw new Error('scene order ' + i + ' ' + x.t0); });
  S.subY = t => t > cut15 ? (t < e('winning') + .02 ? 1500 : 1310) : t > tE && t < tArmy - .2 ? 1510 : 1420;
  S.cues = { CATCH, fr0, cut1, cut2, land, run3, grass, cut3, tL, tB, roar, tDoc, quit, cut4, tE, steal, ser, tThrow, cut5, tP, stare, maps, bonk, wrong, cut6, cut7, cut8, cut9, cut10, tBut, tMass, cut11, tG, cut12, cat, land2: cat + .42, cut13, tHere, tCh, hit, tGO, fallGO: tGO + .55, cut14, fin, tSome, tWait, tDid, tSt, tDiv, cut15, pick, out, DUR };
  return S;
}
