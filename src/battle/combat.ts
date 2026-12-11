import { SFX } from '../audio/sfx';
import { STAGES, type StageDef } from '../data/itemsAndStages';
import { CLASSES, RACES } from '../data/racesAndClasses';
import { drawHero24 } from '../graphics/heroRenderer';
import { sleep } from '../graphics/pixelPrimitives';
import { playCutIn, spawnPixelSplatter, spawnStageSplatter } from '../graphics/splatterFx';
import { save } from '../state/saveStore';
import { showToast } from '../ui/screenManager';
import {
  battle,
  canvasToAppPt,
  getComboMult,
  notifyHudUpdate,
  phys,
  resizeBattleCanvas,
  spawnBody,
  spawnFloat,
  spawnFlyOrb,
  spawnParticles,
  triggerAppShake
} from './physics';

export interface CombatCallbacks {
  onBeginTurn: () => void;
  onWin: (stage: StageDef) => void;
  onLose: (reason: string) => void;
}

let callbacks: CombatCallbacks | null = null;
export function registerCombatCallbacks(cb: CombatCallbacks): void {
  callbacks = cb;
}

export function getAbStage(hp: number, max: number): number {
  const p = hp / max;
  return p > 0.66 ? 0 : p > 0.33 ? 1 : 2;
}

export function triggerAttackEarly(): void {
  if (battle.phase === 'PUZZLE' && battle.dropsUsed > 0) {
    void runActionPhase();
  }
}

export async function showArmorBreak(who: 'player' | 'boss', stage: number, sObj: StageDef): Promise<void> {
  SFX.armorBreak();
  const appEl = document.getElementById('app');
  const appW = appEl ? appEl.offsetWidth : 380;
  spawnPixelSplatter(who === 'boss' ? appW * 0.72 : appW * 0.28, 135, 3);
  spawnStageSplatter(who === 'boss' ? 'boss' : 'hero', 4);
  const race = RACES.find(r => r.id === save.raceId) || RACES[0];
  const line = who === 'player' ? race.lines[stage] : sObj.lines[stage];

  await playCutIn({
    who: who === 'boss' ? 'boss' : 'hero',
    stageObj: sObj,
    abStage: stage,
    isSkill: false,
    theme: who === 'boss' ? 'break_boss' : 'break_hero',
    title: `ARMOR BREAK! Lv.${stage + 1}`,
    sub: line
  });

  const bub = document.getElementById(who === 'player' ? 'bPlayerBubble' : 'bBossBubble');
  if (bub) {
    bub.textContent = line;
    bub.classList.add('show');
  }
  notifyHudUpdate();
  await sleep(750);
  bub?.classList.remove('show');
}

