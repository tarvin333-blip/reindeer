export type FacilityId = 'cabin' | 'forge' | 'shop' | 'tavern' | 'gate';

export const MAX_FACILITY_LV = 10;
export const BASE_FACILITY_LV = 8;

export function facilityLimit(s: {hardUnlocked?: boolean; hardCleared?: Record<number, boolean>; hellCleared?: Record<number, boolean>}): number {
  if (!s.hardUnlocked || !s.hardCleared?.[1]) return BASE_FACILITY_LV;
  return s.hellCleared?.[1] ? MAX_FACILITY_LV : 9;
}

export interface FacilityDef {
  id: FacilityId;
  name: string;
  en: string;
  desc: string;
  x: number; // Position in 240x320 pixel camp world
  y: number;
  doorX: number;
  doorY: number;
  unlockCost: number; // 0 = unlocked from start
  upgradeCosts: [number, number, number, number, number, number, number, number, number]; // Lv1->2 ... Lv9->10
  levelPerks: [string, string, string, string, string, string, string, string, string, string];
}

export interface ShopConsumableDef {
  id: string;
  name: string;
  desc: string;
  costCoins: number;
  minShopLv: number;
  type: 'buff' | 'gem' | 'gem3' | 'heal' | 'pack' | 'meal';
  postKrampus?: boolean;
  icon?: string;
  contents?: { bag?: Record<string, number>; loot?: Record<string, number>; bait?: number };
  /** Only for heroes who have a farm. */
  farm?: boolean;
  /** heal items: fraction of max HP restored when used from the bag */
  heal?: number;
}

export const CAMP_W = 240;
export const CAMP_H = 320;

export const FACILITIES: Record<FacilityId, FacilityDef> = {
  gate: {
    id: 'gate',
    name: 'World Gate',
    en: 'WORLD GATE',
    desc: 'Set out for stages to farm coins, gems and XP',
    x: 120,
    y: 72,
    doorX: 120,
    doorY: 102,
    unlockCost: 0,
    upgradeCosts: [120, 220, 360, 540, 780, 1100, 1550, 3200, 5900],
    levelPerks: [
      'Opens stage routes 1–15',
      'Stage coins +15% • XP +10%',
      'Stage coins +30% • XP +20%',
      'Coins +45% • XP +30% • Better gem drop chance!',
      'Coins +60% • XP +45% • Start fights with strike charge +8%',
      'Coins +80% • XP +60% • Start fights with strike charge +14%',
      'Coins +100% • XP +80% • Start fights with strike charge +20%',
      '★ Winter Dimension Gate: Coins x2.25 • XP x2 • Start fights with strike charge +28%',
      'Coins x2.4 • XP x2.15',
      'Coins x2.6 • XP x2.3'
    ]
  },
  cabin: {
    id: 'cabin',
    name: 'Our Cabin',
    en: 'MY CABIN',
    desc: 'Equip 3 slots, rename your hero, and set your 5-unit team',
    x: 50,
    y: 112,
    doorX: 68,
    doorY: 146,
    unlockCost: 0,
    upgradeCosts: [100, 190, 320, 490, 720, 1020, 1450, 3000, 5500],
    levelPerks: [
      'Store gear + 5-slot Deck',
      'Max HP +25',
      'Max HP +55 • DEF +2',
      'Max HP +90 • DEF +4 • ULT starts at 10%',
      'Max HP +130 • DEF +7 • ULT starts at 15%',
      'Max HP +175 • DEF +10 • SPD +1.0 • ULT starts at 20%',
      'Max HP +225 • DEF +14 • SPD +1.8 • ULT starts at 28%',
      '★ Max HP +290 • DEF +18 • SPD +2.5 • ULT starts at 35%',
      'HP +365 • DEF +23 • SPD +3',
      'HP +450 • DEF +29 • SPD +3.5'
    ]
  },
  forge: {
    id: 'forge',
    name: 'Forge',
    en: 'FORGE',
    desc: 'Craft pastel gear and upgrade units up to LV.8',
    x: 187,
    y: 112,
    doorX: 168,
    doorY: 146,
    unlockCost: 60,
    upgradeCosts: [130, 240, 390, 580, 840, 1180, 1650, 3500, 6500],
    levelPerks: [
      'Craft basic gear • Upgrade units to LV.2',
      'Unlocks rare gear • Units up to LV.3 • ATK +3',
      'Units up to LV.4 (unlocks Rank ★) • Upgrade cost -6%',
      'Units up to LV.5 • ATK +8 • Upgrade cost -12%',
      'Units up to LV.6 (unlocks Rank ★★) • ATK +14 • MAG +7 • Upgrade cost -18%',
      'Units up to LV.7 • ATK +21 • MAG +12 • Upgrade cost -24%',
      'Units up to LV.8 (MAX 👑) • ATK +28 • MAG +18 • Upgrade cost -30%',
      '★ Legendary Furnace: Unit power +15% • ATK +38 • MAG +25 • Upgrade cost -35%',
      'Enhance to +12 • ATK +46 • MAG +32',
      '+15 / Tower +18 • ATK +55 • MAG +40'
    ]
  },
  shop: {
    id: 'shop',
    name: 'Item Shop',
    en: 'ITEM SHOP',
    desc: 'Buy pre-fight buffs, trade gems, and unlock rare goods as the shop levels up',
    x: 50,
    y: 230,
    doorX: 70,
    doorY: 266,
    unlockCost: 80,
    upgradeCosts: [140, 250, 410, 610, 880, 1220, 1700, 3100, 5700],
    levelPerks: [
      'Sells Warm Cocoa & Strike Haste Potion',
      'Adds Crit Tonic & Gem Exchange (x1)',
      'New: Golden Reindeer Blessing',
      'Prices -10% • New: Snow Crystal Shield',
      'Prices -15% • New: North Star Frenzy Potion',
      'Prices -20% • New: Snow Gem Chest',
      'Prices -25% • New: Divine Reindeer Elixir',
      '★ Prices -35% • Every buff adds +30 shield',
      'Prices -38% • Loot sales +45%',
      'Prices -40% • Loot sales +50%'
    ]
  },
  tavern: {
    id: 'tavern',
    name: 'Reindeer Tavern',
    en: 'TAVERN',
    desc: 'Recruit new units from 20 types, build bonds, and take tavern quests',
    x: 190,
    y: 227,
    doorX: 168,
    doorY: 264,
    unlockCost: 100,
    upgradeCosts: [150, 270, 430, 640, 920, 1280, 1780, 3300, 6000],
    levelPerks: [
      'Recruit new units & tavern quests',
      'Recruit cost -10% • Bond XP +15%',
      'Recruit cost -15% • Bond XP +30% • CRIT +2%',
      'Recruit cost -20% • Bond XP +45% • CRIT +5%',
      'Recruit cost -25% • Bond XP +60% • CRIT +8%',
      'Recruit cost -30% • Bond XP +80% • CRIT +11%',
      'Recruit cost -35% • Bond XP +100% • CRIT +14%',
      '★ Legendary Tavern: Recruit cost -40% • Bond x2.2 • CRIT +18% • Win bonus +25\u00a0G',
      'Recruit -43% • Bond x2.5 • CRIT +20%',
      'Recruit -46% • Bond x2.8 • CRIT +22%'
    ]
  }
};

