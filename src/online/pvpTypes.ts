import type { BossIntent, StageDef } from '../data/itemsAndStages';
import { CLASSES, type ClassId, type RaceId } from '../data/racesAndClasses';
import { DEFAULT_DECK_IDS, getUnitById, getUnitPower } from '../data/units';
import { getPlayerStats, persistSave, save } from '../state/saveStore';

export interface PvpHeroProfile {
  id: string;
  name: string;
  classId: ClassId;
  raceId: RaceId;
  hairColor: string;
  hairStyle: number;
  trimColor: string;
  level: number;
  equipped: {
    head: string;
    outfit: string;
    weapon: string;
  };
  stats: {
    maxHp: number;
    atk: number;
    def: number;
    mag: number;
    crit: number;
    spd: number;
  };
  deck?: string[];
  deckLevels?: Record<string, number>;
  deckPower: number;
  powerScore: number;
  rating: number;
  wins: number;
  losses: number;
  starsTotal: number;
  isBot?: boolean;
  updatedAt: string;
}

export function getProfileDeck(p: PvpHeroProfile): string[] {
  if (Array.isArray(p.deck) && p.deck.length === 5) return p.deck;
  return DEFAULT_DECK_IDS.slice();
}

export function ensurePlayerPvpId(): string {
  if (!save.pvpId) {
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    save.pvpId = `RD-${Date.now().toString(36).toUpperCase()}-${rand}`;
    if (typeof save.pvpRating !== 'number') save.pvpRating = 1000;
    if (typeof save.pvpWins !== 'number') save.pvpWins = 0;
    if (typeof save.pvpLosses !== 'number') save.pvpLosses = 0;
    if (typeof save.pvpStreak !== 'number') save.pvpStreak = 0;
    persistSave();
  }
  return save.pvpId;
}

export function computeDeckPower(): number {
  let sum = 0;
  for (const uid of save.deck) {
    const u = getUnitById(uid);
    const lv = save.unitLevels?.[uid] || 1;
    sum += getUnitPower(u, lv);
  }
  return Math.round(sum);
}

export function computePowerScore(
  stats: { maxHp: number; atk: number; def: number; mag: number; crit: number; spd: number },
  deckPower: number,
  level: number
): number {
  return Math.round(
    stats.maxHp * 1.1 +
      stats.atk * 9 +
      stats.def * 7 +
      stats.mag * 7 +
      stats.crit * 4 +
      stats.spd * 12 +
      deckPower * 2.5 +
      level * 25
  );
}

