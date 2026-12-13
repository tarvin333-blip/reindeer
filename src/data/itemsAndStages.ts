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

export type BossType = 'ginger' | 'snowman' | 'nutcracker' | 'icequeen' | 'krampus';
export type MinionType =
  | 'cookie' | 'candyslime'
  | 'snowimp' | 'frostwolf'
  | 'toysoldier' | 'ratknight'
  | 'icewisp' | 'crystalgolem'
  | 'coalimp' | 'shadowelf';
export type EnemyType = BossType | MinionType;

export interface StageDef {
  id: number;
  zone: number; // 1..5 region (drives hazard tier, music & story)
  isBoss: boolean;
  artId?: number; // Boss Full-Art index (assets/bosses/boss_N.png) — bosses only
  boss: string; // Enemy display name
  type: EnemyType;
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
  // ───────── ZONE 1: หมู่บ้านขนมปังขิง (×2.0 ATK/Skill, ×1.5 SPD) ─────────
  {
    id: 1, zone: 1, isBoss: false,
    boss: 'ทหารคุกกี้ขิง', type: 'cookie',
    hp: 780, atk: 30, atbSpeed: 11.2, iceDrops: 1,
    coins: 55, gems: 0, xp: 38,
    lines: ['กรอบ! กรอบ!', 'กระดุมลูกกวาดหลุด!', 'ขาข้าบิ่นแล้ว!'],
    intents: [
      { type: 'attack', label: 'ฟาดไม้เท้าลูกกวาด', value: 30 },
      { type: 'hazard', label: 'โยนเศษคุกกี้', value: 1 },
      { type: 'attack', label: 'พุ่งชนกรอบๆ', value: 36 }
    ]
  },
  {
    id: 2, zone: 1, isBoss: false,
    boss: 'สไลม์เยลลี่ลูกกวาด', type: 'candyslime',
    hp: 1320, atk: 42, atbSpeed: 12.0, iceDrops: 1,
    coins: 65, gems: 1, xp: 44,
    lines: ['บุ๋ง~ บุ๋ง~', 'เนื้อเยลลี่แตกแล้ว!', 'ยังเด้งไหวอยู่นะ!'],
    intents: [
      { type: 'attack', label: 'กระโดดทับเหนียวหนึบ', value: 42 },
      { type: 'heal', label: 'ดูดน้ำตาลฟื้นตัว', value: 140 },
      { type: 'hazard', label: 'พ่นเยลลี่เหนียว', value: 1 },
      { type: 'heavy', label: 'เยลลี่ยักษ์ถล่ม!', value: 60 }
    ]
  },
  {
    id: 3, zone: 1, isBoss: true, artId: 1,
    boss: 'ขุนพลขนมปังขิง', type: 'ginger',
    hp: 2200, atk: 52, atbSpeed: 13.2, iceDrops: 1,
    coins: 110, gems: 2, xp: 75,
    lines: ['อย่ากินแขนข้า!', 'ไอซิ่งแตกหมดแล้ว!', 'กรอบเกินไปแล้วนะ!'],
    intents: [
      { type: 'attack', label: 'ขวานขนมปังขิง', value: 52 },
      { type: 'hazard', label: 'ปาสิ่งกีดขวาง', value: 2 },
      { type: 'heavy', label: 'ทุบไอซิ่งหนัก!', value: 80 },
      { type: 'heal', label: 'กินไอซิ่งฟื้นเลือด', value: 240 }
    ]
  },

