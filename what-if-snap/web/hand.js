// Close-up hand / armoured gauntlet rig (original design: plated glove, six gems
// set in a crescent along the wrist cuff). Drawn in local "hand units"
// (palm ≈ 1 wide), back of the hand toward camera, fingers up.
import { W, H, TAU, clamp, lerp, canvas, rgba, hexRGB } from './core.js';
import { glow } from './fx.js';

export const GEMS = ['#4aa8ff', '#ffd84a', '#ff3b3b', '#b45cff', '#3cff8a', '#ff9a2e'];

export const HAND = {
  relaxed: { th: -0.35, thc: 0.1, c: [0.12, 0.1, 0.14, 0.18] },
  pre:     { th: 0.45, thc: 0.25, c: [0.3, 0.55, 0.92, 0.95] },   // thumb pressed to middle finger
  post:    { th: 0.95, thc: 0.05, c: [0.32, 1.15, 0.95, 0.98] },  // middle finger snapped into palm
  fist:    { th: 0.6, thc: 0.5, c: [1.1, 1.12, 1.1, 1.08] },
  open:    { th: -0.6, thc: 0.0, c: [0.0, 0.0, 0.02, 0.05] },
};
export function handBlend(a, b, t) {
  return { th: lerp(a.th, b.th, t), thc: lerp(a.thc, b.thc, t), c: a.c.map((v, i) => lerp(v, b.c[i], t)) };
}

function seg(g, x1, y1, x2, y2, r1, r2) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-6, nx = -dy / L * 1, ny = dx / L;
  g.beginPath(); g.moveTo(x1 + nx * r1, y1 + ny * r1); g.lineTo(x2 + nx * r2, y2 + ny * r2);
  g.lineTo(x2 - nx * r2, y2 - ny * r2); g.lineTo(x1 - nx * r1, y1 - ny * r1); g.closePath(); g.fill();
  g.beginPath(); g.arc(x1, y1, r1, 0, TAU); g.fill(); g.beginPath(); g.arc(x2, y2, r2, 0, TAU); g.fill();
}
// finger chain with foreshortened curl: returns joint points
function finger(bx, by, len, curl, spread) {
  const segs = [0.46, 0.3, 0.24], bends = [1.0, 1.35, 1.1];
  let x = bx, y = by, th = 0; const pts = [[x, y]];
  for (let i = 0; i < 3; i++) {
    th += curl * bends[i];
    const l = len * segs[i];
    // back view: bending toward the palm shortens the visible length (cos) and folds it down past 90°
    y -= Math.cos(th) * l; x += Math.sin(spread) * l * Math.max(0.2, Math.cos(th));
    pts.push([x, y]);
  }
  return pts;
}
export function handShape(g, P, o = {}) {
  const fingers = [[-0.33, 0.98, -0.08], [-0.11, 1.07, -0.02], [0.12, 1.0, 0.04], [0.34, 0.8, 0.12]];
  const out = { tips: [] };
  // forearm + cuff
  const fa = o.forearm ?? 2.4;
  seg(g, 0, 0.35, 0.05, 0.35 + fa, 0.52, 0.6);
  // palm (rounded trapezoid)
  g.beginPath(); g.moveTo(-0.47, -0.42); g.quadraticCurveTo(-0.5, 0.25, -0.42, 0.55); g.lineTo(0.44, 0.55);
  g.quadraticCurveTo(0.52, 0.2, 0.46, -0.4); g.quadraticCurveTo(0, -0.56, -0.47, -0.42); g.fill();
  fingers.forEach(([bx, len, sp], i) => {
    const pts = finger(bx, -0.42, len, P.c[i], sp);
    const r = [0.125, 0.135, 0.128, 0.11][i];
    for (let k = 0; k < 3; k++) seg(g, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], r * (1 - k * 0.08), r * (0.92 - k * 0.08));
    out.tips.push(pts[3]);
  });
  // thumb from lower-left side
  const tb = [-0.46, 0.18];
  const a1 = -2.25 + P.th, a2 = a1 + 0.35 + P.thc;
  const j1 = [tb[0] + Math.cos(a1) * 0.42, tb[1] + Math.sin(a1) * 0.42];
  const j2 = [j1[0] + Math.cos(a2) * 0.38, j1[1] + Math.sin(a2) * 0.38];
  seg(g, tb[0], tb[1], j1[0], j1[1], 0.17, 0.14); seg(g, j1[0], j1[1], j2[0], j2[1], 0.14, 0.12);
  out.thumb = j2;
  return out;
}

