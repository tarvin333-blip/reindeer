import { initBackgroundSound } from './audio/sfx';
import { initWakeLock } from './ui/wakeLock';
import { marketAct } from './ui/marketTab';
import { deepAct, initDeepFishing, openTackle } from './ui/deepFishing';
import { closeFarm, farmAct, initFarmInputs, openFarm, renderFarmScreen } from './ui/farmScreen';
import { gearLookSheets } from './graphics/gearLook';
import { drawArena } from './graphics/arenaArt';
import { initDesktopScale } from './ui/desktopScale';
import { initAccount } from './online/account';
import { classSelectBackToHeroes, heroSelectAct, heroSelectBack, openHeroSelect, renderHeroSelect } from './ui/heroSelect';
import { rosterPortraits } from './ui/heroSelect';
import { AUTOPLAY_KEY, HEROES_KEY } from './state/roster';
import { accountAct, closeAccount, initAccountUi, openAccount } from './ui/accountUi';
import { showPatchLabel } from './version';
import { startUpdateCheck } from './updateCheck';
import '@fontsource/press-start-2p/latin-400.css';
import './styles/theme.css';

import { SFX, startPrelude } from './audio/sfx';
import {
  dismissBattleTutorial,
  initBattleInputs,
  loseRestart,
  deathWakeUp,
  handleWin,
  nextBattleTutorialStep,
  openBattleTutorial,
  pickPerk,
  retreatToLobby,
  startBattle,
  tickBattle,
  winGoLobby,
  winNext
} from './battle/battleController';
import { onBlocksBroken, useClassSkill } from './battle/combat';
import { battle, dropPieceInColumn, getActiveStageObj, phys } from './battle/physics';
import { drawMenuHero } from './graphics/heroSprites';
import { renderCinematicTitle, titleArtPaths } from './graphics/panoramaIntro';
import { updateAndDrawSplatter } from './graphics/splatterFx';
import { loadSave, save, uiFlags } from './state/saveStore';
import {
  ccGoBack,
  confirmClassAndEnterLobby,
  goClassSelect,
  openRecustomize,
  pickCcClass,
  renderCharCreate,
  renderClassSelect,
  csSkillTab,
  stepCcClass
} from './ui/charCreateScreen';
import { initCampInputs, tickAndRenderCamp } from './camp/campScene';
import {
  assignUnitToDeck,
  buyShopItem,
  sellLoot,
  setShopTab,
  setSellFilter,
  setForgeSlot,
  toggleCraftCan,
  cycleSellSort,
  dollAct,
  sellAllLoot,
  selectGridItem,
  upgradeSkillClick,
  upgradeUltClick,
  upgradeArtClick,
  respecSkillsClick,
  challengeVisitorPvp,
  claimTavernQuest,
  closeBondModal,
  closeFacilityDrawer,
  skipCampQuest,
  closeVisitorModal,
  craftItem,
  enhanceGear,
  salvageGear,
  eatTavernMeal,
  cookMeal,
  cookFarmDish,
  eatCooked,
  craftSet,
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
  openFacilityTab,
  selectDeckSlot,
  selectInv,
  pickGearSlot,
  cycleGearSort,
  toggleGearDetail,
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
  cancelLiveDuelClick,
  challengePvpById,
  hostLiveDuelClick,
  randomLiveDuelClick,
  joinLiveDuelClick,
  openPvpArena,
  refreshPvpHallOfFame,
  renderPvpScreen,
  setHofSort,
  selectPvpHero,
  setPvpTab,
  togglePvpServerConfig,
  uploadMyPvpDefense
} from './ui/pvpScreen';
import { closeMail, openMail } from './ui/mailModal';
import { closeRaid, openRaid, raidAct, renderRaidScreen } from './ui/raidScreen';
import {
  openAgeGateIfNeeded,
  registerScreenRenderer,
  selectAdultModeGate,
  showScreen,
  toggleAdultMode,
  toggleMute
} from './ui/screenManager';
import { showToast } from './ui/screenManager';
import {
  completeIntro,
  continueGame,
  handleTitleTap,
  renderTitleScreen,
  replayIntro,
  skipIntro,
  startNewGameFlow
} from './ui/titleScreen';
import { runLoading } from './ui/loadingScreen';
import { startTutorialLayerWatcher } from './ui/tutorialSpotlight';
import { initPixelIcons } from './ui/pixelIcons';
import { initWorld } from './online/world';
import { exploreDebug, exploreGoHome, hasExpedition, initExploreInputs, renderExploreScreen, startExploration, tickAndRenderExplore, togglePk } from './explore/exploreScene';
import { openCloudModal, closeCloudModal, cloudBackupClick, cloudRestoreClick } from './online/cloudSave';
import { setManualTopic, closeSettings, openSettings, setSettingsTab, settingsAct } from './ui/settingsModal';
import {
  initWorldMapInputs,
  openWorldMap,
  renderWorldMapCard,
  selectWorldNode,
  tickAndRenderWorldMap
} from './world/worldMapScene';

