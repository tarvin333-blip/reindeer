/**
 * PATCH 68: more hand-drawn pixel icons so every emoji in the DOM becomes pixel art (user rule:
 * "everything in the game should be pixel art"). Same grammar as pixelIcons.ts:
 * 'o' = ink outline, 'W' = cream, '.' = empty, other letters = palette entries.
 * NEW EMOJI IN UI TEXT → add a grid here (or map it to an existing one).
 */
export type Def = { g: string[]; p: Record<string, string> };
const O = '#3d3347';
const mk = (g: string, p: Record<string, string> = {}): Def => ({ g: g.trim().split('\n').map(s => s.trim()), p: { o: O, W: '#fffaf0', ...p } });

const CHERRY = mk(`
....oo...
...ogGo..
..og.go..
.oo..oo..
oRRooRRo.
oRWRoRWRo
oRRRoRRRo
.ooo.ooo.`, { R: '#d0384a', G: '#6fbf5a', g: '#3f7f3a' });
const CALENDAR = mk(`
.o...o...
ooooooooo
oRRRRRRRo
oWWWWWWWo
oWBWBWBWo
oWWWWWWWo
oWBWGGWWo
oWWWGGWWo
ooooooooo`, { R: '#e04858', B: '#9a8fb0', G: '#6fbf5a' });
const TOPHAT = mk(`
..ooooo..
..oKKKo..
..oKkKo..
..oKkKo..
..oRRRo..
.ooKKKoo.
oKKKKKKKo
.ooooooo.`, { K: '#5a4a78', k: '#7a68a0', R: '#e04858' });
const MOON = mk(`
..oooo..
.oYYYoo.
oYYoo...
oYYo....
oYYo....
oYYoo.oo
.oYYYYo.
..oooo..`, { Y: '#f6c94a' });
const KEY = mk(`
.ooo.....
oYYYoooo.
oYoYYYYYo
oYYYoYoYo
.ooo.o.o.`, { Y: '#e0a030' });
const ORB = mk(`
..oooo..
.oPPPPo.
oPWPGGPo
oPPGGPPo
oPGGPPPo
oPPPPPPo
.oPPPPo.
..oooo..`, { P: '#6a58a8', G: '#6ff0b0' });

