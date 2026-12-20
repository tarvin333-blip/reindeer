import { homeBackground } from '../graphics/arenaArt';
/**
 * HERO SELECT (PATCH 95): the roster of up to 4 heroes, shown before playing. Tap a hero = play it,
 * empty slot = create a new hero there, 🗑 = delete (asks once more on the card). Roster data: state/roster.ts.
 */
import { SFX, ensureAudio } from '../audio/sfx';
import { CLASSES } from '../data/racesAndClasses';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { currentAccount, notifyRosterChanged } from '../online/account';
import { deleteMyOnlineAvatar } from '../online/pvpService';
import { save, uiFlags } from '../state/saveStore';
import { beginNewInSlot, deleteSlot, getRoster, MAX_HEROES, playSlot, rosterCount } from '../state/roster';
import { showScreen, showToast } from './screenManager';
import { skipGuidedTutorial } from './guidedTutorial';
import { continueGame, startNewGameFlow } from './titleScreen';

let confirmDel = -1;

const esc = (t: string): string => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function renderHeroSelect(): void {
  const grid = document.getElementById('hsGrid');
  if (!grid) return;
  const r = getRoster();
  const base = import.meta.env.BASE_URL;
  const cards: string[] = [];
  for (let i = 0; i < MAX_HEROES; i++) {
    const h = r.slots[i];
    if (!h) {
      cards.push(`<button class="hs-card hs-empty" onclick="heroSelectAct('new',${i})"><span class="hs-plus">+</span><span>NEW HERO</span></button>`);
      continue;
    }
    const cls = (CLASSES as Record<string, { en: string }>)[h.classId];
    if (confirmDel === i) {
      cards.push(`<div class="hs-card hs-confirm"><div class="hs-q">Delete <b>${esc(h.name)}</b>?</div>
        <div class="hs-warn">LV.${h.level} ${esc(cls?.en || h.classId)} and all progress are gone for good.</div>
        <button class="px-btn btn-berry" onclick="heroSelectAct('del',${i})">DELETE</button>
        <button class="px-btn" onclick="heroSelectAct('keep',${i})">KEEP</button></div>`);
      continue;
    }
    cards.push(`<div class="hs-card ${i === r.active && save.hasSave ? 'hs-last' : ''}" onclick="heroSelectAct('play',${i})">
      <div class="hs-art" style="background:${homeBackground(h.classId)}"><img src="${base}assets/portraits/${esc(h.classId)}.png" alt="" draggable="false"></div>
      <div class="hs-name">${esc(h.name || 'Hero')}</div>
      <div class="hs-sub">LV.${h.level} ${esc(cls?.en || h.classId)}</div>
      ${i === r.active && save.hasSave ? '<div class="hs-tag">LAST PLAYED</div>' : ''}
      <button class="hs-del" title="Delete hero" onclick="event.stopPropagation(); heroSelectAct('ask',${i})">🗑</button>
    </div>`);
  }
  grid.innerHTML = cards.join('');
  const cnt = document.getElementById('hsCount');
  if (cnt) cnt.textContent = `${r.slots.filter(Boolean).length}/${MAX_HEROES}`;
  const acc = document.getElementById('hsAccount');
  if (acc) {
    const u = currentAccount();
    acc.innerHTML = u
      ? `👤 ${esc(u.name)}: your heroes are saved to your Google account.`
      : `👤 Guest: heroes are saved on this device only. Sign in (⚙️ Settings) to keep them on your Google account.`;
  }
  hydrateAllIcons();
}

export function openHeroSelect(): void {
  ensureAudio();
  SFX.click();
  confirmDel = -1;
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
  if (what === 'ask') confirmDel = i;
  else if (what === 'keep') confirmDel = -1;
  else if (what === 'del') {
    confirmDel = -1;
    const name = getRoster().slots[i]?.name || 'Hero';
    const pid = deleteSlot(i);
    if (pid) void deleteMyOnlineAvatar(pid);
    notifyRosterChanged();
    showToast(`🗑 ${name} was deleted.`);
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
