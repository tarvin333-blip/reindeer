import { coffinIce, coffinSecs, dawnPower, dawnSecs } from '../data/highClass';
import { breathSecs, NAIL_POWER, starPower, veilShare, type HighNode } from '../data/highTree';
import { blocksInLight, formSkills, giftOrb, highUlt, nail, registerHighClass, startCoffin, startDawn } from './highClass';
import { STRIDE, swingPose } from '../graphics/strikerRig';
import { counterPower, thornPower } from '../data/skillTiers';
import { art, ironNow, keepLight, lightMax } from './classPower';
import { coldCrit } from '../data/classArts';
import { farmRun, grow } from '../data/farm';
import { CLASS_HIT, CLASS_MS } from '../graphics/classFx';
import { bodyRect } from '../graphics/bodyAnchor';
import { FALLING_STAR, SET_FX } from '../graphics/setFx';
import { anchorOf, burst, gather } from '../graphics/pixelParticles';
import { PAL } from '../graphics/pixelArtFx';
import { hasSpecial, SPECIAL_NEED, SPECIALS } from '../data/classSpecials';
import { cancelEnemyCast, classImpact, enemyCast } from '../graphics/bossFx';
import { FLASH_MS, powerFlash } from '../graphics/powerFlash';
import { castAura } from '../graphics/castFx';
import { afterStop, bookStage, stageTurn, stopMs, strikeStop, turnOf, type Blow } from '../graphics/stageClock';
import { CRUMBLE, crumble, crumbles } from '../graphics/deathFx';
import { CUT_GAP, PEAK, arrowShot, cuts, cutsHit, shots } from '../graphics/hitFx';
import { isChibi } from '../graphics/chibiBoss';
import { bumpQuest } from '../state/questState';
import { LANTERN_HEAL, cleansable } from './obstacleRules';
import { runSignatureHazard, tickColumnLocks } from './bossHazards';
import { LOCK } from '../data/raid';
import { raid, raidAtkMult, raidBlocks, raidUlt, registerRaidBlows } from './coopRaid';
import { SFX } from '../audio/sfx';
import { effectSound, weightOf } from '../audio/cues';
import type { BossIntent, StageDef } from '../data/itemsAndStages';
import { CLASSES, RACES } from '../data/racesAndClasses';
import { getUnitById } from '../data/units';
import { ICE_BOLT_HIT, STAR_BOLT_HIT, SMITE_MS, SMITE_HIT, JUDGE_HIT, JUDGE_GAP, JUDGE_MS, HOLY_MS, HOLY_HIT, DAWN_MS, DAWN_HIT, WARM_MS, WARM_HIT, warmMilkSplash, playStage, passiveStars, rankBurst, spawnCombatVfx, type CombatVfxType } from '../graphics/combatVfx';
import { EMBER_PCT, EMBER_S, REWIND_PCT, SET_COOLDOWN, SET_MIN_CLEAR, VEIL_S, type GearColor, type GearSetDef, type SetP2 } from '../data/gearSets';
import { fullSets, gearColorBonus, hasSetP2, resetSetState, setState } from './gearSetFx';
import { SKILLS, activeValue, passiveValue, skillLevel, type SkillDef, ultLevel } from '../data/skills';
import { ARCHER_ULT_MS, RAIN } from '../graphics/archerUlt';
import { HARVEST, REAPER_ULT_MS } from '../graphics/reaperUlt';
import { GEODE, GEODE_MS, JAWS, JAWS_MS, RAM, RAM_MS, WALL, WALL_MS } from '../graphics/goldEarth';
import { COLOSSUS, VANGUARD_ULT_MS, setShieldLanding, shieldLanding } from '../graphics/vanguardUlt';
import { CLOCK, FROST_STOP_MS, FROST_ULT_MS } from '../graphics/frostUlt';
import { BLIZZARD_HITS, BLIZZARD_MS, POLAR, POLAR_MS, polarWrap } from '../graphics/iceStorms';
import { holdFreezeFx, noCrystal } from '../graphics/freezeFx';
import { RUSH, STRIKER_ULT_MS } from '../graphics/strikerUlt';
import { ACT, drawBattleHero, heroCast, heroForceFrame } from '../graphics/heroSprites';
import { sleep } from '../graphics/pixelPrimitives';
import { playCutIn, spawnPixelSplatter, spawnStageSplatter } from '../graphics/splatterFx';
import { getProfileDeck } from '../online/pvpTypes';
import { isAdultMode, dev, save } from '../state/saveStore';
import { showToast } from '../ui/screenManager';
import { aimLock, giftStar } from './boardFlow';
import { castOnBoard, rearmBoard } from './boardSkills';
import { countRims, imbue, registerRimPay } from './classBlocks';
import { ICE_CHILL, ICE_CHILL_MAX, ICE_SHARDS, ICE_ULT_FREEZE, STONE_CRUSH, STONE_SHIELD, STONE_THROW } from '../data/classBlocks';
import { archerArrowRain, clericSanctify, frostSnowfall, scytheReap, strikerXSlash, vanguardGroundPound } from './ultBoard';
import { staggerStars } from './boardFlow';
import {
  applyGravity,
  battle,
  spawnCanvasText,
  COLS,
  getActiveStageObj,
  dealt,
  emitTutorialEvent,
  setDealtMult,
  getComboMult,
  notifyHudUpdate,
  phys,
  ROWS,
  spawnFloat,
  spawnFlyOrb,
  spawnParticles,
  spawnTurnEnemyObstacles,
  tickEnemyBombTimers,
  spreadVines,
  ageObstacles,
  triggerAppShake
} from './physics';

/**
 * Motion-trail VFX for a lunge: a few fading, brightened copies of the fighter sprite left
 * behind along the strike path (reads as speed, like a smear frame).
 */
function spawnAfterimages(canvasId: string, count: number, everyMs: number): void {
  const src = document.getElementById(canvasId) as HTMLCanvasElement | null;
  const row = src?.closest('.fighters-row') as HTMLElement | null;
  if (!src || !row) return;
  for (let i = 0; i < count; i++) {
    window.setTimeout(() => {
      const rr = row.getBoundingClientRect();
      const r = src.getBoundingClientRect();
      if (!r.width) return;
      const g = document.createElement('canvas');
      g.width = src.width;
      g.height = src.height;
      g.getContext('2d')?.drawImage(src, 0, 0);
      g.className = 'px afterimage';
      g.style.left = `${r.left - rr.left}px`;
      g.style.top = `${r.top - rr.top}px`;
      g.style.width = `${r.width}px`;
      g.style.height = `${r.height}px`;
      row.appendChild(g);
      const reach = src.nextElementSibling as HTMLCanvasElement | null; // the swung weapon around the hero canvas
      if (reach?.classList.contains('hero-reach') && reach.style.display === 'block') {
        const t = g.cloneNode() as HTMLCanvasElement, q = reach.getBoundingClientRect();
        t.width = t.height = reach.width;
        t.getContext('2d')?.drawImage(reach, 0, 0);
        t.style.left = `${q.left - rr.left}px`;
        t.style.top = `${q.top - rr.top}px`;
        t.style.width = t.style.height = `${q.width}px`;
        row.appendChild(t);
        window.setTimeout(() => t.remove(), 260);
      }
      window.setTimeout(() => g.remove(), 260);
    }, i * everyMs);
  }
}

export interface CombatCallbacks {
  onWin: (stage: StageDef) => void;
  onLose: (reason: string) => void;
}

let callbacks: CombatCallbacks | null = null;
export function registerCombatCallbacks(cb: CombatCallbacks): void {
  callbacks = cb;
}

export function getCurrentBossIntent(): BossIntent {
  const sObj = getActiveStageObj();
  return sObj.intents[battle.bossIntentIdx % sObj.intents.length];
}

export function getAbStage(hp: number, max: number): number {
  const p = hp / max;
  return p > 0.66 ? 0 : p > 0.33 ? 1 : 2;
}

export function hasChargedPuzzleAction(): boolean {
  return battle.turnDmg > 0 || battle.turnHeal > 0 || battle.turnShield > 0;
}



const isDuel = (): boolean => !!battle.pvpOpponent || battle.liveDuel;

export async function showArmorBreak(who: 'player' | 'boss', stage: number, sObj: StageDef): Promise<void> {
  // LIVE duel: the other player's board keeps running, so never pause ours for an armor-break cut-in
  if (battle.liveDuel) { notifyHudUpdate(); return; }
  // PATCH 261 (user): an ordinary monster's armour just cracks, the fight never stops for it; the scene belongs to bosses and heroes
  // PATCH 328: a duel has two fighters' layers already and is played on two phones, so it has no cut-in scenes
  const scene = isAdultMode() && !isDuel() && !(who === 'boss' && crumbles(sObj, !!battle.pvpOpponent));
  if (!scene) SFX.armorBreak(); // with a cut-in it sounds when the armour bursts (splatterFx.ts)
  const appEl = document.getElementById('app');
  const appW = appEl ? appEl.offsetWidth : 380;
  spawnPixelSplatter(who === 'boss' ? appW * 0.72 : appW * 0.28, 135, stage >= 3 ? 5 : 3);
  spawnStageSplatter(who === 'boss' ? 'boss' : 'hero', stage >= 3 ? 6 : 4);
  const race = RACES.find(r => r.id === save.raceId) || RACES[0];
  const lines = who === 'player' ? race.lines : sObj.lines;
  const line =
    stage >= 3
      ? who === 'boss'
        ? sObj.artId === 1 ? 'Ha! Who needs armor? Come on!!' : 'Aaagh! My armor is completely gone!! (SECRET STAGE 4!)'
        : 'Beyond my limits!! All armor shattered!! (SECRET STAGE 4!)'
      : lines[Math.min(lines.length - 1, stage)] || lines[0];

  const title =
    stage >= 3
      ? '★ SECRET OVERBREAK! (STAGE 4)'
      : stage === 2
        ? 'ARMOR BREAK Lv.3 • Lower armor broken!'
        : 'ARMOR BREAK Lv.2 • Upper armor broken!';

  if (scene) {
    const pausePuzzle = battle.phase === 'PUZZLE';
    if (pausePuzzle) battle.phase = 'CUTIN';
    await playCutIn({
      who: who === 'boss' ? 'boss' : 'hero',
      stageObj: sObj,
      abStage: stage,
      isSkill: false,
      theme: who === 'boss' ? (battle.pvpOpponent?.classId || 'break_boss') : 'break_hero',
      title,
      sub: line
    });
    if (pausePuzzle && battle.phase === 'CUTIN') battle.phase = 'PUZZLE';
  } else {
    spawnFloat('ARMOR BREAK', who === 'boss', 'dmg-crit skill-name');
    await sleep(220);
  }

  const bub = document.getElementById(who === 'player' ? 'bPlayerBubble' : 'bBossBubble');
  if (bub) {
    bub.textContent = line;
    bub.classList.add('show');
  }
  notifyHudUpdate();
  const hush = sleep(700).then(() => bub?.classList.remove('show'));
  if (who === 'player' || !crumbles(sObj, !!battle.pvpOpponent)) await hush; // a monster talks while the fight goes on
}

/**
 * Real-Time ATB Hero Action: fires ONLY when Player ATB >= 100% (or early >= 50%)
 * AND the player has actually detonated puzzle blocks (dmg / heal / shield > 0)!
 */
let wantAt = 0;
/** Darkness, a star on the weapon, CHING: every move is announced (PATCH 303). */
function bling(who: 'hero' | 'boss', len: number): Promise<void> {
  const f = powerFlash(who, len + 120);
  playStage(f.ms, f.draw, who === 'boss');
  SFX.ching(who === 'boss');
  return sleep(len);
}
/** Before a move: the pose (unless the move has its own) and the class's element drawn into the weapon (castFx.ts). */
function gatherPower(len: number, pose = true): void {
  if (pose) heroCast(len);
  const a = castAura(save.classId, len);
  if (a) playStage(a.ms, a.draw);
}
/** A small move inside a strike. */
const SHORT = 400;
/** The move waits for its turn on the stage, says its name and flashes. False = nothing is left to do. */
async function announce(name: string, len: number = FLASH_MS, ready: () => boolean = () => true): Promise<boolean> {
  const ctr = battle.skillCtr, alive = (): boolean => battle.active && battle.skillCtr === ctr && battle.bossHp > 0;
  if (!await stageTurn(() => battle.phase !== 'ACTION' && battle.phase !== 'CUTIN' && ready(), alive, len + 700)) return false;
  spawnFloat(name, false, 'dmg-magic skill-name');
  gatherPower(battle.liveDuel ? SHORT : len);
  await bling('hero', battle.liveDuel ? SHORT : len);
  while (alive() && battle.phase === 'CUTIN') await sleep(40);
  return alive();
}

