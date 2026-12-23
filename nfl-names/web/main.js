import { W, H, clamp } from './core.js';
import { build, DUR } from './scenes.js';
import { buildSubs, drawSubs, counter } from './text.js';
import { motes } from './fx.js';
let g, S; export function init(c, tl) { g = c.getContext('2d'); buildSubs(tl.words); S = build(tl); window.CUES = S.cues; window.DUR = DUR; }
export function renderFrame(f) {
  const t = f / 30; let i = 0; while (i + 1 < S.length && t >= S[i + 1].t0) i++; const sc = S[i];
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high'; g.fillStyle = '#1c2857'; g.fillRect(0, 0, W, H);
  g.save(); sc.draw(g, t); g.restore();
  motes(g, t); const v = g.createRadialGradient(W / 2, H * .45, 700, W / 2, H / 2, 1250); v.addColorStop(0, 'rgba(10,6,30,0)'); v.addColorStop(1, 'rgba(10,6,30,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  g.save(); sc.over(g, t); g.restore(); counter(g, t, S.counter, S.cVis(t)); g.save(); S.hud(g, t); g.restore(); drawSubs(g, t, S.subY(t));
}
