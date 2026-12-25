/**
 * What drifts round a board skin (PATCH 271): every theme has its own small drawn things (petals, maple leaves, embers, runes of light ...),
 * moving the way they would: leaves and petals swing and tumble down, embers climb and flicker, sparks fall in an arc.
 * They keep to the margins and the outer edge of the board, so the blocks stay readable.
 */
type Way = 'tumble' | 'flake' | 'ember' | 'bubble' | 'spark' | 'twinkle';
interface Bit { rows: string[]; way: Way; n: number; speed: number; size?: number }
interface Air { ink: Record<string, string>; bits: Bit[]; comet?: string }
const FLAKE = ['..a..', 'a.a.a', '.aba.', 'aabaa', '.aba.', 'a.a.a', '..a..'], TWINK = ['..a..', '..b..', 'abcba', '..b..', '..a..'], DOT = ['.a.', 'aba', '.a.'];
const EMBER = ['..a.', '.ab.', 'abca', 'abba', '.aa.'], SPARK = ['a..', 'bb.', '.cb', '..a'], RING = ['.aa.', 'a.ba', 'a..a', '.aa.'];
const AIRS: Record<string, Air> = {
  cats: { ink: { a: '#cfe6ff', b: '#ffffff', p: '#ff8fae', q: '#ffd0dc' }, bits: [{ rows: FLAKE, way: 'flake', n: 6, speed: .05 }, { rows: ['pp.pp', 'pqppp', '.ppp.', '..p..'], way: 'bubble', n: 2, speed: .05 }] },
  cocoa: { ink: { a: '#fff4e4', b: '#ffffff', r: '#e8384c', w: '#ffffff' }, bits: [{ rows: FLAKE, way: 'flake', n: 6, speed: .05 }, { rows: ['.rwr.', 'rwrww', 'wrrrw', 'wwrwr', '.rwr.'], way: 'tumble', n: 2, speed: .06 }] },
  wyrm: { ink: { a: '#ff5a1c', b: '#ffb02c', c: '#fff0a0' }, bits: [{ rows: EMBER, way: 'ember', n: 9, speed: .13 }, { rows: DOT, way: 'ember', n: 5, speed: .2 }] },
  astral: { ink: { a: '#6c8cff', b: '#b8dcff', c: '#ffffff' }, bits: [{ rows: TWINK, way: 'twinkle', n: 8, speed: .16 }, { rows: DOT, way: 'bubble', n: 4, speed: .04 }], comet: '#d8f0ff' },
  velvet: { ink: { a: '#ffd88c', b: '#fff6d8', r: '#a8142c', s: '#e84058', t: '#ff90a0' }, bits: [{ rows: ['...st.', '.sssts', 'rsssts', 'rrsss.', '.rrs..'], way: 'tumble', n: 7, speed: .06 }, { rows: RING, way: 'bubble', n: 4, speed: .08 }] },
  mecha: { ink: { a: '#3cb8ff', b: '#a8ecff', c: '#ffffff', o: '#ff8c3c' }, bits: [{ rows: SPARK, way: 'spark', n: 7, speed: .5 }, { rows: TWINK, way: 'twinkle', n: 4, speed: .3 }] },
  garage: { ink: { a: '#ff4c9c', b: '#ff9cd0', c: '#ffffff', y: '#ffd040', z: '#fff4b0' }, bits: [{ rows: ['..yy', '.yz.', 'yzzy', '.zy.', 'yy..'], way: 'twinkle', n: 4, speed: .22 }, { rows: SPARK, way: 'spark', n: 4, speed: .45 }, { rows: FLAKE.map(r => r.replace(/b/g, 'c').replace(/a/g, 'b')), way: 'flake', n: 4, speed: .05 }] },
  viking: { ink: { a: '#bfe4ff', b: '#ffffff', d: '#1c2c4c', e: '#48649c' }, bits: [{ rows: FLAKE, way: 'flake', n: 8, speed: .1 }, { rows: ['....de', '..ddee', '.dede.', 'ddee..', 'd.....'], way: 'tumble', n: 2, speed: .05 }] },
  ronin: { ink: { a: '#ff5a24', b: '#ffb040', c: '#fff0a0', r: '#c82820', s: '#ff6430', t: '#ffa850' }, bits: [{ rows: ['..s..', 'r.t.r', 'sstss', '.sts.', 'r.r.r', '..r..'], way: 'tumble', n: 8, speed: .06 }, { rows: DOT, way: 'ember', n: 4, speed: .12 }] }
};
const made = new Map<string, HTMLCanvasElement[]>();
function pictures(id: string, air: Air) {
  let list = made.get(id);
  if (!list) made.set(id, list = air.bits.map(b => {
    const cv = document.createElement('canvas'), c = cv.getContext('2d')!;
    cv.width = Math.max(...b.rows.map(r => r.length)); cv.height = b.rows.length;
    b.rows.forEach((r, y) => [...r].forEach((k, x) => { if (air.ink[k]) { c.fillStyle = air.ink[k]; c.fillRect(x, y, 1, 1); } }));
    return cv;
  }));
  return list;
}
const frac = (v: number) => v - Math.floor(v);
/** `gutter` / `right` = edges of the board, all in CSS px. */
export function drawAir(c: CanvasRenderingContext2D, id: string, w: number, h: number, gutter: number, right: number, cell: number, t: number): void {
  const air = AIRS[id];
  if (!air) return;
  const pics = pictures(id, air), px = Math.max(1.5, cell / 18);
  c.imageSmoothingEnabled = false;
  air.bits.forEach((b, q) => {
    const art = pics[q], W = art.width * px, H = art.height * px;
    for (let i = 0; i < b.n; i++) {
      const seed = i * .618 + q * .37, life = seed + t * b.speed * (.8 + i % 3 * .25), f = frac(life), turn = Math.floor(life), side = i % 2;
      const room = gutter + cell * .55, at = frac(turn * .381 + i * .271 + q * .13); // where in its margin this one lives
      let x = side ? w - room * at : room * at, y: number, a = Math.min(1, Math.sin(f * Math.PI) * 2.2), sx = 1;
      if (b.way === 'tumble') { x += Math.sin(f * 11 + i * 2) * cell * .32 + f * cell * .5; y = h * (f * 1.05 - .03); sx = Math.cos(f * 17 + i * 1.7); }
      else if (b.way === 'flake') { x += Math.sin(f * 8 + i) * cell * .22 + (id === 'viking' ? f * cell * 1.3 : 0); y = h * (f * 1.05 - .03); sx = .55 + .45 * Math.abs(Math.cos(f * 9 + i)); }
      else if (b.way === 'ember') { x += Math.sin(f * 13 + i * 2) * cell * .16 * (.4 + f); y = h * (.98 - f * (.55 + i % 3 * .15)); a *= Math.sin(t * 17 + i * 5) > -.75 ? 1 - f * .35 : .3; }
      else if (b.way === 'bubble') { x += Math.sin(f * 9 + i * 2) * cell * .14; y = h * (.96 - f * .8); }
      else if (b.way === 'spark') { const v = (f - .28) / .72; y = h * (.35 + .5 * frac(turn * .47 + i * .31)) + (v * v * 1.7 - .55 * f) * cell; x += (side ? -1 : 1) * f * cell * .9; a = f < .75 ? 1 : (1 - f) * 4; sx = side ? -1 : 1; }
      else { y = h * (.06 + .82 * frac(turn * .53 + i * .29)); const g = Math.sin(f * Math.PI); a = g > .3 ? 1 : g * 3; sx = g; }
      const s = b.way === 'twinkle' ? .5 + sx * .7 : 1, ww = Math.max(px, Math.round(W * (b.way === 'twinkle' ? s : Math.abs(sx)) / px) * px), hh = Math.round(H * s);
      c.globalAlpha = a * .95;
      if (sx < 0) { c.save(); c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(art, -ww / 2, Math.round(y - hh / 2), ww, hh); c.restore(); }
      else c.drawImage(art, Math.round(x - ww / 2), Math.round(y - hh / 2), ww, hh);
    }
  });
  if (air.comet) { // one falling star every nine seconds, across the open sky above the pile
    const f = frac(t / 9) * 9 / .8;
    if (f < 1) {
      const n = Math.floor(t / 9), x0 = w * (.1 + .5 * frac(n * .618)), y0 = h * .02;
      c.fillStyle = air.comet;
      for (let i = 0; i < 12; i++) { const g = f - i * .025; if (g < 0) break; c.globalAlpha = (1 - i / 12) * Math.min(1, (1 - f) * 4); const s = Math.max(1, Math.round(4 - i * .28)); c.fillRect(Math.round((x0 + g * w * .42) / 2) * 2, Math.round((y0 + g * h * .16) / 2) * 2, s, s); }
    }
  }
  c.globalAlpha = 1;
}
