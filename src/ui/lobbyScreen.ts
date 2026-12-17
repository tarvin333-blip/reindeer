import { SFX } from '../audio/sfx';
import {
  FACILITIES,
  getForgeDiscountMult,
  getForgeMaxUnitLv,
  getShopDiscountMult,
  getTavernBondXpMult,
  getTavernRecruitDiscountMult,
  MAX_FACILITY_LV,
  SHOP_CONSUMABLES,
  type FacilityId
} from '../data/campFacilities';
import { ITEMS, MAX_PLUS, RARITY_COLOR, RARITY_ORDER, STAGES, itemRarity, plusMult, type EquipSlot } from '../data/itemsAndStages';
import { enhanceCost, enhanceRate, FORGE_MATS, gearPlus, maxPlusForForge, PITY_STEP, salvageItem, salvageValue, tryEnhance } from '../data/gear';
import { GEAR_COLOR_HEX, GEAR_COLOR_NAME, GEAR_SETS, SET_COOLDOWN, SET_MIN_CLEAR, colorBonusText, colorOfItem } from '../data/gearSets';
import { canEquipItem, setCounts } from '../battle/gearSetFx';
import { mountSmith, playSmith, smithBusy } from './smithAnim';
import { LOOT_BY_ID } from '../data/exploreData';
import { BAG_STACK } from './bagModal';
import { activeValue, availableSkillPoints, fixSkillTreeSave, hasSkillTree, MAX_SKILL_LV, respecSkills, SKILLS, skillLevel, skillReqMet, skillValueText, ULT_COST, ULT_MAX_LV, ULT_UPGRADABLE, ultLevel, upgradeSkill, upgradeUlt, type SkillDef } from '../data/skills';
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
import { startPvpBattle } from '../battle/battleController';
import { campState, getCampVisitorById, registerCampCallbacks, walkToFacility } from '../camp/campScene';
import { drawBoss24, getUnitSprite16 } from '../graphics/bossAndUnitRenderer';
import { drawHero24 } from '../graphics/heroRenderer';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { getProfileDeck, type PvpHeroProfile } from '../online/pvpTypes';
import { getPlayerStats, persistSave, save, uiFlags, xpToNext } from '../state/saveStore';
import { getActiveEventForNpc, VILLAGE_NPC_MAP, type VillageNpcId } from '../data/campEvents';
import { expeditionZone, hasExpedition, isZoneCleared, isZoneUnlocked, zoneBossStage } from '../explore/exploreScene';
import { CLASS_QUOTES, segBar } from './charCreateScreen';
import { getCutInAssetPath, HERO_POSE_SETS, heroPosePath } from '../graphics/assetLoader';
import { isAdultMode } from '../state/saveStore';
import { playStorySequence, startGuidedTutorial } from './guidedTutorial';
import { showToast } from './screenManager';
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

function getCampQuestBlockMsg(step: number): string {
  if (step === 0) return '🔒 REQUIRED QUEST (1/3): Enter the "Cabin" → set your 5-slot Deck first!';
  if (step === 1) return '🔒 REQUIRED QUEST (2/3): Enter the "Tavern" → recruit 1 new unit first!';
  return '🔒 REQUIRED QUEST (3/3): Enter the "Forge" → upgrade a unit once before you set out!';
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
      showToast(`✅ Deck set! The Elder grants a training fund +${grant}G — go to the "Tavern" and recruit a new unit! (2/3)`);
    } else {
      showToast('✅ Deck set! Next (2/3): go to the "Tavern" and recruit 1 new unit!');
    }
  } else if (fromStep === 1) {
    // Step 2 requires Forge (120G if locked) + 1 unit upgrade (~60G) -> ensure zero soft-lock!
    const need = (save.facilities.forge === 0 ? 120 : 0) + 90;
    if (save.coins < need) {
      const grant = need - save.coins + 20;
      save.coins += grant;
      showToast(`✅ Unit recruited! The Elder grants a forge fund +${grant}G — go to the "Forge" and upgrade a unit! (3/3)`);
    } else {
      showToast('✅ Unit recruited! Final step (3/3): go to the "Forge" and upgrade a unit once!');
    }
  } else if (fromStep === 2) {
    SFX.win();
    showToast('🎉 All 3 required training steps complete! The village and the Wilds are fully unlocked!');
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
    clearTutorialSpotlight();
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
    const closeBtn = document.querySelector('#campDrawer button[onclick*="closeFacilityDrawer"]') as HTMLElement | null;
    setTutorialSpotlight(closeBtn, { label: '👆 CLOSE THIS WINDOW FIRST!' });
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
      setTutorialSpotlight(upBtn, { label: '👆 PRESS LEVEL UP!' });
    }
  }
}

function renderCampQuestBanner(): void {
  const banner = document.getElementById('campQuestBanner');
  if (!banner) return;

  const step = getCampQuestStep();
  if (step >= 3) {
    banner.classList.remove('show');
    return;
  }

  const info =
    step === 0
      ? {
          tag: 'REQUIRED QUEST 1/3 • Set Deck',
          text: uiFlags.activeDrawer === 'cabin'
            ? uiFlags.cabinSubTab === 'deck'
              ? 'Tap a slot <b>T1–T5</b> or place a unit into your team to pass this step!'
              : 'Tap the <b>"5-slot Deck"</b> tab below!'
            : 'Tap the <b>"CABIN"</b> button below to set your 5-slot unit deck (you can\'t leave for the map until all steps are done!)'
        }
      : step === 1
        ? {
            tag: 'REQUIRED QUEST 2/3 • Recruit a Unit',
            text: uiFlags.activeDrawer === 'tavern'
              ? (save.facilities.tavern || 0) === 0
                ? 'Press <b>"BUILD REINDEER TAVERN"</b> and recruit 1 new unit!'
                : 'Choose <b>1 new unit to recruit</b> below to join your team!'
              : 'Tap the <b>"TAVERN"</b> button below to unlock the tavern and recruit 1 new unit!'
          }
        : {
            tag: 'REQUIRED QUEST 3/3 • Upgrade a Unit',
            text: uiFlags.activeDrawer === 'forge'
              ? (save.facilities.forge || 0) === 0
                ? 'Press <b>"BUILD FORGE"</b> to open unit upgrades!'
                : uiFlags.craftSubTab === 'units'
                  ? 'Press <b>"LEVEL UP"</b> on any unit once to finish training!'
                  : 'Tap the <b>"Upgrade Units (costs coins)"</b> tab below!'
              : 'Tap the <b>"FORGE"</b> button below to go upgrade your units!'
          };

  banner.innerHTML = `
    <img class="camp-quest-elder" src="${import.meta.env.BASE_URL}assets/npcs/cabin.png" alt="Reindeer Elder" />
    <div style="flex:1; min-width:0;">
      <div style="font-size:12.5px; font-weight:700; color:var(--gold);">${info.tag}</div>
      <div style="font-size:13.5px; line-height:1.35;">${info.text}</div>
    </div>
  `;
  banner.classList.add('show');
}

export function openFacilityDrawer(id: FacilityId): void {
  const step = getCampQuestStep();
  const req = getCampQuestRequiredFacility(step);
  if (req && id !== req) {
    SFX.click();
    showToast(getCampQuestBlockMsg(step));
    document.getElementById('qw_' + req)?.classList.add('tut-highlight');
    return;
  }
  SFX.click();
  uiFlags.activeDrawer = id;
  renderLobby();
}

export function closeFacilityDrawer(): void {
  SFX.click();
  uiFlags.activeDrawer = null;
  renderLobby();
}

