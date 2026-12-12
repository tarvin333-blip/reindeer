export type FacilityId = 'cabin' | 'forge' | 'shop' | 'tavern' | 'gate';

export const MAX_FACILITY_LV = 8;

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
  upgradeCosts: [number, number, number, number, number, number, number]; // Lv1->2 ... Lv7->8
  levelPerks: [string, string, string, string, string, string, string, string];
}

export interface ShopConsumableDef {
  id: string;
  name: string;
  desc: string;
  costCoins: number;
  minShopLv: number;
  type: 'buff' | 'gem' | 'gem3';
}

export const CAMP_W = 240;
export const CAMP_H = 320;

export const FACILITIES: Record<FacilityId, FacilityDef> = {
  gate: {
    id: 'gate',
    name: 'ประตูสู่แผนที่',
    en: 'WORLD GATE',
    desc: 'ออกเดินทางสู่ด่านต่างๆ เพื่อฟาร์มเหรียญ เพชร และ XP',
    x: 120,
    y: 72,
    doorX: 120,
    doorY: 102,
    unlockCost: 0,
    upgradeCosts: [120, 220, 360, 540, 780, 1100, 1550],
    levelPerks: [
      'เปิดเส้นทางด่าน 1–15',
      'เหรียญจากด่าน +15% • XP +10%',
      'เหรียญจากด่าน +30% • XP +20%',
      'เหรียญ +45% • XP +30% • โอกาสดรอปเพชรเพิ่ม!',
      'เหรียญ +60% • XP +45% • เริ่มสู้ ATB +8%',
      'เหรียญ +80% • XP +60% • เริ่มสู้ ATB +14%',
      'เหรียญ +100% • XP +80% • เริ่มสู้ ATB +20%',
      '★ ประตูมิติเหมันต์: เหรียญ x2.25 • XP x2 • เริ่มสู้ ATB +28%'
    ]
  },
  cabin: {
    id: 'cabin',
    name: 'กระท่อมของเรา',
    en: 'MY CABIN',
    desc: 'แต่งตัว 3 ช่อง, ปรับทรงผม/ชื่อ และจัดทีมยูนิต 5 ช่อง',
    x: 50,
    y: 112,
    doorX: 68,
    doorY: 146,
    unlockCost: 0,
    upgradeCosts: [100, 190, 320, 490, 720, 1020, 1450],
    levelPerks: [
      'เก็บอุปกรณ์ + จัด Deck 5 ช่อง',
      'พักผ่อนสบาย: Max HP +25',
      'เตาผิงอุ่น: Max HP +55 • DEF +2',
      'ห้องฝึกส่วนตัว: Max HP +90 • DEF +4 • เกจสกิลเริ่ม +10%',
      'กระท่อมสองชั้น: Max HP +130 • DEF +7 • เกจสกิลเริ่ม +15%',
      'เรือนไม้สนหรู: Max HP +175 • DEF +10 • SPD +1.0 • สกิลเริ่ม +20%',
      'หอพักนักรบกวาง: Max HP +225 • DEF +14 • SPD +1.8 • สกิลเริ่ม +28%',
      '★ คฤหาสน์ราชากวาง: Max HP +290 • DEF +18 • SPD +2.5 • สกิลเริ่ม +35%'
    ]
  },
  forge: {
    id: 'forge',
    name: 'ร้านตีอาวุธ',
    en: 'FORGE',
    desc: 'คราฟต์อุปกรณ์พาสเทล และอัปเกรดยูนิตสูงสุด LV.8',
    x: 187,
    y: 112,
    doorX: 168,
    doorY: 146,
    unlockCost: 60,
    upgradeCosts: [130, 240, 390, 580, 840, 1180, 1650],
    levelPerks: [
      'ตีอุปกรณ์พื้นฐาน • อัปยูนิตถึง LV.2',
      'ปลดล็อกอุปกรณ์แรร์ • อัปยูนิตถึง LV.3 • ATK +3',
      'อัปยูนิตถึง LV.4 (ปลด Rank ★) • ลดค่าอัปยูนิต 6%',
      'อัปยูนิตถึง LV.5 • ATK +8 • ลดค่าอัปยูนิต 12%',
      'อัปยูนิตถึง LV.6 (ปลด Rank ★★) • ATK +14 • MAG +7 • ลดค่าอัป 18%',
      'อัปยูนิตถึง LV.7 • ATK +21 • MAG +12 • ลดค่าอัป 24%',
      'อัปยูนิตถึง LV.8 (สูงสุด 👑) • ATK +28 • MAG +18 • ลดค่าอัป 30%',
      '★ เตาหลอมตำนาน: ยูนิตแรงขึ้น +15% • ATK +38 • MAG +25 • ลดค่าอัป 35%'
    ]
  },
  shop: {
    id: 'shop',
    name: 'ร้านค้าไอเทม',
    en: 'ITEM SHOP',
    desc: 'ซื้อบัฟก่อนสู้ แลกเพชร และปลดล็อกสินค้าแรร์ตามเลเวลร้าน',
    x: 50,
    y: 230,
    doorX: 70,
    doorY: 266,
    unlockCost: 80,
    upgradeCosts: [140, 250, 410, 610, 880, 1220, 1700],
    levelPerks: [
      'ขายโกโก้อุ่น & ยาเร่ง ATB',
      'เพิ่มโทนิกคริติคอล & แลกเพชร (x1)',
      'ปลดล็อก พรราชากวางทอง',
      'ลดราคาทั้งร้าน 10% • ปลด โล่ผลึกหิมะ (+65 DEF)',
      'ลดราคาทั้งร้าน 15% • ปลด ยาคลั่งดาวเหนือ (+30% ATK/MAG)',
      'ลดราคาทั้งร้าน 20% • ปลด หีบเพชรคุ้มค่า (x3 เพชร)',
      'ลดราคาทั้งร้าน 25% • ปลด อีลิกเซอร์กวางเทพ (สกิล 100%!)',
      '★ ตลาดหลวงฤดูหนาว: ลดทั้งร้าน 35% • ทุกบัฟแถมโล่ +30 DEF ฟรี!'
    ]
  },
  tavern: {
    id: 'tavern',
    name: 'บาร์เรนเดียร์',
    en: 'TAVERN',
    desc: 'รับสมัครยูนิตใหม่จาก 20 ชนิด สานสัมพันธ์ และรับเควสบาร์',
    x: 190,
    y: 227,
    doorX: 168,
    doorY: 264,
    unlockCost: 100,
    upgradeCosts: [150, 270, 430, 640, 920, 1280, 1780],
    levelPerks: [
      'รับสมัครยูนิตใหม่ & เควสบาร์',
      'ลดค่ารับสมัคร 10% • Bond XP +15%',
      'ลดค่ารับสมัคร 15% • Bond XP +30% • CRIT +2%',
      'ลดค่ารับสมัคร 20% • Bond XP +45% • CRIT +5%',
      'ลดค่ารับสมัคร 25% • Bond XP +60% • CRIT +8%',
      'ลดค่ารับสมัคร 30% • Bond XP +80% • CRIT +11%',
      'ลดค่ารับสมัคร 35% • Bond XP +100% • CRIT +14%',
      '★ บาร์แห่งตำนาน: ลดสมัคร 40% • Bond x2.2 • CRIT +18% • โบนัสชนะ +25G'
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
  const table = [1, 1, 1, 1, 0.9, 0.85, 0.8, 0.75, 0.65];
  return table[Math.max(0, Math.min(8, shopLv))] ?? 1;
}

export function getTavernRecruitDiscountMult(tavernLv: number): number {
  const table = [1, 1, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6];
  return table[Math.max(0, Math.min(8, tavernLv))] ?? 1;
}

export function getTavernBondXpMult(tavernLv: number): number {
  const table = [1, 1, 1.15, 1.3, 1.45, 1.6, 1.8, 2.0, 2.2];
  return table[Math.max(0, Math.min(8, tavernLv))] ?? 1;
}

export function getGateRewardMults(gateLv: number): { coin: number; xp: number; startAtb: number } {
  const coins = [1, 1, 1.15, 1.3, 1.45, 1.6, 1.8, 2.0, 2.25];
  const xps = [1, 1, 1.1, 1.2, 1.3, 1.45, 1.6, 1.8, 2.0];
  const atbs = [0, 0, 0, 0, 0, 8, 14, 20, 28];
  const lv = Math.max(1, Math.min(8, gateLv || 1));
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
    id: 'buff_cocoa',
    name: 'โกโก้อุ่นพาสเทล',
    desc: 'เริ่มด่านถัดไปด้วย เกจสกิล +35% และโล่ +25 DEF',
    costCoins: 40,
    minShopLv: 1,
    type: 'buff'
  },
  {
    id: 'buff_haste',
    name: 'น้ำยาเร่ง ATB',
    desc: 'เริ่มด่านถัดไปด้วยสถานะ HASTE (+35% ATB) นาน 8 วินาที',
    costCoins: 55,
    minShopLv: 1,
    type: 'buff'
  },
  {
    id: 'buff_crit',
    name: 'โทนิกคริติคอล',
    desc: 'เพิ่มโอกาสคริติคอล +15% ตลอดด่านถัดไป',
    costCoins: 75,
    minShopLv: 2,
    type: 'buff'
  },
  {
    id: 'buy_gem',
    name: 'ผลึกเพชรหิมะ (x1)',
    desc: 'แลกเหรียญทองเป็น +1 เพชรสำหรับคราฟต์อาวุธแรร์',
    costCoins: 95,
    minShopLv: 2,
    type: 'gem'
  },
  {
    id: 'buff_royal',
    name: 'พรราชากวางทอง',
    desc: 'ATK +20% • โล่ +40 DEF • HASTE 10 วิ ในด่านถัดไป!',
    costCoins: 120,
    minShopLv: 3,
    type: 'buff'
  },
  {
    id: 'buff_aegis',
    name: 'โล่ผลึกหิมะ',
    desc: 'เริ่มด่านถัดไปด้วยโล่เกราะผลึก +65 DEF กันท่าไม้ตายบอส!',
    costCoins: 145,
    minShopLv: 4,
    type: 'buff'
  },
  {
    id: 'buff_starfury',
    name: 'ยาคลั่งดาวเหนือ',
    desc: 'ATK +30% • MAG +30% • CRIT +10% ตลอดด่านถัดไป!',
    costCoins: 185,
    minShopLv: 5,
    type: 'buff'
  },
  {
    id: 'buy_gem3',
    name: 'หีบเพชรหิมะ (x3)',
    desc: 'แลกเพชร 3 เม็ดในราคาสุดคุ้ม!',
    costCoins: 240,
    minShopLv: 6,
    type: 'gem3'
  },
  {
    id: 'buff_elixir',
    name: 'อีลิกเซอร์กวางเทพ',
    desc: 'เริ่มด่านด้วย เกจ SKILL เต็ม 100% ทันที + โล่ +50 + HASTE!',
    costCoins: 260,
    minShopLv: 7,
    type: 'buff'
  }
];
