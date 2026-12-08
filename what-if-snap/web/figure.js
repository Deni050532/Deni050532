// Original silhouette cast: a 2D skeletal rig rendered as a dark silhouette with
// key + fill rim lights, eye glints, cloth/hair secondary motion and a
// noise-driven "turn to dust" dissolve with stateless particles.
import { W, H, clamp, lerp, fbm, vnoise, hash1, mulberry32, canvas, cached, rgba, hexRGB, wob, TAU } from './core.js';

// Character designs (all original): proportions + light colours + accessories.
export const CAST = {
  tony:    { build: 1.02, head: 1.0, rim: '#ffb054', fill: '#7fa0c0', eye: '#ffd9a0', eyeA: 0.0, hair: 'short', body: '#0c0b0d' },
  cap:     { build: 1.12, head: 1.0, rim: '#8fc3ff', fill: '#2f62ff', eye: '#dff0ff', eyeA: 0.0, hair: 'short', body: '#0a0c12' },
  thor:    { build: 1.15, head: 1.0, rim: '#cfe6ff', fill: '#7a9cff', eye: '#e8f6ff', eyeA: 0.55, hair: 'long', body: '#0b0c12', bolt: true },
  hulk:    { build: 1.85, head: 0.78, rim: '#8dff6a', fill: '#2bd14b', eye: '#d8ffcc', eyeA: 0.0, hair: 'short', body: '#0a0f0a', hunch: 0.22, scaleH: 1.22, armLen: 1.12 },
  peter:   { build: 0.9, head: 1.0, rim: '#ff4a4a', fill: '#9fb4c8', eye: '#ffffff', eyeA: 0.55, hair: 'none', body: '#0d0a0c' },
  strange: { build: 1.0, head: 1.0, rim: '#ff9a2e', fill: '#3d7bff', eye: '#ffe2b8', eyeA: 0.0, hair: 'short', body: '#0b0a0c', coat: 'cloak' },
  panther: { build: 1.05, head: 0.97, rim: '#b98cff', fill: '#7a3dff', eye: '#efe2ff', eyeA: 0.85, hair: 'none', body: '#08070c' },
  wanda:   { build: 0.86, head: 1.0, rim: '#ff2d55', fill: '#b31dff', eye: '#ffd0dc', eyeA: 0.0, hair: 'long', body: '#0d080b', coat: 'long', female: true },
  shuri:   { build: 0.84, head: 1.0, rim: '#46f0ff', fill: '#9b5cff', eye: '#d9fbff', eyeA: 0.0, hair: 'bun', body: '#070b0e', female: true },
  pym:     { build: 0.98, head: 1.0, rim: '#ffd27a', fill: '#38c6ff', eye: '#fff3d0', eyeA: 0.0, hair: 'short', body: '#0c0b0a', coat: 'lab', glasses: true, stoop: 0.06 },
  titan:   { build: 1.6, head: 0.86, rim: '#c06bff', fill: '#ffb347', eye: '#ffd36b', eyeA: 1.0, eyeW: 1.4, hair: 'none', body: '#0a0710', scaleH: 1.0, pads: true },
  tonyR:   { build: 1.0, head: 1.0, rim: '#ffcf8a', fill: '#ff8a3d', eye: '#fff', eyeA: 0.0, hair: 'short', body: '#0e0c0c' },
};

const P0 = { lean: 0, head: 0, crouch: 0, lift: 0, fist: 0.5,
  lsh: 0.05, lab: 0.12, lel: 0.15, rsh: -0.05, rab: 0.12, rel: 0.15,
  lhip: 0.03, lsp: 0.06, lkn: -0.03, rhip: -0.03, rsp: 0.06, rkn: -0.03 };
