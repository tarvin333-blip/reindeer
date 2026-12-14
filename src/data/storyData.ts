import { politeEnd, type ClassId } from '../data/racesAndClasses';
import type { GuidedStep } from '../ui/guidedTutorial';

export interface BossLoreInfo {
  title: string;
  backstory: string;
}

/**
 * Rich Boss Lore displayed on the World Map when selecting a Boss stage (3, 6, 9, 12, 15).
 */
export const BOSS_LORE: Record<number, BossLoreInfo> = {
  1: {
    title: 'อดีตหัวหน้าพ่อครัวขนมปังของหมู่บ้าน',
    backstory:
      'เคยเป็นเชฟขนมปังขิงมือหนึ่งประจำเทศกาล ก่อนถูกมนตร์ดำของแครมปัสกลืนกินจนบ้าคลั่ง เขายึดโกดังเสบียงและปิดทางออกหมู่บ้านเรนเดียร์ทั้งหมด เราต้องโค่นเขาเพื่อเปิดเส้นทางและชิงเสบียงคืน!'
  },
  2: {
    title: 'วิญญาณพายุหิมะโบราณแห่งทะเลสาบเหนือ',
    backstory:
      'ตุ๊กตาหิมะยักษ์ที่ตื่นขึ้นจากพายุคำสาปของแครมปัส มันแช่แข็งทะเลสาบจนชาวบ้านจับปลาไม่ได้ และเสกลมหนาวสโลว์แช่แข็งผู้บุกรุกทุกคนที่คิดจะข้ามไปหอคอยนัทแคร็กเกอร์!'
  },
  3: {
    title: 'แม่ทัพตุ๊กตาไม้ผู้ภักดีต่อคำสาป',
    backstory:
      'อดีตนายทหารองครักษ์แห่งปราสาทของเล่น ถูกคำสาปเปลี่ยนให้เชื่อว่าเผ่ากวางเรนเดียร์คือศัตรู เขาบัญชากองทัพไขลานและสไลม์เกราะตั้งด่านขวางทางสู่ปราสาทเจ้าหญิงหิมะ!'
  },
  4: {
    title: 'เจ้าหญิงพันธมิตรผู้ถูกแช่แข็งหัวใจ',
    backstory:
      'ครั้งหนึ่งนางเคยเป็นสหายของเผ่ากวางเรนเดียร์ แต่แครมปัสได้ฝังผลึกน้ำแข็งดำลงในมงกุฎของนาง ทำให้หัวใจเย็นชาและสร้างม่านกระจกปิดกั้นทางขึ้นยอดเขา ต้องทำลายคำสาปเพื่อช่วยนางให้ได้สติ!'
  },
  5: {
    title: 'จอมมารเหมันต์ผู้ขโมยแสงดาวคริสต์มาส',
    backstory:
      'ต้นตอของความมืดมิดทั้งหมด! แครมปัสชิง "ดวงดาวแห่งความอบอุ่น" ขึ้นไปบนยอดเขาเพื่อสาปดินแดนหิมะให้อยู่ในรัตติกาลนิรันดร์ ศึกตัดสินชะตาของทั้ง 5 ดินแดนอยู่ที่นี่แล้ว!'
  }
};

function heroStandArt(classId: ClassId): string {
  return `./assets/portraits/${classId}.png`;
}

/**
 * Pre-battle story dialogues (Hero ↔ Boss/NPC Full-Art Visual Novel banter) shown before READY... FIGHT!
 * Boss stages (3, 6, 9, 12, 15) set replayable: true so players always see the dramatic Hero vs Boss face-off (with instant Skip).
 */
