// Headless Chromium frame renderer: node tools/render.mjs OUTDIR "0-2239" [workers] [module]
// frames list: "a-b" ranges and single numbers, comma separated.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [outDir, spec = '0', workersArg = '3', mod = 'main.js'] = process.argv.slice(2);
const frames = [];
for (const part of spec.split(',')) {
  const [a, b] = part.split('-').map(Number);
  if (b === undefined) frames.push(a); else for (let f = a; f <= b; f++) frames.push(f);
}
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  const file = p.startsWith('/work/') ? path.join(root, p) : path.join(root, 'web', p === '/' ? 'index.html' : p);
  fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const port = server.address().port;
const resume = process.env.RESUME === '1';
const todo = frames.filter(f => !(resume && fs.existsSync(path.join(outDir, `f${String(f).padStart(4, '0')}.jpg`))));
const nW = Math.max(1, Math.min(Number(workersArg), todo.length));
const chunks = Array.from({ length: nW }, (_, i) => todo.filter((_, k) => k % nW === i));
let done = 0; const t0 = Date.now();
async function worker(list, wi) {
  const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-web-security'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', m => { if (m.type() === 'error') console.error(`[w${wi}]`, m.text()); });
  page.on('pageerror', e => { console.error(`[w${wi}] PAGEERROR`, e.message); process.exit(1); });
  await page.goto(`http://localhost:${port}/index.html?m=${mod}`);
  await page.waitForFunction('window.ready === true', null, { timeout: 120000 });
  for (const f of list) {
    const data = await page.evaluate(async (f) => { await window.renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', 0.95); }, f);
    fs.writeFileSync(path.join(outDir, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
    done++;
    if (done % 50 === 0 || done === todo.length) {
      const el = (Date.now() - t0) / 1000;
      console.log(`progress ${done}/${todo.length} frames  ${el.toFixed(0)}s  eta ${((todo.length - done) * el / done).toFixed(0)}s`);
    }
  }
  await browser.close();
}
await Promise.all(chunks.map((c, i) => worker(c, i)));
server.close();
console.log('RENDER DONE', todo.length, 'frames in', ((Date.now() - t0) / 1000).toFixed(1), 's');
