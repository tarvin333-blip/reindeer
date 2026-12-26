/**
 * Battle numbers and labels as real pixel art (PATCH 297): our own narrow letters, 6 pixels high, on the fighters' pixel grid.
 * Numbers have thick strokes and a dark rim; words have thin strokes and only a pixel shadow (a rim round thin strokes closes up into a dark box).
 * Built once per colour, then only copied.
 */
const FONT: Record<string, string> = {
  '0': '.##.|#..#|#..#|#..#|#..#|.##.', '1': '.#|##|.#|.#|.#|.#', '2': '###.|...#|..#.|.#..|#...|####', '3': '###.|...#|.##.|...#|...#|###.', '4': '#..#|#..#|#..#|####|...#|...#',
  '5': '####|#...|###.|...#|...#|###.', '6': '.##.|#...|###.|#..#|#..#|.##.', '7': '####|...#|..#.|..#.|.#..|.#..', '8': '.##.|#..#|.##.|#..#|#..#|.##.', '9': '.##.|#..#|#..#|.###|...#|.##.',
  A: '.##.|#..#|#..#|####|#..#|#..#', B: '###.|#..#|###.|#..#|#..#|###.', C: '.###|#...|#...|#...|#...|.###', D: '###.|#..#|#..#|#..#|#..#|###.', E: '####|#...|###.|#...|#...|####',
  F: '####|#...|###.|#...|#...|#...', G: '.###|#...|#...|#.##|#..#|.###', H: '#..#|#..#|####|#..#|#..#|#..#', I: '#|#|#|#|#|#', J: '..#|..#|..#|..#|#.#|.#.', K: '#..#|#.#.|##..|#.#.|#..#|#..#',
  L: '#...|#...|#...|#...|#...|####', M: '#...#|##.##|#.#.#|#...#|#...#|#...#', N: '#..#|##.#|##.#|#.##|#.##|#..#', O: '.##.|#..#|#..#|#..#|#..#|.##.', P: '###.|#..#|#..#|###.|#...|#...',
  Q: '.##.|#..#|#..#|#..#|#.#.|.#.#', R: '###.|#..#|#..#|###.|#.#.|#..#', S: '.###|#...|.##.|...#|...#|###.', T: '###|.#.|.#.|.#.|.#.|.#.', U: '#..#|#..#|#..#|#..#|#..#|.##.', V: '#.#|#.#|#.#|#.#|#.#|.#.',
  W: '#...#|#...#|#...#|#.#.#|##.##|#...#', X: '#.#|#.#|.#.|.#.|#.#|#.#', Y: '#.#|#.#|#.#|.#.|.#.|.#.', Z: '####|...#|..#.|.#..|#...|####',
  '-': '...|...|...|###|...|...', '+': '...|.#.|.#.|###|.#.|.#.', '!': '#|#|#|#|.|#', '%': '#..#|...#|..#.|.#..|#...|#..#', '.': '.|.|.|.|.|#', ':': '.|#|.|.|#|.', "'": '#|#|.|.|.|.', '/': '..#|..#|.#.|.#.|#..|#..',
  ' ': '..|..|..|..|..|..'
};
interface Ink { top: string; body: string; foot: string; rim: string }
const INKS: Record<string, Ink> = {
  normal: { top: '#ffffff', body: '#fff0d2', foot: '#e0bf94', rim: '#2e2438' }, heavy: { top: '#fff0dc', body: '#ffb08c', foot: '#ec7258', rim: '#4d1f26' },
  crit: { top: '#ffffff', body: '#ffe45c', foot: '#ff9c34', rim: '#591c25' }, boss: { top: '#ffdcdc', body: '#ff8e98', foot: '#e4506a', rim: '#471622' },
  magic: { top: '#ffffff', body: '#e2c6ff', foot: '#b088ec', rim: '#33204a' }, heal: { top: '#f0fff0', body: '#94f0b4', foot: '#48c07c', rim: '#17402c' },
  shield: { top: '#ffffff', body: '#a4e0ff', foot: '#58acec', rim: '#1a3450' }, mate: { top: '#ffffff', body: '#bfe6ff', foot: '#7cb4f0', rim: '#1d2a52' }
};
/** CSS px per art pixel: close to the fighters' own 3, a critical a little more, names and side effects less (rounded to whole screen pixels). */
const quiet = (variant: string): boolean => /skill-name|dmg-small|dmg-mate|word/.test(variant);
export const textSize = (variant: string): number => quiet(variant) ? 2 : /dmg-crit/.test(variant) ? 3.5 : /dmg-heal|dmg-shield/.test(variant) ? 2.2 : 2.7;

const built = new Map<string, HTMLCanvasElement>();
/** One letter ready for the page, or null when the font does not have it (icons keep their own pictures). */
export function pixelLetter(ch: string, variant: string): HTMLCanvasElement | null {
  const up = ch === '\u00a0' ? ' ' : ch.toUpperCase(), art = FONT[up];
  if (!art) return null;
  const kind = /dmg-(\w+)/.exec(variant)?.[1] ?? 'normal', ink = INKS[kind] ?? INKS.normal, thin = quiet(variant), key = up + kind + thin;
  let from = built.get(key);
  if (!from) {
    const rows = art.split('|'), w = rows[0].length;
    from = document.createElement('canvas');
    from.width = w + (thin || up === ' ' ? 2 : 3); from.height = 9;
    const c = from.getContext('2d')!, on = (f: (x: number, y: number) => void): void => rows.forEach((r, y) => [...r].forEach((p, x) => { if (p === '#') f(x, y); }));
    c.fillStyle = ink.rim;
    if (thin) on((x, y) => { c.fillRect(x + 1, y + 2, 1, 1); c.fillRect(x + 2, y + 2, 1, 1); });
    else on((x, y) => { c.fillRect(x, y + 1, 4, 1); c.fillRect(x + 1, y, 2, 4); }); // rim without corners, one pixel deeper below
    on((x, y) => { c.fillStyle = y < 2 ? ink.top : y < 4 ? ink.body : ink.foot; c.fillRect(x + 1, y + 1, thin ? 1 : 2, 1); });
    built.set(key, from);
  }
  const cv = document.createElement('canvas');
  cv.width = from.width; cv.height = from.height;
  cv.getContext('2d')!.drawImage(from, 0, 0);
  // whole screen pixels per art pixel, or some columns come out wider than others
  const real = window.devicePixelRatio || 1, k = Math.max(1, Math.round(textSize(variant) * real)) / real;
  cv.style.cssText = `width:${cv.width * k}px;height:${cv.height * k}px;margin-right:${-k}px`;
  return cv;
}
