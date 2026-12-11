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
  cost?: { coins: number; gems: number };
}

export interface StageDef {
  id: number;
  boss: string;
  type: 'ginger' | 'snowman' | 'yeti' | 'krampus';
  hp: number;
  atk: number;
  iceDrops: number;
  coins: number;
  gems: number;
  xp: number;
  lines: string[];
}

export interface BattlePerkContext {
  playerAtk: number;
  playerCrit: number;
  playerShield: number;
}

export interface PerkDef {
  id: string;
  label: string;
  apply: (b: BattlePerkContext) => void;
}

export const ITEMS: Record<string, ItemDef> = {
  // Head (หัว / หมวก)
  head_beanie: { id: 'head_beanie', slot: 'head', name: 'หมวกไหมพรมซานต้า', hp: 16, atk: 5, def: 2, mag: 0, crit: 4 },
  head_helm:   { id: 'head_helm',   slot: 'head', name: 'หมวกเกราะพาสเทล',  hp: 32, atk: 2, def: 9, mag: 0, crit: 2 },
  head_wizard: { id: 'head_wizard', slot: 'head', name: 'หมวกจอมเวทหิมะ',   hp: 14, atk: 2, def: 2, mag: 10, crit: 5 },
  head_hood:   { id: 'head_hood',   slot: 'head', name: 'ฮู้ดบาริสต้าเอลฟ์', hp: 24, atk: 1, def: 4, mag: 7, crit: 3 },
  head_crown:  { id: 'head_crown',  slot: 'head', name: 'มงกุฎกวางทองคำ',    hp: 55, atk: 12, def: 8, mag: 10, crit: 10, cost: { coins: 180, gems: 3 } },
  head_antler: { id: 'head_antler', slot: 'head', name: 'มงกุฎเขากวางเบอร์รี่', hp: 42, atk: 14, def: 5, mag: 6, crit: 12, cost: { coins: 230, gems: 4 } },

  // Outfits (ตัว / เสื้อกางเกง)
  outfit_striker:  { id: 'outfit_striker',  slot: 'outfit', name: 'ชุดโค้ตเบอร์รี่',    hp: 26, atk: 7, def: 3, mag: 0, crit: 4 },
  outfit_vanguard: { id: 'outfit_vanguard', slot: 'outfit', name: 'เกราะอัศวินลาเวนเดอร์', hp: 52, atk: 3, def: 11, mag: 0, crit: 1 },
  outfit_frost:    { id: 'outfit_frost',    slot: 'outfit', name: 'ชุดคลุมจอมเวทฟ้า',    hp: 24, atk: 2, def: 3, mag: 11, crit: 4 },
  outfit_cleric:   { id: 'outfit_cleric',   slot: 'outfit', name: 'ชุดบาริสต้าเสจ',      hp: 40, atk: 1, def: 6, mag: 9, crit: 3 },
  outfit_apron:    { id: 'outfit_apron',    slot: 'outfit', name: 'ชุดผ้ากันเปื้อนเชฟ',   hp: 68, atk: 14, def: 8, mag: 8, crit: 8, cost: { coins: 220, gems: 4 } },
  outfit_yukata:   { id: 'outfit_yukata',   slot: 'outfit', name: 'ชุดยูกาตะรับปีใหม่',   hp: 84, atk: 18, def: 10, mag: 12, crit: 11, cost: { coins: 310, gems: 5 } },

  // Weapons (มือ / อาวุธ)
  wpn_sword:     { id: 'wpn_sword',     slot: 'weapon', name: 'ดาบเงินโกร่งทอง',    hp: 4,  atk: 12, def: 1, mag: 1, crit: 8 },
  wpn_hammer:    { id: 'wpn_hammer',    slot: 'weapon', name: 'ค้อนศึกพาสเทล',      hp: 18, atk: 10, def: 5, mag: 0, crit: 5 },
  wpn_icestaff:  { id: 'wpn_icestaff',  slot: 'weapon', name: 'คทาผลึกน้ำแข็ง',     hp: 4,  atk: 6,  def: 1, mag: 14, crit: 8 },
  wpn_bellwand:  { id: 'wpn_bellwand',  slot: 'weapon', name: 'คทากระดิ่งดาวทอง',   hp: 14, atk: 5,  def: 2, mag: 12, crit: 5 },
  wpn_candygs:   { id: 'wpn_candygs',   slot: 'weapon', name: 'ดาบใหญ่ลูกกวาด',     hp: 18, atk: 20, def: 3, mag: 6, crit: 14, cost: { coins: 240, gems: 4 } },
  wpn_krampaxe:  { id: 'wpn_krampaxe',  slot: 'weapon', name: 'ขวานแครมปัสพาสเทล',  hp: 26, atk: 28, def: 5, mag: 8, crit: 18, cost: { coins: 340, gems: 6 } }
};

export const STAGES: StageDef[] = [
  { id: 1, boss: 'ขุนพลขนมปังขิง',   type: 'ginger',  hp: 210, atk: 14, iceDrops: 1, coins: 85,  gems: 1, xp: 55,  lines: ['อย่ากินแขนข้า!', 'ไอซิ่งแตกหมดแล้ว!', 'กรอบเกินไปแล้วนะ!'] },
  { id: 2, boss: 'ราชาตุ๊กตาหิมะ',   type: 'snowman', hp: 310, atk: 19, iceDrops: 1, coins: 125, gems: 2, xp: 85,  lines: ['หิมะนี้แข็งแกร่งนัก!', 'ผ้าพันคอหลุดแล้ว!', 'หมวกข้าปลิวไปแล้ว!'] },
  { id: 3, boss: 'เยติผู้เฝ้าหอคอย', type: 'yeti',    hp: 430, atk: 24, iceDrops: 2, coins: 175, gems: 2, xp: 120, lines: ['โฮกก! หนาวจับใจ!', 'เสื้อคลุมขาดหมดแล้ว!', 'ขนฟูหมดสภาพแล้ว!'] },
  { id: 4, boss: 'จักรพรรดิแครมปัส', type: 'krampus', hp: 580, atk: 30, iceDrops: 2, coins: 250, gems: 4, xp: 180, lines: ['จงรับของขวัญแห่งความหนาว!', 'เกราะน้ำแข็งร้าวแล้ว!', 'เจ้าแข็งแกร่งเกินคาด!'] }
];

export const PERKS: PerkDef[] = [
  { id: 'atk_up',   label: '⚔️ พลังโจมตี +20% ในด่านถัดไป',     apply: b => { b.playerAtk = Math.round(b.playerAtk * 1.2); } },
  { id: 'crit_up',  label: '⚡ โอกาสคริติคอล +15% ในด่านถัดไป',   apply: b => { b.playerCrit = Math.min(90, b.playerCrit + 15); } },
  { id: 'shield',   label: '🛡️ เริ่มด่านด้วยโล่ป้องกัน 45 หน่วย', apply: b => { b.playerShield += 45; } }
];
