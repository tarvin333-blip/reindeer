// Forge > ENHANCE: the blacksmith hammers the item on the anvil.
// Canvas is 48×36 logical pixels drawn at an integer scale (pixel art).
// Timeline (one press): raise → strike (sparks + clang) ×3, the 3rd strike
// reveals the result: success = gold flash + rising "+N", fail = grey smoke.
// Sprite sheet `assets/sprites/smith.png`: 4 × 32px frames = idle, raise, swing, strike
// (PixelLab, house chibi style; the anvil is part of the sprite).
import { SFX } from '../audio/sfx';
import { sharedImage } from '../graphics/assetLoader';
import { drawItemIcon16 } from '../graphics/itemRenderer';

const W = 48, H = 36;
const SX = 8, SY = 1; // sprite top-left in the canvas
const ANVIL_X = SX + 20, ANVIL_Y = SY + 24; // anvil face (sprite px 26,23 = strike point)
type Phase = { t0: number; result: 'ok' | 'fail'; plus: number; hits: number; done: () => void } | null;

let canvas: HTMLCanvasElement | null = null;
let itemId = '';
let play: Phase = null;
let raf = 0;
let sparks: { x: number; y: number; vx: number; vy: number; life: number; c: string }[] = [];
const iconC = document.createElement('canvas');
iconC.width = iconC.height = 16;
const hotC = document.createElement('canvas');
hotC.width = hotC.height = 16;
const sheet = sharedImage(`${import.meta.env.BASE_URL}assets/sprites/smith.png`);

const STRIKES = [420, 820, 1220]; // ms of each hammer hit
const TOTAL = 2100;

export function mountSmith(el: HTMLCanvasElement | null, id: string): void {
  canvas = el;
  if (id !== itemId) { itemId = id; drawItemIcon16(iconC, id); }
  if (!raf) raf = requestAnimationFrame(loop);
}

export function smithBusy(): boolean { return !!play; }

export function playSmith(result: 'ok' | 'fail', plus: number, done: () => void): void {
  play = { t0: performance.now(), result, plus, hits: 0, done };
  sparks = [];
  if (!raf) raf = requestAnimationFrame(loop);
}

