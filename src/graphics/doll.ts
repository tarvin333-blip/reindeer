/** Helper dolls (PATCH 316): art by ChatGPT (art-inbox/dolls), 4 frames of 20px, facing right. Looks only, no bonus. */
import { fly, HOVER, newFlight, type Flight } from '../data/dollFlight';
import { sharedImage } from './assetLoader';
import { drawSquash } from './motion';

/** dust = deep, middle, light: saturated, or it vanishes on the snow */
export const DOLLS = [
  { id: 'pip', name: 'Pip', dust: ['#2f9e44', '#f2a51c', '#ffe27a'] },
  { id: 'flurry', name: 'Flurry', dust: ['#2b7fd0', '#35b8e8', '#a8ecff'] },
  { id: 'bonbon', name: 'Bonbon', dust: ['#e0314b', '#ff7f9c', '#ffd0dc'] },
  { id: 'parcel', name: 'Parcel', dust: ['#d9303e', '#f0a81e', '#ffe27a'] },
  { id: 'crumb', name: 'Crumb', dust: ['#c9702a', '#f2a24a', '#ffe0a0'] },
  { id: 'vesper', name: 'Vesper', dust: ['#7a3fd0', '#b77af2', '#ffd84a'] }
] as const;
const KEY = 'reindeer_doll_v1', path = (id: string): string => `${import.meta.env.BASE_URL}assets/dolls/${id}.png`;
let mine: string | null | undefined, frames: HTMLCanvasElement[] = [], cut = '', flight: Flight | null = null, scene = '';

/** '' = none. Kept on this device; not in the save until the owner decides how players get one. */
export function myDoll(): string {
  if (mine === undefined) { try { mine = localStorage.getItem(KEY); } catch { mine = null; } }
  return DOLLS.some(d => d.id === mine) ? mine! : '';
}
export function nextDoll(): string {
  const i = DOLLS.findIndex(d => d.id === myDoll());
  mine = i + 1 < DOLLS.length ? DOLLS[i + 1].id : '';
  flight = null;
  try { localStorage.setItem(KEY, mine); } catch { /* this visit only */ }
  return mine;
}
export const dollArt = (): string => myDoll() && path(myDoll());

function cels(id: string): HTMLCanvasElement[] {
  if (cut === id) return frames;
  const im = sharedImage(path(id));
  if (!im.complete || !im.naturalWidth) return [];
  frames = [0, 1, 2, 3].map(i => {
    const c = document.createElement('canvas');
    c.width = c.height = 20;
    c.getContext('2d')!.drawImage(im, i * 20, 0, 20, 20, 0, 0, 20, 20);
    return c;
  });
  cut = id;
  return frames;
}

/** Moves the doll. Returns its place in the depth queue, or null when there is none. */
export function dollStep(where: string, hx: number, hy: number, face: number, dt: number): number | null {
  const id = myDoll();
  if (!id || !cels(id).length) return null;
  if (!flight || scene !== where) { flight = newFlight(hx, hy, face < 0 ? -1 : 1); scene = where; }
  fly(flight, hx, hy, face < 0 ? -1 : 1, dt);
  return flight.y;
}

/** `snap` = steps per map pixel the camera moves in (Wilds 2, village 1). */
export function drawDoll(c: CanvasRenderingContext2D, camX = 0, camY = 0, snap = 1): void {
  const d = flight, spec = DOLLS.find(q => q.id === myDoll());
  if (!d || !spec) return;
  const at = (v: number): number => Math.round(v * snap) / snap;
  for (const m of d.motes) {
    const k = m.t / m.life, x = at(m.x - camX), y = at(m.y - camY);
    if (k > 0.55 && Math.floor(m.t * 14 + m.seed) % 3 === 0) continue; // it twinkles out
    c.fillStyle = spec.dust[m.tone];
    const r = m.big ? (k < 0.12 ? 1 : k < 0.5 ? 2 : k < 0.8 ? 1 : 0) : k < 0.6 ? 1 : 0; // a little star that shrinks to a speck
    if (r) { c.fillRect(x - r, y, r * 2 + 1, 1); c.fillRect(x, y - r, 1, r * 2 + 1); }
    c.fillStyle = r > 1 ? '#fff8dc' : spec.dust[r ? 2 : m.tone];
    c.fillRect(x, y, 1, 1);
  }
  const x = at(d.x - camX), foot = at(d.y - camY) + 10, bob = Math.round(Math.sin(d.t * 2.6) * 1.5);
  c.fillStyle = 'rgba(54,45,66,0.24)';
  c.fillRect(x - 3, foot - 2, 7, 2);
  drawSquash(c, cels(spec.id)[Math.floor(d.flap) % 4], x, foot - HOVER + 10 + bob, 20, 1, 1, d.faceS, Math.max(-0.16, Math.min(0.16, d.vx / 420)));
}
