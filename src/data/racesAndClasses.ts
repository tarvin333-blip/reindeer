export type RaceId = 'reindeer_m' | 'reindeer_f';
export type ClassId = 'striker' | 'vanguard' | 'frost' | 'cleric';

export interface HairStyleOption {
  id: string;
  name: string;
}

export interface RaceDef {
  id: RaceId;
  en: string;
  th: string;
  skin: string;
  female: boolean;
  antlers: boolean;
  desc: string;
  lines: string[];
}

export interface ClassDef {
  id: ClassId;
  raceId: RaceId;
  genderLabel: string;
  en: string;
  th: string;
  tag: string;
  bars: { hp: number; atk: number; def: number; mag: number };
  baseCrit: number;
  critMult: number;
  baseSpd: number;
  activeName: string;
  activeDesc: string;
  passiveDesc: string;
  starter: { head: string; outfit: string; weapon: string };
  comboBonus: number;
  dmgReduce: number;
  chargeMult: number;
}

export const HAIR_STYLES: Record<RaceId, HairStyleOption[]> = {
  reindeer_m: [
    { id: 'tuft',   name: 'จุกขนหน้าผาก' },
    { id: 'swept',  name: 'ปาดข้างเท่ๆ' },
    { id: 'shaggy', name: 'ผมเซอร์รอบเขา' },
    { id: 'crest',  name: 'แผงคอตั้ง' }
  ],
  reindeer_f: [
    { id: 'wavy',   name: 'ลอนยาวพริ้ว' },
    { id: 'buns',   name: 'ดังโงะคู่' },
    { id: 'hime',   name: 'หน้าม้าฮิเมะ' },
    { id: 'braid',  name: 'เปียข้างน่ารัก' }
  ]
};

export const RACES: RaceDef[] = [
  {
    id: 'reindeer_m',
    en: 'REINDEER M',
    th: 'กวางเรนเดียร์ (ชาย)',
    skin: '#d9b18f',
    female: false,
    antlers: true,
    desc: 'หนุ่มเผ่ากวางไหล่กว้าง ช่วงล่างเพรียวคล่องตัว พร้อมเขากวางสูงสง่า',
    lines: ['เขากวางพร้อมชน!', 'โอ๊ย ผ้าคลุมหลุดแล้ว!', 'พลังเรนเดียร์ตื่นแล้ว!']
  },
  {
    id: 'reindeer_f',
    en: 'REINDEER F',
    th: 'กวางเรนเดียร์ (หญิง)',
    skin: '#e3bfa0',
    female: true,
    antlers: true,
    desc: 'สาวเผ่ากวางช่วงล่างเพรียวบาง มีหูกวางและเขากวางเรียวยาวแสนสง่า',
    lines: ['ลุยกันเลย!', 'ว้าย ชุดเริ่มขาดแล้ว!', 'จะสู้ให้สุดแรงเลย!']
  }
];

export const CLASSES: Record<ClassId, ClassDef> = {
  striker: {
    id: 'striker',
    raceId: 'reindeer_m',
    genderLabel: 'ชาย',
    en: 'STRIKER',
    th: 'เรนเดียร์สายบุก',
    tag: 'ATK / SPD',
    bars: { hp: 5, atk: 8, def: 4, mag: 4 },
    baseCrit: 18,
    critMult: 1.75,
    baseSpd: 14,
    activeName: 'Dash Rush',
    activeDesc: 'ได้รับระเบิดดาว 3×3 + เร่งเกจ ATB ไวขึ้น 35% + ATK +35% และ CRIT +25%',
    passiveDesc: 'ตัวคูณคอมโบ +15% และคริติคอลแรงขึ้น (1.75x) ทุกครั้งที่รวมร่างต่อเนื่อง',
    starter: { head: 'head_beanie', outfit: 'outfit_striker', weapon: 'wpn_sword' },
    comboBonus: 0.15,
    dmgReduce: 0,
    chargeMult: 1.05
  },
  vanguard: {
    id: 'vanguard',
    raceId: 'reindeer_m',
    genderLabel: 'ชาย',
    en: 'VANGUARD',
    th: 'อัศวินซานต้า',
    tag: 'HP / DEF',
    bars: { hp: 8, atk: 6, def: 8, mag: 3 },
    baseCrit: 8,
    critMult: 1.6,
    baseSpd: 10,
    activeName: 'Gift Smash',
    activeDesc: 'กวาดสิ่งกีดขวางศัตรูทั้งกระดาน + สร้างโล่ 30 หน่วย',
    passiveDesc: 'ลดดาเมจที่ได้รับจากบอสลง 20% ตลอดการต่อสู้',
    starter: { head: 'head_helm', outfit: 'outfit_vanguard', weapon: 'wpn_hammer' },
    comboBonus: 0.05,
    dmgReduce: 0.2,
    chargeMult: 1.0
  },
  frost: {
    id: 'frost',
    raceId: 'reindeer_f',
    genderLabel: 'หญิง',
    en: 'FROST MAGE',
    th: 'จอมเวทหิมะ',
    tag: 'MAG / CTRL',
    bars: { hp: 4, atk: 5, def: 4, mag: 8 },
    baseCrit: 14,
    critMult: 1.7,
    baseSpd: 12,
    activeName: 'Frozen Time',
    activeDesc: 'หยุดเกจ ATB บอส 5 วินาที + เสกลูกแก้วจุดชนวน 2 ลูก + ยิงเวทน้ำแข็งแรงมาก',
    passiveDesc: 'เกจสกิลชาร์จไวขึ้น 25% จากการรวมร่างทุกครั้ง (คริเวท 1.7x)',
    starter: { head: 'head_wizard', outfit: 'outfit_frost', weapon: 'wpn_icestaff' },
    comboBonus: 0.08,
    dmgReduce: 0.05,
    chargeMult: 1.25
  },
  cleric: {
    id: 'cleric',
    raceId: 'reindeer_f',
    genderLabel: 'หญิง',
    en: 'CLERIC',
    th: 'เอลฟ์บาริสต้า',
    tag: 'HEAL / SUP',
    bars: { hp: 7, atk: 4, def: 6, mag: 7 },
    baseCrit: 10,
    critMult: 1.6,
    baseSpd: 11,
    activeName: 'Warm Milk',
    activeDesc: 'ฟื้นฟู HP 35% + ซ่อมชุด Armor-Break 1 ขั้น + ล้างระเบิด/คำสาปทั้งหมด',
    passiveDesc: 'ทุกครั้งที่ทำ DOMINO x3+ จะฟื้นฟู HP 8% อัตโนมัติ',
    starter: { head: 'head_hood', outfit: 'outfit_cleric', weapon: 'wpn_bellwand' },
    comboBonus: 0.05,
    dmgReduce: 0.1,
    chargeMult: 1.15
  }
};

export function isFemaleClass(classId?: ClassId | null): boolean {
  return !!classId && CLASSES[classId]?.genderLabel === 'หญิง';
}

export function politeEnd(classId?: ClassId | null, question = false): string {
  if (isFemaleClass(classId)) return question ? 'คะ' : 'ค่ะ';
  return 'ครับ';
}
