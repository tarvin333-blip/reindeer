/**
 * Enemy moves (PATCH 238, user: "the boss effects and ultimates are not pretty; fluid, not written in code"). Everything here is drawn art
 * (boss_fx.webp, hits.webp); this file only times, moves and layers it. `enemyCast` starts a move and says when its blow lands,
 * so damage, recoil and sound in combat.ts happen on that frame.
 */
import { enemySound } from '../audio/cues';
import { trackVoices } from '../audio/sfx';
import { bodyRect } from './bodyAnchor';
import { arrowSprite, type FxStage } from './classFx';
import { dropFoeStage, playStage } from './combatVfx';
import { cel, clamp, easeIn, easeOut, lengthOf, loop, play, shots, smooth, type Art, type Draw, type Shot } from './hitFx';
import { REALMS } from '../data/realms';
import type { BossIntentType, StageDef } from '../data/itemsAndStages';
import type { Obstacle } from '../battle/obstacleRules';

/** ms from the start until the fighter lunges, and until the blow lands. */
export interface EnemyCast { strike: number; hit: number }
type P = readonly [number, number];
const mix = (a: P, b: P, t: number, lift = 0): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(clamp(t) * Math.PI) * lift];
const heroAt = (s: FxStage): P => [s.hb.cx, s.hb.cy];
const handOf = (s: FxStage): P => [s.bb.cx - s.bb.w * 0.45, s.bb.cy];

/** Flies in with two fading echoes; the art points down-left, so it needs no turning on a flat path. */
function shoot(s: FxStage, n: Art, ms: number, from: number, to: number, lift = 6, dy = 0): void {
  if (ms < from || ms >= to) return;
  const u = s.half * 2, [hx, hy] = heroAt(s), a = handOf(s), b: P = [hx + 6 * u, hy + dy * u], q = (ms - from) / (to - from), e = 0.35 * q + 0.65 * easeIn(q);
  for (const [lag, al] of [[0.16, 0.25], [0.08, 0.5], [0, 1]]) if (e > lag) { const [x, y] = mix(a, b, e - lag, lift * u); cel(s.front, u, n, 0, x, y, { a: al, k: 0.67 }); }
}
/** Big tools are drawn at two thirds of a hero pixel, so a raised one still fits under the top of the stage. */
const TOOL = 0.67;
/** A heavy tool swings round the end of its handle (drawn frames, no turned pixels). `deg` = handle direction of each frame. */
function swing(s: FxStage, n: Art, ms: number, rise: number, fall: number, hit: number): void {
  if (ms > hit + 90) return;
  const u = s.half * 2, DEG = [-50, -20, 10, 35, 55], [hx] = heroAt(s);
  const f = ms < fall ? 0 : Math.min(4, 1 + Math.floor(clamp((ms - fall) / (hit - fall)) ** 1.5 * 4));
  const back = ms < fall ? smooth((ms - rise) / Math.max(1, fall - rise)) * 3 : 0, a = DEG[f] * Math.PI / 180;
  const px = hx + (25 + back) * u, py = s.ground - (21 + back) * u + (1 - easeOut(ms / rise)) * -40 * u, half = 26 * TOOL;
  cel(s.front, u, n, f, px - Math.cos(a) * half * u, py + Math.sin(a) * half * u, { a: 1 - clamp((ms - hit - 40) / 50), k: TOOL });
}
const at = (s: FxStage, n: Art, ms: number, dx = 0, dy = 0, o: Parameters<typeof play>[6] = {}): void => { play(s.front, s, n, ms, s.hb.cx + dx * s.half * 2, s.hb.cy + dy * s.half * 2, o); };
const floor = (s: FxStage, n: Art, ms: number, x: number, o: Parameters<typeof play>[6] = {}, c = s.front): void => { play(c, s, n, ms, x, s.ground + s.half * 2, o); };

