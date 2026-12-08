// Burned-in subtitles (hand-grouped, 2–5 words), title cards and name tags.
import { W, H, clamp, lerp, backOut, easeOut, range, rgba, smooth } from './core.js';

// *word* = name (yellow), !word! = impact (red). Groups follow the narration word order exactly.
const GROUPS = `What if *Thanos*|!snapped! the other half|of the universe?
Imagine watching *Iron* *Man,*|*Captain* *America,* *Thor,*|and *Hulk* turn to !dust.!
But *Spider-Man* !survives.!
And suddenly, *Peter* *Parker*|is left without his !mentor.!
*Doctor* *Strange,* *Black* *Panther,*|*Scarlet* *Witch,* and *Spider-Man*|become humanity's !last! !hope.!
But without *Tony* *Stark,*|who would figure out|!time! !travel?!
The answer might !surprise! you.
*Shuri* and *Hank* *Pym.*
Together, they could !unlock!|the secrets of|the *Quantum* *Realm*|and attempt to|!reverse! the !Snap.!
But here's where|!everything! !changes.!
*Thanos* would have to face|*Scarlet* *Witch*|and *Doctor* *Strange* together.
Remember, *Wanda* nearly !defeated! him|alone in *Endgame.*
This time, *Thanos*|might !never! reach|the *Infinity* *Gauntlet.*
But someone would still|need to make the|!ultimate! !sacrifice.!
Imagine *Peter* *Parker*|wearing the *Gauntlet.*
Instead of *Tony*|!sacrificing! himself|to save the universe...
*Peter* !sacrifices! himself|to bring *Tony* !back.!
Would this version|of *Endgame* have been|even more !heartbreaking?!`;

const YELLOW = '#ffd93b', RED = '#ff3b3b';
let groups = [];
export function buildSubs(tl) {
  const words = tl.words; let wi = 0; groups = [];
  for (const line of GROUPS.split('\n')) for (const g of line.split('|')) {
    const toks = g.trim().split(/\s+/).map(tok => {
      let kind = 0, w = tok;
      if (/^\*.*\*$/.test(tok)) { kind = 1; w = tok.slice(1, -1); }
      else if (/^!.*!$/.test(tok)) { kind = 2; w = tok.slice(1, -1); }
      const src = words[wi++];
      if (!src || src.w !== w) throw new Error(`subtitle word mismatch at ${wi - 1}: ${w} vs ${src && src.w}`);
      return { w: w.toUpperCase(), kind, s: src.s, e: src.e };
    });
    groups.push({ toks, s: toks[0].s, e: toks[toks.length - 1].e });
  }
  if (wi !== words.length) throw new Error('subtitle groups do not cover all words');
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i], nx = groups[i + 1];
    g.show = g.s - 0.06;
    g.hide = nx ? Math.min(nx.s - 0.06, g.e + 0.45) : g.e + 0.6;
  }
  return groups;
}

function strokeText(ctx, txt, x, y, fill, lw = 14) {
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  ctx.strokeStyle = '#000'; ctx.lineWidth = lw; ctx.strokeText(txt, x, y);
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}

export function drawSubs(ctx, t, yc = 1300) {
  const g = groups.find(g => t >= g.show && t < g.hide);
  if (!g) return;
  const age = t - g.show, out = g.hide - t;
  const sc = lerp(0.72, 1, backOut(clamp(age / 0.16), 2.2));
  const a = clamp(age / 0.06) * clamp(out / 0.08);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const fs = 92;
  ctx.font = `${fs}px Anton`; ctx.textBaseline = 'middle';
  const space = fs * 0.26;
  // layout into up to two lines within 860 px
  const widths = g.toks.map(k => ctx.measureText(k.w).width);
  const lines = [[]]; let lw = 0;
  g.toks.forEach((k, i) => {
    const w = widths[i];
    if (lines[lines.length - 1].length && lw + space + w > 860) { lines.push([]); lw = 0; }
    lines[lines.length - 1].push(i); lw += (lw ? space : 0) + w;
  });
  const lh = fs * 1.12;
  ctx.translate(W / 2, yc); ctx.scale(sc, sc); ctx.globalAlpha = a;
  lines.forEach((ln, li) => {
    const tot = ln.reduce((s, i) => s + widths[i], 0) + space * (ln.length - 1);
    let x = -tot / 2; const y = (li - (lines.length - 1) / 2) * lh;
    for (const i of ln) {
      const k = g.toks[i];
      const active = t >= k.s - 0.03 && t < k.e + 0.05;
      const pop = active ? 1 + 0.1 * Math.sin(Math.PI * clamp((t - k.s) / Math.max(0.12, k.e - k.s))) : 1;
      const col = k.kind === 1 ? YELLOW : k.kind === 2 ? RED : '#ffffff';
      ctx.save(); ctx.translate(x + widths[i] / 2, y); ctx.scale(pop, pop);
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      ctx.textAlign = 'center';
      strokeText(ctx, k.w, 0, 0, active && k.kind === 0 ? '#fff6d8' : col, 15);
      ctx.restore();
      x += widths[i] + space;
    }
  });
  ctx.restore();
}

