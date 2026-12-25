/**
 * Manga lettering for cut-ins (PATCH 271): solid 3D pixel letters that slam onto the lower edge of the band one after another.
 * Every letter is built once (glyph smoothed to 16px, lit from the upper left, thick side below, ink all round) and only moved afterwards.
 */
const PX = 2; // CSS px per art pixel
interface Look { top: string; body: string; low: string; side: string }
const LOOKS: Record<string, Look> = {
  striker: { top: '#fff0b8', body: '#ffb63c', low: '#ff6a34', side: '#7c1c2c' }, vanguard: { top: '#fff6c8', body: '#ffd050', low: '#c884e0', side: '#54307c' },
  frost: { top: '#ffffff', body: '#a4ecff', low: '#58b0ff', side: '#1c3c8c' }, cleric: { top: '#ffffff', body: '#ffeeb0', low: '#f0a848', side: '#8c4c2c' },
  archer: { top: '#fbffc4', body: '#b8ec50', low: '#4cc468', side: '#14503c' }, scythe: { top: '#f4e4ff', body: '#c49cff', low: '#9474ff', side: '#281c64' },
  hurt: { top: '#fffbd0', body: '#ffe04c', low: '#ff6c34', side: '#8c1c34' }, boss: { top: '#ffe4d4', body: '#ff8c6c', low: '#f04858', side: '#4c1034' }
};
const INK = '#1b1230';

/** The display font's 8x8 letters as numbers (one byte per row): reading them off a canvas gave torn letters on some machines. */
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,-'&";
const ROWS = ('386cc6c6fec6c600 fcc6c6fcc6c6fc00 3c66c0c0c0663c00 f8ccc6c6c6ccf800 fec0c0fcc0c0fe00 fec0c0fcc0c0c000 3e60c0cec6663e00 ' +
  'c6c6c6fec6c6c600 7e18181818187e00 0606060606c67c00 c6ccd8f0f8dcce00 6060606060607e00 c6eefed6d6c6c600 c6e6f6decec6c600 ' +
  '7cc6c6c6c6c67c00 fcc6c6c6fcc0c000 7cc6c6c6decc7a00 fcc6c6cef8dcce00 7cc6c07c06c67c00 7e18181818181800 c6c6c6c6c6c67c00 ' +
  'c6c6c6ee7c381000 d6d6d6d6feee4400 c6c66c386cc6c600 6666663c18181800 fe0e1c3870e0fe00 384cc6c6c6643800 1838181818187e00 ' +
  '7cc60e3c78e0fe00 7e0c183c06c67c00 1c3c6cccfe0c0c00 fcc0fc0606c67c00 3c60c0fcc6c67c00 fec60c1830303000 78c4e4789e867c00 ' +
  '7cc6c67e060c7800 3838383030003000 7cfec60c38003800 0000000000303000 0000000000303060 0000007e00000000 3030300000000000 ' +
  '70d8d870dacc7e00 ').split(' ');
/** Doubled with rounded corners (scale2x). */
const glyphs = new Map<string, Uint8Array>();
function glyph(ch: string): Uint8Array {
  const old = glyphs.get(ch);
  if (old) return old;
  const rows = ROWS[Math.max(0, ABC.indexOf(ch))], on = (x: number, y: number) => x > 0 && y > 0 && x < 9 && y < 9 && (parseInt(rows.slice(y * 2 - 2, y * 2), 16) >> (8 - x) & 1) === 1;
  const g = new Uint8Array(400);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    const p = on(x, y), a = on(x, y - 1), b = on(x + 1, y), c = on(x - 1, y), e = on(x, y + 1), k = y * 40 + x * 2;
    g[k] = +(c === a && c !== e && a !== b ? a : p); g[k + 1] = +(a === b && a !== c && b !== e ? b : p);
    g[k + 20] = +(e === c && e !== b && c !== a ? c : p); g[k + 21] = +(b === e && b !== a && e !== c ? b : p);
  }
  glyphs.set(ch, g);
  return g;
}
const DEEP = 4, EDGE = 2, BOX = 20 + DEEP + EDGE * 2;
/** [ink, letter]: all the ink of a word is laid down first, or each letter would cut into the one before it. Written pixel by pixel, no canvas calls. */
function letter(ch: string, look: Look): [HTMLCanvasElement, HTMLCanvasElement] {
  const g = glyph(ch), on = (x: number, y: number) => x >= 0 && y >= 0 && x < 20 && y < 20 && g[y * 20 + x] === 1;
  const all = (f: (x: number, y: number) => void) => { for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (on(x, y)) f(x, y); };
  const sheet = (paint: (dot: (x: number, y: number, col: string) => void) => void) => {
    const cv = document.createElement('canvas'), im = new ImageData(BOX, BOX), px = new Uint32Array(im.data.buffer);
    cv.width = cv.height = BOX;
    paint((x, y, col) => { const v = parseInt(col.slice(1), 16); px[y * BOX + x] = 0xff000000 | (v & 255) << 16 | (v & 0xff00) | v >> 16; });
    cv.getContext('2d')!.putImageData(im, 0, 0);
    return cv;
  };
  return [
    sheet(dot => all((x, y) => { for (let b = 0; b <= EDGE * 2 + DEEP; b++) for (let a = 0; a <= EDGE * 2 + (DEEP >> 1); a++) dot(x + a, y + b, INK); })),
    sheet(dot => {
      for (let d = DEEP; d > 0; d--) all((x, y) => dot(x + EDGE + (d >> 1), y + EDGE + d, look.side));
      all((x, y) => {
        const lit = !on(x, y - 1) || !on(x - 1, y), dim = !on(x + 1, y) || !on(x, y + 1);
        dot(x + EDGE, y + EDGE, lit ? '#ffffff' : y < 6 ? look.top : y < 12 || (y === 12 && x % 2) ? look.body : dim || y > 13 ? look.low : look.body);
      });
    })
  ];
}

