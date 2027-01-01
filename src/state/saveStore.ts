import { fixStall, type Listing, type StallSave } from '../data/market';
import { fixNodes } from '../data/highTree';
import { claimTab, liveTab, watchLiveTab } from './liveTab';
import { artRank, hawkCrit } from '../data/classArts';
import { fixEvolved } from '../data/evolution';
import { fixTackle, type Tackle } from '../data/deepFish';
import { dollHelp } from '../data/dolls';
import { farmHelp, fixFarm, type FarmSave } from '../data/farm';
import { CATALOG_SIZE, ZONE_COUNT } from '../data/realms';
import { equippedRunes, type Rune } from '../data/runes';
import { normalizeDifficulty, type Difficulty } from '../data/difficulty';
import { HAIR_COLORS, TRIM_COLORS } from '../data/palette';
import { CLASSES, type ClassId, type RaceId } from '../data/racesAndClasses';
import { BASE_PLUS, ITEMS, MAX_PLUS, plusMult } from '../data/itemsAndStages';
import { DEFAULT_DECK_IDS, UNIT_MAP } from '../data/units';
import { BASE_FACILITY_LV, MAX_FACILITY_LV, type FacilityId } from '../data/campFacilities';

export interface SaveState {
  hasSave: boolean;
  name: string;
  raceId: RaceId;
  hairColor: string;
  hairStyle: number;
  trimColor: string;
  classId: ClassId;
  level: number;
  xp: number;
  coins: number;
  gems: number;
  muted: boolean;
  seenTutorial: boolean;
  seenClassTut?: boolean;
  seenCampTut?: boolean;
  equipped: {
    head: string;
    outfit: string;
    weapon: string;
  };
  inventory: string[];
  stars: Record<number, number>;
  deck: string[]; // 5 active unit IDs
  form?: 'witch' | 'sage'; oldUlt?: boolean; // PATCH 334: the Ice Mage's high class picked in the Cabin, and whether it keeps Frozen Time
  /** levels of the high class tree nodes (data/highTree.ts) */
  formSkills?: Record<string, number>;
  evolved?: string[]; eggWait?: number; // PATCH 287: units in their evolved form; guardians beaten since the last Dream Egg
  unlockedUnits: string[]; // unlocked unit IDs from the 20-unit roster
  peakCoins?: number; // highest coin total ever held (class unlock progress)
  unitLevels: Record<string, number>; // unitId -> level (1..10)
  facilities: Record<FacilityId, number>; // 0 = locked, 1..10 = upgraded level
  activeBuffs: string[]; // Shop consumables queued for next battle
  farm?: FarmSave; // PATCH 280
  tackle?: Tackle; // PATCH 285: rods and hooks for the deep pools
  stall?: StallSave; // PATCH 281: my stall on the market
  buying?: Listing; // a purchase that waits for the server's answer
  unitBonds: Record<string, number>; // unitId -> bond XP (Phase D)
  claimedQuests: string[]; // claimed Tavern quest IDs (Phase D)
  questStats: { wins: number; combos: number }; // tracked quest progress
  seenStoryIds?: string[]; // seen zone/boss story scenes
  clearedCampaign?: boolean; // defeated final Stage 15 boss in Normal
  endingSeen?: boolean;
  boardSkin?: string;
  ownedBoards?: string[];
  dolls?: string[]; doll?: string; dollWait?: number; // PATCH 318: helper dolls owned, the one that flies, guardians beaten since the last one
  hardUnlocked?: boolean;
  hardCleared?: Record<number, boolean>;
  runes?: Rune['id'][];
  towerBest?: number;
  hellCleared?: Record<number, boolean>;
  zoneDifficulty?: Record<number, Difficulty>;
  pvpId?: string; // stable unique player ID for online Hall of Fame
  savedAt?: number; // ms of the last persistSave (Google account sync picks the newer copy, PATCH 90)
  pvpRating?: number; // ELO rating (starts at 1000)
  comboPar?: number; // running average combo multiplier of the player's strikes (PvP ghost skill, PATCH 63)
  mail?: import('../online/mail').Letter[]; // letters from players (PATCH 233)
  mailBlock?: string[]; // senders whose letters are dropped
  mailDay?: { d: string; n: number; g: string[]; o: number }; // today: letters sent, friends gifted, gifts opened
  newsGot?: string[]; // official mail (public/news.json): opened gifts / read / deleted
  newsRead?: string[];
  newsGone?: string[];
  hoards?: { d: string; keys: string[] }; // guardians' hoards opened today (zone-mode), PATCH 235
  kindness?: number; // 0-4: kind choices in Wilds events, the fifth pays a gift (PATCH 234)
  tour?: Record<string, number>; // features looked at per unlock chapter (PATCH 232, data/unlocks.ts)
  daily?: { d: string; t: number[]; b: number[]; got: number[] }; // PATCH 267: day, tasks, counters when it began, tasks paid
  raidDay?: { d: string; n: number }; // fully paid boss raids today (PATCH 231)
  duelDay?: { d: string; n: number }; // live friend duel rewards claimed today (PATCH 65, max DUEL_DAILY)
  pvpWins?: number;
  pvpLosses?: number;
  pvpStreak?: number;
  seenHints?: string[]; // contextual obstacle & upgrade hints
  friends?: string[]; // friended player/rival IDs met in Camp Village
  currentHp?: number | null; // persistent HP carried across World Map stages (null = full HP)
  meal?: { id: string; left: number }; // cooked meal in effect and the fights it still lasts (data/craft.ts)
  mealBuff?: boolean; // warm Tavern stew buff (+12% Max HP & ATK for next stage)
  campQuestStep?: number; // mandatory Camp tutorial: 0=Deck, 1=Recruit, 2=Upgrade, 3=Done
  claimedNpcEvents?: string[]; // completed Village NPC special ! events
  ultLv?: Record<string, number>; // class id -> ultimate level (1..5), bought with boss cores
  bossCores?: number; // dropped by zone bosses, spent on ultimate upgrades
  quests?: Record<string, { s: 'active' | 'done'; b: number; w?: number }>; // village quests (PATCH 122): b = counter value, w = fights won, when accepted
  qc?: Record<string, number>; // lifetime action counters that quests read (bumpQuest)
  questTrack?: string; // quest shown in the HUD tracker
  questSp?: number; // bonus skill points from quests
  questPerks?: string[]; // quest-only rewards (special blocks / board perks)
  skills?: Record<string, number>; // skill id -> level (1..5); skill points = hero level - spent
  loot?: Record<string, number>; // exploration materials, sold at the Item Shop
  gearPlus?: Record<string, number>; // item id -> enhance level (+0..+18, Forge > ENHANCE)
  hideHat?: boolean; // Settings: do not draw the equipped headgear on the hero
  wpnWait?: number; // gear drops since the last weapon for this hero's class
  shieldGift?: boolean; // the Vanguard's hammer became a shield (PATCH 262)
  gearPity?: Record<string, number>; // item id -> failed enhance tries since the last success
  bag?: Record<string, number>; // owned consumables (shop potions / food), used from the bag
  archivedExpedition?: ExpeditionSave;
  expedition?: ExpeditionSave | null; // current wilds expedition (resumable from a warp point)
}

