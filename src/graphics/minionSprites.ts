import { getUnitSprite16 } from './unitSpriteCatalog';
import { wildFoe, wildKinds } from '../data/wildFoes';
import type { MinionType } from '../data/itemsAndStages';
import { px } from './pixelPrimitives';

/**
 * 24×24 Cozy Pastel pixel sprites for regular (non-boss) enemies.
 * All face LEFT toward the hero. abStage 0..3 = progressive damage (cracks / lost gear).
 * Strict palette rule: no pure #FFFFFF / #000000.
 */
/** Sprites drawn facing right that need mirroring so they face the hero (left). */
const MIRROR: ReadonlySet<string> = new Set(['candyslime','forkimp']);

/** Cached per type + damage stage. Mirroring uses drawImage, never getImageData: a GPU read-back
 *  froze phone frames on every HUD update in Wilds battles (PATCH 66 lag fix). */
const minionCache = new Map<string, HTMLCanvasElement>();
export function drawMinion24(c: CanvasRenderingContext2D, type: MinionType, abStage = 0): void {
  const key = `${type}|${abStage}`;
  let cv = minionCache.get(key);
  if (!cv) {
    const raw = document.createElement('canvas');
    raw.width = raw.height = 24;
    drawMinionRaw(raw.getContext('2d')!, type, abStage);
    cv = raw;
    if (MIRROR.has(type)) {
      const m = document.createElement('canvas');
      m.width = m.height = 24;
      const mg = m.getContext('2d')!;
      mg.translate(24, 0);
      mg.scale(-1, 1);
      mg.drawImage(raw, 0, 0);
      cv = m;
    }
    minionCache.set(key, cv);
  }
  c.drawImage(cv, 0, 0);
}

