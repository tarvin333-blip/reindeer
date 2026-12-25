/**
 * The hero at work on the farm (PATCH 289, owner: "our hero should walk there and clear the grass, with the attack move but without effects").
 * Every tap becomes a job; the hero walks there around the buildings, does it and goes on to the next one, faster the longer the list is.
 */
import { buildAt, COLS, decorAt, ROWS, type FarmSave } from '../data/farm';
import { farmPath, sideOf } from '../data/farmPath';
import { choreFrame, drawMapHero, mapHeroFrame, mapHeroReady } from '../graphics/heroSprites';
import { drawSquash, easeToward, hopPose } from '../graphics/motion';

const FX = 42, FY = 84, PW = 28, PH = 25;
export interface Job { i: number; by: string; swing: boolean }
export const jobs: Job[] = [];
export const hand = { x: 0, y: 0, face: 1, look: 1, go: 0, phase: 0 };
let route: { x: number; y: number }[] | undefined, act: { t: number; done: boolean } | undefined, stroll = false;
const spare = document.createElement('canvas');

export const jobAt = (i: number): boolean => jobs.some(j => j.i === i);
export const addJob = (j: Job): void => { if (stroll) { stroll = false; route = undefined; } jobs.push(j); };
export const clearHand = (): void => { jobs.length = 0; route = undefined; act = undefined; stroll = false; };
export const bringHand = (x: number, y: number): void => { hand.x = x; hand.y = y; hand.go = 0; route = undefined; };
export const warmHand = (): void => { mapHeroReady(); choreFrame(false); choreFrame(true); };
const cellOf = (x: number, y: number): number => Math.max(0, Math.min(COLS - 1, Math.floor((x - FX) / PW))) + COLS * Math.max(0, Math.min(ROWS - 1, Math.floor((y - FY) / PH)));
export const handAt = (): number => cellOf(hand.x, hand.y);
const midX = (i: number): number => FX + (i % COLS) * PW + PW / 2, footY = (i: number): number => FY + Math.floor(i / COLS) * PH + PH - 4;

/** 1 easy ground, more for what is in the way, 0 = no way through. */
const ground = (f: FarmSave): number[] => f.plots.map((_, i) => buildAt(f, i) ? 0 : f.wild.includes(i) ? 7 : (decorAt(f, i) ?? 'path') !== 'path' ? 5 : 1);
function setOut(f: FarmSave, to: number, end: { x: number; y: number }): void {
  route = farmPath(ground(f), COLS, handAt(), to).slice(1, -1).map(i => ({ x: midX(i), y: footY(i) }));
  route.push(end);
}
/** A tap on open ground: just a walk. */
export function walkTo(f: FarmSave, x: number, y: number): void {
  if (jobs.length) return;
  stroll = true;
  setOut(f, cellOf(x, y), { x, y });
}
const near = (i: number): boolean => { const dx = Math.abs(hand.x - midX(i)); return dx > 8 && dx < 27 && Math.abs(hand.y - footY(i)) < 7; };

export function tickHand(f: FarmSave, dt: number, work: (j: Job) => void): void {
  const j = jobs[0], hurry = 1 + Math.min(jobs.length, 12) * 0.14;
  if (act && j) {
    act.t += dt * hurry;
    if (!act.done && act.t > 0.13) { act.done = true; work(j); }
    if (act.t < 0.27) return;
    act = undefined; jobs.shift();
    return;
  }
  act = undefined;
  if (j && !route) {
    if (near(j.i)) { hand.look = hand.x > midX(j.i) ? -1 : 1; hand.go = 0; act = { t: 0, done: false }; return; }
    const g = ground(f), side = sideOf(g, COLS, j.i, hand.x > midX(j.i) ? 1 : -1);
    setOut(f, j.i + side, { x: midX(j.i) + side * 17, y: footY(j.i) });
  }
  const to = route?.[0];
  if (!to) { hand.go = easeToward(hand.go, 0, dt); hand.face = easeToward(hand.face, hand.look, dt); return; }
  hand.go = easeToward(hand.go, 1, dt * 2);
  let left = (stroll ? 90 : 128 * hurry) * Math.max(0.35, hand.go) * dt;
  while (left > 0 && route!.length) {
    const q = route![0], dx = q.x - hand.x, dy = q.y - hand.y, d = Math.hypot(dx, dy);
    if (Math.abs(dx) > 1) hand.look = Math.sign(dx);
    if (d <= left) { hand.x = q.x; hand.y = q.y; left -= d; route!.shift(); } else { hand.x += (dx / d) * left; hand.y += (dy / d) * left; left = 0; }
  }
  hand.face = easeToward(hand.face, hand.look, dt * 2);
  hand.phase += dt * 4.2 * Math.min(1.5, hurry);
  if (!route!.length) { route = undefined; stroll = false; }
}

/** The figure as it stands right now, for its shadow: the picture, where its feet are in it, how high it hops. */
export function handShape(t: number): { cv: HTMLCanvasElement; x: number; y: number; face: number; lift: number } {
  let sp = mapHeroFrame(hand.go > 0.3, hand.phase, t);
  if (!sp) { drawMapHero(spare, false); sp = spare; }
  return { cv: sp, x: sp.width / 2, y: sp.height, face: hand.face < 0 ? -1 : 1, lift: hopPose(hand.phase, hand.go, 3, t, 0.3).lift };
}
export function paintHand(c: CanvasRenderingContext2D, t: number): void {
  const x = Math.round(hand.x), y = Math.round(hand.y), swing = act && jobs[0]?.swing, k = act ? act.t / 0.27 : 0;
  const p = hopPose(hand.phase, hand.go, 3, t, 0.3);
  const chore = swing ? choreFrame(k > 0.42) : null;
  if (chore) {
    // lean back, then the whole body goes into the blow: whole pixels, no squash
    const push = k > 0.42 ? (k < 0.75 ? 3 : 1) : -2;
    c.save(); c.translate(x + push * hand.look, y + 1); c.scale(hand.look, 1);
    c.drawImage(chore.cv, chore.sx, 0, chore.size, chore.size, -chore.x, -chore.y, chore.size, chore.size);
    c.restore();
    return;
  }
  let sp = mapHeroFrame(hand.go > 0.3, hand.phase, t);
  if (!sp) { drawMapHero(spare, false); sp = spare; }
  if (act) { const bow = Math.sin(Math.min(1, k) * Math.PI); drawSquash(c, sp, x + Math.round(bow * 3) * hand.look, y + 1, sp.width, 1 + bow * 0.1, 1 - bow * 0.2, hand.look, 0); return; } // down to the bed with both hands
  drawSquash(c, sp, x, y + 1 - p.lift, sp.width, p.sx, p.sy, hand.face, 0);
}