// 'l' = the character's left side, which is the side nearer the camera when facing screen-right.
export const POSES = {
  stand:   { lsh: 0.08, lab: 0.1, lel: 0.2, rsh: -0.06, rab: 0.1, rel: 0.2, lhip: 0.05, lsp: 0.07, rhip: -0.05, rsp: 0.07 },
  heroic:  { head: -0.06, lab: 0.26, lel: 0.3, rab: 0.26, rel: 0.3, lsh: 0.05, rsh: -0.05, lsp: 0.15, rsp: 0.15, lhip: 0.04, rhip: -0.04 },
  reach:   { lean: 0.2, head: 0.1, crouch: 0.03, lsh: 1.45, lab: 0.06, lel: 0.05, rsh: -0.4, rab: 0.15, rel: 0.5, lhip: 0.45, lkn: -0.42, rhip: -0.3, rkn: -0.15, fist: 0 },
  reachUp: { lean: 0.1, head: -0.25, crouch: 0.02, lsh: 2.25, lab: 0.1, lel: 0.1, rsh: -0.3, rab: 0.15, rel: 0.4, lhip: 0.3, lkn: -0.3, rhip: -0.22, rkn: -0.08, fist: 0 },
  horror:  { lean: -0.1, head: -0.06, lsh: 0.95, lab: 0.32, lel: 1.75, rsh: 0.85, rab: 0.32, rel: 1.8, lsp: 0.12, rsp: 0.12, lkn: -0.1, fist: 0 },
  kneel:   { lean: 0.16, head: 0.3, crouch: 0.22, lhip: 1.45, lkn: -1.5, rhip: -0.1, rkn: -1.7, lsh: 0.45, lel: 0.4, rsh: 0.3, rel: 0.3 },
  kneelLow:{ lean: 0.42, head: 0.42, crouch: 0.24, lhip: 1.5, lkn: -1.55, rhip: -0.1, rkn: -1.7, lsh: 0.95, lab: 0.05, lel: 0.3, rsh: 0.6, rel: 0.4, fist: 0 },
  cast:    { lean: 0.06, lsh: 1.3, lab: 0.22, lel: 0.2, rsh: 1.05, rab: 0.4, rel: 0.35, lsp: 0.2, rsp: 0.2, lhip: 0.12, rhip: -0.12, fist: 0 },
  castUp:  { lean: -0.06, head: -0.18, lsh: 2.1, lab: 0.45, lel: 0.2, rsh: 2.0, rab: 0.5, rel: 0.25, lsp: 0.18, rsp: 0.18, fist: 0 },
  armUp:   { lean: -0.04, head: -0.22, lsh: 3.0, lab: 0.1, lel: 0.08, rsh: 0.1, rab: 0.2, rel: 0.3, lsp: 0.14, rsp: 0.14 },
  crouchH: { lean: 0.5, head: -0.28, crouch: 0.22, lhip: 1.3, lkn: -1.9, rhip: -0.4, rkn: -1.3, lsh: 0.75, lab: 0.35, lel: 0.15, rsh: -0.35, rab: 0.55, rel: 0.3, fist: 0 },
  land:    { lean: 0.6, head: -0.4, crouch: 0.28, lhip: 1.4, lkn: -2.0, rhip: -0.3, rkn: -1.6, lsh: 0.35, lab: 0.15, lel: -0.05, rsh: -0.7, rab: 0.65, rel: 0.2, fist: 0 },
  float:   { head: -0.05, lsh: 0.45, lab: 0.55, lel: 0.3, rsh: 0.45, rab: 0.55, rel: 0.3, lkn: -0.25, rkn: -0.4, lift: 0.05, fist: 0 },
  struggle:{ lean: -0.18, head: -0.35, crouch: 0.06, lsh: 2.2, lab: 0.35, lel: 0.7, rsh: 1.9, rab: 0.4, rel: 0.8, lhip: 0.35, lkn: -0.3, rhip: -0.35, rkn: -0.2, fist: 0 },
  oneKnee: { lean: 0.3, head: 0.05, crouch: 0.2, lhip: 1.3, lkn: -1.4, rhip: -0.15, rkn: -1.6, lsh: 1.35, lab: 0.1, lel: 0.2, rsh: 0.4, rel: 0.6, fist: 0 },
  hold:    { lean: 0.1, head: 0.42, lsh: 0.65, lab: 0.02, lel: 1.45, rsh: 0.6, rab: 0.02, rel: 1.5, fist: 0 },
  look:    { lean: 0.05, head: 0.2, lsh: 0.1, lel: 0.25, rsh: -0.05, rel: 0.3 },
  work:    { lean: 0.12, head: 0.15, lsh: 1.0, lab: 0.1, lel: 0.7, rsh: 1.1, rab: 0.12, rel: 0.6, fist: 0 },
  slump:   { lean: 0.28, head: 0.5, crouch: 0.02, lsh: 0.1, lel: 0.1, rsh: 0.1, rel: 0.1 },
  bracing: { lean: 0.28, head: 0.05, crouch: 0.1, lsh: 1.0, lab: 0.3, lel: 0.6, rsh: 1.1, rab: 0.35, rel: 0.5, lhip: 0.7, lkn: -0.8, rhip: -0.55, rkn: -0.15, lsp: 0.15, rsp: 0.15 },
  point:   { lean: 0.04, lsh: 1.5, lab: 0.15, lel: 0.0, rsh: 0.0, rab: 0.15, rel: 0.3, lsp: 0.12, rsp: 0.12, fist: 0.3 },
};
export function pose(name, extra) { return { ...P0, ...(POSES[name] || {}), ...(extra || {}) }; }
export function blend(a, b, t) {
  const o = {};
  for (const k in P0) o[k] = lerp(a[k] ?? P0[k], b[k] ?? P0[k], t);
  return o;
}
export function walkPose(phase, amt = 1) {
  const s = Math.sin(phase), c = Math.cos(phase);
  return pose('stand', {
    lhip: 0.42 * s * amt, rhip: -0.42 * s * amt,
    lkn: -0.6 * Math.max(0, -c) * amt - 0.08, rkn: -0.6 * Math.max(0, c) * amt - 0.08,
    lsh: -0.38 * s * amt + 0.05, rsh: 0.38 * s * amt - 0.05, lel: 0.3, rel: 0.3,
    lean: 0.06 * amt, lift: 0.012 * Math.abs(c) * amt,
  });
}

