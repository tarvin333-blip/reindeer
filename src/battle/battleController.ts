import { ironNow, lightMax } from './classPower';
import { farmRun, farmHelp, rollSeed, farmWin } from '../data/farm';
import { myGear, warmGear } from '../graphics/gearLook';
import { REALMS } from '../data/realms';
import { boardMove, imbueCount, MOVE_LABEL } from '../data/classBlocks';
import { boardReady } from './boardSkills';
import { EMBLEM_SHEET, OBSTACLE_SHEET, UNIT_SHEET, setTileScale } from '../graphics/blockArt';
import { warmEvo } from './evoBurst';
import { dollHelp, rollDoll } from '../data/dolls';
import { rollEgg } from '../data/evolution';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { wildFoe } from '../data/wildFoes';
import { arenaPath, setArena } from '../graphics/arenaArt';
import { boardArtPaths, prepareBoard, warmBoard } from '../graphics/boardSkins';
import { hasSpecial, SPECIAL_FLOOR, SPECIAL_NEED, SPECIALS } from '../data/classSpecials';
import { RUNES, slotFloors } from '../data/runes';
import { defeatRate } from '../data/defeat';
import { floorName, SUMMIT, towerLoot, towerStage } from '../data/tower';
import { drawChibi, isChibi } from '../graphics/chibiBoss';
import { stageForDifficulty, type Difficulty } from '../data/difficulty';
import { bumpQuest, hasPerk } from '../state/questState';
import { nextHazardText, resetHazardPlan } from './bossHazards';
import { initSwapButton, updateSwapFab } from '../ui/swapButton';
import { autoFightEnd, autoFightStart, autoPlayed, initAutoButton, tickAuto } from './playerAuto';
import { rectOf } from '../graphics/bodyAnchor';
import { resetUltBoard } from './ultBoard';
import { ensureAudio, playBgm, preloadSfxPack, SFX } from '../audio/sfx';
import { getGateRewardMults } from '../data/campFacilities';
import { mealOf } from '../data/craft';
import { setCounts } from './gearSetFx';
import { realmFoe } from '../data/realmFoes';
import { LOOT_BY_ID, rollLoot } from '../data/exploreData';
import { FINAL_STAGE_ID, ITEMS, PERKS, RARITY_COLOR, RARITY_ORDER, STAGES, itemRarity, type StageDef } from '../data/itemsAndStages';
import { feastOf } from '../data/deepFish';
import { SUMMIT_FLOORS, rollGearDrop, rollStoneDrop } from '../data/gear';
import { CLASSES, COLOR_GROUP_LABEL } from '../data/racesAndClasses';
import { SKILLS, skillLevel } from '../data/skills';
import { getPostBattleStory, getPreBattleStory, getPvpPreBattleStory } from '../data/storyData';
import { COLOR_GROUP_STYLE, getUnitById, getUnitColorGroup, getUnitPower, type UnitColorGroup } from '../data/units';
import { isMinionType } from '../graphics/minionSprites';
import { cutInRigKeys, layerRigPath, warmCutInRig } from '../graphics/layerRig';
import { battleSheetPaths, minionSheetPath, BOSS_POSE_SETS, bossPosePath, getBossCutInAssetPath, getBossStandAssetPath, getCutInAssetPath, HERO_POSE_SETS, heroPosePath, preloadSprite } from '../graphics/assetLoader';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { drawCrashOrbTile, drawGridUnitTile, drawStarBombTile } from '../graphics/gridTileRenderer';
import { drawHero24 } from '../graphics/heroRenderer';
import { drawBattleHero, heroBattleSheets, heroSpritePath, myForm } from '../graphics/heroSprites';
import { cracksNow, dawnNow, formSkills, highClass, highUlt, holdThaw, resetHighClass, tickHighClass } from './highClass';
import { resetFreezeFx, tickFreezeFx, freezeShown } from '../graphics/freezeFx';
import { hydrateAllIcons, sleep } from '../graphics/pixelPrimitives';
import { clearStageVfx, warmUpStageVfx } from '../graphics/combatVfx';
import { preloadSpriteFx, spriteFxPaths } from '../graphics/spriteFx';
import { bossRigId, clearStageSplatter, GORE_SPRITE_PATHS } from '../graphics/splatterFx';
import { recordPvpMatchResult } from '../online/pvpService';
import { materialIcon } from '../graphics/winterArt';
import { markXp, openWinModal } from '../ui/rewardShow';
import { cancelRaid, onRaidBattleInit, raid, raidFall, raidOver, raidQuit, registerRaidHooks, tickRaid } from './coopRaid';
import { raidPay, raidStage, RAID_DAILY } from '../data/raid';
import { cancelLiveDuel, duelHpPool, duelReportLose, duelReportQuit, onDuelBattleInit, registerDuelHooks, returnToWilds, tickDuel, wildsDuel } from './liveDuel';
import { pvpProfileToStageDef, type PvpHeroProfile } from '../online/pvpTypes';
import { dev, getPlayerStats, isAdultMode, persistSave, save, uiFlags, xpToNext, outing } from '../state/saveStore';
import { playStorySequence } from '../ui/guidedTutorial';
import { curtainUp, painted, runLoading, warmAudio } from '../ui/loadingScreen';
import { showScreen, showToast } from '../ui/screenManager';
import { clearTutorialSpotlight, setTutorialSpotlight } from '../ui/tutorialSpotlight';
import {
  getCurrentBossIntent,
  hasChargedPuzzleAction,
  registerCombatCallbacks,
  runBossAction,
  onBlocksBroken,
  runPlayerAction,
  tickFrostbite,
  tickGearSets,
  gearSetBattleStart
} from './combat';
import { spawnFloat,
  battle,
  COLS,
  dropPieceInColumn,
  getActiveStageObj,
  dealt,
  getComboMult,
  getDeckUnitId,
  getGameCanvas,
  phys,
  registerActionTrigger,
  registerBlocksBrokenHook,
  registerHudUpdater,
  registerTutorialHook,
  renderBattleCanvas,
  resetGrid,
  resizeBattleCanvas,
  ROWS,
  spawnTurnEnemyObstacles,
  stepGridAnimations,
  tickPairAutoSwap,
  swapCurrentPair,
  type TutorialEvent,
  getDropRow,
  splitChars,
  measureHeads
} from './physics';

let tutorialStep = -1;
let tutorialWaitingAction: TutorialEvent | null = null;
let activeContextHint: string | null = null;

interface TutorialStepDef {
  pointer: string;
  targetId?: string;
  title: string;
  body: string;
  requireAction?: TutorialEvent;
  actionHint?: string;
}

// Two short lines a step (PATCH 275): a new player does it first, details live in hints, loading tips and the MANUAL.
const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    pointer: '👆 TRY IT (1/4) • Time is paused',
    targetId: 'iceArena',
    title: 'Slide to aim, let go to drop',
    body: 'Put blocks of the <b>SAME COLOR</b> side by side. They join into one group.',
    requireAction: 'drop',
    actionHint: '⬇️ Drop a block!'
  },
  {
    pointer: '💥 TRY IT (2/4) • Crash Orb ready',
    targetId: 'iceArena',
    title: 'Only the ROUND ORB breaks blocks',
    body: 'Let it <b>touch its own color</b> and the whole group shatters. <b>Bigger group = much more damage!</b>',
    requireAction: 'detonate',
    actionHint: '💥 Drop the orb on its color!'
  },
  {
    pointer: '⬆️ STRIKE counter',
    targetId: 'battleHud',
    title: 'Break blocks to strike (3/4)',
    body: 'When the <b>STRIKE</b> counter under your HP is full, your hero attacks. Blocks of <b>your color</b> fill it fastest.'
  },
  {
    pointer: '⚡ Your ULTIMATE',
    targetId: 'btnClassSkill',
    title: 'Purple gauge full? Press ULT! (4/4)',
    body: 'Keep the pile <b>below the dashed line</b>, or you lose. Skills and ULT gain extra power and effects at LV.3 and LV.5!'
  }
];

interface ContextHintDef {
  pointer: string;
  title: string;
  body: string;
}

const CONTEXT_HINTS: Record<string, ContextHintDef> = {
  class_stone: {
    pointer: 'Your own rock!',
    title: 'Stone Block',
    body: 'Match its colour as always. Breaking it gives <b>shield</b>, and its rock <b>crushes the block below</b>. Your <b>ULT</b> throws every one, then skills can make new ones.'
  },
  class_cut: {
    pointer: 'A clean cut!',
    title: 'Cut Blocks',
    body: 'Flurry Slash also cuts <b>lone blocks and junk</b> into your next strike. It never harms your groups. It works <b>once</b>, then again after your <b>ULT</b>.'
  },
  class_light: {
    pointer: 'Light on your blocks!',
    title: 'Blocks of Light',
    body: 'Smite gives <b>lone blocks</b> the colour of the group beside them. It works <b>once</b>, then again after your <b>ULT</b>.'
  },
  class_witch: {
    pointer: 'Crack the ice!',
    title: 'Frost Witch',
    body: 'Freeze the enemy, then <b>break blocks</b>: its ice cracks. <b>Full cracks</b>, or the thaw, shatter it for damage. Then it <b>cannot freeze for 4s</b>.'
  },
  class_sage: {
    pointer: 'Aim for the light!',
    title: 'Aurora Sage',
    body: 'Blocks you break in the <b>lit row</b> charge your skills <b>50% more</b>. Then the light moves to another row.'
  },
  class_iron: {
    pointer: 'Armour hits too!',
    title: 'Iron Weight',
    body: 'Your <b>DEF</b> and <b>half of your shield</b> go into every strike. The shield is not used up: keep it high and hit harder.'
  },
  class_saved: {
    pointer: 'Your light is kept!',
    title: 'Saved Light',
    body: 'Every heal is also kept as <b>light</b>, even at full HP. It bursts out with your <b>next strike</b>.'
  },
  class_ice: {
    pointer: 'Your own ice!',
    title: 'Ice Block',
    body: 'Junk <b>beside</b> it is frozen and stops counting. Break it: <b>shards</b> hit and chill the enemy. Your <b>ULT</b> shatters them all, then skills can make new ones.'
  },
  obstacle_mould: {
    pointer: 'Match its colour!',
    title: 'Candy Mould',
    body: 'A mould only cracks when you blast blocks of <b>the same colour</b> right next to it (a ★ NOVA also works). It pays coins and ULT gauge.'
  },
  obstacle_snowball: {
    pointer: 'Break it while it is small!',
    title: 'Growing Snowball',
    body: 'A snowball gets <b>one hit tougher every enemy turn</b> (up to 3). Blast next to it early. The bigger it was, the more shield you get.'
  },
  obstacle_gear: {
    pointer: 'Loosen every gear!',
    title: 'Linked Gears',
    body: 'A blast next to a gear makes it <b>loose</b>. Loosen <b>all of them before the enemy acts</b> and they burst together for big damage.'
  },
  obstacle_ingot: {
    pointer: 'Strike while it is hot!',
    title: 'Hot Ingot',
    body: 'While its number shows, one blast next to an ingot <b>throws the fire back</b> for heavy damage. At 0 it cools into iron: 2 hits to break and no damage.'
  },
  obstacle_lantern: {
    pointer: 'Put out the light!',
    title: 'Heart Lantern',
    body: 'A lantern <b>heals the enemy every turn</b> while it stands. Blast next to it first: its light then heals you instead.'
  },
  obstacle_vine: {
    pointer: 'Cut the root!',
    title: 'Frost Vine',
    body: 'Every enemy turn the root swallows a block beside it. <b>Blast next to the root</b> (the one with eyes) and the whole vine withers into shield.'
  },
  obstacle_meteor: {
    pointer: 'Clear below the arrow!',
    title: 'Meteor',
    body: 'Clear the stack underneath to land a Meteor on the bottom row. Side blasts cannot break it. A direct NOVA hit can.'
  },
  obstacle_bomb: {
    pointer: '⚠️ New board hazard!',
    title: '💣 WATCH OUT! Countdown Bomb',
    body: 'At 0 it explodes on you! <b>Blast the blocks next to it</b> and the damage hits the enemy instead.'
  },
  obstacle_armor: {
    pointer: '⚠️ New board hazard!',
    title: '🛡️ Armor Slime (takes 2 hits to break)',
    body: 'Blast next to it <b>2 times</b>, or use a <b>★ NOVA Bomb</b>. It pays <b>18\u00a0G and 18% ULT gauge</b>.'
  },
  obstacle_curse: {
    pointer: '⚠️ New board hazard!',
    title: '💀 Cursed Skull (slows your strike charge)',
    body: 'It slows your STRIKE. <b>Blast the blocks next to it</b> to lift the curse and gain ULT gauge.'
  },
  hazard_row: {
    pointer: '⚠️ Boss board move!',
    title: '⚠️ Junk Row',
    body: 'Red arrows: a row <b>rises from below</b>. Faded tiles: one <b>falls from above</b>. Keep your stacks low and use the gap.'
  },
  hazard_seal: {
    pointer: '⚠️ Boss board move!',
    title: '🔒 Sealed Column',
    body: 'You cannot drop into a barred column until its number runs out, one per enemy turn. Build in the others.'
  }
};

function findFirstBoardUnitSlot(): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r]?.[c];
      if (cell && cell.kind === 'unit' && cell.slotIdx !== undefined && !cell.cursed) {
        return cell.slotIdx;
      }
    }
  }
  return 0;
}

function clearTutorialHighlights(): void {
  document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
  clearTutorialSpotlight();
}

function renderTutorialCoach(): void {
  const box = document.getElementById('tutorialCoach');
  const ptrEl = document.getElementById('tutPointerBadge');
  const titleEl = document.getElementById('tutStepTitle');
  const bodyEl = document.getElementById('tutStepBody');
  const okBtn = document.getElementById('tutOkBtn') as HTMLButtonElement | null;
  if (!box || !titleEl || !bodyEl) return;

  clearTutorialHighlights();

  // Priority 1: Contextual one-time obstacle coaching popup
  if (activeContextHint && CONTEXT_HINTS[activeContextHint]) {
    const h = CONTEXT_HINTS[activeContextHint];
    battle.tutorialPaused = true;
    tutorialWaitingAction = null;
    box.classList.remove('hands-on');
    if (ptrEl) ptrEl.textContent = h.pointer;
    titleEl.textContent = h.title;
    bodyEl.innerHTML = h.body;
    if (okBtn) {
      okBtn.disabled = false;
      okBtn.textContent = 'GOT IT! (CONTINUE)';
    }
    box.classList.add('show');
    return;
  }

  // Priority 2: Guided hands-on Battle Tutorial steps
  if (tutorialStep < 0 || tutorialStep >= TUTORIAL_STEPS.length) {
    box.classList.remove('show', 'hands-on');
    battle.tutorialPaused = false;
    tutorialWaitingAction = null;
    return;
  }

  battle.tutorialPaused = true;
  const st = TUTORIAL_STEPS[tutorialStep];
  tutorialWaitingAction = st.requireAction ?? null;
  box.classList.toggle('hands-on', !!tutorialWaitingAction);
  box.classList.toggle('bottom-pos', st.targetId === 'battleHud');

  if (ptrEl) ptrEl.textContent = st.pointer;
  titleEl.textContent = st.title;
  bodyEl.innerHTML = st.body;
  if (okBtn) {
    if (st.requireAction) {
      okBtn.disabled = true;
      okBtn.textContent = st.actionHint || 'Follow the step first...';
    } else {
      okBtn.disabled = false;
      okBtn.textContent = tutorialStep === TUTORIAL_STEPS.length - 1 ? 'OK (START FIGHTING!)' : 'OK (NEXT →)';
    }
  }
  if (st.targetId) {
    setTutorialSpotlight(st.targetId, {
      label: st.requireAction ? '👆 TRY IT HERE!' : '👀 LOOK HERE!',
      scroll: false
    });
  }
  box.classList.add('show');
}