import { openBag, closeBag, useBagItem, setBagTab, selectBagItem, cycleLootSort } from './ui/bagModal';
import {
  openQuestLog, closeQuestLog, setQuestTab, selectQuest, acceptQuestClick, claimQuestClick,
  claimBountyClick, claimDailyClick, questAllClick, trackQuestClick, questGo, initQuestLog, openQuestLogWilds
} from './ui/questLog';
if (import.meta.env.DEV) Object.assign(window, {
  __battleDbg: () => battle,
  __physDbg: () => phys,
  __dropDbg: (c: number) => dropPieceInColumn(c),
  __stageDbg: () => getActiveStageObj(),
  __blocksBroken: onBlocksBroken,
  __forceWin: () => handleWin(getActiveStageObj()),
  exploreDebug,
});

Object.assign(window, {
  marketAct, openFarm, closeFarm, farmAct, deepAct, openTackle, cookFarmDish,
  openQuestLog,
  openQuestLogWilds,
  closeQuestLog,
  claimDailyClick,
  questAllClick,
  setQuestTab,
  selectQuest,
  acceptQuestClick,
  claimQuestClick,
  claimBountyClick,
  trackQuestClick,
  questGo,
  openBag,
  closeBag,
  useBagItem,
  setBagTab,
  selectBagItem,
  cycleLootSort,
  startExploration,
  togglePk,
  hasExpeditionSave: hasExpedition,
  exploreGoHome,
  openCloudModal,
  openSettings,
  openAccount,
  closeAccount,
  accountAct,
  openHeroSelect,
  heroSelectBack,
  heroSelectAct,
  classSelectBackToHeroes,
  closeSettings,
  setManualTopic,
  setSettingsTab,
  settingsAct,
  closeCloudModal,
  cloudBackupClick,
  cloudRestoreClick,
  SFX,
  showScreen,
  toggleMute,
  toggleAdultMode,
  selectAdultModeGate,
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
  pickCcClass,
  csSkillTab,
  stepCcClass,
  confirmClassAndEnterLobby,
  openFacilityDrawer,
  closeFacilityDrawer,
  skipCampQuest,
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
  sellLoot,
  setShopTab,
  setSellFilter,
  setForgeSlot,
  toggleCraftCan,
  cycleSellSort,
  dollAct,
  sellAllLoot,
  selectGridItem,
  upgradeSkillClick,
  upgradeUltClick,
  upgradeArtClick,
  respecSkillsClick,
  walkToFacility,
  openWorldMap,
  selectWorldNode,
  renderWorldMapCard,
  openPvpArena,
  openMail,
  closeMail,
  openRaid,
  closeRaid,
  raidAct,
  setPvpTab,
  setHofSort,
  selectPvpHero,
  togglePvpServerConfig,
  refreshPvpHallOfFame,
  uploadMyPvpDefense,
  applyPvpServerConfig,
  challengePvpById,
  hostLiveDuelClick,
  randomLiveDuelClick,
  joinLiveDuelClick,
  cancelLiveDuelClick,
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
  pickGearSlot,
  cycleGearSort,
  toggleGearDetail,
  equipItem,
  onInvPointerDown,
  craftItem,
  enhanceGear,
  salvageGear,
  restAtCabin,
  openFacilityTab,
  eatTavernMeal,
  cookMeal,
  eatCooked,
  craftSet,
  startBattle,
  openBattleTutorial,
  nextBattleTutorialStep,
  dismissBattleTutorial,
  useClassSkill,
  retreatToLobby,
  pickPerk,
  winGoLobby,
  deathWakeUp,
  winNext,
  loseRestart
});

registerScreenRenderer('titleScreen', renderTitleScreen);
registerScreenRenderer('heroSelectScreen', renderHeroSelect);
registerScreenRenderer('charCreateScreen', renderCharCreate);
registerScreenRenderer('classSelectScreen', renderClassSelect);
registerScreenRenderer('lobbyScreen', renderLobby);
registerScreenRenderer('worldMapScreen', renderWorldMapCard);
registerScreenRenderer('pvpScreen', renderPvpScreen);
registerScreenRenderer('raidScreen', renderRaidScreen);
registerScreenRenderer('farmScreen', renderFarmScreen);
initFarmInputs();
initDeepFishing();
registerScreenRenderer('exploreScreen', renderExploreScreen);

