// Forge > ENHANCE: the blacksmith hammers the item on the anvil.
// Canvas is 100×36 logical pixels (wide enough for flying sparks) drawn at an integer scale (pixel art).
// Timeline (one press): raise → strike (sparks + clang) ×3, the 3rd strike
// reveals the result: success = gold flash + rising "+N", fail = grey smoke.
// Sprite sheet `assets/sprites/smith.png`: 4 × 32px frames = idle, raise, swing, strike
// (PixelLab, house chibi style; the anvil is part of the sprite).
import { SFX } from '../audio/sfx';
import { sharedImage } from '../graphics/assetLoader';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { pixelLetter } from '../graphics/pixelText';

const W = 100, H = 36;
const SX = W / 2 - 16, SY = 1; // sprite top-left in the canvas
const ANVIL_X = SX + 20, ANVIL_Y = SY + 24; // anvil face (sprite px 26,23 = strike point)
type Phase = { t0: number; result: 'ok' | 'fail'; plus: number; hits: number; done: () => void } | null;

let canvas: HTMLCanvasElement | null = null;
let itemId = '';
let play: Phase = null;
let raf = 0;
/** Hot metal thrown off the anvil: px per second, cools through `hue` (hot to dark) as it ages. */
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; hue: string[]; float: boolean }
let sparks: Spark[] = [], last = 0;
const HOT = ['#ffffff', '#fff0a0', '#ffc040', '#ff7a28', '#b83020'];
const VIOLET = ['#ffffff', '#ffd8ff', '#e098ff', '#a860f0', '#5a3098'], AURORA = ['#ffffff', '#d0fff0', '#75efff', '#40b8d8', '#2a5a98'];

/** One blow: a flat fan of streaks to both sides, some thrown high, a few embers that hang in the air. */
function strikeSparks(n: number, power: number, hue: string[]): void {
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? 1 : -1, high = k % 5 === 0, a = high ? 1.1 + Math.random() * 0.4 : 0.15 + Math.random() * 0.75, v = (45 + Math.random() * 75) * power;
    sparks.push({ x: ANVIL_X + 5 + side, y: ANVIL_Y - 1, vx: Math.cos(a) * v * side, vy: -Math.sin(a) * v * 0.8, age: 0, life: 0.35 + Math.random() * 0.5, hue, float: false });
  }
  for (let k = 0; k < n / 4; k++) sparks.push({ x: ANVIL_X + 1 + Math.random() * 9, y: ANVIL_Y - 2, vx: (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 12, age: 0, life: 0.7 + Math.random() * 0.7, hue, float: true });
}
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
  drawItemIcon16(iconC, itemId); // its sheet may still have been loading when the tab opened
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
  // the smithy itself is the stage's background picture (theme.css); a shadow keeps the smith on its floor
  c.fillStyle = 'rgba(12,10,20,.5)'; c.fillRect(SX + 4, H - 3, 26, 2); c.fillRect(SX + 7, H - 1, 20, 1);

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
        const end = i === STRIKES.length - 1, bad = end && play.result === 'fail';
        SFX.anvil(i, bad);
        strikeSparks(bad ? 10 : end ? 44 : 20 + i * 6, bad ? 0.6 : end ? 1.25 : 0.9, play.plus > 15 ? AURORA : play.plus > 10 ? VIOLET : HOT);
        if (end) setTimeout(() => (play?.result === 'ok' ? SFX.craft() : SFX.lose()), 220);
      }
    });
    // result banner after the 3rd hit
    const r = ms - STRIKES[2];
    if (r > 0) {
      const ok = play.result === 'ok';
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
      // our own pixel letters, big on the empty wall beside the smith, dropping in one after another
      const letters = [...(ok ? `+${play.plus}!` : 'FAIL')].map(ch => pixelLetter(ch, ok ? 'dmg-crit' : 'dmg-normal')), wide = letters.reduce((n, l) => n + (l ? l.width - 1 : 2), 0);
      const k = ok ? 2 : 1;
      let lx = Math.max(0, 19 - (wide * k >> 1));
      letters.forEach((l, i) => {
        const t = r - i * 70;
        if (l && t > 0) c.drawImage(l, lx, 8 + (t < 50 ? -6 : t < 100 ? 2 : 0), l.width * k, l.height * k);
        lx += (l ? l.width - 1 : 2) * k;
      });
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

  // the blow itself: a white-hot star on the anvil for a moment, then a smaller yellow one
  if (play) for (const [i, s] of STRIKES.entries()) {
    const d = ms - s, bad = i === 2 && play.result === 'fail';
    if (d < 0 || d > 110 || bad) continue;
    const R = (i === 2 ? 13 : 8) - (d > 50 ? 4 : 0), x = ANVIL_X + 5, y = ANVIL_Y - 2;
    for (let k = -R; k <= R; k++) {
      const w = Math.max(0, Math.round((1 - Math.abs(k) / R) * 2)), col = d > 50 || Math.abs(k) > R * 0.6 ? '#ffd850' : '#ffffff';
      px(c, x + k, y - (w >> 1), 1, Math.max(1, w), col);
      if (Math.abs(k) < R * 0.7) px(c, x - (w >> 1), y + k, Math.max(1, w), 1, col);
    }
  }
  // sparks: streaks as long as they are fast, gravity, a bounce on the floor, colour cools down
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
  last = now;
  sparks = sparks.filter(s => (s.age += dt) < s.life);
  for (const s of sparks) {
    if (s.float) { s.vy *= 1 - dt; s.vx += Math.sin(now / 160 + s.life * 40) * 40 * dt; } else s.vy += 190 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.y > H - 3) { s.y = H - 3; s.vy *= -0.35; s.vx *= 0.6; }
    const q = s.age / s.life, col = s.hue[Math.min(4, Math.floor(q * 5))], tail = s.float ? 0 : Math.min(3, Math.round(Math.hypot(s.vx, s.vy) / 32));
    const v = Math.hypot(s.vx, s.vy) || 1;
    for (let k = tail; k >= 0; k--) px(c, s.x - s.vx / v * k, s.y - s.vy / v * k, 1, 1, k ? s.hue[Math.min(4, Math.floor(q * 5) + 1)] : col);
  }

  raf = requestAnimationFrame(loop);
}
