import { drawMenuHero } from '../graphics/heroSprites';
/**
 * HERO SELECT (PATCH 95): the roster of up to 4 heroes, shown before playing. Tap a slot = show that hero,
 * PLAY starts it, an empty slot = NEW HERO, 🗑 = delete (asks once more). Roster data: state/roster.ts.
 */
import { homeArt } from '../graphics/arenaArt';
import { SFX, ensureAudio } from '../audio/sfx';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { currentAccount, notifyRosterChanged } from '../online/account';
import { deleteMyOnlineAvatar } from '../online/pvpService';
import { dev, save, uiFlags } from '../state/saveStore';
import { beginNewInSlot, deleteSlot, getRoster, HEROES_KEY, MAX_HEROES, playSlot, rosterCount } from '../state/roster';
import { backupHero, dailyBackups } from '../state/heroBackup';
import { openBackups } from './backupModal';
import { livePortrait } from '../graphics/layerRig';
import { showScreen, showToast } from './screenManager';
import { skipGuidedTutorial } from './guidedTutorial';
import { continueGame, startNewGameFlow } from './titleScreen';

let confirmDel = -1;
let picked = -1; // -1 = the last played hero

const esc = (t: string): string => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const CLASS_ORDER_IDS = Object.keys(CLASSES);
const classOf = (id: string) => (CLASSES as Record<string, (typeof CLASSES)[ClassId]>)[id] || CLASSES.striker;

/** The big hero. One <img> per class is kept; the shown one comes to life (layerRig livePortrait). */
function showHero(classId: string | null): void {
  const stage = document.getElementById('hsStage');
  if (!stage) return;
  if (classId && !stage.querySelector(`[data-hero="${classId}"]`)) {
    const box = document.createElement('div');
    box.className = 'hs-hero';
    box.dataset.hero = classId;
    const img = document.createElement('img');
    img.alt = classOf(classId).en;
    img.draggable = false;
    img.src = `${import.meta.env.BASE_URL}assets/portraits/${classId}.png`;
    box.append(img);
    stage.append(box);
  }
  stage.querySelectorAll<HTMLElement>('.hs-hero').forEach(b => b.classList.toggle('on', b.dataset.hero === classId));
  livePortrait(classId ? stage.querySelector<HTMLImageElement>(`[data-hero="${classId}"] img`) : null, classId ?? '', { wait: 440 });
}

function ago(ts?: number): string {
  if (!ts) return '';
  const h = (Date.now() - ts) / 3600000;
  return h < 1 ? 'Played just now' : h < 24 ? `Played ${Math.floor(h)}h ago` : `Played ${Math.floor(h / 24)}d ago`;
}

