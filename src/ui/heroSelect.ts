import { drawMenuHero } from '../graphics/heroSprites';
/**
 * HERO SELECT (PATCH 95): the roster of up to 4 heroes, shown before playing. Tap a slot = show that hero,
 * PLAY starts it, an empty slot = NEW HERO, 🗑 = delete (asks once more). Roster data: state/roster.ts.
 */
import { homeArt, homeScene } from '../graphics/arenaArt';
import { drawUnitIcon } from '../graphics/blockArt';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { myGear } from '../graphics/gearLook';
import { ITEMS, itemRarity, ZONE_NAMES } from '../data/itemsAndStages';
import { activeForm, PATH_INFO } from '../data/highClass';
import { ZONE_COUNT } from '../data/realms';
import { getUnitById } from '../data/units';
import { isZoneCleared } from '../explore/exploreScene';
import { SFX, ensureAudio } from '../audio/sfx';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { currentAccount, notifyRosterChanged } from '../online/account';
import { deleteMyOnlineAvatar } from '../online/pvpService';
import { DEFAULT_SAVE, dev, getPlayerStats, save, setSave, uiFlags, type SaveState } from '../state/saveStore';
import { beginNewInSlot, deleteSlot, getRoster, HEROES_KEY, MAX_HEROES, playSlot, rosterCount, type SlotHero } from '../state/roster';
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

/** What a card needs to know about a hero. Parked heroes are only a save as text, so it is put on for a moment. */
function readHero(h: SlotHero) {
  const real = save;
  try {
    setSave({ ...JSON.parse(JSON.stringify(DEFAULT_SAVE)), ...JSON.parse(h.data) } as SaveState);
    let zone = 1;
    while (zone < ZONE_COUNT && isZoneCleared(zone)) zone++;
    const form = activeForm(save);
    return {
      stats: getPlayerStats(), gear: myGear(), equipped: { ...save.equipped }, deck: [...save.deck], evolved: save.evolved || [], plus: { ...save.gearPlus },
      where: isZoneCleared(ZONE_COUNT) ? `All ${ZONE_COUNT} guardians beaten` : `Zone ${zone} · ${ZONE_NAMES[zone]}`,
      title: form ? PATH_INFO[form].name : classOf(h.classId).en
    };
  } catch (e) { console.warn(e); return null; } finally { setSave(real); }
}

/** The class's own home behind the hero, so they stand on a floor instead of floating in the sky. */
function paintHome(classId: string | null): void {
  const cv = document.getElementById('hsHome') as HTMLCanvasElement | null;
  if (!cv) return;
  cv.dataset.home = classId || '';
  cv.classList.toggle('on', !!classId);
  if (!classId) return;
  const img = homeArt(classId), i = homeScene(classId);
  const paint = () => {
    if (cv.dataset.home !== classId || !cv.clientHeight) return;
    const h = img.naturalHeight - 6, w = Math.min(412, Math.round(h * cv.clientWidth / cv.clientHeight));
    cv.width = w; cv.height = h;
    cv.getContext('2d')!.drawImage(img, i % 3 * 418 + 3 + Math.floor((412 - w) / 2), 3, w, h, 0, 0, w, h);
  };
  if (img.complete && img.naturalWidth) paint(); else img.addEventListener('load', paint, { once: true });
}