// ---------- geometry ----------
function capsule(g, x1, y1, r1, x2, y2, r2) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-6;
  const nx = -dy / L, ny = dx / L;
  g.beginPath();
  g.moveTo(x1 + nx * r1, y1 + ny * r1); g.lineTo(x2 + nx * r2, y2 + ny * r2);
  g.lineTo(x2 - nx * r2, y2 - ny * r2); g.lineTo(x1 - nx * r1, y1 - ny * r1); g.closePath(); g.fill();
  g.beginPath(); g.arc(x1, y1, r1, 0, TAU); g.fill();
  g.beginPath(); g.arc(x2, y2, r2, 0, TAU); g.fill();
}

// 3D skeleton (x = character's left, y down, z = forward), projected with yaw.
export function skeleton(c, p, yaw = 0.95) {
  const b = c.build, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const P = (v) => [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy];   // [screenX, y, depth]
  const add = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
  const crouch = p.crouch + (c.hunch || 0) * 0.08;
  const hip = [0, -0.5 + crouch - (p.lift || 0), 0];
  const lean = p.lean + (c.hunch || 0) + (c.stoop || 0);
  const up = [0, -Math.cos(lean), Math.sin(lean)];
  const tl = 0.3;
  const neck = add(hip, up, tl);
  const al = c.armLen || 1, ua = 0.17 * al, fa = 0.155 * al;
  const limbDir = (pitch, ab, side) => [Math.sin(ab) * side, Math.cos(pitch) * Math.cos(ab), Math.sin(pitch) * Math.cos(ab)];
  const arm = (side, pitch, ab, el) => {
    const sh = add(add(neck, up, -0.035), [side, 0, 0], 0.105 * b);
    const d1 = limbDir(pitch + lean * 0.3, ab, side), elb = add(sh, d1, ua);
    const d2 = limbDir(pitch + el + lean * 0.3, ab * 0.6, side), wr = add(elb, d2, fa);
    const hd = add(wr, d2, 0.05);
    return { sh: P(sh), el: P(elb), wr: P(wr), hd: P(hd), d2: P(d2) };
  };
  const leg = (side, pitch, sp, kn) => {
    const hp = add(hip, [side, 0, 0], 0.05 * b);
    const d1 = limbDir(pitch, sp, side), kne = add(hp, d1, 0.25);
    const d2 = limbDir(pitch + kn, sp * 0.5, side), an = add(kne, d2, 0.245);
    const toe = add(an, [0, 0, 1], 0.08);
    return { hp: P(hp), kn: P(kne), an: P(an), toe: P(toe) };
  };
  const headA = lean * 0.6 + p.head;
  const hu = [0, -Math.cos(headA), Math.sin(headA)];
  const hc = add(neck, hu, 0.088);
  const torso = [];
  const prof = [[0, 0.085, 0.06, -0.01], [0.2, 0.08, 0.056, 0], [0.45, 0.072, 0.053, 0.006], [0.7, 0.096, 0.068, 0.02],
                [0.85, 0.12, 0.07, 0.022], [0.95, 0.122, 0.062, 0.008], [1.04, 0.045, 0.04, 0]];
  for (const [s, w, d, fz] of prof) {
    const wf = c.female && s > 0.5 && s < 0.98 ? 0.9 : (c.female && s < 0.3 ? 1.06 : 1);
    const pt = add(hip, up, tl * s);
    const ctr = P([0, pt[1], pt[2] + fz * b]);
    const e = Math.hypot(w * b * wf * cy, d * b * sy);
    torso.push([ctr[0], ctr[1], e]);
  }
  const L = { arm: arm(1, p.lsh, p.lab, p.lel), leg: leg(1, p.lhip, p.lsp, p.lkn) };
  const R = { arm: arm(-1, p.rsh, p.rab, p.rel), leg: leg(-1, p.rhip, p.rsp, p.rkn) };
  const near = sy >= 0 ? L : R;
  return { hip: P(hip), neck: P(neck), hc: P(hc), headA, yaw, cy, sy, torso, L, R, near, lean, b };
}

