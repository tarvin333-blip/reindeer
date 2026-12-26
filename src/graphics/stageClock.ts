/**
 * The stage's own clock (PATCH 264, user: "a hit should go CHOK: the picture hangs, a little slow motion, then it goes on").
 * `strikeStop` = hit stop: figures, effects and particles hang on the frame of the blow, may then run in slow motion, and
 * afterwards catch up a little faster than life. Damage, numbers, gauges and the board keep the real time, so nothing
 * drifts apart and the player's hands are never held.
 */
let cur = 0, last = 0, stopUntil = 0, slowUntil = 0, rate = 0.22;
/** Running after the lost time at double speed wiped out the feeling of slow motion (PATCH 299). */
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
export const STOP = { light: [110, 0], heavy: [320, 380], last: [420, 520], crit: [620, 860], kill: [700, 900] } as const;
export type Blow = keyof typeof STOP;
/** What a blow adds to the time its pose has to stay on screen. */
export const stopMs = (b: Blow): number => STOP[b][0] + Math.round(STOP[b][1] * (1 - rate));

/**
 * PATCH 299 (user: "everything happens fast and all at once"): one thing at a time on the stage. A skill, a strike and an
 * enemy blow each book the stage until their hit has been seen; the next one waits for `free`.
 */
export const turnOf = { free: 0 };
export const bookStage = (ms: number): void => { turnOf.free = Math.max(turnOf.free, performance.now() + ms); };

/**
 * PATCH 303 (user: "one at a time, in a queue"): skills, set skills, counters and enemy moves stand in ONE line. The first
 * one starts when the stage is free and `ready`, books it at once, and only then the next one is asked. False = the fight is over.
 */
let line: Promise<unknown> = Promise.resolve();
export function stageTurn(ready: () => boolean, alive: () => boolean, book: number): Promise<boolean> {
  const mine = line.then(async () => {
    const from = performance.now();
    while (alive() && performance.now() - from < 9000 && (performance.now() < turnOf.free || !ready())) await new Promise<void>(r => { window.setTimeout(r, 30); });
    if (!alive()) return false;
    bookStage(book);
    return true;
  });
  line = mine;
  return mine;
}

/** Blood, the shake and everything else that follows a blow comes when the picture moves again, never on top of the stop. */
export function afterStop(b: Blow, then: () => void): void {
  const fight = epoch;
  window.setTimeout(() => { if (fight === epoch) then(); }, STOP[b][0] + (b === 'crit' || b === 'kill' ? 120 : WHITE));
}

/** The camera jumps in on the one who is hit, stays through the slow motion and glides back. */
const PUSH: Partial<Record<Blow, number>> = { heavy: 1.09, last: 1.12, crit: 1.16, kill: 1.2 };
export const camera = { until: 0 };
let gliding = 0;
function pushIn(stage: HTMLElement, b: Blow, ms: number): void {
  const k = PUSH[b];
  if (!k || calm?.matches) return;
  const me = document.querySelector('#bPlayerWrap.recoil-p') ? 0.3 : 0.7, y = 0.66, cut = 1 - 1 / k, pc = (v: number): string => `${(v * cut * 100).toFixed(2)}%`;
  camera.until = performance.now() + ms + 320;
  // a move's name on the far side has been read; the picture's edge would cut it
  for (const el of stage.querySelectorAll<HTMLElement>('.skill-name')) if (el.offsetLeft + el.offsetWidth / 2 < stage.clientWidth / 2 === me > 0.5) el.style.visibility = 'hidden';
  stage.style.transition = 'none';
  stage.style.transformOrigin = `${me * 100}% ${y * 100}%`;
  stage.style.transform = `scale(${k})`;
  stage.style.clipPath = `inset(${pc(y)} ${pc(1 - me)} ${pc(1 - y)} ${pc(me)})`;
  window.clearTimeout(gliding);
  gliding = window.setTimeout(() => {
    stage.style.transition = 'transform 0.3s ease-in-out, clip-path 0.3s ease-in-out';
    stage.style.transform = 'scale(1)';
    stage.style.clipPath = 'inset(0% 0% 0% 0%)';
    gliding = window.setTimeout(() => still(stage), 320);
  }, ms);
}
function still(stage: HTMLElement | null): void {
  window.clearTimeout(gliding);
  camera.until = 0;
  if (stage) stage.style.transition = stage.style.transform = stage.style.clipPath = stage.style.transformOrigin = '';
}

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
  if (now - cur > 420) return;
  stopUntil = now + stop;
  slowUntil = Math.max(slowUntil, stopUntil + slow);
  const stage = document.getElementById('battleStage'), me = ++turn;
  if (!stage) return;
  const pace = (r: number): void => {
    for (const id of ['bPlayerWrap', 'bBossWrap']) for (const a of document.getElementById(id)?.getAnimations() ?? []) a.playbackRate = r;
  };
  pace(0);
  pushIn(stage, b, stop + slow);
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
  turnOf.free = 0;
  const stage = document.getElementById('battleStage');
  stage?.classList.remove('hit-stop', 'hit-hard');
  still(stage);
}
