/**
 * DEV FULL BOT (owner request): plays the whole game by itself in the sandbox, so the owner can watch it and report.
 * It is only a finger and a pair of feet: it presses buttons it can really reach on the screen and walks to things it
 * has found in the Wilds (choices in data/botBrain.ts). Fights are played by battle/autoPlay.ts. It keeps a diary of
 * deaths, stuck places, covered buttons and errors, and remembers its run on this device.
 */
import { setAutoPlay } from '../battle/autoPlay';
import { battle, getActiveStageObj } from '../battle/physics';
import { choose, errandPick, errands, isClose, pickSpot, SLIP, type BotMemory, type BotSpot, type Errand, type Needs, type Plan } from '../data/botBrain';
import { FACILITIES, facilityLimit, type FacilityId } from '../data/campFacilities';
import { canEquipItem } from '../battle/gearSetFx';
import { gearPlus } from '../data/gear';
import { ITEMS } from '../data/itemsAndStages';
import { artNext, artReady, availableSkillPoints, mainBranch, skillCost, skillLevel, skillLimit, skillReqMet, SKILLS, ULT_COST, ULT_MAX_LV, ULT_UPGRADABLE, ultLevel } from '../data/skills';
import { gearWorth, planBranch, planSkill } from '../data/botPlan';
import { getUnitById, getUnitColorGroup, getUnitUpgradeCost, MAX_UNIT_LV } from '../data/units';
import { enhanceCost, keepLoot, maxPlusForForge } from '../data/gear';
import { getForgeDiscountMult, getForgeMaxUnitLv } from '../data/campFacilities';
import { farmSteps, type FarmStep } from '../data/botFarm';
import { evoNeed } from '../data/evolution';
import { FISH } from '../data/farm';
import { getBondLevel } from '../data/tavernData';
import { botFarm, farmReady } from './farmScreen';
import { showToast } from './screenManager';
import { questBadge } from '../state/questState';
import { getPlayerStats } from '../state/saveStore';
import { readyIn } from './villageNotes';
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
// the errand in hand, what it has pressed for it, and the ones already tried (until the reason changes)
let errand: Errand | null = null, pressed: Record<string, number> = {}, deeds = 0, empty = 0, steps = 0;
let tried: Record<string, string> = {}, seen: Record<string, number> = {}, failed: Record<string, number> = {}, gateRest = 0;
// one visit to the farm
let farmTries: Record<string, number> = {}, farmSaid = '', casts = 0, cleared = 0, holding = false, pulling = -1;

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
      hasSave: true, name: 'DevBot', classId: c.id, raceId: c.raceId, seenTutorial: true, campQuestStep: 3, muted: save.muted,
      equipped: { ...c.starter }, inventory: gear
    }) as SaveState);
    diary = blank(); note(`A new ${c.en} sets out.`);
  } else if (how === 'resume') {
    try { setSave(JSON.parse(localStorage.getItem(RUN)!) as SaveState); } catch { return; }
    botDiary(); note('Carries on.');
  } else { diary = blank(); note('A copy of the real hero sets out.'); }
  mem = { tries: diary.tries, recent: [], stay: 0 };
  skip.clear(); told.clear(); goal = null; errand = null; tried = {}; seen = {}; failed = {}; gateRest = 0; level = save.level; zone = 0; screen = ''; wasFight = false; lastT = performance.now();
  setAutoPlay(true);
  stopButton();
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
  document.getElementById('botThought')?.remove();
  document.getElementById('botStop')?.remove();
}
function stopButton(): void {
  const b = document.createElement('button');
  b.id = 'botStop'; b.className = 'px-btn btn-berry'; b.textContent = '■ STOP BOT';
  b.onclick = () => { stopBot(); showToast('Bot stopped'); };
  document.body.append(b);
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

function think(text: string): void {
  let t = document.getElementById('botThought');
  if (!t) { t = document.createElement('div'); t.id = 'botThought'; document.body.append(t); }
  t.textContent = `BOT: ${text}`;
}
const style = (): string => save.classId === 'vanguard' ? 'TANK' : CLASSES[save.classId].atkStyle;
const worth = (id: string): number => { const i = ITEMS[id]; return i ? gearWorth(i, style(), gearPlus(id)) : 0; };
/** how many units of each block colour it fields */
const deckColors = (): Record<string, number> => save.deck.reduce((a, id) => { const g = getUnitColorGroup(getUnitById(id)); a[g] = (a[g] || 0) + 1; return a; }, {} as Record<string, number>);
const grid = (kind: string, id: string): string => `selectGridItem\\('${kind}','${id}'`;
/** Boss Cores go to its ULT; points climb one path, then its class art; otherwise it keeps them. */
function skillPlan(): Plan | undefined {
  const cls = save.classId, ult = ultLevel(cls);
  if (ULT_UPGRADABLE[cls] && ult < ULT_MAX_LV && (save.bossCores || 0) >= ULT_COST[ult + 1])
    return { say: 'power up my ULT', sign: `ult${ult}`, btn: 'upgradeUltClick', sel: grid('skill', '__ult') };
  const defs = SKILLS[cls], deck = deckColors();
  const list = defs.map(d => ({ id: d.id, branch: d.branch || 0, color: d.color, lv: skillLevel(d.id), limit: skillLimit(d), cost: skillCost(skillLevel(d.id)), open: skillReqMet(d) && !(skillLimit(d) === 2 && d.capstone) }));
  const pick = planSkill(list, availableSkillPoints(), planBranch(list, mainBranch(), deck), deck);
  if (pick && pick !== 'save') return { say: `learn ${defs.find(d => d.id === pick.id)!.name}`, sign: `${pick.id}${pick.lv}`, btn: `upgradeSkillClick\\('${pick.id}'`, sel: grid('skill', pick.id) };
  if (artReady()) return { say: 'raise my class art', sign: `art${artNext()!.rank}`, btn: 'upgradeArtClick', sel: grid('skill', '__art') };
  return undefined;
}
/** Only what it wears, the piece that lags behind first. */
function enhancePlan(): Plan | undefined {
  const max = maxPlusForForge(save.facilities.forge || 0);
  const id = [save.equipped.weapon, save.equipped.outfit, save.equipped.head].filter(x => {
    if (!ITEMS[x] || gearPlus(x) >= max) return false;
    const c = enhanceCost(x);
    return save.coins >= c.coins && (save.loot?.enh_stone || 0) >= c.stones && (save.loot?.star_frag || 0) >= c.stars;
  }).sort((a, b) => gearPlus(a) - gearPlus(b))[0];
  return id ? { say: `enhance my ${ITEMS[id].name}`, sign: `${id}${gearPlus(id)}${save.loot?.enh_stone || 0}`, btn: `enhanceGear\\('${id}'`, sel: grid('enh', id) } : undefined;
}
/** Only units in its deck: those that charge its strike first, the lowest first. */
function unitPlan(): Plan | undefined {
  const forge = save.facilities.forge || 0;
  if (!forge) return undefined;
  const lv = (id: string): number => Math.min(MAX_UNIT_LV, save.unitLevels[id] || 1);
  const mine = (id: string): number => getUnitColorGroup(getUnitById(id)) === CLASSES[save.classId].atkColor ? 0 : 1;
  const id = [...new Set(save.deck)].filter(u => save.unlockedUnits.includes(u) && lv(u) < getForgeMaxUnitLv(forge) && save.coins >= getUnitUpgradeCost(getUnitById(u), lv(u)) * getForgeDiscountMult(forge))
    .sort((a, b) => mine(a) - mine(b) || lv(a) - lv(b))[0];
  return id ? { say: `raise my ${getUnitById(id).name}`, sign: `${id}${lv(id)}`, btn: `upgradeUnit\\('${id}'`, sel: grid('upunit', id) } : undefined;
}
/** what the hero could do in the village right now */
function needs(): Needs {
  const better = (save.inventory || []).find(id => {
    const i = ITEMS[id];
    return !!i && canEquipItem(i) && worth(id) > worth(save.equipped[i.slot]) * 1.1;
  });
  // what helps it fight comes first
  const build = (['forge', 'cabin', 'shop', 'tavern', 'gate'] as FacilityId[]).find(id => {
    const lv = save.facilities[id] || 0, f = FACILITIES[id];
    return lv < facilityLimit(save) && save.coins >= (lv === 0 ? f.unlockCost : f.upgradeCosts[lv - 1]) * 1.2;
  });
  // the places it has been to least, so that everything gets tried
  const places = ['cabin', 'forge', 'shop', 'tavern', 'bag'].filter(p => p === 'bag' || save.facilities[p as FacilityId]);
  const visit = diary.fights % 3 === 2 ? places.sort((a, b) => (seen[a] || 0) - (seen[b] || 0))[0] : '';
  return {
    claim: questBadge().ready, skill: skillPlan(), gear: better || '', fights: diary.fights,
    hp: (save.currentHp ?? getPlayerStats().maxHp) / getPlayerStats().maxHp,
    loot: !save.facilities.shop ? 0 : Object.entries(save.loot || {}).reduce((a, [k, v]) => a + (keepLoot(k) ? 0 : v), 0),
    enhance: enhancePlan(), unit: unitPlan(), build: build || '', cook: readyIn('tavern'), visit: visit || '',
    farm: farmReady() && (!save.farm || steps_().length > 0)
  };
}
function endErrand(): void {
  if (!errand) return;
  const missed = errand.want.length > 1 && errand.id !== 'out' && !deeds, key = errand.id + errand.sign;
  if (missed) note(`Could not ${errand.say}.`);
  // a window may have been in the way: it tries once more before letting an errand be
  if (!missed || (failed[key] = (failed[key] || 0) + 1) > 1) tried[errand.id] = errand.sign;
  errand = null;
}
function hit(b: Button): void {
  diary.tries[b.key] = (diary.tries[b.key] || 0) + 1;
  mem.recent = [...mem.recent.slice(-4), b.key];
  if (isClose(b)) mem.stay = 0;
  tap(b.el, b.x, b.y);
  nextAt = performance.now() + (/walkToFacility/.test(b.key) ? 2600 : slow ? 1100 : 500);
}
/** true when the errand knew what to do next */
function run(open: Button[]): boolean {
  if (!errand) {
    errand = errands(needs()).find(e => e.id === 'out' || tried[e.id] !== e.sign) || null;
    if (!errand) return false;
    pressed = {}; deeds = 0; empty = 0; steps = 0;
    if (errand.id === 'look') { const p = errand.say.split(' ').pop()!; seen[p] = (seen[p] || 0) + 1; }
    note(`Wants to ${errand.say}.`);
  }
  think(errand.say);
  // a slip: some other button this time, but never one that walks it out of the village in the middle of a job
  const slip = Math.random() < SLIP ? choose(open.filter(o => !/walkToFacility|startExploration|closeFacilityDrawer/.test(o.key)), mem) : undefined;
  if (slip) { hit(slip); return true; }
  const next = errandPick(open, errand, pressed);
  if (next && ++steps <= 14) {
    pressed[next.button.key] = (pressed[next.button.key] || 0) + 1;
    if (next.deed) deeds++;
    empty = 0; hit(next.button);
    // one purchase, then think again: the next best thing may be another one
    if (next.deed && ['skills', 'unit', 'enhance'].includes(errand.id)) {
      const again = errands(needs()).find(e => e.id === errand!.id);
      if (again) { if (again.say !== errand.say) note(`Wants to ${again.say}.`); errand = again; pressed = {}; }
      else errand = { ...errand, want: [] };
    }
    return true;
  }
  // nothing leads further: wait a moment (a window may still be opening), then leave
  if (errand.id === 'look') {
    const fresh = open.filter(o => !isClose(o) && !diary.tries[o.key]);
    if (fresh.length && steps++ < 6) { const b = choose(fresh, mem); if (b) { hit(b); return true; } }
  } else if (++empty < 4) {
    // it may be further down the list: scroll to it, as a player would (or the walk there is not over yet)
    const far = [...document.querySelectorAll<HTMLElement>('#app [onclick]')].find(el => errand!.want.slice(0, 2).some(r => r.test(el.getAttribute('onclick') || '')) && el.offsetParent);
    far?.scrollIntoView({ block: 'nearest' });
    nextAt = performance.now() + 900;
    return true;
  }
  const close = open.find(o => isClose(o));
  endErrand();
  if (close) { hit(close); return true; }
  return false;
}

const steps_ = (busy: ReadonlySet<number> = new Set(), placing = false): FarmStep[] => save.farm ? farmSteps({
  farm: save.farm, coins: save.coins, loot: save.loot || {}, deck: save.deck, busy, placing, casts, cleared,
  bond: id => getBondLevel(save.unitBonds[id] || 0), evoReady: id => evoNeed(save, id, getBondLevel(save.unitBonds[id] || 0)).ready && !(save.evolved || []).includes(id)
}) : [];
const farmButton = (a: string, v?: string): string => `#farmScreen [onclick="farmAct('${a}'${v === undefined ? '' : `,'${v}'`})"]`;
/** Press a button of the farm panel; a strip of tiles may have to be slid along first. */
function farmPress(selector: string): boolean {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el || (el as HTMLButtonElement).disabled) return false;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const p = spot(el);
  if (!p || !reaches(el, p)) return false;
  tap(el, p.x, p.y);
  return true;
}
function touchLand(p: { x: number; y: number }): boolean {
  const scene = document.getElementById('farmScene');
  if (!scene || !reaches(scene, p)) return false;
  tap(document.elementFromPoint(p.x, p.y) as HTMLElement, p.x, p.y);
  return true;
}
const pointer = (el: Element | Window, type: string): void => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 78, isPrimary: true, button: 0 })); };
/** The line is out: strike on the bite, then hold and let go to keep the fish inside the net. It can lose. */
function reelIn(now: number): boolean {
  const r = botFarm().reel, screenEl = document.getElementById('farmScreen')!;
  if (!r || r.at !== 'pull') { if (holding) { holding = false; pointer(window, 'pointerup'); } }
  const fishes = (): number => FISH.reduce((a, f) => a + (save.loot?.[f.id] || 0), 0);
  if (r?.at === 'pull' && pulling < 0) pulling = fishes();
  else if (!r && pulling >= 0) { note(fishes() > pulling ? 'Farm: caught a fish.' : 'Farm: the fish got away.'); pulling = -1; }
  if (!r) return false;
  think('fishing');
  if (r.at === 'bite' && now >= nextAt) { farmPress(farmButton('rod')); nextAt = now + 400; }
  if (r.at === 'pull') {
    const want = r.hook + r.v * 0.18 < r.fish;
    if (want !== holding) { holding = want; pointer(want ? screenEl : window, want ? 'pointerdown' : 'pointerup'); }
  }
  return true;
}
/** One thing on the farm. False when there is nothing left to do there. */
function farmWork(now: number): boolean {
  const b = botFarm();
  if (b.evolving) { nextAt = now + 1500; return true; }
  if (b.queued >= 4) { think('wait for the hero'); nextAt = now + 700; return true; }
  const list = steps_(b.busy, b.placing).filter(x => (farmTries[x.sig] || 0) < 4);
  const step = list.length > 1 && Math.random() < SLIP ? list[1] : list[0];
  if (!step) {
    if (b.queued) { nextAt = now + 700; return true; }
    if (b.placing) { farmPress(farmButton('stop')); nextAt = now + 600; return true; }
    return false;
  }
  think(step.say);
  if (step.say !== farmSaid) { farmSaid = step.say; note(`Farm: ${step.say}.`); }
  nextAt = now + (slow ? 900 : 450);
  const fail = (): true => { farmTries[step.sig] = (farmTries[step.sig] || 0) + 1; return true; };
  if (b.placing && step.cell === undefined) { farmPress(farmButton('stop')); return true; }
  if (b.tab !== step.tab) return farmPress(farmButton('tab', step.tab)) || fail();
  if (step.pick && b[step.pick.what] !== step.pick.v) return farmPress(farmButton(step.pick.what, step.pick.v)) || fail();
  farmTries[step.sig] = (farmTries[step.sig] || 0) + 1;
  if (step.press) {
    if (farmPress(farmButton(step.press[0], step.press[1])) && step.press[0] === 'rod') casts++;
  } else if (step.cell !== undefined) {
    if (touchLand(b.cellPoint(step.cell)) && step.sig.startsWith('clear')) cleared++;
  } else if (step.unit) {
    const p = b.unitPoint(step.unit);
    if (p) touchLand(p); else farmTries[step.sig] -= 0.8; // they are still coming out of the door
  }
  return true;
}