export function setCabinSubTab(sub: 'hero' | 'deck' | 'skills'): void {
  SFX.click();
  uiFlags.cabinSubTab = sub;
  renderLobby();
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
  const cost = curLv === 0 ? f.unlockCost : f.upgradeCosts[curLv - 1];
  if (save.coins < cost) {
    showToast(`Not enough coins (need ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.facilities[id] = curLv + 1;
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
  badge?: string;
  locked?: boolean;
  dataIcon?: string; // pixel icon name for hydrateAllIcons()
  emoji?: string; // emoji shown in the tile (auto converted to a pixel icon)
  draw?: (c: HTMLCanvasElement) => void;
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
  const col = (b: 0 | 1): string => defs.filter(d => d.branch === b).map((d, i) => {
    const lv = skillLevel(d.id);
    const open = skillReqMet(d);
    const link = i > 0 ? `<div class="st-link ${open ? 'on' : ''}">▼ LV.${d.reqLv || 1}</div>` : '';
    return `${link}<button class="st-node ${d.id === selId ? 'sel' : ''} ${open ? '' : 'locked'} ${d.capstone ? 'cap' : ''} ${lv > 0 ? 'learned' : ''}" onclick="selectGridItem('skill','${d.id}')">
        <span class="st-ico">${open ? d.icon : '🔒'}</span>
        <span class="st-txt"><b>${d.capstone ? '★ ' : ''}${d.name}</b><small>${d.kind === 'active' ? 'AUTO' : 'PASSIVE'} • LV.${lv}/${MAX_SKILL_LV}</small></span>
      </button>`;
  }).join('');
  return `<div class="skill-tree">
      <div class="st-col"><div class="st-head">${names[0]}</div>${col(0)}</div>
      <div class="st-col"><div class="st-head">${names[1]}</div>${col(1)}</div>
    </div>`;
}

function ultCardHtml(): string {
  const c = save.classId;
  const lines = ULT_UPGRADABLE[c];
  const cores = save.bossCores || 0;
  if (!lines) {
    return `<div class="list-card" style="margin-top:6px; flex-direction:column; align-items:stretch; gap:2px;">
      <b style="font-size:15px;">⚡ ULTIMATE</b>
      <div style="font-size:13px; color:var(--ink-muted);">Ultimate upgrades for this class are coming soon. 💠 Boss Cores: ${cores}</div></div>`;
  }
  const lv = ultLevel(c);
  const next = lv + 1;
  const cost = ULT_COST[next];
  const rows = lines.map((t, i) => `<div style="font-size:13px; ${i + 1 <= lv ? 'color:var(--ink);' : 'color:var(--ink-muted);'}">${i + 1 <= lv ? '✅' : '▫️'} ${t}</div>`).join('');
  return `<div class="list-card" style="margin-top:6px; flex-direction:column; align-items:stretch; gap:3px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <b style="font-size:15px;">⚡ ULTIMATE LV.${lv}/${ULT_MAX_LV}</b>
        <span style="font-size:13px;">💠 Boss Cores: <b>${cores}</b></span>
      </div>
      ${rows}
      <button class="px-btn btn-gold" ${lv >= ULT_MAX_LV || cores < (cost || 99) ? 'disabled' : ''} onclick="upgradeUltClick()">${lv >= ULT_MAX_LV ? 'ULTIMATE MAXED' : `UPGRADE TO LV.${next} (💠 ${cost})`}</button>
      <div style="font-size:12px; color:var(--ink-muted);">Boss Cores drop from zone bosses: 2 on the first win, 1 on every rematch.</div>
    </div>`;
}

export function upgradeUltClick(): void {
  if (!upgradeUlt()) return;
  SFX.click();
  persistSave();
  showToast(`⚡ Ultimate upgraded to LV.${ultLevel()}!`);
  renderLobby();
}

function renderSkillsPanel(container: HTMLElement, subTabsHtml: string): void {
  if (fixSkillTreeSave()) {
    persistSave();
    showToast('The skill tree changed: all your skill points were refunded!');
  }
  const defs = SKILLS[save.classId];
  const tree = hasSkillTree();
  const sel = pickSel('skill', defs);
  const sp = availableSkillPoints();
  const entries: GridEntry[] = defs.map(d => ({
    id: d.id, label: d.name, emoji: d.icon,
    bg: d.kind === 'active' ? '#e8c9a0' : '#bcd4c4',
    badge: skillLevel(d.id) > 0 ? `${skillLevel(d.id)}` : undefined
  }));
  const lv = skillLevel(sel.id);
  const pips = Array.from({ length: MAX_SKILL_LV }, (_, i) => `<span style="display:inline-block; width:12px; height:12px; margin-right:3px; border:2px solid var(--ink); background:${i < lv ? 'var(--gold)' : 'var(--cream)'};"></span>`).join('');
  const isActive = sel.kind === 'active';
  const nextTxt = lv < MAX_SKILL_LV ? skillValueText(sel, lv + 1) : '';
  const color = sel.color ? ({ crimson: 'RED', frost: 'BLUE', emerald: 'GREEN', gold: 'GOLD' } as Record<string, string>)[sel.color] : '';
  container.innerHTML = subTabsHtml + `
    <div class="px-inset" style="padding:6px 8px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
      <b style="font-size:15px;">🌟 SKILL POINTS: <span style="color:${sp > 0 ? 'var(--berry-d)' : 'var(--ink)'};">${sp}</span></b>
      <span style="font-size:12.5px; color:var(--ink-muted);">+1 per hero level</span>
    </div>
    <div style="font-size:13px; color:var(--ink-muted); margin-bottom:4px;"><b>ACTIVE</b> skills fire <b>automatically</b> when you break enough blocks of their color. <b>PASSIVE</b> skills change how the game plays (more drops of a color, special blocks, thorns, healing, strike effects). Your ULTIMATE (the ULT button in battle) stays as the big finisher.</div>
    ${tree ? skillTreeHtml(defs, sel.id) : gridHtml('skill', entries, sel.id)}
    <div class="list-card" style="margin-top:6px; flex-direction:column; align-items:stretch; gap:4px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <b style="font-size:16px;">${sel.name}</b>
        <span class="px-font" style="font-size:7px; color:${isActive ? 'var(--berry-d)' : 'var(--sage-d)'};">${isActive ? `AUTO • ${sel.need} ${color}` : 'PASSIVE'}</span>
      </div>
      <div>${pips} <span style="font-size:13px; color:var(--ink-muted);">LV.${lv}/${MAX_SKILL_LV}</span></div>
      <div style="font-size:14px;">${lv > 0 ? `<b>Now:</b> ${skillValueText(sel, lv)}` : `<b>Locked.</b> ${skillValueText(sel, 1)}`}</div>
      ${!skillReqMet(sel) ? `<div style="font-size:13px; color:var(--berry-d);">🔒 Needs <b>${defs.find(d => d.id === sel.req)?.name}</b> at LV.${sel.reqLv}</div>` : ''}
      ${nextTxt && lv > 0 ? `<div style="font-size:13px; color:var(--sage-d);"><b>Next:</b> ${nextTxt}</div>` : ''}
      <div style="display:flex; gap:6px;">
        <button class="px-btn btn-gold" style="flex:1;" ${lv >= MAX_SKILL_LV || sp < 1 || (lv === 0 && !skillReqMet(sel)) ? 'disabled' : ''} onclick="upgradeSkillClick('${sel.id}')">${lv === 0 ? 'UNLOCK (1 SP)' : lv >= MAX_SKILL_LV ? 'MAX LEVEL' : 'LEVEL UP (1 SP)'}</button>
        <button class="px-btn" style="font-size:13px;" onclick="respecSkillsClick()">RESET ALL</button>
      </div>
    </div>
    ${ultCardHtml()}`;
  void activeValue;
  if (!tree) drawGrid('skill', entries);
}

export function upgradeSkillClick(id: string): void {
  if (!upgradeSkill(id)) return;
  SFX.click();
  persistSave();
  renderLobby();
}

export function respecSkillsClick(): void {
  if (!confirm('Reset all skills and refund every skill point?')) return;
  respecSkills();
  persistSave();
  renderLobby();
}

function sellLootInternal(id: string): number {
  const n = save.loot?.[id] || 0;
  const d = LOOT_BY_ID[id];
  if (!n || !d || !save.loot) return 0;
  const gold = Math.round(d.price * (1 + 0.05 * (save.facilities.shop || 0))) * n;
  save.coins += gold;
  delete save.loot[id];
  return gold;
}

let sellConfirm = { id: '', t: 0 };
export function sellLoot(id: string): void {
  // Forge materials are needed for ENHANCE: selling them takes a second tap (PATCH 113)
  if (FORGE_MATS.includes(id) && (sellConfirm.id !== id || performance.now() - sellConfirm.t > 3000)) {
    sellConfirm = { id, t: performance.now() };
    SFX.click();
    showToast(`Needed for ENHANCE! Tap again to sell.`);
    return;
  }
  sellConfirm = { id: '', t: 0 };
  const gold = sellLootInternal(id);
  if (!gold) return;
  SFX.click();
  persistSave();
  showToast(`Sold for +${gold}G`);
  renderLobby();
}

export function sellAllLoot(): void {
  let total = 0;
  for (const id of Object.keys(save.loot || {})) if (!FORGE_MATS.includes(id)) total += sellLootInternal(id);
  if (!total) return;
  SFX.click();
  persistSave();
  showToast(`Sold all loot for +${total}G!`);
  renderLobby();
}

export function buyShopItem(itemId: string): void {
  const item = SHOP_CONSUMABLES.find(s => s.id === itemId);
  if (!item) return;
  const shopLv = save.facilities.shop || 0;
  if (shopLv < item.minShopLv) {
    showToast(`Upgrade the Shop to LV.${item.minShopLv} first!`);
    return;
  }
  const inBag = (save.bag || {})[item.id] || 0;
  if ((item.type === 'buff' || item.type === 'heal') && inBag >= BAG_STACK) {
    showToast(`Your bag holds at most ${BAG_STACK} of this item`);
    return;
  }
  const finalCost = Math.round(item.costCoins * getShopDiscountMult(shopLv));
  if (save.coins < finalCost) {
    showToast(`Not enough coins (need ${finalCost}G)`);
    return;
  }
  save.coins -= finalCost;
  if (item.type === 'gem') {
    save.gems += 1;
    showToast('Exchanged for a Snow Gem: +1 gem!');
  } else if (item.type === 'gem3') {
    save.gems += 3;
    showToast('Opened the Snow Gem Chest: +3 gems!');
  } else {
    if (!save.bag) save.bag = {};
    save.bag[item.id] = inBag + 1;
    showToast(`${item.name} added to your bag 🎒 (open the bag to use it)`);
  }
  SFX.craft();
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
  SFX.click();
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
    showToast(`🔒 Upgrade the Reindeer Tavern to LV.${reqLv} first!`);
    return;
  }
  const cost = getRecruitCost(u.unlockCost);
  if (save.coins < cost) {
    showToast(`Not enough coins (need ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.unlockedUnits.push(unitId);
  save.unitLevels[unitId] = 1;
  SFX.craft();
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
    showToast('❤️ HP is already 100% — ready for adventure!');
    return;
  }
  save.currentHp = st.maxHp;
  SFX.craft();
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
    showToast(`Not enough coins (need ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.currentHp = st.maxHp;
  save.mealBuff = true;
  SFX.win();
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
    showToast(
      maxLv >= MAX_UNIT_LV
        ? `${u.name} has reached the max LV.${MAX_UNIT_LV}!`
        : `Upgrade the Forge to LV.${forgeLv + 1} to unlock LV.${maxLv + 1}!`
    );
    return;
  }
  const rawCost = getUnitUpgradeCost(u, curLv);
  const cost = Math.round(rawCost * getForgeDiscountMult(forgeLv));
  if (save.coins < cost) {
    showToast(`Not enough coins (need ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.unitLevels[unitId] = curLv + 1;
  SFX.craft();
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
  drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: Math.min(2, uiFlags.lobbyAbPreview) });
  const art = document.getElementById('cabinHeroArt') as HTMLImageElement | null;
  if (art) art.src = cabinHeroArt();
}

/** Full-body art of the player's own hero for the Cabin header (armor-break preview in 18+ mode). */
function cabinHeroArt(): string {
  const ab = isAdultMode() ? uiFlags.lobbyAbPreview : 0;
  const set = HERO_POSE_SETS[save.classId];
  if (set) return heroPosePath(save.classId, ab >= 3 ? set.bonus[0] : set.idle[Math.min(2, ab)]);
  return ab > 0 ? getCutInAssetPath(save.classId, ab, false) : `${import.meta.env.BASE_URL}assets/portraits/${save.classId}.png`;
}

export function renderCampPrompt(nearId: FacilityId | null = campState.nearFacility): void {
  const bar = document.getElementById('campPromptBar');
  if (!bar) return;
  if (!nearId) {
    bar.innerHTML = `<span style="font-size:13.5px; color:var(--ink-muted); font-weight:700;">Tap the snow to walk • Tap a building or the bar below to enter</span>`;
    return;
  }
  const f = FACILITIES[nearId];
  const lv = save.facilities[nearId] || 0;
  if (lv === 0) {
    const canAfford = save.coins >= f.unlockCost;
    bar.innerHTML = `<span style="font-size:14.5px; font-weight:700;">🔒 ${f.name}</span>
      <button class="px-btn btn-gold" style="font-size:13px; padding:4px 8px;" ${canAfford ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${f.id}')">UNLOCK ${f.unlockCost}G</button>`;
  } else if (nearId === 'gate') {
    const canUp = lv < MAX_FACILITY_LV && save.coins >= f.upgradeCosts[lv - 1];
    const upBtn = lv < MAX_FACILITY_LV
      ? `<button class="px-btn btn-gold" style="font-size:12.5px; padding:4px 7px;" ${canUp ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('gate')">LEVEL UP LV.${lv + 1} (${f.upgradeCosts[lv - 1]}G)</button>`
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
  `;

  drawHero24(document.getElementById('visitorHeroCanvas') as HTMLCanvasElement | null, {
    raceId: p.raceId,
    classId: p.classId,
    hairColor: p.hairColor,
    hairStyle: p.hairStyle,
    trimColor: p.trimColor,
    equipped: p.equipped,
    abStage: 0
  });
  modal.classList.add('open');
}

export function openVisitorModal(profileId: string): void {
  const p = getCampVisitorById(profileId);
  if (!p) return;
  SFX.click();
  activeVisitor = p;
  renderVisitorModal(p);
}

export function closeVisitorModal(): void {
  SFX.click();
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
  if (isCampQuestLocked()) {
    SFX.click();
    showToast(getCampQuestBlockMsg(getCampQuestStep()));
    return;
  }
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
    profile => {
      activeVisitor = profile;
      renderVisitorModal(profile);
    },
    npcId => interactCampNpc(npcId)
  );
}

export function renderLobby(): void {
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
  drawHero24(document.getElementById('lobbyMiniCanvas') as HTMLCanvasElement | null, { abStage: 0 });
  renderCampQuestBanner();

  // Update quick-walk bar badges (locked/level indicator)
  (['cabin', 'shop', 'forge', 'tavern', 'gate'] as const).forEach(fid => {
    const btn = document.getElementById('qw_' + fid);
    const lv = save.facilities[fid] || 0;
    if (btn) {
      btn.classList.toggle('locked', lv === 0);
      btn.classList.toggle('active', uiFlags.activeDrawer === fid);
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
    startGuidedTutorial('camp', false);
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
      line: lv >= 2 ? 'The furnace is upgraded! Come forge rare weapons or level up your units to the max!' : 'Welcome to the Forge! Upgrade the shop to unlock high-level secret blueprints!'
    },
    shop: {
      name: 'Reindeer Shopkeeper',
      role: 'Cocoa & Potion Seller',
      img: `${import.meta.env.BASE_URL}assets/npcs/shop.png`,
      line: lv >= 2 ? 'Lots of new rare goods! Grab warm cocoa or a strike haste potion for the boss fight~' : 'Some warm cocoa? Upgrade the shop to unlock secret items and shop-wide discounts!'
    },
    tavern: {
      name: 'Reindeer Bartender',
      role: 'Tavern Owner',
      img: `${import.meta.env.BASE_URL}assets/npcs/tavern.png`,
      line: 'Drop by for free coin quests, upgrade the tavern to reveal secret units, or give gifts to build bonds ♥'
    }
  };
  const npc = npcInfo[fid];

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
              <span class="shop-currency-row">🪙 ${save.coins}G &nbsp;💎 ${save.gems}</span>
            </div>
            <div class="shop-rpg-bubble">"Build the <b>${f.name}</b> to unlock its services and meet the owner!"</div>
          </div>
        </div>
      `
      : '';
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
  if (lv < MAX_FACILITY_LV) {
    const upCost = f.upgradeCosts[lv - 1];
    const canUp = save.coins >= upCost;
    upgradeBarHtml = `
      <div class="shop-rpg-upgrade-bar">
        <div style="flex:1; min-width:0;">
          <div style="font-size:11.5px; font-weight:700; color:#f2cf72;">LV.${lv}: ${f.levelPerks[lv - 1]}</div>
          <div style="font-size:11px; color:#dcd0e8;">NEXT LV.${lv + 1}: ${f.levelPerks[lv]}</div>
        </div>
        <button class="px-btn btn-gold" style="font-size:11.5px; padding:4px 6px; flex-shrink:0;" ${canUp ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${fid}')">
          LEVEL UP LV.${lv + 1} (${upCost}G)
        </button>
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
            <span class="shop-currency-row">🪙 ${save.coins}G &nbsp;💎 ${save.gems}</span>
          </div>
          <div class="shop-rpg-bubble">"${npc.line}"</div>
          ${upgradeBarHtml}
        </div>
      </div>
    `;
  } else {
    drawerHeaderBar.innerHTML = upgradeBarHtml;
  }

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
}

function renderCabinContent(container: HTMLElement): void {
  const isHero = uiFlags.cabinSubTab === 'hero';
  const isSkills = uiFlags.cabinSubTab === 'skills';
  const pSt = getPlayerStats();
  const curHp = Math.max(1, Math.min(pSt.maxHp, save.currentHp ?? pSt.maxHp));
  const needsHeal = curHp < pSt.maxHp;
  const restBanner = `
    <div class="list-card" style="padding:6px 8px; margin-bottom:6px; background:${needsHeal ? 'rgba(223,185,110,0.22)' : 'rgba(126,168,144,0.14)'};">
      <div style="flex:1; min-width:0;">
        <div style="font-size:14.5px; font-weight:700; color:var(--ink);">🛏️ Recovery bed in the cabin <span style="color:${needsHeal ? 'var(--berry-d)' : 'var(--sage-d)'};">(❤️ ${curHp}/${pSt.maxHp})</span></div>
        <div style="font-size:12.5px; color:var(--ink-muted);">${needsHeal ? 'Rest for free and restore HP to 100%!' : 'HP is 100% — ready to set out'}</div>
      </div>
      <button class="px-btn ${needsHeal ? 'btn-sage' : ''}" style="font-size:13px; padding:5px 8px; flex-shrink:0;" ${needsHeal ? '' : 'disabled'} onclick="restAtCabin()">${needsHeal ? '🛏️ REST (FREE)' : '✓ FULL'}</button>
    </div>
  `;
  const subTabsHtml = restBanner + `
    <div class="inv-filter-row" style="margin-bottom:6px;">
      <button class="inv-filter-btn ${isHero ? 'active' : ''}" onclick="setCabinSubTab('hero')">HERO & GEAR</button>
      <button class="inv-filter-btn ${uiFlags.cabinSubTab === 'deck' ? 'active' : ''}" onclick="setCabinSubTab('deck')">DECK</button>
      <button class="inv-filter-btn ${isSkills ? 'active' : ''}" onclick="setCabinSubTab('skills')">SKILLS${availableSkillPoints() > 0 ? ` (${availableSkillPoints()} SP!)` : ''}</button>
    </div>
  `;

  if (isHero) {
    const st = getPlayerStats();
    const cls = CLASSES[save.classId];
    const toPip = (v: number, max: number) => Math.max(1, Math.min(8, Math.round((v / max) * 8)));
    const slotNames: Record<EquipSlot, string> = { head: 'Head (Hat)', weapon: 'Hand (Weapon)', outfit: 'Body (Outfit)' };
    const shortSlot: Record<EquipSlot, string> = { head: 'Head', weapon: 'Hand', outfit: 'Body' };
    const filteredInv = sortedGear(save.inventory).filter(id => uiFlags.invFilter === 'all' || ITEMS[id].slot === uiFlags.invFilter);
    const invTotal = Math.max(10, Math.ceil(filteredInv.length / 5) * 5);

    const cells: string[] = [];
    for (let i = 0; i < invTotal; i++) {
      const id = filteredInv[i];
      if (id && ITEMS[id]) {
        const it = ITEMS[id];
        const isEq = save.equipped[it.slot] === id;
        const rc = itemRarity(id) === 'common' ? '' : `border-color:${RARITY_COLOR[itemRarity(id)]};`;
        cells.push(`<div class="inv-cell ${isEq ? 'equipped' : ''} ${uiFlags.selectedInvId === id ? 'selected' : ''}" style="${rc}" onpointerdown="onInvPointerDown(event,'${id}')">
          <span class="inv-cell-tag">${shortSlot[it.slot]}</span>${gearPlus(id) ? `<span class="inv-cell-plus">+${gearPlus(id)}</span>` : ''}
          <canvas id="invIco_${i}" class="px ic-16-2x" width="16" height="16"></canvas>
        </div>`);
      } else {
        cells.push(`<div class="inv-cell" style="opacity:0.38; cursor:default;"></div>`);
      }
    }

    let invInfoHtml = '<span>Drag an item into the Head/Hand/Body slot, or tap to see its stats</span>';
    if (uiFlags.selectedInvId && ITEMS[uiFlags.selectedInvId]) {
      const it = ITEMS[uiFlags.selectedInvId];
      const isEq = save.equipped[it.slot] === uiFlags.selectedInvId;
      const r = itemRarity(it.id);
      const usable = canEquipItem(it);
      invInfoHtml = `<div style="min-width:0;"><b>${gearName(it.id)}</b> <span style="font-size:11px; color:${RARITY_COLOR[r]};">${r.toUpperCase()}</span> (${shortSlot[it.slot]})<br/>${statLine(it.id, gearPlus(it.id))}${gearExtraHtml(it.id)}</div>` +
        (isEq ? `<span class="px-font" style="font-size:7px; color:var(--sage-d); flex-shrink:0;">EQUIPPED</span>`
          : usable ? `<button class="px-btn btn-sage" style="font-size:10px; padding:5px 8px; flex-shrink:0;" onclick="equipItem('${it.id}')">EQUIP</button>`
          : `<span class="px-font" style="font-size:7px; color:var(--berry-d); flex-shrink:0; text-align:center;">${(it.classes || []).map(c => (CLASSES as Record<string, { th: string }>)[c]?.th || c).join('/').toUpperCase()}<br/>ONLY</span>`);
    }

    container.innerHTML = subTabsHtml + `
      <div class="hero-top">
        <div class="hero-box">
          <canvas id="lobbyHeroCanvas" class="px sp-24-4x" width="24" height="24"></canvas>
          <div style="font-size:11px; font-weight:700; color:var(--hi); background:var(--ink); padding:1px 4px;">ARMOR BREAK</div>
          <div class="ab-row">
            <button id="abBtn0" class="ab-btn ${uiFlags.lobbyAbPreview === 0 ? 'active' : ''}" onclick="setAbPreview(0)">1</button>
            <button id="abBtn1" class="ab-btn ${uiFlags.lobbyAbPreview === 1 ? 'active' : ''}" onclick="setAbPreview(1)">2</button>
            <button id="abBtn2" class="ab-btn ${uiFlags.lobbyAbPreview === 2 ? 'active' : ''}" onclick="setAbPreview(2)">3</button>
            ${isAdultMode() && HERO_POSE_SETS[save.classId] ? `<button id="abBtn3" class="ab-btn ${uiFlags.lobbyAbPreview === 3 ? 'active' : ''}" onclick="setAbPreview(3)">★</button>` : ''}
          </div>
        </div>
        <div style="flex:1; display:flex; flex-direction:column; justify-content:space-between; min-width:0;">
          <div>
            <div style="font-size:15.5px; font-weight:700;">${save.name} — ${cls.th} (${cls.genderLabel})</div>
            <div style="font-size:13px; color:var(--ink-muted); margin-bottom:4px;">LV.${save.level} • XP ${save.xp}/${xpToNext(save.level)} • SPD ${st.spd}</div>
            ${segBar('HP', toPip(st.maxHp, 360), 'hp')}
            ${segBar('ATK', toPip(st.atk, 70), 'atk')}
            ${segBar('DEF', toPip(st.def, 36), 'def')}
            ${segBar('MAG', toPip(st.mag, 55), 'mag')}
          </div>
          <button class="px-btn" style="font-size:13px; padding:4px 6px; margin-top:4px;" onclick="openRecustomize()">CUSTOMIZE HAIR/NAME</button>
        </div>
      </div>

      <div class="px-inset" style="margin-top:6px; padding:6px 8px; font-size:13px; line-height:1.45;">
        <div style="margin-bottom:2px;"><b style="color:var(--gold-d);">⚔ NORMAL ATTACK:</b> ${describeNormalAttack(save.classId)}</div>
        <div><b style="color:var(--berry-d);">⚡ ULTIMATE (${cls.activeName}):</b> ${cls.activeDesc}</div>
        <div style="margin-top:2px;"><b style="color:var(--sage-d);">★ CLASS PASSIVE:</b> ${cls.passiveDesc}</div>
      </div>

      <div style="margin-top:6px;">
        <div style="font-size:13.5px; font-weight:700; margin-bottom:4px;">EQUIPPED GEAR — 3 SLOTS (drag items in)</div>
        <div class="equip-3-grid">
          ${(['head', 'weapon', 'outfit'] as const).map(sl => {
            const it = ITEMS[save.equipped[sl]];
            return `<div id="eqDrop_${sl}" class="eq-slot" data-slot="${sl}" onclick="selectInv('${save.equipped[sl]}')">
              <span class="eq-slot-lbl">${slotNames[sl]}</span>
              <div class="eq-slot-icon-box"><canvas id="eqIco_${sl}" class="px ic-16-2x" width="16" height="16"></canvas></div>
              <span class="eq-slot-name">${it ? gearName(it.id) : '-'}</span>
            </div>`;
          }).join('')}
        </div>
        ${activeSetsHtml()}
      </div>

      <div style="margin-top:6px;">
        <div class="inv-filter-row">
          <button class="inv-filter-btn ${uiFlags.invFilter === 'all' ? 'active' : ''}" onclick="setInvFilter('all')">ALL</button>
          <button class="inv-filter-btn ${uiFlags.invFilter === 'head' ? 'active' : ''}" onclick="setInvFilter('head')">HEAD</button>
          <button class="inv-filter-btn ${uiFlags.invFilter === 'weapon' ? 'active' : ''}" onclick="setInvFilter('weapon')">HAND</button>
          <button class="inv-filter-btn ${uiFlags.invFilter === 'outfit' ? 'active' : ''}" onclick="setInvFilter('outfit')">BODY</button>
        </div>
        <div class="inv-grid">${cells.join('')}</div>
        <div class="px-inset" style="margin-top:5px; padding:6px 8px; font-size:13.5px; display:flex; justify-content:space-between; align-items:center; gap:6px;">${invInfoHtml}</div>
      </div>
    `;

    drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: Math.min(2, uiFlags.lobbyAbPreview) });
    (['head', 'weapon', 'outfit'] as const).forEach(sl =>
      drawItemIcon16(document.getElementById('eqIco_' + sl) as HTMLCanvasElement | null, save.equipped[sl])
    );
    filteredInv.forEach((id, i) =>
      drawItemIcon16(document.getElementById('invIco_' + i) as HTMLCanvasElement | null, id)
    );
  } else if (isSkills) {
    renderSkillsPanel(container, subTabsHtml);
  } else {
    // Cabin Deck Builder (5-slot active deck from unlocked units)
    const ownedUnits = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const rosSel = pickSel('roster', ownedUnits);
    const rosEntries: GridEntry[] = ownedUnits.map(u => {
      const di = save.deck.indexOf(u.id);
      return { id: u.id, label: u.name, ...unitTile(u), badge: di !== -1 ? `T${di + 1}` : undefined, draw: el => { el.getContext('2d')!.drawImage(getUnitSprite16(u.id), 0, 0); } };
    });
    container.innerHTML = subTabsHtml + `
      <div style="font-size:13.5px; font-weight:700; margin-bottom:2px;">5-unit team (tap a slot T1–T5, then pick a unit below)</div>
      <div style="font-size:12px; color:var(--ink-muted); margin-bottom:4px;">Tile colour = block colour in battle. ⚔ ${COLOR_GROUP_LABEL[CLASSES[save.classId].atkColor]} powers your STRIKE.</div>
      <div class="active-deck-grid">
        ${save.deck.map((uid, idx) => {
          const u = getUnitById(uid);
          const lv = save.unitLevels[uid] || 1;
          const isSel = uiFlags.selectedDeckSlot === idx;
          return `<div class="deck-slot-card ${isSel ? 'selected' : ''}" onclick="selectDeckSlot(${idx})">
            <span class="px-font" style="font-size:6.5px; color:${isSel ? 'var(--berry-d)' : 'var(--ink-muted)'};">T${idx + 1}</span>
            <div class="px-surface" style="padding:2px; ${unitTileStyle(u)}">
              <canvas id="dkSlot_${idx}" class="px ic-16-2x" width="16" height="16"></canvas>
            </div>
            <span style="font-size:11.5px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${u.name}</span>
            <span class="px-font" style="font-size:6px; color:var(--sage-d);">LV.${lv}</span>
            ${unitColorTag(u)}
          </div>`;
        }).join('')}
      </div>
      <div style="font-size:13px; font-weight:700; color:var(--ink-muted); margin:6px 0 4px;">Owned units (${ownedUnits.length}/20 • recruit more at the Reindeer Tavern)</div>
      ${gridHtml('roster', rosEntries, rosSel.id)}
      <div style="display:flex; flex-direction:column; gap:5px; margin-top:6px;">
        ${[rosSel].map(u => {
          const inDeckIdx = save.deck.indexOf(u.id);
          const lv = save.unitLevels[u.id] || 1;
          const pwr = getUnitPower(u, lv);
          return `<div class="list-card" style="padding:5px 7px;">
            <div class="px-surface" style="padding:2px; ${unitTileStyle(u)}">
              <canvas id="dkRos_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:14.5px; font-weight:700;">${u.name} <span style="font-size:11px; color:var(--ink-muted);">(${u.gender})</span> ${unitColorTag(u)}</div>
              <div style="font-size:12.5px; color:var(--ink-muted);">DMG ${pwr} (LV.${lv}) • ${u.trait}</div>
            </div>
            ${inDeckIdx !== -1
              ? `<span class="px-font" style="font-size:7px; color:var(--sage-d); flex-shrink:0;">T${inDeckIdx + 1} IN</span>`
              : `<button class="px-btn btn-sage" style="font-size:12.5px; padding:5px 7px; flex-shrink:0;" onclick="assignUnitToDeck('${u.id}')">SET T${uiFlags.selectedDeckSlot + 1}</button>`}
          </div>`;
        }).join('')}
      </div>
    `;

    save.deck.forEach((uid, idx) => {
      const el = document.getElementById('dkSlot_' + idx) as HTMLCanvasElement | null;
      if (el) {
        const c = el.getContext('2d')!;
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, 16, 16);
        c.drawImage(getUnitSprite16(uid), 0, 0);
      }
    });
    drawGrid('roster', rosEntries);
    ownedUnits.forEach(u => {
      const el = document.getElementById('dkRos_' + u.id) as HTMLCanvasElement | null;
      if (el) {
        const c = el.getContext('2d')!;
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, 16, 16);
        c.drawImage(getUnitSprite16(u.id), 0, 0);
      }
    });
  }
}