export async function runPlayerAction(): Promise<void> {
  if (!battle.active || battle.phase === 'ACTION' || battle.phase === 'CUTIN') return;
  if (!hasChargedPuzzleAction()) return;
  // one thing at a time: a skill or an enemy blow that is under way is seen first (the tick asks again)
  const asked = performance.now();
  if (asked < turnOf.free) {
    if (asked - wantAt > 9000) wantAt = asked;
    if (asked - wantAt < 7000) return;
  }
  wantAt = 0;
  battle.phase = 'ACTION';
  battle.playerAtb = 0;
  battle.atkCharge = 0;

  const stageEl = document.getElementById('battleStage');
  const veil = document.getElementById('dimVeil');
  const sObj = getActiveStageObj();

  veil?.classList.add('active');
  stageEl?.classList.add('spotlight');

  // Beat 1: Support Buffs (Heal & Shield) — clean symbol + color + Pixel-Art VFX!
  if (battle.turnHeal > 0 || battle.turnShield > 0) {
    const now = battle.skillCtr;
    await bling('hero', SHORT);
    if (!battle.active || battle.skillCtr !== now) return;
    if (battle.turnHeal > 0) {
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + battle.turnHeal);
      keepLight(battle.turnHeal);
      battle.playerStage = getAbStage(battle.playerHp, battle.playerMaxHp);
      battle.turnShield += Math.round(battle.turnHeal * passiveValue('sanctuary') / 100);
      spawnFloat(`♥ +${battle.turnHeal}`, false, 'dmg-heal');
      spawnCombatVfx('hero', 'heal', 800);
      SFX.heal();
    }
    if (battle.turnShield > 0) {
      battle.playerShield += battle.turnShield;
      spawnFloat(`🛡 +${battle.turnShield}`, false, 'dmg-shield');
      SFX.shield();
    }
    notifyHudUpdate();
    await sleep(560);
  }

  // Beat 2: Multi-Hit Hero Attack (ONLY if player actually earned puzzle damage!)
  const mult = getComboMult();
  // PvP ghost skill: remember how well this player combos (slow running average of strike multipliers)
  if (battle.turnDmg > 0 && !battle.pvpOpponent) save.comboPar = Math.round(((save.comboPar ?? 1.6) * 0.92 + Math.min(5, mult) * 0.08) * 1000) / 1000;
  // Vanguard: the weight of his armour goes into the blow (it does not grow with the combo)
  const iron = battle.turnDmg > 0 ? ironNow() : 0;
  const rank = art(), cold = battle.bossChillTimer > 0 || battle.bossFreezeTimer > 0 || battle.bossFrozen;
  // CLASS ARTS rank 5 that make the strike itself heavier
  const edge = rank >= 5 && cold && (save.classId === 'frost' ? 1.25 : save.classId === 'scythe' && battle.bossHp <= battle.bossMaxHp * 0.35 ? 1.3 : 1) || 1;
  const baseTotal = Math.round((battle.turnDmg * mult + iron) * edge * raidAtkMult());
  if(baseTotal>0) passiveStars(SKILLS[save.classId].filter(d=>d.kind==='passive').map(d=>skillLevel(d.id)).filter(l=>l>=3));
  const comboSnapshot = battle.turnCombo;
  // PATCH 299: blades keep their row of cuts (one blow); the others strike twice at most, fewer and bigger
  const hits = baseTotal > 0 ? Math.min(save.classId === 'striker' || save.classId === 'scythe' ? 4 : 2, Math.max(1, battle.turnCombo)) : 0;
  const volleyBonus = baseTotal > 0 && Math.random() * 100 < passiveValue('volley');
  if (baseTotal > 0 && Math.random() * 100 < passiveValue('coldsnap')) {
    battle.bossChillTimer = Math.max(battle.bossChillTimer, 4 * (1 + passiveValue('longfreeze') / 100));
    spawnFloat('Cold Snap!', true, 'dmg-magic');
  }
  const pWrap = document.getElementById('bPlayerWrap');
  const bWrap = document.getElementById('bBossWrap');
  const liveCritChance = Math.min(92, battle.playerCrit + (save.classId === 'scythe' && (battle.bossChillTimer > 0 || battle.bossFrozen) ? coldCrit(art()) : 0) + battle.turnCritBonus + battle.turnCombo * 4 + (battle.dashRush ? 25 : 0));

  /** One swing of the hero. `cuts` = crescents that flash out of it before the damage lands. */
  interface Beat { dmg: number; crit: boolean; heavy: boolean; last: boolean; cuts: number }
  const beats: Beat[] = [];
  let anyCrit = false;
  const sureCrit = baseTotal > 0 && takeSureCrit();
  let triggeredEnrageThisTurn = false;
  const ctr = battle.skillCtr;
  let dust = 0; // when an ordinary monster has finished falling apart
  let rem = baseTotal;
  if (iron) {
    spawnFloat(`IRON +${dealt(iron)}`, false, 'dmg-crit skill-name');
    if (battle.playerShield > 0) { bumpQuest('class_power'); window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) emitTutorialEvent('class_iron'); }, 2600); }
  }
  for (let h = 1; h <= hits; h++) {
    const isFinisher = h === hits;
    const rawHit = isFinisher ? rem : Math.max(1, Math.round((baseTotal * 0.52) / (hits - 1)));
    rem -= rawHit;

    const isCrit = (sureCrit && isFinisher) || Math.random() * 100 < (isFinisher ? liveCritChance + 10 : liveCritChance);
    if (isCrit) anyCrit = true;
    const isHeavy = isCrit || (isFinisher && hits >= 2);
    const critApplied = isCrit ? Math.round(rawHit * battle.playerCritMult) : rawHit;
    // Apply Enemy Defense (strong zone/boss armor + 28% extra toughness during Final 30% Enrage!)
    beats.push({ dmg: Math.max(8, Math.round(critApplied * strikeMult())), crit: isCrit, heavy: isHeavy, last: isFinisher, cuts: 1 });
  }
  // PATCH 239 (user): blades swing ONCE; the combo is a row of crescents ("ching ching ching"), then one wound and one number
  const blade = save.classId === 'striker' || save.classId === 'scythe';
  if (blade && beats.length > 1) beats.splice(0, beats.length, { dmg: beats.reduce((t, b) => t + b.dmg, 0), crit: anyCrit, heavy: true, last: true, cuts: beats.length });
  const live = battle.liveDuel || battle.raid; // another player's clock keeps running: shorter there
  for (const [i, beat] of beats.entries()) {
    const h = i + 1, finalDmg = beat.dmg, isCrit = beat.crit, isHeavy = beat.heavy, isFinisher = beat.last;

    // PATCH 115 (user: slower beats that hold): slow anticipation, fast strike, the impact is HELD,
    // then a slow eased return. Inner hits of a combo stay snappier; the finisher / heavy hits linger.
    const big = isHeavy || isFinisher;
    // PATCH 299: the raised weapon really waits, then the blow is faster than before
    // PATCH 302 (user: "ching, slow motion, then the blow"): EVERY strike ends in one announced blow. The board waits in this phase.
    const windMs = isFinisher ? (live ? 520 : isCrit ? 1500 : 860) : 300;
    // the glowing ball in the hand would hide the star: it only starts to charge when the star goes out
    const ball = isFinisher ? Math.round(windMs * 0.52) : 0;
    const bolt = (type: 'ice_bolt' | 'star_bolt' | 'star_bolt_big', hit: number): void => {
      window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr && battle.bossHp > 0) spawnCombatVfx('boss', type, Math.round((windMs - ball + strikeMs) / hit)); }, ball);
    };
    const strikeMs = isHeavy ? 120 : 95;
    const holdMs = isCrit ? 640 : isHeavy ? 480 : big ? 400 : 240;
    const backMs = big ? 540 : 280;
    if (pWrap) pWrap.className = 'fighter-slot ' + (isHeavy ? 'windup-p-heavy' : 'windup-p');
    if (big) SFX.windup();
    // the last blow announces itself: the weapon flashes in the dark while the hero winds up
    if (isFinisher) { const f = powerFlash('hero', windMs + strikeMs); playStage(f.ms, f.draw); SFX.ching(); }
    // Ice Mage: the ice ball charges during the wind-up and lands exactly on the strike
    if (save.classId === 'frost') {
      bolt('ice_bolt', ICE_BOLT_HIT);
    }
    // Cleric: the star orb (user art) charges at the staff during the wind-up and bursts on the strike; crits are bigger
    if (save.classId === 'cleric') {
      bolt(isCrit ? 'star_bolt_big' : 'star_bolt', STAR_BOLT_HIT);
    }
    // the whoosh swells through the wind-up and is loudest on the blow, one per cut
    for (let k = 0; k < beat.cuts; k++) SFX.classAttack(save.classId, h + k, windMs + strikeMs + k * CUT_GAP + (blade ? 20 : 0), k ? 0.5 : 0.64);
    await sleep(windMs);

    if (pWrap) pWrap.className = 'fighter-slot ' + (isHeavy ? 'strike-p-heavy' : 'strike-p');
    spawnAfterimages('bPlayerCanvas', isHeavy ? 3 : 2, isHeavy ? 45 : 40);
    battle.swing = true;
    if (save.classId === 'archer') { const a = arrowShot(strikeMs, isCrit); playStage(a.ms, a.draw); }
    drawBattleHero(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: true });
    await sleep(strikeMs);

    // The blow itself: drawn impacts (hitFx.ts). Bolts and arrows already burst on this very frame.
    if (blade) {
      const c = cuts(beat.cuts, save.classId === 'scythe', isCrit);
      playStage(c.ms, c.draw);
      await sleep(cutsHit(beat.cuts) + PEAK);
    } else if (save.classId === 'vanguard') {
      spawnCombatVfx('boss', 'smash', isHeavy ? 620 : 520);
      await sleep(PEAK);
    }
    if (!battle.active) { battle.swing = false; return; }

    // Apply against Boss Shield first, then Boss HP
    let leftDmg = finalDmg;
    if (battle.bossShield > 0) {
      const abs = Math.min(battle.bossShield, leftDmg);
      battle.bossShield -= abs;
      leftDmg -= abs;
    }

    // Last Stand / 30% Enrage Gate: prevents instant 1-hit evaporation past 30% HP!
    const enrageFloor = Math.round(battle.bossMaxHp * 0.3);
    const wasAboveEnrage = !battle.liveDuel && !battle.bossEnraged && battle.bossHp > enrageFloor;
    let nextHp = Math.max(battle.liveDuel ? 1 : 0, battle.bossHp - leftDmg);
    const gate = wasAboveEnrage && nextHp <= enrageFloor;
    if (gate) nextHp = Math.max(1, enrageFloor);
    const hit: Dealt = { hp: battle.bossHp - nextHp, sh: finalDmg - leftDmg };

    const appW = document.getElementById('app')?.offsetWidth || 380;
    let gore = 0;
    if (isCrit) {
      SFX.crit();
      if (bWrap) bWrap.className = 'fighter-slot recoil-heavy';
      // Pure glowing golden crit number + flash + sound (no wordy 'CRIT!' text!)
      hitFloat(hit, 'dmg-crit');
      gore = 3;
    } else if (isHeavy) {
      SFX.boom();
      if (bWrap) bWrap.className = 'fighter-slot recoil-heavy';
      hitFloat(hit, save.classId === 'frost' ? 'dmg-magic' : 'dmg-heavy');
      gore = 2;
    } else {
      triggerAppShake(false);
      if (bWrap) bWrap.className = 'fighter-slot recoil-light';
      hitFloat(hit, save.classId === 'frost' ? 'dmg-magic' : 'dmg-normal');
      spawnStageSplatter('boss', 1);
    }

    if (gate) {
      battle.bossEnraged = true;
      triggeredEnrageThisTurn = true;
      const emergencyShield = Math.round(battle.bossMaxHp * (battle.raid ? 0.1 : sObj.isBoss ? 0.2 : 0.14));
      battle.bossShield += emergencyShield;
      battle.bossSpd = Math.min(32, Math.round(battle.bossSpd * 1.24 * 10) / 10);
      SFX.bossEnrage();
      spawnFloat(`🛡 +${emergencyShield}`, true, 'dmg-shield');
    }

    battle.bossHp = nextHp;
    // the picture hangs on the blow; the last one of a row, a crit and the final blow hang longest and go on in slow motion
    const blow: Blow = nextHp <= 0 && !battle.liveDuel ? 'kill' : isCrit ? 'crit' : isFinisher && (hits > 1 || beat.cuts > 1) ? 'last' : isHeavy || isFinisher ? 'heavy' : 'light';
    strikeStop(blow);
    if (gore) afterStop(blow, () => { triggerAppShake(true); spawnPixelSplatter(appW * 0.72, 130, gore); spawnStageSplatter('boss', gore); });
    if (nextHp <= 0) {
      cancelEnemyCast();
      if (crumbles(sObj, !!battle.pvpOpponent)) {
        const FALL = 1700; // the blow is seen first, then the body goes
        dust = performance.now() + FALL + CRUMBLE.done;
        window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) { crumble(); battle.bossFreezeTimer = 0; battle.bossFrozen = false; } }, FALL);
      }
    }
    if (isFinisher) {
      if (hasSetP2('embers')) setState.burn = Math.max(setState.burn, EMBER_S);
      if (!battle.liveDuel && !battle.bossActing && battle.bossAtb > 0 && hasSetP2('rewind')) battle.bossAtb = Math.max(0, battle.bossAtb - REWIND_PCT);
    }
    notifyHudUpdate();
    await sleep(holdMs + stopMs(blow));

    battle.swing = false;
    if (pWrap) pWrap.className = 'fighter-slot return-p';
    drawBattleHero(document.getElementById('bPlayerCanvas') as HTMLCanvasElement | null, { abStage: battle.playerStage, swing: false });
    await sleep(backMs);
    if (bWrap) bWrap.className = 'fighter-slot';

    if (battle.bossHp <= 0 || triggeredEnrageThisTurn) break;
  }

  const siphon = passiveValue('siphon');
  if (siphon > 0 && baseTotal > 0) {
    const sh = Math.max(1, Math.round(baseTotal * siphon / 100));
    battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + sh);
    spawnFloat(`♥ +${sh}`, false, 'dmg-heal');
  }
  if (volleyBonus && battle.bossHp > 0 && !triggeredEnrageThisTurn) {
    spawnFloat('Quiver Master!', false, 'dmg-magic skill-name');
    await bling('hero', SHORT);
    if (!battle.active || battle.skillCtr !== ctr) return;
    spawnCombatVfx('boss', 'skill_volley', 900, skillLevel('ar_quiver'));
    window.setTimeout(() => { hitFloat(applyAutoSkillDamage(baseTotal * 0.5), 'dmg-heavy'); notifyHudUpdate(); }, 240);
    await sleep(520);
  }

  // Tailwind (Striker capstone): while hasted, a wind slash follows the strike
  const tail = passiveValue('tailwind');
  if (tail > 0 && battle.playerHasteTimer > 0 && baseTotal > 0 && battle.bossHp > 0 && !triggeredEnrageThisTurn) {
    spawnFloat('Tailwind!', false, 'dmg-magic skill-name');
    await bling('hero', SHORT);
    if (!battle.active || battle.skillCtr !== ctr) return;
    spawnCombatVfx('boss', 'slash', 380);
    SFX.classAttack('striker', 2, 40);
    window.setTimeout(() => { hitFloat(applyAutoSkillDamage(baseTotal * tail / 100), 'dmg-heavy'); notifyHudUpdate(); }, 200);
    await sleep(420);
  }

  // Cleric: the healing she kept bursts out. If the strike won the fight or opened the Last Stand, it waits.
  if (battle.light > 0 && baseTotal > 0 && battle.bossHp > 0 && !triggeredEnrageThisTurn) {
    const kept = battle.light, full = kept >= lightMax();
    battle.light = 0;
    bumpQuest('class_power');
    notifyHudUpdate();
    const dawn = rank >= 5 && full, burst = dawn ? kept * 1.3 : kept;
    spawnFloat('SAVED LIGHT', false, 'dmg-crit skill-name');
    await bling('hero', full ? 900 : SHORT);
    if (!battle.active || battle.skillCtr !== ctr) return;
    const LAND = 270, s = shots('boss', [{ n: 'holy', at: LAND - PEAK }, ...(full ? [{ n: 'starRing' as const, at: LAND }] : [])]);
    playStage(s.ms, s.draw);
    effectSound('boss', 'skill_holy', 900); // loudest after 270 ms
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      hitFloat(applyAutoSkillDamage(burst), full ? 'dmg-crit' : 'dmg-heavy');
      if (rank >= 3) artShield(kept * 0.2);
      if (dawn) clearJunk(3);
      strikeStop(full ? 'last' : 'heavy');
      if (bWrap) { bWrap.className = 'fighter-slot recoil-light'; window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 420); }
      notifyHudUpdate();
    }, LAND);
    await sleep(LAND + 480);
    if (!battle.active || battle.skillCtr !== ctr) return;
  }

  // CLASS ART ranks 3 and 5: the ladder is seen as well as felt
  if (baseTotal > 0 && battle.bossHp > 0 && !triggeredEnrageThisTurn) {
    await artStrike(rank, { total: baseTotal, combo: comboSnapshot, crit: anyCrit, iron, cold });
    if (!battle.active || battle.skillCtr !== ctr) return;
  }

  // Reset Hero turn accumulators after unleashing
  battle.turnDmg = 0;
  battle.turnHeal = 0;
  battle.turnShield = 0;
  battle.turnCombo = 0;
  battle.turnColors = [];
  battle.dropChain = 0;
  battle.turnCritBonus = 0;
  battle.dashRush = false;

  const newBStage = getAbStage(battle.bossHp, battle.bossMaxHp);
  // Secret Stage 4 Overbreak unlocks when finishing the boss with a Critical Hit or Combo >= 3!
  if (dust) {
    await sleep(Math.max(0, dust - performance.now()));
  } else if (battle.bossHp <= 0 && (anyCrit || comboSnapshot >= 3)) {
    battle.bossStage = 3;
    await showArmorBreak('boss', 3, sObj);
  } else if (battle.bossHp > 0 && newBStage > battle.bossStage) {
    battle.bossStage = newBStage;
    await showArmorBreak('boss', newBStage, sObj);
  } else {
    await sleep(180);
  }

  stageEl?.classList.remove('spotlight');
  veil?.classList.remove('active');

  if (!battle.active || battle.skillCtr !== ctr) return;
  if (battle.bossHp <= 0) {
    callbacks?.onWin(sObj);
    return;
  }

  battle.phase = 'PUZZLE';
  notifyHudUpdate();
}