const BAG = mk(`
..ooo..
.o...o.
ooooooo
oRRRRRo
oRoooRo
oRoYoRo
oRoooRo
oRRRRDo
ooooooo`, { R: '#d9546a', D: '#b03850', Y: '#f6c94a' });
const GEAR = mk(`
...ooo...
.oooGooo.
.oGGGGGo.
ooGGoGGoo
oGGo.oGGo
ooGGoGGoo
.oGGGGGo.
.oooGooo.
...ooo...`, { G: '#a8b4c4' });
const BIN = mk(`
....ooo....
.ooooRoooo.
oRRRRRRRRRo
.ooooooooo.
.oLGGGGGDo.
.oLGDGDGDo.
.oLGDGDGDo.
.oLGDGDGDo.
.oLGDGDGDo.
..oLGGGDo..
..ooooooo..`, { G: '#a8b4c4', L: '#dbe4ee', D: '#6f7c92', R: '#e07a80' });
const NOTE = mk(`
...ooooooo
...oPPPPPo
...oPPPPPo
...ooooooo
...oo...oo
...oo...oo
.oooo.oooo
oLPPooLPPo
oPPPooPPPo
.ooo..ooo.`, { P: '#a07cd8', L: '#d9c4ff' });
const STICK = mk(`
...oooo...
..oLRRRo..
..oRRRRo..
..oRRRDo..
...oooo...
....oo....
.oooGGooo.
oGGGGGGGGo
oDDDDDDDDo
.oooooooo.`, { R: '#e0546a', L: '#ffb3b8', D: '#7f8ba0', G: '#b9c5d6' });
const STONE = mk(`
...ooooo..
..oBWWBBo.
.oBWBBBCCo
oBBBBBCCCo
oBBBBCCCCo
.oCCCCCCo.
..oooooo..`, { B: '#8fd0ea', C: '#4f96c4' });
const PEOPLE = mk(`
.ooo..ooo..
oSSSooSSSo.
oSSSooSSSo.
.ooo..ooo..
oBBBooRRRo.
oBBBBoRRRRo
ooooooooooo`, { S: '#f2c9a0', B: '#5b8fd6', R: '#d9546a' });
const PERSON = mk(`
...ooo...
..oSSSo..
..oSSSo..
..oSSSo..
...ooo...
.ooBBBoo.
oBBBBBBBo
oBBBBBBBo
ooooooooo`, { S: '#f2c9a0', B: '#5b8fd6' });
const CLOUD = mk(`
...ooo...
..oWWWo..
.ooWWWWo.
oWWWWWWWo
oWWWWWWCo
.ooooooo.`, { C: '#c8d8e8' });
const ADULT = mk(`
.ooooooo.
oRRRRRRRo
oRWRWWWRo
oRWRWRWRo
oRWRWWWRo
oRWRWRWRo
oRWRWWWRo
oRRRRRRRo
.ooooooo.`, { R: '#d9546a' });
const DOT = (c: string, d: string) => mk(`
.ooo.
oWCCo
oCCCo
oCCDo
.ooo.`, { C: c, D: d });
const MEDAL = (c: string, d: string) => mk(`
oRo.oBo
.oRoBo.
..ooo..
.oCCCo.
oCWCCCo
oCCCCDo
oCCCCDo
.oCCDo.
..ooo..`, { C: c, D: d, R: '#d9546a', B: '#6d9fd0' });
const A = '#5a9ad8';
const UP = mk(`
...o...
..oAo..
.oAAAo.
oAAAAAo
ooAAAoo
.oAAAo.
.oAAAo.
.ooooo.`, { A });
const DOWN = mk(`
.ooooo.
.oAAAo.
.oAAAo.
ooAAAoo
oAAAAAo
.oAAAo.
..oAo..
...o...`, { A });
const RIGHT = mk(`
oo....
oAoo..
oAAAoo
oAAAAo
oAAAoo
oAoo..
oo....`, { A });
const LEFT = mk(`
....oo
..ooAo
ooAAAo
oAAAAo
ooAAAo
..ooAo
....oo`, { A });
const TRI_DOWN = mk(`
ooooooo
oAAAAAo
.oAAAo.
..oAo..
...o...`, { A });
const SWAP = mk(`
..o...o..
.oAo.oAo.
oAAAAAAAo
.oAo.oAo.
..o...o..`, { A });
const CROSS = mk(`
oo...oo
oRo.oRo
.oRoRo.
..oRo..
.oRoRo.
oRo.oRo
oo...oo`, { R: '#d9546a' });
const PENCIL = mk(`
.....ooo
....oPPo
...oYYo.
..oYYo..
.oYYo...
oSYo....
oSo.....
oo......`, { P: '#e8a0b0', Y: '#f6c94a', S: '#e8d4a0' });
const PICTURE = mk(`
oooooooo
oGGGGGGo
oGBBBYGo
oGBWBBGo
oGWWWBGo
oGTTTTGo
oGGGGGGo
oooooooo`, { G: '#d9a02a', B: '#8fd0f0', Y: '#fff0a8', W: '#ffffff', T: '#58b868' });
const BULB = mk(`
.ooooo.
oYYYYYo
oYWYYYo
oYYYYYo
.oYYYo.
..oGo..
..oGo..
..ooo..`, { Y: '#f6d96a', G: '#a8b4c4' });
const DIAMOND = mk(`
...o...
..oCo..
.oCWCo.
oCCCCCo
.oCCBo.
..oBo..
...o...`, { C: '#7fb8f0', B: '#4a80c8' });
const SHAKE = mk(`
oo.....oo
oYo...oBo
oYYoooBBo
.oYYYBBo.
..oYBBo..
...ooo...`, { Y: '#f0c8a0', B: '#d8a878' });
const ICE = mk(`
.ooooo.
oCWCCCo
oWCCCBo
oCCCCBo
oCCCBBo
.ooooo.`, { C: '#a8dcf0', B: '#70b0d8' });
const SKULL = mk(`
..ooooo..
.oWWWWWo.
oWWWWWWWo
oWEEWEEWo
oWEEWEEWo
.oWWEWWo.
..oWWWo..
..oWoWo..
..ooooo..`, { E: O });
const COOKIE = mk(`
.ooooo.
oCCDCCo
oCCCCDo
oDCCCCo
oCCDCCo
.ooooo.`, { C: '#d9a060', D: '#7a4a2a' });
const BELL = mk(`
...o...
..oYo..
.oYWYo.
.oYYYo.
.oYYYo.
oYYYYYo
ooooooo
...o...`, { Y: '#f6c94a' });
const BOOK = mk(`
ooooooooo
oWWWoWWWo
oWBWoWBWo
oWWWoWWWo
oWBWoWBWo
oWWWoWWWo
ooooooooo`, { B: '#a8b4c4' });
const SCROLL = mk(`
.ooooo.
oTTTTTo
.oTBTo.
.oTTTo.
.oTBTo.
oTTTTTo
.ooooo.`, { T: '#e8d4a0', B: '#b09060' });
const MUG = mk(`
.W.W...
..W.W..
ooooo..
oMMMooo
oMMMo.o
oMMMooo
oMMMo..
.ooo...`, { M: '#c8704a' });
const BEER = mk(`
oooooo..
oWWWWo..
oYYYYooo
oYYYYo.o
oYYYYooo
oYYYYo..
oooooo..`, { Y: '#f6c94a' });
const LEAF = mk(`
.....oo
...ooGo
..oGGGo
.oGGGo.
.oGGo..
oGoo...
oo.....`, { G: '#58b868' });
const SNOWMAN = mk(`
..ooo..
.oWoWo.
.oWWWo.
.oRRRo.
oWWWWWo
oWWoWWo
oWWWWWo
.ooooo.`, { R: '#d9546a' });
const GUARD = mk(`
.ooo.
oBBBo
oBBBo
oBBBo
ooooo
oSSSo
oSoSo
.oRo.
..o..`, { B: '#4a3a5a', S: '#f0c8a0', R: '#d9546a' });
const DEVIL = mk(`
o.....o
oo.o.oo
.oPPPo.
oPoPoPo
oPPPPPo
oPoooPo
.oPPPo.
..ooo..`, { P: '#a058c8' });
const COMPASS = mk(`
..ooo..
.oWWWo.
oWWRWWo
oWWoWWo
oWWBWWo
.oWWWo.
..ooo..`, { R: '#e0503a', B: '#5a9ad8' });
const BOX = mk(`
ooooooo
oTTYTTo
oTTYTTo
ooooooo
oTTYTTo
oTTTTTo
ooooooo`, { T: '#c89058', Y: '#e8c088' });
const SWIRL = mk(`
.ooooo.
oCCCCCo
oCoooCo
oCoCCCo
oCoooo.
oCCCCCo
.ooooo.`, { C: '#7fb8f0' });
const BOMB = mk(`
.....oY
....oo.
..ooo..
.oKKKo.
oKWKKKo
oKKKKKo
oKKKKKo
.ooooo.`, { K: '#5a4c69', Y: '#f6d03a' });
const MONEY = mk(`
..ooo..
...o...
..oYo..
.oYYYo.
oYYoYYo
oYYYYYo
oYYYYYo
.ooooo.`, { Y: '#e0b050' });
const WATCH = mk(`
..ooo..
...o...
.ooooo.
oWWWWWo
oWWoWWo
oWWooWo
oWWWWWo
.ooooo.`);
const POTION = mk(`
..ooo..
..oWo..
..oWo..
.oPPPo.
oPWPPPo
oPPPPPo
.ooooo.`, { P: '#a058c8' });
const UNLOCK = mk(`
...ooo.
..o...o
..o....
ooooooo
oYYYYYo
oYYoYYo
oYYYYYo
ooooooo`, { Y: '#e0a93a' });
const SQUARE = mk(`
ooooo
oWWWo
oWWWo
oWWWo
ooooo`);
const TAG = mk(`
ooooo..
oYYYYo.
oYoYYYo
oYYYYo.
ooooo..`, { Y: '#f6c94a' });
const PUZZLE = mk(`
..ooo...
.oGGGo..
ooGGGooo
oGGGGGGo
oGGGGGGo
oooGGooo
..oGGo..
..oooo..`, { G: '#58a0d8' });
const PINE = mk(`
...o...
..oGo..
.oGGGo.
..oGo..
.oGGGo.
oGGGGGo
ooooooo
..oBo..
..ooo..`, { G: '#4f9a5a', B: '#b0703c' });
const XMAS_TREE = mk(`
...Y...
..oGo..
.oGRGo.
..oGo..
.oYGGo.
oGGGRGo
ooooooo
..oBo..
..ooo..`, { G: '#4f9a5a', B: '#b0703c', R: '#d9546a', Y: '#f6c94a' });
const ROUND_TREE = mk(`
.ooooo.
oGGGGGo
oGWGGGo
oGGGGDo
.oGGDo.
..oBo..
..oBo..
..ooo..`, { G: '#6ab86a', D: '#4f9a5a', B: '#b0703c' });
const BRAIN = mk(`
.oo.oo.
oPPoPPo
oPPPPPo
oPoPoPo
oPPPPPo
.ooooo.`, { P: '#e8a0b0' });
const SPEAKER = mk(`
...o..o..
..oo...o.
ooWo.o..o
oWWo..o.o
ooWo.o..o
..oo...o.
...o..o..`);
const CLAPPER = mk(`
ooooooo
oWoWoWo
ooooooo
oKKKKKo
oKKKKKo
ooooooo`, { K: '#5a4c69' });
const IDCARD = mk(`
ooooooooo
oWWWWWWWo
oSSoWWWWo
oSSoBBBWo
oSSoWWWWo
oWWWBBBWo
ooooooooo`, { S: '#f0c8a0', B: '#a8b4c4' });
const TORNADO = mk(`
oooooooo
oCCCCCCo
.ooCCCCo
..oCCCo.
..ooCCo.
...oCo..
...oo...`, { C: '#a8c0d8' });
const SNOWCLOUD = mk(`
...ooo...
..oWWWo..
.oWWWWWo.
oWWWWWWWo
.ooooooo.
.C..C..C.
...C..C..`, { C: '#8fd0f0' });
const CANDY = mk(`
o.......o
oo.ooo.oo
.ooRWRoo.
.ooWRWoo.
oo.ooo.oo
o.......o`, { R: '#d9546a' });
const BONE = mk(`
oo.....oo
oWoooooWo
.oWWWWWo.
oWoooooWo
oo.....oo`);
const CHEESE = mk(`
.....oo
...ooYo
.ooYYYo
oYYoYYo
oYYYYoo
oYoYYYo
ooooooo`, { Y: '#f6c94a' });
const SPOOL = mk(`
ooooooo
oBBBBBo
.oPPPo.
.oPWPo.
.oPPPo.
oBBBBBo
ooooooo`, { P: '#a058c8', B: '#b0703c' });
const CASTLE = mk(`
o.o.o.o
ooooooo
oSSSSSo
oSoSoSo
oSSSSSo
oSSoSSo
ooooooo`, { S: '#c8d0d8' });
const PIN = mk(`
.ooo.
oRWRo
oRRRo
.oRo.
..o..`, { R: '#e0503a' });
const SUITCASE = mk(`
..ooo..
..o.o..
ooooooo
oTTTTTo
oYYYYYo
oTTTTTo
ooooooo`, { T: '#c89058', Y: '#e8c088' });
const COLD = mk(`
.ooooo.
oCCCCCo
oCoCoCo
oCCCCCo
oCoooCo
oCCCCCo
.ooooo.`, { C: '#8fd0f0' });
const STATUE = mk(`
.ooooo.
oSSSSSo
oSoSoSo
oSSSSSo
oSSoSSo
oSoooSo
oSSSSSo
ooooooo`, { S: '#a8a8b0' });
const DROP = mk(`
...o...
..oCo..
.oCCCo.
oCWCCCo
oCCCCCo
.oCCCo.
..ooo..`, { C: '#6db0e8' });
const FOUNTAIN = mk(`
..oCo..
.oCWCo.
..oCo..
o.oCo.o
oCCCCCo
ooooooo`, { C: '#6db0e8' });
const TEMPLE = mk(`
ooooooooo
.oSSSSSo.
ooooooooo
.oSo.oSo.
.oSo.oSo.
.oSo.oSo.
ooooooooo`, { S: '#d8d0c0' });
const HOLE = mk(`
..ooooo..
.oKKKKKo.
oKKKKKKKo
.oKKKKKo.
..ooooo..`, { K: '#2a2235' });
const ANGER = mk(`
oo.o.oo
oRo.oRo
.o...o.
.......
.o...o.
oRo.oRo
oo.o.oo`, { R: '#e0503a' });
const EYES = mk(`
.ooo.ooo.
oWWWoWWWo
oWEEoWEEo
oWEEoWEEo
.ooo.ooo.`, { E: O });
const BOW = mk(`
.oo....
oBBo...
o.oBo.o
oAAAAAo
o.oBo.o
oBBo...
.oo....`, { B: '#b0703c', A: '#a8b4c4' });
const PARTY = mk(`
...Y.R.
.R...Y.
..oooo.
.oYYo..
oYRYo..
oYYo.R.
ooo....`, { Y: '#f6c94a', R: '#d9546a' });

