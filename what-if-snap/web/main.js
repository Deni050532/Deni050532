// Frame entry point: scene dispatch, motion blur, post-processing, text overlays.
import { W, H, FPS, clamp, canvas } from './core.js';
import * as fx from './fx.js';
import { buildScenes, setTiming } from './scenes.js';
import { buildSubs, drawSubs, title, chip } from './text.js';

// Motion blur: each frame is the average of MB_N sub-frames spread over a
// 180-degree shutter (half a frame), like a film camera. Without it, crisp
// 30 fps frames strobe on fast moves and read as stutter on a phone.
const MB_N = 5, SHUTTER = 0.5;
const TW = 36, TH = 64;               // thumbnail size for cut detection

let ctx, cv, scenes, TL;
export async function init(canvasEl, timeline) {
  cv = canvasEl; ctx = canvasEl.getContext('2d'); TL = timeline;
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

const sceneAt = t => scenes.find(s => t >= s.t0 && t < s.t1) || scenes[scenes.length - 1];
function reset(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
}
function drawScene(g, sc, t) {
  reset(g); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.save(); sc.draw(g, t); g.restore();
  reset(g);
}
function thumb(src) {
  const [, tg] = canvas('px_mbthumb', TW, TH);
  tg.imageSmoothingQuality = 'high';
  tg.drawImage(src, 0, 0, TW, TH);
  return tg.getImageData(0, 0, TW, TH).data;
}
function diff(a, b) {
  let d = 0;
  for (let k = 0; k < a.length; k += 4) d += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]);
  return d / (TW * TH * 3);
}

function motionBlur(sc, t) {
  if (MB_N < 2 || sc.blur === false) return;
  const ref = thumb(cv);
  const subs = [];                    // { off, c, d } for every non-centre sample
  for (let i = 0; i < MB_N; i++) {
    const off = (i / (MB_N - 1) - 0.5) * SHUTTER / FPS;
    if (Math.abs(off) < 1e-9) continue;
    const ts = t + off;
    if (ts < 0 || sceneAt(ts) !== sc) { subs.push({ off, c: null, d: Infinity }); continue; }
    const [c, g] = canvas('mb' + i, W, H);
    drawScene(g, sc, ts);
    subs.push({ off, c, d: diff(thumb(c), ref) });
  }
  // A sub-frame on the far side of a hard cut looks nothing like the centre
  // frame while its mirror on the other side does: drop it so shots never blend.
  let m = 1;
  for (const s of subs) {
    if (!s.c) continue;
    const mir = subs.find(o => Math.abs(o.off + s.off) < 1e-9);
    const dm = mir ? mir.d : 0;
    if (!(s.d <= 6 || s.d <= 2.5 * dm + 2)) continue;
    m++; ctx.globalAlpha = 1 / m; ctx.drawImage(s.c, 0, 0);
  }
  ctx.globalAlpha = 1;
}

export function renderFrame(f) {
  const t = f / FPS;
  const sc = sceneAt(t);
  drawScene(ctx, sc, t);
  motionBlur(sc, t);
  reset(ctx);
  fx.bloom(ctx, cv, sc.bloom ?? 0.5);
  fx.vignette(ctx, 0.5);
  fx.grain(ctx, f, 0.07);
  ctx.save(); sc.overlay(ctx, t); ctx.restore();
  title(ctx, t);
  chip(ctx, t, clamp((t - 3.7) / 0.4));
  drawSubs(ctx, t);
}
