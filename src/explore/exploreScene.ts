import { drawPool, placePools, poolArt, poolsUsed, resumePools, type Pool } from './pools';
import type { BotSpot } from '../data/botBrain';
import { openPool } from '../ui/deepFishing';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { gearLookSheets, myGear, warmGear } from '../graphics/gearLook';
import { openDev } from '../ui/devMode';
import { challenge, elsewhere, isLive, onlineOn, peekZone, placeMe, registerChallenge, walkOthers, wildsArea, type Walker } from '../online/world';
import { ensurePlayerPvpId } from '../online/pvpTypes';
import { brawlArt, drawBrawl, drawBursts, endBrawl, hurtBy, tickBrawls, type Brawl } from './brawl';
import { thanks } from '../data/avatarPicks';
import { dropAvatar, isAvatar, tickAvatars, tireAvatars, type Avatar, type Ground } from './avatars';
import { cancelLiveDuel, duelStarted, hostWildsDuel, joinWildsDuel, waitingIn } from '../battle/liveDuel';
import { triggerAppShake } from '../battle/physics';
import { type Foundry, buildFoundry, bakeFoundry, drawFoundry, drawDepot } from './foundry';
import { assemble, pave, fixtures, courtArt, furnish, type Court } from './courts';
import { type Candy, makeCandy, paintSyrup, drawCandy, candyArt, SYRUP_SPEED, BONBON_HP } from './candy';
import { type Magma, makeMagma, heatTick, inLava, riverBed, drawRivers, forgeArt } from './magma';
import { wildFoe } from '../data/wildFoes';
import { realmFoe, type Gait } from '../data/realmFoes';
import { applyControl, walkMode } from '../ui/touchControls';
import { initJoystick, joy, resetJoystick } from '../ui/joystick';
import { ZONE_COUNT, REALMS } from '../data/realms';
import { drawWildStrikeFx, wildStrikeArt, wildStrikeDirection, isRangedStrike, wildStrikeRange, wildStrikeTiming } from './wildStrikeFx';
import { drawChibi, isChibi } from '../graphics/chibiBoss';
import { siteLots, vacantSiteTiles } from './siteArt';
import { bank, cutPass, joinBank, paintPass, type BossPass } from './bossPass';
import { paintArena, livingGround, livingActors, type LivingState } from './livingWilds';
import { onAccountChange, verifyWildsTester } from '../online/account';
import { siteTrial } from '../data/siteTrials';
import { mountRescue } from './rescue';
import { puzzleKinds, mountPuzzle } from './winterSites';
import { eventNames, localEvents, sitePairs } from './eventArt';
import { drawChest, drawEvent, drawHoard, drawMeadowMark, drawPoi, eventHeight, poiPaths } from './poiArt';
import { choicesFor, CLASS_LABEL, dealEvents, describeChoice, describeEdge, describeGain, KINDNESS_GIFT, KINDNESS_GOAL, rollOutcome, WILD_EVENT, type Choice, type Edge, type Gain } from '../data/wildEvents';
import { SHOP_CONSUMABLES } from '../data/campFacilities';
import { BAG_STACK } from '../data/shop';
import { rollGearDrop } from '../data/gear';
import { paintBridges, paintForest } from './forest';
import { clearCourt, closeDoor, doorAir, doorArtPath, doorDots, doorGoal, doorGround, doorStep, doorTall, makeDoor, openDoor, resumeDoor, tickDoor, type BossDoor, type DoorHands } from './bossDoor';
import { gateWindow, paintDoorPic, witnessWindow, type DoorUi } from './doorWindows';
import { skyAt } from './mirrorIce';
import { doorPay, jailerStage, toll } from '../data/bossDoors';
import { bakeScene, drawLights, drawPlants, LOOKS, paintGround, plant, sceneArt, sceneArtPath, sceneProp, sidePaths, themedLandmark, themedSite, whenScene, type Scene } from './scenery';
import { bakeFloor, FLOOR_TIP, floorAir, floorDots, floorGround, floorTall, floorTile, floorVeil, heroJump, heroMirror, iceMove, icy, islandWon, ISLE_CHEST, jumping, makeFloor, resumeFloor, shapeFloor, STAR_CHEST, surfaceSpeed, tickFloor, WAVE_DONE, winWave, type Floor, type Hands } from './realmFloor';
import { meadowGate, meadowHut, meadowPOI, meadowSteps } from './meadow';
import { normalizeDifficulty, stageForDifficulty, type Difficulty } from '../data/difficulty';
import { bumpQuest } from '../state/questState';
/**
 * Free-roam "Wilds" exploration (Final-Fantasy style visible monsters, roguelike procedural maps).
 * - A fresh map is generated every time you leave the village (seeded, so warp points can resume it).
 * - Visible monsters wander and chase; touching one starts a puzzle battle. New ones keep spawning.
 * - Chests, events and an elite guard reward loot that is sold at the Item Shop.
 * - Warp points are checkpoints: leave, sell, and later resume the same map from that warp.
 * - Death: lose XP only (coins, loot and gear are kept) and the expedition ends.
 */
import { SFX } from '../audio/sfx';
import { startZoneAudio } from '../audio/zoneAudio';
import { CLASSES } from '../data/racesAndClasses';
import { buildLocalPlayerProfile } from '../online/pvpTypes';
import { encounter, grantQuickKill, startAvatarDuel, startEncounterBattle } from '../battle/battleController';
import { drawWeather } from './biomeArt';
import { BIOMES, LOOT_BY_ID, makeEncounterStage, rollLoot, ZONE_MONSTERS, wildEnemyLevel, canQuickKill } from '../data/exploreData';
import { ITEMS, STAGES, type MinionType, type StageDef } from '../data/itemsAndStages';
import { curtainUp, runLoading } from '../ui/loadingScreen';
import { hasFood } from '../ui/bagModal';
import { getBossStandAssetPath, minionSheetPath } from '../graphics/assetLoader';
import { drawHero24 } from '../graphics/heroRenderer';
import { drawMapHero, mapHeroPath, mapHeroReady, mapHeroFrame, drawBattleHero } from '../graphics/heroSprites';
import { drawSquash, easeToward, hopPose } from '../graphics/motion';
import { dollArt, dollStep, drawDoll } from '../graphics/doll';
import { drawMinionIcon } from '../graphics/minionSprites';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { getPlayerStats, persistSave, save } from '../state/saveStore';
import {
  drawLandmarkFx, drawLandmarkGround, LANDMARK_ICON, LANDMARK_KINDS, LANDMARK_NAME,
  landmarkFootprint, landmarkPoint, landmarkTallY, type Landmark, type LandmarkKind
} from './landmarks';
import { showScreen, showToast } from '../ui/screenManager';

const T = 16;
const MW = 64;
const MH = 90;
/** PATCH 295: how much a fresh map holds (older trips keep 4 warps, 14 chests, 8 encounters, 30 monsters, 5 landmarks, 3 pools). */
const LEAN = { landmarks: 3, warps: 2, chests: 5, encounters: 3, monsters: 14, alive: 14, pools: 1 };
const WW = MW * T;
const WH = MH * T;
const VW = 240;
let VH = 320; // grows on tall phones so the map fills the screen (fitBox)
const HERO_SPEED = 78;
// what the hero sees round himself: tall like the screen (PATCH 251)
const SIGHT_X = 8, SIGHT_Y = 11;

interface Monster {
  id: number;
  type: MinionType;
  /** Seconds since it began to chase (drives its gait). */
  runT?: number;
  x: number;
  y: number;
  hx: number;
  hy: number;
  tx: number;
  ty: number;
  wanderT: number;
  elite: boolean;
  dead: boolean;
  chasing: boolean;
  face: number;
  boss?: boolean;
  armed?: boolean;
  /** landmark id this monster guards (ruins) */
  siteScene?: number;
  guardOf?: number;
  /** the Jailer of zone 5: beating him opens the gate */
  warden?: boolean;
  /** extra reward when beaten (deep pit, ambushes) */
  onWin?: () => void;
  /** an avatar is fighting it in a cloud of dust (PATCH 292) */
  brawl?: Brawl;
}
interface Chest { id: number; x: number; y: number; opened: boolean; lid: number; raised: boolean }
interface EventPoi { id: number; x: number; y: number; kind: string; done: boolean; armed: boolean; /** px the picture stands behind the spot where the hero stops */ lift?: number }
interface Warp { idx: number; x: number; y: number; armed: boolean }

interface ExploreState {
  scene?: Scene;
  magma?: Magma;
  foundry?: Foundry;
  court?: Court;
  candy?: Candy;
  floor?: Floor;
  door?: BossDoor;
  bossDoor: boolean;
  realmFloor: boolean;
  rescueSite: boolean;
  puzzleSites: boolean;
  moreEvents?: boolean;
  lean?: boolean;
  wildPack: boolean;
  largeSites: boolean;
  pools: Pool[];
  visit?: number;
  poolVisit?: Pool;
  pass?: BossPass;
  passMarked?: boolean;
  winding: boolean;
  life: LivingState;
  iceLayout: boolean;
  seed: number;
  zone: number;
  difficulty: Difficulty;
  kind: Uint8Array; // 0 free, 1 tree, 2 pond, 3 landmark structure
  dist: Int16Array;
  base: HTMLCanvasElement;
  hx: number;
  hy: number;
  path: { x: number; y: number }[];
  face: number;
  walking: boolean;
  monsters: Monster[];
  chests: Chest[];
  events: EventPoi[];
  warps: Warp[];
  landmarks: Landmark[];
  gate: { x: number; y: number; armed: boolean };
  paused: boolean;
  grace: number;
  spawnT: number;
  nextMonsterId: number;
  seededUntil: number;
  defeated: number[];
  aimDirection?: number;
  attack?: { target?: Monster; aim: {x:number; y:number}; direction: number; elapsed: number; quick: boolean };
  attackCooldown: number;
  rewardFx?: { x: number; y: number; type: MinionType; elapsed: number; coins: number; xp: number };
  reachable: number[]; // flat tile indices reachable from the gate
  keys: Set<string>;
  explored: Uint8Array; // fog of war: 1 = seen
  bossRoom: { cx: number; cy: number }; // tile coords of the boss room centre
  bossDead: boolean;
  mini: HTMLCanvasElement;
  miniImg: ImageData | null;
  miniDirty: boolean;
  fogDirty?: false | 'all' | number[]; // the tiles uncovered since the last picture [x0, y0, x1, y1]
  edge?: Edge; // head start against this trip's guardian
}

let ex: ExploreState | null = null;
const heroA = document.createElement('canvas');
const heroB = document.createElement('canvas');
const attackHero = document.createElement('canvas');
attackHero.id = 'wildAttackHero';
heroA.width = heroB.width = heroA.height = heroB.height = 24;
let heroSig = '';
const minionCache = new Map<string, HTMLCanvasElement>();

function mulberry32(a: number): () => number {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function zoneBossStage(zone: number): StageDef {
  return STAGES.find(s => s.isBoss && s.zone === zone) || STAGES[STAGES.length - 1];
}
export function isZoneCleared(zone: number, mode: Difficulty = 'normal'): boolean {
  return mode === 'hell' ? save.hellCleared?.[zone] === true : mode === 'hard' ? save.hardCleared?.[zone] === true : (save.stars[zoneBossStage(zone).id] || 0) > 0;
}
export function isZoneUnlocked(zone: number, mode: Difficulty = 'normal'): boolean {
  if (zone < 1 || zone > ZONE_COUNT || (mode !== 'normal' && !save.hardUnlocked)) return false;
  if (mode === 'hell' && !save.hardCleared?.[zone]) return false;
  return zone === 1 || isZoneCleared(zone - 1, mode);
}
export function getExplorationZone(): number {
  let best = 1;
  for (let z = 1; z <= ZONE_COUNT; z++) if (isZoneUnlocked(z)) best = z;
  return best;
}
export { ZONE_COUNT };

function encodeFog(a: Uint8Array): string {
  let out = '';
  for (let i = 0; i < a.length; i += 4) {
    out += ((a[i] ? 8 : 0) | (a[i + 1] ? 4 : 0) | (a[i + 2] ? 2 : 0) | (a[i + 3] ? 1 : 0)).toString(16);
  }
  return out;
}
function decodeFog(str: string, a: Uint8Array): void {
  for (let i = 0; i < str.length && i * 4 < a.length; i++) {
    const v = parseInt(str[i], 16) || 0;
    a[i * 4] = v & 8 ? 1 : 0; a[i * 4 + 1] = v & 4 ? 1 : 0; a[i * 4 + 2] = v & 2 ? 1 : 0; a[i * 4 + 3] = v & 1 ? 1 : 0;
  }
}

// ───────────────────────── map generation ─────────────────────────
function tileIdx(tx: number, ty: number): number { return ty * MW + tx; }

function generate(seed: number, zone: number, difficulty: Difficulty, iceLayout = true, winding = iceLayout, bossPass = winding, largeSites = bossPass, wildPack = true, puzzleSites = !!puzzleKinds[zone-1], rescueSite = puzzleSites, moreEvents = true, floors = true, doors = floors, deep = moreEvents, lean = true): ExploreState {
  for (let attempt = 0; attempt < 12; attempt++) {
    const st = tryGenerate(seed + attempt * 7919, zone, false, difficulty, iceLayout, winding, bossPass, largeSites, wildPack, puzzleSites, rescueSite, floors, doors, lean, moreEvents, deep);
    if (st) return st;
  }
  const st = tryGenerate(seed, zone, true, difficulty, iceLayout, winding, bossPass, largeSites, wildPack, puzzleSites, rescueSite, floors, doors, lean, moreEvents, deep)!;
  return st;
}

/** Three magic pools (PATCH 285), after everything else has its place. Their stones block the way, a free ring stays round them. */
function digPools(st: ExploreState): void {
  const things = [st.gate, ...st.warps, ...st.chests, ...st.landmarks, ...st.events];
  const roomy = (tx: number, ty: number, tight: boolean): boolean => {
    const w = tight ? 2 : 3;
    if (tx < 4 || tx > MW - 5 || ty < (st.pass ? bank + 6 : 6) || ty > MH - 6 || st.dist[tileIdx(tx, ty)] < 8) return false;
    for (let dy = -w; dy <= w - 1; dy++) for (let dx = -w; dx <= w; dx++) { const i = tileIdx(tx + dx, ty + dy); if (st.kind[i] || st.magma?.hot[i] || st.candy?.syrup[i] || st.floor?.keep[i]) return false; }
    const x = tx * T + 8, y = ty * T + 8;
    if (st.door && (Math.abs(st.door.x - x) < 90 && y < st.door.y + 140 || st.door.parts.some(o => Math.abs(o.x - x) < 64 && Math.abs(o.y - y) < 90))) return false;
    return !things.some(o => Math.abs(o.x - x) < (tight ? 52 : 72) && Math.abs(o.y - y) < (tight ? 64 : 80)) && !st.monsters.some(m => Math.hypot(m.x - x, m.y - y) < 40);
  };
  const wet = (tx: number, ty: number): boolean => { for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) if (tx + dx >= 0 && tx + dx < MW && ty + dy >= 0 && ty + dy < MH && st.kind[tileIdx(tx + dx, ty + dy)] === 2) return true; return false; };
  st.pools = placePools(mulberry32(st.seed ^ 0xf15), st.reachable, MW, roomy, wet, st.lean ? LEAN.pools : undefined);
  for (const p of st.pools) for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) st.kind[tileIdx(p.tx + dx, p.ty + dy)] = 3;
  st.reachable = st.reachable.filter(i => !st.kind[i]);
}
function visitPool(p: Pool): void {
  const trip = ex;
  if (!trip) return;
  trip.poolVisit = undefined; trip.path = []; trip.walking = false; trip.keys.clear();
  trip.paused = true;
  openPool({ zone: Math.min(10, trip.zone), left: p.left, spend: () => { p.left--; persistExpedition(); }, close: () => { if (ex === trip) trip.paused = false; } });
}
/**
 * PATCH 234: a fresh trip deals eight different encounters from the whole list and gives each one a clear spot
 * (its picture is about four tiles wide). Runs after everything seeded, so trips from before keep their maps.
 */
function spreadEvents(st: ExploreState): ExploreState {
  st.moreEvents = true;
  const rnd = mulberry32(st.seed ^ 0x3e7);
  const deal = dealEvents(st.seed, st.zone === 4 && st.door ? 9 : 8).filter(k => !(st.zone === 4 && st.door && k === 'cauldron')).slice(0, st.lean ? LEAN.encounters : 8); // zone 4 has a soup pot of its own
  const mine = st.events.filter(e => e.id >= 100 && e.id < 106);
  const others = (): { x: number; y: number }[] => [st.gate, ...st.warps, ...st.chests, ...st.landmarks, ...st.events.filter(e => e.id >= 106 || e.id < 100)];
  const roomy = (tx: number, ty: number, self?: EventPoi): boolean => {
    if (tx < 4 || tx > MW - 5 || ty < (st.pass ? bank + 5 : 5) || ty > MH - 4 || st.dist[tileIdx(tx, ty)] < 8) return false;
    for (let dy = -3; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      const i = tileIdx(tx + dx, ty + dy);
      if (st.kind[i] || st.magma?.hot[i] || st.candy?.syrup[i] || st.floor?.keep[i]) return false;
    }
    const x = tx * T + 8, y = ty * T + 8;
    if (st.door && Math.abs(st.door.x - x) < 84 && y < st.door.y + 130) return false; // the court in front of the gate stays open
    if (st.door?.parts.some(o => Math.abs(o.x - x) < 60 && y - o.y > -76 && y - o.y < 112)) return false; // neither hides the other
    return !others().some(o => Math.hypot(o.x - x, o.y - y) < 46) && !mine.some(o => o !== self && Math.hypot(o.x - x, o.y - y) < 90);
  };
  // first look for a spot whose picture touches neither a warp stone nor a landmark, then settle for the old distance (PATCH 280)
  const big = [...st.warps, ...st.landmarks, st.gate], free = (tx: number, ty: number): boolean => !big.some(o => Math.abs(o.x - tx * T - 8) < 88 && Math.abs(o.y - ty * T - 8) < 84);
  for (const e of mine) {
    const tx = e.x >> 4, ty = e.y >> 4;
    search: for (let pass = 0; pass < 2; pass++) for (let r = 0; r <= (pass ? 9 : 16); r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !roomy(tx + dx, ty + dy, e) || (!pass && !free(tx + dx, ty + dy))) continue;
      e.x = (tx + dx) * T + 8; e.y = (ty + dy) * T + 8;
      break search;
    }
  }
  for (const id of st.lean ? [] : [90, 91]) for (let tries = 0; tries < 500; tries++) {
    const i = st.reachable[Math.floor(rnd() * st.reachable.length)];
    if (!roomy(i % MW, (i / MW) | 0) || (tries < 400 && !free(i % MW, (i / MW) | 0))) continue;
    const e: EventPoi = { id, x: (i % MW) * T + 8, y: ((i / MW) | 0) * T + 8, kind: '', done: false, armed: true };
    mine.push(e); st.events.push(e);
    break;
  }
  mine.forEach((e, i) => { e.kind = deal[i % deal.length]; });
  return st;
}

