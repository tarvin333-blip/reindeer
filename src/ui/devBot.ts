/**
 * DEV FULL BOT (owner request): plays the whole game by itself in the sandbox, so the owner can watch it and report.
 * It is only a finger and a pair of feet: it presses buttons it can really reach on the screen and walks to things it
 * has found in the Wilds (choices in data/botBrain.ts). Fights are played by battle/autoPlay.ts. It keeps a diary of
 * deaths, stuck places, covered buttons and errors, and remembers its run on this device.
 */
import { setAutoPlay } from '../battle/autoPlay';
import { battle, getActiveStageObj } from '../battle/physics';
import { choose, isClose, pickSpot, type BotMemory, type BotSpot } from '../data/botBrain';
import { ZONE_COUNT } from '../data/realms';
import { CLASSES } from '../data/racesAndClasses';
import { botAttack, botWalk, botWilds } from '../explore/exploreScene';
import { leaveWorld } from '../online/world';
import { DEFAULT_SAVE, dev, save, setSave, type SaveState } from '../state/saveStore';
import { showScreen } from './screenManager';

const RUN = 'reindeer_bot_run_v1', LOG = 'reindeer_bot_log_v1';
export interface Diary { started: number; secs: number; fights: number; wins: number; deaths: number; stuck: number; covered: number; errors: number; tries: Record<string, number>; screens: Record<string, number>; lines: string[] }
const blank = (): Diary => ({ started: Date.now(), secs: 0, fights: 0, wins: 0, deaths: 0, stuck: 0, covered: 0, errors: 0, tries: {}, screens: {}, lines: [] });

let diary = blank(), timer = 0, slow = true;
let mem: BotMemory = { tries: diary.tries, recent: [], stay: 0 };
let screen = '', sameSince = 0, nextAt = 0, wasFight = false, ended = false, keptAt = 0, lastT = 0;
let level = 0, zone = 0;
let goal: BotSpot | null = null, goalAt = 0, was = { x: 0, y: 0 }, movedAt = 0;
const skip = new Set<string>(), told = new Set<string>();

export const botOn = (): boolean => !!timer;
export const hasRun = (): boolean => { try { return !!localStorage.getItem(RUN); } catch { return false; } };
export const botDiary = (): Diary => { if (!diary.lines.length) { try { diary = { ...blank(), ...JSON.parse(localStorage.getItem(LOG) || '{}') }; } catch { /* a fresh one */ } } return diary; };