export function renderHeroSelect(): void {
  const grid = document.getElementById('hsGrid');
  const plate = document.getElementById('hsPlate');
  const actions = document.getElementById('hsActions');
  if (!grid || !plate || !actions) return;
  const r = getRoster();
  if (picked < 0 || picked >= MAX_HEROES) picked = r.slots[r.active] ? r.active : Math.max(0, r.slots.findIndex(Boolean));
  const hero = r.slots[picked];

  grid.innerHTML = r.slots.concat(Array(MAX_HEROES).fill(null)).slice(0, MAX_HEROES).map((h, i) => {
    const on = i === picked ? 'on' : '';
    return h
      ? `<button class="pick-slot ${on}" onclick="heroSelectAct('pick',${i})" aria-label="${esc(h.name || 'Hero')}"><canvas id="hsMini_${i}" class="px sp-24-2x" width="24" height="24"></canvas><b>${esc(h.name || 'Hero')}</b></button>`
      : `<button class="pick-slot empty ${on}" onclick="heroSelectAct('pick',${i})" aria-label="Empty slot"><span>+</span><b>NEW</b></button>`;
  }).join('');
  r.slots.forEach((h, i) => {
    if (h) drawMenuHero(document.getElementById(`hsMini_${i}`) as HTMLCanvasElement | null, { classId: classOf(h.classId).id, raceId: classOf(h.classId).raceId });
  });

  showHero(hero ? classOf(hero.classId).id : null);
  document.getElementById('heroSelectScreen')?.classList.toggle('no-hero', !hero);
  if (hero && confirmDel === picked) {
    plate.innerHTML = `<div class="hs-big">Delete ${esc(hero.name)}?</div>
      <div class="hs-line warn">LV.${hero.level} ${esc(classOf(hero.classId).en)} leaves. A copy stays in BACKUPS for a while.</div>`;
    actions.innerHTML = `<button class="px-btn btn-berry" onclick="heroSelectAct('del',${picked})">DELETE</button>
      <button class="px-btn" onclick="heroSelectAct('keep',${picked})">KEEP</button>`;
  } else if (hero) {
    plate.innerHTML = `<div class="hs-big">${esc(hero.name || 'Hero')}</div>
      <div class="hs-line"><em>LV.${hero.level}</em> ${esc(classOf(hero.classId).en)}</div>
      <div class="hs-line dim">${ago(hero.savedAt)}</div>
      <button class="hs-del" title="Delete hero" aria-label="Delete hero" onclick="heroSelectAct('ask',${picked})">🗑</button>`;
    actions.innerHTML = `<button class="px-btn btn-sage hs-play" onclick="heroSelectAct('play',${picked})">PLAY</button>`;
  } else {
    plate.innerHTML = `<div class="hs-big">A place by the fire</div>
      <div class="hs-line">This spot is still empty.</div>`;
    actions.innerHTML = `<button class="px-btn btn-gold hs-play" onclick="heroSelectAct('new',${picked})">+ NEW HERO</button>`;
  }
  const cnt = document.getElementById('hsCount');
  if (cnt) cnt.textContent = `${r.slots.filter(Boolean).length}/${MAX_HEROES}`;
  const acc = document.getElementById('hsAccount');
  if (acc) {
    const u = currentAccount();
    acc.innerHTML = `<span>${u ? `👤 ${esc(u.name)}: saved to your Google account` : '👤 Guest: heroes are saved on this device only'}</span><button class="px-btn">BACKUPS</button>`;
    acc.querySelector('button')!.onclick = openBackups;
  }
  hydrateAllIcons();
}

/** Boot preload: the hidden classes are only fetched when the player owns one. */
export const rosterPortraits = (): string[] => getRoster().slots
  .filter(h => h?.classId === 'archer' || h?.classId === 'scythe')
  .map(h => `${import.meta.env.BASE_URL}assets/portraits/${h!.classId}.png`);

export function openHeroSelect(): void {
  if (dev.sandbox) { // a made-up hero is on the screen: load the real ones first (PATCH 315)
    try { sessionStorage.setItem(HEROES_KEY, '1'); } catch { /* title screen instead */ }
    location.reload();
    return;
  }
  // Class select is the next stop: fetch its backdrops while the player looks at the heroes
  CLASS_ORDER_IDS.forEach(id => void homeArt(id));
  ensureAudio();
  SFX.click();
  confirmDel = -1;
  picked = -1;
  dailyBackups();
  showScreen('heroSelectScreen');
  renderHeroSelect();
}

export function heroSelectBack(): void {
  SFX.click();
  confirmDel = -1;
  showScreen('titleScreen');
}

export function heroSelectAct(what: string, i: number): void {
  SFX.click();
  if (what === 'play') {
    confirmDel = -1;
    if (playSlot(i) === 'continue') continueGame();
    return;
  }
  if (what === 'new') {
    confirmDel = -1;
    if (!beginNewInSlot(i)) return;
    uiFlags.isRecustomize = false;
    startNewGameFlow(rosterCount() > 0); // later heroes skip the prologue
    return;
  }
  if (what === 'pick') { confirmDel = -1; picked = i; }
  else if (what === 'ask') confirmDel = i;
  else if (what === 'keep') confirmDel = -1;
  else if (what === 'del') {
    confirmDel = -1;
    const name = getRoster().slots[i]?.name || 'Hero';
    backupHero(getRoster().slots[i], 'delete');
    const pid = deleteSlot(i);
    picked = -1;
    if (pid) void deleteMyOnlineAvatar(pid);
    notifyRosterChanged();
    showToast(`🗑 ${name} was deleted. BACKUPS can bring them back.`);
  }
  renderHeroSelect();
}

/** Class select BACK while creating a new hero: the slot stays empty. */
export function classSelectBackToHeroes(): void {
  SFX.click();
  if (document.getElementById('guidedTutModal')?.classList.contains('open')) skipGuidedTutorial();
  showScreen('heroSelectScreen');
  renderHeroSelect();
}