export interface ExpeditionSave {
  seed: number;
  zone: number;
  warp: number; // -1 = village gate, otherwise warp-point index
  used: number[]; // consumed chest / event ids (300 = zone boss beaten)
  fog?: string; // explored-tile bitmap (hex)
  defeated?: number[]; // defeated seeded Wilds monsters; runtime spawns remain renewable
  beaten?: string[]; // PATCH 266: avatars already fought on this trip
  passMarked?: boolean;
  edge?: { hp?: number; stun?: number }; // PATCH 235: head start against this trip's guardian
  bossDoor?: boolean; // PATCH 254: a locked gate before the guardian's pass; older trips stay open
  realmFloor?: boolean; // PATCH 253: star rings, belts or freezing lakes in zones 8-10
  lean?: boolean; // PATCH 295: fewer things on the map, richer chests
  deepPools?: boolean; // PATCH 285: three magic pools to fish in
  moreEvents?: boolean; // PATCH 234: eight different encounters on clear ground
  rescueSite?: boolean; // Fourth courtyard only on fresh PATCH 160 trips
  puzzleSites?: boolean; // Missing on maps with the original two courtyards
  wildPack?: boolean; // PATCH 156: absent keeps the original pair of enemies
  siteLots?: boolean; // PATCH 131 full-size local attractions
  bossPass?: boolean; // PATCH 130, keep earlier expedition layouts intact
  winding?: boolean; // PATCH 129, never reroute an existing trip
  iceLayout?: boolean; // absent on pre-128 expeditions, preserve their seeded positions
  difficulty?: Difficulty; // old expeditions default to Normal
}

