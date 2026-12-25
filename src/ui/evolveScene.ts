/**
 * A unit evolves (PATCH 287): the farm falls into the dark, the Dream Egg sinks into the unit, its shadow of light flickers between the
 * old and the new form, faster and faster, then the new form stands there. Drawn on the farm's own canvas, in whole pixels.
 */
import { EVO_PCT, EVOS } from '../data/evolution';
import { evoForm, paintEmblem } from '../battle/evoBurst';
import { SFX } from '../audio/sfx';

type C = CanvasRenderingContext2D;
let show: { unit: string; t: number; cues: number } | undefined;
const T = { egg: 1.0, change: 2.9, end: 5.4 };
export const evolving = (): boolean => !!show;
export function startEvolve(unit: string): void { show = { unit, t: 0, cues: 0 }; SFX.wind(2900, 0.26, 1.1, 0.8, 0.1); }
/** A tap closes the scene once the new form has been seen. */
export function skipEvolve(): boolean { if (!show || show.t < T.change + 0.9) return false; show = undefined; return true; }
const cue = (n: number, f: () => void): void => { if (show && show.cues < n) { show.cues = n; f(); } };

/** Returns true in the frame in which it ends. */
export function paintEvolve(c: C, W: number, H: number, dt: number, egg: (x: number, y: number) => void): boolean {
  if (!show) return false;
  const t = (show.t += dt), { unit } = show, cx = Math.round(W / 2), foot = Math.round(H * 0.62), after = t - T.change;
  if (t > T.end) { show = undefined; return true; }
  c.fillStyle = `rgba(14,10,38,${Math.min(0.86, Math.round(t * 12) / 10)})`; c.fillRect(0, 0, W, H);
  // rays turn behind the unit: thin during the change, broad and golden afterwards
  if (t > T.egg) {
    const grow = after > 0 ? Math.min(1, after * 3) : ((t - T.egg) / (T.change - T.egg)) * 0.55, len = grow * Math.hypot(W, H) * 0.55, a0 = t * (after > 0 ? 0.35 : 1.1);
    for (let i = 0; i < 12; i++) {
      const a = a0 + (i * Math.PI) / 6, cs = Math.cos(a), sn = Math.sin(a);
      c.fillStyle = i % 2 ? '#5f4d3a' : '#46356e';
      for (let r = 14; r < len; r += 3) { const w = Math.max(1, Math.round(r * (after > 0 ? 0.13 : 0.06))); c.fillRect(Math.round(cx + cs * r - w / 2), Math.round(foot - 34 + sn * r - w / 2), w, w); }
    }
  }
  const put = (row: number, n: number, up = 0, s = 2): void => { const cv = evoForm(unit, row, n); if (cv) c.drawImage(cv, cx - 16 * s, foot - 32 * s - up, 32 * s, 32 * s); };
  c.imageSmoothingEnabled = false;
  if (t < T.egg) {
    put(0, 0);
    const k = Math.min(1, t / 0.9), y = foot - 118 + Math.round(k * k * 78);
    if (k < 1) egg(cx - 20, y - 20);
  } else if (after < 0) {
    cue(1, () => SFX.ching());
    // the beat gets shorter: 0.34 s at first, 0.06 s in the end
    const q = (t - T.egg) / (T.change - T.egg), beats = Math.floor(q * 4 + q * q * q * 13);
    put(beats % 2, 4, Math.round(q * 6));
    for (let i = 0; i < 14; i++) { const p = (t * 0.9 + i / 14) % 1, a = i * 2.4 + t, r = (1 - p) * 74; c.fillStyle = i % 3 ? '#ffe9a8' : '#d8b8ff'; const x = Math.round(cx + Math.cos(a) * r), y = Math.round(foot - 34 + Math.sin(a) * r * 0.8); c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
  } else {
    cue(2, () => { SFX.unitCry(unit); SFX.win(); });
    const pop = after < 0.12 ? 3 : 2; // one beat too big, then it stands
    put(1, after < 0.16 ? 4 : 0, after < 0.5 ? Math.round(Math.abs(Math.sin(after * 6.28)) * 10) : 0, pop);
    paintEmblem(c, unit, cx, foot - 34, after / 1.3, 34, 12);
    if (after > 0.5) {
      const word = (s: string, y: number, size: number, col: string): void => { c.font = `${size}px "Jersey 15"`; c.textAlign = 'center'; c.fillStyle = '#1a1030'; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 2]]) c.fillText(s, cx + a, y + b); c.fillStyle = col; c.fillText(s, cx, y); };
      word(EVOS[unit].name, foot + 22, 24, '#ffe07a');
      if (after > 0.9) word(`+${EVO_PCT}% damage and effect`, foot + 38, 16, '#ffffff');
    }
  }
  return false;
}
