import { ensureAudio, playBgm, SFX } from '../audio/sfx';
import { FINAL_STAGE_ID, PERKS, STAGES, type StageDef } from '../data/itemsAndStages';
import { CLASSES } from '../data/racesAndClasses';
import { getEndingStory, getPreBattleStory } from '../data/storyData';
import { getUnitById, getUnitPower } from '../data/units';
import { getBossCutInAssetPath, getCutInAssetPath, preloadSprite } from '../graphics/assetLoader';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { drawCrashOrbTile, drawGridUnitTile, drawStarBombTile } from '../graphics/gridTileRenderer';
import { drawHero24 } from '../graphics/heroRenderer';
import { hydrateAllIcons, sleep } from '../graphics/pixelPrimitives';
import { clearStageSplatter } from '../graphics/splatterFx';
import { recordPvpMatchResult } from '../online/pvpService';
import { pvpProfileToStageDef, type PvpHeroProfile } from '../online/pvpTypes';
import { getPlayerStats, persistSave, save, uiFlags, xpToNext } from '../state/saveStore';
import { playStorySequence } from '../ui/guidedTutorial';
import { showScreen } from '../ui/screenManager';
import {
  getCurrentBossIntent,
  hasChargedPuzzleAction,
  registerCombatCallbacks,
  runBossAction,
  runPlayerAction
} from './combat';
import {
  battle,
  COLS,
  dropPieceInColumn,
  getActiveStageObj,
  getComboMult,
  getDeckUnitId,
  getGameCanvas,
  phys,
  registerActionTrigger,
  registerHudUpdater,
  registerTutorialHook,
  renderBattleCanvas,
  resetGrid,
  resizeBattleCanvas,
  spawnTurnEnemyObstacles,
  stepGridAnimations,
  type TutorialEvent
} from './physics';

let tutorialStep = -1;

interface TutorialStepDef {
  pointer: string;
  targetId?: string;
  title: string;
  body: string;
}

const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    pointer: '👆 วิธีบังคับ (หยุดเวลาไว้ให้แล้ว)',
    targetId: 'iceArena',
    title: 'สอนเล่น (1/5): เลื่อนนิ้วเลือกช่อง แล้วปล่อยมือ!',
    body: '<b>แตะค้างแล้วเลื่อนนิ้วซ้าย–ขวา</b> บนกระดานเพื่อเล็งช่องที่ต้องการ จากนั้น <b>ปล่อยมือ</b> บล็อกจะหล่นลงไปทันที! วางยูนิตชนิดเดียวกันติดกันจะรวมร่างเป็นก้อนใหญ่ (x2 / x4)'
  },
  {
    pointer: '⬇️ กลยุทธ์ 4 สีธาตุ + ลูกแก้ว (!)',
    targetId: 'heldInfoBar',
    title: 'สอนเล่น (2/5): สีเดียวกันระเบิดพร้อมกัน!',
    body: 'ยูนิตทุกตัวแบ่งเป็น <b>4 สีชัดเจน (แดง/ฟ้า/เขียว/ทอง)</b> — แม้ต่างชนิดกันแต่ถ้า<b>สีเดียวกัน</b> ลูกแก้ว (!) สีนั้นจะระเบิดพร้อมกันทั้งหมดเป็นโดมิโน!'
  },
  {
    pointer: '⬆️ เกจ ATB & ท่าถัดไปของบอส',
    targetId: 'battleStage',
    title: 'สอนเล่น (3/5): ต้องระเบิดบล็อกถึงจะออกท่า!',
    body: 'เกจวิ่งแบบ Real-Time! <b>ฮีโร่จะไม่ตีฟรี</b> ต้องระเบิดบล็อกสะสมพลังก่อนถึงจะโจมตี/ฮีล/กางโล่ คอยดู<b>ท่าถัดไปของบอส</b>ด้านขวาบนเพื่อวางแผน!'
  },
  {
    pointer: '⬇️ สิ่งกีดขวางศัตรูบนกระดาน',
    targetId: 'iceArena',
    title: 'สอนเล่น (4/5): เคลียร์สิ่งกีดขวางได้โบนัส',
    body: 'ระเบิดข้างๆ <b>น้ำแข็ง</b> (+14 โล่) • <b>ระเบิดนับถอยหลัง</b> (เด้งดาเมจใส่บอส!) • <b>สไลม์เกราะ</b> (+เงิน & เกจสกิล)'
  },
  {
    pointer: '⬇️ ปุ่มท่าไม้ตาย SKILL & ปุ่ม ATTACK',
    targetId: 'btnClassSkill',
    title: 'สอนเล่น (5/5): ท่าไม้ตายประจำคลาส',
    body: 'เมื่อเกจม่วงเต็ม <b>100%</b> กดปุ่ม <b>SKILL</b> เพื่อปล่อยท่าไม้ตายคัตอินสุดอลังการ! พร้อมแล้วกด "เริ่มสู้เลย!" ได้เลย'
  }
];