function tryGenerate(seed: number, zone: number, force: boolean, difficulty: Difficulty, iceLayout: boolean, winding: boolean, bossPass: boolean, largeSites: boolean, wildPack: boolean, puzzleSites: boolean, rescueSite: boolean, floors: boolean, doors: boolean, lean: boolean, moreEvents: boolean, deep: boolean): ExploreState | null {
  const rnd = mulberry32(seed);
  const kind = new Uint8Array(MW * MH);
  const sx = MW >> 1;
  const sy = MH - 5;
  for (let x = 0; x < MW; x++) { kind[tileIdx(x, 0)] = 1; kind[tileIdx(x, MH - 1)] = 1; }
  for (let y = 0; y < MH; y++) { kind[tileIdx(0, y)] = 1; kind[tileIdx(MW - 1, y)] = 1; }
  const blobN = Math.round((46 * MW * MH) / (40 * 56));
  for (let b = 0; b < blobN; b++) {
    const cx = 2 + Math.floor(rnd() * (MW - 4));
    const cy = 2 + Math.floor(rnd() * (MH - 4));
    const r = 1 + Math.floor(rnd() * 3) + (rnd() < 0.2 ? 1 : 0);
    const k = rnd() < 0.28 ? 2 : 1;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 1 || y < 1 || x >= MW - 1 || y >= MH - 1) continue;
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + rnd() * 2) kind[tileIdx(x, y)] = k;
      }
    }
  }
  // Only new expeditions change topology. Cut the guaranteed route and POI clearings afterwards.
  const biome = iceLayout ? (REALMS[zone-6]?.layout ?? zone) : 0;
  if (biome >= 2 && biome <= 5) {
    const phase = (seed % 83) / 13;
    for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      const i = tileIdx(x, y);
      if (biome === 2) {
        // Wind-scoured ridges, broken by long passes.
        if ((y + Math.floor(x / 3) + seed) % 19 < 2 && (x + y) % 17 > 6) kind[i] = 1;
      } else if (biome === 3) {
        const d = Math.abs(x - sx - Math.round(9 * Math.sin(y / 9 + phase)));
        if (d > 24 || (d === 15 && y % 16 > 6)) kind[i] = 1;
      } else if (biome === 4) {
        const bank = Math.round(4 * Math.sin(y / 6 + phase));
        const edge = Math.abs(Math.abs(x - sx - bank) - 9);
        if (y % 18 < 3 && edge <= 4) kind[i] = 0;
        else if (edge <= 2) kind[i] = 2;
      } else {
        // Symmetrical galleries, reflecting pools and an axial carpet.
        const d = Math.abs(x - sx);
        kind[i] = d > 27 || (d % 9 === 5 && y % 12 > 2) || (y % 12 === 0 && d % 9 > 2 && d > 3)
          ? 1 : d >= 7 && d <= 10 && (y + seed) % 16 < 7 ? 2 : 0;
      }
    }
  }
  // boss room (far north) + a winding 3-wide trail from the gate so it is always reachable
  const bx = MW >> 1;
  const by = 9;
  const trail = new Uint8Array(kind.length);
  const carve = (x: number, y: number, r: number): void => {
    trail[tileIdx(x, y)] = 1;
    for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) {
      if (xx > 1 && yy > 1 && xx < MW - 2 && yy < MH - 2) kind[tileIdx(xx, yy)] = 0;
    }
  };
  for (let y = by - 5; y <= by + 5; y++) for (let x = bx - 8; x <= bx + 8; x++) if (x > 1 && y > 1 && x < MW - 2 && y < MH - 2) kind[tileIdx(x, y)] = 0;
  if (winding) {
    // Three staggered passes. Leave the far flanks open for alternate routes.
    const side = seed % 2 ? 1 : -1;
    const amplitude = [0, 5, 7, 8, 5, 7][zone] ?? 6;
    const passes = [73, 50, 27].map((y, j) => ({
      x: sx + side * (j === 1 ? -1 : 1) * (amplitude + ((seed >>> (j * 3)) % 3)), y
    }));
    for (const pass of passes) {
      for (let x = sx - 16; x <= sx + 16; x++) {
        const ridge = pass.y + (zone === 5 ? 0 : Math.round(1.5 * Math.sin((x - pass.x) / 4)));
        if (Math.abs(x - pass.x) > 1) kind[tileIdx(x, ridge)] = zone === 4 ? 2 : 1;
      }
    }
    let x = sx, y = sy;
    for (const stop of [...passes, { x: bx, y: by + 5 }]) {
      const startX = x, startY = y;
      while (y > stop.y) {
        const t = (startY - y) / (startY - stop.y);
        const blend = zone === 5 ? Number(t >= 0.5) : 0.5 - Math.cos(t * Math.PI) * 0.5;
        const target = Math.round(startX + (stop.x - startX) * blend);
        carve(x, y, 1);
        while (x !== target) { x += Math.sign(target - x); carve(x, y, 1); }
        y--;
      }
    }
    carve(bx, by + 5, 1);
  } else {
    let tx = sx;
    let ty = sy;
    let guard = 0;
    while (ty > by + 5 && guard++ < 4000) {
      carve(tx, ty, 1);
      const r = rnd();
      if (biome === 5) ty--;
      else if (biome === 3) {
        const target = bx + Math.round(9 * Math.sin(ty / 9 + (seed % 83) / 13));
        if (tx === target) ty--;
        else tx += Math.sign(target - tx);
      }
      else if (r < 0.5) ty--;
      else if (r < 0.8) tx += tx < bx ? 1 : -1;
      else tx += rnd() < 0.5 ? 1 : -1;
      tx = Math.max(3, Math.min(MW - 4, tx));
    }
    while (tx !== bx) { carve(tx, ty, 1); tx += tx < bx ? 1 : -1; }
  }
  for (let y = sy - 4; y <= sy + 3; y++) for (let x = sx - 5; x <= sx + 5; x++) if (y > 0 && y < MH - 1 && x > 0 && x < MW - 1) kind[tileIdx(x, y)] = 0;

  // Landmarks: 5 points of interest, each in its own clearing, spread over the map
  const lmSites: { kind: LandmarkKind; tx: number; ty: number }[] = [];
  const order = [...LANDMARK_KINDS];
  if (winding) {
    // Array.sort with a random comparator consumes an engine-dependent number of draws.
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  } else order.sort(() => rnd() - 0.5); // keep the legacy RNG sequence
  const marks = lean ? LEAN.landmarks : order.length;
  for (const lk of order) {
    if (lmSites.length >= marks) break;
    for (let tries = 0; tries < 200; tries++) {
      const tx = 7 + Math.floor(rnd() * (MW - 14));
      const ty = bossPass ? 32 + Math.floor(rnd() * (sy - 41)) : by + 13 + Math.floor(rnd() * (sy - by - 26));
      if (lmSites.some(s => Math.hypot(s.tx - tx, (s.ty - ty) * 0.8) < 15)) continue;
      lmSites.push({ kind: lk, tx, ty });
      break;
    }
  }
  for (const s of lmSites) {
    for (let y = s.ty - 5; y <= s.ty + 3; y++) for (let x = s.tx - 5; x <= s.tx + 5; x++) {
      if (x > 1 && y > 1 && x < MW - 2 && y < MH - 2 && (x - s.tx) ** 2 / 26 + (y - s.ty + 1) ** 2 / 17 <= 1) kind[tileIdx(x, y)] = 0;
    }
    for (const f of landmarkFootprint(s.kind)) kind[tileIdx(s.tx + f.dx, s.ty + f.dy)] = f.k;
  }

  const lots = largeSites ? siteLots(kind, trail, MW, seed, lmSites, rescueSite ? 4 : puzzleSites ? 3 : 2) : [];
  if (largeSites && lots.length < (rescueSite ? 4 : puzzleSites ? 3 : 2) && !force) return null;
  const pass = bossPass ? cutPass(kind, trail, MW, zone, seed) : undefined;
  if (pass && doors) clearCourt(kind, trail, MW, pass.mouth);
  // BFS from the gate
  let dist = new Int16Array(MW * MH);
  let q: number[] = [];
  const bfs = (terrain = kind): void => {
    dist = new Int16Array(MW * MH).fill(-1);
    q = [tileIdx(sx, sy)];
    dist[q[0]] = 0;
    for (let i = 0; i < q.length; i++) {
      const cur = q[i];
      const cx = cur % MW;
      const cy = (cur / MW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
        const ni = tileIdx(nx, ny);
        if (terrain[ni] !== 0 || dist[ni] >= 0) continue;
        dist[ni] = dist[cur] + 1;
        q.push(ni);
      }
    }
  };
  bfs();
  if (pass) {
    const protectedTiles = new Set<number>();
    for (const s of lmSites) for (const f of landmarkFootprint(s.kind)) protectedTiles.add(tileIdx(s.tx+f.dx,s.ty+f.dy));
    for (const {tx,ty} of lots) {
      for (let y=ty-3;y<=ty-2;y++) for(let x=tx-2;x<=tx+2;x++) protectedTiles.add(tileIdx(x,y));
    }
    const goals = [tileIdx(pass.mouth,bank), ...lots.map(l=>tileIdx(l.tx,l.ty)), ...lmSites.map(s => {
      const pt = landmarkPoint(s.kind,s.tx,s.ty);
      return tileIdx(Math.floor(pt.x/T), Math.floor(pt.y/T));
    })];
    for (const goal of goals) if (joinBank(kind,MW,dist,goal,protectedTiles)) bfs();
  } else {
    // Preserve pre-130 trail carving and its placement sequence.
    let carved = false;
    for (const s of lmSites) {
      const pt = landmarkPoint(s.kind, s.tx, s.ty);
      const ptx = Math.floor(pt.x / T);
      const pty = Math.floor(pt.y / T);
      if (dist[tileIdx(ptx, pty)] >= 0) continue;
      let best = q[0];
      let bd = 1e9;
      for (const i of q) {
        const d = Math.hypot((i % MW) - ptx, ((i / MW) | 0) - pty);
        if (d < bd) { bd = d; best = i; }
      }
      let x = ptx;
      let y = pty;
      const ex2 = best % MW;
      const ey2 = (best / MW) | 0;
      let guard = 0;
      while ((x !== ex2 || y !== ey2) && guard++ < 200) {
        if (Math.abs(ex2 - x) > Math.abs(ey2 - y)) x += Math.sign(ex2 - x); else y += Math.sign(ey2 - y);
        for (let yy = y; yy <= y + 1; yy++) for (let xx = x; xx <= x + 1; xx++) {
          if (xx > 1 && yy > 1 && xx < MW - 2 && yy < MH - 2 && kind[tileIdx(xx, yy)] === 1) kind[tileIdx(xx, yy)] = 0;
        }
      }
      carved = true;
    }
    if (carved) bfs();
  }
  if (puzzleSites && !force && lots.some(l => dist[tileIdx(l.tx,l.ty)] < 0)) return null;
  if (winding && !force && (dist[tileIdx(bx, by - 1)] < 0 || lmSites.length < marks)) return null;
  if (!force && lmSites.some(s => { const pt = landmarkPoint(s.kind, s.tx, s.ty); return dist[tileIdx(Math.floor(pt.x / T), Math.floor(pt.y / T))] < 0; })) return null;
  const freeCount = kind.reduce((a, k) => a + (k === 0 ? 1 : 0), 0);
  if (!force && q.length < freeCount * 0.9) return null;
  // seal unreachable pockets so nothing spawns inside them
  for (let i = 0; i < kind.length; i++) if (kind[i] === 0 && dist[i] < 0) kind[i] = 1;
  // PATCH 253: the island in the void (zone 8) and the lakes (zone 10) are cut out before anything is placed
  const plan = floors && pass ? shapeFloor(zone, seed, kind, MW, trail, tileIdx(sx, sy), [tileIdx(pass.mouth, bank), ...lots.map(l => tileIdx(l.tx, l.ty)), ...lmSites.map(s => { const p = landmarkPoint(s.kind, s.tx, s.ty); return tileIdx(p.x >> 4, p.y >> 4); })],
    [...lmSites.map(s => ({ x: s.tx, y: s.ty - 1, rx: 5.5, ry: 4.5 })), ...lots.map(l => ({ x: l.tx, y: l.ty - 2, rx: 4.5, ry: 5 })), ...(doors ? [{ x: pass.mouth, y: 27, rx: 5, ry: 4 }] : [])]) : [];
  if (plan.length) bfs();

  let maxD = 0;
  for (const i of q) if (!pass || i >= bank * MW) maxD = Math.max(maxD, dist[i]);
  const used: { x: number; y: number }[] = [{ x: sx * T + 8, y: sy * T + 8 }, { x: bx * T + 8, y: by * T + 8 }];
  const pick = (minD: number, maxDist: number, sep: number): { x: number; y: number } | null => {
    for (let tries = 0; tries < 400; tries++) {
      const idx = q[Math.floor(rnd() * q.length)];
      if (pass && idx < (bank + 2) * MW) continue;
      if (pass && doors && idx < (bank + 6) * MW && Math.abs(idx % MW - pass.mouth) < 6) continue; // the court in front of the gate
      const d = dist[idx];
      if (d < minD || d > maxDist) continue;
      const px = (idx % MW) * T + 8;
      const py = ((idx / MW) | 0) * T + 8;
      if (Math.abs(px - (bx * T + 8)) < 10 * T && Math.abs(py - (by * T + 8)) < 7 * T) continue; // keep the boss room clean
      if (lmSites.some(s => Math.hypot(px - (s.tx * T + 8), py - (s.ty * T + 8)) < 6 * T)) continue; // and the landmarks
      if (lots.some(l => Math.abs(px-(l.tx*T+8)) < 5*T && Math.abs(py-((l.ty-2)*T+8)) < 6*T)) continue;
      if (used.some(u => Math.hypot(u.x - px, u.y - py) < sep)) continue;
      used.push({ x: px, y: py });
      return { x: px, y: py };
    }
    return null;
  };

  const st: ExploreState = {
    pools: [],
    realmFloor: floors, bossDoor: doors, seed, zone, difficulty, iceLayout, winding, pass, largeSites, wildPack, puzzleSites, rescueSite, life: { steps: [], hares: [] }, kind, dist,
    base: document.createElement('canvas'),
    hx: sx * T + 8, hy: sy * T + 8, path: [], face: 1, walking: false,
    monsters: [], chests: [], events: [], warps: [],
    landmarks: lmSites.map((s, i) => ({ id: 400 + i, kind: s.kind, tx: s.tx, ty: s.ty, ...landmarkPoint(s.kind, s.tx, s.ty), done: false, armed: true, seen: false })),
    gate: { x: sx * T + 8, y: sy * T + 8, armed: false },
    paused: false, grace: 1.5, spawnT: 10, nextMonsterId: 1, seededUntil: 1, defeated: [], attackCooldown: 0, reachable: q, keys: new Set(),
    explored: new Uint8Array(MW * MH), bossRoom: { cx: bx, cy: by }, bossDead: false,
    mini: document.createElement('canvas'), miniImg: null, miniDirty: true
  };
  const bossType = zoneBossStage(zone);
  const bm = newMonster(st, ZONE_MONSTERS[zone]?.[0] || 'cookie', bx * T + 8, (by - 1) * T + 8, false);
  bm.boss = true; bm.armed = true; bm.face = 1;
  void bossType;
  st.monsters.push(bm);
  // the ruins are guarded: an elite and two monsters camp among the pillars
  for (const lm of st.landmarks) {
    if (lm.kind !== 'ruins') continue;
    const types0 = roamingTypes(st);
    const spots: [number, number, boolean][] = [[0, -1, true], [-2, 0, false], [2, 0, false]];
    for (const [dx, dy, el] of spots) {
      const g = newMonster(st, types0[Math.floor(rnd() * types0.length)], (lm.tx + dx) * T + 8, (lm.ty + dy) * T + 8, el);
      g.guardOf = lm.id;
      st.monsters.push(g);
    }
  }
  // warps at ~1/3 and ~2/3 of the way
  const nWarps = lean ? LEAN.warps : 4, from = lean ? 0.25 : 0.14, step = lean ? 0.3 : 0.2;
  for (let i = 0; i < nWarps; i++) {
    const p = pick(Math.floor(maxD * (from + i * step)), Math.floor(maxD * (from + 0.12 + i * step)), 110)
      ?? (pass ? pick(Math.floor(maxD * (from - 0.06 + i * step)), Math.floor(maxD * (from + 0.18 + i * step)), 72) : null)
      ?? (pass ? pick(12,maxD,64) : null);
    if (p) st.warps.push({ idx: i, x: p.x, y: p.y, armed: true });
  }
  const nChests = lean ? LEAN.chests : 14;
  for (let i = 0; i < nChests; i++) {
    const p = pick(14, maxD, 48);
    if (p) st.chests.push({ id: i, x: p.x, y: p.y, opened: false, lid: 0, raised: false });
  }
  const kinds = ['merchant', 'traveler', 'campfire', 'altar', 'well'];
  for (let i = 0; i < (lean ? LEAN.encounters : 6); i++) {
    const p = pick(16, maxD, 60);
    if (p) st.events.push({ id: 100 + i, x: p.x, y: p.y, kind: kinds[Math.floor(rnd() * kinds.length)], done: false, armed: true });
  }
  // far-end elite guard + initial monsters
  const far = pick(Math.floor(maxD * 0.6), maxD, 20);
  const types = roamingTypes(st);
  if (far) st.monsters.push(newMonster(st, types[0], far.x, far.y, true));
  for (let i = 0; i < (lean ? LEAN.monsters : 30); i++) {
    const p = pick(12, maxD, 40);
    if (p) st.monsters.push(newMonster(st, types[Math.floor(rnd() * types.length)], p.x, p.y, false));
  }
  for (let i = 0; i < (difficulty === 'hell' ? 2 : difficulty === 'hard' ? 1 : 0); i++) {
    const extra = pick(Math.floor(maxD * 0.35), maxD, 35);
    if (extra) st.monsters.push(newMonster(st, types[Math.floor(rnd() * types.length)], extra.x, extra.y, true));
  }
  // Append only after all existing seeded spawns so old chest/event/monster IDs remain stable.
  const siteZone = REALMS[zone-6]?.family ?? zone;
  if (pass && sitePairs[siteZone]) {
    const pair = sitePairs[siteZone];
    const choice = Math.floor(rnd()*2);
    const types = [pair[choice], rnd()<0.5 ? localEvents[siteZone] : pair[1-choice]];
    for (const [j,kind] of types.entries()) {
      if (lean && j !== (seed & 1)) continue; // one of the two local sites
      const lot = lots[j];
      const site = lot ? {x:lot.tx*T+8, y:lot.ty*T+8} : pick(12,maxD,72) ?? pick(10,maxD,32);
      if (site) st.events.push({id:106+j,...site,kind,done:false,armed:true});
    }
  } else if (localEvents[siteZone]) {
    const site = pick(12, maxD, 56) ?? pick(10, maxD, 32);
    if (site) st.events.push({id:106, ...site, kind:localEvents[siteZone],done:false,armed:true});
  }
  // a lean trip has the puzzle or the lodge, not both
  const lodge = rescueSite && !!lots[3] && (!lean || !!(seed & 2));
  if (puzzleSites && lots[2] && !(lean && lodge)) {
    const {tx,ty} = lots[2];
    st.events.push({id:108,x:tx*T+8,y:ty*T+8,kind:puzzleKinds[zone-1],done:false,armed:true});
  }
  if (lodge && lots[3]) {
    const {tx,ty} = lots[3];
    st.events.push({id:109,x:tx*T+8,y:ty*T+8,kind:'rescue',done:false,armed:true});
  }
  const nEvents = lean ? LEAN.encounters + 1 + (puzzleSites ? 1 : 0) : rescueSite ? 10 : puzzleSites ? 9 : 8;
  if (pass && !force && (st.events.length !== nEvents || st.warps.length !== nWarps || st.chests.length !== nChests)) return null;
  st.seededUntil = st.nextMonsterId;
  if (zone === 6) {
    st.magma=makeMagma(kind,MW,seed,bank+3,[st.gate,...st.warps,...st.warps.map(w=>({x:w.x,y:w.y+10})),...st.events,...st.landmarks,...st.chests],st.monsters);
  }
  if (zone===7) {
    st.candy=makeCandy(dist,MW,seed,[st.gate,...st.warps,...st.events,...st.chests,...st.landmarks],trail);
  }
  if (floors && pass) st.floor = makeFloor(st, MW, trail, plan);
  // Reshape after seeded placements so resumed expeditions keep their IDs.
  if(pass){
    if(zone===6) st.foundry=buildFoundry(kind,MW,pass.mouth,seed);
    else st.court=assemble(kind,MW,zone,pass.gate);
    const [dx,dy]=st.foundry?.boss ?? st.court!.boss;
    bm.x=bm.hx=bm.tx=(bx+dx)*T+8;
    bm.y=bm.hy=bm.ty=(by+dy)*T+8;
  }
  if(pass || st.magma || st.floor){
    bfs(); st.reachable=q; st.dist=dist;
  }
  // PATCH 235: every guardian's room tells a story and keeps a hoard. The hero stands in front of them (`lift` = how far behind they are).
  const room = st.foundry ?? st.court;
  if (room) for (const [id, kind, [dx, dy]] of [[95, 'boss' + zone, room.story], [96, 'hoard', room.hoard]] as const) {
    st.events.push({ id, x: (bx + dx) * T + 8, y: (by + dy + 1) * T + 6, kind, done: false, armed: true, lift: 8 });
  }
  // PATCH 254: the gate in front of the pass. Its parts are placed with the way open, then everything solid closes.
  if (pass && doors) {
    st.door = makeDoor(st, MW, trail);
    if (st.foundry) st.foundry.pieces = st.foundry.pieces.filter(p => p.type !== 'beam');
    const g = st.door?.guard;
    if (g) {
      const w = newMonster(st, ZONE_MONSTERS[zone][0], g.x, g.y, true);
      w.warden = true;
      st.monsters.push(w);
    }
  }
  // Keep reservations until the last seeded placement, including on resumed trips.
  // Distance uses the original open-door terrain. Runtime blockers still exclude spawns.
  const vacant = vacantSiteTiles(lots, st.events, MW).filter(i => kind[i] === 3);
  const terrain = vacant.length ? kind.slice() : undefined;
  renderBase(st, trail);
  closeDoor(st);
  st.lean = lean;
  if (moreEvents) spreadEvents(st);
  if (deep) digPools(st);
  if (terrain) {
    for (const i of vacant) terrain[i] = kind[i] = 0;
    bfs(terrain);
    st.dist = dist;
    st.reachable = q.filter(i => !kind[i]);
  }
  return st;
}

function roamingTypes(st: ExploreState): MinionType[] {
  const pool = ZONE_MONSTERS[st.zone] || ZONE_MONSTERS[1];
  return st.wildPack ? pool : pool.slice(0,2);
}

function newMonster(st: ExploreState, type: MinionType, x: number, y: number, elite: boolean): Monster {
  return { id: st.nextMonsterId++, type, x, y, hx: x, hy: y, tx: x, ty: y, wanderT: Math.random() * 2, elite, dead: false, chasing: false, face: -1 };
}

function renderBase(st: ExploreState, trail: Uint8Array): void {
  const bm = BIOMES[st.zone] || BIOMES[1];
  const cv = st.base;
  cv.width = WW;
  cv.height = WH;
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const side = sidePaths(st, trail, MW);
  paintGround(c, st, trail, side, MW);
  if (st.zone === 4) paintBridges(c, st.kind, MW);
  if(st.candy) paintSyrup(c,st.candy,MW);
  bakeFloor(c, st, (LOOKS[st.zone] ?? LOOKS[1]).pool);
  if(st.magma) riverBed(c,st.magma,MW);
  if(st.foundry) bakeFoundry(c,st.foundry);
  else {
    if (st.pass) paintPass(c, st.pass, st.zone, st.kind, MW);
    if(st.court) pave(c,st.court,MW);
    else paintArena(c, st.zone, st.bossRoom.cx * T + 8, st.bossRoom.cy * T + 8, st.kind, MW);
  }
  if (st.zone === 1) for (const lm of st.landmarks) {
    if (lm.kind === 'hut' && st.zone !== 1) meadowSteps(c, lm.tx * T + 8, lm.ty * T);
    else if (lm.kind === 'ruins') drawLandmarkGround(c, lm, bm);
  }
  const scene = st.scene = plant(st, trail, side, MW);
  whenScene(st.zone, () => bakeScene(c, st, scene));
  // gate pad
  const gx = (MW >> 1) * T;
  const gy = (MH - 5) * T;
  c.fillStyle = 'rgba(61,51,71,0.14)';
  c.fillRect(gx - 16, gy - 8, 48, 32);

}

// ───────────────────────── helpers ─────────────────────────
function isFreePx(st: ExploreState, x: number, y: number): boolean {
  const tx = Math.floor(x / T);
  const ty = Math.floor(y / T);
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return false;
  return st.kind[tileIdx(tx, ty)] === 0;
}

function canStand(st: ExploreState, x: number, y: number): boolean {
  return isFreePx(st, x - 4, y) && isFreePx(st, x + 4, y) && isFreePx(st, x - 4, y - 3) && isFreePx(st, x + 4, y - 3);
}

function findPath(st: ExploreState, fx: number, fy: number, wx: number, wy: number): { x: number; y: number }[] {
  const sx = Math.floor(fx / T);
  const sy = Math.floor(fy / T);
  let tx = Math.max(0, Math.min(MW - 1, Math.floor(wx / T)));
  let ty = Math.max(0, Math.min(MH - 1, Math.floor(wy / T)));
  if (st.kind[tileIdx(tx, ty)] !== 0) {
    let best = -1;
    let bd = 1e9;
    for (let r = 1; r <= 4 && best < 0; r++) {
      for (let y = ty - r; y <= ty + r; y++) {
        for (let x = tx - r; x <= tx + r; x++) {
          if (x < 0 || y < 0 || x >= MW || y >= MH || st.kind[tileIdx(x, y)] !== 0) continue;
          const d = Math.hypot(x - tx, y - ty);
          if (d < bd) { bd = d; best = tileIdx(x, y); }
        }
      }
    }
    if (best < 0) return [];
    tx = best % MW;
    ty = (best / MW) | 0;
  }
  const prev = new Int32Array(MW * MH).fill(-2);
  const start = tileIdx(sx, sy);
  const goal = tileIdx(tx, ty);
  prev[start] = -1;
  const q = [start];
  for (let i = 0; i < q.length && prev[goal] === -2; i++) {
    const cur = q[i];
    const cx = cur % MW;
    const cy = (cur / MW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const ni = tileIdx(nx, ny);
      if (prev[ni] !== -2 || st.kind[ni] !== 0) continue;
      if (ni !== goal && st.floor?.stars?.gates.some(g => g.tile === ni)) continue;
      if (ni !== goal && st.zone === 8 && st.door?.parts.some(p => p.tile === ni)) continue; // a tap walks round a star ring, never through it by accident
      if (st.pass && ny < bank && !st.explored[ni]) continue;
      prev[ni] = cur;
      q.push(ni);
    }
  }
  if (prev[goal] === -2) return [];
  const out: { x: number; y: number }[] = [];
  for (let cur = goal; cur !== start && cur >= 0; cur = prev[cur]) out.push({ x: (cur % MW) * T + 8, y: ((cur / MW) | 0) * T + 8 });
  out.reverse();
  // final leg goes to the exact tapped pixel when it is on the same free tile
  if ((!st.pass || ty >= bank || canStand(st, wx, wy)) && Math.floor(wx / T) === tx && Math.floor(wy / T) === ty) out.push({ x: wx, y: wy });
  return out;
}

