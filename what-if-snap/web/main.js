// Frame entry point: scene dispatch, post-processing, text overlays.
import { W, H, FPS, clamp } from './core.js';
import * as fx from './fx.js';
import { buildScenes, setTiming } from './scenes.js';
import { buildSubs, drawSubs, title, chip } from './text.js';

let ctx, cv, scenes, TL;
export async function init(canvas, timeline) {
  cv = canvas; ctx = canvas.getContext('2d'); TL = timeline;
  const strip = w => w.replace(/[^A-Za-z'\-]+$/, '');
  const find = (w, n) => {
    let c = 0;
    for (const x of TL.words) if (x.w === w || strip(x.w) === w) { if (++c === n) return x; }
    throw new Error(`word not found: ${w} #${n}`);
  };
  setTiming({ s: (w, n = 1) => find(w, n).s, e: (w, n = 1) => find(w, n).e, dur: TL.duration });
  buildSubs(TL);
  scenes = buildScenes();
  window.SCENES = scenes.map(s => [s.name, s.t0.toFixed(2), s.t1.toFixed(2)]);
}
export function renderFrame(f) {
  const t = f / FPS;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const sc = scenes.find(s => t >= s.t0 && t < s.t1) || scenes[scenes.length - 1];
  ctx.save(); sc.draw(ctx, t); ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  fx.bloom(ctx, cv, sc.bloom ?? 0.5);
  fx.vignette(ctx, 0.5);
  fx.grain(ctx, f, 0.07);
  ctx.save(); sc.overlay(ctx, t); ctx.restore();
  title(ctx, t);
  chip(ctx, t, clamp((t - 3.7) / 0.4));
  drawSubs(ctx, t);
}
