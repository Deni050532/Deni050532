// Environment painters and effects. Everything is a pure function of time.
import { W, H, TAU, clamp, lerp, fbm, vnoise, hash1, hash3, mulberry32, canvas, cached, rgba, hexRGB, wob, smooth, easeOut } from './core.js';

// ---------- textures (built once per worker) ----------
function noiseTex(key, w, h, fn) {
  return cached(key, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const img = g.createImageData(w, h); const d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [r, gg, b, a] = fn(x, y); const k = (y * w + x) * 4;
      d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = a;
    }
    g.putImageData(img, 0, 0); return c;
  });
}
export function cloudTex(seed, col) {
  const [r, g, b] = hexRGB(col);
  return noiseTex(`cloud${seed}${col}`, 512, 200, (x, y) => {
    const u = x / 512, v = y / 200;
    const edge = Math.sin(Math.PI * v) * Math.min(1, Math.min(u, 1 - u) * 6);
    // wraps horizontally: blend two samples
    const n1 = fbm(u * 6, v * 3, seed, 5), n2 = fbm((u - 1) * 6, v * 3, seed, 5);
    const n = lerp(n1, n2, u);
    const a = clamp((n - 0.42) * 3.2) * edge;
    const shade = 0.55 + 0.6 * (1 - v) * n;
    return [r * shade, g * shade, b * shade, 255 * a];
  });
}
export function puffTex(col) {
  const [r, g, b] = hexRGB(col);
  return noiseTex('puff' + col, 128, 128, (x, y) => {
    const dx = x / 64 - 1, dy = y / 64 - 1, d = Math.hypot(dx, dy);
    const n = fbm(x * 0.05, y * 0.05, 3.1, 3);
    const a = clamp(1 - d) ** 1.6 * clamp(0.4 + n * 1.1);
    return [r, g, b, 255 * a];
  });
}
export function grainTex(i) {
  return noiseTex('grain' + i, 360, 640, (x, y) => {
    const v = hash3(x, y, i * 31) * 255; return [v, v, v, 255];
  });
}

// ---------- sky + landscape ----------
export function skyGrad(ctx, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, H * 3);
}
export function clouds(ctx, t, seed, col, y, h, speed, alpha, x0 = -1600, x1 = 2600) {
  const tex = cloudTex(seed, col);
  const tw = h * 2.56;
  ctx.save(); ctx.globalAlpha = alpha;
  let off = ((t * speed) % tw + tw) % tw;
  for (let x = x0 - tw + off; x < x1; x += tw) ctx.drawImage(tex, x, y, tw + 1, h);
  ctx.restore();
}
export function ridge(ctx, seed, y, amp, freq, col, x0 = -2000, x1 = 3000, step = 12, jag = 0) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x0, y + 4000);
  for (let x = x0; x <= x1; x += step) {
    let h = fbm(x * freq, seed, 1.7, 4);
    if (jag) h += (hash1(Math.floor(x / 40), seed) - 0.5) * jag;
    ctx.lineTo(x, y - h * amp);
  }
  ctx.lineTo(x1, y + 4000); ctx.closePath(); ctx.fill();
}
// broken city skyline / ruined towers
export function ruins(ctx, seed, y, hmax, col, x0, x1, t = 0, windows = 0) {
  const R = mulberry32(seed);
  let x = x0;
  ctx.fillStyle = col;
  const lit = [];
  while (x < x1) {
    const w = 40 + R() * 120, h = hmax * (0.25 + R() * 0.75);
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x, y - h);
    const n = 3 + (R() * 4 | 0);
    for (let i = 1; i <= n; i++) ctx.lineTo(x + w * i / n, y - h + (R() - 0.3) * h * 0.35 * (i < n ? 1 : 0.5));
    ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
    if (windows) for (let k = 0; k < 4; k++) if (R() < windows) lit.push([x + w * (0.2 + R() * 0.6), y - h * (0.15 + R() * 0.6), R()]);
    x += w + R() * 30 - 8;
  }
  for (const [lx, ly, r] of lit) {
    const f = 0.5 + 0.5 * Math.sin(t * (2 + r * 5) + r * 20);
    ctx.fillStyle = rgba('#ff9a4a', 0.35 + 0.5 * f); ctx.fillRect(lx, ly, 5, 7);
  }
}
export function glow(ctx, x, y, r, col, a = 1, comp = 'lighter') {
  if (a <= 0.003 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.42)); g.addColorStop(1, rgba(col, 0));
  ctx.save(); ctx.globalCompositeOperation = comp; ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