function drawShape(g, c, p, S, t, seed) {
  const b = c.build, sy = S.sy, cy = S.cy;
  for (const side of [S.L, S.R]) {
    const Lg = side.leg;
    capsule(g, Lg.hp[0], Lg.hp[1], 0.058 * b, Lg.kn[0], Lg.kn[1], 0.037 * b);
    capsule(g, Lg.kn[0], Lg.kn[1], 0.037 * b, Lg.an[0], Lg.an[1], 0.024 * b);
    const cx = lerp(Lg.kn[0], Lg.an[0], 0.3), cyy = lerp(Lg.kn[1], Lg.an[1], 0.3);
    g.beginPath(); g.arc(cx, cyy, 0.039 * b, 0, TAU); g.fill();
    capsule(g, Lg.an[0], Lg.an[1] + 0.005, 0.022 * b, Lg.toe[0], Lg.toe[1] + 0.012, 0.014 * b);
  }
  // torso outline (smooth through projected cross-sections)
  const T = S.torso;
  const left = T.map(([x, y, e]) => [x - e, y]), right = T.map(([x, y, e]) => [x + e, y]).reverse();
  const pts = [...left, ...right];
  g.beginPath(); g.moveTo((pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], n = pts[(i + 1) % pts.length];
    g.quadraticCurveTo(a[0], a[1], (a[0] + n[0]) / 2, (a[1] + n[1]) / 2);
  }
  g.closePath(); g.fill();
  g.beginPath(); g.ellipse(S.hip[0], S.hip[1] + 0.015, T[0][2] * 1.02, 0.055, 0, 0, TAU); g.fill();
  if (c.pads) for (const A of [S.L.arm, S.R.arm]) { g.beginPath(); g.ellipse(A.sh[0], A.sh[1] - 0.005, 0.062, 0.045, 0, 0, TAU); g.fill(); }
  for (const side of [S.L, S.R]) {
    const A = side.arm;
    const bb = Math.min(b, 1.45);
    g.beginPath(); g.arc(A.sh[0], A.sh[1] + 0.008, 0.046 * bb, 0, TAU); g.fill();     // deltoid
    capsule(g, A.sh[0], A.sh[1], 0.043 * bb, A.el[0], A.el[1], 0.031 * bb);
    capsule(g, A.el[0], A.el[1], 0.034 * bb, A.wr[0], A.wr[1], 0.023 * bb);
    const fr = 0.031 * b * (0.85 + 0.3 * p.fist);
    const ang = Math.atan2(A.d2[1], A.d2[0]) - Math.PI / 2;
    g.beginPath(); g.ellipse(A.hd[0], A.hd[1], fr * 0.85, fr * (1.35 - 0.35 * p.fist), ang, 0, TAU); g.fill();
  }
  // neck + head
  capsule(g, S.neck[0], S.neck[1] + 0.012, 0.032 * Math.min(b, 1.3), S.hc[0], S.hc[1] + 0.03, 0.027 * Math.min(b, 1.3));
  const hr = 0.058 * c.head * (b > 1.4 ? 1.05 : 1);
  g.save(); g.translate(S.hc[0], S.hc[1]); g.rotate(S.headA * sy);
  g.beginPath(); g.ellipse(0, 0, hr * (0.86 + 0.08 * sy), hr * 1.12, 0, 0, TAU); g.fill();
  // jaw + nose lean toward facing direction (only as strong as the profile is)
  const f = sy;
  g.beginPath(); g.moveTo(-hr * 0.75, hr * 0.15); g.quadraticCurveTo(-hr * 0.2 + hr * 0.4 * f, hr * 1.38, hr * (0.35 + 0.6 * f), hr * 0.62);
  g.lineTo(hr * (0.3 + 0.6 * f), 0); g.closePath(); g.fill();
  if (f > 0.35) { g.beginPath(); g.moveTo(hr * 0.84, -hr * 0.15); g.lineTo(hr * (0.86 + 0.2 * f), hr * 0.14); g.lineTo(hr * 0.84, hr * 0.32); g.fill(); }
  const wind = wob(t, seed, 1.3) * 0.5 + 0.6;
  if (c.hair === 'long') {
    g.beginPath(); g.moveTo(hr * 0.5, -hr * 1.05);
    g.quadraticCurveTo(-hr * 1.3, -hr * 1.35, -hr * (1.2 + 0.3 * wind), hr * 0.6);
    g.quadraticCurveTo(-hr * (1.5 + 0.5 * wind), hr * 2.2, -hr * (1.1 + 0.9 * wind), hr * 3.1);
    g.quadraticCurveTo(-hr * 0.5, hr * 1.9, -hr * 0.1, hr * 0.6);
    g.closePath(); g.fill();
    g.beginPath(); g.ellipse(-hr * 0.05, -hr * 0.45, hr * 1.02, hr * 0.85, -0.15, 0, TAU); g.fill();
  } else if (c.hair === 'bun') {
    g.beginPath(); g.arc(-hr * 0.45, -hr * 1.1, hr * 0.52, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-hr * 0.1, -hr * 0.55, hr * 1.0, hr * 0.72, 0, 0, TAU); g.fill();
  } else if (c.hair === 'short') {
    g.beginPath(); g.ellipse(-hr * 0.1, -hr * 0.5, hr * 1.0, hr * 0.8, -0.2, 0, TAU); g.fill();
  }
  g.restore();
  if (c.coat) {
    const sL = S.L.arm.sh, sR = S.R.arm.sh;
    const topY = Math.min(sL[1], sR[1]) + 0.01;
    const xl = Math.min(sL[0], sR[0]), xr = Math.max(sL[0], sR[0]);
    const hemY = topY + (c.coat === 'lab' ? 0.52 : 0.68);
    const fl = (k) => wob(t * 1.1, seed + k, 1.7);
    const back = (c.coat === 'cloak' ? -0.09 - 0.07 * wind : -0.03) * sy;
    const spread = c.coat === 'cloak' ? 0.11 : 0.06;
    g.beginPath(); g.moveTo(xl, topY);
    g.quadraticCurveTo(xl - spread + back, topY + 0.3, xl - spread * 1.2 + back * 1.8 + fl(1) * 0.03, hemY);
    const n = 7;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      g.lineTo(lerp(xl - spread * 1.2 + back * 1.8, xr + spread * 0.6, u) + fl(i + 2) * 0.02, hemY + Math.sin(u * 9 + t * 4 + seed) * 0.012 - u * 0.04 * sy);
    }
    g.quadraticCurveTo(xr + spread * 0.5, topY + 0.25, xr, topY);
    g.closePath(); g.fill();
  }
}