  // ───────── ZONE 2: ลานหิมะเยือกแข็ง (×2.25 ATK/Skill, ×1.55 SPD) ─────────
  {
    id: 4, zone: 2, isBoss: false,
    boss: 'ภูตหิมะจอมซน', type: 'snowimp',
    hp: 1860, atk: 65, atbSpeed: 14.0, iceDrops: 1,
    coins: 78, gems: 1, xp: 52,
    lines: ['คิกๆ หนาวไหมล่ะ!', 'หมวกไหมพรมข้า!', 'ไม่สนุกแล้ว!'],
    intents: [
      { type: 'attack', label: 'ปาก้อนหิมะ', value: 65 },
      { type: 'hazard', label: 'ลมหนาว + สโลว์', value: 1 },
      { type: 'attack', label: 'ข่วนเล็บน้ำแข็ง', value: 72 },
      { type: 'shield', label: 'ห่อตัวด้วยหิมะ', value: 205 }
    ]
  },
  {
    id: 5, zone: 2, isBoss: false,
    boss: 'หมาป่าน้ำแข็ง', type: 'frostwolf',
    hp: 2320, atk: 74, atbSpeed: 15.0, iceDrops: 1,
    coins: 88, gems: 1, xp: 58,
    lines: ['อาวู้วววว!', 'ขนน้ำแข็งร่วงแล้ว!', 'ฝูงข้าจะมาแก้แค้น!'],
    intents: [
      { type: 'attack', label: 'งับเขี้ยวน้ำแข็ง', value: 74 },
      { type: 'attack', label: 'ตะปบสองครั้ง', value: 82 },
      { type: 'hazard', label: 'หอนเรียกพายุ', value: 2 },
      { type: 'heavy', label: 'พุ่งขย้ำ!', value: 110 }
    ]
  },
  {
    id: 6, zone: 2, isBoss: true, artId: 2,
    boss: 'ราชาตุ๊กตาหิมะ', type: 'snowman',
    hp: 4060, atk: 82, atbSpeed: 16.2, iceDrops: 1,
    coins: 160, gems: 2, xp: 110,
    lines: ['หิมะนี้แข็งแกร่งนัก!', 'ผ้าพันคอหลุดแล้ว!', 'หมวกข้าปลิวไปแล้ว!'],
    intents: [
      { type: 'attack', label: 'กระบองน้ำแข็งฟาด', value: 82 },
      { type: 'shield', label: 'กางเกราะหิมะหนา', value: 430 },
      { type: 'hazard', label: 'พายุน้ำแข็ง + สโลว์', value: 2 },
      { type: 'heavy', label: 'หิมะถล่มทลาย!', value: 125 }
    ]
  },

  // ───────── ZONE 3: หอคอยนัทแคร็กเกอร์ (×2.5 ATK/Skill, ×1.6 SPD) ─────────
  {
    id: 7, zone: 3, isBoss: false,
    boss: 'ทหารของเล่นไขลาน', type: 'toysoldier',
    hp: 3040, atk: 105, atbSpeed: 17.2, iceDrops: 2,
    coins: 102, gems: 1, xp: 68,
    lines: ['แถวตรง! หน้าเดิน!', 'ลานข้าหลวมแล้ว!', 'กริ๊ก... กริ๊ก...'],
    intents: [
      { type: 'attack', label: 'แทงดาบปลายปืน', value: 105 },
      { type: 'shield', label: 'ตั้งแถวป้องกัน', value: 400 },
      { type: 'hazard', label: 'ยิงคำสาปไขลาน', value: 2 },
      { type: 'heavy', label: 'ยิงปืนใหญ่ของเล่น!', value: 145 }
    ]
  },
  {
    id: 8, zone: 3, isBoss: false,
    boss: 'อัศวินหนูราชันย์', type: 'ratknight',
    hp: 3700, atk: 112, atbSpeed: 18.2, iceDrops: 2,
    coins: 115, gems: 1, xp: 76,
    lines: ['ชีสนี้เป็นของข้า!', 'หางข้าถูกเหยียบ!', 'ราชันย์ไม่มีวันยอม!'],
    intents: [
      { type: 'attack', label: 'ฟันดาบสั้นรวดเร็ว', value: 112 },
      { type: 'heal', label: 'แทะชีสฟื้นพลัง', value: 500 },
      { type: 'hazard', label: 'เรียกลูกน้องหนู', value: 2 },
      { type: 'heavy', label: 'แทงทะลวงราชันย์!', value: 160 }
    ]
  },
  {
    id: 9, zone: 3, isBoss: true, artId: 3,
    boss: 'จอมพลนัทแคร็กเกอร์', type: 'nutcracker',
    hp: 6300, atk: 120, atbSpeed: 19.2, iceDrops: 2,
    coins: 220, gems: 3, xp: 150,
    lines: ['รับคมกระบี่ทอง!', 'กองทัพของข้าไม่ถอย!', 'เสื้อคลุมขาดหมดแล้ว!'],
    intents: [
      { type: 'heavy', label: 'กระบี่ทองพิฆาต!', value: 168 },
      { type: 'hazard', label: 'คำสาป + สไลม์เกราะ', value: 2 },
      { type: 'shield', label: 'โล่เกียรติยศ', value: 700 },
      { type: 'heal', label: 'ปลุกใจกองทัพ', value: 650 },
      { type: 'attack', label: 'แทงกระบี่เร็ว', value: 120 }
    ]
  },

