import { isDefaultHeroName, openRecustomize } from './charCreateScreen';
import { ensureAudio, isPreludePlaying, SFX, startPrelude } from '../audio/sfx';
import { HAIR_COLORS, TRIM_COLORS } from '../data/palette';
import { CLASSES } from '../data/racesAndClasses';
import { drawFFEmblem, introState } from '../graphics/panoramaIntro';
import { save, setCcDraft, uiFlags } from '../state/saveStore';
import { rosterCount } from '../state/roster';
import { startPrologueIntro } from './prologueScreen';
import { enterLobbyWithPreload, showScreen, showToast, updateSoundIcons } from './screenManager';

export function renderTitleScreen(): void {
  drawFFEmblem();
  updateSoundIcons();
  const btnC = document.getElementById('btnContinue');
  const subC = document.getElementById('continueSub');
  // PATCH 95: one PLAY button -> hero select (up to 4 heroes); the sub line shows the last hero
  if (btnC) {
    btnC.style.display = 'inline-flex';
    const n = rosterCount();
    if (subC) {
      subC.textContent = save.hasSave
        ? `${save.name} • LV.${save.level} ${(CLASSES[save.classId] || CLASSES.striker).en}${n > 1 ? ` (+${n - 1})` : ''}`
        : n ? `${n} hero${n > 1 ? 'es' : ''}` : 'Create your first hero';
    }
  }
}

export function completeIntro(): void {
  introState.done = true;
  introState.logoShown = true;
  introState.menuShown = true;
  document.getElementById('ffLogoWrap')?.classList.add('visible');
  document.getElementById('titleMenuPanel')?.classList.add('ready');
  const skipBtn = document.getElementById('introSkipBtn');
  if (skipBtn) skipBtn.style.display = 'none';
}

export function skipIntro(e?: Event): void {
  if (e) e.stopPropagation();
  ensureAudio();
  SFX.click();
  completeIntro();
}

export function handleTitleTap(_e?: Event): void {
  ensureAudio();
  if (!isPreludePlaying() && !save.muted) startPrelude();
  if (!introState.done) completeIntro();
}

export function replayIntro(): void {
  ensureAudio();
  SFX.click();
  introState.time = 0;
  introState.done = false;
  introState.logoShown = false;
  introState.menuShown = false;
  document.getElementById('ffLogoWrap')?.classList.remove('visible');
  document.getElementById('titleMenuPanel')?.classList.remove('ready');
  const skipBtn = document.getElementById('introSkipBtn');
  if (skipBtn) skipBtn.style.display = 'inline-flex';
  startPrelude();
}

export function continueGame(): void {
  ensureAudio();
  SFX.click();
  enterLobbyWithPreload(() => {
    // Old saves still called "Noel": players must pick their own (unique) hero name (PATCH 61)
    if (isDefaultHeroName(save.name)) {
      openRecustomize();
      showToast('✏️ Heroes need their own name now! Type a unique name, then SAVE.');
    }
  });
}

export function startNewGameFlow(skipPrologue = false): void {
  ensureAudio();
  SFX.click();
  uiFlags.isRecustomize = false;
  setCcDraft({
    name: '',
    raceId: 'reindeer_m',
    hairColor: HAIR_COLORS[0],
    hairStyle: 0,
    trimColor: TRIM_COLORS[0],
    classId: 'striker'
  });
  updateClassSelectBack();
  if (skipPrologue) { showScreen('classSelectScreen'); return; }
  startPrologueIntro(() => {
    showScreen('classSelectScreen');
  });
}

/** The class select BACK button only shows while creating a new hero (back to the hero list). */
export function updateClassSelectBack(): void {
  const b = document.getElementById('csBackBtn');
  if (b) b.style.display = uiFlags.isRecustomize ? 'none' : '';
}