export interface CharCreateDraft {
  name: string;
  raceId: RaceId;
  hairColor: string;
  hairStyle: number;
  trimColor: string;
  classId: ClassId;
}

export interface PlayerStats {
  maxHp: number;
  atk: number;
  def: number;
  mag: number;
  crit: number;
  critMult: number;
  spd: number;
}

export const SAVE_KEY = 'xmas_merge_rpg_cozy_v4';
const ADULT_MODE_KEY = 'xmas_merge_adult_mode_v1';

export function hasChosenAdultMode(): boolean {
  try {
    const v = localStorage.getItem(ADULT_MODE_KEY);
    return v === '1' || v === '0';
  } catch {
    return false;
  }
}

export function isAdultMode(): boolean {
  try {
    return localStorage.getItem(ADULT_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdultMode(enabled: boolean): void {
  try {
    localStorage.setItem(ADULT_MODE_KEY, enabled ? '1' : '0');
    window.dispatchEvent(new Event('adult-mode-change'));
  } catch {
    // ignore storage errors
  }
}

export const DEFAULT_FACILITIES: Record<FacilityId, number> = {
  cabin: 1,
  gate: 1,
  forge: 0,
  shop: 0,
  tavern: 0
};

export const DEFAULT_SAVE: SaveState = {
  boardSkin: 'classic', ownedBoards: [],
  hasSave: false,
  name: 'Noel',
  raceId: 'reindeer_m',
  hairColor: HAIR_COLORS[0],
  hairStyle: 0,
  trimColor: TRIM_COLORS[0],
  classId: 'striker',
  level: 1,
  xp: 0,
  coins: 180,
  gems: 3,
  muted: false,
  seenTutorial: false,
  seenClassTut: false,
  seenCampTut: false,
  equipped: { head: 'head_beanie', outfit: 'outfit_striker', weapon: 'wpn_sword' },
  inventory: ['head_beanie', 'outfit_striker', 'wpn_sword'],
  stars: {},
  deck: DEFAULT_DECK_IDS.slice(),
  unlockedUnits: DEFAULT_DECK_IDS.slice(),
  unitLevels: Object.fromEntries(DEFAULT_DECK_IDS.map(id => [id, 1])),
  facilities: { ...DEFAULT_FACILITIES },
  activeBuffs: [],
  unitBonds: {},
  claimedQuests: [],
  questStats: { wins: 0, combos: 0 }
};

export let save: SaveState = JSON.parse(JSON.stringify(DEFAULT_SAVE));

export const ccDraft: CharCreateDraft = {
  name: '',
  raceId: 'reindeer_m',
  hairColor: HAIR_COLORS[0],
  hairStyle: 0,
  trimColor: TRIM_COLORS[0],
  classId: 'striker'
};

export const uiFlags = {
  isRecustomize: false,
  lobbyAbPreview: 0,
  invFilter: 'all' as 'all' | 'head' | 'outfit' | 'weapon',
  invSort: 'best' as 'best' | 'rarity' | 'new',
  gearDetail: false,
  forgeSlot: 'all' as 'all' | 'head' | 'outfit' | 'weapon',
  craftCan: false,
  sellFilter: 'all' as 'all' | 'monster' | 'farm' | 'forge',
  lootSort: 'value' as 'value' | 'count' | 'zone',
  selectedInvId: null as string | null,
  selectedDeckSlot: 0,
  cabinSubTab: 'hero' as 'hero' | 'deck' | 'skills' | 'runes' | 'path',
  craftSubTab: 'gear' as 'gear' | 'enhance' | 'units',
  tavernSubTab: 'recruit' as 'recruit' | 'cook' | 'quests' | 'bond',
  activeDrawer: null as FacilityId | null,
  nextStagePerk: null as string | null
};

function archiveRetiredTrip(s: SaveState) {
  if (s.expedition && s.expedition.zone > ZONE_COUNT) {
    s.archivedExpedition = s.expedition;
    s.expedition = null;
  }
}

export function setSave(next: SaveState): void {
  archiveRetiredTrip(next);
  save = next;
}

export function setCcDraft(next: CharCreateDraft): void {
  Object.assign(ccDraft, next);
}

/** The time the stored copy carried when the page was opened (account sync, PATCH 342). */
export const booted: { key?: string; at?: number } = {};

export function loadSave(): void {
  claimTab();
  watchLiveTab(() => {
    // straight back to where the player was: the village of the newest save
    const id = document.querySelector('.screen.active')?.id || '';
    if (id && id !== 'titleScreen' && id !== 'heroSelectScreen') try { sessionStorage.setItem('xmas_autoplay_v1', '1'); } catch { /* ignore */ }
    location.reload();
  });
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (booted.at === undefined) Object.assign(booted, { key: parsed.pvpId || `${parsed.name}|${parsed.classId}`, at: parsed.savedAt || 0 });
      save = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), parsed);
      if (save.name === 'โนเอล') save.name = 'Noel';
    }
  } catch {
    // ignore storage errors
  }

  if (!CLASSES[save.classId]) save.classId = 'striker';
  // Enforce fixed Reindeer gender matching the chosen class
  save.raceId = CLASSES[save.classId].raceId;

  if (typeof save.hairStyle !== 'number' || save.hairStyle < 0 || save.hairStyle > 3) save.hairStyle = 0;

  const starter = CLASSES[save.classId].starter;
  if (!save.equipped || typeof save.equipped !== 'object') {
    save.equipped = { head: starter.head, outfit: starter.outfit, weapon: starter.weapon };
  } else {
    (['head', 'outfit', 'weapon'] as const).forEach(sl => {
      if (!ITEMS[save.equipped[sl]]) save.equipped[sl] = starter[sl];
    });
  }

  if (!Array.isArray(save.inventory)) save.inventory = [];
  save.inventory = save.inventory.filter(id => !!ITEMS[id]);
  (['head', 'outfit', 'weapon'] as const).forEach(sl => {
    if (!save.inventory.includes(save.equipped[sl])) save.inventory.push(save.equipped[sl]);
  });

  // PATCH 262: a Vanguard fights with a shield. Older heroes get one, with the hammer's + and its place in the hand.
  if (save.classId === 'vanguard' && !save.shieldGift) {
    save.shieldGift = true;
    if (!save.inventory.includes('wpn_shield')) {
      save.inventory.push('wpn_shield');
      if (save.gearPlus?.wpn_hammer) { save.gearPlus.wpn_shield = save.gearPlus.wpn_hammer; delete save.gearPlus.wpn_hammer; }
      if (save.equipped.weapon === 'wpn_hammer') save.equipped.weapon = 'wpn_shield';
    }
  }

  // Sanitize 20-unit roster, unlocked list, levels, and 5-unit active deck
  if (!Array.isArray(save.unlockedUnits) || save.unlockedUnits.length < 5) {
    save.unlockedUnits = DEFAULT_DECK_IDS.slice();
  }
  save.unlockedUnits = Array.from(new Set([...DEFAULT_DECK_IDS, ...save.unlockedUnits.filter(id => !!UNIT_MAP[id])]));

  save.evolved = fixEvolved(save.evolved);
  if (!save.unitLevels || typeof save.unitLevels !== 'object') save.unitLevels = {};
  save.unlockedUnits.forEach(id => {
    if (!save.unitLevels[id] || save.unitLevels[id] < 1) save.unitLevels[id] = 1;
  });

  if (!Array.isArray(save.deck) || save.deck.length !== 5 || save.deck.some(id => !UNIT_MAP[id])) {
    save.deck = DEFAULT_DECK_IDS.slice();
  }
  if (!save.stars || typeof save.stars !== 'object') save.stars = {};
  if (!save.facilities || typeof save.facilities !== 'object') {
    save.facilities = { ...DEFAULT_FACILITIES };
  } else {
    save.facilities = Object.assign({ ...DEFAULT_FACILITIES }, save.facilities);
  }
  if (!Array.isArray(save.activeBuffs)) save.activeBuffs = [];
  if (!save.unitBonds || typeof save.unitBonds !== 'object') save.unitBonds = {};
  if (save.farm) save.farm = fixFarm(save.farm);
  if (save.tackle) save.tackle = fixTackle(save.tackle);
  if (save.stall) save.stall = fixStall(save.stall);
  if (!Array.isArray(save.claimedQuests)) save.claimedQuests = [];
  if (!save.questStats || typeof save.questStats !== 'object') save.questStats = { wins: 0, combos: 0 };
  if (!save.loot || typeof save.loot !== 'object') save.loot = {};
  if (!save.gearPlus || typeof save.gearPlus !== 'object') save.gearPlus = {};
  if (!save.gearPity || typeof save.gearPity !== 'object') save.gearPity = {};
  if (!save.bag || typeof save.bag !== 'object') save.bag = {};
  if (!save.skills || typeof save.skills !== 'object') save.skills = {};
  for (const k of ['mail', 'mailBlock', 'newsGot', 'newsRead', 'newsGone'] as const) if (save[k] && !Array.isArray(save[k])) delete save[k];
  if (save.tour && typeof save.tour !== 'object') delete save.tour;
  // Old clears must play the ending in the village, not silently mark it seen.
  if ((save.stars[15] || 0) > 0) save.clearedCampaign = true;
  save.endingSeen = save.endingSeen === true;
  save.hardUnlocked = save.endingSeen && save.hardUnlocked === true;
  const cleared = save.hardCleared;
  save.hardCleared = {};
  for (let z = 1; z <= CATALOG_SIZE; z++) if (cleared?.[z] === true && save.hardUnlocked) save.hardCleared[z] = true;
  if (!Number.isSafeInteger(save.towerBest) || (save.towerBest ?? 0) < 0) save.towerBest = 0;
  save.formSkills = fixNodes(save.formSkills, save.level);
  save.runes = equippedRunes(save.runes, save.towerBest).map(r => r.id);
  const hellCleared = save.hellCleared;
  save.hellCleared = {};
  for (let z = 1; z <= CATALOG_SIZE; z++) if (hellCleared?.[z] === true && save.hardCleared[z] && (z === 1 || save.hellCleared[z - 1])) save.hellCleared[z] = true;
  const selected = save.zoneDifficulty;
  save.zoneDifficulty = {};
  for (let z = 1; z <= CATALOG_SIZE; z++) save.zoneDifficulty[z] = save.hardUnlocked ? normalizeDifficulty(selected?.[z]) : 'normal';
  archiveRetiredTrip(save);
  if (save.expedition) save.expedition.difficulty = save.hardUnlocked ? normalizeDifficulty(save.expedition.difficulty) : 'normal';
  if (save.expedition?.difficulty === 'hell' && (!save.hardCleared[save.expedition.zone] || (save.expedition.zone !== 1 && !save.hellCleared[save.expedition.zone - 1]))) delete save.expedition;
  if (save.hardUnlocked) checkClassUnlocks();
}

