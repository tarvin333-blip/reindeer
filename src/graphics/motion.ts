/**
 * Shared character-motion helpers (animation principles: ease, squash & stretch, eased turn-around).
 * Used by the Wilds explore map and the Camp village.
 */
/** Eased flip: the sprite squeezes thin and opens up the other way instead of snapping. */
export function easeToward(cur: number, target: number, dt: number): number {
  return cur + (target - cur) * Math.min(1, dt * 16);
}

/**
 * One hop of a walk cycle. `moving` 0..1 blends idle breathing into the hop.
 * sin arc = natural ease (slow at the top, fast at contact); squash on landing,
 * stretch while rising/falling, width = 1/height to keep the volume.
 */
export function hopPose(phase: number, moving: number, height: number, tSec: number, seed: number): { lift: number; sx: number; sy: number; air: number } {
  const p = phase % 1;
  const s = Math.sin(p * Math.PI);
  const contact = Math.pow(1 - s, 5);
  const hopSy = 1 - 0.14 * contact + 0.07 * s * (1 - s) * 4 * 0.5;
  const breathe = 1 + 0.03 * Math.sin(tSec * 2.4 + seed);
  const sy = breathe + (hopSy - breathe) * moving;
  return { lift: Math.round(s * height * moving), sx: 1 / sy, sy, air: s * moving };
}

export function drawSquash(c: CanvasRenderingContext2D, sp: CanvasImageSource, x: number, footY: number, w: number, sx: number, sy: number, faceS: number, lean: number): void {
  c.save();
  c.translate(x, footY);
  if (lean) c.rotate(lean);
  const fx = Math.abs(faceS) < 0.12 ? (faceS < 0 ? -0.12 : 0.12) : faceS;
  c.scale(fx * sx, sy);
  c.drawImage(sp, -w / 2, -w, w, w);
  c.restore();
}
