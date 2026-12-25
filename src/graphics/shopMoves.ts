import type { Move } from './boardSkins';

/** Generated (PATCH 271): the living parts of the shop skins. Windows of one side never overlap. */
export const SHOP_MOVES: Record<string, readonly Move[]> = {
  cocoa: [
    { side:0, x:20, y:2, w:96, h:88, sx:0, sy:0, n:11, ms:140, rest:900, at:0 }, // top
    { side:0, x:24, y:108, w:84, h:42, sx:0, sy:89, n:11, ms:130, rest:1300, at:600 }, // men
    { side:0, x:48, y:202, w:71, h:104, sx:0, sy:132, n:11, ms:140, rest:1800, at:1500 }, // deer
    { side:1, x:34, y:126, w:42, h:42, sx:0, sy:237, n:11, ms:150, rest:1600, at:400 }, // bear
  ],
  wyrm: [
    { side:0, x:0, y:0, w:160, h:132, sx:0, sy:0, n:11, ms:120, rest:2600, at:0 }, // dragon
    { side:0, x:10, y:166, w:108, h:92, sx:0, sy:133, n:11, ms:150, rest:700, at:900 }, // tail
    { side:1, x:22, y:78, w:90, h:150, sx:0, sy:226, n:11, ms:90, rest:0, at:0 }, // lava
    { side:1, x:16, y:228, w:102, h:70, sx:0, sy:377, n:11, ms:130, rest:1500, at:400 }, // gold
  ],
  astral: [
    { side:0, x:8, y:46, w:74, h:84, sx:0, sy:0, n:11, ms:140, rest:2100, at:900 }, // owl
    { side:0, x:0, y:130, w:100, h:132, sx:0, sy:85, n:11, ms:170, rest:200, at:0 }, // robe
    { side:1, x:0, y:50, w:116, h:154, sx:0, sy:218, n:11, ms:110, rest:1700, at:0 }, // orb
    { side:1, x:4, y:226, w:112, h:78, sx:0, sy:373, n:11, ms:150, rest:500, at:700 }, // gem
  ],
  velvet: [
    { side:0, x:10, y:4, w:106, h:76, sx:0, sy:0, n:11, ms:110, rest:0, at:0 }, // candle
    { side:0, x:20, y:94, w:88, h:144, sx:0, sy:77, n:11, ms:170, rest:300, at:500 }, // cloth
    { side:1, x:6, y:0, w:112, h:180, sx:0, sy:222, n:11, ms:130, rest:900, at:0 }, // glass
    { side:1, x:58, y:222, w:64, h:80, sx:0, sy:403, n:11, ms:120, rest:2600, at:1300 }, // mask
  ],
  mecha: [
    { side:0, x:0, y:84, w:114, h:87, sx:0, sy:0, n:11, ms:130, rest:2200, at:0 }, // top
    { side:0, x:0, y:171, w:114, h:77, sx:0, sy:88, n:11, ms:80, rest:1900, at:1500 }, // gun
    { side:1, x:20, y:50, w:80, h:220, sx:0, sy:166, n:11, ms:80, rest:250, at:0 }, // beam
  ],
  garage: [
    { side:0, x:0, y:0, w:132, h:115, sx:0, sy:0, n:11, ms:100, rest:1200, at:0 }, // stag
    { side:0, x:0, y:115, w:132, h:66, sx:0, sy:116, n:11, ms:80, rest:1500, at:900 }, // bike
    { side:0, x:0, y:187, w:132, h:49, sx:0, sy:183, n:11, ms:140, rest:0, at:0 }, // lights
    { side:0, x:20, y:244, w:108, h:90, sx:0, sy:233, n:11, ms:130, rest:1500, at:600 }, // dog
    { side:1, x:36, y:84, w:64, h:78, sx:0, sy:324, n:11, ms:110, rest:1300, at:400 }, // clock
    { side:1, x:40, y:164, w:56, h:78, sx:0, sy:403, n:11, ms:150, rest:0, at:0 }, // pump
    { side:1, x:10, y:292, w:116, h:70, sx:0, sy:482, n:11, ms:90, rest:1500, at:1500 }, // car
    { side:1, x:34, y:362, w:90, h:24, sx:0, sy:553, n:11, ms:150, rest:0, at:0 }, // pool
  ],
  viking: [
    { side:1, x:26, y:25, w:117, h:84, sx:0, sy:0, n:11, ms:110, rest:2300, at:600 }, // raven
    { side:1, x:34, y:109, w:88, h:70, sx:0, sy:85, n:11, ms:140, rest:2400, at:2100 }, // wolf
    { side:1, x:54, y:179, w:46, h:136, sx:0, sy:156, n:11, ms:150, rest:900, at:0 }, // runes
    { side:0, x:0, y:0, w:90, h:64, sx:0, sy:293, n:11, ms:120, rest:900, at:300 }, // axe
    { side:0, x:0, y:64, w:143, h:176, sx:0, sy:358, n:11, ms:150, rest:900, at:0 }, // man
    { side:0, x:36, y:240, w:107, h:137, sx:0, sy:535, n:11, ms:130, rest:300, at:700 }, // sea
  ],
  ronin: [
    { side:0, x:34, y:0, w:88, h:126, sx:0, sy:0, n:11, ms:110, rest:1500, at:900 }, // blade
    { side:0, x:0, y:96, w:34, h:30, sx:0, sy:127, n:11, ms:130, rest:200, at:0 }, // cape
    { side:0, x:0, y:126, w:62, h:114, sx:0, sy:158, n:11, ms:130, rest:200, at:0 }, // cape
    { side:1, x:16, y:12, w:112, h:80, sx:0, sy:273, n:11, ms:150, rest:400, at:300 }, // tree
    { side:1, x:16, y:92, w:112, h:116, sx:0, sy:354, n:11, ms:140, rest:1300, at:1800 }, // oni
  ],
};