interface Move { hit: number; ms: number; strike?: number; draw: Draw }
/** The ten zone bosses' heavy moves, one idea each. */
const HEAVY: Record<string, Move> = {
  // a giant gingerbread axe chops down and icing bursts out of the floor
  ginger: { hit: 400, ms: 1100, draw: (s, ms) => { swing(s, 'axe', ms, 160, 290, 400); floor(s, 'icing', ms - 395, s.hb.cx); at(s, 'smashBig', ms - 385, 0, 4); } },
  // an avalanche rolls across the stage, curls over the hero and breaks
  snowman: { hit: 520, ms: 1250, draw: (s, ms) => {
    const u = s.half * 2, q = smooth(ms / 470), x = s.bb.cx - 6 * u + (s.hb.cx + 14 * u - s.bb.cx + 6 * u) * q;
    const f = ms < 330 ? Math.floor(ms / 42) % 9 : Math.min(16, 9 + Math.floor((ms - 330) / 38));
    if (ms < 640) for (const [dx, a, c] of [[16, 0.55, s.back], [0, 1, s.front]] as const) cel(c, u, 'wave', f + (dx && ms < 330 ? 3 : 0), x + dx * u, s.ground + u, { up: easeOut(ms / 170), a: a * (1 - clamp((ms - 560) / 80)) });
    at(s, 'snowBig', ms - 500, 0, 2); at(s, 'snowBlast', ms - 540, -3, -4);
  } },
  // a saber of light takes aim, thrusts, and two crescents cross where it struck
  nutcracker: { hit: 430, ms: 1150, draw: (s, ms) => {
    const u = s.half * 2, a: P = [s.bb.cx - 30 * u, s.hb.cy - 16 * u], b: P = [s.hb.cx + 14 * u, s.hb.cy - 10 * u];
    if (ms < 480) {
      const pull = smooth((ms - 170) / 130) * 9 * u, go = easeIn((ms - 320) / 90), [x, y] = mix([a[0] + pull, a[1] - pull], b, go);
      if (go > 0) for (const l of [0.3, 0.15]) { const [ex, ey] = mix([a[0] + pull, a[1] - pull], b, Math.max(0, go - l)); cel(s.front, u, 'saber', 0, ex, ey, { a: 0.35 }); }
      cel(s.front, u, 'saber', 0, x, y + Math.sin(ms / 90) * u * (go ? 0 : 1), { a: Math.min(clamp(ms / 120), 1 - clamp((ms - 430) / 50)) });
    }
    at(s, 'stabBig', ms - 395, 0, 0, { flip: true }); at(s, 'slashA', ms - 430, 2, 0, { flip: true }); at(s, 'slashA', ms - 495, -2, 0); at(s, 'smash', ms - 560);
  } },
  // a crystal spear grows out of the cold, flies, and an ice flower opens on the wound
  icequeen: { hit: 420, ms: 1200, draw: (s, ms) => {
    const u = s.half * 2, a: P = [s.bb.cx - 28 * u, s.hb.cy - 20 * u], b: P = [s.hb.cx + 12 * u, s.hb.cy - 8 * u];
    if (ms < 440) {
      const go = easeIn((ms - 300) / 115), grow = easeOut(ms / 220);
      for (const l of go > 0 ? [0.3, 0.15, 0] : [0]) { const [x, y] = mix([a[0] + smooth((ms - 200) / 100) * 6 * u, a[1]], b, Math.max(0, go - l)); cel(s.front, u, 'spear', 0, x, y, { a: l ? 0.35 : 1, up: grow }); }
      if (ms < 260) cel(s.front, u, 'ice', 3, a[0], a[1], { a: (1 - ms / 260) * 0.8 });
    }
    shoot(s, 'p_ice', ms, 250, 400, 10, -10); shoot(s, 'p_ice', ms, 290, 440, -4, 10);
    at(s, 'flower', ms - 390);
  } },
  // the winterflame hammer falls and blue fire climbs out of the crack
  krampus: { hit: 420, ms: 1150, draw: (s, ms) => {
    const u = s.half * 2;
    floor(s, 'flame', ms - 470, s.hb.cx + 20 * u, { k: 0.67 }, s.back); floor(s, 'flame', ms - 510, s.hb.cx - 21 * u, { k: 0.67 }, s.back);
    swing(s, 'hammer', ms, 170, 310, 420); floor(s, 'flameEnd', ms - 415, s.hb.cx); at(s, 'smashBig', ms - 405, 0, 8);
  } },
  // geysers of lava march from the boss to the hero
  realm6: { hit: 470, ms: 1050, draw: (s, ms) => {
    for (let i = 0; i < 4; i++) floor(s, 'lava', ms - 60 - i * 118, s.bb.cx - s.bb.w * 0.3 + (s.hb.cx - s.bb.cx + s.bb.w * 0.3) * ((i + 1) / 4), {}, i % 2 ? s.back : s.front);
    at(s, 'fireBig', ms - 450, 0, 0, { flip: true });
  } },
  // a candy tornado wanders over, swallows the hero and flings the sweets out
  realm7: { hit: 560, ms: 1250, draw: (s, ms) => {
    const u = s.half * 2, x = s.bb.cx - 8 * u + (s.hb.cx - s.bb.cx + 8 * u) * smooth(ms / 430) + Math.sin(ms / 85) * 3 * u;
    if (ms < 600) loop(s.front, s, 'tornado', ms, 48, x, s.ground + u, { up: easeOut(ms / 160), a: 1 - clamp((ms - 540) / 60) });
    at(s, 'candy', ms - 530);
  } },
  // a star falls in on itself above the hero, then everything is light
  realm8: { hit: 440, ms: 1250, draw: (s, ms) => {
    const u = s.half * 2;
    if (ms < 400) cel(s.front, u, 'vstar', Math.min(7, Math.floor(ms / 50)), s.hb.cx, s.hb.cy - 6 * u, { a: clamp(ms / 80) });
    at(s, 'nova', ms - 400, 0, -3);
  } },
  // the midnight bell swings; its ring rolls over the hero and the clockwork flies apart
  realm9: { hit: 520, ms: 1250, draw: (s, ms) => {
    const u = s.half * 2, bx = s.hb.cx + 34 * u, by = s.ground - 30 * u - (1 - easeOut(ms / 180)) * 60 * u, f = [1, 0, 1, 2, 3, 2, 1, 0, 1][Math.floor(ms / 72) % 9];
    if (ms < 900) cel(s.front, u, 'bell', f, bx, by, { a: 1 - clamp((ms - 780) / 120) });
    for (const t of [190, 330, 470]) { const q = (ms - t) / 230; if (q > 0 && q < 1) cel(s.front, u, 'arcs', 0, bx - 18 * u + (s.hb.cx - bx + 6 * u) * easeOut(q), by + 4 * u, { a: 1 - q * q }); }
    at(s, 'gears', ms - 490); at(s, 'smash', ms - 500);
  } },
  // the northern gale tears through the whole stage
  realm10: { hit: 390, ms: 1200, draw: (s, ms) => {
    const u = s.half * 2;
    for (let i = 0; i < 5; i++) {
      const q = (ms - i * 62) / 460; if (q <= 0 || q >= 1) continue;
      const x = s.bb.cx - (s.bb.cx - s.hb.cx + 44 * u) * (0.3 * q + 0.7 * q * q), y = s.hb.cy + ([0, -13, 9, -6, 4][i]) * u;
      loop(i % 2 ? s.back : s.front, s, 'gust', ms + i * 70, 50, x, y, { a: Math.min(1, q * 5, (1 - q) * 4) * (i % 2 ? 0.7 : 1) });
    }
    at(s, 'aurora', ms - 360);
  } }
};
const NORMAL: Record<string, Move> = {
  ginger: { hit: 200, ms: 820, draw: (s, ms) => { // an icing crescent leaves the axe and breaks on the hero
    const u = s.half * 2;
    if (ms < 180) { const [x, y] = mix(handOf(s), [s.hb.cx + 8 * u, s.hb.cy], easeIn(ms / 180) * 0.7 + ms / 180 * 0.3); cel(s.front, u, 'icingCut', ms < 40 ? 0 : 2, x, y); }
    at(s, 'icingCut', ms - 100); at(s, 'cookie', ms - 180, 0, 0, { flip: true }); at(s, 'smash', ms - 170);
  } },
  snowman: { hit: 130, ms: 800, draw: (s, ms) => { at(s, 'snowBig', ms - 100); at(s, 'smash', ms - 90, 0, -3); } },
  nutcracker: { hit: 270, strike: 0, ms: 850, draw: (s, ms) => { // three quick thrusts, then the wound opens
    [[0, -6], [70, 5], [140, -1]].forEach(([t, dy], i) => at(s, 'stab', ms - 40 - t, 3 - i, dy, { flip: true }));
    at(s, 'stabBig', ms - 235, 2, 0, { flip: true }); at(s, 'smash', ms - 250);
  } },
  krampus: { hit: 170, ms: 800, draw: (s, ms) => { // the chain snaps out and drags darkness with it
    const u = s.half * 2, q = easeOut((ms - 20) / 130), a = 1 - clamp((ms - 260) / 110);
    if (ms > 20 && a > 0) {
      const x = handOf(s)[0] + (s.hb.cx + 18 * u - handOf(s)[0]) * q;
      for (let i = 3; i >= 0; i--) if (x + i * 40 * u < s.bb.cx) cel(s.front, u, 'chain', 0, x + i * 40 * u, s.hb.cy - 2 * u + Math.sin(ms / 60 + i * 2) * 2 * u, { a, flipY: i % 2 > 0 });
    }
    at(s, 'darkBig', ms - 140, 0, 0, { flip: true });
  } },
  realm6: { hit: 150, ms: 800, draw: (s, ms) => { at(s, 'clawBig', ms - 80, 0, 0, { flip: true }); at(s, 'fireBig', ms - 120, 0, 0, { flip: true }); } },
  realm7: { hit: 300, strike: 40, ms: 950, draw: (s, ms) => { // a peppermint wheel rolls along the floor
    const u = s.half * 2;
    if (ms < 290) { const q = ms / 290, x = s.bb.cx - 10 * u + (s.hb.cx + 12 * u - s.bb.cx + 10 * u) * (0.4 * q + 0.6 * q * q); loop(s.front, s, 'wheel', ms, 34, x, s.ground - 15 * u - Math.abs(Math.sin(q * 6)) * 6 * u, { k: TOOL }); }
    at(s, 'candy', ms - 270);
  } },
  realm8: { hit: 300, strike: 40, ms: 900, draw: (s, ms) => { shoot(s, 'p_star', ms, 0, 260, 12, -4); shoot(s, 'p_star', ms, 60, 300, -6, 5); at(s, 'darkBig', ms - 255, 0, 0, { flip: true }); } },
  realm9: { hit: 280, strike: 40, ms: 900, draw: (s, ms) => { shoot(s, 'p_gear', ms, 0, 250, 14); at(s, 'smashBig', ms - 240); at(s, 'gears', ms - 270); } },
  realm10: { hit: 240, ms: 950, draw: (s, ms) => {
    const u = s.half * 2, q = ms / 300; if (q < 1) loop(s.front, s, 'gust', ms, 48, s.bb.cx - (s.bb.cx - s.hb.cx + 14 * u) * q * q, s.hb.cy, { a: Math.min(1, q * 6, (1 - q) * 4) });
    at(s, 'clawIce', ms - 180, 0, 0, { flip: true }); at(s, 'aurora', ms - 210);
  } }
};
NORMAL.icequeen = { hit: 300, strike: 40, ms: 850, draw: (s, ms) => { shoot(s, 'p_ice', ms, 0, 250, 8, -6); shoot(s, 'p_ice', ms, 60, 290, -4, 6); at(s, 'iceBig', ms - 255, 0, 0, { flip: true }); } };

