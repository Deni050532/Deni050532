// ULTIMATE cast: six articulated animals (two-bone legs with IK), plus props. Same drawing language: plum ink, round shapes, ringed eyes. All original designs.
import { clamp, lerp, TAU, hash1, smooth, easeOut } from './core.js';
import { INK } from './engine.js';
import * as C from './cast.js';
import { tube } from './cast2.js';
const { ink, rr, circ, ell, pth, eyes, mouth, blinkAt, sweat } = C;
const SPEC = {
  tiger: { fur: '#f58a2c', dk: '#d06a18', lt: '#fff1dc', paw: 1, w: 74 },
  jaguar: { fur: '#e2a63a', dk: '#b97f22', lt: '#fbe6b4', paw: 1, w: 72, scarf: '#0f8b93' },
  panther: { fur: '#2b2f45', dk: '#1b1d2e', lt: '#4b526e', paw: 1, w: 68, scarf: '#2f9fe0' },
  ram: { fur: '#f1ead8', dk: '#cfc4a8', lt: '#d9b98a', leg: '#8a6a48', paw: 0, w: 60 },
  longhorn: { fur: '#a3482a', dk: '#7a3220', lt: '#f7ead2', paw: 0, w: 76 },
  colt: { fur: '#dde4f0', dk: '#b3bdd2', lt: '#ffffff', paw: 0, w: 58, mane: '#2456b8', mane2: '#4a7be0' },
  horse: { mane: '#ff7a1f', mane2: '#ff9a4a', fur: '#9a5a30', dk: '#74401f', lt: '#f3d9b0', paw: 0, w: 58 },
};
const bone = (g, hx, hy, fx, fy, L, bend, w, col, o = 24) => { const dx = fx - hx, dy = fy - hy, D = clamp(Math.hypot(dx, dy), 30, 2 * L - 2), a = Math.atan2(dy, dx), q = Math.acos(D / (2 * L)) * bend, kx = hx + Math.cos(a - q) * L, ky = hy + Math.sin(a - q) * L, ex = hx + Math.cos(a) * D, ey = hy + Math.sin(a) * D; tube(g, [[hx, hy], [kx, ky], [ex, ey]], w, col, o); return [ex, ey, Math.atan2(ey - ky, ex - kx)]; };
export function quad(g, o) {
  const k = o.kind === 'colt' ? 'horse' : o.kind, S = SPEC[o.kind], cat = S.paw, t = o.t || 0, sd = o.seed || 0, run = o.run, ph = (run || 0) * TAU, mv = run !== undefined, cr = o.crouch || 0, rear = o.rear || 0, buck = o.buck || 0, leap = o.leap || 0, horse = k === 'horse';
  const br = Math.sin(t * 2.8 + sd) * 6, lift = (mv ? Math.sin(ph * 2) * 24 - 14 : br) + cr * 120 - leap * 30, A = (mv ? Math.sin(ph + .5) * .1 : 0) - rear * .95 + buck * .8 + (o.pitch || 0), px = rear ? -190 : buck ? 200 : 0, py = -300 + lift, H = horse ? 390 : 300;
  const up = horse ? -90 : 0; const R = (x, y) => { const X = x - px, Y = y + up + lift - (py + up); return [px + X * Math.cos(A) - Y * Math.sin(A), py + up + X * Math.sin(A) + Y * Math.cos(A)]; };
  g.save(); const sq = o.squash || 0; g.scale(1 + sq * .3, 1 - sq * .3);
  const leg = (hx, p, col, near) => {
    const fr = hx > 0, h = R(hx, -300), L = horse ? 208 : 162; let fx = hx + (near ? 14 : -14), fy = 0; const a = ph + p;
    if (mv) { fx = hx + Math.cos(a) * 165; fy = -Math.max(0, Math.sin(a)) * 130 - Math.max(0, -Math.sin(ph * 2)) * 20; }
    if (cr) fx += (fr ? 70 : -10) * cr;
    if (rear && fr) { fx = h[0] + 130 + 46 * Math.sin(t * 12 + p); fy = h[1] + 120 + 60 * Math.cos(t * 12 + p); }
    if (buck && !fr) { fx = lerp(fx, h[0] - 250 + 60 * Math.sin(t * 15 + p), clamp(buck * 1.5)); fy = lerp(fy, h[1] - 40 + 40 * Math.cos(t * 15 + p), clamp(buck * 1.5)); }
    if (leap) { fx = lerp(fx, h[0] + (fr ? 235 : -225) + (near ? 0 : 40), leap); fy = lerp(fy, h[1] + (fr ? 40 : 110) + Math.sin(t * 9 + p) * 14, leap); }
    if (o.fl4) { fx = h[0] + 190 * Math.sin(t * 16 + p * 2); fy = h[1] + 210 + 50 * Math.cos(t * 19 + p); }
    if (o.paw && fr && near) { const q = ((o.paw % 1) + 1) % 1; fx = hx + (q < .35 ? lerp(-40, 150, q / .35) : lerp(150, -40, (q - .35) / .65)); fy = q < .35 ? -90 * Math.sin(q / .35 * Math.PI) : 0; }
    const [ex, ey, an] = bone(g, h[0], h[1], fx, fy - 24, L, fr ? 1 : -1, S.w * (near ? 1 : .94), col);
    g.save(); g.translate(ex, ey); if (!cat) { g.rotate(clamp(an - Math.PI / 2, -1.2, 1.2) * .8); pth(g, [[-S.w * .55, -20], [S.w * .55, -20], [S.w * .72, 26], [-S.w * .62, 26]]); ink(g, '#3d2a26', 12); }
    else { ell(g, 16, 6, S.w * .78, 32); ink(g, k === 'tiger' ? S.lt : col, 12); if (o.claws && fr) for (const q of [0, 26, 50]) { pth(g, [[q, 4], [q + 34, 20], [q + 4, 28]]); ink(g, '#fff', 6); } } g.restore();
  };
  const inB = fn => { g.save(); g.translate(px, py + up); g.rotate(A); g.translate(-px, -(py + up) + lift + up); fn(); g.restore(); };
  const lg = S.leg || S.fur, ld = S.leg ? '#6e5236' : S.dk;
  // tail
  inB(() => { const w = Math.sin(t * 5 + sd) * 50, tw = o.tail === 'puff' ? 1.7 : 1;
    if (cat) { const e = [-520 + (o.tail === 'tuck' ? 330 : 0), o.tail === 'tuck' ? -90 : -590 + w]; for (const [c, q] of [[INK, 70 * tw], [S.fur, 46 * tw]]) { g.beginPath(); g.moveTo(-270, -400); g.bezierCurveTo(-420, -340, -480, -440, ...e); g.strokeStyle = c; g.lineWidth = q; g.lineCap = 'round'; g.stroke(); } if (k !== 'panther') { circ(g, e[0], e[1], 25 * tw); g.fillStyle = INK; g.fill(); } }
    else if (horse) { pth(g, [[-270, -430], [-420, -470, -520 + w * .4, -300], [-560, -180 + w, -470, -90 + w], [-440, -190, -400, -230], [-390, -120, -340, -110 + w * .5], [-340, -280, -250, -340]]); ink(g, S.mane, 13); }
    else if (k === 'longhorn') { tube(g, [[-280, -420], [-400, -420, -420 + w * .5, -190]], 18, S.fur, 20); ell(g, -422 + w * .5, -170, 28, 48); ink(g, '#3d2a26', 11); }
    else { circ(g, -290, -430, 58); ink(g, S.fur); } });
  leg(-190, 2.4, ld, 0); leg(195, 5.4, ld, 0);
  inB(() => {
    const B = k === 'ram' ? () => { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, r = 1 + (i % 2 ? .02 : .13); g.lineTo(-10 + Math.cos(a) * 310 * r, -400 + Math.sin(a) * 190 * r); } g.closePath(); } : k === 'longhorn' ? () => pth(g, [[-320, -330], [-330, -560, -130, -540], [60, -560, 180, -640], [390, -600, 330, -300], [260, -190, 40, -200], [-240, -170, -320, -330]]) : horse ? () => pth(g, [[-290, -350], [-310, -540, -120, -520], [60, -480, 170, -560], [350, -540, 300, -320], [220, -220, 40, -240], [-220, -190, -290, -350]]) : () => pth(g, [[-300, -330], [-320, -540, -120, -520], [80, -490, 220, -560], [370, -480, 280, -260], [120, -190, -60, -230], [-250, -190, -300, -330]]);
    B(); g.fillStyle = S.fur; g.fill(); g.save(); B(); g.clip();
    if (k === 'tiger') { g.fillStyle = S.lt; ell(g, 20, -200, 260, 62); g.fill(); g.fillStyle = '#241f2b'; for (let i = 0; i < 6; i++) { const x = -250 + i * 78; pth(g, [[x, -590], [x + 46, -590], [x + 34, -440, x + 2 + i * 3, -330 - (i % 2) * 40], [x + 4, -450, x, -590]]); g.fill(); } }
    if (k === 'jaguar') for (let i = 0; i < 16; i++) { const x = -260 + (i % 6) * 95 + (i > 5) * 40, y = -480 + Math.floor(i / 6) * 95; circ(g, x, y, 25); g.strokeStyle = '#3d2413'; g.lineWidth = 15; g.setLineDash([30, 14]); g.stroke(); g.setLineDash([]); }
    if (k === 'panther') { g.fillStyle = 'rgba(80,150,220,.28)'; ell(g, -40, -520, 260, 54); g.fill(); }
    if (k === 'longhorn') { g.fillStyle = S.lt; ell(g, -60, -430, 110, 90, .4); g.fill(); ell(g, 170, -250, 130, 70); g.fill(); ell(g, -260, -520, 70, 60); g.fill(); }
    if (k === 'ram') { g.strokeStyle = '#cfc4a8'; g.lineWidth = 11; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-220 + (i % 5) * 100 + (i > 4) * 50, -460 + (i > 4) * 90, 34, .3, 3); g.stroke(); } }
    g.fillStyle = 'rgba(30,10,50,.17)'; g.fillRect(-500, -285, 1000, 200); g.restore(); B(); ink(g);
    const band = (c1, c2) => { pth(g, [[-90, -532], [70, -520], [78, -250], [-96, -240]]); ink(g, c1, 12); g.fillStyle = c2; g.fillRect(-88, -276, 160, 24); };
    if (horse) band(S.mane === '#ff7a1f' ? '#17305f' : '#2456b8', S.mane === '#ff7a1f' ? '#ff7a1f' : '#fff'); if (k === 'longhorn') band('#17305f', '#d8232f'); if (k === 'ram') band('#1f55c0', '#ffc531');
    if (o.rider) { g.save(); g.translate(-20, -520); o.rider(g); g.restore(); }
  });
  leg(-165, 0, lg, 1); leg(225, 3, lg, 1);
  // head: keeps mostly upright, faces the lens
  const hp = R(cat ? 285 : horse ? 400 : 330, cat ? -600 : horse ? -900 : k === 'ram' ? -590 : -570), hl = o.hl || 0;
  if (horse) { const n1 = R(130, -540), n2 = R(300, -400); const a = [hp[0] - 90, hp[1] - 20], b = [hp[0] + 60, hp[1] + 90]; pth(g, [n1, [lerp(n1[0], a[0], .4) - 30, lerp(n1[1], a[1], .5), ...a], b, [lerp(n2[0], b[0], .5) - 10, lerp(n2[1], b[1], .5), ...n2]]); ink(g, S.fur); const w = Math.sin(t * 9 + sd) * 16; for (let i = 0; i < 5; i++) { const q = i / 4, x = lerp(n1[0] + 10, a[0], q), y = lerp(n1[1], a[1] - 60, q); pth(g, [[x + 60, y - 30], [x - 60, y - 90 + w, x - 150, y + 10 + w], [x - 80, y + 40, x + 20, y + 56]]); ink(g, i % 2 ? S.mane2 : S.mane, 12); } }
  g.save(); g.translate(hp[0] + (o.hx || 0), hp[1] + hl); g.rotate((o.tilt || 0) + (mv ? Math.sin(ph * 2) * .05 : Math.sin(t * 2 + sd) * .025)); const hs = (o.hs || 1) * (1 + (o.roar || 0) * .08); g.scale(hs, hs); head(g, o, S, k, t); if (o.headOver) o.headOver(g); g.restore();
  if (o.over) o.over(g); g.restore();
}
function head(g, o, S, k, t) {
  const L = o.look || [.2, 0], roar = o.roar || 0, sd = o.seed || 0, F = { eye: o.eye || 1, look: L, brow: o.brow ?? .8, browY: o.browY, squint: o.squint, dart: o.dart, t, seed: sd, blink: Math.max(o.blink || 0, (o.eye || 1) > 1.3 ? 0 : blinkAt(t, sd)) }, yw = L[0] * 20, pt = L[1] * 10;
  const face = (x, y, r) => { if (C.FACES.on) { const m = g.getTransform(); C.FACES.list.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, r * Math.hypot(m.a, m.b)]); } }; face(0, 0, 120);
  if (S.paw) {
    for (const d of [-1, 1]) { circ(g, d * 142, -146, 58); ink(g, S.fur); circ(g, d * 142, -146, 30); g.fillStyle = k === 'panther' ? '#6a7294' : S.lt; g.fill(); }
    const H = () => pth(g, [[-195, 0], [-205, -180, 0, -184], [205, -180, 195, 0], [215, 90, 130, 120], [0, 190, -130, 120], [-215, 90, -195, 0]]);
    H(); g.fillStyle = S.fur; g.fill(); g.save(); H(); g.clip();
    if (k === 'tiger') { g.fillStyle = S.lt; for (const d of [-1, 1]) { ell(g, d * 170, 70, 80, 74); g.fill(); ell(g, d * 78, -122, 44, 26); g.fill(); } g.fillStyle = '#241f2b'; pth(g, [[-24, -190], [24, -190], [0, -96]]); g.fill(); for (const d of [-1, 1]) { pth(g, [[d * 60, -190], [d * 96, -176], [d * 44, -128]]); g.fill(); for (const y of [-30, 26]) { pth(g, [[d * 210, y - 18], [d * 210, y + 20], [d * 128, y + 8]]); g.fill(); } } }
    if (k === 'jaguar') { g.fillStyle = '#3d2413'; for (const [x, y] of [[0, -150], [-50, -140], [50, -140], [-160, -20], [160, -20], [-150, 40], [150, 40], [-100, -160], [100, -160]]) { circ(g, x, y, 11); g.fill(); } }
    g.fillStyle = 'rgba(30,10,50,.12)'; g.fillRect(100, -200, 140, 400); g.restore(); H(); ink(g);
    g.save(); g.translate(yw, pt); const my = 62;
    if (roar > .05) { const h = 34 + 92 * roar, M = () => rr(g, -92, my - 14, 184, h + 34, 58); M(); g.fillStyle = '#5e1326'; g.fill(); g.save(); g.clip(); g.fillStyle = '#e8657e'; ell(g, 0, my + h, 62, 34); g.fill(); g.restore(); M(); ink(g); for (const d of [-1, 1]) { pth(g, [[d * 74, my - 4], [d * 56, my + 50], [d * 36, my - 4]]); ink(g, '#fff', 7); } }
    for (const d of [-1, 1]) { ell(g, d * 46, my - 10, 62, 48); ink(g, S.lt, 10); for (const [x, y] of [[36, -14], [52, 2], [66, -14]]) { circ(g, d * x, my - 6 + y, 5); g.fillStyle = INK; g.fill(); } } pth(g, [[-36, my - 60], [0, my - 72, 36, my - 60], [18, my - 24, 0, my - 22], [-18, my - 24, -36, my - 60]]); ink(g, k === 'tiger' ? '#e8708a' : '#1b1020', 9);
    if (roar <= .05) { if (o.lick) { const q = Math.sin(t * 9) * 40; pth(g, [[-26 + q, my + 26], [26 + q, my + 26], [34 + q, my + 86, q, my + 90], [-34 + q, my + 86, -26 + q, my + 26]]); ink(g, '#e8657e', 9); } mouth(g, o.mouth || 'smile', 0, my + 34, 78, t); }
    eyes(g, F, 0, -62, 80, 54, S.fur); g.restore();
    if (S.scarf) { pth(g, [[-150, 118], [0, 190, 150, 118], [150, 166], [0, 244, -150, 166]]); ink(g, S.scarf, 11); }
  } else if (k === 'horse') {
    for (const d of [-1, 1]) { pth(g, [[d * 50, -150], [d * 66, -290, d * 116, -300], [d * 150, -230, d * 128, -120]]); ink(g, S.fur); pth(g, [[d * 78, -160], [d * 90, -240, d * 112, -252], [d * 124, -210, d * 112, -150]]); g.fillStyle = S.lt; g.fill(); }
    const H = () => pth(g, [[-140, -60], [-150, -190, 0, -190], [150, -190, 140, -60], [130, 60, 112, 150], [100, 260, 0, 262], [-100, 260, -112, 150], [-130, 60, -140, -60]]); H(); g.fillStyle = S.fur; g.fill(); g.save(); H(); g.clip(); g.fillStyle = S.lt; pth(g, [[-26, -150], [26, -150], [40, 100], [-40, 100]]); g.fill(); g.fillStyle = 'rgba(30,10,50,.13)'; g.fillRect(80, -200, 120, 500); g.restore(); H(); ink(g);
    g.save(); g.translate(yw, pt); ell(g, 0, 182, 122, 92); ink(g, S.lt, 12); for (const d of [-1, 1]) { ell(g, d * 52, 148, 20, 26, d * .3); g.fillStyle = INK; g.fill(); } if (o.steam) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const q = ((t * 2 + i / 3) % 1 + 1) % 1; g.save(); g.globalAlpha *= 1 - q; circ(g, d * (70 + q * 240), 160 - q * 50, 24 + 46 * q); ink(g, '#fff', 8); g.restore(); } mouth(g, o.mouth || 'flat', 0, 218, 78, t); eyes(g, F, 0, -46, 76, 56, S.fur); g.restore();
    const w = Math.sin(t * 9) * 12; pth(g, [[-60, -170], [-70, -260, 20 + w, -290], [30, -230, 74, -220 + w], [90, -120, 30, -100], [20, -160, -20, -110], [-70, -110, -60, -170]]); ink(g, S.mane, 12);
  } else {
    const lh = k === 'longhorn'; if (lh) for (const d of [-1, 1]) { pth(g, [[d * 110, -150], [d * 300, -110, d * 430, -190], [d * 530, -250, d * 560, -400], [d * 640, -190, d * 470, -90], [d * 300, -20, d * 116, -70]]); ink(g, '#fff3d8', 15); pth(g, [[d * 520, -262], [d * 556, -330, d * 560, -400], [d * 596, -300, d * 566, -200]]); g.fillStyle = '#5a4038'; g.fill(); pth(g, [[d * 130, -70], [d * 250, -60, d * 270, 10], [d * 190, 40, d * 126, 0]]); ink(g, S.fur); }
    else for (const d of [-1, 1]) { pth(g, [[d * 110, -30], [d * 210, -20, d * 240, 30], [d * 180, 56, d * 110, 30]]); ink(g, S.lt); }
    const w = lh ? 1 : .88, H = () => pth(g, [[-150 * w, -60], [-160 * w, -196, 0, -196], [160 * w, -196, 150 * w, -60], [130 * w, 60, 104, 130], [80, 206, 0, 206], [-80, 206, -104, 130], [-130 * w, 60, -150 * w, -60]]); H(); g.fillStyle = lh ? S.fur : S.lt; g.fill(); g.save(); H(); g.clip(); if (lh) { g.fillStyle = S.lt; pth(g, [[-34, -210], [34, -210], [50, 110], [-50, 110]]); g.fill(); } g.fillStyle = 'rgba(30,10,50,.13)'; g.fillRect(84, -220, 120, 460); g.restore(); H(); ink(g);
    g.save(); g.translate(yw, pt); ell(g, 0, 130, 104, 76); ink(g, lh ? '#f0c4a4' : '#f6e2c0', 12); for (const d of [-1, 1]) { ell(g, d * 42, 112, 17, 21, d * .3); g.fillStyle = INK; g.fill(); } if (o.steam) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const q = ((t * 2 + i / 3) % 1 + 1) % 1; g.save(); g.globalAlpha *= 1 - q; circ(g, d * (60 + q * 250), 124 + q * 40, 24 + 46 * q); ink(g, '#fff', 8); g.restore(); } mouth(g, o.mouth || 'flat', 0, 166, 72, t); eyes(g, F, 0, -46, 76, 54, lh ? S.fur : S.lt); g.restore();
    if (lh) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-110 + i * 27, i % 2 ? -120 : -176 - 12 * Math.sin(t * 7 + i)); g.lineTo(80, -215); g.lineTo(-80, -215); g.closePath(); ink(g, '#7a3220', 12); }
    else { g.beginPath(); for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.arc(Math.cos(a) * 92, -150 + Math.sin(a) * 40, 44, a - .8, a + .8); } g.closePath(); ink(g, S.fur, 12);
      for (const d of [-1, 1]) { const P = () => { g.beginPath(); for (let i = 0; i <= 30; i++) { const a = -1.9 + i / 30 * 6.6, r = 150 - i * 3.6; g.lineTo(d * (262 + Math.cos(a) * r), -84 + Math.sin(a) * r); } }; P(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 92; g.stroke(); P(); g.strokeStyle = '#d9a53a'; g.lineWidth = 66; g.stroke(); g.strokeStyle = '#a87820'; g.lineWidth = 9; for (let i = 1; i < 15; i++) { const a = -1.9 + i / 15 * 6.6, r = 150 - i * 7.2; g.beginPath(); g.moveTo(d * (262 + Math.cos(a) * (r - 26)), -84 + Math.sin(a) * (r - 26)); g.lineTo(d * (262 + Math.cos(a) * (r + 26)), -84 + Math.sin(a) * (r + 26)); g.stroke(); } } }
  }
  if (o.sweat) sweat(g, 0, -170, t, 1.3, 120);
  if (o.dizzy) for (let i = 0; i < 4; i++) { const a = t * 5 + i / 4 * TAU; g.save(); g.translate(Math.cos(a) * 200, -270 + Math.sin(a) * 50); g.rotate(t * 3); g.beginPath(); for (let j = 0; j < 10; j++) { const b = j / 10 * TAU, r = j % 2 ? 20 : 46; g.lineTo(Math.cos(b) * r, Math.sin(b) * r); } g.closePath(); ink(g, '#ffd23f', 9); g.restore(); }
}
// napkin and cutlery for a very optimistic tiger (head units)
export function bib(g) { pth(g, [[-110, 130], [0, 176, 110, 130], [130, 300, 60, 330], [0, 350, -60, 330], [-130, 300, -110, 130]]); ink(g, '#fff', 11); g.fillStyle = '#e8651f'; for (const [x, y] of [[-50, 200], [40, 200], [-10, 250], [60, 270], [-60, 290]]) { circ(g, x, y, 13); g.fill(); } }
export function fork(g, s = 1) { g.save(); g.scale(s, s); rr(g, -14, -40, 28, 260, 12); ink(g, '#d3dce9', 10); pth(g, [[-60, -190], [-40, -190], [-36, -110], [-12, -110], [-10, -200], [10, -200], [12, -110], [36, -110], [40, -190], [60, -190], [56, -60, 0, -30], [-56, -60, -60, -190]]); ink(g, '#d3dce9', 10); g.restore(); }
// bush that walks: k = eyes peeking
export function bush(g, t, sd = 0, eyesOn = null, c = '#3f9a45') { const B = o => { rr(g, -370 - o, -190 - o, 740 + 2 * o, 190 + 2 * o, 60); g.fill(); for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, r = 1 + .1 * Math.sin(i * 2.4 + sd) + .015 * Math.sin(t * 9 + i); circ(g, Math.cos(a) * 300 * r, -110 + Math.sin(a) * 350 * r, 98 + o); g.fill(); } ell(g, 0, -190, 300, 240); g.fill(); }; g.lineCap = 'round'; g.fillStyle = INK; B(15); g.fillStyle = c; B(0); g.strokeStyle = 'rgba(20,60,30,.5)'; g.lineWidth = 13; for (let i = 0; i < 13; i++) { const x = -270 + hash1(i, sd + 2) * 540, y = -60 - hash1(i, sd + 3) * 300; g.beginPath(); g.arc(x, y, 34, .4, 2.6); g.stroke(); } if (eyesOn) { rr(g, -190, -330, 380, 160, 80); g.fillStyle = '#12301c'; g.fill(); eyes(g, { t, seed: sd, look: [0, 0], brow: .9, blink: blinkAt(t, sd), ...eyesOn }, 0, -250, 84, 58, c); } }
// stadium seat, tumbling
export function seat(g, c = '#1f55c0') { rr(g, -90, -40, 180, 50, 14); ink(g, c, 13); rr(g, -84, -230, 168, 190, 26); ink(g, c, 13); for (const d of [-1, 1]) { rr(g, d * 74 - 12, 4, 24, 90, 8); ink(g, '#8b90a8', 10); } }
// colossal armoured foot, 430 wide, shin 2400 high; feet at 0
export function foot(g, glow = 1) { pth(g, [[-190, -2400], [190, -2400], [150, -90], [-150, -90]]); ink(g, '#16294f', 22); g.fillStyle = '#4f9be0'; g.fillRect(-26, -2300, 52, 2080); for (const y of [-1500, -1000]) { pth(g, [[-172, y], [0, y - 140], [172, y], [0, y + 70]]); ink(g, '#22407a', 16); } pth(g, [[-150, -330], [0, -560], [150, -330], [0, -240]]); ink(g, '#d3dce9', 18); g.save(); g.shadowColor = '#4df3ff'; g.shadowBlur = 40 * glow; circ(g, 0, -370, 34); g.fillStyle = '#4df3ff'; g.fill(); g.restore(); pth(g, [[-215, 0], [-225, -190, 0, -200], [225, -190, 215, 0]]); ink(g, '#d3dce9', 22); for (const q of [-90, 0, 90]) { g.beginPath(); g.moveTo(q, -10); g.lineTo(q, -92); ink(g, null, 13); } }
// scoreboard: u = seconds since a Raider went through it (<0 intact)
export function bigBoard(g, l1, l2, t, u = -1) {
  for (const d of [-1, 1]) { rr(g, d * 480 - 50, -900, 100, 900, 10); ink(g, '#5a628a', 18); } rr(g, -760, -1750, 1520, 900, 40); ink(g, '#2b3048', 24); rr(g, -700, -1690, 1400, 780, 20); ink(g, '#090c1c', 14); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) g.fillRect(-690, -1680 + i * 86, 1380, 34);
  const fl = u > 0 && Math.sin(t * 37) > .2 * u; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 190px OS'; g.fillStyle = fl ? '#7a6420' : '#ffd23f'; g.fillText(l1, 0, u >= 0 ? -1590 : -1450, 1300); g.fillStyle = '#ff4b55'; g.fillText(l2, 0, u >= 0 ? -990 : -1130, 1300);
  if (u >= 0) { g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = i % 2 ? 190 : 285 + 40 * hash1(i, 4); g.lineTo(Math.cos(a) * r * 1.2, -1290 + Math.sin(a) * r * .86); } g.closePath(); ink(g, '#04050c', 16); }
}
C.CAST.raider = { ...C.CAST.pirate, skin: '#d9a273', top: '#2b2f3a', top2: '#c3cbd8', sleeve: '#c3cbd8', pants: '#565d6e', sock: '#1c1f28', shoe: '#17131f', hatCol: '#20232c', hatBand: '#c3cbd8', beard: '#3a2320', patch: true };
C.CAST.raider2 = { ...C.CAST.raider, skin: '#9a623e', beard: null, beardLong: '#241a20', patch: false };
C.CAST.raider3 = { ...C.CAST.raider, skin: '#f0c096', beard: null, stache: '#b5552a' };