export function getForgeMaxUnitLv(forgeLv: number): number {
  if (forgeLv <= 0) return 1;
  return Math.min(8, forgeLv + 1);
}

export function getForgeDiscountMult(forgeLv: number): number {
  const table = [1, 1, 1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.65];
  return table[Math.max(0, Math.min(8, forgeLv))] ?? 1;
}

export function getShopDiscountMult(shopLv: number): number {
  const table = [1, 1, 1, 1, 0.9, 0.85, 0.8, 0.75, 0.65, 0.62, 0.60];
  return table[Math.max(0, Math.min(MAX_FACILITY_LV, shopLv))] ?? 1;
}

export function getTavernRecruitDiscountMult(tavernLv: number): number {
  const table = [1, 1, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.57, 0.54];
  return table[Math.max(0, Math.min(MAX_FACILITY_LV, tavernLv))] ?? 1;
}

export function getTavernBondXpMult(tavernLv: number): number {
  const table = [1, 1, 1.15, 1.3, 1.45, 1.6, 1.8, 2.0, 2.2, 2.5, 2.8];
  return table[Math.max(0, Math.min(MAX_FACILITY_LV, tavernLv))] ?? 1;
}

export function getGateRewardMults(gateLv: number): { coin: number; xp: number; startAtb: number } {
  const coins = [1, 1, 1.15, 1.3, 1.45, 1.6, 1.8, 2.0, 2.25, 2.4, 2.6];
  const xps = [1, 1, 1.1, 1.2, 1.3, 1.45, 1.6, 1.8, 2.0, 2.15, 2.3];
  const atbs = [0, 0, 0, 0, 0, 8, 14, 20, 28, 28, 28];
  const lv = Math.max(1, Math.min(MAX_FACILITY_LV, gateLv || 1));
  return { coin: coins[lv], xp: xps[lv], startAtb: atbs[lv] };
}

export const FACILITY_LIST: FacilityDef[] = [
  FACILITIES.cabin,
  FACILITIES.shop,
  FACILITIES.forge,
  FACILITIES.tavern,
  FACILITIES.gate
];