/** What an ordinary enemy's move is made of, read from its name: [words, blow, heavy blow, thrown thing]. */
type Kind = readonly [RegExp, readonly Shot[], readonly Shot[], Art?];
const KINDS: readonly Kind[] = [
  [/bite|fang/i, [{ n: 'bite' }], [{ n: 'bite' }, { n: 'clawBig', at: 90 }]],
  [/snowball/i, [{ n: 'snow' }], [{ n: 'snowBig' }], 'p_snowball'],
  [/coal|ember throw/i, [{ n: 'fire' }], [{ n: 'fireBig' }], 'p_coal'],
  [/flame claw/i, [{ n: 'claw' }, { n: 'fire', at: 60 }], [{ n: 'clawBig' }, { n: 'fireBig', at: 60 }]],
  [/aurora beam/i, [{ n: 'flower' }], [{ n: 'flower' }, { n: 'aurora', at: 50 }], 'p_ice'],
  [/ice claw/i, [{ n: 'clawIce' }, { n: 'ice', at: 70 }], [{ n: 'clawIce' }, { n: 'iceBig', at: 70 }]],
  [/claw|maul|scratch/i, [{ n: 'claw' }], [{ n: 'clawBig' }, { n: 'smash', at: 90 }]],
  [/twin dagger/i, [{ n: 'slashDV', flip: true }, { n: 'slashDV', at: 70 }, { n: 'dark', at: 120 }], [{ n: 'stabBig' }, { n: 'darkBig', at: 60 }]],
  [/assassinate|shadow/i, [{ n: 'slashCV' }, { n: 'dark', at: 60 }], [{ n: 'slashDV' }, { n: 'slashDV', at: 60, flip: true }, { n: 'darkBig', at: 130 }]],
  [/thrust|stab|bayonet|spear|lance|horn/i, [{ n: 'stabBig' }], [{ n: 'stabBig' }, { n: 'smashBig', at: 60 }]],
  [/slash|rapier|swipe|saber|blade|cut/i, [{ n: 'slashB' }], [{ n: 'slashA' }, { n: 'slashB', at: 75, flip: true, flipY: true }, { n: 'smash', at: 150 }]],
  [/cannon|shell/i, [{ n: 'fire' }], [{ n: 'fireBig' }, { n: 'smashBig', at: 30 }], 'p_bomb'],
  [/furnace|flame|fire|molten|cinder|lava|burn/i, [{ n: 'fire' }], [{ n: 'fireBig' }], 'p_coal'],
  [/beam|crystal light|frost|freez|ice|icicle|chill/i, [{ n: 'ice' }], [{ n: 'iceBig' }, { n: 'flower', at: 40 }], 'p_ice'],
  [/jelly|flop|slime|goo/i, [{ n: 'jelly' }], [{ n: 'jelly' }, { n: 'smashBig', at: 20 }]],
  [/snow|avalanche|yeti/i, [{ n: 'snow' }], [{ n: 'snowBig' }]],
  [/needle|pine|thorn|bramble/i, [{ n: 'needle' }], [{ n: 'needleBig' }, { n: 'smash', at: 40 }], 'p_pine'],
  [/feather|\bwing|talon|\bowl|gust/i, [{ n: 'claw' }], [{ n: 'clawBig' }], 'p_feather'],
  [/hex|curse|rune|astral|nova|spark|void|soul/i, [{ n: 'dark' }], [{ n: 'darkBig' }], 'p_bolt'],
  [/crystal|rock|stone|fist|quake|stomp/i, [{ n: 'rock' }, { n: 'smash' }], [{ n: 'slam', dy: 8 }, { n: 'smashBig' }]],
  [/cookie|crunch|cane|sugar|candy|ginger|sweet/i, [{ n: 'cookie' }, { n: 'smash' }], [{ n: 'cookie' }, { n: 'smashBig' }]]
];
const PLAIN: Kind = [/./, [{ n: 'smash' }], [{ n: 'smashBig' }]];
/** A live or saved hero on the enemy side strikes with the class's own weapon. */
const BY_CLASS: Record<string, Kind> = {
  striker: [/./, [{ n: 'slashA' }, { n: 'slashB', at: 75, flip: true, flipY: true }], [{ n: 'slashA' }, { n: 'slashB', at: 70, flip: true, flipY: true }, { n: 'smashBig', at: 160 }]],
  scythe: [/./, [{ n: 'slashAV' }], [{ n: 'slashAV' }, { n: 'slashBV', at: 70, flip: true, flipY: true }, { n: 'smashV', at: 160 }]],
  vanguard: [/./, [{ n: 'smash' }], [{ n: 'smashFan' }]],
  frost: [/./, [{ n: 'ice' }], [{ n: 'iceBig' }], 'p_ice'],
  cleric: [/./, [{ n: 'holy' }], [{ n: 'holyBig' }], 'p_orb'],
  archer: [/./, [{ n: 'stabBig' }], [{ n: 'stabBig' }, { n: 'needleBig', at: 50 }]]
};
const FAMILY = ['ginger', 'snowman', 'icequeen', 'nutcracker', 'krampus'];