export function nextBattleTutorialStep(): void {
  SFX.click();
  if (activeContextHint) {
    activeContextHint = null;
    renderTutorialCoach();
    return;
  }
  if (tutorialStep < 0 || tutorialWaitingAction) return;
  if (tutorialStep + 1 >= TUTORIAL_STEPS.length) {
    dismissBattleTutorial();
  } else {
    tutorialStep++;
    renderTutorialCoach();
  }
}

export function dismissBattleTutorial(): void {
  SFX.click();
  activeContextHint = null;
  tutorialStep = -1;
  tutorialWaitingAction = null;
  battle.tutorialPaused = false;
  save.seenTutorial = true;
  persistSave();
  renderTutorialCoach();
}

export function openBattleTutorial(): void {
  SFX.click();
  activeContextHint = null;
  tutorialStep = 0;
  renderTutorialCoach();
}

function handleTutorialEvent(ev: TutorialEvent): void {
  // Contextual obstacle help (triggers once per obstacle type when actually encountered!)
  if (ev in CONTEXT_HINTS) {
    if (!save.seenHints) save.seenHints = [];
    // never in a live duel: a popup would pause my board while the other player keeps going
    if (!battle.liveDuel && !dev.training && !save.seenHints.includes(ev) && tutorialStep < 0 && !activeContextHint && battle.active) {
      save.seenHints.push(ev);
      persistSave();
      activeContextHint = ev;
      SFX.click();
      renderTutorialCoach();
    }
    return;
  }

  if (ev === 'start' && !save.seenTutorial) {
    tutorialStep = 0;
    renderTutorialCoach();
    return;
  }

  if (tutorialStep < 0 || !tutorialWaitingAction) return;

  if (tutorialWaitingAction === 'drop' && ev === 'drop') {
    // Queue a matching Crash Orb immediately so Step 2 (detonate) succeeds smoothly!
    const matchSlot = findFirstBoardUnitSlot();
    phys.curPiece = { kind: 'crash', slotIdx: matchSlot };
    tutorialStep = 1;
    SFX.orbArrive(2);
    renderTutorialCoach();
    updateBattleHUD();
    return;
  }

  if (tutorialWaitingAction === 'detonate') {
    if (ev === 'detonate') {
      tutorialStep = 2;
      SFX.orbArrive(4);
      renderTutorialCoach();
    } else if (ev === 'drop' && phys.curPiece.kind !== 'crash') {
      // Missed the block — hand them another matching Crash Orb so they can finish the drill!
      phys.curPiece = { kind: 'crash', slotIdx: findFirstBoardUnitSlot() };
      updateBattleHUD();
    }
  }
}

function updateHeldUnitBar(): void {
  const badge = document.getElementById('heldUnitBadge');
  const txt = document.getElementById('heldUnitText');
  if (!badge || !txt) return;

  const p = phys.curPiece;
  if (p.kind === 'star_bomb') {
    badge.textContent = '★ NOVA';
    badge.className = 'held-badge star';
    txt.textContent = 'Star Blast 3×3 • Clears obstacles + massive damage!';
  } else if (p.kind === 'crash') {
    const uid = getDeckUnitId(p.slotIdx);
    const u = getUnitById(uid);
    badge.textContent = 'DETONATE!';
    badge.className = 'held-badge crash';
    txt.textContent = `Touch a ${getUnitColorGroup(u).toUpperCase()} block: its whole group blasts!`;
  } else {
    const uid = getDeckUnitId(p.slotIdx);
    const u = getUnitById(uid);
    const lv = save.unitLevels[uid] || 1;
    const pwr = getUnitPower(u, lv);
    badge.textContent = `LV.${lv}`;
    badge.className = 'held-badge';
    txt.textContent = `${u.name} • DMG ${pwr} • ${u.trait}`;
  }
  txt.classList.toggle('tight', (txt.textContent?.length ?? 0) > 44); // long names stay whole on a phone
}

/** `alt` = shorter ways to say it, for a name that does not fit the plate (never "..."): the NEXT card has the number too. */
function formatBossIntentBadge(): { text: string; alt: string[]; color: string } {
  if (encounter.stun > 0) return { text: `STUNNED ${encounter.stun.toFixed(1)}s`, alt: [], color: 'var(--gold-d)' };
  if (battle.bossFreezeTimer > 0) {
    return { text: `❄️ FROZEN ${battle.bossFreezeTimer.toFixed(1)}s`, alt: [], color: 'var(--frost-d)' };
  }
  const intent = getCurrentBossIntent();
  const tag = battle.bossHp / battle.bossMaxHp < 0.35 ? '🔥' : '';
  const [icon, num, color] = {
    attack: ['⚔️', ` ${intent.value}`, 'var(--berry-d)'],
    heavy: ['💥', ` ${intent.value}!`, '#a32836'],
    heal: ['💚', ` +${intent.value}`, 'var(--sage-d)'],
    shield: ['🛡️', ` +${intent.value}`, 'var(--frost-d)'],
    hazard: ['❄️', '', 'var(--lav-d)']
  }[intent.type];
  const name = `${icon} ${intent.label}`;
  return { text: tag + name + num, alt: [name + num, tag + name, name], color };
}
let intentSig = '';
function showIntent(el: HTMLElement): void {
  const b = formatBossIntentBadge();
  const sig = b.text + el.clientWidth;
  setStyle(el, 'color', b.color);
  if (sig === intentSig) return;
  intentSig = sig;
  const fits = (t: string): boolean => { el.textContent = t; return el.scrollWidth <= el.clientWidth; };
  el.classList.remove('tight');
  if (!b.alt.length || [b.text, ...b.alt].some(fits)) { if (!b.alt.length) el.textContent = b.text; return; }
  el.classList.add('tight');
}

const CHIP_COL: Record<string, string> = { crimson: '#e0546a', frost: '#6d9fd0', emerald: '#58b868', gold: '#e0a93a' };
/** Every skill that charges from broken blocks: the class's own, then the high class's nodes. */
const chargers = (): { id: string; name: string; icon: string; color?: string; need?: number }[] =>
  [...SKILLS[save.classId].filter(d => d.kind === 'active' && skillLevel(d.id) > 0), ...formSkills().map(k => k.node)];
let chipSig = '';
function updateSkillChips(): void {
  const el = document.getElementById('skillChips');
  if (!el) return;
  const act = chargers();
  const sig = act.map(d => `${d.id}:${Math.floor(battle.skillCtr[d.id] || 0)}`).join('|') + battle.active + (sideW < 24);
  if (sig === chipSig) return;
  chipSig = sig;
  // the cards beside the board already show these counters; the row only appears when there is no room for them
  el.style.display = act.length && sideW < 24 ? 'flex' : 'none';
  el.innerHTML = act.map(d => {
    const c = Math.min(d.need!, Math.floor(battle.skillCtr[d.id] || 0));
    return `<span style="background:var(--cream); border:2px solid ${CHIP_COL[d.color!]}; padding:0 4px; font-weight:700;">${d.icon} ${d.name} <span style="color:${CHIP_COL[d.color!]};">${c}/${d.need}</span></span>`;
  }).join('');
}

let sideSig = '';
let sideW = 99; // unknown yet: do not open the chip row for a moment, the board would jump
/** Info cards in the margins beside the grid: buffs / combo (left), auto-skills + next enemy move (right). */
function updateSidePanels(): void {
  const L = document.getElementById('sideL');
  const R = document.getElementById('sideR');
  const cv = document.getElementById('gameCanvas');
  if (!L || !R || !cv) return;
  const rect = rectOf(cv);
  const w = Math.floor((phys.gridX / Math.max(1, phys.cw)) * rect.width) - 5;
  if (w !== sideW) {
    sideW = w;
    L.style.width = R.style.width = `${Math.max(0, w)}px`;
    L.style.display = R.style.display = w >= 24 ? 'flex' : 'none';
    sideSig = '';
  }
  if (w < 24) return;
  const act = chargers();
  const intent = getCurrentBossIntent();
  const special = hasSpecial(save.towerBest, !!battle.pvpOpponent || battle.liveDuel);
  const charge = battle.skillCtr.special || 0;
  const sig = [
    special, charge, save.classId, battle.turnCombo, battle.turnColors.join(','), Math.ceil(battle.playerHasteTimer), Math.ceil(battle.playerSlowTimer), battle.playerShield, battle.light, battle.playerDef,
    highClass(), cracksNow().n, cracksNow().max, Math.ceil(dawnNow()), Math.ceil(encounter.stun), Math.ceil(battle.bossFreezeTimer), Math.ceil(battle.bossChillTimer), battle.bossIntentIdx, Math.floor(battle.bossAtb / 10),
    act.map(d => Math.floor(battle.skillCtr[d.id] || 0)).join(','), battle.active, boardReady(),
    Math.ceil(raid.rallyT), Math.ceil(battle.duelFrozenT), battle.liveDuel ? Math.floor((performance.now() - battle.pvpStartT) / 10000) : 0
  ].join('|');
  if (sig === sideSig) return;
  sideSig = sig;
  const card = (top: string, big: string, extra = '', cls = ''): string => `<div class="side-card ${cls}"><small>${top}</small>${big}${extra}</div>`;
  const left: string[] = [];
  left.push(card('COMBO', battle.turnCombo > 0 ? `x${getComboMult().toFixed(1)}` : '-'));
  if (special) {
    const color = CHIP_COL[CLASSES[save.classId].atkColor];
    left.push(card(w < 36 ? 'EX' : 'SPECIAL', `${charge}/${SPECIAL_NEED}`,
      `<div class="sbar"><i style="width:${charge / SPECIAL_NEED * 100}%; background:${color}"></i></div>`));
  }
  // PRISM (PATCH 120): one pip per block colour broken since the last strike; 3+ colours add to the combo
  if (battle.turnColors.length) left.push(card('PRISM', `<span class="prism-pips">${battle.turnColors.map(c => `<i style="background:${COLOR_GROUP_STYLE[c as UnitColorGroup].rim}"></i>`).join('')}</span>`, '', battle.turnColors.length >= 3 ? 'prism-on' : ''));
  if (battle.playerHasteTimer > 0) left.push(card('HASTE', `⚡${Math.ceil(battle.playerHasteTimer)}s`));
  if (battle.raid && raid.rallyT > 0) left.push(card('RALLY', `⚔️${Math.ceil(raid.rallyT)}s`));
  if (battle.playerSlowTimer > 0) left.push(card('SLOW', `❄${Math.ceil(battle.playerSlowTimer)}s`, '', 'danger'));
  if (battle.playerShield > 0) left.push(card('SHIELD', `🛡${battle.playerShield}`));
  if (ironNow()) left.push(card('IRON', `+${dealt(ironNow())}`));
  if (save.classId === 'cleric') left.push(card('LIGHT', String(battle.light), `<div class="sbar"><i style="width:${Math.min(100, battle.light / Math.max(1, lightMax()) * 100)}%; background:#e2ad3c"></i></div>`));
  if (battle.duelFrozenT > 0) left.push(card('FROZEN', `❄${Math.ceil(battle.duelFrozenT)}s`, '', 'danger'));
  if (encounter.stun > 0) left.push(card('STUN', `${Math.ceil(encounter.stun)}s`));
  if (battle.bossFreezeTimer > 0) left.push(card('FROZEN', `❄${Math.ceil(battle.bossFreezeTimer)}s`, '', 'cold'));
  if (highClass() === 'witch' && battle.bossFreezeTimer > 0) { const k = cracksNow(); left.push(card('CRACKS', `${k.n}/${k.max}`, `<div class="sbar"><i style="width:${k.n / k.max * 100}%; background:#4fa8e0"></i></div>`, k.n >= k.max ? 'prism-on' : 'cold')); }
  if (dawnNow() > 0) left.push(card('DAWN', `${Math.ceil(dawnNow())}s`, '', 'prism-on'));
  if (battle.bossFreezeTimer <= 0 && battle.bossChillTimer > 0) left.push(card('CHILLED', `❄${Math.ceil(battle.bossChillTimer)}s`, '', 'cold'));
  L.innerHTML = left.join('');
  const right: string[] = [];
  // skills that touch the board: what the next cast does there, or that it waits for the ULT
  const touch = (id: string): string => {
    const n = imbueCount(id, skillLevel(id)), move = boardMove(id);
    return n && move ? `<small class="touch${boardReady() ? ' on' : ''}">${boardReady() ? `${w >= 40 ? MOVE_LABEL[move] + ' ' : '+'}${n}` : w >= 40 ? 'after ULT' : 'ULT'}</small>` : '';
  };
  const danger = battle.bossAtb >= 75 && battle.bossFreezeTimer <= 0;
  const ic = intent.type === 'attack' ? '⚔️' : intent.type === 'heavy' ? '💥' : intent.type === 'heal' ? '💚' : intent.type === 'shield' ? '🛡️' : '❄️';
  if (battle.liveDuel) {
    // a real player: no telegraphed move, show the overtime ramp instead
    const secs = (performance.now() - battle.pvpStartT) / 1000;
    const ot = secs > 60 ? 1 + Math.floor((secs - 60) / 10) * 0.08 : 1;
    right.push(card('LIVE', '🔴', ot > 1 ? `<small style="font-size:10px; color:inherit;">OT x${ot.toFixed(2)}</small>` : '', ot > 1 ? 'danger' : ''));
  } else right.push(card('NEXT', ic, `<small style="font-size:10px; color:inherit;">${intent.type === 'attack' || intent.type === 'heavy' || intent.type === 'heal' || intent.type === 'shield' ? intent.value : (intent.type === 'hazard' && nextHazardText()) || intent.label}</small>`, danger ? 'danger' : ''));
  act.forEach(d => {
    const c = Math.min(d.need!, Math.floor(battle.skillCtr[d.id] || 0));
    right.push(card(w >= 52 ? `${d.icon} ${d.name.split(' ')[0]}` : d.icon, `${c}/${d.need}`, `<div class="sbar"><i style="width:${(c / d.need!) * 100}%; background:${CHIP_COL[d.color!]};"></i></div>${touch(d.id)}`));
  });
  R.innerHTML = right.join('');
}