// Name tag: comic caption box that slides in with an accent bar.
export function nameTag(ctx, t, t0, t1, x, y, name, sub, col, align = 'left') {
  const a = clamp((t - t0) / 0.12) * clamp((t1 - t) / 0.15);
  if (a <= 0) return;
  const e = easeOut(clamp((t - t0) / 0.28));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = '62px Anton'; const w1 = ctx.measureText(name).width;
  ctx.font = '600 30px Oswald'; const w2 = sub ? ctx.measureText(sub).width : 0;
  const bw = Math.max(w1, w2) + 60, bh = sub ? 128 : 92;
  const bx = align === 'left' ? x : x - bw;
  ctx.translate(bx + (align === 'left' ? -1 : 1) * (1 - e) * 140, y); ctx.globalAlpha = a;
  ctx.transform(1, 0, -0.12, 1, 0, 0);
  ctx.fillStyle = 'rgba(6,6,10,0.82)'; ctx.fillRect(0, 0, bw, bh);
  ctx.fillStyle = col; ctx.fillRect(0, 0, 12, bh);
  ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 3; ctx.strokeRect(0, 0, bw, bh);
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  ctx.font = '62px Anton'; ctx.fillStyle = '#ffffff'; ctx.fillText(name, 32, 8);
  if (sub) { ctx.font = '600 30px Oswald'; ctx.fillStyle = col; ctx.fillText(sub, 34, 82); }
  ctx.restore();
}

// Big title (hook): slams in on frame 0, shudders, exits upward.
export function title(ctx, t, tOut = 3.55) {
  if (t > tOut + 0.5) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const inE = backOut(clamp(t / 0.22), 2.5);
  const outE = easeOut(clamp((t - tOut) / 0.45));
  const sc = lerp(1.35, 1, inE) * (1 + 0.012 * Math.sin(t * 40) * clamp(1 - t / 1.2));
  const y = 420 - outE * 700;
  ctx.translate(W / 2, y); ctx.scale(sc, sc); ctx.globalAlpha = 1 - outE;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const line = (txt, yy, size, fill, lw) => {
    ctx.font = `${size}px Anton`;
    ctx.shadowColor = 'rgba(255,90,40,0.55)'; ctx.shadowBlur = 40;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = lw; ctx.strokeText(txt, 0, yy);
    ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fillText(txt, 0, yy);
  };
  const gold = ctx.createLinearGradient(0, -200, 0, 200);
  gold.addColorStop(0, '#fff6d0'); gold.addColorStop(0.5, '#ffd44a'); gold.addColorStop(1, '#ff8a2a');
  line('WHAT IF', -175, 96, '#ffffff', 16);
  line('THANOS SNAPPED', -55, 132, gold, 20);
  line('THE OTHER HALF?', 85, 132, gold, 20);
  ctx.restore();
}

// Persistent chip that frames the story as hypothetical.
export function chip(ctx, t, a = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.9 * a;
  ctx.font = '600 30px Oswald'; const txt = 'ALTERNATE TIMELINE  •  FAN THEORY';
  const w = ctx.measureText(txt).width + 44;
  const x = W / 2 - w / 2, y = 196;
  ctx.fillStyle = 'rgba(8,8,12,0.6)'; ctx.beginPath(); ctx.roundRect(x, y, w, 50, 25); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,59,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd93b'; ctx.beginPath(); ctx.arc(x + 22, y + 25, 6 * (0.7 + 0.3 * Math.sin(t * 5)), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(txt, x + 36, y + 26);
  ctx.restore();
}

// Final question card.
export function finalCard(ctx, t, t0) {
  const a = clamp((t - t0) / 0.25);
  if (a <= 0) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const e = backOut(clamp((t - t0) / 0.35), 1.8);
  ctx.translate(W / 2, 520); ctx.scale(lerp(0.6, 1, e), lerp(0.6, 1, e)); ctx.globalAlpha = a;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const line = (txt, yy, size, fill) => {
    ctx.font = `${size}px Anton`; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255,190,90,0.6)'; ctx.shadowBlur = 36;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 18; ctx.strokeText(txt, 0, yy);
    ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fillText(txt, 0, yy);
  };
  line('WOULD THIS', -130, 118, '#ffffff');
  line('ENDING HAVE', -10, 118, '#ffffff');
  line('BEEN BETTER?', 110, 118, '#ffd93b');
  const b = clamp((t - t0 - 0.9) / 0.3);
  if (b > 0) {
    ctx.globalAlpha = a * b; ctx.font = '600 40px Oswald';
    ctx.fillStyle = 'rgba(8,8,12,0.7)'; ctx.beginPath(); ctx.roundRect(-300, 200, 600, 70, 35); ctx.fill();
    ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText('YES OR NO?  COMMENT BELOW', 0, 237);
  }
  ctx.restore();
}

// Comic sound-effect word
export function sfxWord(ctx, t, t0, dur, txt, x, y, size, col, rot = -0.12) {
  const k = (t - t0) / dur; if (k < 0 || k > 1) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const e = backOut(clamp(k * 5), 3);
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(e * (1 + k * 0.15), e * (1 + k * 0.15));
  ctx.globalAlpha = clamp((1 - k) * 3);
  ctx.font = `${size}px Bangers`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = size * 0.16; ctx.strokeText(txt, 0, 0);
  ctx.fillStyle = col; ctx.fillText(txt, 0, 0);
  ctx.restore();
}

// Scene caption (small narrative label, top-left like a comic panel caption)
export function caption(ctx, t, t0, t1, txt, col = '#ffd93b', y = 300) {
  const a = clamp((t - t0) / 0.2) * clamp((t1 - t) / 0.2);
  if (a <= 0) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a;
  ctx.font = '600 34px Oswald'; const w = ctx.measureText(txt).width + 40;
  const x = 70;
  ctx.fillStyle = '#f2e6c4'; ctx.fillRect(x, y, w, 60);
  ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, 60);
  ctx.fillStyle = '#111'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + 20, y + 31);
  ctx.restore();
}