export function ellipseGlow(ctx, x, y, rx, ry, col, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); glow(ctx, 0, 0, rx, col, a); ctx.restore();
}
export function smoke(ctx, t, x, y, seed, o = {}) {
  const n = o.n || 14, rate = o.rate || 0.08, hgt = o.h || 700, wid = o.w || 120;
  const tex = puffTex(o.col || '#2a2228');
  ctx.save();
  for (let i = 0; i < n; i++) {
    const r = hash1(i, seed);
    const age = ((t * rate + i / n + r * 0.1) % 1 + 1) % 1;
    const px = x + Math.sin(age * 3 + r * 6) * wid * 0.3 + age * (o.drift || 120) + (r - 0.5) * wid * 0.4;
    const py = y - age * hgt;
    const s = wid * (0.6 + age * 2.2) * (0.8 + r * 0.4);
    ctx.globalAlpha = (o.a || 0.7) * Math.sin(Math.PI * Math.min(1, age * 1.4)) * (1 - age * 0.5);
    ctx.drawImage(tex, px - s / 2, py - s / 2, s, s);
  }
  ctx.restore();
}
export function fogBand(ctx, t, y, h, col, a, seed = 1, speed = 20, x0 = -2000, x1 = 3000) {
  const tex = puffTex(col);
  ctx.save();
  const n = 18;
  for (let i = 0; i < n; i++) {
    const r = hash1(i, seed * 3);
    const span = x1 - x0;
    const px = x0 + (((i / n) * span + t * speed * (0.6 + r)) % span + span) % span;
    const s = h * (1.4 + r * 1.2);
    ctx.globalAlpha = a * (0.5 + 0.5 * r);
    ctx.drawImage(tex, px - s, y - s * 0.35, s * 2, s * 0.7);
  }
  ctx.restore();
}
// particles: embers rising (fire light), pure function of t
export function embers(ctx, t, seed, n, x0, y0, x1, y1, col = '#ff8a3a', size = 3, speed = 60, comp = 'lighter') {
  ctx.save(); ctx.globalCompositeOperation = comp;
  const hgt = y1 - y0, wid = x1 - x0;
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed), r2 = hash1(i, seed + 1), r3 = hash1(i, seed + 2);
    const sp = speed * (0.5 + r2);
    const yy = y1 - (((t * sp + r1 * hgt) % hgt) + hgt) % hgt;
    const xx = x0 + ((r3 * wid + Math.sin(t * (0.6 + r1) + i) * 40 + t * 18 * (r2 - 0.3)) % wid + wid) % wid;
    const fl = 0.5 + 0.5 * Math.sin(t * (6 + r1 * 8) + i);
    ctx.fillStyle = rgba(col, (0.35 + 0.65 * fl) * (0.4 + 0.6 * r2));
    const s = size * (0.5 + r3);
    ctx.fillRect(xx, yy, s, s);
  }
  ctx.restore();
}
export function ash(ctx, t, seed, n, x0, y0, x1, y1, col = '#9a9098', size = 3, speed = 40, a = 0.6) {
  ctx.save();
  const hgt = y1 - y0, wid = x1 - x0;
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed), r2 = hash1(i, seed + 1), r3 = hash1(i, seed + 2);
    const yy = y0 + (((t * speed * (0.5 + r2) + r1 * hgt) % hgt) + hgt) % hgt;
    const xx = x0 + ((r3 * wid + Math.sin(t * (0.8 + r1) + i * 1.7) * 50 + t * 25) % wid + wid) % wid;
    ctx.fillStyle = rgba(col, a * (0.3 + 0.7 * r2));
    const s = size * (0.4 + r3 * 1.2);
    ctx.save(); ctx.translate(xx, yy); ctx.rotate(t * (1 + r1 * 3) + i); ctx.fillRect(-s / 2, -s / 4, s, s / 2); ctx.restore();
  }
  ctx.restore();
}
export function godRays(ctx, x, y, ang, len, spread, n, col, a, t = 0, seed = 3) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r = hash1(i, seed);
    const aa = ang + (r - 0.5) * spread;
    const w = len * (0.03 + 0.06 * hash1(i, seed + 4));
    const fl = 0.6 + 0.4 * Math.sin(t * (0.5 + r) + i * 2);
    const ex = x + Math.cos(aa) * len, ey = y + Math.sin(aa) * len;
    const g = ctx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, rgba(col, a * fl)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y);
    const px = -Math.sin(aa), py = Math.cos(aa);
    ctx.lineTo(ex + px * w, ey + py * w); ctx.lineTo(ex - px * w, ey - py * w); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// jagged bolt with branches (midpoint displacement)
