import { W, H } from './core.js';
import { drawFigure, pose, CAST } from './figure.js';
let ctx;
export async function init(c) { ctx = c.getContext('2d'); }
const ids = Object.keys(CAST);
const poses = ['stand', 'heroic', 'reach', 'horror', 'kneel', 'cast', 'armUp', 'crouchH', 'land', 'float', 'struggle', 'hold'];
export function renderFrame(f) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2140'); g.addColorStop(1, '#5a3a3a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (f === 0) {
    ids.forEach((id, i) => {
      const x = 140 + (i % 4) * 270, y = 560 + Math.floor(i / 4) * 620;
      drawFigure(ctx, id, pose('heroic'), x, y, 420, { t: 1, light: [0.8, -0.6], yaw: 0.6 });
      ctx.fillStyle = '#fff'; ctx.font = '28px Oswald'; ctx.fillText(id, x - 60, y + 40);
    });
  } else {
    poses.forEach((pn, i) => {
      const x = 140 + (i % 4) * 270, y = 560 + Math.floor(i / 4) * 620;
      drawFigure(ctx, f === 1 ? 'peter' : 'wanda', pose(pn), x, y, 420, { t: 1, light: [0.8, -0.6] });
      ctx.fillStyle = '#fff'; ctx.font = '28px Oswald'; ctx.fillText(pn, x - 60, y + 40);
    });
    if (f === 2) drawFigure(ctx, 'tony', pose('stand'), 900, 1850, 300, { t: 1, dust: { p: 0.5, dur: 3 } });
  }
}