function clearTutorialHighlights(): void {
  document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
}

function renderTutorialCoach(): void {
  const box = document.getElementById('tutorialCoach');
  const ptrEl = document.getElementById('tutPointerBadge');
  const titleEl = document.getElementById('tutStepTitle');
  const bodyEl = document.getElementById('tutStepBody');
  const okBtn = document.getElementById('tutOkBtn');
  if (!box || !titleEl || !bodyEl) return;

  clearTutorialHighlights();

  if (tutorialStep < 0 || tutorialStep >= TUTORIAL_STEPS.length) {
    box.classList.remove('show');
    battle.tutorialPaused = false;
    return;
  }

  battle.tutorialPaused = true;
  const st = TUTORIAL_STEPS[tutorialStep];
  if (ptrEl) ptrEl.textContent = st.pointer;
  titleEl.textContent = st.title;
  bodyEl.innerHTML = st.body;
  if (okBtn) {
    okBtn.textContent = tutorialStep === TUTORIAL_STEPS.length - 1 ? 'ตกลง (เริ่มสู้เลย!)' : 'ตกลง (ถัดไป →)';
  }
  if (st.targetId) {
    document.getElementById(st.targetId)?.classList.add('tut-highlight');
  }
  box.classList.add('show');
}

export function nextBattleTutorialStep(): void {
  SFX.click();
  if (tutorialStep < 0) return;
  if (tutorialStep + 1 >= TUTORIAL_STEPS.length) {
    dismissBattleTutorial();
  } else {
    tutorialStep++;
    renderTutorialCoach();
  }
}

export function dismissBattleTutorial(): void {
  SFX.click();
  tutorialStep = -1;
  battle.tutorialPaused = false;
  save.seenTutorial = true;
  persistSave();
  renderTutorialCoach();
}

export function openBattleTutorial(): void {
  SFX.click();
  tutorialStep = 0;
  renderTutorialCoach();
}

function handleTutorialEvent(ev: TutorialEvent): void {
  if (save.seenTutorial && tutorialStep < 0) return;
  if (ev === 'start') {
    tutorialStep = 0;
    renderTutorialCoach();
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
    txt.textContent = 'ระเบิดดาว 3×3 • กวาดสิ่งกีดขวาง + ดาเมจมหาศาล!';
  } else if (p.kind === 'crash') {
    const uid = getDeckUnitId(p.slotIdx);
    const u = getUnitById(uid);
    badge.textContent = 'จุดชนวน!';
    badge.className = 'held-badge crash';
    txt.textContent = `${u.name} • หย่อนชนสีเดียวกันเพื่อระเบิดทั้งกลุ่ม!`;
  } else {
    const uid = getDeckUnitId(p.slotIdx);
    const u = getUnitById(uid);
    const lv = save.unitLevels[uid] || 1;
    const pwr = getUnitPower(u, lv);
    badge.textContent = `LV.${lv}`;
    badge.className = 'held-badge';
    txt.textContent = `${u.name} • DMG ${pwr} • ${u.trait}`;
  }
}

