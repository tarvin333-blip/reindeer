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
import { ITEMS, STAGES, type EquipSlot } from '../data/itemsAndStages';
import { CLASSES } from '../data/racesAndClasses';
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
  UNITS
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
import { openWorldMap } from '../world/worldMapScene';
import { segBar } from './charCreateScreen';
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
  if (step === 0) return '🔒 ภารกิจบังคับ (1/3): เข้า "กระท่อม" → จัดทีม Deck 5 ช่องก่อนนะ!';
  if (step === 1) return '🔒 ภารกิจบังคับ (2/3): เข้า "บาร์" → รับสมัครยูนิตใหม่ 1 ตัวก่อนนะ!';
  return '🔒 ภารกิจบังคับ (3/3): เข้า "ตีอาวุธ" → อัปเกรดยูนิต 1 ครั้งก่อนออกเดินทางนะ!';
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
      showToast(`✅ จัดเด็คสำเร็จ! ผู้เฒ่ามอบทุนฝึกหัด +${grant}G — ไป "บาร์" รับสมัครยูนิตใหม่กันเลย! (2/3)`);
    } else {
      showToast('✅ จัดเด็คสำเร็จ! ขั้นต่อไป (2/3): ไป "บาร์" รับสมัครยูนิตใหม่ 1 ตัว!');
    }
  } else if (fromStep === 1) {
    // Step 2 requires Forge (120G if locked) + 1 unit upgrade (~60G) -> ensure zero soft-lock!
    const need = (save.facilities.forge === 0 ? 120 : 0) + 90;
    if (save.coins < need) {
      const grant = need - save.coins + 20;
      save.coins += grant;
      showToast(`✅ รับสมัครยูนิตสำเร็จ! ผู้เฒ่ามอบทุนตีเหล็ก +${grant}G — ไป "ตีอาวุธ" อัปเกรดยูนิตเลย! (3/3)`);
    } else {
      showToast('✅ รับสมัครยูนิตสำเร็จ! ขั้นสุดท้าย (3/3): ไป "ตีอาวุธ" อัปเกรดยูนิต 1 ครั้ง!');
    }
  } else if (fromStep === 2) {
    SFX.win();
    showToast('🎉 ผ่านการฝึกบังคับครบ 3 ขั้นแล้ว! ปลดล็อกหมู่บ้านและแผนที่โลกทั้งหมดเรียบร้อย!');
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
    setTutorialSpotlight(`qw_${reqFac}`, { label: '👆 แตะปุ่มนี้!' });
    return;
  }

  if (uiFlags.activeDrawer !== reqFac) {
    const closeBtn = document.querySelector('#campDrawer button[onclick*="closeFacilityDrawer"]') as HTMLElement | null;
    setTutorialSpotlight(closeBtn, { label: '👆 ปิดหน้าต่างนี้ก่อน!' });
    return;
  }

  if (step === 0) {
    if (uiFlags.cabinSubTab !== 'deck') {
      const tabBtn = document.querySelector('#campDrawerBody button[onclick*="setCabinSubTab(\'deck\')"]') as HTMLElement | null;
      setTutorialSpotlight(tabBtn, { label: '👆 แตะแท็บจัดเด็ค!' });
    } else {
      const slotEl = document.querySelector('#campDrawerBody .deck-slot-card') as HTMLElement | null;
      setTutorialSpotlight(slotEl, { label: '👆 แตะเลือกช่อง T1!' });
    }
  } else if (step === 1) {
    if ((save.facilities.tavern || 0) === 0) {
      const unlockBtn = document.querySelector('#campDrawer button[onclick*="unlockOrUpgradeFacility(\'tavern\')"]') as HTMLElement | null;
      setTutorialSpotlight(unlockBtn, { label: '👆 กดสร้างบาร์!' });
    } else if (uiFlags.tavernSubTab !== 'recruit') {
      const tabBtn = document.querySelector('#campDrawerBody button[onclick*="setTavernSubTab(\'recruit\')"]') as HTMLElement | null;
      setTutorialSpotlight(tabBtn, { label: '👆 แตะแท็บรับสมัคร!' });
    } else {
      const buyBtn = document.querySelector('#campDrawerBody button[onclick*="unlockUnit("]:not([disabled])') as HTMLElement | null;
      setTutorialSpotlight(buyBtn, { label: '👆 กดรับสมัครยูนิต!' });
    }
  } else if (step === 2) {
    if ((save.facilities.forge || 0) === 0) {
      const unlockBtn = document.querySelector('#campDrawer button[onclick*="unlockOrUpgradeFacility(\'forge\')"]') as HTMLElement | null;
      setTutorialSpotlight(unlockBtn, { label: '👆 กดสร้างโรงตีเหล็ก!' });
    } else if (uiFlags.craftSubTab !== 'units') {
      const tabBtn = document.querySelector('#campDrawerBody button[onclick*="setCraftSubTab(\'units\')"]') as HTMLElement | null;
      setTutorialSpotlight(tabBtn, { label: '👆 แตะแท็บอัปเกรดยูนิต!' });
    } else {
      const upBtn = document.querySelector('#campDrawerBody button[onclick*="upgradeUnit("]:not([disabled])') as HTMLElement | null;
      setTutorialSpotlight(upBtn, { label: '👆 กดอัป LV เลย!' });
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
          tag: 'ภารกิจบังคับ 1/3 • จัดเด็ค',
          text: uiFlags.activeDrawer === 'cabin'
            ? uiFlags.cabinSubTab === 'deck'
              ? 'แตะเลือกช่อง <b>T1–T5</b> หรือจัดวางยูนิตลงทีมเพื่อผ่านขั้นนี้!'
              : 'แตะแท็บ <b>"จัดทีม Deck 5 ช่อง"</b> ด้านล่างได้เลย!'
            : 'แตะปุ่ม <b>"กระท่อม"</b> ด้านล่าง เพื่อเข้าไปจัดเด็คยูนิต 5 ช่อง (ยังออกแมพไม่ได้จนกว่าจะทำครบ!)'
        }
      : step === 1
        ? {
            tag: 'ภารกิจบังคับ 2/3 • ซื้อยูนิตใหม่',
            text: uiFlags.activeDrawer === 'tavern'
              ? (save.facilities.tavern || 0) === 0
                ? 'กดปุ่ม <b>"สร้างบาร์เรนเดียร์"</b> แล้วรับสมัครยูนิตใหม่ 1 ตัว!'
                : 'เลือก <b>รับสมัครยูนิตใหม่</b> 1 ตัวด้านล่างเพื่อเข้าทีม!'
              : 'แตะปุ่ม <b>"บาร์"</b> ด้านล่าง เพื่อปลดล็อกบาร์และรับสมัครยูนิตใหม่ 1 ตัว!'
          }
        : {
            tag: 'ภารกิจบังคับ 3/3 • พัฒนายูนิต',
            text: uiFlags.activeDrawer === 'forge'
              ? (save.facilities.forge || 0) === 0
                ? 'กดปุ่ม <b>"สร้างโรงตีเหล็ก"</b> เพื่อเปิดระบบพัฒนายูนิต!'
                : uiFlags.craftSubTab === 'units'
                  ? 'กดปุ่ม <b>"อัป LV"</b> พัฒนายูนิตตัวไหนก็ได้ 1 ครั้งเพื่อจบการฝึก!'
                  : 'แตะแท็บ <b>"อัปเกรดยูนิต (ใช้เงิน)"</b> ด้านล่างได้เลย!'
              : 'แตะปุ่ม <b>"ตีอาวุธ"</b> ด้านล่าง เพื่อเข้าไปอัปเกรดยูนิตให้แกร่งขึ้น!'
          };

  banner.innerHTML = `
    <img class="camp-quest-elder" src="${import.meta.env.BASE_URL}assets/npcs/cabin.png" alt="ผู้เฒ่าเรนเดียร์" />
    <div style="flex:1; min-width:0;">
      <div style="font-size:9.5px; font-weight:700; color:var(--gold);">${info.tag}</div>
      <div style="font-size:10.5px; line-height:1.35;">${info.text}</div>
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
  if (id === 'gate') {
    uiFlags.activeDrawer = null;
    openWorldMap();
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

export function setCabinSubTab(sub: 'hero' | 'deck'): void {
  SFX.click();
  uiFlags.cabinSubTab = sub;
  renderLobby();
}

export function setCraftSubTab(sub: 'gear' | 'units'): void {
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
    showToast(`เหรียญไม่พอ (ต้องการ ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.facilities[id] = curLv + 1;
  SFX.craft();
  persistSave();
  showToast(curLv === 0 ? `ปลดล็อก ${f.name} สำเร็จ!` : `อัปเกรด ${f.name} เป็น LV.${curLv + 1}/${MAX_FACILITY_LV}!`);
  renderLobby();
}

export function buyShopItem(itemId: string): void {
  const item = SHOP_CONSUMABLES.find(s => s.id === itemId);
  if (!item) return;
  const shopLv = save.facilities.shop || 0;
  if (shopLv < item.minShopLv) {
    showToast(`ต้องอัปเกรดร้านค้าเป็น LV.${item.minShopLv} ก่อน!`);
    return;
  }
  if (item.type === 'buff' && save.activeBuffs.includes(item.id)) {
    showToast('ซื้อบัฟนี้เตรียมไว้แล้ว!');
    return;
  }
  const finalCost = Math.round(item.costCoins * getShopDiscountMult(shopLv));
  if (save.coins < finalCost) {
    showToast(`เหรียญไม่พอ (ต้องการ ${finalCost}G)`);
    return;
  }
  save.coins -= finalCost;
  if (item.type === 'gem') {
    save.gems += 1;
    showToast('แลกผลึกเพชรหิมะ +1 เพชร!');
  } else if (item.type === 'gem3') {
    save.gems += 3;
    showToast('เปิดหีบเพชรหิมะ +3 เพชร!');
  } else {
    save.activeBuffs.push(item.id);
    showToast(`ซื้อ ${item.name} เตรียมใช้ในด่านถัดไปแล้ว!`);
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
  showToast(`ใส่ ${u.name} ลงช่อง T${targetSlot + 1} แล้ว!`);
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
    showToast(`🔒 ต้องอัปเกรดบาร์เรนเดียร์เป็น LV.${reqLv} ก่อน!`);
    return;
  }
  const cost = getRecruitCost(u.unlockCost);
  if (save.coins < cost) {
    showToast(`เหรียญไม่พอ (ต้องการ ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.unlockedUnits.push(unitId);
  save.unitLevels[unitId] = 1;
  SFX.craft();
  persistSave();
  showToast(`✨ เผยโฉมและรับสมัคร ${u.name} เข้าทีมแล้ว!`);
  if (getCampQuestStep() === 1) {
    advanceCampQuest(1);
  }
  renderLobby();
}

export function restAtCabin(): void {
  const st = getPlayerStats();
  const curHp = Math.max(1, Math.min(st.maxHp, save.currentHp ?? st.maxHp));
  if (curHp >= st.maxHp) {
    showToast('❤️ พลังชีวิตเต็ม 100% อยู่แล้ว พร้อมออกผจญภัย!');
    return;
  }
  save.currentHp = st.maxHp;
  SFX.craft();
  persistSave();
  showToast(`🛏️ นอนพักผ่อนในกระท่อมอย่างสบายใจ! ฟื้นฟู HP เต็ม ${st.maxHp}/${st.maxHp} แล้ว`);
  renderLobby();
}

export function eatTavernMeal(): void {
  const cost = 25;
  const st = getPlayerStats();
  const curHp = Math.max(1, Math.min(st.maxHp, save.currentHp ?? st.maxHp));
  if (curHp >= st.maxHp && save.mealBuff) {
    showToast('🍲 ทานสตูว์อุ่นอิ่มแล้ว! พลังชีวิตเต็ม + บัฟพร้อมใช้ในด่านหน้า');
    return;
  }
  if (save.coins < cost) {
    showToast(`เหรียญไม่พอ (ต้องการ ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.currentHp = st.maxHp;
  save.mealBuff = true;
  SFX.win();
  persistSave();
  showToast(`🍲 ทานสตูว์เหมันต์สุดอร่อย! เติม HP เต็ม + บัฟ +12% Max HP & ATK ด่านหน้า!`);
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
        ? `${u.name} ถึงระดับสูงสุด LV.${MAX_UNIT_LV} แล้ว!`
        : `อัปเกรดร้านตีอาวุธเป็น LV.${forgeLv + 1} เพื่อปลดล็อก LV.${maxLv + 1}!`
    );
    return;
  }
  const rawCost = getUnitUpgradeCost(u, curLv);
  const cost = Math.round(rawCost * getForgeDiscountMult(forgeLv));
  if (save.coins < cost) {
    showToast(`เหรียญไม่พอ (ต้องการ ${cost}G)`);
    return;
  }
  save.coins -= cost;
  save.unitLevels[unitId] = curLv + 1;
  SFX.craft();
  persistSave();
  const rk = getUnitRankInfo(curLv + 1);
  showToast(`อัปเกรด ${u.name} → LV.${curLv + 1} ${rk.badge}!`);
  if (getCampQuestStep() === 2) {
    advanceCampQuest(2);
  }
  renderLobby();
}

export function setAbPreview(st: number): void {
  SFX.click();
  uiFlags.lobbyAbPreview = st;
  [0, 1, 2].forEach(i => document.getElementById('abBtn' + i)?.classList.toggle('active', i === st));
  drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: uiFlags.lobbyAbPreview });
}