function maxHp(): number { return getPlayerStats().maxHp; }
function curHp(): number { return Math.min(maxHp(), save.currentHp ?? maxHp()); }
function healPct(p: number): number {
  const before = curHp();
  const after = Math.min(maxHp(), Math.round(before + maxHp() * p));
  save.currentHp = after;
  persistSave();
  return after - before;
}
function addLoot(id: string, n = 1): void {
  if (!save.loot) save.loot = {};
  save.loot[id] = (save.loot[id] || 0) + n;
}

function persistExpedition(warp?: number): void {
  if (!ex) return;
  const used: number[] = [];
  ex.chests.forEach(ch => { if (ch.opened) used.push(ch.id); });
  ex.events.forEach(ev => { if (ev.done) used.push(ev.id); });
  ex.landmarks.forEach(lm => { if (lm.done) used.push(lm.id); });
  used.push(...poolsUsed(ex.pools));
  const prevWarp = save.expedition?.warp ?? -1;
  const prevUsed = (save.expedition?.used || []).filter(u => u >= 200);
  if (ex.bossDead && !prevUsed.includes(300)) prevUsed.push(300);
  save.expedition = { bossDoor: ex.bossDoor, realmFloor: ex.realmFloor, edge: ex.edge, moreEvents: ex.moreEvents, deepPools: ex.pools.length > 0, lean: ex.lean, rescueSite: ex.rescueSite, puzzleSites: ex.puzzleSites, wildPack: ex.wildPack, siteLots: ex.largeSites, passMarked: ex.passMarked, bossPass: !!ex.pass, winding: ex.winding, iceLayout: ex.iceLayout, seed: ex.seed, zone: ex.zone, difficulty: ex.difficulty, warp: warp ?? prevWarp, used: [...new Set([...used, ...prevUsed])], beaten: save.expedition?.beaten, defeated: ex.defeated, fog: encodeFog(ex.explored) };
  persistSave();
}

// ───────────────────────── modal ─────────────────────────
/** `sub` = small second line; `off` = why it cannot be chosen right now (keeps the window open). */
interface ModalBtn { label: string; cls?: string; sub?: string; off?: string; fn?: () => void }
const purse = () => `<br><b>You have 🪙 ${save.coins}\u00a0G</b>`;
function showModal(title: string, body: string, buttons: ModalBtn[]): void {
  if (ex) ex.paused = true;
  const m = document.getElementById('exploreModal');
  const t = document.getElementById('exploreModalTitle');
  const b = document.getElementById('exploreModalBody');
  const bt = document.getElementById('exploreModalBtns');
  if (!m || !t || !b || !bt) return;
  t.textContent = title;
  b.innerHTML = body;
  bt.innerHTML = '';
  buttons.forEach(btn => {
    const el = document.createElement('button');
    el.className = `px-btn ${btn.cls || ''}`;
    el.style.width = '100%';
    el.textContent = btn.label;
    if (btn.sub) {
      const small = document.createElement('div');
      small.className = 'ev-sub';
      small.textContent = btn.sub;
      el.appendChild(small);
    }
    if (btn.off) el.style.opacity = '.55';
    el.onclick = () => {
      SFX.click();
      if (btn.off) { showToast(btn.off); return; }
      closeModal();
      btn.fn?.();
    };
    bt.appendChild(el);
  });
  m.classList.add('open');
}
function closeModal(): void {
  document.getElementById('exploreModal')?.classList.remove('open');
  if (ex) ex.paused = false;
}

// ───────────────────────── entry / exit ─────────────────────────
let finding = false;
/** `seed` = join somebody's map. A new trip without one looks for real players in the zone first and lands on their map. */
export function startExploration(fresh: boolean, zoneArg?: number, requested?: Difficulty, seed?: number): void {
  if (finding) return;
  if (fresh && seed === undefined && onlineOn()) {
    const z = zoneArg || getExplorationZone(), mode = normalizeDifficulty(requested ?? 'normal');
    if (isZoneUnlocked(z, mode)) {
      const old = save.expedition?.seed;
      finding = true;
      showToast('Looking for heroes in this zone...');
      void peekZone(z, ensurePlayerPvpId()).then(list => { finding = false; startExploration(true, z, mode, list.find(v => v.mode === mode && v.seed !== old)?.seed ?? Math.floor(Math.random() * 1e9)); });
      return;
    }
  }
  SFX.click();
  const exp = save.expedition;
  const mode = normalizeDifficulty(requested ?? (!fresh ? exp?.difficulty : 'normal'));
  const zone = zoneArg || (!fresh && exp?.zone) || getExplorationZone();
  if (!isZoneUnlocked(zone, mode)) { showToast('This zone is locked.'); return; }
  const matching = exp && exp.zone === zone && normalizeDifficulty(exp.difficulty) === mode;
  if (!fresh && matching && exp) {
    ex = generate(exp.seed, exp.zone, mode, !!exp.iceLayout, !!exp.winding, !!exp.bossPass, !!exp.siteLots, !!exp.wildPack, !!exp.puzzleSites && !!puzzleKinds[exp.zone-1], !!exp.rescueSite && !!exp.puzzleSites && exp.zone <= 5, !!exp.moreEvents, !!exp.realmFloor, !!exp.bossDoor, !!exp.deepPools, !!exp.lean);
    resumePools(ex.pools, exp.used);
    ex.passMarked = exp.passMarked;
    ex.edge = exp.edge;
    ex.defeated = Array.isArray(exp.defeated) ? exp.defeated.filter(id => Number.isInteger(id) && id > 0 && id < ex!.seededUntil) : [];
    ex.monsters = ex.monsters.filter(m => m.boss || !ex!.defeated.includes(m.id));
    for (const ch of ex.chests) {
      ch.opened = ch.raised = exp.used.includes(ch.id);
      ch.lid = ch.raised ? 1 : 0;
    }
    for (const ev of ex.events) ev.done = exp.used.includes(ev.id);
    for (const lm of ex.landmarks) lm.done = exp.used.includes(lm.id);
    ex.monsters = ex.monsters.filter(mm => !(mm.guardOf && ex!.landmarks.find(l => l.id === mm.guardOf)?.done));
    for(const p of ex.candy?.treats ?? []) p.eaten=exp.used.includes(p.id);
    resumeFloor(ex, exp.used);
    resumeDoor(ex, exp.used);
    if (ex.door?.open) ex.monsters = ex.monsters.filter(mm => !mm.warden);
    if (exp.fog) decodeFog(exp.fog, ex.explored);
    if (exp.used.includes(300)) { ex.bossDead = true; ex.monsters = ex.monsters.filter(mm => !mm.boss); }
    if (exp.warp >= 0) {
      const w = ex.warps.find(x => x.idx === exp.warp);
      if (w) { ex.hx = w.x; ex.hy = w.y + 10; w.armed = false; }
    }
    showToast(exp.warp >= 0 ? 'Resumed at your last warp point' : 'Expedition resumed');
  } else {
    ex = generate(seed ?? Math.floor(Math.random() * 1e9), zone, mode);
    pk.on = false;
    save.expedition = { bossDoor: ex.bossDoor, realmFloor: ex.realmFloor, edge: ex.edge, moreEvents: ex.moreEvents, deepPools: ex.pools.length > 0, lean: ex.lean, rescueSite: ex.rescueSite, puzzleSites: ex.puzzleSites, wildPack: ex.wildPack, siteLots: ex.largeSites, bossPass: !!ex.pass, winding: ex.winding, iceLayout: ex.iceLayout, seed: ex.seed, zone, difficulty: mode, warp: -1, used: [] };
    persistSave();
  }
  // PATCH 195: a zone's art is fetched before the first step (skipped entirely once it is cached)
  const trip = ex;
  runLoading({ label: 'ENTERING THE WILDS...', images: wildsArt(trip), minMs: 350, settle: () => { warmGear(save.classId, myGear(), ['map', 'chibi', 'act']); } }, async () => {
    if (ex !== trip) return;
    ex.grace = 2;
    reveal(ex);
    showScreen('exploreScreen');
    ex.paused = true;
    await curtainUp();
    if (ex !== trip) return;
    startZoneAudio(ex.zone); // the zone is heard once it is seen
    ex.paused = false;
    if (ex.candy) showToast('Amber syrup slows you. Heart candies restore 10% HP!');
    if (ex.magma) showToast('Cross at narrow spots. Lava burns every 0.5s!');
    if (ex.floor) showToast(FLOOR_TIP[ex.zone]);
    if (!save.seenHints) save.seenHints = [];
    if (!save.seenHints.includes('explore_tut')) {
      save.seenHints.push('explore_tut');
      persistSave();
      const row = (icon: string, head: string, text: string) => `<div class="wild-tip"><i>${icon}</i><span><b>${head}</b>${text}</span></div>`;
      showModal('WELCOME TO THE WILDS', `<div class="wild-tips">${[
        row('🧭', 'WALK', 'Use the stick, or tap the ground.'),
        row('⚔️', 'STRIKE FIRST', 'ATTACK a monster before it touches you: a free hit, 3 s of stun and +20% ULT.'),
        row('⭐', 'LOOK AROUND', 'Stars, ? signs, chests and landmarks pay loot. Cook with it, craft with it or sell it.'),
        row('🌀', 'WARP STONES', 'They heal you and keep your place on this map.'),
        row('💀', 'GO NORTH', 'The guardian waits there. Beat it to open the next zone.')
      ].join('')}</div><div class="wild-note">HP stays as it is between fights: eat from your 🎒 BAG. If you fall you lose a little XP, never coins, loot or gear. More in Settings > MANUAL.</div>`, [{ label: 'LET\'S GO!', cls: 'btn-sage' }]);
    }
  });
}

function wildsArt(map: NonNullable<typeof ex>): string[] {
  const maps = `${import.meta.env.BASE_URL}assets/maps/`;
  const imgs = [...gearLookSheets(), sceneArtPath(map.zone), mapHeroPath(save.classId), minionSheetPath(), `${maps}court.webp`];
  imgs.push(getBossStandAssetPath(zoneBossStage(map.zone)));
  if (map.pass) imgs.push(`${maps}regalia.webp`);
  if (map.magma || map.zone === 6) imgs.push(`${maps}magma.webp`, `${maps}falls.webp`, `${maps}ore.webp`);
  if (map.candy) imgs.push(`${maps}candy.webp`);
  if (map.door) imgs.push(doorArtPath());
  if (map.door?.guard) imgs.push(getBossStandAssetPath(REALMS[50]));
  if (map.pools.length) imgs.push(poolArt(), `${import.meta.env.BASE_URL}assets/winter/deep.webp`);
  if (onlineOn()) imgs.push(brawlArt());
  imgs.push(dollArt());
  imgs.push(...poiPaths(map.zone), ...courtArt(), ...wildStrikeArt(save.classId));
  return imgs.filter((p): p is string => !!p);
}

/** Pause / resume the Wilds (monsters stop chasing) while a UI like the bag is open. */
export function setExplorePaused(p: boolean): void {
  if (!ex) return;
  if (document.getElementById('exploreModal')?.classList.contains('open')) return; // its own modal owns the pause
  ex.paused = p;
}
/** The locked gate the hero has already seen comes first in the strip, even while a quest is being followed. */
export const gateTask = (): string | null => ex && !ex.bossDead ? doorGoal(ex) : null;
/** What to do on this map, for the strip under the HUD while no quest is being followed (PATCH 251). */
export function wildsGoal(): string {
  if (!ex) return 'QUESTS';
  const done = (id: number): boolean => ex!.events.some(e => e.id === id && e.done);
  if (!ex.bossDead) return `<b>${zoneBossStage(ex.zone).boss}</b> guards the far north`;
  if (ex.events.some(e => e.id === 96) && !done(96)) return "<b>Guardian beaten!</b> Open its hoard in the north";
  const left = ex.chests.filter(c => !c.opened).length;
  return left ? `<b>Zone cleared!</b> ${left} chest${left > 1 ? 's' : ''} still hidden here` : '<b>Zone cleared!</b> Every chest is open';
}
export function hasExpedition(): boolean { return !!save.expedition; }
export function expeditionZone(): number { return save.expedition?.zone || getExplorationZone(); }
export function expeditionDifficulty(): Difficulty { return normalizeDifficulty(save.expedition?.difficulty); }

export function exploreGoHome(): void {
  pk.on = false;
  pk.met.clear();
  closeModal();
  ex = null;
  encounter.active = false;
  showScreen('lobbyScreen');
}

function onEncounterReturn(m: Monster): (won: boolean, home?: boolean) => void {
  return (won, home) => {
    if (!ex) { showScreen('lobbyScreen'); return; }
    const mate = m.brawl?.by;
    if (won) {
      m.dead = true;
      rememberDefeat(ex, m);
      if (mate) { const n = helped(ex, m); window.setTimeout(() => showToast(`${mate.name} thanks you for the help: +${n}\u00a0G`), 500); }
      if (m.elite) addLoot('star_frag', 1);
      if (m.onWin) window.setTimeout(() => m.onWin?.(), 350);
      if (m.boss) {
        ex.bossDead = true;
        addLoot('star_frag', 2);
        const nz = ex.zone + 1;
        persistExpedition();
        const mode = ex.difficulty;
        const zone = ex.zone;
        const nextOpen = nz <= ZONE_COUNT && isZoneUnlocked(nz, mode);
        const message = nextOpen ? `The guardian falls! <b>${BIOMES[nz].name}</b> is now open in ${mode.toUpperCase()}.`
          : nz <= ZONE_COUNT ? 'Defeat the next Hard guardian to continue in Hell.'
          : mode === 'normal' ? 'The last guardian falls! The whole winter is yours, hero.' : `All ${mode.toUpperCase()} guardians have fallen!`;
        const hellNote = mode === 'hard' ? (isZoneUnlocked(zone, 'hell') ? '<br>HELL is now available for this zone at the Village Gate.' : '<br>Clear the previous Hell zone to open this Hell challenge.') : '';
        if (!home) window.setTimeout(() => showModal('🏆 ZONE CLEARED!', message + hellNote + '<br><b>The chain on the hoard has fallen off. Open it before you go!</b>', [{ label: 'AWESOME!', cls: 'btn-gold' }]), 350);
      } else persistExpedition();
    } else {
      endBrawl(m, false);
      // fled: shove the monster away and give a grace period
      const a = Math.atan2(m.y - ex.hy, m.x - ex.hx);
      const nx = m.x + Math.cos(a) * 50;
      const ny = m.y + Math.sin(a) * 50;
      if (isFreePx(ex, nx, ny)) { m.x = nx; m.y = ny; }
      m.chasing = false;
    }
    ex.grace = 2.2;
    ex.paused = false;
    const key = won && m.warden;
    if (home) { if (key) openDoor(ex, doorHands(ex)); exploreGoHome(); return; }
    showScreen('exploreScreen');
    startZoneAudio(ex.zone);
    if (key) openDoor(ex, doorHands(ex)); // now its toast lies on the map
  };
}

function engage(m: Monster, firstStrike = false): void {
  if (!ex) return;
  ex.attack = undefined;
  ex.paused = true;
  ex.walking = false;
  ex.path = [];
  SFX.click();
  const stage = m.warden ? jailerStage(ex.zone) : makeEncounterStage(ex.zone, m.elite, m.type);
  stage.siteScene = m.guardOf != null ? 11 : m.siteScene;
  // joining an avatar's brawl: the monster has already taken some blows
  const edge = m.brawl ? { hp: hurtBy(m) } : undefined;
  if (m.brawl) m.brawl.joined = true;
  startEncounterBattle(stage, m.elite, onEncounterReturn(m), ex.difficulty, firstStrike, edge);
}
/** The hero beat the monster an avatar was fighting: a thank-you in coins on top of the full reward. */
function helped(st: ExploreState, m: Monster): number {
  const by = m.brawl?.by, n = thanks(st.zone, m.elite);
  if (!by) return 0;
  endBrawl(m, true);
  by.say = 'THANK YOU!'; by.hello = 5; by.rest = 3;
  save.coins += n;
  bumpQuest('avatar_help');
  persistSave();
  return n;
}

function rememberDefeat(st: ExploreState, m: Monster): void {
  if (!m.boss && m.id < st.seededUntil && !st.defeated.includes(m.id)) st.defeated.push(m.id);
}
function enemyLevel(st: ExploreState, m: Monster): number {
  return wildEnemyLevel(st.zone, m.type, m.elite, !!m.boss, st.difficulty !== 'normal') + (st.difficulty === 'hell' ? 6 : 0);
}
function quickEligible(st: ExploreState, m: Monster): boolean {
  return canQuickKill(save.level, enemyLevel(st, m), m.elite, !!m.boss, st.difficulty !== 'normal');
}
function inStrikeRange(st: ExploreState, m: Monster): boolean {
  if (m.dead) return false;
  const dx = m.x - st.hx, dy = m.y - st.hy, d = Math.hypot(dx, dy);
  if (d > wildStrikeRange(save.classId, !!m.boss)) return false;
  return clearSight(st,m);
}
function clearSight(st:ExploreState,m:Monster){
  const dx=m.x-st.hx, dy=m.y-st.hy, d=Math.hypot(dx,dy);
  // No hitting through a cliff, forest, unopened fog, or a boss-room wall.
  const n = Math.max(1, Math.ceil(d / 4));
  for (let i = 0; i <= n; i++) {
    const x = st.hx + dx * i/n, y = st.hy + dy * i/n;
    if (!isFreePx(st,x,y) || !st.explored[tileIdx(x >> 4,y >> 4)]) return false;
  }
  return true;
}
function attackTarget(st: ExploreState): Monster | undefined {
  let best: Monster | undefined, distance = Infinity;
  for (const m of st.monsters) {
    const d = Math.hypot(m.x-st.hx,m.y-st.hy);
    if (d < distance && inStrikeRange(st,m)) { distance = d; best = m; }
  }
  return best;
}
function pressAction(): void {
  const use = ex ? nearUse(ex) : undefined;
  if (use) { SFX.click(); use.run(); } else startMapAttack();
}

function startMapAttack(target?: Monster): void {
  const st = ex;
  if (!st || st.paused || encounter.active || st.attack || st.attackCooldown > 0 ||
      !document.getElementById('exploreScreen')?.classList.contains('active')) return;
  const foe = target ? undefined : pkTarget(st);
  if (foe) { void strikeHero(foe); return; }
  if (jumping(st)) return;
  const m = target ?? attackTarget(st);
  // Lock the outcome at input. An empty swing cannot hit a monster that walks in later.
  if (target && !inStrikeRange(st, target)) return;
  const direction = m ? wildStrikeDirection(m.x - st.hx, m.y - st.hy) : st.aimDirection ?? 0;
  const angle = direction * Math.PI / 4;
  const reach = wildStrikeRange(save.classId);
  const aim = m ?? { x: st.hx + Math.cos(angle) * reach, y: st.hy + Math.sin(angle) * reach };
  st.aimDirection = direction;
  st.walking = false; st.path = []; st.keys.clear(); st.visit = undefined;
  if (Math.abs(aim.x - st.hx) > 0.01) st.face = aim.x < st.hx ? -1 : 1;
  st.attack = { target: m, aim, direction, elapsed: 0, quick: !!m && quickEligible(st,m) };
  st.attackCooldown = wildStrikeTiming(save.classId).cooldown;
  SFX.mapStrike(save.classId, wildStrikeTiming(save.classId).impact * 1000, !!m); // the weapon's own sound, its blow on the impact frame
  drawBattleHero(attackHero, { swing: false });
}

// ───────────────────────── real players on the map: PK (PATCH 212) ─────────────────────────
// Consent rule: only heroes who BOTH have PK switched on can attack each other. The fight is a live duel (each on
// their own board); afterwards both are back on the map and nobody can touch them for PK_REST_MS.
const PK_REST_MS = 12_000;
const pk = { on: false, restUntil: 0, met: new Set<string>() };
const resting = (): boolean => performance.now() < pk.restUntil;
let heroes: Walker[] = [];

function pkTarget(st: ExploreState): Walker | undefined {
  if (resting() || (!pk.on && attackTarget(st))) return undefined; // peaceful heroes hit monsters first
  let best: Walker | undefined, d = wildStrikeRange(save.classId) + 6;
  for (const w of heroes) {
    const at = Math.hypot(w.sx - st.hx, w.sy - st.hy);
    if ((w.pk && pk.on || isAvatar(w)) && !w.busy && at < d) { d = at; best = w; }
  }
  return best;
}
export function togglePk(): void {
  SFX.click();
  if (!ex || ex.paused) return;
  if (pk.on) { pk.on = false; showToast('PK off. Nobody can attack you.'); return; }
  showModal('⚔️ TURN PK ON?', 'Heroes with a <b style="color:var(--berry-d);">red name</b> have PK on. With PK on you can <b>ATTACK</b> them, and they can attack you, any time you meet.<br><br>The fight is a live duel. <b>Winner:</b> coins and XP (first 5 wins a day). <b>Loser:</b> -5% current XP and wakes up at the last warp stone with half HP. Coins, loot and gear are never taken.<br><br><b>Avatars</b> of absent players will come for you too.', [
    { label: 'PK ON', cls: 'btn-berry', fn: () => { pk.on = true; showToast('PK on. Watch out for red names!'); } },
    { label: 'STAY PEACEFUL', cls: 'btn-sage' }
  ]);
}
/** After a PK fight: back on the same map. won = null: it never started, or the other side left. */
function backFromPk(won: boolean | null): void {
  pk.restUntil = performance.now() + PK_REST_MS;
  if (!ex) { showScreen('lobbyScreen'); return; }
  const st = ex;
  if (won === false) {
    const w = st.warps.find(x => x.idx === (save.expedition?.warp ?? -1));
    st.hx = w ? w.x : st.gate.x; st.hy = w ? w.y + 10 : st.gate.y - 24;
    if (w) w.armed = false;
    st.gate.armed = false;
    save.currentHp = Math.max(1, Math.round(maxHp() / 2));
    persistSave();
  }
  st.grace = 3;
  tireAvatars();
  st.path = []; st.walking = false;
  closeModal();
  showScreen('exploreScreen');
  startZoneAudio(st.zone);
}
/** The ground avatars walk on: never the guardian's pass or the pad in front of the village. */
const ground = (st: ExploreState): Ground => (floorOf?.st === st ? floorOf : floorOf = { st, g: {
  tiles: () => (floorTiles?.st === st ? floorTiles : floorTiles = { st, list: st.reachable.filter(i => ((i / MW) | 0) >= bank + 3 && !st.magma?.hot[i]).map(i => ({ x: (i % MW) * T + 8, y: ((i / MW) | 0) * T + 8, far: st.dist[i] })) }).list,
  path: (fx, fy, x, y) => findPath(st, fx, fy, x, y),
  free: (x, y) => y > bank * T && canStand(st, x, y),
  foes: () => st.monsters
} }).g;
let floorOf: { st: ExploreState; g: Ground } | undefined, floorTiles: { st: ExploreState; list: { x: number; y: number; far: number }[] } | undefined;