function formatBossIntentBadge(): { text: string; color: string } {
  if (battle.bossFreezeTimer > 0) {
    return { text: `❄️ แช่แข็ง ${battle.bossFreezeTimer.toFixed(1)}วิ`, color: 'var(--frost-d)' };
  }
  const intent = getCurrentBossIntent();
  const enraged = battle.bossHp / battle.bossMaxHp < 0.35;
  const tag = enraged ? '🔥' : '';
  switch (intent.type) {
    case 'attack':
      return { text: `${tag}⚔️ ${intent.label} ${intent.value}`, color: 'var(--berry-d)' };
    case 'heavy':
      return { text: `${tag}💥 ${intent.label} ${intent.value}!`, color: '#a32836' };
    case 'heal':
      return { text: `${tag}💚 ${intent.label} +${intent.value}`, color: 'var(--sage-d)' };
    case 'shield':
      return { text: `${tag}🛡️ ${intent.label} +${intent.value}`, color: 'var(--frost-d)' };
    case 'hazard':
      return { text: `${tag}❄️ ${intent.label}`, color: 'var(--lav-d)' };
  }
}

function updateAtbBarsOnly(): void {
  const pFill = document.getElementById('bPlayerAtbFill');
  const bFill = document.getElementById('bBossAtbFill');
  const atbLbl = document.getElementById('bAtbLbl');
  const bBossIntent = document.getElementById('bBossIntent');
  const btnAttackNow = document.getElementById('btnAttackNow') as HTMLButtonElement | null;

  const pPct = Math.min(100, Math.round(battle.playerAtb));
  const bPct = Math.min(100, Math.round(battle.bossAtb));
  const hasCharge = hasChargedPuzzleAction();
  const bossDanger = bPct >= 75 && battle.bossFreezeTimer <= 0;

  if (pFill) {
    pFill.style.width = `${pPct}%`;
    const isWait = pPct >= 100 && !hasCharge;
    const isNear = pPct >= 75 && !isWait;
    pFill.classList.toggle('atb-ready-wait', isWait);
    pFill.classList.toggle('atb-near-p', isNear);
    if (!isWait && !isNear) {
      // Progressively brighten as ATB climbs from 0% -> 75%
      const glow = 0.92 + (pPct / 100) * 0.25;
      pFill.style.filter = `brightness(${glow.toFixed(2)})`;
      pFill.style.backgroundColor = battle.playerHasteTimer > 0 ? '#dfb96e' : battle.playerSlowTimer > 0 ? '#83a8c2' : '#d9a44e';
    } else {
      pFill.style.filter = '';
      pFill.style.backgroundColor = '';
    }
  }
  if (bFill) {
    bFill.style.width = `${bPct}%`;
    bFill.classList.toggle('atb-danger-b', bossDanger);
    if (!bossDanger) {
      const glow = 0.92 + (bPct / 100) * 0.26;
      bFill.style.filter = `brightness(${glow.toFixed(2)})`;
      bFill.style.backgroundColor = battle.bossFreezeTimer > 0 ? '#83a8c2' : battle.bossHp / battle.bossMaxHp < 0.35 ? '#b83d49' : '#cf7278';
    } else {
      bFill.style.filter = '';
      bFill.style.backgroundColor = '';
    }
  }
  if (bBossIntent) {
    bBossIntent.classList.toggle('intent-danger', bossDanger);
  }
  if (atbLbl) {
    if (pPct >= 100 && !hasCharge) {
      atbLbl.textContent = 'ATB 100% • ระเบิดบล็อก!';
      atbLbl.style.color = '#b53a46';
    } else if (pPct >= 80 && hasCharge) {
      atbLbl.textContent = `⚡ ATB ${pPct}% • ใกล้พร้อม!`;
      atbLbl.style.color = '#b57424';
    } else {
      const status = battle.playerHasteTimer > 0 ? '⚡HASTE' : battle.playerSlowTimer > 0 ? '❄️SLOW' : `SPD ${battle.playerSpd.toFixed(0)}`;
      atbLbl.textContent = `ATB ${pPct}% • ${status}`;
      atbLbl.style.color = 'var(--gold-d)';
    }
  }
  if (btnAttackNow) {
    const canEarly = battle.phase === 'PUZZLE' && battle.playerAtb >= 50 && hasCharge;
    btnAttackNow.disabled = !canEarly;
    btnAttackNow.classList.toggle('btn-ready-pulse', canEarly);
  }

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

  if (bPlayerName) bPlayerName.textContent = save.name;
  if (bPlayerHpTxt) bPlayerHpTxt.textContent = `${battle.playerHp}/${battle.playerMaxHp}`;
  const pFilled = Math.ceil((battle.playerHp / battle.playerMaxHp) * 10);
  if (bPlayerHpSegs) bPlayerHpSegs.innerHTML = Array.from({ length: 10 }, (_, i) => `<div class="hp-seg ${i < pFilled ? 'on-p' : ''}"></div>`).join('');
  if (bPlayerAbPips) bPlayerAbPips.innerHTML = [0, 1, 2].map(i => `<div class="ab-pip ${i < battle.playerStage ? 'broken' : ''}"></div>`).join('');
  if (bPlayerShield) bPlayerShield.textContent = battle.playerShield > 0 ? `DEF +${battle.playerShield}` : '';

  const bBossName = document.getElementById('bBossName');
  const bBossHpTxt = document.getElementById('bBossHpTxt');
  const bBossHpSegs = document.getElementById('bBossHpSegs');
  const bBossAbPips = document.getElementById('bBossAbPips');
  const bBossIntent = document.getElementById('bBossIntent');

  if (bBossName) bBossName.textContent = sObj.boss;
  if (bBossHpTxt) bBossHpTxt.textContent = `${battle.bossHp}/${battle.bossMaxHp}${battle.bossShield > 0 ? ` (+${battle.bossShield})` : ''}`;
  const bFilled = Math.ceil((battle.bossHp / battle.bossMaxHp) * 10);
  if (bBossHpSegs) bBossHpSegs.innerHTML = Array.from({ length: 10 }, (_, i) => `<div class="hp-seg ${i < bFilled ? 'on-b' : ''}"></div>`).join('');
  if (bBossAbPips) bBossAbPips.innerHTML = [0, 1, 2].map(i => `<div class="ab-pip ${i < battle.bossStage ? 'broken' : ''}"></div>`).join('');
  if (bBossIntent) {
    const badge = formatBossIntentBadge();
    bBossIntent.textContent = badge.text;
    bBossIntent.style.color = badge.color;
  }

  drawHero24(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: battle.swing });
  const bossCv = document.getElementById('bBossCanvas') as HTMLCanvasElement | null;
  if (battle.pvpOpponent) {
    const opp = battle.pvpOpponent;
    drawHero24(bossCv, {
      raceId: opp.raceId,
      classId: opp.classId,
      hairColor: opp.hairColor,
      hairStyle: opp.hairStyle,
      trimColor: opp.trimColor,
      equipped: opp.equipped,
      abStage: battle.bossStage,
      flipX: true
    });
    if (battle.bossFreezeTimer > 0 && bossCv) {
      const ctx = bossCv.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(131, 168, 194, 0.45)';
        ctx.fillRect(4, 3, 16, 19);
      }
    }
  } else {
    drawBoss24(bossCv, sObj, battle.bossStage, battle.bossFreezeTimer > 0);
  }

  const m = getComboMult();
  const bTurnDmg = document.getElementById('bTurnDmg');
  const bTurnHeal = document.getElementById('bTurnHeal');
  const bTurnShield = document.getElementById('bTurnShield');
  const bTurnCombo = document.getElementById('bTurnCombo');

  if (bTurnDmg) bTurnDmg.textContent = String(Math.round(battle.turnDmg * m));
  if (bTurnHeal) bTurnHeal.textContent = String(battle.turnHeal);
  if (bTurnShield) bTurnShield.textContent = String(battle.turnShield);
  if (bTurnCombo) bTurnCombo.textContent = `x${m.toFixed(1)}`;

  const g = Math.round(battle.skillGauge);
  const bSkillName = document.getElementById('bSkillName');
  const bSkillPct = document.getElementById('bSkillPct');
  const bSkillFill = document.getElementById('bSkillFill');
  const skBtn = document.getElementById('btnClassSkill') as HTMLButtonElement | null;

  if (bSkillName) bSkillName.textContent = cls.activeName;
  if (bSkillPct) bSkillPct.textContent = `${g}%`;
  if (bSkillFill) bSkillFill.style.width = `${g}%`;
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
    nextCtx.imageSmoothingEnabled = false;
    nextCtx.clearRect(0, 0, 32, 32);
    const tSec = performance.now() / 1000;
    if (phys.nxtPiece.kind === 'crash') {
      drawCrashOrbTile(nextCtx, 0, 0, 32, getDeckUnitId(phys.nxtPiece.slotIdx), tSec);
    } else if (phys.nxtPiece.kind === 'star_bomb') {
      drawStarBombTile(nextCtx, 0, 0, 32, tSec);
    } else {
      drawGridUnitTile(nextCtx, 0, 0, 32, getDeckUnitId(phys.nxtPiece.slotIdx));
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
    playBgm(isHighStage ? 'battle' : 'battle_calm', { crossfade: true, rate: 1.0 });
  }
}