/** One of the ten HP crystals; the last lit one is part-filled in quarters so small hits still show. */
function hpSeg(ratio: number, i: number, cls: string): string {
  const q = Math.min(4, Math.max(0, Math.ceil((ratio * 10 - i) * 4)));
  return `<div class="hp-seg"${q ? '' : ' data-off'}>${q ? `<i class="${cls}" style="width:${q * 25}%"></i>` : ''}</div>`;
}

/** Write DOM text/HTML only when it changed: the HUD runs every frame, and needless writes
 *  re-ran style/layout + the pixel-icon MutationObserver every frame (lag fix, PATCH 46). */
const domCache = new WeakMap<Element, string>();
function setText(el: Element | null | undefined, v: string): void {
  if (!el) return;
  const k = 't' + v;
  if (domCache.get(el) === k) return;
  domCache.set(el, k);
  el.textContent = v;
}
function setHtml(el: Element | null | undefined, v: string): void {
  if (!el) return;
  const k = 'h' + v;
  if (domCache.get(el) === k) return;
  domCache.set(el, k);
  el.innerHTML = v;
}
function setStyle(el: HTMLElement | null | undefined, prop: 'width' | 'filter' | 'backgroundColor' | 'color', v: string): void {
  if (el && el.style[prop] !== v) el.style[prop] = v;
}

function updateAtbBarsOnly(): void {
  updateSkillChips();
  updateSidePanels();
  const pFill = document.getElementById('bPlayerAtbFill');
  const bFill = document.getElementById('bBossAtbFill');
  const atbLbl = document.getElementById('bAtbLbl');
  const bBossIntent = document.getElementById('bBossIntent');

  const pPct = Math.min(100, Math.round(battle.playerAtb));
  const bPct = Math.min(100, Math.round(battle.bossAtb));
  const hasCharge = hasChargedPuzzleAction();
  const bossDanger = bPct >= 75 && battle.bossFreezeTimer <= 0;

  if (pFill && atbLbl) {
    setStyle(pFill, 'width', `${pPct}%`);
    const cls = CLASSES[save.classId];
    const isNear = pPct >= 75;
    pFill.classList.toggle('atb-ready-wait', false);
    pFill.classList.toggle('atb-near-p', isNear);
    const status = battle.playerHasteTimer > 0 ? ' ⚡HASTE' : battle.playerSlowTimer > 0 ? ' ❄️SLOW' : '';
    setText(atbLbl, `STRIKE ${Math.min(cls.atkNeed, Math.floor(battle.atkCharge))}/${cls.atkNeed} ${COLOR_GROUP_LABEL[cls.atkColor]}${status}`);
    setStyle(atbLbl, 'color', isNear ? 'var(--gold-d)' : '#b57424');
  }

  if (bFill) {
    setStyle(bFill, 'width', `${bPct}%`);
    bFill.classList.toggle('atb-danger-b', bossDanger);
    if (!bossDanger) {
      const glow = 0.92 + (bPct / 100) * 0.26;
      setStyle(bFill, 'filter', `brightness(${glow.toFixed(2)})`);
      setStyle(bFill, 'backgroundColor', battle.bossFreezeTimer > 0 ? '#83a8c2' : battle.bossHp / battle.bossMaxHp < 0.35 ? '#b83d49' : '#cf7278');
    } else {
      setStyle(bFill, 'filter', '');
      setStyle(bFill, 'backgroundColor', '');
    }
  }
  bBossIntent?.classList.toggle('intent-danger', bossDanger);

  // Peripheral screen-edge status vignette (priority: Critical HP > Low HP > Slow/Frost > Haste)
  const vig = document.getElementById('battleStatusVignette');
  if (vig) {
    const hpRatio = battle.playerHp / Math.max(1, battle.playerMaxHp);
    const clsName =
      hpRatio <= 0.2
        ? 'battle-status-vignette status-hp-crit'
        : hpRatio <= 0.35
          ? 'battle-status-vignette status-hp-low'
          : battle.playerSlowTimer > 0
            ? 'battle-status-vignette status-slow'
            : battle.playerHasteTimer > 0
              ? 'battle-status-vignette status-haste'
              : 'battle-status-vignette';
    if (vig.className !== clsName) vig.className = clsName;
  }
}

export function updateBattleHUD(): void {
  const sObj = getActiveStageObj();
  const cls = CLASSES[save.classId];

  const bPlayerName = document.getElementById('bPlayerName');
  const bPlayerHpTxt = document.getElementById('bPlayerHpTxt');
  const bPlayerHpSegs = document.getElementById('bPlayerHpSegs');
  const bPlayerAbPips = document.getElementById('bPlayerAbPips');
  const bPlayerShield = document.getElementById('bPlayerShield');

  if (bPlayerName) setText(bPlayerName, save.name);
  // PvP (PATCH 104, user): the avatar's HP pool is ~6x bigger than a hero's own HP, so raw numbers read as
  // "my HP went down". Both sides show a percentage in PvP instead.
  const pvpPct = !!battle.pvpOpponent;
  const pct = (v: number, m: number) => `${Math.max(0, Math.ceil((v / Math.max(1, m)) * 100))}%`;
  if (bPlayerHpTxt) setText(bPlayerHpTxt, pvpPct ? pct(battle.playerHp, battle.playerMaxHp) : `${battle.playerHp}/${battle.playerMaxHp}`);
  if (bPlayerHpSegs) setHtml(bPlayerHpSegs, Array.from({ length: 10 }, (_, i) => hpSeg(battle.playerHp / battle.playerMaxHp, i, 'on-p')).join(''));
  if (bPlayerAbPips) setHtml(bPlayerAbPips, [0, 1, 2].map(i => `<div class="ab-pip ${i < battle.playerStage ? 'broken' : ''}"></div>`).join(''));
  if (bPlayerShield) setText(bPlayerShield, battle.playerShield > 0 ? `DEF +${battle.playerShield}` : '');

  const bBossName = document.getElementById('bBossName');
  const bBossHpTxt = document.getElementById('bBossHpTxt');
  const bBossHpSegs = document.getElementById('bBossHpSegs');
  const bBossAbPips = document.getElementById('bBossAbPips');
  const bBossIntent = document.getElementById('bBossIntent');

  if (bBossName) setText(bBossName, battle.raid && raid.diff !== 'normal' ? `[${raid.diff.toUpperCase()}] ${sObj.boss}` : sObj.towerFloor ? `[${sObj.towerFloor > SUMMIT ? "∞" + (sObj.towerFloor - SUMMIT) : "F" + sObj.towerFloor}] ${sObj.boss}` : encounter.active && encounter.difficulty !== 'normal' && !battle.pvpOpponent ? '[' + encounter.difficulty.toUpperCase() + '] ' + sObj.boss : sObj.boss);
  if (bBossHpTxt) setText(bBossHpTxt, pvpPct
    ? `${pct(battle.bossHp, battle.bossMaxHp)}${battle.bossShield > 0 ? ` (+${pct(battle.bossShield, battle.bossMaxHp)})` : ''}`
    : `${battle.bossHp}/${battle.bossMaxHp}${battle.bossShield > 0 ? ` (+${battle.bossShield})` : ''}`);
  if (bBossHpSegs) setHtml(bBossHpSegs, Array.from({ length: 10 }, (_, i) => hpSeg(battle.bossHp / battle.bossMaxHp, i, 'on-b')).join(''));
  if (bBossAbPips) setHtml(bBossAbPips, [0, 1, 2].map(i => `<div class="ab-pip ${i < battle.bossStage ? 'broken' : ''}"></div>`).join(''));
  if (bBossIntent) {
    showIntent(bBossIntent);
  }

  drawBattleHero(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: battle.swing });
  const bossCv = document.getElementById('bBossCanvas') as HTMLCanvasElement | null;
  if (bossCv && ((battle.pvpOpponent && bossCv.classList.contains('boss-chibi')) ||
      bossCv.classList.contains('minion-sprite') && (battle.pvpOpponent || !isMinionType(sObj.type)) ||
      (!battle.pvpOpponent && !isChibi(sObj) && !isMinionType(sObj.type) && bossCv.width !== 24))) {
    bossCv.width = bossCv.height = 24;
    bossCv.classList.remove('boss-chibi', 'hero-sprite', 'minion-sprite');
    delete bossCv.dataset.bossKey;
    delete bossCv.dataset.heroKey;
  }
  if (battle.pvpOpponent) {
    const opp = battle.pvpOpponent;
    // PvP avatar: the same battle sprite set as a player hero of that class, facing left (PATCH 63)
    drawBattleHero(bossCv, {
      raceId: opp.raceId,
      classId: opp.classId,
      hairColor: opp.hairColor,
      hairStyle: opp.hairStyle,
      trimColor: opp.trimColor,
      equipped: opp.equipped,
      gear: opp.look,
      abStage: battle.bossStage,
      flipX: true,
      swing: !!bossCv?.closest('.strike-b'),
      frozen: freezeShown(battle.bossFreezeTimer)
    });
  } else if (isChibi(sObj)) {
    if (bossCv) drawChibi(bossCv, sObj.type, battle.bossStage, freezeShown(battle.bossFreezeTimer));
  } else {
    drawBoss24(bossCv, sObj, battle.bossStage, freezeShown(battle.bossFreezeTimer));
  }

  const m = getComboMult();
  const bTurnDmg = document.getElementById('bTurnDmg');
  const bTurnHeal = document.getElementById('bTurnHeal');
  const bTurnShield = document.getElementById('bTurnShield');
  const bTurnCombo = document.getElementById('bTurnCombo');

  if (bTurnDmg) setText(bTurnDmg, String(dealt(battle.turnDmg * m)));
  if (bTurnHeal) setText(bTurnHeal, String(battle.turnHeal));
  if (bTurnShield) setText(bTurnShield, String(battle.turnShield));
  if (bTurnCombo) setText(bTurnCombo, `x${m.toFixed(1)}`);

  const g = Math.round(battle.skillGauge);
  const bSkillName = document.getElementById('bSkillName');
  const bSkillPct = document.getElementById('bSkillPct');
  const bSkillFill = document.getElementById('bSkillFill');
  const bSkillDesc = document.getElementById('bSkillDesc');
  const skBtn = document.getElementById('btnClassSkill') as HTMLButtonElement | null;

  if (bSkillName) setText(bSkillName, `⚡ ${highUlt()?.name ?? cls.activeName}`);
  if (bSkillPct) setText(bSkillPct, `${g}%`);
  if (bSkillFill) setStyle(bSkillFill, 'width', `${g}%`);
  if (bSkillDesc) setText(bSkillDesc, highUlt()?.short ?? cls.activeShort);
  if (skBtn) {
    skBtn.disabled = g < 100 || battle.phase !== 'PUZZLE';
    skBtn.className = `px-btn ${g >= 100 ? 'btn-berry' : 'btn-gold'}`;
  }

  updateAtbBarsOnly();
  updateHeldUnitBar();
  syncDynamicBattleBgm();

  const nextCanvas = document.getElementById('nextCanvas') as HTMLCanvasElement | null;
  const nextCtx = nextCanvas?.getContext('2d');
  if (nextCtx) {
    setTileScale(3); // 96px backing for the 32px box
    nextCtx.setTransform(3, 0, 0, 3, 0, 0);
    nextCtx.imageSmoothingEnabled = false;
    nextCtx.clearRect(0, 0, 32, 32);
    const tSec = performance.now() / 1000;
    const np = phys.nxtPiece;
    if (np.partner) {
      // Draw both halves of the upcoming 2-block pair side-by-side!
      if (np.kind === 'crash') {
        drawCrashOrbTile(nextCtx, 0, 8, 16, getDeckUnitId(np.slotIdx), tSec);
      } else {
        drawGridUnitTile(nextCtx, 0, 8, 16, getDeckUnitId(np.slotIdx));
      }
      if (np.partner.kind === 'crash') {
        drawCrashOrbTile(nextCtx, 16, 8, 16, getDeckUnitId(np.partner.slotIdx), tSec);
      } else {
        drawGridUnitTile(nextCtx, 16, 8, 16, getDeckUnitId(np.partner.slotIdx));
      }
    } else if (np.kind === 'crash') {
      drawCrashOrbTile(nextCtx, 0, 0, 32, getDeckUnitId(np.slotIdx), tSec);
    } else if (np.kind === 'star_bomb') {
      drawStarBombTile(nextCtx, 0, 0, 32, tSec);
    } else {
      drawGridUnitTile(nextCtx, 0, 0, 32, getDeckUnitId(np.slotIdx));
    }
  }
}

/**
 * Dynamic Adaptive BGM:
 * - Player Near-Death (Player HP <= 30%): TOP PRIORITY! Crossfades into urgent danger track (boss_2)!
 * - Winning Climax (Boss HP <= 40%): crossfades into rousing hype track (battle_1 / boss_1)!
 * - Normal phase: calmer focused puzzle-combat music (magic_1 / battle_1)
 */
function syncDynamicBattleBgm(): void {
  if (!battle.active) return;
  const bossRatio = battle.bossHp / Math.max(1, battle.bossMaxHp);
  const playerRatio = battle.playerHp / Math.max(1, battle.playerMaxHp);
  const curStage = getActiveStageObj();
  const isHighStage = !!battle.pvpOpponent || curStage.isBoss || curStage.zone >= 4;

  if (playerRatio <= 0.3) {
    // Player is about to die! Urgent near-death theme takes top priority!
    playBgm('danger', { crossfade: true, rate: 1.06 });
  } else if (bossRatio <= 0.4) {
    // Winning Climax! Rousing music to signal we're about to finish the boss!
    playBgm(isHighStage ? 'boss' : 'battle', { crossfade: true, rate: 1.03 });
  } else {
    // Normal focused puzzle combat
    playBgm('battle_calm', { crossfade: true, rate: 1.0 });
  }
}