/** An absent player's avatar: `ambush` = it came for us (PK on). Peaceful heroes are asked first. */
function fightAvatar(st: ExploreState, a: Avatar, ambush = false): void {
  st.path = []; st.walking = false; st.attack = undefined;
  st.face = a.sx < st.hx ? -1 : 1;
  const go = (): void => {
    if (ambush) { SFX.hit(2); triggerAppShake(true); } else SFX.classAttack(save.classId);
    showModal(ambush ? `⚔️ ${a.name} ATTACKS YOU!` : `⚔️ YOU ATTACK ${a.name}!`, ambush ? 'Defend yourself!' : 'Crossing blades...', []);
    window.setTimeout(() => {
      if (ex !== st) return;
      startAvatarDuel(a.avatar, won => {
        if (won) { dropAvatar(a.id); bumpQuest('avatar_win'); persistSave(); }
        backFromPk(won);
        if (won) showToast(`${a.name}'s avatar bows and walks home.`);
      });
    }, 700);
  };
  if (ambush || pk.on) { go(); return; }
  const mine = buildLocalPlayerProfile().powerScore, left = Math.max(0, 5 - (save.duelDay?.d === new Date().toISOString().slice(0, 10) ? save.duelDay.n : 0));
  showModal(`${a.name} • LV.${a.level}`, `${CLASSES[a.classId].en}. This is the hero's <b>avatar</b>: its player is away and loses nothing.<br><br>POWER <b>${a.avatar.powerScore}</b> &nbsp;•&nbsp; yours <b>${mine}</b><br>${left ? `Win: coins and XP (${left} paid wins left today)` : 'Today\'s paid wins are used up: a fight for honour'}<br>Lose: -5% current XP, back to the last warp stone`, [
    { label: '⚔️ CHALLENGE', cls: 'btn-berry', fn: go },
    { label: 'WALK ON', cls: 'btn-sage', fn: () => { a.rest = 0; } }
  ]);
}
async function strikeHero(w: Walker): Promise<void> {
  const st = ex;
  if (!st) return;
  if (isAvatar(w)) { fightAvatar(st, w); return; }
  st.path = []; st.walking = false;
  st.face = w.sx < st.hx ? -1 : 1;
  SFX.classAttack(save.classId);
  showModal(`⚔️ YOU ATTACK ${w.name}!`, 'Crossing blades...', [{ label: 'CALL IT OFF', fn: () => { cancelLiveDuel(); } }]);
  const code = await hostWildsDuel(backFromPk);
  if (!code || !await challenge(w.id, code)) { cancelLiveDuel(); closeModal(); showToast(`${w.name} slipped away.`); return; }
  window.setTimeout(() => {
    if (duelStarted() || !waitingIn(code)) return; // the fight is on, or it was called off
    cancelLiveDuel(); closeModal(); showToast(`${w.name} slipped away.`);
  }, 9000);
}
registerChallenge(ch => {
  const st = ex, foe = heroes.find(w => w.id === ch.from);
  if (!st || !pk.on || resting() || !foe?.pk || encounter.active || duelStarted() || !document.getElementById('exploreScreen')?.classList.contains('active')) return;
  st.path = []; st.walking = false; st.attack = undefined;
  SFX.hit(2);
  triggerAppShake(true);
  showModal(`⚔️ ${ch.name} ATTACKS YOU!`, 'Defend yourself!', []);
  window.setTimeout(() => {
    void joinWildsDuel(ch.code, backFromPk).then(ok => { if (!ok) { closeModal(); showToast(`${ch.name} backed off.`); } });
  }, 900);
});

/** Everyone else on this map, drawn at their place in the depth queue. Names: red = PK on, blue = peaceful. */
function drawHeroes(c: CanvasRenderingContext2D, st: ExploreState, camX: number, camY: number, dt: number, tSec: number, q: { y: number; draw: () => void }[]): void {
  const target = pkTarget(st);
  for (const w of heroes) {
    const d = Math.hypot(w.sx - st.hx, w.sy - st.hy);
    const away = isAvatar(w) ? w : undefined;
    if (away?.busy) continue; // drawn inside the cloud
    if (away && d < 60 && !w.met) { away.hello = 2; if (!pk.on) SFX.click(); }
    if (!away && !pk.met.has(w.id)) { pk.met.add(w.id); showToast(`${w.name} is on this map!`); SFX.win(); }
    if (d < 90 && !w.met) { w.met = true; bumpQuest('meet_hero'); }
    if (Math.abs(w.sx - camX - VW / 2) > VW / 2 + 24 || Math.abs(w.sy - camY - VH / 2) > VH / 2 + 40) continue;
    q.push({ y: w.sy, draw: () => {
      const a = monAnim.get(w) ?? { faceS: w.face, lx: 0, ly: 0, moving: 0, chaseT: -9, wasChasing: false, out: 1 };
      monAnim.set(w, a);
      a.moving += ((w.walking ? 1 : 0) - a.moving) * Math.min(1, dt * 10);
      a.faceS = easeToward(a.faceS, w.face, dt);
      const ph = tSec * 4.5 + w.level * 0.13, sp = mapHeroFrame(w.walking, ph, tSec, w.classId, w.gear);
      if (!sp) return;
      const pose = hopPose(ph, a.moving, 3, tSec, w.level), x = Math.round(w.sx - camX), foot = Math.round(w.sy - camY) + 10, sh = Math.round(12 * (1 - pose.air * 0.4));
      c.fillStyle = w.pk ? 'rgba(200,40,60,0.4)' : 'rgba(54,45,66,0.34)';
      c.fillRect(x - Math.round(sh / 2), foot - 3, sh, 3);
      drawSquash(c, sp, x, foot - pose.lift, sp.width, pose.sx, pose.sy, a.faceS, a.moving * 0.07 * w.face);
      drawText(c, w.name, x, foot - 34, w.pk ? '#ff7a86' : away ? '#dccbff' : '#bfe6ff', true);
      if (away && (d < 70 || away.hello > 0)) drawText(c, away.hello > 0 ? away.say ?? (w.pk ? 'FIGHT ME!' : 'HELLO!') : `AVATAR LV.${w.level}`, x, foot - 45, away.hello > 0 ? '#ffe9a8' : '#b9aad6', true);
      if (w.busy) drawText(c, 'IN BATTLE', x, foot - 44, '#ffdc81');
      if (target === w) {
        c.fillStyle = '#ff5a6e';
        c.fillRect(x - 12, foot + 1, 24, 2); c.fillRect(x - 12, foot - 2, 2, 4); c.fillRect(x + 10, foot - 2, 2, 4);
      }
    } });
  }
}

/** A place where a monster may turn up: away from the hero, the gate and the guardian. */
function lair(st: ExploreState, away: number): { x: number; y: number } | undefined {
  for (let tries = 0; tries < 30; tries++) {
    const idx = st.reachable[Math.floor(Math.random() * st.reachable.length)];
    const x = (idx % MW) * T + 8, y = ((idx / MW) | 0) * T + 8;
    if (st.pass && y < (bank + 2) * T) continue;
    if (Math.hypot(x - st.hx, y - st.hy) < away || Math.hypot(x - st.gate.x, y - st.gate.y) < 110) continue;
    if (Math.abs(x - (st.bossRoom.cx * T + 8)) < 10 * T && Math.abs(y - (st.bossRoom.cy * T + 8)) < 7 * T) continue;
    return { x, y };
  }
  return undefined;
}

/** A soft thump from the nearest cloud of dust, now and then. */
let thumpAt = 0;
function scuffle(st: ExploreState): void {
  const now = performance.now();
  if (now < thumpAt) return;
  const d = Math.min(...st.monsters.filter(m => m.brawl).map(m => Math.hypot(m.x - st.hx, m.y - st.hy)));
  if (d > 130) return;
  thumpAt = now + 620 * (Math.random() < 0.4 ? 2 : 1);
  SFX.scuffle(1 - d / 150);
}

function tickMapAttack(st: ExploreState, dt: number): boolean {
  st.attackCooldown = Math.max(0, st.attackCooldown - dt);
  if (st.rewardFx) {
    st.rewardFx.elapsed += dt;
    if (st.rewardFx.elapsed > 1.4) st.rewardFx = undefined;
  }
  const a = st.attack;
  if (!a) return false;
  const timing = wildStrikeTiming(save.classId);
  a.elapsed += dt;
  // Keep the world running on misses so repeated swings cannot freeze pursuit.
  if (a.elapsed < timing.end) return !!a.target;
  st.attack = undefined;
  const m = a.target;
  if (!m) return false;
  if (m.dead || !st.monsters.includes(m)) return true;
  bumpQuest('wild_attack');
  if (a.quick && quickEligible(st,m)) {
    const mate = m.brawl?.by.name, extra = mate ? helped(st, m) : 0;
    m.dead = true;
    rememberDefeat(st,m);
    const r = grantQuickKill(makeEncounterStage(st.zone,false,m.type));
    bumpQuest('quick_kill');
    st.rewardFx = { x:m.x, y:m.y, type:m.type, elapsed:0, coins:r.coins, xp:r.xp };
    st.monsters = st.monsters.filter(m => !m.dead);
    persistExpedition();
    m.onWin?.();
    showToast(`QUICK KILL! +${r.coins}\u00a0G${mate ? ` • ${mate} thanks you: +${extra}\u00a0G` : ''} • +${r.xp} XP${r.levelUp ? ' • LEVEL UP!' : ''} • ${r.items.join(' • ')}`);
    SFX.win();
    return true;
  }
  if (m.boss) engageBoss(true);
  else engage(m,true);
  return true;
}

// ───────────────────────── rewards / events ─────────────────────────
function openChest(ch: Chest): void {
  if (!ex || ch.opened) return;
  ch.raised = true;
  ch.opened = true;
  bumpQuest('chest');
  const z = ex.zone;
  const tier = Math.min(z,5+Math.floor(z/10));
  const big = !!ex.lean && ch.id < LEAN.chests;
  const coins = Math.round((30 * tier + Math.floor(Math.random() * 25 * tier)) * (big ? 2.8 : 1));
  save.coins += coins;
  const items: string[] = [];
  const n = (big ? 3 : 1) + Math.floor(Math.random() * (big ? 4 : 3));
  for (let i = 0; i < n; i++) {
    const d = rollLoot(z, 0.12);
    addLoot(d.id);
    items.push(`${d.icon} ${d.name}`);
  }
  let extra = '';
  // chests only a zone's own trick can reach hold something certain (PATCH 253)
  const prize: Gain | undefined = ch.id === STAR_CHEST ? { stone: 2 } : ch.id === STAR_CHEST + 1 ? { rare: 1 } : ch.id === STAR_CHEST + 2 ? { star: 1, gems: 1 } : ch.id >= ISLE_CHEST ? { stone: 1, rare: 1 } : ex.floor?.yard?.arms.some(a => a.chest === ch.id) ? { stone: 1 } : undefined;
  if (prize) extra = '<br>' + takeGain(prize).join('<br>');
  if (Math.random() < (big ? 0.5 : 0.2)) {
    if (!save.activeBuffs.includes('buff_cocoa')) { save.activeBuffs.push('buff_cocoa'); extra += '<br>☕ Warm Cocoa (buff ready for your next fight)'; }
  }
  persistExpedition();
  SFX.click();
  showModal('📦 TREASURE CHEST', `<b style="color:var(--gold-d);">+${coins}\u00a0G</b><br>${items.join('<br>')}${extra}`, [{ label: 'NICE!', cls: 'btn-gold' }]);
}

function siteName(zone:number, kind:string) {
  if (zone===6 && kind==='organ') return 'Ember Furnace';
  if (zone===6 && kind==='crown') return 'Smith’s Anvil';
  return kind === 'hoard' ? "Guardian's Hoard" : eventNames[kind] ?? WILD_EVENT[kind]?.name ?? kind;
}

/** The guardian's hoard: chained while the guardian stands. The first one of a day in each zone and mode is the rich one. */
function runHoard(ev: EventPoi): void {
  const st = ex!;
  if (!st.bossDead) {
    showModal("THE GUARDIAN'S HOARD", bannerHtml(ev) + 'A crimson chest with a golden antler crest. The chain has no lock: it opens when its guardian falls.<br><b>Inside: a RARE or better piece of gear and a Star Fragment</b>',
      [{ label: 'LATER', cls: 'btn-gold' }]);
    return;
  }
  const day = new Date().toISOString().slice(0, 10), key = `${st.zone}-${st.difficulty}`;
  if (save.hoards?.d !== day) save.hoards = { d: day, keys: [] };
  const rich = !save.hoards.keys.includes(key);
  if (rich) save.hoards.keys.push(key);
  ev.done = true;
  bumpQuest('chest');
  bumpQuest('boss_room');
  const got = takeGain(rich ? { gear: 'rare', star: 1, gems: 1, stone: 3, coins: 60 } : { coins: 40, stone: 2, rare: 1 });
  persistExpedition();
  SFX.win();
  showModal("THE GUARDIAN'S HOARD", bannerHtml(ev) + (rich ? 'The chain falls off. Gold light spills over the floor.' : 'Smaller than this morning: the big hoard fills up again tomorrow.') + gainHtml(got), [{ label: 'TAKE IT ALL', cls: 'btn-gold' }]);
}

function runEvent(ev: EventPoi): void {
  if (!ex) return;
  const z = ex.zone;
  const tier = Math.min(z,5+Math.floor(z/10));
  const finish = (): void => { ev.done = true; persistExpedition(); };
  const leave: ModalBtn = { label: 'LEAVE', fn: () => { ev.armed = false; } };
  if (ev.kind === 'rescue') {
    const current = ex;
    showModal('FOX RESCUE', '', [leave]);
    mountRescue(document.getElementById('exploreModalBody')!,z,current.seed,()=>{
      if (ev.done || current !== ex) return;
      const gold = 20 + 10*z;
      save.coins += gold;
      bumpQuest('fox_rescue');
      bumpQuest('local_site');
      finish();
      showModal('HOME SAFE', bannerHtml(ev)+'The fox curls up by the fire.<br><b>+'+gold+'G</b>', [{label:'OK',cls:'btn-gold'}]);
    });
    return;
  }
  const frame = puzzleKinds.indexOf(ev.kind);
  if (frame >= 0) {
    const current = ex;
    showModal(eventNames[ev.kind].toUpperCase(), '', [leave]);
    mountPuzzle(document.getElementById('exploreModalBody')!,bannerHtml(ev),frame,current.seed,result=>{
      if (ev.done || current !== ex) return;
      addLoot('enh_stone');
      bumpQuest('winter_puzzle');
      bumpQuest('local_site');
      finish();
      showModal('PUZZLE SOLVED',bannerHtml(ev,true)+result+'<br><b>+1 Enhance Stone</b>',[{label:'COLLECT',cls:'btn-gold'}]);
    });
    return;
  }
  if (ev.kind === 'hoard') { runHoard(ev); return; }
  if (WILD_EVENT[ev.kind]) { runEncounter(ev); return; }
  switch (ev.kind) {
    case 'mailbox': case 'choir':
    case 'beacon': case 'tent':
    case 'mushroom': case 'harp':
    case 'winch': case 'mirror':
    case 'crown': case 'organ':
    case 'oven':
    case 'sled':
    case 'clock':
    case 'prism':
    case 'forge': {
      const collect = (label:string, reward:()=>void):ModalBtn => ({label,cls:'btn-sage',fn:()=>{
        if (ev.done) return;
        reward(); bumpQuest('local_site'); finish();
      }});
      const loot = () => { const item = rollLoot(z, 0.35); addLoot(item.id); showToast('Found '+item.name); };
      const heal = (part:number) => () => showToast('+' + healPct(part) + ' HP');
      const coins = () => { save.coins += 12*tier; showToast('+' + 12*tier + '\u00a0G'); };
      const scout = () => {
        const st=ex!;
        for(let i=0;i<st.explored.length;i++){
          if(Math.hypot(i%MW-Math.floor(ev.x/T), Math.floor(i/MW)-Math.floor(ev.y/T))<=15)st.explored[i]=1;
        }
        st.miniDirty=true; st.fogDirty='all'; showToast('Nearby terrain revealed');
      };
      const revealPass = () => {
        const st=ex!;
        if (!st.pass) return;
        st.passMarked=true;
        const x=st.pass.mouth;
        for(let y=bank-2;y<=bank+1;y++) for(let dx=-1;dx<=1;dx++) st.explored[tileIdx(x+dx,y)]=1;
        st.miniDirty=true; st.fogDirty='all';
        showToast('Green marker to the north' + (x<MW/2?'west':'east'));
      };
      const clue = ex.passMarked ? collect('SCOUT NEARBY (map)',scout) : collect('MARK THE PASS (map)',revealPass);
      const options: Record<string,[string,ModalBtn,ModalBtn]> = {
        mailbox:['A red envelope bears a ranger’s seal. Read the route or trade the stamp?',clue,collect('SELL STAMP (+12\u00a0G)',coins)],
        choir:['A choir of bells sings of the hidden bridge. Which tune will you play?',clue,collect('LULLABY (+25% HP)',heal(0.25))],
        beacon:['A blue signal lamp cuts through the whiteout. Aim it at the pass or check the supply tin.',clue,collect('SEARCH TIN (loot)',loot)],
        tent:['A scout left a chart and a flask of hot tea inside the tent.',clue,collect('DRINK TEA (+25% HP)',heal(0.25))],
        mushroom:['Blue spores drift toward a hidden tunnel. Follow them or pick a glowing cap.',clue,collect('PICK CAP (loot)',loot)],
        harp:['A crystal harp answers every note with an echo. Listen for a passage or a healing chord.',clue,collect('PLAY A CHORD (+25% HP)',heal(0.25))],
        winch:['A taut rope leads into the mist. Trace its path or haul up the old basket.',clue,collect('LIFT BASKET (loot)',loot)],
        mirror:['Beyond the glass, a bridge hangs over the void. Study the reflection or take the silver frame.',clue,collect('SELL FRAME (+48\u00a0G)',coins)],
        crown:['A crown lies on a velvet cushion. Its jewels form a plan of the citadel.',clue,collect('TAKE A JEWEL (loot)',loot)],
        organ:['The palace organ can call the gatekeeper or play a hymn of renewal.',clue,collect('PLAY HYMN (+30% HP)',heal(0.30))],
        oven:['A tray of gingerbread is still warm.',collect('EAT (+25% HP)',heal(0.25)),collect('SELL THE BATCH (+12\u00a0G)',coins)],
        sled:['A snowbound sled holds a map and a sealed crate.',collect('READ THE MAP (reveal area)',scout),collect('OPEN CRATE (loot)',loot)],
        clock:['The clockwork robin needs one last turn of the key.',collect('REPAIR (+60 XP)',()=>{save.xp+=60;showToast('+60 XP');}),collect('SALVAGE (loot)',loot)],
        prism:['The crystal hums in time with your heartbeat.',collect('FOCUS (reveal area)',scout),collect('RESTORE (+30% HP)',heal(0.30))],
        forge:['A handful of embers still burns in the forge.',collect('SELL EMBERS (+60\u00a0G)',coins),collect('SEARCH THE ASH (loot)',loot)]
      };
      if (z===6) {
        options.organ=['The furnace glows. Read the smoke signals or warm up by the hearth.',clue,collect('REST (+30% HP)',heal(0.30))];
        options.crown=['The smith etched a route into the anvil. Trace it or collect the loose ore.',clue,collect('TAKE ORE (loot)',loot)];
      }
      const [info,a,b]=options[ev.kind];
      const st = ex;
      const challenge: ModalBtn = {label:'GUARDIAN TRIAL', cls:'btn-gold', fn:()=>{
        const stage = siteTrial(z,st.seed,ev.id,ev.kind);
        const duel = () => {
          if (ev.done || st !== ex || encounter.active) return;
          st.paused=true; st.path=[]; st.keys.clear(); st.walking=false; st.attack=undefined;
          startEncounterBattle(stage,true,(won,home)=>{
            if (st!==ex) return;
            if (won) ev.done=true;
            st.grace=2.2; st.paused=false; ev.armed=false; st.miniDirty=true;
            if (home) { exploreGoHome(); return; }
            showScreen('exploreScreen'); startZoneAudio(st.zone);
          },st.difficulty);
        };
        showModal(stage.boss.toUpperCase()+' • '+st.difficulty.toUpperCase(),
          '<canvas id="trialPortrait" class="px" width="24" height="24" style="float:left;width:56px;height:56px;margin-right:8px"></canvas>'+
          stage.trial!.tell+'<br><b>Win:</b> Elite loot + 1 Star Fragment instead of the site reward.',
          [{label:'FIGHT',cls:'btn-berry',fn:duel},{label:'BACK',fn:()=>runEvent(ev)}]);
        drawBoss24(document.querySelector<HTMLCanvasElement>('#trialPortrait'),stage);
      }};
      showModal(siteName(z,ev.kind).toUpperCase(),(z===6||z===7?'':bannerHtml(ev))+info,[a,b,challenge,leave]);
      break;
    }
  }
}

// ───────── Wilds encounters (data/wildEvents.ts) ─────────
let banner: { kind: string; x: number; y: number; chest?: boolean } | null = null;
/** The place itself as a picture on top of the window: its own ground, the object, and the hero beside it. */
const bannerHtml = (ev: { kind: string; x: number; y: number }, chest = false): string => {
  banner = { kind: ev.kind, x: ev.x, y: ev.y, chest };
  return `<canvas id="evBanner" class="px" width="150" height="${chest ? 64 : window.innerHeight < 720 ? Math.min(78, eventHeight(ev.kind) + 8) : 94}"></canvas>`;
};
function paintBanner(tSec: number): void {
  if (!banner || !ex) return;
  const cv = document.getElementById('evBanner') as HTMLCanvasElement | null;
  const c = cv?.getContext('2d');
  if (!cv || !c) { banner = null; return; }
  const b = banner, foot = cv.height - 10;
  c.imageSmoothingEnabled = false;
  c.fillStyle = (BIOMES[ex.zone] || BIOMES[1]).ground[0];
  c.fillRect(0, 0, 150, cv.height);
  c.drawImage(ex.base, Math.max(0, Math.min(WW - 150, b.x - 82)), Math.max(0, Math.min(WH - cv.height, b.y - foot)), 150, cv.height, 0, 0, 150, cv.height);
  if (b.chest) drawChest(c, ex.zone, 84, foot, 0.8);
  else if (b.kind === 'hoard') drawHoard(c, !ex.bossDead ? 0 : ex.events.some(e => e.id === 96 && e.done) ? 2 : 1, 84, foot);
  else if (!drawEvent(c, ex.zone, b.kind, 84, foot, tSec)) themedSite(c, ex.zone, b.kind, 84, foot + 8);
  const hero = mapHeroFrame(false, 0, tSec);
  if (hero) { c.fillStyle = 'rgba(54,45,66,0.34)'; c.fillRect(17, foot + 2, 14, 3); const pad = hero.width - 32; c.drawImage(hero, 8 - pad / 2, foot - 27 - pad); }
}

const itemName = (id: string): string => SHOP_CONSUMABLES.find(i => i.id === id)?.name ?? id;
const eventTier = (): number => Math.min(ex!.zone, 5 + Math.floor(ex!.zone / 10));
const spare = (): string[] => Object.keys(save.loot || {}).filter(id => (save.loot![id] || 0) > 0 && LOOT_BY_ID[id] && !LOOT_BY_ID[id].use && !LOOT_BY_ID[id].rare)
  .sort((a, b) => LOOT_BY_ID[a].price - LOOT_BY_ID[b].price);

