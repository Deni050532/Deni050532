// The nine story beats. Every function is a pure function of time t (seconds).
import { W, H, TAU, clamp, lerp, range, smooth, smoother, easeOut, easeOut5, easeIn, backOut, pulse,
  hash1, mulberry32, wob, fbm, vnoise, applyCam, layer, camKeys, shake, rgba, canvas, cached } from './core.js';
import * as fx from './fx.js';
import { drawFigure, pose, blend, walkPose, headPos, handPos, CAST } from './figure.js';
import { drawHand, HAND, handBlend, GEMS } from './hand.js';
import { nameTag, sfxWord, caption, finalCard } from './text.js';

let T;   // word timing helpers, set by init
export function setTiming(x) { T = x; }
const ws = (w, n = 1) => T.s(w, n), we = (w, n = 1) => T.e(w, n);

// ============ shared environments ============
const LOOK = {
  war:   { sky: [[0, '#07040c'], [0.3, '#1c0a1a'], [0.5, '#4a1422'], [0.6, '#a2391c'], [0.66, '#3a1414'], [1, '#0a0608']], cloud: '#6a2430', cloud2: '#2a1020', glow: '#ff5a1f', ground: ['#1c1012', '#070405'], fog: '#3a1a1c', ridge: '#1a0b12', ruin: '#10070c', mid: '#0a0507' },
  night: { sky: [[0, '#030208'], [0.3, '#0e0820'], [0.52, '#2a0f30'], [0.61, '#6a1a2a'], [0.67, '#1c0a14'], [1, '#050306']], cloud: '#3a1a4a', cloud2: '#160a22', glow: '#c0305a', ground: ['#120a12', '#040205'], fog: '#2a1430', ridge: '#120818', ruin: '#0a0510', mid: '#060308' },
  dawn:  { sky: [[0, '#2a2a4a'], [0.3, '#8a5a6a'], [0.5, '#ffb070'], [0.6, '#ffd9a0'], [0.66, '#6a4a3a'], [1, '#1a1210']], cloud: '#ffc490', cloud2: '#c07a6a', glow: '#ffd27a', ground: ['#3a2a22', '#120c0a'], fog: '#c09080', ridge: '#4a3438', ruin: '#2a1e22', mid: '#1a1214' },
};
function battlefield(ctx, cam, t, L, o = {}) {
  const hz = o.hz ?? 60;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, L.sky.map(([k, c]) => [clamp(k + (o.skyShift || 0)), c])); ctx.restore();
  layer(ctx, cam, 0.06, () => {
    fx.glow(ctx, o.sunX ?? 260, hz - 40, 1100, L.glow, o.sunA ?? 0.55);
    fx.clouds(ctx, t, 1, L.cloud2, -1250, 520, 14, 0.9);
    fx.clouds(ctx, t, 2, L.cloud, -820, 480, 26, 0.75);
    fx.clouds(ctx, t, 3, L.cloud, -420, 380, 40, 0.55);
    if (o.lightning) for (const [lt, lx] of o.lightning) {
      const a = pulse(t, lt, lt + 0.18) * (0.6 + 0.4 * Math.sin(t * 90));
      if (a > 0) { fx.glow(ctx, lx, -700, 900, '#c9a2ff', 0.45 * a); fx.bolt(ctx, lx, -1300, lx + 120, -350, Math.floor(lt * 10), 3, '#c9a2ff', a, 3); }
    }
  });
  layer(ctx, cam, 0.18, () => fx.ridge(ctx, 11, hz + 10, 260, 0.0016, L.ridge, -2400, 3200, 16));
  layer(ctx, cam, 0.32, () => {
    fx.ruins(ctx, 21, hz + 30, 420, L.ruin, -2200, 2800, t, 0.18);
    if (!o.noSmoke) for (const [sx, sd] of [[-700, 1], [-150, 2], [520, 3], [1100, 4]]) {
      fx.glow(ctx, sx, hz + 20, 260, L.glow, 0.35 + 0.1 * Math.sin(t * 7 + sd));
      fx.smoke(ctx, t, sx, hz + 20, sd, { col: '#1a1014', h: 900, w: 160, a: 0.55, drift: 160 });
    }
  });
  layer(ctx, cam, 0.55, () => {
    fx.ridge(ctx, 31, hz + 80, 130, 0.004, L.mid, -2400, 3200, 10, 0.6);
    fx.fogBand(ctx, t, hz + 60, 260, L.fog, 0.35, 2, 25);
  });
  layer(ctx, cam, 1, () => {
    const g = ctx.createLinearGradient(0, hz + 60, 0, hz + 1600);
    g.addColorStop(0, L.ground[0]); g.addColorStop(1, L.ground[1]);
    ctx.fillStyle = g; ctx.fillRect(-4000, hz + 70, 8000, 6000);
    fx.ellipseGlow(ctx, o.sunX ?? 260, hz + 90, 1400, 120, L.glow, 0.25);
    fx.cracks(ctx, 41, 26, -1800, 1800, hz + 140, hz + 1400, L.glow, o.crackA ?? 0.35, t);
    fx.rocks(ctx, 51, 70, -2200, 2200, hz + 110, hz + 1500, '#050304', 10, 70);
  });
}

// ruined headquarters interior (moonlight through a torn roof)
function hq(ctx, cam, t) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  fx.skyGrad(ctx, [[0, '#050810'], [0.5, '#0c1422'], [1, '#04060a']]); ctx.restore();
  layer(ctx, cam, 0.15, () => {               // night sky seen through the hole
    fx.glow(ctx, -500, -1050, 500, '#9fc6ff', 0.5);
    ctx.fillStyle = 'rgba(220,235,255,0.9)'; ctx.beginPath(); ctx.arc(-500, -1050, 70, 0, TAU); ctx.fill();
    fx.clouds(ctx, t, 6, '#4a5a7a', -1300, 360, 18, 0.5);
  });
  layer(ctx, cam, 0.45, () => {               // back wall with torn openings
    ctx.fillStyle = '#0b0f18';
    ctx.beginPath(); ctx.moveTo(-2600, -1600);
    const R = mulberry32(7);
    for (let x = -2600; x <= 2600; x += 90) ctx.lineTo(x, -1250 + (x > -1100 && x < 300 ? 650 + R() * 260 : R() * 120));
    ctx.lineTo(2600, 900); ctx.lineTo(-2600, 900); ctx.closePath(); ctx.fill();
    // structural columns + window frames
    for (let i = -6; i <= 6; i++) {
      const x = i * 380 + 60; ctx.fillStyle = '#070a11'; ctx.fillRect(x - 40, -1400, 80, 2400);
      ctx.fillStyle = 'rgba(120,160,220,0.08)'; ctx.fillRect(x + 30, -1400, 10, 2400);
    }
    // a giant broken window grid
    ctx.strokeStyle = '#05070c'; ctx.lineWidth = 18;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-1100 + k * 330, -700); ctx.lineTo(-1080 + k * 330 + (k - 2) * 40, 200); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-1150, -250); ctx.lineTo(220, -180); ctx.stroke();
  });
  layer(ctx, cam, 0.6, () => {                 // collapsed beams
    ctx.fillStyle = '#05070b';
    for (const [x, y, a, l] of [[-900, -500, 0.5, 1500], [700, -900, -0.7, 1700], [200, -300, 0.18, 900]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-l / 2, -38, l, 76);
      ctx.fillStyle = 'rgba(150,190,255,0.12)'; ctx.fillRect(-l / 2, -38, l, 8); ctx.fillStyle = '#05070b'; ctx.restore();
    }
    // hanging cables swaying
    ctx.strokeStyle = '#020305'; ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) { const x = -700 + i * 300, sw = Math.sin(t * 0.9 + i) * 30;
      ctx.beginPath(); ctx.moveTo(x, -1400); ctx.quadraticCurveTo(x + sw, -900, x + sw * 1.6, -650 - i * 40); ctx.stroke();
      if (i % 2) { const sp = pulse(((t * 0.7 + i * 0.37) % 1.4), 0, 0.12); fx.glow(ctx, x + sw * 1.6, -650 - i * 40, 60, '#9fd8ff', sp); } }
  });
  layer(ctx, cam, 1, () => {                   // floor
    const g = ctx.createLinearGradient(0, 560, 0, 1800); g.addColorStop(0, '#111722'); g.addColorStop(1, '#030408');
    ctx.fillStyle = g; ctx.fillRect(-4000, 560, 8000, 4000);
    fx.ellipseGlow(ctx, -350, 640, 1300, 150, '#6f9bdc', 0.22);
    fx.rocks(ctx, 61, 60, -2400, 2400, 590, 1500, '#03040a', 12, 80);
    fx.godRays(ctx, -520, -1100, 1.25, 2300, 0.5, 7, '#a9c8ff', 0.11, t, 5);
    fx.ash(ctx, t, 8, 140, -1600, -1300, 1600, 900, '#c8d8ff', 3, 25, 0.35);
  });
}

