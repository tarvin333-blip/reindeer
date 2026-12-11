export type RaceId = 'human_m' | 'human_f' | 'reindeer_m' | 'reindeer_f';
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
  en: string;
  th: string;
  tag: string;
  bars: { hp: number; atk: number; def: number; mag: number };
  baseCrit: number;
  critMult: number;
  activeName: string;
  activeDesc: string;
  passiveDesc: string;
  starter: { head: string; outfit: string; weapon: string };
  comboBonus: number;
  dmgReduce: number;
  chargeMult: number;
}

export const HAIR_STYLES: Record<RaceId, HairStyleOption[]> = {
  human_m: [
    { id: 'short',  name: 'ผมสั้นคลาสสิก' },
    { id: 'spiky',  name: 'ผมตั้งสายลุย' },
    { id: 'parted', name: 'แสกข้างคุณชาย' },
    { id: 'messy',  name: 'ผมฟูเซอร์' }
  ],
  human_f: [
    { id: 'long',   name: 'ผมยาวสลวย' },
    { id: 'twin',   name: 'ทวินเทลคู่' },
    { id: 'bob',    name: 'ผมบ๊อบน่ารัก' },
    { id: 'pony',   name: 'หางม้าสูง' }
  ],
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
  { id: 'human_m',    en: 'HUMAN M',    th: 'มนุษย์ (ชาย)',      skin: '#f6decb', female: false, antlers: false, desc: 'นักผจญภัยมนุษย์โครงร่างสมดุลแข็งแกร่ง ช่วงขามั่นคง สมดุลทุกสายอาชีพ', lines: ['พร้อมลุยแล้ว!', 'ชุดเริ่มเปื้อนหิมะแล้วนะ!', 'หนาวแค่ไหนก็ไม่ถอย!'] },
  { id: 'human_f',    en: 'HUMAN F',    th: 'มนุษย์ (หญิง)',     skin: '#fae3d2', female: true,  antlers: false, desc: 'จอมยุทธ์หญิงแห่งหมู่บ้านหิมะ รูปร่างปราดเปรียวและเปี่ยมเสน่ห์', lines: ['จะจัดคอมโบให้ดู!', 'ระวังชุดขาดนะ!', 'ยังไม่ยอมแพ้ง่ายๆ หรอก!'] },
  { id: 'reindeer_m', en: 'REINDEER M', th: 'เผ่ากวาง (ชาย)',    skin: '#d9b18f', female: false, antlers: true,  desc: 'หนุ่มเผ่ากวางไหล่กว้าง ช่วงล่างเพรียวคล่องตัว พร้อมเขากวางสูงสง่า', lines: ['เขากวางพร้อมชน!', 'โอ๊ย ผ้าคลุมหลุดแล้ว!', 'พลังเรนเดียร์ตื่นแล้ว!'] },
  { id: 'reindeer_f', en: 'REINDEER F', th: 'เผ่ากวาง (หญิง)',   skin: '#e3bfa0', female: true,  antlers: true,  desc: 'สาวเผ่ากวางช่วงล่างเพรียวบาง มีหูกวางและเขากวางเรียวยาวแสนสง่า', lines: ['ลุยกันเลย!', 'ว้าย ชุดเริ่มขาดแล้ว!', 'จะสู้ให้สุดแรงเลย!'] }
];

export const CLASSES: Record<ClassId, ClassDef> = {
  striker: {
    id: 'striker', en: 'STRIKER', th: 'เรนเดียร์สายบุก', tag: 'ATK / CRIT',
    bars: { hp: 5, atk: 8, def: 4, mag: 4 },
    baseCrit: 18, critMult: 1.75,
    activeName: 'Dash Rush',
    activeDesc: 'เสกยูนิตขั้น 3 ลงกล่องทันที + ดาเมจ +35% และ CRIT +25% เทิร์นนี้',
    passiveDesc: 'ตัวคูณคอมโบ +15% และคริติคอลแรงขึ้น (1.75x) ทุกครั้งที่รวมร่างต่อเนื่อง',
    starter: { head: 'head_beanie', outfit: 'outfit_striker', weapon: 'wpn_sword' },
    comboBonus: 0.15, dmgReduce: 0, chargeMult: 1.05
  },
  vanguard: {
    id: 'vanguard', en: 'VANGUARD', th: 'อัศวินซานต้า', tag: 'HP / DEF',
    bars: { hp: 8, atk: 6, def: 8, mag: 3 },
    baseCrit: 8, critMult: 1.6,
    activeName: 'Gift Smash',
    activeDesc: 'ทุบทำลายน้ำแข็งและยูนิตเล็ก + สร้างโล่ 30 หน่วย',
    passiveDesc: 'ลดดาเมจที่ได้รับจากบอสลง 20% ตลอดการต่อสู้',
    starter: { head: 'head_helm', outfit: 'outfit_vanguard', weapon: 'wpn_hammer' },
    comboBonus: 0.05, dmgReduce: 0.2, chargeMult: 1.0
  },
  frost: {
    id: 'frost', en: 'FROST MAGE', th: 'จอมเวทหิมะ', tag: 'MAG / CTRL',
    bars: { hp: 4, atk: 5, def: 4, mag: 8 },
    baseCrit: 14, critMult: 1.7,
    activeName: 'Frozen Time',
    activeDesc: 'แช่แข็งบอส 1 เทิร์น (ข้ามการโจมตี) + ยิงเวทน้ำแข็งแรงมาก',
    passiveDesc: 'เกจสกิลชาร์จไวขึ้น 25% จากการรวมร่างทุกครั้ง (คริเวท 1.7x)',
    starter: { head: 'head_wizard', outfit: 'outfit_frost', weapon: 'wpn_icestaff' },
    comboBonus: 0.08, dmgReduce: 0.05, chargeMult: 1.25
  },
  cleric: {
    id: 'cleric', en: 'CLERIC', th: 'เอลฟ์บาริสต้า', tag: 'HEAL / SUP',
    bars: { hp: 7, atk: 4, def: 6, mag: 7 },
    baseCrit: 10, critMult: 1.6,
    activeName: 'Warm Milk',
    activeDesc: 'ฟื้นฟู HP 35% + ซ่อมชุด Armor-Break 1 ขั้น + ล้างน้ำแข็งหมดกล่อง',
    passiveDesc: 'ทุกครั้งที่ระเบิด FEVER BLAST จะฟื้นฟู HP 8% อัตโนมัติ',
    starter: { head: 'head_hood', outfit: 'outfit_cleric', weapon: 'wpn_bellwand' },
    comboBonus: 0.05, dmgReduce: 0.1, chargeMult: 1.15
  }
};