interface Char { art: [HTMLCanvasElement, HTMLCanvasElement]; size: number; x: number; y: number; tilt: number; at: number }
export interface Shout { canvas: HTMLCanvasElement; draw(sec: number): void }
/** At most two lines, broken where the halves are most even. */
export function shoutLines(text: string, perLine: number): string[] {
  if (text.length <= perLine) return [text];
  const w = text.split(' ');
  let best = [text], score = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), s = Math.max(a.length, b.length);
    if (s < score) { score = s; best = [a, b]; }
  }
  return best;
}
/**
 * `delay` = seconds until the first letter lands, `side` = where the speaker stands (the words lean away from it),
 * `mood`: hurt letters are knocked about, cast letters float on a wave.
 */
export function makeShout(text: string, who: string, cssW: number, o: { delay: number; mood: 'hurt' | 'cast' | 'cry'; enemy: boolean }): Shout {
  const W = Math.floor(cssW / PX), H = 78, look = o.mood === 'hurt' ? LOOKS.hurt : LOOKS[who] ?? LOOKS.boss, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H; canvas.className = 'cutin-shout';
  const c = canvas.getContext('2d')!, lines = shoutLines(text, Math.floor((W - 8) / 18)), chars: Char[] = [], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  c.imageSmoothingEnabled = false;
  const lean = o.enemy ? -1 : 1;
  let n = 0;
  lines.forEach((line, r) => {
    const size = Math.max(.8, Math.min(lines.length > 1 ? 1.25 : 1.6, (W - 14) / line.length / 18)), step = 18 * size, x0 = (W - step * line.length) / 2 + (lines.length > 1 ? (r ? 5 : -5) * lean : 0);
    [...line].forEach((ch, i) => {
      if (ch === ' ') return;
      const q = (i + .5) / line.length - .5, jolt = ((i * 7 + r * 3) % 5 - 2);
      const y = (lines.length > 1 ? 20 + r * 31 : 38) - q * 12 * lean + (o.mood === 'hurt' ? jolt * 1.4 : 0);
      chars.push({ art: letter(ch, look), size, x: x0 + step * (i + .5), y, tilt: -.07 * lean + (o.mood === 'hurt' ? jolt * .07 : 0), at: o.delay + n++ * .042 });
    });
  });
  const full = o.delay + n * .042 + .16, END = 2.02;
  return { canvas, draw(sec) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    if (sec > full && sec < full + .3) { // the last letter lands: short strokes of emphasis at both ends
      const k = (sec - full) / .3, a = chars[0], b = chars[chars.length - 1];
      for (const [p, s] of [[a, -1], [b, 1]] as const) for (let i = -1; i < 2; i++) {
        const d = 14 + k * 9, len = Math.round(9 * (1 - k)), g = i * .55;
        for (let j = 0; j < len; j++) { c.fillStyle = INK; c.fillRect(Math.round(p.x + s * (d + j) * Math.cos(g)) - 1, Math.round(p.y + (d + j) * Math.sin(g)) - 1, 4, 4); }
        for (let j = 0; j < len; j++) { c.fillStyle = look.top; c.fillRect(Math.round(p.x + s * (d + j) * Math.cos(g)), Math.round(p.y + (d + j) * Math.sin(g)), 2, 2); }
      }
    }
    for (const layer of [0, 1]) chars.forEach((p, i) => {
      const t = sec - p.at;
      if (t < 0) return;
      let k = 1, x = p.x, y = p.y, tilt = p.tilt;
      if (calm) k = 1;
      else if (t < .1) k = 2.5 - 1.7 * (t / .1) ** 2;            // flies at the reader and hits the page
      else if (t < .17) k = .8 + .38 * ((t - .1) / .07);
      else if (t < .25) k = 1.18 - .18 * ((t - .17) / .08);
      else if (sec < END) {
        if (o.mood === 'hurt') { const s = Math.max(0, 1 - (t - .25) / .7); x += Math.sin(t * 61 + i * 2) * 1.6 * s; y += Math.cos(t * 53 + i) * 1.4 * s; }
        else if (o.mood === 'cast') y += Math.round(Math.sin(sec * 6 - i * .55) * 1.8);
        else k = 1 + Math.max(0, Math.sin((sec - full) * 9 - i * .4)) * .07;
      }
      if (sec > END) { // they drop off the page
        const f = sec - END - (i % 4) * .012;
        if (f > 0) { y += 340 * f * f * 4 - 50 * f; x += (i / chars.length - .5) * 60 * f; tilt += (i % 2 ? 2 : -2) * f; }
      }
      const cos = Math.cos(tilt) * k * p.size, sin = Math.sin(tilt) * k * p.size;
      c.setTransform(cos, sin, -sin, cos, Math.round(x), Math.round(y));
      c.drawImage(p.art[layer], -12, -12);
    });
  } };
}