/**
 * Real-Time ATB Boss Action: fires when Boss ATB hits 100%, executing its telegraphed Intent!
 */
export async function runBossAction(): Promise<void> {
  if (battle.liveDuel) return; // a real player attacks via receiveDuelHit instead
  if (!battle.active || battle.bossHp <= 0 || battle.raidDown || battle.bossActing || battle.phase === 'CUTIN') return;
  battle.bossActing = true;
  battle.bossAtb = 0;
  const ctr = battle.skillCtr;
  try {
    await bossActionBody();
  } finally {
    if (battle.skillCtr === ctr) battle.bossActing = false; // never the next fight's enemy
  }
}

async function bossActionBody(): Promise<void> {

  const stageEl = document.getElementById('battleStage');
  const veil = document.getElementById('dimVeil');
  const pWrap = document.getElementById('bPlayerWrap');
  const bWrap = document.getElementById('bBossWrap');
  const sObj = getActiveStageObj();
  const intent = getCurrentBossIntent();
  // PATCH 260 (user): at 0 HP the fight is over. Its move stops where it is: no blow, no heal, no shield, no junk, no bombs.
  const ctr = battle.skillCtr, over = (): boolean => !battle.active || battle.bossHp <= 0 || battle.skillCtr !== ctr;

  void veil;
  void stageEl;

  // his move waits in the same line as the hero's skills; a freeze that came first is over before he moves
  do {
    while (!over() && battle.bossFreezeTimer > 0) await sleep(50);
    if (!await stageTurn(() => battle.phase !== 'ACTION' && battle.phase !== 'CUTIN', () => !over(), 1500)) return;
  } while (battle.bossFreezeTimer > 0);
  if (bWrap) bWrap.className = 'fighter-slot windup-b';
  SFX.windup();
  await sleep(280);
  if (over()) return;

  // FAIR ASYNC PVP (PLAN A): Rival AI simulates bursting one of their actual 5 defense deck units!
  let pvpDmgBoost = 1.0;
  if (battle.pvpOpponent) {
    const opp = battle.pvpOpponent;
    const rivalDeck = getProfileDeck(opp);
    const pickUid = rivalDeck[battle.bossIntentIdx % rivalDeck.length];
    const u = getUnitById(pickUid);
    const uLv = opp.deckLevels?.[pickUid] || Math.min(8, Math.max(1, Math.ceil(opp.level / 2)));
    const comboSz = Math.min(5, 2 + Math.floor(Math.random() * 3) + (uLv >= 6 ? 1 : 0));

    SFX.unitCry(u.id);
    SFX.unitSkill(u.effectType);
    showToast(`💥 ${opp.name} combos ${u.name} (LV.${uLv}) x${comboSz}!`);

    if (u.effectType === 'heal') {
      const hAmt = Math.round(battle.bossMaxHp * (0.045 + comboSz * 0.01));
      const got = Math.min(battle.bossMaxHp - battle.bossHp, hAmt);
      battle.bossHp += got;
      if (got > 0) spawnFloat(`♥ +${got}`, true, 'dmg-heal');
    } else if (u.effectType === 'shield') {
      const shAmt = Math.round(battle.bossMaxHp * (0.055 + comboSz * 0.012));
      battle.bossShield += shAmt;
      spawnFloat(`🛡 +${shAmt}`, true, 'dmg-shield');
    } else if (u.effectType === 'freeze') {
      battle.playerSlowTimer = Math.max(battle.playerSlowTimer, 3.8);
      spawnFloat('❄ SLOW!', false, 'dmg-shield');
    } else if (u.effectType === 'crit' || u.effectType === 'burst') {
      pvpDmgBoost = 1.2 + comboSz * 0.06;
      spawnFloat(`⚡ x${pvpDmgBoost.toFixed(1)}`, true, 'dmg-crit');
    } else if (u.effectType === 'skill') {
      battle.bossAtb = Math.min(45, battle.bossAtb + 20 + comboSz * 3);
      spawnFloat('⚡ ATB+', true, 'dmg-magic');
    } else if (u.effectType === 'gold') {
      // Tactical gold unit drops an extra garbage obstacle block onto player's board!
      spawnTurnEnemyObstacles(battle.stageId, false);
      spawnFloat('🧊 GARBAGE!', false, 'dmg-magic');
    }
    notifyHudUpdate();
    await sleep(340);
    if (over()) return;
  }

  const chibi = !battle.pvpOpponent && isChibi(sObj);
  if (chibi && intent.type !== 'attack' && intent.type !== 'heavy') {
    bWrap?.classList.replace('windup-b', 'cast-b');
  }
  if (intent.type !== 'heavy') { // the others flash too, a little shorter
    await bling('boss', FLASH_MS);
    if (over()) return;
  }
  if (intent.type === 'attack' || intent.type === 'heavy') {
    if (intent.type === 'heavy' && sObj.isBoss && !isDuel()) {
      while (battle.phase === 'ACTION' && !over()) await sleep(50); // the hero's strike is seen to its end first
      if (over()) return;
      const pausePuzzle = battle.phase === 'PUZZLE';
      if (pausePuzzle) battle.phase = 'CUTIN';
      await playCutIn({
        who: 'boss',
        stageObj: sObj,
        abStage: battle.bossStage,
        isSkill: true,
        theme: battle.pvpOpponent?.classId || 'break_boss',
        title: intent.label,
        sub: sObj.boss
      });
      if (pausePuzzle && battle.phase === 'CUTIN') battle.phase = 'PUZZLE';
      if (over()) return;
    }
    // a heavy move is announced: name, a star on the weapon, then it comes out
    if (intent.type === 'heavy') {
      if (!sObj.isBoss || isDuel()) spawnFloat(intent.label, true, 'dmg-boss skill-name');
      bookStage(900 + 700);
      await bling('boss', 900);
      if (over()) return;
    }
    // PvP fairness (PATCH 63): the avatar combos like its owner really does (ghost skill = comboPar),
    // and after 60 s both sides enter OVERTIME (+8% avatar damage per 10 s) so stalling never wins.
    if (battle.pvpOpponent && (intent.type === 'attack' || intent.type === 'heavy')) {
      const par = Math.max(1, Math.min(4, battle.pvpOpponent.comboPar ?? 1.6));
      const roll = Math.max(1, par * (0.75 + Math.random() * 0.5));
      const secs = (performance.now() - battle.pvpStartT) / 1000;
      const ot = secs > 60 ? 1 + Math.floor((secs - 60) / 10) * 0.08 : 1;
      pvpDmgBoost *= roll * ot;
      if (roll >= 1.15) spawnFloat(`x${roll.toFixed(1)} COMBO`, true, 'dmg-crit');
      if (ot > 1) spawnFloat(`⏱ OVERTIME x${ot.toFixed(2)}`, true, 'dmg-magic');
    }
    const rawDmg = Math.round(intent.value * pvpDmgBoost);
    // Archer ★ Crippling Snare: a chilled / frozen enemy hits softer
    const snare = battle.bossChillTimer > 0 || battle.bossFrozen ? 1 - passiveValue('snare') / 100 : 1;
    const bdmg = Math.max(5, Math.round(rawDmg * snare * (1 - CLASSES[save.classId].dmgReduce)) - Math.floor(battle.playerDef * 0.5));
    if (snare < 1) window.setTimeout(() => spawnFloat('SNARED', false, 'dmg-shield'), 150);
    // the move is drawn first, its blow lands `cast.hit` ms later: lunge, sound, recoil and damage all wait for that frame
    const cast = enemyCast(sObj, intent.type, intent.label, { chibi, cls: battle.pvpOpponent?.classId });
    window.setTimeout(() => { if (over()) return; if (intent.type === 'heavy') SFX.hurtHeavy(); else SFX.bossHit(); }, Math.max(0, cast.hit - 130));
    bookStage(cast.hit + (intent.type === 'heavy' ? 1300 : 1050));
    await sleep(cast.strike);
    if (over()) return;
    if (bWrap) {
      bWrap.className = 'fighter-slot strike-b';
      if (chibi && intent.type === 'heavy') bWrap.classList.add('finisher-' + sObj.type);
    }
    spawnAfterimages('bBossCanvas', 2, 45);
    await sleep(cast.hit - cast.strike);
    if (over()) return; // beaten in the middle of its own move

    if (pWrap) pWrap.className = 'fighter-slot recoil-p';
    let left = bdmg;
    // Glacier Armor (Ice Mage capstone): with a shield up, take less damage and chill the attacker
    const gArmor = passiveValue('glacierarmor');
    if (gArmor > 0 && battle.playerShield > 0) {
      left = Math.round(left * (1 - gArmor / 100));
      battle.bossChillTimer = Math.max(battle.bossChillTimer, 2.5);
      window.setTimeout(() => spawnFloat('🧊 ARMOR', false, 'dmg-shield'), 120);
      spawnCombatVfx('hero', 'glacier_armor', 900);
    }
    if (battle.playerShield > 0) {
      const abs = Math.min(battle.playerShield, left);
      battle.playerShield -= abs;
      left -= abs;
      if (abs > 0) ironCounter(abs);
    }
    left = miracleGuard(veilGuard(left));
    battle.playerHp = Math.max(0, battle.playerHp - left);
    if (left > 0) {
      const appW = document.getElementById('app')?.offsetWidth || 380, gore = intent.type === 'heavy' ? 3 : 2;
      afterStop(intent.type === 'heavy' ? 'last' : 'heavy', () => { triggerAppShake(true); spawnPixelSplatter(appW * 0.28, 130, gore); spawnStageSplatter('hero', gore); });
    }
    spawnFloat(left > 0 ? `-${left}` : '🛡', false, left > 0 ? 'dmg-boss' : 'dmg-shield');
    const thorns = passiveValue('reflect');
    if (thorns > 0 && bdmg > 0) {
      const back = thornPower(bdmg,battle.playerDef,thorns);
      rankBurst('hero',skillLevel('va_hide'),450);
      window.setTimeout(() => { if (over()) return; hitFloat(applyAutoSkillDamage(back), 'dmg-heavy dmg-small', 'Thorns '); notifyHudUpdate(); }, 300);
    }
    const took: Blow = battle.playerHp <= 0 ? 'kill' : intent.type === 'heavy' ? 'last' : left > 0 ? 'heavy' : 'light';
    strikeStop(took);
    notifyHudUpdate();

    await sleep(420 + stopMs(took)); // PATCH 115: hold the hit
    if (bWrap && !over()) bWrap.className = 'fighter-slot return-b';
    await sleep(320);
    if (pWrap) pWrap.className = 'fighter-slot';
    if (over()) return;

    const newPStage = getAbStage(battle.playerHp, battle.bossMaxHp > 0 ? battle.playerMaxHp : 1);
    const heroSecretTrigger =
      battle.playerHp > 0 &&
      battle.playerStage < 3 &&
      intent.type === 'heavy' &&
      battle.playerHp / Math.max(1, battle.playerMaxHp) <= 0.2;
    if (heroSecretTrigger) {
      battle.playerStage = 3;
      await showArmorBreak('player', 3, sObj);
    } else if (battle.playerHp > 0 && newPStage > battle.playerStage) {
      battle.playerStage = newPStage;
      await showArmorBreak('player', newPStage, sObj);
    }
  } else if (intent.type === 'heal') {
    SFX.bossHeal();
    spawnCombatVfx('boss', 'heal', 800);
    const got = Math.min(battle.bossMaxHp - battle.bossHp, intent.value);
    battle.bossHp += got;
    if (got > 0) spawnFloat(`♥ +${got}`, true, 'dmg-heal');
    notifyHudUpdate();
    await sleep(360);
    if (bWrap) bWrap.className = 'fighter-slot';
  } else if (intent.type === 'shield') {
    SFX.bossShield();
    battle.bossShield += intent.value;
    spawnCombatVfx('boss', 'rune_guard', 1000);
    spawnFloat(`🛡 +${intent.value}`, true, 'dmg-shield');
    notifyHudUpdate();
    await sleep(360);
    if (bWrap) bWrap.className = 'fighter-slot';
  } else if (intent.type === 'hazard') {
    // PATCH 121: the enemy's own signature board move (falls back to the generic drop)
    if (!runSignatureHazard()) { SFX.bossHazard(); spawnTurnEnemyObstacles(battle.stageId, false); }
    if (sObj.zone >= 2) {
      battle.playerSlowTimer = Math.max(battle.playerSlowTimer, 4.0);
      spawnFloat('❄', false, 'dmg-shield');
    } else {
      spawnFloat('⚠', true, 'dmg-magic');
    }
    notifyHudUpdate();
    await sleep(360);
    if (bWrap) bWrap.className = 'fighter-slot';
  }

  if (over()) return;
  // Always tick Bomb Imps and drop 1 mandatory enemy obstacle on every Boss cycle
  spreadVines();
  const lit = ageObstacles();
  if (lit > 0 && battle.bossHp > 0) {
    // the light never lifts an enraged enemy back over its Last-Stand line
    const cap = battle.bossEnraged ? Math.round(battle.bossMaxHp * 0.3) : battle.bossMaxHp;
    const heal = Math.max(0, Math.min(Math.round(battle.bossMaxHp * LANTERN_HEAL * lit * (battle.raid ? 0.5 : 1)), cap - battle.bossHp));
    if (heal > 0) {
      battle.bossHp += heal;
      SFX.heal();
      spawnFloat(`♥ +${heal}`, true, 'dmg-heal');
      notifyHudUpdate();
    }
  }
  const bombDmg = tickEnemyBombTimers();
  if (bombDmg > 0 && battle.playerHp > 0) {
    battle.playerHp = Math.max(0, battle.playerHp - miracleGuard(bombDmg));
    spawnFloat(`BOMB -${bombDmg}`, false, 'dmg-boss');
    notifyHudUpdate();
    await sleep(280);
    if (over()) return;
  }

  if (intent.type !== 'hazard') {
    spawnTurnEnemyObstacles(battle.stageId, false);
  }

  tickColumnLocks();
  // Advance Boss to next telegraphed Intent!
  battle.bossIntentIdx = (battle.bossIntentIdx + 1) % sObj.intents.length;

  if (!battle.active) return;
  if (battle.playerHp <= 0 && !battle.raidDown) {
    callbacks?.onLose('Your HP has run out!');
    return;
  }
  notifyHudUpdate();
}

