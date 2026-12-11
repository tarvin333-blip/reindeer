export type EquipSlot = 'head' | 'outfit' | 'weapon';

export interface ItemDef {
  id: string;
  slot: EquipSlot;
  name: string;
  hp: number;
  atk: number;
  def: number;
  mag: number;
  crit: number;
  spd?: number;
  cost?: { coins: number; gems: number };
}

export type BossIntentType = 'attack' | 'heavy' | 'heal' | 'hazard' | 'shield';

export interface BossIntent {
  type: BossIntentType;
  label: string;
  value: number;
}

export interface StageDef {
  id: number;
  boss: string;
  type: 'ginger' | 'snowman' | 'yeti' | 'krampus';
  hp: number;
  atk: number;
  atbSpeed: number; // % of Boss ATB filled per second (gentle early, faster late!)
  iceDrops: number;
  coins: number;
  gems: number;
  xp: number;
  lines: string[];
  intents: BossIntent[];
}

export interface BattlePerkContext {
  playerAtk: number;
  playerCrit: number;
  playerShield: number;
  playerSpd: number;
}

export interface PerkDef {
  id: string;
  label: string;
  apply: (b: BattlePerkContext) => void;
}

export const ITEMS: Record<string, ItemDef> = {
  // Head (หัว / หมวก)
  head_beanie: { id: 'head_beanie', slot: 'head', name: 'หมวกไหมพรมซานต้า', hp: 16, atk: 5, def: 2, mag: 0, crit: 4, spd: 1 },
  head_helm:   { id: 'head_helm',   slot: 'head', name: 'หมวกเกราะพาสเทล',  hp: 32, atk: 2, def: 9, mag: 0, crit: 2, spd: 0 },
  head_wizard: { id: 'head_wizard', slot: 'head', name: 'หมวกจอมเวทหิมะ',   hp: 14, atk: 2, def: 2, mag: 10, crit: 5, spd: 1 },
  head_hood:   { id: 'head_hood',   slot: 'head', name: 'ฮู้ดบาริสต้าเอลฟ์', hp: 24, atk: 1, def: 4, mag: 7, crit: 3, spd: 2 },
  head_crown:  { id: 'head_crown',  slot: 'head', name: 'มงกุฎกวางทองคำ',    hp: 55, atk: 12, def: 8, mag: 10, crit: 10, spd: 3, cost: { coins: 180, gems: 3 } },
  head_antler: { id: 'head_antler', slot: 'head', name: 'มงกุฎเขากวางเบอร์รี่', hp: 42, atk: 14, def: 5, mag: 6, crit: 12, spd: 4, cost: { coins: 230, gems: 4 } },

  // Outfits (ตัว / เสื้อกางเกง)
  outfit_striker:  { id: 'outfit_striker',  slot: 'outfit', name: 'ชุดโค้ตเบอร์รี่',    hp: 26, atk: 7, def: 3, mag: 0, crit: 4, spd: 2 },
  outfit_vanguard: { id: 'outfit_vanguard', slot: 'outfit', name: 'เกราะอัศวินลาเวนเดอร์', hp: 52, atk: 3, def: 11, mag: 0, crit: 1, spd: 0 },
  outfit_frost:    { id: 'outfit_frost',    slot: 'outfit', name: 'ชุดคลุมจอมเวทฟ้า',    hp: 24, atk: 2, def: 3, mag: 11, crit: 4, spd: 1 },
  outfit_cleric:   { id: 'outfit_cleric',   slot: 'outfit', name: 'ชุดบาริสต้าเสจ',      hp: 40, atk: 1, def: 6, mag: 9, crit: 3, spd: 1 },
  outfit_apron:    { id: 'outfit_apron',    slot: 'outfit', name: 'ชุดผ้ากันเปื้อนเชฟ',   hp: 68, atk: 14, def: 8, mag: 8, crit: 8, spd: 3, cost: { coins: 220, gems: 4 } },
  outfit_yukata:   { id: 'outfit_yukata',   slot: 'outfit', name: 'ชุดยูกาตะรับปีใหม่',   hp: 84, atk: 18, def: 10, mag: 12, crit: 11, spd: 4, cost: { coins: 310, gems: 5 } },

  // Weapons (มือ / อาวุธ)
  wpn_sword:     { id: 'wpn_sword',     slot: 'weapon', name: 'ดาบเงินโกร่งทอง',    hp: 4,  atk: 12, def: 1, mag: 1, crit: 8, spd: 2 },
  wpn_hammer:    { id: 'wpn_hammer',    slot: 'weapon', name: 'ค้อนศึกพาสเทล',      hp: 18, atk: 10, def: 5, mag: 0, crit: 5, spd: 0 },
  wpn_icestaff:  { id: 'wpn_icestaff',  slot: 'weapon', name: 'คทาผลึกน้ำแข็ง',     hp: 4,  atk: 6,  def: 1, mag: 14, crit: 8, spd: 1 },
  wpn_bellwand:  { id: 'wpn_bellwand',  slot: 'weapon', name: 'คทากระดิ่งดาวทอง',   hp: 14, atk: 5,  def: 2, mag: 12, crit: 5, spd: 2 },
  wpn_candygs:   { id: 'wpn_candygs',   slot: 'weapon', name: 'ดาบใหญ่ลูกกวาด',     hp: 18, atk: 20, def: 3, mag: 6, crit: 14, spd: 2, cost: { coins: 240, gems: 4 } },
  wpn_krampaxe:  { id: 'wpn_krampaxe',  slot: 'weapon', name: 'ขวานแครมปัสพาสเทล',  hp: 26, atk: 28, def: 5, mag: 8, crit: 18, spd: 3, cost: { coins: 340, gems: 6 } }
};