/** Starts an enemy attack on the stage. `chibi` = one of the big bosses with a move of its own. */
let hush: () => void = () => {};
/** The enemy was beaten in the middle of its move (PATCH 260): picture and sound of that move end at once. */
export function cancelEnemyCast(): void { dropFoeStage(); hush(); hush = () => {}; }
export function enemyCast(stage: StageDef, move: BossIntentType, label: string, o: { chibi?: boolean; cls?: string } = {}): EnemyCast {
  const heavy = move === 'heavy';
  if (o.chibi) {
    const book = heavy ? HEAVY : NORMAL, theme = REALMS[stage.zone - 6]?.theme, m = book[stage.type] ?? book[FAMILY[theme ?? 0]] ?? book.ginger;
    playStage(m.ms, m.draw, true);
    hush = trackVoices(() => enemySound({ boss: book[stage.type] ? stage.type : FAMILY[theme ?? 0], heavy }, m.hit));
    return { strike: m.strike ?? Math.max(0, m.hit - 130), hit: m.hit };
  }
  const [, light, big, thrown] = (o.cls && BY_CLASS[o.cls]) || KINDS.find(k => k[0].test(label)) || PLAIN;
  const list = heavy ? big : light, fly = thrown ? 230 : 0, hit = thrown ? 60 + fly : 130 + Math.min(60, (list.length - 1) * 30);
  const lead = hit - 45, burst = shots('hero', list.map(l => ({ ...l, at: (l.at ?? 0) + lead })));
  const arrow = o.cls === 'archer';
  hush = trackVoices(() => enemySound({ heavy, art: list[0].n, cls: o.cls }, hit));
  playStage(burst.ms, (s, ms) => {
    if (thrown) shoot(s, thrown, ms, 40, hit - 30, thrown === 'p_coal' || thrown === 'p_snowball' || thrown === 'p_bomb' ? 14 : 5);
    if (arrow && ms < hit) { const [x, y] = mix(handOf(s), heroAt(s), easeIn(ms / hit)); arrowSprite(s, x, y, true); }
    burst.draw(s, ms);
  }, true);
  return { strike: thrown ? 30 : Math.max(0, hit - 130), hit };
}

