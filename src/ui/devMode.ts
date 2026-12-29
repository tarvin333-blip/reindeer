/**
 * DEV MODE (PATCH 213, user request): only the owner's verified Google account sees it (Settings > DEV MODE, and the
 * DEV button in the Wilds). INVINCIBLE, UNLOCK EVERYTHING in a sandbox that is never saved, and a MOVE VIEWER:
 * a training fight where every strike, skill, special and ULT of any class, and every move, armour break and cut-in of
 * the zone bosses 1-10 (PATCH 225), plays at the press of a button. ZONE TEST (PATCH 253) walks into any zone with a hero
 * of the strength players usually have when they get there (data/typicalHero.ts).
 */
import { HIGH_ULT } from '../data/highClass';
import { highUlt, resetHighClass } from '../battle/highClass';
import { SFX } from '../audio/sfx';
import { fireAutoSkill, fireSetSkill, fireSpecial, runBossAction, runPlayerAction, showArmorBreak, useClassSkill } from '../battle/combat';
import { setAutoPlay } from '../battle/autoPlay';
import { botDiary, botHome, cycleBotHome, botAim, cycleBotAim, botOn, botSlow, reportText, canUndo, endBot, setBotSpeed, startBot, stopBot, undoBot } from './devBot';
import { startEncounterBattle } from '../battle/battleController';
import { battle, getActiveStageObj, notifyHudUpdate, phys } from '../battle/physics';
import { SPECIALS } from '../data/classSpecials';
import { GEAR_SETS } from '../data/gearSets';
import { makeEncounterStage } from '../data/exploreData';
import { ZONE_COUNT } from '../data/realms';
import { AIM_NAME } from '../data/botGoal';
import { ITEMS, STAGES } from '../data/itemsAndStages';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { SKILLS } from '../data/skills';
import { typicalHero } from '../data/typicalHero';
import { MAX_UNIT_LV, UNITS } from '../data/units';
import { BIOMES } from '../data/exploreData';
import { startExploration } from '../explore/exploreScene';
import { leaveWorld } from '../online/world';
import { boards } from '../graphics/boardSkins';
import { drawChibi } from '../graphics/chibiBoss';
import { formPath, type FormId } from '../graphics/gearLook';
import { preloadSprite } from '../graphics/assetLoader';
import { drawMenuHero } from '../graphics/heroSprites';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { verifyWildsTester } from '../online/account';
import { DOLLS } from '../data/dolls';
import { dev, isAdultMode, save } from '../state/saveStore';
import { showScreen, showToast } from './screenManager';

const IDS: ClassId[] = ['frost', 'striker', 'vanguard', 'cleric', 'archer', 'scythe'];
/** the bosses of zones 1-10 */
const BOSSES = Array.from({ length: ZONE_COUNT }, (_, i) => STAGES.find(s => s.isBoss && s.artId === i + 1)!);
let owner = false, lv = 3, snap = '', wasSandbox = false, wasGod = false, keep = 0;
/** Settings shows its DEV tile only when this is true. */
export const isOwner = (): boolean => owner;
export async function checkOwner(): Promise<boolean> { return owner = await verifyWildsTester(); }

const modal = (): HTMLElement => {
  let m = document.getElementById('devModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'devModal';
    m.className = 'modal-bg';
    m.style.zIndex = '62';
    m.onclick = e => { if (e.target === m) m!.classList.remove('open'); };
    document.getElementById('app')!.append(m);
  }
  return m;
};
const close = (): void => modal().classList.remove('open');
const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export async function openDev(): Promise<void> {
  SFX.click();
  if (!await checkOwner()) { showToast('DEV mode needs the owner account. Check your sign-in and connection.'); return; }
  draw();
  modal().classList.add('open');
}
export function showForTest(): void { if (import.meta.env.DEV) { draw(); modal().classList.add('open'); } }
/** PATCH 335 (user: too crowded to find anything): three tabs, one screen each, one line of help. */
type Tab = 'cheat' | 'test' | 'bot';
type Test = 'hero' | 'boss' | 'zone';
let tab: Tab = 'cheat', test: Test = 'hero';
const sw = (a: string, on: boolean, name: string, help: string, off = false): string =>
  `<div class="set-row"><span>${name}<small>${help}</small></span><button class="set-sw ${on ? 'on' : ''}" data-a="${a}" aria-pressed="${on}" ${off ? 'disabled' : ''}><i></i><span>${on ? 'ON' : 'OFF'}</span></button></div>`;