  // ───────── ZONE 4: ปราสาทเจ้าหญิงหิมะ (×2.75 ATK/Skill, ×1.62 SPD) ─────────
  {
    id: 10, zone: 4, isBoss: false,
    boss: 'วิญญาณแสงน้ำแข็ง', type: 'icewisp',
    hp: 4240, atk: 138, atbSpeed: 19.8, iceDrops: 2,
    coins: 130, gems: 1, xp: 86,
    lines: ['ฟู่ววว...', 'แสงข้าริบหรี่แล้ว...', 'ราชินีจะลงโทษเจ้า!'],
    intents: [
      { type: 'attack', label: 'ลำแสงเยือกแข็ง', value: 138 },
      { type: 'hazard', label: 'ม่านหมอก + คำสาป', value: 2 },
      { type: 'heal', label: 'ดูดซับแสงจันทร์', value: 685 },
      { type: 'heavy', label: 'ระเบิดแสงผลึก!', value: 192 }
    ]
  },
  {
    id: 11, zone: 4, isBoss: false,
    boss: 'โกเลมคริสตัลผู้พิทักษ์', type: 'crystalgolem',
    hp: 5220, atk: 148, atbSpeed: 20.4, iceDrops: 2,
    coins: 145, gems: 2, xp: 96,
    lines: ['...ผู้บุกรุก...', 'ผลึกร้าว...', '...ปกป้อง...ราชินี...'],
    intents: [
      { type: 'shield', label: 'เกราะผลึกหนา', value: 880 },
      { type: 'attack', label: 'กำปั้นคริสตัล', value: 148 },
      { type: 'hazard', label: 'กระทืบพื้นสั่นสะเทือน', value: 3 },
      { type: 'heavy', label: 'ทุบผลึกยักษ์!', value: 220 }
    ]
  },
  {
    id: 12, zone: 4, isBoss: true, artId: 4,
    boss: 'ราชินีหิมะเยือกแข็ง', type: 'icequeen',
    hp: 8480, atk: 162, atbSpeed: 21.8, iceDrops: 2,
    coins: 290, gems: 3, xp: 200,
    lines: ['จงศิโรราบต่อความหนาว!', 'มงกุฎน้ำแข็งร้าวแล้ว!', 'เจ้ากล้าดีนักนะ!'],
    intents: [
      { type: 'hazard', label: 'ฝนหอกน้ำแข็ง + คำสาป', value: 3 },
      { type: 'heavy', label: 'หอกผลึกสังหาร!', value: 228 },
      { type: 'shield', label: 'ม่านกระจกหิมะ', value: 1040 },
      { type: 'heal', label: 'ดูดพลังเยือกแข็ง', value: 960 }
    ]
  },