/** A blow that lands right now (live duels: the other phone already swung). */
export function classImpact(cls: string, heavy: boolean): void {
  if (BY_CLASS[cls]) enemySound({ heavy, cls }, 0);
  const k = BY_CLASS[cls] ?? PLAIN, b = shots('hero', heavy ? k[2] : k[1]);
  playStage(b.ms, b.draw);
}

// ───────── things thrown onto the puzzle board ─────────
/** `cell` = the block the thrown thing turns into where it lands. */
export type BoardImpact = { x: number; y: number; kind: 'seal' | 'rise' | 'curse' | Obstacle; cell?: { thrownT?: number; animY: number; animVy: number } };
const THROWN: Record<BoardImpact['kind'], readonly [Art | null, Art]> = {
  ice: ['p_cube', 'ice'], armor: ['p_boulder', 'rock'], bomb: ['p_bomb', 'fire'], meteor: ['p_meteor', 'fireBig'], mould: ['p_cookie', 'cookie'],
  vineroot: ['p_seed', 'needle'], vine: ['p_seed', 'needle'], snowball: ['p_snowball', 'snow'], gear: ['p_gear', 'smash'], ingot: ['p_ingot', 'fire'],
  lantern: ['p_lantern', 'holy'], seal: ['p_lock', 'dark'], curse: ['p_ghost', 'dark'], rise: [null, 'slam']
};
export function boardCast(_stage: StageDef, all: BoardImpact[]): void {
  const targets = all.filter((t, i) => t.kind !== 'rise' || i % 2 === 0); // one cloud of dust per two columns
  if (!targets.length) return;
  const board = document.getElementById('gameCanvas') as HTMLCanvasElement | null, boss = document.getElementById('bBossCanvas'), game = document.getElementById('battleScreen');
  if (!board || !boss || !game) return;
  const area = game.getBoundingClientRect(), box = board.getBoundingClientRect(), b = bodyRect(boss);
  if (!area.width || !box.width) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), S = Math.max(1, Math.round(1.5 * dpr)), cv = document.createElement('canvas');
  cv.className = 'boss-fx';
  cv.width = Math.ceil(area.width * dpr); cv.height = Math.ceil(area.height * dpr);
  cv.style.cssText = `position:fixed;pointer-events:none;z-index:14;left:${area.left}px;top:${area.top}px;width:${area.width}px;height:${area.height}px`;
  document.body.append(cv);
  const c = cv.getContext('2d')!, x0 = (b.left + b.width * 0.35 - area.left) * dpr, y0 = (b.top + b.height * 0.4 - area.top) * dpr;
  // `x` / `y` arrive in the board's CSS units (its backing store is larger on sharp screens)
  const kx = box.width / (board.clientWidth || box.width), ky = box.height / (board.clientHeight || box.height);
  const pts = targets.map((t, i) => ({ x: (box.left + t.x * kx - area.left) * dpr, y: (box.top + t.y * ky - area.top) * dpr, art: THROWN[t.kind], t0: i * Math.min(60, 260 / targets.length), side: i % 2 ? 1 : -1 }));
  const FLY = 360, dur = FLY + Math.max(...pts.map(p => p.t0 + lengthOf(p.art[1])));
  targets.forEach((t, i) => { if (t.cell && pts[i].art[0]) { t.cell.animY = t.cell.animVy = 0; t.cell.thrownT = (FLY + pts[i].t0) / 1000; } });
  const s = { front: c, half: S / 2 } as FxStage, start = performance.now();
  const frame = (now: number): void => {
    const ms = now - start;
    if (ms > dur || !game.getClientRects().length) { cv.remove(); return; }
    c.clearRect(0, 0, cv.width, cv.height);
    for (const p of pts) {
      const t = ms - p.t0, q = t / FLY;
      if (p.art[0] && q > 0 && q < 1) {
        const e = 0.4 * q + 0.6 * q * q, arc = Math.sin(q * Math.PI);
        for (const [lag, a] of [[0.1, 0.25], [0.05, 0.5], [0, 1]]) if (e > lag) {
          const g = e - lag; cel(c, S, p.art[0], 0, x0 + (p.x - x0) * g + arc * p.side * 16 * S, y0 + (p.y - y0) * g - arc * 26 * S, { a });
        }
      }
      play(c, s, p.art[1], t - (p.art[0] ? FLY - 20 : 0), p.x, p.y + (p.art[0] ? 0 : 6 * S));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