const SLOT_SHORT: Record<EquipSlot, string> = { head: 'Head', weapon: 'Hand', outfit: 'Body' };

/** Owned gear, best first (rarity, then + level). */
function sortedGear(ids: string[]): string[] {
  return ids.filter(id => ITEMS[id]).sort((a, b) =>
    RARITY_ORDER[itemRarity(b)] - RARITY_ORDER[itemRarity(a)] || gearPlus(b) - gearPlus(a));
}

const statLine = (id: string, plus: number): string => {
  const it = ITEMS[id];
  const m = plusMult(plus);
  const f = (v: number) => Math.round(v * m);
  return `HP+${f(it.hp)} ATK+${f(it.atk)} DEF+${f(it.def)} MAG+${f(it.mag)} CRIT+${f(it.crit)}`;
};

export const gearName = (id: string): string => {
  const p = gearPlus(id);
  return `${p ? `+${p} ` : ''}${ITEMS[id]?.name || id}`;
};

function renderEnhance(container: HTMLElement, subTabs: string, forgeLv: number): void {
  const ids = sortedGear(save.inventory);
  const sel = pickSel('enh', ids.map(id => ({ id })));
  const entries: GridEntry[] = ids.map(id => ({
    id, label: gearName(id), rim: RARITY_COLOR[itemRarity(id)],
    badge: gearPlus(id) ? `+${gearPlus(id)}` : undefined,
    draw: el => drawItemIcon16(el, id)
  }));
  const id = sel?.id;
  let card = '';
  if (id) {
    const it = ITEMS[id];
    const cur = gearPlus(id);
    const r = itemRarity(id);
    const cap = maxPlusForForge(forgeLv);
    const cost = enhanceCost(id);
    const have = { st: save.loot?.enh_stone || 0, sf: save.loot?.star_frag || 0 };
    const rate = Math.round(enhanceRate(id) * 100);
    const pity = save.gearPity?.[id] || 0;
    const busy = smithBusy();
    let action = '';
    if (cur >= MAX_PLUS) action = `<div style="font-weight:700; color:var(--gold-d);">👑 MAX +${MAX_PLUS}!</div>`;
    else if (cur >= cap) action = `<div style="font-weight:700; color:var(--berry-d);">🔒 Upgrade the Forge to LV.${forgeLv + 1} to reach +${cur + 1}</div>`;
    else {
      const ok = save.coins >= cost.coins && have.st >= cost.stones && have.sf >= cost.stars;
      action = `
        <div style="font-size:13px;">+${cur} → <b>+${cur + 1}</b>: ${statLine(id, cur + 1)}</div>
        <div style="font-size:13px; margin-top:2px;">Success <b style="color:${rate >= 100 ? 'var(--sage-d)' : rate >= 50 ? 'var(--gold-d)' : 'var(--berry-d)'};">${rate}%</b>${pity ? ` <span style="color:var(--ink-muted);">(+${Math.round(pity * PITY_STEP * 100)}% from ${pity} fail${pity > 1 ? 's' : ''})</span>` : ''}${rate < 100 ? ' • a fail only costs the materials' : ''}</div>
        <div style="font-size:13px; margin-top:2px;">🪙 <b style="color:${save.coins >= cost.coins ? 'inherit' : 'var(--berry-d)'};">${cost.coins}</b> • 🪨 <b style="color:${have.st >= cost.stones ? 'inherit' : 'var(--berry-d)'};">${have.st}/${cost.stones}</b>${cost.stars ? ` • ⭐ <b style="color:${have.sf >= cost.stars ? 'inherit' : 'var(--berry-d)'};">${have.sf}/${cost.stars}</b>` : ''}</div>
        <button class="px-btn btn-gold" style="font-size:14px; padding:6px 10px; margin-top:5px; width:100%;" ${ok && !busy ? '' : 'disabled'} onclick="enhanceGear('${id}')">🔨 ENHANCE</button>`;
    }
    const equipped = Object.values(save.equipped).includes(id);
    card = `<div class="px-inset" style="padding:6px 8px; margin-top:6px;">
      <div style="font-size:15px; font-weight:700;">${gearName(id)} <span style="font-size:12px; color:${RARITY_COLOR[r]};">${r.toUpperCase()}</span> <span style="font-size:12px; color:var(--ink-muted);">(${SLOT_SHORT[it.slot]})</span></div>
      <div style="font-size:13px; color:var(--ink-muted);">Now: ${statLine(id, cur)}</div>
      ${action}
      ${equipped ? '' : `<button class="px-btn" style="font-size:12px; padding:4px 8px; margin-top:5px;" ${busy ? 'disabled' : ''} onclick="salvageGear('${id}')">SALVAGE → 🪨 x${salvageValue(id)}</button>`}
    </div>`;
  }
  container.innerHTML = subTabs + `
    <div class="smith-stage"><canvas id="smithCanvas" class="px" width="48" height="36"></canvas></div>
    <div style="font-size:12.5px; color:var(--ink-muted); margin:4px 0;">Forge LV.${forgeLv}: gear can reach +${maxPlusForForge(forgeLv)}. Stones drop in the Wilds or come from salvaged gear; +7 and up also need ⭐ Star Fragments.</div>
  ` + gridHtml('enh', entries, id || '') + card;
  drawGrid('enh', entries);
  mountSmith(document.getElementById('smithCanvas') as HTMLCanvasElement | null, id || '');
}

