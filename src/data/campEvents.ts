import { politeEnd, type ClassId } from './racesAndClasses';
import type { GuidedStep } from '../ui/guidedTutorial';
import type { SaveState } from '../state/saveStore';

export type VillageNpcId = 'elder' | 'forge' | 'shop' | 'tavern';

export interface VillageNpcMeta {
  id: VillageNpcId;
  name: string;
  shortName: string;
  art: string;
  coat: string;
  hair: string;
  skin: string;
  homeX: number;
  homeY: number;
  roamRadius: number;
  /** Idle cozy banter lines when no special ! event is currently active */
  chatLines: string[];
}

export interface CampNpcEvent {
  id: string;
  npcId: VillageNpcId;
  title: string;
  minWins?: number;
  buildSteps: (heroName: string, classId: ClassId) => GuidedStep[];
  rewardLabel: string;
  applyReward: (save: SaveState) => void;
}

export const VILLAGE_NPCS: VillageNpcMeta[] = [
  {
    id: 'elder',
    name: 'ผู้เฒ่าเรนเดียร์',
    shortName: 'ผู้เฒ่า',
    art: './assets/npcs/cabin.png',
    coat: '#9c3f4a',
    hair: '#e6e2dc',
    skin: '#e5c1a3',
    homeX: 108,
    homeY: 182,
    roamRadius: 28,
    chatLines: [
      'อากาศคืนนี้หนาวจับใจเลยนะ... อย่าลืมแวะนอนพักในกระท่อมฟรีทุกครั้งที่เลือดลดล่ะ!',
      'ถ้าจับคู่บล็อกสีเดียวกันให้ใหญ่เป็น 2×2 ก่อนแล้วค่อยหยอดลูกแก้ว (!) ดาเมจจะพุ่งแรงมหาศาลเลย!',
      'เห็นผู้กล้าจากต่างแดนเดินเล่นในหมู่บ้านเราไหม? ลองแตะคุยหรือแอดเพื่อนไว้ท้าดวลได้นะ!'
    ]
  },
  {
    id: 'forge',
    name: 'ช่างตีเหล็กเหมันต์',
    shortName: 'ช่างตีเหล็ก',
    art: './assets/npcs/forge.png',
    coat: '#7d5b45',
    hair: '#b85c38',
    skin: '#d49d76',
    homeX: 162,
    homeY: 146,
    roamRadius: 26,
    chatLines: [
      'เสียงค้อนตีเหล็กกับลมหนาวนี่เข้ากันสุดๆ! แวะมาอัปเลเวลยูนิตบ่อยๆ นะ จะได้ตีบอสเข้าแรงๆ!',
      'ถ้ายูนิตไหนถึง LV.3 / LV.5 / LV.7 สกิลพิเศษของตัวนั้นจะแรงขึ้นอีกเป็นขั้นๆ เลยล่ะ!'
    ]
  },
  {
    id: 'shop',
    name: 'แม่ค้าร้านไอเทม',
    shortName: 'แม่ค้า',
    art: './assets/npcs/shop.png',
    coat: '#7ea890',
    hair: '#b5845a',
    skin: '#f2d3be',
    homeX: 82,
    homeY: 236,
    roamRadius: 26,
    chatLines: [
      'โกโก้อุ่นๆ หอมกรุ่นเพิ่งต้มเสร็จใหม่ๆ เลยจ้า~ พกไปสู้บอสช่วยกางโล่ตั้งแต่เริ่มเกมเลยนะ!',
      'ยิ่งอัปเกรดร้านค้าเลเวลสูง ยิ่งได้ส่วนลดทั้งร้าน แถมปลดล็อกไอเทมลับสุดแรร์ด้วยนะ!'
    ]
  },
  {
    id: 'tavern',
    name: 'บาร์เทนเดอร์เรนเดียร์',
    shortName: 'บาร์เทนเดอร์',
    art: './assets/npcs/tavern.png',
    coat: '#6b3a54',
    hair: '#51416b',
    skin: '#f0d4c2',
    homeX: 158,
    homeY: 234,
    roamRadius: 28,
    chatLines: [
      'คืนนี้รับสตูว์เหมันต์อุ่นๆ สักชามไหมจ๊ะ? เติมเลือดเต็ม 100% แถมได้บัฟ +12% Max HP & ATK ด่านหน้าด้วย!',
      'อย่าลืมมอบของขวัญให้ยูนิตตัวโปรดในบาร์นะ ยิ่งหัวใจเยอะ ยิ่งโจมตีแรงถาวรเลย ♥'
    ]
  }
];