export async function useClassSkill(): Promise<void> {
  if (battle.phase !== 'PUZZLE' || battle.skillGauge < 100) return;
  // ULT LV.4: the gauge restarts at 25% instead of 0
  battle.skillGauge = ultLevel(save.classId) >= 4 ? 25 : 0;
  bumpQuest('ult');
  raidUlt();
  battle.phase = 'CUTIN';
  notifyHudUpdate();

  const c = save.classId;
  const cls = CLASSES[c];
  // what is on the stage right now is seen to its end (never while another player's clock runs)
  if (!battle.liveDuel && !battle.raid) for (const from = performance.now(); battle.active && performance.now() < turnOf.free && performance.now() - from < 2600;) await sleep(40);
  if (!battle.active) return;
  // Charge shimmer as cut-in activates, then full bespoke class ultimate SFX as skill unleashes!
  SFX.unitSkill('skill');

  if (isDuel()) spawnFloat(`${cls.activeName.toUpperCase()}!`, false, 'dmg-crit skill-name');
  else {
    await playCutIn({
      who: 'hero',
      abStage: battle.playerStage,
      isSkill: true,
      theme: c,
      title: `${(highUlt()?.name ?? cls.activeName).toUpperCase()}!`,
      sub: cls.th
    });
  }
  // the longest flash of all: darkness, CHING, and only then the ULT
  const wait = battle.liveDuel || battle.raid ? FLASH_MS : 1300;
  gatherPower(wait);
  await bling('hero', wait);
  if (!battle.active) return;
  bookStage(2800);
  battle.phase = 'PUZZLE';
  void rearmBoard();
  if (c !== 'vanguard' && c !== 'striker' && c !== 'archer' && c !== 'scythe') { // these have their own choreography (shieldFall, rushDash, skyShot, callReaper)
    heroCast();
    triggerAppShake(true);
  }
  {
    const flashEl = document.getElementById('critFlash');
    if (flashEl) {
      flashEl.classList.remove('active');
      void flashEl.offsetWidth;
      flashEl.classList.add('active');
    }
  }

  // PATCH 322 (user): an ULT takes the enemy's HP the moment it lands. The strength is what it had when it rode the
  // next strike (the usual combo, and the crit where it was sure). It keeps the skill rules: whatever the Last Stand line
  // holds back is not lost, it goes into the next strike.
  const pow = Math.max(getComboMult(), save.comboPar ?? 1.6);
  const ultBlow = (base: number, mult = 1): void => {
    const raw = base * pow * mult, sObj = getActiveStageObj();
    const armor = Math.min(0.65, 0.14 + (sObj.zone - 1) * 0.10 + (sObj.isBoss ? 0.12 : 0.04));
    const full = Math.max(6, Math.round(raw * frozenVuln() * raidAtkMult() * (1 - armor)));
    const d = applyAutoSkillDamage(raw), rest = Math.round(base * Math.max(0, full - d.hp - d.sh) / full);
    hitFloat(d, 'dmg-crit');
    if (rest > 0) { battle.turnDmg += rest; spawnFloat(`+${dealt(rest)} POWER`, false, 'dmg-heavy skill-name'); }
    strikeStop('last');
    notifyHudUpdate();
  };

  if (c === 'scythe') {
    const scLv = ultLevel('scythe');
    const reapDmg = Math.round(battle.playerAtk * 2 + battle.playerMag * 2);
    const fz = scLv >= 5 ? 6 : scLv >= 3 ? 5 : 3.5; // ULT LV.3: longer freeze + bigger heal
    const cut = REAPER_ULT_MS * HARVEST.hit, wait = cut / 1000, ctr = battle.skillCtr;
    const live = (): boolean => battle.active && battle.skillCtr === ctr;
    if (battle.bossFreezeTimer <= 0) holdFreezeFx(cut); // held while the spirit comes, frozen by the cut
    battle.bossFrozen = true;
    battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, fz + wait);
    battle.bossChillTimer = Math.max(battle.bossChillTimer, 5 + wait);
    const heal = Math.round(battle.playerMaxHp * (scLv >= 5 ? 0.3 : scLv >= 3 ? 0.2 : 0.1));
    battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
    spawnCombatVfx('boss', 'scythe_skill', REAPER_ULT_MS);
    callReaper();
    let healed = false;
    const showHeal = (): void => { if (!healed && live()) { healed = true; SFX.heal(); spawnFloat(`♥ +${heal}`, false, 'dmg-heal'); } };
    // the spirit spills onto the board as a tide; the first soul that swims home carries the heal text
    window.setTimeout(() => {
      if (live()) void scytheReap(12 + battle.playerAtk * 0.5, scLv >= 2 ? 2 : 1, showHeal).then(() => window.setTimeout(showHeal, 1000)); // LV.2: 2 rows
    }, REAPER_ULT_MS * HARVEST.fade - 160);
    window.setTimeout(() => { if (live()) ultBlow(reapDmg); }, cut + 60);
    window.setTimeout(() => { if (live()) spawnFloat(`❄ ${fz}s!`, true, 'dmg-crit'); }, cut + 520);
    showToast(`❄️ Enemy frozen ${fz}s, +${heal} HP`);
  } else if (c === 'archer') {
    const aLv = ultLevel('archer');
    const rainDmg = Math.round(battle.playerAtk * 3 * (aLv >= 5 ? 2 : aLv >= 3 ? 1.5 : 1)); // ULT LV.3: +50%
    battle.turnCritBonus += 100;
    const ctr = battle.skillCtr, live = (): boolean => battle.active && battle.skillCtr === ctr;
    spawnCombatVfx('boss', 'archer_skill', ARCHER_ULT_MS);
    skyShot();
    // the same rain falls on the board: LV.2 = 3 columns x 3
    window.setTimeout(() => {
      if (live()) void archerArrowRain((12 + battle.playerAtk * 0.5) * (aLv >= 5 ? 2 : aLv >= 3 ? 1.5 : 1), aLv >= 2 ? 3 : 2, aLv >= 2 ? 3 : 2);
    }, ARCHER_ULT_MS * RAIN.rain[0]);
    window.setTimeout(() => {
      if (!live()) return;
      ultBlow(rainDmg, battle.playerCritMult);
      window.setTimeout(() => { if (live()) aimLock(() => { SFX.classAttack('archer', 3, 0); spawnFloat('✦ SURE CRIT', true, 'dmg-crit'); }); }, 750);
    }, ARCHER_ULT_MS * RAIN.hit + 260);
    // the burst's heart falls into the hero's hand: the piece being aimed turns into the free Star Bomb
    window.setTimeout(() => {
      if (live()) giftStar(phys.hoverCol, () => {
        if (!live()) return;
        phys.curPiece = { kind: 'star_bomb', slotIdx: 0 };
        SFX.land('star_bomb', 1);
        SFX.orbArrive(4);
        spawnCanvasText(phys.cw * 0.5, phys.gridY + phys.cellSize * 0.8, '★ STAR BOMB!', '#ffd35c', 14);
        notifyHudUpdate();
      });
    }, ARCHER_ULT_MS * RAIN.hit + 60);
    showToast('🏹 Next strike crits, free Star Bomb');
  } else if (c === 'striker') {
    battle.dashRush = true;
    const sLv = ultLevel('striker');
    battle.playerHasteTimer = Math.max(battle.playerHasteTimer, sLv >= 5 ? 13 : sLv >= 3 ? 10 : 7.0); // ULT LV.3: longer haste
    spawnCombatVfx('boss', 'striker_skill', STRIKER_ULT_MS);
    rushDash();
    const dashDmg = Math.round(battle.playerAtk * 2 * (sLv >= 5 ? 2 : sLv >= 3 ? 1.5 : 1));
    const ctr = battle.skillCtr; // the stag runs on, off the stage and down over the board
    window.setTimeout(() => {
      if (battle.active && battle.skillCtr === ctr) void strikerXSlash((14 + battle.playerAtk * 0.6) * (sLv >= 5 ? 2 : sLv >= 3 ? 1.5 : 1), sLv >= 2);
    }, STRIKER_ULT_MS * RUSH.ram); // LV.2: third slash, LV.3: +50%
    window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) ultBlow(dashDmg); }, STRIKER_ULT_MS * RUSH.burst);
    spawnFloat('⚡ HASTE +35%', false, 'dmg-crit');
    setTimeout(() => spawnFloat('✦ CRIT +25%', false, 'dmg-heavy'), STRIKER_ULT_MS * RUSH.burst + 260);
    showToast('⚡ Faster strikes, CRIT +25%');
  } else if (c === 'vanguard') {
    const vLv = ultLevel('vanguard'), ctr = battle.skillCtr, IMPACT = Math.round(VANGUARD_ULT_MS * COLOSSUS.impact), rows = vLv >= 2 ? 3 : 2; // LV.2: 3 rows
    const live = (): boolean => battle.active && battle.skillCtr === ctr;
    const blow = battle.playerAtk * 2;
    const ultShield = vLv >= 5 ? 120 + 2*battle.playerDef : vLv >= 3 ? 80 : 30; // ULT LV.3: bigger shield + stagger
    const reel = (): void => {
      const bW = document.getElementById('bBossWrap');
      if (bW) { bW.className = 'fighter-slot'; void bW.offsetWidth; bW.className = 'fighter-slot recoil-heavy'; window.setTimeout(() => { bW.className = 'fighter-slot'; }, 420); }
    };
    spawnCombatVfx('boss', 'vanguard_skill', VANGUARD_ULT_MS);
    shieldFall();
    // Each effect lands when the player SEES it: the blow, then the junk thrown at the enemy, then the shield.
    window.setTimeout(() => {
      if (!live()) return;
      triggerAppShake(true); // (the board's jolt booms in the same moment)
      reel();
      ultBlow(blow);
      if (vLv >= 3) {
        battle.bossAtb = 0;
        staggerStars();
        window.setTimeout(() => { if (live()) spawnFloat('STAGGER!', true, 'dmg-crit skill-name'); }, 380);
      }
      void vanguardGroundPound(12 + battle.playerAtk * 0.5, rows, shieldLanding(), (n, stones) => {
        if (!live()) return;
        const dmg = (n + stones * STONE_THROW) * 30;
        if (stones) { bumpQuest('class_block', stones); stoneShield(stones); }
        reel();
        spawnCanvasText(phys.cw * 0.5, phys.gridY + phys.cellSize * 3, [n ? `JUNK x${n}` : '', stones ? `STONE x${stones}` : ''].filter(Boolean).join(' + ') + '!', '#ffc62e', n && stones ? 16 : 20);
        if (dmg > 0) ultBlow(dmg);
        notifyHudUpdate();
      }, () => {
        if (!live()) return;
        battle.turnShield += ultShield;
        SFX.shield();
        spawnFloat(`🛡 +${ultShield}`, false, 'dmg-shield');
        notifyHudUpdate();
      });
      notifyHudUpdate();
    }, IMPACT);
    showToast(`🛡️ Junk thrown, shield +${ultShield}`);
  } else if (highUlt()?.id === 'witch') {
    // GLASS COFFIN: no blow now. The clock stops, the enemy lies in ice for long, and the player cracks it open.
    const lv = ultLevel('frost'), fz = coffinSecs(lv) + countRims('ice') * ICE_ULT_FREEZE, ctr = battle.skillCtr;
    if (battle.bossFreezeTimer <= 0) holdFreezeFx(FROST_STOP_MS);
    startCoffin();
    battle.bossFrozen = true;
    battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, fz + FROST_ULT_MS / 1000); // the full time is left when the picture has ended
    battle.bossChillTimer = Math.max(battle.bossChillTimer, 6 + FROST_STOP_MS / 1000);
    spawnCombatVfx('boss', 'frost_skill', FROST_ULT_MS);
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      SFX.iceShatter(4);
      triggerAppShake(true);
      imbue('ice', coffinIce(lv));
    }, FROST_STOP_MS);
    window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) spawnFloat('CRACK THE ICE!', true, 'dmg-crit skill-name'); }, FROST_ULT_MS * CLOCK.crack + 120);
    showToast('❄️ Break blocks: every one cracks the ice');
  } else if (highUlt()?.id === 'sage') {
    // POLAR DAWN: the light falls on the enemy, then lies over the whole board; an orb for the biggest colour comes next
    const lv = ultLevel('frost'), ctr = battle.skillCtr, land = Math.round(POLAR_MS * POLAR.hit), fresh = battle.bossFreezeTimer <= 0;
    polarWrap(fresh);
    if (fresh) { holdFreezeFx(land); noCrystal(POLAR_MS); }
    battle.bossFrozen = true;
    battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, 2.5 + land / 1000);
    spawnCombatVfx('boss', 'skill_polar', POLAR_MS);
    SFX.polar();
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      startDawn(lv);
      ultBlow(battle.playerMag * dawnPower(lv));
      giftOrb();
      notifyHudUpdate();
    }, land);
    showToast(`✨ Every block charges skills twice for ${dawnSecs(lv)}s`);
  } else if (c === 'frost') {
    const mDmg = Math.round(battle.playerMag * (ultLevel('frost')>=5?5.5:4));
    // ULT LV.2: longer freeze (bigger crystal clusters); every Ice Block on the board adds a little more
    const fz = Math.round((( ultLevel('frost') >= 2 ? 7 : 5.5) + countRims('ice') * ICE_ULT_FREEZE) * 10) / 10;
    const wait = FROST_STOP_MS / 1000;           // the enemy is held while the clock runs, then freezes for the full time
    if (battle.bossFreezeTimer <= 0) holdFreezeFx(FROST_STOP_MS);
    battle.bossFrozen = true;
    battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, fz + wait);
    battle.bossChillTimer = Math.max(battle.bossChillTimer, 6.0 + wait);
    spawnCombatVfx('boss', 'frost_skill', FROST_ULT_MS);
    const perCol = ultLevel('frost')>=5?4:ultLevel('frost') >= 2 ? 3 : 2, ctr = battle.skillCtr;
    for (let i = 0; i < 6; i++) window.setTimeout(() => { if (battle.active) SFX.click(); }, FROST_STOP_MS * Math.sqrt((i + 1) / 7));
    // As time stops, snow hangs in the air, drifts down onto the board, freezes the blocks and shatters them top-down
    window.setTimeout(() => {
      if (battle.active && battle.skillCtr === ctr) void frostSnowfall(perCol, 10 + battle.playerMag * 0.5);
    }, FROST_STOP_MS - 80);
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      SFX.iceShatter(4);
      triggerAppShake(true);
    }, FROST_STOP_MS);
    // the words wait until the clock has shattered, so nothing covers them
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      spawnFloat(`❄ ${fz}s!`, true, 'dmg-crit');
      window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) ultBlow(mDmg); }, 120);
    }, FROST_ULT_MS * CLOCK.crack + 120);
    showToast(`❄️ Enemy frozen ${fz}s`);
  } else if (c === 'cleric') {
    const cLv = ultLevel('cleric');
    const heal = Math.round(battle.playerMaxHp * (cLv >= 5 ? 0.65 : cLv >= 3 ? 0.5 : 0.35)); // ULT LV.3: bigger heal + shield
    // Warm Milk (user art): the mug pours, the heal lands on the crown splash (WARM_HIT), then hearts from the
    // milk fly to the board and its light turns the fullest columns one colour.
    spawnCombatVfx('hero', 'cleric_skill', WARM_MS);
    window.setTimeout(() => {
      if (!battle.active) return;
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
      if (cLv >= 3) {
        const sh = Math.round(heal * (cLv>=5?0.5:0.25));
        battle.playerShield += sh;
        setTimeout(() => spawnFloat(`🛡 +${sh}`, false, 'dmg-shield'), 420);
      }
      keepLight(heal);
      zealSmite(heal);
      battle.playerStage = Math.max(0, battle.playerStage - 1);
      battle.playerSlowTimer = 0;
      SFX.heal();
      spawnFloat(`♥ +${heal}`, false, 'dmg-heal');
      setTimeout(() => spawnFloat('✨ CLEANSE & REPAIR!', false, 'dmg-shield'), 220);
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cell = phys.grid[r][col];
          if (!cell) continue;
          if (cell.kind === 'enemy' && cleansable(cell.enemyType)) {
            phys.grid[r][col] = null;
          } else if (cell.kind === 'unit' && cell.cursed) {
            cell.cursed = false;
            cell.overcharged = true;
          }
        }
      }
      applyGravity();
      notifyHudUpdate();
    }, Math.round(WARM_MS * WARM_HIT));
    window.setTimeout(() => {
      if (!battle.active) return;
      const m = warmMilkSplash();
      const from = m.x ? { x: m.x, y: m.y - 40 } : undefined;
      void clericSanctify(cLv >= 2 ? 4 : 3, from).then(slot => {
        if (slot !== null) phys.curPiece = { kind: 'crash', slotIdx: slot };
      });
    }, Math.round(WARM_MS * 0.62));
    showToast(`✨ +${heal} HP, a Crash Orb comes next`);
  }
  notifyHudUpdate();
}

