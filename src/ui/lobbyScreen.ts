import { needsHtml } from './bagModal';
import { STAT_ROWS, delta, gearScore, isUpgrade, setChanges, type Stats6 } from '../data/gearCompare';
import { buyDoll, DOLLS, ownsDoll, wornDoll } from '../data/dolls';
import { drawDollIcon, previewDoll } from '../graphics/doll';
import { dailyBackups } from '../state/heroBackup';
import { marketTick, stallsDraw, stallsHtml, stallsOpen } from './marketTab';
import { ART_MAX, artRank, ARTS } from '../data/classArts';
import { farmFab } from './farmScreen';
import { dev } from '../state/saveStore';
import { myGear, nextGlow } from '../graphics/gearLook';
import { imbueText } from '../data/classBlocks';
import { hasNote, lookedIn } from './villageNotes';
import { inviteToRaid } from './raidScreen';
import { isHere } from '../online/world';
import { mailTick, openMail } from './mailModal';
import { showUnlocks } from './unlockTour';
import { useBagItem } from './bagModal';
import { hasGoodsArt, materialIcon, winterImage } from '../graphics/winterArt';
import { sceneCard } from '../graphics/arenaArt';
import { bindBoardSliders, boardGlass, boardPairs, boardSliders } from './boardView';
import { visibleBoards, equippedBoard, ownsBoard, swatch, previewBoard } from '../graphics/boardSkins';
import { ZONE_COUNT } from '../data/realms';
import { SPECIAL_FLOOR, SPECIAL_NEED, SPECIALS } from '../data/classSpecials';
import { equippedRunes, RUNES, runeSlots, slotFloors, type Rune } from '../data/runes';
import { defeatRate } from '../data/defeat';
import { normalizeDifficulty, stageForDifficulty, type Difficulty } from '../data/difficulty';
import { getEndingStory } from '../data/storyData';
import { acceptQuest, bumpQuest, claimQuest, npcQuestState, questRewardLines } from '../state/questState';
import { questThanks } from './questLog';
import { SFX } from '../audio/sfx';
import {
  FACILITIES,
  facilityLimit,
  getGateRewardMults,
  getForgeDiscountMult,
  getForgeMaxUnitLv,
  getShopDiscountMult,
  getTavernBondXpMult,
  getTavernRecruitDiscountMult,
  MAX_FACILITY_LV,
  SHOP_CONSUMABLES,
  type FacilityId
} from '../data/campFacilities';
import { ITEMS, MAX_PLUS, RARITY_COLOR, RARITY_ORDER, STAGES, itemRarity, plusMult, type EquipSlot, type ItemDef } from '../data/itemsAndStages';
import { blueprintReady, craftLevel, SUMMIT_FLOORS, enhanceCost, enhanceRate, FORGE_MATS, keepLoot, gearPlus, maxPlusForForge, PITY_STEP, salvageItem, salvageValue, tryEnhance } from '../data/gear';
import { GEAR_COLOR_HEX, GEAR_COLOR_NAME, GEAR_SETS, SET_COOLDOWN, SET_MIN_CLEAR, colorBonusText, colorOfItem } from '../data/gearSets';
import { canEquipItem, setCounts } from '../battle/gearSetFx';
import { mountSmith, playSmith, smithBusy } from './smithAnim';
import { BIOMES, LOOT_BY_ID } from '../data/exploreData';
import { canPay, cook, cookDish, craftFishGear, FEAST_MEALS, dishOf, DISHES, craftSetPiece, lootUse, MEAL_FIGHTS, mealCost, mealKnown, mealOf, MEALS, setPieceCost, setPieceKnown, setPieces, type Cost, lootKind, sortLoot } from '../data/craft';
import { BAG_STACK, endgameShopOpen, shopCatalog, shopItemIcon, shopPrice, purchaseBlock, purchaseShopItem } from '../data/shop';
import { mainBranch, skillLimit, activeValue, artNext, artReady, skillCost, upgradeArt, availableSkillPoints, fixSkillTreeSave, hasSkillTree, MAX_SKILL_LV, respecSkills, SKILLS, skillLevel, skillReqMet, skillValueText, ULT_COST, ULT_MAX_LV, ULT_UPGRADABLE, ultLevel, upgradeSkill, upgradeUlt, type SkillDef } from '../data/skills';
import { CLASSES, COLOR_GROUP_LABEL, describeNormalAttack } from '../data/racesAndClasses';
import {
  BOND_GIFTS,
  BOND_THRESHOLDS,
  getBondEventLine,
  getBondLevel,
  TAVERN_QUESTS
} from '../data/tavernData';
import {
  getUnitById,
  getUnitPower,
  getUnitRankInfo,
  getUnitUpgradeCost,
  MAX_UNIT_LV,
  UNITS,
  COLOR_GROUP_STYLE,
  getUnitColorGroup,
  type UnitDef
} from '../data/units';
import { FISH_GEAR, fishGear } from '../data/deepFish';
import { floorName, SUMMIT, towerLoot, towerStage } from '../data/tower';
import { startTower, startPvpBattle } from '../battle/battleController';
import { campState, getCampVisitorById, registerCampCallbacks, walkToFacility } from '../camp/campScene';
import { drawChibi, isChibi } from '../graphics/chibiBoss';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { unitName } from '../data/evolution';
import { drawUnitIcon } from '../graphics/blockArt';
import { drawMenuHero } from '../graphics/heroSprites';
import { renderPath } from './pathTab';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { fetchProfile } from '../online/pvpService';
import { onlineOn, peekZone } from '../online/world';
import { getProfileDeck, type PvpHeroProfile } from '../online/pvpTypes';
import { getPlayerStats, persistSave, save, uiFlags, xpToNext } from '../state/saveStore';
import { getActiveEventForNpc, VILLAGE_NPC_MAP, type VillageNpcId } from '../data/campEvents';
import { sceneArt } from '../explore/scenery';
import { expeditionDifficulty, expeditionZone, hasExpedition, isZoneCleared, isZoneUnlocked, startExploration, zoneBossStage } from '../explore/exploreScene';
import { CLASS_QUOTES, segBar } from './charCreateScreen';
import { getCutInAssetPath, HERO_POSE_SETS, heroPosePath } from '../graphics/assetLoader';
import { isAdultMode } from '../state/saveStore';
import { playStorySequence, startGuidedTutorial } from './guidedTutorial';
import { bountyOrder } from './questLog';
import { refuse, showToast } from './screenManager';
import { clearTutorialSpotlight, setTutorialSpotlight } from './tutorialSpotlight';

interface DragState {
  id: string;
  slot: EquipSlot;
  startX: number;
  startY: number;
  dragging: boolean;
}

let dragState: DragState | null = null;

export function getCampQuestStep(): number {
  if (save.campQuestStep === undefined) {
    const alreadyExperienced =
      save.unlockedUnits.length > 5 &&
      Object.values(save.unitLevels || {}).some(v => v >= 2);
    save.campQuestStep = alreadyExperienced ? 3 : 0;
  }
  return save.campQuestStep;
}

export function isCampQuestLocked(): boolean {
  return getCampQuestStep() < 3;
}

function getCampQuestRequiredFacility(step: number): FacilityId | null {
  if (step === 0) return 'cabin';
  if (step === 1) return 'tavern';
  if (step === 2) return 'forge';
  return null;
}

/** SKIP on the training banner: nobody can get stuck in it (PATCH 307). */
export function skipCampQuest(): void {
  SFX.click();
  save.campQuestStep = 3;
  persistSave();
  clearTutorialSpotlight();
  renderLobby();
}

function advanceCampQuest(fromStep: number): void {
  if (getCampQuestStep() !== fromStep) return;
  save.campQuestStep = fromStep + 1;
  if (fromStep === 0) {
    // Step 1 requires Tavern (140G if locked) + 1 common unit (~100G) -> ensure zero soft-lock!
    const need = (save.facilities.tavern === 0 ? 140 : 0) + 120;
    if (save.coins < need) {
      const grant = need - save.coins + 20;
      save.coins += grant;
      showToast(`✅ Deck set! The Elder gives you +${grant}\u00a0G.`);
    } else {
      showToast('✅ Deck set!');
    }
  } else if (fromStep === 1) {
    // Step 2 requires Forge (120G if locked) + 1 unit upgrade (~60G) -> ensure zero soft-lock!
    const need = (save.facilities.forge === 0 ? 120 : 0) + 90;
    if (save.coins < need) {
      const grant = need - save.coins + 20;
      save.coins += grant;
      showToast(`✅ Unit recruited! The Elder gives you +${grant}\u00a0G.`);
    } else {
      showToast('✅ Unit recruited!');
    }
  } else if (fromStep === 2) {
    SFX.win();
    showToast('🎉 Training done! The gate to the Wilds is open.');
  }
  uiFlags.activeDrawer = null;
  persistSave();
}

export function syncCampQuestSpotlight(): void {
  const lobbyActive = document.getElementById('lobbyScreen')?.classList.contains('active');
  const guidedOpen = document.getElementById('guidedTutModal')?.classList.contains('open');
  if (!lobbyActive || guidedOpen) return;

  const step = getCampQuestStep();
  if (step >= 3) {
    // training done: the next thing a new player sees is the way out, not a menu (PATCH 276)
    const first = step === 3 && save.level <= 3 && !dev.sandbox && !save.seenHints?.includes('explore_tut');
    if (first && !uiFlags.activeDrawer) setTutorialSpotlight('qw_gate', { label: '👆 TO THE WILDS!' });
    else if (first && uiFlags.activeDrawer === 'gate') setTutorialSpotlight(document.querySelector<HTMLElement>('#campDrawerBody button[onclick*="startExploration("]'), { label: '👆 GO!' });
    else clearTutorialSpotlight();
    return;
  }

  const reqFac = getCampQuestRequiredFacility(step);
  if (!reqFac) {
    clearTutorialSpotlight();
    return;
  }

  if (!uiFlags.activeDrawer) {
    setTutorialSpotlight(`qw_${reqFac}`, { label: '👆 TAP THIS!' });
    return;
  }

  if (uiFlags.activeDrawer !== reqFac) {
    clearTutorialSpotlight(); // looking around is fine, the banner keeps the goal
    return;
  }

  if (step === 0) {
    if (uiFlags.cabinSubTab !== 'deck') {
      const tabBtn = document.querySelector('#campDrawerBody button[onclick*="setCabinSubTab(\'deck\')"]') as HTMLElement | null;
      setTutorialSpotlight(tabBtn, { label: '👆 TAP THE DECK TAB!' });
    } else {
      const slotEl = document.querySelector('#campDrawerBody .deck-slot-card') as HTMLElement | null;
      setTutorialSpotlight(slotEl, { label: '👆 PICK SLOT T1!' });
    }
  } else if (step === 1) {
    if ((save.facilities.tavern || 0) === 0) {
      const unlockBtn = document.querySelector('#campDrawer button[onclick*="unlockOrUpgradeFacility(\'tavern\')"]') as HTMLElement | null;
      setTutorialSpotlight(unlockBtn, { label: '👆 BUILD THE TAVERN!' });
    } else if (uiFlags.tavernSubTab !== 'recruit') {
      const tabBtn = document.querySelector('#campDrawerBody button[onclick*="setTavernSubTab(\'recruit\')"]') as HTMLElement | null;
      setTutorialSpotlight(tabBtn, { label: '👆 TAP THE RECRUIT TAB!' });
    } else {
      const buyBtn = document.querySelector('#campDrawerBody button[onclick*="unlockUnit("]:not([disabled])') as HTMLElement | null;
      setTutorialSpotlight(buyBtn, { label: '👆 RECRUIT A UNIT!' });
    }
  } else if (step === 2) {
    if ((save.facilities.forge || 0) === 0) {
      const unlockBtn = document.querySelector('#campDrawer button[onclick*="unlockOrUpgradeFacility(\'forge\')"]') as HTMLElement | null;
      setTutorialSpotlight(unlockBtn, { label: '👆 BUILD THE FORGE!' });
    } else if (uiFlags.craftSubTab !== 'units') {
      const tabBtn = document.querySelector('#campDrawerBody button[onclick*="setCraftSubTab(\'units\')"]') as HTMLElement | null;
      setTutorialSpotlight(tabBtn, { label: '👆 TAP THE UPGRADE TAB!' });
    } else {
      const upBtn = document.querySelector('#campDrawerBody button[onclick*="upgradeUnit("]:not([disabled])') as HTMLElement | null;
      setTutorialSpotlight(upBtn, { label: '👆 PRESS LV UP!' });
    }
  }
}

function renderCampQuestBanner(): void {
  const banner = document.getElementById('campQuestBanner');
  if (!banner) return;

  const step = getCampQuestStep();
  if (step >= 3) {
    banner.classList.remove('show');
    clearBannerRoom();
    return;
  }

  const info =
    step === 0
      ? {
          tag: 'TRAINING 1/3 • Set Deck',
          text: uiFlags.activeDrawer === 'cabin'
            ? uiFlags.cabinSubTab === 'deck'
              ? 'Tap a slot <b>T1–T5</b> or place a unit into your team to pass this step!'
              : 'Tap the <b>"DECK"</b> tab below!'
            : 'Tap the <b>"CABIN"</b> button below and choose the team of five units you fight with.'
        }
      : step === 1
        ? {
            tag: 'TRAINING 2/3 • Recruit a Unit',
            text: uiFlags.activeDrawer === 'tavern'
              ? (save.facilities.tavern || 0) === 0
                ? 'Press <b>"BUILD REINDEER TAVERN"</b> and recruit 1 new unit!'
                : 'Choose <b>1 new unit to recruit</b> below to join your team!'
              : 'Tap the <b>"TAVERN"</b> button below to unlock the tavern and recruit 1 new unit!'
          }
        : {
            tag: 'TRAINING 3/3 • Upgrade a Unit',
            text: uiFlags.activeDrawer === 'forge'
              ? (save.facilities.forge || 0) === 0
                ? 'Press <b>"BUILD FORGE"</b> to open unit upgrades!'
                : uiFlags.craftSubTab === 'units'
                  ? 'Press <b>"LV UP"</b> on any unit once to finish training!'
                  : 'Tap the <b>"UNITS"</b> tab below!'
              : 'Tap the <b>"FORGE"</b> button below to go upgrade your units!'
          };

  banner.innerHTML = `
    <img class="camp-quest-elder" src="${import.meta.env.BASE_URL}assets/npcs/cabin.png" alt="Reindeer Elder" />
    <div style="flex:1; min-width:0;">
      <div style="font-size:12.5px; font-weight:700; color:var(--gold);">${info.tag}</div>
      <div style="font-size:13.5px; line-height:1.35;">${info.text}</div>
    </div>
    <button class="px-btn camp-skip" onclick="skipCampQuest()">SKIP</button>
  `;
  banner.classList.add('show');
  banner.classList.toggle('compact', !!uiFlags.activeDrawer); // the building needs the room
  // an open building starts below the banner, or its BACK button ends up underneath (PATCH 309)
  const drawer = document.getElementById('campDrawer');
  if (drawer && banner.offsetHeight) drawer.style.paddingTop = `${banner.offsetTop + banner.offsetHeight + 6}px`;
}

function clearBannerRoom(): void {
  const drawer = document.getElementById('campDrawer');
  if (drawer) drawer.style.paddingTop = '';
}

export function openFacilityDrawer(id: FacilityId): void {
  SFX.open();
  uiFlags.activeDrawer = id;
  renderLobby();
}

export function closeFacilityDrawer(): void {
  SFX.close();
  uiFlags.activeDrawer = null;
  renderLobby();
}

export function setCabinSubTab(sub: 'hero' | 'deck' | 'skills' | 'runes' | 'path'): void {
  SFX.click();
  uiFlags.cabinSubTab = sub;
  renderLobby();
}