export function bolt(ctx, x1, y1, x2, y2, seed, width, col, a = 1, branches = 2) {
  const R = mulberry32(seed);
  const pts = [[x1, y1], [x2, y2]];
  let disp = Math.hypot(x2 - x1, y2 - y1) * 0.25;
  for (let it = 0; it < 6; it++) {
    for (let i = pts.length - 1; i > 0; i--) {
      const a0 = pts[i - 1], b0 = pts[i];
      const mx = (a0[0] + b0[0]) / 2 + (R() - 0.5) * disp, my = (a0[1] + b0[1]) / 2 + (R() - 0.5) * disp;
      pts.splice(i, 0, [mx, my]);
    }
    disp *= 0.52;
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stroke = (w, c, al) => { ctx.strokeStyle = rgba(c, al); ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
  stroke(width * 6, col, 0.12 * a); stroke(width * 2.5, col, 0.35 * a); stroke(width, '#ffffff', 0.95 * a);
  ctx.restore();
  for (let b = 0; b < branches; b++) {
    const k = 0.25 + R() * 0.5, p = pts[(pts.length * k) | 0];
    const ang = Math.atan2(y2 - y1, x2 - x1) + (R() - 0.5) * 1.8, L = Math.hypot(x2 - x1, y2 - y1) * (0.2 + R() * 0.3);
    bolt(ctx, p[0], p[1], p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L, seed * 7 + b + 1, width * 0.55, col, a * 0.8, 0);
  }
}
export function ring(ctx, x, y, r, thick, col, a, squash = 1) {
  if (a <= 0.003 || r <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, squash); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, Math.max(0, r - thick), 0, 0, r + thick);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, a)); g.addColorStop(0.58, rgba('#ffffff', a * 0.8)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r + thick, 0, TAU); ctx.fill(); ctx.restore();
}
// ballistic chunks from an impact
export function debris(ctx, t, t0, x, y, seed, n, power, col = '#120f14', g = 900) {
  const age = t - t0; if (age < 0 || age > 3) return;
  ctx.save(); ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed), r2 = hash1(i, seed + 1), r3 = hash1(i, seed + 2);
    const ang = -Math.PI / 2 + (r1 - 0.5) * 2.4;
    const v = power * (0.4 + r2 * 0.8);
    const px = x + Math.cos(ang) * v * age, py = y + Math.sin(ang) * v * age + 0.5 * g * age * age;
    const s = 6 + r3 * 22;
    ctx.save(); ctx.translate(px, py); ctx.rotate(age * (r1 - 0.5) * 12);
    ctx.globalAlpha = clamp(1.6 - age * 0.6);
    ctx.beginPath(); ctx.moveTo(-s / 2, -s / 3); ctx.lineTo(s / 2, -s / 2); ctx.lineTo(s / 3, s / 2); ctx.lineTo(-s / 2, s / 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
// circle of sparks (mystic portal / shield); squash for perspective
export function sparkRing(ctx, t, x, y, r, seed, col, a = 1, squash = 1, n = 140) {
  if (a <= 0.01 || r < 2) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, squash); ctx.globalCompositeOperation = 'lighter';
  // soft ring glow
  const g = ctx.createRadialGradient(0, 0, r * 0.82, 0, 0, r * 1.18);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.55 * a)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed), r2 = hash1(i, seed + 1), r3 = hash1(i, seed + 2);
    const th = r1 * TAU + t * (2.2 + r2 * 1.5);
    const rr = r * (0.97 + (r3 - 0.5) * 0.06);
    const px = Math.cos(th) * rr, py = Math.sin(th) * rr;
    const tl = 0.09 + r2 * 0.12;
    const qx = Math.cos(th - tl) * rr, qy = Math.sin(th - tl) * rr;
    ctx.strokeStyle = rgba(r3 > 0.75 ? '#fff3c4' : col, a * (0.5 + 0.5 * r2));
    ctx.lineWidth = 1.5 + r3 * 3;
    ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(px, py); ctx.stroke();
  }
  // sparks flying off tangentially
  for (let i = 0; i < n / 3; i++) {
    const r1 = hash1(i, seed + 9), r2 = hash1(i, seed + 10);
    const life = 0.5 + r2 * 0.5, age = ((t * 1.3 + r1) % life) / life;
    const th = r1 * TAU * 7 + t * 2.5;
    const px = Math.cos(th) * r, py = Math.sin(th) * r;
    const tx = -Math.sin(th), ty = Math.cos(th);
    const d = age * r * 0.35;
    ctx.fillStyle = rgba('#ffd27a', a * (1 - age));
    ctx.fillRect(px + tx * d + Math.cos(th) * d * 0.4, py + ty * d + Math.sin(th) * d * 0.4 + age * age * 40, 3, 3);
  }
  ctx.restore();
}
// geometric sigil (original design: nested rings, ticks and a rotating square lattice)
export function sigil(ctx, t, x, y, r, col, a = 1, squash = 1) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, squash); ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(col, 0.8 * a); ctx.lineWidth = Math.max(1.5, r * 0.012);
  for (const k of [1, 0.82, 0.55]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); }
  ctx.save(); ctx.rotate(t * 0.6);
  for (let i = 0; i < 48; i++) { const th = i / 48 * TAU; const l = i % 4 ? 0.06 : 0.12;
    ctx.beginPath(); ctx.moveTo(Math.cos(th) * r * 0.82, Math.sin(th) * r * 0.82); ctx.lineTo(Math.cos(th) * r * (0.82 + l), Math.sin(th) * r * (0.82 + l)); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.rotate(-t * 0.9);
  for (let k = 0; k < 2; k++) { ctx.rotate(Math.PI / 4); ctx.strokeRect(-r * 0.39, -r * 0.39, r * 0.78, r * 0.78); }
  ctx.restore();
  ctx.restore();
}
// flowing energy tendrils between two points (red chaos magic look, original)
export function tendrils(ctx, t, x1, y1, x2, y2, seed, col, a = 1, n = 7, amp = 60, width = 6) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  for (let i = 0; i < n; i++) {
    const r = hash1(i, seed);
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      const env = Math.sin(Math.PI * u) * (0.4 + r);
      const off = (vnoise(u * 3 - t * 2.2, i * 3.1 + seed, t * 0.7) - 0.5) * 2 * amp * env + Math.sin(u * 7 + t * 5 + i) * amp * 0.25 * env;
      pts.push([x1 + dx * u + nx * off, y1 + dy * u + ny * off]);
    }
    for (const [w, c, al] of [[width * 5, col, 0.08], [width * 2, col, 0.35], [width * 0.7, '#ffd0dc', 0.8]]) {
      ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = w * (0.6 + r * 0.6);
      ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    }
  }
  ctx.restore();
}
// swirling wisps around a point (hand aura)
export function aura(ctx, t, x, y, r, seed, col, a = 1, n = 6) {
  if (a <= 0.01) return;
  glow(ctx, x, y, r * 1.6, col, 0.5 * a);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, seed);
    ctx.strokeStyle = rgba(i % 2 ? '#ffd0dc' : col, 0.7 * a); ctx.lineWidth = 2 + r1 * 4;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const u = k / 20, th = r1 * TAU + t * (2 + r1 * 2) + u * 3.2;
      const rr = r * (0.4 + u * 0.8) * (0.8 + 0.3 * Math.sin(t * 3 + i));
      const px = x + Math.cos(th) * rr, py = y + Math.sin(th) * rr * 0.9;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}
