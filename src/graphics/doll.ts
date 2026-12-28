/** Helper dolls (PATCH 316): art by ChatGPT (art-inbox/dolls), 4 frames of 20px, facing right. Who they are and what they do: data/dolls.ts. */
import { DOLLS, wornDoll, type DollDef } from '../data/dolls';
import { save } from '../state/saveStore';
import { fly, HOVER, newFlight, type Flight } from '../data/dollFlight';
import { sharedImage } from './assetLoader';
import { mapHeroFrame } from './heroSprites';
import { drawSquash, easeToward, hopPose } from './motion';

const path = (id: string): string => `${import.meta.env.BASE_URL}assets/dolls/${id}.png`;
const cut = new Map<string, HTMLCanvasElement[]>();
const blank = document.createElement('canvas');
blank.width = blank.height = 20;
let flight: Flight | null = null, scene = '';

const myDoll = (): string => wornDoll(save)?.id ?? '';
export const dollArt = (): string => myDoll() && path(myDoll());

function cels(id: string): HTMLCanvasElement[] {
  const done = cut.get(id);
  if (done) return done;
  const im = sharedImage(path(id));
  if (!im.complete || !im.naturalWidth) return [];
  const frames = [0, 1, 2, 3].map(i => {
    const c = document.createElement('canvas');
    c.width = c.height = 20;
    c.getContext('2d')!.drawImage(im, i * 20, 0, 20, 20, 0, 0, 20, 20);
    return c;
  });
  cut.set(id, frames);
  return frames;
}

/** Moves the doll. Returns its place in the depth queue, or null when there is none. */
export function dollStep(where: string, hx: number, hy: number, face: number, dt: number): number | null {
  const id = myDoll();
  if (!id || !cels(id).length) return null;
  if (!flight || scene !== where + id) { flight = newFlight(hx, hy, face < 0 ? -1 : 1); scene = where + id; }
  fly(flight, hx, hy, face < 0 ? -1 : 1, dt);
  return flight.y;
}

/** `snap` = steps per map pixel the camera moves in (Wilds 2, village 1). */
export function drawDoll(c: CanvasRenderingContext2D, camX = 0, camY = 0, snap = 1): void {
  const spec = wornDoll(save);
  if (flight && spec) paint(c, flight, spec, camX, camY, snap);
}
function paint(c: CanvasRenderingContext2D, d: Flight, spec: DollDef, camX: number, camY: number, snap: number): void {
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
  drawSquash(c, (cels(spec.id)[Math.floor(d.flap) % 4] ?? blank), x, foot - HOVER + 10 + bob, 20, 1, 1, d.faceS, Math.max(-0.16, Math.min(0.16, d.vx / 420)));
}

/** A shop tile: the doll at rest. */
export function drawDollIcon(el: HTMLCanvasElement | null, id: string): void {
  if (!el) return;
  const c = el.getContext('2d')!, im = sharedImage(path(id)), go = (): void => { c.clearRect(0, 0, 20, 20); c.drawImage(im, 0, 0, 20, 20, 0, 0, 20, 20); };
  if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, { once: true });
}
/** The shop's little stage: the hero walks up and down, stops, and the doll follows. Ends with its canvas. */
export function previewDoll(el: HTMLCanvasElement, id: string): void {
  const c = el.getContext('2d')!, spec = DOLLS.find(q => q.id === id)!, w = el.width, foot = el.height - 26, t0 = performance.now();
  let d: Flight | null = null, last = t0, face = 1, faceS = 1;
  const step = (now: number): void => {
    if (!el.isConnected) return;
    requestAnimationFrame(step);
    if (now - last < 15 || !el.offsetParent) return;
    const dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000, p = t % 11;
    last = now;
    // 0-2.2 s to the right, a rest long enough for the doll to stroll, then back
    const k = p < 2.2 ? p / 2.2 : p < 6.5 ? 1 : p < 8.7 ? 1 - (p - 6.5) / 2.2 : 0, walks = p < 2.2 || (p >= 6.5 && p < 8.7);
    const x = w * 0.3 + w * 0.4 * k;
    if (walks) face = p < 3 ? 1 : -1;
    faceS = easeToward(faceS, face, dt);
    d ??= newFlight(x, foot, 1);
    fly(d, x, foot, face, dt);
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, w, el.height);
    const hero = (): void => {
      const sp = mapHeroFrame(walks, t * 4.5, t), pose = hopPose(t * 4.5, walks ? 1 : 0, 3, t, 0);
      c.fillStyle = 'rgba(54,45,66,0.3)'; c.fillRect(Math.round(x) - 6, foot + 7, 12, 3);
      if (sp) drawSquash(c, sp, Math.round(x), foot + 10 - pose.lift, sp.width, pose.sx, pose.sy, faceS, 0);
    };
    if (d.y > foot) { hero(); paint(c, d, spec, 0, 0, 1); } else { paint(c, d, spec, 0, 0, 1); hero(); }
  };
  requestAnimationFrame(step);
}