/** Pays a gain out and returns one line per thing the player really got. */
function takeGain(g: Gain): string[] {
  const st = ex!, tier = eventTier(), got: string[] = [];
  if (g.hurt) { const before = curHp(); save.currentHp = Math.max(1, before - Math.round(maxHp() * g.hurt)); got.push(`<span class="ev-bad">-${before - save.currentHp} HP</span>`); }
  if (g.heal) { const hp = healPct(g.heal); got.push(hp ? `❤ +${hp} HP` : '❤ HP is already full'); }
  if (g.coins) { save.coins += g.coins * tier; got.push(`🪙 +${g.coins * tier}\u00a0G`); }
  if (g.xp) { save.xp += g.xp * tier; got.push(`✨ +${g.xp * tier} XP`); }
  if (g.gems) { save.gems += g.gems; got.push(`💎 +${g.gems} gem${g.gems > 1 ? 's' : ''}`); }
  if (g.star) { addLoot('star_frag', g.star); got.push(`⭐ Star Fragment x${g.star}`); }
  if (g.stone) { addLoot('enh_stone', g.stone); got.push(`🪨 Enhance Stone x${g.stone}`); }
  for (let i = 0; i < (g.loot || 0) + (g.rare || 0); i++) { const d = rollLoot(st.zone, i < (g.loot || 0) ? 0 : 1); addLoot(d.id); got.push(`${d.icon} ${d.name}`); }
  if (g.gear) {
    const d = rollGearDrop(st.zone, false, g.gear === 'rare', save.level || 1, st.difficulty, g.gear);
    if (d) got.push(`🎁 ${ITEMS[d.id]?.name ?? d.id}${d.dup ? ` (owned: ${d.stones} Enhance Stones)` : ''}`);
  }
  const pack = (id: string): void => {
    const bag = (save.bag ??= {});
    if ((bag[id] || 0) >= BAG_STACK) { save.coins += 25 * tier; got.push(`🎒 Bag full of ${itemName(id)}: sold for ${25 * tier}\u00a0G`); }
    else { bag[id] = (bag[id] || 0) + 1; got.push(`🎒 ${itemName(id)}`); }
  };
  if (g.bag) pack(g.bag);
  if (g.buff) {
    if (save.activeBuffs.includes(g.buff)) pack(g.buff);
    else { save.activeBuffs.push(g.buff); got.push(`⚔ ${itemName(g.buff)} (next fight)`); }
  }
  if (g.map) {
    const spots = g.map === 'near' ? [{ x: st.hx, y: st.hy, r: 15 }] : st.chests.filter(c => !c.opened).map(c => ({ x: c.x, y: c.y, r: 2 }));
    for (const s of spots) for (let i = 0; i < st.explored.length; i++) if (Math.hypot(i % MW - Math.floor(s.x / T), Math.floor(i / MW) - Math.floor(s.y / T)) <= s.r) st.explored[i] = 1;
    st.miniDirty = true;
    st.fogDirty = 'all';
    got.push(g.map === 'near' ? '🧭 The land around you is on the map' : `🧭 ${spots.length} chest${spots.length === 1 ? '' : 's'} marked on the map`);
  }
  if (g.edge) {
    if (st.bossDead) { save.coins += 40 * tier; got.push(`🪙 +${40 * tier}\u00a0G`); }
    else { st.edge = { hp: Math.max(st.edge?.hp || 0, g.edge.hp || 0), stun: Math.max(st.edge?.stun || 0, g.edge.stun || 0) }; got.push(`<b>💀 ${describeEdge(g.edge).replace('guardian', 'The guardian:')}</b>`); }
  }
  if (g.kind) {
    bumpQuest('kindness', g.kind);
    save.kindness = (save.kindness || 0) + g.kind;
    if (save.kindness >= KINDNESS_GOAL) {
      save.kindness -= KINDNESS_GOAL;
      got.push('<b>THE WILDS REMEMBER YOUR KINDNESS!</b>', ...takeGain(KINDNESS_GIFT));
    } else got.push(`🤝 Kindness ${save.kindness}/${KINDNESS_GOAL}`);
  }
  return got;
}
const gainHtml = (got: string[]): string => got.length ? `<div class="ev-got">${got.map(g => `<div>${g}</div>`).join('')}</div>` : '';

function runEncounter(ev: EventPoi): void {
  const e = WILD_EVENT[ev.kind], st = ex!, tier = eventTier();
  if (!e) return;
  const choose = (c: Choice): void => {
    if (st !== ex || ev.done) return;
    if (c.cost) save.coins -= c.cost * tier;
    for (let i = 0; i < (c.pay || 0); i++) { const id = spare()[0]; save.loot![id]--; }
    const o = rollOutcome(c);
    ev.done = true;
    bumpQuest('wild_event');
    if (ev.id === 95) bumpQuest('boss_room');
    const got = takeGain(o);
    persistExpedition();
    if (o.hurt || o.fight) SFX.click(); else SFX.win();
    const body = bannerHtml(ev) + `<div>${o.say}</div>` + gainHtml(got);
    if (!o.fight) { showModal(e.name.toUpperCase(), body, [{ label: 'CONTINUE', cls: 'btn-gold' }]); return; }
    const types = roamingTypes(st);
    const m = newMonster(st, types[Math.floor(Math.random() * types.length)], ev.x, ev.y + 12, o.fight === 'elite');
    m.siteScene = 11;
    m.onWin = () => {
      if (!o.win || st !== ex) return;
      const won = takeGain(o.win);
      persistExpedition();
      showModal(e.name.toUpperCase(), bannerHtml(ev) + '<div>You won, and you keep the reward.</div>' + gainHtml(won), [{ label: 'COLLECT', cls: 'btn-gold' }]);
    };
    st.monsters.push(m);
    showModal(e.name.toUpperCase(), body, [{ label: o.fight === 'elite' ? 'FACE THE ELITE' : 'FIGHT', cls: 'btn-berry', fn: () => engage(m) }]);
  };
  // with the guardian gone a head start is worth coins instead
  const calm = (g: Gain): Gain => g.edge && st.bossDead ? { ...g, edge: undefined, coins: (g.coins || 0) + 40 } : g;
  const choices = choicesFor(e, save.classId).map(c => ({ ...c, out: c.out.map(o => ({ ...o, ...calm(o) })) }));
  const mats = spare().reduce((n, id) => n + save.loot![id], 0);
  showModal(e.name.toUpperCase(), bannerHtml(ev) + e.text + (choices.some(c => c.cost) ? purse() : ''), [
    ...choices.map((c): ModalBtn => ({
      label: (c.cls ? `${CLASS_LABEL[c.cls]}: ` : '') + c.label + (c.cost ? ` (${c.cost * tier}\u00a0G)` : c.pay ? ` (${c.pay} materials)` : ''),
      sub: describeChoice(c, tier, itemName),
      cls: c.cls ? 'btn-gold' : c.out.some(o => o.fight || o.hurt) ? 'btn-berry' : 'btn-sage',
      off: c.cost && save.coins < c.cost * tier ? 'Not enough coins' : c.pay && mats < c.pay ? 'Not enough monster materials' : undefined,
      fn: () => choose(c)
    })),
    { label: 'LEAVE', fn: () => { ev.armed = false; } }
  ]);
}

function runLandmark(lm: Landmark): void {
  if (!ex) return;
  const st = ex;
  const z = st.zone;
  const tier = Math.min(z,5+Math.floor(z/10));
  const types = roamingTypes(st);
  const finish = (): void => { if (!lm.done) bumpQuest('landmark'); lm.done = true; persistExpedition(); st.miniDirty = true; };
  const leave: ModalBtn = { label: 'LEAVE', fn: () => { lm.armed = false; } };
  const lootLines = (n: number, rare: number): string => {
    const out: string[] = [];
    for (let i = 0; i < n; i++) { const d = rollLoot(z, rare); addLoot(d.id); out.push(`${d.icon} ${d.name}`); }
    return out.join('<br>');
  };
  const ambush = (n: number, elite: boolean, text: string, onWin?: () => void): void => {
    showToast(text);
    let first: Monster | null = null;
    for (let i = 0; i < n; i++) {
      const m = newMonster(st, types[Math.floor(Math.random() * types.length)], lm.x + (i - (n - 1) / 2) * 18, lm.y + 14, elite && i === 0);
      m.siteScene = lm.kind === 'hut' ? 10 : lm.kind === 'tree' ? 18 : 17;
      st.monsters.push(m);
      if (!first) first = m;
    }
    if (first) { first.onWin = onWin; engage(first); }
  };
  const name = `${LANDMARK_ICON[lm.kind]} ${LANDMARK_NAME[lm.kind]}`;
  switch (lm.kind) {
    case 'ruins': {
      const guards = st.monsters.filter(m => m.guardOf === lm.id && !m.dead).length;
      if (guards > 0) {
        showModal(name, `A <b>relic chest</b> sits among the broken pillars, sealed by old magic.<br><b style="color:var(--berry-d);">${guards} guardian${guards > 1 ? 's' : ''}</b> still keep watch. Defeat them all to break the seal.`, [{ label: 'OK', fn: () => { lm.armed = false; } }]);
        return;
      }
      const coins = 90 * tier + Math.floor(Math.random() * 40 * tier);
      save.coins += coins;
      addLoot('star_frag', 1);
      const items = lootLines(3, 0.35);
      finish();
      SFX.victory();
      showModal(`${name}: RELIC CHEST`, `The seal shatters!<br><b style="color:var(--gold-d);">+${coins}\u00a0G</b><br>✨ Star Fragment<br>${items}`, [{ label: 'AMAZING!', cls: 'btn-gold' }]);
      return;
    }
    case 'hut':
      showModal(name, 'A creaky hut, half-buried in snow. The door hangs open... something rustles inside.', [
        { label: 'SEARCH THE HUT', cls: 'btn-gold', fn: () => {
          finish();
          const r = Math.random();
          if (r < 0.35) ambush(2, false, 'An ambush inside the hut!');
          else if (r < 0.6) {
            const coins = 70 * tier;
            save.coins += coins; save.gems += 1; persistExpedition();
            showModal(name, `Under a loose floorboard: a hidden stash!<br><b style="color:var(--gold-d);">+${coins}\u00a0G</b> • 💎 +1 gem`, [{ label: 'SCORE!', cls: 'btn-gold' }]);
          } else {
            const h = healPct(0.3);
            const items = lootLines(2, 0.12);
            persistExpedition();
            showModal(name, `Old supplies and a still-warm stove.<br><b style="color:var(--sage-d);">+${h} HP</b><br>${items}`, [{ label: 'NICE!', cls: 'btn-sage' }]);
          }
        } }, leave
      ]);
      return;
    case 'tree':
      showModal(name, 'An ancient tree towers over the clearing. Glowing fruit hangs high in its branches.', [
        { label: 'REST IN THE SHADE (+50% HP)', cls: 'btn-sage', fn: () => { showToast(`+${healPct(0.5)} HP`); finish(); } },
        { label: 'SHAKE THE BRANCHES (loot... or?)', cls: 'btn-gold', fn: () => {
          finish();
          if (Math.random() < 0.6) {
            const items = lootLines(2, 0.25);
            persistExpedition();
            showModal(name, `Fruit and trinkets rain down!<br>${items}`, [{ label: 'YAY!', cls: 'btn-gold' }]);
          } else ambush(1, true, 'Something big drops out of the tree!');
        } }, leave
      ]);
      return;
    case 'spring':
      showModal(name, 'Crystal-clear water bubbles up between the stones. It glows faintly.', [
        { label: 'DRINK (full HP)', cls: 'btn-sage', fn: () => { showToast(`+${healPct(1)} HP`); finish(); } },
        { label: 'FISH (1 cast)', cls: 'btn-gold', fn: () => {
          finish();
          const big = Math.random() < 0.3;
          const items = lootLines(big ? 2 : 1, big ? 0.5 : 0.15);
          persistExpedition();
          showModal(name, big ? `A huge catch!<br>${items}` : `A little something.<br>${items}`, [{ label: 'OK', cls: 'btn-gold' }]);
        } }, leave
      ]);
      return;
    case 'pit':
      showModal(name, 'A rope ladder disappears into the dark. Growls echo from below. <b>A strong monster lives down there</b> — but so does its hoard.', [
        { label: 'DESCEND (hard fight, big reward)', cls: 'btn-berry', fn: () => {
          finish();
          ambush(1, true, 'You climb down into the dark...', () => {
            const coins = 120 * tier;
            save.coins += coins;
            addLoot('star_frag', 2);
            const items = lootLines(2, 0.45);
            persistExpedition();
            showModal(`${name}: THE HOARD`, `<b style="color:var(--gold-d);">+${coins}\u00a0G</b><br>✨ Star Fragment x2<br>${items}`, [{ label: 'WORTH IT!', cls: 'btn-gold' }]);
          });
        } }, leave
      ]);
      return;
  }
}

function warpModal(w: Warp): void {
  if (!ex) return;
  persistExpedition(w.idx);
  const healKey = 200 + w.idx;
  const healed = save.expedition?.used.includes(healKey);
  let note = 'Checkpoint saved. You can return here from the Village Gate.';
  if (!healed) {
    const h = healPct(0.4);
    save.expedition?.used.push(healKey);
    persistSave();
    note += `<br><b style="color:var(--sage-d);">The warp stone restores ${h} HP.</b>`;
  }
  showModal('🌀 WARP STONE', note, [
    { label: '🏠 RETURN TO VILLAGE (sell loot!)', cls: 'btn-sage', fn: exploreGoHome },
    { label: 'KEEP EXPLORING' }
  ]);
}

function gateModal(): void {
  showModal('🏠 VILLAGE GATE', 'Head back to the village? Your loot is safe. You can resume this map later.', [
    { label: 'GO HOME', cls: 'btn-sage', fn: exploreGoHome },
    { label: 'STAY' }
  ]);
}

// ───────────────────────── input ─────────────────────────
function camPos(st: ExploreState): { cx: number; cy: number } {
  const focus=st.pass ? Math.max(0,Math.min(1,(19*T-st.hy)/(4*T))) : 0;
  const center=st.bossRoom.cx*T+8;
  const x=st.hx+Math.max(-72,Math.min(72,center-st.hx))*focus;
  return { cx: Math.max(0, Math.min(WW - VW, x - VW / 2)), cy: Math.max(0, Math.min(WH - VH, st.hy - VH / 2 - 10-72*focus)) };
}

let pointerDown = false;
let lastTargetTile = -1;
let fitW = 0;
let fitH = 0;

function fitBox(): void {
  const vp = document.getElementById('exViewport');
  const box = document.getElementById('exStageBox');
  if (!vp || !box) return;
  const vw = vp.clientWidth;
  const vh = vp.clientHeight;
  if (vw <= 0 || vh <= 0 || (vw === fitW && vh === fitH)) return;
  fitW = vw;
  fitH = vh;
  VH = Math.max(320, Math.min(560, Math.ceil(VW * vh / vw)));
  const canvas = document.getElementById('exploreCanvas') as HTMLCanvasElement | null;
  if (canvas && canvas.height !== VH * 2) canvas.height = VH * 2;
  const scale = Math.min(vw / VW, vh / VH);
  box.style.width = `${Math.floor(VW * scale)}px`;
  box.style.height = `${Math.floor(VH * scale)}px`;
}

function pointerToWalk(e: PointerEvent, canvas: HTMLCanvasElement): void {
  if (!ex || ex.paused || ex.attack || jumping(ex)) return;
  const r = canvas.getBoundingClientRect();
  const { cx, cy } = camPos(ex);
  const wx = cx + ((e.clientX - r.left) / Math.max(1, r.width)) * VW;
  const wy = cy + ((e.clientY - r.top) / Math.max(1, r.height)) * VH;
  ex.visit = undefined; ex.poolVisit = undefined;
  if (e.type === 'pointerdown') {
    const site = ex.events.find(ev => ev.id >= 106 && !ev.done && Math.abs(wx-ev.x)<=16 && wy>=ev.y-(ev.id>=108 ? 44 : 33) && wy<=ev.y+22 && ex!.explored[tileIdx(ev.x>>4,ev.y>>4)]);
    if (site) {
      pointerDown = false;
      ex.path = [];
      if (Math.hypot(site.x-ex.hx,site.y-ex.hy) < 22) {
        site.armed = false;
        runEvent(site);
      } else {
        ex.path = findPath(ex,ex.hx,ex.hy,site.x,site.y);
        if (ex.path.length) ex.visit = site.id;
      }
      return;
    }
    const pool = ex.pools.find(p => p.left && Math.abs(wx - p.x) < 30 && wy < p.y + 4 && wy > p.y - 48 && ex!.explored[tileIdx(p.tx, p.ty)]);
    if (pool) {
      pointerDown = false;
      if (Math.hypot(pool.x - ex.hx, pool.y + 6 - ex.hy) < 40) { visitPool(pool); return; }
      ex.path = findPath(ex, ex.hx, ex.hy, pool.x, pool.y + 8);
      if (ex.path.length) ex.poolVisit = pool;
      return;
    }
    const met = heroes.find(w => isAvatar(w) && !w.busy && Math.abs(w.sx - wx) < 14 && wy < w.sy + 12 && wy > w.sy - 26 && Math.hypot(w.sx - ex!.hx, w.sy - ex!.hy) < 60);
    if (met && isAvatar(met) && !resting()) { pointerDown = false; fightAvatar(ex, met); return; }
    const gate = ex.door;
    if (gate && !gate.open && Math.abs(wx - gate.x) < 40 && wy > gate.foot - 88 && wy < gate.y + 6 && ex.explored[gate.front]) {
      pointerDown = false;
      gate.armed = true;
      ex.path = findPath(ex, ex.hx, ex.hy, gate.x, gate.y);
      ex.walking = ex.path.length > 0;
      return;
    }
    const row = ex.monsters.find(m => m.brawl && Math.abs(m.x - wx) < 26 && wy < m.y + 12 && wy > m.y - 46 && inStrikeRange(ex!, m));
    if (row) { pointerDown = false; startMapAttack(row); return; }
    const chest = ex.chests.find(ch => ch.opened && Math.hypot(ch.x - wx, ch.y - 4 - wy) < 14 && Math.hypot(ch.x - ex!.hx, ch.y - ex!.hy) <= 40);
    if (chest) {
      chest.raised = !chest.raised;
      ex.path = [];
      pointerDown = false;
      SFX.click();
      return;
    }
  }
  const ti = tileIdx(Math.max(0, Math.min(MW - 1, Math.floor(wx / T))), Math.max(0, Math.min(MH - 1, Math.floor(wy / T))));
  const mode = walkMode();
  if (mode === 'stick') return;
  if (mode === 'both') { // a thumb that misses the joystick a little must not send the hero away
    if (joy.x || joy.y) return;
    const b = e.type === 'pointerdown' && document.getElementById('exJoy')?.getBoundingClientRect();
    if (b && b.width && Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < b.width / 2 + 34) { pointerDown = false; return; }
  }
  if (ti === lastTargetTile) return;
  lastTargetTile = ti;
  ex.path = findPath(ex, ex.hx, ex.hy, wx, wy);
  if (ex.pass && !ex.path.length && wy < bank*T && e.type==='pointerdown') showToast(ex.door && !ex.door.open ? 'The way north is locked. Walk up to the gate!' : 'Explore the northern pass a few steps at a time.');
  ex.walking = ex.path.length > 0;
}

// Travel helpers use the active expedition and never edit account, PvP or progression flags.
function bindDevTravel(): void {
  const button = document.createElement('button');
  button.className = 'px-btn btn-gold';
  button.id = 'wildsDev';
  button.textContent = 'DEV';
  button.style.cssText = 'position:absolute;left:6px;top:6px;z-index:3;padding:5px;font-size:14px';
  let revision = 0;
  const refresh = async () => {
    const id = ++revision;
    button.remove();
    if (await verifyWildsTester() && revision === id) document.getElementById('exViewport')?.append(button);
  };
  onAccountChange(() => { void refresh(); });
  window.addEventListener('online', () => { void refresh(); });
  void refresh();
  button.onclick = async () => {
    const st = ex;
    const active = () => st === ex && !encounter.active && document.getElementById('exploreScreen')?.classList.contains('active');
    if (!st || !active() || st.paused || button.disabled) return;
    const id = revision;
    button.disabled = true;
    const allowed = await verifyWildsTester();
    button.disabled = false;
    if (id !== revision || !active() || st.paused) return;
    if (!allowed) { showToast('Owner verification failed. Check your connection.'); return; }
    const f = st.floor, targets = [
      ...(f?.stars?.gates ?? []).filter(g => st.dist[g.tile] >= 0).map(g => ({ label: g.pair === 2 ? 'GOLDEN STAR RING' : 'STAR RING', point: { x: g.x, y: g.y + 18 } as { x: number; y: number } })),
      ...(f?.yard?.arms ?? []).filter(a => a.rest === undefined).map(a => ({ label: 'CHEST WITH AN ARM', point: { x: a.x + 44, y: a.y } as { x: number; y: number } })),
      ...(f?.yard?.belts ?? []).slice(0, 2).map(b => ({ label: 'BELT', point: { x: b.x * T + 8, y: b.y * T + 8 } as { x: number; y: number } })),
      ...(f?.mirror?.islands ?? []).map(p => ({ label: 'ICE ISLAND', point: { x: p.x, y: p.y + 6 } as { x: number; y: number } })),
      ...st.landmarks.filter(l => !l.done).map(l => ({label: LANDMARK_NAME[l.kind], point:l})),
      ...st.events.filter(e => !e.done).map(e => ({label:siteName(st.zone,e.kind), point:e})),
      ...(st.door && !st.door.open ? [{ label: `GATE: ${st.door.def.name.toUpperCase()}`, point: { x: st.door.x, y: st.door.y + 34 } as { x: number; y: number } }] : []),
      ...(st.door && !st.door.open ? st.door.parts.filter(p => !p.done).map(p => ({ label: `GATE • ${p.kind.toUpperCase()} ${p.i + 1}`, point: { x: p.x, y: p.y + 28 } as { x: number; y: number } })) : []),
      ...st.monsters.filter(m=>m.warden&&!m.dead).map(m=>({label:'THE JAILER',point:{ x: m.x, y: m.y + 60 } as { x: number; y: number }})),
      ...st.monsters.filter(m=>m.boss&&!m.dead).map(m=>({label:'ZONE BOSS',point:m}))
    ];
    showModal('DEV • WILDS', 'Live hero • progress saves normally.<br>Zone '+st.zone+' / '+st.difficulty+' • Seed '+st.seed+
      '<br><select id="devTarget" style="width:100%;font:inherit;padding:8px;margin-top:8px">'+
      targets.map((o,i)=>'<option value="'+i+'">'+o.label+'</option>').join('')+'</select>', [{label:'CLOSE'}]);
    const menu = document.getElementById('exploreModalBtns')!;
    const select = document.getElementById('devTarget') as HTMLSelectElement;
    const action = (title:string, run:()=>void) => {
      const el=document.createElement('button');
      el.className='px-btn btn-sage';el.textContent=title;el.style.width='100%';
      el.onclick=async()=>{
        el.disabled=true;
        const ok=await verifyWildsTester();
        if(!el.isConnected||!active()||!st.paused||!document.getElementById('exploreModal')?.classList.contains('open'))return;
        closeModal();
        if(!ok||revision!==id){showToast('Owner verification required');return;}
        run();
      };
      menu.prepend(el);
    };
    action('INVINCIBLE & MORE',()=>{void openDev();});
    action('REVEAL MAP',()=>{st.explored.fill(1);st.miniDirty=true;st.fogDirty='all';});
    if(st.door && !st.door.open) action('OPEN THE BOSS GATE',()=>{openDoor(st,doorHands(st));});
    if(targets.length) action('TRAVEL',()=>{
      const target=targets[select.selectedIndex]?.point;
      if(!target)return;
      st.visit=undefined;st.path=[];st.keys.clear();st.walking=false;st.hx=target.x;st.hy=target.y;
      if('armed' in target)target.armed=true;
      st.grace=2;reveal(st);
      if('boss' in target && target.boss){const m=target as Monster;m.armed=false;bossModal(m);}
    });
  };
}