export function renderCampPrompt(nearId: FacilityId | null = campState.nearFacility): void {
  const bar = document.getElementById('campPromptBar');
  if (!bar) return;
  if (!nearId) {
    bar.innerHTML = `<span style="font-size:10.5px; color:var(--ink-muted); font-weight:700;">แตะพื้นหิมะเพื่อเดิน • แตะอาคารหรือแถบด้านล่างเพื่อเข้า</span>`;
    return;
  }
  const f = FACILITIES[nearId];
  const lv = save.facilities[nearId] || 0;
  if (lv === 0) {
    const canAfford = save.coins >= f.unlockCost;
    bar.innerHTML = `<span style="font-size:11px; font-weight:700;">🔒 ${f.name}</span>
      <button class="px-btn btn-gold" style="font-size:10px; padding:4px 8px;" ${canAfford ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${f.id}')">ปลดล็อก ${f.unlockCost}G</button>`;
  } else if (nearId === 'gate') {
    const canUp = lv < MAX_FACILITY_LV && save.coins >= f.upgradeCosts[lv - 1];
    const upBtn = lv < MAX_FACILITY_LV
      ? `<button class="px-btn btn-gold" style="font-size:9.5px; padding:4px 7px;" ${canUp ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('gate')">อัป LV.${lv + 1} (${f.upgradeCosts[lv - 1]}G)</button>`
      : '';
    bar.innerHTML = `<span style="font-size:11px; font-weight:700;">${f.name} <span class="px-font" style="font-size:7px; color:var(--sage-d);">LV.${lv}/${MAX_FACILITY_LV}</span></span>
      <div style="display:flex; gap:4px;">${upBtn}<button class="px-btn btn-sage" style="font-size:10px; padding:4px 9px;" onclick="openWorldMap()">🗺️ แผนที่โลก</button></div>`;
  } else {
    bar.innerHTML = `<span style="font-size:11px; font-weight:700;">${f.name} <span class="px-font" style="font-size:7px; color:var(--sage-d);">LV.${lv}/${MAX_FACILITY_LV}</span></span>
      <button class="px-btn btn-sage" style="font-size:10px; padding:4px 10px;" onclick="openFacilityDrawer('${f.id}')">เข้า ${f.name}</button>`;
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
          <span style="font-size:13px; font-weight:700; color:var(--ink);">${p.name}</span>
          ${isFriend ? '<span class="pvp-tag-me">♥ เพื่อน</span>' : ''}
          ${p.isBot ? '<span class="pvp-tag-bot">RIVAL AI</span>' : '<span class="pvp-tag-real">PLAYER</span>'}
        </div>
        <div style="font-size:10.5px; color:var(--berry-d); font-weight:700;">LV.${p.level} ${cls.en} — ${cls.th}</div>
        <div style="font-size:10px; color:var(--gold-d); font-weight:700;">🏆 ELO ${p.rating} • พลัง ${p.powerScore}</div>
      </div>
    </div>
    <div class="px-inset" style="padding:7px 9px; font-size:10.5px; text-align:left; line-height:1.5;">
      <div><b>สเตตัส:</b> HP ${p.stats.maxHp} • ATK ${p.stats.atk} • DEF ${p.stats.def} • MAG ${p.stats.mag} • SPD ${p.stats.spd}</div>
      <div style="margin-top:3px;"><b>สถิติ PvP:</b> ชนะ ${p.wins} / แพ้ ${p.losses} • ดาวสะสม ★${p.starsTotal}</div>
      <div style="margin-top:3px; color:var(--ink-muted);"><b>🎴 เด็คยูนิต:</b> ${deckList}</div>
    </div>
    <div style="display:flex; gap:6px;">
      <button class="px-btn ${isFriend ? 'btn-sage' : 'btn-gold'}" style="flex:1; font-size:11px; padding:7px 6px;" onclick="toggleVisitorFriend('${p.id}')">
        ${isFriend ? '💚 เป็นเพื่อนแล้ว (เลิก)' : '🤝 เพิ่มเพื่อน'}
      </button>
      <button class="px-btn btn-berry" style="flex:1; font-size:11px; padding:7px 6px;" onclick="challengeVisitorPvp('${p.id}')">
        ⚔️ ท้าดวล PvP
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
    showToast(`ลบ ${p.name} ออกจากรายชื่อเพื่อนแล้ว`);
  } else {
    save.friends.push(profileId);
    SFX.win();
    showToast(`🤝 เพิ่ม ${p.name} เป็นเพื่อนในหมู่บ้านแล้ว!`);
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
        showToast(`🎉 สำเร็จอีเวนต์ "${ev.title}": ${ev.rewardLabel}!`);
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
      pointer: '💬 พูดคุยในหมู่บ้านเรนเดียร์',
      title: `ทักทาย ${save.name}!`,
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
      name: 'ผู้เฒ่าเรนเดียร์',
      role: 'ผู้นำเผ่ากวาง',
      img: `${import.meta.env.BASE_URL}assets/npcs/cabin.png`,
      line: 'จัดยูนิตสีเดียวกันลงทีม 5 ตัว จะช่วยให้ลูกแก้ว (!) ระเบิดคอมโบได้แรงขึ้นมหาศาลเลยนะ!'
    },
    forge: {
      name: 'ช่างตีเหล็กเหมันต์',
      role: 'ช่างตีอาวุธประจำหมู่บ้าน',
      img: `${import.meta.env.BASE_URL}assets/npcs/forge.png`,
      line: lv >= 2 ? 'เตาหลอมอัปเกรดแล้ว! มาตีอาวุธระดับแรร์หรืออัปเลเวลยูนิตให้แกร่งสุดๆ เลย!' : 'ยินดีต้อนรับสู่โรงตีเหล็ก! อัปเกรดร้านเพื่อปลดล็อกแบบแปลนลับระดับสูงนะ!'
    },
    shop: {
      name: 'แม่ค้าร้านไอเทมเรนเดียร์',
      role: 'เจ้าของร้านโกโก้ & โพชั่น',
      img: `${import.meta.env.BASE_URL}assets/npcs/shop.png`,
      line: lv >= 2 ? 'มีของแรร์เข้าใหม่เพียบเลย! ซื้อโกโก้อุ่นหรือน้ำยาเร่ง ATB พกไว้สู้บอสสิ~' : 'โกโก้อุ่นๆ ไหมคะ? อัปเกรดร้านค้าเพื่อปลดล็อกไอเทมลับและส่วนลดทั้งร้านนะ!'
    },
    tavern: {
      name: 'บาร์เทนเดอร์เรนเดียร์',
      role: 'เจ้าของบาร์เรนเดียร์',
      img: `${import.meta.env.BASE_URL}assets/npcs/tavern.png`,
      line: 'แวะรับเควสหาเงินฟรี อัปเกรดบาร์เพื่อเผยโฉมยูนิตลับ หรือมอบของขวัญสานสัมพันธ์ได้เลยจ้า ♥'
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
              <span class="shop-rpg-nameplate">🔒 ??? (เจ้าของร้าน)</span>
              <span class="shop-currency-row">🪙 ${save.coins}G &nbsp;💎 ${save.gems}</span>
            </div>
            <div class="shop-rpg-bubble">"สร้าง <b>${f.name}</b> เพื่อปลดล็อกร้านค้าและพบเจ้าของร้านประจำหมู่บ้าน!"</div>
          </div>
        </div>
      `
      : '';
    drawerBody.innerHTML = `
      <div class="px-inset" style="padding:12px; text-align:center; display:flex; flex-direction:column; gap:8px;">
        <div style="font-size:13px; font-weight:700; color:var(--berry-d);">ยังไม่ได้สร้าง ${f.name}</div>
        <div style="font-size:11px; color:var(--ink);">${f.desc}</div>
        <div style="font-size:10.5px; color:var(--sage-d); font-weight:700;">LV.1: ${f.levelPerks[0]}</div>
        <button class="px-btn btn-gold" style="margin-top:4px;" ${canBuy ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${fid}')">
          สร้าง ${f.name} (${f.unlockCost} เหรียญ)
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
          <div style="font-size:9px; font-weight:700; color:#f2cf72;">LV.${lv}: ${f.levelPerks[lv - 1]}</div>
          <div style="font-size:8.5px; color:#dcd0e8;">ถัดไป LV.${lv + 1}: ${f.levelPerks[lv]}</div>
        </div>
        <button class="px-btn btn-gold" style="font-size:9px; padding:4px 6px; flex-shrink:0;" ${canUp ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('${fid}')">
          อัป LV.${lv + 1} (${upCost}G)
        </button>
      </div>
    `;
  } else {
    upgradeBarHtml = `
      <div class="shop-rpg-upgrade-bar">
        <span style="font-size:9.5px; font-weight:700; color:#f2cf72;">👑 ระดับสูงสุด LV.${MAX_FACILITY_LV}: ${f.levelPerks[MAX_FACILITY_LV - 1]}</span>
      </div>
    `;
  }

  if (npc) {
    drawerHeaderBar.innerHTML = `
      <div class="shop-rpg-stage theme-${fid}">
        <div class="shop-rpg-npc-col">
          <img src="${npc.img}" class="shop-rpg-npc-img" alt="${npc.name}" />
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
  const pSt = getPlayerStats();
  const curHp = Math.max(1, Math.min(pSt.maxHp, save.currentHp ?? pSt.maxHp));
  const needsHeal = curHp < pSt.maxHp;
  const restBanner = `
    <div class="list-card" style="padding:6px 8px; margin-bottom:6px; background:${needsHeal ? 'rgba(223,185,110,0.22)' : 'rgba(126,168,144,0.14)'};">
      <div style="flex:1; min-width:0;">
        <div style="font-size:11px; font-weight:700; color:var(--ink);">🛏️ เตียงพักฟื้นในกระท่อม <span style="color:${needsHeal ? 'var(--berry-d)' : 'var(--sage-d)'};">(❤️ ${curHp}/${pSt.maxHp})</span></div>
        <div style="font-size:9.5px; color:var(--ink-muted);">${needsHeal ? 'นอนพักฟื้นพลังชีวิตเต็ม 100% ฟรี!' : 'พลังชีวิตเต็ม 100% พร้อมออกเดินทางแล้ว'}</div>
      </div>
      <button class="px-btn ${needsHeal ? 'btn-sage' : ''}" style="font-size:10px; padding:5px 8px; flex-shrink:0;" ${needsHeal ? '' : 'disabled'} onclick="restAtCabin()">${needsHeal ? '🛏️ นอนพัก (ฟรี)' : '✓ เต็มแล้ว'}</button>
    </div>
  `;
  const subTabsHtml = restBanner + `
    <div class="inv-filter-row" style="margin-bottom:6px;">
      <button class="inv-filter-btn ${isHero ? 'active' : ''}" onclick="setCabinSubTab('hero')">ฮีโร่ & อุปกรณ์ 3 ช่อง</button>
      <button class="inv-filter-btn ${!isHero ? 'active' : ''}" onclick="setCabinSubTab('deck')">จัดทีม Deck 5 ช่อง</button>
    </div>
  `;

  if (isHero) {
    const st = getPlayerStats();
    const cls = CLASSES[save.classId];
    const toPip = (v: number, max: number) => Math.max(1, Math.min(8, Math.round((v / max) * 8)));
    const slotNames: Record<EquipSlot, string> = { head: 'หัว (หมวก)', weapon: 'มือ (อาวุธ)', outfit: 'ตัว (ชุด)' };
    const shortSlot: Record<EquipSlot, string> = { head: 'หัว', weapon: 'มือ', outfit: 'ตัว' };
    const filteredInv = save.inventory.filter(id => ITEMS[id] && (uiFlags.invFilter === 'all' || ITEMS[id].slot === uiFlags.invFilter));
    const invTotal = Math.max(10, Math.ceil(filteredInv.length / 5) * 5);

    const cells: string[] = [];
    for (let i = 0; i < invTotal; i++) {
      const id = filteredInv[i];
      if (id && ITEMS[id]) {
        const it = ITEMS[id];
        const isEq = save.equipped[it.slot] === id;
        cells.push(`<div class="inv-cell ${isEq ? 'equipped' : ''} ${uiFlags.selectedInvId === id ? 'selected' : ''}" onpointerdown="onInvPointerDown(event,'${id}')">
          <span class="inv-cell-tag">${shortSlot[it.slot]}</span>
          <canvas id="invIco_${i}" class="px ic-16-2x" width="16" height="16"></canvas>
        </div>`);
      } else {
        cells.push(`<div class="inv-cell" style="opacity:0.38; cursor:default;"></div>`);
      }
    }

    let invInfoHtml = '<span>ลากไอเทมไปวางในช่อง หัว/มือ/ตัว หรือแตะเพื่อดูสเตตัส</span>';
    if (uiFlags.selectedInvId && ITEMS[uiFlags.selectedInvId]) {
      const it = ITEMS[uiFlags.selectedInvId];
      const isEq = save.equipped[it.slot] === uiFlags.selectedInvId;
      invInfoHtml = `<div style="min-width:0;"><b>${it.name}</b> (${shortSlot[it.slot]})<br/>HP+${it.hp} ATK+${it.atk} DEF+${it.def} MAG+${it.mag} SPD+${it.spd || 0}</div>` +
        (isEq ? `<span class="px-font" style="font-size:7px; color:var(--sage-d); flex-shrink:0;">EQUIPPED</span>` : `<button class="px-btn btn-sage" style="font-size:10px; padding:5px 8px; flex-shrink:0;" onclick="equipItem('${it.id}')">สวมใส่</button>`);
    }

    container.innerHTML = subTabsHtml + `
      <div class="hero-top">
        <div class="hero-box">
          <canvas id="lobbyHeroCanvas" class="px sp-24-4x" width="24" height="24"></canvas>
          <div style="font-size:8.5px; font-weight:700; color:var(--hi); background:var(--ink); padding:1px 4px;">ARMOR BREAK</div>
          <div class="ab-row">
            <button id="abBtn0" class="ab-btn ${uiFlags.lobbyAbPreview === 0 ? 'active' : ''}" onclick="setAbPreview(0)">1</button>
            <button id="abBtn1" class="ab-btn ${uiFlags.lobbyAbPreview === 1 ? 'active' : ''}" onclick="setAbPreview(1)">2</button>
            <button id="abBtn2" class="ab-btn ${uiFlags.lobbyAbPreview === 2 ? 'active' : ''}" onclick="setAbPreview(2)">3</button>
          </div>
        </div>
        <div style="flex:1; display:flex; flex-direction:column; justify-content:space-between; min-width:0;">
          <div>
            <div style="font-size:12px; font-weight:700;">${save.name} — ${cls.th} (${cls.genderLabel})</div>
            <div style="font-size:10px; color:var(--ink-muted); margin-bottom:4px;">LV.${save.level} • XP ${save.xp}/${xpToNext(save.level)} • SPD ${st.spd}</div>
            ${segBar('HP', toPip(st.maxHp, 360), 'hp')}
            ${segBar('ATK', toPip(st.atk, 70), 'atk')}
            ${segBar('DEF', toPip(st.def, 36), 'def')}
            ${segBar('MAG', toPip(st.mag, 55), 'mag')}
          </div>
          <button class="px-btn" style="font-size:10px; padding:4px 6px; margin-top:4px;" onclick="openRecustomize()">ปรับแต่งทรงผม/ชื่อ</button>
        </div>
      </div>

      <div class="px-inset" style="margin-top:6px; padding:6px 8px; font-size:10px; line-height:1.45;">
        <div><b style="color:var(--berry-d);">⚡ สกิลไม้ตาย (${cls.activeName}):</b> ${cls.activeDesc}</div>
        <div style="margin-top:2px;"><b style="color:var(--sage-d);">★ พาสซีฟประจำอาชีพ:</b> ${cls.passiveDesc}</div>
      </div>

      <div style="margin-top:6px;">
        <div style="font-size:10.5px; font-weight:700; margin-bottom:4px;">อุปกรณ์สวมใส่ 3 ช่อง (ลากไอเทมมาวางได้)</div>
        <div class="equip-3-grid">
          ${(['head', 'weapon', 'outfit'] as const).map(sl => {
            const it = ITEMS[save.equipped[sl]];
            return `<div id="eqDrop_${sl}" class="eq-slot" data-slot="${sl}" onclick="selectInv('${save.equipped[sl]}')">
              <span class="eq-slot-lbl">${slotNames[sl]}</span>
              <div class="eq-slot-icon-box"><canvas id="eqIco_${sl}" class="px ic-16-2x" width="16" height="16"></canvas></div>
              <span class="eq-slot-name">${it ? it.name : '-'}</span>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div style="margin-top:6px;">
        <div class="inv-filter-row">
          <button class="inv-filter-btn ${uiFlags.invFilter === 'all' ? 'active' : ''}" onclick="setInvFilter('all')">ทั้งหมด</button>
          <button class="inv-filter-btn ${uiFlags.invFilter === 'head' ? 'active' : ''}" onclick="setInvFilter('head')">หัว</button>
          <button class="inv-filter-btn ${uiFlags.invFilter === 'weapon' ? 'active' : ''}" onclick="setInvFilter('weapon')">มือ</button>
          <button class="inv-filter-btn ${uiFlags.invFilter === 'outfit' ? 'active' : ''}" onclick="setInvFilter('outfit')">ตัว</button>
        </div>
        <div class="inv-grid">${cells.join('')}</div>
        <div class="px-inset" style="margin-top:5px; padding:6px 8px; font-size:10.5px; display:flex; justify-content:space-between; align-items:center; gap:6px;">${invInfoHtml}</div>
      </div>
    `;

    drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: uiFlags.lobbyAbPreview });
    (['head', 'weapon', 'outfit'] as const).forEach(sl =>
      drawItemIcon16(document.getElementById('eqIco_' + sl) as HTMLCanvasElement | null, save.equipped[sl])
    );
    filteredInv.forEach((id, i) =>
      drawItemIcon16(document.getElementById('invIco_' + i) as HTMLCanvasElement | null, id)
    );
  } else {
    // Cabin Deck Builder (5-slot active deck from unlocked units)
    const ownedUnits = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    container.innerHTML = subTabsHtml + `
      <div style="font-size:10.5px; font-weight:700; margin-bottom:4px;">ทีมยูนิต 5 ช่อง (แตะเลือกช่อง T1–T5 แล้วเลือกยูนิตด้านล่าง)</div>
      <div class="active-deck-grid">
        ${save.deck.map((uid, idx) => {
          const u = getUnitById(uid);
          const lv = save.unitLevels[uid] || 1;
          const isSel = uiFlags.selectedDeckSlot === idx;
          return `<div class="deck-slot-card ${isSel ? 'selected' : ''}" onclick="selectDeckSlot(${idx})">
            <span class="px-font" style="font-size:6.5px; color:${isSel ? 'var(--berry-d)' : 'var(--ink-muted)'};">T${idx + 1}</span>
            <div class="px-surface" style="padding:2px; background-color:${u.bg}; border-color:${u.rim};">
              <canvas id="dkSlot_${idx}" class="px ic-16-2x" width="16" height="16"></canvas>
            </div>
            <span style="font-size:9px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${u.name}</span>
            <span class="px-font" style="font-size:6px; color:var(--sage-d);">LV.${lv}</span>
          </div>`;
        }).join('')}
      </div>
      <div style="font-size:10px; font-weight:700; color:var(--ink-muted); margin:6px 0 4px;">ยูนิตที่มีอยู่ (${ownedUnits.length}/20 • รับสมัครเพิ่มได้ที่ บาร์เรนเดียร์)</div>
      <div style="display:flex; flex-direction:column; gap:5px;">
        ${ownedUnits.map(u => {
          const inDeckIdx = save.deck.indexOf(u.id);
          const lv = save.unitLevels[u.id] || 1;
          const pwr = getUnitPower(u, lv);
          return `<div class="list-card" style="padding:5px 7px;">
            <div class="px-surface" style="padding:2px; background-color:${u.bg}; border-color:${u.rim};">
              <canvas id="dkRos_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:11px; font-weight:700;">${u.name} <span style="font-size:8.5px; color:var(--ink-muted);">(${u.gender})</span></div>
              <div style="font-size:9.5px; color:var(--ink-muted);">DMG ${pwr} (LV.${lv}) • ${u.trait}</div>
            </div>
            ${inDeckIdx !== -1
              ? `<span class="px-font" style="font-size:7px; color:var(--sage-d); flex-shrink:0;">T${inDeckIdx + 1} IN</span>`
              : `<button class="px-btn btn-sage" style="font-size:9.5px; padding:5px 7px; flex-shrink:0;" onclick="assignUnitToDeck('${u.id}')">ใส่ T${uiFlags.selectedDeckSlot + 1}</button>`}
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

function renderForgeContent(container: HTMLElement, forgeLv: number): void {
  const isGear = uiFlags.craftSubTab === 'gear';
  const shortSlot: Record<EquipSlot, string> = { head: 'หัว', weapon: 'มือ', outfit: 'ตัว' };
  const subTabs = `
    <div class="inv-filter-row" style="margin-bottom:6px;">
      <button class="inv-filter-btn ${isGear ? 'active' : ''}" onclick="setCraftSubTab('gear')">ตีอาวุธ / ชุด</button>
      <button class="inv-filter-btn ${!isGear ? 'active' : ''}" onclick="setCraftSubTab('units')">อัปเกรดยูนิต (ใช้เงิน)</button>
    </div>
  `;

  if (isGear) {
    const craftables = Object.values(ITEMS).filter(it => it.cost);
    const reqForgeLv = (id: string) =>
      id === 'wpn_krampaxe' ? 3 : id === 'head_antler' || id === 'outfit_yukata' ? 2 : 1;
    container.innerHTML = subTabs + `<div style="display:flex; flex-direction:column; gap:6px;">` + craftables.map(it => {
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
            <div style="font-size:11.5px; font-weight:700; color:var(--ink-muted);">??? (แบบแปลนลับ • ${shortSlot[it.slot]})</div>
            <div style="font-size:9.5px; color:var(--ink-muted);">อุปกรณ์ระดับแรร์จะเผยโฉมเมื่ออัปเกรดเตาหลอม!</div>
            <div style="font-size:10px; font-weight:700; color:var(--berry-d);">🔒 ต้องอัปโรงตีเหล็ก LV.${reqLv} เพื่อปลดล็อก</div>
          </div>
          <button class="px-btn" style="font-size:9.5px; padding:5px 7px;" disabled>🔒 LV.${reqLv}</button>
        </div>`;
      }
      return `<div class="list-card">
        <div class="px-surface" style="padding:3px; background-color:var(--stage-slate);">
          <canvas id="crIco_${it.id}" class="px ic-16-2x" width="16" height="16"></canvas>
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:11.5px; font-weight:700;">${it.name} <span style="font-size:9.5px; color:var(--ink-muted);">(${shortSlot[it.slot]})</span></div>
          <div style="font-size:9.5px; color:var(--ink-muted);">HP+${it.hp} ATK+${it.atk} DEF+${it.def} SPD+${it.spd || 0}</div>
          <div style="font-size:10px; font-weight:700; color:var(--gold-d);">${cost.coins} เหรียญ • ${cost.gems} เพชร</div>
        </div>
        ${owned
          ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">OWNED</span>`
          : `<button class="px-btn btn-gold" style="font-size:10px; padding:6px 8px;" ${canAfford ? '' : 'disabled'} onclick="craftItem('${it.id}')">คราฟต์</button>`}
      </div>`;
    }).join('') + `</div>`;
    craftables.forEach(it => drawItemIcon16(document.getElementById('crIco_' + it.id) as HTMLCanvasElement | null, it.id));
  } else {
    const ownedUnits = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const maxLv = getForgeMaxUnitLv(forgeLv);
    const discPct = Math.round((1 - getForgeDiscountMult(forgeLv)) * 100);
    container.innerHTML = subTabs +
      `<div style="font-size:10px; color:var(--ink-muted); margin-bottom:4px;">เพดานร้านตีอาวุธ LV.${forgeLv}/${MAX_FACILITY_LV}: อัปยูนิตได้ถึง LV.${maxLv}/${MAX_UNIT_LV}${discPct > 0 ? ` • ลดราคา ${discPct}%` : ''}${forgeLv >= 8 ? ' • พลังยูนิต +15%!' : ''}</div>` +
      `<div style="display:flex; flex-direction:column; gap:6px;">` +
      ownedUnits.map(u => {
        const lv = Math.min(MAX_UNIT_LV, save.unitLevels[u.id] || 1);
        const rk = getUnitRankInfo(lv);
        const nextRk = getUnitRankInfo(lv + 1);
        const pwr = getUnitPower(u, lv);
        const nextPwr = getUnitPower(u, lv + 1);
        const rawCost = getUnitUpgradeCost(u, lv);
        const cost = Math.round(rawCost * getForgeDiscountMult(forgeLv));
        const canAfford = save.coins >= cost && lv < maxLv;
        const milestoneNote = lv < MAX_UNIT_LV && nextRk.badge !== rk.badge ? ` (${nextRk.badge} โบนัสสกิล +${nextRk.effectBonusPct}%!)` : '';
        return `<div class="list-card">
          <div class="px-surface" style="padding:3px; background-color:${u.bg}; border-color:${u.rim};">
            <canvas id="upUnit_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:11.5px; font-weight:700;">${u.name} <span class="px-font" style="font-size:7px; color:var(--berry-d);">LV.${lv}/${MAX_UNIT_LV}</span> ${rk.badge ? `<span style="font-size:9.5px; color:var(--gold-d);">${rk.badge}</span>` : ''}</div>
            <div style="font-size:9.5px; color:var(--ink-muted);">DMG ${pwr}${lv < MAX_UNIT_LV ? ` → ${nextPwr}` : ' (MAX)'} • ${u.trait}${rk.effectBonusPct > 0 ? ` (+${rk.effectBonusPct}%)` : ''}</div>
            <div style="font-size:9.5px; font-weight:700; color:var(--gold-d);">${lv >= maxLv ? (maxLv >= MAX_UNIT_LV ? '👑 ระดับสูงสุดแล้ว!' : `🔒 อัปร้านตีอาวุธเป็น LV.${forgeLv + 1} เพื่อปลดล็อก`) : `อัปเกรด ${cost} เหรียญ${milestoneNote}`}</div>
          </div>
          ${lv >= maxLv
            ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">${lv >= MAX_UNIT_LV ? 'MAX' : 'CAP'}</span>`
            : `<button class="px-btn btn-gold" style="font-size:10px; padding:6px 8px;" ${canAfford ? '' : 'disabled'} onclick="upgradeUnit('${u.id}')">อัป LV</button>`}
        </div>`;
      }).join('') + `</div>`;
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
  const activeNames = save.activeBuffs
    .map(id => SHOP_CONSUMABLES.find(s => s.id === id)?.name)
    .filter(Boolean);
  const discMult = getShopDiscountMult(shopLv);
  const discPct = Math.round((1 - discMult) * 100);

  container.innerHTML = `
    <div class="px-inset" style="padding:6px 8px; font-size:10px; margin-bottom:6px;">
      <b>บัฟที่เตรียมไว้สำหรับด่านถัดไป:</b> ${activeNames.length ? activeNames.join(' • ') : 'ยังไม่มี (ซื้อได้ด้านล่าง)'}
      ${discPct > 0 ? `<div style="color:var(--sage-d); font-weight:700; margin-top:2px;">🏷️ ส่วนลดร้านค้า LV.${shopLv}: ลดราคาทั้งร้าน ${discPct}%${shopLv >= 8 ? ' + แถมโล่ +30 DEF ฟรี!' : ''}</div>` : ''}
    </div>
    <div style="display:flex; flex-direction:column; gap:6px;">
      ${SHOP_CONSUMABLES.map(item => {
        const locked = shopLv < item.minShopLv;
        const alreadyQueued = item.type === 'buff' && save.activeBuffs.includes(item.id);
        const finalCost = Math.round(item.costCoins * discMult);
        const canBuy = !locked && !alreadyQueued && save.coins >= finalCost;
        if (locked) {
          return `<div class="list-card mystery-card">
            <div class="px-surface mystery-icon-frame" style="padding:4px;">
              <canvas class="px ic-12-2x mystery-silhouette" data-icon="${item.type === 'buff' ? 'potion' : 'gem'}" width="12" height="12"></canvas>
              <span class="mystery-q-badge">?</span>
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:11.5px; font-weight:700; color:var(--ink-muted);">??? (ไอเทมลับระดับแรร์)</div>
              <div style="font-size:9.5px; color:var(--ink-muted);">สินค้าพิเศษจะเผยโฉมเมื่ออัปเกรดร้านค้า!</div>
              <div style="font-size:10px; font-weight:700; color:var(--berry-d);">🔒 ต้องอัปร้านค้า LV.${item.minShopLv} เพื่อเปิดขาย</div>
            </div>
            <button class="px-btn" style="font-size:9.5px; padding:5px 7px;" disabled>🔒 LV.${item.minShopLv}</button>
          </div>`;
        }
        return `<div class="list-card">
          <div class="px-surface" style="padding:4px; background-color:var(--stage-slate);">
            <canvas class="px ic-12-2x" data-icon="${item.type === 'buff' ? 'potion' : 'gem'}" width="12" height="12"></canvas>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:11.5px; font-weight:700;">${item.name}</div>
            <div style="font-size:9.5px; color:var(--ink-muted);">${item.desc}</div>
            <div style="font-size:10px; font-weight:700; color:var(--gold-d);">${finalCost} เหรียญ${discPct > 0 ? ` (ปกติ ${item.costCoins})` : ''}</div>
          </div>
          ${alreadyQueued
            ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">READY</span>`
            : `<button class="px-btn btn-gold" style="font-size:10px; padding:6px 8px;" ${canBuy ? '' : 'disabled'} onclick="buyShopItem('${item.id}')">ซื้อ</button>`}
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
  showToast(`รับรางวัลเควส +${q.rewardCoins}G และ +${q.rewardGems} เพชร!`);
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
    showToast(`เหรียญไม่พอ (ต้องการ ${gift.costCoins}G)`);
    return;
  }
  const prevXp = save.unitBonds[unitId] || 0;
  const prevLv = getBondLevel(prevXp);
  if (prevLv >= 5) {
    showToast(`${u.name} ถึงระดับสายสัมพันธ์สูงสุด (LV.5) แล้ว!`);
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
    showToast(`มอบ ${gift.name} ให้ ${u.name} (+${gain} Bond XP) ♥`);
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
        <div style="font-size:11px; font-weight:700; color:var(--berry-d);">🍲 สตูว์เหมันต์อุ่นๆ ประจำบาร์ <span style="color:var(--ink-muted); font-size:9.5px;">(❤️ ${curHp}/${pSt.maxHp})</span></div>
        <div style="font-size:9.5px; color:var(--ink-muted);">${save.mealBuff ? '✓ ทานอิ่มแล้ว! บัฟ +12% Max HP & ATK พร้อมใช้ด่านหน้า' : 'เติม HP เต็ม 100% + บัฟ +12% Max HP & ATK ด่านหน้า!'}</div>
      </div>
      <button class="px-btn btn-gold" style="font-size:9.5px; padding:5px 7px; flex-shrink:0;" ${canBuyMeal ? '' : 'disabled'} onclick="eatTavernMeal()">${mealReady ? '✓ อิ่มแล้ว' : '🍲 25G'}</button>
    </div>
  `;

  const subTabs = mealBanner + `
    <div class="inv-filter-row" style="margin-bottom:6px;">
      <button class="inv-filter-btn ${tab === 'recruit' ? 'active' : ''}" onclick="setTavernSubTab('recruit')">รับสมัคร</button>
      <button class="inv-filter-btn ${tab === 'quests' ? 'active' : ''}" onclick="setTavernSubTab('quests')">เควส${claimableCount > 0 ? ` (${claimableCount}!)` : ''}</button>
      <button class="inv-filter-btn ${tab === 'bond' ? 'active' : ''}" onclick="setTavernSubTab('bond')">สานสัมพันธ์ ♥</button>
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
              <div style="font-size:11.5px; font-weight:700; color:${claimed ? 'var(--ink-muted)' : 'var(--ink)'};">${q.title}</div>
              <div style="font-size:10px; color:var(--ink-muted);">${q.desc} (${prog}/${q.target})</div>
              <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${pct}%; background-color:${claimed ? 'var(--sage)' : 'var(--gold)'};"></div></div>
              <div style="font-size:9.5px; font-weight:700; color:var(--sage-d); margin-top:2px;">รางวัล: +${q.rewardCoins}G • +${q.rewardGems} เพชร</div>
            </div>
            ${
              claimed
                ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">DONE</span>`
                : `<button class="px-btn ${ready ? 'btn-gold' : ''}" style="font-size:10px; padding:5px 8px; flex-shrink:0;" ${ready ? '' : 'disabled'} onclick="claimTavernQuest('${q.id}')">${ready ? 'รับรางวัล!' : `${prog}/${q.target}`}</button>`
            }
          </div>`;
        }).join('')}
      </div>`;
    return;
  }

  if (tab === 'bond') {
    const owned = UNITS.filter(u => save.unlockedUnits.includes(u.id));
    const bonusTxt = tavernLv >= 3 ? 'บาร์ LV.3: โบนัส Bond XP +40%!' : tavernLv === 2 ? 'บาร์ LV.2: โบนัส Bond XP +20%!' : 'มอบของขวัญเพิ่มหัวใจ (+6% พลังต่อเลเวล!)';
    container.innerHTML =
      subTabs +
      `<div class="px-inset" style="padding:5px 8px; font-size:10px; font-weight:700; color:var(--berry-d); margin-bottom:6px;">♥ ${bonusTxt}</div>` +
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
              <div class="px-surface" style="padding:2px; background-color:${u.bg}; border-color:${u.rim};">
                <canvas id="bondU_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span style="font-size:11px; font-weight:700;">${u.name} <span style="font-size:8.5px; color:var(--ink-muted);">(${u.gender})</span></span>
                  <span style="font-size:10px; color:var(--berry-d); font-weight:700;">${hearts}</span>
                </div>
                <div style="font-size:9.5px; color:var(--sage-d); font-weight:700;">Bond LV.${blv}${powerBonusPct > 0 ? ` • พลังถาวร +${powerBonusPct}%` : ''}</div>
                <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${pct}%;"></div></div>
              </div>
            </div>
            ${
              blv >= 5
                ? `<div style="font-size:9.5px; color:var(--berry-d); font-weight:700; text-align:center;">★ สายสัมพันธ์เต็ม LV.5 แล้ว! (+24% พลังต่อสู้ถาวร)</div>`
                : `<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:4px;">
                    ${BOND_GIFTS.map(g => {
                      const can = save.coins >= g.costCoins;
                      return `<button class="px-btn" style="font-size:9px; padding:4px 3px;" ${can ? '' : 'disabled'} onclick="giveBondGift('${u.id}','${g.id}')">${g.name.slice(0, 8)}.. (${g.costCoins}G)</button>`;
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
  const discountTxt = discPct > 0 ? `ลดค่ารับสมัคร ${discPct}%!` : 'รับสมัครยูนิตใหม่เข้าทีม';
  const unowned = UNITS.filter(u => !save.unlockedUnits.includes(u.id)).sort(
    (a, b) => getUnitRequiredTavernLv(a) - getUnitRequiredTavernLv(b) || a.unlockCost - b.unlockCost
  );

  container.innerHTML =
    subTabs +
    `
    <div class="px-inset" style="padding:6px 8px; font-size:10px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
      <span><b>บาร์เรนเดียร์ LV.${tavernLv}:</b> ${discountTxt}</span>
      <span style="color:var(--lav-d); font-weight:700;">(${save.unlockedUnits.length}/20 ตัว)</span>
    </div>
    <div style="display:flex; flex-direction:column; gap:5px;">
      ${unowned.length === 0
        ? `<div class="px-inset" style="padding:12px; text-align:center; font-size:11px; font-weight:700; color:var(--sage-d);">★ รับสมัครยูนิตครบทั้ง 20 ชนิดแล้ว!</div>`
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
                  <div style="font-size:11px; font-weight:700; color:var(--ink-muted);">??? (ยูนิตปริศนา) <span class="px-font" style="font-size:6px; color:${rarityCol};">${u.rarity.toUpperCase()}</span></div>
                  <div style="font-size:9.5px; color:var(--berry-d); font-weight:700;">🔒 อัปเกรดบาร์เป็น LV.${reqLv} เพื่อปลดล็อกและเผยโฉม!</div>
                </div>
                <button class="px-btn" style="font-size:9px; padding:5px 7px; flex-shrink:0;" disabled>🔒 LV.${reqLv}</button>
              </div>`;
            }
            return `<div class="list-card" style="padding:5px 7px;">
              <div class="px-surface" style="padding:2px; background-color:${u.bg}; border-color:${u.rim};">
                <canvas id="tavU_${u.id}" class="px ic-16-2x" width="16" height="16"></canvas>
              </div>
              <div style="flex:1; min-width:0;">
                <div style="font-size:11px; font-weight:700;">${u.name} <span style="font-size:8.5px; color:var(--ink-muted);">(${u.gender})</span> <span class="px-font" style="font-size:6px; color:${rarityCol};">${u.rarity.toUpperCase()}</span></div>
                <div style="font-size:9.5px; color:var(--ink-muted);">DMG ${u.baseDmg} • ${u.trait}</div>
              </div>
              <button class="px-btn btn-gold" style="font-size:9.5px; padding:5px 8px; flex-shrink:0;" ${canBuy ? '' : 'disabled'} onclick="unlockUnit('${u.id}')">${cost}G</button>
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
  container.innerHTML = `
    <button class="px-btn btn-sage" style="width:100%; font-size:12.5px; padding:8px; margin-bottom:8px;" onclick="closeFacilityDrawer(); openWorldMap()">
      <canvas class="px ic-12-1x" data-icon="play" width="12" height="12"></canvas>
      <span>🗺️ เปิดแผนที่โลกหิมะ (WORLD MAP)</span>
    </button>
    <div style="font-size:10.5px; font-weight:700; color:var(--ink-muted); margin-bottom:6px;">
      หรือเลือกด่านด่วนด้านล่าง${bonusPct > 0 ? ` (โบนัสเหรียญ +${bonusPct}%!)` : ''}
    </div>
    <div style="display:flex; flex-direction:column; gap:6px;">
      ${STAGES.map(s => {
        const unlocked = s.id === 1 || (save.stars[s.id - 1] || 0) > 0;
        const stCount = save.stars[s.id] || 0;
        const starsHtml = [1, 2, 3].map(n => `<canvas class="px ic-12-1x" data-icon="${n <= stCount ? 'star' : 'star_empty'}" width="12" height="12"></canvas>`).join('');
        const rewardCoins = Math.round(s.coins * (1 + bonusPct / 100));
        return `<div class="list-card" style="${unlocked ? '' : 'opacity:0.55;'}">
          <div class="px-surface" style="padding:2px; background-color:var(--stage-slate);">
            <canvas id="dgBoss_${s.id}" class="px sp-24-2x" width="24" height="24"></canvas>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:4px;">
              <span class="px-font" style="font-size:7.5px; color:${s.isBoss ? 'var(--berry-d)' : 'var(--ink-muted)'};">${s.isBoss ? '👑 ' : ''}STAGE ${s.id}</span>
              <span style="display:inline-flex; gap:2px;">${starsHtml}</span>
            </div>
            <div style="font-size:12px; font-weight:700;">${s.boss}</div>
            <div style="font-size:10px; color:var(--ink-muted);">HP ${s.hp} • ATK ${s.atk} • +${rewardCoins}G${s.gems > 0 ? ` +${s.gems}เพชร` : ''}</div>
          </div>
          <button class="px-btn ${s.isBoss ? 'btn-berry' : 'btn-sage'}" style="font-size:10.5px; padding:6px 9px;" ${unlocked ? '' : 'disabled'} onclick="closeFacilityDrawer(); startBattle(${s.id})">${unlocked ? 'ลุย!' : '🔒'}</button>
        </div>`;
      }).join('')}
    </div>
  `;
  STAGES.forEach(s => drawBoss24(document.getElementById('dgBoss_' + s.id) as HTMLCanvasElement | null, s, 0, false));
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
  uiFlags.selectedInvId = id;
  save.equipped[it.slot] = id;
  SFX.craft();
  persistSave();
  renderLobby();
  showToast(`สวมใส่ ${it.name} แล้ว!`);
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
  showToast(`คราฟต์และสวมใส่ ${it.name} แล้ว!`);
}

export { walkToFacility };