function note(text: string): void {
  const s = Math.round(diary.secs);
  diary.lines.push(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} LV${save.level} ${text}`);
  if (diary.lines.length > 250) diary.lines.splice(0, diary.lines.length - 250);
}
function once(key: string, text: string, count: 'stuck' | 'covered' | 'errors'): void {
  if (told.has(key)) return;
  told.add(key); diary[count]++; note(text);
}
function keep(): void {
  try { localStorage.setItem(RUN, JSON.stringify(save)); localStorage.setItem(LOG, JSON.stringify(diary)); } catch { /* storage full */ }
}

/** `how`: a brand new hero of the chosen class, the run it had before, or a copy of the owner's hero */
export function startBot(how: 'new' | 'resume' | 'copy'): void {
  stopBot();
  dev.sandbox = true; // from here on nothing is written to the real hero
  leaveWorld();
  if (how === 'new') {
    const c = CLASSES[save.classId];
    const gear = [c.starter.head, c.starter.outfit, c.starter.weapon];
    setSave(Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), {
      hasSave: true, name: 'DevBot', classId: c.id, raceId: c.raceId, seenTutorial: true, muted: save.muted,
      equipped: { ...c.starter }, inventory: gear
    }) as SaveState);
    diary = blank(); note(`A new ${c.en} sets out.`);
  } else if (how === 'resume') {
    try { setSave(JSON.parse(localStorage.getItem(RUN)!) as SaveState); } catch { return; }
    botDiary(); note('Carries on.');
  } else { diary = blank(); note('A copy of the real hero sets out.'); }
  mem = { tries: diary.tries, recent: [], stay: 0 };
  skip.clear(); told.clear(); goal = null; level = save.level; zone = 0; screen = ''; wasFight = false; lastT = performance.now();
  setAutoPlay(true);
  timer = window.setInterval(step, 150);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRefusal);
  void (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<unknown> } }).wakeLock?.request('screen').catch(() => {});
  showScreen('lobbyScreen');
}
export function stopBot(): void {
  if (!timer) return;
  window.clearInterval(timer); timer = 0;
  window.removeEventListener('error', onError);
  window.removeEventListener('unhandledrejection', onRefusal);
  setAutoPlay(false);
  keep();
  document.getElementById('botFinger')?.remove();
}
export function setBotSpeed(isSlow: boolean): void { slow = isSlow; }
export const botSlow = (): boolean => slow;
const onError = (e: ErrorEvent): void => once('e' + e.message, `ERROR ${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`, 'errors');
const onRefusal = (e: PromiseRejectionEvent): void => once('r' + String(e.reason), `ERROR ${String(e.reason).slice(0, 160)}`, 'errors');

interface Button { el: HTMLElement; key: string; label: string; x: number; y: number }
const text = (el: HTMLElement): string => (el.innerText || el.getAttribute('aria-label') || el.title || el.id || '').replace(/\s+/g, ' ').trim().slice(0, 40);
/** the middle of the part of `el` that is on the screen, or null */
function spot(el: HTMLElement): { x: number; y: number } | null {
  const r = el.getBoundingClientRect();
  if (r.width < 6 || r.height < 6) return null;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  return x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight ? { x, y } : null;
}
const reaches = (el: HTMLElement, p: { x: number; y: number }): boolean => { const hit = document.elementFromPoint(p.x, p.y); return !!hit && el.contains(hit); };
function buttons(): Button[] {
  const out: Button[] = [];
  document.querySelectorAll<HTMLElement>('#app button, #app [onclick]').forEach(el => {
    if ((el as HTMLButtonElement).disabled || el.id === 'devBadge' || el.closest('#devModal, #devMoves')) return;
    const p = spot(el);
    if (!p || getComputedStyle(el).visibility === 'hidden' || getComputedStyle(el).pointerEvents === 'none') return;
    const label = text(el), key = (el.getAttribute('onclick') || el.id || `${screen}:${label}`).slice(0, 60);
    if (el.matches('.modal-bg')) return; // the dim edge of a window is not a button
    if (reaches(el, p)) out.push({ el, key, label, ...p });
  });
  return out;
}
/** A way out that something else lies on top of is a soft lock: write it down. */
function checkCovered(open: Button[]): void {
  document.querySelectorAll<HTMLElement>('#campDrawer.open, .modal-bg.open').forEach(box => {
    if (!open.some(b => box.contains(b.el))) return;
    box.querySelectorAll<HTMLElement>('button').forEach(el => {
      const p = spot(el);
      if (!p || !/BACK|CLOSE|✕/i.test(text(el)) || reaches(el, p)) return;
      const over = document.elementFromPoint(p.x, p.y) as HTMLElement | null;
      once('c' + box.id + text(el), `COVERED button "${text(el)}" in ${box.id}, under ${over?.id || over?.className || '?'}`, 'covered');
    });
  });
}

function finger(x: number, y: number): void {
  let f = document.getElementById('botFinger');
  if (!f) { f = document.createElement('div'); f.id = 'botFinger'; document.body.append(f); }
  f.style.left = `${x}px`; f.style.top = `${y}px`;
  f.classList.remove('tap'); void f.offsetWidth; f.classList.add('tap');
}
function tap(el: HTMLElement, x: number, y: number): void {
  finger(x, y);
  const at = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 77, isPrimary: true, button: 0 };
  el.dispatchEvent(new PointerEvent('pointerdown', at));
  el.dispatchEvent(new PointerEvent('pointerup', at));
  el.dispatchEvent(new MouseEvent('click', at));
}

function press(): boolean {
  const open = buttons();
  checkCovered(open);
  const b = choose(open, mem);
  if (!b) return false;
  diary.tries[b.key] = (diary.tries[b.key] || 0) + 1;
  mem.recent = [...mem.recent.slice(-4), b.key];
  if (isClose(b)) mem.stay = 0;
  tap(b.el, b.x, b.y);
  nextAt = performance.now() + (/walkToFacility/.test(b.key) ? 2600 : slow ? 1100 : 500);
  return true;
}

/** Some things are drawn on a canvas (village people, farm beds, fishing): poke the picture now and then. */
function poke(id: string): boolean {
  const c = document.querySelector<HTMLElement>(`#${id} canvas`);
  if (!c) return false;
  const r = c.getBoundingClientRect(), x = r.left + r.width * Math.random(), y = r.top + r.height * Math.random();
  if (!r.width || !reaches(c, { x, y })) return false;
  tap(c, x, y);
  nextAt = performance.now() + (slow ? 1100 : 500);
  return true;
}

function walk(now: number): void {
  const w = botWilds();
  if (!w) { movedAt = goalAt = now; return; } // loading or a window: that time is not being stuck
  if (w.zone !== zone) { zone = w.zone; note(`Out in zone ${zone}.`); }
  if (goal && (now - goalAt > 45_000)) { skip.add(goal.key); goal = null; }
  if (goal) {
    const left = Math.hypot(goal.x - w.x, goal.y - w.y);
    if (w.canAttack && (goal.kind === 'monster' || goal.kind === 'boss') && Math.random() < 0.7) { botAttack(); goal = null; nextAt = now + 1400; return; }
    if (left < 10) { skip.add(goal.key); goal = null; return; }
    // stuck = the hero does not move (a path round a wall may lead away from the goal for a while)
    if (Math.hypot(w.x - was.x, w.y - was.y) > 6) { was = { x: w.x, y: w.y }; movedAt = now; }
    else if (now - movedAt > 6000) {
      once('s' + goal.key, `STUCK in zone ${w.zone} at tile ${w.x >> 4},${w.y >> 4}, walking to a ${goal.kind} at ${goal.x >> 4},${goal.y >> 4}`, 'stuck');
      skip.add(goal.key); goal = null; return;
    }
    if (!w.walking) botWalk(goal.x, goal.y);
    return;
  }
  const spots = w.spots.filter(s => !skip.has(s.key));
  const pick = pickSpot(spots, w.hp, save.level >= w.bossLevel);
  if (!pick) { skip.clear(); return; }
  if (!botWalk(pick.x, pick.y)) { skip.add(pick.key); if (pick.kind !== 'explore') once('p' + pick.key, `NO PATH in zone ${w.zone} to a ${pick.kind} at ${pick.x >> 4},${pick.y >> 4}`, 'stuck'); return; }
  goal = pick; goalAt = movedAt = now; was = { x: w.x, y: w.y };
  nextAt = now + 400;
}

const active = (): string => document.querySelector('.screen.active')?.id || document.querySelector('[id$="Screen"].active')?.id || '';

function step(): void {
  const now = performance.now();
  diary.secs += Math.min(1, (now - lastT) / 1000); lastT = now;
  if (document.hidden || document.getElementById('devModal')?.classList.contains('open')) return;
  const on = active();
  if (on !== screen) { screen = on; sameSince = now; mem.stay = 0; goal = null; diary.screens[on] = (diary.screens[on] || 0) + 1; }
  if (save.level > level) { level = save.level; note('Level up!'); }
  if (now - keptAt > 10_000) { keptAt = now; keep(); }

  if (on === 'battleScreen') {
    if (battle.active && !wasFight) { wasFight = true; ended = false; diary.fights++; }
    const won = document.getElementById('winModal')?.classList.contains('open');
    const lost = document.getElementById('loseModal')?.classList.contains('open') || document.getElementById('deathOverlay')?.matches('.show, .open');
    if (!ended && (won || lost)) {
      ended = true;
      const s = getActiveStageObj();
      if (won) { diary.wins++; if (s.isBoss) note(`Beat ${s.boss}.`); }
      else { diary.deaths++; note(`DIED to ${s.boss}.`); }
    }
    if (battle.active && !won && !lost) return; // autoPlay has the board
  } else wasFight = false;
  if (now < nextAt) return;
  if (save.clearedCampaign && !told.has('end')) { told.add('end'); note(`THE STORY IS WON (all ${ZONE_COUNT} zones).`); }

  if (now - sameSince > 180_000 && on !== 'exploreScreen') { once('t' + on + Math.floor(now / 180_000), `STUCK on ${on} for 3 minutes`, 'stuck'); sameSince = now; showScreen('lobbyScreen'); return; }
  mem.stay++;
  mem.idle = on === 'exploreScreen' || on === 'battleScreen' ? 0 : (mem.idle || 0) + 1;
  if (on === 'exploreScreen' && !document.querySelector('.modal-bg.open')) {
    if (now - sameSince > 600_000) { note('Had enough of this map, goes home.'); sameSince = now; goal = null; showScreen('lobbyScreen'); return; }
    walk(now);
    return;
  }
  if (on === 'lobbyScreen' && !document.querySelector('#campDrawer.open, .modal-bg.open') && Math.random() < 0.12 && poke('campViewport')) return;
  if (on === 'farmScreen' && Math.random() < 0.6 && poke('farmScreen')) return;
  if (!press()) {
    nextAt = now + 800;
    if (now - sameSince > 45_000 && on !== 'exploreScreen') {
      once('n' + on, `NOTHING to press on ${on}`, 'stuck');
      sameSince = now; showScreen('lobbyScreen');
    }
  }
}

export function reportText(): string {
  const d = botDiary();
  return [`DEV BOT report • ${Math.round(d.secs / 60)} min • LV${save.level} ${save.classId}`,
    `fights ${d.fights} • wins ${d.wins} • deaths ${d.deaths} • stuck ${d.stuck} • covered ${d.covered} • errors ${d.errors}`,
    `screens: ${Object.entries(d.screens).map(([k, n]) => `${k.replace('Screen', '')} ${n}`).join(', ')}`,
    `different buttons tried: ${Object.keys(d.tries).length}`, ...d.lines].join('\n');
}