export function startPvpBattle(opponent: PvpHeroProfile): void {
  const sObj = pvpProfileToStageDef(opponent);
  battle.pvpOpponent = opponent;
  battle.pvpStageObj = sObj;
  launchBattleInternal(sObj);
}

export function startBattle(stageId: number): void {
  battle.pvpOpponent = null;
  battle.pvpStageObj = null;
  const sObj = STAGES.find(s => s.id === stageId) || STAGES[0];
  launchBattleInternal(sObj);
}

function launchBattleInternal(sObj: StageDef): void {
  ensureAudio();
  SFX.click();
  const st = getPlayerStats();

  battle.active = true;
  battle.stageId = sObj.id;
  battle.phase = 'PUZZLE';
  battle.playerMaxHp = st.maxHp;
  battle.playerHp = st.maxHp;
  battle.playerAtk = st.atk;
  battle.playerDef = st.def;
  battle.playerMag = st.mag;
  battle.playerCrit = st.crit;
  battle.playerCritMult = st.critMult;
  battle.playerSpd = st.spd;
  battle.playerAtb = 15; // Small headstart!
  battle.playerHasteTimer = 0;
  battle.playerSlowTimer = 0;
  battle.playerShield = 0;
  battle.playerStage = 0;

  battle.bossMaxHp = sObj.hp;
  battle.bossHp = sObj.hp;
  battle.bossAtk = sObj.atk;
  battle.bossSpd = sObj.atbSpeed;
  battle.bossAtb = 0;
  battle.bossShield = 0;
  battle.bossStage = 0;
  battle.bossFrozen = false;
  battle.bossFreezeTimer = 0;
  battle.bossChillTimer = 0;
  battle.bossIntentIdx = 0;

  battle.skillGauge = 35;
  battle.swing = false;
  battle.dropsUsed = 0;
  battle.turnDmg = 0;
  battle.turnHeal = 0;
  battle.turnShield = 0;
  battle.turnCombo = 0;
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
    for (const bid of save.activeBuffs) {
      if (bid === 'buff_cocoa') {
        battle.skillGauge = Math.min(100, battle.skillGauge + 35);
        battle.playerShield += 25;
      } else if (bid === 'buff_haste') {
        battle.playerHasteTimer = Math.max(battle.playerHasteTimer, 8.0);
      } else if (bid === 'buff_crit') {
        battle.playerCrit = Math.min(90, battle.playerCrit + 15);
      } else if (bid === 'buff_royal') {
        battle.playerAtk = Math.round(battle.playerAtk * 1.2);
        battle.playerShield += 40;
        battle.playerHasteTimer = Math.max(battle.playerHasteTimer, 10.0);
      }
    }
    save.activeBuffs = [];
    persistSave();
  }

  clearStageSplatter();
  battle.tutorialPaused = true; // Pause ATB & drops during preload + READY... FIGHT!
  battleStartTime = performance.now();
  battleCombosStart = save.questStats?.combos || 0;

  playBgm(sObj.isBoss || sObj.zone >= 4 ? 'battle' : 'battle_calm');
  showScreen('battleScreen');

  setTimeout(() => {
    resizeBattleCanvas();
    resetGrid();
    spawnTurnEnemyObstacles(sObj.id, true);
    updateBattleHUD();
    const story = getPreBattleStory(sObj.id, save.name);
    if (story) {
      playStorySequence(story.id, story.steps, () => {
        if (battle.active) void runReadyFightIntro(sObj);
      });
    } else {
      void runReadyFightIntro(sObj);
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
    preloadSprite(getCutInAssetPath(save.classId, 0)),
    preloadSprite(oppCutInPath)
  ]);

  if (ov && sub && main) {
    sub.textContent = battle.pvpOpponent
      ? `⚔️ PVP ARENA • VS ${battle.pvpOpponent.name} (ELO ${battle.pvpOpponent.rating})`
      : `STAGE ${sObj.id} • VS ${sObj.boss}`;
    main.textContent = 'READY...';
    main.classList.remove('rf-fight');
    ov.classList.add('show');
    SFX.ready();
  }

  // Wait for both preload (capped at 750ms) and the READY dramatic beat
  await Promise.race([preloadPromise, sleep(750)]);
  await sleep(550);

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
    SFX.fight();
  }

  await sleep(520);
  ov?.classList.remove('show');
  if (!battle.active) return;

  if (!save.seenTutorial) {
    handleTutorialEvent('start');
  } else {
    tutorialStep = -1;
    battle.tutorialPaused = false;
    renderTutorialCoach();
  }
}