function preloadAndLaunchBattle(sObj: StageDef): void {
  const base = import.meta.env.BASE_URL;
  const cls = save.classId || 'striker';
  const imgs: string[] = [
    `${base}assets/portraits/${cls}.png`,
    `${base}assets/npcs/cabin.png`,
    getCutInAssetPath(cls, 0, false),
    getCutInAssetPath(cls, 0, true),
    ...spriteFxPaths(),
    ...battleSheetPaths()
  ];
  imgs.push(...new Set([...heroBattleSheets(cls), ...(battle.pvpOpponent ? heroBattleSheets(battle.pvpOpponent.classId) : []), ...(battle.raid && raid.mate ? heroBattleSheets(raid.mate.classId) : [])]));
  preloadSpriteFx();
  const duel = !!battle.pvpOpponent || battle.liveDuel; // no cut-ins in a duel: none of their art is loaded
  if (isAdultMode() && !duel) {
    imgs.push(
      getCutInAssetPath(cls, 1, false),
      getCutInAssetPath(cls, 1, true),
      getCutInAssetPath(cls, 2, false),
      getCutInAssetPath(cls, 2, true),
      getCutInAssetPath(cls, 3, false),
      getCutInAssetPath(cls, 3, true),
      ...GORE_SPRITE_PATHS
    );
  }
  // living cut-ins: yours and the rival's or the boss's
  const bossRig = battle.pvpOpponent ? null : bossRigId(sObj);
  const rigged = duel ? [] : [...new Set([cls, bossRig].filter((c): c is NonNullable<typeof c> => !!c))];
  imgs.push(...cutInRigKeys(rigged).map(layerRigPath));
  if (isMinionType(sObj.type)) imgs.push(minionSheetPath());
  if (sObj.captain) imgs.push(getBossStandAssetPath(REALMS.find(r => r.type === sObj.type)!));
  // Result screens must not pop in empty on a slow phone: victory and defeat art load with the fight
  if (HERO_POSE_SETS[cls]) imgs.push(heroPosePath(cls, 'cut_win'), heroPosePath(cls, 'cut_down'), heroPosePath(cls, 'cut_fall'));
  const beaten = sObj.artId && !battle.pvpOpponent ? BOSS_POSE_SETS[sObj.artId] : undefined;
  if (beaten && sObj.artId) imgs.push(...(isAdultMode() ? beaten.bonus : [beaten.hurt[0]]).map(f => bossPosePath(sObj.artId!, f)));
  if (sObj.artId) {
    imgs.push(
      getBossStandAssetPath(sObj),
      ...(bossRig ? [] : [getBossCutInAssetPath(sObj, 0, false), getBossCutInAssetPath(sObj, 0, true)])
    );
    if (isAdultMode()) {
      if (bossRig) { if (sObj.artId === 1) imgs.push(getBossCutInAssetPath(sObj, 3, false)); }
      else for (let st = 1; st <= 3; st++) imgs.push(getBossCutInAssetPath(sObj, st, false), getBossCutInAssetPath(sObj, st, true));
    }
  }
  // PATCH 195: everything on screen at FIGHT is fetched here; later music streams in behind the fight
  if (save.evolved?.length) imgs.push(EMBLEM_SHEET);
  imgs.push(UNIT_SHEET, OBSTACLE_SHEET, arenaPath(sObj, !!battle.pvpOpponent));
  imgs.push(...boardArtPaths());
  const story = sObj.towerFloor || battle.raid || battle.pvpOpponent || dev.training ? null : getPreBattleStory(sObj.id, save.name, save.classId);
  for (const step of story?.steps ?? []) for (const art of [step.leftArt, step.rightArt]) if (art) imgs.push(art);
  const aud = ['audio/battle_normal.mp3'];
  if (story) aud.push('audio/bgm_story.mp3');
  const later = [sObj.isBoss || battle.pvpOpponent || sObj.zone >= 4 ? 'audio/boss_1.mp3' : 'audio/battle_1.mp3', 'audio/boss_2.mp3', 'audio/bgm_victory.mp3'];

  clearStageVfx();
  runLoading(
    {
      label: battle.raid ? `BOSS RAID: ${sObj.boss}...` : sObj.opening ? 'FOOTSTEPS IN THE SNOW...' : sObj.towerFloor ? `FROST TOWER • ${floorName(sObj.towerFloor)}` : `PREPARING STAGE ${sObj.id}: ${sObj.boss}...`,
      images: imgs,
      audio: aud,
      sfxPack: true,
      minMs: 700,
      forceShow: true,
      warm: async () => { splitChars('⚔'); if (myForm()) warmGear(myForm()!, myGear(), ['act']); else warmGear(cls, myGear(), ['chibi', 'act']); if (battle.pvpOpponent?.look) warmGear(battle.pvpOpponent.classId, battle.pvpOpponent.look, ['chibi', 'act']); warmUpStageVfx(); await warmCutInRig(rigged); },
      // PATCH 251: the fight is set up and drawn behind the loading screen, the board skin with all its moving parts too
      settle: async () => { await sleep(120); await warmBoard(); }
    },
    () => {
      launchBattleInternal(sObj);
      warmAudio(later);
    }
  );
}

/** Two-player boss raid (PATCH 231): the room is full, both phones load the same boss. */
function startRaidBattle(): void {
  encounter.active = false;
  battle.pvpOpponent = null;
  battle.liveDuel = false;
  battle.raid = true;
  battle.raidDown = false;
  const stage = battle.pvpStageObj = raidStage(raid.zone, raid.diff);
  preloadAndLaunchBattle(stage);
}

function leaveRaid(): void {
  cancelRaid();
  battle.pvpStageObj = null;
  showScreen('raidScreen');
}

/** Everyone gets their own loot. No stars, no zone unlocks, village HP untouched. */
function winRaid(sObj: StageDef): void {
  battle.active = false;
  raidOver(true);
  SFX.victory();
  playBgm('victory', { crossfade: true });
  const today = new Date().toISOString().slice(0, 10);
  if (!save.raidDay || save.raidDay.d !== today) save.raidDay = { d: today, n: 0 };
  const paid = save.raidDay.n < RAID_DAILY;
  const pay = raidPay(save, raid.zone, raid.diff), own = pay.zone === raid.zone && pay.diff === raid.diff;
  const stage = { ...raidStage(pay.zone, pay.diff), gems: 0 };
  let coins: number, xp: number, rows: string;
  const prevLv = save.level;
  if (paid) {
    save.raidDay.n++;
    const r = grantWildRewards({ ...stage, coins: Math.round(stage.coins * 1.5), xp: Math.round(stage.xp * 1.5), gems: 1 }, true, pay.diff);
    save.bossCores = (save.bossCores || 0) + 1;
    save.loot!.enh_stone = (save.loot!.enh_stone || 0) + 3;
    coins = r.rewardCoins; xp = r.rewardXp;
    rows = `${lootTiles()}<div class="win-loot-pill">🤝 RAID BONUS: 🪨 x3 • 💎 x1 • 💠 Boss Core x1</div>${r.gearHtml}`;
  } else {
    coins = Math.round(stage.coins * 0.25); xp = Math.round(stage.xp * 0.25);
    save.coins += coins; save.xp += xp;
    while (save.xp >= xpToNext(save.level)) { save.xp -= xpToNext(save.level); save.level++; }
    rows = '<div class="win-loot-pill">Today\'s full rewards are used up. Helping still pays a little.</div>';
  }
  save.questStats ??= { wins: 0, combos: 0 };
  save.questStats.wins++;
  bumpQuest('win');
  bumpQuest('raid_win');
  persistSave();
  document.getElementById('winStars')!.innerHTML = '';
  document.getElementById('winTitle')!.textContent = save.level > prevLv ? `★ LEVEL UP! LV.${prevLv} → LV.${save.level}` : `RAID CLEARED: ${sObj.boss}!`;
  const total = Math.max(1, raid.mine + raid.theirs), share = Math.max(0, Math.min(100, Math.round(raid.mine / total * 100)));
  document.getElementById('winRewards')!.innerHTML = `
    <div class="win-summary-row"><span>⚔️ YOU <b>${share}%</b></span><span>${raid.mate?.name ?? 'Partner'} <b>${100 - share}%</b></span></div>
    <div class="win-summary-row"><span>🤝 HELP SENT <b>${raid.helps}</b></span><span>RESCUES <b>${raid.rescues}</b></span></div>
    <div class="win-summary-row"><span>🔓 LOCKS <b>${raid.locks}</b></span><span>⚡ DUO FINISH <b>${raid.duos}</b></span></div>
    <div class="win-summary-row"><span>💰 COINS</span><b style="color:var(--gold-d);">+${coins}\u00a0G</b></div>
    <div class="win-summary-row"><span>✨ XP (LV.${save.level})</span><b style="color:var(--sage-d);">+${xp} XP</b></div>
    ${rows}
    <div>${own ? '' : `Paid as Zone ${pay.zone}, the furthest you have opened. `}Full rewards today: ${save.raidDay.n}/${RAID_DAILY}</div>`;
  const icon = document.querySelector<HTMLCanvasElement>('#winRewards [data-reward]');
  if (icon) drawItemIcon16(icon, icon.dataset.reward!);
  document.getElementById('winPerkWrap')!.style.display = 'none';
  uiFlags.nextStagePerk = null;
  const btn = document.getElementById('btnWinNext')!;
  btn.style.display = 'inline-flex';
  btn.textContent = '🤝 RAID AGAIN';
  document.getElementById('btnWinLobby')!.textContent = 'BACK TO CAMP';
  openWinModal();
  hydrateAllIcons();
}

function loseRaid(why: string): void {
  if (!battle.active) return;
  battle.active = false;
  raidOver(false);
  SFX.defeat();
  playBgm('intro', { crossfade: true });
  const lp = document.getElementById('losePose') as HTMLImageElement | null;
  if (lp && HERO_POSE_SETS[save.classId || '']) { lp.src = heroPosePath(save.classId!, 'cut_fall'); lp.style.display = 'block'; }
  const left = Math.ceil(battle.bossHp / Math.max(1, battle.bossMaxHp) * 100);
  document.getElementById('loseReason')!.textContent = `${why} The boss had ${left}% HP left. A raid costs no XP, coins or loot.`;
  document.getElementById('loseModal')!.classList.add('open');
}

/** The avatar of an absent player, met in the Wilds (PATCH 266): starts and ends on the map like a live PK fight, no ELO. */
export function startAvatarDuel(opponent: PvpHeroProfile, back: (won: boolean | null) => void): void {
  wildsDuel.back = back;
  wildsDuel.won = null;
  startPvpBattle(opponent);
}
const avatarDuel = (): boolean => !!wildsDuel.back && !battle.liveDuel;

export function startPvpBattle(opponent: PvpHeroProfile, live = false): void {
  const sObj = pvpProfileToStageDef(opponent);
  battle.liveDuel = live;
  battle.duelFrozenT = 0;
  encounter.active = false;
  const lb2 = document.getElementById('btnWinLobby');
  if (lb2) lb2.textContent = wildsDuel.back ? 'BACK TO THE MAP' : 'BACK TO CAMP';
  battle.pvpOpponent = opponent;
  battle.pvpStageObj = sObj;
  battle.pvpStartT = performance.now() + 4000; // loading + READY/FIGHT intro
  preloadAndLaunchBattle(sObj);
}

/** Wilds random-encounter context (battle launched from the free-roam exploration map). */
export const encounter = {
  active: false,
  elite: false,
  firstStrike: false,
  /** ULT gauge a First Strike brought into this fight. */
  gauge: 0,
  /** name of the meal that helps in this fight, shown once after FIGHT */
  meal: '',
  stun: 0,
  edge: undefined as { hp?: number; stun?: number } | undefined,
  difficulty: 'normal' as Difficulty,
  onReturn: null as null | ((won: boolean, home?: boolean) => void)
};

const FIRST_STRIKE_ULT = 20;
export function startEncounterBattle(stage: StageDef, elite: boolean, onReturn: (won: boolean, home?: boolean) => void, mode: Difficulty = 'normal', firstStrike = false, edge?: { hp?: number; stun?: number }): void {
  battle.pvpOpponent = null;
  const actual = stageForDifficulty(stage, mode);
  encounter.edge = edge;
  battle.pvpStageObj = actual;
  battle.liveDuel = false;
  encounter.active = true;
  encounter.elite = elite;
  encounter.firstStrike = firstStrike;
  encounter.stun = 0;
  encounter.difficulty = mode;
  encounter.onReturn = onReturn;
  preloadAndLaunchBattle(actual);
}

export function startTower(): void {
  if (!save.hellCleared?.[1] || encounter.active || battle.active) return;
  const stage = towerStage((save.towerBest || 0) + 1);
  startEncounterBattle(stage, false, (won, home) => {
    if (won && !home) startTower();
    else showScreen('lobbyScreen');
  });
}

function winTower(stage: StageDef, floor: number): void {
  battle.active = false;
  SFX.victory();
  playBgm('victory', { crossfade: true });
  save.towerBest = floor;
  const loot = towerLoot(floor);
  save.loot ??= {};
  save.loot.enh_stone = (save.loot.enh_stone || 0) + loot.stones;
  if (loot.stars) save.loot.star_frag = (save.loot.star_frag || 0) + loot.stars;
  save.bossCores = (save.bossCores || 0) + loot.cores;
  save.coins += stage.coins;
  save.xp += stage.xp;
  const before = save.level;
  while (save.xp >= xpToNext(save.level)) {
    save.xp -= xpToNext(save.level);
    save.level++;
  }
  bumpQuest('win');
  persistSave();
  const next = towerStage(floor + 1);
  const summitRank = SUMMIT_FLOORS.indexOf(floor);
  const unlocks: string[] = RUNES.filter(r => r.floor === floor).map(r => r.name);
  if (floor === SPECIAL_FLOOR) unlocks.push(SPECIALS[save.classId].name);
  if (slotFloors.includes(floor)) unlocks.push('Rune slot');
  document.getElementById('winStars')!.textContent = '';
  document.getElementById('winTitle')!.textContent = floorName(floor) + ' CLEARED';
  document.getElementById('winPerkWrap')!.style.display = 'none';
  document.getElementById('winRewards')!.innerHTML = `
    <div class="win-summary-row"><b>+${stage.coins}\u00a0G</b><b>+${stage.xp} XP</b></div>
    <div class="win-loot-pill">${loot.label}</div>
    ${save.level > before ? '<b>LEVEL UP! LV.' + save.level + '</b>' : ''}
    ${unlocks.length ? '<div>Cabin > ' + (floor === SPECIAL_FLOOR ? 'Skills' : 'Runes') + ': ' + unlocks.join(' + ') + '</div>' : ''}
    ${floor === SUMMIT ? '<b>INFINITY UNLOCKED</b>' : ''}
    ${summitRank >= 0 ? `<div>Forge LV.10: +${16 + summitRank}${summitRank === 0 ? ' and 3 blueprints' : ''}</div>` : ''}
    <div>Next: ${next.boss} · HP ${next.hp}</div>
    <div>Progress saved. Start each floor at full HP.</div>`;
  const btn = document.getElementById('btnWinNext')!;
  btn.style.display = 'inline-flex';
  btn.textContent = floorName(floor + 1);
  document.getElementById('btnWinLobby')!.textContent = 'CAMP';
  openWinModal();
}

function finishEncounter(won: boolean, home = false): void {
  const cb = encounter.onReturn;
  encounter.active = false;
  encounter.difficulty = 'normal';
  encounter.firstStrike = false;
  encounter.edge = undefined;
  encounter.stun = 0;
  encounter.onReturn = null;
  battle.pvpStageObj = null;
  cb?.(won, home);
}