const SCALES = mk(`
...o...
ooooooo
.oYoYo.
oYo.oYo
ooo.ooo
...o...
..ooo..
.ooooo.`, { Y: '#f6c94a' });
const ANGEL = mk(`
.ooooo.
.oYYYo.
o.ooo.o
WoSSSoW
WoSESoW
WWoSoWW
.oWWWo.
.ooooo.`, { Y: '#f6c94a', S: '#f0c8a0', E: O });

const TARGET = mk(`
..ooooo..
.oRRRRRo.
oRRWWWRRo
oRWRRRWRo
oRWRoRWRo
oRWRRRWRo
oRRWWWRRo
.oRRRRRo.
..ooooo..`, { R: '#d9546a' });
const TRAP = mk(`
o.o.o.o.o
oGoGoGoGo
.ooooooo.
oGGGGGGGo
ooooooooo`, { G: '#a8b4c4' });

const DICE = mk(`
.ooooooo.
oWWWWWWWo
oWoWWWWWo
oWWWWWWWo
oWWWoWWWo
oWWWWWWWo
oWWWWWoWo
oWWWWWWWo
.ooooooo.`);

const BROKEN = mk(`
.oo...oo.
oRRo.oRRo
oRWRooRRo
oRRo.oRRo
oRRRooRRo
.oRo.oRo.
..oRRoo..
...ooo...`, { R: '#e0546a' });