// ───────────────────────── Auto-triggered class skills (skill tree) ─────────────────────────
/** Damage from an auto skill: hits shield first, never kills outright and never skips the 30% Last-Stand gate. */
/** Ice Mage ULT LV.3: a frozen boss takes +25% damage from everything. */
function frozenVuln(): number {
  const queen = (battle.bossChillTimer > 0 || battle.bossFrozen) && hasSetP2('frozenVuln') ? 1.2 : 1;
  return (save.classId === 'frost' && ultLevel('frost') >= 3 && battle.bossFreezeTimer > 0 ? 1.25 : 1) * queen;
}

/** Share of strike power that reaches the enemy: armour, Last Stand, cold bonuses. */
function strikeMult(): number {
  const sObj = getActiveStageObj();
  const armor = Math.min(0.65, 0.14 + (sObj.zone - 1) * 0.10 + (sObj.isBoss ? 0.12 : 0.04));
  const cold = (battle.bossChillTimer > 0 || battle.bossFrozen ? 1 + passiveValue('shatter') / 100 : 1) * frozenVuln();
  return cold * (1 - armor) * (battle.bossEnraged && !battle.liveDuel ? 0.72 : 1);
}
setDealtMult(() => strikeMult() * raidAtkMult());

interface Dealt { hp: number; sh: number }
/** The number over the enemy is exactly what its HP lost; what the shield swallowed is its own blue number (PATCH 233). */
function hitFloat(d: Dealt, variant: string, label = ''): void {
  if (d.sh > 0) spawnFloat(`🛡 -${d.sh}`, true, 'dmg-shield');
  if (d.hp > 0) spawnFloat(`${label}-${d.hp}`, true, variant);
  else if (!d.sh && battle.bossHp > 0) spawnFloat('BRACED', true, 'dmg-shield skill-name'); // Last Stand: only a strike breaks the 30% line
}
function applyAutoSkillDamage(raw: number): Dealt {
  raw *= frozenVuln() * raidAtkMult();
  const sObj = getActiveStageObj();
  const baseDefPct = Math.min(0.65, 0.14 + (sObj.zone - 1) * 0.10 + (sObj.isBoss ? 0.12 : 0.04));
  let left = Math.max(6, Math.round(raw * (1 - baseDefPct)));
  const sh = Math.min(Math.max(0, battle.bossShield), left), before = battle.bossHp;
  battle.bossShield -= sh;
  left -= sh;
  const floor = battle.bossEnraged || battle.liveDuel ? 1 : Math.round(battle.bossMaxHp * 0.3) + 1;
  battle.bossHp = Math.max(Math.min(battle.bossHp, floor), battle.bossHp - left);
  return { hp: before - battle.bossHp, sh };
}

// ───────── Stone and Ice Blocks (PATCH 245): what they pay when they break ─────────
function stoneShield(n: number): void {
  const sh = Math.max(4, Math.round(battle.playerMaxHp * STONE_SHIELD / 100)) * n;
  battle.playerShield += sh;
  SFX.shield();
  spawnFloat(`🛡 +${sh}`, false, 'dmg-shield');
  notifyHudUpdate();
}
registerRimPay({
  stone: stoneShield,
  crush: () => 10 + battle.playerAtk * STONE_CRUSH / 100,
  ice(n) {
    const s = shots('boss', [{ n: n >= 3 ? 'iceBig' : 'ice' }]), ctr = battle.skillCtr;
    playStage(s.ms, s.draw);
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      hitFloat(applyAutoSkillDamage(n * (battle.playerAtk * ICE_SHARDS / 100 + 4)), 'dmg-magic');
      battle.bossChillTimer = Math.max(battle.bossChillTimer, Math.min(ICE_CHILL_MAX, battle.bossChillTimer + n * ICE_CHILL));
      SFX.iceShatter(2);
      const w = document.getElementById('bBossWrap');
      if (w?.className === 'fighter-slot') { w.className = 'fighter-slot recoil-light'; window.setTimeout(() => { w.className = 'fighter-slot'; }, 260); }
      notifyHudUpdate();
    }, PEAK);
  }
});

// ───────── Two-player raid: the shared moments (PATCH 273) ─────────
registerRaidBlows((mult, how) => {
  // my crescent and the partner's cross on the boss; each phone counts its own hero's half
  const ctr = battle.skillCtr, live = (): boolean => battle.active && battle.skillCtr === ctr && battle.bossHp > 0 && !battle.raidDown;
  const flash = powerFlash('hero');
  spawnFloat(how === 'duo' ? 'DUO FINISH!' : 'LOCK BROKEN!', false, 'dmg-crit skill-name');
  playStage(flash.ms, flash.draw);
  SFX.ching();
  window.setTimeout(() => {
    if (!live()) return;
    const x = cuts(2, false, true), hit = cutsHit(2);
    playStage(x.ms, x.draw);
    if (how === 'duo') { const r = shots('boss', [{ n: 'starRing', at: hit }]); playStage(r.ms, r.draw); }
    SFX.classAttack(save.classId, 2, hit);
    window.setTimeout(() => {
      if (!live()) return;
      hitFloat(applyAutoSkillDamage(battle.playerAtk * mult + 20), 'dmg-crit');
      SFX.boom(0.8);
      triggerAppShake(true);
      strikeStop(battle.bossHp <= 0 ? 'kill' : 'last');
      if (how === 'lock') { raid.stun = LOCK.stun; battle.bossAtb = 0; window.setTimeout(() => { if (live()) spawnFloat('STUNNED!', true, 'dmg-crit skill-name'); }, 420); }
      const w = document.getElementById('bBossWrap');
      if (w?.className === 'fighter-slot') { w.className = 'fighter-slot recoil-heavy'; window.setTimeout(() => { w.className = 'fighter-slot'; }, 700); }
      notifyHudUpdate();
    }, hit);
  }, FLASH_MS);
}, share => { void receiveDuelHit(Math.round(battle.playerMaxHp * share), 1, 'The TEAM LOCK'); });

/** Shield a CLASS ART hands the hero. */
function artShield(raw: number): void {
  const n = Math.round(raw);
  if (n <= 0) return;
  battle.playerShield += n;
  spawnCombatVfx('hero', 'skill_ward', 700);
  spawnFloat(`🛡 +${n}`, false, 'dmg-shield');
}
/** DAWN: up to `n` junk blocks vanish, the highest first. */
function clearJunk(n: number): void {
  for (let r = 0; r < ROWS && n > 0; r++) for (let c = 0; c < COLS && n > 0; c++) {
    const cell = phys.grid[r][c];
    if (cell?.kind === 'enemy' && cleansable(cell.enemyType)) { phys.grid[r][c] = null; n--; }
  }
  applyGravity();
}
/** What CLASS ART ranks 3 and 5 add to a strike (data/classArts.ts): a flourish in the class's colour and its mechanic. */
async function artStrike(rank: number, s: { total: number; combo: number; crit: boolean; iron: number; cold: boolean }): Promise<void> {
  if (rank < 3) return;
  const cls = save.classId, top = rank >= 5, ctr = battle.skillCtr;
  const flourish = (): void => {
    const a = ({ striker: 'slashB', vanguard: 'rock', frost: 'iceBig', cleric: 'holyBig', archer: 'needleBig', scythe: 'darkBig' } as const)[cls];
    const f = shots('boss', [{ n: a }, ...(top ? [{ n: 'starRing' as const, at: 90 }] : [])]);
    playStage(f.ms, f.draw);
  };
  const extra = async (share: number, name: string): Promise<void> => {
    spawnFloat(name, false, 'dmg-crit skill-name');
    await bling('hero', SHORT);
    if (!battle.active || battle.skillCtr !== ctr) return;
    flourish();
    SFX.classAttack(cls, 2, 90);
    await sleep(120);
    if (!battle.active || battle.skillCtr !== ctr) return;
    hitFloat(applyAutoSkillDamage(s.total * share), 'dmg-heavy');
    notifyHudUpdate();
    await sleep(360);
  };
  if (cls === 'striker') {
    if (s.combo >= 3) { battle.playerHasteTimer = Math.max(battle.playerHasteTimer, 3); spawnFloat('HASTE', false, 'dmg-magic skill-name'); flourish(); }
    if (top && s.combo >= 4) await extra(0.35, 'SECOND CUT');
  } else if (cls === 'vanguard') {
    if (s.iron) {
      flourish();
      artShield(s.iron * 0.2);
      if (top && s.iron >= battle.playerDef * 2 && !battle.liveDuel && !battle.bossActing && battle.bossAtb > 0) { battle.bossAtb *= 0.7; spawnFloat('ANVIL!', true, 'dmg-crit skill-name'); SFX.boom(); }
    }
  } else if (cls === 'frost') {
    if (battle.skillGauge >= 100) { battle.bossChillTimer = Math.max(battle.bossChillTimer, 3); spawnFloat('WINTER PULSE', true, 'dmg-magic skill-name'); flourish(); }
    else if (top && s.cold) flourish();
  } else if (cls === 'archer') {
    if (s.crit) {
      battle.atkCharge += 2;
      battle.playerAtb = Math.min(100, (battle.atkCharge / CLASSES[cls].atkNeed) * 100);
      if (top) await extra(0.4, 'HAWK SHOT');
      else flourish();
    }
  } else if (cls === 'scythe') {
    if (s.cold) {
      const h = Math.max(1, Math.round(s.total * 0.04));
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + h);
      spawnFloat(`♥ +${h}`, false, 'dmg-heal');
      flourish();
    }
  }
  notifyHudUpdate();
}

/** Cleric Zeal: every heal also smites the enemy for a share of the HP healed. */
function zealSmite(healed: number): void {
  const pct = passiveValue('zeal');
  if (pct <= 0 || healed <= 0) return;
  window.setTimeout(() => {
    if (!battle.active) return;
    const dmg = applyAutoSkillDamage(healed * pct / 100);
    spawnCombatVfx('boss', 'skill_holy', 900);
    hitFloat(dmg, 'dmg-magic dmg-small', 'ZEAL ');
    notifyHudUpdate();
  }, 420);
}

/** Cleric ★ Miracle: once per battle a knockout hit leaves 1 HP and heals. Returns the damage to apply. */
function miracleGuard(left: number): number {
  const pct = passiveValue('miracle');
  if (pct <= 0 || battle.miracleUsed || left < battle.playerHp) return left;
  battle.miracleUsed = true;
  const heal = Math.round(battle.playerMaxHp * pct / 100);
  window.setTimeout(() => {
    if (!battle.active) return;
    battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
    keepLight(heal);
    spawnCombatVfx('hero', 'skill_holylight', HOLY_MS);
    SFX.heal();
    spawnFloat('MIRACLE!', false, 'dmg-crit');
    window.setTimeout(() => spawnFloat(`♥ +${heal}`, false, 'dmg-heal'), Math.round(HOLY_MS * HOLY_HIT));
    notifyHudUpdate();
  }, 300);
  return Math.max(0, battle.playerHp - 1);
}

/** Scythe ★ Frostbite: a chilled / frozen enemy takes frost damage every second (called from tickBattle). */
let frostbiteT = 0;
export function tickFrostbite(dt: number): void {
  const pct = passiveValue('frostbite');
  if (pct <= 0 || !battle.active || !(battle.bossChillTimer > 0 || battle.bossFrozen)) { frostbiteT = 0; return; }
  frostbiteT += dt;
  if (frostbiteT < 1) return;
  frostbiteT -= 1;
  const dmg = applyAutoSkillDamage(battle.playerAtk * pct / 100);
  hitFloat(dmg, 'dmg-magic', '❄ ');
  notifyHudUpdate();
}

/** Vanguard ★ Iron Counter: every hit the shield absorbs is answered with a counter-slam. */
function ironCounter(absorbed:number): void {
  const pct = passiveValue('counter');
  if (pct <= 0) return;
  void announce('IRON COUNTER', SHORT).then(go => {
    if (!go) return;
    const dmg = applyAutoSkillDamage(counterPower(battle.playerAtk,battle.playerDef,absorbed,pct));
    rankBurst('boss',skillLevel('va_counter'),420);
    spawnCombatVfx('boss', 'smash', 420);
    SFX.boom();
    hitFloat(dmg, 'dmg-heavy');
    strikeStop('heavy');
    notifyHudUpdate();
  });
}

/**
 * Vanguard ULT: shield up, a leap off the top of the stage, down again hidden behind the falling colossus
 * (COLOSSUS.impact), revealed in the bash pose when it breaks into shards, then an eased hop home.
 */