/** PATCH 254: the clock of a timed fight, a slim strip between the plates and the stage. */
function drawHurry(sObj: StageDef | null | undefined): void {
  const h = battle.pvpOpponent ? undefined : sObj?.hurry, bar = document.getElementById('hurryBar');
  const cls = `raid-bar hurry-bar${h ? ' on' : ''}${h && h.left < 15 ? ' waking' : ''}`;
  if (bar && bar.className !== cls) bar.className = cls;
  if (!h) return;
  setText(document.getElementById('hurryName'), h.label);
  setStyle(document.getElementById('hurryFill'), 'width', `${Math.round(h.left / h.total * 100)}%`);
  setText(document.getElementById('hurryTxt'), h.left > 0 ? `${Math.ceil(h.left)} SECONDS LEFT` : `${h.out}: WIN FOR THE LOOT`);
}

/** What this victory put into the bag, as tiles: picture, count, name (PATCH 274). */
let lootBefore: Record<string, number> = {};
function lootTiles(): string {
  const got = Object.entries(save.loot || {}).map(([id, n]) => ({ id, n: n - (lootBefore[id] || 0) })).filter(x => x.n > 0 && LOOT_BY_ID[x.id]);
  return got.length ? `<div class="loot-tiles">${got.map(x => `<span class="loot-tile"><i>${materialIcon(x.id, LOOT_BY_ID[x.id].icon)}<em>x${x.n}</em></i>${LOOT_BY_ID[x.id].name}</span>`).join('')}</div>` : '';
}

/** Same economy for puzzle victories and map kills. Caller persists the outcome. */
function grantWildRewards(sObj: StageDef, elite: boolean, difficulty: Difficulty) {
  if (wildFoe(sObj.type)) bumpQuest('wild_spark');
  if (realmFoe(sObj.type)) bumpQuest('realm_foe');
  const gateMults = getGateRewardMults(save.facilities?.gate || 1);
  const rewardCoins = Math.round(sObj.coins * gateMults.coin * (1 + dollHelp(save).coins / 100));
  const rewardXp = Math.round(sObj.xp * gateMults.xp * (1 + (farmHelp(save.farm).xp + dollHelp(save).xp) / 100));
  const drops: string[] = [];
  const nDrops = elite ? 3 : 1 + (Math.random() < 0.4 ? 1 : 0);
  if (!save.loot) save.loot = {};
  for (let i = 0; i < nDrops; i++) {
    const d = rollLoot(sObj.zone, elite ? 0.25 : 0.05);
    save.loot[d.id] = (save.loot[d.id] || 0) + 1;
    drops.push(`${d.icon} ${d.name}`);
  }
  const wild = rollSeed(save.farm, elite, sObj.isBoss);
  if (wild) { save.loot[wild] = (save.loot[wild] || 0) + 1; drops.push(`🌿 ${LOOT_BY_ID[wild].name}`); }
  if (rollEgg(save, elite, sObj.isBoss)) { save.loot.dream_egg = (save.loot.dream_egg || 0) + 1; drops.push('🌿 Dream Egg'); }
  const doll = rollDoll(save, sObj.isBoss);
  if (doll) drops.push(`🎁 ${doll.name} the helper doll! (Shop > DOLLS)`);
  const stones = rollStoneDrop(elite, sObj.isBoss);
  if (stones) {
    save.loot.enh_stone = (save.loot.enh_stone || 0) + stones;
    drops.push(`🪨 Enhance Stone x${stones}`);
  }
  const gear = rollGearDrop(sObj.zone, elite, sObj.isBoss, sObj.id, difficulty);
  let gearHtml = '';
  if (gear) {
    const it = ITEMS[gear.id];
    const r = itemRarity(gear.id);
    gearHtml = `<div class="win-loot-pill gear-drop" style="border-color:${RARITY_COLOR[r]};"><canvas class="px gear-preview" style="--rim:${RARITY_COLOR[r]}" data-reward="${gear.id}"></canvas><span><b style="color:${RARITY_COLOR[r]};">${r.toUpperCase()}</b> ${it.name}<small>${gear.dup ? `You own it already: 🪨 x${gear.stones}` : 'NEW GEAR! Put it on in the Cabin'}</small></span></div>`;
    if (!gear.dup && RARITY_ORDER[r] >= 2) setTimeout(() => SFX.win(), 700);
  }
  save.coins += rewardCoins;
  save.gems += sObj.gems;
  const prevLv = save.level;
  save.xp += rewardXp;
  while (save.xp >= xpToNext(save.level)) {
    save.xp -= xpToNext(save.level);
    save.level++;
  }
  return { rewardCoins, rewardXp, drops, gearHtml, prevLv, gearName: gear ? ITEMS[gear.id].name : '' };
}

export function grantQuickKill(stage: StageDef): { coins: number; xp: number; items: string[]; levelUp: boolean } {
  // Defense in depth: only normal, non-boss Wilds encounters invoke this.
  if (stage.isBoss) throw new Error('Cannot quick-kill a boss');
  if (!save.questStats) save.questStats = { wins: 0, combos: 0 };
  save.questStats.wins++;
  const r = grantWildRewards(stage, false, 'normal');
  return { coins: r.rewardCoins, xp: r.rewardXp, items: [...r.drops, ...(r.gearName ? [r.gearName] : [])], levelUp: save.level > r.prevLv };
}

function handleEncounterWin(sObj: StageDef): void {
  battle.active = false;
  SFX.victory();
  playBgm('victory', { crossfade: true });
  save.currentHp = Math.max(1, Math.round(battle.playerHp));
  const mode = encounter.difficulty;
  let coresWon = 0;
  if (sObj.isBoss) {
    // Separate Hell and Hard clears; Normal stars and campaign flags remain untouched.
    if (mode === 'hell') {
      if (!save.hellCleared) save.hellCleared = {};
      coresWon = save.hellCleared[sObj.zone] ? 1 : 3;
      save.hellCleared[sObj.zone] = true;
    } else if (mode === 'hard') {
      if (!save.hardCleared) save.hardCleared = {};
      coresWon = save.hardCleared[sObj.zone] ? 1 : 2;
      save.hardCleared[sObj.zone] = true;
    } else {
      coresWon = save.stars[sObj.id] ? 1 : 2;
      const hp = battle.playerHp / battle.playerMaxHp;
      save.stars[sObj.id] = Math.max(save.stars[sObj.id] || 0, hp > 0.65 ? 3 : hp > 0.3 ? 2 : 1);
      if (sObj.id === FINAL_STAGE_ID) save.clearedCampaign = true;
    }
    save.bossCores = (save.bossCores || 0) + coresWon;
  }
  if (!save.questStats) save.questStats = { wins: 0, combos: 0 };
  save.questStats.wins++;
  save.currentHp = Math.min(battle.playerMaxHp, Math.round((save.currentHp || 1) + (battle.playerMaxHp * dollHelp(save).heal) / 100));
  if (save.farm) { farmWin(save, save.deck); save.currentHp = Math.min(battle.playerMaxHp, Math.round((save.currentHp || 1) + (battle.playerMaxHp * farmHelp(save.farm).heal) / 100)); };
  const ripened = farmRun.ripe;
  farmRun.ripe = 0;
  bumpQuest('win');
  if (encounter.elite) bumpQuest('elite');
  const { rewardCoins, rewardXp, drops, gearHtml, prevLv } = grantWildRewards(sObj, encounter.elite, encounter.difficulty);
  if (sObj.trial && save.expedition) {
    // Commit the consumed site with the loot, even if the victory screen is reloaded.
    save.expedition.used.push(sObj.trial.site);
    save.loot ??= {};
    save.loot.star_frag = (save.loot.star_frag || 0) + 1;
    drops.push('Star Fragment +1');
    bumpQuest('local_site');
    bumpQuest('trial_win');
  }
  persistSave();

  const hpPct = battle.playerHp / battle.playerMaxHp;
  const winStars = document.getElementById('winStars');
  const winTitle = document.getElementById('winTitle');
  const winRewards = document.getElementById('winRewards');
  const winPerks = document.getElementById('winPerks');
  const nextBtn = document.getElementById('btnWinNext');
  if (winStars) winStars.innerHTML = '';
  if (winTitle) {
    winTitle.classList.toggle('two', save.level <= prevLv);
    winTitle.textContent = save.level > prevLv ? `★ LEVEL UP! LV.${prevLv} → LV.${save.level}` : `VICTORY!\n${sObj.boss}`;
  }
  if (winRewards) {
    winRewards.innerHTML = `
      <div class="win-summary-row"><span>❤️ HP LEFT</span><b>${Math.round(battle.playerHp)}/${battle.playerMaxHp}</b></div>
      <div style="font-size:12.5px; color:${hpPct < 0.4 ? 'var(--berry-d)' : 'var(--ink-muted)'}; font-weight:700;">${hpPct < 0.4 ? '⚠️ HP is low! Find a campfire, or walk to a warp stone to go home and rest' : sObj.opening ? 'The village has seen you fight!' : 'Remaining HP carries over while you explore'}</div>
      <div class="win-summary-row"><span>💰 COINS</span><b style="color:var(--gold-d);">+${rewardCoins}\u00a0G</b></div>
      <div class="win-summary-row"><span>✨ XP (LV.${save.level})</span><b style="color:var(--sage-d);">+${rewardXp} XP (${save.xp}/${xpToNext(save.level)})</b></div>
      ${lootTiles()}
      ${gearHtml}
      ${ripened ? `<div class="win-loot-pill">🌿 FARM: ${ripened} crop${ripened > 1 ? 's are' : ' is'} ripe now</div>` : ''}
      ${coresWon ? `<div class="win-loot-pill">💠 BOSS CORE +${coresWon} : makes your ULT stronger</div>` : ''}
      ${save.level > prevLv ? `<div class="win-loot-pill" style="background:#f4e7c9;">🌟 +${save.level - prevLv} SKILL POINT${save.level - prevLv > 1 ? 'S' : ''}! Spend it in Cabin → SKILLS</div>` : ''}`;
    const icon = winRewards.querySelector<HTMLCanvasElement>('[data-reward]');
    if (icon) drawItemIcon16(icon, icon.dataset.reward!);
  }
  if (winPerks) winPerks.innerHTML = '';
  const perkWrap = document.getElementById('winPerkWrap');
  if (perkWrap) perkWrap.style.display = 'none';
  uiFlags.nextStagePerk = null;
  if (nextBtn) {
    nextBtn.style.display = 'inline-flex';
    nextBtn.textContent = mode === 'normal' && sObj.id === FINAL_STAGE_ID && !save.endingSeen ? 'CONTINUE STORY' : '🧭 KEEP EXPLORING';
  }
  const lobbyBtn = document.getElementById('btnWinLobby');
  if (lobbyBtn) lobbyBtn.style.display = 'none'; // going home is a walk to a warp stone or the gate (PATCH 324)
  if (sObj.opening && nextBtn) nextBtn.textContent = '🏠 TO THE VILLAGE';
  openWinModal();
  hydrateAllIcons();
}

export function startBattle(stageId: number): void {
  encounter.active = false;
  const lb = document.getElementById('btnWinLobby');
  if (lb) lb.textContent = 'BACK TO CAMP';
  battle.pvpOpponent = null;
  battle.pvpStageObj = null;
  battle.liveDuel = false;
  const sObj = STAGES.find(s => s.id === stageId) || STAGES[0];
  preloadAndLaunchBattle(sObj);
}