export function handleWin(sObj: StageDef): void {
  battle.active = false;
  SFX.win();
  const isPvp = !!battle.pvpOpponent;
  const opp = battle.pvpOpponent;
  const hpPct = battle.playerHp / battle.playerMaxHp;
  const stars = hpPct > 0.65 ? 3 : hpPct > 0.3 ? 2 : 1;
  if (!isPvp) {
    save.stars[sObj.id] = Math.max(save.stars[sObj.id] || 0, stars);
  }
  if (!save.questStats) save.questStats = { wins: 0, combos: 0 };
  save.questStats.wins++;

  const pvpResult = isPvp && opp ? recordPvpMatchResult(opp, true) : null;

  const gateLv = save.facilities?.gate || 1;
  const gateMult = gateLv >= 3 ? 1.3 : gateLv === 2 ? 1.15 : 1.0;
  const rewardCoins = isPvp ? sObj.coins + (pvpResult && pvpResult.streak >= 3 ? 35 : 0) : Math.round(sObj.coins * gateMult);

  // Roll a guaranteed Loot Drop so every victory feels exciting!
  const lootPool: { label: string; apply: () => void }[] = [
    {
      label: '🎁 ดรอป: โกโก้อุ่นพาสเทล (พร้อมใช้ด่านหน้า!)',
      apply: () => {
        if (!save.activeBuffs.includes('buff_cocoa')) save.activeBuffs.push('buff_cocoa');
        else save.coins += 35;
      }
    },
    {
      label: '🎁 ดรอป: น้ำยาเร่ง ATB (พร้อมใช้ด่านหน้า!)',
      apply: () => {
        if (!save.activeBuffs.includes('buff_haste')) save.activeBuffs.push('buff_haste');
        else save.coins += 45;
      }
    },
    {
      label: `🎁 ดรอป: ถุงเหรียญรางวัล (+${35 + (isPvp ? (opp?.level || 1) * 8 : sObj.id * 12)}G)`,
      apply: () => {
        save.coins += 35 + (isPvp ? (opp?.level || 1) * 8 : sObj.id * 12);
      }
    },
    {
      label: '🎁 ดรอป: ผลึกเพชรหิมะบริสุทธิ์ (+1 เพชร)',
      apply: () => {
        save.gems += 1;
      }
    }
  ];
  const loot = lootPool[Math.floor(Math.random() * lootPool.length)];
  loot.apply();

  save.coins += rewardCoins;
  save.gems += sObj.gems;
  const prevLv = save.level;
  save.xp += sObj.xp;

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
  const timeTxt = mins > 0 ? `${mins}น. ${secs}วิ` : `${secs} วินาที`;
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
      ? `🏆 ชนะ PvP: ${opp.name}!`
      : lvUp
        ? `★ LEVEL UP! LV.${prevLv} → LV.${save.level}`
        : `ชนะด่าน ${sObj.id}: ${sObj.boss}!`;
  }
  if (winRewards) {
    const eloRow = pvpResult
      ? `<div class="win-summary-row" style="background:rgba(223,185,110,0.22); padding:3px 6px; border-radius:2px;">
          <span>🏆 อันดับ PvP ELO</span>
          <b style="color:var(--sage-d);">${pvpResult.oldRating} → ${pvpResult.newRating} (+${pvpResult.delta})${pvpResult.streak >= 2 ? ` 🔥x${pvpResult.streak}` : ''}</b>
        </div>`
      : '';
    winRewards.innerHTML = `
      ${eloRow}
      <div class="win-summary-row"><span>⏱️ เวลาสู้: <b>${timeTxt}</b></span><span>💥 คอมโบ: <b>${combosDone} ครั้ง</b> • HP <b>${Math.round(hpPct * 100)}%</b></span></div>
      <div class="win-summary-row"><span>💰 เหรียญรางวัล</span><b style="color:var(--gold-d);">+${rewardCoins}G ${!isPvp && gateLv > 1 ? `(ประตู LV.${gateLv})` : ''}</b></div>
      <div class="win-summary-row"><span>💎 เพชรหิมะ</span><b style="color:var(--frost-d);">+${sObj.gems} เพชร</b></div>
      <div class="win-summary-row"><span>✨ ค่าประสบการณ์ (LV.${save.level})</span><b style="color:var(--sage-d);">+${sObj.xp} XP (${save.xp}/${xpToNext(save.level)})</b></div>
      <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${xpPct}%; background-color:var(--sage);"></div></div>
      <div class="win-loot-pill">${loot.label}</div>
    `;
  }

  uiFlags.nextStagePerk = null;
  if (winPerks) {
    winPerks.innerHTML = PERKS.map(p =>
      `<button class="perk-btn" onclick="pickPerk('${p.id}', this)">${p.label}</button>`
    ).join('');
  }
  if (nextBtn) {
    if (isPvp) {
      nextBtn.style.display = 'inline-flex';
      nextBtn.textContent = '🏆 กลับลาน PvP';
    } else {
      nextBtn.style.display = sObj.id < STAGES.length ? 'inline-flex' : 'none';
      nextBtn.textContent = 'ด่านถัดไป';
    }
  }
  if (!isPvp && sObj.id === FINAL_STAGE_ID) {
    save.clearedCampaign = true;
    persistSave();
    const totalStars = Object.values(save.stars || {}).reduce((acc, v) => acc + v, 0);
    playStorySequence(
      null,
      getEndingStory(save.name, totalStars, save.level, save.questStats?.wins || 1),
      () => {
        document.getElementById('winModal')?.classList.add('open');
        hydrateAllIcons();
      }
    );
  } else {
    document.getElementById('winModal')?.classList.add('open');
    hydrateAllIcons();
  }
}

