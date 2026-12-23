import { W, H, clamp, easeIn, easeOut } from './core.js';
import { build, DUR } from './scenes.js';
import { buildSubs, drawSubs, counter } from './text.js';
import { motes } from './fx.js';
let g, S, O, o, P, q; const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
export function init(c, tl) { g = c.getContext('2d'); O = layer(); o = O.getContext('2d'); P = layer(); q = P.getContext('2d'); buildSubs(tl.words); S = build(tl); window.CUES = S.cues; window.DUR = DUR; }
const at = t => { let i = 0; while (i + 1 < S.length && t >= S[i + 1].t0) i++; return i; };
const paint = (c, i, t) => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.imageSmoothingQuality = 'high'; c.fillStyle = '#1c2857'; c.fillRect(0, 0, W, H); c.save(); S[i].draw(c, t); c.restore(); };
export function renderFrame(f) {
  const t = f / 30, i = at(t), sc = S[i];
  // motion blur: fast passages are averaged over a half-open shutter
  const n = S.blur.some(([a, b]) => t >= a && t < b) ? 5 : 1; paint(g, i, t);
  for (let k = 1; k < n; k++) { const u = t + k / n * .5 / 30; if (at(u) !== i) break; paint(o, i, u); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 / (k + 1); g.drawImage(O, 0, 0); g.globalAlpha = 1; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // whip pan: the frame is thrown sideways and smeared, the next shot lands from the other side
  for (const [tc, d] of S.whips) { const u = t - tc, k = u < 0 ? easeIn(clamp(1 + u / .1)) : 1 - easeOut(clamp(u / .16)); if (u < -.1 || u > .16 || k < .01) continue; const off = (u < 0 ? -d : d) * k * W * .8, sm = 230 * k; q.globalAlpha = 1; q.drawImage(g.canvas, 0, 0); for (let j = 0; j < 9; j++) { const x = off + (j / 8 - .5) * sm * 2; g.globalAlpha = 1 / (j + 1); for (const m of [-1, 0, 1]) { g.save(); g.translate(x + m * W + (m ? W : 0), 0); if (m) g.scale(-1, 1); g.drawImage(P, 0, 0); g.restore(); } } g.globalAlpha = 1; }
  // one-frame comic negative on the three biggest hits
  if (S.impacts.some(a => t >= a && t < a + 1 / 30)) { g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  motes(g, t); const v = g.createRadialGradient(W / 2, H * .45, 700, W / 2, H / 2, 1250); v.addColorStop(0, 'rgba(10,6,30,0)'); v.addColorStop(1, 'rgba(10,6,30,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  // every elimination: red edge flash
  const e = S.counter.slice(1).reduce((a, [x]) => t >= x ? Math.max(a, Math.exp(-(t - x) * 9)) : a, 0); if (e > .03) { const r = g.createRadialGradient(W / 2, H / 2, 520, W / 2, H / 2, 1150); r.addColorStop(0, 'rgba(255,30,50,0)'); r.addColorStop(1, `rgba(255,30,50,${.75 * e})`); g.fillStyle = r; g.fillRect(0, 0, W, H); }
  g.save(); sc.over(g, t); g.restore(); counter(g, t, S.counter, S.cVis(t)); g.save(); S.hud(g, t); g.restore(); drawSubs(g, t, S.subY(t));
}
