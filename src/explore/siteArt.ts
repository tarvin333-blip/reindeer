// Where the star sites stand: two to four clearings per map, chosen from the seed.
import { hash } from './meadow';
type Tile = { tx: number; ty: number };
export function vacantSiteTiles(lots: Tile[], events: { id: number }[], width: number): number[] {
  const cells: number[] = [];
  lots.forEach(({ tx, ty }, j) => {
    if (events.some(e => e.id === 106 + j)) return;
    for (let y = ty - 3; y <= ty - 2; y++)
      for (let x = tx - 2; x <= tx + 2; x++) cells.push(y * width + x);
  });
  return cells;
}

export function siteLots(kind: Uint8Array, trail: Uint8Array, width: number, seed: number, landmarks: Tile[], count = 2) {
  const lots: Tile[] = [];
  // Leave the main trail, north pass, village and landmark clearings intact.
  const options: (Tile & { cost: number })[] = [];
  for (let ty = 34; ty <= 78; ty += 2)
    for (let tx = 5; tx < width - 5; tx += 2) {
      if (landmarks.some((l) => Math.abs(tx - l.tx) < 9 && Math.abs(ty - 2 - l.ty) < 10)) continue;
      if (ty > 74 && Math.abs(tx - (width >> 1)) < 9) continue;
      let cost = hash(seed ^ (ty * width + tx)) % 35;
      for (let y = ty - 5; y <= ty + 2; y++)
        for (let x = tx - 3; x <= tx + 3; x++) {
          const i = y * width + x;
          cost += trail[i] ? 80 : kind[i] === 2 ? 15 : kind[i] ? 2 : 0;
        }
      options.push({ tx, ty, cost });
    }
  options.sort((a, b) => a.cost - b.cost);
  for (const { tx, ty } of options) {
    if (lots.some((l) => Math.hypot(tx - l.tx, ty - l.ty) < 16)) continue;
    lots.push({ tx, ty });
    for (let y = ty - 5; y <= ty + 2; y++)
      for (let x = tx - 3; x <= tx + 3; x++) {
        const i = y * width + x;
        kind[i] = Math.abs(tx - x) <= 2 && y >= ty - 3 && y <= ty - 2 ? 3 : 0;
        trail[i] = 0;
      }
    if (lots.length === count) break;
  }
  return lots;
}