function shieldFall(): void {
  const pWrap = document.getElementById('bPlayerWrap');
  const boss = document.getElementById('bBossCanvas'), hero = document.getElementById('bPlayerCanvas');
  if (!pWrap || !boss || !hero) return;
  const hr = hero.getBoundingClientRect(), br = bodyRect(boss);
  const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1;
  const dist = Math.max(0, (br.left - hr.width * 0.15 - (hr.left + hr.width * 0.75)) / zoom) + 20; // shoulder to shoulder with the enemy
  setShieldLanding(hr.left + hr.width / 2 + (dist + 28) * zoom); // the colossus itself crushes into him
  const sky = (hr.bottom + 24) / zoom, K = COLOSSUS, t0 = performance.now();
  pWrap.style.animation = 'none';
  let trail = false;
  const step = (now: number): void => {
    const p = (now - t0) / VANGUARD_ULT_MS;
    if (p >= K.home || !battle.active) {
      heroForceFrame(null);
      pWrap.style.transform = '';
      pWrap.style.animation = '';
      return;
    }
    let x = 0, y = 0, frame = 0;
    if (p >= K.raise && p < K.leap) { frame = 6; y = p > (K.raise + K.leap) / 2 ? 4 : 0; }
    else if (p >= K.leap && p < K.gone) {
      const k = (p - K.leap) / (K.gone - K.leap);
      frame = 6; y = -sky * k * k;
      if (!trail) { trail = true; spawnAfterimages('bPlayerCanvas', 3, 35); }
    } else if (p >= K.gone && p < K.impact) { frame = 6; x = dist; y = -sky; }
    else if (p >= K.impact && p < K.bare) { frame = 3; x = dist; }
    else if (p >= K.bare) {
      const k = (p - K.bare) / (K.home - K.bare);
      x = dist * (1 - k) * (1 - k); y = -16 * Math.sin(Math.PI * k);
    }
    heroForceFrame(frame);
    pWrap.style.transform = `translate(${Math.round(x / 4) * 4}px, ${Math.round(y / 4) * 4}px)`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Archer ULT: bow raised to the sky while the eagle forms, a kick when it leaves, and one enemy reaction per wave of arrows. */
function skyShot(): void {
  const pWrap = document.getElementById('bPlayerWrap'), bWrap = document.getElementById('bBossWrap');
  if (!pWrap || !bWrap) return;
  const T = (k: number): number => ARCHER_ULT_MS * k, hero = battle.skillCtr;
  const at = (k: number, fn: () => void): void => { window.setTimeout(() => { if (battle.active && battle.skillCtr === hero) fn(); }, T(k)); };
  const hit = (heavy: boolean): void => {
    bWrap.className = 'fighter-slot';
    void bWrap.offsetWidth;
    bWrap.className = `fighter-slot ${heavy ? 'recoil-heavy' : 'recoil-light'}`;
    triggerAppShake(heavy);
  };
  heroForceFrame(2);
  window.setTimeout(() => heroForceFrame(5), 110);
  pWrap.style.animation = 'none';
  at(RAIN.fly, () => { pWrap.style.transform = 'translateY(4px)'; triggerAppShake(false); SFX.classAttack('archer', 3, 60); });
  window.setTimeout(() => { pWrap.style.transform = ''; }, T(RAIN.fly) + 130);
  window.setTimeout(() => { heroForceFrame(null); pWrap.style.animation = ''; }, T(RAIN.gate + 0.08));
  const [a, b] = RAIN.rain;
  for (const k of [a + 0.06, (a + b) / 2, b]) at(k, () => { hit(false); SFX.hit(5); });
  at(RAIN.hit, () => { hit(true); SFX.boom(); });
  window.setTimeout(() => { if (bWrap.classList.contains('recoil-heavy')) bWrap.className = 'fighter-slot'; }, T(RAIN.hit) + 820);
}

/** Winter Reaper ULT: scythe raised while the spirit rises, hero and spirit swing together, one heavy enemy reaction. */
function callReaper(): void {
  const pWrap = document.getElementById('bPlayerWrap'), bWrap = document.getElementById('bBossWrap'), ctr = battle.skillCtr;
  if (!pWrap || !bWrap) return;
  const at = (k: number, fn: () => void): void => { window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) fn(); }, REAPER_ULT_MS * k); };
  heroForceFrame(5);
  pWrap.style.animation = 'none';
  at(HARVEST.swing, () => { heroForceFrame(ACT); });
  at(HARVEST.hit - 0.02, () => { heroForceFrame(ACT + 2); window.setTimeout(() => heroForceFrame(ACT + 3), 50); window.setTimeout(() => heroForceFrame(ACT + 5), 130); pWrap.style.transform = 'translateX(8px)'; });
  at(HARVEST.hit, () => {
    bWrap.className = 'fighter-slot';
    void bWrap.offsetWidth;
    bWrap.className = 'fighter-slot recoil-heavy';
    triggerAppShake(true);
    SFX.boom();
    SFX.iceShatter(3);
  });
  // always put the hero back, even when the fight ends mid-way
  window.setTimeout(() => { heroForceFrame(null); pWrap.style.animation = ''; pWrap.style.transform = ''; }, REAPER_ULT_MS * HARVEST.fade);
  window.setTimeout(() => { if (bWrap.classList.contains('recoil-heavy')) bWrap.className = 'fighter-slot'; }, REAPER_ULT_MS * HARVEST.hit + 820);
}

/** Striker ULT: raise the blade while the spirit stag gathers, dash in behind it, cut three times, slide home. */
function rushDash(): void {
  const pWrap = document.getElementById('bPlayerWrap'), bWrap = document.getElementById('bBossWrap');
  const boss = document.getElementById('bBossCanvas'), hero = document.getElementById('bPlayerCanvas');
  if (!pWrap || !bWrap || !boss || !hero) return;
  const hr = bodyRect(hero), br = bodyRect(boss);
  const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1;
  const dist = Math.max(0, (br.left + br.width * 0.1 - hr.right) / zoom);
  const T = (k: number): number => STRIKER_ULT_MS * k, t0 = performance.now(), from = T(RUSH.charge + 0.04), inAt = T(RUSH.ram + 0.02);
  // enemy reactions, one per hit; the finisher is the heavy one
  const hits: [number, boolean][] = [[RUSH.ram, false], ...RUSH.cut.map(t => [t + 0.03, false] as [number, boolean]), [RUSH.burst + 0.01, true]];
  for (const [t, heavy] of hits) window.setTimeout(() => {
    if (!battle.active) return;
    bWrap.className = 'fighter-slot';
    void bWrap.offsetWidth;
    bWrap.className = `fighter-slot ${heavy ? 'recoil-heavy' : 'recoil-light'}`;
    triggerAppShake(heavy);
    if (heavy) { SFX.boom(); window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 820); }
  }, T(t));
  pWrap.style.animation = 'none';
  let trail = false;
  const step = (now: number): void => {
    const t = now - t0;
    if (t >= T(0.96) || !battle.active) {
      heroForceFrame(null);
      pWrap.style.transform = '';
      pWrap.style.animation = '';
      return;
    }
    let x = 0, frame = ACT + 5;
    if (t < from) { frame = ACT + (t < T(RUSH.charge - 0.06) ? 0 : 1); x = t > T(RUSH.charge - 0.06) ? -8 : 0; }       // blade up, lean back
    else if (t < inAt) {
      const k = (t - from) / (inAt - from);
      x = -12 + (dist + 12) * k * k;
      if (!trail) { trail = true; spawnAfterimages('bPlayerCanvas', 4, 35); }
    } else if (t < T(RUSH.home)) {
      // step back between cuts so each one reads as its own swing
      const n = RUSH.cut.findIndex(c => t >= T(c) - 60 && t < T(c));
      const cut = RUSH.cut.findIndex(c => t >= T(c) && t < T(c) + 70);
      x = dist - (n >= 0 ? 12 : 0);
      frame = ACT + (n >= 0 ? 1 : cut >= 0 ? 3 : 5);
    } else {
      const k = 1 - (t - T(RUSH.home)) / T(0.96 - RUSH.home);
      x = dist * k * k;
      frame = 0;
    }
    // Animate flat, rising and overhead cuts on the existing ULT hit times.
    let pose = t < from ? 2 : t < inAt ? 3 : 0;
    if (t >= inAt && t < T(RUSH.home)) {
      for (const [index, beat] of RUSH.cut.entries()) {
        const elapsed = t - T(beat);
        if (elapsed >= -96) pose = swingPose(index, elapsed + 96);
        else if (elapsed >= -128) pose = index * STRIDE + 3;
      }
    }
    heroForceFrame(frame, pose);
    pWrap.style.transform = `translateX(${Math.round(x / 4) * 4}px)`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Shield Slam: he braces while boulders lock onto the shield, charges the whole way (ease-in, 4px steps, afterimages),
 *  breaks the ram on the enemy at RAM.hit, holds, then eases back. */
function shieldCharge(pWrap: HTMLElement): void {
  const boss = document.getElementById('bBossCanvas');
  const hero = document.getElementById('bPlayerCanvas');
  if (!boss || !hero) return;
  const hr = hero.getBoundingClientRect(), br = bodyRect(boss);
  const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1;
  const dist = Math.max(0, (br.left + br.width * 0.12 - (hr.left + hr.width * 0.7)) / zoom);
  const t0 = performance.now(), FORM = Math.round(RAM_MS * RAM.form), HIT = Math.round(RAM_MS * RAM.hit), HOLD = 260, BACK = 320;
  battle.swing = true;
  pWrap.style.animation = 'none';
  let trail = false;
  const step = (now: number): void => {
    const t = now - t0;
    let x = 0;
    if (t < FORM) x = -12 * (t / FORM);                                     // braces while the boulders lock onto the shield
    else if (t < HIT) { const k = (t - FORM) / (HIT - FORM); x = -8 + (dist + 8) * k * k; // ease-in charge
      if (!trail) { trail = true; spawnAfterimages('bPlayerCanvas', 3, 40); } }
    else if (t < HIT + HOLD) x = dist;
    else if (t < HIT + HOLD + BACK) { const k = (t - HIT - HOLD) / BACK; x = dist * (1 - (1 - (1 - k) * (1 - k))); battle.swing = false; }
    else {
      battle.swing = false;
      pWrap.style.transform = '';
      pWrap.style.animation = '';
      return;
    }
    pWrap.style.transform = `translateX(${Math.round(x / 4) * 4}px)`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export async function fireAutoSkill(d: SkillDef, lv: number): Promise<void> {
  if (!battle.active) return;
  const val = activeValue(d, lv);
  const bWrap = document.getElementById('bBossWrap');
  // Shield Slam: the hero builds a stone ram on his shield and charges into the enemy (shieldCharge)
  // instead of the casting pose; the hit lands at RAM.hit of the effect.
  const pWrap = document.getElementById('bPlayerWrap');
  const slam = d.vfx === 'skill_shieldslam';
  // PATCH 264: name, darkness, a star on the weapon (CHING), and only then the move. Two skills from one clear take turns.
  const mom = passiveValue('momentum');
  if (mom > 0) {
    battle.atkCharge += mom;
    battle.playerAtb = Math.min(100, (battle.atkCharge / CLASSES[save.classId].atkNeed) * 100);
  }
  const mine = battle.skillCtr;
  const len = battle.liveDuel ? SHORT : d.capstone ? 900 : FLASH_MS;
  // everything before this one is seen to its end first
  if (!await stageTurn(() => battle.phase !== 'ACTION' && battle.phase !== 'CUTIN', () => battle.active && battle.skillCtr === mine && battle.bossHp > 0, len + 700)) return;
  spawnFloat(d.name + (lv>=3?' LV.'+lv:''), false, 'dmg-magic skill-name');
  const early = !slam && d.vfx !== 'skill_icelance'; // these two need their pose for the move itself
  gatherPower(len, early);
  await bling('hero', len);
  while (battle.active && battle.phase === 'CUTIN') await sleep(40);
  if (!battle.active || battle.skillCtr !== mine || battle.bossHp <= 0) return;
  if (slam && pWrap && !battle.swing && pWrap.className === 'fighter-slot') {
    shieldCharge(pWrap);
  } else if (!slam && !early) heroCast();
  const smiteVfx = d.vfx === 'skill_smite';
  const hitDelay = d.vfx === 'skill_flurry' ? 240 : slam ? Math.round(RAM_MS * RAM.hit) : smiteVfx ? Math.round(SMITE_MS * SMITE_HIT) : Math.round((CLASS_MS[d.vfx || ''] || 0) * (CLASS_HIT[d.vfx || ''] || 0));
  bookStage(Math.min(2600, hitDelay + 1150));
  const lng = 1 + passiveValue('longfreeze') / 100;
  // HP and number fall in the same moment, when the effect hits
  const ctrNow = battle.skillCtr;
  const land = (raw: number, at: number, variant: string, blow: Blow = 'last'): void => {
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctrNow) return;
      hitFloat(applyAutoSkillDamage(raw), variant);
      strikeStop(battle.bossHp <= 0 ? 'kill' : blow);
      notifyHudUpdate();
    }, at);
  };
  // once per ULT the skill also reaches the board: Stone and Ice Blocks, cuts, light (boardSkills.ts)
  castOnBoard(d.id, lv, d.effect === 'shield' ? 420 : d.effect === 'blizzard' ? BLIZZARD_HITS[3] * BLIZZARD_MS : d.effect === 'quake' ? JAWS_MS * JAWS.hit : Math.max(260, hitDelay));
  switch (d.effect) {
    case 'dmg':
    case 'heavy':
    case 'chill': {
      if (d.vfx) spawnCombatVfx('boss', d.vfx, slam ? RAM_MS : smiteVfx ? SMITE_MS : CLASS_MS[d.vfx] || 1100, lv);
      if (slam) for (let i = 0; i < 4; i++) window.setTimeout(() => { if (battle.active) SFX.crunch(i); }, 70 + i * 62); // boulders clack onto the shield
      window.setTimeout(() => {
        SFX.boom(weightOf(d.vfx));
        triggerAppShake(d.effect === 'heavy' || smiteVfx);
        if (bWrap) {
          bWrap.className = 'fighter-slot recoil-heavy';
          window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 660);
        }
      }, hitDelay);
      land(battle.playerAtk * (val / 100) + 8 * lv, Math.max(260, hitDelay), 'dmg-heavy');
      if (d.effect === 'chill') battle.bossChillTimer = Math.max(battle.bossChillTimer, 5 * lng);
      break;
    }
    case 'quake': { // Earthsplitter: heavy hit + STAGGER (enemy attack gauge halved)
      // a chasm runs to the enemy, two slabs rise and bite shut (goldEarth.ts, hit = JAWS.hit)
      const earth = d.vfx === 'skill_earthsplit';
      const dur = earth ? JAWS_MS : 1100, hit = earth ? Math.round(dur * JAWS.hit) : 0;
      if (earth) window.setTimeout(() => { if (battle.active) { SFX.rock(2); triggerAppShake(false); } }, dur * JAWS.crack); // the slabs tear loose
      if (d.vfx) spawnCombatVfx('boss', d.vfx, dur, lv);
      if (!battle.liveDuel) battle.bossAtb = Math.round(battle.bossAtb * 0.5);
      window.setTimeout(() => {
        SFX.boom();
        triggerAppShake(true);
        phys.canvasShake = Math.max(phys.canvasShake, 8);
        if (bWrap) {
          bWrap.className = 'fighter-slot recoil-heavy';
          window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 660);
        }
      }, hit);
      land(battle.playerAtk * (val / 100) + 10 * lv, Math.max(260, hit), 'dmg-heavy');
      window.setTimeout(() => spawnFloat('STAGGER!', true, 'dmg-crit'), Math.max(480, hit + 220));
      break;
    }
    case 'judgement': { // 3 pillars of light: each hits and restores 3% max HP
      const judge = d.vfx === 'skill_judgement';
      if (d.vfx) spawnCombatVfx('boss', d.vfx, judge ? JUDGE_MS : 1300, lv);
      for (let k = 0; k < 3; k++) {
        window.setTimeout(() => {
          if (!battle.active) return;
          const dmg = applyAutoSkillDamage(battle.playerAtk * (val / 100) + 4 * lv);
          const hp = Math.round(battle.playerMaxHp * 0.03 * (1 + passiveValue('healamp') / 100));
          battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + hp);
          keepLight(hp);
          SFX.boom(weightOf(d.vfx));
          triggerAppShake(k === 2);
          strikeStop(k === 2 ? 'last' : 'light');
          hitFloat(dmg, k === 2 ? 'dmg-crit' : 'dmg-heavy');
          spawnFloat(`♥ +${hp}`, false, 'dmg-heal');
          if (bWrap) {
            bWrap.className = 'fighter-slot recoil-heavy';
            window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 380);
          }
          notifyHudUpdate();
        }, judge ? Math.round(SMITE_MS * JUDGE_HIT) + k * JUDGE_GAP : 200 + k * 300);
      }
      break;
    }
    case 'barrage': { // 6 arrows, double on a chilled / frozen enemy
      if (d.vfx) spawnCombatVfx('boss', d.vfx, CLASS_MS.skill_barrage, lv);
      for (let k = 0; k < 6; k++) {
        window.setTimeout(() => {
          if (!battle.active) return;
          const cold = battle.bossChillTimer > 0 || battle.bossFrozen;
          const dmg = applyAutoSkillDamage((battle.playerAtk * (val / 100) + 2 * lv) * (cold ? 2 : 1));
          SFX.classAttack('archer', (k % 3) + 1, 20, 0.52);
          triggerAppShake(k === 5);
          if (k === 5) strikeStop('last');
          hitFloat(dmg, cold ? 'dmg-crit' : 'dmg-heavy');
          notifyHudUpdate();
        }, 320 + k * 120);
      }
      break;
    }
    case 'execute': { // one heavy blow, double below half HP
      const low = battle.bossHp < battle.bossMaxHp * 0.5;
      if (d.vfx) spawnCombatVfx('boss', d.vfx, CLASS_MS.skill_execute, lv);
      window.setTimeout(() => {
        SFX.boom(weightOf(d.vfx));
        triggerAppShake(true);
        if (bWrap) {
          bWrap.className = 'fighter-slot recoil-heavy';
          window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 660);
        }
      }, hitDelay);
      land((battle.playerAtk * (val / 100) + 10 * lv) * (low ? 2 : 1), hitDelay, low ? 'dmg-crit' : 'dmg-heavy');
      if (low) window.setTimeout(() => spawnFloat('EXECUTE!', true, 'dmg-crit'), hitDelay + 220);
      break;
    }
    case 'blizzard': { // 4 hail volleys, each its own hit, and the enemy is chilled
      // four walls of driven snow roll into the enemy; each hit lands as its wall breaks (PATCH 214)
      const storm: Dealt = { hp: 0, sh: 0 };
      if (d.vfx) spawnCombatVfx('boss', d.vfx, BLIZZARD_MS, lv);
      for (let k = 0; k < 4; k++) {
        window.setTimeout(() => { if (battle.active) SFX.gale(k); }, Math.max(0, BLIZZARD_HITS[k] * BLIZZARD_MS - 330));
        window.setTimeout(() => {
          if (!battle.active) return;
          const dmg = applyAutoSkillDamage(battle.playerAtk * (val / 100) + 3 * lv);
          storm.hp += dmg.hp;
          storm.sh += dmg.sh;
          SFX.iceShatter(k);
          triggerAppShake(k === 3);
          strikeStop(k === 3 ? 'last' : 'light');
          if (bWrap) {
            bWrap.className = 'fighter-slot ' + (k === 3 ? 'recoil-heavy' : 'recoil-light');
            window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, k === 3 ? 700 : 260);
          }
          if (k === 3) hitFloat(storm, 'dmg-crit'); // one number for the whole storm, four would pile up
          notifyHudUpdate();
        }, BLIZZARD_HITS[k] * BLIZZARD_MS);
      }
      battle.bossChillTimer = Math.max(battle.bossChillTimer, 5 * lng);
      break;
    }
    case 'cuts': { // Thousand Cuts: five crescents, then every wound opens at once (the last one counts double)
      const hit = cutsHit(5) + PEAK, c = cuts(5, false, true);
      playStage(c.ms, c.draw);
      window.setTimeout(() => { if (battle.active && d.vfx) spawnCombatVfx('boss', d.vfx, 1300, lv); }, hit - 286); // its X peaks on the hit
      for (let k = 0; k < 5; k++) window.setTimeout(() => { if (battle.active) SFX.classAttack('striker', (k % 3) + 1, 40, 0.5); }, k * CUT_GAP);
      window.setTimeout(() => {
        if (!battle.active) return;
        const sum: Dealt = { hp: 0, sh: 0 };
        for (let k = 0; k < 5; k++) {
          const dmg = applyAutoSkillDamage((battle.playerAtk * (val / 100) + 2 * lv) * (k === 4 ? 2 : 1));
          sum.hp += dmg.hp;
          sum.sh += dmg.sh;
        }
        SFX.boom(0.8);
        triggerAppShake(true);
        if (bWrap) {
          bWrap.className = 'fighter-slot recoil-heavy';
          window.setTimeout(() => { bWrap.className = 'fighter-slot'; }, 660);
        }
        hitFloat(sum, 'dmg-crit');
        strikeStop('crit');
        notifyHudUpdate();
      }, hit);
      break;
    }
    case 'heal': {
      const amt = Math.round(battle.playerMaxHp * (val / 100) * (1 + passiveValue('healamp') / 100));
      // Holy Light: the heal lands when the angel wings open (HOLY_HIT of the user's sheet)
      const holy = d.vfx === 'skill_holylight', rest = d.vfx === 'skill_battlerest';
      // Battle Rest (Vanguard): the heal lands when the geode stands open
      const healAt = holy ? Math.round(HOLY_MS * HOLY_HIT) : rest ? Math.round(GEODE_MS * GEODE.heal) : 0;
      if (d.vfx) spawnCombatVfx('hero', d.vfx, holy ? HOLY_MS : rest ? GEODE_MS : 1100, lv);
      window.setTimeout(() => {
        if (!battle.active) return;
        battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + amt);
        battle.playerShield += Math.round(amt * passiveValue('sanctuary') / 100);
        keepLight(amt);
        zealSmite(amt);
        battle.playerStage = getAbStage(battle.playerHp, battle.playerMaxHp);
        SFX.heal();
        notifyHudUpdate();
        window.setTimeout(() => spawnFloat(`♥ +${amt}`, false, 'dmg-heal'), healAt ? 60 : 200);
      }, healAt);
      break;
    }
    case 'shield': {
      battle.playerShield += Math.round(val);
      const wall = d.vfx === 'skill_bulwark';
      if (d.vfx) spawnCombatVfx('hero', d.vfx, wall ? WALL_MS : 1100, lv);
      if (wall) WALL.up.slice(0,lv>=5?3:lv>=3?2:1).forEach((t, i) => window.setTimeout(() => { if (battle.active) { SFX.crunch(i); triggerAppShake(false); } }, (t + 0.04) * WALL_MS)); // three stone shields
      if (!wall) SFX.shield(); // the wall's own shield rings when its gold flows back (cues.ts)
      window.setTimeout(() => spawnFloat(`🛡 +${Math.round(val)}`, false, 'dmg-shield'), wall ? Math.round(WALL.ring * WALL_MS) : d.vfx === 'skill_ward' ? 660 : 320);
      break;
    }
    case 'haste': {
      battle.playerHasteTimer = Math.max(battle.playerHasteTimer, val);
      if (d.vfx) spawnCombatVfx('hero', d.vfx, 1100, lv);
      break;
    }
    case 'freeze': {
      battle.bossFrozen = true;
      battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, val * lng);
      battle.bossChillTimer = Math.max(battle.bossChillTimer, (val + 1) * lng);
      if (d.vfx) spawnCombatVfx('boss', d.vfx, 1100, lv);
      SFX.boom(weightOf(d.vfx));
      break;
    }
  }
  notifyHudUpdate();
}

