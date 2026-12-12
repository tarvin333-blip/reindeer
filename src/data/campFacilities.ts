export type FacilityId = 'cabin' | 'forge' | 'shop' | 'tavern' | 'gate';

export interface FacilityDef {
  id: FacilityId;
  name: string;
  en: string;
  desc: string;
  x: number; // Position in 215x270 pixel camp world
  y: number;
  doorX: number;
  doorY: number;
  unlockCost: number; // 0 = unlocked from start
  upgradeCosts: [number, number]; // Lv1->Lv2, Lv2->Lv3
  levelPerks: [string, string, string];
}

export interface ShopConsumableDef {
  id: string;
  name: string;
  desc: string;
  costCoins: number;
  minShopLv: number;
  type: 'buff' | 'gem';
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
    upgradeCosts: [150, 300],
    levelPerks: [
      'เปิดเส้นทางด่าน 1–15',
      'รางวัลเหรียญจากด่าน +15%',
      'รางวัลเหรียญจากด่าน +30%'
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
    upgradeCosts: [110, 220],
    levelPerks: [
      'เก็บอุปกรณ์ + จัด Deck 5 ช่อง',
      'พักผ่อนสบาย: Max HP ในการสู้ +20',
      'กระท่อมหรู: Max HP ในการสู้ +45'
    ]
  },
  forge: {
    id: 'forge',
    name: 'ร้านตีอาวุธ',
    en: 'FORGE',
    desc: 'คราฟต์อุปกรณ์พาสเทล และอัปเกรดเลเวลยูนิตด้วยเงิน',
    x: 187,
    y: 112,
    doorX: 168,
    doorY: 146,
    unlockCost: 60,
    upgradeCosts: [140, 260],
    levelPerks: [
      'ตีอุปกรณ์พื้นฐาน + อัปยูนิตถึง LV.5',
      'ปลดล็อกอุปกรณ์แรร์ + อัปยูนิตถึง LV.8',
      'อัปยูนิตถึง LV.10 + ลดค่าอัปเกรด 15%'
    ]
  },
  shop: {
    id: 'shop',
    name: 'ร้านค้าไอเทม',
    en: 'ITEM SHOP',
    desc: 'ซื้อบัฟโกโก้อุ่น น้ำยาเร่ง ATB และแลกเพชรด้วยเหรียญ',
    x: 50,
    y: 230,
    doorX: 70,
    doorY: 266,
    unlockCost: 80,
    upgradeCosts: [160, 280],
    levelPerks: [
      'ขายโกโก้อุ่น & ยาเร่ง ATB',
      'เพิ่มยาคริติคอล & แลกเพชรด้วยเหรียญ',
      'ปลดล็อกพรราชากวาง (บัฟครบชุด!)'
    ]
  },
  tavern: {
    id: 'tavern',
    name: 'บาร์เรนเดียร์',
    en: 'TAVERN',
    desc: 'รับสมัครยูนิตใหม่จาก 20 ชนิด & เตรียมสานสัมพันธ์/เควสบาร์',
    x: 190,
    y: 227,
    doorX: 168,
    doorY: 264,
    unlockCost: 100,
    upgradeCosts: [180, 320],
    levelPerks: [
      'รับสมัครยูนิตใหม่เข้าทีม',
      'ลดค่ารับสมัครยูนิต 10% + ข่าวลับบาร์',
      'ลดค่ารับสมัครยูนิต 20% + พร้อมอีเวนท์พิเศษ'
    ]
  }
};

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
  }
];
