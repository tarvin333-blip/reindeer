import type { GearLook } from './gearLook';
import { HAIR_COLORS, TRIM_COLORS } from '../data/palette';
import { HAIR_STYLES, RACES, type ClassId, type RaceId } from '../data/racesAndClasses';
import { isAdultMode, save } from '../state/saveStore';
import { px, shadeHex } from './pixelPrimitives';
import { lookOf } from '../data/itemsAndStages';

export interface HeroRenderOptions {
  raceId?: RaceId;
  classId?: ClassId;
  hairColor?: string;
  hairStyle?: number;
  trimColor?: string;
  equipped?: { head?: string; outfit?: string; weapon?: string };
  /** What the chibi wears (PATCH 261); without it another player's hero has its own hair and weapon. */
  gear?: GearLook;
  naked?: boolean;
  abStage?: number;
  bob?: boolean;
  swing?: boolean;
  flipX?: boolean;
}

export function drawHero24(canvasEl: HTMLCanvasElement | null, opts: HeroRenderOptions = {}): void {
  if (!canvasEl) return;
  const c = canvasEl.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 24, 24);
  c.save();
  if (opts.flipX) {
    c.translate(24, 0);
    c.scale(-1, 1);
  }

  const raceId = opts.raceId || save.raceId;
  const race = RACES.find(r => r.id === raceId) || RACES[0];
  const isDeer = !!race.antlers;
  const isFem = !!race.female;
  const hair = opts.hairColor || save.hairColor || HAIR_COLORS[0];
  const styleIdx = opts.hairStyle !== undefined ? opts.hairStyle : (save.hairStyle || 0);
  const styleList = HAIR_STYLES[race.id] || HAIR_STYLES.reindeer_m;
  const hStyle = (styleList[styleIdx % styleList.length] || styleList[0]).id;
  const trim = opts.trimColor || save.trimColor || TRIM_COLORS[0];
  const eq = opts.equipped || save.equipped;
  const naked = !!opts.naked;
  const hasHat = !naked && eq && !!eq.head;
  const ab = isAdultMode() ? (opts.abStage || 0) : 0;
  const dy = opts.bob ? 1 : 0;
  const swing = !!opts.swing;

  const hairL = shadeHex(hair, 24);
  const hairD = shadeHex(hair, -28);
  const skin = race.skin;
  const skinL = shadeHex(skin, 18);
  const skinD = shadeHex(skin, -24);
  const blush = '#e69ea6';
  const eye = '#43394f';

  const hy = (isDeer ? 6 : 5) + dy;
  const by = 14 + dy;

  function drawTallAntlers(upperTipsOnly: boolean): void {
    const ant = '#9c6f4e';
    const antL = '#c99c77';
    const antD = '#6e4930';
    if (!upperTipsOnly) {
      px(c!, 8, hy - 1, antD, 1, 2); px(c!, 7, hy - 2, ant, 1, 2);
      px(c!, 15, hy - 1, antD, 1, 2); px(c!, 16, hy - 2, ant, 1, 2);
    }
    px(c!, 6, hy - 4, ant, 1, 3); px(c!, 5, hy - 6, antL, 1, 3);
    px(c!, 17, hy - 4, ant, 1, 3); px(c!, 18, hy - 6, antL, 1, 3);
    px(c!, 8, hy - 3, ant, 1, 2); px(c!, 9, hy - 4, antL, 1, 2);
    px(c!, 15, hy - 3, ant, 1, 2); px(c!, 14, hy - 4, antL, 1, 2);
    px(c!, 5, hy - 3, ant, 1, 1); px(c!, 4, hy - 4, antL, 1, 2);
    px(c!, 18, hy - 3, ant, 1, 1); px(c!, 19, hy - 4, antL, 1, 2);
  }

  if (isDeer) px(c, 8, 22, '#7b8e9c', 8, 1);
  else px(c, 6, 22, '#7b8e9c', 12, 1);

  // 1) BACK HAIR LAYER
  if (hStyle === 'long') {
    px(c, 6, hy + 3, hairD, 2, 9); px(c, 16, hy + 3, hairD, 2, 9);
    px(c, 6, hy + 4, hair, 1, 6);  px(c, 17, hy + 4, hair, 1, 6);
  } else if (hStyle === 'twin') {
    px(c, 4, hy + 3, hairD, 2, 7); px(c, 5, hy + 2, hair, 2, 6); px(c, 5, hy + 3, '#dfb96e', 1, 1);
    px(c, 18, hy + 3, hairD, 2, 7); px(c, 17, hy + 2, hair, 2, 6); px(c, 18, hy + 3, '#dfb96e', 1, 1);
  } else if (hStyle === 'bob') {
    px(c, 6, hy + 3, hairD, 2, 6); px(c, 16, hy + 3, hairD, 2, 6);
    px(c, 6, hy + 3, hair, 1, 4);  px(c, 17, hy + 3, hair, 1, 4);
  } else if (hStyle === 'pony') {
    px(c, 15, hy - 1, hairD, 3, 2); px(c, 17, hy + 1, hair, 2, 6); px(c, 18, hy + 3, hairD, 2, 5);
    px(c, 15, hy, '#cf7278', 2, 1);
  } else if (hStyle === 'wavy') {
    px(c, 6, hy + 4, hairD, 2, 8); px(c, 5, hy + 6, hair, 2, 4);
    px(c, 16, hy + 4, hairD, 2, 8); px(c, 17, hy + 6, hair, 2, 4);
  } else if (hStyle === 'buns') {
    px(c, 5, hy + 1, hair, 2, 3); px(c, 5, hy + 1, hairL, 1, 1);
    px(c, 17, hy + 1, hair, 2, 3); px(c, 18, hy + 1, hairL, 1, 1);
  } else if (hStyle === 'hime') {
    px(c, 6, hy + 3, hairD, 2, 9); px(c, 16, hy + 3, hairD, 2, 9);
  } else if (hStyle === 'braid') {
    px(c, 6, hy + 4, hairD, 2, 8); px(c, 6, hy + 5, hair, 1, 2); px(c, 6, hy + 8, hair, 1, 2);
    px(c, 6, hy + 11, '#cf7278', 2, 1);
  } else if (hStyle === 'messy' || hStyle === 'shaggy') {
    px(c, 6, hy + 3, hairD, 1, 4); px(c, 17, hy + 3, hairD, 1, 4);
  }

  // 2) REINDEER BASE ANTLERS & CUTE EARS
  if (isDeer) {
    drawTallAntlers(false);
    px(c, 5, hy + 2, skinD, 2, 2); px(c, 6, hy + 3, '#ebb4ba', 1, 1);
    px(c, 17, hy + 2, skinD, 2, 2); px(c, 17, hy + 3, '#ebb4ba', 1, 1);
  }

  // 3) HEAD & FACE
  if (isDeer) {
    px(c, 7, hy + 2, skin, 10, 5);
    px(c, 8, hy + 7, skin, 8, 1);
    px(c, 8, hy + 7, skinD, 8, 1);
    px(c, 10, hy + 5, skinL, 4, 2);
    px(c, 11, hy + 5, '#9e625b', 2, 1);
  } else {
    px(c, 7, hy + 3, skin, 10, 6);
    px(c, 7, hy + 8, skinD, 10, 1);
  }

  const eyeY = isDeer ? hy + 3 : hy + 5;
  px(c, 9, eyeY, eye, 1, 2);
  px(c, 14, eyeY, eye, 1, 2);
  px(c, 8, eyeY + 2, blush, 1, 1);
  px(c, 15, eyeY + 2, blush, 1, 1);

  // 4) FRONT HAIRSTYLE LAYER
  px(c, 7, hy, hair, 10, 3);
  px(c, 8, hy, hairL, 5, 1);

  if (hStyle === 'short') {
    px(c, 7, hy + 2, hair, 3, 2); px(c, 14, hy + 2, hair, 3, 2);
    px(c, 10, hy + 2, hairD, 4, 1);
  } else if (hStyle === 'spiky') {
    if (!hasHat) {
      px(c, 8, hy - 2, hair, 2, 2); px(c, 8, hy - 2, hairL, 1, 1);
      px(c, 11, hy - 2, hair, 2, 2); px(c, 11, hy - 2, hairL, 1, 1);
      px(c, 14, hy - 1, hair, 2, 1);
    }
    px(c, 7, hy + 2, hair, 2, 2); px(c, 11, hy + 2, hairD, 2, 2); px(c, 15, hy + 2, hair, 2, 2);
  } else if (hStyle === 'parted') {
    px(c, 7, hy + 2, hair, 6, 2); px(c, 14, hy + 2, hairD, 3, 1);
    px(c, 6, hy + 2, hairD, 1, 3); px(c, 17, hy + 2, hairD, 1, 2);
  } else if (hStyle === 'messy') {
    px(c, 6, hy + 1, hair, 12, 2);
    px(c, 7, hy + 2, hair, 3, 2); px(c, 10, hy + 2, hairD, 2, 2); px(c, 13, hy + 2, hair, 4, 2);
  } else if (hStyle === 'long' || hStyle === 'hime') {
    px(c, 7, hy + 2, hair, 10, 1);
    px(c, 7, hy + 3, hair, 2, 3); px(c, 15, hy + 3, hair, 2, 3);
  } else if (hStyle === 'twin' || hStyle === 'buns') {
    px(c, 7, hy + 2, hair, 4, 2); px(c, 13, hy + 2, hair, 4, 2);
    px(c, 11, hy + 2, hairL, 2, 1);
  } else if (hStyle === 'bob') {
    px(c, 7, hy + 2, hair, 10, 1);
    px(c, 6, hy + 2, hair, 2, 5); px(c, 16, hy + 2, hair, 2, 5);
  } else if (hStyle === 'pony') {
    px(c, 7, hy + 2, hair, 3, 1); px(c, 14, hy + 2, hair, 3, 1);
    px(c, 9, hy + 1, hairL, 6, 1);
  } else if (hStyle === 'tuft') {
    px(c, 9, hy - 1, hair, 6, 2); px(c, 10, hy - 1, hairL, 3, 1);
    px(c, 10, hy + 1, hairD, 4, 1);
  } else if (hStyle === 'swept') {
    px(c, 7, hy + 1, hair, 7, 2); px(c, 8, hy + 2, hairD, 4, 1);
  } else if (hStyle === 'shaggy') {
    px(c, 7, hy + 1, hair, 10, 2);
    px(c, 7, hy + 2, hairD, 2, 2); px(c, 11, hy + 2, hair, 2, 1); px(c, 15, hy + 2, hairD, 2, 2);
  } else if (hStyle === 'crest') {
    if (!hasHat) {
      px(c, 10, hy - 2, hair, 4, 3); px(c, 11, hy - 2, hairL, 2, 2);
    }
    px(c, 9, hy + 1, hairD, 6, 1);
  } else if (hStyle === 'wavy' || hStyle === 'braid') {
    px(c, 7, hy + 1, hair, 5, 2); px(c, 13, hy + 1, hair, 4, 2);
    px(c, 7, hy + 2, hairD, 2, 2); px(c, 15, hy + 2, hairD, 2, 2);
  }

  // 5) DISTINCT BODY SILHOUETTES & LEGS
  const outId = naked ? 'casual' : lookOf((eq && eq.outfit) || 'outfit_striker');
  const outMap: Record<string, { main: string; hi: string; sh: string; acc: string }> = {
    casual:          { main: '#9b91a8', hi: '#bdb4c9', sh: '#786e85', acc: trim },
    outfit_striker:  { main: '#cf7278', hi: '#e69ea3', sh: '#9c4d54', acc: trim },
    outfit_vanguard: { main: '#a58fbc', hi: '#c9b8db', sh: '#745e8c', acc: '#dfb96e' },
    outfit_frost:    { main: '#83a8c2', hi: '#b1cee3', sh: '#557994', acc: '#e8dfd0' },
    outfit_cleric:   { main: '#7ea890', hi: '#accbb9', sh: '#517862', acc: '#e8dfd0' },
    outfit_archer:   { main: '#4f8a5c', hi: '#7fb98b', sh: '#2f5d39', acc: '#efe6d8' },
    outfit_reaper:   { main: '#a8293a', hi: '#d46676', sh: '#6a1824', acc: '#e8f4fb' },
    outfit_apron:    { main: '#e6dccb', hi: '#f2eadc', sh: '#bfb19b', acc: '#cf7278' },
    outfit_yukata:   { main: '#d98c9e', hi: '#edb5c2', sh: '#a35d6e', acc: '#dfb96e' }
  };
  const oc = outMap[outId] || outMap.casual;

  if (isDeer) {
    px(c, 9, 19, skinD, 2, 3);  px(c, 13, 19, skinD, 2, 3);
    px(c, 9, 19, skin, 1, 2);   px(c, 13, 19, skin, 1, 2);
    px(c, 9, 22, '#54424d', 2, 1); px(c, 13, 22, '#54424d', 2, 1);

    const shX = isFem ? 7 : 6;
    const shW = isFem ? 10 : 12;
    if (ab === 0) {
      px(c, shX, by, oc.main, shW, 2);
      px(c, shX + 1, by, oc.hi, Math.floor(shW * 0.45), 1);
      px(c, shX, by + 2, oc.sh, 2, 1); px(c, shX + shW - 2, by + 2, oc.sh, 2, 1);
      px(c, 8, by + 2, oc.main, 8, 2);
      px(c, 9, by + 4, oc.sh, 6, 1);
      px(c, 11, by + 1, oc.acc, 2, 3);
      px(c, 10, by, skinD, 4, 1); px(c, 11, by, skinL, 2, 1);
    } else if (ab === 1) {
      px(c, shX, by, skin, shW, 2);
      px(c, 9, by, skinL, 6, 2);
      px(c, shX, by + 1, oc.main, shW - 3, 2);
      px(c, 8, by + 2, oc.main, 8, 2);
      px(c, 9, by + 4, oc.sh, 6, 1);
      px(c, 11, by + 1, oc.acc, 2, 3);
    } else {
      px(c, shX, by, skin, shW, 2);
      px(c, 9, by, skinL, 6, 2);
      px(c, 8, by + 1, '#e8dfd0', 8, 2);
      px(c, 9, by + 3, oc.main, 6, 2);
      px(c, 10, by + 3, oc.acc, 4, 1);
      px(c, 15, eyeY + 1, '#83a8c2', 1, 2);
    }
  } else {
    if (isFem) {
      px(c, 8, 19, '#705d75', 3, 3); px(c, 13, 19, '#705d75', 3, 3);
      px(c, 8, 21, '#58485e', 3, 1); px(c, 13, 21, '#58485e', 3, 1);
    } else {
      px(c, 7, 19, '#705d75', 4, 3); px(c, 13, 19, '#705d75', 4, 3);
      px(c, 7, 21, '#58485e', 4, 1); px(c, 13, 21, '#58485e', 4, 1);
    }

    if (ab === 0) {
      px(c, 7, by, oc.main, 10, 6);
      px(c, 8, by, oc.hi, 4, 2);
      px(c, 7, by + 5, oc.sh, 10, 1);
      px(c, 11, by, oc.acc, 2, 5);
      if (!isFem) { px(c, 6, by + 1, oc.sh, 1, 3); px(c, 17, by + 1, oc.sh, 1, 3); }
    } else if (ab === 1) {
      px(c, 7, by, skin, 10, 6);
      px(c, 7, by + 1, oc.main, 7, 5);
      px(c, 14, by + 2, oc.main, 3, 4);
      px(c, 10, by, oc.acc, 2, 4);
      px(c, 7, by + 5, oc.sh, 10, 1);
      px(c, 15, by, blush, 2, 1);
    } else {
      px(c, 7, by, skin, 10, 6);
      px(c, 7, by + 4, skinD, 10, 1);
      px(c, 8, by + 1, '#e8dfd0', 8, 3);
      px(c, 7, by + 4, oc.main, 10, 2);
      px(c, 10, by + 4, oc.acc, 4, 1);
      px(c, 14, eyeY + 1, '#83a8c2', 1, 2);
    }
  }

  // 6) HEADGEAR LAYER
  const hOff = isDeer ? 1 : 0;
  if (hasHat && eq.head) {
    const hid = lookOf(eq.head);
    if (hid === 'head_beanie') {
      px(c, 6, 3 + hOff + dy, '#cf7278', 12, 4); px(c, 8, 2 + hOff + dy, '#e69ea3', 8, 2);
      px(c, 6, 6 + hOff + dy, '#efe6d8', 12, 2); px(c, 11, 1 + hOff + dy, '#efe6d8', 2, 2);
    } else if (hid === 'head_helm') {
      px(c, 6, 2 + hOff + dy, '#a58fbc', 12, 5); px(c, 8, 2 + hOff + dy, '#d2c2e3', 6, 2);
      px(c, 6, 6 + hOff + dy, '#dfb96e', 12, 1); px(c, 11, 1 + hOff + dy, '#cf7278', 2, 3);
    } else if (hid === 'head_wizard') {
      px(c, 5, 6 + hOff + dy, '#557994', 14, 2); px(c, 7, 3 + hOff + dy, '#83a8c2', 10, 3);
      px(c, 9, 1 + hOff + dy, '#b1cee3', 6, 2); px(c, 7, 5 + hOff + dy, '#dfb96e', 10, 1);
    } else if (hid === 'head_hood') {
      px(c, 6, 3 + hOff + dy, '#7ea890', 12, 4); px(c, 8, 2 + hOff + dy, '#accbb9', 8, 2);
      px(c, 6, 6 + hOff + dy, '#e8dfd0', 12, 1);
    } else if (hid === 'head_elfcap') {
      px(c, 6, 3 + hOff + dy, '#3f7a4b', 12, 4); px(c, 8, 2 + hOff + dy, '#5f9a6e', 8, 2);
      px(c, 6, 6 + hOff + dy, '#2f5d39', 12, 1); px(c, 15, 1 + hOff + dy, '#e8dfd0', 2, 3);
    } else if (hid === 'head_frostantler') {
      px(c, 6, 5 + hOff + dy, '#b9e3f5', 12, 2); px(c, 7, 3 + hOff + dy, '#6d5a4f', 2, 3); px(c, 15, 3 + hOff + dy, '#6d5a4f', 2, 3);
      px(c, 11, 4 + hOff + dy, '#cf4b4b', 2, 2);
    } else if (hid === 'head_crown') {
      px(c, 7, 4 + hOff + dy, '#dfb96e', 10, 3); px(c, 7, 2 + hOff + dy, '#f0d89e', 2, 2);
      px(c, 11, 2 + hOff + dy, '#f0d89e', 2, 2); px(c, 15, 2 + hOff + dy, '#f0d89e', 2, 2);
      px(c, 11, 5 + hOff + dy, '#cf7278', 2, 1);
    } else if (hid === 'head_antler') {
      px(c, 7, 5 + hOff + dy, '#cf7278', 10, 2); px(c, 5, 1 + hOff + dy, '#dfb96e', 2, 4);
      px(c, 17, 1 + hOff + dy, '#dfb96e', 2, 4); px(c, 11, 4 + hOff + dy, '#7ea890', 2, 2);
    }
    if (isDeer) drawTallAntlers(true);
  }

  // 7) WEAPON LAYER
  if (!naked && eq && eq.weapon) {
    const wid = lookOf(eq.weapon);
    const wx = swing ? 19 : 18;
    const wy = (swing ? 13 : 15) + hOff + dy;

    if (wid === 'wpn_sword') {
      px(c, wx, wy - 8, '#dce7f0', 2, 9); px(c, wx, wy - 8, '#f1e9db', 1, 7);
      px(c, wx - 1, wy, '#dfb96e', 4, 2); px(c, wx, wy + 2, '#9e7250', 2, 2);
    } else if (wid === 'wpn_hammer') {
      px(c, wx, wy - 6, '#9e7250', 2, 10);
      px(c, wx - 2, wy - 9, '#a58fbc', 6, 4); px(c, wx - 1, wy - 9, '#d2c2e3', 4, 1);
      px(c, wx - 2, wy - 6, '#745e8c', 6, 1);
    } else if (wid === 'wpn_icestaff') {
      px(c, wx, wy - 6, '#8f6a56', 2, 10);
      px(c, wx - 1, wy - 10, '#83a8c2', 4, 4); px(c, wx, wy - 9, '#e6f0f7', 2, 2);
    } else if (wid === 'wpn_bellwand') {
      px(c, wx, wy - 6, '#b8946e', 2, 10);
      px(c, wx - 1, wy - 10, '#dfb96e', 4, 4); px(c, wx, wy - 9, '#f5e4b3', 2, 2);
    } else if (wid === 'wpn_bow') {
      px(c, wx + 1, wy - 9, '#b2302f', 2, 3); px(c, wx, wy - 6, '#b2302f', 2, 10);
      px(c, wx + 1, wy + 4, '#2f6b3f', 2, 3); px(c, wx - 1, wy - 8, '#efe6d8', 1, 14);
    } else if (wid === 'wpn_scythe') {
      px(c, wx, wy - 7, '#4a5663', 2, 12);
      px(c, wx - 5, wy - 10, '#9fdcf2', 8, 2); px(c, wx - 7, wy - 9, '#d5f3fc', 3, 2); px(c, wx - 6, wy - 8, '#73ccf5', 2, 1);
    } else if (wid === 'wpn_candygs') {
      px(c, wx - 1, wy - 10, '#cf7278', 3, 11); px(c, wx - 1, wy - 8, '#efe6d8', 3, 2);
      px(c, wx - 1, wy - 4, '#efe6d8', 3, 2); px(c, wx - 2, wy, '#dfb96e', 5, 2);
      px(c, wx, wy + 2, '#9c4d54', 2, 2);
    } else if (wid === 'wpn_krampaxe') {
      px(c, wx, wy - 7, '#6b5a7a', 2, 11);
      px(c, wx - 3, wy - 10, '#83a8c2', 4, 5); px(c, wx + 2, wy - 9, '#83a8c2', 2, 4);
      px(c, wx - 3, wy - 10, '#e6f0f7', 1, 5);
    }
  }

  // 8) FOREGROUND GRIPPING HANDS
  const lxHand = 6;
  const rxHand = swing ? 18 : 17;
  px(c, lxHand, by + 2, skin, 2, 2);
  px(c, rxHand, swing ? by : by + 2, skin, 2, 2);

  // 9) VANGUARD TOWER SHIELD (off-hand winter paladin shield!)
  const activeClass = opts.classId || save.classId;
  const isVanguard = !naked && (activeClass === 'vanguard' || outId === 'outfit_vanguard');
  if (isVanguard) {
    const shdX = swing ? 3 : 2;
    const shdY = by + (swing ? -1 : 0);
    // Golden outer rim
    px(c, shdX, shdY, '#dfb96e', 6, 7);
    px(c, shdX + 1, shdY + 7, '#ad8942', 4, 1);
    px(c, shdX + 2, shdY + 8, '#ad8942', 2, 1);
    // Steel-lavender inner plate
    px(c, shdX + 1, shdY + 1, '#8b7da1', 4, 5);
    px(c, shdX + 1, shdY + 1, '#c9b8db', 2, 3);
    // Center frost-gold emblem cross
    px(c, shdX + 2, shdY + 2, '#faecc2', 2, 3);
    px(c, shdX + 1, shdY + 3, '#faecc2', 4, 1);
  }
  c.restore();
}