  // ───────── ZONE 5: ยอดเขาแครมปัส (×3.0 ATK/Skill, ×1.65 SPD) ─────────
  {
    id: 13, zone: 5, isBoss: false,
    boss: 'ปีศาจถ่านหินเพลิง', type: 'coalimp',
    hp: 5880, atk: 183, atbSpeed: 22.4, iceDrops: 3,
    coins: 165, gems: 2, xp: 108,
    lines: ['ถ่านหินสำหรับเด็กดื้อ!', 'ไฟข้ามอดแล้ว!', 'เจ้านายจะเผาเจ้า!'],
    intents: [
      { type: 'attack', label: 'ปาถ่านติดไฟ', value: 183 },
      { type: 'hazard', label: 'ฝนเถ้าถ่าน + สโลว์', value: 3 },
      { type: 'heavy', label: 'ระเบิดเตาถ่าน!', value: 258 },
      { type: 'attack', label: 'ข่วนเล็บเพลิง', value: 192 }
    ]
  },
  {
    id: 14, zone: 5, isBoss: false,
    boss: 'เอลฟ์เงามืดผู้ทรยศ', type: 'shadowelf',
    hp: 6960, atk: 198, atbSpeed: 23.2, iceDrops: 3,
    coins: 180, gems: 2, xp: 118,
    lines: ['ซานต้าทิ้งพวกเราไป!', 'ผ้าคลุมเงาขาดแล้ว!', 'เจ้า... แข็งแกร่งจริง...'],
    intents: [
      { type: 'attack', label: 'มีดคู่เงามืด', value: 198 },
      { type: 'shield', label: 'ซ่อนตัวในเงา', value: 1140 },
      { type: 'hazard', label: 'โซ่คำสาปเงา', value: 3 },
      { type: 'heal', label: 'ดูดพลังเงา', value: 960 },
      { type: 'heavy', label: 'ลอบสังหาร!', value: 279 }
    ]
  },
  {
    id: 15, zone: 5, isBoss: true, artId: 5,
    boss: 'จอมมารแครมปัส', type: 'krampus',
    hp: 12180, atk: 216, atbSpeed: 24.4, iceDrops: 3,
    coins: 450, gems: 6, xp: 300,
    lines: ['จงรับของขวัญแห่งความหนาว!', 'เกราะน้ำแข็งร้าวแล้ว!', 'เจ้าแข็งแกร่งเกินคาด!'],
    intents: [
      { type: 'attack', label: 'ฟาดโซ่แครมปัส', value: 216 },
      { type: 'hazard', label: 'ฝนคำสาปเยือกแข็ง', value: 3 },
      { type: 'shield', label: 'เกราะจอมมาร', value: 1470 },
      { type: 'heavy', label: 'ค้อนเพลิงเหมันต์!', value: 306 },
      { type: 'heal', label: 'สูบพลังพายุหิมะ', value: 1380 }
    ]
  }
];

export const ZONE_NAMES: Record<number, string> = {
  1: 'หมู่บ้านขนมปังขิง',
  2: 'ลานหิมะเยือกแข็ง',
  3: 'หอคอยนัทแคร็กเกอร์',
  4: 'ปราสาทเจ้าหญิงหิมะ',
  5: 'ยอดเขาแครมปัส'
};

export const FINAL_STAGE_ID = 15;

export function getStage(id: number): StageDef {
  return STAGES.find(s => s.id === id) || STAGES[0];
}

export const PERKS: PerkDef[] = [
  { id: 'atk_up',  label: '⚔️ พลังโจมตี +20% ในด่านถัดไป',     apply: b => { b.playerAtk = Math.round(b.playerAtk * 1.2); } },
  { id: 'spd_up',  label: '⚡ ความเร็วเกจ ATB +25% ในด่านถัดไป', apply: b => { b.playerSpd = Math.round(b.playerSpd * 1.25); } },
  { id: 'shield',  label: '🛡️ เริ่มด่านด้วยโล่ป้องกัน 45 หน่วย', apply: b => { b.playerShield += 45; } }
];