/** Called by the block-detonation code: advances every unlocked auto skill that listens to this color. */
export function onBlocksBroken(group: string, count: number): void {
  if (!battle.active || count <= 0) return;
  if (save.farm && !battle.pvpOpponent && !battle.liveDuel && !dev.training) farmRun.ripe += grow(save.farm, group, count);
  raidBlocks(group, count);
  if (group === CLASSES[save.classId].atkColor && hasSpecial(save.towerBest, !!battle.pvpOpponent || battle.liveDuel)) {
    const total = (battle.skillCtr.special || 0) + count;
    battle.skillCtr.special = total % SPECIAL_NEED;
    if (total >= SPECIAL_NEED) void fireSpecial(Math.floor(total / SPECIAL_NEED));
  }
  chargeSkills(group, count);
  onGearBlocksBroken(group as GearColor, count);
  notifyHudUpdate();
}
function chargeSkills(group: string, count: number): void {
  for (const { node, lv } of formSkills()) {
    if (node.color !== group || !node.need) continue;
    battle.skillCtr[node.id] = (battle.skillCtr[node.id] || 0) + count;
    while (battle.skillCtr[node.id] >= node.need) {
      battle.skillCtr[node.id] -= node.need;
      void fireFormSkill(node, lv);
    }
  }
  for (const d of SKILLS[save.classId]) {
    if (d.kind !== 'active' || d.color !== group || !d.need) continue;
    const lv = skillLevel(d.id);
    if (!lv) continue;
    battle.skillCtr[d.id] = (battle.skillCtr[d.id] || 0) + count;
    while (battle.skillCtr[d.id] >= d.need) {
      battle.skillCtr[d.id] -= d.need;
      void fireAutoSkill(d, lv);
    }
  }
}
// ───────── high classes of the Ice Mage (PATCH 333) ─────────
/** The active nodes of the two high class trees (data/highTree.ts). Existing art for now; LV.1/2/3 use the three looks. */
async function fireFormSkill(node: HighNode, lv: number): Promise<void> {
  const ctr = battle.skillCtr, look = lv * 2 - 1;
  if (!await announce(node.name + (lv > 1 ? ' LV.' + lv : ''))) return;
  const land = (fx: () => void, at: number): void => { window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) { fx(); notifyHudUpdate(); } }, at); };
  if (node.id === 'hw_breath') {
    bookStage(1300);
    spawnCombatVfx('boss', 'skill_freeze', 1100, look);
    setFreeze(breathSecs(lv) * (1 + passiveValue('longfreeze') / 100));
    SFX.boom(weightOf('skill_freeze'));
  } else if (node.id === 'hw_nail') {
    const hit = 420;
    bookStage(hit + 1150);
    spawnCombatVfx('boss', 'skill_icelance', 1100, look);
    land(() => {
      if (nail(lv)) return;
      hitFloat(applyAutoSkillDamage(battle.playerMag * NAIL_POWER), 'dmg-magic');
      battle.bossChillTimer = Math.max(battle.bossChillTimer, 5);
      strikeStop(battle.bossHp <= 0 ? 'kill' : 'heavy');
    }, hit);
  } else if (node.id === 'hs_star') {
    const n = blocksInLight();
    if (!n) { spawnFloat('NO LIGHT', false, 'dmg-magic skill-name'); return; }
    const s = shots('boss', Array.from({ length: Math.min(4, 1 + lv) }, () => ({ n: 'ice' as const })));
    bookStage(1300);
    playStage(s.ms, s.draw);
    land(() => {
      SFX.iceShatter(lv);
      triggerAppShake(lv >= 3);
      hitFloat(applyAutoSkillDamage(n * starPower(lv) * battle.playerMag), 'dmg-magic');
      strikeStop(battle.bossHp <= 0 ? 'kill' : 'heavy');
    }, PEAK);
  } else if (node.id === 'hs_veil') {
    const sh = Math.round(battle.playerMaxHp * veilShare(lv) * blocksInLight());
    if (!sh) { spawnFloat('NO LIGHT', false, 'dmg-magic skill-name'); return; }
    battle.playerShield += sh;
    bookStage(1300);
    spawnCombatVfx('hero', 'skill_ward', 1100, look);
    SFX.shield();
    land(() => spawnFloat(`🛡 +${sh}`, false, 'dmg-shield'), 660);
  }
  notifyHudUpdate();
}
registerHighClass({
  charge: (group, n) => { chargeSkills(group, n); notifyHudUpdate(); },
  shatter(raw, n, coffin) {
    const ctr = battle.skillCtr, big = n >= 8, s = shots('boss', [{ n: big ? 'iceBig' : 'ice' }]);
    bookStage(1100);
    playStage(s.ms, s.draw);
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== ctr) return;
      SFX.iceShatter(big ? 4 : 2);
      triggerAppShake(big);
      // the coffin is an ULT: it follows the combo like the others
      hitFloat(applyAutoSkillDamage(raw * (coffin ? Math.max(getComboMult(), save.comboPar ?? 1.6) : 1)), big ? 'dmg-crit' : 'dmg-heavy');
      spawnFloat(`SHATTER x${n}`, true, 'dmg-magic skill-name');
      strikeStop(big ? 'last' : 'heavy');
      const w = document.getElementById('bBossWrap');
      if (w?.className === 'fighter-slot') { w.className = 'fighter-slot recoil-heavy'; window.setTimeout(() => { w.className = 'fighter-slot'; }, 420); }
      notifyHudUpdate();
    }, PEAK);
  }
});

// Apply the entire clear synchronously. Only the visual burst is delayed.
export async function fireSpecial(times: number): Promise<void> {
  const id = save.classId;
  const spec = SPECIALS[id];
  if (!await announce(spec.name + (times > 1 ? ' x' + times : ''), 900)) return;
  const pal = PAL[spec.palette];
  const hero = anchorOf('hero');
  // Polar Night takes its time: night, moon, aurora, and only then the light falls and freezes
  const polar = id === 'frost', wait = polar ? Math.round(POLAR_MS * POLAR.hit) : 230;
  if (polar) {
    const fresh = battle.bossFreezeTimer <= 0;
    polarWrap(fresh);
    if (fresh) { holdFreezeFx(wait); noCrystal(POLAR_MS); }
    heroCast();
    spawnCombatVfx('boss', 'skill_polar', POLAR_MS);
    SFX.polar();
  }
  gather(hero.x, hero.y, { pal, radius: 32, ms: 240 });
  const counters = battle.skillCtr;
  bookStage(wait + 1150);
  SFX.unitSkill('skill');
  bumpQuest('class_special', times);
  const max = battle.playerMaxHp;
  const blows: number[] = []; // land together with the effect
  let shield = 0, mend = 0;
  for (let i = 0; i < times; i++) {
    switch (id) {
      case 'striker':
        blows.push(battle.playerAtk * 1.8);
        battle.skillGauge = Math.min(100, battle.skillGauge + 12);
        break;
      case 'vanguard':
        shield += Math.round(max * 0.12);
        blows.push(battle.playerDef * 2);
        break;
      case 'frost':
        blows.push(battle.playerMag * (battle.bossFreezeTimer > 0 ? 2.25 : 1.5));
        setFreeze(1.5 + (battle.bossFreezeTimer > 0 ? 0 : wait / 1000)); // the freeze is only seen once the light lands
        break;
      case 'cleric': {
        const amount = Math.round(max * 0.12);
        mend += amount;
        battle.playerSlowTimer = 0;
        break;
      }
      case 'archer':
        blows.push(battle.playerAtk * 1.6);
        battle.bossAtb = Math.max(0, battle.bossAtb - 20);
        break;
      case 'scythe':
        blows.push(battle.playerAtk + battle.playerMag);
        gearHeal(max * (battle.playerHp < max / 2 ? 0.12 : 0.06), false);
        break;
    }
  }
  battle.playerShield += shield;
  window.setTimeout(() => {
    if (!battle.active || battle.skillCtr !== counters) return;
    const hit = anchorOf(spec.target);
    burst(hit.x, hit.y, { pal, count: 26, speed: 115, ground: hit.ground, life: 0.55 });
    if (!polar) spawnCombatVfx(spec.target, spec.fx, spec.fx === 'skill_bulwark' ? WALL_MS : 650);
    if (id === 'vanguard') spawnCombatVfx('boss', 'smash', 440);
    if (mend) window.setTimeout(() => { // Dawn Halo: healed when the band of light has settled round her
      if (!battle.active || battle.skillCtr !== counters) return;
      SFX.heal();
      const over = mend - gearHeal(mend, false);
      battle.playerShield += over;
      if (over > 0) spawnFloat('Shield +' + over, false, 'dmg-shield');
      notifyHudUpdate();
    }, Math.round(DAWN_MS * DAWN_HIT));
    // boom, number and HP wait for the frame on which the arrow or the scythe arrives
    const lands = polar ? 0 : Math.round(650 * (CLASS_HIT[spec.fx] ?? 0.08));
    if (id === 'striker') SFX.classAttack('striker', 1, lands);
    window.setTimeout(() => {
      if (!battle.active || battle.skillCtr !== counters) return;
      if (!mend && id !== 'vanguard') SFX.boom(polar ? 0.35 : weightOf(spec.fx));
      if (!blows.length) return;
      const sum: Dealt = { hp: 0, sh: 0 };
      for (const raw of blows) { const d = applyAutoSkillDamage(raw); sum.hp += d.hp; sum.sh += d.sh; }
      hitFloat(sum, 'dmg-heavy');
      strikeStop('last');
      notifyHudUpdate();
    }, lands);
    if (shield > 0) spawnFloat('Shield +' + shield, false, 'dmg-shield');
  }, wait);
}