// comic speed lines around a centre
export function speedLines(ctx, cx, cy, a, t, col = '#ffffff', n = 70, r0 = 380) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r1 = hash1(i, Math.floor(t * 12)), r2 = hash1(i, 77);
    const th = r2 * TAU, rr = r0 + r1 * 300, L = 300 + r1 * 900;
    ctx.strokeStyle = rgba(col, a * (0.15 + 0.35 * r1)); ctx.lineWidth = 2 + r1 * 6;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr);
    ctx.lineTo(cx + Math.cos(th) * (rr + L), cy + Math.sin(th) * (rr + L)); ctx.stroke();
  }
  ctx.restore();
}
export function flash(ctx, a, col = '#ffffff') {
  if (a <= 0.003) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = rgba(col, clamp(a)); ctx.fillRect(0, 0, W, H); ctx.restore();
}
export function rocks(ctx, seed, n, x0, x1, y0, y1, col, smin = 20, smax = 90) {
  const R = mulberry32(seed); ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, Math.pow(R(), 0.8)), x = lerp(x0, x1, R());
    const k = (y - y0) / (y1 - y0 + 1e-6), s = lerp(smin, smax, k) * (0.5 + R());
    ctx.beginPath();
    const m = 5 + (R() * 3 | 0);
    for (let j = 0; j < m; j++) {
      const th = Math.PI + j / (m - 1) * Math.PI, rr = s * (0.6 + R() * 0.5);
      ctx.lineTo(x + Math.cos(th) * rr * 1.3, y + Math.sin(th) * rr * 0.75);
    }
    ctx.closePath(); ctx.fill();
  }
}
// glowing cracks in the ground
export function cracks(ctx, seed, n, x0, x1, y0, y1, col, a, t = 0) {
  const R = mulberry32(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = lerp(x0, x1, R()), y = lerp(y0, y1, R()), ang = (R() - 0.5) * 0.8;
    const k = (y - y0) / (y1 - y0 + 1e-6);
    const pulse = 0.6 + 0.4 * Math.sin(t * 2 + i);
    ctx.strokeStyle = rgba(col, a * pulse); ctx.lineWidth = 1.5 + k * 4;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let j = 0; j < 7; j++) { ang += (R() - 0.5) * 1.2; x += Math.cos(ang) * (20 + 40 * k); y += Math.sin(ang) * (5 + 10 * k); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
}
// holographic UI panel (original)
export function holo(ctx, t, x, y, w, h, col, a = 1, kind = 0, seed = 1) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(col, 0.06 * a); ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = rgba(col, 0.75 * a); ctx.lineWidth = 2; ctx.strokeRect(0, 0, w, h);
  const c = 18; ctx.lineWidth = 4;
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy + sy * c); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * c, cy); ctx.stroke();
  }
  ctx.lineWidth = 2;
  if (kind === 0) { // waveform graph
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const u = i / 60; const v = Math.sin(u * 14 + t * 3 + seed) * 0.3 + (vnoise(u * 8, t, seed) - 0.5) * 0.5;
      ctx.lineTo(u * w, h * 0.5 + v * h * 0.4); }
    ctx.stroke();
  } else if (kind === 1) { // bars
    for (let i = 0; i < 12; i++) { const v = 0.2 + 0.8 * vnoise(i * 0.7, t * 1.5, seed);
      ctx.fillStyle = rgba(col, 0.5 * a); ctx.fillRect(10 + i * (w - 20) / 12, h - 10 - v * (h - 30), (w - 20) / 12 - 6, v * (h - 30)); }
  } else if (kind === 2) { // rotating rings
    const r = Math.min(w, h) * 0.38;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(w / 2, h / 2, r * (1 - k * 0.25), t * (1 + k) + k, t * (1 + k) + k + 4.2); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 4, 0, TAU); ctx.fill();
  } else if (kind === 3) { // text lines
    for (let i = 0; i < 7; i++) { const lw = (0.3 + 0.6 * hash1(i + Math.floor(t * 4), seed)) * (w - 30);
      ctx.fillStyle = rgba(col, 0.45 * a); ctx.fillRect(15, 15 + i * (h - 30) / 7, lw, 5); }
  } else if (kind === 4) { // helix
    for (let i = 0; i < 40; i++) { const u = i / 40, ph = u * 12 + t * 3;
      for (const s of [0, Math.PI]) { const px = w / 2 + Math.sin(ph + s) * w * 0.3, py = 10 + u * (h - 20);
        ctx.fillStyle = rgba(s ? '#ffffff' : col, (0.4 + 0.4 * Math.cos(ph + s)) * a); ctx.fillRect(px - 3, py - 3, 6, 6); } }
  }
  ctx.restore();
}
// quantum tunnel: receding rings + spiral particles
export function tunnel(ctx, t, x, y, r, a = 1, cols = ['#46f0ff', '#9b5cff', '#ffd27a'], rev = 0) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba('#ffffff', 0.9 * a)); g.addColorStop(0.15, rgba(cols[0], 0.6 * a)); g.addColorStop(0.6, rgba(cols[1], 0.25 * a)); g.addColorStop(1, rgba(cols[1], 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  const dirn = rev ? -1 : 1;
  for (let k = 0; k < 9; k++) {
    const z = (((k / 9 + t * 0.35 * dirn) % 1) + 1) % 1;
    const rr = r * Math.pow(z, 1.8);
    ctx.strokeStyle = rgba(cols[k % 3], a * Math.sin(Math.PI * z) * 0.8); ctx.lineWidth = 1 + z * 5;
    ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.92, t * 0.3 * k, 0, TAU); ctx.stroke();
  }
  for (let i = 0; i < 160; i++) {
    const r1 = hash1(i, 5), r2 = hash1(i, 6);
    const z = (((r1 + t * (0.25 + r2 * 0.3) * dirn) % 1) + 1) % 1;
    const th = r2 * TAU + z * 6 * dirn + t;
    const rr = r * Math.pow(z, 1.5);
    ctx.fillStyle = rgba(cols[i % 3], a * z);
    const s = 1 + z * 5; ctx.fillRect(Math.cos(th) * rr, Math.sin(th) * rr, s, s);
  }
  ctx.restore();
}

