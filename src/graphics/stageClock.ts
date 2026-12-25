/**
 * The stage's own clock (PATCH 264, user: "a hit should go CHOK: the picture hangs, a little slow motion, then it goes on").
 * `strikeStop` = hit stop: figures, effects and particles hang on the frame of the blow, may then run in slow motion, and
 * afterwards catch up a little faster than life. Damage, numbers, gauges and the board keep the real time, so nothing
 * drifts apart and the player's hands are never held.
 */
let cur = 0, last = 0, stopUntil = 0, slowUntil = 0, rate = 0.35;
const CATCH_UP = 1.7;

export function stageNow(): number {
  const now = performance.now();
  if (!last) { last = cur = now; return now; }
  for (const [end, r] of [[stopUntil, 0], [slowUntil, rate]]) if (last < end) {
    const t = Math.min(now, end);
    cur += (t - last) * r;
    last = t;
  }
  if (now > last) { cur = Math.min(now, cur + (now - last) * CATCH_UP); last = now; }
  return cur;
}

/** How hard a blow lands: [picture hangs, then slow motion] in ms. */
export const STOP = { light: [50, 0], heavy: [95, 0], last: [150, 170], crit: [170, 220], kill: [210, 300] } as const;
export type Blow = keyof typeof STOP;
/** What a blow adds to the time its pose has to stay on screen. */
export const stopMs = (b: Blow): number => STOP[b][0] + Math.round(STOP[b][1] * (1 - rate));

let shaking = 0, turn = 0, epoch = 0;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** Impacts open with two white frames: the picture must hang on the drawn peak behind them, not on the white. */
const WHITE = 45;
export function strikeStop(b: Blow): void {
  if (calm?.matches) return;
  const fight = epoch;
  window.setTimeout(() => { if (fight === epoch) hang(b); }, WHITE);
}
function hang(b: Blow): void {
  const now = performance.now(), [stop, slow] = STOP[b];
  if (now + stop <= stopUntil) return; // a harder blow is already holding the picture
  stageNow();
  // several hits in a row must not add up to a standstill
  if (now - cur > 260) return;
  stopUntil = now + stop;
  slowUntil = Math.max(slowUntil, stopUntil + slow);
  const stage = document.getElementById('battleStage'), me = ++turn;
  if (!stage) return;
  const pace = (r: number): void => {
    for (const id of ['bPlayerWrap', 'bBossWrap']) for (const a of document.getElementById(id)?.getAnimations() ?? []) a.playbackRate = r;
  };
  pace(0);
  stage.classList.add('hit-stop'); // the one who is hit trembles (theme.css)
  window.clearTimeout(shaking);
  shaking = window.setTimeout(() => {
    stage.classList.remove('hit-stop');
    if (me !== turn) return;
    if (!slow) { pace(1); return; }
    pace(rate);
    window.setTimeout(() => { if (me === turn) pace(1); }, slow);
  }, stop);
}

export function resetStageClock(): void {
  cur = last = performance.now();
  stopUntil = slowUntil = 0;
  turn++;
  epoch++;
  window.clearTimeout(shaking);
  document.getElementById('battleStage')?.classList.remove('hit-stop');
}