export function pickPerk(id: string, el: HTMLElement): void {
  SFX.click();
  uiFlags.nextStagePerk = id;
  document.querySelectorAll('.perk-btn').forEach(b => b.classList.remove('picked'));
  el.classList.add('picked');
}

export function handleLose(reason: string): void {
  battle.active = false;
  SFX.lose();
  const loseReason = document.getElementById('loseReason');
  if (battle.pvpOpponent) {
    const res = recordPvpMatchResult(battle.pvpOpponent, false);
    if (loseReason) {
      loseReason.textContent = `${reason} • PvP ELO: ${res.oldRating} → ${res.newRating} (${res.delta})`;
    }
  } else if (loseReason) {
    loseReason.textContent = reason;
  }
  document.getElementById('loseModal')?.classList.add('open');
}

export function winGoLobby(): void {
  document.getElementById('winModal')?.classList.remove('open');
  document.getElementById('loseModal')?.classList.remove('open');
  if (battle.pvpOpponent) {
    battle.pvpOpponent = null;
    battle.pvpStageObj = null;
    showScreen('pvpScreen');
  } else {
    showScreen('lobbyScreen');
  }
}

export function winNext(): void {
  document.getElementById('winModal')?.classList.remove('open');
  if (battle.pvpOpponent) {
    battle.pvpOpponent = null;
    battle.pvpStageObj = null;
    showScreen('pvpScreen');
  } else {
    startBattle(Math.min(STAGES.length, battle.stageId + 1));
  }
}

