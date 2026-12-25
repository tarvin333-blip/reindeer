/**
 * The duelling ring at the top of the PvP Arena (PATCH 227): heroes stand on the ice of the painted
 * colosseum (CSS background of #pvpScreen). One canvas, one art pixel = 2 CSS px, ~10 fps, asleep when hidden.
 */
import { myGear, type GearLook } from '../graphics/gearLook';
import type { ClassId } from '../data/racesAndClasses';
import { drawUnitIcon } from '../graphics/blockArt';
import { sharedImage } from '../graphics/assetLoader';
import { mapHeroFrame } from '../graphics/heroSprites';

export type RingScene =
  | { kind: 'podium'; top: ClassId[]; gear?: (GearLook | null)[] }
  | { kind: 'duel'; me: ClassId; foe: ClassId | null; foeGear?: GearLook | null; seeking?: boolean }
  | { kind: 'defense'; me: ClassId; deck: string[] };

const PODIUM = `${import.meta.env.BASE_URL}assets/ui/pvp_podium.png`;
const VS = `${import.meta.env.BASE_URL}assets/ui/pvp_vs.png`;
export const PVP_ART = [`${import.meta.env.BASE_URL}assets/ui/room_arena.webp`, PODIUM, VS];
/** where 1st, 2nd and 3rd stand on the podium picture (feet, art px) */
const STEPS = [[64, 20], [28, 32], [97, 36]];

let scene: RingScene | null = null;
let timer = 0;
const units = new Map<string, HTMLCanvasElement>();
const shade = document.createElement('canvas');
shade.width = shade.height = 32;

function unit(id: string): HTMLCanvasElement {
  let c = units.get(id);
  if (!c) { c = document.createElement('canvas'); units.set(id, c); }
  drawUnitIcon(c, id);
  return c;
}

export function setRing(s: RingScene): void {
  scene = s;
  draw();
  if (!timer) timer = window.setInterval(draw, 100);
}

function draw(): void {
  const el = document.getElementById('pvpRing') as HTMLCanvasElement | null;
  if (!el || !el.offsetParent || !scene) { clearInterval(timer); timer = 0; return; }
  const w = Math.round(el.clientWidth / 2), h = Math.round(el.clientHeight / 2), t = performance.now() / 1000;
  if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
  const c = el.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, w, h);
  const mid = Math.round(w / 2);
  const shadow = (x: number, y: number, r: number) => {
    c.fillStyle = 'rgba(20, 28, 74, 0.45)';
    c.fillRect(x - r + 2, y - 2, r * 2 - 4, 1); c.fillRect(x - r, y - 1, r * 2, 2); c.fillRect(x - r + 2, y + 1, r * 2 - 4, 1);
  };
  const hero = (cls: ClassId, x: number, y: number, flip = false, dark = false, gear: GearLook | null = null) => {
    const f = mapHeroFrame(false, 0, t + x * 0.037, cls, gear);
    if (!f) return;
    let src: CanvasImageSource = f;
    if (dark) {
      const s = shade.getContext('2d')!;
      s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, 32, 32); s.drawImage(f, 0, 0);
      s.globalCompositeOperation = 'source-in'; s.fillStyle = '#1b1c46'; s.fillRect(0, 0, 32, 32);
      src = shade;
    }
    c.save();
    const pad = dark ? 0 : f.width - 32; // room for the hat and the glow
    c.translate(x, y - 31 - pad);
    if (flip) c.scale(-1, 1);
    c.drawImage(src, -16 - pad / 2, 0);
    c.restore();
  };

  if (scene.kind === 'podium') {
    const img = sharedImage(PODIUM), ox = mid - 64, oy = h - 66;
    if (img.complete && img.naturalWidth) c.drawImage(img, ox, oy);
    for (const i of [2, 1, 0]) if (scene.top[i]) hero(scene.top[i], ox + STEPS[i][0], oy + STEPS[i][1], i === 2, false, scene.gear?.[i] ?? null);
  } else if (scene.kind === 'duel') {
    const y = h - 22, gap = Math.min(66, mid - 22), img = sharedImage(VS);
    // the emblem hangs in the air between them and sways a little
    if (img.complete && img.naturalWidth) c.drawImage(img, mid - 32, Math.max(1, y - 58) + Math.round(Math.sin(t * 1.6) * 1.4));
    shadow(mid - gap, y, 12); hero(scene.me, mid - gap, y, false, false, myGear());
    shadow(mid + gap, y, 12);
    if (scene.foe) hero(scene.foe, mid + gap, y, true, false, scene.foeGear ?? null);
    else {
      // nobody yet: a shadow that turns into another class every beat while we search
      const all: ClassId[] = ['cleric', 'vanguard', 'frost', 'archer', 'scythe', 'striker'];
      hero(all[Math.floor(t * (scene.seeking ? 4 : 0.5)) % all.length], mid + gap, y, true, true);
      c.fillStyle = '#ffd98a';
      ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'].forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') c.fillRect(mid + gap - 5 + i * 2, y - 24 + j * 2, 2, 2); }));
    }
  } else {
    const me = scene.me;
    // one line on the ice: the hero in the middle, one step ahead of the five units
    const line = [...scene.deck.slice(0, 3), '', ...scene.deck.slice(3)], n = line.length, step = Math.min(33, Math.floor((w - 32) / (n - 1)));
    line.forEach((id, i) => {
      const x = Math.round(mid + (i - (n - 1) / 2) * step), y = h - (id ? 22 : 13);
      shadow(x, y, 11);
      if (id) c.drawImage(unit(id), x - 16, y - 30 - (Math.sin(t * 2.4 - i * 0.8) > 0.8 ? 1 : 0));
      else hero(me, x, y, false, false, myGear());
    });
  }
}
