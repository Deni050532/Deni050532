// Core helpers: math, easing, deterministic noise, canvas pool, camera.
export const W = 1080, H = 1920, FPS = 30;

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeOut5 = t => 1 - Math.pow(1 - clamp(t), 5);
export const easeIn = t => Math.pow(clamp(t), 3);
export const easeInOut = smoother;
export const backOut = (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const pulse = (t, a, b) => (t < a || t > b) ? 0 : Math.sin(Math.PI * (t - a) / (b - a));
export const TAU = Math.PI * 2;
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function hash3(i, j, k = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 2147483587);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
export const hash1 = (i, s = 0) => hash3(i, s, 917);

export function vnoise(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a, b, d) => hash3(xi + a, yi + b, zi + d);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), u), x10 = lerp(c(0, 1, 0), c(1, 1, 0), u);
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), u), x11 = lerp(c(0, 1, 1), c(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}
export function fbm(x, y, z = 0, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, z * f + i * 7.13); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
// smooth signed wobble in [-1,1]
export const wob = (t, seed = 0, f = 1) => vnoise(t * f, seed * 13.7, 3.3) * 2 - 1;

// ---------- canvas pool ----------
const pool = new Map();
export function canvas(key, w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  let c = pool.get(key);
  if (!c) { c = document.createElement('canvas'); pool.set(key, c); }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d', { willReadFrequently: key.startsWith('px') });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.clearRect(0, 0, w, h);
  return [c, g];
}
const cache = new Map();
export function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// ---------- camera ----------
// cam: {x, y, zoom, rot, sx, sy}  world point (x,y) lands at screen centre.
export function applyCam(ctx, cam, depth = 1) {
  const z = 1 + (cam.zoom - 1) * depth;
  ctx.translate(W / 2 + (cam.sx || 0), H / 2 + (cam.sy || 0));
  ctx.rotate((cam.rot || 0) * (0.35 + 0.65 * depth));
  ctx.scale(z, z);
  ctx.translate(-cam.x * depth, -cam.y * depth);
}
export function layer(ctx, cam, depth, fn) {
  ctx.save(); applyCam(ctx, cam, depth); fn(); ctx.restore();
}
// keyframed camera: keys = [[t, {x,y,zoom,rot}], ...] with smoother interpolation
export function camKeys(keys, t, ease = smoother) {
  if (t <= keys[0][0]) return { ...keys[0][1] };
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t <= t1) {
      const e = (b.ease || ease)(range(t, t0, t1));
      const o = {};
      for (const k of ['x', 'y', 'zoom', 'rot']) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, e);
      return o;
    }
  }
  return { ...keys[keys.length - 1][1] };
}
// shake: sum of decaying kicks [time, amp]
export function shake(t, kicks, seed = 1) {
  let sx = 0, sy = 0, r = 0;
  for (const [tk, amp, dur = 0.5] of kicks) {
    const a = t - tk; if (a < 0 || a > dur) continue;
    // 2-frame ramp-in: the jolt is fast but continuous, so motion blur smears it instead of doubling it
    const e = amp * Math.pow(1 - a / dur, 2) * Math.min(1, a / 0.06);
    // ~12-15 Hz: reads as a heavy camera hit instead of per-frame jitter
    sx += wob(t, seed + tk * 3, 13) * e; sy += wob(t, seed + tk * 5 + 1, 15) * e;
    r += wob(t, seed + tk * 7 + 2, 10) * e * 0.0012;
  }
  return { sx, sy, r };
}

export function rgba(hex, a = 1) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function hexRGB(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