// Wakanda-style futuristic lab (original design: hex floor, light pillars, holo stations)
function lab(ctx, cam, t, lights = 1) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  fx.skyGrad(ctx, [[0, '#030510'], [0.55, '#0b0f2a'], [1, '#020308']]); ctx.restore();
  layer(ctx, cam, 0.4, () => {
    for (let i = -7; i <= 7; i++) {
      const x = i * 300; const on = clamp(lights * 9 - Math.abs(i) * 0.6);
      ctx.fillStyle = '#060818'; ctx.fillRect(x - 70, -1500, 140, 2200);
      const col = i % 2 ? '#46f0ff' : '#9b5cff';
      if (on > 0) { ctx.fillStyle = rgba(col, 0.75 * on); ctx.fillRect(x - 5, -1400, 10, 1900); fx.glow(ctx, x, -300, 260, col, 0.18 * on); }
    }
    // arch ribs (original geometric architecture)
    ctx.strokeStyle = rgba('#7a6cff', 0.25 * lights); ctx.lineWidth = 6;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, 200, 1300 - k * 260, 1500 - k * 260, 0, Math.PI, TAU); ctx.stroke(); }
  });
  layer(ctx, cam, 1, () => {
    const g = ctx.createLinearGradient(0, 520, 0, 1800); g.addColorStop(0, '#0c1030'); g.addColorStop(1, '#020310');
    ctx.fillStyle = g; ctx.fillRect(-4000, 520, 8000, 4000);
    // perspective hex-ish grid
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#46f0ff', 0.18 * lights); ctx.lineWidth = 2;
    for (let i = -24; i <= 24; i++) { ctx.beginPath(); ctx.moveTo(i * 60, 520); ctx.lineTo(i * 420, 1900); ctx.stroke(); }
    for (let k = 0; k < 12; k++) { const y = 520 + Math.pow(k / 12, 2) * 1400; ctx.beginPath(); ctx.moveTo(-4000, y); ctx.lineTo(4000, y); ctx.stroke(); }
    ctx.restore();
    fx.ellipseGlow(ctx, 0, 560, 1400, 140, '#46f0ff', 0.2 * lights);
  });
}

// streams of dust flowing across frame (stateless)
function dustStream(ctx, t, seed, n, y0, y1, a = 1, col = [150, 130, 120], speed = 500, x0 = -200, x1 = W + 200) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed), r2 = hash1(i, seed + 1), r3 = hash1(i, seed + 2);
    const span = x1 - x0;
    const x = x0 + (((r1 * span + t * speed * (0.5 + r2)) % span) + span) % span;
    const y = lerp(y0, y1, r3) + Math.sin(t * 2 + i) * 30 - (x - x0) * 0.12;
    const hot = r2 > 0.85;
    ctx.fillStyle = hot ? `rgba(255,150,70,${0.8 * a})` : `rgba(${col[0]},${col[1]},${col[2]},${(0.25 + 0.5 * r2) * a})`;
    const s = 1.5 + r3 * 4; ctx.fillRect(x, y, s * 2.2, s);
  }
  ctx.restore();
}
// particles leaving a point region (used for hands fading)
function emit(ctx, t, t0, x, y, rx, ry, seed, n, col, wind = [260, -90], life = 1.6) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed), r2 = hash1(i, seed + 1), r3 = hash1(i, seed + 2);
    const birth = t0 + r1 * 1.2; const age = t - birth; if (age < 0 || age > life) continue;
    const k = age / life;
    const px = x + (r2 - 0.5) * rx * 2 + wind[0] * age * (0.5 + r3) + Math.sin(age * 4 + i) * 12;
    const py = y + (r3 - 0.5) * ry * 2 + wind[1] * age * (0.5 + r2);
    ctx.fillStyle = rgba(col, (1 - k) * 0.9); const s = 2 + r3 * 4; ctx.fillRect(px, py, s, s);
  }
  ctx.restore();
}
// damaged fabric mask (original prop: scorched, torn crimson cloth hood)
function maskProp(ctx, x, y, s, rot, t, light = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 46, 190, 22, 0, 0, TAU); ctx.fill();
  const g = ctx.createLinearGradient(-150, -60, 150, 60); g.addColorStop(0, '#a01c24'); g.addColorStop(0.55, '#5a0c12'); g.addColorStop(1, '#220508');
  ctx.fillStyle = g; ctx.beginPath();
  // crumpled hood: head part (left) flowing into a loose neck flap (right) with a torn, burnt edge
  ctx.moveTo(-160, 30); ctx.bezierCurveTo(-175, -40, -120, -78, -50, -74); ctx.bezierCurveTo(10, -70, 40, -48, 70, -40);
  ctx.bezierCurveTo(110, -30, 150, -36, 172, -8); ctx.lineTo(160, 6); ctx.lineTo(176, 20); ctx.lineTo(150, 28); ctx.lineTo(160, 42);
  ctx.lineTo(120, 38); ctx.lineTo(96, 50); ctx.lineTo(60, 40); ctx.bezierCurveTo(10, 48, -80, 52, -160, 30); ctx.closePath(); ctx.fill();
  // wrinkles
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const [a, b, c, d, e, f] of [[-120, 10, -60, -20, 0, 0], [20, -30, 60, -10, 100, -18], [-40, 30, 10, 14, 60, 26], [-140, -20, -110, -40, -70, -44]]) {
    ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(c, d, e, f); ctx.stroke(); }
  // plain eye opening (folded fabric shows only one)
  ctx.fillStyle = '#080203'; ctx.beginPath(); ctx.ellipse(-92, -24, 26, 11, -0.25, 0, TAU); ctx.fill();
  // scorch patch + burnt glowing edge
  ctx.fillStyle = 'rgba(12,4,4,0.8)'; ctx.beginPath(); ctx.ellipse(118, 8, 46, 26, 0.3, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,${120 + 40 * Math.sin(t * 6)},40,${0.6 * light})`; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(172, -8); ctx.lineTo(160, 6); ctx.lineTo(176, 20); ctx.lineTo(150, 28); ctx.lineTo(160, 42); ctx.lineTo(120, 38); ctx.lineTo(96, 50); ctx.stroke();
  ctx.strokeStyle = `rgba(255,214,160,${0.55 * light})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-150, -30); ctx.bezierCurveTo(-120, -76, -40, -78, 70, -40); ctx.stroke();
  ctx.restore();
}