function px(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Sheet frame for the current time: 0 idle, 1 raise, 2 swing, 3 strike. */
function poseAt(ms: number): number {
  for (const s of STRIKES) {
    if (ms >= s - 260 && ms < s - 120) return 1;
    if (ms >= s - 120 && ms < s - 40) return 2;
    if (ms >= s - 40 && ms < s + 140) return 3;
  }
  return 0;
}

function drawItem(c: CanvasRenderingContext2D, glow: number): void {
  const x = ANVIL_X + 1, y = ANVIL_Y - 8; // 8×8 (icon at half size) resting on the anvil face
  c.drawImage(iconC, 0, 0, 16, 16, x, y, 8, 8);
  if (glow > 0) {
    const t = hotC.getContext('2d')!;
    t.clearRect(0, 0, 16, 16);
    t.globalCompositeOperation = 'source-over'; t.drawImage(iconC, 0, 0);
    t.globalCompositeOperation = 'source-atop'; t.fillStyle = '#ff8a2a'; t.fillRect(0, 0, 16, 16);
    c.globalAlpha = glow * 0.6; c.drawImage(hotC, 0, 0, 16, 16, x, y, 8, 8); c.globalAlpha = 1;
  }
}

function loop(now: number): void {
  raf = 0;
  if (!canvas || !canvas.isConnected) { canvas = null; play = null; return; }
  const c = canvas.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, W, H);
  // forge glow on the wall
  c.fillStyle = '#3a2a2a'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#4a3030'; c.fillRect(0, H - 4, W, 4);
  const flick = 0.5 + 0.5 * Math.sin(now / 140) * Math.sin(now / 53);
  c.fillStyle = `rgba(255,140,60,${0.12 + 0.06 * flick})`; c.fillRect(0, 0, 12, H);

  const ms = play ? now - play.t0 : -1;
  const pose = play ? poseAt(ms) : 0;
  const breathe = play ? 0 : (Math.floor(now / 600) % 2);
  const heat = play ? Math.min(1, ms / 300) * (ms < STRIKES[2] + 200 ? 1 : Math.max(0, 1 - (ms - STRIKES[2] - 200) / 500)) : 0;

  // shake on each hit
  let sx = 0;
  if (play) for (const s of STRIKES) if (ms >= s && ms < s + 90) sx = (ms - s) < 45 ? 1 : -1;
  c.save(); c.translate(sx, 0);
  const ready = sheet.complete && sheet.naturalWidth >= 128;
  // the item lies on the anvil; the hammer covers it on the strike frame
  if (pose === 3) drawItem(c, heat);
  if (ready) c.drawImage(sheet, pose * 32, 0, 32, 32, SX, SY + (pose === 0 ? breathe : 0), 32, 32);
  if (pose !== 3) drawItem(c, heat);
  c.restore();

  if (play) {
    STRIKES.forEach((s, i) => {
      if (play && ms >= s && play.hits === i) {
        play.hits++;
        const last = i === STRIKES.length - 1;
        SFX.crunch(i);
        const n = last ? 18 : 8;
        const cols = last && play.result === 'fail' ? ['#9aa0a8', '#c8ccd2']
          : last && play.plus > 15 ? ['#75efff', '#fff7cc', '#84ffca']
          : last && play.plus > 10 ? ['#ffc8ff', '#b58aff', '#fff6b7'] : ['#ffd24a', '#ff9a3a', '#fff4c0'];
        for (let k = 0; k < n; k++) {
          const a = -Math.PI * (0.1 + 0.8 * Math.random());
          const v = 0.6 + Math.random() * (last ? 1.6 : 1.1);
          sparks.push({ x: ANVIL_X + 5, y: ANVIL_Y - 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 22 + Math.random() * 16, c: cols[k % cols.length] });
        }
        if (last) setTimeout(() => (play?.result === 'ok' ? SFX.craft() : SFX.lose()), 80);
      }
    });
    // result banner after the 3rd hit
    const r = ms - STRIKES[2];
    if (r > 0) {
      const ok = play.result === 'ok';
      if (ok && r < 160) { c.fillStyle = `rgba(255,240,180,${0.7 * (1 - r / 160)})`; c.fillRect(0, 0, W, H); }
      if (ok && play.plus > 10 && r < 680) {
        // Two rings of violet embers lift off the anvil on advanced successes.
        const t = r / 680, eased = t * t * (3 - 2 * t);
        c.save();
        c.globalAlpha = Math.sin(t * Math.PI);
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8;
          const x = ANVIL_X + 5 + Math.cos(a) * (4 + eased * 10);
          const y = ANVIL_Y - 4 - eased * (i % 2 ? 12 : 7) + Math.sin(a) * 3;
          px(c, x, y, 1, 2, i % 2 ? '#fff5ac' : play.plus > 15 ? '#75efff' : '#e0a7ff');
        }
        c.restore();
      }
      const rise = Math.min(8, Math.floor(r / 40));
      c.font = '6px "Press Start 2P", monospace';
      c.textAlign = 'center';
      const txt = ok ? `+${play.plus}!` : 'FAIL';
      c.fillStyle = '#272d42'; c.fillText(txt, W / 2 + 1, 9 - Math.floor(rise / 2) + 1);
      c.fillStyle = ok ? '#ffd24a' : '#c8ccd2'; c.fillText(txt, W / 2, 9 - Math.floor(rise / 2));
      if (!ok && r < 700) {
        for (let k = 0; k < 4; k++) {
          const t = (r / 700 + k * 0.25) % 1;
          c.fillStyle = `rgba(160,160,170,${0.6 * (1 - t)})`;
          c.fillRect(ANVIL_X + 1 + k * 2, ANVIL_Y - 4 - t * 12, 2, 2);
        }
      }
    }
    if (ms >= TOTAL) { const d = play.done; play = null; d(); }
  }

  // sparks: gravity + bounce on the floor, fade
  sparks = sparks.filter(s => s.life > 0);
  for (const s of sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.09; s.vx *= 0.985; s.life--;
    if (s.y > H - 4) { s.y = H - 4; s.vy *= -0.35; }
    if (s.life > 6 || s.life % 2) px(c, s.x, s.y, 1, 1, s.c);
  }

  raf = requestAnimationFrame(loop);
}