// noise grid used for the dust field (figure-local, stable across zoom)
const DG = cached('dustgrid', () => {
  const nx = 160, ny = 210, a = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = fbm(i * 0.11, j * 0.11, 5.5, 4);
  let mn = 1, mx = 0; for (const v of a) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  for (let k = 0; k < a.length; k++) a[k] = (a[k] - mn) / (mx - mn);
  return { nx, ny, a };
});
function dustField(u, v, dz) {
  // u in [-1,1], v in [-1.4,0.2]
  const gi = clamp((u + 1) / 2 * (DG.nx - 2), 0, DG.nx - 2), gj = clamp((v + 1.4) / 1.6 * (DG.ny - 2), 0, DG.ny - 2);
  const i = gi | 0, j = gj | 0, fx = gi - i, fy = gj - j, A = DG.a, n = DG.nx;
  const nz = A[j * n + i] * (1 - fx) * (1 - fy) + A[j * n + i + 1] * fx * (1 - fy) + A[(j + 1) * n + i] * (1 - fx) * fy + A[(j + 1) * n + i + 1] * fx * fy;
  const dir = dz || [0.35, -0.9];            // default: sweeps from feet/hands upward-ish
  const L = Math.hypot(dir[0], dir[1]);
  const proj = ((u * dir[0] + (v + 0.55) * dir[1]) / L) * 0.62 + 0.5;
  return clamp(0.55 * nz + 0.45 * proj);
}