const UNLOCK_KEY = 'xmas_merge_rpg_class_unlocks_v1';

/** Hidden classes: shown as a silhouette in class select until the condition has been met once (on any save). */
export const CLASS_UNLOCKS: Record<string, { label: string; need: number; progress: () => number }> = {
  postgame_slot: {
    label: 'Complete the main story',
    need: 1,
    progress: () => save.hardUnlocked ? 1 : 0
  },
  archer: {
    label: 'Hold 10,000 coins at once',
    need: 10000,
    progress: () => save.peakCoins || 0
  },
  scythe: {
    label: 'Upgrade Cabin + Forge + Tavern to a combined level of 20 (max 24)',
    need: 20,
    progress: () => (save.facilities?.cabin || 1) + (save.facilities?.forge || 0) + (save.facilities?.tavern || 0)
  }
};

export function getUnlockedClasses(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(UNLOCK_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function isClassUnlocked(id: string): boolean {
  return dev.sandbox || !CLASS_UNLOCKS[id] || getUnlockedClasses().includes(id);
}

export function checkClassUnlocks(): string[] {
  if (dev.sandbox) return [];
  const have = getUnlockedClasses();
  const fresh: string[] = [];
  for (const [id, rule] of Object.entries(CLASS_UNLOCKS)) {
    if (!have.includes(id) && rule.progress() >= rule.need) fresh.push(id);
  }
  if (fresh.length) {
    try { localStorage.setItem(UNLOCK_KEY, JSON.stringify([...have, ...fresh])); } catch { /* ignore */ }
  }
  return fresh;
}

/** DEV sandbox (PATCH 213): while on, nothing is written to the device, the roster or the account. `god` = invincible (never in PvP). */
/** ULT gauge carried from fight to fight until the hero is back in the village (PATCH 261, user). */
export const outing = { ult: 0 };
/** `bot` = the full bot is playing (on a made-up hero in the sandbox, or on the real one). */
export const dev: { sandbox: boolean; god: boolean; training: boolean; glow?: number; auto?: boolean; bot?: boolean; botZone?: number; /** the Ice Mage's high-class look, for the owner to see */ form?: 'witch' | 'sage'; /** high class: keep the class's own ULT */ oldUlt?: boolean } = { sandbox: false, god: false, training: false };

export function persistSave(): void {
  if (dev.sandbox || !liveTab()) return;
  if (save.coins > (save.peakCoins || 0)) save.peakCoins = save.coins;
  const unlockedNow = checkClassUnlocks();
  if (unlockedNow.length) {
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('class-unlocked', { detail: unlockedNow })), 0);
  }
  save.savedAt = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

export function xpToNext(lv: number): number {
  return 60 + (lv - 1) * 45;
}

export function getPlayerStats(pvp = false): PlayerStats {
  const limit = pvp ? BASE_FACILITY_LV : MAX_FACILITY_LV;
  const cls = CLASSES[save.classId] || CLASSES.striker;
  const lv = save.level || 1;
  const cabinLv = Math.max(1, Math.min(limit, save.facilities?.cabin || 1));
  const forgeLv = Math.max(0, Math.min(limit, save.facilities?.forge || 0));
  const tavernLv = Math.max(0, Math.min(limit, save.facilities?.tavern || 0));

  const cabinHpTable = [0, 0, 25, 55, 90, 130, 175, 225, 290, 365, 450];
  const cabinDefTable = [0, 0, 0, 2, 4, 7, 10, 14, 18, 23, 29];
  const cabinSpdTable = [0, 0, 0, 0, 0, 0, 1.0, 1.8, 2.5, 3, 3.5];
  const forgeAtkTable = [0, 0, 3, 5, 8, 14, 21, 28, 38, 46, 55];
  const forgeMagTable = [0, 0, 0, 0, 0, 7, 12, 18, 25, 32, 40];
  const tavernCritTable = [0, 0, 0, 2, 5, 8, 11, 14, 18, 20, 22];

  let maxHp = 95 + cls.bars.hp * 10 + (lv - 1) * 14 + cabinHpTable[cabinLv];
  let atk = 8 + cls.bars.atk * 2 + (lv - 1) * 3 + forgeAtkTable[forgeLv];
  let def = 2 + cls.bars.def + (lv - 1) + cabinDefTable[cabinLv];
  let mag = 4 + cls.bars.mag * 2 + (lv - 1) * 2 + forgeMagTable[forgeLv];
  let crit = cls.baseCrit + tavernCritTable[tavernLv];
  let spd = cls.baseSpd + (lv - 1) * 0.6 + cabinSpdTable[cabinLv];

  (['head', 'outfit', 'weapon'] as const).forEach(sl => {
    const it = ITEMS[save.equipped[sl]];
    if (it) {
      const m = plusMult(Math.min(pvp ? BASE_PLUS : MAX_PLUS, save.gearPlus?.[it.id] || 0));
      maxHp += Math.round((it.hp || 0) * m);
      atk += Math.round((it.atk || 0) * m);
      def += Math.round((it.def || 0) * m);
      mag += Math.round((it.mag || 0) * m);
      crit += Math.round((it.crit || 0) * m);
      spd += (it.spd || 0) * m;
    }
  });

  // Krampus' Pact set (2+ pieces, cursed): max HP -25%, ATK / MAG +30%
  const pact = (['head', 'outfit', 'weapon'] as const).filter(sl => ITEMS[save.equipped[sl]]?.set === 'krampus').length;
  if (pact >= 2) {
    maxHp = Math.round(maxHp * 0.75);
    atk = Math.round(atk * 1.3);
    mag = Math.round(mag * 1.3);
  }

  if (!pvp) for (const rune of equippedRunes(save.runes, save.towerBest)) {
    switch (rune.id) {
      case 'fang': atk += 12; break;
      case 'star': mag += 12; break;
      case 'ward': def += 8; break;
      case 'gale': spd += 2; break;
      case 'eye': crit += 5; break;
      case 'crown': atk += 8; mag += 8; break;
    }
  }
  if (!pvp) maxHp = Math.round(maxHp * (1 + (farmHelp(save.farm).hp + dollHelp(save).hp) / 100));
  // Skill-tree passives

  return { maxHp, atk, def, mag, crit: Math.min(88, crit), critMult: cls.critMult + (save.classId === 'archer' ? hawkCrit(artRank(save.skills, 'archer')) : 0), spd: Math.round(spd * 10) / 10 };
}
