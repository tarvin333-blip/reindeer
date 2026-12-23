/**
 * Illustrated points of interest (PATCH 234): 96px cells, 8 frames at 6 fps, feet on row 94.
 * `poi-{zone}.webp` = the zone's three star sites, its puzzle site and the fox lodge (zone 1 also holds the landmarks);
 * `events.webp` = everything that can stand on any map (`events-ash.webp` = the same, sooty, for the lava zone);
 * `boss-events.webp` / `hoard.webp` = the story and the rare chest in each guardian's room (PATCH 235);
 * `chests.webp` = one chest per zone, 7 frames of 48px from shut to emptied.
 */
import { sharedImage } from '../graphics/assetLoader';

type C = CanvasRenderingContext2D;
const dir = (): string => `${import.meta.env.BASE_URL}assets/maps/`;
const CELL = 96, FOOT = 94;
const SITES: Record<number, string[]> = {
  1: ['oven', 'mailbox', 'choir', 'parcels', 'rescue'],
  2: ['beacon', 'sled', 'tent', 'windmill', 'rescue'],
  3: ['mushroom', 'harp', 'clock', 'chimes', 'rescue'],
  4: ['winch', 'mirror', 'prism', 'gondola', 'rescue'],
  5: ['crown', 'organ', 'forge', 'observatory', 'rescue']
};
/** Row order of events.webp with the height of each drawing (for the "?" above it). */
const EVENTS: Record<string, number> = {
  merchant: 76, traveler: 51, campfire: 54, altar: 70, well: 72, warp: 64, gate: 77, snowman: 72, icechest: 71, star: 69, calf: 63, penguin: 70, owl: 65,
  knight: 77, cart: 71, musicbox: 73, fishing: 64, cauldron: 77, presents: 68, shrine: 74, globe: 78, dummy: 79, geode: 75, signpost: 76, tinker: 68, bear: 60, hive: 82
};
const rows = Object.keys(EVENTS);
const eventSheet = (zone: number): string => `${dir()}events${zone === 6 ? '-ash' : ''}.webp`;
// read when drawing, so tests can import this file outside a browser
let calm: MediaQueryList | undefined;
const still = (): boolean => (calm ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;
const step = (t: number): number => still() ? 0 : Math.floor(t * 6) % 8;

/** Everything a trip into this zone draws from here (goes into the Wilds loading list). */
export const poiPaths = (zone: number): string[] => [...(SITES[zone] ? [`${dir()}poi-${zone}.webp`] : []), eventSheet(zone), `${dir()}chests.webp`, `${dir()}fox.webp`, `${dir()}boss-events.webp`, `${dir()}hoard.webp`];

function cell(c: C, path: string, col: number, row: number, x: number, foot: number): boolean {
  const img = sharedImage(path);
  if (!img.naturalWidth) return false;
  c.drawImage(img, col * CELL, row * CELL, CELL, CELL, Math.round(x) - CELL / 2, Math.round(foot) - FOOT, CELL, CELL);
  return true;
}
/** A star site, puzzle site or fox lodge of zones 1-5. `foot` = the ground line of the building. */
export function drawPoi(c: C, zone: number, kind: string, x: number, foot: number, t: number): boolean {
  const row = SITES[zone]?.indexOf(kind) ?? -1;
  return row >= 0 && cell(c, `${dir()}poi-${zone}.webp`, step(t), row, x, foot);
}
/** Zone 1 landmarks: hut, tree, spring, pit. */
export const drawMeadowMark = (c: C, i: number, x: number, foot: number): boolean => cell(c, `${dir()}poi-1.webp`, i, 5, x, foot);

export const eventHeight = (kind: string): number => kind === 'hoard' ? 56 : /^boss/.test(kind) ? 60 : EVENTS[kind] ?? 40;
export function drawEvent(c: C, zone: number, kind: string, x: number, foot: number, t: number): boolean {
  if (/^boss\d/.test(kind)) return cell(c, `${dir()}boss-events.webp`, step(t), Number(kind.slice(4)) - 1, x, foot);
  const row = rows.indexOf(kind);
  return row >= 0 ? cell(c, eventSheet(zone), step(t), row, x, foot) : drawPoi(c, zone, kind, x, foot, t);
}
/** `lid` 0..1 while it opens; a chest that stays open is empty. */
export function drawChest(c: C, zone: number, x: number, foot: number, lid: number): boolean {
  const img = sharedImage(`${dir()}chests.webp`);
  if (!img.naturalWidth) return false;
  c.drawImage(img, (lid >= 1 ? 6 : Math.round(lid * 5)) * 48, (Math.min(zone, 10) - 1) * 48, 48, 48, Math.round(x) - 24, Math.round(foot) - 46, 48, 48);
  return true;
}
/** The guardian's hoard: 0 chained, 1 unlocked and glowing, 2 open, 3 emptied. */
export function drawHoard(c: C, i: number, x: number, foot: number): boolean {
  const img = sharedImage(`${dir()}hoard.webp`);
  if (!img.naturalWidth) return false;
  c.drawImage(img, i * 64, 0, 64, 64, Math.round(x) - 32, Math.round(foot) - 62, 64, 64);
  return true;
}
/** Rescue puzzle pieces: 0 fox, 1 sleeping fox, 2 key, 3 cabin, 4 hole in the ice. */
export function drawFox(c: C, i: number, x: number, y: number): boolean {
  const img = sharedImage(`${dir()}fox.webp`);
  if (!img.naturalWidth) return false;
  c.drawImage(img, i * 32, 0, 32, 32, x, y, 32, 32);
  return true;
}