export function enhanceGear(id: string): void {
  if (smithBusy()) return;
  const forgeLv = save.facilities.forge || 0;
  const res = tryEnhance(id, forgeLv);
  if (res === 'ok' || res === 'fail') {
    persistSave();
    renderLobby(); // shows the spent materials; the button stays disabled while the smith works
    playSmith(res, gearPlus(id), () => {
      showToast(res === 'ok' ? `${gearName(id)}! The forge sings.` : `It didn't take... ${ITEMS[id].name} stays +${gearPlus(id)} (next try +${Math.round(PITY_STEP * 100)}%)`);
      renderLobby();
    });
  } else if (res === 'cap') showToast('Upgrade the Forge to go higher!');
  else if (res === 'poor') showToast('Not enough coins or materials!');
}

export function salvageGear(id: string): void {
  if (Object.values(save.equipped).includes(id)) { showToast('Take it off first!'); return; }
  const name = gearName(id);
  const n = salvageItem(id);
  if (!n) { showToast('Keep at least 3 items!'); return; }
  SFX.crunch(2);
  persistSave();
  showToast(`${name} salvaged → 🪨 Enhance Stone x${n}`);
  renderLobby();
}

function renderForgeContent(container: HTMLElement, forgeLv: number): void {
  const isGear = uiFlags.craftSubTab === 'gear';
  const shortSlot: Record<EquipSlot, string> = { head: 'Head', weapon: 'Hand', outfit: 'Body' };
  const subTabs = `
    <div class="inv-filter-row" style="margin-bottom:6px;">
      <button class="inv-filter-btn ${isGear ? 'active' : ''}" onclick="setCraftSubTab('gear')">FORGE GEAR</button>
      <button class="inv-filter-btn ${uiFlags.craftSubTab === 'enhance' ? 'active' : ''}" onclick="setCraftSubTab('enhance')">🔨 ENHANCE</button>
      <button class="inv-filter-btn ${uiFlags.craftSubTab === 'units' ? 'active' : ''}" onclick="setCraftSubTab('units')">UPGRADE UNITS</button>
    </div>
  `;

  if (uiFlags.craftSubTab === 'enhance') {
    renderEnhance(container, subTabs, forgeLv);
    return;
  }

  if (isGear) {
    const craftables = Object.values(ITEMS).filter(it => it.cost);
    const reqForgeLv = (id: string) =>
      id === 'wpn_krampaxe' ? 3 : id === 'head_antler' || id === 'outfit_yukata' ? 2 : 1;
    const gearSel = pickSel('gear', craftables);
    const gearEntries: GridEntry[] = craftables.map(it => ({
      id: it.id, label: it.name, locked: forgeLv < reqForgeLv(it.id),
      badge: save.inventory.includes(it.id) ? '✓' : undefined,
      draw: el => drawItemIcon16(el, it.id)
    }));
    container.innerHTML = subTabs + gridHtml('gear', gearEntries, gearSel.id) + `<div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">` + [gearSel].map(it => {
      const owned = save.inventory.includes(it.id);
      const reqLv = reqForgeLv(it.id);
      const lockedByLv = forgeLv < reqLv;
      const cost = it.cost!;
      const canAfford = !lockedByLv && save.coins >= cost.coins && save.gems >= cost.gems;
      if (lockedByLv) {
        return `<div class="list-card mystery-card">
          <div class="px-surface mystery-icon-frame" style="padding:3px;">
            <canvas id="crIco_${it.id}" class="px ic-16-2x mystery-silhouette" width="16" height="16"></canvas>
            <span class="mystery-q-badge">?</span>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:15px; font-weight:700; color:var(--ink-muted);">??? (Secret blueprint • ${shortSlot[it.slot]})</div>
            <div style="font-size:12.5px; color:var(--ink-muted);">Rare gear is revealed when you upgrade the furnace!</div>
            <div style="font-size:13px; font-weight:700; color:var(--berry-d);">🔒 Upgrade the Forge to LV.${reqLv} to unlock</div>
          </div>
          <button class="px-btn" style="font-size:12.5px; padding:5px 7px;" disabled>🔒 LV.${reqLv}</button>
        </div>`;
      }
      return `<div class="list-card">
        <div class="px-surface" style="padding:3px; background-color:var(--stage-slate);">
          <canvas id="crIco_${it.id}" class="px ic-16-2x" width="16" height="16"></canvas>
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:15px; font-weight:700;">${it.name} <span style="font-size:12.5px; color:var(--ink-muted);">(${shortSlot[it.slot]})</span></div>
          <div style="font-size:12.5px; color:var(--ink-muted);">HP+${it.hp} ATK+${it.atk} DEF+${it.def} SPD+${it.spd || 0}</div>
          <div style="font-size:13px; font-weight:700; color:var(--gold-d);">${cost.coins} coins • ${cost.gems} gems</div>
        </div>
        ${owned
          ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">OWNED</span>`
          : `<button class="px-btn btn-gold" style="font-size:13px; padding:6px 8px;" ${canAfford ? '' : 'disabled'} onclick="craftItem('${it.id}')">CRAFT</button>`}
      </div>`;
    }).join('') + `</div>`;
    craftables.forEach(it => drawItemIcon16(document.getElementById('crIco_' + it.id) as HTMLCanvasElement | null, it.id));
    drawGrid('gear', gearEntries);
  } else {
    const ownedUnits = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const maxLv = getForgeMaxUnitLv(forgeLv);
    const discPct = Math.round((1 - getForgeDiscountMult(forgeLv)) * 100);
    const upSel = pickSel('upunit', ownedUnits);
    const upEntries: GridEntry[] = ownedUnits.map(u => ({
      id: u.id, label: u.name, ...unitTile(u), badge: `${Math.min(MAX_UNIT_LV, save.unitLevels[u.id] || 1)}`,
      draw: el => { el.getContext('2d')!.drawImage(getUnitSprite16(u.id), 0, 0); }
    }));
    container.innerHTML = subTabs +
      `<div style="font-size:13px; color:var(--ink-muted); margin-bottom:4px;">Forge LV.${forgeLv}/${MAX_FACILITY_LV}: units can reach LV.${maxLv}/${MAX_UNIT_LV}${discPct > 0 ? ` • ${discPct}% off` : ''}${forgeLv >= 8 ? ' • Unit power +15%!' : ''}</div>` +
      gridHtml('upunit', upEntries, upSel.id) +
      `<div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">` +
      [upSel].map(u => {
        const lv = Math.min(MAX_UNIT_LV, save.unitLevels[u.id] || 1);
        const rk = getUnitRankInfo(lv);
        const nextRk = getUnitRankInfo(lv + 1);
        const pwr = getUnitPower(u, lv);
        const nextPwr = getUnitPower(u, lv + 1);
        const rawCost = getUnitUpgradeCost(u, lv);
        const cost = Math.round(rawCost * getForgeDiscountMult(forgeLv));
        const canAfford = save.coins >= cost && lv < maxLv;
        const milestoneNote = lv < MAX_UNIT_LV && nextRk.badge !== rk.badge ? ` (${nextRk.badge} skill bonus +${nextRk.effectBonusPct}%!)` : '';
        return `<div class="list-card">
          <div class="px-surface" style="padding:3px; ${unitTileStyle(u)}">
            <canvas id="upUnit_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:11.5px; font-weight:700;">${u.name} <span class="px-font" style="font-size:7px; color:var(--berry-d);">LV.${lv}/${MAX_UNIT_LV}</span> ${rk.badge ? `<span style="font-size:9.5px; color:var(--gold-d);">${rk.badge}</span>` : ''}</div>
            <div style="font-size:12.5px; color:var(--ink-muted);">DMG ${pwr}${lv < MAX_UNIT_LV ? ` → ${nextPwr}` : ' (MAX)'} • ${u.trait}${rk.effectBonusPct > 0 ? ` (+${rk.effectBonusPct}%)` : ''}</div>
            <div style="font-size:12.5px; font-weight:700; color:var(--gold-d);">${lv >= maxLv ? (maxLv >= MAX_UNIT_LV ? '👑 MAX LEVEL!' : `🔒 Upgrade the Forge to LV.${forgeLv + 1} to unlock`) : `Upgrade ${cost} coins${milestoneNote}`}</div>
          </div>
          ${lv >= maxLv
            ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">${lv >= MAX_UNIT_LV ? 'MAX' : 'CAP'}</span>`
            : `<button class="px-btn btn-gold" style="font-size:13px; padding:6px 8px;" ${canAfford ? '' : 'disabled'} onclick="upgradeUnit('${u.id}')">LV UP</button>`}
        </div>`;
      }).join('') + `</div>`;
    drawGrid('upunit', upEntries);
    ownedUnits.forEach(u => {
      const el = document.getElementById('upUnit_' + u.id) as HTMLCanvasElement | null;
      if (el) {
        const c = el.getContext('2d')!;
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, 16, 16);
        c.drawImage(getUnitSprite16(u.id), 0, 0);
      }
    });
  }
}

function renderShopContent(container: HTMLElement, shopLv: number): void {
  const bagCount = (id: string) => (save.bag || {})[id] || 0;
  const iconOf = (t: string) => (t === 'gem' || t === 'gem3' ? 'gem' : 'potion');
  const activeNames = save.activeBuffs
    .map(id => SHOP_CONSUMABLES.find(s => s.id === id)?.name)
    .filter(Boolean);
  const discMult = getShopDiscountMult(shopLv);
  const discPct = Math.round((1 - discMult) * 100);

  const lootMult = 1 + 0.05 * shopLv;
  const lootEntries = Object.entries(save.loot || {}).filter(([id, n]) => n > 0 && LOOT_BY_ID[id]);
  const lootTotal = lootEntries.filter(([id]) => !FORGE_MATS.includes(id)).reduce((a, [id, n]) => a + Math.round(LOOT_BY_ID[id].price * lootMult) * n, 0);
  const lootHtml = lootEntries.length === 0
    ? `<div class="px-inset" style="padding:6px 8px; font-size:13px; margin-bottom:6px; color:var(--ink-muted);">🎒 <b>SELL LOOT:</b> nothing to sell yet — explore the wilds to collect materials!</div>`
    : `<div class="px-inset" style="padding:6px 8px; margin-bottom:6px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <b style="font-size:14px;">🎒 SELL LOOT${shopLv > 0 ? ` <span style="color:var(--sage-d);">(+${Math.round((lootMult - 1) * 100)}% shop bonus)</span>` : ''}</b>
          <button class="px-btn btn-gold" style="font-size:13px; padding:4px 8px;" onclick="sellAllLoot()">SELL ALL +${lootTotal}G</button>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;">
          ${lootEntries.filter(([id]) => !FORGE_MATS.includes(id)).map(([id, n]) => {
            const d = LOOT_BY_ID[id];
            return `<button class="px-btn" style="font-size:12.5px; padding:3px 6px;" onclick="sellLoot('${id}')" title="Sell all ${d.name}">${d.icon} ${d.name} x${n} • ${Math.round(d.price * lootMult) * n}G</button>`;
          }).join('')}
        </div>
        <div style="font-size:12px; color:var(--ink-muted); margin-top:4px;">Monster materials have no other use yet: sell them for coins. (Crafting with them is planned.)</div>
        ${lootEntries.some(([id]) => FORGE_MATS.includes(id)) ? `<div style="margin-top:6px; border-top:2px dashed var(--ink-muted); padding-top:5px;">
          <b style="font-size:13px; color:var(--berry-d);">🔨 FORGE MATERIALS — keep for ENHANCE</b> <span style="font-size:12px; color:var(--ink-muted);">(SELL ALL skips them)</span>
          ${lootEntries.filter(([id]) => FORGE_MATS.includes(id)).map(([id, n]) => {
            const d = LOOT_BY_ID[id];
            return `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px; font-size:12.5px;">
              <span><b>${d.icon} ${d.name} x${n}</b><br/><span style="color:var(--ink-muted);">${d.use || ''}</span></span>
              <button class="px-btn" style="font-size:11.5px; padding:3px 6px; flex-shrink:0; opacity:0.8;" onclick="sellLoot('${id}')">SELL ${Math.round(d.price * lootMult) * n}G</button>
            </div>`;
          }).join('')}
        </div>` : ''}
      </div>`;

  container.innerHTML = `
    ${lootHtml}
    <div class="px-inset" style="padding:6px 8px; font-size:13px; margin-bottom:6px;">
      <b>🎒 Bought items go to your BAG</b> (top bar / 🎒 in the Wilds). Use a buff from the bag and it fires at the start of your next fight.
      <div><b>Active for the next fight:</b> ${activeNames.length ? activeNames.join(' • ') : 'none'}</div>
      ${discPct > 0 ? `<div style="color:var(--sage-d); font-weight:700; margin-top:2px;">🏷️ Shop LV.${shopLv} discount: ${discPct}% off everything${shopLv >= 8 ? ' + free +30 DEF shield!' : ''}</div>` : ''}
    </div>
    ${gridHtml('shop', SHOP_CONSUMABLES.map(i => ({ id: i.id, label: i.name, locked: shopLv < i.minShopLv, dataIcon: iconOf(i.type), badge: bagCount(i.id) ? `x${bagCount(i.id)}` : undefined })), pickSel('shop', SHOP_CONSUMABLES).id)}
    <div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">
      ${[pickSel('shop', SHOP_CONSUMABLES)].map(item => {
        const locked = shopLv < item.minShopLv;
        const owned = bagCount(item.id);
        const alreadyQueued = (item.type === 'buff' || item.type === 'heal') && owned >= BAG_STACK;
        const finalCost = Math.round(item.costCoins * discMult);
        const canBuy = !locked && !alreadyQueued && save.coins >= finalCost;
        if (locked) {
          return `<div class="list-card mystery-card">
            <div class="px-surface mystery-icon-frame" style="padding:4px;">
              <canvas class="px ic-12-2x mystery-silhouette" data-icon="${iconOf(item.type)}" width="12" height="12"></canvas>
              <span class="mystery-q-badge">?</span>
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:15px; font-weight:700; color:var(--ink-muted);">??? (Rare secret item)</div>
              <div style="font-size:12.5px; color:var(--ink-muted);">Special goods are revealed when you upgrade the shop!</div>
              <div style="font-size:13px; font-weight:700; color:var(--berry-d);">🔒 Upgrade the Shop to LV.${item.minShopLv} to unlock</div>
            </div>
            <button class="px-btn" style="font-size:12.5px; padding:5px 7px;" disabled>🔒 LV.${item.minShopLv}</button>
          </div>`;
        }
        return `<div class="list-card">
          <div class="px-surface" style="padding:4px; background-color:var(--stage-slate);">
            <canvas class="px ic-12-2x" data-icon="${iconOf(item.type)}" width="12" height="12"></canvas>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:15px; font-weight:700;">${item.name}</div>
            <div style="font-size:12.5px; color:var(--ink-muted);">${item.desc}</div>
            <div style="font-size:13px; font-weight:700; color:var(--gold-d);">${finalCost} coins${discPct > 0 ? ` (was ${item.costCoins})` : ''}${owned ? ` <span style="color:var(--sage-d);">• in bag: ${owned}</span>` : ''}</div>
          </div>
          ${alreadyQueued
            ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">BAG FULL</span>`
            : `<button class="px-btn btn-gold" style="font-size:13px; padding:6px 8px;" ${canBuy ? '' : 'disabled'} onclick="buyShopItem('${item.id}')">BUY</button>`}
        </div>`;
      }).join('')}
    </div>
  `;
}

export function setTavernSubTab(sub: 'recruit' | 'quests' | 'bond'): void {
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
  showToast(`Quest reward +${q.rewardCoins}G and +${q.rewardGems} gems!`);
  renderLobby();
}

export function closeBondModal(): void {
  SFX.click();
  document.getElementById('bondEventModal')?.classList.remove('open');
}

export function giveBondGift(unitId: string, giftId: string): void {
  const gift = BOND_GIFTS.find(g => g.id === giftId);
  const u = getUnitById(unitId);
  if (!gift || !u) return;
  if (save.coins < gift.costCoins) {
    showToast(`Not enough coins (need ${gift.costCoins}G)`);
    return;
  }
  const prevXp = save.unitBonds[unitId] || 0;
  const prevLv = getBondLevel(prevXp);
  if (prevLv >= 5) {
    showToast(`${u.name} has reached max bond (LV.5)!`);
    return;
  }
  const tavernLv = save.facilities.tavern || 1;
  const gain = Math.round(gift.bondXp * getTavernBondXpMult(tavernLv));

  save.coins -= gift.costCoins;
  save.unitBonds[unitId] = prevXp + gain;
  const newLv = getBondLevel(save.unitBonds[unitId]);
  SFX.craft();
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
    if (cv) {
      const c = cv.getContext('2d')!;
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, 16, 16);
      c.drawImage(getUnitSprite16(u.id), 0, 0);
    }
    document.getElementById('bondEventModal')?.classList.add('open');
  } else {
    showToast(`Gave ${gift.name} to ${u.name} (+${gain} Bond XP) ♥`);
  }
}

function renderTavernContent(container: HTMLElement, tavernLv: number): void {
  const tab = uiFlags.tavernSubTab;
  const claimableCount = TAVERN_QUESTS.filter(
    q => !save.claimedQuests.includes(q.id) && q.getProgress(save) >= q.target
  ).length;
  const pSt = getPlayerStats();
  const curHp = Math.max(1, Math.min(pSt.maxHp, save.currentHp ?? pSt.maxHp));
  const mealReady = curHp >= pSt.maxHp && !!save.mealBuff;
  const canBuyMeal = !mealReady && save.coins >= 25;

  const mealBanner = `
    <div class="list-card" style="padding:6px 8px; margin-bottom:6px; background:rgba(223,185,110,0.18);">
      <div style="flex:1; min-width:0;">
        <div style="font-size:14.5px; font-weight:700; color:var(--berry-d);">🍲 Tavern's warm winter stew <span style="color:var(--ink-muted); font-size:12.5px;">(❤️ ${curHp}/${pSt.maxHp})</span></div>
        <div style="font-size:12.5px; color:var(--ink-muted);">${save.mealBuff ? '✓ Full belly! +12% Max HP & ATK buff ready for the next stage' : 'Restore HP to 100% + a +12% Max HP & ATK buff for the next stage!'}</div>
      </div>
      <button class="px-btn btn-gold" style="font-size:12.5px; padding:5px 7px; flex-shrink:0;" ${canBuyMeal ? '' : 'disabled'} onclick="eatTavernMeal()">${mealReady ? '✓ FULL' : '🍲 25G'}</button>
    </div>
  `;

  const subTabs = mealBanner + `
    <div class="inv-filter-row" style="margin-bottom:6px;">
      <button class="inv-filter-btn ${tab === 'recruit' ? 'active' : ''}" onclick="setTavernSubTab('recruit')">RECRUIT</button>
      <button class="inv-filter-btn ${tab === 'quests' ? 'active' : ''}" onclick="setTavernSubTab('quests')">QUESTS${claimableCount > 0 ? ` (${claimableCount}!)` : ''}</button>
      <button class="inv-filter-btn ${tab === 'bond' ? 'active' : ''}" onclick="setTavernSubTab('bond')">BOND ♥</button>
    </div>
  `;

  if (tab === 'quests') {
    container.innerHTML =
      subTabs +
      `<div style="display:flex; flex-direction:column; gap:6px;">
        ${TAVERN_QUESTS.map(q => {
          const prog = Math.min(q.target, q.getProgress(save));
          const claimed = save.claimedQuests.includes(q.id);
          const ready = !claimed && prog >= q.target;
          const pct = Math.round((prog / q.target) * 100);
          return `<div class="list-card" style="padding:6px 8px;">
            <div style="flex:1; min-width:0;">
              <div style="font-size:15px; font-weight:700; color:${claimed ? 'var(--ink-muted)' : 'var(--ink)'};">${q.title}</div>
              <div style="font-size:13px; color:var(--ink-muted);">${q.desc} (${prog}/${q.target})</div>
              <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${pct}%; background-color:${claimed ? 'var(--sage)' : 'var(--gold)'};"></div></div>
              <div style="font-size:12.5px; font-weight:700; color:var(--sage-d); margin-top:2px;">Reward: +${q.rewardCoins}G • +${q.rewardGems} gems</div>
            </div>
            ${
              claimed
                ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">DONE</span>`
                : `<button class="px-btn ${ready ? 'btn-gold' : ''}" style="font-size:13px; padding:5px 8px; flex-shrink:0;" ${ready ? '' : 'disabled'} onclick="claimTavernQuest('${q.id}')">${ready ? 'CLAIM!' : `${prog}/${q.target}`}</button>`
            }
          </div>`;
        }).join('')}
      </div>`;
    return;
  }

  if (tab === 'bond') {
    const owned = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const bonusTxt = tavernLv >= 3 ? 'Tavern LV.3: Bond XP +40%!' : tavernLv === 2 ? 'Tavern LV.2: Bond XP +20%!' : 'Gifts add hearts (+6% power per level!)';
    container.innerHTML =
      subTabs +
      `<div class="px-inset" style="padding:5px 8px; font-size:13px; font-weight:700; color:var(--berry-d); margin-bottom:6px;">♥ ${bonusTxt}</div>` +
      `<div style="display:flex; flex-direction:column; gap:6px;">
        ${owned.map(u => {
          const xp = save.unitBonds[u.id] || 0;
          const blv = getBondLevel(xp);
          const nextReq = blv < 5 ? BOND_THRESHOLDS[blv] : BOND_THRESHOLDS[4];
          const prevReq = BOND_THRESHOLDS[blv - 1];
          const pct = blv >= 5 ? 100 : Math.min(100, Math.round(((xp - prevReq) / Math.max(1, nextReq - prevReq)) * 100));
          const hearts = '♥'.repeat(blv) + '♡'.repeat(5 - blv);
          const powerBonusPct = (blv - 1) * 6;
          return `<div class="list-card" style="flex-direction:column; align-items:stretch; gap:5px; padding:6px 8px;">
            <div style="display:flex; align-items:center; gap:7px;">
              <div class="px-surface" style="padding:2px; ${unitTileStyle(u)}">
                <canvas id="bondU_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span style="font-size:14.5px; font-weight:700;">${u.name} <span style="font-size:11px; color:var(--ink-muted);">(${u.gender})</span></span>
                  <span style="font-size:13px; color:var(--berry-d); font-weight:700;">${hearts}</span>
                </div>
                <div style="font-size:12.5px; color:var(--sage-d); font-weight:700;">Bond LV.${blv}${powerBonusPct > 0 ? ` • permanent power +${powerBonusPct}%` : ''}</div>
                <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${pct}%;"></div></div>
              </div>
            </div>
            ${
              blv >= 5
                ? `<div style="font-size:12.5px; color:var(--berry-d); font-weight:700; text-align:center;">★ Bond maxed at LV.5! (+24% permanent combat power)</div>`
                : `<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:4px;">
                    ${BOND_GIFTS.map(g => {
                      const can = save.coins >= g.costCoins;
                      return `<button class="px-btn" style="font-size:11.5px; padding:4px 3px;" ${can ? '' : 'disabled'} onclick="giveBondGift('${u.id}','${g.id}')">${g.name.slice(0, 8)}.. (${g.costCoins}G)</button>`;
                    }).join('')}
                  </div>`
            }
          </div>`;
        }).join('')}
      </div>`;

    owned.forEach(u => {
      const el = document.getElementById('bondU_' + u.id) as HTMLCanvasElement | null;
      if (el) {
        const c = el.getContext('2d')!;
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, 16, 16);
        c.drawImage(getUnitSprite16(u.id), 0, 0);
      }
    });
    return;
  }

  // Default Tab: Recruit locked units (mystery silhouettes until Tavern reaches required LV!)
  const discPct = Math.round((1 - getTavernRecruitDiscountMult(tavernLv)) * 100);
  const discountTxt = discPct > 0 ? `Recruit cost -${discPct}%!` : 'Recruit new units for your team';
  const unowned = UNITS.filter(u => !save.unlockedUnits.includes(u.id)).sort(
    (a, b) => getUnitRequiredTavernLv(a) - getUnitRequiredTavernLv(b) || a.unlockCost - b.unlockCost
  );

  container.innerHTML =
    subTabs +
    `
    <div class="px-inset" style="padding:6px 8px; font-size:13px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
      <span><b>Reindeer Tavern LV.${tavernLv}:</b> ${discountTxt}</span>
      <span style="color:var(--lav-d); font-weight:700;">(${save.unlockedUnits.length}/20 units)</span>
    </div>
    <div style="display:flex; flex-direction:column; gap:5px;">
      ${unowned.length === 0
        ? `<div class="px-inset" style="padding:12px; text-align:center; font-size:14.5px; font-weight:700; color:var(--sage-d);">★ All 20 unit types recruited!</div>`
        : unowned.map(u => {
            const reqLv = getUnitRequiredTavernLv(u);
            const locked = tavernLv < reqLv;
            const cost = getRecruitCost(u.unlockCost);
            const canBuy = !locked && save.coins >= cost;
            const rarityCol = u.rarity === 'epic' ? 'var(--lav-d)' : u.rarity === 'rare' ? 'var(--frost-d)' : 'var(--ink-muted)';
            if (locked) {
              return `<div class="list-card mystery-card" style="padding:5px 7px;">
                <div class="px-surface mystery-icon-frame" style="padding:2px;">
                  <canvas id="tavU_${u.id}" class="px ic-16-2x mystery-silhouette" width="16" height="16"></canvas>
                  <span class="mystery-q-badge">?</span>
                </div>
                <div style="flex:1; min-width:0;">
                  <div style="font-size:11px; font-weight:700; color:var(--ink-muted);">??? (Mystery unit) <span class="px-font" style="font-size:6px; color:${rarityCol};">${u.rarity.toUpperCase()}</span></div>
                  <div style="font-size:12.5px; color:var(--berry-d); font-weight:700;">🔒 Upgrade the Tavern to LV.${reqLv} to reveal!</div>
                </div>
                <button class="px-btn" style="font-size:11.5px; padding:5px 7px; flex-shrink:0;" disabled>🔒 LV.${reqLv}</button>
              </div>`;
            }
            return `<div class="list-card" style="padding:5px 7px;">
              <div class="px-surface" style="padding:2px; ${unitTileStyle(u)}">
                <canvas id="tavU_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
              </div>
              <div style="flex:1; min-width:0;">
                <div style="font-size:11px; font-weight:700;">${u.name} <span style="font-size:8.5px; color:var(--ink-muted);">(${u.gender})</span> <span class="px-font" style="font-size:6px; color:${rarityCol};">${u.rarity.toUpperCase()}</span></div>
                <div style="font-size:12.5px; color:var(--ink-muted);">DMG ${u.baseDmg} • ${u.trait}</div>
              </div>
              <button class="px-btn btn-gold" style="font-size:12.5px; padding:5px 8px; flex-shrink:0;" ${canBuy ? '' : 'disabled'} onclick="unlockUnit('${u.id}')">${cost}G</button>
            </div>`;
          }).join('')}
    </div>
  `;

  unowned.forEach(u => {
    const el = document.getElementById('tavU_' + u.id) as HTMLCanvasElement | null;
    if (el) {
      const c = el.getContext('2d')!;
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, 16, 16);
      c.drawImage(getUnitSprite16(u.id), 0, 0);
    }
  });
}

function renderGateContent(container: HTMLElement, gateLv: number): void {
  const bonusPct = gateLv >= 3 ? 30 : gateLv === 2 ? 15 : 0;
  const names = ['COOKIE MEADOW', 'FROST FIELD', 'TOY WORKSHOP WOODS', 'CRYSTAL HOLLOW', 'ASHEN PEAK'];
  const cards = [1, 2, 3, 4, 5].map(z => {
    const boss = zoneBossStage(z);
    const open = isZoneUnlocked(z);
    const cleared = isZoneCleared(z);
    const resume = hasExpedition() && expeditionZone() === z;
    return `<div class="list-card" style="${open ? '' : 'opacity:0.55;'}">
      <div class="px-surface" style="padding:2px; background-color:var(--stage-slate);">
        <canvas id="dgBoss_${boss.id}" class="px sp-24-2x" width="24" height="24"></canvas>
      </div>
      <div style="flex:1; min-width:0;">
        <div class="px-font" style="font-size:7.5px; color:${cleared ? 'var(--sage-d)' : 'var(--berry-d)'};">ZONE ${z}${cleared ? ' • CLEARED ✔' : ''}</div>
        <div style="font-size:15.5px; font-weight:700;">${names[z - 1]}</div>
        <div style="font-size:13px; color:var(--ink-muted);">${open ? `Boss: 👑 ${boss.boss} (HP ${boss.hp})` : `🔒 Beat the Zone ${z - 1} boss to open`}</div>
      </div>
      <div style="display:flex; flex-direction:column; gap:4px;">
        ${open ? `<button class="px-btn ${resume ? 'btn-gold' : 'btn-sage'}" style="font-size:13px; padding:5px 8px;" onclick="closeFacilityDrawer(); startExploration(${resume ? 'false' : 'true'}, ${z})">${resume ? 'CONTINUE' : 'EXPLORE'}</button>
        ${resume ? `<button class="px-btn" style="font-size:12px; padding:3px 6px;" onclick="closeFacilityDrawer(); startExploration(true, ${z})">NEW MAP</button>` : ''}` : '<button class="px-btn" disabled>🔒</button>'}
      </div>
    </div>`;
  }).join('');
  container.innerHTML = `
    <div style="font-size:14px; font-weight:700; color:var(--ink-muted); margin-bottom:6px;">
      🗺️ WORLD MAP — each zone has its own monsters and a guardian boss hiding in a far-away room. Find it to open the next zone!${bonusPct > 0 ? ` (reward bonus +${bonusPct}%)` : ''}
    </div>
    <div style="display:flex; flex-direction:column; gap:6px;">${cards}</div>
  `;
  [1, 2, 3, 4, 5].forEach(z => {
    const boss = zoneBossStage(z);
    drawBoss24(document.getElementById('dgBoss_' + boss.id) as HTMLCanvasElement | null, boss, 0, false);
  });
}

export function setInvFilter(f: 'all' | EquipSlot): void {
  SFX.click();
  uiFlags.invFilter = f;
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
    showToast(`Only ${(it.classes || []).map(c => (CLASSES as Record<string, { th: string }>)[c]?.th || c).join(' / ')} can use this. Sell it or keep it for the market!`);
    return;
  }
  uiFlags.selectedInvId = id;
  save.equipped[it.slot] = id;
  SFX.craft();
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

export function initLobbyDragAndDrop(): void {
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
    document.getElementById('dragGhost')?.classList.remove('active');
    document.querySelectorAll('.eq-slot').forEach(el => el.classList.remove('drop-ready', 'drop-hover'));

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
      if (uiFlags.selectedInvId === st.id) equipItem(st.id);
      else selectInv(st.id);
    }
  });
}

