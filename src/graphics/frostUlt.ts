/**
 * Ice Mage ultimate "Frozen Time" (PATCH 192): a clock of ice closes around the enemy, its hands race
 * round faster and faster, then time stops: crystals burst from the ground, the enemy freezes, snow hangs
 * still in the air, and the clock cracks into shards. Fractions of FROST_ULT_MS.
 */
import { sharedImage } from './assetLoader';
import type { FxStage } from './classFx';
import { ultLevel } from '../data/skills';

export const FROST_ULT_PATH = `${import.meta.env.BASE_URL}assets/vfx/frost_ult.webp`;
const img = sharedImage(FROST_ULT_PATH);
export const FROST_ULT_MS = 2700;
export const CLOCK = { open: 0.02, full: 0.16, stop: 0.44, crack: 0.76 };
/** Milliseconds from the cast until time stops. */
export const FROST_STOP_MS = Math.round(FROST_ULT_MS * CLOCK.stop);

/** Clock centre above the bottom of its frame, in sheet pixels. */
const CENTRE_UP = 28;

// The clock hangs IN FRONT of the enemy like thin glass, so big bosses stay readable but look trapped inside it.
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
type C = CanvasRenderingContext2D;

/** One 64px frame centred on x and standing on `foot`; `show` reveals it from the bottom up. */
function cel(c: C, f: number, row: number, x: number, foot: number, u: number, a = 1, show = 1, flip = false): void {
  const n = Math.round(64 * clamp(show)), S = 64 * u;
  if (a <= 0 || !n) return;
  c.save();
  c.globalAlpha = Math.min(1, a);
  c.translate(Math.round(x), Math.round(foot));
  if (flip) c.scale(-1, 1);
  c.drawImage(img, f * 64, row * 64 + 64 - n, 64, n, -S / 2, -n * u, S, n * u);
  c.restore();
}

/** Clock hand: a tapered pixel line snapped to the clock's own pixel grid. */
function hand(c: C, x: number, y: number, u: number, turn: number, len: number, body: string, edge: string): void {
  const dx = Math.sin(turn * Math.PI * 2), dy = -Math.cos(turn * Math.PI * 2);
  for (const pass of [0, 1]) {
    c.fillStyle = pass ? body : edge;
    for (let i = -3; i <= len; i++) {
      const w = pass ? (i < len * 0.6 ? 1 : 0) : (i < len * 0.75 ? 2 : 1);
      const px = Math.round(dx * i), py = Math.round(dy * i);
      c.fillRect(x + (px - (w >> 1)) * u, y + (py - (w >> 1)) * u, (w + 1) * u, (w + 1) * u);
    }
  }
}

export function drawFrostUlt(p: number, s: FxStage | null): boolean {
  if (!s || !img.complete || !img.naturalWidth) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, bb, ground } = s;
  const big = Math.round(u * 1.5), cx = bb.cx, clockFoot = Math.round(Math.min(ground + 6 * u, bb.cy + CENTRE_UP * big)), cy = clockFoot - CENTRE_UP * big;
  const stopped = p >= CLOCK.stop, held = (p - CLOCK.stop) / (CLOCK.crack - CLOCK.stop);
  if (stopped) {
    // crystals shoot up around the frozen enemy; the flank clusters grow at ULT LV.2
    const q = p - CLOCK.stop, up = 1 - (1 - clamp(q / 0.045)) ** 3, end = clamp((p - CLOCK.crack) / 0.2);
    const f = p < CLOCK.crack ? 0 : Math.min(8, 1 + Math.floor(end * 8)), fade = (1 - end) / 0.25;
    cel(B, f, 1, cx, ground + 3 * u, big, fade, up);
    const size = Math.max(1, Math.round(u * (ultLevel('frost') >= 2 ? 0.75 : 0.5)));
    for (const d of [-1, 1]) {
      const late = 1 - (1 - clamp((q - 0.03) / 0.05)) ** 3;
      cel(F, f, 1, cx + d * bb.w * 0.62, ground + 5 * u, size, fade, late, d > 0);
    }
  }
  if (p < CLOCK.crack) {
    const k = smooth(clamp((p - CLOCK.open) / (CLOCK.full - CLOCK.open)));
    // one hard shudder on the stroke that stops time
    const jolt = stopped && held < 0.12 ? (Math.floor(held * 60) % 2 ? 1 : -1) * u : 0;
    cel(F, 0, 0, cx + jolt, clockFoot + (1 - k) * 10 * u, big, k);
    // smoky glass behind the hands so they read against any arena
    F.save();
    F.globalAlpha = 0.3 * k;
    F.fillStyle = '#0b2452';
    for (let r = -19; r <= 19; r++) {
      const w = Math.round(Math.sqrt(19.5 * 19.5 - r * r));
      F.fillRect(Math.round(cx + jolt) - w * big, Math.round(cy + (1 - k) * 10 * u) + r * big, w * 2 * big, big);
    }
    F.restore();
    if (k > 0.5) {
      // both hands race with ease-in and slam onto twelve
      const q = clamp((p - CLOCK.full * 0.6) / (CLOCK.stop - CLOCK.full * 0.6)), run = q * q;
      const ox = Math.round(cx + jolt), oy = Math.round(cy + (1 - k) * 10 * u);
      F.save();
      F.globalAlpha = k;
      if (q > 0.35 && q < 1) for (const lag of [0.1, 0.05]) {   // smear behind the fast hand
        F.globalAlpha = lag > 0.07 ? 0.25 : 0.45;
        hand(F, ox, oy, big, run * 5 - lag, 15, '#8fe4ff', '#3a9be0');
      }
      F.globalAlpha = k;
      hand(F, ox, oy, big, run * 2, 10, '#c9f4ff', '#2f7fd0');
      hand(F, ox, oy, big, run * 5, 15, '#ffffff', '#3a9be0');
      F.restore();
    }
  } else cel(F, Math.min(8, 1 + Math.floor((p - CLOCK.crack) / (1 - CLOCK.crack) * 8)), 0, cx, clockFoot, big, (1 - p) / 0.08);
  return true;
}