// ---------- main draw ----------
// opts: dir(±1), light:[lx,ly] screen-space unit, rimA, fillA, alpha, dust:{p, dz, t0, dur}, glow, eyes, ghost
export function drawFigure(ctx, id, p, x, y, size, opts = {}) {
  const c = CAST[id]; const t = opts.t || 0; const seed = opts.seed || (id.length * 17);
  const dir = opts.dir || 1;
  const hs = c.scaleH || 1;
  const m = ctx.getTransform();
  const F = new DOMMatrix().translate(x, y).scale(size * hs * dir, size * hs);
  const M = m.multiply(F);
  // screen bbox of local rect
  const pts = [[-1, -1.38], [1, -1.38], [1, 0.12], [-1, 0.12]].map(([u, v]) => M.transformPoint(new DOMPoint(u, v)));
  let x0 = Math.min(...pts.map(q => q.x)), x1 = Math.max(...pts.map(q => q.x));
  let y0 = Math.min(...pts.map(q => q.y)), y1 = Math.max(...pts.map(q => q.y));
  x0 = Math.max(Math.floor(x0), -40); y0 = Math.max(Math.floor(y0), -40);
  x1 = Math.min(Math.ceil(x1), W + 40); y1 = Math.min(Math.ceil(y1), H + 40);
  if (x1 <= x0 || y1 <= y0) return null;
  const cw = x1 - x0, ch = y1 - y0;
  const sizePx = Math.hypot(M.a, M.b);           // pixels per local unit
  const S = skeleton(c, p, opts.yaw ?? 0.95);
  const tag = opts.key || id;
  // 1) mask
  const [mc, mg] = canvas('fm_' + tag, cw, ch);
  mg.setTransform(new DOMMatrix().translate(-x0, -y0).multiply(M));
  mg.fillStyle = '#fff';
  drawShape(mg, c, p, S, t, seed);
  // 2) composite body + rims
  const [oc, og] = canvas('fo_' + tag, cw, ch);
  og.drawImage(mc, 0, 0);
  og.globalCompositeOperation = 'source-in';
  const top = M.transformPoint(new DOMPoint(0, -1)), bot = M.transformPoint(new DOMPoint(0, 0));
  const grd = og.createLinearGradient(top.x - x0, top.y - y0, bot.x - x0, bot.y - y0);
  const bc = hexRGB(c.body);
  grd.addColorStop(0, `rgb(${bc[0] + 14},${bc[1] + 14},${bc[2] + 20})`);
  grd.addColorStop(1, c.body);
  og.fillStyle = grd; og.fillRect(0, 0, cw, ch);
  og.globalCompositeOperation = 'source-over';
  const L = opts.light || [0.8, -0.6];
  const rw = clamp(sizePx * (opts.rimW || 0.0105), 1.5, 34);
  const rimLayer = (col, a, lx, ly, w, key) => {
    const [rc, rg] = canvas('fr_' + key + tag, cw, ch);
    rg.drawImage(mc, 0, 0);
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = col; rg.fillRect(0, 0, cw, ch);
    rg.globalCompositeOperation = 'destination-out';
    rg.drawImage(mc, -lx * w, -ly * w);
    rg.drawImage(mc, -lx * w * 0.5, -ly * w * 0.5 + 1);
    og.globalAlpha = a; og.globalCompositeOperation = 'lighter'; og.drawImage(rc, 0, 0);
    og.globalAlpha = 1; og.globalCompositeOperation = 'source-over';
    return rc;
  };
  const rimA = opts.rimA ?? 1;
  const rc = rimLayer(opts.rimCol || c.rim, rimA, L[0], L[1], rw, 'k');
  if ((opts.fillA ?? 0.45) > 0) rimLayer(opts.fillCol || c.fill, (opts.fillA ?? 0.45) * rimA, -L[0] * 0.9, -L[1] * 0.4 + 0.3, rw * 0.7, 'f');
  // inner form line on the near arm and leg (separates limbs from the torso)
  og.save(); og.setTransform(new DOMMatrix().translate(-x0, -y0).multiply(M));
  og.globalCompositeOperation = 'source-atop';
  og.strokeStyle = rgba(c.rim, 0.22 * rimA); og.lineWidth = 2.2 / sizePx; og.lineCap = 'round';
  for (const seg of [[S.near.arm.sh, S.near.arm.el, S.near.arm.wr], [S.near.leg.hp, S.near.leg.kn, S.near.leg.an]]) {
    og.beginPath(); og.moveTo(seg[0][0], seg[0][1]); og.lineTo(seg[1][0], seg[1][1]); og.lineTo(seg[2][0], seg[2][1]); og.stroke();
  }
  og.restore();
  // eyes
  const eyeA = (opts.eyes ?? 1) * c.eyeA;
  if (eyeA > 0.01) {
    og.save(); og.setTransform(new DOMMatrix().translate(-x0, -y0).multiply(M));
    og.translate(S.hc[0], S.hc[1]); og.rotate(S.headA * S.sy);
    const hr = 0.058 * c.head, ew = (c.eyeW || 1) * hr * 0.26 * (opts.eyeOpen ?? 1);
    og.globalCompositeOperation = 'lighter';
    for (const [ex, k] of [[hr * (0.12 + 0.55 * S.sy), 1], [hr * (-0.5 + 0.55 * S.sy), 1 - 0.6 * S.sy]]) {
      og.fillStyle = rgba(c.eye, eyeA * k);
      og.beginPath(); og.ellipse(ex, -hr * 0.12, hr * (sizePx > 2000 ? 0.13 : 0.2), Math.max(0.0005, ew * (sizePx > 2000 ? 0.22 : 0.5)), -0.15, 0, TAU); og.fill();
    }
    og.restore();
  }
  if (c.glasses) {
    og.save(); og.setTransform(new DOMMatrix().translate(-x0, -y0).multiply(M));
    og.translate(S.hc[0], S.hc[1]); og.rotate(S.headA * S.sy);
    const hr = 0.058 * c.head;
    og.globalCompositeOperation = 'lighter'; og.strokeStyle = rgba('#ffe8b0', 0.7 * rimA); og.lineWidth = 1.6 / sizePx;
    og.beginPath(); og.moveTo(hr * 0.2, -hr * 0.12); og.lineTo(hr * 0.95, -hr * 0.12); og.stroke();
    og.restore();
  }
  // 3) dust dissolve (per-pixel, figure-local noise so the pattern is stable)
  const dust = opts.dust;
  if (dust && dust.p > 0) {
    const img = og.getImageData(0, 0, cw, ch); const d = img.data;
    const inv = new DOMMatrix().translate(-x0, -y0).multiply(M).inverse();
    const band = 0.09, th = dust.p * (1 + band);
    const ember = hexRGB(dust.ember || '#ff8a3a');
    const hsInv = 1;
    for (let py = 0; py < ch; py += 1) {
      let u = inv.a * 0 + inv.c * py + inv.e, v = inv.b * 0 + inv.d * py + inv.f;
      for (let px = 0; px < cw; px++, u += inv.a, v += inv.b) {
        const k = (py * cw + px) * 4;
        if (d[k + 3] === 0) continue;
        const f = dustField(u * hsInv, v, dust.dz);
        if (f < th - band) { d[k + 3] = 0; continue; }
        if (f < th) {
          const e = 1 - (th - f) / band;      // 0 at gone edge .. 1 at solid edge
          const g2 = Math.sin(e * Math.PI);
          d[k] = Math.min(255, d[k] + ember[0] * g2 * 1.2); d[k + 1] = Math.min(255, d[k + 1] + ember[1] * g2); d[k + 2] = Math.min(255, d[k + 2] + ember[2] * g2 * 0.8);
          d[k + 3] = d[k + 3] * (0.35 + 0.65 * e);
        }
      }
    }
    og.putImageData(img, 0, 0);
  }
  // 4) put on screen
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = opts.alpha ?? 1;
  if (opts.ghost) ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(oc, x0, y0);
  ctx.restore();
  if (dust && dust.p > 0 && dust.particles !== false) dustParticles(ctx, id, p, x, y, size * hs, dir, dust, t, seed, opts.yaw ?? 0.95);
  return { S, M, x0, y0, sizePx };
}