// ================= SCENES =================
export function buildScenes() {
  const S = [];
  const add = (name, t0, t1, draw, overlay) => S.push({ name, t0, t1, draw, overlay: overlay || (() => {}) });
  const tSnap = ws('snapped') + 0.04;
  const c1 = ws('Imagine') - 0.12;
  const c2 = ws('But') - 0.08;
  const c3 = ws('And') - 0.06;
  const c4 = ws('Doctor') - 0.1;
  const c5 = ws('But', 2) - 0.1;
  const c6 = ws('Shuri') - 0.14;
  const c7 = ws('But', 3) - 0.1;
  const c8 = ws('But', 4) - 0.12;
  const c9 = ws('Instead') - 0.1;
  const tSnap2 = ws('back') + 0.02;
  const c10 = ws('Would') - 0.45;
  const END = T.dur;

  // ---------------- 1. HOOK: the snap ----------------
  add('hook', 0, c1, (ctx, t) => {
    if (t < tSnap + 0.16) {
      // extreme close-up of the gauntlet before/at the snap
      const k = t / (tSnap + 0.16);
      const cam = { x: 0, y: 0, zoom: 1 + k * 0.12, rot: -0.05 + k * 0.03 };
      const sh = shake(t, [[tSnap, 26, 0.4]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot += sh.r;
      battlefield(ctx, { ...cam, y: -250 }, t, LOOK.night, { lightning: [[0.25, -300], [0.9, 500]], sunA: 0.7 });
      // titan looming behind, eyes burning
      layer(ctx, { ...cam }, 0.5, () => drawFigure(ctx, 'titan', pose('armUp', { head: -0.1 }), 330, 1500, 2300, { t, light: [-0.7, -0.6], dir: -1, yaw: 0.45, rimA: 0.9, key: 'titanbg' }));
      ctx.save(); applyCam(ctx, cam, 1);
      const P = handBlend(HAND.pre, HAND.post, smooth((t - tSnap) / 0.09));
      const crack = 0.6 + 0.4 * Math.sin(t * 37);
      for (let i = 0; i < 5; i++) fx.bolt(ctx, -40 + i * 30, 260, -330 + i * 160 + Math.sin(t * 20 + i) * 60, -120 + Math.cos(t * 13 + i) * 90, Math.floor(t * 15) + i * 7, 2.5, GEMS[i], crack * 0.8, 1);
      const r = drawHand(ctx, P, 30, 40, 270, -0.1, { t, gems: 1, gemGlow: 1.4, light: [0.75, -0.65], rim: '#ffcc66', key: 'hook', forearm: 3.2 });
      fx.glow(ctx, r.thumb[0], r.thumb[1], 220, '#ffffff', 0.25 + 0.5 * pulse(t, tSnap - 0.05, tSnap + 0.2));
      fx.embers(ctx, t, 3, 90, -700, -900, 700, 1000, '#ffb36b', 4, 120);
      ctx.restore();
      fx.speedLines(ctx, 560, 820, pulse(t, tSnap, tSnap + 0.3), t, '#ffffff', 80, 300);
      fx.flash(ctx, pulse(t, tSnap - 0.02, tSnap + 0.22) * 0.95);
      return;
    }
    // the wave sweeps the battlefield; Tony starts to dust while Peter watches
    const lt = t - tSnap - 0.16;
    const cam = camKeys([[0, { x: 60, y: -80, zoom: 1.35 }], [0.9, { x: 0, y: -40, zoom: 1.0, ease: easeOut }], [3, { x: -40, y: -20, zoom: 0.96 }]], lt);
    const sh = shake(t, [[tSnap + 0.2, 18, 0.9]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot = sh.r - 0.02;
    battlefield(ctx, cam, t, LOOK.war, { sunA: 0.6 });
    layer(ctx, cam, 0.4, () => drawFigure(ctx, 'titan', pose('armUp'), 520, 120, 760, { t, light: [-0.8, -0.5], dir: -1, yaw: 0.5, rimA: 0.8, key: 'titanfar' }));
    layer(ctx, cam, 1, () => {
      for (let k = 0; k < 3; k++) {
        const r = (lt - k * 0.22) * 2600; if (r > 0) fx.ring(ctx, 420, 170, r, 60 + r * 0.03, k ? '#ff8a3a' : '#ffe2a0', clamp(1 - r / 3600) * 0.85, 0.16);
      }
      const dp = clamp((t - (tSnap + 0.75)) / 8);
      drawFigure(ctx, 'tony', pose('look', { head: 0.05 }), 210, 640, 700, { t, light: [0.85, -0.5], dir: -1, yaw: 0.7, dust: { p: dp * 0.9, dur: 8 }, key: 'tony1' });
      const hp = blend(pose('stand'), pose('horror'), smooth((lt - 0.5) / 0.6));
      drawFigure(ctx, 'peter', hp, -260, 700, 640, { t, light: [0.85, -0.5], yaw: 0.7, key: 'peter1' });
      fx.ash(ctx, t, 4, 120, -900, -800, 900, 900, '#b8a8a0', 4, 50, 0.5);
      fx.embers(ctx, t, 5, 70, -900, -400, 900, 900, '#ff9a4a', 4, 70);
    });
    fx.flash(ctx, clamp(1 - lt / 0.35) * 0.9, '#fff1d6');
  });

  // ---------------- 2. heroes turn to dust ----------------
  const tIron = ws('Iron') - 0.08, tCap = ws('Captain') - 0.08, tThor = ws('Thor') - 0.08, tHulk = ws('Hulk') - 0.1, tTurn = ws('turn') + 0.05;
  const heroClose = (ctx, t, id, t0, t1, cx, o = {}) => {
    const k = (t - t0) / (t1 - t0);
    const cam = { x: cx + k * 60, y: -60, zoom: 1.6 + k * 0.12, rot: (o.rot || 0.03) * (1 - k) };
    battlefield(ctx, cam, t, LOOK.war, { sunX: cx + 200 });
    layer(ctx, cam, 1, () => {
      const p = o.p0 + (o.p1 - o.p0) * smooth(k);
      drawFigure(ctx, id, pose(o.pose || 'look', o.px), cx - 40, 760, o.size || 900, { t, light: [0.8, -0.55], dir: o.dir || 1, yaw: o.yaw ?? 0.55, dust: { p, dur: 3, dz: o.dz }, key: 'hc' + id });
      if (o.bolts) for (let i = 0; i < 3; i++) { const a = clamp(1 - k * 1.3) * (0.5 + 0.5 * Math.sin(t * 50 + i)); fx.bolt(ctx, cx - 300 + i * 200, -500, cx - 60 + i * 30, 120, Math.floor(t * 20) + i, 2.5, '#cfe6ff', a, 1); }
      fx.ash(ctx, t, 9, 90, cx - 700, -700, cx + 700, 900, '#b8a8a0', 5, 60, 0.45);
    });
  };
  add('dust', c1, c2, (ctx, t) => {
    if (t < tIron) {
      // wide: four heroes in a line, Peter in the foreground with his back to us
      const k = (t - c1) / (tIron - c1);
      const cam = { x: 0, y: -40, zoom: 0.9 + 0.08 * k, rot: 0 };
      battlefield(ctx, cam, t, LOOK.war);
      layer(ctx, cam, 1, () => {
        const ids = ['tony', 'cap', 'thor', 'hulk'];
        ids.forEach((id, i) => drawFigure(ctx, id, pose(i === 3 ? 'stand' : 'look'), -390 + i * 250, 430, 420, { t, light: [0.8, -0.5], yaw: 0.25, dir: i < 2 ? 1 : -1, dust: { p: i === 0 ? 0.3 + 0.1 * k : 0.04 + 0.05 * k, dur: 3 }, key: 'line' + i }));
        drawFigure(ctx, 'peter', pose('stand', { head: 0.1 }), -330, 1500, 1300, { t, light: [0.9, -0.4], yaw: Math.PI - 0.35, eyes: 0, key: 'peterback' });
        fx.ash(ctx, t, 10, 140, -900, -800, 900, 1000, '#b8a8a0', 4, 50, 0.5);
      });
      return;
    }
    if (t < tCap) return heroClose(ctx, t, 'tony', tIron, tCap, -300, { p0: 0.32, p1: 0.62, dir: 1, px: { head: 0.15 } });
    if (t < tThor) return heroClose(ctx, t, 'cap', tCap, tThor, 300, { p0: 0.12, p1: 0.55, dir: -1, pose: 'heroic', rot: -0.03 });
    if (t < tHulk) return heroClose(ctx, t, 'thor', tThor, tHulk, -100, { p0: 0.1, p1: 0.45, dir: 1, bolts: true, pose: 'heroic' });
    if (t < tTurn + 0.15) return heroClose(ctx, t, 'hulk', tHulk, tTurn + 0.15, 200, { p0: 0.05, p1: 0.3, dir: -1, size: 640, pose: 'stand', yaw: 0.4 });
    // pull back: all four blow away across the battlefield
    const k = (t - tTurn - 0.15) / (c2 - tTurn - 0.15);
    const cam = { x: 0, y: -40, zoom: lerp(1.3, 0.92, easeOut(k)), rot: 0.02 * (1 - k) };
    battlefield(ctx, cam, t, LOOK.war);
    layer(ctx, cam, 1, () => {
      ['tony', 'cap', 'thor', 'hulk'].forEach((id, i) => drawFigure(ctx, id, pose(i === 3 ? 'stand' : 'look'), -390 + i * 250, 430, 420,
        { t, light: [0.8, -0.5], yaw: 0.25, dir: i < 2 ? 1 : -1, dust: { p: clamp([0.5, 0.4, 0.3, 0.15][i] + k * 0.62), dur: 3 }, key: 'line' + i }));
      fx.ash(ctx, t, 10, 160, -900, -800, 900, 1000, '#b8a8a0', 4, 50, 0.5);
    });
    dustStream(ctx, t, 3, 260, 500, 1300, clamp(k * 2), [160, 140, 130], 700);
  }, (ctx, t) => {
    nameTag(ctx, t, tIron + 0.05, tCap, 70, 640, 'IRON MAN', 'STATUS: DUSTED', '#ffb054');
    nameTag(ctx, t, tCap + 0.05, tThor, W - 70, 640, 'CAPTAIN AMERICA', 'STATUS: DUSTED', '#8fc3ff', 'right');
    nameTag(ctx, t, tThor + 0.05, tHulk, 70, 640, 'THOR', 'STATUS: DUSTED', '#cfe6ff');
    nameTag(ctx, t, tHulk + 0.05, tTurn + 0.15, W - 70, 640, 'HULK', 'STATUS: DUSTED', '#8dff6a', 'right');
  });

  // ---------------- 3. Spider-Man survives ----------------
  const tSurv = ws('survives');
  add('survives', c2, c3, (ctx, t) => {
    const k = (t - c2) / (c3 - c2);
    const cam = { x: lerp(-80, 0, smooth(k)), y: lerp(-40, 120, smooth(k)), zoom: lerp(1.05, 1.5, smoother(k)), rot: lerp(0.03, -0.015, k) };
    battlefield(ctx, cam, t, LOOK.war, { sunX: 0, sunA: 0.5 + 0.4 * smooth((t - tSurv) / 0.5) });
    layer(ctx, cam, 1, () => {
      const flare = smooth((t - tSurv + 0.1) / 0.4);
      fx.glow(ctx, 0, 220, 700, '#ff6a4a', 0.25 + 0.45 * flare);
      drawFigure(ctx, 'peter', blend(pose('stand'), pose('heroic', { head: -0.1 }), flare), 0, 720, 760, { t, light: [0.0, -1], rimW: 0.014 + 0.006 * flare, yaw: 0.15, fillA: 0.6, key: 'petersurv' });
    });
    dustStream(ctx, t, 4, 300, 300, 1500, 1, [160, 140, 130], 600);
    fx.ash(ctx, t, 11, 120, 0, 0, W, H, '#c0b0a8', 4, 70, 0.5);
  }, (ctx, t) => nameTag(ctx, t, ws('Spider-Man') + 0.05, c3 - 0.05, 70, 560, 'SPIDER-MAN', 'STATUS: ALIVE', '#ff4a4a'));

  // ---------------- 4. left without his mentor ----------------
  const tHands = ws('left') - 0.1, tMentor = ws('mentor');
  add('mentor', c3, c4, (ctx, t) => {
    if (t < tHands) {
      const k = (t - c3) / (tHands - c3);
      const cam = { x: lerp(-60, 20, smooth(k)), y: 330, zoom: 1.2 + 0.08 * k, rot: -0.02 };
      battlefield(ctx, cam, t, LOOK.war, { sunX: 300 });
      layer(ctx, cam, 1, () => {
        drawFigure(ctx, 'tony', pose('stand', { head: 0.25, lean: 0.05 }), 200, 720, 640, { t, light: [-0.7, -0.6], dir: -1, yaw: 0.8, dust: { p: lerp(0.3, 0.6, k), dur: 4, dz: [-0.4, -0.9] }, key: 'tony2' });
        const pp = blend(pose('horror'), pose('reach'), smooth(k * 1.4));
        drawFigure(ctx, 'peter', pp, lerp(-330, -230, easeOut(k)), 740, 620, { t, light: [0.8, -0.55], yaw: 0.9, key: 'peter2' });
        fx.ash(ctx, t, 12, 120, -900, -800, 900, 1000, '#b8a8a0', 4, 50, 0.5);
      });
      return;
    }
    // hands: Peter's reaching hand, Tony's hand turning to dust
    const k = (t - tHands) / (c4 - tHands);
    const cam = { x: 0, y: 0, zoom: 1 + 0.08 * k, rot: 0.02 - 0.03 * k };
    battlefield(ctx, { ...cam, y: -300, zoom: 2.2 }, t, LOOK.war, { sunX: 100, noSmoke: true });
    fx.vignette(ctx, 0.5);
    ctx.save(); applyCam(ctx, cam, 1);
    const fade = clamp((t - tHands - 0.3) / 1.6);
    const tonyA = 1 - fade;
    if (tonyA > 0.02) drawHand(ctx, HAND.relaxed, 300, 20, 230, -2.3, { t, gems: 0, body: ['#2a2018', '#0c0906'], rim: '#ffb054', fill: '#7fa0c0', alpha: tonyA, light: [-0.4, -0.9], key: 'tonyhand', forearm: 3 });
    emit(ctx, t, tHands + 0.2, 270, -120, 160, 160, 21, 420, '#ffb36b', [380, -140], 1.8);
    const close = smooth((t - tMentor) / 0.35);
    const P = handBlend(HAND.open, HAND.fist, close * 0.85);
    drawHand(ctx, P, lerp(-440, -240, easeOut(k * 1.5)), lerp(200, 110, k), 250, 2.05, { t, gems: 0, body: ['#22080c', '#080305'], rim: '#ff4a4a', fill: '#9fb4c8', light: [0.6, -0.8], key: 'peterhand', forearm: 3 });
    ctx.restore();
    dustStream(ctx, t, 5, 160, 600, 1100, fade, [200, 160, 130], 420);
  });

  // ---------------- 5. the last hope ----------------
  const tStr = ws('Doctor') - 0.06, tPan = ws('Black') - 0.08, tWit = ws('Scarlet') - 0.08, tSpi = ws('Spider-Man', 2) - 0.25, tBec = ws('become') - 0.05;
  const crew = { strange: -620, panther: -210, wanda: 210, peter: 620 };
  add('hope', c4, c5, (ctx, t) => {
    const cam = camKeys([
      [c4, { x: -660, y: 180, zoom: 1.45, rot: 0.02 }], [tPan - 0.25, { x: -620, y: 200, zoom: 1.5 }],
      [tPan + 0.15, { x: -230, y: 200, zoom: 1.5, ease: easeOut }], [tWit - 0.25, { x: -200, y: 190, zoom: 1.52 }],
      [tWit + 0.15, { x: 190, y: 190, zoom: 1.5, ease: easeOut }], [tSpi - 0.2, { x: 220, y: 200, zoom: 1.52 }],
      [tSpi + 0.15, { x: 600, y: 230, zoom: 1.45, ease: easeOut }], [tBec, { x: 610, y: 230, zoom: 1.47 }],
      [tBec + 1.1, { x: 0, y: 200, zoom: 0.92, rot: 0, ease: smoother }], [c5, { x: 0, y: 170, zoom: 0.88 }]], t);
    const sh = shake(t, [[tSpi + 0.32, 16, 0.4]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot = (cam.rot || 0) + sh.r;
    hq(ctx, cam, t);
    layer(ctx, cam, 1, () => {
      const L = [0.75, -0.65];
      // Strange: spark shield + sigil
      const sa = smooth((t - tStr) / 0.4);
      drawFigure(ctx, 'strange', pose('cast', { lsh: 1.2, rsh: 0.6 }), crew.strange, 640, 560, { t, light: L, yaw: 0.6, key: 'cs' });
      const hs = handPos('strange', pose('cast', { lsh: 1.2, rsh: 0.6 }), crew.strange, 640, 560, 1, 'L', 0.6);
      fx.sparkRing(ctx, t, hs[0] + 40, hs[1], 120 * sa, 3, '#ff9a2e', sa, 1, 120);
      fx.sigil(ctx, t, hs[0] + 40, hs[1], 95 * sa, '#ffb04a', sa * 0.8);
      // Panther: rises from a crouch, violet kinetic ripple
      const pr = smooth((t - tPan) / 0.5);
      drawFigure(ctx, 'panther', blend(pose('crouchH'), pose('heroic'), pr), crew.panther, 640, 560, { t, light: L, yaw: 0.45, key: 'cp', rimW: 0.011 + 0.01 * pulse(t, tPan + 0.3, tPan + 1.1) });
      fx.ring(ctx, crew.panther, 380, 240 * clamp((t - tPan - 0.3) * 1.4), 18, '#b98cff', 0.6 * clamp(1 - (t - tPan - 0.3) * 0.9), 1);
      // Wanda: floating, red aura
      const wa = smooth((t - tWit) / 0.4);
      const wp = pose('float', { lift: 0.04 * wa });
      drawFigure(ctx, 'wanda', wp, crew.wanda, 640, 560, { t, light: L, yaw: 0.35, key: 'cw' });
      for (const side of ['L', 'R']) { const h = handPos('wanda', wp, crew.wanda, 640, 560, 1, side, 0.35); fx.aura(ctx, t, h[0], h[1], 50 * wa + 5, side === 'L' ? 5 : 6, '#ff2d55', wa, 5); }
      // Spider-Man lands
      const lk = clamp((t - tSpi) / 0.32);
      const py = lerp(-1700, 640, easeIn(lk));
      const lp = lk < 1 ? pose('stand', { lsh: 2.6, rsh: 2.5, lkn: -0.6, rkn: -0.8 }) : blend(pose('land'), pose('heroic'), smooth((t - tSpi - 0.6) / 0.6));
      if (t > tSpi - 0.05) drawFigure(ctx, 'peter', lp, crew.peter, py, 560, { t, light: L, yaw: 0.3, key: 'cpp' });
      if (lk >= 1) { const a = t - tSpi - 0.32; fx.ring(ctx, crew.peter, 645, a * 900, 20, '#c8d8ff', clamp(1 - a * 1.5) * 0.7, 0.18); fx.smoke(ctx, a, crew.peter, 640, 9, { col: '#3a4252', h: 120, w: 160, a: clamp(1 - a), n: 10, rate: 0.9, drift: 0 }); }
      // ambient
      fx.embers(ctx, t, 14, 60, -1200, -600, 1200, 800, '#9fd8ff', 3, 30);
    });
    fx.godRays(ctx, 200, -200, 1.3, 2400, 0.5, 5, '#a9c8ff', 0.06 * smooth((t - tBec) / 1.2), t, 9);
  }, (ctx, t) => {
    nameTag(ctx, t, tStr + 0.05, tPan - 0.05, 70, 560, 'DOCTOR STRANGE', 'SURVIVOR', '#ff9a2e');
    nameTag(ctx, t, tPan + 0.12, tWit - 0.05, 70, 560, 'BLACK PANTHER', 'SURVIVOR', '#b98cff');
    nameTag(ctx, t, tWit + 0.12, tSpi - 0.02, 70, 560, 'SCARLET WITCH', 'SURVIVOR', '#ff2d55');
    nameTag(ctx, t, tSpi + 0.3, tBec + 0.3, 70, 560, 'SPIDER-MAN', 'SURVIVOR', '#ff4a4a');
  });

  // ---------------- 6. who figures out time travel? ----------------
  const tStark = ws('Stark'), tWho = ws('who'), tTime = ws('time'), tAns = ws('The') - 0.1, tSurp = ws('surprise');
  add('question', c5, c6, (ctx, t) => {
    const k = (t - c5) / (c6 - c5);
    const cam = { x: 0, y: 0, zoom: 1 + 0.25 * smooth(k), rot: 0.04 * Math.sin(k * 2) };
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#060406'], [0.6, '#120c0a'], [1, '#030202']]); ctx.restore();
    const dark = smooth((t - tAns) / 0.8);
    layer(ctx, cam, 0.6, () => {   // abandoned workshop silhouettes
      ctx.fillStyle = '#0c0908';
      ctx.fillRect(-900, 420, 1800, 60); ctx.fillRect(-850, 480, 40, 400); ctx.fillRect(810, 480, 40, 400);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = '#100c0a'; ctx.fillRect(-800 + i * 340, -500 + (i % 2) * 80, 220, 150); ctx.strokeStyle = 'rgba(255,160,80,0.1)'; ctx.lineWidth = 3; ctx.strokeRect(-800 + i * 340, -500 + (i % 2) * 80, 220, 150); }
      fx.godRays(ctx, -700, -1100, 1.15, 2000, 0.35, 4, '#ffb36b', 0.05 * (1 - dark), t, 2);
    });
    layer(ctx, cam, 1, () => {
      fx.ellipseGlow(ctx, 0, 430, 700, 90, '#ff9a4a', 0.35 * (1 - dark));
      // hologram projector beam
      const holoA = (1 - dark) * (0.75 + 0.25 * Math.sin(t * 31));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, 430, 0, -500); g.addColorStop(0, rgba('#ffb054', 0.25 * holoA)); g.addColorStop(1, rgba('#ffb054', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-40, 430); ctx.lineTo(-380, -520); ctx.lineTo(380, -520); ctx.lineTo(40, 430); ctx.closePath(); ctx.fill(); ctx.restore();
      if (t < tWho) {
        // Tony's hologram glitches out on "Stark"
        const gl = clamp((t - tStark) / 0.5);
        const jit = gl > 0 ? (hash1(Math.floor(t * 30), 3) - 0.5) * 60 * gl : 0;
        drawFigure(ctx, 'tony', pose('stand', { head: -0.05 }), jit, 380, 760, { t, light: [0.6, -0.8], yaw: 0.2, alpha: 0.55 * (1 - gl) * holoA + 0.08, ghost: true, rimA: 1.4, dust: gl > 0 ? { p: gl, dur: 2, ember: '#ffb054' } : undefined, key: 'holotony' });
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let y = -500; y < 420; y += 9) { ctx.fillStyle = rgba('#ffb054', 0.05 * holoA); ctx.fillRect(-380, y, 760, 3); }
        ctx.restore();
      } else {
        // time spiral hologram + glitching question mark
        const a = clamp((t - tWho) / 0.3) * (1 - dark);
        const spin = t * (t > tTime ? -2.5 : 1.2);
        ctx.save(); ctx.translate(0, -60); ctx.globalCompositeOperation = 'lighter';
        for (let r = 0; r < 5; r++) {
          ctx.strokeStyle = rgba(r % 2 ? '#ffb054' : '#46f0ff', 0.6 * a); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 120 + r * 70, spin * (1 + r * 0.3), spin * (1 + r * 0.3) + 4.5); ctx.stroke();
          for (let i = 0; i < 12; i++) { const th = i / 12 * TAU + spin * 0.5; ctx.fillStyle = rgba('#ffd9a0', 0.5 * a); ctx.fillRect(Math.cos(th) * (120 + r * 70) - 3, Math.sin(th) * (120 + r * 70) - 3, 6, 6); }
        }
        ctx.strokeStyle = rgba('#ffffff', 0.8 * a); ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(spin * 3) * 150, Math.sin(spin * 3) * 150); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(spin) * 100, Math.sin(spin) * 100); ctx.stroke();
        const gx = (hash1(Math.floor(t * 24), 9) - 0.5) * 30 * pulse(((t * 3) % 1), 0, 0.3);
        ctx.font = '360px Anton'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = rgba('#ff3b3b', 0.35 * a); ctx.fillText('?', gx - 10, 10);
        ctx.fillStyle = rgba('#46f0ff', 0.35 * a); ctx.fillText('?', gx + 10, 10);
        ctx.fillStyle = rgba('#fff1d6', 0.85 * a); ctx.fillText('?', gx, 10);
        ctx.restore();
      }
      // a single point of light remains, then flickers on "surprise"
      const pt = dark * (0.6 + 0.4 * Math.sin(t * 9) * (t > tSurp ? 1 : 0.3));
      fx.glow(ctx, 0, -60, 260 * pt + 1, '#46f0ff', 0.7 * pt);
      fx.embers(ctx, t, 16, 50, -800, -800, 800, 600, '#ffb36b', 3, 25);
    });
    // a light sweep crosses just before the reveal
    const sw = range(t, c6 - 0.45, c6);
    if (sw > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const x = lerp(-400, W + 400, sw); const g = ctx.createLinearGradient(x - 300, 0, x + 300, 0);
      g.addColorStop(0, 'rgba(70,240,255,0)'); g.addColorStop(0.5, 'rgba(70,240,255,0.55)'); g.addColorStop(1, 'rgba(70,240,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    fx.vignette(ctx, 0.5 + 0.4 * dark);
  });

  // ---------------- 7. Shuri + Hank Pym build the portal ----------------
  const tShuri = ws('Shuri'), tHank = ws('Hank'), tTog = ws('Together') - 0.1, tUnlock = ws('unlock'), tQR = ws('Quantum'), tRev = ws('reverse'), tSnapW = ws('Snap.');
  add('lab', c6, c7, (ctx, t) => {
    const lights = smooth((t - c6) / 0.5);
    const cam = camKeys([[c6, { x: 0, y: 160, zoom: 1.35 }], [tTog, { x: 0, y: 140, zoom: 1.45 }], [tTog + 1.4, { x: 0, y: -40, zoom: 0.9 }],
      [tRev, { x: 0, y: -120, zoom: 1.0 }], [c7, { x: 0, y: -230, zoom: 3.2, ease: easeIn }]], t);
    cam.rot = 0.02 * Math.sin(t * 0.7);
    lab(ctx, cam, t, lights);
    layer(ctx, cam, 1, () => {
      // portal ring assembles from 8 segments, ignites on "Quantum Realm"
      const px = 0, py = -230, R = 360;
      const ign = smooth((t - tQR) / 0.6), rev = t > tRev ? 1 : 0;
      fx.tunnel(ctx, t * (1 + 2 * smooth((t - tRev) / 1)), px, py, R * 0.95, ign, ['#46f0ff', '#9b5cff', '#ffd27a'], rev);
      for (let i = 0; i < 8; i++) {
        const arrive = tTog + 0.2 + i * 0.16 + (i === 7 ? (tUnlock - tTog - 1.32) : 0);
        const e = easeOut5(clamp((t - arrive) / 0.4));
        const a0 = i / 8 * TAU + 0.04, a1 = (i + 1) / 8 * TAU - 0.04;
        const off = (1 - e) * 900, am = (a0 + a1) / 2;
        ctx.save(); ctx.translate(px + Math.cos(am) * off, py + Math.sin(am) * off); ctx.globalAlpha = clamp(e * 3);
        ctx.strokeStyle = '#1a1c34'; ctx.lineWidth = 64; ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
        ctx.strokeStyle = rgba(i % 2 ? '#46f0ff' : '#9b5cff', 0.5 + 0.5 * ign); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R - 18, a0, a1); ctx.stroke();
        ctx.restore();
      }
      fx.ring(ctx, px, py, R, 30, '#46f0ff', 0.9 * pulse(t, tUnlock, tUnlock + 0.4), 1);
      fx.flash(ctx, 0);
      // holo stations
      fx.holo(ctx, t, -620, -520, 260, 170, '#46f0ff', lights, 0, 1);
      fx.holo(ctx, t, 380, -560, 240, 200, '#9b5cff', lights, 2, 2);
      fx.holo(ctx, t, -700, -260, 200, 260, '#46f0ff', lights * 0.8, 4, 3);
      fx.holo(ctx, t, 520, -280, 220, 150, '#46f0ff', lights * 0.8, 1, 4);
      fx.holo(ctx, t, -300, 120, 220, 120, '#46f0ff', lights, 3, 5);
      // scientists
      drawFigure(ctx, 'shuri', pose('work', { head: 0.0 }), -340, 640, 560, { t, light: [0.7, -0.7], yaw: 0.75, key: 'shuri', rimA: 0.4 + 0.6 * smooth((t - tShuri + 0.1) / 0.3) });
      drawFigure(ctx, 'pym', pose('work', { lsh: 0.8, head: 0.1 }), 360, 650, 560, { t, light: [-0.7, -0.7], dir: -1, yaw: 0.75, key: 'pym', rimA: 0.4 + 0.6 * smooth((t - tHank + 0.1) / 0.3) });
      // quantum particles orbiting
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 220; i++) {
        const r1 = hash1(i, 31), r2 = hash1(i, 32), dirn = t > tRev ? -1 : 1;
        const th = r1 * TAU + t * (0.4 + r2) * dirn * (1 + 2 * ign);
        const rr = R * (0.6 + r2 * 1.5);
        ctx.fillStyle = rgba(['#46f0ff', '#9b5cff', '#ffd27a'][i % 3], (0.3 + 0.5 * r2) * lights);
        ctx.fillRect(px + Math.cos(th) * rr, py + Math.sin(th) * rr * 0.6, 3 + r2 * 3, 3 + r2 * 3);
      }
      ctx.restore();
    });
    fx.flash(ctx, smooth((t - (c7 - 0.35)) / 0.35) * 0.95, '#d8fbff');
    fx.flash(ctx, clamp(1 - (t - c6) / 0.25) * 0.8, '#46f0ff');
  }, (ctx, t) => {
    nameTag(ctx, t, tShuri, tTog + 0.6, 70, 560, 'SHURI', 'GENIUS INVENTOR', '#46f0ff');
    nameTag(ctx, t, tHank, tTog + 0.6, W - 70, 720, 'HANK PYM', 'QUANTUM PIONEER', '#ffd27a', 'right');
  });

  // ---------------- 8. the confrontation ----------------
  const tChg = ws('changes'), tFace = ws('Thanos', 2) - 0.1, tSW = ws('Scarlet', 2), tDS = ws('Doctor', 2), tTogether = ws('together.'),
    tRem = ws('Remember,') - 0.1, tThis = ws('This') - 0.1, tNever = ws('never'), tReach = ws('reach'), tGaunt = ws('Gauntlet.');
  add('fight', c7, c8, (ctx, t) => {
    const L = LOOK.night;
    if (t < tFace) {
      // the titan rises out of smoke
      const k = (t - c7) / (tFace - c7);
      const cam = { x: 0, y: lerp(-160, -60, k), zoom: lerp(1.15, 1.0, k), rot: 0 };
      const sh = shake(t, [[tChg, 34, 0.7]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot = sh.r;
      battlefield(ctx, cam, t, L, { lightning: [[c7 + 0.4, -350], [tChg - 0.05, 420], [tChg + 0.3, -100]], sunA: 0.45 });
      layer(ctx, cam, 1, () => {
        const rise = easeOut(clamp(k * 1.3));
        const sl = smooth((t - tChg + 0.25) / 0.25);
        drawFigure(ctx, 'titan', blend(pose('stand', { head: 0.1 }), pose('bracing', { head: -0.1 }), sl), 0, lerp(2200, 1050, rise), 1550, { t, light: [0.2, -1], yaw: 0.15, rimA: 0.9, key: 'titanrise' });
        fx.smoke(ctx, t, -300, 700, 12, { col: '#1a0f1c', h: 600, w: 300, a: 0.7, n: 12 });
        fx.smoke(ctx, t, 320, 720, 13, { col: '#1a0f1c', h: 600, w: 300, a: 0.7, n: 12 });
        const a = t - tChg;
        if (a > 0) { fx.ring(ctx, 0, 1000, a * 2200, 60, '#ff6a3a', clamp(1 - a * 0.8), 0.22); fx.debris(ctx, t, tChg, 0, 980, 4, 40, 1300); }
      });
      fx.flash(ctx, clamp(1 - (t - c7) / 0.3) * 0.9, '#d8fbff');
      fx.flash(ctx, pulse(t, tChg, tChg + 0.25) * 0.4, '#ff9a6a');
      return;
    }
    if (t < tRem) {
      // Wanda + Strange vs the titan
      const k = (t - tFace) / (tRem - tFace);
      const cam = { x: lerp(-60, 60, k), y: lerp(-60, 0, k), zoom: lerp(0.95, 1.12, smooth(k)), rot: lerp(-0.06, 0.05, smoother(k)) };
      const hit = tTogether + 0.25;
      const sh = shake(t, [[hit, 30, 0.6], [tSW + 0.1, 8, 0.3], [tDS + 0.1, 8, 0.3]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot += sh.r;
      battlefield(ctx, cam, t, L, { lightning: [[tFace + 0.5, 300], [hit, -200]] });
      layer(ctx, cam, 1, () => {
        const stag = smooth((t - hit) / 0.3);
        const tp = blend(pose('heroic', { head: 0.05 }), pose('bracing'), stag);
        drawFigure(ctx, 'titan', tp, 0, 700, 1250, { t, light: [0, -1], yaw: 0.05, key: 'titanf' });
        const wA = smooth((t - tSW) / 0.4), sA = smooth((t - tDS) / 0.4), fire = smooth((t - tTogether) / 0.25);
        const wp = blend(pose('float'), pose('cast'), Math.max(wA * 0.5, fire));
        drawFigure(ctx, 'wanda', wp, -340, 1060, 720, { t, light: [0.6, -0.8], yaw: 2.4, key: 'wf', eyes: 0 });
        const sp = blend(pose('stand'), pose('cast'), Math.max(sA * 0.6, fire));
        drawFigure(ctx, 'strange', sp, 360, 1070, 720, { t, light: [-0.6, -0.8], dir: -1, yaw: 2.4, key: 'sf', eyes: 0 });
        const wh = handPos('wanda', wp, -340, 1060, 720, 1, 'L', 2.4), sh2 = handPos('strange', sp, 360, 1070, 720, -1, 'L', 2.4);
        fx.aura(ctx, t, wh[0], wh[1], 60 * wA + 4, 7, '#ff2d55', wA);
        fx.sparkRing(ctx, t, sh2[0], sh2[1], 110 * sA, 4, '#ff9a2e', sA, 1, 120);
        fx.sigil(ctx, t, sh2[0], sh2[1], 90 * sA, '#ffb04a', sA);
        if (fire > 0) {
          fx.tendrils(ctx, t, wh[0], wh[1], -20, 240, 8, '#ff2d55', fire, 7, 70, 7);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(i % 2 ? '#ffd27a' : '#ff9a2e', 0.8 * fire); ctx.lineWidth = 10 - i * 2;
            ctx.beginPath(); ctx.moveTo(sh2[0], sh2[1]); ctx.quadraticCurveTo(200, 200 + Math.sin(t * 9 + i) * 60, 30, 260); ctx.stroke(); }
          ctx.restore();
          fx.glow(ctx, 0, 250, 520 * fire, '#ffffff', 0.5 * pulse(t, hit - 0.1, hit + 0.6));
          fx.ring(ctx, 0, 250, (t - hit) * 1600, 40, '#ff6a8a', clamp(1 - (t - hit)) * (t > hit ? 1 : 0), 1);
          fx.debris(ctx, t, hit, 0, 300, 9, 30, 1100, '#0a0508');
        }
        fx.embers(ctx, t, 18, 80, -900, -800, 900, 1100, '#ff6a4a', 4, 80);
      });
      fx.flash(ctx, pulse(t, hit - 0.05, hit + 0.2) * 0.6, '#ffd2e0');
      return;
    }
    if (t < tThis) {
      // memory panel: Wanda alone overwhelms the titan
      const k = (t - tRem) / (tThis - tRem);
      const cam = { x: lerp(-80, 60, k), y: 330, zoom: lerp(1.1, 1.22, k), rot: lerp(0.05, -0.02, k) };
      battlefield(ctx, cam, t, LOOK.war, { noSmoke: true, crackA: 0.6 });
      layer(ctx, cam, 1, () => {
        const wp = pose('castUp', { lift: 0.06 });
        drawFigure(ctx, 'wanda', wp, -330, 760, 600, { t, light: [0.7, -0.7], yaw: 0.8, key: 'wm' });
        const lift = smooth((t - ws('defeated')) / 0.6);
        const tp = blend(pose('struggle'), pose('oneKnee', { head: -0.3 }), smooth(k * 1.6));
        drawFigure(ctx, 'titan', tp, 330, 760 - 60 * lift, 950, { t, light: [-0.8, -0.5], dir: -1, yaw: 0.8, key: 'tm' });
        const h1 = handPos('wanda', wp, -330, 760, 600, 1, 'L', 0.8), h2 = handPos('wanda', wp, -330, 760, 600, 1, 'R', 0.8);
        fx.tendrils(ctx, t, h1[0], h1[1], 330, 300, 11, '#ff2d55', 1, 6, 90, 8);
        fx.tendrils(ctx, t + 3, h2[0], h2[1], 340, 520, 12, '#ff2d55', 0.9, 5, 70, 7);
        fx.aura(ctx, t, 330, 420, 300, 13, '#ff2d55', 0.7, 8);
        // floating debris lifted by the power
        ctx.fillStyle = '#0a0507';
        for (let i = 0; i < 14; i++) { const r = hash1(i, 44), y = 820 - lift * (120 + r * 380) + Math.sin(t * 2 + i) * 14; const x = -600 + r * 1300;
          ctx.save(); ctx.translate(x, y); ctx.rotate(t * (r - 0.5)); ctx.fillRect(-14 - r * 20, -10, 28 + r * 40, 20 + r * 14); ctx.restore(); }
      });
      fx.grade(ctx, '#ff1e3c', 0.35, 'soft-light');
      fx.halftone(ctx, 0.18);
      return;
    }
    // the gauntlet slips through a portal before the titan can reach it
    const k = (t - tThis) / (c8 - tThis);
    const cam = { x: lerp(-60, 30, k), y: lerp(140, 220, k), zoom: lerp(1.0, 1.18, smooth(k)), rot: lerp(0.04, -0.03, k) };
    const sh = shake(t, [[tGaunt, 16, 0.5]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot += sh.r;
    battlefield(ctx, cam, t, L, { lightning: [[tThis + 0.6, 400]] });
    layer(ctx, cam, 1, () => {
      const reachP = blend(pose('struggle'), pose('reach', { lean: 0.35, crouch: 0.12 }), smooth((t - tThis) / 0.7));
      drawFigure(ctx, 'titan', reachP, -260, 860, 1000, { t, light: [0.5, -0.8], yaw: 0.9, key: 'treach' });
      fx.tendrils(ctx, t, -1000, -200, -300, 300, 15, '#ff2d55', 0.8, 5, 60, 6);
      fx.tendrils(ctx, t + 2, -900, 900, -280, 450, 16, '#ff2d55', 0.7, 4, 60, 6);
      // portal under the gauntlet
      const po = smooth((t - tNever + 0.15) / 0.35) * (1 - smooth((t - tGaunt - 0.25) / 0.3));
      const gx = 330, gy = 900;
      fx.sparkRing(ctx, t, gx, gy + 20, 220 * po, 6, '#ff9a2e', po, 0.3, 160);
      if (po > 0.05) { ctx.save(); ctx.translate(gx, gy + 20); ctx.scale(1, 0.3); ctx.fillStyle = `rgba(10,4,12,${0.9 * po})`; ctx.beginPath(); ctx.arc(0, 0, 200 * po, 0, TAU); ctx.fill(); ctx.restore(); }
      const drop = easeIn(clamp((t - tReach) / 0.5));
      if (drop < 1) {
        ctx.save(); ctx.beginPath(); ctx.rect(gx - 400, -2000, 800, 2000 + gy + 20); if (drop > 0) ctx.clip();
        drawHand(ctx, HAND.fist, gx, gy - 40 + drop * 260, 95, 1.45, { t, gems: 1, gemGlow: 1.2, light: [0.3, -0.95], key: 'gl1', forearm: 0.9 });
        ctx.restore();
      }
      fx.glow(ctx, gx, gy - 40, 300, '#ffd27a', 0.3 * (1 - drop));
      if (t > tGaunt) { const a = t - tGaunt; fx.ring(ctx, gx, gy + 20, a * 1200, 26, '#ffb04a', clamp(1 - a * 1.4), 0.3); }
      fx.embers(ctx, t, 19, 70, -900, -800, 900, 1100, '#ff6a4a', 4, 80);
    });
  });

  // ---------------- 9. the sacrifice ----------------
  const tSac = ws('ultimate') - 0.1, tImag = ws('Imagine', 2) - 0.1, tWear = ws('wearing'), tGt = ws('Gauntlet.', 2);
  add('sacrifice', c8, c9, (ctx, t) => {
    if (t < tSac) {
      // quiet: the gauntlet rests on rubble, Peter approaches through falling ash
      const k = (t - c8) / (tSac - c8);
      const cam = { x: lerp(-40, -70, k), y: 520, zoom: lerp(1.45, 1.6, smooth(k)), rot: 0.01 };
      battlefield(ctx, { ...cam, zoom: cam.zoom * 0.8 }, t, LOOK.night, { noSmoke: true, crackA: 0.15, sunA: 0.3 });
      layer(ctx, cam, 1, () => {
        const pa = smooth((t - c8 - 0.8) / 1.2);
        drawFigure(ctx, 'peter', k < 0.75 ? walkPose(t * 3.2, 0.6) : blend(walkPose(t * 3.2, 0.6), pose('look', { head: 0.35 }), smooth((k - 0.75) / 0.2)), lerp(-430, -280, Math.min(k, 0.8) / 0.8), 600, 430, { t, light: [0.7, -0.7], yaw: 0.9, alpha: pa, key: 'pwalk', rimA: 0.8 });
        fx.rocks(ctx, 71, 14, -500, 500, 560, 760, '#030204', 30, 90);
        drawHand(ctx, HAND.relaxed, 110, 585, 95, 1.62, { t, gems: 1, gemGlow: 1.5, light: [0.2, -1], key: 'gl2', forearm: 0.9 });
        fx.ash(ctx, t, 20, 120, -700, -400, 700, 900, '#d8d0e0', 3, 35, 0.55);
      });
      return;
    }
    if (t < tImag) {
      // close on Peter: the realisation (gem light on his face)
      const k = (t - tSac) / (tImag - tSac);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#06040c'], [0.6, '#160a1a'], [1, '#050308']]); ctx.restore();
      const cam = { x: 0, y: 0, zoom: 1 + 0.08 * k, rot: -0.02 };
      layer(ctx, cam, 1, () => {
        fx.glow(ctx, 520, 900, 700, '#b45cff', 0.25);
        fx.glow(ctx, 600, 1300, 500, '#ffd84a', 0.2);
        const hp = pose('look', { head: lerp(0.0, 0.45, smooth(k)), lean: 0.1 });
        drawFigure(ctx, 'peter', hp, 120, 2900, 3600, { t, light: [0.85, 0.2], fillA: 0.7, fillCol: '#b45cff', rimCol: '#ffd27a', yaw: 1.2, eyeOpen: lerp(1, 0.55, smooth(k)), key: 'pface' });
        fx.ash(ctx, t, 21, 70, -600, -900, 600, 900, '#d8d0e0', 4, 35, 0.4);
      });
      return;
    }
    // Peter puts on the gauntlet: gems ignite one by one, energy climbs his arm
    const k = (t - tImag) / (c9 - tImag);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#05030a'], [0.5, '#140818'], [1, '#040208']]); ctx.restore();
    const cam = { x: 0, y: lerp(160, -60, smooth(k)), zoom: lerp(1.05, 1.2, k), rot: lerp(-0.04, 0.02, k) };
    const sh = shake(t, [[tGt, 18, 0.6]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot += sh.r;
    layer(ctx, cam, 1, () => {
      const on = GEMS.map((_, i) => smooth((t - (tWear + 0.12 + i * 0.14)) / 0.15));
      const lit = on.reduce((a, b) => a + b, 0) / 6;
      fx.glow(ctx, 0, 300, 900, '#b45cff', 0.25 + 0.3 * lit);
      for (let i = 0; i < 6; i++) if (on[i] > 0) fx.bolt(ctx, 0, 560, -500 + i * 200 + Math.sin(t * 7 + i) * 90, -600 + Math.cos(t * 5 + i) * 200, Math.floor(t * 14) + i, 2.2, GEMS[i], on[i] * 0.6 * (0.5 + 0.5 * Math.sin(t * 40 + i)), 1);
      const P = handBlend(HAND.open, HAND.fist, smooth((t - tWear) / 0.5));
      drawHand(ctx, P, 0, 160, 300, -0.08, { t, gems: on, gemGlow: 1.6, body: ['#3a2a18', '#140c08'], rim: '#ffcc66', light: [0.6, -0.8], key: 'pg', forearm: 3.2, veins: lit, fa: 3 });
      fx.embers(ctx, t, 22, 110, -800, -900, 800, 1100, '#ffd27a', 4, 90);
    });
    fx.flash(ctx, pulse(t, tGt, tGt + 0.3) * 0.22, '#fff2c0');
  });

  // ---------------- 10. instead of Tony... Peter snaps ----------------
  const tPeter = ws('Peter', 3) - 0.1, tSacs = ws('sacrifices'), tBring = ws('bring') - 0.05, tUni = ws('universe...');
  // Reality re-forming inside the post-snap white-out: an expanding warm ring and rising gold
  // dust, so the ~1 s of white keeps moving instead of reading as a frozen frame. Drawn as an
  // overlay (after bloom, which would wash it out) and carried across the cut into 'return'.
  function reform(ctx, t) {
    const env = smooth((t - tSnap2 - 0.25) / 0.3) * (1 - smooth((t - c10 - 0.1) / 0.5));
    if (env <= 0.002) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const kr = clamp((t - tSnap2 - 0.25) / (c10 + 0.6 - tSnap2 - 0.25)), R = 160 + 1250 * easeOut(kr);
    const g = ctx.createRadialGradient(540, 900, R * 0.7, 540, 900, R);
    g.addColorStop(0, 'rgba(255,185,90,0)'); g.addColorStop(0.75, `rgba(255,170,70,${0.38 * env * (1 - 0.5 * kr)})`); g.addColorStop(1, 'rgba(255,185,90,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const r1 = hash1(i, 5), r2 = hash1(i, 9), r3 = hash1(i, 13);
      const x = 540 + (r1 - 0.5) * 1300 + Math.sin(t * (0.8 + r3) + i) * 30;
      const y = 1900 - ((r2 * 1900 + (t - tSnap2) * (140 + r3 * 220)) % 1900);
      ctx.fillStyle = `rgba(206,140,50,${env * (0.3 + 0.45 * r3)})`;
      ctx.beginPath(); ctx.arc(x, y, 3 + r3 * 6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  add('snap', c9, c10, (ctx, t) => {
    if (t < tPeter) {
      // memory panel: the timeline we know, burning away
      const k = (t - c9) / (tPeter - c9);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#050304'], [1, '#120806']]); ctx.restore();
      fx.embers(ctx, t, 23, 90, 0, 0, W, H, '#ff9a4a', 4, 60);
      const rise = smooth((t - tUni) / (tPeter - tUni));
      fx.glow(ctx, W / 2, H * 0.45, 900, '#b45cff', 0.25 + 0.45 * rise); fx.glow(ctx, W / 2, H * 0.45, 420, '#fff2c0', 0.5 * rise);
      const pw = 900, ph = 1150;
      const [pc, pg] = canvas('px_panel', pw, ph);
      // inside the panel (sepia)
      const sub = { x: 0, y: 0, zoom: 1 + 0.06 * k, rot: 0 };
      pg.save(); pg.translate(pw / 2 - W / 2, ph / 2 - H / 2 + 120);
      battlefield(pg, sub, t, LOOK.dawn, { noSmoke: true });
      layer(pg, sub, 1, () => {
        drawFigure(pg, 'tony', pose('armUp', { head: -0.15 }), 40, 640, 820, { t, light: [0.5, -0.85], yaw: 0.4, key: 'tmem' });
        const hp = handPos('tony', pose('armUp', { head: -0.15 }), 40, 640, 820, 1, 'L', 0.4);
        fx.glow(pg, hp[0], hp[1], 380, '#fff2c0', 0.8);
        for (let i = 0; i < 6; i++) fx.glow(pg, hp[0] + Math.cos(i + t) * 40, hp[1] + Math.sin(i + t) * 40, 90, GEMS[i], 0.5);
      });
      pg.restore();
      pg.globalCompositeOperation = 'color'; pg.fillStyle = 'rgba(160,110,60,0.85)'; pg.fillRect(0, 0, pw, ph);
      pg.globalCompositeOperation = 'source-over';
      fx.halftone(pg, 0.12);
      pg.lineWidth = 18; pg.strokeStyle = '#f2e6c4'; pg.strokeRect(9, 9, pw - 18, ph - 18);
      // burn-away from the edges on "universe"
      const burn = smooth((t - tUni + 0.15) / (tPeter - tUni + 0.12));
      if (burn > 0) {
        const img = pg.getImageData(0, 0, pw, ph), d = img.data;
        for (let y = 0; y < ph; y += 1) for (let x = 0; x < pw; x++) {
          const ed = Math.min(x, y, pw - x, ph - y) / (pw * 0.5);
          const f = ed * 0.7 + fbm(x * 0.012, y * 0.012, 3, 2) * 0.45;
          const th = burn * 1.25; const k2 = (y * pw + x) * 4;
          if (f < th - 0.06) d[k2 + 3] = 0;
          else if (f < th) { const e = (th - f) / 0.06; d[k2] = 255; d[k2 + 1] = 120 + 100 * (1 - e); d[k2 + 2] = 30; }
        }
        pg.putImageData(img, 0, 0);
      }
      ctx.save(); ctx.translate(W / 2, H / 2 - 80); ctx.rotate(-0.035 + 0.01 * k); ctx.scale(1 + 0.05 * k, 1 + 0.05 * k);
      ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 50;
      ctx.drawImage(pc, -pw / 2, -ph / 2); ctx.restore();
      return;
    }
    if (t < tBring) {
      // Peter raises the gauntlet; eyes close on "sacrifices himself"
      const k = (t - tPeter) / (tBring - tPeter);
      const close = t > tSacs;
      const cam = close ? { x: 0, y: 0, zoom: 1 + 0.06 * k, rot: 0.02 } : { x: 0, y: -60, zoom: lerp(0.95, 1.05, k), rot: -0.03 };
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#04020a'], [0.55, '#1c0a24'], [1, '#050208']]); ctx.restore();
      layer(ctx, cam, 0.3, () => { for (let i = 0; i < 6; i++) fx.glow(ctx, -600 + i * 240, -300 + Math.sin(t + i) * 200, 500, GEMS[i], 0.12); });
      layer(ctx, cam, 1, () => {
        if (!close) {
          const pp = pose('armUp', { head: -0.1 });
          drawFigure(ctx, 'peter', pp, -60, 1080, 900, { t, light: [0.5, -0.85], yaw: 0.35, rimW: 0.016, key: 'praise', fillCol: '#b45cff', fillA: 0.8 });
          const hp = handPos('peter', pp, -60, 1080, 900, 1, 'L', 0.35);
          fx.glow(ctx, hp[0], hp[1], 420, '#fff2c0', 0.7 + 0.2 * Math.sin(t * 30));
          for (let i = 0; i < 6; i++) fx.bolt(ctx, hp[0], hp[1], hp[0] + Math.cos(i * 1.05 + t * 2) * 700, hp[1] + Math.sin(i * 1.05 + t * 2) * 700, Math.floor(t * 18) + i, 2.5, GEMS[i], 0.6, 1);
        } else {
          const kk = (t - tSacs) / (tBring - tSacs);
          fx.glow(ctx, 700, -200, 900, '#fff2c0', 0.35);
          drawFigure(ctx, 'peter', pose('look', { head: -0.25, lean: -0.05 }), -80, 3100, 3800, { t, light: [0.7, -0.75], fillA: 0.8, fillCol: '#b45cff', rimCol: '#ffe2a0', yaw: 1.15, eyeOpen: 1 - smooth((kk - 0.25) / 0.35), key: 'pclose' });
        }
        fx.embers(ctx, t, 24, 120, -900, -900, 900, 1100, '#ffd27a', 4, 120);
      });
      return;
    }
    // the snap — and the universe goes white
    const cam = { x: 0, y: 0, zoom: 1 + 0.15 * smooth((t - tBring) / 1.2) + 0.05 * Math.max(0, t - tBring), rot: -0.06 };
    const sh = shake(t, [[tSnap2, 30, 0.6]]); cam.sx = sh.sx; cam.sy = sh.sy; cam.rot += sh.r;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#06030c'], [1, '#100618']]); ctx.restore();
    layer(ctx, cam, 1, () => {
      const P = handBlend(HAND.pre, HAND.post, smooth((t - tSnap2) / 0.08));
      for (let i = 0; i < 6; i++) fx.bolt(ctx, 0, 500, -500 + i * 200, -700 + Math.sin(t * 20 + i) * 100, Math.floor(t * 20) + i, 2.5, GEMS[i], 0.7, 1);
      const r = drawHand(ctx, P, 0, 180, 400, -0.1, { t, gems: 1, gemGlow: 1.8, light: [0.6, -0.8], key: 'psnap', veins: 1, fa: 3 });
      fx.glow(ctx, r.thumb[0], r.thumb[1], 300, '#ffffff', 0.4 + 0.6 * pulse(t, tSnap2 - 0.05, tSnap2 + 0.3));
    });
    fx.speedLines(ctx, 540, 800, pulse(t, tSnap2, tSnap2 + 0.4), t, '#ffffff', 90, 280);
    fx.flash(ctx, smooth((t - tSnap2) / 0.35), '#fffaf0');
  }, (ctx, t) => {
    caption(ctx, t, c9 + 0.2, tPeter - 0.4, 'THE TIMELINE WE KNOW...', '#ffd93b', 300);
    sfxWord(ctx, t, tSnap2, 0.55, 'SNAP!', 760, 560, 200, '#ffd93b', 0.14);
    reform(ctx, t);
  });

  // ---------------- 11. Tony returns ----------------
  const tKneel = ws('of', 4) + 0.1, tHeart = ws('heartbreaking?'), tClose = tHeart - 0.1;
  add('return', c10, END + 1, (ctx, t) => {
    const L = LOOK.dawn;
    if (t < tKneel) {
      const k = (t - c10) / (tKneel - c10);
      const cam = { x: lerp(-40, 40, k), y: lerp(-20, 60, k), zoom: lerp(1.05, 1.2, smooth(k)), rot: 0 };
      battlefield(ctx, cam, t, L, { noSmoke: true, crackA: 0.05, sunX: 0, sunA: 0.8 });
      layer(ctx, cam, 1, () => {
        // particles flow in and Tony re-forms (the dust effect in reverse)
        const form = 1 - smooth((t - c10 - 0.1) / 1.6);
        drawFigure(ctx, 'tonyR', pose('stand', { head: lerp(-0.3, 0.1, smooth(k)) }), 0, 700, 760, { t, light: [0, -1], yaw: 0.3, dust: { p: form, dur: 3, ember: '#ffd27a', dz: [0, -1], wind: [-0.4, -0.15], sp: pose('stand', { head: 0.1 }) }, key: 'tret', rimA: 1 });
        fx.glow(ctx, 0, 300, 600, '#fff2c0', 0.4 * form);
        fx.ash(ctx, t, 25, 110, -800, -700, 800, 1000, '#fff0d0', 3, 20, 0.45);
      });
      fx.flash(ctx, 1 - smooth((t - c10) / 0.7), '#fffaf0');
      return;
    }
    if (t < tClose) {
      // he finds the mask
      const k = (t - tKneel) / (tClose - tKneel);
      const cam = { x: lerp(-60, 40, k), y: 340, zoom: lerp(1.5, 1.7, k), rot: 0.01 };
      battlefield(ctx, cam, t, L, { noSmoke: true, crackA: 0.05, sunX: 100, sunA: 0.8 });
      layer(ctx, cam, 1, () => {
        drawFigure(ctx, 'tonyR', blend(pose('look', { head: 0.5 }), pose('kneelLow'), smooth(k * 1.3)), 220, 720, 560, { t, light: [-0.6, -0.8], dir: -1, yaw: 0.9, key: 'tkn' });
        fx.rocks(ctx, 81, 10, -500, 200, 640, 800, '#120c0a', 30, 70);
        maskProp(ctx, -60, 735, 0.95, -0.05, t);
        fx.ash(ctx, t, 26, 80, -600, -300, 600, 900, '#fff0d0', 3, 20, 0.4);
      });
      return;
    }
    // emotional close-up: Tony holds the mask, a tear catches the light
    const k = (t - tClose) / (END - tClose);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); fx.skyGrad(ctx, [[0, '#3a2a3a'], [0.45, '#d08a5a'], [0.6, '#ffcf8a'], [1, '#2a1a14']]); ctx.restore();
    const cam = { x: 0, y: 0, zoom: 1 + 0.07 * k, rot: 0.01 };
    layer(ctx, cam, 0.3, () => { fx.glow(ctx, 380, 300, 900, '#fff0c0', 0.6); fx.ridge(ctx, 91, 700, 200, 0.002, '#5a3a34'); });
    layer(ctx, cam, 1, () => {
      const hp = pose('hold', { head: 0.5, lean: 0.12 });
      drawFigure(ctx, 'tonyR', hp, -140, 2900, 3300, { t, light: [0.75, -0.65], yaw: 1.25, fillA: 0.5, key: 'tclose', rimW: 0.008 });
      const hd = headPos('tonyR', hp, -140, 2900, 3300, 1, 1.25);
      // tear: a small bright drop sliding down the cheek
      const tk = clamp((t - tClose - 0.8) / 2.4);
      if (tk > 0 && tk < 1) { const tx = hd[0] + 118, ty = hd[1] + 40 + tk * 120; fx.glow(ctx, tx, ty, 26, '#ffffff', 0.9 * pulse(tk, 0, 1)); }
      maskProp(ctx, hd[0] + 60, hd[1] + 760, 1.7, -0.35, t, 0.8);
      fx.ash(ctx, t, 27, 80, -600, -900, 600, 900, '#fff0d0', 4, 20, 0.4);
    });
    fx.vignette(ctx, 0.35, '20,8,0');
  }, (ctx, t) => { reform(ctx, t); finalCard(ctx, t, tHeart - 0.1); });

  return S;
}