/** Jump from an item card to another facility tab (e.g. Cabin item → Forge ENHANCE with that item selected). */
/** what the player owns: every screen that takes money shows it */
const PURSE = () => `<span class="shop-currency-row">🪙 <b class="purse-n">${save.coins}</b>\u00a0G &nbsp;💎 ${save.gems}</span>`;
/** PATCH 277: money that was just paid or earned rolls in the purse and leaves its amount beside it. */
let purseHad = -1, purseRoll = 0, purseWas = 0, purseT = -9999;
function rollPurse(): void {
  const had = purseHad, now = save.coins;
  purseHad = uiFlags.activeDrawer ? now : -1;
  if (had < 0) return;
  if (had !== now) { purseWas = had; purseT = performance.now(); }
  // a second render right after the payment must not swallow the amount
  const age = performance.now() - purseT, from = purseWas;
  const row = document.querySelector<HTMLElement>('#campDrawer .shop-currency-row');
  if (!row || age > 1300 || from === now || !uiFlags.activeDrawer) return;
  const roll = ++purseRoll, t0 = purseT;
  const tag = document.createElement('i');
  tag.className = `purse-d ${now > from ? 'in' : 'out'}`;
  tag.textContent = `${now > from ? '+' : '-'}${Math.abs(now - from)}`;
  tag.style.animationDelay = `${-Math.round(age)}ms`;
  row.querySelector('.purse-d')?.remove();
  row.appendChild(tag);
  const edge = document.getElementById('campDrawer')?.getBoundingClientRect().right ?? innerWidth;
  if (tag.getBoundingClientRect().right > edge - 6) tag.classList.add('under');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const step = (): void => {
    const n = document.querySelector<HTMLElement>('#campDrawer .purse-n');
    if (!n || roll !== purseRoll) return;
    const k = Math.min(1, (performance.now() - t0) / 420);
    n.textContent = String(Math.round(from + (now - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  step();
}
/** A price: red when the purse is too small for it. */
const price = (coins: number, was = 0, gems = 0): string =>
  `<span class="info-price">🪙 <b class="${save.coins < coins ? 'short' : ''}">${coins}</b>\u00a0G${was ? ` <s>${was}</s>` : ''}${gems ? ` 💎 <b class="${save.gems < gems ? 'short' : ''}">${gems}</b>` : ''}</span>`;

export function openFacilityTab(id: FacilityId, sub: string): void {
  if (id === 'forge') {
    uiFlags.craftSubTab = sub as 'gear' | 'enhance' | 'units';
    if (uiFlags.selectedInvId && ITEMS[uiFlags.selectedInvId]) { gridSel.enh = uiFlags.selectedInvId; uiFlags.forgeSlot = 'all'; }
  } else if (id === 'cabin' && sub) uiFlags.cabinSubTab = sub as 'hero' | 'deck' | 'skills' | 'runes' | 'path';
  else if (id === 'tavern' && sub) uiFlags.tavernSubTab = sub as 'recruit' | 'cook' | 'quests' | 'bond';
  else if (id === 'shop' && (sub === 'buy' || sub === 'sell' || sub === 'skins' || sub === 'dolls' || sub === 'stalls')) setShopTabSilent(sub);
  openFacilityDrawer(id);
}

export function setCraftSubTab(sub: 'gear' | 'enhance' | 'units'): void {
  SFX.click();
  uiFlags.craftSubTab = sub;
  renderLobby();
}

export function unlockOrUpgradeFacility(id: FacilityId): void {
  const f = FACILITIES[id];
  if (!f) return;
  const curLv = save.facilities[id] || 0;
  if (curLv >= MAX_FACILITY_LV) return;
  if (curLv >= facilityLimit(save)) {
    refuse(curLv === 8 ? 'Clear Hard Zone 1 first.' : 'Clear Hell Zone 1 first.');
    return;
  }
  const cost = curLv === 0 ? f.unlockCost : f.upgradeCosts[curLv - 1];
  if (save.coins < cost) {
    refuse(`Not enough coins (need ${cost}\u00a0G)`);
    return;
  }
  save.coins -= cost;
  save.facilities[id] = curLv + 1;
  bumpQuest('facility');
  SFX.pay();
  SFX.craft();
  persistSave();
  showToast(curLv === 0 ? `${f.name} unlocked!` : `${f.name} upgraded to LV.${curLv + 1}/${MAX_FACILITY_LV}!`);
  renderLobby();
}


// ───────── Slot-grid inventory view (icons first, tap for details) ─────────
/** Unit tiles in menus use the SAME colour as the unit's block in battle (its colour group). */
function unitTile(u: UnitDef): { bg: string; rim: string } {
  const st = COLOR_GROUP_STYLE[getUnitColorGroup(u)];
  return { bg: st.bg, rim: st.rim };
}
function unitTileStyle(u: UnitDef): string {
  const t = unitTile(u);
  return `background-color:${t.bg}; border-color:${t.rim};`;
}
/** Small RED/BLUE/GREEN/GOLD chip; ⚔ marks the class's STRIKE colour. */
function unitColorTag(u: UnitDef): string {
  const g = getUnitColorGroup(u);
  const st = COLOR_GROUP_STYLE[g];
  const strike = CLASSES[save.classId]?.atkColor === g;
  return `<span class="unit-col-tag" style="background:${st.bg}; border-color:${st.rim}; color:${st.rim};">${strike ? '⚔' : ''}${COLOR_GROUP_LABEL[g]}</span>`;
}
interface GridEntry {
  id: string;
  label: string;
  bg?: string;
  rim?: string;
  rar?: string; // rarity: picks the slot frame
  badge?: string;
  locked?: boolean;
  dataIcon?: string; // pixel icon name for hydrateAllIcons()
  emoji?: string; // emoji shown in the tile (auto converted to a pixel icon)
  draw?: (c: HTMLCanvasElement) => void;
  dim?: boolean; // cannot pay for it
  mark?: string; // small letter in the corner (E = worn)
  up?: boolean; // green arrow
}
const gridSel: Record<string, string> = {};
function pickSel<T extends { id: string }>(kind: string, list: T[]): T {
  return list.find(x => x.id === gridSel[kind]) || list[0];
}
export function selectGridItem(kind: string, id: string): void {
  SFX.click();
  gridSel[kind] = id;
  renderLobby();
}
function gridHtml(kind: string, entries: GridEntry[], selId: string): string {
  return `<div class="slot-grid">${entries.map(e => `
    <button class="slot-tile ${e.id === selId ? 'sel' : ''} ${e.locked ? 'locked' : ''}" onclick="selectGridItem('${kind}','${e.id}')">
      <span class="slot-ico" style="${e.bg ? `background-color:${e.bg};` : ''}${e.rim ? `border-color:${e.rim};` : ''}">
        ${e.emoji
          ? `<span style="font-size:26px; line-height:32px; width:32px; text-align:center; display:block;">${e.emoji}</span>`
          : e.dataIcon
          ? `<canvas class="px ic-12-2x" data-icon="${e.dataIcon}" width="12" height="12"></canvas>`
          : `<canvas id="gtl_${kind}_${e.id}" class="px ic-16-2x" width="16" height="16"></canvas>`}
        ${e.locked ? '<span class="slot-lock">🔒</span>' : ''}
        ${e.badge ? `<span class="slot-badge">${e.badge}</span>` : ''}
      </span>
      <span class="slot-name">${e.locked ? '???' : e.label}</span>
    </button>`).join('')}</div>`;
}
function drawGrid(kind: string, entries: GridEntry[]): void {
  entries.forEach(e => {
    if (!e.draw) return;
    const el = document.getElementById(`gtl_${kind}_${e.id}`) as HTMLCanvasElement | null;
    if (el) {
      const c = el.getContext('2d');
      if (c) { c.imageSmoothingEnabled = false; c.clearRect(0, 0, 16, 16); }
      e.draw(el);
    }
  });
}

const BRANCH_NAMES: Record<string, [string, string]> = { frost: ['GLACIER', 'WINTER GUARD'], striker: ['BLADE', 'TAILWIND'], vanguard: ['BREAKER', 'FORTRESS'], cleric: ['JUDGEMENT', 'SANCTUARY'], archer: ['MARKSMAN', 'TRAPPER'], scythe: ['REAPER', 'WINTER SOUL'] };

/** Two-column skill tree: each node needs the one above it at reqLv; capstones carry a star. */
function skillTreeHtml(defs: SkillDef[], selId: string): string {
  const names = BRANCH_NAMES[save.classId] || ['BRANCH A', 'BRANCH B'];
  const sp = availableSkillPoints();
  const col = (b: 0 | 1): string => defs.filter(d => d.branch === b).map((d, i) => {
    const lv = skillLevel(d.id), max = skillLimit(d);
    const open = skillReqMet(d) && !(max === 2 && d.capstone);
    const ready = open && lv < max && sp >= skillCost(lv);
    const pips = Array.from({ length: max }, (_, n) => `<i class="${n < lv ? 'on' : ''}"></i>`).join('');
    const link = i > 0 ? `<div class="st-link ${open ? 'on' : ''}"></div>` : '';
    return `${link}<button class="st-node ${d.id === selId ? 'sel' : ''} ${open ? '' : 'locked'} ${d.capstone ? 'cap' : ''} ${lv > 0 ? 'learned' : ''}" onclick="selectGridItem('skill','${d.id}')">
        <span class="st-ico">${open ? d.icon : '🔒'}</span>
        <span class="st-txt"><b>${d.capstone ? '★ ' : ''}${d.name}</b><small><span class="st-pips">${pips}</span>${d.kind === 'active' ? 'AUTO' : 'PASSIVE'}</small></span>
        ${ready ? '<span class="st-up">▲</span>' : ''}
      </button>`;
  }).join('');
  return `<div class="skill-tree">
      <div class="st-col"><div class="st-head">${mainBranch()===0?"★ ":""}${names[0]}</div>${col(0)}</div>
      <div class="st-col"><div class="st-head">${mainBranch()===1?"★ ":""}${names[1]}</div>${col(1)}</div>
    </div>`;
}

function ultInfoHtml(): string {
  const c = save.classId;
  const lines = ULT_UPGRADABLE[c];
  const cores = save.bossCores || 0;
  const cls = CLASSES[c];
  if (!lines) return `<div class="info-head">⚡ <b>${cls.activeName}</b><span class="info-tag">💠 ${cores}</span></div>
    <div class="info-text">${cls.activeDesc}<br/><span style="color:var(--ink-muted);">ULT upgrades for this class are coming soon.</span></div>`;
  const lv = ultLevel(c);
  const next = lv + 1;
  const cost = ULT_COST[next];
  return `<div class="info-head">⚡ <b>${cls.activeName}</b><span class="info-tag">LV.${lv}/${ULT_MAX_LV} • 💠 ${cores}</span></div>
    <div class="info-text">${next <= ULT_MAX_LV ? `<div class="sk-next"><b>Next</b> ${lines[next - 1]}</div>` : ''}
      ${lines.map((t, i) => i + 1 === next ? '' : `<div style="${i + 1 <= lv ? '' : 'color:var(--ink-muted);'}">${i + 1 <= lv ? '✓' : '▫'} ${t}</div>`).join('')}
      <span style="color:var(--ink-muted); font-size:12px;">💠 Boss Cores: zone bosses drop 2 on the first win, 1 on rematches.</span></div>
    <div class="info-actions"><button class="px-btn btn-gold" ${lv >= ULT_MAX_LV || cores < (cost || 99) ? 'disabled' : ''} onclick="upgradeUltClick()">${lv >= ULT_MAX_LV ? 'MAXED' : `⬆ LV.${next} (💠 ${cost})`}</button></div>`;
}

export function upgradeUltClick(): void {
  if (!upgradeUlt()) return;
  bumpQuest('ult_up');
  SFX.learn();
  persistSave();
  showToast(`⚡ Ultimate upgraded to LV.${ultLevel()}!`);
  renderLobby();
}

function artInfoHtml(): string {
  const a = ARTS[save.classId], rank = artRank(save.skills, save.classId), next = artNext(), sp = availableSkillPoints();
  return `<div class="info-head"><span class="icon-emoji small">${a.icon}</span><b>${a.name}</b><span class="info-tag">RANK ${rank}/${ART_MAX}</span></div>
    <div class="info-text">${Array.from({ length: ART_MAX }, (_, i) => `<span class="sk-pip ${i < rank ? 'on' : ''}"></span>`).join('')}<br/><b>Now:</b> ${a.ranks[rank - 1]}
      ${next ? `<br/><span style="color:var(--sage-d);"><b>Next:</b> ${a.ranks[rank]}</span>` : ''}
      ${next && save.level < next.level ? `<br/><span style="color:var(--berry-d);">🔒 Needs hero LV.${next.level}</span>` : ''}
      <br/><span style="color:var(--ink-muted); font-size:12px;">${[3, 5].filter(n => n > rank).map(n => `Rank ${n}: new move`).join(' • ') || 'Every move of your class art is yours.'}</span></div>
    <div class="info-actions">${resetBtn()}
      <button class="px-btn btn-gold" ${!next || save.level < next.level || sp < next.cost ? 'disabled' : ''} onclick="upgradeArtClick()">${next ? `⬆ RANK ${next.rank} (${next.cost} SP)` : 'MAX'}</button></div>`;
}

export function upgradeArtClick(): void {
  if (!upgradeArt()) return;
  bumpQuest('art_up');
  SFX.learn();
  persistSave();
  showToast(`${ARTS[save.classId].name} is now rank ${artRank(save.skills, save.classId)}!`);
  renderLobby();
}

function renderSkillsPanel(container: HTMLElement, subTabsHtml: string): void {
  const defs = SKILLS[save.classId];
  const tree = hasSkillTree();
  const isUlt = gridSel.skill === '__ult';
  const isSpecial = gridSel.skill === '__special';
  const isArt = gridSel.skill === '__art';
  const unlocked = (save.towerBest || 0) >= SPECIAL_FLOOR;
  const sel = pickSel('skill', defs);
  const sp = availableSkillPoints();
  const entries: GridEntry[] = defs.map(d => ({
    id: d.id, label: d.name, emoji: d.icon,
    bg: d.kind === 'active' ? '#e8c9a0' : '#bcd4c4',
    badge: skillLevel(d.id) > 0 ? `${skillLevel(d.id)}` : undefined
  }));
  let info: string;
  if (isArt) info = artInfoHtml();
  else if (isSpecial) {
    const spec = SPECIALS[save.classId];
    const color = COLOR_GROUP_LABEL[CLASSES[save.classId].atkColor];
    info = `<div class="info-head"><b>${spec.name}</b><span class="info-tag">PvE · AUTO</span></div>
      <div class="info-text">${spec.effect}</div>
      <div class="info-text"><b>${unlocked ? 'READY' : 'Clear Tower F' + SPECIAL_FLOOR}</b> · Every ${SPECIAL_NEED} ${color} blocks. No SP needed.</div>`;
  } else if (isUlt) info = ultInfoHtml();
  else {
    const lv = skillLevel(sel.id);
    const pips = Array.from({ length: skillLimit(sel) }, (_, i) => `<span class="sk-pip ${i < lv ? 'on' : ''}"></span>`).join('');
    const isActive = sel.kind === 'active';
    const limit=skillLimit(sel);
    const nextTxt = lv < limit ? skillValueText(sel, lv + 1) : '';
    const color = sel.color ? ({ crimson: 'RED', frost: 'BLUE', emerald: 'GREEN', gold: 'GOLD' } as Record<string, string>)[sel.color] : '';
    info = `<div class="info-head"><span class="icon-emoji small">${sel.icon}</span><b>${sel.capstone ? '★ ' : ''}${sel.name}</b>
        <span class="info-tag" style="color:${isActive ? 'var(--berry-d)' : 'var(--sage-d)'};">${isActive ? `AUTO • ${sel.need} ${color}` : 'PASSIVE'}</span></div>
      <div class="info-text">${pips} LV.${lv}/${limit}
        ${!skillReqMet(sel) ? `<div style="color:var(--berry-d);">🔒 Needs <b>${defs.find(d => d.id === sel.req)?.name}</b> at LV.${sel.reqLv}</div>` : ''}
        ${lv > 0 ? `<div><b>Now:</b> ${skillValueText(sel, lv)}</div>` : ''}
        ${nextTxt ? `<div class="sk-next"><b>${lv > 0 ? 'Next' : 'LV.1'}</b> ${nextTxt}</div>` : ''}
        ${imbueText(sel.id, lv) ? `<div style="color:var(--lav-d, #6a5a92);">${imbueText(sel.id, lv)}</div>` : ''}
        <div style="color:var(--ink-muted); font-size:12px;">${limit===2?'Side path: LV.2 max. RESET to switch.':mainBranch()===undefined?'First LV.3 sets your main path. Other path capped at LV.2.':'Main path: power surges at LV.3 and LV.5.'}</div></div>
      <div class="info-actions">${resetBtn()}
        <button class="px-btn btn-gold" ${lv >= limit || sp < skillCost(lv) || (lv === 0 && !skillReqMet(sel)) ? 'disabled' : ''} onclick="upgradeSkillClick('${sel.id}')">${lv >= limit ? 'MAX' : `${lv === 0 ? 'UNLOCK' : '⬆ LV UP'} (${skillCost(lv)} SP)`}</button></div>`;
  }
  const ultLv = ULT_UPGRADABLE[save.classId] ? ultLevel(save.classId) : 0;
  const restore = keepScroll(container, 'skills');
  container.innerHTML = subTabsHtml + `
    <div class="fit-tabs">
      <button class="px-btn ult-node ${isUlt ? 'sel' : ''}" onclick="selectGridItem('skill','__ult')">⚡ ULT ${ultLv} <span>💠${save.bossCores || 0}</span></button>
      <button class="px-btn ult-node ${isArt ? 'sel' : ''}" onclick="selectGridItem('skill','__art')">${ARTS[save.classId].icon} ART ${artRank(save.skills, save.classId)}${artReady() ? ' ⬆' : ''}</button>
      <button class="px-btn ult-node ${isSpecial ? 'sel' : ''}" onclick="selectGridItem('skill','__special')">${unlocked ? 'SPECIAL' : 'SPECIAL F10'}</button>
      <span class="fit-tabs-note">🌟 ${sp} SP</span>
    </div>
    <div class="fit-scroll">${tree ? skillTreeHtml(defs, isUlt || isSpecial || isArt ? '' : sel.id) : iconGridHtml('skill', entries, isUlt || isSpecial || isArt ? '' : sel.id)}</div>
    <div class="px-inset info-panel skill-info">${info}</div>`;
  restore();
  void activeValue;
}

export function upgradeSkillClick(id: string): void {
  if (!upgradeSkill(id)) return;
  bumpQuest('skill');
  SFX.learn();
  persistSave();
  renderLobby();
}

// RESET asks inside the game: a second tap within 3 s (PATCH 294, the browser popup is gone)
let resetArmed = 0;
const resetAsked = (): boolean => performance.now() - resetArmed < 3000;
function resetBtn(): string {
  return `<button class="px-btn${resetAsked() ? ' btn-berry' : ''}" onclick="respecSkillsClick()">${resetAsked() ? '↺ SURE?' : '↺ RESET'}</button>`;
}
export function respecSkillsClick(): void {
  if (!resetAsked()) {
    const t = resetArmed = performance.now();
    SFX.click();
    showToast('Tap again to reset. Every skill point comes back.');
    renderLobby();
    setTimeout(() => { if (resetArmed === t) { resetArmed = 0; renderLobby(); } }, 3000);
    return;
  }
  resetArmed = 0;
  respecSkills();
  persistSave();
  showToast('Skills reset. Your points are back.');
  renderLobby();
}

function sellLootInternal(id: string, one = false): number {
  const have = save.loot?.[id] || 0;
  const d = LOOT_BY_ID[id];
  if (!have || !d || !save.loot) return 0;
  const n = one ? 1 : have;
  const gold = Math.round(d.price * (1 + 0.05 * (save.facilities.shop || 0))) * n;
  save.coins += gold;
  if (have - n > 0) save.loot[id] = have - n;
  else delete save.loot[id];
  return gold;
}

let sellConfirm = { id: '', t: 0 };
export function sellLoot(id: string, one = false): void {
  // Forge materials are needed for ENHANCE: selling them takes a second tap (PATCH 113)
  if (FORGE_MATS.includes(id) && (sellConfirm.id !== id || performance.now() - sellConfirm.t > 3000)) {
    sellConfirm = { id, t: performance.now() };
    SFX.click();
    showToast('The Forge needs this! Tap again to sell.');
    return;
  }
  sellConfirm = { id: '', t: 0 };
  const had = save.loot?.[id] || 0;
  const gold = sellLootInternal(id, one);
  if (!gold) return;
  bumpQuest('sell', had - (save.loot?.[id] || 0));
  if (id.startsWith('crop_')) SFX.farm('sell'); else SFX.coins();
  persistSave();
  showToast(`Sold for +${gold}\u00a0G`);
  renderLobby();
}

export function sellAllLoot(): void {
  if (sellConfirm.id !== '*' || performance.now() - sellConfirm.t > 4000) {
    sellConfirm = { id: '*', t: performance.now() };
    SFX.click();
    showToast('They also cook meals and make set gear. Tap again to sell all.');
    return;
  }
  sellConfirm = { id: '', t: 0 };
  let total = 0, crops = false;
  for (const id of Object.keys(save.loot || {})) if (!keepLoot(id)) { const got = sellLootInternal(id); total += got; if (got && id.startsWith('crop_')) crops = true; }
  if (!total) return;
  if (crops) SFX.farm('sell'); else SFX.coins(true);
  persistSave();
  showToast(`Sold all loot for +${total}\u00a0G!`);
  renderLobby();
}

export function buyShopItem(itemId: string, many = 1): void {
  const item = SHOP_CONSUMABLES.find(s => s.id === itemId);
  if (!item) return;
  const error = purchaseShopItem(save, item);
  if (error) { refuse(error); return; }
  let got = 1;
  while (got < many && !purchaseShopItem(save, item)) got++;
  if (got > 1) showToast(`${item.name} x${got} is in your bag 🎒`);
  else if (item.type === 'gem') showToast('Exchanged for a Snow Gem: +1 gem!');
  else if (item.type === 'gem3') showToast('Opened the Snow Gem Chest: +3 gems!');
  else if (item.type === 'pack') showToast(`${item.name} delivered to ${item.contents?.loot ? 'materials' : 'your Bag'}!`);
  else showToast(`${item.name} is in your bag 🎒`);
  if (item.postKrampus) bumpQuest('endgame_buy');
  bumpQuest('buy');
  SFX.pay();
  persistSave();
  renderLobby();
}

export function selectDeckSlot(slotIdx: number): void {
  SFX.click();
  uiFlags.selectedDeckSlot = Math.max(0, Math.min(4, slotIdx));
  if (getCampQuestStep() === 0) {
    advanceCampQuest(0);
  }
  renderLobby();
}

export function assignUnitToDeck(unitId: string): void {
  if (!save.unlockedUnits.includes(unitId)) return;
  SFX.wear('head');
  const targetSlot = uiFlags.selectedDeckSlot;
  const existingIdx = save.deck.indexOf(unitId);
  if (existingIdx !== -1 && existingIdx !== targetSlot) {
    const prev = save.deck[targetSlot];
    save.deck[targetSlot] = unitId;
    save.deck[existingIdx] = prev;
  } else {
    save.deck[targetSlot] = unitId;
  }
  persistSave();
  const u = getUnitById(unitId);
  showToast(`Placed ${u.name} into slot T${targetSlot + 1}!`);
  if (getCampQuestStep() === 0) {
    advanceCampQuest(0);
  }
  renderLobby();
}

function getRecruitCost(baseCost: number): number {
  const tavLv = save.facilities.tavern || 1;
  return Math.round(baseCost * getTavernRecruitDiscountMult(tavLv));
}

function getUnitRequiredTavernLv(u: { rarity: string; unlockCost: number }): number {
  if (u.rarity === 'epic') return u.unlockCost > 420 ? 5 : 4;
  if (u.rarity === 'rare') return u.unlockCost > 240 ? 3 : 2;
  return 1;
}

export function unlockUnit(unitId: string): void {
  const u = getUnitById(unitId);
  if (save.unlockedUnits.includes(unitId)) return;
  const tavLv = save.facilities.tavern || 0;
  const reqLv = getUnitRequiredTavernLv(u);
  if (tavLv < reqLv) {
    refuse(`🔒 Upgrade the Reindeer Tavern to LV.${reqLv} first!`);
    return;
  }
  const cost = getRecruitCost(u.unlockCost);
  if (save.coins < cost) {
    refuse(`Not enough coins (need ${cost}\u00a0G)`);
    return;
  }
  save.coins -= cost;
  save.unlockedUnits.push(unitId);
  save.unitLevels[unitId] = 1;
  bumpQuest('recruit');
  SFX.pay();
  SFX.unitCry(unitId);
  persistSave();
  showToast(`✨ ${u.name} revealed and recruited to your team!`);
  if (getCampQuestStep() === 1) {
    advanceCampQuest(1);
  }
  renderLobby();
}

export function restAtCabin(): void {
  const st = getPlayerStats();
  const curHp = Math.max(1, Math.min(st.maxHp, save.currentHp ?? st.maxHp));
  if (curHp >= st.maxHp) {
    refuse('❤️ HP is already 100% — ready for adventure!');
    return;
  }
  save.currentHp = st.maxHp;
  bumpQuest('rest');
  SFX.heal();
  persistSave();
  showToast(`🛏️ Slept soundly in the cabin! HP fully restored ${st.maxHp}/${st.maxHp}`);
  renderLobby();
}

export function eatTavernMeal(): void {
  const cost = 25;
  const st = getPlayerStats();
  const curHp = Math.max(1, Math.min(st.maxHp, save.currentHp ?? st.maxHp));
  if (curHp >= st.maxHp && save.mealBuff) {
    showToast('🍲 Enjoyed a warm stew! HP full + buff ready for the next stage');
    return;
  }
  if (save.coins < cost) {
    refuse(`Not enough coins (need ${cost}\u00a0G)`);
    return;
  }
  save.coins -= cost;
  save.currentHp = st.maxHp;
  save.mealBuff = true;
  bumpQuest('rest');
  SFX.pay();
  SFX.heal();
  persistSave();
  showToast(`🍲 Delicious winter stew! HP full + +12% Max HP & ATK buff for the next stage!`);
  renderLobby();
}

export function upgradeUnit(unitId: string): void {
  if (!save.unlockedUnits.includes(unitId)) return;
  const forgeLv = save.facilities.forge || 0;
  const maxLv = getForgeMaxUnitLv(forgeLv);
  const u = getUnitById(unitId);
  const curLv = Math.min(MAX_UNIT_LV, save.unitLevels[unitId] || 1);
  if (curLv >= maxLv) {
    refuse(
      maxLv >= MAX_UNIT_LV
        ? `${u.name} has reached the max LV.${MAX_UNIT_LV}!`
        : `Upgrade the Forge to LV.${forgeLv + 1} to unlock LV.${maxLv + 1}!`
    );
    return;
  }
  const rawCost = getUnitUpgradeCost(u, curLv);
  const cost = Math.round(rawCost * getForgeDiscountMult(forgeLv));
  if (save.coins < cost) {
    refuse(`Not enough coins (need ${cost}\u00a0G)`);
    return;
  }
  save.coins -= cost;
  save.unitLevels[unitId] = curLv + 1;
  bumpQuest('unit_up');
  SFX.pay();
  SFX.fuse(3, true);
  persistSave();
  const rk = getUnitRankInfo(curLv + 1);
  showToast(`Upgraded ${u.name} → LV.${curLv + 1} ${rk.badge}!`);
  if (getCampQuestStep() === 2) {
    advanceCampQuest(2);
  }
  renderLobby();
}

export function setAbPreview(st: number): void {
  SFX.click();
  uiFlags.lobbyAbPreview = st;
  [0, 1, 2, 3].forEach(i => document.getElementById('abBtn' + i)?.classList.toggle('active', i === st));
  drawMenuHero(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: Math.min(2, uiFlags.lobbyAbPreview) });
  const art = document.getElementById('cabinHeroArt') as HTMLImageElement | null;
  if (art) art.src = cabinHeroArt();
}

/** Full-body art of the player's own hero for the Cabin header (armor-break preview in 18+ mode). */
function cabinHeroArt(): string {
  const ab = isAdultMode() ? uiFlags.lobbyAbPreview : 0;
  const set = HERO_POSE_SETS[save.classId];
  if (set) return heroPosePath(save.classId, ab >= 3 && set.bonus.length ? set.bonus[0] : set.idle[Math.min(2, ab)]);
  return ab > 0 ? getCutInAssetPath(save.classId, ab, false) : `${import.meta.env.BASE_URL}assets/portraits/${save.classId}.png`;
}

export function renderCampPrompt(nearId: FacilityId | null = campState.nearFacility): void {
  const bar = document.getElementById('campPromptBar');
  if (!bar) return;
  if (!nearId) {
    bar.innerHTML = `<span style="font-size:13.5px; color:var(--ink-muted); font-weight:700;">Tap the snow to walk • Tap a building to enter</span>`;
    return;
  }
  const f = FACILITIES[nearId];
  const lv = save.facilities[nearId] || 0;
  if (lv === 0) {
    const canAfford = save.coins >= f.unlockCost;
    bar.innerHTML = `<span style="font-size:14.5px; font-weight:700;">🔒 ${f.name}</span>
      <button class="px-btn btn-gold" style="font-size:13px; padding:4px 8px;" ${canAfford ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${f.id}')">UNLOCK ${f.unlockCost}\u00a0G</button>`;
  } else if (nearId === 'gate') {
    const canUp = lv < facilityLimit(save) && save.coins >= f.upgradeCosts[lv - 1];
    const upBtn = lv < facilityLimit(save)
      ? `<button class="px-btn btn-gold" style="font-size:12.5px; padding:4px 7px;" ${canUp ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('gate')">LEVEL UP LV.${lv + 1} (${f.upgradeCosts[lv - 1]}\u00a0G)</button>`
      : '';
    bar.innerHTML = `<span style="font-size:11px; font-weight:700;">${f.name} <span class="px-font" style="font-size:7px; color:var(--sage-d);">LV.${lv}/${MAX_FACILITY_LV}</span></span>
      <div style="display:flex; gap:4px;">${upBtn}<button class="px-btn btn-sage" style="font-size:13px; padding:4px 9px;" onclick="openFacilityDrawer('gate')">🗺️ WORLD MAP</button></div>`;
  } else {
    bar.innerHTML = `<span style="font-size:11px; font-weight:700;">${f.name} <span class="px-font" style="font-size:7px; color:var(--sage-d);">LV.${lv}/${MAX_FACILITY_LV}</span></span>
      <button class="px-btn btn-sage" style="font-size:13px; padding:4px 10px;" onclick="openFacilityDrawer('${f.id}')">ENTER ${f.name}</button>`;
  }
}

let activeVisitor: PvpHeroProfile | null = null;

function renderVisitorModal(p: PvpHeroProfile): void {
  const modal = document.getElementById('visitorModal');
  const body = document.getElementById('visitorModalBody');
  if (!modal || !body) return;
  const cls = CLASSES[p.classId] || CLASSES.striker;
  const friends = save.friends || [];
  const isFriend = friends.includes(p.id);
  const deckList = getProfileDeck(p)
    .map(uid => `${getUnitById(uid).name} (LV.${p.deckLevels?.[uid] || 1})`)
    .join(' • ');

  body.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; text-align:left;">
      <div class="px-surface" style="padding:4px; background-color:var(--stage-slate);">
        <canvas id="visitorHeroCanvas" class="px sp-24-3x" width="24" height="24"></canvas>
      </div>
      <div style="flex:1; min-width:0;">
        <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
          <span style="font-size:17px; font-weight:700; color:var(--ink);">${p.name}</span>
          ${isFriend ? '<span class="pvp-tag-me">♥ FRIEND</span>' : ''}
          ${p.isBot ? '<span class="pvp-tag-bot">RIVAL AI</span>' : '<span class="pvp-tag-real">PLAYER</span>'}
        </div>
        <div style="font-size:13.5px; color:var(--berry-d); font-weight:700;">LV.${p.level} ${cls.en} — ${cls.th}</div>
        <div style="font-size:13px; color:var(--gold-d); font-weight:700;">🏆 ELO ${p.rating} • POWER ${p.powerScore}</div>
      </div>
    </div>
    <div class="px-inset" style="padding:7px 9px; font-size:13.5px; text-align:left; line-height:1.5;">
      <div><b>STATS:</b> HP ${p.stats.maxHp} • ATK ${p.stats.atk} • DEF ${p.stats.def} • MAG ${p.stats.mag} • SPD ${p.stats.spd}</div>
      <div style="margin-top:3px;"><b>PvP RECORD:</b> WINS ${p.wins} / LOSSES ${p.losses} • STARS ★${p.starsTotal}</div>
      <div style="margin-top:3px; color:var(--ink-muted);"><b>🎴 UNIT DECK:</b> ${deckList}</div>
    </div>
    <div style="display:flex; gap:6px;">
      <button class="px-btn ${isFriend ? 'btn-sage' : 'btn-gold'}" style="flex:1; font-size:14.5px; padding:7px 6px;" onclick="toggleVisitorFriend('${p.id}')">
        ${isFriend ? '💚 FRIEND (REMOVE)' : '🤝 ADD FRIEND'}
      </button>
      <button class="px-btn btn-berry" style="flex:1; font-size:14.5px; padding:7px 6px;" onclick="challengeVisitorPvp('${p.id}')">
        ⚔️ PvP CHALLENGE
      </button>
    </div>
    ${isHere(p.id) ? '<button class="px-btn btn-gold" data-raid style="font-size:14.5px; padding:7px 6px;">🤝 INVITE TO A RAID</button>' : ''}
    ${p.id === save.pvpId ? '' : '<button class="px-btn" data-letter style="font-size:14.5px; padding:7px 6px;">✉️ SEND A LETTER</button>'}
  `;

  drawMenuHero(document.getElementById('visitorHeroCanvas') as HTMLCanvasElement | null, {
    raceId: p.raceId,
    classId: p.classId,
    hairColor: p.hairColor,
    hairStyle: p.hairStyle,
    trimColor: p.trimColor,
    equipped: p.equipped,
    gear: p.id === save.pvpId ? myGear() : p.look,
    abStage: 0
  });
  const letter = body.querySelector<HTMLButtonElement>('[data-letter]');
  if (letter) letter.onclick = () => openMail('write', p);
  const ask = body.querySelector<HTMLButtonElement>('[data-raid]');
  if (ask) ask.onclick = () => { closeVisitorModal(); inviteToRaid(p.id, p.name); };
  modal.classList.add('open');
}

export function openVisitorModal(profileId: string): void {
  SFX.open();
  void fetchProfile(profileId).then(p => {
    if (!p) { showToast('Could not read this hero right now.'); return; }
    if (!document.getElementById('lobbyScreen')?.classList.contains('active')) return;
    activeVisitor = p;
    renderVisitorModal(p);
  });
}

export function closeVisitorModal(): void {
  SFX.close();
  activeVisitor = null;
  document.getElementById('visitorModal')?.classList.remove('open');
}

export function toggleVisitorFriend(profileId: string): void {
  const p = activeVisitor?.id === profileId ? activeVisitor : getCampVisitorById(profileId);
  if (!p) return;
  if (!Array.isArray(save.friends)) save.friends = [];
  const idx = save.friends.indexOf(profileId);
  if (idx >= 0) {
    save.friends.splice(idx, 1);
    SFX.click();
    showToast(`Removed ${p.name} from your friends`);
  } else {
    save.friends.push(profileId);
    SFX.win();
    showToast(`🤝 Added ${p.name} as a village friend!`);
  }
  persistSave();
  renderVisitorModal(p);
}

export function challengeVisitorPvp(profileId: string): void {
  const p = activeVisitor?.id === profileId ? activeVisitor : getCampVisitorById(profileId);
  if (!p) return;
  closeVisitorModal();
  startPvpBattle(p);
}

export function interactCampNpc(npcId: VillageNpcId): void {
  const npc = VILLAGE_NPC_MAP[npcId];
  if (!npc) return;
  SFX.click();

  const ev = getActiveEventForNpc(npcId, save);
  if (ev) {
    playStorySequence(null, ev.buildSteps(save.name, save.classId), () => {
      if (!save.claimedNpcEvents) save.claimedNpcEvents = [];
      if (!save.claimedNpcEvents.includes(ev.id)) {
        save.claimedNpcEvents.push(ev.id);
        ev.applyReward(save);
        SFX.win();
        persistSave();
        showToast(`🎉 Event complete "${ev.title}": ${ev.rewardLabel}!`);
        renderLobby();
      }
    });
    return;
  }

  // PATCH 122: '?' quests — turn in a finished one first, else offer the next one
  const qs = npcQuestState(npcId);
  const heroArt = `./assets/portraits/${save.classId}.png`;
  if (qs.ready) {
    const q = qs.ready;
    playStorySequence(null, [questThanks(q, questRewardLines(q))], () => {
      const lines = claimQuest(q.id);
      if (lines) {
        SFX.win();
        showToast(`🎁 Quest reward: ${lines.map(l => l.split(':')[0]).join(' • ')}`);
        renderLobby();
      }
    });
    return;
  }
  if (qs.offer) {
    const q = qs.offer;
    playStorySequence(null, [
      { speaker: `🦌 ${npc.name}`, pointer: '📜 New quest', title: q.title, body: q.teach, leftArt: heroArt, rightArt: npc.art, activeSide: 'right' },
      {
        speaker: `🦌 ${npc.name}`, pointer: '📜 Quest accepted', title: `GOAL: ${q.goal}`,
        body: `<b>REWARD</b><br>${questRewardLines(q).join('<br>')}<br><br><small>Track it in the 📜 bar at the top. GO in the Quest Log takes you there.</small>`,
        leftArt: heroArt, rightArt: npc.art, activeSide: 'right'
      }
    ], () => {
      acceptQuest(q.id);
      showToast(`📜 Quest accepted: ${q.title}`);
      renderLobby();
    });
    return;
  }

  // Cozy village banter when no special ! event is active right now
  const line = npc.chatLines[Math.floor(Math.random() * npc.chatLines.length)];
  playStorySequence(null, [
    {
      speaker: `🦌 ${npc.name}`,
      pointer: '💬 Chat in the Reindeer Village',
      title: `Say hello to ${save.name}!`,
      body: `<i>"${line}"</i>`,
      leftArt: `./assets/portraits/${save.classId}.png`,
      rightArt: npc.art,
      activeSide: 'right'
    }
  ]);
}

export function initCampDrawerBridge(): void {
  window.addEventListener('guided-tut-closed', () => {
    requestAnimationFrame(() => syncCampQuestSpotlight());
  });
  registerCampCallbacks(
    id => openFacilityDrawer(id),
    nearId => renderCampPrompt(nearId),
    id => openVisitorModal(id),
    npcId => interactCampNpc(npcId)
  );
}

let endingPlaying = false;
function showPendingEnding(): boolean {
  if (!save.hasSave || !save.clearedCampaign || save.endingSeen) return false;
  if (endingPlaying) return true;
  endingPlaying = true;
  const hero = save;
  playStorySequence('campaign_ending_v123',
    getEndingStory(hero.name, Object.values(hero.stars).reduce((a, b) => a + b, 0), hero.level, hero.questStats?.wins || 0, hero.classId),
    () => {
      endingPlaying = false;
      if (save !== hero) return; // roster changed rather than completing this hero's story
      save.endingSeen = true;
      save.hardUnlocked = true;
      persistSave();
      renderLobby();
    });
  return true;
}

export function renderLobby(): void {
  dailyBackups();
  farmFab();
  const cls = CLASSES[save.classId];

  // Top Camp HUD bar
  const lbName = document.getElementById('lbName');
  const lbSub = document.getElementById('lbSub');
  const lbCoins = document.getElementById('lbCoins');
  const lbGems = document.getElementById('lbGems');
  if (lbName) lbName.textContent = save.name;
  if (lbSub) lbSub.textContent = `LV.${save.level} ${cls.en}`;
  if (lbCoins) lbCoins.textContent = String(save.coins);
  if (lbGems) lbGems.textContent = String(save.gems);
  drawMenuHero(document.getElementById('lobbyMiniCanvas') as HTMLCanvasElement | null, { abStage: 0 });
  renderCampQuestBanner();

  // Update quick-walk bar badges (locked/level indicator)
  (['cabin', 'shop', 'forge', 'tavern', 'gate'] as const).forEach(fid => {
    const btn = document.getElementById('qw_' + fid);
    const lv = save.facilities[fid] || 0;
    if (btn) {
      btn.classList.toggle('locked', lv === 0);
      btn.classList.toggle('active', uiFlags.activeDrawer === fid);
      if (uiFlags.activeDrawer === fid) lookedIn(fid);
      btn.classList.toggle('note', hasNote(fid));
    }
  });

  renderCampPrompt(campState.nearFacility);

  // Facility Drawer overlay
  const drawer = document.getElementById('campDrawer');
  const drawerTitle = document.getElementById('campDrawerTitle');
  const drawerHeaderBar = document.getElementById('campDrawerUpgradeBar');
  const drawerBody = document.getElementById('campDrawerBody');
  if (!drawer || !drawerTitle || !drawerHeaderBar || !drawerBody) return;

  const fid = uiFlags.activeDrawer;
  if (!fid) {
    drawer.classList.remove('open');
    if (!showPendingEnding() && !showUnlocks()) { startGuidedTutorial('camp', false); mailTick(); marketTick(); }
    requestAnimationFrame(() => syncCampQuestSpotlight());
    return;
  }
  drawer.classList.add('open');

  const f = FACILITIES[fid];
  const lv = Math.min(MAX_FACILITY_LV, save.facilities[fid] || 0);
  drawerTitle.textContent = lv > 0 ? `${f.name} (LV.${lv}/${MAX_FACILITY_LV})` : `🔒 ${f.name}`;

  const npcInfo: Record<string, { name: string; role: string; img: string; line: string }> = {
    cabin: {
      name: save.name || 'Noel',
      role: CLASSES[save.classId]?.en || 'Hero',
      img: cabinHeroArt(),
      line: (CLASS_QUOTES[save.classId] || 'Home sweet cabin.').replace(/^\W*"|"$/g, '')
    },
    forge: {
      name: 'Winter Blacksmith',
      role: 'Village Weaponsmith',
      img: `${import.meta.env.BASE_URL}assets/npcs/forge.png`,
      line: lv >= 2 ? 'The furnace is hot! What shall we make today?' : 'Welcome! A better furnace means better blueprints.'
    },
    shop: {
      name: 'Reindeer Shopkeeper',
      role: 'Cocoa & Potion Seller',
      img: `${import.meta.env.BASE_URL}assets/npcs/shop.png`,
      line: lv >= 2 ? 'New goods today! Cocoa before the boss fight?' : 'Some warm cocoa? A bigger shop has better goods!'
    },
    tavern: {
      name: 'Reindeer Bartender',
      role: 'Tavern Owner',
      img: `${import.meta.env.BASE_URL}assets/npcs/tavern.png`,
      line: 'Hungry? Bring me what the monsters drop and I will cook.'
    }
  };
  const npc = npcInfo[fid];

  if (drawer) drawer.dataset.room = fid; // illustrated interior (theme.css, PATCH 197)

  // If facility is LOCKED (lv === 0), show mystery NPC silhouette + unlock panel!
  if (lv === 0) {
    const canBuy = save.coins >= f.unlockCost;
    drawerHeaderBar.innerHTML = npc
      ? `
        <div class="shop-rpg-stage theme-${fid}">
          <div class="shop-rpg-npc-col">
            <img src="${npc.img}" class="shop-rpg-npc-img locked-sil" alt="???" />
          </div>
          <div class="shop-rpg-info-col">
            <div class="shop-rpg-toprow">
              <span class="shop-rpg-nameplate">🔒 ??? (Owner)</span>
              ${PURSE()}
            </div>
            <div class="shop-rpg-bubble">"Build the <b>${f.name}</b> to unlock its services and meet the owner!"</div>
          </div>
        </div>
      `
      : PURSE();
    drawerBody.innerHTML = `
      <div class="px-inset" style="padding:12px; text-align:center; display:flex; flex-direction:column; gap:8px;">
        <div style="font-size:17px; font-weight:700; color:var(--berry-d);">${f.name} NOT BUILT YET</div>
        <div style="font-size:14.5px; color:var(--ink);">${f.desc}</div>
        <div style="font-size:13.5px; color:var(--sage-d); font-weight:700;">LV.1: ${f.levelPerks[0]}</div>
        <button class="px-btn btn-gold" style="margin-top:4px;" ${canBuy ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${fid}')">
          BUILD ${f.name} (${f.unlockCost} coins)
        </button>
      </div>
    `;
    hydrateAllIcons();
    requestAnimationFrame(() => syncCampQuestSpotlight());
    return;
  }

  // Build Upgrade Strip HTML
  let upgradeBarHtml = '';
  if (lv < MAX_FACILITY_LV && lv >= facilityLimit(save)) {
    upgradeBarHtml = `<div class="shop-rpg-upgrade-bar"><div class="up-next"><b>LV.${lv + 1}</b> • Clear ${lv === 8 ? 'HARD' : 'HELL'} Zone 1 to unlock</div></div>`;
  } else if (lv < MAX_FACILITY_LV) {
    const upCost = f.upgradeCosts[lv - 1];
    const canUp = save.coins >= upCost;
    upgradeBarHtml = `
      <div class="shop-rpg-upgrade-bar" title="LV.${lv}: ${f.levelPerks[lv - 1]}">
        <div class="up-next"><b>LV.${lv} ▶ ${lv + 1}:</b> ${f.levelPerks[lv]}</div>
        <button class="px-btn btn-gold up-btn" ${canUp ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${fid}')">⬆ ${upCost}\u00a0G</button>
      </div>
    `;
  } else {
    upgradeBarHtml = `
      <div class="shop-rpg-upgrade-bar">
        <span style="font-size:12.5px; font-weight:700; color:#f2cf72;">👑 MAX LEVEL LV.${MAX_FACILITY_LV}: ${f.levelPerks[MAX_FACILITY_LV - 1]}</span>
      </div>
    `;
  }

  if (npc) {
    drawerHeaderBar.innerHTML = `
      <div class="shop-rpg-stage theme-${fid}">
        <div class="shop-rpg-npc-col">
          <img ${fid === 'cabin' ? 'id="cabinHeroArt" ' : ''}src="${npc.img}" class="shop-rpg-npc-img${fid === 'cabin' ? ' cabin-hero-art' : ''}" alt="${npc.name}" />
        </div>
        <div class="shop-rpg-info-col">
          <div class="shop-rpg-toprow">
            <span class="shop-rpg-nameplate">${npc.name}</span>
            ${PURSE()}
          </div>
          <div class="shop-rpg-bubble">"${npc.line}"</div>
          ${upgradeBarHtml}
        </div>
      </div>
    `;
  } else {
    drawerHeaderBar.innerHTML = PURSE() + upgradeBarHtml; // no shopkeeper here: the money gets its own strip
  }

  drawerBody.classList.toggle('fit-body', fid === 'shop' || fid === 'forge' || fid === 'tavern' || fid === 'cabin' || fid === 'gate');
  if (fid === 'cabin') {
    renderCabinContent(drawerBody);
  } else if (fid === 'forge') {
    renderForgeContent(drawerBody, lv);
  } else if (fid === 'shop') {
    renderShopContent(drawerBody, lv);
  } else if (fid === 'tavern') {
    renderTavernContent(drawerBody, lv);
  } else if (fid === 'gate') {
    renderGateContent(drawerBody, lv);
  }

  hydrateAllIcons();
  requestAnimationFrame(() => syncCampQuestSpotlight());
  rollPurse();
}

function renderRunes(container: HTMLElement, tabs: string, selected: Rune = RUNES[0]): void {
  const best = save.towerBest || 0;
  const active = equippedRunes(save.runes, best);
  const slots = runeSlots(best);
  const locked = best < selected.floor;
  const wearing = active.includes(selected);
  const full = active.length >= slots && !wearing;
  const next = slotFloors[slots];
  container.innerHTML = tabs + `
    <div class="rune-strip">PvE · ${active.length}/${slots} SLOTS
      <span>${next ? 'Next slot: Tower F' + next : 'All slots open'}</span></div>
    <div class="fit-scroll">
      <div class="rune-grid">${RUNES.map((r,i) => `
        <button class="rune-tile" data-rune="${i}" aria-label="${r.name}" aria-pressed="${selected === r}">
          <canvas class="px" width="15" height="15"></canvas>
          <span>${active.includes(r) ? 'EQUIPPED' : best < r.floor ? 'F' + r.floor : r.name}</span>
        </button>`).join('')}</div>
    </div>
    <div class="px-inset info-panel">
      <b>${selected.name} · ${selected.text}</b>
      <div>${locked ? 'Clear Frost Tower Floor ' + selected.floor + ' to unlock.' : full ? 'Remove another rune to make room.' : 'Free to switch. No effect in PvP.'}</div>
      <button data-equip class="px-btn btn-gold" ${locked || full ? 'disabled' : ''}>${locked ? 'LOCKED' : wearing ? 'REMOVE' : full ? 'SLOTS FULL' : 'EQUIP'}</button>
    </div>`;
  container.querySelectorAll<HTMLButtonElement>('[data-rune]').forEach((button, i) => {
    const rune = RUNES[i];
    const c = button.querySelector('canvas')!.getContext('2d')!;
    const dim = best < rune.floor;
    const jewel = c.createLinearGradient(2,0,13,15);
    const hue = dim ? '#928da0' : rune.color;
    jewel.addColorStop(0, dim ? '#bbb6c6' : '#fffde3');
    jewel.addColorStop(.34,hue);
    jewel.addColorStop(.52,'#393155');
    jewel.addColorStop(.85,hue);
    jewel.addColorStop(1,'#271e41');
    if (!dim && (active.includes(rune) || rune === selected)) {
      c.canvas.classList.add('lit-rune');
      c.canvas.style.color = hue;
    }
    for (let y = 0; y < 15; y++) {
      const edge = Math.max(0, Math.abs(7-y)-3);
      c.fillStyle = jewel;
      c.fillRect(edge,y,15-2*edge,1);
      if (y > 1 && y < 13) {
        c.fillStyle = dim ? '#575161' : '#2e2743';
        c.fillRect(edge+2,y,11-2*edge,1);
      }
    }
    c.fillStyle = dim ? '#aaa6b5' : '#fff4c7';
    rune.rows.forEach((row,y) => {
      for (let x=0; x<9; x++) if (row & (1 << x)) c.fillRect(3+x,3+y,1,1);
    });
    button.onclick = () => { SFX.click(); renderRunes(container, tabs, rune); };
  });
  container.querySelector<HTMLButtonElement>('[data-equip]')!.onclick = () => {
    if (locked || full) return;
    save.runes = (wearing ? active.filter(r => r !== selected) : [...active, selected]).map(r => r.id);
    persistSave();
    wearing ? SFX.click() : SFX.learn();
    renderLobby();
    if (container.isConnected) renderRunes(container, tabs, selected);
  };
}

function renderCabinContent(container: HTMLElement): void {
  if (fixSkillTreeSave()) { persistSave(); showToast('Skill paths updated. Excess SP refunded. RESET to switch.'); }
  const isHero = uiFlags.cabinSubTab === 'hero';
  const isSkills = uiFlags.cabinSubTab === 'skills';
  const pSt = getPlayerStats();
  const curHp = Math.max(1, Math.min(pSt.maxHp, save.currentHp ?? pSt.maxHp));
  const needsHeal = curHp < pSt.maxHp;
  const subTabsHtml = `
    <div class="inv-filter-row fit-tabs" style="margin-bottom:0;">
      <button class="inv-filter-btn ${isHero ? 'active' : ''}" onclick="setCabinSubTab('hero')">HERO<span class="cabin-extra"> & GEAR</span></button>
      <button class="inv-filter-btn ${uiFlags.cabinSubTab === 'deck' ? 'active' : ''}" onclick="setCabinSubTab('deck')">DECK</button>
      <button class="inv-filter-btn ${isSkills ? 'active' : ''}" onclick="setCabinSubTab('skills')">SKILLS${availableSkillPoints() > 0 ? ` <span class="cabin-extra">(${availableSkillPoints()}</span>!<span class="cabin-extra">)</span>` : ''}</button>
      <button class="inv-filter-btn ${uiFlags.cabinSubTab === 'runes' ? 'active' : ''}" onclick="setCabinSubTab('runes')">RUNES</button>
      ${save.classId === 'frost' ? `<button class="inv-filter-btn ${uiFlags.cabinSubTab === 'path' ? 'active' : ''}" onclick="setCabinSubTab('path')">PATH</button>` : ''}
    </div>
  `;

  if (uiFlags.cabinSubTab === 'path' && save.classId !== 'frost') uiFlags.cabinSubTab = 'hero';
  if (uiFlags.cabinSubTab === 'path') {
    renderPath(container, subTabsHtml, renderLobby);
    return;
  }
  if (uiFlags.cabinSubTab === 'runes') {
    renderRunes(container, subTabsHtml);
    return;
  }
  if (isHero) {
    // PATCH 116 (one-screen rule): hero strip + equip row + filter stay fixed, only the bag grid scrolls,
    // tapping an item / slot / 📖 fills the info panel at the bottom.
    const st = getPlayerStats();
    const cls = CLASSES[save.classId];
    const shortSlot: Record<EquipSlot, string> = { head: 'Head', weapon: 'Hand', outfit: 'Body' };
    const swaps = new Map(save.inventory.filter(id => ITEMS[id]).map(id => [id, trySwap(id)]));
    const worn = (id: string): boolean => save.equipped[ITEMS[id].slot] === id;
    const up = (id: string): boolean => !worn(id) && canEquipItem(ITEMS[id]) && isUpgrade(st, swaps.get(id)!.stats, swaps.get(id)!.sets);
    const filteredInv = sortedGear(save.inventory).filter(id => uiFlags.invFilter === 'all' || ITEMS[id].slot === uiFlags.invFilter);
    if (uiFlags.invSort === 'new') filteredInv.sort((a, b) => save.inventory.indexOf(b) - save.inventory.indexOf(a));
    if (uiFlags.invSort === 'best') filteredInv.sort((a, b) => Number(canEquipItem(ITEMS[b])) - Number(canEquipItem(ITEMS[a])) || gearScore(swaps.get(b)!.stats, cls.bars) - gearScore(swaps.get(a)!.stats, cls.bars));
    const sel = uiFlags.selectedInvId === '__class' || (uiFlags.selectedInvId && ITEMS[uiFlags.selectedInvId]) ? uiFlags.selectedInvId : save.equipped.weapon;
    const wornSets = setCounts();
    const setMark = (id: string): string => { const sid = ITEMS[id].set; return sid ? `<span class="gear-set ${GEAR_SETS[sid].color} ${wornSets[sid] ? 'mine' : ''}"></span>` : ''; };
    const tiles = filteredInv.map((id, i) => `<button class="icon-tile gear-tile ${id === sel ? 'sel' : ''} ${canEquipItem(ITEMS[id]) ? '' : 'locked'}" data-rar="${itemRarity(id)}" onpointerdown="onInvPointerDown(event,'${id}')">
        <canvas id="invIco_${i}" class="px ic-16-2x" width="16" height="16"></canvas>
        ${setMark(id)}${worn(id) ? '<span class="gear-eq">E</span>' : ''}${up(id) ? '<span class="gear-up">▲</span>' : ''}${gearPlus(id) ? `<span class="slot-badge">+${gearPlus(id)}</span>` : ''}
      </button>`).join('');

    let info = '';
    if (sel === '__class') {
      info = `<div class="info-head">📖 <b>${cls.th}</b><span class="info-tag">SPD ${st.spd} • CRIT ${st.crit}%</span></div>
        <div class="info-text"><b style="color:var(--gold-d);">⚔ STRIKE:</b> ${describeNormalAttack(save.classId)}<br/>
        <b style="color:var(--berry-d);">⚡ ULT ${cls.activeName}:</b> ${cls.activeDesc}<br/>
        <b style="color:var(--sage-d);">★ PASSIVE:</b> ${cls.passiveDesc}</div>`;
    } else if (sel && ITEMS[sel]) {
      const it = ITEMS[sel];
      const isEq = worn(sel);
      const r = itemRarity(sel);
      const detail = isEq || uiFlags.gearDetail;
      let body = statLine(sel, gearPlus(sel)) + gearExtraHtml(sel);
      if (!detail) body = compareHtml(sel, swaps.get(sel)!);
      info = `<div class="info-head"><canvas id="infoIco" class="px gear-preview" style="--rim:${RARITY_COLOR[r]}" width="16" height="16"></canvas><b>${gearName(sel)}</b>
          <span class="info-tag" style="color:${RARITY_COLOR[r]};">${r.toUpperCase()} • ${shortSlot[it.slot]}</span></div>
        <div class="info-text">${body}</div>
        <div class="info-actions">
          ${isEq ? '' : `<button class="px-btn" onclick="toggleGearDetail()">${detail ? 'COMPARE' : 'DETAILS'}</button>`}
          <button class="px-btn" onclick="openFacilityTab('forge','enhance')">🔨 ENHANCE</button>
          ${isEq ? '<button class="px-btn" disabled>✓ EQUIPPED</button>'
            : canEquipItem(it) ? `<button class="px-btn btn-sage" onclick="equipItem('${sel}')">EQUIP</button>`
            : `<button class="px-btn" disabled>🔒 ${(it.classes || []).join('/').toUpperCase()}</button>`}
        </div>`;
    }
    const sets = Object.entries(setCounts()).filter(([, n]) => n >= 2).map(([id, n]) => `${GEAR_SETS[id].name} ${n}/3${n >= 3 ? ' ★' : ''}`).join(' • ');

    const scrolled = container.querySelector('.gear-info') ? container.querySelector('.fit-scroll')?.scrollTop || 0 : 0;
    container.innerHTML = subTabsHtml + `
      <div class="hero-strip">
        <div class="hs-art">
          <canvas id="lobbyHeroCanvas" class="px sp-24-3x" width="24" height="24"></canvas>
          <div class="ab-row">
            ${[0, 1, 2].map(i => `<button id="abBtn${i}" class="ab-btn ${uiFlags.lobbyAbPreview === i ? 'active' : ''}" onclick="setAbPreview(${i})">${i + 1}</button>`).join('')}
            ${isAdultMode() && HERO_POSE_SETS[save.classId]?.bonus.length ? `<button id="abBtn3" class="ab-btn ${uiFlags.lobbyAbPreview === 3 ? 'active' : ''}" onclick="setAbPreview(3)">★</button>` : ''}
          </div>
        </div>
        <div class="hs-stats">
          <div class="hs-name">${save.name} <span>LV.${save.level}</span></div>
          <div class="hs-xp"><i style="width:${Math.min(100, Math.round(save.xp / xpToNext(save.level) * 100))}%"></i></div>
          <div class="hs-grid">
            <span>❤ ${curHp}/${pSt.maxHp}</span><span>⚔ ${st.atk}</span>
            <span>🛡 ${st.def}</span><span>✨ ${st.mag}</span>
            <span><i>CRIT</i> ${st.crit}%</span><span><i>SPD</i> ${st.spd}</span>
          </div>
          <div class="hs-btns">
            <button class="px-btn ${needsHeal ? 'btn-sage' : ''}" ${needsHeal ? '' : 'disabled'} onclick="restAtCabin()" title="Rest: free full heal">REST</button>
            <button class="px-btn ${sel === '__class' ? 'btn-gold' : ''}" onclick="selectInv('__class')" title="Class skills">CLASS</button>
            <button class="px-btn" onclick="openRecustomize()" title="Rename">NAME</button>
          </div>
        </div>
        <div class="hs-slots">
        ${(['head', 'weapon', 'outfit'] as const).map(sl => `<button id="eqDrop_${sl}" class="icon-tile eq-tile ${uiFlags.invFilter === sl || save.equipped[sl] === sel ? 'sel' : ''}" data-slot="${sl}" onclick="pickGearSlot('${sl}')" title="${shortSlot[sl]}">
            <canvas id="eqIco_${sl}" class="px ic-16-2x" width="16" height="16"></canvas>
            ${gearPlus(save.equipped[sl]) ? `<span class="slot-badge">+${gearPlus(save.equipped[sl])}</span>` : ''}
          </button>`).join('')}
        </div>
      </div>
      ${sets ? `<div class="eq-sets">SET: ${sets}</div>` : ''}
      <div class="fit-tabs">
        ${(['all', 'head', 'weapon', 'outfit'] as const).map(f => `<button class="inv-filter-btn ${uiFlags.invFilter === f ? 'active' : ''}" onclick="setInvFilter('${f}')">${f === 'all' ? 'ALL' : shortSlot[f].toUpperCase()}</button>`).join('')}
        <button class="inv-filter-btn gear-sort" onclick="cycleGearSort()" title="Change the order">⇅ ${uiFlags.invSort.toUpperCase()}</button>
      </div>
      <div class="fit-scroll"><div class="icon-grid">${tiles || '<div class="info-text">No gear here yet.</div>'}</div></div>
      <div class="px-inset info-panel gear-info">${info}</div>
    `;
    const list = container.querySelector('.fit-scroll');
    if (list) list.scrollTop = scrolled;

    drawMenuHero(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: Math.min(2, uiFlags.lobbyAbPreview) });
    (['head', 'weapon', 'outfit'] as const).forEach(sl =>
      drawItemIcon16(document.getElementById('eqIco_' + sl) as HTMLCanvasElement | null, save.equipped[sl])
    );
    filteredInv.forEach((id, i) =>
      drawItemIcon16(document.getElementById('invIco_' + i) as HTMLCanvasElement | null, id)
    );
    if (sel && ITEMS[sel]) drawItemIcon16(document.getElementById('infoIco') as HTMLCanvasElement | null, sel);
  } else if (isSkills) {
    renderSkillsPanel(container, subTabsHtml);
  } else {
    // Cabin Deck Builder (PATCH 119, one screen): 5 team slots fixed, owned units grid scrolls, info panel sets the slot.
    const ownedUnits = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const u = pickSel('roster', ownedUnits);
    const rosEntries: GridEntry[] = ownedUnits.map(x => {
      const di = save.deck.indexOf(x.id);
      return { id: x.id, label: x.name, ...unitTile(x), badge: di !== -1 ? `T${di + 1}` : undefined, draw: el => drawUnitIcon(el, x.id) };
    });
    const slotN = uiFlags.selectedDeckSlot;
    const inDeckIdx = save.deck.indexOf(u.id);
    const lv = save.unitLevels[u.id] || 1;
    const info = `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16" style="${unitTileStyle(u)} border:2px solid;"></canvas><b>${unitName(save, u.id)}</b> ${unitColorTag(u)}<span class="info-tag">LV.${lv}</span></div>
      <div class="info-text">DMG ${getUnitPower(u, lv)} • ${u.trait}<br/><span style="color:var(--ink-muted);">Tile colour = block colour in battle. ⚔ = your STRIKE colour.</span></div>
      <div class="info-actions">${inDeckIdx === slotN
        ? `<button class="px-btn" disabled>✓ IN T${slotN + 1}</button>`
        : `<button class="px-btn btn-sage" onclick="assignUnitToDeck('${u.id}')">${inDeckIdx !== -1 ? `⇄ T${inDeckIdx + 1} ↔ T${slotN + 1}` : `SET T${slotN + 1}`}</button>`}</div>`;
    container.innerHTML = subTabsHtml + `
      <div class="deck-row">
        ${save.deck.map((uid, idx) => {
          const du = getUnitById(uid);
          return `<button class="icon-tile deck-slot-card ${slotN === idx ? 'sel selected' : ''}" style="${unitTileStyle(du)}" onclick="selectDeckSlot(${idx})">
            <span class="eq-lbl">T${idx + 1}</span>
            <canvas id="dkSlot_${idx}" class="px ic-16-2x" width="16" height="16"></canvas>
            <span class="slot-badge">${save.unitLevels[uid] || 1}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="fit-tabs"><span class="fit-tabs-note" style="margin-left:0;">Pick a slot, then a unit</span><span class="fit-tabs-note">${ownedUnits.length}/20</span></div>
      <div class="fit-scroll">${iconGridHtml('roster', rosEntries, u.id)}</div>
      <div class="px-inset info-panel">${info}</div>
    `;
    save.deck.forEach((uid, idx) => {
      const el = document.getElementById('dkSlot_' + idx) as HTMLCanvasElement | null;
      if (el) drawUnitIcon(el, uid);
    });
    drawGrid('roster', rosEntries);
    const ic = document.getElementById('infoIco') as HTMLCanvasElement | null;
    if (ic) drawUnitIcon(ic, u.id);
  }
}

const SLOT_SHORT: Record<EquipSlot, string> = { head: 'Head', weapon: 'Hand', outfit: 'Body' };

/** The hero's numbers and set pieces if this item were worn. */
function trySwap(id: string): { stats: Stats6; sets: ReturnType<typeof setChanges> } {
  const slot = ITEMS[id].slot, was = save.equipped[slot], before = setCounts();
  save.equipped[slot] = id;
  const stats = getPlayerStats(), sets = setChanges(before, setCounts());
  save.equipped[slot] = was;
  return { stats, sets };
}

/** Hero numbers after swapping to this item, against what is worn now (PATCH 336, shared with the Forge). */
function compareHtml(id: string, swap = trySwap(id), changedOnly = false): string {
  const st = getPlayerStats(), it = ITEMS[id], worn = save.equipped[it.slot];
  const cells = STAT_ROWS.filter(([k]) => !changedOnly || delta(st, swap.stats, k)).map(([k, name]) => cmpCell(name, swap.stats[k], delta(st, swap.stats, k))).join('');
  const setRows = swap.sets.map(c => `<div class="${c.to > c.from ? 'up' : 'down'}">${c.to > c.from ? '▲ Gain' : '▼ Lose'} ${GEAR_SETS[c.id].name} ${Math.max(c.from, c.to)}-piece</div>`).join('');
  const had = colorBonusText(ITEMS[worn]), has = colorBonusText(it);
  const lost = had && (!has || colorOfItem(ITEMS[worn]) !== colorOfItem(it)) ? `<div class="down">▼ Lose the ${GEAR_COLOR_NAME[colorOfItem(ITEMS[worn])]} bonus</div>` : '';
  const colour = lost + (has ? `<div>${GEAR_COLOR_NAME[colorOfItem(it)]}: ${has}</div>` : '');
  return `<div class="cmp-vs">If you swap ${gearName(worn)}:</div><div class="cmp-grid">${cells}</div>${setRows}${colour}`;
}
const cmpCell = (name: string, value: number, d: number): string =>
  `<span class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}"><i>${name}</i> ${value}${d ? `<em>${d > 0 ? '▲' : '▼'}${Math.abs(d)}</em>` : ''}</span>`;
/** One item's own numbers from one + level to the next. */
function plusHtml(id: string, plus: number): string {
  const it = ITEMS[id], at = (v: number, p: number) => Math.round(v * plusMult(p) * 10) / 10;
  const cells = STAT_ROWS.map(([, name], i) => {
    const v = [it.hp, it.atk, it.def, it.mag, it.crit, it.spd || 0][i];
    const a = i === 5 ? at(v, plus) : Math.round(v * plusMult(plus)), b = i === 5 ? at(v, plus + 1) : Math.round(v * plusMult(plus + 1));
    return v ? cmpCell(name, b, Math.round((b - a) * 10) / 10) : '';
  }).join('');
  return `<div class="cmp-grid">${cells}</div>`;
}
const slotTabs = (extra = ''): string => `<div class="sell-bar">${(['all', 'head', 'weapon', 'outfit'] as const).map(f =>
  `<button class="inv-filter-btn ${uiFlags.forgeSlot === f ? 'active' : ''}" onclick="setForgeSlot('${f}')">${f === 'all' ? 'ALL' : SLOT_SHORT[f].toUpperCase()}</button>`).join('')}${extra}</div>`;
const inSlot = (id: string): boolean => uiFlags.forgeSlot === 'all' || ITEMS[id].slot === uiFlags.forgeSlot;
export function setForgeSlot(f: typeof uiFlags.forgeSlot): void { SFX.click(); uiFlags.forgeSlot = f; renderLobby(); }
export function toggleCraftCan(): void { SFX.click(); uiFlags.craftCan = !uiFlags.craftCan; renderLobby(); }
/** Picking a tile must not throw the list back to its top; another tab or filter does start at the top. */
function keepScroll(container: HTMLElement, key: string): () => void {
  const top = container.dataset.scrollKey === key ? container.querySelector('.fit-scroll')?.scrollTop || 0 : 0;
  return () => { container.dataset.scrollKey = key; const l = container.querySelector('.fit-scroll'); if (l) l.scrollTop = top; };
}

function sortedGear(ids: string[]): string[] {
  return ids.filter(id => ITEMS[id]).sort((a, b) =>
    RARITY_ORDER[itemRarity(b)] - RARITY_ORDER[itemRarity(a)] || gearPlus(b) - gearPlus(a));
}

export const statLine = (id: string, plus: number): string => {
  const it = ITEMS[id];
  const m = plusMult(plus);
  const f = (v: number) => Math.round(v * m);
  return `HP+${f(it.hp)} ATK+${f(it.atk)} DEF+${f(it.def)} MAG+${f(it.mag)} CRIT+${f(it.crit)}` + (it.spd ? ` SPD+${Math.round(it.spd * m * 10) / 10}` : '');
};

export const gearName = (id: string): string => {
  const p = gearPlus(id);
  return `${p ? `+${p} ` : ''}${ITEMS[id]?.name || id}`;
};

// Rerendering a selection recreates the grid. Keep the selected row visible.
function revealSelectedGear(container: HTMLElement): void {
  const list = container.querySelector<HTMLElement>('.fit-scroll');
  const tile = list?.querySelector<HTMLElement>('.icon-tile.sel');
  if (!list || !tile) return;
  const delta = tile.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
  if (delta > 0) list.scrollTop += Math.ceil(delta) + 2;
}

function renderEnhance(container: HTMLElement, subTabs: string, forgeLv: number): void {
  const worn = (id: string) => Object.values(save.equipped).includes(id);
  const ids = sortedGear(save.inventory).filter(inSlot).sort((a, b) => Number(worn(b)) - Number(worn(a)));
  const sel = pickSel('enh', ids.map(id => ({ id })));
  const ready = (id: string): boolean => {
    const c = enhanceCost(id);
    return gearPlus(id) < maxPlusForForge(forgeLv) && save.coins >= c.coins && (save.loot?.enh_stone || 0) >= c.stones && (save.loot?.star_frag || 0) >= c.stars;
  };
  const entries: GridEntry[] = ids.map(id => ({
    id, label: gearName(id), rar: itemRarity(id),
    badge: gearPlus(id) ? `+${gearPlus(id)}` : undefined,
    mark: worn(id) ? 'E' : undefined,
    dim: !ready(id),
    draw: el => drawItemIcon16(el, id)
  }));
  const id = sel?.id;
  const have = { st: save.loot?.enh_stone || 0, sf: save.loot?.star_frag || 0 };
  let info = `<div class="info-text">${uiFlags.forgeSlot === 'all' ? 'No gear yet.' : 'No gear of this kind.'}</div>`;
  if (id) {
    const it = ITEMS[id];
    const cur = gearPlus(id);
    const r = itemRarity(id);
    const cap = maxPlusForForge(forgeLv);
    const cost = enhanceCost(id);
    const rate = Math.round(enhanceRate(id) * 100);
    const pity = cur >= 15 ? 0 : save.gearPity?.[id] || 0;
    const busy = smithBusy();
    const equipped = Object.values(save.equipped).includes(id);
    const salvage = equipped ? '' : `<button class="px-btn" ${busy ? 'disabled' : ''} onclick="salvageGear('${id}')">SALVAGE +${salvageValue(id)} 🪨</button>`;
    let body = '', actions = '';
    if (cur >= MAX_PLUS) { body = `<b style="color:var(--gold-d);">👑 MAX +${MAX_PLUS}!</b>`; actions = salvage; }
    else if (cur >= 15 && cur >= cap && forgeLv >= 10) {
      body = `<b>Clear ${floorName(SUMMIT_FLOORS[cur - 15])} for +${cur + 1}</b>`;
      actions = salvage;
    }
    else if (cur >= cap) { body = `<b style="color:var(--berry-d);">🔒 Forge LV.${cur >= 12 ? 10 : cur >= 10 ? 9 : cur - 2} needed for +${cur + 1}</b>`; actions = salvage; }
    else {
      const ok = save.coins >= cost.coins && have.st >= cost.stones && have.sf >= cost.stars;
      body = `+${cur} → <b>+${cur + 1}</b>${plusHtml(id, cur)}Success <b style="color:${rate >= 100 ? 'var(--sage-d)' : rate >= 50 ? 'var(--gold-d)' : 'var(--berry-d)'};">${rate}%</b>${pity ? ` <span style="color:var(--ink-muted);">(+${Math.round(pity * PITY_STEP * 100)}% from ${pity} fail${pity > 1 ? 's' : ''})</span>` : ''}${rate < 100 ? ' • a fail only costs the materials' : ''}${it.slot === 'weapon' && nextGlow(cur) ? `<br/>✨ +${nextGlow(cur)!.at}: ${nextGlow(cur)!.name}` : ''}`;
      actions = `<span class="info-price">🪙 <b style="color:${save.coins >= cost.coins ? 'inherit' : 'var(--berry-d)'};">${cost.coins}</b> 🪨 <b style="color:${have.st >= cost.stones ? 'inherit' : 'var(--berry-d)'};">${have.st}/${cost.stones}</b>${cost.stars ? ` ⭐ <b style="color:${have.sf >= cost.stars ? 'inherit' : 'var(--berry-d)'};">${have.sf}/${cost.stars}</b>` : ''}</span>
        ${salvage}<button class="px-btn btn-gold" ${ok && !busy ? '' : 'disabled'} onclick="enhanceGear('${id}')">ENHANCE</button>`;
    }
    info = `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16"></canvas><b>${gearName(id)}</b><span class="info-tag" style="color:${RARITY_COLOR[r]};">${r.toUpperCase()} • ${SLOT_SHORT[it.slot]}</span></div>
      <div class="info-text">${cur >= cap || cur >= MAX_PLUS ? `<span style="color:var(--ink-muted);">Now: ${statLine(id, cur)}</span><br/>` : ''}${body}</div>
      <div class="info-actions">${actions}</div>`;
  }
  const restore = keepScroll(container, 'enh ' + uiFlags.forgeSlot);
  container.innerHTML = subTabs + `
    <div class="smith-stage small"><canvas id="smithCanvas" class="px" width="100" height="36"></canvas>
      <div class="smith-note">MAX <b>+${maxPlusForForge(forgeLv)}</b><br/>🪨 ${have.st}<br/>⭐ ${have.sf}</div></div>
    ${slotTabs()}
    <div class="fit-scroll">${iconGridHtml('enh', entries, id || '')}</div>
    <div class="px-inset info-panel forge-info gear-info">${info}</div>`;
  restore();
  drawGrid('enh', entries);
  revealSelectedGear(container);
  if (id) drawItemIcon16(document.getElementById('infoIco') as HTMLCanvasElement | null, id);
  mountSmith(document.getElementById('smithCanvas') as HTMLCanvasElement | null, id || '');
}

export function enhanceGear(id: string): void {
  if (smithBusy()) return;
  const forgeLv = save.facilities.forge || 0;
  const res = tryEnhance(id, forgeLv);
  if (res === 'ok' || res === 'fail') {
    if (res === 'ok') bumpQuest('enhance_ok');
    persistSave();
    playSmith(res, gearPlus(id), () => {
      showToast(res === 'ok' ? `${gearName(id)}! The forge sings.` : `It didn't take... ${ITEMS[id].name} stays +${gearPlus(id)} (next try +${Math.round(PITY_STEP * 100)}%)`);
      renderLobby();
    });
    renderLobby(); // Reflect the cost and disable ENHANCE until the last strike.
  } else if (res === 'cap') {
    const floor = SUMMIT_FLOORS[gearPlus(id) - 15];
    refuse(forgeLv >= 10 && floor ? 'Clear ' + floorName(floor) + ' first!' : 'Upgrade the Forge to go higher!');
  }
  else if (res === 'poor') refuse('Not enough coins or materials!');
}

export function salvageGear(id: string): void {
  if (Object.values(save.equipped).includes(id)) { refuse('Take it off first!'); return; }
  const name = gearName(id);
  const n = salvageItem(id);
  if (!n) { refuse('Keep at least 3 items!'); return; }
  SFX.crunch(2);
  persistSave();
  showToast(`${name} salvaged → 🪨 Enhance Stone x${n}`);
  renderLobby();
}

/** What a recipe costs, each with what the player owns (red = not enough). */
function matsHtml(c: Cost): string {
  const one = (icon: string, have: number, need: number, name: string) => `<span class="mat ${have < need ? 'short' : ''}" title="${name}">${icon}<b>${Math.min(have, 999)}</b>/${need}</span>`;
  return `<div class="mat-row">${Object.entries(c.mats).map(([id, n]) => one(materialIcon(id, LOOT_BY_ID[id].icon), save.loot?.[id] || 0, n, LOOT_BY_ID[id].name)).join('')}</div>`;
}

export function cookMeal(id: string): void {
  if (!cook(save, id)) return;
  SFX.fuse(4, true);
  bumpQuest('cook');
  persistSave();
  renderLobby();
  showToast(`${mealOf(id)!.name} is in your bag 🎒`);
}
export function cookFarmDish(id: string): void {
  if (!cookDish(save, id)) return;
  SFX.fuse(3, true);
  bumpQuest('cook');
  persistSave();
  renderLobby();
  showToast(`${SHOP_CONSUMABLES.find(c => c.id === id)!.name} is in your bag 🎒`);
}
export function eatCooked(id: string): void {
  useBagItem(id);
  renderLobby();
}
export function craftSet(id: string): void {
  if (!(FISH_GEAR[id] ? craftFishGear(save, id) : craftSetPiece(save, id))) return;
  SFX.craft();
  bumpQuest('craft');
  if (!FISH_GEAR[id]) bumpQuest('set_craft');
  persistSave();
  renderLobby();
  showToast(`Crafted ${ITEMS[id].name}! Wear it in the Cabin.`);
}

function renderForgeContent(container: HTMLElement, forgeLv: number): void {
  const isGear = uiFlags.craftSubTab === 'gear';
  const shortSlot: Record<EquipSlot, string> = { head: 'Head', weapon: 'Hand', outfit: 'Body' };
  const subTabs = `
    <div class="fit-tabs">
      <button class="inv-filter-btn ${isGear ? 'active' : ''}" onclick="setCraftSubTab('gear')">CRAFT</button>
      <button class="inv-filter-btn ${uiFlags.craftSubTab === 'enhance' ? 'active' : ''}" onclick="setCraftSubTab('enhance')">🔨 ENHANCE</button>
      <button class="inv-filter-btn ${uiFlags.craftSubTab === 'units' ? 'active' : ''}" onclick="setCraftSubTab('units')">UNITS</button>
    </div>
  `;

  if (uiFlags.craftSubTab === 'enhance') {
    renderEnhance(container, subTabs, forgeLv);
    return;
  }

  if (isGear) {
    const cost = (x: ItemDef) => FISH_GEAR[x.id] || (x.set ? setPieceCost(x.id) : null);
    const known = (x: ItemDef) => FISH_GEAR[x.id] ? true : x.set ? setPieceKnown(save, x.id) : blueprintReady(x.id);
    const can = (x: ItemDef) => !save.inventory.includes(x.id) && known(x) && (cost(x) ? canPay(save, cost(x)!) : save.coins >= x.cost!.coins && save.gems >= x.cost!.gems);
    const shown = (x: ItemDef) => inSlot(x.id) && (!uiFlags.craftCan || can(x));
    const basics = Object.values(ITEMS).filter(it => it.cost).filter(shown), sets = setPieces(save.classId).map(id => ITEMS[id]).filter(shown);
    const fish = fishGear.filter(shown);
    const it = pickSel('gear', [...basics, ...sets, ...fish]);
    // the same marks as in the Cabin: green arrow = a plain upgrade, faded = cannot pay yet
    const marks = (x: ItemDef) => {
      if (save.inventory.includes(x.id) || !known(x)) return {};
      const swap = canEquipItem(x) ? trySwap(x.id) : null;
      return { up: !!swap && isUpgrade(getPlayerStats(), swap.stats, swap.sets), dim: !can(x) };
    };
    const fishEntries: GridEntry[] = fish.map(x => ({ ...marks(x), id: x.id, label: x.name, rar: itemRarity(x.id), badge: save.inventory.includes(x.id) ? '✓' : undefined, draw: el => drawItemIcon16(el, x.id) }));
    const setEntries: GridEntry[] = sets.map(x => {
      const known = setPieceKnown(save, x.id), own = save.inventory.includes(x.id);
      return { ...marks(x), id: x.id, label: x.name, locked: !known && !own, rar: known || own ? itemRarity(x.id) : undefined, badge: own ? '✓' : undefined, draw: el => drawItemIcon16(el, x.id) };
    });
    const entries: GridEntry[] = basics.map(x => ({
      ...marks(x), id: x.id, label: x.name, locked: !blueprintReady(x.id), rar: blueprintReady(x.id) ? itemRarity(x.id) : undefined,
      badge: save.inventory.includes(x.id) ? '✓' : undefined,
      draw: el => drawItemIcon16(el, x.id)
    }));
    const owned = !!it && save.inventory.includes(it.id);
    const reqLv = it ? craftLevel(it.id) : 0;
    const comparable = !!it && !owned && known(it) && canEquipItem(it);
    const about = () => comparable && !uiFlags.gearDetail ? compareHtml(it.id, undefined, true) : statLine(it.id, 0) + gearExtraHtml(it.id);
    const flip = comparable ? `<button class="px-btn" onclick="toggleGearDetail()">${uiFlags.gearDetail ? 'COMPARE' : 'DETAILS'}</button>` : '';
    let info: string;
    if (!it) {
      info = `<div class="info-text">${uiFlags.craftCan ? 'Nothing you can craft right now. Turn CAN off to see every recipe.' : 'No recipe of this kind.'}</div>`;
    } else if (it.set || FISH_GEAR[it.id]) {
      const c = FISH_GEAR[it.id] || setPieceCost(it.id), known = !it.set || setPieceKnown(save, it.id);
      info = !known && !owned
        ? `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x mystery-silhouette" width="16" height="16"></canvas><b>${GEAR_SETS[it.set!].name}</b><span class="info-tag">${shortSlot[it.slot]}</span></div>
        <div class="info-text">Beat the guardian of Zone ${it.dropZone} to learn this set. Its pieces also drop there.</div>
        <div class="info-actions"><button class="px-btn" disabled>🔒 GUARDIAN ${it.dropZone}</button></div>`
        : `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16"></canvas><b>${it.name}</b><span class="info-tag" style="color:${RARITY_COLOR[itemRarity(it.id)]};">${itemRarity(it.id).toUpperCase()} • ${shortSlot[it.slot]}</span></div>
        <div class="info-text">${about()}</div>${owned ? '' : matsHtml(c)}
        <div class="info-actions">${flip}${owned ? '<button class="px-btn" disabled>✓ OWNED</button>' : `${price(c.coins)}<button class="px-btn btn-gold" ${canPay(save, c) ? '' : 'disabled'} onclick="craftSet('${it.id}')">CRAFT</button>`}</div>`;
    } else if (!blueprintReady(it.id)) {
      info = `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x mystery-silhouette" width="16" height="16"></canvas><b>??? Secret blueprint</b><span class="info-tag">${shortSlot[it.slot]}</span></div>
        <div class="info-text">${it.summit ? 'Summit blueprint · Clear Frost Tower Floor 20 and upgrade the Forge.' : 'Rare gear is revealed when you upgrade the furnace!'}</div>
        <div class="info-actions"><button class="px-btn" disabled>🔒 ${it.summit && forgeLv >= reqLv ? 'TOWER F20' : 'FORGE LV.' + reqLv}</button></div>`;
    } else {
      const cost = it.cost!;
      const canAfford = save.coins >= cost.coins && save.gems >= cost.gems;
      info = `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16"></canvas><b>${it.name}</b><span class="info-tag" style="color:${RARITY_COLOR[itemRarity(it.id)]};">${itemRarity(it.id).toUpperCase()} • ${shortSlot[it.slot]}</span></div>
        <div class="info-text">${about()}</div>
        <div class="info-actions">${price(cost.coins, 0, cost.gems)}${flip}
          ${owned ? '<button class="px-btn" disabled>✓ OWNED</button>' : `<button class="px-btn btn-gold" ${canAfford ? '' : 'disabled'} onclick="craftItem('${it.id}')">CRAFT</button>`}</div>`;
    }
    const restore = keepScroll(container, `craft ${uiFlags.forgeSlot} ${uiFlags.craftCan}`);
    const part = (title: string, list: GridEntry[]) => list.length ? (title ? `<div class="fit-tabs-note" style="margin:7px 0 3px">${title}</div>` : '') + iconGridHtml('gear', list, it?.id || '') : '';
    container.innerHTML = subTabs + slotTabs(`<button class="inv-filter-btn ${uiFlags.craftCan ? 'active' : ''}" onclick="toggleCraftCan()" title="Only what you can craft now">✓ CAN</button>`) +
      `<div class="fit-scroll">${part('', entries)}${part('SET GEAR • FROM MONSTER MATERIALS', setEntries)}${part('FROM THE DEEP • FISHED IN THE WILDS', fishEntries)}</div><div class="px-inset info-panel forge-info gear-info">${info}</div>`;
    restore();
    drawGrid('gear', [...entries, ...setEntries, ...fishEntries]);
    revealSelectedGear(container);
    if (it) drawItemIcon16(document.getElementById('infoIco') as HTMLCanvasElement | null, it.id);
  } else {
    const ownedUnits = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const maxLv = getForgeMaxUnitLv(forgeLv);
    const discPct = Math.round((1 - getForgeDiscountMult(forgeLv)) * 100);
    const u = pickSel('upunit', ownedUnits);
    const entries: GridEntry[] = ownedUnits.map(x => ({
      id: x.id, label: x.name, ...unitTile(x), badge: `${Math.min(MAX_UNIT_LV, save.unitLevels[x.id] || 1)}`,
      draw: el => drawUnitIcon(el, x.id)
    }));
    const lv = Math.min(MAX_UNIT_LV, save.unitLevels[u.id] || 1);
    const rk = getUnitRankInfo(lv);
    const nextRk = getUnitRankInfo(lv + 1);
    const pwr = getUnitPower(u, lv);
    const nextPwr = getUnitPower(u, lv + 1);
    const cost = Math.round(getUnitUpgradeCost(u, lv) * getForgeDiscountMult(forgeLv));
    const canAfford = save.coins >= cost && lv < maxLv;
    const milestone = lv < MAX_UNIT_LV && nextRk.badge !== rk.badge ? `<br/><b style="color:var(--gold-d);">Next: ${nextRk.badge} skill bonus +${nextRk.effectBonusPct}%!</b>` : '';
    const info = `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16" style="${unitTileStyle(u)} border:2px solid;"></canvas><b>${unitName(save, u.id)}</b> ${unitColorTag(u)}<span class="info-tag">LV.${lv}/${MAX_UNIT_LV} ${rk.badge || ''}</span></div>
      <div class="info-text">DMG <b>${pwr}</b>${lv < MAX_UNIT_LV ? ` → <b style="color:var(--sage-d);">${nextPwr}</b>` : ' (MAX)'} • ${u.trait}${rk.effectBonusPct > 0 ? ` (+${rk.effectBonusPct}%)` : ''}${milestone}</div>
      <div class="info-actions">${lv >= maxLv
        ? `<button class="px-btn" disabled>${lv >= MAX_UNIT_LV ? '👑 MAX' : `🔒 FORGE LV.${forgeLv + 1}`}</button>`
        : `${price(cost)}<button class="px-btn btn-gold" ${canAfford ? '' : 'disabled'} onclick="upgradeUnit('${u.id}')">⬆ LV UP</button>`}</div>`;
    container.innerHTML = subTabs.replace('</div>\n  ', `<span class="fit-tabs-note">MAX LV.${maxLv}${discPct > 0 ? ` • -${discPct}%` : ''}</span></div>\n  `) +
      `<div class="fit-scroll">${iconGridHtml('upunit', entries, u.id)}</div><div class="px-inset info-panel">${info}</div>`;
    drawGrid('upunit', entries);
    const ic = document.getElementById('infoIco') as HTMLCanvasElement | null;
    if (ic) drawUnitIcon(ic, u.id);
  }
}

type ShopTab = 'buy' | 'sell' | 'stalls' | 'skins' | 'dolls';
let shopTab: ShopTab = 'buy';
function setShopTabSilent(t: ShopTab): void {
  shopTab = t;
}

export function setSellFilter(f: typeof uiFlags.sellFilter): void { SFX.click(); uiFlags.sellFilter = f; renderLobby(); }
export function cycleSellSort(): void { SFX.click(); uiFlags.lootSort = uiFlags.lootSort === 'value' ? 'count' : uiFlags.lootSort === 'count' ? 'zone' : 'value'; renderLobby(); }
export function setShopTab(t: ShopTab): void {
  SFX.click();
  shopTab = t;
  renderLobby();
}

/** Icon-only grid (PATCH 114, user UI rule): the name + details live in the info panel below. */
function iconGridHtml(kind: string, entries: GridEntry[], selId: string): string {
  return `<div class="icon-grid">${entries.map(e => `
    <button class="icon-tile ${e.id === selId ? 'sel' : ''} ${e.locked ? 'locked' : ''} ${e.dim ? 'dim' : ''}" ${e.rar ? `data-rar="${e.rar}"` : ''} style="${e.bg ? `background-color:${e.bg};` : ''}${e.rim ? `border-color:${e.rim};` : ''}" onclick="selectGridItem('${kind}','${e.id}')" title="${e.locked ? '???' : e.label}">
      ${e.draw
        ? `<canvas id="gtl_${kind}_${e.id}" class="px ic-16-2x ${e.locked ? 'mystery-silhouette' : ''}" width="16" height="16"></canvas>`
        : e.emoji
        ? `<span class="icon-emoji">${e.emoji}</span>`
        : `<canvas class="px ic-12-2x" data-icon="${e.dataIcon || 'potion'}" width="12" height="12"></canvas>`}
      ${e.locked ? '<span class="slot-lock">🔒</span>' : ''}
      ${e.mark ? `<span class="gear-eq">${e.mark}</span>` : ''}${e.up ? '<span class="gear-up">▲</span>' : ''}
      ${e.badge ? `<span class="slot-badge">${e.badge}</span>` : ''}
    </button>`).join('')}</div>`;
}

function renderShopContent(container: HTMLElement, shopLv: number): void {
  // picking an item must not throw the list back to its top
  const tabNow = shopTab === 'sell' ? `sell ${uiFlags.sellFilter} ${uiFlags.lootSort}` : shopTab, scrolled = container.dataset.shopTab === tabNow ? container.querySelector('.fit-scroll')?.scrollTop || 0 : 0;
  container.dataset.shopTab = tabNow;
  const bagCount = (id: string) => (save.bag || {})[id] || 0;
  const activeNames = save.activeBuffs.map(id => SHOP_CONSUMABLES.find(s => s.id === id)?.name).filter(Boolean);
  const discMult = getShopDiscountMult(shopLv);
  const discPct = Math.round((1 - discMult) * 100);
  const lootMult = 1 + 0.05 * shopLv;
  const lootEntries = Object.entries(save.loot || {}).filter(([id, n]) => n > 0 && LOOT_BY_ID[id]);
  const lootTotal = lootEntries.filter(([id]) => !keepLoot(id)).reduce((a, [id, n]) => a + Math.round(LOOT_BY_ID[id].price * lootMult) * n, 0);

  const tabs = `<div class="fit-tabs">
      <button class="inv-filter-btn ${shopTab === 'buy' ? 'active' : ''}" onclick="setShopTab('buy')">BUY</button>
      <button class="inv-filter-btn ${shopTab === 'sell' ? 'active' : ''}" onclick="setShopTab('sell')">SELL${lootEntries.length ? ` (${lootEntries.length})` : ''}</button>
      <button class="inv-filter-btn ${shopTab === 'skins' ? 'active' : ''}" onclick="setShopTab('skins')">SKINS</button>
      <button class="inv-filter-btn ${shopTab === 'dolls' ? 'active' : ''}" onclick="setShopTab('dolls')">DOLLS</button>
      ${stallsOpen() ? `<button class="inv-filter-btn ${shopTab === 'stalls' ? 'active' : ''}" onclick="setShopTab('stalls')">STALLS</button>` : ''}
      <span class="fit-tabs-note">${shopTab === 'skins' || shopTab === 'dolls' || shopTab === 'stalls' || stallsOpen() ? '' : shopTab === 'buy' ? (discPct > 0 ? `🏷️ -${discPct}%` : '') : shopLv > 0 ? `+${Math.round((lootMult - 1) * 100)}% price` : ''}</span>
    </div>`;

  let grid = '', info = '', bar = '';
  if (shopTab === 'stalls' && !stallsOpen()) shopTab = 'buy';
  if (shopTab === 'stalls') {
    container.innerHTML = tabs + stallsHtml();
    stallsDraw(container);
    return;
  }
  if (shopTab === 'dolls') {
    const d = DOLLS.find(q => q.id === (gridSel.doll || save.doll)) || DOLLS[0], owned = ownsDoll(save, d.id), flies = wornDoll(save)?.id === d.id;
    container.innerHTML = tabs + `<div class="fit-scroll doll-shop"><div class="icon-grid">
      ${DOLLS.map(q => `<button class="icon-tile ${q === d ? 'sel' : ''}" onclick="selectGridItem('doll','${q.id}')" aria-label="${q.name}"><canvas class="px" data-doll="${q.id}" width="20" height="20"></canvas>${ownsDoll(save, q.id) ? wornDoll(save) === q ? '<span class="gear-eq">E</span>' : '' : '<span class="slot-lock">🔒</span>'}</button>`).join('')}
      </div><canvas class="px doll-preview" width="150" height="76" aria-hidden="true"></canvas></div>
      <div class="px-inset info-panel"><div class="info-head"><b>${d.name}</b><span class="info-tag">${d.does}</span></div>
      <div class="info-text">${d.about}<br/><span style="color:var(--ink-muted);">${owned ? 'Flies after you and helps in PvE. One at a time.' : 'Unlocks AUTO for ordinary monsters.'}</span></div>
      <div class="info-actions">${owned ? '' : price(d.price)}<button class="px-btn ${flies ? '' : 'btn-gold'}" ${!owned && save.coins < d.price ? 'disabled' : ''} onclick="dollAct('${d.id}')">${flies ? 'SEND HOME' : owned ? 'TAKE ALONG' : 'BUY'}</button></div></div>`;
    container.querySelectorAll<HTMLCanvasElement>('[data-doll]').forEach(el => drawDollIcon(el, el.dataset.doll!));
    previewDoll(container.querySelector<HTMLCanvasElement>('.doll-preview')!, d.id);
    return;
  }
  if (shopTab === 'skins') {
    const list = visibleBoards();
    const item = list.find(b=>b.id===gridSel.skin) || equippedBoard();
    const owned = ownsBoard(item), worn = equippedBoard().id === item.id;
    const label = worn ? 'EQUIPPED' : owned ? 'EQUIP' : item.price ? 'BUY & EQUIP' : 'LOCKED';
    container.innerHTML = tabs + `<div class="fit-scroll board-shop"><div class="icon-grid" style="--boards:${Math.ceil(list.length/2)}">
      ${list.map(b=>`<button class="icon-tile ${b===item?'sel':''}" data-board="${b.id}" aria-label="${b.name}" style="background:${swatch(b)}">${ownsBoard(b)?'':'<span class="slot-lock">🔒</span>'}</button>`).join('')}
      </div><canvas class="board-preview" width="560" height="660" aria-hidden="true"></canvas></div>
      <div class="px-inset info-panel board-info"><div class="info-head"><b>${item.name}</b>
      <span class="info-actions">${!owned && item.price ? price(item.price) : ''}
      <button class="px-btn btn-gold" data-equip ${worn || (!owned && (!item.price || save.coins<item.price))?'disabled':''}>${label}</button></span></div>
      <div class="info-text">${owned ? item.note.split(' • ').pop()?.replace('Claim A Cozy Board','Cosmetic') : item.note}${item.id === 'classic' ? '' : ' • Drag to move'}</div>
      ${item.id === 'classic' ? '' : boardPairs(true)}
      ${item.id === 'classic' ? '' : `<div class="board-sliders">${boardSliders()}</div>${boardGlass}`}</div>`;
    const paint = () => { const cv = container.querySelector<HTMLCanvasElement>('.board-preview'); if (cv) previewBoard(cv,item); }; // the drawer may have moved on by the next frame
    paint();
    bindBoardSliders(container,paint);
    container.querySelectorAll<HTMLButtonElement>('[data-board]').forEach(b=>b.onclick=()=>{
      gridSel.skin=b.dataset.board!;
      if (save.quests?.qs_board?.s === 'active') { bumpQuest('skin_preview'); persistSave(); }
      renderLobby();
    });
    container.querySelector<HTMLButtonElement>('[data-equip]')!.onclick=()=>{
      if (!visibleBoards().includes(item)) return;
      if (!ownsBoard(item)) {
        if (!item.price || save.coins < item.price) return;
        save.coins -= item.price;
        SFX.pay();
        save.ownedBoards = [...(Array.isArray(save.ownedBoards)?save.ownedBoards:[]),item.id];
      }
      save.boardSkin=item.id;
      persistSave(); SFX.wear('outfit'); renderLobby();
    };
    return;
  }
  if (shopTab === 'buy') {
    const catalog = shopCatalog(save);
    const item = pickSel('shop', catalog);
    const entries = (list: typeof catalog) => list.map(i => ({ id: i.id, label: i.name, dim: shopLv >= i.minShopLv && save.coins < shopPrice(i, shopLv), locked: shopLv < i.minShopLv, dataIcon: shopItemIcon(i), badge: bagCount(i.id) ? `x${bagCount(i.id)}` : undefined }));
    grid = endgameShopOpen(save)
      ? '<div class="fit-tabs-note" style="margin:3px 0">WINTER MARKET • LV.6–10</div>' +
        iconGridHtml('shop', entries(catalog.filter(i => i.postKrampus)), item.id) +
        '<div class="fit-tabs-note" style="margin:7px 0 3px">REGULAR STOCK</div>' +
        iconGridHtml('shop', entries(catalog.filter(i => !i.postKrampus)), item.id)
      : iconGridHtml('shop', entries(catalog), item.id);
    const locked = shopLv < item.minShopLv;
    const owned = bagCount(item.id);
    const blocked = purchaseBlock(save, item);
    const cost = shopPrice(item, shopLv);
    // several at once: as many as the bag and the purse allow, five at most
    const many = !locked && (item.type === 'heal' || item.type === 'buff') ? Math.min(5, BAG_STACK - owned, Math.floor(save.coins / Math.max(1, cost))) : 0;
    const max = getPlayerStats().maxHp, hp = Math.min(max, save.currentHp ?? max);
    const healed = item.type === 'heal' && hp < max ? `<br/>❤️ HP ${hp} <b class="hp-up">▲${Math.min(max, Math.round(hp + max * (item.heal || 0.4)))}</b>/${max}` : '';
    info = locked
      ? `<div class="info-head"><canvas class="px ic-12-2x mystery-silhouette" data-icon="${shopItemIcon(item)}" width="12" height="12"></canvas><b>??? Secret item</b></div>
         <div class="info-text">Upgrade the Shop to LV.${item.minShopLv} to reveal it.</div>
         <div class="info-actions"><button class="px-btn" disabled>🔒 SHOP LV.${item.minShopLv}</button></div>`
      : `<div class="info-head"><canvas class="px ic-12-2x" data-icon="${shopItemIcon(item)}" width="12" height="12"></canvas><b>${item.name}</b>${owned ? `<span class="info-tag">in bag x${owned}</span>` : ''}</div>
         <div class="info-text">${item.desc}<br/><span style="color:var(--ink-muted);">${healed ? '' : item.type === 'pack' ? (item.farm ? 'Delivered straight to your farm.' : item.contents?.loot ? 'Delivered to Forge materials.' : 'All contents delivered immediately; no pack to open.') : item.type === 'gem' || item.type === 'gem3' ? 'Gems delivered immediately.' : `Goes to your 🎒 BAG. Next fight: ${activeNames.length ? activeNames.join(', ') : 'nothing armed'}`}</span>${healed.replace('<br/>', '')}${blocked ? `<br/>${blocked}` : ''}</div>
         <div class="info-actions">${price(cost, discPct > 0 ? item.costCoins : 0)}
           <button class="px-btn btn-gold" ${blocked ? 'disabled' : ''} onclick="buyShopItem('${item.id}')">BUY</button>${many > 1 && !blocked ? `<button class="px-btn" onclick="buyShopItem('${item.id}', ${many})">x${many}</button>` : ''}</div>`;
  } else if (!lootEntries.length) {
    grid = `<div class="info-text" style="padding:10px; text-align:center;">Nothing to sell yet. Explore the Wilds to collect materials!</div>`;
    info = `<div class="info-text">Monster materials and Forge materials you collect show up here.</div>`;
  } else {
    const shown = sortLoot(lootEntries.filter(([id]) => uiFlags.sellFilter === 'all' || lootKind(id) === uiFlags.sellFilter), uiFlags.lootSort);
    bar = `<div class="sell-bar">${(['all', 'monster', 'farm', 'forge'] as const).map(f => `<button class="inv-filter-btn ${uiFlags.sellFilter === f ? 'active' : ''}" onclick="setSellFilter('${f}')">${f === 'monster' ? 'HUNT' : f.toUpperCase()}</button>`).join('')}<button class="inv-filter-btn" onclick="cycleSellSort()">⇅ ${uiFlags.lootSort.toUpperCase()}</button></div>`;
    const ids = shown.map(([id]) => id);
    const selId = ids.includes(gridSel.sell) ? gridSel.sell : ids[0];
    grid = iconGridHtml('sell', shown.map(([id, n]) => ({ id, label: LOOT_BY_ID[id].name, ...(hasGoodsArt(id) ? { dataIcon:id } : { emoji:LOOT_BY_ID[id].icon }), badge: `x${n}` })), selId);
    const d = LOOT_BY_ID[selId], n = save.loot?.[selId] || 0, each = d ? Math.round(d.price * lootMult) : 0;
    const forge = FORGE_MATS.includes(selId);
    info = !selId ? '<div class="info-text">Nothing of this kind yet.</div>' : `<div class="info-head">${materialIcon(selId, d.icon)}<b>${d.name}</b><span class="info-tag">x${n}</span></div>
      <div class="info-text">${needsHtml(selId) || (lootUse(selId) ? `${lootUse(selId)}.` : 'Only good for selling.')}</div>
      <div class="info-actions"><span class="info-price">🪙 ${each}\u00a0G each</span>
        <button class="px-btn" onclick="sellLoot('${selId}', true)">SELL 1</button>
        <button class="px-btn ${forge ? '' : 'btn-gold'}" onclick="sellLoot('${selId}')">SELL x${n} = ${each * n}\u00a0G</button></div>
      ${lootTotal > 0 ? `<button class="px-btn btn-gold" style="width:100%; margin-top:4px; font-size:12.5px;" onclick="sellAllLoot()">SELL ALL MATERIALS = ${lootTotal}\u00a0G</button>` : ''}`;
  }
  container.innerHTML = `${tabs}${bar}<div class="fit-scroll">${grid}</div><div class="px-inset info-panel shop-info ${shopTab}">${info}</div>`;
  container.querySelector('.fit-scroll')!.scrollTop = scrolled;
}

/** Buy a doll, take it along or send it home. */
export function dollAct(id: string): void {
  if (!ownsDoll(save, id)) {
    if (!buyDoll(save, id)) { refuse('Not enough coins yet.'); return; }
    SFX.pay();
  } else {
    save.doll = save.doll === id ? '' : id;
    SFX.wear('outfit');
  }
  persistSave();
  renderLobby();
}

export function setTavernSubTab(sub: 'recruit' | 'cook' | 'quests' | 'bond'): void {
  SFX.click();
  uiFlags.tavernSubTab = sub;
  renderLobby();
}

export function claimTavernQuest(questId: string): void {
  const q = TAVERN_QUESTS.find(x => x.id === questId);
  if (!q || save.claimedQuests.includes(questId)) return;
  if (q.getProgress(save) < q.target) return;
  save.claimedQuests.push(questId);
  save.coins += q.rewardCoins;
  save.gems += q.rewardGems;
  SFX.win();
  persistSave();
  showToast(`Quest reward +${q.rewardCoins}\u00a0G and +${q.rewardGems} gems!`);
  renderLobby();
}

export function closeBondModal(): void {
  SFX.close();
  document.getElementById('bondEventModal')?.classList.remove('open');
}

export function giveBondGift(unitId: string, giftId: string): void {
  const gift = BOND_GIFTS.find(g => g.id === giftId);
  const u = getUnitById(unitId);
  if (!gift || !u) return;
  if (save.coins < gift.costCoins) {
    refuse(`Not enough coins (need ${gift.costCoins}\u00a0G)`);
    return;
  }
  const prevXp = save.unitBonds[unitId] || 0;
  const prevLv = getBondLevel(prevXp);
  if (prevLv >= 5) {
    refuse(`${u.name} has reached max bond (LV.5)!`);
    return;
  }
  const tavernLv = save.facilities.tavern || 1;
  const gain = Math.round(gift.bondXp * getTavernBondXpMult(tavernLv));

  save.coins -= gift.costCoins;
  save.unitBonds[unitId] = prevXp + gain;
  bumpQuest('gift');
  const newLv = getBondLevel(save.unitBonds[unitId]);
  SFX.heal();
  persistSave();
  renderLobby();

  if (newLv > prevLv) {
    SFX.win();
    const ev = getBondEventLine(u.name, newLv);
    const titleEl = document.getElementById('bondEventTitle');
    const textEl = document.getElementById('bondEventText');
    const cv = document.getElementById('bondEventCanvas') as HTMLCanvasElement | null;
    if (titleEl) titleEl.textContent = ev.title;
    if (textEl) textEl.textContent = ev.text;
    drawUnitIcon(cv, u.id);
    document.getElementById('bondEventModal')?.classList.add('open');
  } else {
    showToast(`Gave ${gift.name} to ${u.name} (+${gain} Bond XP) ♥`);
  }
}

function renderTavernContent(container: HTMLElement, tavernLv: number): void {
  // PATCH 118 (one-screen rule): tabs + stew strip fixed, unit grids scroll, details in the info panel.
  const tab = uiFlags.tavernSubTab;
  const claimableCount = TAVERN_QUESTS.filter(
    q => !save.claimedQuests.includes(q.id) && q.getProgress(save) >= q.target
  ).length;
  const pSt = getPlayerStats();
  const curHp = Math.max(1, Math.min(pSt.maxHp, save.currentHp ?? pSt.maxHp));
  const mealReady = curHp >= pSt.maxHp && !!save.mealBuff;
  const canBuyMeal = !mealReady && save.coins >= 25;
  const unitIco = (u: UnitDef) => (el: HTMLCanvasElement) => drawUnitIcon(el, u.id);
  const paintInfoUnit = (u: UnitDef) => {
    const ic = document.getElementById('infoIco') as HTMLCanvasElement | null;
    if (ic) drawUnitIcon(ic, u.id);
  };

  const head = `
    <div class="fit-tabs">
      <button class="inv-filter-btn ${tab === 'recruit' ? 'active' : ''}" onclick="setTavernSubTab('recruit')">RECRUIT</button>
      <button class="inv-filter-btn ${tab === 'cook' ? 'active' : ''}" onclick="setTavernSubTab('cook')">COOK</button>
      <button class="inv-filter-btn ${tab === 'quests' ? 'active' : ''}" onclick="setTavernSubTab('quests')">QUESTS${claimableCount > 0 ? ` ${claimableCount}!` : ''}</button>
      <button class="inv-filter-btn ${tab === 'bond' ? 'active' : ''}" onclick="setTavernSubTab('bond')">BOND ♥</button>
    </div>
    <div class="meal-strip">
      <span>🍲 <b>Stew</b> ${save.mealBuff ? '<span style="color:var(--sage-d);">✓ +12% HP & ATK next fight</span>' : 'full HP + 12% HP & ATK next fight'} <span class="meal-hp">❤ ${curHp}/${pSt.maxHp}</span></span>
      <button class="px-btn btn-gold" ${canBuyMeal ? '' : 'disabled'} onclick="eatTavernMeal()">${mealReady ? '✓ FULL' : '🍲 25\u00a0G'}</button>
    </div>
  `;

  const dish = tab === 'cook' ? dishOf(gridSel.meal || '') : undefined;
  const dishes: GridEntry[] = save.farm ? DISHES.map(d => ({ id: d.id, label: d.id, dataIcon: d.id, badge: save.bag?.[d.id] ? `x${save.bag[d.id]}` : undefined })) : [];
  if (dish && save.farm) {
    const food = SHOP_CONSUMABLES.find(c => c.id === dish.id)!, have = save.bag?.[dish.id] || 0, cost = { coins: 0, mats: dish.mats };
    const list: GridEntry[] = [...MEALS, ...FEAST_MEALS].map(x => ({ id: x.id, label: x.name, dataIcon: x.id, locked: !mealKnown(save, x), badge: save.bag?.[x.id] ? `x${save.bag[x.id]}` : undefined }));
    container.innerHTML = head + `<div class="fit-scroll">${iconGridHtml('meal', [...dishes, ...list], dish.id)}</div><div class="px-inset info-panel">
      <div class="info-head"><canvas class="px ic-12-2x" data-icon="${dish.id}" width="12" height="12"></canvas><b>${food.name}</b><span class="info-tag">FROM THE FARM</span></div>
      <div class="info-text">${food.desc}</div>${matsHtml(cost)}
      <div class="info-actions"><span class="info-price">In your bag: ${have}</span><button class="px-btn btn-gold" ${canPay(save, cost) && have < BAG_STACK ? '' : 'disabled'} onclick="cookFarmDish('${dish.id}')">${have >= BAG_STACK ? 'BAG FULL' : 'COOK'}</button></div></div>`;
    return;
  }
  if (tab === 'cook') {
    const m = pickSel('meal', [...MEALS, ...FEAST_MEALS]), known = mealKnown(save, m), have = save.bag?.[m.id] || 0, cost = mealCost(m);
    const entries: GridEntry[] = [...MEALS, ...FEAST_MEALS].map(x => ({ id: x.id, label: x.name, dataIcon: x.id, locked: !mealKnown(save, x), badge: save.bag?.[x.id] ? `x${save.bag[x.id]}` : undefined }));
    const eaten = mealOf(save.meal?.id), fresh = save.meal?.id === m.id && save.meal.left >= MEAL_FIGHTS;
    const worn = Object.values(GEAR_SETS).find(s => s.p2.kind === m.kind && (setCounts()[s.id] || 0) >= 2);
    const info = !known
      ? `<div class="info-head"><canvas class="px ic-12-2x mystery-silhouette" data-icon="${m.id}" width="12" height="12"></canvas><b>??? Secret recipe</b><span class="info-tag">ZONE ${m.zone}</span></div>
        <div class="info-text">Open Zone ${m.zone} of the Wilds: its monsters carry what this meal needs.</div>
        <div class="info-actions"><button class="px-btn" disabled>🔒 ZONE ${m.zone}</button></div>`
      : `<div class="info-head"><canvas class="px ic-12-2x" data-icon="${m.id}" width="12" height="12"></canvas><b>${m.name}</b><span class="info-tag">${MEAL_FIGHTS} fights</span></div>
        <div class="info-text">${m.desc}.${worn ? ` <b style="color:var(--berry-d);">Your ${worn.name} set already does this.</b>` : ''}</div>
        ${matsHtml(cost)}
        <div class="info-actions"><span class="info-price meal-now">${eaten ? `Eaten: ${eaten.name}, ${save.meal!.left} left` : 'One meal works at a time'}</span>
          ${have ? `<button class="px-btn" ${fresh ? 'disabled' : ''} onclick="eatCooked('${m.id}')">${fresh ? 'EATEN' : 'EAT'}</button>` : ''}
          <button class="px-btn btn-gold" ${canPay(save, cost) && have < BAG_STACK ? '' : 'disabled'} onclick="cookMeal('${m.id}')">${have >= BAG_STACK ? 'BAG FULL' : 'COOK'}</button></div>`;
    container.innerHTML = head + `<div class="fit-scroll">${iconGridHtml('meal', [...dishes, ...entries], m.id)}</div><div class="px-inset info-panel">${info}</div>`;
    return;
  }

  if (tab === 'quests') {
    container.innerHTML = head + `<div class="fit-scroll"><div style="display:flex; flex-direction:column; gap:5px;">
        ${bountyOrder().map(q => {
          const prog = Math.min(q.target, q.getProgress(save));
          const claimed = save.claimedQuests.includes(q.id);
          const ready = !claimed && prog >= q.target;
          const pct = Math.round((prog / q.target) * 100);
          return `<div class="list-card" style="padding:5px 7px; ${claimed ? 'opacity:0.6;' : ''}">
            <div style="flex:1; min-width:0;">
              <div style="font-size:14px; font-weight:700;">${q.title} <span style="font-size:12px; color:var(--sage-d);">🪙${q.rewardCoins} 💎${q.rewardGems}</span></div>
              <div style="font-size:12px; color:var(--ink-muted);">${q.desc}</div>
              <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${pct}%; background-color:${claimed ? 'var(--sage)' : 'var(--gold)'};"></div></div>
            </div>
            ${claimed
              ? `<button class="px-btn" style="font-size:12px; padding:4px 6px;" disabled>✓</button>`
              : `<button class="px-btn ${ready ? 'btn-gold' : ''}" style="font-size:12.5px; padding:5px 7px; flex-shrink:0;" ${ready ? '' : 'disabled'} onclick="claimTavernQuest('${q.id}')">${ready ? 'CLAIM!' : `${prog}/${q.target}`}</button>`}
          </div>`;
        }).join('')}
      </div></div>`;
    return;
  }

  if (tab === 'bond') {
    const owned = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const u = pickSel('bond', owned);
    const entries: GridEntry[] = owned.map(x => ({ id: x.id, label: x.name, ...unitTile(x), badge: `♥${getBondLevel(save.unitBonds[x.id] || 0)}`, draw: unitIco(x) }));
    const xp = save.unitBonds[u.id] || 0;
    const blv = getBondLevel(xp);
    const nextReq = blv < 5 ? BOND_THRESHOLDS[blv] : BOND_THRESHOLDS[4];
    const prevReq = BOND_THRESHOLDS[blv - 1];
    const pct = blv >= 5 ? 100 : Math.min(100, Math.round(((xp - prevReq) / Math.max(1, nextReq - prevReq)) * 100));
    const bonusTxt = tavernLv > 1 ? `Bond XP +${Math.round((getTavernBondXpMult(tavernLv) - 1) * 100)}%` : '+6% power per heart';
    const info = `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16" style="${unitTileStyle(u)} border:2px solid;"></canvas><b>${u.name}</b>
        <span class="info-tag">${'♥'.repeat(blv)}<span style="opacity:0.25;">${'♥'.repeat(5 - blv)}</span></span></div>
      <div class="info-text">Bond LV.${blv}${blv > 1 ? ` • power +${(blv - 1) * 6}%` : ''}${blv >= 5 ? ' • ★ MAX' : ''} • ${bonusTxt}</div>
      <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${pct}%;"></div></div>
      ${blv >= 5 ? '' : `<div class="gift-row">${BOND_GIFTS.map(g => `<button class="px-btn" ${save.coins >= g.costCoins ? '' : 'disabled'} title="${g.desc}" onclick="giveBondGift('${u.id}','${g.id}')"><span>${g.name}</span><b>🪙${g.costCoins}</b><i>+${g.bondXp} ♥</i></button>`).join('')}</div>`}`;
    container.innerHTML = head +
      `<div class="fit-scroll">${iconGridHtml('bond', entries, u.id)}</div><div class="px-inset info-panel">${info}</div>`;
    drawGrid('bond', entries);
    paintInfoUnit(u);
    return;
  }

  // RECRUIT: unowned units, mystery silhouettes until the Tavern reaches their level
  const discPct = Math.round((1 - getTavernRecruitDiscountMult(tavernLv)) * 100);
  const unowned = UNITS.filter(u => !save.unlockedUnits.includes(u.id)).sort(
    (a, b) => getUnitRequiredTavernLv(a) - getUnitRequiredTavernLv(b) || a.unlockCost - b.unlockCost
  );
  const note = `<span class="fit-tabs-note">${save.unlockedUnits.length}/20${discPct > 0 ? ` • -${discPct}%` : ''}</span>`;
  if (!unowned.length) {
    container.innerHTML = head + `<div class="fit-scroll"><div class="info-text" style="padding:12px; text-align:center; font-weight:700; color:var(--sage-d);">★ All 20 unit types recruited!</div></div>`;
    return;
  }
  const u = pickSel('recruit', unowned);
  const entries: GridEntry[] = unowned.map(x => {
    const locked = tavernLv < getUnitRequiredTavernLv(x);
    return { id: x.id, label: locked ? '???' : x.name, ...(locked ? {} : unitTile(x)), locked, draw: unitIco(x) };
  });
  const reqLv = getUnitRequiredTavernLv(u);
  const locked = tavernLv < reqLv;
  const cost = getRecruitCost(u.unlockCost);
  const rarityCol = u.rarity === 'epic' ? 'var(--lav-d)' : u.rarity === 'rare' ? 'var(--frost-d)' : 'var(--ink-muted)';
  const info = locked
    ? `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x mystery-silhouette" width="16" height="16"></canvas><b>??? Mystery unit</b><span class="info-tag" style="color:${rarityCol};">${u.rarity.toUpperCase()}</span></div>
       <div class="info-text">Upgrade the Tavern to reveal this unit.</div>
       <div class="info-actions"><button class="px-btn" disabled>🔒 TAVERN LV.${reqLv}</button></div>`
    : `<div class="info-head"><canvas id="infoIco" class="px ic-16-2x" width="16" height="16" style="${unitTileStyle(u)} border:2px solid;"></canvas><b>${u.name}</b> ${unitColorTag(u)}<span class="info-tag" style="color:${rarityCol};">${u.rarity.toUpperCase()}</span></div>
       <div class="info-text">DMG ${u.baseDmg} • ${u.trait} <span style="color:var(--ink-muted);">(${u.gender})</span></div>
       <div class="info-actions">${price(cost, discPct > 0 ? u.unlockCost : 0)}
         <button class="px-btn btn-gold" ${save.coins >= cost ? '' : 'disabled'} onclick="unlockUnit('${u.id}')">RECRUIT</button></div>`;
  container.innerHTML = head.replace('</div>\n    <div class="meal-strip">', `${note}</div>\n    <div class="meal-strip">`) +
    `<div class="fit-scroll">${iconGridHtml('recruit', entries, u.id)}</div><div class="px-inset info-panel">${info}</div>`;
  drawGrid('recruit', entries);
  paintInfoUnit(u);
}

// Pixel route marker. One lit window per completed guardian.
function drawTowerSky(canvas: HTMLCanvasElement, best: number): void {
  const ctx = canvas.getContext('2d')!;
  const panorama = winterImage('tower');
  const paint = () => {
    canvas.width = 576;
    canvas.height = 192;
    ctx.filter = best >= 20 ? 'hue-rotate(52deg) saturate(1.25)' :
      best >= 10 ? 'saturate(1.35)' : best >= 5 ? 'brightness(.88)' : 'brightness(.7) saturate(.65)';
    ctx.drawImage(panorama,0,0);
    ctx.filter = 'none';
    ctx.fillStyle = '#ffdc82';
    for (let i=0; i<Math.min(best,20); i++) {
      ctx.fillRect(217+(i%4)*11,107-Math.floor(i/4)*12,4,6);
    }
  };
  if (panorama.complete && panorama.naturalWidth) return paint();
  panorama.addEventListener('load',paint,{once:true});
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  ['#22204a','#373467','#524d88','#8879ac','#dfa4af'].forEach((c,i) => box(0,i*10,144,10,c));
  for (let i=0; i<48; i++) box(i*53%144, i*i*17%31, 1, 1, '#f6edde');
  for (let y=-8; y<=8; y++) {
    const r = Math.floor(Math.sqrt(72-y*y));
    box(98-r, 14+y, 2*r, 1, '#fff0b7');
  }
  for (let x=0; x<144; x++) {
    const y = 23 + Math.abs((x+6)%34-17) + Math.floor(3*Math.sin(x*0.5));
    box(x,y,1,48, x%34 < 11 ? '#66669a' : '#464c80');
    if (y<30) box(x,y,1,Math.floor((30-y)/2)+1,'#c4def8');
    for (const k of [0,1]) {
      const h = 5 + ((x+7*k)%11)*2;
      if ((x+4*k)%9===0 && Math.abs(x-72)>14) {
        for(let j=0;j<h;j++) {
          const depth = h - j;
          const r = Math.floor((depth%6+depth*.55)/4);
          box(x-r,49-j-k*3,2*r+1,1,k ? '#24244a' : '#303456');
        }
      }
    }
  }
  for (const x of [54,80,65]) {
    const y = x===65 ? 12 : 26;
    box(x,y,14,48,'#353357');
    box(x,y,5,48,'#565681');
    for(let j=0;j<11;j++) {
      const r = Math.floor(j*.82);
      box(x+7-r,y-10+j,2*r+1,1,'#24446c');
      box(x+7-r,y-10+j,Math.max(1,r),1,'#98d9ee');
    }
    for(let j=0;j<5;j++) {
      const top=y+2+j*7;
      box(x-1,top,16,1,'#adcbe3');
      for(const dx of [3,9]) box(x+dx,top+2,2,3,best>=(5-j)*4 ? '#ffcc6c' : '#1e2144');
    }
  }
}

function renderTower(container: HTMLElement, gateLv: number): void {
  const best = save.towerBest || 0;
  const floor = best + 1;
  const stage = towerStage(floor);
  const loot = towerLoot(floor);
  const steps = Array.from({ length: SUMMIT }, (_, i) =>
    `<span class="${i < best ? 'lit' : i === best ? 'next' : ''}">${i+1}</span>`).join('');
  container.innerHTML = `
    <div class="tower-sky">
      <canvas class="tower-view px" width="144" height="48" aria-hidden="true"></canvas>
      <div class="px-font">FROST TOWER</div>
      <b>${floorName(floor)} · BEST ${best}</b>
      <div class="tower-steps">${steps}</div>
    </div>
    <div class="fit-scroll">
      <div class="list-card tower-foe">
        <canvas class="px gate-boss" width="36" height="36"></canvas>
        <div><b>${stage.isBoss ? 'GUARDIAN' : floor % 4 === 3 ? 'ICE STORM' : 'CHALLENGE'}</b>
          <div>${stage.boss}</div>HP ${stage.hp} · ATK ${stage.atk}<br>${stage.iceDrops} obstacles per turn</div>
      </div>
      <div class="win-loot-pill">+${stage.coins}\u00a0G · +${stage.xp} XP · ${loot.label}</div>
      <div>Full HP each floor. Wins autosave. Defeat: -${defeatRate('normal', 0, floor)}% XP. Clear Floor 20 for Infinity.</div>
    </div>
    <div class="tower-actions">
      <button class="px-btn" data-map>WORLD MAP</button>
      <button class="px-btn btn-gold" data-climb>CLIMB</button>
    </div>`;
  drawTowerSky(container.querySelector('.tower-view')!, best);
  const canvas = container.querySelector<HTMLCanvasElement>('.gate-boss')!;
  if (isChibi(stage)) drawChibi(canvas, stage.type, 0, false, 'idle');
  else {
    canvas.width = canvas.height = 24;
    drawBoss24(canvas, stage, 0, false);
  }
  container.querySelector<HTMLButtonElement>('[data-map]')!.onclick = () => renderGateContent(container, gateLv);
  container.querySelector<HTMLButtonElement>('[data-climb]')!.onclick = () => {
    closeFacilityDrawer();
    startTower();
  };
}

function renderGateContent(container: HTMLElement, gateLv: number,
  page = Math.floor((((dev.bot && dev.botZone) || expeditionZone()) - 1) / 5)): void {
  const zones = Array.from({length:5}, (_,i)=>page*5+i+1).filter(z=>z<=ZONE_COUNT);
  const bonus = getGateRewardMults(gateLv);
  sceneArt(expeditionZone()); // fetch the map art before the player walks in
  const cards = zones.map(z => {
    const mode = save.hardUnlocked ? normalizeDifficulty(save.zoneDifficulty?.[z]) : 'normal';
    const base = zoneBossStage(z);
    const boss = stageForDifficulty(base, mode);
    const open = isZoneUnlocked(z, mode);
    const cleared = isZoneCleared(z, mode);
    const resume = hasExpedition() && expeditionZone() === z && expeditionDifficulty() === mode;
    return `<div class="list-card gate-zone-card ${open ? '' : 'locked'}" style="--scene:${sceneCard(base).replace(/"/g, '')}">
      <div class="gate-zone-row">
        <div class="px-surface" style="padding:2px; background-color:var(--stage-slate);">
          <canvas id="dgBoss_${boss.id}" class="px gate-boss" width="36" height="36" aria-label="${open ? boss.boss : 'Locked boss'}" data-locked="${!open}"></canvas>
        </div>
        <div style="flex:1; min-width:0;">
          <div class="px-font" style="font-size:7.5px; color:${cleared ? '#a8e6b8' : mode === 'hell' ? '#ff9db4' : mode === 'hard' ? '#ffc08a' : '#ffd98a'};">ZONE ${z} • ${mode.toUpperCase()}${cleared ? ' • CLEARED' : ''}</div>
          <div class="gate-zone-name">${BIOMES[z].name}</div>
          <div class="gate-zone-sub">${open ? `${boss.boss} · HP ${boss.hp} · KO -${defeatRate(mode, z)}% XP` : `Beat ${mode === 'hell' && !save.hardCleared?.[z] ? 'HARD Zone ' + z : mode.toUpperCase() + ' Zone ' + (z - 1)} first`}</div>
        </div>
      </div>
      <div class="gate-live" data-live="${z}"></div>
      <div class="gate-zone-actions">
        ${save.hardUnlocked ? `<div class="gate-mode-switch" aria-label="Zone ${z} difficulty">
          <button class="px-btn ${mode === 'normal' ? 'btn-sage' : ''}" data-gate-zone="${z}" data-gate-mode="normal" aria-pressed="${mode === 'normal'}">NORMAL</button>
          <button class="px-btn ${mode === 'hard' ? 'btn-berry' : ''}" data-gate-zone="${z}" data-gate-mode="hard" aria-pressed="${mode === 'hard'}">HARD</button>
          <button class="px-btn ${mode === 'hell' ? 'btn-berry' : ''}" data-gate-zone="${z}" data-gate-mode="hell" aria-pressed="${mode === 'hell'}">HELL</button>
        </div>` : ''}
        ${open ? `<button class="px-btn ${resume ? 'btn-gold' : 'btn-sage'}" onclick="closeFacilityDrawer(); startExploration(${resume ? 'false' : 'true'}, ${z}, '${mode}')">${resume ? 'CONTINUE' : 'EXPLORE'}</button>
        ${resume ? `<button class="px-btn" onclick="closeFacilityDrawer(); startExploration(true, ${z}, '${mode}')">NEW MAP</button>` : ''}` : '<button class="px-btn" disabled>LOCKED</button>'}
      </div>
    </div>`;
  }).join('');
  container.innerHTML = `
    <div class="gate-map-heading">
      <b>WORLD MAP</b> ${gateLv > 1 ? `· Coins x${bonus.coin} · XP x${bonus.xp}` : ''}
      <div>${save.hardUnlocked ? 'Hard +50%, Hell +100% coins & EXP. Hell needs the zone’s Hard clear and previous Hell clear. A new trip replaces the saved map.' : 'Beat each guardian to open the next zone. Finish the story to unlock Hard.'}</div>
    </div>
    <div class="gate-modes"><button class="px-btn raid-entry" onclick="closeFacilityDrawer(); openRaid()">🤝 BOSS RAID<small>2 heroes, 1 boss</small></button>
    <button class="px-btn tower-entry" ${save.hellCleared?.[1] ? '' : 'disabled'}>FROST TOWER<small>${save.hellCleared?.[1] ? floorName((save.towerBest || 0) + 1) : 'Clear Hell Zone 1'}</small></button></div>
    <div style="display:flex;gap:6px;align-items:center;flex:none">
      <button class="px-btn" data-page="-1" aria-label="Previous zones" ${page===0?'disabled':''}>&lt;</button>
      <select class="px-btn" style="flex:1;min-width:0" aria-label="Zone group">${Array.from({length:Math.ceil(ZONE_COUNT/5)},(_,i)=>
        `<option value="${i}" ${page===i?'selected':''}>ZONES ${5*i+1} - ${Math.min(ZONE_COUNT,5*i+5)}</option>`).join('')}</select>
      <button class="px-btn" data-page="1" aria-label="Next zones" ${zones.includes(ZONE_COUNT)?'disabled':''}>&gt;</button>
    </div>
    <div class="fit-scroll gate-zone-list">${cards}</div>
  `;
  // Who is out there right now? A map can be shared: JOIN starts a trip on the map they are exploring.
  if (onlineOn()) for (const z of zones) void peekZone(z, save.pvpId || '').then(list => {
    const mode = save.hardUnlocked ? normalizeDifficulty(save.zoneDifficulty?.[z]) : 'normal';
    const here = list.filter(v => v.mode === mode), row = container.querySelector(`[data-live="${z}"]`);
    if (!row || !here.length || !isZoneUnlocked(z, mode)) return;
    const mine = hasExpedition() && expeditionZone() === z && expeditionDifficulty() === mode ? save.expedition!.seed : -1;
    const same = here.filter(v => v.seed === mine), host = here.find(v => v.seed !== mine);
    row.innerHTML = `<span>🟢 ${here.slice(0, 2).map(v => v.name).join(', ')}${here.length > 2 ? ` +${here.length - 2}` : ''} ${same.length ? 'on your map' : 'exploring'}</span>`;
    if (host && !same.length) {
      const b = document.createElement('button');
      b.className = 'px-btn btn-gold';
      b.textContent = 'JOIN ' + host.name;
      b.onclick = () => { closeFacilityDrawer(); startExploration(true, z, mode, host.seed); };
      row.append(b);
    }
    hydrateAllIcons();
  });
  const group = container.querySelector('select')!;
  group.onchange = () => renderGateContent(container,gateLv,Number(group.value));
  container.querySelectorAll<HTMLButtonElement>('[data-page]').forEach(b=>{
    b.onclick=()=>renderGateContent(container,gateLv,page+Number(b.dataset.page));
  });
  container.querySelector<HTMLButtonElement>('.tower-entry')!.onclick = () => renderTower(container, gateLv);
  container.querySelectorAll<HTMLButtonElement>('[data-gate-mode]').forEach(button => {
    button.onclick = () => {
      const z = Number(button.dataset.gateZone);
      const mode: Difficulty = normalizeDifficulty(button.dataset.gateMode);
      if (!save.hardUnlocked || z < 1 || z > ZONE_COUNT) return;
      if (!save.zoneDifficulty) save.zoneDifficulty = {};
      save.zoneDifficulty[z] = mode;
      persistSave();
      SFX.click();
      const scroll = container.querySelector('.gate-zone-list')?.scrollTop || 0;
      renderGateContent(container, gateLv, page);
      const next = container.querySelector('.gate-zone-list');
      if (next) next.scrollTop = scroll;
    };
  });
  const idle: (() => void)[] = [];
  for (const z of zones) {
    const boss = zoneBossStage(z);
    const cv = container.querySelector<HTMLCanvasElement>('#dgBoss_' + boss.id);
    if (!cv) continue;
    const locked = cv.dataset.locked === 'true';
    if (isChibi(boss)) {
      const kind = boss.type;
      drawChibi(cv, kind, 0, false, 'idle');
      if (!locked) idle.push(() => drawChibi(cv, kind, 0, false));
    } else {
      cv.width = cv.height = 24;
      drawBoss24(cv, boss, 0, false);
    }
    if (locked) {
      const ctx = cv.getContext('2d')!;
      ctx.save();
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.restore();
      delete cv.dataset.bossKey;
    }
  }
  // Rebuilding the drawer on a mode switch detaches the old list.
  const list = container.querySelector('.gate-zone-list');
  function tickPreviews(): void {
    if (!list?.isConnected || uiFlags.activeDrawer !== 'gate' || !idle.length) return;
    idle.forEach(paint => paint());
    window.setTimeout(tickPreviews, 90);
  }
  tickPreviews();
}

export function setInvFilter(f: 'all' | EquipSlot): void {
  SFX.click();
  uiFlags.invFilter = f;
  renderLobby();
}

/** A worn slot shows only that kind of gear; tap it again for everything. */
export function pickGearSlot(slot: EquipSlot): void {
  SFX.click();
  uiFlags.invFilter = uiFlags.invFilter === slot ? 'all' : slot;
  uiFlags.selectedInvId = save.equipped[slot];
  renderLobby();
}

export function cycleGearSort(): void {
  SFX.click();
  uiFlags.invSort = uiFlags.invSort === 'best' ? 'rarity' : uiFlags.invSort === 'rarity' ? 'new' : 'best';
  renderLobby();
}

export function toggleGearDetail(): void {
  SFX.click();
  uiFlags.gearDetail = !uiFlags.gearDetail;
  renderLobby();
}

export function selectInv(id: string): void {
  SFX.click();
  uiFlags.selectedInvId = id;
  renderLobby();
}

export function equipItem(id: string): void {
  const it = ITEMS[id];
  if (!it) return;
  if (!canEquipItem(it)) {
    refuse(`Only ${(it.classes || []).map(c => (CLASSES as Record<string, { th: string }>)[c]?.th || c).join(' / ')} can use this. Sell it or keep it for the market!`);
    return;
  }
  uiFlags.selectedInvId = id;
  save.equipped[it.slot] = id;
  bumpQuest('equip');
  SFX.wear(it.slot);
  persistSave();
  renderLobby();
  showToast(`Equipped ${it.name}!`);
}

export function onInvPointerDown(e: PointerEvent, itemId: string): void {
  const it = ITEMS[itemId];
  if (!it) return;
  e.preventDefault();
  dragState = {
    id: itemId,
    slot: it.slot,
    startX: e.clientX,
    startY: e.clientY,
    dragging: false
  };
}

function clearDrag(): void {
  document.getElementById('dragGhost')?.classList.remove('active');
  document.querySelectorAll('.eq-tile').forEach(el => el.classList.remove('drop-ready', 'drop-hover'));
}

export function initLobbyDragAndDrop(): void {
  // a finger that starts scrolling the bag cancels the pointer: drop the ghost, or it hangs on the screen (PATCH 341)
  window.addEventListener('pointercancel', () => { dragState = null; clearDrag(); });
  window.addEventListener('pointermove', e => {
    if (!dragState) return;
    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    if (!dragState.dragging && dist > 6) {
      dragState.dragging = true;
      const ghost = document.getElementById('dragGhost');
      drawItemIcon16(document.getElementById('dragGhostCanvas') as HTMLCanvasElement | null, dragState.id);
      ghost?.classList.add('active');
      document.getElementById('eqDrop_' + dragState.slot)?.classList.add('drop-ready');
    }
    if (dragState.dragging) {
      const ghost = document.getElementById('dragGhost');
      if (ghost) {
        ghost.style.left = `${e.clientX - 22}px`;
        ghost.style.top = `${e.clientY - 22}px`;
      }
      const target = document.getElementById('eqDrop_' + dragState.slot);
      if (target) {
        const r = target.getBoundingClientRect();
        const over = e.clientX >= r.left - 14 && e.clientX <= r.right + 14 && e.clientY >= r.top - 14 && e.clientY <= r.bottom + 14;
        target.classList.toggle('drop-hover', over);
      }
    }
  });

  window.addEventListener('pointerup', e => {
    if (!dragState) return;
    const st = dragState;
    dragState = null;
    clearDrag();

    if (st.dragging) {
      const target = document.getElementById('eqDrop_' + st.slot);
      if (target) {
        const r = target.getBoundingClientRect();
        const over = e.clientX >= r.left - 18 && e.clientX <= r.right + 18 && e.clientY >= r.top - 18 && e.clientY <= r.bottom + 18;
        if (over) {
          equipItem(st.id);
          return;
        }
      }
    } else {
      // a second tap swaps only when nothing gets worse; anything else waits for the EQUIP button (PATCH 344)
      const it = ITEMS[st.id], swap = uiFlags.selectedInvId === st.id && it && save.equipped[it.slot] !== st.id && canEquipItem(it) ? trySwap(st.id) : null;
      if (swap && isUpgrade(getPlayerStats(), swap.stats, swap.sets)) equipItem(st.id);
      else {
        if (swap) showToast('Something gets worse. Press EQUIP to swap.');
        selectInv(st.id);
      }
    }
  });
}

export function craftItem(id: string): void {
  const it = ITEMS[id];
  if (!it || !it.cost || !blueprintReady(id) || save.inventory.includes(id) || save.coins < it.cost.coins || save.gems < it.cost.gems) return;
  save.coins -= it.cost.coins;
  save.gems -= it.cost.gems;
  save.inventory.push(id);
  save.equipped[it.slot] = id;
  uiFlags.selectedInvId = id;
  bumpQuest('craft');
  bumpQuest('equip');
  SFX.craft();
  persistSave();
  renderLobby();
  showToast(`Crafted and equipped ${it.name}!`);
}

/** Block colour chip, colour bonus and set bonuses for the item card (PATCH 109). */
export function gearExtraHtml(id: string): string {
  const it = ITEMS[id];
  if (!it) return '';
  const c = colorOfItem(it);
  const chip = `<span style="display:inline-block; padding:0 4px; margin-right:4px; color:#fff; background:${GEAR_COLOR_HEX[c]}; font-size:11px;">${GEAR_COLOR_NAME[c]}</span>`;
  const bonus = colorBonusText(it);
  let html = `<div style="font-size:12px; line-height:1.35; margin-top:2px;">${chip}${bonus ? bonus : '<span style="color:var(--ink-muted);">Rare+ gear gets a colour bonus</span>'}</div>`;
  if (it.slot === 'weapon') {
    const who = (it.classes || []).map(c => (CLASSES as Record<string, { th: string }>)[c]?.th || c).join(' / ');
    html += `<div style="font-size:12px; line-height:1.35; margin-top:2px;">${!who ? 'Any hero can use this weapon' : canEquipItem(it) ? `${who} weapon` : `<b style="color:var(--berry-d);">${who} weapon.</b>${save.equipped.weapon === id ? ' You may keep it in hand, but once you swap it you cannot take it back.' : ''}`}</div>`;
  }
  const set = it.set ? GEAR_SETS[it.set] : null;
  if (set) {
    const n = setCounts()[set.id] || 0;
    const on = (k: number) => (n >= k ? 'color:var(--sage-d); font-weight:700;' : 'color:var(--ink-muted);');
    html += `<div style="font-size:12px; line-height:1.35; margin-top:2px;"><b style="color:color-mix(in srgb, ${GEAR_COLOR_HEX[set.color]} 58%, #2c1408);">${set.cursed ? '☠ ' : ''}${set.name.toUpperCase()} ${n}/3</b>
      <div style="${on(2)}">2: ${set.p2.text}</div>
      <div style="${on(3)}">3: ★ ${set.p3.name}: break ${SET_MIN_CLEAR}+ ${GEAR_COLOR_NAME[set.color]} blocks at once → ${set.p3.text} (${SET_COOLDOWN}s)</div></div>`;
  }
  return html;
}

export { walkToFacility };