// ---------- post ----------
export function bloom(ctx, src, amount = 0.6, thresh = 1.0) {
  const [c1, g1] = canvas('bloom1', 270, 480);
  g1.filter = `brightness(${0.75 * thresh}) contrast(2.6) saturate(1.25)`;
  g1.drawImage(src, 0, 0, 270, 480);
  const [c2, g2] = canvas('bloom2', 270, 480);
  g2.filter = 'blur(5px)'; g2.drawImage(c1, 0, 0);
  const [c3, g3] = canvas('bloom3', 135, 240);
  g3.filter = 'blur(9px)'; g3.drawImage(c1, 0, 0, 135, 240);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = amount; ctx.drawImage(c2, 0, 0, W, H);
  ctx.globalAlpha = amount * 0.8; ctx.drawImage(c3, 0, 0, W, H);
  ctx.restore();
}
export function vignette(ctx, a = 0.55, col = '0,0,0') {
  const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.22, W / 2, H * 0.5, H * 0.72);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
}
export function grain(ctx, f, a = 0.06) {
  // shift the texture every frame so the grain never repeats in a visible 4-frame loop
  const tex = grainTex(f % 4), ox = -hash1(f, 11) * 90, oy = -hash1(f, 23) * 90;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = a;
  ctx.drawImage(tex, ox, oy, W + 90, H + 90); ctx.restore();
}
export function halftone(ctx, a = 0.25, col = '#000000', step = 14) {
  const pat = cached('ht' + col + step, () => {
    const c = document.createElement('canvas'); c.width = step; c.height = step; const g = c.getContext('2d');
    g.fillStyle = col; g.beginPath(); g.arc(step / 2, step / 2, step * 0.28, 0, TAU); g.fill(); return c;
  });
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.rotate(0.26);
  ctx.fillStyle = ctx.createPattern(pat, 'repeat'); ctx.fillRect(-400, -400, W + 1200, H + 800); ctx.restore();
}
export function grade(ctx, col, a, comp = 'soft-light') {
  if (a <= 0.003) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = comp; ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore();
}