export function initExploreInputs(): void {
  bindDevTravel();
  const canvas = document.getElementById('exploreCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  window.addEventListener('resize', () => { fitW = 0; fitBox(); });
  applyControl('attack');
  applyControl('joy');
  initJoystick();
  const attackButton = document.getElementById('exAttack');
  // pointerdown, not click: a second finger never produces a click while the first holds the joystick
  attackButton?.addEventListener('pointerdown', e => { e.preventDefault(); pressAction(); });
  attackButton?.addEventListener('click', e => { if (e.detail === 0) startMapAttack(); });
  canvas.addEventListener('pointerdown', e => { pointerDown = true; lastTargetTile = -1; pointerToWalk(e, canvas); });
  canvas.addEventListener('pointermove', e => { if (pointerDown) pointerToWalk(e, canvas); });
  window.addEventListener('pointerup', () => { pointerDown = false; });
  window.addEventListener('keydown', e => {
    if (!document.getElementById('exploreScreen')?.classList.contains('active') || !ex) return;
    const k = e.key.toLowerCase();
    if (k === ' ' && !e.repeat) { e.preventDefault(); pressAction(); return; }
    if (k === 'e' && !e.repeat && !ex.paused) {
      const site = ex.events.find(ev=>ev.id>=106 && !ev.done && Math.hypot(ev.x-ex!.hx,ev.y-ex!.hy)<22);
      const pool = ex.pools.find(p => p.left && Math.hypot(p.x - ex!.hx, p.y + 6 - ex!.hy) < 40);
      if (site) { ex.visit=undefined; ex.path=[]; site.armed=false; runEvent(site); } else if (pool) visitPool(pool);
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { ex.keys.add(k); ex.path = []; ex.visit=undefined; }
  });
  window.addEventListener('keyup', e => { ex?.keys.delete(e.key.toLowerCase()); });
}

export function renderExploreScreen(): void {
  resetJoystick();
  fitW = 0;
  fitBox();
  if (!ex) startExploration(false);
}

// ───────────────────────── tick / render ─────────────────────────
function moveEntity(st: ExploreState, o: { x: number; y: number }, dx: number, dy: number): boolean {
  let moved = false;
  if (dx !== 0 && canStand(st, o.x + dx, o.y)) { o.x += dx; moved = true; }
  if (dy !== 0 && canStand(st, o.x, o.y + dy)) { o.y += dy; moved = true; }
  return moved;
}

const pushHero = (st: ExploreState, dx: number, dy: number): boolean =>
  moveEntity(st, { get x() { return st.hx; }, set x(v) { st.hx = v; }, get y() { return st.hy; }, set y(v) { st.hy = v; } }, dx, dy);
let hands: { st: ExploreState; h: Hands } | undefined;
/** What the floor of zones 8-10 may do to the trip. */
function handsOf(st: ExploreState): Hands {
  if (hands?.st === st) return hands.h;
  const h: Hands = {
    push: (dx, dy) => pushHero(st, dx, dy),
    hurt: part => {
      const before = curHp();
      save.currentHp = Math.max(1, before - Math.round(maxHp() * part));
      updateHud(); persistSave();
      return before - save.currentHp;
    },
    say: showToast,
    look: () => reveal(st),
    changed: () => {
      st.miniDirty = true;
      const end = st.path[st.path.length - 1];
      if (end) st.path = findPath(st, st.hx, st.hy, end.x, end.y);
    },
    trial: wave => starTrial(st, wave)
  };
  hands = { st, h };
  return h;
}
/** Zone 8: three waves on the island in the void. Every star that lights up opens a bridge to a chest. */
function starTrial(st: ExploreState, wave: number): void {
  const types = roamingTypes(st), elite = wave === 3, stage = makeEncounterStage(st.zone, elite, types[(wave - 1) % types.length]);
  st.path = []; st.walking = false;
  const fight = (): void => {
    if (st !== ex || encounter.active || islandWon(st) !== wave - 1) return;
    st.paused = true; st.path = []; st.keys.clear(); st.walking = false; st.attack = undefined;
    startEncounterBattle(stage, elite, (won, home) => {
      if (st !== ex) return;
      st.grace = 2.2; st.paused = false;
      if (won) {
        const lit = winWave(st);
        save.expedition?.used.push(WAVE_DONE + lit - 1);
        bumpQuest('star_trial');
        st.miniDirty = true;
        persistExpedition();
      }
      if (home) { exploreGoHome(); return; }
      showScreen('exploreScreen'); startZoneAudio(st.zone);
      if (won) { SFX.win(); showToast(wave === 3 ? 'All three stars burn. The last bridge is open!' : 'A star lights up and throws a bridge to a chest!'); }
    }, st.difficulty);
  };
  showModal('TRIAL OF THREE STARS', `Three stars sleep in this floor. Win a fight and one of them wakes: it throws a <b>bridge of light</b> to a chest in the void.<br><b>Wave ${wave} of 3: ${elite ? 'ELITE ' : ''}${stage.boss}</b><br>Chest ${wave}: ${['Enhance Stones', 'a rare material', 'a Star Fragment and a gem'][wave - 1]}<br>HP carries over. Lit stars stay lit.`, [
    { label: `FIGHT WAVE ${wave}`, cls: 'btn-berry', fn: fight },
    { label: 'NOT YET' }
  ]);
}

let gateHands: { st: ExploreState; h: DoorHands } | undefined;
/** What the locked gate may do to the trip. */
function doorHands(st: ExploreState): DoorHands {
  if (gateHands?.st === st) return gateHands.h;
  const own = handsOf(st);
  const ui: DoorUi = {
    mode: st.difficulty, modal: showModal, purse, coins: () => save.coins,
    pay: n => { save.coins -= n; SFX.craft(); updateHud(); persistSave(); },
    hurt: own.hurt, heal: part => { const hp = healPct(part); updateHud(); return hp; },
    fight: (stage, done) => {
      if (st !== ex || encounter.active) return;
      st.paused = true; st.path = []; st.keys.clear(); st.walking = false; st.attack = undefined;
      startEncounterBattle(stage, false, (won, home) => {
        if (st !== ex) return;
        st.grace = 2.2; st.paused = false;
        if (home) { done(won); exploreGoHome(); return; }
        showScreen('exploreScreen'); startZoneAudio(st.zone);
        done(won);
        persistExpedition();
      }, st.difficulty);
    }
  };
  const h: DoorHands = {
    say: own.say, look: own.look, changed: own.changed,
    gate: () => { st.miniDirty = true; gateWindow(st, h, ui, own.say); },
    witness: i => witnessWindow(st, i, h, ui),
    mark: id => { const e = save.expedition; if (e && e.seed === st.seed && !e.used.includes(id)) { e.used.push(id); persistSave(); } },
    opened: () => {
      const p = doorPay(st.zone);
      save.coins += p.coins; addLoot('enh_stone', p.stones);
      bumpQuest('boss_door');
      SFX.fuse(4, true);
      showToast(`${st.door!.def.open} +${p.coins}\u00a0G, +${p.stones} Enhance Stone`);
      st.miniDirty = true;
      updateHud(); persistSave();
    }
  };
  gateHands = { st, h };
  return h;
}

/** What the ATTACK button turns into when nothing is there to hit but something is there to use. */
/** DEV bot (ui/devBot.ts): what a player could see and walk to. */
export function botWilds() {
  const st = ex;
  if (!st || st.paused || encounter.active) return null;
  const seen = (p: { x: number; y: number }): boolean => !!st.explored[tileIdx(p.x >> 4, p.y >> 4)];
  const spots: BotSpot[] = [];
  const add = (kind: BotSpot['kind'], key: string, p: { x: number; y: number }): void => { spots.push({ kind, key: `${st.seed}:${key}`, x: p.x, y: p.y, d: Math.hypot(p.x - st.hx, p.y - st.hy) }); };
  for (const m of st.monsters) if (!m.dead && seen(m)) add(m.boss ? 'boss' : 'monster', `m${m.id}`, m);
  for (const c of st.chests) if (!c.opened && seen(c)) add('chest', `c${c.id}`, c);
  for (const e of st.events) if (!e.done && seen(e)) add('event', `e${e.id}`, e);
  for (const l of st.landmarks) if (!l.done && seen(l)) add('landmark', `l${l.id}`, l);
  for (const [i, p] of st.pools.entries()) if (p.left && seen(p)) add('pool', `p${i}`, { x: p.x, y: p.y + 8 });
  for (const [i, w] of st.warps.entries()) if (seen(w)) add('warp', `w${i}`, w);
  for (const d of doorDots(st, seen)) add('part', `d${d.x},${d.y}`, { x: d.x, y: d.y + 8 });
  add('gate', 'gate', st.gate);
  for (let n = 0; n < 40 && spots.filter(q => q.kind === 'explore').length < 3; n++) { // somewhere nobody has looked yet
    const i = st.reachable[Math.floor(Math.random() * st.reachable.length)];
    if (i !== undefined && !st.explored[i]) add('explore', `x${i}`, { x: (i % MW) * T + 8, y: ((i / MW) | 0) * T + 8 });
  }
  const north = st.reachable.reduce((best, i) => !st.explored[i] && (best < 0 || i < best) ? i : best, -1);
  if (north >= 0) add('explore', `n${north}`, { x: (north % MW) * T + 8, y: ((north / MW) | 0) * T + 8 });
  const hunt = !!st.door && st.door.seen && !st.door.open;
  if (hunt) { // the nearest ground nobody has looked at
    let best = -1, bd = 1e9;
    for (const i of st.reachable) { const d = st.explored[i] ? bd : Math.hypot((i % MW) * T - st.hx, ((i / MW) | 0) * T - st.hy); if (d < bd) { bd = d; best = i; } }
    if (best >= 0) add('explore', `h${best}`, { x: (best % MW) * T + 8, y: ((best / MW) | 0) * T + 8 });
  }
  const boss = st.monsters.find(m => m.boss);
  return { hunt, ground: st.explored.reduce((n: number, v) => n + (v ? 1 : 0), 0), door: botDoor(st, seen), open: !st.door || st.door.open, x: st.hx, y: st.hy, zone: st.zone, walking: st.path.length > 0, hp: curHp() / maxHp(), spots, canAttack: !!attackTarget(st), bossLevel: boss ? enemyLevel(st, boss) : 99 };
}
/**
 * The next place that helps open the locked gate, from what a player standing there could know: it goes to the gate first,
 * then for the parts it has seen (a buried gem only once the rings run out from its feet).
 */
function botDoor(st: ExploreState, seen: (p: { x: number; y: number }) => boolean): BotSpot | undefined {
  const d = st.door;
  if (!d || d.open) return undefined;
  const at = (key: string, p: { x: number; y: number }, dy = 0): BotSpot => ({ kind: 'part', key: `${st.seed}:door-${key}`, x: p.x, y: p.y + dy, d: Math.hypot(p.x - st.hx, p.y - st.hy) });
  const gate = at('gate', { x: d.x, y: d.foot - 8 });
  if (!d.seen) return seen({ x: d.x, y: d.y }) ? gate : undefined;
  if (d.carry?.kind === 'soup') return at('yeti', d.aide!, 4);
  if (d.carry?.kind === 'iron') return gate; // the lava on the way keeps it hot, or not
  const open = d.parts.filter(p => !p.done), near = [...open].sort((a, b) => Math.hypot(a.x - st.hx, a.y - st.hy) - Math.hypot(b.x - st.hx, b.y - st.hy));
  const part = (p: { i: number; x: number; y: number } | undefined, dy = 8): BotSpot | undefined => p && at(`p${p.i}`, p, dy);
  if (d.zone === 2 || d.zone === 7) return gate;
  if (d.zone === 4) return save.coins < toll(st.difficulty) ? part(d.parts.find(p => p.kind === 'pot')) : gate;
  if (d.zone === 5) { const j = st.monsters.find(m => m.warden && !m.dead); return j ? at('jailer', j) : undefined; }
  if (d.zone === 3) return part(near.find(p => Math.hypot(p.x - st.hx, p.y - st.hy) < 22 * T), 0); // no echo: keep exploring
  if (d.zone === 8) return part(d.parts.find(p => p.sign === d.sign && seen(p)), 5);
  if (d.zone === 9) { if (open.length) return part(near[0]); d.set = d.time; return gate; } // both clocks read: it has worked the time out
  if (d.zone === 10 && !(st.floor?.mirror && skyAt(st.floor.mirror.clock).lit)) return undefined; // the lanterns are dark
  return part(near.find(seen));
}
export function botWalk(x: number, y: number): boolean {
  if (!ex) return false;
  // a lever or a torch is solid: if the nearest free tile has no way in, try the other sides of it
  for (const [dx, dy] of [[0, 0], [0, T], [-T, 0], [T, 0], [0, -T]]) if ((ex.path = findPath(ex, ex.hx, ex.hy, x + dx, y + dy)).length) break;
  ex.visit = undefined;
  return ex.path.length > 0;
}
export function botAttack(): void { startMapAttack(); }

function nearUse(st: ExploreState): { sign: string; label: string; hint: string; run: () => void } | undefined {
  if (st.paused || st.attack || encounter.active || attackTarget(st) || pkTarget(st)) return undefined;
  const near = (p: { x: number; y: number }, r: number): boolean => Math.hypot(p.x - st.hx, p.y - st.hy) < r;
  const stop = (fn: () => void) => () => { st.path = []; st.visit = undefined; st.walking = false; fn(); };
  const ev = st.events.find(e => !e.done && near(e, 30));
  if (ev) return { sign: ev.id >= 106 ? '!' : '?', label: 'LOOK', hint: ev.id >= 106 ? siteName(st.zone, ev.kind) : 'Something is here', run: stop(() => { ev.armed = false; runEvent(ev); }) };
  const lm = st.landmarks.find(l => !l.done && near(l, 30));
  if (lm) return { sign: '!', label: 'SEARCH', hint: LANDMARK_NAME[lm.kind], run: stop(() => { lm.armed = false; runLandmark(lm); }) };
  const pool = st.pools.find(p => p.left && near({ x: p.x, y: p.y + 6 }, 40));
  if (pool) return { sign: '?', label: 'FISH', hint: 'Magic pool', run: stop(() => visitPool(pool)) };
  const w = st.warps.find(q => near(q, 30));
  if (w) return { sign: '!', label: 'WARP', hint: 'Warp stone', run: stop(() => { w.armed = false; warpModal(w); }) };
  return undefined;
}

function updateHud(): void {
  const hp = curHp();
  const mx = maxHp();
  const set = (id: string, v: string): void => { const el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; };
  const target = ex && !ex.paused && !ex.attack && !encounter.active ? attackTarget(ex) : undefined;
  const button = document.getElementById('exAttack') as HTMLButtonElement | null;
  if (button) {
    // the button shows the weapon in your hand
    const pic = button.querySelector('canvas'), arm = save.equipped.weapon;
    if (pic && arm && pic.dataset.arm !== arm) { pic.dataset.arm = arm; pic.removeAttribute('data-icon'); drawItemIcon16(pic, arm); }
    button.disabled = !ex || ex.paused || encounter.active || !!ex.attack || ex.attackCooldown > 0;
    button.classList.toggle('in-range', !!target);
    button.classList.toggle('quick-ready', !!target && !!ex && quickEligible(ex,target));
  }
  const use = ex ? nearUse(ex) : undefined;
  if (button) {
    button.classList.toggle('use', !!use);
    if (use) button.disabled = false;
    if (button.dataset.sign !== (use?.sign ?? '')) button.dataset.sign = use?.sign ?? '';
    const lbl = button.querySelector('.swap-lbl'), t = use?.label ?? 'ATTACK';
    if (lbl && lbl.textContent !== t) { lbl.textContent = t; button.setAttribute('aria-label', t); }
  }
  set('exAttackHint', ex?.attack ? (ex.attack.target ? 'STRIKING...' : 'MISS') : target && ex ? `LV.${save.level} vs LV.${enemyLevel(ex,target)} • ${quickEligible(ex,target) ? 'QUICK KILL' : target.brawl ? 'LEND A HAND' : 'FIRST STRIKE'}` : `LV.${save.level} • Range ${wildStrikeRange(save.classId)/T} tiles`);
  const foe = ex && !ex.paused ? pkTarget(ex) : undefined;
  if (use) set('exAttackHint', use.hint);
  if (foe && button) { button.classList.add('in-range'); set('exAttackHint', `${pk.on ? 'ATTACK' : 'CHALLENGE'} ${foe.name} LV.${foe.level}`); }
  const pkBtn = document.getElementById('exPk');
  if (pkBtn) {
    const show = onlineOn() ? '' : 'none';
    if (pkBtn.style.display !== show) pkBtn.style.display = show;
    pkBtn.classList.toggle('on', pk.on);
  }
  set('exPkTxt', pk.on ? 'PK ON' : 'PK OFF');
  const away = elsewhere();
  const avatars = heroes.filter(isAvatar).length;
  set('exHeroes', !onlineOn() ? '' : !isLive() ? (avatars ? `${avatars} avatars` : '') : `${heroes.length - avatars + 1} here${avatars ? ` • ${avatars} avatars` : ''}${away > 0 ? ` • ${away} on other maps` : ''}`);
  set('exHp', `${hp}/${mx}`);
  set('exCoins', String(save.coins));
  // the bag button counts what can be USED; hurt with food in the bag, it turns into a red HEAL button
  const usable = Object.values(save.bag || {}).reduce((a, n) => a + (n > 0 ? n : 0), 0), eat = hp / mx < 0.5 && hasFood();
  set('exLoot', usable ? String(usable) : '');
  set('exBagTxt', eat ? 'HEAL' : 'BAG');
  document.getElementById('exBag')?.classList.toggle('hurt', eat);
  set('exZone', (ex && ex.difficulty !== 'normal' ? '[' + ex.difficulty.toUpperCase() + '] ' : '') + (BIOMES[ex?.zone || 1] || BIOMES[1]).name);
  const bar = document.getElementById('exHpFill');
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, (hp / mx) * 100))}%`;
}

/** Fog of war: reveal a disc around the hero. */
function reveal(st: ExploreState): void {
  const hx = Math.floor(st.hx / T);
  const hy = Math.floor(st.hy / T);
  // Reveal the backdrop as the player crosses the threshold, before aggro.
  if(st.foundry && hy<=26 && Math.abs(hx-st.pass!.mouth)<=3 && !st.explored[20*MW+st.pass!.mouth]){
    for(let y=19;y<=26;y++) st.explored.fill(1,y*MW+Math.min(hx,32)-6,y*MW+Math.max(hx,32)+7);
    st.miniDirty=true; st.fogDirty='all';
  }
  if(st.foundry && hy<=21 && Math.abs(hx-st.bossRoom.cx)<=2 && !st.explored[16*MW+22]){
    for(let y=10;y<23;y++) st.explored.fill(1,y*MW+22,y*MW+43);
    st.miniDirty=true; st.fogDirty='all';
  }
  if(st.pass && hy<=14 && Math.abs(hx-st.bossRoom.cx)<=8 && !st.explored[st.bossRoom.cx]){
    for(let y=0;y<=14;y++) st.explored.fill(1,y*MW+23,y*MW+42);
    st.miniDirty=true; st.fogDirty='all';
  }
  const wide = Math.hypot(st.hx - st.gate.x, st.hy - st.gate.y) < T * 3; // a first look at the land from the village gate
  const rx = SIGHT_X, up = wide ? 19 : SIGHT_Y;
  let box: number[] | null = null;
  for (let y = hy - up; y <= hy + SIGHT_Y; y++) {
    for (let x = hx - rx; x <= hx + rx; x++) {
      if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
      if (((x - hx) / (rx + 0.3)) ** 2 + ((y - hy) / ((y < hy ? up : SIGHT_Y) + 0.3)) ** 2 > 1) continue;
      const i = tileIdx(x, y);
      if (st.explored[i]) continue;
      st.explored[i] = 1;
      box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
    }
  }
  if (!box) return;
  st.miniDirty = true;
  const old = st.fogDirty;
  if (old !== 'all') st.fogDirty = old ? [Math.min(old[0], box[0]), Math.min(old[1], box[1]), Math.max(old[2], box[2]), Math.max(old[3], box[3])] : box;
}

function bossModal(m: Monster): void {
  if (!ex) return;
  const bs = stageForDifficulty(zoneBossStage(ex.zone), ex.difficulty);
  void m;
  showModal(`💀 ${ex.difficulty !== 'normal' ? ex.difficulty.toUpperCase() + ' ' : ''}ZONE BOSS: ${bs.boss}`, `The guardian of <b>${(BIOMES[ex.zone] || BIOMES[1]).name}</b> blocks the way.<br>HP ${bs.hp} • ATK ${bs.atk}<br>Defeat the guardian to advance in this mode. HP carries over — heal at a warp stone first if you are hurt!${ex.edge ? `<br><b>Your work in this room: ${describeEdge(ex.edge)}</b>` : ex.events.some(e => e.id === 95 && !e.done) ? '<br>Look around the room first: something here may help you.' : ''}`, [
    ...(inStrikeRange(ex,m) ? [{ label: 'FIRST STRIKE', cls: 'btn-gold', fn: () => startMapAttack(m) }] : []),
    { label: '⚔️ FIGHT THE BOSS', cls: 'btn-berry', fn: () => engageBoss() },
    { label: 'NOT YET' }
  ]);
}

function engageBoss(firstStrike = false): void {
  if (!ex) return;
  const boss = ex.monsters.find(x => x.boss);
  if (!boss) return;
  ex.attack = undefined;
  ex.paused = true;
  ex.walking = false;
  ex.path = [];
  startEncounterBattle(zoneBossStage(ex.zone), true, onEncounterReturn(boss), ex.difficulty, firstStrike, ex.edge);
}

function tick(st: ExploreState, dt: number): void {
  st.grace = Math.max(0, st.grace - dt);
  reveal(st);
  if (st.magma) {
    const hot = inLava(st.magma,st.hx,st.hy);
    const hit = heatTick(st.magma,hot,dt,hot ? curHp() : 0,hot ? maxHp() : 0);
    if (hit) {
      save.currentHp = curHp()-hit;
      updateHud();
      persistSave();
    }
  }
  if (st.floor && tickFloor(st, MW, dt, (x, y) => Math.abs(x - st.hx) < 170 && Math.abs(y - st.hy) < 230, st.monsters, (m, x, y) => { moveEntity(st, m, x, y); }, handsOf(st))) return;
  if (st.paused) return;
  if (tickMapAttack(st,dt)) return;
  // Both tap paths and directional input use the same surface speed.
  const speed=HERO_SPEED*(st.candy?.syrup[tileIdx(st.hx>>4,st.hy>>4)] ? SYRUP_SPEED : surfaceSpeed(st, MW));
  let dx = 0;
  let dy = 0;
  if (!st.attack && (st.keys.size || joy.x || joy.y)) {
    dx = joy.x;
    dy = joy.y;
    st.path = [];
    st.visit = undefined;
    if (st.keys.has('w') || st.keys.has('arrowup')) dy -= 1;
    if (st.keys.has('s') || st.keys.has('arrowdown')) dy += 1;
    if (st.keys.has('a') || st.keys.has('arrowleft')) dx -= 1;
    if (st.keys.has('d') || st.keys.has('arrowright')) dx += 1;
    const l = Math.max(1, Math.hypot(dx, dy));
    st.walking = dx !== 0 || dy !== 0;
    if (!iceMove(st, MW, (dx / l) * speed, (dy / l) * speed, dt, false, handsOf(st))) pushHero(st, (dx / l) * speed * dt, (dy / l) * speed * dt);
    if (st.walking) st.aimDirection = wildStrikeDirection(dx, dy);
    if (dx !== 0) st.face = dx < 0 ? -1 : 1;
  } else if (st.path.length) {
    const p = st.path[0];
    const d = Math.hypot(p.x - st.hx, p.y - st.hy);
    if (d > 0.01) st.aimDirection = wildStrikeDirection(p.x-st.hx, p.y-st.hy);
    const step = speed * dt;
    if (d <= step) { st.hx = p.x; st.hy = p.y; st.path.shift(); }
    else { st.hx += ((p.x - st.hx) / d) * step; st.hy += ((p.y - st.hy) / d) * step; if (Math.abs(p.x - st.hx) > 0.5) st.face = p.x < st.hx ? -1 : 1; }
    st.walking = true;
    if (st.floor?.mirror) { st.floor.mirror.vx = d > step ? (p.x - st.hx) / d * speed : 0; st.floor.mirror.vy = d > step ? (p.y - st.hy) / d * speed : 0; }
  } else { st.walking = false; iceMove(st, MW, 0, 0, dt, false, handsOf(st)); }

  if(st.candy && curHp()<maxHp()) {
    const treat=st.candy.treats.find(p=>!p.eaten && Math.hypot(p.x-st.hx,p.y-st.hy)<12);
    if(treat && save.expedition) {
      treat.eaten=true;
      save.expedition.used.push(treat.id);
      const gain=healPct(BONBON_HP);
      updateHud();
      showToast('Heart Candy  +'+gain+' HP');
    }
  }

  // monsters
  const stalk = (m: Monster, x: number, y: number): void => { if (!st.floor?.mirror || !icy(st, MW, m.x + x * 6, m.y + y * 6)) moveEntity(st, m, x, y); }; // they stop at the edge of the ice
  for (const m of st.monsters) {
    if (m.dead) continue;
    const dh = Math.hypot(st.hx - m.x, st.hy - m.y);
    if (m.boss) {
      if (dh > 80) m.armed = true;
      if (m.armed && !st.paused && st.grace <= 0 && dh < 52 && (!st.court || clearSight(st,m))) { m.armed = false; bossModal(m); return; }
      continue;
    }
    if (m.brawl) { // it has its hands full; walking into the cloud means lending a hand
      m.chasing = false;
      if (st.grace <= 0 && !st.paused && dh < 13) { engage(m); return; }
      continue;
    }
    const own = realmFoe(m.type), foe = own ?? wildFoe(m.type);
    const aggro = m.elite ? 96 : foe?.reach ?? 66;
    m.chasing = st.grace <= 0 && dh < aggro;
    m.runT = m.chasing ? (m.runT ?? 0) + dt : 0;
    if (m.chasing) {
      const sp = (m.elite ? 44 : foe?.pace ?? 36) * gaitSpeed(own?.gait, m.runT) * dt;
      if (dh > 0) stalk(m, ((st.hx - m.x) / dh) * sp, ((st.hy - m.y) / dh) * sp);
      m.face = st.hx < m.x ? -1 : 1;
    } else {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 1.5 + Math.random() * 2.5;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 38;
        m.tx = m.hx + Math.cos(a) * r;
        m.ty = m.hy + Math.sin(a) * r;
      }
      const d = Math.hypot(m.tx - m.x, m.ty - m.y);
      if (d > 2) { const sp = 14 * dt; stalk(m, ((m.tx - m.x) / d) * sp, ((m.ty - m.y) / d) * sp); m.face = m.tx < m.x ? -1 : 1; }
    }
    if (st.grace <= 0 && !st.paused && dh < (m.elite ? 14 : 11)) { engage(m); return; }
  }
  st.monsters = st.monsters.filter(m => !m.dead);

  // continuous spawning
  st.spawnT -= dt;
  const alive = st.monsters.filter(m => !m.elite && !m.boss).length;
  if (st.spawnT <= 0) {
    st.spawnT = 9 + Math.random() * 6;
    const at = alive < (st.lean ? LEAN.alive : 24) ? lair(st, 160) : undefined;
    if (at) {
      const types = roamingTypes(st);
      st.monsters.push(newMonster(st, types[Math.floor(Math.random() * types.length)], at.x, at.y, false));
    }
  }

  // points of interest
  if (!st.paused) {
    if (st.door && tickDoor(st, MW, dt, doorHands(st))) return;
    for (const ch of st.chests) if (!ch.opened && Math.hypot(ch.x - st.hx, ch.y - st.hy) < 13) { openChest(ch); return; }
    for (const p of st.pools) {
      const d = p.left ? Math.hypot(p.x - st.hx, p.y + 8 - st.hy) : 999;
      if (d < 60 && !save.seenHints?.includes('deep_pool')) { (save.seenHints ??= []).push('deep_pool'); showToast('A magic pool! Tap it to fish.'); }
      if (st.poolVisit === p && d < 14) { visitPool(p); return; }
    }
    for (const ev of st.events) {
      const d = Math.hypot(ev.x - st.hx, ev.y - st.hy);
      if (d > 30) ev.armed = true;
      if (ev.id === 108 && !ev.done && d < 72 && !save.seenHints?.includes('winter_puzzle')) {
        (save.seenHints ??= []).push('winter_puzzle');
        showToast('Tap the puzzle star • free retries!');
      } else if (ev.id >= 106 && ev.id !== 108 && !ev.done && d < 72 && !save.seenHints?.includes('local_site')) {
        (save.seenHints ??= []).push('local_site');
        showToast(siteName(st.zone,ev.kind) + ' • tap the star to explore');
      }
      if (st.largeSites && ev.id >= 106) {
        if (!ev.done && st.visit === ev.id && d < 14) {
          st.visit=undefined; st.path=[]; st.walking=false; ev.armed=false; runEvent(ev); return;
        }
        continue;
      }
      if (!ev.done && ev.armed && d < 14) { ev.armed = false; runEvent(ev); return; }
    }
    for (const lm of st.landmarks) {
      const d = Math.hypot(lm.x - st.hx, lm.y - st.hy);
      if (!lm.seen && d < 6 * T) {
        lm.seen = true;
        showToast(`${LANDMARK_ICON[lm.kind]} ${LANDMARK_NAME[lm.kind]} discovered!`);
      }
      if (d > 30) lm.armed = true;
      if (!lm.done && lm.armed && d < 14) { lm.armed = false; runLandmark(lm); return; }
    }
    for (const w of st.warps) {
      const d = Math.hypot(w.x - st.hx, w.y - st.hy);
      if (d > 34) w.armed = true;
      if (w.armed && d < 14) { w.armed = false; warpModal(w); return; }
    }
    const gd = Math.hypot(st.gate.x - st.hx, st.gate.y - st.hy);
    if (gd > 36) st.gate.armed = true;
    if (st.gate.armed && gd < 14) { st.gate.armed = false; gateModal(); }
  }
}

const bossCache = new Map<number, HTMLCanvasElement>();
function bossSprite(zone: number): HTMLCanvasElement {
  let c = bossCache.get(zone);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    bossCache.set(zone, c);
  }
  const stage = zoneBossStage(zone);
  if (isChibi(stage)) drawChibi(c, stage.type, 0, false);
  else if (!c.dataset.bossKey) drawBoss24(c, stage, 0, false);
  return c;
}

let warden: HTMLCanvasElement | undefined;
function wardenSprite(): HTMLCanvasElement {
  if (!warden) { warden = document.createElement('canvas'); warden.width = warden.height = 64; }
  drawChibi(warden, 'realm56', 0, false);
  return warden;
}
/** Layered idle, one step out of phase per type; the canvas repaints only when the frame changes. */
function minionSprite(type: MinionType): HTMLCanvasElement {
  let c = minionCache.get(type);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 36;
    minionCache.set(type, c);
  }
  drawMinionIcon(c, type, [0, 0, 1, 2, 2, 3][Math.floor(performance.now() / 210 + type.length) % 6]);
  return c;
}

// ───────── animation helpers (ease, squash & stretch, eased turn-around) ─────────
/** How a monster of Zones 6-10 runs, as a factor on its pace; every pattern averages about 1. */
const DASH = 1.5, CROUCH = 0.45, LEAP = 0.4, TICK = 0.8;
function gaitSpeed(gait: Gait | undefined, runT: number): number {
  if (gait === 'dash') { const p = runT % DASH; return p < CROUCH ? 0 : p < CROUCH + LEAP ? 2.9 : 0.5; } // crouch, leap, land
  if (gait === 'tick') return runT % TICK < 0.36 ? 2.2 : 0; // jumps like a second hand
  if (gait === 'burrow') return runT < 0.4 ? 0 : 1; // climbs out first
  return 1;
}
/** Loose earth round a burrowed monster, low enough to keep its eyes free. */
function drawMound(c: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  const w = Math.round(13 * k);
  for (const [dx, dy, ww, h, col] of [[-w, -3, w * 2, 4, '#3a2630'], [-w + 2, -5, w * 2 - 4, 3, '#5a3a3a'], [-w + 4, -6, 6, 2, '#7a5148'], [w - 9, -5, 5, 2, '#7a5148'], [-w - 2, -1, 3, 2, '#5a3a3a'], [w, -2, 3, 2, '#3a2630']] as const) {
    c.fillStyle = col;
    if (ww > 0) c.fillRect(x + dx, y + dy, ww, h);
  }
}
interface MonAnim { faceS: number; lx: number; ly: number; moving: number; chaseT: number; wasChasing: boolean; out: number }
const monAnim = new WeakMap<object, MonAnim>();
const heroAnim = { faceS: 1, moving: 0, lastStep: 0 };
const dust: { x: number; y: number; vx: number; vy: number; t: number }[] = [];

/** Labels are drawn once and kept: setting a font for every name on every frame is slow on phones. */
const labels = new Map<string, HTMLCanvasElement>();
/** `plate` = a dark plate behind the letters, so they read on snow as well as in a cave. */
function drawText(c: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, plate = false): void {
  const key = color + text + plate;
  let l = labels.get(key);
  if (!l) {
    const ready = document.fonts?.check('11px "Jersey 15"') ?? true;
    l = document.createElement('canvas');
    const g = l.getContext('2d')!, font = '11px "Jersey 15", monospace';
    g.font = font;
    l.width = (Math.ceil(g.measureText(text).width / 2) * 2 + 6) * 2;
    l.height = 32;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.font = font;
    g.textAlign = 'center';
    if (plate) {
      const w = l.width / 2;
      g.fillStyle = '#231a33'; g.globalAlpha = 0.86;
      g.fillRect(1, 1, w - 2, 13); g.fillRect(0, 2, w, 11);
      g.globalAlpha = 1;
    }
    g.fillStyle = plate ? '#120c1e' : '#3d3347';
    g.fillText(text, l.width / 4 + 1, 12);
    g.fillStyle = color;
    g.fillText(text, l.width / 4, 11);
    if (labels.size > 160) labels.clear();
    if (ready) labels.set(key, l);
  }
  c.drawImage(l, Math.round((x - l.width / 4) * 2) / 2, Math.round((y - 11) * 2) / 2, l.width / 2, 16);
}

/** A label on a dark plate with a gold rim: readable on snow as well as in a cave. */
function drawTag(c: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  const w = text === '?' ? 13 : Math.ceil(text.length * 5.6) + 8, l = Math.round(x - w / 2), t = Math.round(y - 10);
  c.fillStyle = '#e0a93a'; c.fillRect(l + 1, t, w - 2, 14); c.fillRect(l, t + 1, w, 12);
  c.fillStyle = '#33243f'; c.fillRect(l + 1, t + 1, w - 2, 12);
  c.fillStyle = '#e0a93a'; c.fillRect(l + (w >> 1) - 1, t + 14, 3, 1); c.fillRect(l + (w >> 1), t + 15, 1, 1);
  drawText(c, text, l + w / 2, y, '#ffe08a');
}

const starRows = [16, 16, 56, 511, 254, 124, 124, 198, 130];
function drawStar(c: CanvasRenderingContext2D, x: number, y: number, bob: number): void {
  for (const outline of [true, false]) {
    for (let row = 0; row < starRows.length; row++) {
      c.fillStyle = outline ? '#49243c' : row < 4 ? '#fff798' : '#ffaf21';
      for (let i = 0; i < 9; i++) {
        if (!(starRows[row] & (1 << i))) continue;
        const u = x + i - 4, v = y - 29 + row + bob;
        if (outline) c.fillRect(u - 1, v - 1, 3, 3);
        else c.fillRect(u, v, 1, 1);
      }
    }
  }
}

export function tickAndRenderExplore(dt: number, tSec: number): void {
  const canvas = document.getElementById('exploreCanvas') as HTMLCanvasElement | null;
  if (!canvas || !ex) return;
  fitBox();
  const st = ex;
  if (!st.paused && !encounter.active) tick(st, dt);
  if (ex !== st) return;
  const c = canvas.getContext('2d');
  if (!c) return;
  // The camera glides in half pixels (the canvas holds two per world pixel): everything is still placed on whole
  // pixels, then the whole picture shifts by the missing half. Rounding it away made every step stutter.
  const { cx, cy } = camPos(st);
  const camX = Math.floor(cx + 0.25);
  const camY = Math.floor(cy + 0.25);
  c.setTransform(2, 0, 0, 2, cx + 0.25 - camX >= 0.5 ? -1 : 0, cy + 0.25 - camY >= 0.5 ? -1 : 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(st.base, camX, camY, VW + 1, VH + 1, 0, 0, VW + 1, VH + 1);

  const planted = st.scene && sceneArt(st.zone) ? st.scene : undefined;
  livingGround(c, st, camX, camY, VW, VH, MW, tSec, !!planted);
  if (planted) drawLights(c, planted, st.explored, camX, camY, VW, VH, tSec);
  if(st.candy) {
    drawCandy(c,st.candy,camX,camY,VW,VH,tSec);
    for(const side of [-1,1]) candyArt(c,3,st.gate.x+side*42-camX,st.gate.y-camY+5,38);
    if(st.pass && !st.door) {
      const y=bank*T-camY;
      if(y>-40 && y<VH+80) candyArt(c,8,st.pass.mouth*T+8-camX,y,74);
    }
  }
  if (st.magma) drawRivers(c,st.magma,st.base,camX,camY,VW,VH,tSec);
  if(st.foundry) drawFoundry(c,st.foundry,camX,camY,VW,VH,tSec);
  const view = { x: camX, y: camY, w: VW, h: VH, t: tSec };
  if (st.floor) floorGround(c, st, MW, view);
  if (st.door) doorGround(c, st, view);
  const q: { y: number; draw: () => void }[] = [];
  placeMe(wildsArea(st.zone), { id: ensurePlayerPvpId(), name: save.name, classId: save.classId, level: save.level || 1, x: st.hx, y: st.hy, walking: st.walking && !st.paused, seed: st.seed, mode: st.difficulty, gear: myGear(), pk: pk.on, busy: st.paused || resting() });
  const online = onlineOn() ? walkOthers(dt) : [];
  heroes = [...online, ...tickAvatars(st, ground(st), dt, pk.on, online)];
  if (!st.paused && !encounter.active) {
    for (const r of tickBrawls(st.monsters, dt)) {
      r.a.say = r.won ? 'GOT IT!' : 'TOO STRONG!'; r.a.hello = 3;
      const at = r.won ? lair(st, 240) : undefined; // beaten, it turns up somewhere else at once: nobody takes monsters away from the player
      if (at) { r.m.x = at.x; r.m.y = at.y; }
    }
    scuffle(st);
  }
  if (pk.on && !st.paused && !resting() && st.grace <= 0 && !encounter.active && !jumping(st)) {
    const foe = heroes.find((w): w is Avatar => isAvatar(w) && w.run > 0 && Math.hypot(w.sx - st.hx, w.sy - st.hy) < 13);
    if (foe) fightAvatar(st, foe, true);
  }
  drawHeroes(c, st, camX, camY, dt, tSec, q);
  if(st.court) fixtures(c,st.court,camX,camY,tSec,q,st.hx,st.hy);
  paintForest(c, st, q, camX, camY, VW, VH, MW, tSec, !!planted);
  if (planted) drawPlants(c, st, planted, q, camX, camY, VW, VH, tSec);
  if (st.floor) floorTall(c, st, view, q, (i, x, foot) => sceneProp(c, st.zone, i, x, foot), (s, x, y) => drawTag(c, s, x, y));
  if (st.door) doorTall(c, st, view, q, (s, x, y) => drawTag(c, s, x, y));
  livingActors(c, st, camX, camY, VW, VH, MW, tSec, dt, q);
  // gate arch
  q.push({ y: st.gate.y - 40, draw: () => {
    const x = Math.round(st.gate.x - camX);
    const y = Math.round(st.gate.y - camY);
    if (!drawEvent(c, st.zone, 'gate', x, y + 12, tSec)) meadowGate(c, x, y, tSec);
    drawText(c, 'VILLAGE', x, y - 68, '#ffe08a', true);
  } });
  for (const w of st.warps) {
    q.push({ y: w.y - 30, draw: () => {
      const x = Math.round(w.x - camX);
      const y = Math.round(w.y - camY);
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 3 + w.idx);
      drawEvent(c, st.zone, 'warp', x, y + 6, tSec);
      drawText(c, 'WARP', x, y - 62 - Math.round(pulse * 2), '#b8f0f4', true);
    } });
  }
  for (const lm of st.landmarks) {
    const kind = lm.kind;
    if (kind !== 'hut') {
      const x = lm.tx * T + 8 - camX, y = lm.ty * T + 8 - camY;
      const depth = landmarkTallY(lm);
      if (x < -64 || x > VW + 64 || y < -16 || y > VH + 100) continue;
      const draw = () => {
        const behind = depth !== null && st.hy < depth && Math.abs(st.hx - lm.tx * T - 8) < 52 && st.hy > lm.ty * T - 90;
        if (behind) c.globalAlpha = 0.52;
        if (themedLandmark(c, st.zone, kind, x, y, tSec)) { /* zone art */ }
        else if (!(st.candy && kind==='ruins' && candyArt(c,7,x,y+8,64)) && !(st.magma && kind==='ruins' && forgeArt(c,4,x,y+8,62))) meadowPOI(c, kind, x, y, tSec);
        if (behind) c.globalAlpha = 1;
      };
      if (depth === null) draw();
      else q.push({ y: depth, draw });
      drawLandmarkFx(c, lm, camX, camY, tSec);
      continue;
    }
    drawLandmarkFx(c, lm, camX, camY, tSec);
    const ty = landmarkTallY(lm);
    if (ty !== null) {
      q.push({ y: ty, draw: () => {
        const x=lm.tx*T+8-camX, y=lm.ty*T-camY;
        if (themedLandmark(c, st.zone, 'hut', x, y, tSec)) return;
        if (st.candy && candyArt(c,0,x,y+10,80)) return;
        if (!st.magma || !forgeArt(c,5,x,y+10,74)) meadowHut(c,x,y,tSec);
      } });
    }
  }
  for (const ch of st.chests) {
    ch.lid = Math.max(0, Math.min(1, ch.lid + (ch.raised ? 1 : -1) * dt * 4));
    if (Math.abs(ch.x - camX - VW / 2) > VW / 2 + 20 || Math.abs(ch.y - camY - VH / 2) > VH / 2 + 28) continue;
    q.push({ y: ch.y, draw: () => { drawChest(c, st.zone, ch.x - camX, ch.y - camY + 7, ch.lid); } });
  }
  for (const p of st.pools) {
    const x = p.x - camX, y = p.y - camY;
    if (x < -36 || x > VW + 36 || y < -4 || y > VH + 66) continue;
    q.push({ y: p.y - 18, draw: () => { drawPool(c, st.zone, p, x, y, tSec); } });
  }
  for (const ev of st.events) {
    if (ev.id>=106 && st.largeSites) {
      const x=ev.x-camX, y=ev.y-camY;
      if (x < -56 || x > VW+56 || y < -24 || y > VH+88) continue;
      const depth=ev.y-24;
      q.push({y:depth,draw:()=>{
        const behind=st.hy<depth && st.hy>ev.y-90 && Math.abs(st.hx-ev.x)<54;
        if(behind)c.globalAlpha=0.48;
        if(st.court && st.zone===7 && ev.kind!=='rescue'){
          furnish(c,st.zone,'J',x-28,y-14,tSec);
        }
        if (drawPoi(c,st.zone,ev.kind,x,y-8,tSec)) { /* illustrated site */ }
        else if (themedSite(c,st.zone,ev.kind,x,y)) { /* zone art */ }
        else if (st.candy) candyArt(c,ev.kind==='choir'?7:ev.kind==='mailbox'?1:0,x,y-12,79);
        else if (st.magma) drawDepot(c,x,y,ev.kind);
        if(behind)c.globalAlpha=1;
      }});
    }
    if (ev.id >= 106 && st.largeSites) continue; // drawn above, its star comes later
    if (ev.done && ev.kind !== 'hoard' && (WILD_EVENT[ev.kind]?.leaves ?? true)) continue;
    if (Math.abs(ev.x - camX - VW / 2) > VW / 2 + 48 || ev.y < camY - 8 || ev.y > camY + VH + 90) continue;
    const front = ev.y - 4 - (ev.lift || 0);
    q.push({ y: front, draw: () => {
      const x = Math.round(ev.x - camX), y = Math.round(ev.y - camY) - (ev.lift || 0);
      const behind = st.hy < front && st.hy > ev.y - 78 && Math.abs(st.hx - ev.x) < 42;
      if (behind) c.globalAlpha = 0.5;
      if (ev.kind === 'hoard') drawHoard(c, !st.bossDead ? 0 : ev.done ? 3 : 1, x, y);
      else drawEvent(c, st.zone, ev.kind, x, y, tSec);
      c.globalAlpha = 1;
      if (ev.done) return;
      const bob = Math.round(Math.sin(tSec * 3 + ev.id) * 1.5);
      if (ev.id >= 106) drawStar(c, x, y - 40, bob);
      else if (ev.kind === 'hoard') { if (st.bossDead) drawTag(c, 'OPEN', x, y - 66 + bob); }
      else drawTag(c, '?', x, y - eventHeight(ev.kind) - 8 + bob);
    } });
  }
  const marked = st.attack ? st.attack.target : attackTarget(st);
  drawBursts(c, camX, camY, q);
  for (const m of st.monsters) {
    if (m.dead || Math.abs(m.x-camX-VW/2)>VW/2+40 || Math.abs(m.y-camY-VH/2)>VH/2+40) continue;
    const a = monAnim.get(m) ?? { faceS: m.face > 0 ? -1 : 1, lx: m.x, ly: m.y, moving: 0, chaseT: -9, wasChasing: false, out: 1 };
    monAnim.set(m, a);
    const moved = Math.hypot(m.x - a.lx, m.y - a.ly) > 0.05;
    a.lx = m.x; a.ly = m.y;
    a.moving += ((moved ? 1 : 0) - a.moving) * Math.min(1, dt * 10); // ease in/out of the hop
    if (m.chasing && !a.wasChasing) a.chaseT = tSec;
    a.wasChasing = m.chasing;
    a.faceS = easeToward(a.faceS, m.face > 0 ? -1 : 1, dt); // sprites face LEFT
    const brawl = m.brawl;
    if (brawl) {
      q.push({ y: m.y + 1, draw: () => {
        const x = Math.round(m.x - camX), y = Math.round(m.y - camY) + 6, by = brawl.by, w = 36 * (m.elite ? 1.25 : 1);
        drawBrawl(c, m, x, y, (who, dx, dy) => {
          const sp = who === 'foe' ? minionSprite(m.type) : mapHeroFrame(true, tSec * 9, tSec, by.classId, by.gear);
          if (sp) drawSquash(c, sp, x + dx, y + dy, who === 'foe' ? w : sp.width, 1, 1, who === 'foe' ? (dx > 0 ? 1 : -1) : dx > 0 ? -1 : 1, dx * 0.02);
        });
        const near = marked === m;
        drawText(c, near ? `HELP ${by.name}!` : by.name, x, y - 62, near && tSec % 0.8 < 0.55 ? '#ffe08a' : '#dccbff', true);
        drawText(c, (m.elite ? 'ELITE ' : '') + 'LV.' + enemyLevel(st, m), x, y - 73, m.elite ? '#f6c94a' : '#fffaf0', true);
      } });
      continue;
    }
    q.push({ y: m.boss && st.court ? m.y+40 : m.y, draw: () => {
      const sp = m.boss ? bossSprite(st.zone) : m.warden ? wardenSprite() : minionSprite(m.type);
      const sc = m.boss ? 2.1 : m.elite ? 1.35 : 1;
      const w = m.boss ? 24 * sc : m.warden ? 64 : 36 * (m.elite ? 1.25 : 1);
      const x = Math.round(m.x - camX);
      const footY = Math.round(m.y - camY) + 6;
      const foe = !m.boss && wildFoe(m.type);
      if (foe) {
        for (let i=0;i<3;i++) {
          const phase = (tSec*0.7 + m.id*.17 + i/3)%1;
          c.fillStyle = i===0 ? '#fff5cd' : foe.tint;
          c.fillRect(x+Math.round(Math.cos(phase*6.28)*w*.44),footY-3-Math.round(phase*w*.8),2,2);
        }
      }
      const rate = m.chasing ? 3.4 : 2.2;
      const pose = hopPose(tSec * rate + m.id * 0.37, a.moving, m.boss ? 0 : (m.chasing ? 4 : 2.5), tSec, m.id);
      const gait = m.boss ? undefined : realmFoe(m.type)?.gait, runT = m.runT ?? 0;
      let out = 1; // how much of it is above the ground
      if (gait === 'float') { // never touches the floor
        const wave = Math.sin(tSec * 2.1 + m.id);
        pose.lift = Math.round(5 + wave * 2.5); pose.sx = 1 - wave * 0.03; pose.sy = 1 + wave * 0.03; pose.air = 0.6;
      } else if (gait === 'dash' && m.chasing) {
        const p = runT % DASH;
        if (p < CROUCH) { const k = Math.sin(Math.min(1, p / CROUCH) * Math.PI / 2); pose.lift = 0; pose.air = 0; pose.sy = 1 - 0.16 * k; pose.sx = 1 / pose.sy; }
        else if (p < CROUCH + LEAP) { const k = Math.sin((p - CROUCH) / LEAP * Math.PI); pose.lift = Math.round(9 * k); pose.air = k; pose.sx = 1 + 0.12 * k; pose.sy = 1 / pose.sx; }
      } else if (gait === 'tick' && m.chasing) {
        const p = runT % TICK, k = p < 0.36 ? Math.sin(p / 0.36 * Math.PI) : 0;
        pose.lift = Math.round(7 * k); pose.air = k; pose.sx = pose.sy = 1;
      } else if (gait === 'burrow') {
        a.out += ((m.chasing ? 1 : 0.6) - a.out) * Math.min(1, dt * (m.chasing ? 9 : 4)); // only helmet and eyes look out
        out = a.out;
        if (out < 0.97) pose.lift = 0;
      }
      const sh = 1 - pose.air * 0.35;
      c.fillStyle = m.elite || m.boss ? 'rgba(224,80,58,0.45)' : 'rgba(54,45,66,0.32)';
      const shw = Math.round(((w * 2) / 3) * sh);
      c.fillRect(x - Math.round(shw / 2), footY - 5, shw, 3);
      const lean = a.moving * (m.chasing ? 0.12 : 0.05) * (m.face > 0 ? 1 : -1);
      if (out < 0.97) {
        c.save();
        c.beginPath();
        c.rect(x - 40, footY - 80, 80, 79);
        c.clip();
        drawSquash(c, sp, x, footY + Math.round(w * 0.86 * (1 - out)), w, pose.sx, pose.sy, a.faceS, 0);
        c.restore();
        drawMound(c, x, footY, Math.min(1, (1 - out) * 1.8));
      } else drawSquash(c, sp, x, footY - pose.lift, w, pose.sx, pose.sy, a.faceS, lean);
      const top = footY - Math.round(w * (0.2 + 0.8 * out)) - 7 - pose.lift;
      if (m.chasing) {
        // "!" pops in big and settles (exaggeration + ease-out)
        const k = Math.min(1, (tSec - a.chaseT) / 0.35);
        const pop = Math.round((1 - k) * (1 - k) * 7 + Math.sin(tSec * 12) * 0.6);
        drawText(c, '!', x, top - pop, '#e0503a');
      }
      const level = enemyLevel(st,m);
      const label = (m.boss ? 'BOSS ' : m.warden ? 'THE JAILER ' : m.elite ? 'ELITE ' : '') + 'LV.' + level;
      drawText(c,label,x,m.boss?footY+11:top-(m.chasing?10:0),quickEligible(st,m)?'#a7f0a9':m.boss?'#ff7a86':m.elite?'#f6c94a':'#fffaf0',true);
      if (marked === m) {
        c.fillStyle = quickEligible(st,m) ? '#7de29b' : '#ffdc81';
        c.fillRect(x-12,footY+3,24,2);
        c.fillRect(x-12,footY,2,4); c.fillRect(x+10,footY,2,4);
      }
    } });
  }
  q.push({ y: st.hy, draw: () => {
    const sig = `${save.raceId}|${save.classId}|${save.hairColor}|${save.hairStyle}|${save.trimColor}|${save.equipped.head}|${save.equipped.outfit}|${save.equipped.weapon}|${mapHeroReady()}`;
    if (sig !== heroSig) { heroSig = sig; drawMapHero(heroA, false); drawMapHero(heroB, true); }
    heroAnim.moving += ((st.walking ? 1 : 0) - heroAnim.moving) * Math.min(1, dt * 12);
    heroAnim.faceS = easeToward(heroAnim.faceS, st.face < 0 ? -1 : 1, dt);
    const ph = tSec * 4.5;
    const pose = hopPose(ph, heroAnim.moving, 3, tSec, 0);
    const step = Math.floor(ph);
    if (st.walking && step !== heroAnim.lastStep) { // footfall: kick up dust behind the hero
      for (let i = 0; i < 2; i++) dust.push({ x: st.hx - st.face * (3 + i * 2), y: st.hy + 9, vx: -st.face * (8 + Math.random() * 10), vy: -(4 + Math.random() * 6), t: 0 });
    }
    heroAnim.lastStep = step;
    const sp = mapHeroFrame(st.walking, ph, tSec) ?? (st.walking ? ((ph % 1) < 0.5 ? heroA : heroB) : (Math.floor(tSec * 2.2) % 2 === 1 ? heroB : heroA));
    const jump = heroJump(st);
    const x = Math.round((st.hx - camX) * 2) / 2;
    const footY = Math.round((st.hy - camY) * 2) / 2 + 10;
    const shw = Math.round(12 * (1 - pose.air * 0.4));
    heroMirror(c, st, MW, sp, x, footY, heroAnim.faceS);
    if (!jump) { c.fillStyle = 'rgba(54,45,66,0.34)'; c.fillRect(x - Math.round(shw / 2), footY - 3, shw, 3); }
    if (st.attack) {
      const a=st.attack, timing=wildStrikeTiming(save.classId);
      const ranged=isRangedStrike(save.classId);
      const dx=a.aim.x-st.hx,dy=a.aim.y-st.hy,d=Math.max(1,Math.hypot(dx,dy));
      const phase=Math.max(0,Math.min(1,(a.elapsed-timing.release)/(timing.impact-timing.release)));
      const ease=phase*phase*(3-2*phase);
      const back=a.elapsed<=timing.impact+.10?1:Math.max(0,1-(a.elapsed-timing.impact-.10)/(timing.end-timing.impact-.10));
      const reach=ranged?0:save.classId==='vanguard'?Math.max(0,d-(a.target?.boss?23:13)):Math.min(8,Math.max(0,d-12));
      const offX=Math.round(dx/d*reach*ease*back/4)*4,offY=Math.round(dy/d*reach*ease*back/4)*4;
      drawBattleHero(attackHero,{swing:a.elapsed>=timing.release && a.elapsed<timing.impact+.15,flipX:st.face<0});
      if (attackHero.width === 64) c.drawImage(attackHero, 12, 20, 40, 40, x - 20 + offX, footY - 40 + offY, 40, 40);
      else c.drawImage(attackHero,x-sp.width/2+offX,footY-sp.width+offY,sp.width,sp.width);
    } else if (jump) { // drawn into the ring in whole pixels
      const w = Math.max(2, Math.round(sp.width * jump.size / 2) * 2);
      c.drawImage(sp, Math.round(x - w / 2), Math.round(footY - 6 - jump.lift - w), w, w);
    } else drawSquash(c, sp, x, footY - pose.lift, sp.width, pose.sx, pose.sy, heroAnim.faceS, heroAnim.moving * 0.07 * st.face);
  } });
  const dollY = heroJump(st) ? null : dollStep('wilds' + st.seed, st.hx, st.hy, st.face, dt);
  if (dollY !== null) q.push({ y: dollY, draw: () => drawDoll(c, camX, camY, 2) });
  // dust puffs (ground layer details)
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 30 * dt; d.vx *= 0.9;
    if (d.t > 0.45) { dust.splice(i, 1); continue; }
    q.push({ y: d.y - 12, draw: () => {
      const k = d.t / 0.45;
      const sz = k < 0.3 ? 2 : k < 0.7 ? 3 : 2;
      c.fillStyle = `rgba(255,250,240,${(0.75 * (1 - k)).toFixed(2)})`;
      c.fillRect(Math.round(d.x - camX - sz / 2), Math.round(d.y - camY - sz / 2), sz, sz);
    } });
  }
  q.sort((a, b) => a.y - b.y).forEach(o => o.draw());
  if (st.rewardFx) {
    const r=st.rewardFx, p=r.elapsed/1.4, x=Math.round(r.x-camX), y=Math.round(r.y-camY-12);
    if (r.elapsed < 0.24) {
      const sprite=minionSprite(r.type), size=6, t=r.elapsed/0.24;
      c.save(); c.globalAlpha=1-t;
      for(let j=0;j<4;j++) for(let i=0;i<4;i++) {
        const dx=Math.round((i-1.5)*t*8), dy=Math.round((j-1.5)*t*8);
        c.drawImage(sprite,i*size,j*size,size,size,x-12+i*size+dx,y-12+j*size+dy,size,size);
      }
      c.restore();
    }
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4, k=Math.min(1,p*3), radius=Math.sin(k*Math.PI)*18;
      const f=Math.max(0,(p-.33)/.67);
      const cx=Math.round(x+(st.hx-camX-x)*f+Math.cos(a)*radius), cy=Math.round(y+(st.hy-camY-y)*f+Math.sin(a)*radius);
      c.fillStyle=i%2?'#ffe185':'#a7ebca'; c.fillRect(cx,cy,3,3);
    }
    drawText(c,`+${r.coins}\u00a0G  +${r.xp}XP`,x,y-Math.round(p*18),'#fff0a1');
  }

  for (const p of st.pools) if (p.left && st.explored[tileIdx(p.tx, p.ty)] && Math.hypot(st.hx - p.x, st.hy - p.y) < 110) drawTag(c, 'FISH', p.x - camX, p.y - camY - 66);
  if (st.largeSites) for (const ev of st.events) {
    if (ev.id < 106 || ev.done || !st.explored[tileIdx(ev.x>>4,ev.y>>4)]) continue;
    const x=ev.x-camX, y=ev.y-camY;
    const bob=Math.round(Math.sin(tSec*3)*1.5);
    drawStar(c,x,y,bob);
    if (ev.id === 109) drawTag(c,'RESCUE',x,y-100);
    else if (ev.id === 108) drawTag(c,'PUZZLE',x,y-100);
    else if (Math.hypot(st.hx-ev.x,st.hy-ev.y)<32) drawText(c,'EXPLORE',x,y+16,'#fff2a0');
  }
  if(st.candy?.syrup[tileIdx(st.hx>>4,st.hy>>4)]) {
    drawText(c,'STICKY',Math.round(st.hx-camX),Math.round(st.hy-camY)-32,'#ffec93');
  }
  if(st.magma && inLava(st.magma,st.hx,st.hy)) {
    const m=st.magma;
    drawText(c,m.flash && m.lastHit ? `BURN -${m.lastHit} HP` : 'LAVA!',Math.round(st.hx-camX),Math.round(st.hy-camY)-32,'#ffb53a');
  }
  if (st.floor) floorAir(c, st, MW, view, (s, x, y, col) => drawText(c, s, x, y, col, true));
  if (st.door) doorAir(c, st, view, (s, x, y, col) => drawText(c, s, x, y, col, true));
  drawFog(c, st, camX, camY);
  drawWeather(c, (BIOMES[st.zone] || BIOMES[1]).weather, dt, tSec, camX, camY, VW, VH);
  if (st.floor) floorVeil(c, st, view);
  if (st.attack) {
    const a = st.attack, m = a.target;
    drawWildStrikeFx(c, save.classId, a.elapsed,
      { x: st.hx-camX, y: st.hy-camY-5 },
      { x: a.aim.x-camX, y: a.aim.y-camY-(m?.boss?19:m?.elite?11:6) }, !!m?.boss, a.direction, !!m);
  }
  drawMinimap(st, tSec);
  paintBanner(tSec);
  paintDoorPic(tSec);

  if (tSec - hudAt > 0.1 || tSec < hudAt) { hudAt = tSec; updateHud(); }
}
let hudAt = 0;

/**
 * Fog of war (PATCH 251): one picture of 8 x 8 pixels a tile. The mist thins out over about three tiles in four dithered steps with a
 * billowing edge, in the zone's own night colour. A step repaints only the tiles round what it uncovered.
 */
const fog = document.createElement('canvas'), F = 8, MIST = 3;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
let fogOf: ExploreState | null = null;
/** How deep in the mist a tile lies: 0 = seen, MIST + 1 = far from everything seen. */
function mistAt(st: ExploreState, x: number, y: number): number {
  const seen = (u: number, v: number): boolean => u >= 0 && v >= 0 && u < MW && v < MH && !!st.explored[tileIdx(u, v)];
  if (seen(x, y)) return 0;
  let best = MIST + 1;
  for (let v = -MIST; v <= MIST; v++) for (let u = -MIST; u <= MIST; u++) {
    const d = Math.hypot(u, v);
    if (d < best && seen(x + u, y + v)) best = d;
  }
  return best;
}
function paintFog(st: ExploreState, x0: number, y0: number, x1: number, y1: number): void {
  const w = x1 - x0, h = y1 - y0, W = w + 2, f = fog.getContext('2d', { willReadFrequently: true })!, img = f.createImageData(w * F, h * F), px = img.data;
  const deep = new Float32Array(W * (h + 2));
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < W; x++) deep[y * W + x] = mistAt(st, x0 + x - 1, y0 + y - 1);
  const bg = (BIOMES[st.zone] || BIOMES[1]).bg, col = [1, 3, 5].map((o, i) => Math.round(parseInt(bg.slice(o, o + 2), 16) * 0.42 + [27, 21, 38][i] * 0.5));
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    // most tiles are plain dark or plain clear: no need to look at their pixels one by one
    let lo = 9, hi = 0;
    for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) { const d = deep[(ty + v) * W + tx + u]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    if (hi === 0) continue;
    for (let q = 0; q < F * F; q++) {
      const qx = q % F, qy = q >> 3, o = ((ty * F + qy) * w * F + tx * F + qx) * 4;
      let step = 4;
      if (lo <= MIST) {
        // smooth between tile centres, plus slow waves so the edge billows
        const u = (qx + 0.5) / F + 0.5, v = (qy + 0.5) / F + 0.5, ax = Math.floor(u), ay = Math.floor(v), fx = u - ax, fy = v - ay, i = (ty + ay) * W + tx + ax;
        const d = (deep[i] * (1 - fx) + deep[i + 1] * fx) * (1 - fy) + (deep[i + W] * (1 - fx) + deep[i + W + 1] * fx) * fy;
        if (d < 0.05) continue;
        const X = (x0 + tx) * F + qx, Y = (y0 + ty) * F + qy, wave = Math.sin(X * 0.11 + Math.sin(Y * 0.07) * 2) * Math.cos(Y * 0.13 + Math.sin(X * 0.05) * 1.6);
        const k = (d + wave * 0.5 - 0.35) / (MIST - 0.4) * 4;
        step = Math.floor(k) + (k % 1 > BAYER[(Y & 3) * 4 + (X & 3)] ? 1 : 0);
      }
      px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2];
      px[o + 3] = [0, 78, 146, 206, 255][Math.max(0, Math.min(4, step))];
    }
  }
  f.putImageData(img, (x0 + 1) * F, (y0 + 1) * F);
}
function drawFog(c: CanvasRenderingContext2D, st: ExploreState, camX: number, camY: number): void {
  if (fogOf !== st || st.fogDirty) {
    if (fogOf !== st || st.fogDirty === 'all') {
      fog.width = (MW + 2) * F; fog.height = (MH + 2) * F; // one tile of darkness around the map
      paintFog(st, -1, -1, MW + 1, MH + 1);
    } else {
      const [x0, y0, x1, y1] = st.fogDirty as number[], m = MIST + 2;
      paintFog(st, Math.max(-1, x0 - m), Math.max(-1, y0 - m), Math.min(MW + 1, x1 + m + 1), Math.min(MH + 1, y1 + m + 1));
    }
    fogOf = st;
    st.fogDirty = false;
  }
  // only the part on screen is copied
  const k = F / T, sx = (camX + T) * k, sy = (camY + T) * k;
  c.drawImage(fog, sx, sy, VW * k, VH * k, 0, 0, VW, VH);
}

let miniAt = 0;
function drawMinimap(st: ExploreState, tSec: number): void {
  // the dots move one tile at a time: ten pictures a second are plenty
  if (!st.miniDirty && tSec - miniAt < 0.1 && tSec >= miniAt) return;
  miniAt = tSec;
  const cv = document.getElementById('exMini') as HTMLCanvasElement | null;
  if (!cv) return;
  const m = cv.getContext('2d');
  if (!m) return;
  if (st.miniDirty || !st.miniImg) {
    const img = m.createImageData(MW, MH);
    const bm = BIOMES[st.zone] || BIOMES[1];
    const hex = (h: string): number[] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const col = { free: hex(bm.ground[0]), tree: hex(bm.treeDark), pond: hex(bm.pond) };
    for (let i = 0; i < MW * MH; i++) {
      const o = i * 4;
      if (!st.explored[i]) { img.data[o] = 20; img.data[o + 1] = 14; img.data[o + 2] = 30; img.data[o + 3] = 200; continue; }
      const k = st.kind[i];
      const cc = floorTile(st, i) ?? (st.candy?.syrup[i] ? [234,133,14] : st.magma?.hot[i] ? [255,175,25] : k === 1 ? col.tree : k === 2 ? col.pond : k === 3 ? [150, 130, 110] : col.free);
      img.data[o] = cc[0]; img.data[o + 1] = cc[1]; img.data[o + 2] = cc[2]; img.data[o + 3] = 255;
    }
    st.miniImg = img;
    st.miniDirty = false;
  }
  if (cv.width !== MW) { cv.width = MW; cv.height = MH; }
  m.putImageData(st.miniImg, 0, 0);
  const seen = (x: number, y: number): boolean => !!st.explored[tileIdx(Math.floor(x / T), Math.floor(y / T))];
  const dot = (x: number, y: number, col: string, r = 1): void => { m.fillStyle = col; m.fillRect(Math.floor(x / T) - r, Math.floor(y / T) - r, r * 2 + 1, r * 2 + 1); };
  dot(st.gate.x, st.gate.y, '#f6c94a', 1);
  for (const g of doorDots(st, p => !!st.passMarked || seen(p.x, p.y))) { if (g.r < 3) dot(g.x, g.y, '#14102a', g.r); dot(g.x, g.y, g.col, g.r < 3 ? 0 : g.r); }
  if (st.pass && st.passMarked && !st.bossDead && !st.door) {
    dot(st.pass.mouth*T, (bank-1)*T, '#193453', 2);
    dot(st.pass.mouth*T, (bank-1)*T, '#8cff93', 1);
  }
  for (const p of st.candy?.treats ?? []) if(!p.eaten && seen(p.x,p.y)) dot(p.x,p.y,'#52ffb6');
  for (const w of st.warps) if (seen(w.x, w.y)) dot(w.x, w.y, '#7fe0e8');
  for (const g of floorDots(st)) if (seen(g.x, g.y)) { dot(g.x, g.y, '#14102a', 1); dot(g.x, g.y, g.col, 0); }
  for (const ch of st.chests) if (!ch.opened && seen(ch.x, ch.y)) dot(ch.x, ch.y, '#e0a93a', 0);
  for (const ev of st.events) if (!ev.done && seen(ev.x, ev.y)) dot(ev.x, ev.y, ev.id >= 106 ? '#ffb22c' : '#fffaf0', ev.id >= 106 ? 1 : 0);
  for (const p of st.pools) if (p.left && seen(p.x, p.y - 8)) dot(p.x, p.y - 8, '#5ab8ff', 1);
  for (const lm of st.landmarks) if (seen(lm.x, lm.y)) dot(lm.x, lm.y, lm.done ? '#8a8098' : '#c9a0ff', 1);
  for (const w of heroes) { dot(w.sx, w.sy, '#14102a', 1); dot(w.sx, w.sy, w.pk ? '#ff3a55' : isAvatar(w) ? '#dccbff' : '#63d0ff', 0); } // seen even through the fog, so heroes can find each other
  const jailer = st.monsters.find(m => m.warden && !m.dead);
  if (jailer && (st.door?.seen || seen(jailer.x, jailer.y))) { dot(jailer.x, jailer.y, '#14102a', 1); dot(jailer.x, jailer.y, '#ff3a55', 0); }
  const boss=st.monsters.find(m=>m.boss);
  if (boss && !st.bossDead && seen(boss.x,boss.y)) dot(boss.x,boss.y,'#ff3a55',2);
  if (Math.floor(tSec * 3) % 2 === 0) dot(st.hx, st.hy, '#ffffff', 1);
  else dot(st.hx, st.hy, '#e0546a', 1);
}

/** Test hook: exposes the live exploration state (read/write) for automated checks. */
export function exploreDebug(): ExploreState | null { return ex; }
export const makeMapForTests = generate;