export async function runActionPhase(): Promise<void> {
  battle.phase = 'ACTION';
  const stageEl = document.getElementById('battleStage');
  const veil = document.getElementById('dimVeil');
  const banner = document.getElementById('cutinBanner');
  const flashEl = document.getElementById('critFlash');
  const sObj = STAGES.find(s => s.id === battle.stageId) || STAGES[0];

  veil?.classList.add('active');
  stageEl?.classList.add('spotlight');
  resizeBattleCanvas();

  if (banner) {
    banner.textContent = 'COMBAT PHASE!';
    banner.classList.add('show');
  }
  await sleep(440);
  banner?.classList.remove('show');
  await sleep(160);

  // Beat 1: Support Buffs (Heal & Shield)
  if (battle.turnHeal > 0 || battle.turnShield > 0) {
    if (battle.turnHeal > 0) {
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + battle.turnHeal);
      battle.playerStage = getAbStage(battle.playerHp, battle.playerMaxHp);
      spawnFloat(`+${battle.turnHeal} HP`, false, 'dmg-heal');
      SFX.orbArrive(780);
    }
    if (battle.turnShield > 0) {
      battle.playerShield += battle.turnShield;
      spawnFloat(`+${battle.turnShield} DEF`, false, 'dmg-shield');
    }
    notifyHudUpdate();
    await sleep(480);
  }

  // Beat 2: Weighted Multi-Hit Attack Sequence
  const mult = getComboMult();
  const baseTotal = Math.max(battle.playerAtk, Math.round(battle.turnDmg * mult));
  const hits = Math.min(4, Math.max(1, battle.turnCombo));
  const pWrap = document.getElementById('bPlayerWrap');
  const bWrap = document.getElementById('bBossWrap');
  const liveCritChance = Math.min(92, battle.playerCrit + battle.turnCritBonus + battle.turnCombo * 4 + (battle.dashRush ? 25 : 0));

  let rem = baseTotal;
  for (let h = 1; h <= hits; h++) {
    const isFinisher = h === hits;
    const rawHit = isFinisher ? rem : Math.max(1, Math.round((baseTotal * 0.52) / (hits - 1)));
    rem -= rawHit;

    const isCrit = Math.random() * 100 < (isFinisher ? liveCritChance + 10 : liveCritChance);
    const isHeavy = isCrit || (isFinisher && hits >= 2);
    const finalDmg = isCrit ? Math.round(rawHit * battle.playerCritMult) : rawHit;

    // 1) Wind-up
    if (pWrap) pWrap.className = 'fighter-slot ' + (isHeavy ? 'windup-p-heavy' : 'windup-p');
    if (isHeavy) SFX.windup();
    await sleep(isHeavy ? 270 : 145);

    // 2) Strike Lunge
    if (pWrap) pWrap.className = 'fighter-slot ' + (isHeavy ? 'strike-p-heavy' : 'strike-p');
    battle.swing = true;
    drawHero24(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: true });
    await sleep(isHeavy ? 115 : 95);

    // 3) Impact + Hit-Stop
    const appW = document.getElementById('app')?.offsetWidth || 380;
    if (isCrit) {
      SFX.crit();
      if (flashEl) {
        flashEl.classList.remove('active');
        void flashEl.offsetWidth;
        flashEl.classList.add('active');
      }
      triggerAppShake(true);
      if (bWrap) bWrap.className = 'fighter-slot recoil-heavy';
      spawnFloat(`CRIT! -${finalDmg}`, true, 'dmg-crit');
      spawnPixelSplatter(appW * 0.72, 130, 3);
      spawnStageSplatter('boss', 3);
    } else if (isHeavy) {
      SFX.boom();
      triggerAppShake(true);
      if (bWrap) bWrap.className = 'fighter-slot recoil-heavy';
      spawnFloat(`-${finalDmg}!`, true, save.classId === 'frost' ? 'dmg-magic' : 'dmg-heavy');
      spawnPixelSplatter(appW * 0.72, 130, 2);
      spawnStageSplatter('boss', 2);
    } else {
      SFX.hit(h);
      triggerAppShake(false);
      if (bWrap) bWrap.className = 'fighter-slot recoil-light';
      spawnFloat(`-${finalDmg}`, true, save.classId === 'frost' ? 'dmg-magic' : 'dmg-normal');
      spawnStageSplatter('boss', 1);
    }

    battle.bossHp = Math.max(0, battle.bossHp - finalDmg);
    notifyHudUpdate();

    await sleep(isCrit ? 260 : isHeavy ? 190 : 105);

    // 4) Recovery
    battle.swing = false;
    if (pWrap) pWrap.className = 'fighter-slot';
    drawHero24(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: false });
    await sleep(isHeavy ? 320 : 190);
    if (bWrap) bWrap.className = 'fighter-slot';

    if (battle.bossHp <= 0) break;
  }

  const newBStage = getAbStage(battle.bossHp, battle.bossMaxHp);
  if (battle.bossHp > 0 && newBStage > battle.bossStage) {
    battle.bossStage = newBStage;
    await showArmorBreak('boss', newBStage, sObj);
  } else {
    await sleep(320);
  }

  if (battle.bossHp <= 0) {
    stageEl?.classList.remove('spotlight');
    veil?.classList.remove('active');
    callbacks?.onWin(sObj);
    return;
  }

  // Beat 3: Boss Turn
  if (battle.bossFrozen) {
    spawnFloat('FROZEN!', true, 'dmg-shield');
    battle.bossFrozen = false;
    notifyHudUpdate();
    await sleep(620);
  } else {
    const bdmg = Math.max(5, Math.round(battle.bossAtk * (1 - CLASSES[save.classId].dmgReduce)) - Math.floor(battle.playerDef * 0.5));
    if (bWrap) bWrap.className = 'fighter-slot windup-b';
    SFX.windup();
    await sleep(320);

    if (bWrap) bWrap.className = 'fighter-slot strike-b';
    SFX.bossHit();
    await sleep(130);

    if (pWrap) pWrap.className = 'fighter-slot recoil-p';
    triggerAppShake(true);
    let left = bdmg;
    if (battle.playerShield > 0) {
      const abs = Math.min(battle.playerShield, left);
      battle.playerShield -= abs;
      left -= abs;
    }
    battle.playerHp = Math.max(0, battle.playerHp - left);
    if (left > 0) {
      const appW = document.getElementById('app')?.offsetWidth || 380;
      spawnPixelSplatter(appW * 0.28, 130, 2);
      spawnStageSplatter('hero', 2);
    }
    spawnFloat(left > 0 ? `-${left}` : 'BLOCK!', false, left > 0 ? 'dmg-boss' : 'dmg-shield');
    notifyHudUpdate();

    await sleep(230);
    if (bWrap) bWrap.className = 'fighter-slot';
    await sleep(220);
    if (pWrap) pWrap.className = 'fighter-slot';

    const newPStage = getAbStage(battle.playerHp, battle.playerMaxHp);
    if (battle.playerHp > 0 && newPStage > battle.playerStage) {
      battle.playerStage = newPStage;
      await showArmorBreak('player', newPStage, sObj);
    } else {
      await sleep(280);
    }

    for (let k = 0; k < sObj.iceDrops; k++) {
      spawnBody(35 + Math.random() * (phys.cw - 70), phys.dangerY + 12, 0, true);
    }
  }

  const ov = phys.bodies.filter(b => b.age > 0.6 && b.y - b.r < phys.dangerY);
  if (ov.length > 0 && battle.playerHp > 0) {
    battle.playerHp = Math.max(0, battle.playerHp - 15);
    spawnFloat('OVERFLOW -15', false, 'dmg-boss');
    phys.bodies = phys.bodies.filter(b => !(b.age > 0.6 && b.y - b.r < phys.dangerY + 18));
    notifyHudUpdate();
    await sleep(380);
  }

  if (battle.playerHp <= 0) {
    stageEl?.classList.remove('spotlight');
    veil?.classList.remove('active');
    callbacks?.onLose('HP ของคุณหมดลงแล้ว!');
    return;
  }

  stageEl?.classList.remove('spotlight');
  veil?.classList.remove('active');
  callbacks?.onBeginTurn();
  resizeBattleCanvas();
}