function press(): boolean {
  const open = buttons();
  checkCovered(open);
  // village business goes by errand; story windows, results and the like are answered as they come
  const village = (screen === 'lobbyScreen' || screen === 'farmScreen') && !document.querySelector('#guidedTutModal.open, #winModal.open, #loseModal.open, #visitorModal.open, #newsPopup.open');
  if (village && run(open)) return true;
  const b = choose(open, mem);
  if (!b) return false;
  hit(b);
  return true;
}

function walk(now: number): void {
  const w = botWilds();
  if (!w) { movedAt = goalAt = now; return; } // loading or a window: that time is not being stuck
  endErrand();
  think(goal ? `head for a ${goal.kind}` : 'look around');
  if (w.zone !== zone) { zone = w.zone; note(`Out in zone ${zone}.`); }
  if (goal && (now - goalAt > 45_000)) { if (goal.kind !== 'part') skip.add(goal.key); goal = null; gateRest = now + 8000; }
  if (goal) {
    const left = Math.hypot(goal.x - w.x, goal.y - w.y);
    if (w.canAttack && (goal.kind === 'monster' || goal.kind === 'boss') && Math.random() < 0.7) { botAttack(); goal = null; nextAt = now + 1400; return; }
    // the gate and its parts are places to come back to: they are never crossed off
    if (left < 10) { if (goal.kind === 'part') gateRest = now + 6000; else skip.add(goal.key); goal = null; return; }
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
  // the way north comes first: what opens the gate, then the guardian behind it
  const gate = now > gateRest ? w.door : undefined, boss = spots.find(s => s.kind === 'boss');
  const pick = gate && Math.random() < 0.8 ? gate : w.open && boss && w.hp > 0.7 && save.level >= w.bossLevel - 2 ? boss : pickSpot(spots, w.hp, save.level >= w.bossLevel);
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
  if (on !== screen) { screen = on; sameSince = now; mem.stay = 0; goal = null; if (on === 'farmScreen') { farmTries = {}; farmSaid = ''; casts = 0; cleared = 0; } diary.screens[on] = (diary.screens[on] || 0) + 1; }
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
  if (on === 'farmScreen' && reelIn(now)) return;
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
  if (on === 'farmScreen') {
    if (now - sameSince < 150_000 && farmWork(now)) return;
    endErrand();
    if (farmPress('#farmScreen [onclick^="closeFarm"]')) { nextAt = now + 1200; return; }
  }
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