const pick = (attr: string, value: string, label: string, on: boolean, off = false): string =>
  `<button class="set-tile ${on ? 'on' : ''}" data-${attr}="${value}" ${off ? 'disabled' : ''}><b>${label}</b></button>`;
const card = (attr: string, value: string | number, label: string, off: boolean): string =>
  `<button class="set-tile" data-${attr}="${value}" ${off ? 'disabled' : ''}><canvas width="48" height="48" class="px"></canvas><b>${label}</b></button>`;

function cheatTab(): string {
  const frost = save.classId === 'frost', form = dev.form ?? '';
  return sw('god', dev.god, '🛡 Invincible', 'HP never drops.')
    + sw('all', dev.sandbox, '🔓 Unlock everything', dev.sandbox ? 'Nothing is saved. OFF = your real hero.' : 'A test copy. Your save is not touched.')
    + sw('auto', !!dev.auto, '🤖 Auto play', 'Plays the board in fights.', botOn())
    + `<div class="set-group">ICE MAGE FORM</div><div class="dev-row">${pick('form', '', 'NORMAL', !form, !frost)}${pick('form', 'witch', 'WITCH', form === 'witch', !frost)}${pick('form', 'sage', 'SAGE', form === 'sage', !frost)}</div>`
    + (form && frost ? `<div class="dev-row">${pick('ult', 'new', HIGH_ULT[dev.form!].name.toUpperCase(), !dev.oldUlt)}${pick('ult', 'old', 'FROZEN TIME', !!dev.oldUlt)}</div>` : '')
    + (frost ? '' : '<p class="dev-note">Switch to an Ice Mage to use the forms.</p>');
}
function testTab(busy: boolean): string {
  const help = busy ? 'Finish this fight first.' : test === 'hero' ? 'Try every move of a class. Nothing is saved.'
    : test === 'boss' ? 'Try every move of a boss. Nothing is saved.' : `Walk a zone as ${CLASSES[save.classId].en} at the usual level. Nothing is saved.`;
  const list = test === 'hero' ? IDS.map(id => card('c', id, CLASSES[id].en, !!busy))
    : BOSSES.map((b, i) => card(test === 'boss' ? 'b' : 'z', test === 'boss' ? i : i + 1, test === 'boss' ? b.boss : `${i + 1}. ${BIOMES[i + 1].name}`, !!busy));
  return `<div class="dev-row">${pick('test', 'hero', 'MOVES', test === 'hero')}${pick('test', 'boss', 'BOSSES', test === 'boss')}${pick('test', 'zone', 'ZONES', test === 'zone')}</div>
    <p class="dev-note">${help}</p><div class="dev-classes">${list.join('')}</div>`;
}
function botTab(busy: boolean): string {
  const d = botDiary();
  const run = botOn() ? '<div class="dev-row"><button class="set-tile" data-bot="stop"><b>⏹ STOP BOT</b></button></div>'
    : `<div class="dev-row">${pick('bot', 'copy', 'TEST ON A COPY', false, busy)}${pick('bot', 'mine', 'PLAY MY HERO', false, busy || dev.sandbox)}</div>
      <p class="dev-note">A copy saves nothing. MY HERO saves everything, also lost XP and spent coins.</p>
      ${canUndo() ? `<div class="dev-row">${pick('bot', 'undo', 'UNDO BOT RUN', false, busy)}</div>` : ''}`;
  return run + `<div class="set-group">HOW IT PLAYS</div>
    <div class="dev-row">${pick('bot', 'aim', 'GOAL<br>' + AIM_NAME[botAim()], false)}${pick('bot', 'home', 'GO HOME<br>' + (botHome() ? `HP ${Math.round(botHome() * 100)}%` : 'NEVER'), false)}${pick('bot', 'speed', 'SPEED<br>' + (botSlow() ? 'SLOW' : 'FAST'), false)}</div>
    ${d.lines.length ? `<p class="dev-note">fights ${d.fights} • deaths ${d.deaths} • stuck ${d.stuck}<br>${d.lines.slice(-3).map(esc).join('<br>')}</p>
    <div class="dev-row">${pick('bot', 'report', '📋 COPY REPORT', false)}</div>` : ''}`;
}
function draw(): void {
  const m = modal(), busy = !!document.getElementById('battleScreen')?.classList.contains('active');
  m.innerHTML = `<div class="px-panel modal-box dev-box">
    <div class="set-head">${([['cheat', 'CHEATS'], ['test', 'TRY'], ['bot', 'BOT']] as const).map(([k, n]) => `<button class="set-tab ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}<button class="px-btn set-x" data-a="x" aria-label="Close">✕</button></div>
    <div class="settings-body">${tab === 'cheat' ? cheatTab() : tab === 'test' ? testTab(busy) : botTab(busy)}</div></div>`;
  const on = (sel: string, fn: (b: HTMLButtonElement) => void): void =>
    m.querySelectorAll<HTMLButtonElement>(sel).forEach(b => { b.onclick = () => { SFX.click(); fn(b); }; });
  on('[data-tab]', b => { tab = b.dataset.tab as Tab; draw(); });
  on('[data-test]', b => { test = b.dataset.test as Test; draw(); });
  on('[data-a="x"]', close);
  on('[data-a="god"]', () => { dev.god = !dev.god; draw(); badge(); });
  on('[data-a="auto"]', () => { setAutoPlay(!dev.auto); draw(); badge(); });
  on('button[data-form]', b => { setForm((b.dataset.form || undefined) as FormId | undefined); void loadSprite(dev.form).then(draw); });
  on('[data-ult]', b => { dev.oldUlt = b.dataset.ult === 'old'; draw(); });
  m.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => drawMenuHero(b.querySelector('canvas'), { ...save, classId: b.dataset.c as ClassId, abStage: 0 }));
  m.querySelectorAll<HTMLButtonElement>('[data-b], [data-z]').forEach(b => {
    const i = b.dataset.b !== undefined ? Number(b.dataset.b) : Number(b.dataset.z) - 1;
    drawChibi(b.querySelector('canvas')!, BOSSES[i].type as Parameters<typeof drawChibi>[1], 0, false);
  });
  on('[data-c]', b => { close(); train(b.dataset.c as ClassId); });
  on('[data-b]', b => { close(); train(save.classId, Number(b.dataset.b)); });
  on('[data-z]', b => { close(); visitZone(Number(b.dataset.z)); });
  on('[data-bot]', b => {
    const what = b.dataset.bot!;
    if (what === 'speed') { setBotSpeed(!botSlow()); draw(); }
    else if (what === 'aim') { cycleBotAim(); draw(); }
    else if (what === 'home') { cycleBotHome(); draw(); }
    else if (what === 'stop') { close(); endBot(); badge(); }
    else if (what === 'undo') {
      if (b.dataset.sure) undoBot();
      else { b.dataset.sure = '1'; b.innerHTML = '<b>SURE? THE RUN IS LOST</b>'; }
    }
    else if (what === 'report') void navigator.clipboard?.writeText(reportText()).then(() => showToast('Report copied. Paste it to your AI.'), () => showToast('Could not copy.'));
    else { close(); startBot(what as 'mine' | 'copy'); badge(); }
  });
  on('[data-a="all"]', () => {
    if (dev.sandbox) { // the device still holds the real hero: load it again
      stopBot();
      try { sessionStorage.setItem('xmas_autoplay_v1', '1'); } catch { /* title screen instead */ }
      location.reload();
      return;
    }
    unlockAll();
    close();
    badge();
    showToast('Everything is unlocked. Nothing is saved until you turn it off.');
    if (document.getElementById('lobbyScreen')?.classList.contains('active')) showScreen('lobbyScreen');
  });
  hydrateAllIcons();
}

const FORM_KEY = 'reindeer_dev_form_v1';
function setForm(f?: FormId): void {
  dev.form = f;
  try { if (f) localStorage.setItem(FORM_KEY, f); else localStorage.removeItem(FORM_KEY); } catch { /* until the next reload */ }
}
async function loadSprite(f?: FormId): Promise<void> { if (f) await preloadSprite(formPath(f)); }
try { const f = localStorage.getItem(FORM_KEY); if (f === 'witch' || f === 'sage') dev.form = f; } catch { /* normal look */ }

function unlockAll(): void {
  dev.sandbox = true;
  leaveWorld();
  const zones = Object.fromEntries(Array.from({ length: ZONE_COUNT }, (_, i) => [i + 1, true]));
  Object.assign(save, {
    level: Math.max(60, save.level), coins: 999_999, gems: 999, bossCores: 99, towerBest: Math.max(28, save.towerBest || 0),
    clearedCampaign: true, endingSeen: true, hardUnlocked: true, hardCleared: { ...zones }, hellCleared: { ...zones },
    stars: Object.fromEntries(STAGES.filter(s => s.zone <= ZONE_COUNT).map(s => [s.id, 3])),
    facilities: { cabin: 10, forge: 10, tavern: 10, shop: 10, gate: 10 },
    unlockedUnits: UNITS.map(u => u.id), evolved: UNITS.map(u => u.id), unitLevels: Object.fromEntries(UNITS.map(u => [u.id, MAX_UNIT_LV])),
    dolls: DOLLS.map(d => d.id), inventory: Object.keys(ITEMS), ownedBoards: [...boards.map(b => b.id)], loot: { ...save.loot, enh_stone: 999, star_frag: 999 },
    ultLv: Object.fromEntries(IDS.map(id => [id, 4])), campQuestStep: 9, seenTutorial: true, seenCampTut: true, seenClassTut: true
  });
}

/** ZONE TEST: a fresh map of the zone, with a typical hero for it. The real hero stays on the device. */
export function visitZone(zone: number): void {
  dev.sandbox = true;
  leaveWorld();
  Object.assign(save, typicalHero(zone, save.classId));
  badge();
  startExploration(true, zone, 'normal', Math.floor(Math.random() * 1e9));
}

/** A strip that says which cheats are on, so it is never forgotten. */
export function badge(): void {
  document.getElementById('devBadge')?.remove();
  const t = [dev.sandbox && !dev.training ? 'SANDBOX: NOT SAVED' : '', dev.god ? 'INVINCIBLE' : '', botOn() ? 'FULL BOT' : dev.auto ? 'AUTO PLAY' : ''].filter(Boolean).join(' • ');
  if (!t) return;
  const b = document.createElement('button');
  b.id = 'devBadge';
  b.textContent = 'DEV ' + t;
  b.onclick = () => { void openDev(); };
  document.getElementById('app')!.append(b);
}

// ───────── move viewer ─────────
export function trainForTest(id: ClassId, boss = -1): void { if (import.meta.env.DEV) train(id, boss); }
function train(id: ClassId, boss = -1): void {
  if (!dev.training) { snap = JSON.stringify(save); wasSandbox = dev.sandbox; wasGod = dev.god; }
  dev.sandbox = dev.god = dev.training = true;
  badge();
  if (save.classId !== id) save.equipped = { ...CLASSES[id].starter }; // its own weapon in its hand
  save.classId = id;
  save.level = Math.max(30, save.level);
  save.activeBuffs = [];
  save.seenTutorial = true;
  setLevel();
  const s = boss < 0 ? { ...makeEncounterStage(1, false), boss: 'Training Dummy' } : BOSSES[boss];
  startEncounterBattle({ ...s, hp: 9_999_999 }, false, () => leave());
  window.clearInterval(keep);
  keep = window.setInterval(() => {
    const on = document.getElementById('battleScreen')?.classList.contains('active');
    document.getElementById('devMoves')?.classList.toggle('show', !!on);
    if (on && battle.active) battle.bossHp = battle.bossMaxHp;
  }, 300);
  bar(id, boss);
}
function setLevel(): void {
  save.skills = Object.fromEntries((SKILLS[save.classId] || []).map(k => [k.id, lv]));
  save.ultLv = { ...save.ultLv, [save.classId]: Math.min(4, lv) };
}
function leave(): void {
  window.clearInterval(keep);
  document.getElementById('devMoves')?.remove();
  const old = JSON.parse(snap);
  for (const k of Object.keys(save)) if (!(k in old)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, old);
  dev.training = false; dev.sandbox = wasSandbox; dev.god = wasGod; dev.glow = undefined;
  battle.active = false;
  badge();
  showScreen('lobbyScreen');
}
const ready = (): boolean => battle.active && battle.phase === 'PUZZLE' && !battle.swing;
function strike(crit: boolean, hits: number): void {
  if (!ready()) return;
  battle.turnDmg = Math.max(10, battle.playerAtk); battle.turnCombo = hits; battle.turnHeal = battle.turnShield = 0;
  battle.turnCritBonus = crit ? 999 : 0;
  const c = battle.playerCrit;
  if (!crit) battle.playerCrit = -999;
  void runPlayerAction().finally(() => { battle.playerCrit = c; });
}
/** ULT effects break real blocks: give them some. */
function fillBoard(): void {
  let src = phys.grid.flat().find(c => c && c.kind === 'unit') || null;
  if (!src) src = { id: 1, kind: 'unit', slotIdx: 0, power: 1, animY: 0, animVy: 0, impactT: 0, tiltDir: 1 } as unknown as typeof src;
  const top = [5, 6, 4, 5, 7, 5];
  let id = 900_000 + Math.floor(Math.random() * 90_000);
  for (let r = 0; r < phys.grid.length; r++) for (let c = 0; c < 6; c++) phys.grid[r][c] = r >= top[c] ? { ...src!, id: id++, slotIdx: Math.floor(Math.random() * 4) } as typeof src : null;
}
function bar(id: ClassId, boss: number): void {
  document.getElementById('devMoves')?.remove();
  const el = document.createElement('div');
  el.id = 'devMoves';
  const add = (row: HTMLElement, label: string, fn: () => void, cls = ''): HTMLButtonElement => {
    const b = document.createElement('button');
    b.className = 'px-btn ' + cls;
    b.textContent = label;
    b.onclick = fn;
    row.append(b);
    return b;
  };
  const top = document.createElement('div'), moves = document.createElement('div');
  const step = (d: number) => { if (battle.phase !== 'PUZZLE' || battle.bossActing) return; if (boss >= 0) train(id, (boss + d + BOSSES.length) % BOSSES.length); else train(IDS[(IDS.indexOf(id) + d + IDS.length) % IDS.length]); };
  add(top, '<', () => step(-1));
  const name = document.createElement('b');
  name.textContent = boss >= 0 ? BOSSES[boss].boss : CLASSES[id].en;
  top.append(name);
  add(top, '>', () => step(1));
  const l = boss >= 0 ? null : add(top, 'SKILL LV.' + lv, () => { lv = lv % 5 + 1; setLevel(); l!.textContent = 'SKILL LV.' + lv; });
  add(top, 'HIDE', () => el.classList.toggle('folded'));
  add(top, 'EXIT', leave, 'btn-berry');
  if (boss >= 0) {
    // every move of the boss; HEAVY plays the cut-in of the armour it wears right now
    BOSSES[boss].intents.forEach((m, i) => add(moves, m.label, () => {
      if (!ready() || battle.bossActing) return;
      battle.bossIntentIdx = i;
      void runBossAction();
    }, m.type === 'heavy' ? 'btn-berry' : 'btn-gold'));
    for (const n of [1, 2, 3]) add(moves, 'ARMOR BREAK ' + n, () => {
      if (!ready() || battle.bossActing) return;
      if (!isAdultMode()) showToast('Armor break cut-ins only play with 18+ mode ON.');
      battle.bossStage = n;
      notifyHudUpdate();
      void showArmorBreak('boss', n, getActiveStageObj());
    }, 'btn-sage');
    add(moves, 'FULL ARMOR', () => { battle.bossStage = 0; notifyHudUpdate(); });
    el.append(top, moves);
    document.getElementById('app')!.append(el);
    return;
  }
  // the skill of every complete gear set, on a page of its own (PATCH 252)
  const more = document.createElement('div'), sets = document.createElement('div');
  more.style.display = sets.style.display = 'none';
  for (const s of Object.values(GEAR_SETS)) add(sets, s.p3.name, () => { if (ready()) fireSetSkill(s); }, 'btn-gold');
  // the weapon's glow at every step, and the next hat (PATCH 261)
  const hats = Object.values(ITEMS).filter(i => i.slot === 'head').map(i => i.id), arms = Object.values(ITEMS).filter(i => i.slot === 'weapon' && (!i.classes || i.classes.includes(id))).map(i => i.id);
  const wear = (slot: 'head' | 'weapon', list: string[]): void => { save.equipped[slot] = list[(list.indexOf(save.equipped[slot]) + 1) % list.length]; showToast(ITEMS[save.equipped[slot]].name); };
  add(sets, 'NEXT HAT', () => wear('head', hats), 'btn-sage');
  add(sets, 'NEXT WEAPON', () => wear('weapon', arms), 'btn-sage');
  for (const p of [0, 3, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]) add(sets, 'GLOW +' + p, () => { dev.glow = p; });
  // one page at a time: the moves, then the rarely used buttons, then the gear sets
  const pages = [moves, more, sets], names = ['MORE', 'SETS', 'MOVES'];
  let at = 0;
  const page = add(top, names[0], () => {
    at = (at + 1) % pages.length;
    pages.forEach((p, i) => { p.style.display = i === at ? '' : 'none'; });
    page.textContent = names[at];
  });
  add(moves, 'STRIKE', () => strike(false, 1), 'btn-sage');
  add(more, 'COMBO x3', () => strike(false, 3), 'btn-sage');
  add(more, 'CRITICAL', () => strike(true, 1), 'btn-sage');
  for (const k of SKILLS[id].filter(k => k.kind === 'active')) add(moves, k.name, () => { if (battle.active && battle.phase !== 'CUTIN') void fireAutoSkill(k, lv); }, 'btn-gold');
  add(more, SPECIALS[id].name, () => { if (ready()) fireSpecial(1); }, 'btn-gold');
  if (id === 'frost') { // its high classes: step through them, and try both ULTs
    const forms = [undefined, 'witch', 'sage'] as const, label = () => dev.form ? (dev.form === 'witch' ? 'FROST WITCH' : 'AURORA SAGE') : 'NORMAL CLASS', ultName = () => 'ULT: ' + (highUlt()?.name ?? CLASSES[id].activeName);
    const f = add(more, label(), () => {
      if (!ready()) return;
      const next = forms[(forms.indexOf(dev.form) + 1) % 3];
      void loadSprite(next).then(() => { setForm(next); resetHighClass(); f.textContent = label(); u.textContent = ultName(); o.hidden = !next; notifyHudUpdate(); });
    }, 'btn-sage');
    const u = add(moves, ultName(), () => { if (!ready()) return; fillBoard(); battle.skillGauge = 100; void useClassSkill(); }, 'btn-berry');
    const o = add(more, 'OLD / NEW ULT', () => { dev.oldUlt = !dev.oldUlt; u.textContent = ultName(); notifyHudUpdate(); });
    o.hidden = !dev.form;
  } else add(moves, 'ULT: ' + CLASSES[id].activeName, () => { if (!ready()) return; fillBoard(); battle.skillGauge = 100; void useClassSkill(); }, 'btn-berry');
  add(more, 'GET HIT', () => { if (ready()) void runBossAction(); });
  add(more, 'ARMOR BREAK', () => { if (ready()) void showArmorBreak('player', 1, getActiveStageObj()); });
  add(more, 'CLEAR STATUS', () => { battle.bossFreezeTimer = battle.bossChillTimer = battle.playerShield = battle.playerHasteTimer = 0; battle.bossFrozen = false; notifyHudUpdate(); });
  el.append(top, moves, more, sets);
  document.getElementById('app')!.append(el);
}