/** What the hero wears (left) and who fights beside them (right). */
function showKit(k: ReturnType<typeof readHero> | null): void {
  const gear = document.getElementById('hsGear'), team = document.getElementById('hsTeam');
  if (!gear || !team) return;
  const worn = k ? [k.equipped.head, k.equipped.weapon, k.equipped.outfit].filter(id => ITEMS[id]) : [];
  gear.innerHTML = worn.length ? '<i>GEAR</i>' + worn.map((id, i) => `<span class="sel-tile" data-rar="${itemRarity(id)}" title="${esc(ITEMS[id].name)}"><canvas id="hsGear_${i}" class="px" width="16" height="16"></canvas>${k!.plus[id] ? `<b>+${k!.plus[id]}</b>` : ''}</span>`).join('') : '';
  worn.forEach((id, i) => drawItemIcon16(document.getElementById(`hsGear_${i}`) as HTMLCanvasElement | null, id));
  team.innerHTML = k ? '<i>TEAM</i>' + k.deck.map((id, i) => `<span class="sel-tile unit" title="${esc(getUnitById(id)?.name || '')}"><canvas id="hsUnit_${i}" class="px" width="32" height="32"></canvas></span>`).join('') : '';
  k?.deck.forEach((id, i) => drawUnitIcon(document.getElementById(`hsUnit_${i}`) as HTMLCanvasElement | null, id, k.evolved.includes(id)));
}

export function renderHeroSelect(): void {
  const grid = document.getElementById('hsGrid');
  const plate = document.getElementById('hsPlate');
  const actions = document.getElementById('hsActions');
  if (!grid || !plate || !actions) return;
  const r = getRoster();
  if (picked < 0 || picked >= MAX_HEROES) picked = r.slots[r.active] ? r.active : Math.max(0, r.slots.findIndex(Boolean));
  const hero = r.slots[picked];

  const infos = r.slots.map(h => h && readHero(h));

  grid.innerHTML = r.slots.concat(Array(MAX_HEROES).fill(null)).slice(0, MAX_HEROES).map((h, i) => {
    const on = i === picked ? 'on' : '';
    return h
      ? `<button class="pick-slot ${on}" onclick="heroSelectAct('pick',${i})" aria-label="${esc(h.name || 'Hero')}"><em>${h.level}</em><canvas id="hsMini_${i}" class="px sp-24-2x" width="24" height="24"></canvas><b>${esc(h.name || 'Hero')}</b></button>`
      : `<button class="pick-slot empty ${on}" onclick="heroSelectAct('pick',${i})" aria-label="Empty slot"><span>+</span><b>NEW</b></button>`;
  }).join('');
  r.slots.forEach((h, i) => {
    if (h) drawMenuHero(document.getElementById(`hsMini_${i}`) as HTMLCanvasElement | null, { classId: classOf(h.classId).id, raceId: classOf(h.classId).raceId, gear: infos[i]?.gear });
  });

  showHero(hero ? classOf(hero.classId).id : null);
  const info = hero ? infos[picked] : null;
  paintHome(hero ? classOf(hero.classId).id : null);
  showKit(info);
  if (hero && confirmDel === picked) {
    plate.innerHTML = `<div class="hs-big">Delete ${esc(hero.name)}?</div>
      <div class="hs-line warn">LV.${hero.level} ${esc(classOf(hero.classId).en)} leaves. A copy stays in BACKUPS for a while.</div>`;
    actions.innerHTML = `<button class="px-btn btn-berry" onclick="heroSelectAct('del',${picked})">DELETE</button>
      <button class="px-btn" onclick="heroSelectAct('keep',${picked})">KEEP</button>`;
  } else if (hero) {
    const st = info?.stats;
    plate.innerHTML = `<div class="sel-who"><div class="hs-big">${esc(hero.name || 'Hero')}</div>
        <div class="hs-line"><em>LV.${hero.level}</em> ${esc(info?.title || classOf(hero.classId).en)}</div>
        <div class="hs-line dim">${info?.where || ''}</div></div>
      ${st ? `<div class="sel-stats"><span>❤ ${st.maxHp}</span><span>⚔ ${st.atk}</span><span>🛡 ${st.def}</span><span>✨ ${st.mag}</span></div>` : ''}`;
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
    acc.innerHTML = `<span>${u ? `👤 ${esc(u.name)} · Google save` : '👤 Guest · this device only'}</span><button class="px-btn">BACKUPS</button>${hero && confirmDel !== picked ? `<button class="px-btn" onclick="heroSelectAct('ask',${picked})">DELETE</button>` : ''}`;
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