function launchBattleInternal(sObj: StageDef): void {
  document.getElementById('btnWinLobby')!.style.display = '';
  ensureAudio();
  SFX.click();
  const isPvp = !!battle.pvpOpponent;
  const st = getPlayerStats(isPvp);
  // a cooked meal lends its passive for a few fights (PATCH 268)
  const meal = !isPvp && (save.meal?.left || 0) > 0 ? mealOf(save.meal!.id) : undefined;
  encounter.meal = '';
  if (meal) {
    const left = --save.meal!.left;
    encounter.meal = `${meal.name.toUpperCase()}${left ? '' : ': LAST FIGHT'}`;
    if (!left) delete save.meal;
    if (meal.kind === 'bloodPact' && (setCounts().krampus || 0) < 2) { st.maxHp = Math.round(st.maxHp * 0.75); st.atk = Math.round(st.atk * 1.3); st.mag = Math.round(st.mag * 1.3); }
    const boost = feastOf(meal.id)?.boost;
    if (boost) { const up = (v: number, p = 0): number => Math.round(v * (1 + p / 100)); st.maxHp = up(st.maxHp, boost.hp); st.atk = up(st.atk, boost.atk); st.mag = up(st.mag, boost.atk); st.def = up(st.def, boost.def); }
    persistSave();
  }
  const hasMealBuff = !isPvp && !!save.mealBuff;
  const boostedMaxHp = hasMealBuff ? Math.round(st.maxHp * 1.12) : st.maxHp;
  const startHp = sObj.towerFloor || battle.raid ? boostedMaxHp : isPvp
    ? st.maxHp
    : hasMealBuff
      ? boostedMaxHp
      : Math.max(1, Math.min(boostedMaxHp, save.currentHp ?? boostedMaxHp));
  if (hasMealBuff) {
    save.mealBuff = false;
    persistSave();
  }

  battle.active = true;
  autoFightEnd(); // the button comes back after FIGHT, if this fight allows it
  battle.stageId = sObj.id;
  battle.phase = 'PUZZLE';
  battle.bossActing = false;
  battle.playerMaxHp = boostedMaxHp;
  battle.playerHp = startHp;
  battle.playerAtk = hasMealBuff ? Math.round(st.atk * 1.12) : st.atk;
  setArena(sObj,isPvp);
  const skin = prepareBoard();
  if (!isPvp && skin === 'wyrm') battle.playerAtk++;
  battle.playerDef = st.def + (!isPvp && skin === 'astral' ? 1 : 0);
  battle.playerMag = st.mag;
  battle.playerCrit = st.crit;
  battle.playerCritMult = st.critMult;
  battle.playerSpd = st.spd;
  const gateMults = getGateRewardMults(save.facilities?.gate || 1);
  const cabinLv = Math.max(1, Math.min(8, save.facilities?.cabin || 1));
  const cabinSkillStart = [0, 0, 0, 0, 10, 15, 20, 28, 35][cabinLv] || 0;
  // Gate LV.5-8 grants an opening head start on the normal-attack charge
  battle.playerAtb = Math.min(60, gateMults.startAtb);
  battle.atkCharge = (battle.playerAtb / 100) * CLASSES[save.classId].atkNeed;
  battle.skillCtr = {};
  battle.boardReady = true;
  battle.playerHasteTimer = 0;
  battle.playerSlowTimer = 0;
  battle.playerShield = isPvp ? 0 : Math.round((boostedMaxHp * (farmHelp(save.farm).shield + dollHelp(save).shield)) / 100);
  gearSetBattleStart(meal?.kind);
  const hpRatioStart = battle.playerHp / Math.max(1, battle.playerMaxHp);
  battle.playerStage = hpRatioStart <= 0.25 ? 3 : hpRatioStart <= 0.55 ? 2 : hpRatioStart <= 0.8 ? 1 : 0;

  battle.bossMaxHp = sObj.hp;
  battle.bossHp = sObj.hp;
  battle.bossAtk = sObj.atk;
  battle.bossSpd = sObj.atbSpeed;
  battle.bossAtb = 0;
  battle.miracleUsed = false;
  battle.bossShield = 0;
  battle.bossStage = 0;
  battle.bossDef = 0;
  battle.bossEnraged = false;
  battle.bossFrozen = false;
  battle.bossFreezeTimer = 0;
  encounter.stun = 0;
  const struck = encounter.active && encounter.firstStrike && !isPvp;
  encounter.gauge = struck ? FIRST_STRIKE_ULT : 0;
  if (struck) {
    const def = Math.min(0.65, 0.14 + (sObj.zone - 1) * 0.10 + (sObj.isBoss ? 0.12 : 0.04));
    const hit = Math.max(8, Math.round(st.atk * (1 - def)));
    battle.bossHp = Math.max(1, sObj.hp - hit);
    encounter.stun = 3;
    encounter.firstStrike = false;
  }
  // what the hero did in the guardian's room before the fight (PATCH 235)
  if (encounter.active && !isPvp && encounter.edge) {
    battle.bossHp = Math.max(1, battle.bossHp - Math.round(sObj.hp * (encounter.edge.hp || 0)));
    encounter.stun += encounter.edge.stun || 0;
  }
  resetFreezeFx();
  resetHighClass();
  resetUltBoard();
  battle.bossChillTimer = 0;
  battle.bossIntentIdx = 0;
  phys.lockedCols.fill(0);
  phys.hazMoveIdx = 0;
  resetHazardPlan();
  { const bc = document.getElementById('bBossCanvas'); if (bc) { delete bc.dataset.bossKey; bc.classList.remove('crumbled'); const reach = bc.nextElementSibling as HTMLElement | null; if (reach?.classList.contains('hero-reach')) { reach.style.display = 'none'; delete bc.dataset.heroKey; } } } // no rival's weapon left floating // new fight: repaint the enemy
  if (battle.raid) onRaidBattleInit();
  if (battle.liveDuel) {
    // LIVE duel: both players get the PvP avatar HP pool (strikes are tuned for it), always full
    battle.playerMaxHp = duelHpPool();
    battle.playerHp = battle.playerMaxHp;
    battle.playerStage = 0;
    onDuelBattleInit();
    document.getElementById('exploreModal')?.classList.remove('open'); // PK: the map's "attacks you" card
    const again = document.querySelector('#loseModal .btn-berry');
    if (again) again.textContent = wildsDuel.back ? '🌲 BACK TO THE MAP' : '⚔️ TRY AGAIN';
  }
  const camp = document.querySelector<HTMLElement>('#loseModal button:not(.btn-berry)');
  if (camp) camp.style.display = wildsDuel.back ? 'none' : ''; // a fight on the map only leads back to the map
  if (avatarDuel()) {
    document.getElementById('exploreModal')?.classList.remove('open');
    const again = document.querySelector('#loseModal .btn-berry');
    if (again) again.textContent = '🌲 BACK TO THE MAP';
  }
  activeContextHint = null;
  tutorialWaitingAction = null;

  // PvE keeps what the last fight left (0 on leaving the village); the Cabin's head start is the least it can be. Arena fights start as before.
  battle.skillGauge = Math.min(100, battle.pvpOpponent || battle.raid ? 35 + cabinSkillStart : Math.max(outing.ult, cabinSkillStart + farmHelp(save.farm).ult + dollHelp(save).ult) + encounter.gauge);
  battle.swing = false;
  battle.dropsUsed = 0;
  battle.light = 0;
  battle.turnDmg = 0;
  battle.turnHeal = 0;
  battle.turnShield = 0;
  battle.turnCombo = 0;
  battle.turnColors = [];
  battle.dropChain = 0;
  battle.turnCritBonus = 0;
  battle.dashRush = false;
  battle.turnCount = 1;

  if (uiFlags.nextStagePerk) {
    const pk = PERKS.find(p => p.id === uiFlags.nextStagePerk);
    if (pk) pk.apply(battle);
    uiFlags.nextStagePerk = null;
  }

  // Apply consumable buffs purchased from Camp Item Shop!
  if (save.activeBuffs.length > 0) {
    const shopLv = save.facilities?.shop || 0;
    for (const bid of save.activeBuffs) {
      if (bid === 'buff_cocoa') {
        battle.skillGauge = Math.min(100, battle.skillGauge + 35);
        battle.playerShield += 25;
      } else if (bid === 'buff_haste') {
        battle.playerHasteTimer = Math.max(battle.playerHasteTimer, 8.0);
      } else if (bid === 'buff_crit') {
        battle.playerCrit = Math.min(92, battle.playerCrit + 15);
      } else if (bid === 'buff_royal') {
        battle.playerAtk = Math.round(battle.playerAtk * 1.2);
        battle.playerShield += 40;
        battle.playerHasteTimer = Math.max(battle.playerHasteTimer, 10.0);
      } else if (bid === 'buff_aegis') {
        battle.playerShield += 65;
      } else if (bid === 'buff_starfury') {
        battle.playerAtk = Math.round(battle.playerAtk * 1.3);
        battle.playerMag = Math.round(battle.playerMag * 1.3);
        battle.playerCrit = Math.min(95, battle.playerCrit + 10);
      } else if (bid === 'buff_elixir') {
        battle.skillGauge = 100;
        battle.playerShield += 50;
        battle.playerHasteTimer = Math.max(battle.playerHasteTimer, 10.0);
      }
      if (shopLv >= 8) {
        battle.playerShield += 30; // Shop LV.8 Royal Market bonus!
      }
    }
    save.activeBuffs = [];
    persistSave();
  }

  clearStageSplatter();
  battle.tutorialPaused = true; // Pause ATB & drops during preload + READY... FIGHT!
  battleStartTime = performance.now();
  battleCombosStart = save.questStats?.combos || 0;

  playBgm('battle_calm');
  document.getElementById('battleStage')?.classList.toggle('chibi-stage', !battle.pvpOpponent && isChibi(sObj));
  drawHurry(sObj);
  document.getElementById('battleStage')?.classList.toggle('realm-stage', !battle.pvpOpponent && sObj.zone > 5);
  showScreen('battleScreen');

  setTimeout(async () => {
    resizeBattleCanvas();
    resetGrid();
    spawnTurnEnemyObstacles(sObj.id, true);
    // quest perk Opening Star (PATCH 122): a ready Star Bomb in the bottom middle (not in live duels)
    if (hasPerk('opening_star') && !battle.liveDuel) {
      const col = [2, 3, 1, 4, 0, 5].find(c => getDropRow(c) >= ROWS - 3);
      if (col !== undefined) {
        const row = getDropRow(col);
        phys.grid[row][col] = { id: phys.nextUid++, kind: 'star_bomb', animY: -(row + 1.5) * phys.cellSize, animVy: 55, impactT: 0.9, tiltDir: 1 };
      }
    }
    updateBattleHUD();
    await curtainUp();
    if (!battle.active) return;
    if (battle.liveDuel || avatarDuel()) {
      void runReadyFightIntro(sObj); // no dialogue: on the map there is no ceremony, and in a live duel the other player is already playing
    } else if (battle.pvpOpponent) {
      const opp = battle.pvpOpponent;
      playStorySequence(
        null,
        getPvpPreBattleStory(save.name, save.classId, opp.name, opp.classId, opp.rating),
        () => {
          if (battle.active) void runReadyFightIntro(sObj);
        }
      );
    } else {
      const story = sObj.towerFloor || battle.raid || dev.training ? null : getPreBattleStory(sObj.id, save.name, save.classId);
      if (story) {
        playBgm('story', { crossfade: true });
        playStorySequence(story.replayable ? null : story.id, story.steps, () => {
          if (battle.active) {
            playBgm('battle_calm', { crossfade: true });
            void runReadyFightIntro(sObj);
          }
        });
      } else {
        void runReadyFightIntro(sObj);
      }
    }
  }, 20);
}

let battleStartTime = 0;
let battleCombosStart = 0;

async function runReadyFightIntro(sObj: StageDef): Promise<void> {
  const ov = document.getElementById('readyFightOverlay');
  const sub = document.getElementById('rfSub');
  const main = document.getElementById('rfMain');

  // Preload Hero & Opponent Cut-In PNGs during the READY... beat so there is ZERO lag mid-fight!
  const oppCutInPath = battle.pvpOpponent
    ? getCutInAssetPath(battle.pvpOpponent.classId, 0)
    : getBossCutInAssetPath(sObj, 0);
  const preloadPromise = Promise.all([
    preloadSprite(UNIT_SHEET),
    preloadSprite(OBSTACLE_SHEET),
    preloadSprite(getCutInAssetPath(save.classId, 0)),
    preloadSprite(oppCutInPath),
    preloadSfxPack()
  ]);

  if (ov && sub && main) {
    sub.textContent = battle.pvpOpponent
      ? wildsDuel.back ? `⚔️ WILDS DUEL • VS ${battle.pvpOpponent.name}` : `⚔️ PVP ARENA • VS ${battle.pvpOpponent.name} (ELO ${battle.pvpOpponent.rating})`
      : battle.raid ? `BOSS RAID • ${save.name} + ${raid.mate?.name ?? ''}` : sObj.opening ? `YOUR FIRST FIGHT • ${sObj.boss}` : sObj.towerFloor ? `FROST TOWER • ${floorName(sObj.towerFloor)}` : `STAGE ${sObj.id} • VS ${sObj.boss}`;
    measureHeads();
    main.textContent = 'READY...';
    main.classList.remove('rf-fight');
    ov.classList.add('show');
    await painted(); // the word is seen, then the drum
    SFX.ready();
  }

  // Wait for both preload and a clear ~1.8s READY... beat so players see READY -> FIGHT!
  await Promise.all([
    Promise.race([preloadPromise, sleep(1400)]),
    sleep(1800)
  ]);

  if (!battle.active) {
    ov?.classList.remove('show');
    return;
  }

  if (ov && main) {
    main.textContent = 'FIGHT!!';
    main.classList.add('rf-fight');
    // Re-trigger pop animation
    main.style.animation = 'none';
    void main.offsetWidth;
    main.style.animation = '';
    await painted();
    SFX.fight();
  }

  await sleep(1100);
  ov?.classList.remove('show');
  if (!battle.active) return;
  autoFightStart(encounter.active && !encounter.elite && !sObj.isBoss && !sObj.captain && !sObj.trial && !sObj.towerFloor && !sObj.hurry && !battle.pvpOpponent && !battle.liveDuel && !battle.raid && !sObj.opening);
  if (encounter.meal) { showToast(`🍲 ${encounter.meal}`); encounter.meal = ''; }
  if (encounter.active && encounter.gauge) { spawnFloat(`+${encounter.gauge}% ULT`, false, 'dmg-magic'); encounter.gauge = 0; }

  if (!save.seenTutorial && !battle.liveDuel && !battle.raid) {
    handleTutorialEvent('start');
  } else {
    tutorialStep = -1;
    battle.tutorialPaused = false;
    renderTutorialCoach();
  }
}

/** Victory pose art for classes that have a full pose set (archer crouch / scythe ice-throne). */
function showWinPose(sObj?: StageDef): void {
  const img = document.getElementById('winPose') as HTMLImageElement | null;
  if (!img) return;
  // Beaten boss with a pose set: SFW shows the defeated (armored, hurt) pose; 18+ shows a bonus pose.
  const bset = sObj?.artId && !battle.pvpOpponent ? BOSS_POSE_SETS[sObj.artId] : undefined;
  if (bset && sObj?.artId) {
    img.src = bossPosePath(sObj.artId, isAdultMode() ? bset.bonus[Math.floor(Math.random() * bset.bonus.length)] : bset.hurt[0]);
    img.style.display = 'block';
    return;
  }
  const cls = save.classId || '';
  if (!HERO_POSE_SETS[cls]) { img.style.display = 'none'; return; }
  img.onerror = () => { img.style.display = 'none'; }; // never leave an empty stage
  img.src = heroPosePath(cls, 'cut_win');
  img.style.display = 'block';
}

const DUEL_DAILY = 5;

function keepGauge(): void {
  if (!battle.pvpOpponent && !battle.raid) outing.ult = battle.skillGauge;
}