export const SHOP_CONSUMABLES: ShopConsumableDef[] = [
  {
    id: 'heal_soup',
    name: 'Berry Soup',
    desc: 'Use from the bag: restore 40% HP (great in the Wilds)',
    costCoins: 30,
    minShopLv: 1,
    type: 'heal',
    heal: 0.4
  },
  {
    id: 'buff_cocoa',
    name: 'Pastel Warm Cocoa',
    desc: 'Start the next stage with ULT gauge +35% and +25 DEF shield',
    costCoins: 40,
    minShopLv: 1,
    type: 'buff'
  },
  {
    id: 'buff_haste',
    name: 'Strike Haste Potion',
    desc: 'Start the next stage with HASTE (+35% strike charge speed) for 8 seconds',
    costCoins: 55,
    minShopLv: 1,
    type: 'buff'
  },
  {
    id: 'buff_crit',
    name: 'Crit Tonic',
    desc: 'Crit chance +15% for the whole next stage',
    costCoins: 75,
    minShopLv: 2,
    type: 'buff'
  },
  {
    id: 'buy_gem',
    name: 'Snow Gem (x1)',
    desc: 'Trade coins for +1 gem used to craft rare weapons',
    costCoins: 95,
    minShopLv: 2,
    type: 'gem'
  },
  {
    id: 'buff_royal',
    name: 'Golden Reindeer Blessing',
    desc: 'ATK +20% • +40 DEF shield • HASTE 10s in the next stage!',
    costCoins: 120,
    minShopLv: 3,
    type: 'buff'
  },
  {
    id: 'buff_aegis',
    name: 'Snow Crystal Shield',
    desc: 'Start the next stage with a +65 DEF crystal shield to block boss ultimates!',
    costCoins: 145,
    minShopLv: 4,
    type: 'buff'
  },
  {
    id: 'buff_starfury',
    name: 'North Star Frenzy Potion',
    desc: 'ATK +30% • MAG +30% • CRIT +10% for the whole next stage!',
    costCoins: 185,
    minShopLv: 5,
    type: 'buff'
  },
  {
    id: 'buy_gem3',
    name: 'Snow Gem Chest (x3)',
    desc: 'Trade for 3 gems at a great price!',
    costCoins: 240,
    minShopLv: 6,
    type: 'gem3'
  },
  {
    id: 'heal_stew',
    name: 'Reindeer Hot Pot',
    desc: 'Use from the bag: restore ALL HP',
    costCoins: 80,
    minShopLv: 3,
    type: 'heal',
    heal: 1
  },
  {
    id: 'buff_elixir',
    name: 'Divine Reindeer Elixir',
    desc: 'Start the stage with the ULT gauge at 100% + 50 shield + HASTE!',
    costCoins: 260,
    minShopLv: 7,
    type: 'buff'
  },
  { id: 'farm_compost', name: 'Compost Sack', minShopLv: 1, farm: true, type: 'pack', icon: 'compost',
    desc: '3 Compost for your FARM: +50% growth and a bigger harvest for 3 crops.', costCoins: 45, contents: { loot: { compost: 3 } } },
  { id: 'farm_bait', name: 'Bait Box', minShopLv: 2, farm: true, type: 'pack', icon: 'baitbox',
    desc: '3 bait for your FISHING POND, for those who cannot wait for the next fight.', costCoins: 60, contents: { bait: 3 } },
  { id: 'pack_expedition', name: 'Expedition Supply Pack', minShopLv: 6, postKrampus: true, type: 'pack', icon: 'supply_pack',
    desc: '3 Berry Soups + 2 Warm Cocoas. Supplies go straight to your Bag.', costCoins: 145,
    contents: { bag: { heal_soup: 3, buff_cocoa: 2 } } },
  { id: 'heal_glacier', name: 'Glacier Recovery Potion', minShopLv: 7, postKrampus: true, type: 'heal', icon: 'glacier_potion',
    desc: 'Use from the Bag: restore 70% of max HP.', costCoins: 50, heal: 0.7 },
  { id: 'pack_boss', name: 'Boss Preparation Pack', minShopLv: 8, postKrampus: true, type: 'pack', icon: 'boss_pack',
    desc: '1 Snow Crystal Shield + 1 North Star Frenzy Potion + 1 Divine Reindeer Elixir. Arm each from your Bag.', costCoins: 520,
    contents: { bag: { buff_aegis: 1, buff_starfury: 1, buff_elixir: 1 } } },
  { id: 'pack_feast', name: 'Royal Winter Feast', minShopLv: 9, postKrampus: true, type: 'pack', icon: 'royal_feast',
    desc: '2 Reindeer Hot Pots + 1 Golden Reindeer Blessing. Heals and buffs remain separate.', costCoins: 240,
    contents: { bag: { heal_stew: 2, buff_royal: 1 } } },
  { id: 'pack_smith', name: 'Master Smith Pack', minShopLv: 10, postKrampus: true, type: 'pack', icon: 'smith_pack',
    desc: '10 Enhance Stones, sent directly to Forge materials. Star Fragments are earned by playing.', costCoins: 900,
    contents: { loot: { enh_stone: 10 } } }
];
