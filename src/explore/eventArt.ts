// Standalone transparent 24px event sprites. Each row has four animation frames.
export const localEvents: Record<number, string> = { 1: 'oven', 2: 'sled', 3: 'clock', 4: 'prism', 5: 'forge' };
export const eventNames: Record<string, string> = {
  merchant: 'Wandering Merchant',
  traveler: 'Frozen Traveler',
  campfire: 'Warm Campfire',
  altar: 'Cursed Altar',
  well: 'Frozen Well',
  oven: 'Gingerbread Oven',
  sled: 'Lost Sled',
  clock: 'Clockwork Robin',
  prism: 'Echo Prism',
  forge: 'Ember Forge',
};
const rows = Object.keys(eventNames);
let atlas: HTMLCanvasElement | undefined;
export function eventSheet() {
  if (atlas) return atlas;
  atlas = document.createElement('canvas');
  atlas.width = 96;
  atlas.height = rows.length * 24;
  const c = atlas.getContext('2d')!;
  const dark = '#39273f',
    wood = '#995337',
    snow = '#fffbea',
    red = '#d53643',
    blue = '#57dfea',
    gold = '#ffbd4c',
    stone = '#827997';
  const p = (color: string, x: number, y: number, w = 1, h = 1) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  for (const [row, k] of rows.entries())
    for (let f = 0; f < 4; f++) {
      c.setTransform(1, 0, 0, 1, f * 24, row * 24);
      const b = [0, 1, 2, 1][f];
      p('#47305b55', 3, 19, 18, 3);
      const fire = (x: number, y: number) => {
        p('#b13737', x - 4, y - 4, 9, 5);
        p('#ff752c', x - 3, y - 6, 7, 6);
        p('#ff752c', x - 2 + b, y - 9 + b, 3, 4);
        p(gold, x - 2, y - 4 - b, 5, 5 + b);
        p(snow, x, y - 2, 2, 3);
        p(gold, x + 3 - b, y - 10 - b);
      };
      switch (k) {
        case 'merchant':
        case 'well':
          p(dark, 4, 8, 16, 13);
          p(k === 'well' ? stone : wood, 5, 14, 14, 6);
          p('#e5ad75', 5, 9, 14, 4);
          for (let i = 0; i < 5; i++) p(dark, 2 + i, 8 - i, 20 - 2 * i, 2);
          for (let i = 0; i < 6; i++)
            p(i % 2 && k === 'merchant' ? snow : k === 'well' ? '#41819d' : red, 3 + 3 * i, 6, 3, 4);
          p(snow, 6, 4, 12, 2);
          p(k === 'well' ? blue : gold, 7 + b, 14, 5, 2);
          if (k === 'well') {
            p(wood, 11, 9, 2, 6);
            p(dark, 8, 18, 2, 2);
            p(dark, 14, 16, 2, 2);
          } else {
            p(gold, 10, 10, 4, 3);
            p(red, 6, 16, 12, 3);
          }
          break;
        case 'campfire':
          p(dark, 4, 17, 16, 4);
          p(wood, 5, 17, 14, 2);
          p(gold, 5, 18, 2, 2);
          fire(12, 16);
          break;
        case 'traveler':
          p(dark, 6, 6 + b, 12, 14 - b);
          p('#5384ba', 7, 5 + b, 10, 12 - b);
          p(snow, 8, 4 + b, 8, 2);
          p('#e9a575', 9, 8 + b, 7, 5);
          p(dark, 10, 9 + b);
          p(dark, 14, 9 + b);
          p(red, 6, 12 + b, 13, 3);
          p('#b2d2ec', 4, 17, 16, 4);
          p(snow, 5, 16, 10, 2);
          break;
        case 'oven':
        case 'forge':
          p(dark, 4, 11, 16, 10);
          p(stone, 5, 12, 14, 8);
          if (k === 'oven') {
            p(wood, 15, 3, 4, 8);
            p(snow, 14, 2, 6, 2);
            p(wood, 6, 7, 12, 5);
            p(snow, 6, 6, 12, 2);
            p(dark, 8, 11, 8, 9);
            p(red, 9, 13, 6, 5);
            p(gold, 10, 14 - b, 4, 4 + b);
          } else {
            p(dark, 2, 11, 20, 3);
            p(gold, 4, 11, 16, 1);
            fire(12, 11);
          }
          break;
        case 'sled':
          p(dark, 2, 17, 19, 3);
          p(gold, 4, 17, 16, 1);
          p(red, 4, 13, 15, 4);
          p(red, 18, 10, 3, 6);
          p(dark, 6, 6 + b, 10, 8);
          p('#2a997c', 7, 7 + b, 8, 6);
          p(gold, 10, 7 + b, 2, 6);
          p(gold, 7, 9 + b, 8, 1);
          break;
        case 'clock':
          p(wood, 4, 18, 16, 3);
          p(dark, 7, 7, 10, 11);
          p(red, 8, 8, 8, 8);
          p(gold, 14, 10, 6, 2);
          p(snow, 12, 8, 2, 2);
          p(dark, 3, 9 - b * 2, 6, 6);
          p(gold, 4, 10 - b * 2, 4, 4);
          p(gold, 9, 13, 5, 4);
          p(dark, 11, 13, 1, 3);
          break;
        default:
          p(dark, 4, 18, 16, 3);
          p(stone, 6, 15, 12, 4);
          p(gold, 8, 16, 8, 1);
          for (let i = -5; i <= 5; i++) {
            const w = 5 - Math.abs(i);
            p(dark, 11 - w, 9 + i - b, 2 * w + 2);
            p(k === 'prism' ? blue : '#cf65e9', 12 - w, 9 + i - b, w + 1);
          }
          p(snow, 11, 6 - b, 1, 4);
          break;
      }
    }
  return atlas;
}
export function drawEvent(c: CanvasRenderingContext2D, kind: string, x: number, y: number, t: number) {
  const i = rows.indexOf(kind);
  c.drawImage(eventSheet(), (Math.floor(t * 4) % 4) * 24, Math.max(0, i) * 24, 24, 24, x - 12, y - 18, 24, 24);
}
