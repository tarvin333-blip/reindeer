import './styles/theme.css';

import { SFX, startPrelude } from './audio/sfx';
import {
  dismissBattleTutorial,
  initBattleInputs,
  loseRestart,
  nextBattleTutorialStep,
  openBattleTutorial,
  pickPerk,
  retreatToLobby,
  startBattle,
  tickBattle,
  winGoLobby,
  winNext
} from './battle/battleController';
import { triggerAttackEarly, useClassSkill } from './battle/combat';
import { rotateCurrentPiece } from './battle/physics';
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
  pickCcTrim,
  renderCharCreate,
  renderClassSelect,
  stepCcClass
} from './ui/charCreateScreen';
import { initCampInputs, tickAndRenderCamp } from './camp/campScene';
import {
  assignUnitToDeck,
  buyShopItem,
  challengeVisitorPvp,
  claimTavernQuest,
  closeBondModal,
  closeFacilityDrawer,
  closeVisitorModal,
  craftItem,
  eatTavernMeal,
  equipItem,
  giveBondGift,
  initCampDrawerBridge,
  initLobbyDragAndDrop,
  interactCampNpc,
  onInvPointerDown,
  openFacilityDrawer,
  openVisitorModal,
  renderLobby,
  restAtCabin,
  selectDeckSlot,
  selectInv,
  setAbPreview,
  setCabinSubTab,
  setCraftSubTab,
  setInvFilter,
  setTavernSubTab,
  toggleVisitorFriend,
  unlockOrUpgradeFacility,
  unlockUnit,
  upgradeUnit,
  walkToFacility
} from './ui/lobbyScreen';
import { advancePrologue, skipPrologue } from './ui/prologueScreen';
import {
  nextGuidedStep,
  skipGuidedTutorial,
  startGuidedTutorial
} from './ui/guidedTutorial';
import {
  applyPvpServerConfig,
  challengePvpById,
  openPvpArena,
  refreshPvpHallOfFame,
  renderPvpScreen,
  setHofSort,
  setPvpTab,
  togglePvpServerConfig,
  uploadMyPvpDefense
} from './ui/pvpScreen';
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
import {
  initWorldMapInputs,
  openWorldMap,
  renderWorldMapCard,
  selectWorldNode,
  tickAndRenderWorldMap
} from './world/worldMapScene';

Object.assign(window, {
  SFX,
  showScreen,
  toggleMute,
  handleTitleTap,
  skipIntro,
  replayIntro,
  continueGame,
  startNewGameFlow,
  advancePrologue,
  skipPrologue,
  openRecustomize,
  ccGoBack,
  goClassSelect,
  pickCcHair,
  pickCcHairStyle,
  pickCcTrim,
  pickCcClass,
  stepCcClass,
  confirmClassAndEnterLobby,
  openFacilityDrawer,
  closeFacilityDrawer,
  openVisitorModal,
  closeVisitorModal,
  interactCampNpc,
  toggleVisitorFriend,
  challengeVisitorPvp,
  setCabinSubTab,
  setCraftSubTab,
  setTavernSubTab,
  claimTavernQuest,
  giveBondGift,
  closeBondModal,
  unlockOrUpgradeFacility,
  buyShopItem,
  walkToFacility,
  openWorldMap,
  selectWorldNode,
  renderWorldMapCard,
  openPvpArena,
  setPvpTab,
  setHofSort,
  togglePvpServerConfig,
  refreshPvpHallOfFame,
  uploadMyPvpDefense,
  applyPvpServerConfig,
  challengePvpById,
  startGuidedTutorial,
  nextGuidedStep,
  skipGuidedTutorial,
  selectDeckSlot,
  assignUnitToDeck,
  unlockUnit,
  upgradeUnit,
  setAbPreview,
  setInvFilter,
  selectInv,
  equipItem,
  onInvPointerDown,
  craftItem,
  restAtCabin,
  eatTavernMeal,
  startBattle,
  openBattleTutorial,
  nextBattleTutorialStep,
  dismissBattleTutorial,
  triggerAttackEarly,
  useClassSkill,
  rotateCurrentPiece,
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
registerScreenRenderer('worldMapScreen', renderWorldMapCard);
registerScreenRenderer('pvpScreen', renderPvpScreen);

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
  if (document.getElementById('lobbyScreen')?.classList.contains('active')) {
    tickAndRenderCamp(dt, tSec);
    if (uiFlags.activeDrawer === 'cabin' && uiFlags.cabinSubTab === 'hero') {
      drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, {
        abStage: uiFlags.lobbyAbPreview,
        bob
      });
    }
  }
  if (document.getElementById('worldMapScreen')?.classList.contains('active')) {
    tickAndRenderWorldMap(dt, tSec);
  }

  tickBattle(dt);
  updateAndDrawSplatter(dt);
  requestAnimationFrame(loop);
}

function bootstrap(): void {
  loadSave();
  drawStageBg();
  initCampInputs();
  initCampDrawerBridge();
  initWorldMapInputs();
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