export function buildLocalPlayerProfile(): PvpHeroProfile {
  const id = ensurePlayerPvpId();
  const st = getPlayerStats();
  const deckPower = computeDeckPower();
  const starsTotal = Object.values(save.stars || {}).reduce((acc, v) => acc + v, 0);
  const stats = {
    maxHp: st.maxHp,
    atk: st.atk,
    def: st.def,
    mag: st.mag,
    crit: st.crit,
    spd: st.spd
  };
  const deck = save.deck.slice(0, 5);
  const deckLevels: Record<string, number> = {};
  for (const uid of deck) {
    deckLevels[uid] = save.unitLevels?.[uid] || 1;
  }

  return {
    id,
    name: save.name || 'โนเอล',
    classId: save.classId,
    raceId: CLASSES[save.classId]?.raceId || 'reindeer_m',
    hairColor: save.hairColor,
    hairStyle: save.hairStyle || 0,
    trimColor: save.trimColor,
    level: save.level || 1,
    equipped: { ...save.equipped },
    stats,
    deck,
    deckLevels,
    deckPower,
    powerScore: computePowerScore(stats, deckPower, save.level || 1),
    rating: typeof save.pvpRating === 'number' ? save.pvpRating : 1000,
    wins: save.pvpWins || 0,
    losses: save.pvpLosses || 0,
    starsTotal,
    isBot: false,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Converts any player's PvP snapshot into an AI-driven StageDef for our ATB puzzle battle engine.
 * Each of the 4 classes has its own distinct AI fighting style!
 */
export function pvpProfileToStageDef(opp: PvpHeroProfile): StageDef {
  const scaledHp = Math.max(1350, Math.round(opp.stats.maxHp * 6.0 + opp.deckPower * 2.8 + opp.level * 75));
  const baseAtk = Math.max(16, Math.round(opp.stats.atk * 0.52 + opp.stats.mag * 0.25 + opp.level * 1.2));
  const atbSpeed = Math.min(15.2, Math.max(8.4, 7.6 + opp.stats.spd * 0.28 + opp.level * 0.14));
  const zone = Math.min(5, Math.max(1, Math.ceil(opp.level / 3)));

  let intents: BossIntent[];
  let lines: string[];

  switch (opp.classId) {
    case 'vanguard':
      intents = [
        { type: 'shield', label: 'โล่ปราการเหมันต์', value: Math.round(scaledHp * 0.09) },
        { type: 'attack', label: 'ฟาดค้อนศึกพาสเทล', value: baseAtk },
        { type: 'hazard', label: 'โยนสิ่งกีดขวางสนาม', value: 2 },
        { type: 'heavy', label: 'Gift Smash ทุบหนัก!', value: Math.round(baseAtk * 1.45) }
      ];
      lines = ['เกราะข้าไม่สะเทือนหรอก!', 'โห... โล่เริ่มร้าวแล้ว!', 'ฝีมือไม่เบาเลยนี่!'];
      break;
    case 'frost':
      intents = [
        { type: 'hazard', label: 'พายุหิมะ + สโลว์', value: 2 },
        { type: 'attack', label: 'ศรผลึกน้ำแข็ง', value: Math.round(baseAtk * 1.05) },
        { type: 'shield', label: 'ม่านกระจกน้ำแข็ง', value: Math.round(scaledHp * 0.08) },
        { type: 'heavy', label: 'Frozen Time ระเบิดเวท!', value: Math.round(baseAtk * 1.5) }
      ];
      lines = ['จงแข็งค้างไปซะ!', 'ชุดคลุมข้าขาดหมดแล้ว!', 'เวทของเจ้าร้อนแรงจริง!'];
      break;
    case 'cleric':
      intents = [
        { type: 'attack', label: 'ฟาดคทากระดิ่งดาว', value: Math.round(baseAtk * 0.92) },
        { type: 'heal', label: 'Warm Milk ฟื้นพลัง', value: Math.round(scaledHp * 0.085) },
        { type: 'shield', label: 'พรคุ้มครองแห่งบาริสต้า', value: Math.round(scaledHp * 0.08) },
        { type: 'heavy', label: 'ระฆังศักดิ์สิทธิ์!', value: Math.round(baseAtk * 1.38) }
      ];
      lines = ['รับโกโก้อุ่นๆ ไปก่อนนะ!', 'ว้าย ชุดบาริสต้าขาดแล้ว!', 'ไม่ยอมแพ้ง่ายๆ หรอก!'];
      break;
    case 'striker':
    default:
      intents = [
        { type: 'attack', label: 'ฟันดาบเร็วเรนเดียร์', value: Math.round(baseAtk * 1.05) },
        { type: 'attack', label: 'คอมโบพุ่งแทง', value: Math.round(baseAtk * 1.15) },
        { type: 'hazard', label: 'เขวี้ยงระเบิดดาว', value: 2 },
        { type: 'heavy', label: 'Dash Rush ฟันเต็มแรง!', value: Math.round(baseAtk * 1.55) }
      ];
      lines = ['ตามความเร็วข้าทันไหม!', 'โอ๊ย เกราะแตกแล้ว!', 'มาตัดสินกันในดาบนี้!'];
      break;
  }

  return {
    id: 900,
    zone,
    isBoss: true,
    boss: `${opp.name} (LV.${opp.level})`,
    type: 'ginger',
    hp: scaledHp,
    atk: baseAtk,
    atbSpeed,
    iceDrops: zone >= 4 ? 2 : 1,
    coins: 70 + opp.level * 14,
    gems: opp.rating >= (save.pvpRating || 1000) ? 1 : 0,
    xp: 45 + opp.level * 8,
    lines,
    intents
  };
}

/**
 * Standard ELO rating delta calculator.
 */
export function calcEloDelta(myRating: number, oppRating: number, didWin: boolean): number {
  const expected = 1 / (1 + Math.pow(10, (oppRating - myRating) / 400));
  const k = 28;
  const raw = Math.round(k * ((didWin ? 1 : 0) - expected));
  if (didWin) return Math.max(10, Math.min(34, raw));
  return Math.min(-6, Math.max(-22, raw));
}