export async function useClassSkill(): Promise<void> {
  if (battle.phase !== 'PUZZLE' || battle.skillGauge < 100) return;
  battle.skillGauge = 0;
  battle.phase = 'CUTIN';
  notifyHudUpdate();
  SFX.craft();

  const c = save.classId;
  const cls = CLASSES[c];

  await playCutIn({
    who: 'hero',
    abStage: battle.playerStage,
    isSkill: true,
    theme: c,
    title: `${cls.activeName.toUpperCase()}!`,
    sub: cls.th
  });
  battle.phase = 'PUZZLE';

  if (c === 'striker') {
    battle.dashRush = true;
    spawnBody(phys.cw * 0.5, phys.dangerY + 10, 3, false);
    spawnFlyOrb(phys.cw * 0.5, phys.ch * 0.5, 'bTurnDmgWrap', '#dfb96e', '#ad8942', 'ATK+35% CRIT+25%', 860, 0);
    showToast('Dash Rush! เสกยูนิตขั้น 3 + ดาเมจ +35% + CRIT +25%');
  } else if (c === 'vanguard') {
    const ice = phys.bodies.filter(b => b.isIce);
    const low = phys.bodies.filter(b => !b.isIce).sort((a, b) => a.tier - b.tier).slice(0, 3);
    const set = new Set([...ice, ...low].map(u => u.id));
    let cnt = 0;
    phys.bodies = phys.bodies.filter(u => {
      if (set.has(u.id)) {
        spawnParticles(u.x, u.y, '#dfb96e', 12);
        cnt++;
        return false;
      }
      return true;
    });
    const smashDmg = cnt * 32 + battle.playerAtk * 2;
    battle.turnDmg += smashDmg;
    battle.turnShield += 30;
    const appPt = canvasToAppPt(phys.cw * 0.5, phys.ch * 0.5);
    spawnPixelSplatter(appPt.x, appPt.y, 3);
    spawnFlyOrb(phys.cw * 0.5, phys.ch * 0.5, 'bTurnDmgWrap', '#cf7278', '#9c4d54', `+${smashDmg} ATK`, 680, 0);
    spawnFlyOrb(phys.cw * 0.5, phys.ch * 0.5, 'bTurnShieldWrap', '#83a8c2', '#567a94', '+30 DEF', 740, 100);
    showToast(`Gift Smash! ทุบ ${cnt} ชิ้น + โล่ 30`);
  } else if (c === 'frost') {
    const mDmg = battle.playerMag * 4;
    battle.bossFrozen = true;
    battle.turnDmg += mDmg;
    spawnFlyOrb(phys.cw * 0.5, phys.ch * 0.5, 'bBossWrap', '#83a8c2', '#567a94', 'FREEZE!', 640, 0);
    spawnFlyOrb(phys.cw * 0.5, phys.ch * 0.5, 'bTurnDmgWrap', '#a58fbc', '#77628f', `+${mDmg} MAG`, 760, 110);
    showToast(`Frozen Time! แช่แข็งบอส + เวท ${mDmg}`);
  } else if (c === 'cleric') {
    const heal = Math.round(battle.playerMaxHp * 0.35);
    battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
    battle.playerStage = Math.max(0, battle.playerStage - 1);
    phys.bodies = phys.bodies.filter(u => !u.isIce);
    spawnFlyOrb(phys.cw * 0.5, phys.ch * 0.5, 'bPlayerWrap', '#7ea890', '#537a64', `+${heal} HP`, 820, 0);
    showToast(`Warm Milk! ฮีล +${heal} + ซ่อมชุด + ล้างน้ำแข็ง`);
  }
  notifyHudUpdate();
}
