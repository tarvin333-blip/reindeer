/**
 * The stage's own clock (PATCH 264, user: "a hit should go CHOK: the picture hangs, a little slow motion, then it goes on").
 * `strikeStop` = hit stop: figures, effects and particles hang on the frame of the blow, may then run in slow motion, and
 * afterwards catch up a little faster than life. Damage, numbers, gauges and the board keep the real time, so nothing
 * drifts apart and the player's hands are never held.
 */
let cur = 0, last = 0, stopUntil = 0, slowUntil = 0, rate = 0.35;
const CATCH_UP = 2;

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
export const STOP = { light: [90, 0], heavy: [170, 80], last: [230, 230], crit: [280, 300], kill: [360, 420] } as const;
export type Blow = keyof typeof STOP;
/** What a blow adds to the time its pose has to stay on screen. */
export const stopMs = (b: Blow): number => STOP[b][0] + Math.round(STOP[b][1] * (1 - rate));

let held = '';
let shaking = 0, turn = 0, epoch = 0;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** The big star of a crit covers the enemy: it hangs one frame later, when the wound opens and the enemy is seen again.
 * Impacts open with two white frames: the picture must hang on the drawn peak behind them, not on the white. */
const WHITE = 45;
export function strikeStop(b: Blow): void {
  const fight = epoch;
  window.setTimeout(() => { if (fight === epoch) hang(b); }, b === 'crit' || b === 'kill' ? 120 : WHITE);
}
function hang(b: Blow): void {
  const now = performance.now(), [stop, slow] = STOP[b];
  if (now + stop <= stopUntil) return; // a harder blow is already holding the picture
  stageNow();
  // several hits in a row must not add up to a standstill
  if (now - cur > 300) return;
  stopUntil = now + stop;
  slowUntil = Math.max(slowUntil, stopUntil + slow);
  const stage = document.getElementById('battleStage'), me = ++turn;
  if (!stage) return;
  const pace = (r: number): void => {
    for (const id of ['bPlayerWrap', 'bBossWrap']) for (const a of document.getElementById(id)?.getAnimations() ?? []) a.playbackRate = r;
  };
  pace(0);
  // the one who is hit trembles, a hard blow also darkens the scene behind them (theme.css)
  if (!calm?.matches) stage.classList.add('hit-stop');
  stage.classList.toggle('hit-hard', b !== 'light');
  // PATCH 270: the whole screen used to shake DURING the stop, which hid it. First silence, then the shake.
  const app = document.getElementById('app'), shake = b === 'light' ? '' : ['shake-heavy', 'shake-px'].find(c => app?.classList.contains(c)) || '';
  if (shake) { app!.classList.remove(shake); held = shake; }
  window.clearTimeout(shaking);
  shaking = window.setTimeout(() => {
    stage.classList.remove('hit-stop', 'hit-hard');
    if (held) { app?.classList.add(held); held = ''; }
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
  held = '';
  window.clearTimeout(shaking);
  document.getElementById('battleStage')?.classList.remove('hit-stop', 'hit-hard');
}