// ───────── Gear colour bonuses + gear sets (PATCH 109) ─────────

/** Rare+ gear of the broken colour adds its bonus; a full set fires its skill on a 6+ clear. */
function onGearBlocksBroken(color: GearColor, count: number): void {
  if (count <= 0) return;
  const v = gearColorBonus(color);
  if (v > 0) {
    if (color === 'crimson') {
      battle.atkCharge += count * v / 100;
      battle.playerAtb = Math.min(100, (battle.atkCharge / CLASSES[save.classId].atkNeed) * 100);
    } else if (color === 'frost') {
      if (count >= 3 && Math.random() * 100 < v) {
        battle.bossChillTimer = Math.max(battle.bossChillTimer, 2);
        spawnFloat('❄ CHILL', true, 'dmg-magic');
      }
    } else if (color === 'emerald') {
      gearHeal(battle.playerMaxHp * count * v / 100, false);
    } else if (color === 'gold') {
      const sh = Math.round(battle.playerMaxHp * count * v / 100);
      if (sh > 0) {
        battle.playerShield += sh;
        spawnFloat(`🛡 +${sh}`, false, 'dmg-shield');
      }
    }
  }
  if (color === 'crimson' && count >= 4 && hasSetP2('redCrit') && !setState.sureCrit) {
    setState.sureCrit = true;
    spawnFloat('NEXT: CRIT', false, 'dmg-crit skill-name');
  }
  if (color === 'emerald' && count >= 4 && hasSetP2('sugarRush')) setHaste(5);
  if (battle.dropChain >= 2 && hasSetP2('fallingStar')) {
    void announce('FALLING STAR').then(go => {
      if (!go) return;
      bookStage(FALLING_STAR.hits[0] + 800);
      playStage(FALLING_STAR.ms, FALLING_STAR.draw);
      effectSound('boss', 'set_star', FALLING_STAR.ms);
      setBlow(battle.playerMag * 0.6, FALLING_STAR.hits[0], 'dmg-magic', 0.3);
    });
  }
  if (count < SET_MIN_CLEAR) return;
  const now = performance.now() / 1000;
  for (const set of fullSets()) {
    if (set.color !== color || (setState.cd[set.id] || 0) > now) continue;
    setState.cd[set.id] = now + SET_COOLDOWN;
    void fireSetSkill(set);
  }
}

function gearHeal(amount: number, big: boolean): number {
  keepLight(amount);
  const heal = Math.min(battle.playerMaxHp - battle.playerHp, Math.round(amount));
  if (heal <= 0) return 0;
  battle.playerHp += heal;
  battle.playerStage = getAbStage(battle.playerHp, battle.playerMaxHp);
  spawnFloat(`♥ +${heal}`, false, 'dmg-heal');
  if (big) { SFX.heal(); spawnCombatVfx('hero', 'heal', 800); }
  zealSmite(heal);
  return heal;
}

function setFreeze(sec: number): void {
  if (battle.liveDuel) { battle.bossChillTimer = Math.max(battle.bossChillTimer, sec); return; }
  battle.bossFrozen = true;
  battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, sec);
  battle.bossChillTimer = Math.max(battle.bossChillTimer, sec + 2);
}

/** One blow of a set: HP, number, shake and recoil on the frame where its picture lands. */
function setBlow(raw: number, at: number, variant = 'dmg-heavy', weight = 0.6): void {
  const ctr = battle.skillCtr;
  window.setTimeout(() => {
    if (!battle.active || battle.skillCtr !== ctr) return;
    const dmg = applyAutoSkillDamage(raw);
    SFX.boom(weight);
    triggerAppShake(weight >= 0.5);
    const bWrap = document.getElementById('bBossWrap');
    if (bWrap?.className === 'fighter-slot') {
      bWrap.className = 'fighter-slot recoil-heavy';
      window.setTimeout(() => { if (bWrap.classList.contains('recoil-heavy')) bWrap.className = 'fighter-slot'; }, 420);
    }
    hitFloat(dmg, variant);
    strikeStop(weight >= 0.7 ? 'last' : 'light');
    notifyHudUpdate();
  }, at);
}

function setHaste(sec: number): void {
  if (battle.playerHasteTimer <= 0) spawnFloat('⚡ HASTE', false, 'dmg-crit skill-name');
  battle.playerHasteTimer = Math.max(battle.playerHasteTimer, sec);
}
/** Aurora Shrine, 2 pieces: the veil halves this hit if it is up. */
function veilGuard(left: number): number {
  if (left <= 1 || setState.veil > 0 || !hasSetP2('veil')) return left;
  setState.veil = VEIL_S;
  const v = shots('hero', [{ n: 'aurora' }]);
  playStage(v.ms, v.draw);
  window.setTimeout(() => spawnFloat('VEIL -50%', false, 'dmg-shield'), 160);
  return Math.round(left / 2);
}

/** Full-set skill (3 pieces). Pictures and hit times: graphics/setFx.ts. */
export async function fireSetSkill(set: GearSetDef): Promise<void> {
  // the Holly Bloom clears blocks: only while the board is at rest
  if (!await announce(`★ ${set.p3.name}`, 900, () => set.p3.kind !== 'hollyBloom' || battle.phase === 'PUZZLE')) return;
  const atk = battle.playerAtk, mag = battle.playerMag, max = battle.playerMaxHp, ctr = battle.skillCtr;
  const fx = SET_FX[set.p3.kind], hits = fx?.hits ?? [0];
  bookStage(hits[hits.length - 1] + 1150);
  if (fx) {
    playStage(fx.ms, fx.draw);
    effectSound('boss', `set_${set.p3.kind}`, fx.ms);
  }
  /** Something that happens when the picture gets there. */
  const then = (at: number, fn: () => void): void => {
    window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) { fn(); notifyHudUpdate(); } }, at);
  };
  const shield = (share: number, at: number): void => {
    const sh = Math.round(max * share);
    battle.playerShield += sh;
    SFX.shield();
    then(at, () => spawnFloat(`🛡 +${sh}`, false, 'dmg-shield'));
  };
  const ult = (n: number): void => {
    battle.skillGauge = Math.min(100, battle.skillGauge + n);
    then(240, () => spawnFloat(`ULT +${n}%`, false, 'dmg-magic'));
  };
  switch (set.p3.kind) {
    case 'cookieWall':
      spawnCombatVfx('hero', 'cookie_wall', 1200);
      shield(0.2, 620); // the biscuits lock
      break;
    case 'hollyBloom': {
      gearHeal(max * 0.15, true);
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cell = phys.grid[r][col];
          if (cell?.kind === 'enemy' && cleansable(cell.enemyType)) phys.grid[r][col] = null;
          else if (cell?.kind === 'unit' && cell.cursed) cell.cursed = false;
        }
      }
      applyGravity();
      break;
    }
    case 'avalanche':
      setBlow(atk * 1.5, hits[0], 'dmg-heavy', 0.7);
      then(hits[0] + 60, () => { setFreeze(2.5); holdFreezeFx(400); }); // the ice closes once the enemy stands still
      break;
    case 'queensPrison':
      setBlow(mag * 2, hits[0], 'dmg-magic', 0.5);
      then(hits[0] + 60, () => { setFreeze(4); holdFreezeFx(400); });
      break;
    case 'cannonVolley':
      for (const at of hits) setBlow(atk * 0.7, at, 'dmg-heavy', 0.7);
      break;
    case 'wishingStar':
      then(hits[0], () => { gearHeal(max * 0.1, true); });
      ult(20);
      break;
    case 'bloodFeast': {
      const cost = Math.min(battle.playerHp - 1, Math.round(battle.playerHp * 0.08));
      if (cost > 0) {
        battle.playerHp -= cost;
        spawnFloat(`-${cost}`, false, 'dmg-boss');
      }
      setBlow(atk * 3, hits[0], 'dmg-heavy', 1);
      break;
    }
    case 'eruption':
      setBlow(atk * 2.6, hits[0], 'dmg-heavy', 0.9);
      then(hits[0], () => { setState.burn = Math.max(setState.burn, 8); });
      break;
    case 'sugarStorm':
      then(hits[0], () => { gearHeal(max * 0.15, false); SFX.heal(); setHaste(8); });
      ult(15);
      break;
    case 'starfall':
      for (const at of hits) setBlow(mag * 0.55, at, 'dmg-magic', at === hits[hits.length - 1] ? 0.7 : 0.3);
      break;
    case 'lastBell':
      shield(0.2, 200);
      then(hits[0], () => {
        if (!battle.liveDuel) battle.bossAtb = 0;
        spawnFloat('TURN RESET', true, 'dmg-crit skill-name');
        triggerAppShake(true);
      });
      break;
    case 'spiritClaws':
      for (const at of hits) setBlow(Math.max(atk, mag) * 0.85, at, 'dmg-magic', 0.4);
      then(hits[2], () => { gearHeal(max * 0.1, false); });
      break;
  }
  notifyHudUpdate();
}

/** Called every battle frame: Holly regen, Snow King longer chill, Caldera embers, Aurora veil. */
export function tickGearSets(dt: number): void {
  if (!battle.active) return;
  if (hasSetP2('greenRegen')) {
    setState.regenT += dt;
    if (setState.regenT >= 3) {
      setState.regenT -= 3;
      const heal = Math.min(battle.playerMaxHp - battle.playerHp, Math.round(battle.playerMaxHp * 0.01));
      if (heal > 0) { battle.playerHp += heal; keepLight(heal); notifyHudUpdate(); }
    }
  }
  if (setState.veil > 0) setState.veil -= dt;
  if (setState.burn > 0) {
    setState.burn -= dt;
    setState.burnT += dt;
    if (setState.burnT >= 1 || (setState.burn <= 0 && setState.burnT > 0.5)) { // the last second counts too
      setState.burnT = Math.max(0, setState.burnT - 1);
      const d = applyAutoSkillDamage(battle.playerAtk * EMBER_PCT / 100);
      if (d.hp > 0 || d.sh > 0) { // silent while Last Stand holds
        hitFloat(d, 'dmg-heavy', '🔥 ');
        const f = shots('boss', [{ n: 'fire', dy: 5 }]);
        playStage(f.ms, f.draw);
      }
      notifyHudUpdate();
    }
  } else setState.burnT = 0;
  const c = battle.bossChillTimer;
  if (c > setState.lastChill + 0.05 && hasSetP2('chillLonger')) battle.bossChillTimer = c + (c - setState.lastChill) * 0.5;
  setState.lastChill = battle.bossChillTimer;
}

/** Battle start: reset set cooldowns, Gingerbread Guard opening shield. */
export function gearSetBattleStart(meal: SetP2 | '' = ''): void {
  resetSetState();
  setState.meal = meal;
  if (hasSetP2('startShield')) battle.playerShield += Math.round(battle.playerMaxHp * 0.1);
}

/** Marshal Nutcracker 2 pieces: a red clear of 4+ makes the next strike a sure crit. */
function takeSureCrit(): boolean {
  if (!setState.sureCrit) return false;
  setState.sureCrit = false;
  return true;
}

/**
 * LIVE duel (PATCH 65): the other player's strike landed on us. `raw` is the damage they
 * computed on their side; we apply our own shield / Glacier Armor / thorns and own our HP.
 */
export async function receiveDuelHit(raw: number, mult: number, who: string): Promise<void> {
  if (!battle.active) return;
  const pWrap = document.getElementById('bPlayerWrap');
  const bWrap = document.getElementById('bBossWrap');
  const heavy = raw >= battle.playerMaxHp * 0.06;
  if (bWrap) bWrap.className = 'fighter-slot strike-b';
  spawnAfterimages('bBossCanvas', 2, 45);
  if (heavy) SFX.hurtHeavy();
  else SFX.bossHit();
  if (pWrap) pWrap.className = 'fighter-slot recoil-p';
  classImpact(battle.pvpOpponent?.classId ?? '', heavy);
  triggerAppShake(heavy);
  let left = Math.max(1, Math.round(raw * mult));
  const gArmor = passiveValue('glacierarmor');
  if (gArmor > 0 && battle.playerShield > 0) {
    left = Math.round(left * (1 - gArmor / 100));
    window.setTimeout(() => spawnFloat('🧊 ARMOR', false, 'dmg-shield'), 120);
    spawnCombatVfx('hero', 'glacier_armor', 900);
  }
  if (battle.playerShield > 0) {
    const abs = Math.min(battle.playerShield, left);
    battle.playerShield -= abs;
    left -= abs;
    if (abs > 0) ironCounter(abs);
  }
  left = miracleGuard(veilGuard(left));
  battle.playerHp = Math.max(0, battle.playerHp - left);
  if (left > 0) {
    const appW = document.getElementById('app')?.offsetWidth || 380;
    spawnPixelSplatter(appW * 0.28, 130, heavy ? 3 : 2);
    spawnStageSplatter('hero', heavy ? 3 : 2);
  }
  spawnFloat(left > 0 ? `-${left}` : '🛡', false, left > 0 ? 'dmg-boss' : 'dmg-shield');
  const thorns = passiveValue('reflect');
  if (thorns > 0 && raw > 0) {
    const back = thornPower(raw,battle.playerDef,thorns);
      rankBurst('hero',skillLevel('va_hide'),450);
    window.setTimeout(() => { if (!battle.active) return; hitFloat(applyAutoSkillDamage(back), 'dmg-heavy dmg-small', 'Thorns '); notifyHudUpdate(); }, 300);
  }
  battle.playerStage = Math.max(battle.playerStage, getAbStage(battle.playerHp, battle.playerMaxHp));
  notifyHudUpdate();
  if (battle.playerHp <= 0) {
    callbacks?.onLose(`${who} knocked you out!`);
    return;
  }
  strikeStop(heavy ? 'last' : 'light');
  await sleep(420 + stopMs(heavy ? 'last' : 'light'));
  if (bWrap?.classList.contains('strike-b')) bWrap.className = 'fighter-slot return-b';
  await sleep(320);
  if (pWrap?.classList.contains('recoil-p')) pWrap.className = 'fighter-slot';
}
