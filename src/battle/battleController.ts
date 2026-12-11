import { ensureAudio, playBgm, SFX } from '../audio/sfx';
import { PERKS, STAGES, type StageDef } from '../data/itemsAndStages';
import { CLASSES } from '../data/racesAndClasses';
import { getUnitById, getUnitPower } from '../data/units';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { drawCrashOrbTile, drawGridUnitTile, drawStarBombTile } from '../graphics/gridTileRenderer';
import { drawHero24 } from '../graphics/heroRenderer';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { clearStageSplatter } from '../graphics/splatterFx';
import { getPlayerStats, persistSave, save, uiFlags, xpToNext } from '../state/saveStore';
import { showScreen } from '../ui/screenManager';
import { registerCombatCallbacks, runActionPhase } from './combat';
import {
  battle,
  COLS,
  dropPieceInColumn,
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

let tutorialStep = -1; // -1 = inactive/dismissed, 0..4 = active coaching steps

const TUTORIAL_STEPS: { title: string; body: string }[] = [
  {
    title: 'สอนเล่น (1/5): สะสมยูนิตเป็นก้อนใหญ่',
    body: 'แตะคอลัมน์เพื่อหย่อน! วางยูนิตชนิดเดียวกันติดกันเป็นก้อน <b>2×2</b> จะรวมเป็น <b>Power Block</b> ที่แรงขึ้นมาก'
  },
  {
    title: 'สอนเล่น (2/5): ลูกแก้วจุดชนวน (!)',
    body: 'ถือ <b>ลูกแก้ว (!)</b> อยู่! หย่อนให้ชนยูนิตสีเดียวกันเพื่อระเบิดทั้งกลุ่ม และทำให้แถวบนร่วงเป็น <b>โดมิโน</b>!'
  },
  {
    title: 'สอนเล่น (3/5): เกจพลัง & สีลูกพลัง',
    body: 'เยี่ยม! ลูกพลังที่ลอยขึ้นไปคือ <b>ส้ม=โจมตี • เขียว=ฮีล • ฟ้า=โล่ • ม่วง=เกจสกิล</b> หย่อนครบ 4 ลูกจะโจมตีบอสทันที'
  },
  {
    title: 'สอนเล่น (4/5): เคลียร์สิ่งกีดขวางศัตรู',
    body: 'ระเบิดข้างๆ <b>ผลึกน้ำแข็ง</b> (+14 โล่) • <b>ระเบิดนับถอยหลัง</b> (เด้งใส่บอส!) • <b>สไลม์เกราะ</b> (+เงิน & เกจสกิล)'
  },
  {
    title: 'สอนเล่น (5/5): ท่าไม้ตายประจำคลาส',
    body: 'เมื่อเกจม่วงเต็ม <b>100%</b> กดปุ่ม <b>SKILL</b> ด้านล่างเพื่อปล่อยท่าไม้ตายพลิกเกมได้เลย!'
  }
];

function renderTutorialCoach(): void {
  const box = document.getElementById('tutorialCoach');
  const titleEl = document.getElementById('tutStepTitle');
  const bodyEl = document.getElementById('tutStepBody');
  if (!box || !titleEl || !bodyEl) return;

  if (tutorialStep < 0 || tutorialStep >= TUTORIAL_STEPS.length) {
    box.classList.remove('show');
    return;
  }
  const st = TUTORIAL_STEPS[tutorialStep];
  titleEl.textContent = st.title;
  bodyEl.innerHTML = st.body;
  box.classList.add('show');
}

export function dismissBattleTutorial(): void {
  SFX.click();
  tutorialStep = -1;
  save.seenTutorial = true;
  persistSave();
  renderTutorialCoach();
}

export function openBattleTutorial(): void {
  SFX.click();
  tutorialStep = tutorialStep >= 0 ? (tutorialStep + 1) % TUTORIAL_STEPS.length : 0;
  renderTutorialCoach();
}

function handleTutorialEvent(ev: TutorialEvent): void {
  if (save.seenTutorial && tutorialStep < 0) return;

  if (ev === 'start') {
    tutorialStep = 0;
  } else if (ev === 'drop') {
    if (phys.curPiece.kind === 'crash' && tutorialStep < 1) {
      tutorialStep = 1;
    } else if (tutorialStep === 2) {
      tutorialStep = 3;
    } else if (tutorialStep === 3 && battle.dropsUsed >= 3) {
      tutorialStep = 4;
    }
  } else if (ev === 'detonate') {
    if (tutorialStep <= 1) {
      tutorialStep = 2;
    } else if (tutorialStep === 2) {
      tutorialStep = 3;
    }
  } else if (ev === 'skill_ready') {
    tutorialStep = 4;
  }
  renderTutorialCoach();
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

export function updateBattleHUD(): void {
  const sObj = STAGES.find(s => s.id === battle.stageId) || STAGES[0];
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
  if (bBossHpTxt) bBossHpTxt.textContent = `${battle.bossHp}/${battle.bossMaxHp}`;
  const bFilled = Math.ceil((battle.bossHp / battle.bossMaxHp) * 10);
  if (bBossHpSegs) bBossHpSegs.innerHTML = Array.from({ length: 10 }, (_, i) => `<div class="hp-seg ${i < bFilled ? 'on-b' : ''}"></div>`).join('');
  if (bBossAbPips) bBossAbPips.innerHTML = [0, 1, 2].map(i => `<div class="ab-pip ${i < battle.bossStage ? 'broken' : ''}"></div>`).join('');
  if (bBossIntent) bBossIntent.textContent = battle.bossFrozen ? 'FROZEN' : `ATK ${battle.bossAtk}`;

  drawHero24(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: battle.swing });
  drawBoss24(document.getElementById('bBossCanvas') as HTMLCanvasElement | null, sObj, battle.bossStage, battle.bossFrozen);

  const bDropsLbl = document.getElementById('bDropsLbl');
  const bDropOrbs = document.getElementById('bDropOrbs');
  if (bDropsLbl) bDropsLbl.textContent = `DROPS ${battle.dropsLeft}/${battle.maxDrops}`;
  if (bDropOrbs) bDropOrbs.innerHTML = Array.from({ length: battle.maxDrops }, (_, i) => `<div class="drop-orb ${i >= battle.dropsLeft ? 'used' : ''}"></div>`).join('');

  const m = getComboMult();
  const bTurnDmg = document.getElementById('bTurnDmg');
  const bTurnHeal = document.getElementById('bTurnHeal');
  const bTurnShield = document.getElementById('bTurnShield');
  const bTurnCombo = document.getElementById('bTurnCombo');
  const btnAttackNow = document.getElementById('btnAttackNow') as HTMLButtonElement | null;

  if (bTurnDmg) bTurnDmg.textContent = String(Math.round(battle.turnDmg * m));
  if (bTurnHeal) bTurnHeal.textContent = String(battle.turnHeal);
  if (bTurnShield) bTurnShield.textContent = String(battle.turnShield);
  if (bTurnCombo) bTurnCombo.textContent = `x${m.toFixed(1)}`;
  if (btnAttackNow) btnAttackNow.disabled = battle.phase !== 'PUZZLE' || battle.dropsUsed === 0;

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

  updateHeldUnitBar();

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

export function beginTurn(): void {
  battle.phase = 'PUZZLE';
  battle.maxDrops = 4;
  battle.dropsLeft = 4;
  battle.dropsUsed = 0;
  battle.turnDmg = 0;
  battle.turnHeal = 0;
  battle.turnShield = 0;
  battle.turnCombo = 0;
  battle.turnCritBonus = 0;
  battle.dashRush = false;
  battle.settleTimer = 0;
  battle.turnCount++;
  updateBattleHUD();
}

export function startBattle(stageId: number): void {
  ensureAudio();
  SFX.click();
  const sObj = STAGES.find(s => s.id === stageId) || STAGES[0];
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
  battle.playerShield = 0;
  battle.playerStage = 0;
  battle.bossMaxHp = sObj.hp;
  battle.bossHp = sObj.hp;
  battle.bossAtk = sObj.atk;
  battle.bossStage = 0;
  battle.bossFrozen = false;
  battle.skillGauge = 35;
  battle.swing = false;
  battle.turnCount = 0;

  if (uiFlags.nextStagePerk) {
    const pk = PERKS.find(p => p.id === uiFlags.nextStagePerk);
    if (pk) pk.apply(battle);
    uiFlags.nextStagePerk = null;
  }

  clearStageSplatter();
  playBgm(sObj.id >= 4 ? 'boss' : 'battle');
  showScreen('battleScreen');
  setTimeout(() => {
    resizeBattleCanvas();
    resetGrid();
    spawnTurnEnemyObstacles(sObj.id, true);
    beginTurn();
    if (!save.seenTutorial) {
      handleTutorialEvent('start');
    } else {
      tutorialStep = -1;
      renderTutorialCoach();
    }
  }, 20);
}

export function handleWin(sObj: StageDef): void {
  battle.active = false;
  SFX.win();
  const hpPct = battle.playerHp / battle.playerMaxHp;
  const stars = hpPct > 0.65 ? 3 : hpPct > 0.3 ? 2 : 1;
  save.stars[sObj.id] = Math.max(save.stars[sObj.id] || 0, stars);
  save.coins += sObj.coins;
  save.gems += sObj.gems;
  save.xp += sObj.xp;

  let lvUp = false;
  while (save.xp >= xpToNext(save.level)) {
    save.xp -= xpToNext(save.level);
    save.level++;
    lvUp = true;
  }
  persistSave();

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
  if (winTitle) winTitle.textContent = lvUp ? `LEVEL UP! LV.${save.level}` : `ชนะด่าน ${sObj.id}!`;
  if (winRewards) winRewards.textContent = `+${sObj.coins} เหรียญ  •  +${sObj.gems} เพชร  •  +${sObj.xp} XP`;

  uiFlags.nextStagePerk = null;
  if (winPerks) {
    winPerks.innerHTML = PERKS.map(p =>
      `<button class="perk-btn" onclick="pickPerk('${p.id}', this)">${p.label}</button>`
    ).join('');
  }
  if (nextBtn) nextBtn.style.display = sObj.id < STAGES.length ? 'inline-flex' : 'none';
  document.getElementById('winModal')?.classList.add('open');
  hydrateAllIcons();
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
  if (loseReason) loseReason.textContent = reason;
  document.getElementById('loseModal')?.classList.add('open');
}

export function winGoLobby(): void {
  document.getElementById('winModal')?.classList.remove('open');
  document.getElementById('loseModal')?.classList.remove('open');
  showScreen('lobbyScreen');
}

export function winNext(): void {
  document.getElementById('winModal')?.classList.remove('open');
  startBattle(Math.min(STAGES.length, battle.stageId + 1));
}

export function loseRestart(): void {
  document.getElementById('loseModal')?.classList.remove('open');
  startBattle(battle.stageId);
}

export function retreatToLobby(): void {
  if (battle.phase !== 'ACTION' && battle.phase !== 'RESOLVING') {
    battle.active = false;
    showScreen('lobbyScreen');
  }
}

export function initBattleInputs(): void {
  registerHudUpdater(updateBattleHUD);
  registerActionTrigger(() => void runActionPhase());
  registerTutorialHook(handleTutorialEvent);
  registerCombatCallbacks({
    onBeginTurn: beginTurn,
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
    if (!battle.active || battle.phase !== 'PUZZLE' || battle.dropsLeft <= 0) return;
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
    if (!battle.active || battle.phase !== 'PUZZLE' || battle.dropsLeft <= 0 || phys.dropCD > 0) return;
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
    ct.y -= 34 * dt;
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
  }
  renderBattleCanvas(performance.now() / 1000);
}