function drawMinionRaw(c: CanvasRenderingContext2D, type: MinionType, abStage = 0): void {
  const eye = '#43394f';
  const foe = wildFoe(type);
  if (foe) {
    c.imageSmoothingEnabled=false;
    c.drawImage(getUnitSprite16(foe.sprite),0,0,24,24);
    // A hostile aura loses one spark with each damage stage.
    for(let i=0;i<4-abStage;i++) {
      const x=i%2 ? 20 : 2, y=[6,10,15,3][i];
      px(c,x-1,y,foe.tint,3,1); px(c,x,y-1,foe.tint,1,3); px(c,x,y,'#fff6d8');
    }
    return;
  }
  switch (type) {
    case 'cookie': {
      // ทหารคุกกี้ขิง — little gingerbread soldier with candy-cane spear
      const sk = '#c48654', skL = '#dca06e', skD = '#8f5932', ice = '#f0e8dc';
      px(c, 9, 4, sk, 7, 6); px(c, 10, 4, skL, 4, 2);
      px(c, 10, 6, eye, 1, 1); px(c, 14, 6, eye, 1, 1);
      px(c, 11, 8, ice, 3, 1); // icing smile
      if (abStage < 2) { px(c, 9, 3, '#b84852', 7, 2); px(c, 12, 2, '#dfb96e', 1, 1); } // red cap
      px(c, 8, 10, sk, 9, 7); px(c, 9, 10, skL, 3, 5);
      px(c, 8, 11, ice, 9, 1); px(c, 8, 15, ice, 9, 1); // icing zigzag
      if (abStage < 1) { px(c, 12, 12, '#cf5d68', 1, 1); px(c, 12, 14, '#7ea890', 1, 1); } // candy buttons
      px(c, 9, 17, skD, 3, 4); px(c, 13, 17, skD, 3, 4);
      if (abStage >= 2) { px(c, 15, 12, '#e8dfd0', 2, 2); px(c, 16, 5, '#e8dfd0', 1, 2); } // bite marks
      // Candy-cane spear
      px(c, 5, 3, '#f0e8dc', 2, 17); px(c, 5, 5, '#cf5d68', 2, 2); px(c, 5, 9, '#cf5d68', 2, 2); px(c, 5, 13, '#cf5d68', 2, 2);
      px(c, 3, 2, '#f0e8dc', 3, 2); px(c, 3, 2, '#cf5d68', 1, 2);
      break;
    }
    case 'candyslime': {
      // สไลม์เยลลี่ลูกกวาด — wobbly pink jelly with a wrapped candy inside
      const j = '#e3a2a7', jL = '#f2c8cb', jD = '#b8666e';
      const squish = abStage >= 2 ? 2 : 0;
      px(c, 5, 10 + squish, jD, 15, 11 - squish);
      px(c, 6, 9 + squish, j, 13, 11 - squish);
      px(c, 8, 7 + squish, j, 9, 3);
      px(c, 9, 8 + squish, jL, 4, 3); px(c, 7, 11 + squish, jL, 2, 2);
      px(c, 9, 13, eye, 2, 2); px(c, 15, 13, eye, 2, 2);
      px(c, 10, 13, '#f2ede4', 1, 1); px(c, 16, 13, '#f2ede4', 1, 1);
      px(c, 12, 16, jD, 3, 1); // mouth
      if (abStage < 1) { px(c, 13, 18, '#dfb96e', 3, 2); px(c, 12, 18, '#7ea890', 1, 2); px(c, 16, 18, '#7ea890', 1, 2); } // candy core
      // drips
      px(c, 6, 20, jD, 2, 1); px(c, 17, 20, jD, 2, 1);
      if (abStage >= 1) { px(c, 3, 18, j, 2, 2); px(c, 20, 16, j, 2, 2); } // splatter bits
      break;
    }
    case 'snowimp': {
      // ภูตหิมะจอมซน — tiny frost imp with pom-pom beanie and icicle claws
      const b = '#c2dff2', bL = '#e6f0f7', bD = '#83a8c2';
      if (abStage < 2) { px(c, 8, 2, '#a58fbc', 9, 4); px(c, 7, 5, '#c7b6d9', 11, 2); px(c, 15, 1, '#f2ede4', 3, 3); }
      px(c, 8, 7, b, 9, 7); px(c, 9, 7, bL, 4, 3);
      px(c, 6, 8, bD, 2, 3); px(c, 17, 8, bD, 2, 3); // pointy ears
      px(c, 9, 10, '#4d92c4', 2, 2); px(c, 14, 10, '#4d92c4', 2, 2);
      px(c, 11, 12, '#9c4d54', 3, 1); // grin
      px(c, 9, 14, b, 7, 5); px(c, 10, 14, bL, 3, 3);
      px(c, 9, 19, bD, 2, 3); px(c, 14, 19, bD, 2, 3);
      // Icicle claw reaching left + snowball
      px(c, 5, 14, b, 4, 2); px(c, 3, 13, '#e6f4fc', 2, 1); px(c, 3, 16, '#e6f4fc', 2, 1);
      px(c, 1, 9, '#e6f0f7', 4, 4); px(c, 2, 10, '#f2ede4', 2, 2);
      if (abStage >= 1) px(c, 16, 15, bD, 2, 2);
      break;
    }
    case 'frostwolf': {
      // หมาป่าน้ำแข็ง — crouched ice wolf with crystal mane, snout pointing left
      const f = '#aecbe0', fL = '#d6e6f2', fD = '#6e8fa8';
      px(c, 8, 11, f, 13, 7); px(c, 9, 11, fL, 9, 3); // body
      px(c, 19, 9, fD, 3, 4); px(c, 21, 7, f, 2, 3); // tail
      px(c, 2, 9, f, 8, 6); px(c, 3, 9, fL, 5, 2); // head
      px(c, 0, 12, fD, 3, 3); px(c, 0, 12, '#5a4c69', 1, 1); // snout + nose
      px(c, 4, 7, fD, 2, 3); px(c, 7, 7, fD, 2, 3); // ears
      px(c, 4, 11, '#64b2e8', 2, 1); // glowing eye
      px(c, 1, 15, '#f2ede4', 1, 1); px(c, 3, 15, '#f2ede4', 1, 1); // fangs
      if (abStage < 2) { px(c, 9, 8, '#e6f4fc', 2, 3); px(c, 12, 7, '#c2dff2', 2, 4); px(c, 15, 8, '#e6f4fc', 2, 3); } // crystal mane
      px(c, 8, 18, fD, 2, 4); px(c, 12, 18, fD, 2, 4); px(c, 16, 18, fD, 2, 4); px(c, 19, 18, fD, 2, 4);
      if (abStage >= 1) { px(c, 13, 13, '#9c4d54', 3, 1); }
      break;
    }
    case 'toysoldier': {
      // ทหารของเล่นไขลาน — wind-up toy soldier with tall bearskin hat & bayonet, key on back
      const sk = '#f0ceb0', red = '#b8424c', blue = '#5a6f9e', gold = '#dfb96e';
      if (abStage < 2) { px(c, 9, 0, '#4a3f57', 7, 6); px(c, 10, 1, '#5a4c69', 3, 3); px(c, 12, 4, gold, 2, 1); }
      px(c, 9, 6, sk, 7, 4); px(c, 10, 7, eye, 1, 1); px(c, 14, 7, eye, 1, 1);
      px(c, 9, 8, '#e3a2a7', 1, 1); px(c, 15, 8, '#e3a2a7', 1, 1); // rosy painted cheeks
      px(c, 8, 10, red, 9, 7); px(c, 12, 10, gold, 1, 7); px(c, 8, 10, gold, 2, 1); px(c, 15, 10, gold, 2, 1);
      px(c, 8, 16, '#efe6d8', 9, 1); // belt
      px(c, 9, 17, blue, 3, 5); px(c, 13, 17, blue, 3, 5);
      // Wind-up key on back
      px(c, 17, 12, '#c4a468', 2, 1); px(c, 19, 10, gold, 2, 2); px(c, 19, 13, gold, 2, 2);
      // Rifle with bayonet pointing left
      px(c, 2, 12, '#8f5932', 7, 2); px(c, 0, 12, '#d6e6f2', 3, 1);
      if (abStage >= 1) { px(c, 10, 12, '#5a4c69', 2, 1); px(c, 14, 14, '#5a4c69', 1, 2); } // paint chips
      break;
    }
    case 'ratknight': {
      // อัศวินหนูราชันย์ — grey mouse knight with tiny crown, cape & rapier
      const m = '#a89fb4', mL = '#c9c2d3', mD = '#776e85', pink = '#e3a2a7';
      px(c, 15, 10, '#7a4a8c', 5, 9); // purple cape
      px(c, 6, 3, mD, 4, 4); px(c, 7, 4, pink, 2, 2); // big ears
      px(c, 14, 3, mD, 4, 4); px(c, 15, 4, pink, 2, 2);
      px(c, 7, 6, m, 10, 6); px(c, 8, 6, mL, 5, 2);
      px(c, 4, 9, m, 4, 3); px(c, 3, 10, pink, 1, 1); // snout + nose
      px(c, 9, 8, eye, 1, 2); px(c, 13, 8, eye, 1, 2);
      if (abStage < 2) { px(c, 9, 3, '#dfb96e', 5, 2); px(c, 9, 2, '#dfb96e', 1, 1); px(c, 11, 2, '#dfb96e', 1, 1); px(c, 13, 2, '#dfb96e', 1, 1); }
      px(c, 7, 12, abStage < 1 ? '#c2c9d6' : m, 9, 6); // breastplate
      if (abStage < 1) px(c, 8, 13, '#e6f0f7', 3, 2);
      px(c, 8, 18, mD, 3, 4); px(c, 13, 18, mD, 3, 4);
      px(c, 16, 19, pink, 5, 1); px(c, 20, 17, pink, 1, 2); // tail
      // Rapier pointing left
      px(c, 5, 13, '#dfb96e', 2, 2); px(c, 0, 13, '#d6e6f2', 5, 1);
      break;
    }
    case 'icewisp': {
      // วิญญาณแสงน้ำแข็ง — floating cyan flame spirit with crystal shards orbiting
      const w = '#9fd6ec', wL = '#d4eef8', wD = '#5aa1c4';
      px(c, 8, 6, wD, 9, 12); px(c, 9, 4, w, 7, 13); px(c, 11, 2, w, 3, 3); px(c, 12, 0, wL, 1, 2);
      px(c, 10, 6, wL, 5, 7);
      px(c, 10, 9, '#43617a', 2, 2); px(c, 14, 9, '#43617a', 2, 2); // hollow eyes
      px(c, 12, 13, '#43617a', 2, 1);
      // Wispy tail
      px(c, 10, 18, w, 5, 2); px(c, 12, 20, wD, 3, 2); px(c, 14, 22, wD, 2, 1);
      if (abStage < 2) { px(c, 3, 7, '#e6f4fc', 2, 3); px(c, 19, 10, '#e6f4fc', 2, 3); px(c, 5, 15, '#c2dff2', 2, 2); }
      if (abStage >= 1) { px(c, 9, 14, '#7a9db5', 2, 2); }
      break;
    }
    case 'crystalgolem': {
      // โกเลมคริสตัลผู้พิทักษ์ — hulking lavender-ice crystal golem
      const g = '#b4a0cc', gL = '#d6cbe6', gD = '#7c6a98', cr = '#c2dff2';
      px(c, 7, 3, g, 10, 6); px(c, 8, 3, gL, 5, 2); // head block
      px(c, 9, 5, '#64b2e8', 2, 2); px(c, 13, 5, '#64b2e8', 2, 2); // glowing eyes
      px(c, 4, 9, g, 16, 9); px(c, 5, 9, gL, 6, 4); // massive torso
      if (abStage < 2) { px(c, 10, 11, cr, 4, 4); px(c, 11, 12, '#e6f4fc', 2, 2); } // core crystal
      else { px(c, 10, 11, gD, 4, 4); }
      if (abStage < 1) { px(c, 6, 6, cr, 2, 4); px(c, 17, 5, cr, 2, 5); } // shoulder spikes
      px(c, 1, 10, gD, 4, 9); px(c, 0, 16, g, 5, 4); // left fist (attacking)
      px(c, 19, 10, gD, 3, 8);
      px(c, 6, 18, gD, 4, 4); px(c, 14, 18, gD, 4, 4);
      if (abStage >= 1) { px(c, 15, 12, '#5a4c69', 1, 3); px(c, 7, 14, '#5a4c69', 2, 1); } // cracks
      break;
    }
    case 'coalimp': {
      // ปีศาจถ่านหินเพลิง — charcoal imp with ember cracks & flame tuft
      const co = '#5a4c5e', coL = '#7a6b7e', coD = '#3f3546', em = '#f5a25b';
      px(c, 10, 1, em, 4, 3); px(c, 11, 0, '#f5c25b', 2, 2); // flame tuft
      px(c, 8, 4, co, 9, 7); px(c, 9, 4, coL, 4, 2);
      px(c, 7, 3, coD, 2, 3); px(c, 16, 3, coD, 2, 3); // horns
      px(c, 9, 7, '#f5c25b', 2, 1); px(c, 14, 7, '#f5c25b', 2, 1); // ember eyes
      px(c, 10, 9, em, 5, 1);
      px(c, 8, 11, co, 9, 7); px(c, 9, 12, em, 1, 3); px(c, 14, 13, em, 1, 3); px(c, 11, 15, em, 2, 1); // ember cracks
      px(c, 9, 18, coD, 3, 4); px(c, 13, 18, coD, 3, 4);
      px(c, 17, 15, coD, 4, 1); px(c, 20, 13, em, 2, 2); // tail
      // Flaming coal in hand (left)
      px(c, 5, 12, co, 3, 2); px(c, 1, 9, coD, 4, 4); px(c, 2, 10, em, 2, 2); px(c, 2, 7, '#f5c25b', 2, 2);
      if (abStage >= 2) { px(c, 10, 12, coL, 4, 3); }
      break;
    }
    case 'shadowelf':
    default: {
      // เอลฟ์เงามืดผู้ทรยศ — hooded dark elf with violet cloak & twin daggers
      const sk = '#c9b3c9', cl = '#4f3f63', clL = '#6b5884', clD = '#3a2e4a';
      px(c, 7, 3, cl, 11, 8); px(c, 9, 2, cl, 7, 2); // hood
      px(c, 9, 5, sk, 7, 5); px(c, 5, 6, sk, 3, 1); px(c, 17, 6, sk, 2, 1); // face + pointy ears
      px(c, 10, 7, '#cf7278', 2, 1); px(c, 14, 7, '#cf7278', 2, 1); // glowing red eyes
      if (abStage < 2) px(c, 9, 9, clD, 7, 2); // face mask
      px(c, 6, 11, cl, 13, 9); px(c, 8, 11, clL, 4, 6);
      if (abStage < 1) { px(c, 7, 15, '#a58fbc', 11, 1); px(c, 12, 15, '#dfb96e', 1, 1); } // sash
      px(c, 17, 13, clD, 4, 8); // cloak tail
      px(c, 8, 20, clD, 3, 2); px(c, 13, 20, clD, 3, 2);
      // Twin daggers (left)
      px(c, 4, 12, sk, 2, 2); px(c, 0, 11, '#c2c9d6', 4, 1);
      px(c, 4, 16, sk, 2, 2); px(c, 1, 17, '#c2c9d6', 3, 1);
      break;
    }
  }
}

export const MINION_TYPES: MinionType[] = [
  ...wildKinds,
  'cookie', 'candyslime', 'snowimp', 'frostwolf', 'toysoldier',
  'ratknight', 'icewisp', 'crystalgolem', 'coalimp', 'shadowelf'
];

export function isMinionType(t: string): t is MinionType {
  return (MINION_TYPES as string[]).includes(t);
}