export function handleWin(sObj: StageDef): void {
  markXp();
  if (autoPlayed()) bumpQuest('auto_win');
  autoFightEnd();
  lootBefore = { ...save.loot };
  keepGauge();
  if (battle.raid && !battle.active) return; // my strike and the partner's message can both report the win
  if (sObj.trial && (!encounter.active || sObj !== battle.pvpStageObj ||
      save.expedition?.seed !== sObj.trial.seed || save.expedition.used.includes(sObj.trial.site))) return;
  if (sObj.towerFloor && (!battle.active || !encounter.active || sObj !== battle.pvpStageObj ||
      sObj.towerFloor !== (save.towerBest || 0) + 1)) return;
  showWinPose(sObj);
  const perkWrap0 = document.getElementById('winPerkWrap');
  if (perkWrap0) perkWrap0.style.display = '';
  if (battle.raid) return winRaid(sObj);
  if (encounter.active && !battle.pvpOpponent) {
    if (sObj.towerFloor) return winTower(sObj, sObj.towerFloor);
    handleEncounterWin(sObj);
    return;
  }
  battle.active = false;
  SFX.victory();
  playBgm('victory', { crossfade: true });
  const isPvp = !!battle.pvpOpponent;
  const opp = battle.pvpOpponent;
  const hpPct = battle.playerHp / battle.playerMaxHp;
  const stars = hpPct > 0.65 ? 3 : hpPct > 0.3 ? 2 : 1;
  if (!isPvp && sObj.isBoss) save.bossCores = (save.bossCores || 0) + (save.stars[sObj.id] ? 1 : 2);
  if (!isPvp) {
    save.stars[sObj.id] = Math.max(save.stars[sObj.id] || 0, stars);
    save.currentHp = Math.max(1, Math.round(battle.playerHp));
  }
  if (!save.questStats) save.questStats = { wins: 0, combos: 0 };
  save.questStats.wins++;
  bumpQuest(isPvp ? 'pvp' : 'win');

  const pvpResult = isPvp && opp && !battle.liveDuel && !avatarDuel() ? recordPvpMatchResult(opp, true) : null; // friend duels never touch ELO

  const gateLv = save.facilities?.gate || 1;
  const gateMults = getGateRewardMults(gateLv);
  const tavernWinBonus = (save.facilities?.tavern || 0) >= 8 ? 25 : 0;
  // LIVE friend duel: half rewards, no gems / loot, only the first DUEL_DAILY wins per day pay (anti-farming)
  // an avatar met in the Wilds pays in full, from the same five daily wins
  const ghost = isPvp && avatarDuel(), live = battle.liveDuel || ghost;
  if (ghost) wildsDuel.won = true;
  let liveMult = 0;
  if (live) {
    const today = new Date().toISOString().slice(0, 10);
    if (!save.duelDay || save.duelDay.d !== today) save.duelDay = { d: today, n: 0 };
    if (save.duelDay.n < DUEL_DAILY) { save.duelDay.n++; liveMult = ghost ? 1 : 0.5; }
  }
  const rewardCoins = live
    ? Math.round(sObj.coins * liveMult)
    : isPvp
    ? sObj.coins + (pvpResult && pvpResult.streak >= 3 ? 35 : 0) + tavernWinBonus
    : Math.round(sObj.coins * gateMults.coin) + tavernWinBonus;
  const rewardXp = live ? Math.round(sObj.xp * liveMult) : isPvp ? sObj.xp : Math.round(sObj.xp * gateMults.xp);
  const rewardGems = live ? 0 : sObj.gems;

  // Roll a guaranteed Loot Drop so every victory feels exciting!
  const lootPool: { label: string; apply: () => void }[] = [
    {
      label: '🎁 DROP: Pastel Warm Cocoa (ready for next stage!)',
      apply: () => {
        if (!save.activeBuffs.includes('buff_cocoa')) save.activeBuffs.push('buff_cocoa');
        else save.coins += 35;
      }
    },
    {
      label: '🎁 DROP: ATB Haste Potion (ready for next stage!)',
      apply: () => {
        if (!save.activeBuffs.includes('buff_haste')) save.activeBuffs.push('buff_haste');
        else save.coins += 45;
      }
    },
    {
      label: `🎁 DROP: Coin Pouch (+${35 + (isPvp ? (opp?.level || 1) * 8 : sObj.id * 12)}\u00a0G)`,
      apply: () => {
        save.coins += 35 + (isPvp ? (opp?.level || 1) * 8 : sObj.id * 12);
      }
    },
    {
      label: '🎁 DROP: Pure Snow Gem (+1 gem)',
      apply: () => {
        save.gems += 1;
      }
    }
  ];
  const loot = live
    ? { label: liveMult > 0 ? `${ghost ? '⚔️ Wilds duel reward' : '🤝 Friendly duel reward'} ${save.duelDay!.n}/${DUEL_DAILY} today${ghost ? '' : ' (half pay)'}` : `🤝 Today's ${DUEL_DAILY} paid wins are used up`, apply: () => undefined }
    : lootPool[Math.floor(Math.random() * lootPool.length)];
  loot.apply();

  save.coins += rewardCoins;
  save.gems += rewardGems;
  const prevLv = save.level;
  save.xp += rewardXp;

  let lvUp = false;
  while (save.xp >= xpToNext(save.level)) {
    save.xp -= xpToNext(save.level);
    save.level++;
    lvUp = true;
  }
  persistSave();

  const elapsedSec = Math.max(1, Math.round((performance.now() - battleStartTime) / 1000));
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const timeTxt = mins > 0 ? `${mins}m ${secs}s` : `${secs} sec`;
  const combosDone = Math.max(0, (save.questStats?.combos || 0) - battleCombosStart);
  const xpPct = Math.min(100, Math.round((save.xp / xpToNext(save.level)) * 100));

  const winStars = document.getElementById('winStars');
  const winTitle = document.getElementById('winTitle');
  const winRewards = document.getElementById('winRewards');
  const winPerks = document.getElementById('winPerks');
  const nextBtn = document.getElementById('btnWinNext');

  if (winStars) {
    winStars.innerHTML = [1, 2, 3].map(n =>
      `<canvas class="px ic-12-2x" data-icon="${n <= stars ? 'star' : 'star_empty'}" width="12" height="12"></canvas>`
    ).join('');
  }
  if (winTitle) {
    winTitle.textContent = isPvp && opp
      ? `🏆 PvP VICTORY: ${opp.name}!`
      : lvUp
        ? `★ LEVEL UP! LV.${prevLv} → LV.${save.level}`
        : `STAGE ${sObj.id} CLEARED: ${sObj.boss}!`;
  }
  if (winRewards) {
    const eloRow = pvpResult
      ? `<div class="win-summary-row" style="background:rgba(223,185,110,0.22); padding:3px 6px; border-radius:2px;">
          <span>🏆 PvP ELO RANK</span>
          <b style="color:var(--sage-d);">${pvpResult.oldRating} → ${pvpResult.newRating} (+${pvpResult.delta})${pvpResult.streak >= 2 ? ` 🔥x${pvpResult.streak}` : ''}</b>
        </div>`
      : '';
    winRewards.innerHTML = `
      ${eloRow}
      <div class="win-summary-row"><span>⏱️ TIME: <b>${timeTxt}</b></span><span>💥 COMBOS: <b>${combosDone}</b> • ❤️ <b>${isPvp ? `${Math.ceil(battle.playerHp / Math.max(1, battle.playerMaxHp) * 100)}%` : `${Math.round(battle.playerHp)}/${battle.playerMaxHp}`}</b></span></div>
      ${!isPvp ? `<div style="font-size:12.5px; color:${hpPct < 0.65 ? 'var(--berry-d)' : 'var(--ink-muted)'}; font-weight:700;">${hpPct < 0.65 ? '⚠️ Remaining HP carries over! Rest at the village or eat a meal to recover' : '❤️ Remaining HP carries over to the next stage'}</div>` : ''}
      <div class="win-summary-row"><span>💰 COIN REWARD</span><b style="color:var(--gold-d);">+${rewardCoins}\u00a0G ${!isPvp && gateLv > 1 ? `(Gate LV.${gateLv})` : ''}</b></div>
      ${rewardGems ? `<div class="win-summary-row"><span>💎 SNOW GEMS</span><b style="color:var(--frost-d);">+${rewardGems} gems</b></div>` : ''}
      <div class="win-summary-row"><span>✨ EXPERIENCE (LV.${save.level})</span><b style="color:var(--sage-d);">+${rewardXp} XP (${save.xp}/${xpToNext(save.level)})</b></div>
      <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${xpPct}%; background-color:var(--sage);"></div></div>
      <div class="win-loot-pill">${loot.label}</div>
      ${lvUp ? `<div class="win-loot-pill" style="background:#f4e7c9;">🌟 +${save.level - prevLv} SKILL POINT${save.level - prevLv > 1 ? 'S' : ''}! Spend it in Cabin → SKILLS</div>` : ''}
    `;
  }

  uiFlags.nextStagePerk = null;
  // the roguelike buff only carries into the next campaign stage: none after PvP (user feedback)
  if (isPvp && perkWrap0) perkWrap0.style.display = 'none';
  if (winPerks && !isPvp) {
    winPerks.innerHTML = PERKS.map(p =>
      `<button class="perk-btn" onclick="pickPerk('${p.id}', this)">${p.label}</button>`
    ).join('');
  }
  if (nextBtn) {
    nextBtn.style.display = 'inline-flex';
    if (isPvp && wildsDuel.back) nextBtn.style.display = 'none'; // the other button leads back to the map
    else if (isPvp) {
      nextBtn.textContent = '🏆 BACK TO PvP ARENA';
    } else {
      nextBtn.textContent = '▶ NEXT STAGE';
    }
  }
  if (!isPvp && sObj.id === FINAL_STAGE_ID) {
    save.clearedCampaign = true;
    persistSave();
    if (nextBtn && !save.endingSeen) nextBtn.textContent = 'CONTINUE STORY';
    openWinModal();
    hydrateAllIcons();
  } else {
    const postStory = !isPvp ? getPostBattleStory(sObj.id, save.name, save.classId) : null;
    if (postStory) {
      playStorySequence(postStory.id, postStory.steps, () => {
        openWinModal();
        hydrateAllIcons();
      });
    } else {
      openWinModal();
      hydrateAllIcons();
    }
  }
}

export function pickPerk(id: string, el: HTMLElement): void {
  SFX.click();
  uiFlags.nextStagePerk = id;
  document.querySelectorAll('.perk-btn').forEach(b => b.classList.remove('picked'));
  el.classList.add('picked');
}

function buildLoseCoachTip(): string {
  const tips: string[] = [];
  const forgeLv = save.facilities?.forge || 0;
  const shopLv = save.facilities?.shop || 0;
  const tavernLv = save.facilities?.tavern || 0;

  if (forgeLv === 0) {
    tips.push('🔨 <b>Unlock the Forge</b> in camp to upgrade unit levels and enhance weapons!');
  } else {
    const minDeckLv = Math.min(...save.deck.map(uid => save.unitLevels[uid] || 1));
    if (minDeckLv <= 1 && save.coins >= 60) {
      tips.push('⬆️ You have enough coins! Visit the <b>Forge</b> and level up your deck units before trying again');
    }
  }

  if (shopLv === 0 && battle.stageId >= 2) {
    tips.push('🧪 <b>Unlock the Item Shop</b> in camp to buy cocoa (+ULT gauge/shield) and strike haste potions before a fight!');
  } else if (shopLv > 0 && save.activeBuffs.length === 0 && save.coins >= 50) {
    tips.push('🧪 Visit the <b>Item Shop</b> for power buffs (warm cocoa / haste potion) — bosses get much easier! After Krampus, Shop LV.6–10 reveals supply packs.');
  }

  const deckColors = new Set(save.deck.map(uid => getUnitColorGroup(getUnitById(uid))));
  if (deckColors.size >= 4) {
    tips.push('🎴 Visit the <b>Cabin</b> and pick <b>2–3 units of the same color</b> to chain domino blasts across the whole board!');
  }

  if (tavernLv === 0 && battle.stageId >= 3) {
    tips.push('🍻 <b>Unlock the Tavern</b> to recruit high-tier units and build bonds for permanent ATK/DEF!');
  }

  if (tips.length === 0) {
    tips.push('🔥 <b>Tip for the 30% HP phase:</b> build big x2/x4 blocks and keep your <b>ULT gauge at 100%</b> to break the boss\'s Last-Stand shield!');
  }
  return `<div class="lose-coach-tip"><b>💡 CAMP PREP TIPS:</b><br>${tips.slice(0, 2).join('<br>')}</div>`;
}

// Called once after the active-battle guard. Only Wilds deaths end a trip.
function applyDeathPenalty(): string {
  const stage = getActiveStageObj();
  const rate = defeatRate(encounter.active ? encounter.difficulty : 'normal', stage.zone,
    stage.towerFloor, !!battle.pvpOpponent, battle.liveDuel && !wildsDuel.back);
  const lost = Math.floor(save.xp * rate / 100);
  save.xp -= lost;
  if (!battle.pvpOpponent && !stage.towerFloor) {
    save.currentHp = null;
    if (encounter.active) save.expedition = null;
  }
  persistSave();
  return lost ? `-${lost} XP (${rate}%)` : "No XP lost";
}

function playDeathScene(loss: string): void {
  const ov = document.getElementById('deathOverlay');
  if (!ov) { deathWakeUp(); return; }
  const lossEl = document.getElementById('deathLoss');
  if (lossEl) lossEl.textContent = loss + '\nYour coins and loot are safe.';
  ov.classList.remove('fade', 'show-title', 'show-sub', 'show-loss', 'show-btn');
  ov.classList.toggle('has-art', isAdultMode());
  const hero = document.getElementById('deathHero') as HTMLImageElement | null;
  if (hero) {
    // the hero sinks to one knee, then lies down in the snow (PATCH 201)
    hero.classList.remove('lying', 'swap');
    const cls = save.classId || '';
    if (HERO_POSE_SETS[cls]) {
      hero.classList.add('fallen');
      const lying = new Image();
      lying.src = heroPosePath(cls, 'cut_fall');
      hero.src = heroPosePath(cls, 'cut_down');
      hero.style.display = 'block';
      window.setTimeout(() => hero.classList.add('swap'), 3300);
      window.setTimeout(() => { hero.src = lying.src; hero.classList.add('lying'); hero.classList.remove('swap'); }, 3900);
    } else hero.style.display = 'none';
  }
  ov.classList.add('open');
  void ov.offsetWidth; // restart transitions
  ov.classList.add('fade');
  window.setTimeout(() => ov.classList.add('show-title'), 2500);
  window.setTimeout(() => ov.classList.add('show-sub'), 3500);
  window.setTimeout(() => ov.classList.add('show-loss'), 4600);
  window.setTimeout(() => ov.classList.add('show-btn'), 5400);
}

export function deathWakeUp(): void {
  encounter.active = false;
  encounter.onReturn = null;
  document.getElementById('deathOverlay')?.classList.remove('open', 'fade', 'show-title', 'show-sub', 'show-loss', 'show-btn');
  battle.pvpOpponent = null;
  battle.pvpStageObj = null;
  showScreen('lobbyScreen');
}

export function handleLose(reason: string): void {
  if (!battle.active) return;
  if (dev.god && !battle.pvpOpponent) { // DEV: invincible. An overflowing board loses its top half instead.
    battle.playerHp = battle.playerMaxHp;
    if (phys.grid[0].some(Boolean)) for (let r = 0; r < 5; r++) phys.grid[r].fill(null);
    updateBattleHUD();
    return;
  }
  if (battle.pvpStageObj?.opening) { // nobody loses the first fight: the Elder helps the hero up
    battle.playerHp = Math.round(battle.playerMaxHp * 0.6);
    for (let r = 0; r < 6; r++) phys.grid[r].fill(null);
    showToast('The Elder helps you up. Try again!');
    SFX.heal();
    updateBattleHUD();
    return;
  }
  if (battle.raid) { raidFall(reason); return; } // down, not out: the partner can wake me
  if (battle.liveDuel) { duelReportLose(); battle.duelFrozenT = 0; wildsDuel.won = false; }
  battle.active = false;
  SFX.defeat();
  const loss = applyDeathPenalty();
  const lp = document.getElementById('losePose') as HTMLImageElement | null;
  if (lp && HERO_POSE_SETS[save.classId || '']) { lp.src = heroPosePath(save.classId!, 'cut_fall'); lp.style.display = 'block'; }
  if (battle.pvpStageObj?.towerFloor) {
    playBgm('intro', { crossfade: true });
    document.getElementById('loseReason')!.textContent = floorName(battle.pvpStageObj.towerFloor) + ' • ' + reason + ' ' + loss + ' Progress saved. Retry at full HP.';
    document.getElementById('loseModal')!.classList.add('open');
    return;
  }
  if (!battle.pvpOpponent) {
    playBgm('intro', { crossfade: true });
    playDeathScene(loss);
    return;
  }
  playBgm('intro', { crossfade: true });
  const loseReason = document.getElementById('loseReason');
  if (battle.liveDuel) {
    if (loseReason) loseReason.textContent = `${reason} • ${loss} • ${wildsDuel.back ? 'PK in the Wilds: your coins and loot are safe.' : 'Friendly duel: no ELO change.'}`;
  } else if (avatarDuel()) {
    wildsDuel.won = false;
    if (loseReason) loseReason.textContent = `${reason} • ${loss} • Your coins, loot and gear are safe.`;
  } else if (battle.pvpOpponent) {
    const res = recordPvpMatchResult(battle.pvpOpponent, false);
    if (loseReason) {
      loseReason.textContent = `${reason} • ${loss} • PvP ELO: ${res.oldRating} → ${res.newRating} (${res.delta})`;
    }
  } else {
    save.currentHp = null; // Revive with full HP when retrying or returning to Camp after defeat
    persistSave();
    if (loseReason) {
      loseReason.innerHTML = `
        <div style="color:var(--berry-d); margin-bottom:4px;">${reason}</div>
        ${buildLoseCoachTip()}
        <div style="margin-top:6px; font-size:13.5px; color:var(--ink-muted); line-height:1.45; text-align:left;">
          <b>Next steps:</b> return to camp to <b>forge weapons / upgrade units</b> or <b>buy cocoa / aegis buffs</b>, then challenge again (HP fully restored)
        </div>
      `;
    }
  }
  document.getElementById('loseModal')?.classList.add('open');
}