export function getPreBattleStory(
  stageId: number,
  heroName: string,
  classId: ClassId = 'striker'
): { id: string; replayable?: boolean; steps: GuidedStep[] } | null {
  const heroArt = heroStandArt(classId);
  switch (stageId) {
    case 1:
      return {
        id: 'zone_1',
        steps: [
          {
            speaker: '🦌 ผู้เฒ่าเรนเดียร์',
            pointer: '❄️ บทที่ 1 — หมู่บ้านขนมปังขิง',
            title: 'รอยเท้าของกองทัพขนมหวาน',
            body: `<i>"${heroName}... กองลาดตระเวนขนมปังขิงของแครมปัสยึดทางออกหมู่บ้านไว้แล้ว ฝ่าพวกมันไปจนถึงขุนพลขนมปังขิงให้ได้!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/cabin.png',
            activeSide: 'right'
          }
        ]
      };
    case 3:
      return {
        id: 'boss_3',
        replayable: true,
        steps: [
          {
            speaker: '🍪 ขุนพลขนมปังขิง',
            pointer: '👑 เผชิญหน้าบอสเขต 1 (1/2)',
            title: 'ขุนพลขนมปังขิงขวางทาง!',
            body: `<i>"ฮ่าๆๆ! แค่กวางน้อยตัวเดียวกล้ามาทวงเสบียงคืนงั้นรึ? ขนมปังของข้าอบด้วยไฟแค้นของท่านแครมปัส!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ เตรียมพร้อมสู้ศึก (2/2)',
            title: 'ปลดปล่อยหมู่บ้านขนมปังขิง!',
            body: `<i>"ได้สติสักทีเถอะหัวหน้าเชฟ! ถ้าคุยกันดีๆ ไม่รู้เรื่อง ข้าจะทุบเกราะไอซิ่งของเจ้าให้แตกเดี๋ยวนี้แหละ!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 4:
      return {
        id: 'zone_2',
        steps: [
          {
            speaker: '🦌 ผู้เฒ่าเรนเดียร์',
            pointer: '❄️ บทที่ 2 — ลานหิมะเยือกแข็ง',
            title: 'พายุหิมะแห่งแดนเหนือ',
            body: `<i>"เยี่ยมมาก ${heroName}! แต่พ้นหมู่บ้านไปแล้วศัตรูจะโหดและอึดขึ้นมาก อย่าลืมแวะอัปเลเวลยูนิตที่โรงตีเหล็กและพกโกโก้อุ่นจากร้านค้าติดตัวด้วยนะ!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/cabin.png',
            activeSide: 'right'
          }
        ]
      };
    case 6:
      return {
        id: 'boss_6',
        replayable: true,
        steps: [
          {
            speaker: '⛄ ราชาตุ๊กตาหิมะ',
            pointer: '👑 เผชิญหน้าบอสเขต 2 (1/2)',
            title: 'ราชาตุ๊กตาหิมะตื่นขึ้น!',
            body: `<i>"ผู้บุกรุกลานหิมะเยือกแข็ง... ภายใต้พายุหิมะของข้า ขาของเจ้าจะแข็งจนก้าวไม่ออก!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ เตรียมพร้อมสู้ศึก (2/2)',
            title: 'ฝ่าพายุหิมะเยือกแข็ง!',
            body: `<i>"ความหนาวแค่นี้หยุดเลือดนักรบเรนเดียร์ไม่ได้หรอก! เตรียมรับคอมโบระเบิดน้ำแข็งของข้าได้เลย!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 7:
      return {
        id: 'zone_3',
        steps: [
          {
            speaker: '🔨 ช่างตีเหล็กเหมันต์',
            pointer: '🏰 บทที่ 3 — หอคอยนัทแคร็กเกอร์',
            title: 'ป้อมปราการกองทัพของเล่น',
            body: `<i>"ระวังตัวด้วย ${heroName}! ในหอคอยนี้มีทั้งสไลม์เกราะ 2 ชั้นและโซ่คำสาป — แวะมาตีอาวุธระดับแรร์ที่ร้านฉันก่อนลุยบอสจะช่วยได้เยอะเลย!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/forge.png',
            activeSide: 'right'
          }
        ]
      };
    case 9:
      return {
        id: 'boss_9',
        replayable: true,
        steps: [
          {
            speaker: '💂 จอมพลนัทแคร็กเกอร์',
            pointer: '👑 เผชิญหน้าบอสเขต 3 (1/2)',
            title: 'เกียรติยศแห่งกระบี่ทอง',
            body: `<i>"ฝ่ากองพันของข้ามาได้ถึงนี่ นับว่าไม่ธรรมดา! ในนามแห่งหอคอยนัทแคร็กเกอร์ ข้าจะไม่ยอมให้กบฏอย่างเจ้าผ่านไป!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ เตรียมพร้อมสู้ศึก (2/2)',
            title: 'พิสูจน์ศักดิ์ศรีนักรบ!',
            body: `<i>"ท่านถูกคำสาปของแครมปัสหลอกอยู่! เข้ามาเลยจอมพล ข้าจะใช้พลังทั้งหมดปลุกท่านให้ตื่นเอง!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 10:
      return {
        id: 'zone_4',
        steps: [
          {
            speaker: '🍷 บาร์เทนเดอร์เรนเดียร์',
            pointer: '💎 บทที่ 4 — ปราสาทเจ้าหญิงหิมะ',
            title: 'โถงกระจกแห่งแสงจันทร์',
            body: `<i>"เจ้ามาถึงปราสาทเจ้าหญิงหิมะแล้ว ${heroName}... นางเคยเป็นพันธมิตรของเผ่ากวาง ก่อนถูกแครมปัสแช่แข็งหัวใจ ช่วยปลดปล่อยนางด้วยนะ!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/tavern.png',
            activeSide: 'right'
          }
        ]
      };
    case 12:
      return {
        id: 'boss_12',
        replayable: true,
        steps: [
          {
            speaker: '❄️ ราชินีหิมะเยือกแข็ง',
            pointer: '👑 เผชิญหน้าบอสเขต 4 (1/2)',
            title: 'หอกผลึกแห่งความโดดเดี่ยว',
            body: `<i>"ความอบอุ่นเป็นเพียงภาพลวงตา... เจ้ากล้าก้าวเท้าเข้ามาในโถงกระจกของข้า จงกลายเป็นผลึกน้ำแข็งชั่วนิรันดร์เถอะ!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ เตรียมพร้อมสู้ศึก (2/2)',
            title: 'ทำลายมงกุฎคำสาป!',
            body: `<i>"มงกุฎนั่นกำลังกลืนกินหัวใจของท่านอยู่! ข้าจะทุบผลึกคำสาปนั่นให้แตกแล้วพาท่านกลับมาให้ได้!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 13:
      return {
        id: 'zone_5',
        steps: [
          {
            speaker: '❄️ ราชินีหิมะเยือกแข็ง (ได้สติ)',
            pointer: '🔥 บทสุดท้าย — ยอดเขาแครมปัส',
            title: 'เส้นทางสู่บัลลังก์จอมมาร',
            body: `<i>"ขอบคุณที่ปลดคำสาปให้ข้า ${heroName}... เบื้องหน้าคือยอดเขาแครมปัส ศัตรูที่นี่แข็งแกร่งที่สุด เตรียมตัวให้พร้อมที่สุดแล้วนำแสงดาวคืนมา!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'right'
          }
        ]
      };
    case 15:
      return {
        id: 'boss_15',
        replayable: true,
        steps: [
          {
            speaker: '😈 จอมมารแครมปัส',
            pointer: '👑 ศึกตัดสินสุดท้าย — ด่าน 15 (1/2)',
            title: 'บัลลังก์แห่งพายุเหมันต์!',
            body: `<i>"ในที่สุดก็ปีนขึ้นมาถึงยอดเขาจนได้นะ นักรบกวางเรนเดียร์! คืนคริสต์มาสนี้จะไม่มีเสียงหัวเราะอีกต่อไป จงรับของขวัญแห่งความหนาวเหน็บจากค้อนของข้า!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_5_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ ศึกชี้ชะตา (2/2)',
            title: 'เพื่อหมู่บ้านและคืนคริสต์มาส!',
            body: `<i>"ความมืดของเจ้าจบลงตรงนี้แหละแครมปัส! ด้วยพลังของพ้องเพื่อนเผ่ากวางทั้งหมด ข้าจะชิงแสงดาวคริสต์มาสกลับคืนมา!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_5_stand.png',
            activeSide: 'left'
          }
        ]
      };
    default:
      return null;
  }
}

/**
 * Quick Visual Novel face-off before a PvP Duel!
 */
export function getPvpPreBattleStory(
  heroName: string,
  heroClass: ClassId,
  rivalName: string,
  rivalClass: ClassId,
  rivalRating: number
): GuidedStep[] {
  const heroArt = heroStandArt(heroClass);
  const rivalArt = heroStandArt(rivalClass);
  const rivalNeedsFlip = rivalClass === 'cleric';
  return [
    {
      speaker: `⚔️ ${rivalName} (ELO ${rivalRating})`,
      pointer: '🏆 ท้าดวล PvP Arena (1/2)',
      title: 'คู่ปรับรับคำท้าแล้ว!',
      body: `<i>"เด็ค 5 ยูนิตของข้าพร้อมแล้ว ${heroName}! มาดูกันว่าใครจะเป็นยอดนักรบแห่งลานประลองเหมันต์!"</i>`,
      leftArt: heroArt,
      rightArt: rivalArt,
      activeSide: 'right',
      rightFlip: rivalNeedsFlip
    },
    {
      speaker: `🦌 ${heroName}`,
      pointer: '🔥 พร้อมประลองฝีมือ! (2/2)',
      title: 'จัดเต็มได้เลย!',
      body: `<i>"ได้เลย ${rivalName}! ระวังคอมโบระเบิดบล็อกของข้าให้ดีล่ะ!"</i>`,
      leftArt: heroArt,
      rightArt: rivalArt,
      activeSide: 'left',
      rightFlip: rivalNeedsFlip
    }
  ];
}

/**
 * Post-battle victory dialogues shown after defeating Bosses (Stages 3, 6, 9, 12).
 * (Stage 15 uses getEndingStory!)
 */
export function getPostBattleStory(
  stageId: number,
  heroName: string,
  classId: ClassId = 'striker'
): { id: string; steps: GuidedStep[] } | null {
  const heroArt = heroStandArt(classId);
  switch (stageId) {
    case 3:
      return {
        id: 'post_boss_3_v2',
        steps: [
          {
            speaker: '🍪 ขุนพลขนมปังขิง (ได้สติ)',
            pointer: '🎉 หลังจบศึกเขต 1 (1/2)',
            title: 'คำสาปไอซิ่งสลายไปแล้ว!',
            body: `<i>"อุ๊ย... หัวข้าโล่งขึ้นเยอะเลย! ขอบใจนะ ${heroName} ที่ช่วยอัดข้าจนได้สติ เอาเสบียงกับสมบัติพวกนี้กลับไปพัฒนาแคมป์ได้เลย ทางไปลานหิมะเหนือเปิดแล้ว!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '✨ ภารกิจเขต 1 สำเร็จ! (2/2)',
            title: 'พักฟื้นแล้วมุ่งหน้าต่อ!',
            body: `<i>"ดีใจที่ได้สติกลับมา${politeEnd(classId)}หัวหน้าเชฟ! ฝากดูแลหมู่บ้านด้วยนะ ข้าจะรีบมุ่งหน้าไปลานหิมะเหนือต่อทันที!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 6:
      return {
        id: 'post_boss_6_v2',
        steps: [
          {
            speaker: '⛄ ราชาตุ๊กตาหิมะ (สงบลง)',
            pointer: '🎉 หลังจบศึกเขต 2 (1/2)',
            title: 'พายุหิมะหยุดพัดแล้ว!',
            body: `<i>"โฮ่... พลังของเจ้าอบอุ่นจนละลายคำสาปในใจข้าได้จริง... จงมุ่งหน้าสู่หอคอยนัทแคร็กเกอร์เถิด ${heroName} แม่ทัพของเล่นกำลังรอท้าทายเจ้าอยู่!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '✨ ภารกิจเขต 2 สำเร็จ! (2/2)',
            title: 'สู่หอคอยนัทแคร็กเกอร์!',
            body: `<i>"ขอบคุณท่านราชาตุ๊กตาหิมะ! ข้าจะไปปลุกแม่ทัพของเล่นให้ได้สติเหมือนกัน!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 9:
      return {
        id: 'post_boss_9_v2',
        steps: [
          {
            speaker: '💂 จอมพลนัทแคร็กเกอร์ (คำนับ)',
            pointer: '🎉 หลังจบศึกเขต 3 (1/2)',
            title: 'เกียรติยศกลับคืนสู่หอคอย!',
            body: `<i>"ฝีมือและจิตใจของเจ้าน่านับถือยิ่งนัก ${heroName}! ข้าจะให้กองทหารช่วยคุ้มกันหมู่บ้านเรนเดียร์ไว้ให้ ส่วนเจ้าจงรีบไปช่วยราชินีหิมะที่ปราสาทผลึกเถิด!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '✨ ภารกิจเขต 3 สำเร็จ! (2/2)',
            title: 'มุ่งหน้าสู่ปราสาทเจ้าหญิงหิมะ!',
            body: `<i>"ฝากหมู่บ้านไว้กับท่านด้วยนะท่านจอมพล ข้าจะรีบไปช่วยราชินีหิมะเดี๋ยวนี้!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 12:
      return {
        id: 'post_boss_12_v2',
        steps: [
          {
            speaker: '❄️ ราชินีหิมะเยือกแข็ง (หลุดพ้นคำสาป)',
            pointer: '🎉 หลังจบศึกเขต 4 (1/2)',
            title: 'น้ำแข็งในหัวใจละลายแล้ว!',
            body: `<i>"มงกุฎคำสาปแตกแล้ว... ขอบคุณมากนะ ${heroName} ข้าขอเปิดสะพานน้ำแข็งสู่ยอดเขาแครมปัสให้เจ้า... ฝากหยุดจอมมารด้วยนะ!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '🔥 เปิดเส้นทางสู่ยอดเขาแครมปัส! (2/2)',
            title: 'ศึกสุดท้ายกำลังรออยู่!',
            body: `<i>"พักผ่อนเถอะ${politeEnd(classId)}องค์ราชินี! ที่เหลือปล่อยให้เป็นหน้าที่ของข้ากับเผ่าเรนเดียร์เอง!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'left'
          }
        ]
      };
    default:
      return null;
  }
}

export function getEndingStory(
  heroName: string,
  totalStars: number,
  level: number,
  wins: number,
  classId: ClassId = 'striker'
): GuidedStep[] {
  const heroArt = heroStandArt(classId);
  return [
    {
      speaker: '😈 จอมมารแครมปัส',
      pointer: '✨ บทส่งท้าย (1/3)',
      title: 'พายุเหมันต์สลายลงแล้ว!',
      body: `<i>"อึก... พลังแห่งสายสัมพันธ์ของเผ่ากวางเรนเดียร์แข็งแกร่งถึงเพียงนี้เชียวรึ... คืนคริสต์มาสนี้ ข้ายอมแพ้ให้เจ้าแล้ว ${heroName}..."</i>`,
      leftArt: heroArt,
      rightArt: './assets/bosses/boss_5_stand.png',
      activeSide: 'right'
    },
    {
      speaker: '🦌 ผู้เฒ่าเรนเดียร์ & ชาวหมู่บ้าน',
      pointer: '🎄 ฉากจบแห่งความอบอุ่น (2/3)',
      title: 'แสงดาวคริสต์มาสส่องสว่างอีกครั้ง!',
      body: `เมื่อจอมมารแครมปัสพ่ายแพ้ พายุหิมะมืดมิดก็จางหายไป แสงออโรร่าพาสเทลกลับมาส่องสว่างเหนือหมู่บ้านเรนเดียร์ เสียงระฆังและกลิ่นโกโก้อุ่นอบอวลไปทั่วทั้ง 5 ดินแดน!`,
      leftArt: heroArt,
      rightArt: './assets/npcs/cabin.png',
      activeSide: 'both'
    },
    {
      speaker: '🏆 XMAS MERGE RPG — THE END',
      pointer: '🌟 บันทึกเกียรติยศผู้กอบกู้ (3/3)',
      title: `ขอแสดงความยินดี ท่านผู้กล้า ${heroName}!`,
      body: `<b>• ระดับฮีโร่:</b> LV.${level}<br><b>• ดาวสะสมทั้งหมด:</b> ${totalStars} / 45 ★<br><b>• ชัยชนะรวม:</b> ${wins} ครั้ง<br><br>ขอบคุณที่ร่วมผจญภัย! คุณยังสามารถกลับแคมป์ไปเก็บดาวให้ครบ 45 ดวง อัปเกรดยูนิต และท้าดวล PvP ออนไลน์ต่อได้เสมอ ❤️`,
      leftArt: heroArt,
      activeSide: 'left'
    }
  ];
}
