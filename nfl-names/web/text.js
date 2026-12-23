// Channel caption style: heavy uppercase sans, thick dark outline, team-coloured names, word-locked.
import { W, H, clamp, lerp, backOut, easeOut } from './core.js';
import { INK } from './engine.js';
const Y = '#ffd93b', TEAM = { DOLPHINS: '#3fe0d8', DETROIT: '#5fb8ff', LIONS: '#5fb8ff', CHICAGO: '#ff8a4a', BEARS: '#ff8a4a', DALLAS: '#9fc3ff', COWBOYS: '#9fc3ff', PHILADELPHIA: '#4fe0a0', EAGLES: '#4fe0a0', MINNESOTA: '#c08cff', VIKINGS: '#c08cff', TAMPA: '#ff6b62', BAY: '#ff6b62', PIRATES: '#ff6b62', JETS: '#58e08a', GIANTS: '#6aa8ff', CHARGERS: '#6fd0ff', LOS: '#6fd0ff', ANGELES: '#6fd0ff', SAINTS: '#f0cd7a' };
// | splits captions, *word* = yellow; team names colour themselves
const G = `If every|*NFL* team|became its|*actual* name,|who would|!survive?!
First of all,|the Dolphins are in|!serious! !trouble.!|We're playing on|*grass.*
Detroit brings|an entire pride|of lions.|Chicago brings bears.|And suddenly,|the *NFC* *North* is|a *wildlife* documentary.
Dallas shows up|with cowboys.|But Philadelphia|sends an *army*|of eagles.|*Good* *luck*|aiming at that.
Minnesota brings|Vikings.|Tampa Bay brings|pirates.|And somehow,|we've turned football|into a *history* lesson.
Then everybody|*hears* something.|The New York Jets.|*Actual* fighter jets.
At this point,|you're probably|thinking it's *over.*|But there's one|!massive! problem.|The New York Giants.
These guys are|*literally* catching|*airplanes*|like footballs.
And just when|the Giants start|*celebrating...*|Here come the|Los Angeles Chargers.
*Lightning* strikes|the *tallest* thing|on the field.|!Game! !over.!|The Chargers|*finally* win something.
But *wait.*|Did we forget|that the Saints|might have|*divine* intervention?|Be *honest...*|who's *actually*|winning this battle?`;
let groups = [];
export function buildSubs(words) {
  let i = 0; groups = [];
  for (const s of G.split(/[|\n]/)) {
    const tk = s.trim().split(/\s+/).map(w => { const y = w.startsWith('*'), red = w.startsWith('!'); w = w.replace(/[*!]/g, ''); const src = words[i++]; if (!src || src.w !== w) throw new Error(`caption mismatch ${w} / ${src && src.w}`); const T = w.toUpperCase(), key = T.replace(/[^A-Z]/g, ''); return { T, col: TEAM[key] || (red ? '#ff4b55' : y ? Y : '#fff'), s: src.s, e: src.e }; });
    groups.push({ tk, s: tk[0].s, e: tk[tk.length - 1].e });
  }
  if (i !== words.length) throw new Error('captions incomplete');
  groups.forEach((q, k) => { const n = groups[k + 1]; q.a = q.s - .05; q.b = n ? Math.min(n.s - .05, q.e + .5) : q.e + .25; });
}
export function drawSubs(g, t, yc) {
  const q = groups.find(q => t >= q.a && t < q.b); if (!q) return;
  const fs = 90, sp = fs * .36, age = t - q.a; g.save(); g.font = `800 ${fs}px OS`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round';
  const w = q.tk.map(k => g.measureText(k.T).width), L = [[]]; let x = 0;
  q.tk.forEach((k, i) => { if (L.at(-1).length && x + sp + w[i] > 880) { L.push([]); x = 0; } L.at(-1).push(i); x += (x ? sp : 0) + w[i]; });
  const max = Math.max(...L.map(l => l.reduce((a, i) => a + w[i] + sp, -sp))), fit = Math.min(1, 840 / max), sc = fit * lerp(.7, 1, backOut(clamp(age / .17), 2.4));
  g.translate(515, yc); g.scale(sc, sc); g.globalAlpha = clamp(age / .05);
  for (const pass of [0, 1]) L.forEach((l, li) => { let x = -(l.reduce((a, i) => a + w[i] + sp, -sp)) / 2; const y = (li - (L.length - 1) / 2) * 122; for (const i of l) { const k = q.tk[i], on = t >= k.s - .03 && t < k.e, u = clamp((t - k.s + .03) / .2), pop = 1 + (on ? .06 * Math.sin(Math.PI * u) : 0); g.save(); g.translate(x + w[i] / 2, y); g.scale(pop, pop); if (!pass) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 9; g.strokeStyle = '#0b1022'; g.lineWidth = 30; g.strokeText(k.T, 0, 0); } else { g.fillStyle = k.col; g.fillText(k.T, 0, 0); } g.restore(); x += w[i] + sp; } });
  g.restore();
}
// white/red headline pills
export function pill(g, t, t0, t1, txt, y, size, bg, fg, rot, from = -1) {
  if (t < t0 || t > t1 + .25) return; const e = t0 < 0 ? 1 : backOut(clamp((t - t0) / .28), 1.9), o = clamp((t - t1) / .25); g.save(); g.translate(515 + from * (1 - e) * 900 + o * o * 1200, y); g.rotate(rot + Math.sin(t * 2.2) * .006); g.font = `800 ${size}px OS`; const w = g.measureText(txt).width + size * .75, h = size * 1.32; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 9; g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 24); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, size * .05); g.restore();
}
export function bubble(g, t, t0, t1, txt, x, y, tx, ty, size = 64) {
  if (t < t0 || t > t1) return; const s = backOut(clamp((t - t0) / .2), 2.6) * (1 - easeOut(clamp((t - t1 + .12) / .12))); if (s <= .01) return;
  const L = txt.split('\n'); g.save(); g.font = `800 ${size}px OS`; const w = Math.max(...L.map(l => g.measureText(l).width)) + 76, h = L.length * size * 1.12 + 56;
  g.translate(tx, ty); g.scale(s, s); g.rotate(Math.sin(t * 5) * .012); g.translate(x - tx, y - ty); const px = clamp((tx - x) * .45, -w / 2 + 70, w / 2 - 70), dn = ty > y ? 1 : -1;
  const B = () => { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 46); }, Tl = () => { g.beginPath(); g.moveTo(px - 30, dn * (h / 2 - 8)); g.lineTo(tx - x, ty - y); g.lineTo(px + 30, dn * (h / 2 - 8)); };
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 20; B(); g.stroke(); Tl(); g.stroke(); g.fillStyle = '#fff'; B(); g.fill(); Tl(); g.fill();
  g.fillStyle = '#1b1020'; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, 0, (i - (L.length - 1) / 2) * size * 1.12 + 3)); g.restore();
}
// "TEAMS LEFT" counter: running elimination gag
export function counter(g, t, keys, vis) {
  if (vis <= 0) return; let i = 0; while (i + 1 < keys.length && t >= keys[i + 1][0]) i++; let v = keys[i][1]; const p = keys[i - 1], u = t - keys[i][0]; if (p && u < (keys[i][2] || .3)) v = Math.round(lerp(p[1], v, clamp(u / (keys[i][2] || .3))));
  const pop = p ? 1 + .22 * Math.exp(-u * 7) * Math.cos(u * 22) : 1, hot = p && u < .7; g.save(); g.translate(170, 236 - (1 - vis) * 260); g.scale(pop, pop); g.rotate(-.02); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 14; g.shadowOffsetY = 7;
  g.fillStyle = hot ? '#d8232f' : '#10163a'; g.beginPath(); g.roundRect(-118, -72, 236, 144, 24); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '800 31px OS'; g.fillText('TEAMS LEFT', 0, -40); g.fillStyle = '#ffd93b'; g.font = '800 84px OS'; g.fillText(v, 0, 24); g.restore();
}
export function comic(g, t, t0, dur, txt, x, y, size, col, rot = -.1) { const k = (t - t0) / dur; if (k < 0 || k > 1) return; const e = backOut(clamp(k * dur / .16), 3); g.save(); g.translate(x, y); g.rotate(rot); g.scale(e, e); g.globalAlpha = clamp((1 - k) * 6); g.font = `800 ${size}px OS`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = size * .36; g.strokeText(txt, 0, 0); g.strokeStyle = INK; g.lineWidth = size * .22; g.strokeText(txt, 0, 0); g.fillStyle = col; g.fillText(txt, 0, 0); g.restore(); }
export function stamp(g, t, t0, t1, txt, x, y, size, rot = -.14) { if (t < t0 || t > t1) return; const k = clamp((t - t0) / .13), s = lerp(2.6, 1, k * k); g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.globalAlpha = k; g.font = `800 ${size}px OS`; const w = g.measureText(txt).width + 60; g.fillStyle = 'rgba(255,255,255,.93)'; g.beginPath(); g.roundRect(-w / 2, -size * .72, w, size * 1.44, 18); g.fill(); g.strokeStyle = '#d8232f'; g.lineWidth = 13; g.stroke(); g.fillStyle = '#d8232f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 4); g.restore(); }
// ---------- V2: elimination system ----------
export const OTHERS = [['EAGLES', '#0f6a57'], ['VIKINGS', '#5a2d91'], ['BUCS', '#c6202c'], ['BILLS', '#1546b5'], ['PATRIOTS', '#17305f'], ['RAVENS', '#4a2d91'], ['BENGALS', '#e8651f'], ['BROWNS', '#5b3a24'], ['STEELERS', '#2b2630'], ['TEXANS', '#17305f'], ['COLTS', '#2456b8'], ['JAGUARS', '#0f6a74'], ['TITANS', '#3f86cf'], ['BRONCOS', '#e8651f'], ['CHIEFS', '#c92a2a'], ['RAIDERS', '#4a4f5e'], ['COMMANDERS', '#6e1f2b'], ['PACKERS', '#1f5a3a'], ['FALCONS', '#a3182a'], ['PANTHERS', '#2f8fd0'], ['CARDINALS', '#a3203f'], ['RAMS', '#1f55c0'], ['49ERS', '#b3282d'], ['SEAHAWKS', '#17305f']];
const chip = (g, w, h, c, txt, fs) => { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 18); g.fillStyle = c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.font = `800 ${fs}px OS`; const m = g.measureText(txt).width; g.save(); if (m > w - 28) g.scale((w - 28) / m, 1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(txt, 0, 3); g.restore(); };
const cross = (g, w, h, k) => { g.lineCap = 'round'; for (const [c, l] of [['#0b1022', 17], ['#ff2d3c', 9]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(-w / 2 + 8, -h / 2 + 8); g.lineTo(lerp(-w / 2 + 8, w / 2 - 8, clamp(k * 2)), lerp(-h / 2 + 8, h / 2 - 8, clamp(k * 2))); if (k > .5) { g.moveTo(w / 2 - 8, -h / 2 + 8); g.lineTo(lerp(w / 2 - 8, -w / 2 + 8, clamp(k * 2 - 1)), lerp(-h / 2 + 8, h / 2 - 8, clamp(k * 2 - 1))); } g.stroke(); } };
// one "OUT" card per knocked-out team, right under the counter
export function outCard(g, t, t0, list, dur = .95) { list.forEach(([n, c], i) => { const u = t - t0 - i * .12; if (u < 0 || u > dur) return; const q = backOut(clamp(u / .18), 2), o = clamp((u - dur + .15) / .15); g.save(); g.translate(170 - (1 - q) * 330 - o * 330, 352 + i * 84); g.rotate(-.03); chip(g, 232, 70, c, n, 40); cross(g, 232, 70, clamp((u - .16) / .18)); g.restore(); }); }
// jet attack: 24 teams crossed off, 28 -> 4
export function board(g, t, t0, t1) { if (t < t0 || t > t1) return; const k = easeOut(clamp((t - t0) / .16)); g.save(); g.translate(0, (1 - k) * -1500); g.beginPath(); g.roundRect(56, 330, 968, 912, 34); g.fillStyle = 'rgba(11,16,40,.93)'; g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.stroke(); g.font = '800 62px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff4b55'; g.fillText('ELIMINATED', 540, 390); OTHERS.forEach(([n, c], i) => { const x = 178 + (i % 4) * 241.5, y = 484 + Math.floor(i / 4) * 126, h = t - boardHit(i, t0), z = h > 0 ? Math.exp(-h * 14) * .2 : 0; g.save(); g.translate(x, y); g.scale(1 + z, 1 + z); g.rotate(h > 0 ? (i % 2 ? .05 : -.05) : 0); chip(g, 224, 98, h > 0 ? '#4a4d5e' : c, n, 42); if (h > 0) cross(g, 224, 98, clamp(h / .1)); g.restore(); }); g.restore(); }
export const boardHit = (i, t0) => t0 + .2 + i * .036;
// final four: one slot at a time, so the Saints twist stays hidden behind a "?"
export function finalFour(g, t, t0, t1, slots) { if (t < t0 || t > t1 + .2) return; const k = backOut(clamp((t - t0) / .3), 1.6) - easeOut(clamp((t - t1) / .2)) * 1.3; g.save(); g.translate(0, (k - 1) * 260); g.font = '800 34px OS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#0b1022'; g.strokeText('FINAL 4', 515, 172); g.fillStyle = '#ffd93b'; g.fillText('FINAL 4', 515, 172); slots.forEach(([n, c, on, down], i) => { const u = t - on, z = u > 0 ? .3 * Math.exp(-u * 8) * Math.cos(u * 20) : 0; g.save(); g.translate(158 + i * 238, 238); g.scale(1 + z, 1 + z); const dn = down && t > down[0] && t < down[1]; if (dn) g.translate(Math.sin(t * 60) * 4 * Math.exp(-(t - down[0]) * 3), 0); chip(g, 222, 72, u < 0 ? '#3a4058' : dn ? '#4a4d5e' : c, u < 0 ? '?' : dn ? down[2] : n, 40); g.restore(); }); g.restore(); }
