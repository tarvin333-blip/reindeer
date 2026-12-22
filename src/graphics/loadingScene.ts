import { save } from '../state/saveStore';
import { sharedImage } from './assetLoader';
import { mapHeroFrame } from './heroSprites';

/**
 * Loading screen scene (PATCH 206): the party walks through the title scene's blue-hour forest towards
 * the ice castle. The current hero leads. Everything is drawn in art pixels on one canvas.
 */
const W = 180;
const WALK = 24; // ground speed, art px per second
const PARTY = ['striker', 'frost', 'vanguard', 'cleric'];

const art = (n: string) => sharedImage(`${import.meta.env.BASE_URL}assets/title/${n}.webp`);
const flakes = Array.from({ length: 34 }, (_, i) => ({ x: Math.random(), y: Math.random(), ph: i * 1.7, near: i % 4 === 0 }));
const puffs: { x: number; y: number; t: number }[] = [];
let walked = 0;
let steps = 0;

/** A layer that scrolls for ever: every second copy is mirrored, so its edges always meet. */
function strip(c: CanvasRenderingContext2D, img: HTMLImageElement, y: number, scroll: number): void {
  const w = img.naturalWidth;
  if (!w) return;
  const first = Math.floor(scroll / w);
  for (let k = first; k * w < scroll + W; k++) {
    const x = Math.round(k * w - scroll);
    c.save();
    c.translate(k % 2 ? x + w : x, y);
    if (k % 2) c.scale(-1, 1);
    c.drawImage(img, 0, 0);
    c.restore();
  }
}

const bump = (x: number) => Math.round(Math.sin(x * 0.035) * 3 + Math.sin(x * 0.083 + 1) * 1.6);

export function drawLoadingScene(cv: HTMLCanvasElement, dt: number, t: number): void {
  const c = cv.getContext('2d');
  if (!c || !cv.clientWidth) return;
  const V = Math.round(W * cv.clientHeight / cv.clientWidth);
  if (cv.width !== W || cv.height !== V) { cv.width = W; cv.height = V; }
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, W, V);
  walked += WALK * dt;

  const far = art('far');
  const ground = Math.round(V * 0.6); // the feet line
  // the castle stands still on the horizon, a little ahead of the party
  if (far.naturalWidth) c.drawImage(far, -92, Math.round(ground - V * 0.5) - 474);
  strip(c, art('wood2'), ground - 128, walked * 0.12);
  strip(c, art('wood1'), ground - 96, 150 + walked * 0.3);

  // snow: a far bank, the path, then the dark foreground the text sits on
  const band = (y: number, k: number, colour: string) => {
    c.fillStyle = colour;
    for (let x = 0; x < W; x++) {
      const top = y + bump((x + walked * k) * (1.4 - k * 0.4));
      c.fillRect(x, top, 1, V - top);
    }
  };
  band(ground - 17, 0.6, '#dcd6f2');
  band(ground - 13, 0.6, '#c3c3ea');
  c.fillStyle = '#d6d6f6';
  c.fillRect(0, ground - 3, W, 8);
  c.fillStyle = '#a9acdc';
  c.fillRect(0, ground + 5, W, 1);
  // tracks and drifts pass at walking speed
  for (let i = 0; i < 9; i++) {
    const x = Math.round(((i * 41 - walked) % 246 + 246) % 246) - 30;
    c.fillStyle = '#b4b6e2';
    c.fillRect(x, ground + 1 + (i % 3) * 2 - 2, 6 + (i % 4) * 3, 1);
  }

  const order = [save.hasSave ? save.classId : 'striker', ...PARTY].filter((id, i, a) => a.indexOf(id) === i).slice(0, 4);
  const lead = Math.round(W / 2 + 54);
  order.forEach((id, i) => {
    const phase = t * 3 + i * 0.5; // two walk frames per unit
    const spr = mapHeroFrame(true, phase, t, id);
    if (!spr) return;
    const x = lead - i * 36;
    const lift = Math.floor(phase * 2) % 2;
    c.fillStyle = 'rgba(70,72,130,0.4)';
    c.fillRect(x - 8 + lift, ground, 16 - lift * 2, 2);
    c.drawImage(spr, x - 16, ground - 30 - lift);
    // tracks stay behind and slide away
    c.fillStyle = '#9ea2d6';
    for (let k = 0; k < 7; k++) {
      const fx = Math.round(x - 6 - k * 8 - (walked % 8));
      if (i === order.length - 1) c.fillRect(fx, ground + (k % 2), 3, 1);
    }
  });
  const step = Math.floor(t * 3);
  if (step !== steps) {
    steps = step;
    order.forEach((_, i) => puffs.push({ x: lead - i * 36 - 5, y: ground, t: 0 }));
    if (puffs.length > 24) puffs.splice(0, puffs.length - 24);
  }
  for (const p of puffs) {
    p.t += dt;
    if (p.t > 0.5) continue;
    c.globalAlpha = 1 - p.t * 2;
    c.fillStyle = '#f6f3ff';
    const x = Math.round(p.x - p.t * WALK);
    const up = Math.round(Math.sin(p.t * 2 * Math.PI) * 4);
    c.fillRect(x, p.y - up, 1, 1);
    c.fillRect(x - 3, p.y - (up >> 1), 1, 1);
  }
  c.globalAlpha = 1;

  band(ground + 14, 1.5, '#8b8fc6');
  band(ground + 20, 1.5, '#5f649f');
  band(ground + 30, 1.9, '#3b3d70');
  band(ground + 44, 2.2, '#24234a');

  for (const f of flakes) {
    f.y += (f.near ? 0.09 : 0.055) * dt;
    f.x -= (f.near ? 0.075 : 0.04) * dt;
    if (f.y > 1) f.y -= 1;
    if (f.x < 0) f.x += 1;
    c.globalAlpha = f.near ? 0.9 : 0.6;
    c.fillStyle = '#f6f3ff';
    c.fillRect(Math.round(f.x * W + Math.sin(t * 0.8 + f.ph) * 3), Math.round(f.y * V), 1, 1);
  }
  c.globalAlpha = 1;
}