/** PvP is over: back to the map after a PK fight, else to the arena. */
function leavePvp(): void {
  if (!returnToWilds()) showScreen('pvpScreen');
}

export function winGoLobby(): void {
  document.getElementById('winModal')?.classList.remove('open');
  document.getElementById('loseModal')?.classList.remove('open');
  if (battle.liveDuel) cancelLiveDuel();
  if (battle.raid) { cancelRaid(); battle.pvpStageObj = null; showScreen('lobbyScreen'); return; }
  if (encounter.active) {
    finishEncounter(true, true);
    return;
  }
  if (battle.pvpOpponent) {
    battle.pvpOpponent = null;
    battle.pvpStageObj = null;
    leavePvp();
  } else {
    showScreen('lobbyScreen');
  }
}

export function winNext(): void {
  document.getElementById('winModal')?.classList.remove('open');
  if (battle.raid) { leaveRaid(); return; }
  if (battle.liveDuel) cancelLiveDuel();
  if (encounter.active) {
    const endingPending = !battle.pvpStageObj?.towerFloor && encounter.difficulty === 'normal' && battle.stageId === FINAL_STAGE_ID && !save.endingSeen;
    finishEncounter(true, endingPending);
    return;
  }
  if (battle.pvpOpponent) {
    battle.pvpOpponent = null;
    battle.pvpStageObj = null;
    leavePvp();
  } else {
    const nextStageId = Math.min(STAGES.length, battle.stageId + 1);
    if (nextStageId !== battle.stageId && ((save.stars[battle.stageId] || 0) > 0)) startBattle(nextStageId);
    else showScreen('lobbyScreen');
  }
}

export function loseRestart(): void {
  if (battle.pvpStageObj?.towerFloor) {
    document.getElementById('loseModal')?.classList.remove('open');
    finishEncounter(true);
    return;
  }
  document.getElementById('loseModal')?.classList.remove('open');
  if (battle.raid) { leaveRaid(); return; }
  if (battle.liveDuel) {
    // a live duel can't be retried alone: back to the arena to make a new room
    cancelLiveDuel();
    battle.pvpOpponent = null;
    battle.pvpStageObj = null;
    leavePvp();
    return;
  }
  if (avatarDuel()) {
    battle.pvpOpponent = null;
    battle.pvpStageObj = null;
    leavePvp();
  } else if (battle.pvpOpponent) {
    startPvpBattle(battle.pvpOpponent);
  } else {
    startBattle(battle.stageId);
  }
}

export function retreatToLobby(): void {
  if (battle.phase !== 'ACTION' && battle.phase !== 'RESOLVING') {
    battle.active = false;
    if (battle.raid) { raidQuit(); leaveRaid(); return; }
    if (encounter.active) {
      finishEncounter(false);
      return;
    }
    if (battle.liveDuel) {
      duelReportQuit();
      wildsDuel.won = false; // running away counts as a loss on the map
      cancelLiveDuel();
    }
    if (avatarDuel()) wildsDuel.won = false;
    if (battle.pvpOpponent) {
      battle.pvpOpponent = null;
      battle.pvpStageObj = null;
      leavePvp();
    } else {
      showScreen('lobbyScreen');
    }
  }
}

export function initBattleInputs(): void {
  registerHudUpdater(updateBattleHUD);
  registerDuelHooks(
    opp => startPvpBattle(opp, true),
    (won, reason) => {
      if (!battle.active) return;
      battle.duelFrozenT = 0;
      wildsDuel.won = won;
      updateBattleHUD();
      drawBattleHero(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, frozen: false });
      if (won) {
        showToast(`🏆 ${reason}`);
        handleWin(getActiveStageObj());
      } else handleLose(reason);
    }
  );
  registerRaidHooks(startRaidBattle, (won, why) => { if (won) handleWin(getActiveStageObj()); else loseRaid(why); });
  registerActionTrigger(() => void runPlayerAction());
  registerBlocksBrokenHook(onBlocksBroken);
  registerTutorialHook(handleTutorialEvent);
  registerCombatCallbacks({
    onWin: handleWin,
    onLose: handleLose
  });

  const canvas = getGameCanvas();
  if (!canvas) return;

  const getColFromEvent = (e: PointerEvent): number => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * phys.cw;
    const col = Math.floor((x - phys.gridX) / Math.max(1, phys.cellSize));
    return Math.max(0, Math.min(COLS - 1, col));
  };

  // Multi-touch safe (PATCH 94): only the finger that started on the board aims and drops, so a second
  // finger can tap the SWAP button without dropping the piece.
  let boardPointer = -1;
  canvas.addEventListener('pointerdown', e => {
    if (!battle.active || battle.raidDown || battle.phase !== 'PUZZLE') return;
    if (boardPointer !== -1 && boardPointer !== e.pointerId) return;
    ensureAudio();
    boardPointer = e.pointerId;
    phys.isDown = true;
    phys.hoverCol = getColFromEvent(e);
  });

  canvas.addEventListener('pointermove', e => {
    if (battle.active && battle.phase === 'PUZZLE' && (boardPointer === -1 || boardPointer === e.pointerId)) {
      phys.hoverCol = getColFromEvent(e);
    }
  });

  const boardUp = (e: PointerEvent): void => {
    if (e.pointerId !== boardPointer) return;
    boardPointer = -1;
    if (!phys.isDown) return;
    phys.isDown = false;
    if (e.type === 'pointercancel') return;
    if (!battle.active || menuHold() || battle.raidDown || battle.phase !== 'PUZZLE' || (battle.tutorialPaused && !tutorialWaitingAction) || phys.dropCD > 0) return;
    void dropPieceInColumn(phys.hoverCol);
  };
  window.addEventListener('pointerup', boardUp);
  window.addEventListener('pointercancel', boardUp);

  const canPlay = (): boolean =>
    battle.active && !battle.raidDown && battle.phase === 'PUZZLE' && (!battle.tutorialPaused || !!tutorialWaitingAction)
    && !!document.getElementById('battleScreen')?.classList.contains('active');
  initAutoButton();
  initSwapButton({
    active: canPlay,
    swap: () => swapCurrentPair(),
    aim: dir => { phys.hoverCol = Math.max(0, Math.min(COLS - 1, phys.hoverCol + dir)); },
    drop: () => { if (phys.dropCD <= 0 && !phys.isDown) { ensureAudio(); void dropPieceInColumn(phys.hoverCol); } }
  });

  const board = document.getElementById('gameCanvas')?.parentElement;
  const resizeBoard = () => { if (battle.active) { resizeBattleCanvas(); renderBattleCanvas(); } }; // drawn at once: a resized canvas is blank until the next frame
  if (board && typeof ResizeObserver !== 'undefined') new ResizeObserver(resizeBoard).observe(board);
  else window.addEventListener('resize', resizeBoard);
}

/** Settings over a fight holds it still; another player's clock cannot be held (live duel, raid). */
const menuHold = (): boolean => !battle.liveDuel && !battle.raid && !!document.getElementById('settingsModal')?.classList.contains('open');

export function tickBattle(dt: number): void {
  if (!battle.active || menuHold()) return;
  keepGauge();
  holdThaw();
  if (tickFreezeFx(freezeShown(battle.bossFreezeTimer))) updateBattleHUD();
  // animated hero sprite (idle loop / attack / hurt frames)
  if (heroSpritePath(save.classId)) drawBattleHero(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: battle.swing, frozen: battle.duelFrozenT > 0 });
  if (dev.god && !battle.pvpOpponent && battle.active) battle.playerHp = battle.playerMaxHp;
  if (dev.training) battle.bossAtb = 0;
  if (battle.liveDuel && !battle.tutorialPaused) tickDuel(dt);
  if (battle.raid) { tickRaid(dt); if (!battle.active) return; }
  const oppP = battle.pvpOpponent;
  const foe = getActiveStageObj();
  if (!oppP && foe && isMinionType(foe.type)) {
    drawBoss24(document.getElementById('bBossCanvas') as HTMLCanvasElement | null, foe, battle.bossStage, freezeShown(battle.bossFreezeTimer));
  } else if (!oppP && isChibi(foe)) {
    const cv = document.getElementById('bBossCanvas') as HTMLCanvasElement | null;
    if (cv) drawChibi(cv, foe.type, battle.bossStage, freezeShown(battle.bossFreezeTimer));
  }
  if (oppP && heroSpritePath(oppP.classId)) {
    const bc = document.getElementById('bBossCanvas') as HTMLCanvasElement | null;
    drawBattleHero(bc, { classId: oppP.classId, gear: oppP.look, abStage: battle.bossStage, flipX: true, swing: !!bc?.closest('.strike-b'), frozen: freezeShown(battle.bossFreezeTimer) });
  }
  if (phys.dropCD > 0) phys.dropCD -= dt;
  if (phys.canvasShake > 0) phys.canvasShake *= Math.pow(0.015, dt);

  if (phys.flash > 0) phys.flash = Math.max(0, phys.flash - dt * 5.5);
  for (const sw of phys.shockwaves) sw.life -= dt;
  phys.shockwaves = phys.shockwaves.filter(s => s.life > 0);

  for (const ct of phys.canvasTexts) {
    ct.y -= 20 * dt;
    ct.life -= dt;
  }
  phys.canvasTexts = phys.canvasTexts.filter(c => c.life > 0);

  if (phys.hitStop > 0) {
    phys.hitStop -= dt;
  } else {
    for (const p of phys.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
      p.life -= dt;
    }
    phys.particles = phys.particles.filter(p => p.life > 0);
    stepGridAnimations(dt);

    // Rhythmic left <-> right auto-swap for 2-block paired pieces while hovering
    const canSwapPair = battle.phase === 'PUZZLE' && (!battle.tutorialPaused || !!tutorialWaitingAction);
    tickPairAutoSwap(dt, canSwapPair);
    updateSwapFab(canSwapPair && !!phys.curPiece.partner && phys.curPiece.kind !== 'star_bomb');
    tickAuto(dt, canSwapPair && !battle.swing);

    // Real-Time ATB Ticker (PAUSED when interactive Tutorial Modal is open!)
    // Blocks piled above the dashed line = instant defeat.
    if (battle.phase === 'PUZZLE' && !battle.raidDown && !battle.bossActing && !battle.tutorialPaused && phys.grid[0].some(cell => cell && cell.animY >= 0 && !cell.thrownT)) {
      battle.playerHp = 0;
      updateBattleHUD();
      handleLose('The blocks piled over the line!');
      return;
    }
    const atbLive = battle.phase !== 'CUTIN' && !battle.tutorialPaused && !battle.raidDown;
    if (atbLive) {
      if (battle.playerHasteTimer > 0) battle.playerHasteTimer = Math.max(0, battle.playerHasteTimer - dt);
      if (battle.playerSlowTimer > 0) battle.playerSlowTimer = Math.max(0, battle.playerSlowTimer - dt);

      const pMult = (battle.playerHasteTimer > 0 ? 1.35 : 1.0) * (battle.playerSlowTimer > 0 ? 0.65 : 1.0);
      void pMult; // player strikes are charged by breaking blocks now, not by time

      tickFrostbite(dt);
      tickGearSets(dt);
      if (battle.raid && raid.stun > 0) { encounter.stun = raid.stun; raid.stun = 0; }
      const stunned = encounter.stun > 0;
      if (stunned) {
        const prev = Math.ceil(encounter.stun);
        encounter.stun = Math.max(0, encounter.stun - dt);
        if (Math.ceil(encounter.stun) !== prev) updateBattleHUD();
      }
      // while the hero strikes the board waits, so the enemy's clock and its freeze wait too (PATCH 302)
      const foeDt = battle.phase === 'ACTION' && !battle.raid && !battle.liveDuel ? 0 : dt;
      if (battle.bossFreezeTimer > 0) {
        battle.bossFreezeTimer = Math.max(0, battle.bossFreezeTimer - foeDt);
        battle.bossFrozen = battle.bossFreezeTimer > 0;
        if (battle.bossFreezeTimer === 0) updateBattleHUD();
      } else if (!stunned && !battle.bossActing && !battle.liveDuel && battle.bossHp > 0) {
        if (battle.bossChillTimer > 0) battle.bossChillTimer = Math.max(0, battle.bossChillTimer - foeDt);
        // Late-fight enrage: when Boss HP < 35%, Boss ATB speeds up +35%!
        const enrageMult = battle.bossHp / battle.bossMaxHp < 0.35 ? 1.35 : 1.0;
        const chillMult = battle.bossChillTimer > 0 ? 0.65 : 1.0;
        battle.bossAtb = Math.min(100, battle.bossAtb + battle.bossSpd * enrageMult * chillMult * foeDt);
      }

      tickHighClass(battle.phase === 'PUZZLE' ? dt : 0);

      const race = getActiveStageObj()?.hurry;
      if (race && race.left > 0 && !battle.pvpOpponent) {
        race.left = Math.max(0, race.left - dt);
        if (!race.left) SFX.deny();
        drawHurry(getActiveStageObj());
      }
      updateAtbBarsOnly();

      if (battle.phase === 'PUZZLE' && battle.playerAtb >= 100 && hasChargedPuzzleAction() && !(battle.duelFrozenT > 0) && performance.now() >= phys.ultHold) {
        void runPlayerAction();
      }
      if (!stunned && battle.bossAtb >= 100 && !battle.bossActing && !battle.liveDuel) {
        void runBossAction();
      }
    }
  }
  // PATCH 255: behind a cut-in the board is not repainted (a big canvas to send to the screen); it stands as it was
  if (document.getElementById('battleScreen')?.classList.contains('behind-cutin')) return;
  renderBattleCanvas(performance.now() / 1000);
}