export function loseRestart(): void {
  document.getElementById('loseModal')?.classList.remove('open');
  if (battle.pvpOpponent) {
    startPvpBattle(battle.pvpOpponent);
  } else {
    startBattle(battle.stageId);
  }
}

export function retreatToLobby(): void {
  if (battle.phase !== 'ACTION' && battle.phase !== 'RESOLVING') {
    battle.active = false;
    if (battle.pvpOpponent) {
      battle.pvpOpponent = null;
      battle.pvpStageObj = null;
      showScreen('pvpScreen');
    } else {
      showScreen('lobbyScreen');
    }
  }
}

export function initBattleInputs(): void {
  registerHudUpdater(updateBattleHUD);
  registerActionTrigger(() => void runPlayerAction());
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

  canvas.addEventListener('pointerdown', e => {
    if (!battle.active || battle.phase !== 'PUZZLE') return;
    ensureAudio();
    phys.isDown = true;
    phys.hoverCol = getColFromEvent(e);
  });

  canvas.addEventListener('pointermove', e => {
    if (battle.active && battle.phase === 'PUZZLE') {
      phys.hoverCol = getColFromEvent(e);
    }
  });

  window.addEventListener('pointerup', () => {
    if (!phys.isDown) return;
    phys.isDown = false;
    if (!battle.active || battle.phase !== 'PUZZLE' || battle.tutorialPaused || phys.dropCD > 0) return;
    void dropPieceInColumn(phys.hoverCol);
  });

  window.addEventListener('resize', () => {
    if (battle.active) resizeBattleCanvas();
  });
}