export function craftItem(id: string): void {
  const it = ITEMS[id];
  if (!it || !it.cost || save.inventory.includes(id) || save.coins < it.cost.coins || save.gems < it.cost.gems) return;
  save.coins -= it.cost.coins;
  save.gems -= it.cost.gems;
  save.inventory.push(id);
  save.equipped[it.slot] = id;
  uiFlags.selectedInvId = id;
  SFX.craft();
  persistSave();
  renderLobby();
  showToast(`Crafted and equipped ${it.name}!`);
}

/** Block colour chip, colour bonus and set bonuses for the item card (PATCH 109). */
function gearExtraHtml(id: string): string {
  const it = ITEMS[id];
  if (!it) return '';
  const c = colorOfItem(it);
  const chip = `<span style="display:inline-block; padding:0 4px; margin-right:4px; color:#fff; background:${GEAR_COLOR_HEX[c]}; font-size:11px;">${GEAR_COLOR_NAME[c]}</span>`;
  const bonus = colorBonusText(it);
  let html = `<div style="font-size:12px; line-height:1.35; margin-top:2px;">${chip}${bonus ? bonus : '<span style="color:var(--ink-muted);">Rare+ gear gets a colour bonus</span>'}</div>`;
  const set = it.set ? GEAR_SETS[it.set] : null;
  if (set) {
    const n = setCounts()[set.id] || 0;
    const on = (k: number) => (n >= k ? 'color:var(--sage-d); font-weight:700;' : 'color:var(--ink-muted);');
    html += `<div style="font-size:12px; line-height:1.35; margin-top:2px;"><b style="color:${GEAR_COLOR_HEX[set.color]};">${set.cursed ? '☠ ' : ''}${set.name.toUpperCase()} ${n}/3</b>
      <div style="${on(2)}">2: ${set.p2.text}</div>
      <div style="${on(3)}">3: ★ ${set.p3.name}: break ${SET_MIN_CLEAR}+ ${GEAR_COLOR_NAME[set.color]} blocks at once → ${set.p3.text} (${SET_COOLDOWN}s)</div></div>`;
  }
  return html;
}

function activeSetsHtml(): string {
  const counts = setCounts();
  const rows = Object.entries(counts).filter(([, n]) => n >= 2).map(([sid, n]) => {
    const s = GEAR_SETS[sid];
    return `<div><b style="color:${GEAR_COLOR_HEX[s.color]};">${s.name} ${n}/3</b> — ${n >= 3 ? `★ ${s.p3.name} ready` : s.p2.text}</div>`;
  });
  return rows.length ? `<div class="px-inset" style="margin-top:4px; padding:4px 8px; font-size:12.5px; line-height:1.4;">${rows.join('')}</div>` : '';
}

export { walkToFacility };