export const VILLAGE_NPC_MAP: Record<VillageNpcId, VillageNpcMeta> = Object.fromEntries(
  VILLAGE_NPCS.map(n => [n.id, n])
) as Record<VillageNpcId, VillageNpcMeta>;

export const CAMP_NPC_EVENTS: CampNpcEvent[] = [
  {
    id: 'ev_elder_welcome',
    npcId: 'elder',
    title: 'ของขวัญอวยพรจากผู้เฒ่า',
    minWins: 0,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🦌 ผู้เฒ่าเรนเดียร์',
        pointer: '❗ อีเวนต์พิเศษในหมู่บ้าน (1/2)',
        title: 'ถุงเหรียญแห่งแสงดาว',
        body: `<i>"อ้าว ${heroName}! กำลังเดินตรวจหมู่บ้านอยู่พอดีเลย ข้าเก็บถุงเหรียญทองและผลึกเพชรหิมะไว้ให้เจ้า เอาไปใช้พัฒนาแคมป์หรือซื้อบัฟสู้บอสนะ!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '🎁 รับของขวัญพิเศษ (2/2)',
        title: `ขอบคุณ${politeEnd(classId)}ผู้เฒ่า!`,
        body: `<i>"ขอบคุณมาก${politeEnd(classId)}ผู้เฒ่า! ข้าจะใช้พลังนี้ปกป้องหมู่บ้านเรนเดียร์ให้สุดกำลังเลย!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: '+80G • +1 เพชรหิมะ',
    applyReward: s => {
      s.coins += 80;
      s.gems += 1;
    }
  },
  {
    id: 'ev_shop_cocoa',
    npcId: 'shop',
    title: 'ชิมโกโก้อุ่นสูตรลับ!',
    minWins: 0,
    buildSteps: (heroName, classId) => [
      {
        speaker: '☕ แม่ค้าร้านไอเทม',
        pointer: '❗ อีเวนต์พิเศษในหมู่บ้าน (1/2)',
        title: 'ชิมโกโก้อุ่นสูตรใหม่ฟรีจ้า~',
        body: `<i>"นี่ๆ ${heroName}! ฉันเพิ่งคิดสูตรโกโก้มาร์ชเมลโล่พาสเทลใหม่เสร็จสดๆ ร้อนๆ ลองชิมฟรีสักแก้วสิ แถมห่อบัฟโกโก้อุ่นให้พกไปลุยด่านหน้าด้วยนะ!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/shop.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '🎁 รับบัฟฟรี! (2/2)',
        title: 'หอมหวานอุ่นไปทั้งตัวเลย!',
        body: `<i>"อร่อยสุดยอดเลย${politeEnd(classId)}! รู้สึกมีแรงฮึดพร้อมออกไปปราบกองทัพปิศาจแล้ว!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/shop.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: 'ฟรี! บัฟโกโก้อุ่นด่านหน้า + เติม HP เต็ม',
    applyReward: s => {
      if (!s.activeBuffs.includes('buff_cocoa')) s.activeBuffs.push('buff_cocoa');
      else s.coins += 65;
      s.currentHp = null;
    }
  },
  {
    id: 'ev_tavern_stew',
    npcId: 'tavern',
    title: 'สตูว์เหมันต์รอบดึก & ข่าวลือ',
    minWins: 1,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🍷 บาร์เทนเดอร์เรนเดียร์',
        pointer: '❗ อีเวนต์พิเศษในบาร์ (1/2)',
        title: 'เลี้ยงสตูว์เหมันต์ + เพิ่มสายสัมพันธ์!',
        body: `<i>"กลับมาอย่างปลอดภัยแล้วสินะ ${heroName}~ คืนนี้ฉันเลี้ยงสตูว์เหมันต์ร้อนๆ ฟรี 1 ชาม แถมเหล่ายูนิตในทีมดูปลื้มเจ้ามากขึ้นด้วยนะ ♥"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/tavern.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '♥ พลังมิตรภาพเพิ่มขึ้น! (2/2)',
        title: 'อบอุ่นใจสุดๆ!',
        body: `<i>"ขอบคุณมาก${politeEnd(classId)}! ได้กำลังใจจากทุกคนแบบนี้ ศึกหน้าไม่มีทางแพ้แน่นอน!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/tavern.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: 'ฟรี! บัฟสตูว์ +12% HP/ATK • +35 Bond XP ทุกตัวในเด็ค',
    applyReward: s => {
      s.mealBuff = true;
      s.currentHp = null;
      for (const uid of s.deck) {
        s.unitBonds[uid] = (s.unitBonds[uid] || 0) + 35;
      }
    }
  },
  {
    id: 'ev_forge_gift',
    npcId: 'forge',
    title: 'ลับคมอาวุธ & เศษแร่ทองคำ',
    minWins: 2,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🔨 ช่างตีเหล็กเหมันต์',
        pointer: '❗ อีเวนต์พิเศษโรงตีเหล็ก (1/2)',
        title: 'แร่ดาวตกและโล่เอจิสพิเศษ!',
        body: `<i>"เฮ้ ${heroName}! เมื่อกี้ฉันขุดเจอเศษแร่ดาวตกหลังเตาหลอม เอานี่ไปขายได้เงินก้อนโต แถมฉันตีโล่เอจิสเสริมเกราะให้พกไปด่านหน้าด้วย!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/forge.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '🎁 รับรางวัลช่างตีเหล็ก! (2/2)',
        title: `ฝีมือสุดยอดเลย${politeEnd(classId)}!`,
        body: `<i>"เกราะเงาวับแข็งแกร่งมาก${politeEnd(classId)}! ขอบคุณช่างตีเหล็กมากเลย!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/forge.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: '+110G • ฟรี! บัฟโล่เอจิส (ด่านหน้า)',
    applyReward: s => {
      s.coins += 110;
      if (!s.activeBuffs.includes('buff_aegis')) s.activeBuffs.push('buff_aegis');
    }
  },
  {
    id: 'ev_elder_relic',
    npcId: 'elder',
    title: 'คำทำนายแห่งยอดเขาแครมปัส',
    minWins: 4,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🦌 ผู้เฒ่าเรนเดียร์',
        pointer: '❗ อีเวนต์เนื้อเรื่องลับ (1/2)',
        title: 'แสงดาวกำลังตอบรับเจ้าแล้ว',
        body: `<i>"${heroName}... เจ้าเอาชนะศัตรูมาได้หลายด่านแล้ว ข้าขอมอบเพชรหิมะโบราณของตระกูล 2 เม็ด กับเหรียญสนับสนุนให้เจ้าเตรียมพร้อมพิชิตบอสใหญ่!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '💎 รับเพชรหิมะโบราณ! (2/2)',
        title: 'จะนำแสงดาวกลับมาให้ได้!',
        body: `<i>"ข้าสัญญา${politeEnd(classId)}ผู้เฒ่า! ไม่ว่าจอมมารแครมปัสจะแกร่งแค่ไหน ข้าจะโค่นมันให้ได้!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: '+150G • +2 เพชรหิมะ',
    applyReward: s => {
      s.coins += 150;
      s.gems += 2;
    }
  }
];

export function getActiveEventForNpc(npcId: VillageNpcId, save: SaveState): CampNpcEvent | null {
  const claimed = save.claimedNpcEvents || [];
  const wins = save.questStats?.wins || 0;
  return (
    CAMP_NPC_EVENTS.find(
      ev => ev.npcId === npcId && !claimed.includes(ev.id) && wins >= (ev.minWins || 0)
    ) || null
  );
}