export function tickBattle(dt: number): void {
  if (!battle.active) return;
  if (phys.dropCD > 0) phys.dropCD -= dt;
  if (phys.canvasShake > 0) phys.canvasShake *= Math.pow(0.015, dt);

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

    // Real-Time ATB Ticker (PAUSED when interactive Tutorial Modal is open!)
    if (battle.phase === 'PUZZLE' && !battle.tutorialPaused) {
      if (battle.playerHasteTimer > 0) battle.playerHasteTimer = Math.max(0, battle.playerHasteTimer - dt);
      if (battle.playerSlowTimer > 0) battle.playerSlowTimer = Math.max(0, battle.playerSlowTimer - dt);

      const pMult = (battle.playerHasteTimer > 0 ? 1.35 : 1.0) * (battle.playerSlowTimer > 0 ? 0.65 : 1.0);
      // Gentle base pace early (~8-10s full bar depending on class/gear SPD)
      battle.playerAtb = Math.min(100, battle.playerAtb + battle.playerSpd * 0.72 * pMult * dt);

      if (battle.bossFreezeTimer > 0) {
        battle.bossFreezeTimer = Math.max(0, battle.bossFreezeTimer - dt);
        battle.bossFrozen = battle.bossFreezeTimer > 0;
        if (battle.bossFreezeTimer === 0) updateBattleHUD();
      } else {
        if (battle.bossChillTimer > 0) battle.bossChillTimer = Math.max(0, battle.bossChillTimer - dt);
        // Late-fight enrage: when Boss HP < 35%, Boss ATB speeds up +35%!
        const enrageMult = battle.bossHp / battle.bossMaxHp < 0.35 ? 1.35 : 1.0;
        const chillMult = battle.bossChillTimer > 0 ? 0.65 : 1.0;
        battle.bossAtb = Math.min(100, battle.bossAtb + battle.bossSpd * enrageMult * chillMult * dt);
      }

      updateAtbBarsOnly();

      if (battle.playerAtb >= 100 && hasChargedPuzzleAction()) {
        void runPlayerAction();
      } else if (battle.bossAtb >= 100) {
        void runBossAction();
      }
    }
  }
  renderBattleCanvas(performance.now() / 1000);
}
