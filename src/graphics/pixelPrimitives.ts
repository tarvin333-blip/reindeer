import { winterTile } from '../graphics/winterArt';
import { ICONS_12, PAL } from '../data/palette';

export function px(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: string,
  w = 1,
  h = 1
): void {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(24, Math.min(242, (n >> 16) + amt));
  const g = Math.max(24, Math.min(242, ((n >> 8) & 255) + amt));
  const b = Math.max(24, Math.min(242, (n & 255) + amt));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

export function drawPixelIcon(canvasEl: HTMLCanvasElement | null, name: string): void {
  if (!canvasEl || winterTile(canvasEl, name)) return;
  const grid = ICONS_12[name] || ICONS_12.star;
  const c = canvasEl.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 12, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const ch = grid[y][x];
      if (ch !== '.' && PAL[ch]) {
        c.fillStyle = PAL[ch];
        c.fillRect(x, y, 1, 1);
      }
    }
  }
}

export function hydrateAllIcons(): void {
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach(el => {
    const iconName = el.getAttribute('data-icon');
    if (iconName) drawPixelIcon(el, iconName);
  });
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
