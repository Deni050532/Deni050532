import * as C from './cast.js';
let g; export function init(c) { g = c.getContext('2d'); }
export function renderFrame(f) { const t = f / 30; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2c9434'; g.fillRect(0, 0, 1080, 1920);
  const at = (x, y, s, fn) => { g.save(); g.translate(x, y); g.scale(s, s); fn(g); g.restore(); }; const H = (n, p) => q => C.human(q, { ...C.CAST[n], t, ...p });
  at(130, 330, .28, H('giant', { face: { brow: .7, mouth: 'grin' } })); at(350, 330, .28, H('cowboy', { face: { look: [0, 0], brow: .2 } })); at(570, 330, .28, H('viking', { face: { brow: .8, mouth: 'shout' } })); at(790, 330, .28, H('pirate', { face: { mouth: 'smirk' } })); at(980, 330, .28, H('ref', { face: { eye: 1.3, mouth: 'wob', sweat: 1 } }));
  at(130, 700, .28, H('charger', { face: { mouth: 'grin' }, hl: [-200, -720], hr: [200, -760] })); at(430, 700, .28, H('saint', { face: { mouth: 'smile' }, wings: C.wingsFn(t) })); at(720, 700, .28, H('safari', { face: { mouth: 'o' } })); at(950, 700, .3, q => C.dolphin(q, { t, face: { eye: 1.3, open: .6, sweat: 1 } }));
  at(260, 1030, .34, q => C.beast(q, { kind: 'lion', t, roar: 1 })); at(760, 1030, .34, q => C.beast(q, { kind: 'bear', t }));
  at(250, 1370, .35, q => C.eagle(q, { t, scream: 1 })); at(800, 1270, .42, q => C.jetSide(q, { t, pilot: { face: { eye: 1.6, mouth: 'o' } } }));
  at(270, 1880, .4, q => C.ship(q, { t, kind: 'viking' })); at(800, 1880, .4, q => C.ship(q, { t, kind: 'pirate' })); at(800, 1500, .2, q => C.jetFront(q, { t })); at(560, 1480, .3, q => C.trophy(q, 0, 0)); at(560, 1340, .5, q => C.mapProp(q, 0, 0)); }