let lastT = 0;

function loop(ts: number): void {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
  lastT = ts;
  const tSec = ts / 1000;
  const bob = Math.floor(tSec * 2.4) % 2 === 1;

  if (document.getElementById('titleScreen')?.classList.contains('active')) {
    renderCinematicTitle(dt, tSec, completeIntro);
  }
  if (document.getElementById('heroSelectScreen')?.classList.contains('active')) {
    renderCinematicTitle(dt, tSec, completeIntro, true);
  }
  if (document.getElementById('classSelectScreen')?.classList.contains('active')) {
    drawArena(tSec, document.getElementById('csShowcaseStage')?.dataset.hero || 'striker');
  }
  if (document.getElementById('lobbyScreen')?.classList.contains('active')) {
    tickAndRenderCamp(dt, tSec);
    if (uiFlags.activeDrawer === 'cabin' && uiFlags.cabinSubTab === 'hero') {
      drawMenuHero(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: Math.min(2, uiFlags.lobbyAbPreview), bob }, tSec);
    }
  }
  if (document.getElementById('exploreScreen')?.classList.contains('active')) {
    tickAndRenderExplore(dt, tSec);
  }
  if (document.getElementById('worldMapScreen')?.classList.contains('active')) {
    tickAndRenderWorldMap(dt, tSec);
  }

  if (battle.phase !== 'CUTIN' && document.getElementById('battleScreen')?.classList.contains('active')) drawArena(tSec);
  tickBattle(dt);
  updateAndDrawSplatter(dt);
  requestAnimationFrame(loop);
}

function bootstrap(): void {
  loadSave();

  initPixelIcons();
  initDesktopScale();
  initBackgroundSound();
  initWakeLock();
  initQuestLog();
  window.addEventListener('adult-mode-change', () => {
    if (uiFlags.activeDrawer === 'shop' && document.getElementById('lobbyScreen')?.classList.contains('active')) renderLobby();
  });
  initAccountUi();
  initAccount();
  showPatchLabel();
  startUpdateCheck();
  window.addEventListener('class-unlocked', (event) => {
    const ids = (event as CustomEvent<string[]>).detail || [];
    if (ids.some(id => id !== 'postgame_slot')) showToast('🔓 A hidden class has been unlocked! Check class select on a new game.');
  });
  initExploreInputs();
  initWorld();
  initCampInputs();
  initCampDrawerBridge();
  initWorldMapInputs();
  initLobbyDragAndDrop();
  initBattleInputs();
  startTutorialLayerWatcher();
  const base = import.meta.env.BASE_URL;
  runLoading(
    {
      label: 'LOADING REINDEER VILLAGE...',
      images: [
        ...titleArtPaths(),
        ...gearLookSheets(),
        `${base}assets/maps/camp_bg.png`,
        `${base}assets/portraits/striker.png`,
        `${base}assets/portraits/vanguard.png`,
        `${base}assets/portraits/frost.png`,
        `${base}assets/portraits/cleric.png`,
        ...rosterPortraits(),
        `${base}assets/npcs/cabin.png`,
        `${base}assets/npcs/shop.png`,
        `${base}assets/npcs/forge.png`,
        `${base}assets/npcs/tavern.png`,
        `${base}assets/story/intro_1.jpg`
      ],
      audio: ['audio/bgm_intro.mp3', 'audio/bgm_town.mp3'],
      sfxPack: true,
      minMs: 750,
      forceShow: true
    },
    () => {
      showScreen('titleScreen');
      // Switched hero in Hero Select (PATCH 95): the page reloaded with the new save, go straight to the village
      let autoplay = false;
      try { autoplay = sessionStorage.getItem(AUTOPLAY_KEY) === '1'; sessionStorage.removeItem(AUTOPLAY_KEY); } catch { /* ignore */ }
      if (autoplay && save.hasSave) { completeIntro(); continueGame(); return; }
      let heroes = false;
      try { heroes = sessionStorage.getItem(HEROES_KEY) === '1'; sessionStorage.removeItem(HEROES_KEY); } catch { /* ignore */ }
      if (heroes) { completeIntro(); openHeroSelect(); return; }
      startPrelude();
      openAgeGateIfNeeded();
    }
  );
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