// Draw a hand in screen space with metallic body, rim light, plate seams and gems.
// x,y = palm centre (in current ctx space), s = pixels per hand unit, rot = radians.
export function drawHand(ctx, P, x, y, s, rot = 0, o = {}) {
  const m = ctx.getTransform();
  const F = new DOMMatrix().translate(x, y).rotate(rot * 180 / Math.PI).scale(s * (o.flip ? -1 : 1), s);
  const M = m.multiply(F);
  const corners = [[-1.6, -2.4], [1.6, -2.4], [1.6, 3.2], [-1.6, 3.2]].map(([u, v]) => M.transformPoint(new DOMPoint(u, v)));
  let x0 = Math.max(-20, Math.floor(Math.min(...corners.map(q => q.x)))), x1 = Math.min(W + 20, Math.ceil(Math.max(...corners.map(q => q.x))));
  let y0 = Math.max(-20, Math.floor(Math.min(...corners.map(q => q.y)))), y1 = Math.min(H + 20, Math.ceil(Math.max(...corners.map(q => q.y))));
  if (x1 <= x0 || y1 <= y0) return;
  const cw = x1 - x0, ch = y1 - y0;
  const T = new DOMMatrix().translate(-x0, -y0).multiply(M);
  const px = Math.hypot(M.a, M.b);
  const [mc, mg] = canvas('hm' + (o.key || ''), cw, ch);
  mg.setTransform(T); mg.fillStyle = '#fff';
  const info = handShape(mg, P, o);
  const [oc, og] = canvas('ho' + (o.key || ''), cw, ch);
  og.drawImage(mc, 0, 0); og.globalCompositeOperation = 'source-in';
  const body = o.body || ['#3a2a18', '#120c08'];
  const top = T.transformPoint(new DOMPoint(0, -1.6)), bot = T.transformPoint(new DOMPoint(0, 2));
  const gr = og.createLinearGradient(top.x, top.y, bot.x, bot.y); gr.addColorStop(0, body[0]); gr.addColorStop(1, body[1]);
  og.fillStyle = gr; og.fillRect(0, 0, cw, ch);
  // specular sheen band
  og.globalCompositeOperation = 'source-atop';
  const sh = og.createLinearGradient(0, 0, cw, ch);
  sh.addColorStop(0.3, 'rgba(255,220,160,0)'); sh.addColorStop(0.45, rgba(o.sheen || '#ffd9a0', 0.18)); sh.addColorStop(0.55, 'rgba(255,220,160,0)');
  og.fillStyle = sh; og.fillRect(0, 0, cw, ch);
  // plate seams on fingers + cuff band
  og.save(); og.setTransform(T); og.strokeStyle = 'rgba(0,0,0,0.55)'; og.lineWidth = 3 / px;
  for (const yy of [0.62, 0.95]) { og.beginPath(); og.moveTo(-0.6, yy); og.lineTo(0.62, yy + 0.02); og.stroke(); }
  og.strokeStyle = rgba(o.rim || '#ffcc66', 0.25); og.lineWidth = 2 / px;
  og.beginPath(); og.moveTo(-0.4, -0.1); og.quadraticCurveTo(0, -0.25, 0.4, -0.08); og.stroke();
  og.restore();
  // rims
  const L = o.light || [0.7, -0.7], rw = clamp(px * 0.035, 2, 26);
  const rimL = (col, a, lx, ly, w, k) => {
    const [rc, rg] = canvas('hr' + k + (o.key || ''), cw, ch);
    rg.drawImage(mc, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = col; rg.fillRect(0, 0, cw, ch);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(mc, -lx * w, -ly * w);
    og.globalCompositeOperation = 'lighter'; og.globalAlpha = a; og.drawImage(rc, 0, 0); og.globalAlpha = 1; og.globalCompositeOperation = 'source-over';
  };
  rimL(o.rim || '#ffcc66', o.rimA ?? 1, L[0], L[1], rw, 'a');
  rimL(o.fill || '#8a5cff', 0.5, -L[0], -L[1] * 0.3, rw * 0.6, 'b');
  // energy veins crawling up (wearing the gauntlet)
  if (o.veins) {
    og.save(); og.setTransform(T); og.globalCompositeOperation = 'lighter'; og.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const col = GEMS[i % 6];
      og.strokeStyle = rgba(col, 0.85 * o.veins); og.lineWidth = (3 + (i % 3) * 2) / px;
      og.beginPath(); let vx = -0.35 + i * 0.09, vy = 0.75;
      og.moveTo(vx, vy);
      const reach = 0.75 + o.veins * (o.fa || 2.4);
      for (let k = 1; k <= 14; k++) { vy = 0.75 + reach * k / 14; vx += Math.sin(k * 1.7 + i * 2.3 + (o.t || 0) * 3) * 0.07; og.lineTo(vx, vy); }
      og.stroke();
    }
    og.restore();
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = o.alpha ?? 1; ctx.drawImage(oc, x0, y0); ctx.restore();
  // gems along the cuff crescent (drawn in ctx space with glow)
  const gi = o.gems ?? 1;
  if (gi > 0) {
    ctx.save(); ctx.transform(F.a, F.b, F.c, F.d, F.e, F.f);
    for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) / 2.5, gx = u * 0.42, gy = 0.78 + u * u * 0.1;
      const on = Array.isArray(gi) ? gi[i] : gi;
      if (on <= 0) continue;
      const pul = 0.75 + 0.25 * Math.sin((o.t || 0) * 5 + i * 1.3);
      ctx.fillStyle = '#05040a'; ctx.beginPath(); ctx.ellipse(gx, gy, 0.085, 0.105, 0, 0, TAU); ctx.fill();
      const gr2 = ctx.createRadialGradient(gx - 0.02, gy - 0.03, 0, gx, gy, 0.09);
      gr2.addColorStop(0, '#ffffff'); gr2.addColorStop(0.35, GEMS[i]); gr2.addColorStop(1, rgba(GEMS[i], 0.4));
      ctx.globalAlpha = clamp(on); ctx.fillStyle = gr2; ctx.beginPath(); ctx.ellipse(gx, gy, 0.07, 0.09, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      glow(ctx, gx, gy, 0.45 * on * pul * (o.gemGlow || 1), GEMS[i], 0.55 * clamp(on));
    }
    ctx.restore();
  }
  const tipsW = info.tips.map(p => { const q = F.transformPoint(new DOMPoint(p[0], p[1])); return [q.x, q.y]; });
  const thW = F.transformPoint(new DOMPoint(info.thumb[0], info.thumb[1]));
  return { tips: tipsW, thumb: [thW.x, thW.y] };
}
