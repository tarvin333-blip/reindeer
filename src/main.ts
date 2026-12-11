import './styles/theme.css';

import { SFX, startPrelude } from './audio/sfx';
import {
  initBattleInputs,
  loseRestart,
  pickPerk,
  retreatToLobby,
  startBattle,
  tickBattle,
  winGoLobby,
  winNext
} from './battle/battleController';
import { triggerAttackEarly, useClassSkill } from './battle/combat';
import { drawHero24 } from './graphics/heroRenderer';
import { drawLodgeHeader, drawStageBg, renderCinematicTitle } from './graphics/panoramaIntro';
import { updateAndDrawSplatter } from './graphics/splatterFx';
import { loadSave, uiFlags } from './state/saveStore';
import {
  ccGoBack,
  confirmClassAndEnterLobby,
  goClassSelect,
  openRecustomize,
  pickCcClass,
  pickCcHair,
  pickCcHairStyle,
  pickCcRace,
  pickCcTrim,
  renderCharCreate,
  renderClassSelect
} from './ui/charCreateScreen';
import {
  applyDeckPreset,
  craftItem,
  equipItem,
  initLobbyDragAndDrop,
  onInvPointerDown,
  renderLobby,
  selectInv,
  setAbPreview,
  setDeckTier,
  setInvFilter,
  switchLobbyTab
} from './ui/lobbyScreen';
import { registerScreenRenderer, showScreen, toggleMute } from './ui/screenManager';
import {
  completeIntro,
  continueGame,
  handleTitleTap,
  renderTitleScreen,
  replayIntro,
  skipIntro,
  startNewGameFlow
} from './ui/titleScreen';

// Bind UI action handlers on window for HTML template event attributes
Object.assign(window, {
  SFX,
  showScreen,
  toggleMute,
  handleTitleTap,
  skipIntro,
  replayIntro,
  continueGame,
  startNewGameFlow,
  openRecustomize,
  ccGoBack,
  goClassSelect,
  pickCcHair,
  pickCcHairStyle,
  pickCcTrim,
  pickCcRace,
  pickCcClass,
  confirmClassAndEnterLobby,
  switchLobbyTab,
  setAbPreview,
  setInvFilter,
  selectInv,
  equipItem,
  onInvPointerDown,
  craftItem,
  applyDeckPreset,
  setDeckTier,
  startBattle,
  triggerAttackEarly,
  useClassSkill,
  retreatToLobby,
  pickPerk,
  winGoLobby,
  winNext,
  loseRestart
});

registerScreenRenderer('titleScreen', renderTitleScreen);
registerScreenRenderer('charCreateScreen', renderCharCreate);
registerScreenRenderer('classSelectScreen', renderClassSelect);
registerScreenRenderer('lobbyScreen', renderLobby);

let lastT = 0;

function loop(ts: number): void {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
  lastT = ts;
  const tSec = ts / 1000;
  const bob = Math.floor(tSec * 2.4) % 2 === 1;

  if (document.getElementById('titleScreen')?.classList.contains('active')) {
    renderCinematicTitle(dt, tSec, completeIntro);
  }
  if (document.getElementById('classSelectScreen')?.classList.contains('active')) {
    drawLodgeHeader(tSec);
  }
  if (
    document.getElementById('lobbyScreen')?.classList.contains('active') &&
    document.getElementById('paneHero')?.classList.contains('active')
  ) {
    drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, {
      abStage: uiFlags.lobbyAbPreview,
      bob
    });
  }

  tickBattle(dt);
  updateAndDrawSplatter(dt);
  requestAnimationFrame(loop);
}

function bootstrap(): void {
  loadSave();
  drawStageBg();
  initLobbyDragAndDrop();
  initBattleInputs();
  showScreen('titleScreen');
  startPrelude();
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