export const STAGES: StageDef[] = [
  {
    id: 1,
    boss: 'ขุนพลขนมปังขิง',
    type: 'ginger',
    hp: 240,
    atk: 14,
    atbSpeed: 8.2, // Gentle (~12s per boss turn)
    iceDrops: 1,
    coins: 85,
    gems: 1,
    xp: 55,
    lines: ['อย่ากินแขนข้า!', 'ไอซิ่งแตกหมดแล้ว!', 'กรอบเกินไปแล้วนะ!'],
    intents: [
      { type: 'attack', label: 'ตีปกติ', value: 14 },
      { type: 'hazard', label: 'ปาสิ่งกีดขวาง', value: 2 },
      { type: 'heavy',  label: 'ทุบขนมปังหนัก', value: 22 },
      { type: 'heal',   label: 'กินไอซิ่งฮีล', value: 30 }
    ]
  },
  {
    id: 2,
    boss: 'ราชาตุ๊กตาหิมะ',
    type: 'snowman',
    hp: 340,
    atk: 19,
    atbSpeed: 10.2, // Moderate (~9.8s)
    iceDrops: 1,
    coins: 125,
    gems: 2,
    xp: 85,
    lines: ['หิมะนี้แข็งแกร่งนัก!', 'ผ้าพันคอหลุดแล้ว!', 'หมวกข้าปลิวไปแล้ว!'],
    intents: [
      { type: 'attack', label: 'ปาหิมะอัด', value: 19 },
      { type: 'shield', label: 'กางเกราะหิมะ', value: 32 },
      { type: 'hazard', label: 'พายุน้ำแข็ง + สโลว์', value: 2 },
      { type: 'heavy',  label: 'หิมะถล่ม!', value: 29 }
    ]
  },
  {
    id: 3,
    boss: 'เยติผู้เฝ้าหอคอย',
    type: 'yeti',
    hp: 460,
    atk: 24,
    atbSpeed: 12.2, // Brisk (~8.2s)
    iceDrops: 2,
    coins: 175,
    gems: 2,
    xp: 120,
    lines: ['โฮกก! หนาวจับใจ!', 'เสื้อคลุมขาดหมดแล้ว!', 'ขนฟูหมดสภาพแล้ว!'],
    intents: [
      { type: 'heavy',  label: 'กรงเล็บเยติ', value: 32 },
      { type: 'hazard', label: 'คำสาป + หินน้ำแข็ง', value: 2 },
      { type: 'heal',   label: 'คำรามฟื้นฟู', value: 55 },
      { type: 'attack', label: 'ฟาดแขนยักษ์', value: 24 }
    ]
  },
  {
    id: 4,
    boss: 'จักรพรรดิแครมปัส',
    type: 'krampus',
    hp: 620,
    atk: 30,
    atbSpeed: 14.8, // Intense late-game (~6.7s, and even faster when enraged <35% HP!)
    iceDrops: 2,
    coins: 250,
    gems: 4,
    xp: 180,
    lines: ['จงรับของขวัญแห่งความหนาว!', 'เกราะน้ำแข็งร้าวแล้ว!', 'เจ้าแข็งแกร่งเกินคาด!'],
    intents: [
      { type: 'attack', label: 'ฟาดโซ่แครมปัส', value: 30 },
      { type: 'hazard', label: 'ฝนคำสาปเยือกแข็ง', value: 3 },
      { type: 'shield', label: 'เกราะจักรพรรดิ', value: 50 },
      { type: 'heavy',  label: 'พิพากษาเหมันต์!', value: 44 },
      { type: 'heal',   label: 'ดูดพลังหิมะ', value: 70 }
    ]
  }
];

export const PERKS: PerkDef[] = [
  { id: 'atk_up',  label: '⚔️ พลังโจมตี +20% ในด่านถัดไป',     apply: b => { b.playerAtk = Math.round(b.playerAtk * 1.2); } },
  { id: 'spd_up',  label: '⚡ ความเร็วเกจ ATB +25% ในด่านถัดไป', apply: b => { b.playerSpd = Math.round(b.playerSpd * 1.25); } },
  { id: 'shield',  label: '🛡️ เริ่มด่านด้วยโล่ป้องกัน 45 หน่วย', apply: b => { b.playerShield += 45; } }
];