// ---------- stateless dust particles ----------
function sampleFigure(id, p, dir, dust, seed, yaw) {
  return cached(`dust_${id}_${seed}_${dust.n || 900}_${(dust.dz || []).join(',')}_${yaw}`, () => {
    const c = CAST[id]; const S = skeleton(c, p, yaw);
    const sz = 360, cw = 760, ch = 560;
    const [mc, mg] = canvas('px_sample', cw, ch);
    mg.setTransform(sz, 0, 0, sz, cw / 2, ch - 40);
    mg.fillStyle = '#fff'; drawShape(mg, c, p, S, 0, seed);
    const data = mg.getImageData(0, 0, cw, ch).data;
    const rnd = mulberry32(seed * 7 + 3), out = [];
    let tries = 0; const N = dust.n || 900;
    while (out.length < N && tries < N * 60) {
      tries++;
      const px = (rnd() * cw) | 0, py = (rnd() * ch) | 0;
      if (data[(py * cw + px) * 4 + 3] < 128) continue;
      const u = (px - cw / 2) / sz, v = (py - (ch - 40)) / sz;
      out.push({ u, v, f: dustField(u, v, dust.dz), r1: rnd(), r2: rnd(), r3: rnd() });
    }
    return out;
  });
}
export function dustParticles(ctx, id, p, x, y, size, dir, dust, t, seed, yaw = 0.95) {
  // dust.sp: fixed pose to sample from when the figure's pose changes during the
  // shot, so every render worker builds the same particle set
  const P = sampleFigure(id, dust.sp || p, dir, dust, seed, yaw);
  const band = 0.09;
  const wind = dust.wind || [0.55, -0.22];
  const col = hexRGB(dust.ember || '#ff8a3a');
  const ash = dust.ash || [70, 62, 60];
  ctx.save();
  for (const q of P) {
    const birth = (q.f + band * 0.4) / (1 + band);       // in progress units
    const age = (dust.p - birth) * (dust.dur || 2.5);      // seconds since freed
    if (age <= 0) continue;
    const life = 1.6 + q.r1 * 2.2; if (age > life) continue;
    const k = age / life;
    const sw = Math.sin(age * (2 + q.r2 * 3) + q.r3 * 6) * 0.04 * age;
    const lu = q.u * dir + (wind[0] * (0.5 + q.r1) * age + sw) * 1;
    const lv = q.v + wind[1] * (0.4 + q.r2) * age - 0.05 * age * age * (q.r3 - 0.3);
    const px = x + lu * size, py = y + lv * size;
    const s = (0.0035 + q.r3 * 0.006) * size * (1 - k * 0.5);
    const hot = Math.max(0, 1 - age * 1.8);
    const a = (1 - k) * (0.55 + 0.45 * q.r2);
    const r = lerp(ash[0], col[0], hot), g = lerp(ash[1], col[1], hot), b = lerp(ash[2], col[2], hot);
    ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a})`;
    ctx.fillRect(px - s / 2, py - s / 2, s, s * (0.6 + q.r1));
  }
  ctx.restore();
}

export function headPos(id, p, x, y, size, dir = 1, yaw = 0.95) {
  const c = CAST[id], S = skeleton(c, p, yaw), hs = c.scaleH || 1;
  return [x + S.hc[0] * size * hs * dir, y + S.hc[1] * size * hs];
}
export function handPos(id, p, x, y, size, dir = 1, which = 'L', yaw = 0.95) {
  const c = CAST[id], S = skeleton(c, p, yaw), hs = c.scaleH || 1;
  const h = which === 'L' ? S.L.arm.hd : S.R.arm.hd;
  return [x + h[0] * size * hs * dir, y + h[1] * size * hs];
}