const LETTER = mk(`
ooooooooo
oWWWWWWWo
oEWWWWWEo
oWEWWWEWo
oWWERWEWo
oWEWRWEWo
oEWWWWWEo
ooooooooo`, { R: '#d9546a', E: '#c9b08a' });
const MAILBOX = mk(`
..ooooo..
.oRRRRRoY
oRRRRRRRY
oDDDDDRRo
oDWWWDRRo
oDDDDDRRo
ooooooooo
...oBo...
...oBo...`, { R: '#d9546a', D: '#8a2434', Y: '#f6c94a', B: '#8a5a34' });
const HORN = mk(`
......oo.
....ooRo.
.oooRRRo.
oWWRRRRoo
oWWRRRRoo
.oooRRRo.
..oWooRo.
..ooo.oo.`, { R: '#e8813c' });

/** Emoji → pixel icon (merged into pixelIcons.ts MAPPING). */
export const EXTRA_ICONS = (house: Def, check: Def): Record<string, Def> => ({
  '🎒': BAG, '🎵': NOTE, '🕹': STICK, '🖼': PICTURE, '🪨': STONE, '⚙': GEAR, '☁': CLOUD, '👤': PERSON, '👥': PEOPLE, '🗑': BIN, '🔞': ADULT,
  '🔴': DOT('#e0546a', '#b03850'), '🟢': DOT('#58b868', '#388848'), '🟡': DOT('#f6c94a', '#d9a02a'),
  '🥇': MEDAL('#f6c94a', '#d9a02a'), '🥈': MEDAL('#d0d8e0', '#98a4b0'), '🥉': MEDAL('#d0905a', '#a06838'),
  '⬆': UP, '⬇': DOWN, '▶': RIGHT, '◀': LEFT, '▼': TRI_DOWN, '↔': SWAP, '⇄': SWAP, '🔄': SWAP,
  '✕': CROSS, '✔': check, '✏': PENCIL, '💡': BULB, '💠': DIAMOND, '🤝': SHAKE, '🧊': ICE, '💀': SKULL,
  '🍪': COOKIE, '🔔': BELL, '📖': BOOK, '📜': SCROLL, '☕': MUG, '🍷': BEER, '🍻': BEER, '🌿': LEAF,
  '⛄': SNOWMAN, '💂': GUARD, '😈': DEVIL, '🧭': COMPASS, '📦': BOX, '🌀': SWIRL, '💣': BOMB, '💰': MONEY,
  '⏱': WATCH, '🧪': POTION, '🔓': UNLOCK, '▫': SQUARE, '🏷': TAG, '🧩': PUZZLE,
  '🏡': house, '🏘': house, '🛖': house, '🌲': PINE, '🎄': XMAS_TREE, '🌳': ROUND_TREE,
  '🧠': BRAIN, '🔊': SPEAKER, '🎬': CLAPPER, '🪪': IDCARD, '🌪': TORNADO, '🌨': SNOWCLOUD,
  '🍬': CANDY, '🦴': BONE, '🧀': CHEESE, '🧵': SPOOL, '🏰': CASTLE, '📍': PIN, '🧳': SUITCASE,
  '🥶': COLD, '🗿': STATUE, '💧': DROP, '⛲': FOUNTAIN, '🏛': TEMPLE, '🕳': HOLE, '💢': ANGER,
  '👀': EYES, '🏹': BOW, '🎉': PARTY, '⚖': SCALES, '👼': ANGEL, '🎯': TARGET, '🪤': TRAP, '🎲': DICE, '💔': BROKEN, '✉': LETTER, '📬': MAILBOX, '📢': HORN,
  '🎩': TOPHAT, '📅': CALENDAR, '🍒': CHERRY, '🌙': MOON, '🔑': KEY, '🔮': ORB
});
