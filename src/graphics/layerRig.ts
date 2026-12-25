/**
 * Layered full-art rig (PATCH 220): the illustration is cut into layers (docs/rig/pack.py), every layer is
 * a fine mesh bent in the vertex shader, and soft parts hang on a damped spring. Art pixels keep crisp
 * faces while their edges glide by fractions of a pixel, so the motion is smooth and still pixel art.
 * All numbers are art pixels. A new hero = cut layers + one LAYER_RIGS entry.
 */
import { preloadSprite, sharedImage } from './assetLoader';
import { RIG_BOXES } from './rigBoxes';

type V2 = [number, number];
type V3 = [number, number, number];
type V4 = [number, number, number, number];
interface Hang { root: V2; len: number; radial?: boolean; curve: number; move: V2; phase: V3; wave: number; push?: V2; hold: number }
interface Layer {
  /** [atlas x, atlas y, art x, art y, width, height] */
  box: [number, number, number, number, number, number];
  /** parallax: > 0 is nearer than the body */
  depth: number;
  /** cloth or hair: hangs from `root`, `len` long; radial = measured from the root point, else straight down */
  hang?: Hang;
  /** a stiff thing held at [x, y] that rocks by `rock` (default 1) */
  grip?: V2; rock?: number;
  /** a hand that waves you closer, twice (radians) */
  beckon?: number;
  /** loose shards and light that burst out of this point */
  burst?: V2;
  /** a plate of broken armour (PATCH 250): [speed x, speed y, spin, how much nearer it comes] */
  shard?: V4;
  /** this piece flies off in this pose: not drawn when the pose is only the one before the next break, or borrowed for a later stage */
  gone?: boolean;
  /** cracks in the armour, step 1-3: shown once RigFrame.crack reaches it */
  crack?: number;
  body?: boolean;
}
interface LayerRig {
  /** The layers were cut from art that looks left: draw them turned round, like the still portrait (PATCH 223). */
  mirror?: boolean;
  size: V2; atlas: V2;
  layers: Layer[]; // back to front
  /** chest line lifts by `lift`; still below `none` */
  breath: { full: number; none: number; lift: number };
  /** the torso sways above the first line and stands still below the second */
  up: V2;
  neck: { pivot: V2; top: number; bottom: number;
    /** only this far left and right of the neck (a raised arm or a bow beside the head stays with the body) */
    wide?: number };
  /** soft masses [cx, cy, rx, ry] that follow the body on a spring */
  soft: [V4, V4];
  /** how far the soft masses swing (default 1); `gain` = stronger sway for pictures drawn bigger than ~480 art px */
  bounce?: number; gain?: number;
  /** a hand resting on something that does not move */
  pin?: V4;
  /** the skirt's hem swings between two lines, except the legs between x0 and x1 */
  hem?: { y: V2; x: V2 };
  eyes?: [V4, V4];
  glow?: V4;
  /** cut-in framing: this art point lands at `at` (fractions of the band), `tall` art px fill the band's height */
  frame?: { focus: V2; at: V2; tall: number };
  /** armour break: this pose is shown first, takes the blow and cracks, then the armour bursts and the new pose stands there */
  before?: string; beforeFocus?: V2;
  /** where the face is: flying plates keep away from it all the way (without it: a guess from the neck, only where they end up) */
  face?: V2;
  /** he laughs the last break off: a blaze of gold instead of a body thrown back */
  proud?: boolean;
}

const vert = (y0: number, len: number, move: V2, phase: V3, wave: number, hold: number, x = 0, curve = 1.35) =>
  ({ root: [x, y0] as V2, len, curve, move, phase, wave, hold });
/** a cape or a mane streaming away from one point */
const stream = (x: number, y: number, len: number, move: V2, phase: V3 = [0.016, -0.006, -2.3], push: V2 = [0, 0]): Hang =>
  ({ root: [x, y], len, radial: true, curve: 1.35, move, phase, wave: 1.7, push, hold: 1 });
/** a cut-in pose: layer boxes come from docs/rig/poses.py */
const pose = (key: string, parts: Record<string, Omit<Layer, 'box'>>, rest: Omit<LayerRig, 'size' | 'atlas' | 'layers'>): LayerRig => {
  const { size, atlas, box } = RIG_BOXES[key];
  const layers: Layer[] = Object.entries(parts).filter(([n]) => box[n]).map(([n, l]) => ({ ...l, box: box[n] }));
  for (const n of ['crack1', 'crack2', 'crack3']) if (box[n]) layers.push({ box: box[n], depth: 0, crack: Number(n[5]) });
  const plates = Object.keys(box).filter(n => n.startsWith('p_'));
  if (plates.length) { // every plate flies away from the middle of the chest; those that would cross the face fly behind him
    const mid = (n: string): V2 => [box[n][2] + box[n][4] / 2, box[n][3] + box[n][5] / 2], [px, py] = rest.face ? [rest.face[0], rest.face[1] + 28] : rest.neck.pivot, on = rest.face ? [0.2, 0.5, 0.8] : [0.8], back: Layer[] = [];
    const cx = plates.reduce((s, n) => s + mid(n)[0], 0) / plates.length, cy = plates.reduce((s, n) => s + mid(n)[1], 0) / plates.length;
    plates.forEach((n, i) => {
      const [x, y] = mid(n), chip = n.startsWith('p_chip'), a = Math.atan2(y - cy + 0.1, x - cx) + ((i * 37) % 11 - 5) * 0.05;
      const v = (chip ? 104 : 74) + (i * 53) % 46;
      let vx = Math.cos(a) * v * (chip ? 1.35 : 1.15), vy = Math.sin(a) * v * 0.82 - 16;
      const hidesFace = on.some(t => Math.hypot((x + vx * t - px) / 50, (y + vy * t - (py - 28)) / 46) < 1), far = hidesFace || i % 4 === 3;
      if (hidesFace) [vx, vy] = [(x < px ? -1 : 1) * (100 + (i * 31) % 40), vy * 0.7]; // out to the side, never over or on top of his head
      const plate: Layer = { box: box[n], depth: far ? -1.2 : 1.6, burst: [x, y], shard: [vx, vy, ((i * 29) % 17 - 8) * (chip ? 0.5 : 0.2) || 0.6, far ? -0.15 : chip ? 0.25 : 0.3 + (i % 3) * 0.14] };
      if (far) back.push(plate); else layers.push(plate);
    });
    layers.splice(layers.findIndex(l => l.body), 0, ...back);
  }
  return { size, atlas, layers, ...rest };
};
const BODY = { depth: 0, body: true };
const STILL: LayerRig['neck'] = { pivot: [0, -90], top: -100, bottom: -90 };

const LAYER_RIGS: Record<string, LayerRig> = {
  frost: {
    mirror: true,
    size: [321, 481], atlas: [512, 571],
    layers: [
      { box: [3, 433, 63, 170, 181, 135], depth: -1.6, hang: vert(196, 100, [8, 3.6], [0.035, 0, 0], 1.6, 0.6, 150) },
      { box: [219, 433, 170, 99, 68, 92], depth: -1.1, hang: { root: [184, 102], len: 95, radial: true, curve: 1.5, move: [9, 4.2], phase: [0.016, -0.006, -2.3], wave: 1.5, push: [0, -1.2], hold: 1 } },
      { box: [3, 3, 73, 42, 161, 427], depth: 0, body: true },
      { box: [383, 3, 52, 300, 59, 144], depth: 0.5, hang: { ...vert(300, 145, [5.4, 2.4], [0.022, 0, 0], 1.7, 0), push: [-0.8, 0] } },
      { box: [302, 3, 190, 298, 78, 151], depth: 0.5, hang: { ...vert(300, 145, [5.8, 2.6], [0.022, 0, 0.9], 1.7, 0), push: [0.8, 0] } },
      { box: [187, 433, 110, 318, 29, 124], depth: 0.6, hang: vert(300, 145, [1.8, 0.8], [0.022, 0, 0.9], 1.7, 0) },
      { box: [313, 433, 129, 126, 17, 39], depth: 0.7, hang: vert(126, 45, [3.4, 0.6], [0, 0, 0.4], 1.3, 1, 142) },
      { box: [290, 433, 161, 118, 20, 51], depth: 0.7, hang: vert(120, 45, [3.4, 0.6], [0, 0, 1], 1.3, 1, 171) },
      { box: [167, 3, 68, 52, 132, 293], depth: 1.3, grip: [112, 150] }
    ],
    breath: { full: 178, none: 246, lift: 2.4 }, up: [185, 300],
    neck: { pivot: [157, 140], top: 132, bottom: 154 },
    soft: [[128, 184, 17, 20], [160, 184, 21, 21]],
    hem: { y: [330, 440], x: [125, 183] },
    eyes: [[137, 116, 8, 4], [155, 111, 11, 6]],
    glow: [86, 85, 26, 34]
  },
  frost_atk_a: pose('frost_atk_a', {
    capeL: { depth: -1.6, hang: stream(132, 132, 135, [8, 9], [0.03, 0, 0], [-2, -2]) },
    capeR: { depth: -1.4, hang: vert(122, 80, [6, 2], [0.02, 0, 1], 1.5, 1, 195) },
    tail: { depth: -1, hang: stream(163, 86, 108, [7, 10], undefined, [-2, -3]) },
    body: BODY,
    fx: { depth: 1.2, burst: [345, 112] },
    staff: { depth: 1.4, grip: [285, 122], rock: 0.35 }
  }, {
    breath: { full: 125, none: 180, lift: 2.6 }, up: [150, 235], neck: { pivot: [185, 105], top: 98, bottom: 114 },
    soft: [[152, 136, 16, 15], [184, 134, 18, 16]], glow: [372, 98, 45, 26], frame: { focus: [248, 100], at: [0.5, 0.47], tall: 196 }
  }),
  frost_atk_b: pose('frost_atk_b', {
    capeL: { depth: -1.6, hang: stream(125, 165, 100, [8, 6], [0.03, 0, 0], [-2, 0]) },
    capeR: { depth: -1.4, hang: stream(185, 165, 115, [8, 5], [0.02, 0, 1], [2, 0]) },
    tail: { depth: -1, hang: stream(147, 116, 85, [6, 5]) },
    body: BODY,
    fx: { depth: 1.2, burst: [292, 158] },
    staff: { depth: 1.2, grip: [85, 95], rock: 0.8 }
  }, {
    breath: { full: 165, none: 225, lift: 2.6 }, up: [190, 280], neck: { pivot: [168, 148], top: 141, bottom: 157 },
    soft: [[133, 180, 15, 15], [164, 180, 17, 15]], glow: [138, 25, 30, 30], frame: { focus: [185, 140], at: [0.5, 0.48], tall: 190 }
  }),
  frost_hurt_a: pose('frost_hurt_a', {
    capeL: { depth: -1.6, hang: stream(150, 134, 145, [9, 9], [0.03, 0, 0], [-4, -2]) },
    capeR: { depth: -1.4, hang: vert(145, 50, [5, 2], [0.02, 0, 1], 1.5, 1, 205) },
    tail: { depth: -1, hang: stream(165, 55, 150, [8, 13], undefined, [-4, 0]) },
    fx: { depth: -0.6, burst: [385, 140] }, // behind the hero: nothing flies across the face
    body: BODY,
    staff: { depth: 1.2, grip: [205, 150], rock: 0.5 }
  }, {
    breath: { full: 145, none: 205, lift: 2.8 }, up: [170, 250], neck: { pivot: [188, 122], top: 104, bottom: 126 },
    soft: [[171, 157, 17, 16], [203, 155, 14, 15]], frame: { focus: [215, 112], at: [0.5, 0.48], tall: 200 }, before: 'frost_atk_a', face: [198, 90]
  }),
  frost_hurt_b: pose('frost_hurt_b', {
    capeL: { depth: -1.6, hang: stream(152, 138, 125, [8, 7], [0.03, 0, 0], [-3, 0]) },
    capeR: { depth: -1.4, hang: stream(235, 132, 125, [8, 5], [0.02, 0, 1], [2, 0]) },
    tail: { depth: -1, hang: stream(182, 76, 105, [8, 9], undefined, [-3, -1]) },
    fx: { depth: -0.6, burst: [200, 120] }, // behind the hero: nothing flies across the face
    body: BODY
  }, {
    breath: { full: 125, none: 185, lift: 3.2 }, up: [150, 240], neck: { pivot: [208, 98], top: 90, bottom: 106 },
    soft: [[172, 137, 15, 15], [211, 136, 18, 16]], frame: { focus: [205, 95], at: [0.5, 0.48], tall: 180 }
  }),
  vanguard: pose('vanguard', {
    cape: { depth: -1.6, hang: { ...vert(222, 235, [10, 3.6], [0.03, 0, 0], 1.6, 0.6, 110), push: [-1.5, 0] } },
    body: BODY,
    shield: { depth: 0.3, grip: [312, 300], rock: 0 }
  }, {
    breath: { full: 190, none: 292, lift: 3.4 }, up: [205, 330], neck: { pivot: [188, 152], top: 138, bottom: 162 },
    soft: [[196, 203, 58, 24], [188, 258, 50, 32]], gain: 1.3, pin: [308, 262, 52, 48],
    eyes: [[178, 106, 9, 4], [198, 106, 7, 4]], glow: [307, 352, 34, 62]
  }),
  striker: pose('striker', {
    blade: { depth: -0.5, grip: [152, 118], rock: 0 },
    coatL: { depth: -1.4, hang: { ...vert(262, 112, [8, 3], [0.03, 0, 0], 1.5, 0.7, 95), push: [-2, 0] } },
    coatR: { depth: -1.2, hang: { ...vert(248, 120, [8, 3], [0.03, 0, 0.8], 1.5, 0.7, 218), push: [2, 0] } },
    body: BODY,
    rope: { depth: 0.6, hang: vert(268, 40, [4.2, 0.8], [0.03, 0, 0.5], 1.2, 1, 178) }
  }, {
    breath: { full: 165, none: 245, lift: 3 }, up: [225, 350], neck: { pivot: [163, 118], top: 103, bottom: 122 },
    soft: [[157, 163, 18, 18], [184, 163, 15, 18]], gain: 1.15, eyes: [[153, 92, 10, 4], [170, 94, 7, 3]]
  }),
  archer: pose('archer', {
    scarfT: { depth: -0.8, hang: { ...stream(186, 150, 60, [4, 8], [0.02, 0, 0]), wave: 1.9 } },
    body: BODY,
    tabard: { depth: 0.4, hang: vert(243, 68, [6, 1.6], [0.022, 0, 0.4], 1.4, 1, 156) },
    scarfB: { depth: 0.9, hang: { ...stream(163, 156, 72, [4, 8], [0.02, 0, 1]), wave: 1.9 } },
    feather: { depth: 0.6, hang: stream(140, 84, 36, [2.6, 3], [0, 0, 0.6]) }
  }, {
    breath: { full: 160, none: 235, lift: 2.9 }, up: [225, 345], neck: { pivot: [147, 133], top: 122, bottom: 139 },
    soft: [[149, 167, 13, 16], [165, 167, 12, 16]], gain: 1.15, eyes: [[143, 105, 8, 5], [157, 106, 6, 4]]
  }),
  cleric: pose('cleric', {
    hair: { depth: -1.2, hang: { ...stream(178, 176, 165, [11, 8], [0.012, -0.004, 0]), push: [-1, 0] } },
    body: BODY,
    panel: { depth: 0.4, hang: vert(344, 108, [5, 1.4], [0.018, 0, 0.9], 1.4, 0, 239) },
    lockL: { depth: 0.6, hang: vert(196, 62, [4, 0.8], [0, 0, 0.4], 1.3, 1, 196) },
    lockR: { depth: 0.6, hang: vert(192, 74, [5, 1], [0, 0, 1.1], 1.3, 1, 256) },
    staff: { depth: 1.2, grip: [314, 256], rock: 0.35 }
  }, {
    breath: { full: 240, none: 340, lift: 3.2 }, up: [265, 440], neck: { pivot: [228, 202], top: 190, bottom: 212 },
    soft: [[218, 262, 20, 20], [256, 262, 18, 20]], bounce: 0.5, gain: 1.35, hem: { y: [335, 500], x: [186, 246] },
    eyes: [[202, 159, 17, 12], [236, 161, 13, 13]], glow: [328, 122, 46, 52]
  }),
  scythe: pose('scythe', {
    blade: { depth: -0.4, grip: [315, 253], rock: 0 },
    capeL: { depth: -1.8, hang: { ...stream(148, 268, 205, [9, 9], [0.02, 0, 0]), push: [-2, 0] } },
    capeR: { depth: -1.6, hang: { ...stream(300, 325, 150, [8, 7], [0.02, 0, 0.9]), push: [2, 0] } },
    coatL: { depth: -1, hang: { ...vert(330, 200, [10, 3.4], [0.02, 0, 0.3], 1.6, 0.6, 190), push: [-1.5, 0] } },
    coatR: { depth: -0.9, hang: { ...vert(405, 115, [7, 2.4], [0.02, 0, 1], 1.5, 0.6, 297), push: [1.5, 0] } },
    body: BODY,
    ribbon: { depth: 0.8, hang: { ...stream(334, 195, 98, [8, 3], [0.03, 0, 0.5]), wave: 1.9 } },
    shaft: { depth: -0.4, grip: [315, 253], rock: 0 }
  }, {
    breath: { full: 225, none: 320, lift: 3 }, up: [265, 420], neck: { pivot: [218, 184], top: 170, bottom: 190 },
    soft: [[208, 242, 20, 18], [243, 242, 17, 18]], bounce: 0.6, gain: 1.25,
    eyes: [[201, 155, 12, 5], [224, 158, 10, 5]], glow: [290, 85, 110, 50]
  }),
  vanguard_atk_a: pose('vanguard_atk_a', {
    capeL: { depth: -1.6, hang: stream(150, 120, 170, [9, 9], [0.022, 0, 0], [-3, -2]) },
    capeR: { depth: -1.4, hang: vert(150, 50, [5, 2], [0.02, 0, 1], 1.5, 1, 258) },
    body: BODY,
    shield: { depth: 2, grip: [286, 158], rock: 0.6 }
  }, {
    breath: { full: 125, none: 190, lift: 2.8 }, up: [165, 235], neck: { pivot: [252, 108], top: 84, bottom: 112 },
    soft: [[222, 124, 44, 22], [214, 164, 38, 22]], glow: [345, 160, 30, 52], frame: { focus: [225, 95], at: [0.43, 0.49], tall: 196 }
  }),
  vanguard_atk_b: pose('vanguard_atk_b', {
    capeL: { depth: -1.6, hang: stream(150, 130, 165, [9, 9], [0.022, 0, 0], [-3, -2]) },
    capeR: { depth: -1.4, hang: vert(172, 60, [5, 2], [0.02, 0, 1], 1.5, 1, 285) },
    body: BODY,
    shield: { depth: 2, grip: [322, 160], rock: 0.6 },
    fx: { depth: 2.4, burst: [400, 200] }
  }, {
    breath: { full: 150, none: 225, lift: 2.8 }, up: [195, 262], neck: { pivot: [262, 128], top: 104, bottom: 130 },
    soft: [[228, 154, 48, 24], [218, 196, 42, 25]], glow: [406, 140, 36, 60], frame: { focus: [262, 108], at: [0.45, 0.5], tall: 220 }
  }),
  vanguard_hurt_a: pose('vanguard_hurt_a', {
    capeL: { depth: -1.6, hang: stream(150, 145, 150, [9, 8], [0.022, 0, 0], [-4, 0]) },
    capeR: { depth: -1.4, hang: vert(160, 50, [5, 2], [0.02, 0, 1], 1.5, 1, 270) },
    fx: { depth: -0.6, burst: [250, 100] }, // behind the hero: nothing flies across the face
    body: BODY,
    shield: { depth: 1.6, grip: [298, 150], rock: 1 }
  }, {
    breath: { full: 125, none: 195, lift: 3 }, up: [170, 240], neck: { pivot: [240, 105], top: 84, bottom: 110 },
    soft: [[216, 130, 44, 22], [212, 170, 40, 23]], frame: { focus: [232, 100], at: [0.43, 0.49], tall: 206 }, before: 'vanguard_atk_a', face: [256, 90]
  }),
  vanguard_hurt_b: pose('vanguard_hurt_b', {
    capeL: { depth: -1.6, hang: stream(110, 200, 130, [9, 6], [0.022, 0, 0], [-3, 0]) },
    fx: { depth: -0.6, burst: [230, 140] }, // behind the hero: nothing flies across the face
    body: BODY,
    shield: { depth: 1.4, grip: [292, 180], rock: 0.7 }
  }, {
    breath: { full: 150, none: 235, lift: 3.4 }, up: [205, 280], neck: { pivot: [238, 118], top: 100, bottom: 124 },
    soft: [[208, 160, 50, 26], [205, 210, 42, 26]], frame: { focus: [245, 118], at: [0.43, 0.5], tall: 222 }
  }),
  striker_atk_a: pose('striker_atk_a', {
    coatL: { depth: -1.6, hang: stream(148, 172, 140, [8, 10], [0.03, 0, 0], [-3, -2]) },
    fx: { depth: -0.6, burst: [300, 150] },
    body: BODY,
    staff: { depth: 1.2, grip: [306, 153], rock: 0.4 }
  }, {
    breath: { full: 140, none: 190, lift: 2.4 }, up: [175, 245], neck: { pivot: [212, 122], top: 114, bottom: 128, wide: 70 },
    soft: [[188, 146, 18, 15], [214, 150, 15, 13]], bounce: 0.6, glow: [385, 150, 60, 14], frame: { focus: [226, 106], at: [0.45, 0.49], tall: 218 }
  }),
  striker_atk_b: pose('striker_atk_b', {
    coatL: { depth: -1.6, hang: stream(175, 170, 170, [10, 9], [0.03, 0, 0], [-3, -2]) },
    coatR: { depth: -1.2, hang: stream(243, 212, 45, [3, 4], [0.02, 0, 1], [2, 0]) },
    fx: { depth: -0.6, burst: [330, 215] },
    body: BODY
  }, {
    breath: { full: 180, none: 240, lift: 2.8 }, up: [215, 285], neck: { pivot: [240, 180], top: 168, bottom: 185, wide: 60 },
    soft: [[214, 196, 19, 15], [238, 190, 15, 15]], frame: { focus: [248, 140], at: [0.49, 0.52], tall: 215 }
  }),
  striker_hurt_a: pose('striker_hurt_a', {
    fx: { depth: -0.6, burst: [265, 170] },
    coatL: { depth: -1.6, hang: stream(155, 206, 105, [7, 7], [0.03, 0, 0], [-3, 0]) },
    rag: { depth: -1, hang: stream(262, 145, 45, [4, 4], [0.03, 0, 1], [-3, 0]) },
    body: BODY,
    staff: { depth: 1.2, grip: [100, 158], rock: 0.6 }
  }, {
    breath: { full: 130, none: 200, lift: 2.8 }, up: [185, 250], neck: { pivot: [215, 118], top: 104, bottom: 122, wide: 80 },
    soft: [[197, 141, 15, 14], [217, 146, 13, 14]], bounce: 0.8, glow: [45, 80, 60, 70], frame: { focus: [226, 98], at: [0.48, 0.5], tall: 208 }, before: 'striker_atk_a', face: [236, 90]
  }),
  striker_hurt_b: pose('striker_hurt_b', {
    fx: { depth: -0.6, burst: [225, 150] },
    coatL: { depth: -1.6, hang: stream(160, 202, 150, [9, 8], [0.03, 0, 0], [-3, 0]) },
    rag: { depth: -0.8, hang: stream(148, 155, 34, [4, 3], [0.03, 0, 1], [-2, 0]) },
    body: BODY,
    staff: { depth: 1.2, grip: [272, 212], rock: 0.5 }
  }, {
    breath: { full: 155, none: 215, lift: 2.8 }, up: [205, 250], neck: { pivot: [220, 130], top: 118, bottom: 134, wide: 80 },
    soft: [[209, 161, 15, 16], [233, 166, 14, 16]], bounce: 0.8, glow: [350, 250, 70, 35], frame: { focus: [226, 104], at: [0.48, 0.49], tall: 208 }
  }),
  cleric_atk_a: pose('cleric_atk_a', {
    hair: { depth: -1.2, hang: stream(105, 85, 105, [10, 9], [0.016, -0.006, 0], [-3, -2]) },
    fx: { depth: -0.6, burst: [325, 112] },
    body: BODY,
    staff: { depth: 1.2, grip: [235, 143], rock: 0.35 }
  }, {
    breath: { full: 130, none: 190, lift: 2.6 }, up: [165, 235], neck: { pivot: [138, 108], top: 100, bottom: 114, wide: 60 },
    soft: [[118, 146, 15, 13], [142, 146, 14, 13]], bounce: 0.5, glow: [318, 112, 40, 40], frame: { focus: [186, 104], at: [0.5, 0.5], tall: 204 }
  }),
  cleric_atk_b: pose('cleric_atk_b', {
    hair: { depth: -1.2, hang: stream(185, 95, 125, [10, 10], [0.016, -0.006, 0], [-3, -1]) },
    fx: { depth: -0.6, burst: [400, 75] },
    body: BODY,
    staff: { depth: 1.2, grip: [326, 132], rock: 0.35 }
  }, {
    breath: { full: 150, none: 215, lift: 2.6 }, up: [195, 242], neck: { pivot: [232, 126], top: 118, bottom: 133, wide: 60 },
    soft: [[214, 173, 15, 12], [240, 170, 13, 12]], bounce: 0.5, glow: [398, 68, 45, 45], frame: { focus: [258, 112], at: [0.5, 0.49], tall: 212 }
  }),
  cleric_hurt_a: pose('cleric_hurt_a', {
    fx: { depth: -0.6, burst: [375, 205] },
    hair: { depth: -1.2, hang: stream(138, 150, 120, [7, 8], [0.016, -0.006, 0], [-2, 0]) },
    capeR: { depth: -1, hang: stream(212, 182, 55, [5, 5], [0.03, 0, 1], [-3, 0]) },
    body: BODY,
    staff: { depth: 1.2, grip: [248, 226], rock: 0.5 }
  }, {
    breath: { full: 212, none: 275, lift: 2.8 }, up: [250, 318], neck: { pivot: [160, 186], top: 177, bottom: 193, wide: 60 },
    soft: [[145, 228, 15, 13], [166, 228, 13, 13]], bounce: 0.5, glow: [340, 200, 40, 40], frame: { focus: [198, 176], at: [0.49, 0.49], tall: 208 }, before: 'cleric_atk_a', face: [166, 165]
  }),
  cleric_hurt_b: pose('cleric_hurt_b', {
    fx: { depth: -0.6, burst: [210, 140] },
    hair: { depth: -1.2, hang: stream(170, 95, 150, [8, 9], [0.016, -0.006, 0], [-2, 0]) },
    body: BODY,
    staff: { depth: 1.2, grip: [300, 122], rock: 0.4 }
  }, {
    breath: { full: 165, none: 230, lift: 2.8 }, up: [205, 253], neck: { pivot: [195, 140], top: 129, bottom: 145, wide: 60 },
    soft: [[178, 185, 14, 13], [200, 185, 13, 13]], bounce: 0.5, glow: [360, 60, 45, 45], frame: { focus: [218, 116], at: [0.5, 0.49], tall: 210 }
  }),
  archer_atk_a: pose('archer_atk_a', {
    scarfT: { depth: -1.4, hang: { ...stream(158, 200, 158, [5, 12], [0.02, 0, 0], [-2, -2]), wave: 1.9 } },
    fx: { depth: 0, grip: [372, 176], rock: 0 },
    body: BODY
  }, {
    breath: { full: 195, none: 260, lift: 2.6 }, up: [240, 290], neck: { pivot: [205, 168], top: 158, bottom: 174, wide: 62 },
    soft: [[180, 209, 15, 14], [200, 209, 14, 14]], bounce: 0.8, glow: [340, 176, 90, 14], frame: { focus: [236, 160], at: [0.49, 0.5], tall: 218 }
  }),
  archer_atk_b: pose('archer_atk_b', {
    scarfT: { depth: -1.4, hang: { ...stream(120, 120, 120, [5, 11], [0.02, 0, 0], [-2, -3]), wave: 1.9 } },
    scarfB: { depth: -1.6, hang: { ...stream(115, 170, 118, [5, 11], [0.02, 0, 1.2], [-2, 2]), wave: 1.9 } },
    fx: { depth: 0, grip: [378, 172], rock: 0 },
    body: BODY
  }, {
    breath: { full: 172, none: 235, lift: 2.8 }, up: [212, 258], neck: { pivot: [180, 140], top: 132, bottom: 148, wide: 58 },
    soft: [[142, 191, 16, 14], [167, 189, 14, 14]], bounce: 0.8, glow: [410, 170, 70, 60], frame: { focus: [218, 118], at: [0.48, 0.5], tall: 212 }
  }),
  archer_hurt_a: pose('archer_hurt_a', {
    fx: { depth: -0.6, burst: [230, 170] },
    scarfT: { depth: -1, hang: { ...stream(234, 160, 98, [9, 6], [0, 0.03, 0], [-4, 0]), wave: 1.9 } },
    body: BODY,
    staff: { depth: 1.2, grip: [356, 172], rock: 0.4 }
  }, {
    breath: { full: 180, none: 240, lift: 3 }, up: [212, 280], neck: { pivot: [212, 164], top: 154, bottom: 170, wide: 70 },
    soft: [[216, 193, 17, 14], [242, 186, 15, 14]], bounce: 0.8, frame: { focus: [226, 144], at: [0.49, 0.5], tall: 216 }, before: 'archer_atk_a', face: [214, 145]
  }),
  archer_hurt_b: pose('archer_hurt_b', {
    fx: { depth: -0.6, burst: [195, 150] },
    scarfT: { depth: -1, hang: { ...stream(206, 150, 85, [6, 8], [0.02, 0, 0], [-3, 0]), wave: 1.9 } },
    scarfB: { depth: -1.2, hang: { ...stream(206, 194, 85, [6, 9], [0.02, 0, 1.2], [-3, 0]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 190, none: 255, lift: 2.8 }, up: [235, 282], neck: { pivot: [170, 157], top: 148, bottom: 164, wide: 58 },
    soft: [[150, 206, 16, 14], [174, 206, 14, 14]], bounce: 0.8, frame: { focus: [196, 138], at: [0.49, 0.5], tall: 212 }
  }),
  scythe_atk_a: pose('scythe_atk_a', {
    capeL: { depth: -1.8, hang: stream(168, 95, 175, [9, 13], [0.02, 0, 0], [-3, -3]) },
    coatL: { depth: -1.4, hang: stream(172, 156, 125, [8, 9], [0.02, 0, 1], [-3, -2]) },
    fx: { depth: -0.6, burst: [300, 150] },
    body: BODY,
    ribbon: { depth: 1.4, hang: { ...stream(355, 219, 72, [5, 6], [0.03, 0, 0], [-3, -1]), wave: 1.9 } },
    staff: { depth: 1.2, grip: [286, 157], rock: 0.25 }
  }, {
    breath: { full: 120, none: 170, lift: 2.2 }, up: [150, 215], neck: { pivot: [228, 96], top: 88, bottom: 104, wide: 60 },
    soft: [[196, 131, 15, 11], [214, 129, 13, 11]], bounce: 0.4, glow: [440, 170, 40, 80], frame: { focus: [250, 116], at: [0.47, 0.49], tall: 234 }
  }),
  scythe_atk_b: pose('scythe_atk_b', {
    fx: { depth: -0.6, burst: [235, 190] },
    capeL: { depth: -1.8, hang: stream(185, 165, 165, [10, 12], [0.02, 0, 0], [-3, -2]) },
    coatL: { depth: -1.4, hang: stream(185, 220, 115, [8, 8], [0.02, 0, 1], [-2, -1]) },
    coatR: { depth: -1.2, hang: stream(243, 222, 55, [4, 4], [0.02, 0, 1.6], [2, 0]) },
    body: BODY,
    ribbon: { depth: 1.4, hang: { ...stream(342, 284, 60, [5, 6], [0.03, 0, 0], [-3, -1]), wave: 1.9 } },
    staff: { depth: 1.2, grip: [294, 222], rock: 0.3 }
  }, {
    breath: { full: 185, none: 230, lift: 2.2 }, up: [215, 290], neck: { pivot: [236, 166], top: 157, bottom: 172, wide: 60 },
    soft: [[208, 196, 15, 11], [228, 196, 13, 11]], bounce: 0.4, glow: [410, 260, 45, 90], frame: { focus: [238, 152], at: [0.47, 0.46], tall: 238 }
  }),
  scythe_hurt_a: pose('scythe_hurt_a', {
    fx: { depth: -0.6, burst: [330, 150] },
    capeL: { depth: -1.8, hang: stream(250, 105, 195, [9, 13], [0.02, 0, 0], [-5, 0]) },
    coatL: { depth: -1.4, hang: stream(232, 200, 135, [8, 8], [0.02, 0, 1], [-4, 0]) },
    body: BODY,
    staff: { depth: 1.2, grip: [160, 160], rock: 0.4 }
  }, {
    breath: { full: 160, none: 215, lift: 2.6 }, up: [200, 275], neck: { pivot: [305, 142], top: 134, bottom: 150, wide: 70 },
    soft: [[263, 173, 15, 11], [286, 169, 14, 11]], bounce: 0.4, glow: [60, 230, 60, 70], frame: { focus: [292, 124], at: [0.49, 0.49], tall: 214 }, before: 'scythe_atk_a', face: [306, 116]
  }),
  scythe_hurt_b: pose('scythe_hurt_b', {
    fx: { depth: -0.6, burst: [205, 150] },
    blade: { depth: -0.8, grip: [280, 136], rock: 0.35 },
    capeL: { depth: -1.6, hang: stream(150, 165, 130, [8, 6], [0.02, 0, 0], [-3, 0]) },
    capeR: { depth: -1.5, hang: stream(245, 170, 130, [8, 6], [0.02, 0, 1], [2, 0]) },
    body: BODY,
    ribbon: { depth: -0.4, hang: { ...vert(92, 78, [6, 1.6], [0.02, 0, 0], 1.8, 1, 145), push: [-3, 0] } }
  }, {
    breath: { full: 145, none: 212, lift: 2.6 }, up: [200, 248], neck: { pivot: [205, 120], top: 111, bottom: 126, wide: 62 },
    soft: [[199, 161, 15, 13], [228, 161, 14, 13]], bounce: 0.45, glow: [70, 110, 60, 90], frame: { focus: [206, 104], at: [0.48, 0.5], tall: 208 }
  }),
  // ---- zone bosses 1-5 (PATCH 224): cut looking right like the heroes, the band is mirrored for the enemy's side ----
  boss1_atk_a: pose('boss1_atk_a', {
    fx: { depth: -0.6, burst: [250, 170] },
    capeL: { depth: -1.6, hang: stream(112, 125, 115, [9, 9], [0.024, 0, 0], [-4, -3]) },
    capeR: { depth: -1.3, hang: vert(158, 95, [7, 3], [0.02, 0, 1], 1.5, 1, 185) },
    body: BODY
  }, {
    breath: { full: 165, none: 215, lift: 2.6 }, up: [195, 260], neck: { pivot: [155, 122], top: 108, bottom: 128, wide: 52 },
    soft: [[128, 150, 20, 16], [160, 152, 18, 16]], bounce: 0.4, glow: [240, 215, 55, 40], frame: { focus: [172, 142], at: [0.47, 0.5], tall: 196 }
  }),
  boss1_atk_b: pose('boss1_atk_b', {
    fx: { depth: -0.6, burst: [255, 180] },
    capeL: { depth: -1.6, hang: stream(108, 112, 125, [9, 9], [0.024, 0, 0], [-4, -3]) },
    capeR: { depth: -1.3, hang: vert(180, 65, [6, 3], [0.02, 0, 1], 1.5, 1, 195) },
    body: BODY
  }, {
    breath: { full: 160, none: 215, lift: 2.8 }, up: [195, 262], neck: { pivot: [155, 112], top: 100, bottom: 120, wide: 52 },
    soft: [[128, 140, 21, 16], [163, 142, 19, 16]], bounce: 0.9, glow: [245, 220, 55, 40], frame: { focus: [172, 140], at: [0.47, 0.5], tall: 200 }
  }),
  boss1_atk_c: pose('boss1_atk_c', { fx: { depth: -0.6, burst: [250, 170] }, body: BODY }, {
    breath: { full: 145, none: 178, lift: 2.8 }, up: [175, 260], neck: { pivot: [150, 102], top: 92, bottom: 110, wide: 52 },
    soft: [[118, 125, 21, 17], [156, 130, 21, 17]], bounce: 0.9, frame: { focus: [165, 96], at: [0.47, 0.5], tall: 158 }
  }),
  boss1_hurt_a: pose('boss1_hurt_a', {
    capeL: { depth: -1.6, hang: vert(155, 120, [10, 4], [0.03, 0, 0], 1.6, 1, 110) },
    capeR: { depth: -1.4, hang: vert(140, 125, [10, 4], [0.03, 0, 1.4], 1.6, 1, 200) },
    fx: { depth: -0.6, burst: [165, 105] },
    body: BODY
  }, {
    breath: { full: 150, none: 205, lift: 3 }, up: [185, 255], neck: { pivot: [150, 98], top: 88, bottom: 106, wide: 46 },
    soft: [[132, 135, 21, 17], [165, 135, 21, 17]], bounce: 1, frame: { focus: [152, 108], at: [0.42, 0.5], tall: 200 }, before: 'boss1_hurt_0'
  }),
  boss1_hurt_0: pose('boss1_hurt_0', {
    capeL: { depth: -1.6, hang: stream(118, 150, 115, [8, 8], [0.024, 0, 0], [-3, -2]) },
    capeR: { depth: -1.4, hang: vert(160, 100, [7, 3], [0.02, 0, 1], 1.5, 1, 222) },
    fx: { depth: -0.6, burst: [238, 128] },
    body: BODY
  }, {
    breath: { full: 140, none: 185, lift: 2.4 }, up: [180, 250], neck: { pivot: [188, 102], top: 92, bottom: 110, wide: 40 },
    soft: [[0, 0, 1, 1], [0, 0, 1, 1]], frame: { focus: [176, 112], at: [0.42, 0.5], tall: 190 }
  }),
  boss1_hurt_c: pose('boss1_hurt_c', { body: BODY, arm: { depth: 0.4, grip: [64, 202], beckon: 0.11 } }, {
    breath: { full: 165, none: 212, lift: 2.6 }, up: [205, 290], neck: { pivot: [152, 122], top: 108, bottom: 130, wide: 40 },
    soft: [[0, 0, 1, 1], [0, 0, 1, 1]], frame: { focus: [146, 119], at: [0.42, 0.5], tall: 160 }, before: 'boss1_hurt_b', proud: true
  }),
  boss1_hurt_b: pose('boss1_hurt_b', { fx: { depth: -0.6, burst: [222, 125] }, body: BODY }, {
    breath: { full: 140, none: 178, lift: 3 }, up: [172, 260], neck: { pivot: [188, 100], top: 90, bottom: 108, wide: 46 },
    soft: [[208, 125, 20, 16], [160, 115, 16, 13]], bounce: 0.9, frame: { focus: [172, 96], at: [0.42, 0.5], tall: 160 }, before: 'boss1_hurt_a', beforeFocus: [152, 126]
  }),
  boss2_atk_a: pose('boss2_atk_a', {
    fx: { depth: -0.6, burst: [318, 110] },
    scarfB: { depth: -1.4, hang: { ...stream(118, 68, 115, [9, 9], [0.03, 0, 1.2], [-5, -2]), wave: 2 } },
    scarfT: { depth: -1.1, hang: { ...stream(120, 58, 85, [7, 9], [0.03, 0, 0], [-4, -3]), wave: 2 } },
    body: BODY
  }, {
    breath: { full: 140, none: 185, lift: 3 }, up: [170, 236], neck: { pivot: [150, 88], top: 76, bottom: 96, wide: 60 },
    soft: [[128, 122, 26, 17], [175, 122, 24, 17]], bounce: 0.8, glow: [270, 55, 105, 105], frame: { focus: [200, 112], at: [0.49, 0.5], tall: 206 }
  }),
  boss2_atk_b: pose('boss2_atk_b', {
    fx: { depth: -0.6, burst: [320, 225] },
    scarfB: { depth: -1.4, hang: { ...stream(128, 62, 105, [9, 9], [0.03, 0, 1.2], [-5, -2]), wave: 2 } },
    scarfT: { depth: -1.1, hang: { ...stream(132, 45, 75, [7, 9], [0.03, 0, 0], [-4, -3]), wave: 2 } },
    body: BODY
  }, {
    breath: { full: 130, none: 180, lift: 3 }, up: [165, 236], neck: { pivot: [165, 92], top: 80, bottom: 100, wide: 60 },
    soft: [[130, 125, 26, 18], [180, 125, 24, 18]], bounce: 0.8, glow: [270, 170, 95, 66], frame: { focus: [205, 122], at: [0.49, 0.5], tall: 212 }
  }),
  // both drawn in parts by the owner (docs/rig/parts.py)
  boss2_hurt_a: pose('boss2_hurt_a', {
    scarf: { depth: -1.2, hang: { ...stream(84, 110, 72, [8, 9], [0.03, 0, 0], [-4, -2]), wave: 2 } },
    hat: { depth: 1.2, burst: [104, 70], gone: true },
    body: BODY,
    skirt: { depth: 0.4, hang: vert(214, 60, [6, 3], [0.03, 0, 0], 1.6, 0) },
    arm: { depth: 0.6, grip: [50, 154], rock: 1 },
    mace: { depth: 1, grip: [204, 118], rock: 1.1 }
  }, {
    breath: { full: 128, none: 172, lift: 3 }, up: [165, 225], neck: { pivot: [115, 93], top: 82, bottom: 100, wide: 30 },
    soft: [[0, 0, 1, 1], [0, 0, 1, 1]], glow: [213, 39, 32, 32], frame: { focus: [142, 99], at: [0.5, 0.5], tall: 212 }, before: 'boss2_hurt_0'
  }),
  boss2_hurt_b: pose('boss2_hurt_b', {
    scarf: { depth: -1.2, burst: [96, 96], shard: [-92, -52, -0.35, 0.12], gone: true },
    body: BODY,
    skirt: { depth: 0.4, hang: vert(214, 60, [6, 3], [0.03, 0, 0], 1.6, 0) },
    arm: { depth: 0.6, grip: [50, 154], rock: 1.2 },
    mace: { depth: 1, grip: [204, 118], rock: 1.3 }
  }, {
    breath: { full: 128, none: 172, lift: 3.6 }, up: [165, 225], neck: { pivot: [115, 93], top: 82, bottom: 100, wide: 30 },
    soft: [[0, 0, 1, 1], [0, 0, 1, 1]], glow: [213, 39, 32, 32], frame: { focus: [142, 97], at: [0.5, 0.5], tall: 206 }, before: 'boss2_hurt_a'
  }),
  boss2_hurt_0: pose('boss2_hurt_0', {
    scarf: { depth: -1.2, hang: { ...stream(118, 78, 70, [8, 9], [0.03, 0, 0], [-4, -2]), wave: 2 } },
    body: BODY,
    skirt: { depth: 0.4, hang: vert(210, 60, [6, 3], [0.03, 0, 0], 1.6, 0) },
    mace: { depth: 1, grip: [59, 160], rock: 0.8 }
  }, {
    breath: { full: 140, none: 178, lift: 2.6 }, up: [172, 235], neck: { pivot: [168, 92], top: 80, bottom: 98, wide: 42 },
    soft: [[0, 0, 1, 1], [0, 0, 1, 1]], glow: [42, 50, 32, 32], frame: { focus: [150, 104], at: [0.47, 0.5], tall: 186 }
  }),
  boss3_atk_a: pose('boss3_atk_a', {
    fx: { depth: -0.6, burst: [335, 66] },
    tailL: { depth: -1.4, hang: { ...stream(64, 122, 62, [6, 7], [0.03, 0, 0], [-3, -2]), wave: 1.9 } },
    tailR: { depth: -1.4, hang: { ...stream(212, 134, 120, [9, 8], [0.02, 0, 1], [4, 0]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 130, none: 166, lift: 2.6 }, up: [165, 240], neck: { pivot: [125, 98], top: 86, bottom: 106, wide: 50 },
    soft: [[92, 135, 17, 14], [122, 135, 16, 14]], bounce: 0.8, glow: [295, 35, 160, 50], frame: { focus: [218, 82], at: [0.5, 0.5], tall: 156 }
  }),
  boss3_atk_b: pose('boss3_atk_b', {
    fx: { depth: -0.6, burst: [350, 130] },
    coatL: { depth: -1.6, hang: stream(105, 140, 125, [9, 10], [0.026, 0, 0], [-4, -3]) },
    coatR: { depth: -1.5, hang: stream(200, 185, 130, [8, 9], [0.022, 0, 1.2], [3, 2]) },
    ribbon: { depth: -1.2, hang: { ...stream(82, 65, 68, [7, 8], [0.03, 0, 0.5], [-4, -2]), wave: 2 } },
    body: BODY
  }, {
    breath: { full: 135, none: 185, lift: 3 }, up: [175, 232], neck: { pivot: [165, 78], top: 66, bottom: 86, wide: 46 },
    soft: [[122, 113, 18, 15], [152, 113, 16, 14]], bounce: 0.9, glow: [300, 105, 155, 60], frame: { focus: [222, 112], at: [0.49, 0.5], tall: 208 }
  }),
  boss3_hurt_a: pose('boss3_hurt_a', {
    fx: { depth: -0.6, burst: [250, 105] },
    coatL: { depth: -1.6, hang: stream(135, 195, 140, [9, 10], [0.024, 0, 0], [-3, -2]) },
    coatR: { depth: -1.4, hang: vert(225, 60, [5, 3], [0.02, 0, 1], 1.5, 1, 255) },
    ribbon: { depth: -1.2, hang: { ...stream(292, 217, 100, [7, 9], [0.03, 0, 0.5], [3, 1]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 160, none: 215, lift: 3 }, up: [205, 262], neck: { pivot: [215, 92], top: 82, bottom: 100, wide: 46 },
    soft: [[180, 140, 19, 15], [214, 144, 17, 15]], bounce: 0.9, glow: [130, 15, 140, 160], frame: { focus: [212, 112], at: [0.48, 0.5], tall: 216 }, before: 'boss3_atk_a', face: [240, 62]
  }),
  boss4_atk_a: pose('boss4_atk_a', {
    capeL: { depth: -1.8, hang: stream(98, 135, 130, [10, 9], [0.024, 0, 0], [-4, -2]) },
    capeR: { depth: -1.7, hang: stream(175, 120, 165, [10, 9], [0.02, 0, 1.2], [4, 0]) },
    fx: { depth: 1.2, burst: [262, 96] },
    hair: { depth: -0.9, hang: { ...stream(115, 60, 105, [10, 9], [0.022, 0, 0.6], [-5, -2]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 140, none: 180, lift: 2.6 }, up: [175, 235], neck: { pivot: [128, 98], top: 88, bottom: 104, wide: 50 },
    soft: [[104, 128, 15, 15], [135, 127, 16, 15]], bounce: 0.7, glow: [290, 25, 92, 150], frame: { focus: [196, 106], at: [0.48, 0.5], tall: 196 }
  }),
  boss4_atk_b: pose('boss4_atk_b', {
    capeL: { depth: -1.8, hang: stream(104, 128, 135, [10, 9], [0.024, 0, 0], [-4, -2]) },
    capeR: { depth: -1.7, hang: stream(188, 122, 165, [10, 9], [0.02, 0, 1.2], [4, 0]) },
    fx: { depth: 1.2, burst: [275, 98] },
    hair: { depth: -0.9, hang: { ...stream(124, 58, 105, [10, 9], [0.022, 0, 0.6], [-5, -2]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 150, none: 192, lift: 2.8 }, up: [185, 232], neck: { pivot: [146, 98], top: 88, bottom: 104, wide: 50 },
    soft: [[117, 138, 15, 15], [147, 138, 17, 15]], bounce: 0.8, glow: [250, 30, 134, 150], frame: { focus: [200, 112], at: [0.48, 0.5], tall: 206 }
  }),
  boss4_hurt_a: pose('boss4_hurt_a', {
    capeL: { depth: -1.8, hang: stream(140, 165, 150, [10, 9], [0.024, 0, 0], [-4, 0]) },
    capeR: { depth: -1.7, hang: stream(212, 128, 190, [10, 9], [0.02, 0, 1.2], [4, 0]) },
    fx: { depth: -0.8, burst: [190, 110] },
    hair: { depth: -0.9, hang: { ...stream(132, 78, 100, [10, 9], [0.022, 0, 0.6], [-5, 0]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 160, none: 200, lift: 2.8 }, up: [195, 245], neck: { pivot: [163, 100], top: 90, bottom: 106, wide: 46 },
    soft: [[146, 143, 16, 16], [181, 140, 17, 17]], bounce: 0.8, frame: { focus: [180, 112], at: [0.47, 0.5], tall: 210 }, before: 'boss4_atk_a', face: [168, 62]
  }),
  boss5_atk_a: pose('boss5_atk_a', {
    fx: { depth: -0.6, burst: [100, 60] },
    rag: { depth: -1.8, hang: { ...stream(100, 152, 105, [9, 10], [0.03, 0, 0], [-4, -2]), wave: 1.9 } },
    cape: { depth: -1.6, hang: vert(165, 65, [7, 3], [0.03, 0, 1], 1.6, 1, 150) },
    flame: { depth: 0, hang: { ...stream(85, 62, 72, [4, 6], [0.06, 0.05, 0], [0, -2]), wave: 3 } },
    body: BODY
  }, {
    breath: { full: 190, none: 232, lift: 3 }, up: [220, 300], neck: { pivot: [245, 148], top: 128, bottom: 156, wide: 68 },
    soft: [[210, 188, 24, 17], [262, 188, 21, 17]], bounce: 0.8, glow: [55, 25, 50, 85], frame: { focus: [206, 112], at: [0.5, 0.5], tall: 214 }
  }),
  boss5_atk_b: pose('boss5_atk_b', {
    fx: { depth: -0.6, burst: [300, 210] },
    cape: { depth: -1.8, hang: stream(108, 62, 160, [11, 11], [0.02, 0, 0], [-5, -4]) },
    flame: { depth: 0, hang: { ...stream(310, 215, 95, [5, 7], [0.06, 0.05, 0], [0, -3]), wave: 3 } },
    body: BODY
  }, {
    breath: { full: 145, none: 185, lift: 3.2 }, up: [180, 240], neck: { pivot: [192, 108], top: 94, bottom: 116, wide: 66 },
    soft: [[148, 132, 23, 18], [190, 138, 17, 15]], bounce: 0.8, glow: [268, 150, 90, 90], frame: { focus: [198, 118], at: [0.49, 0.5], tall: 218 }
  }),
  boss5_hurt_a: pose('boss5_hurt_a', {
    cape: { depth: -1.7, hang: stream(278, 128, 160, [10, 10], [0.022, 0, 0], [4, 0]) },
    fx: { depth: 1, burst: [142, 104] },
    flame: { depth: 0, hang: { ...stream(48, 175, 60, [4, 6], [0.06, 0.05, 0], [0, -2]), wave: 3 } },
    body: BODY
  }, {
    breath: { full: 150, none: 192, lift: 3.2 }, up: [185, 245], neck: { pivot: [208, 90], top: 80, bottom: 98, wide: 52 },
    soft: [[182, 125, 21, 17], [232, 125, 21, 17]], bounce: 0.9, glow: [15, 130, 70, 85], frame: { focus: [190, 112], at: [0.48, 0.5], tall: 218 }, before: 'boss5_atk_a', face: [215, 65]
  }),
  // ---- zone bosses 6-10 (PATCH 226): STILL = no neck, the head is a stiff layer of its own ----
  boss7_atk_a: pose('boss7_atk_a', {
    capeL: { depth: -1.7, hang: stream(172, 290, 165, [10, 9], [0.022, 0, 0], [-4, -3]) },
    hair: { depth: -1, hang: { ...stream(172, 226, 130, [7, 7], [0.024, 0, 0.6], [-5, -3]), wave: 1.9 } },
    ribbon: { depth: 1.2, hang: { ...stream(402, 205, 95, [6, 10], [0.03, 0, 0], [3, 0]), wave: 2 } },
    fx: { depth: 1.4, burst: [400, 205] },
    body: BODY
  }, {
    breath: { full: 278, none: 325, lift: 2.8 }, up: [320, 440], neck: { pivot: [240, 234], top: 218, bottom: 240, wide: 72 },
    soft: [[204, 268, 19, 15], [238, 268, 17, 15]], bounce: 0.7, glow: [352, 176, 54, 58], frame: { focus: [262, 222], at: [0.49, 0.5], tall: 226 }
  }),
  boss7_hurt_a: pose('boss7_hurt_a', {
    fx: { depth: -0.6, burst: [330, 225] },
    capeL: { depth: -1.7, hang: stream(170, 305, 135, [9, 9], [0.022, 0, 0], [-4, -2]) },
    hair: { depth: -1, hang: { ...stream(212, 210, 145, [8, 8], [0.024, 0, 0.6], [-5, -3]), wave: 1.9 } },
    hat: { depth: -0.5, grip: [235, 165], rock: 1.6 }, // it slips off her head
    body: BODY
  }, {
    breath: { full: 285, none: 322, lift: 2.8 }, up: [320, 440], neck: { pivot: [242, 238], top: 224, bottom: 248, wide: 62 },
    soft: [[254, 268, 15, 14], [287, 266, 13, 13]], bounce: 0.7, frame: { focus: [238, 212], at: [0.47, 0.5], tall: 250 }, before: 'boss7_atk_a', face: [272, 212]
  }),
  boss8_atk_a: pose('boss8_atk_a', {
    fx: { depth: -0.6, burst: [330, 390] },
    wingR: { depth: -1.6, hang: stream(275, 235, 215, [12, 9], [0.012, 0, 0.8], [2, -4]) },
    tail: { depth: -1.4, hang: stream(212, 335, 130, [6, 7], [0.02, 0, 1], [-3, 2]) },
    body: BODY,
    wingL: { depth: 0.8, hang: stream(250, 275, 290, [14, 12], [0.01, 0, 0], [-4, -5]) },
    halo: { depth: 1, grip: [332, 195], rock: 0.7 }
  }, {
    breath: { full: 335, none: 395, lift: 2.8 }, up: [360, 480], neck: { pivot: [305, 305], top: 288, bottom: 318, wide: 78 },
    soft: [[245, 345, 24, 24], [298, 335, 24, 24]], bounce: 0.7, glow: [300, 165, 90, 60], frame: { focus: [262, 262], at: [0.48, 0.5], tall: 250 }
  }),
  boss9_atk_a: pose('boss9_atk_a', {
    fx: { depth: -0.6, burst: [400, 245] },
    cape: { depth: -1.5, hang: { ...stream(272, 212, 270, [14, 14], [0.018, 0, 0], [-5, -4]), wave: 2 } },
    body: BODY,
    head: { depth: 1, grip: [318, 246], rock: 0.6 }
  }, {
    breath: { full: 290, none: 350, lift: 2.6 }, up: [320, 440], neck: STILL,
    soft: [[332, 318, 32, 30], [262, 330, 22, 22]], bounce: 1, glow: [215, 215, 60, 80], frame: { focus: [282, 206], at: [0.48, 0.5], tall: 258 }
  }),
  boss9_hurt_a: pose('boss9_hurt_a', {
    fx: { depth: -0.6, burst: [255, 250] },
    cape: { depth: -1.5, hang: { ...stream(262, 212, 270, [12, 13], [0.018, 0, 0], [-4, -2]), wave: 2 } },
    body: BODY,
    head: { depth: 1, grip: [328, 212], rock: 1 }
  }, {
    breath: { full: 300, none: 365, lift: 2.8 }, up: [335, 460], neck: STILL,
    soft: [[366, 288, 36, 36], [290, 335, 24, 22]], bounce: 1.2, frame: { focus: [272, 182], at: [0.47, 0.5], tall: 286 }, before: 'boss9_atk_a', face: [372, 178]
  }),
  boss10_atk_a: pose('boss10_atk_a', {
    wingR: { depth: -1.6, hang: stream(318, 225, 180, [9, 10], [0.014, 0, 0.8], [3, -4]) },
    wingL: { depth: -1.7, hang: stream(218, 205, 240, [12, 12], [0.012, 0, 0], [-4, -5]) },
    ribbon: { depth: -1.4, hang: { ...stream(122, 278, 90, [9, 10], [0.03, 0, 0], [-4, 1]), wave: 2 } },
    sash: { depth: -1, hang: vert(262, 95, [9, 4], [0.03, 0, 0.8], 1.7, 1, 325) },
    hair: { depth: -0.8, hang: { ...stream(250, 212, 125, [8, 9], [0.022, 0, 0.6], [-5, -2]), wave: 1.9 } },
    fx: { depth: 1.2, burst: [444, 220] },
    body: BODY
  }, {
    breath: { full: 266, none: 305, lift: 2.4 }, up: [310, 430], neck: { pivot: [280, 230], top: 216, bottom: 236, wide: 64 },
    soft: [[258, 256, 14, 12], [287, 257, 13, 12]], bounce: 0.6, glow: [415, 180, 75, 80], frame: { focus: [280, 214], at: [0.48, 0.5], tall: 236 }
  }),
  boss10_hurt_a: pose('boss10_hurt_a', {
    wingR: { depth: -1.6, hang: stream(338, 255, 190, [9, 9], [0.014, 0, 0.8], [3, 3]) },
    wingL: { depth: -1.7, hang: stream(250, 262, 230, [10, 11], [0.012, 0, 0], [-4, -4]) },
    fx: { depth: -1.2, burst: [292, 170] },
    hair: { depth: -0.8, hang: { ...stream(278, 205, 115, [8, 9], [0.022, 0, 0.6], [-5, -2]), wave: 1.9 } },
    body: BODY
  }, {
    breath: { full: 268, none: 306, lift: 2.6 }, up: [310, 440], neck: { pivot: [306, 224], top: 209, bottom: 232, wide: 80 },
    soft: [[281, 257, 14, 13], [318, 256, 14, 13]], bounce: 0.6, frame: { focus: [262, 203], at: [0.47, 0.5], tall: 244 }, before: 'boss10_atk_a', face: [322, 190]
  }),
  boss8_hurt_a: pose('boss8_hurt_a', {
    wingR: { depth: -1.6, hang: stream(396, 250, 190, [9, 9], [0.014, 0, 0.8], [4, -3]) },
    fx: { depth: -1, burst: [325, 235] },
    tail: { depth: -1.4, hang: stream(268, 355, 140, [7, 8], [0.02, 0, 1], [-3, 2]) },
    body: BODY,
    wingL: { depth: 0.8, hang: stream(272, 262, 290, [14, 13], [0.01, 0, 0], [-4, -5]) }
  }, {
    breath: { full: 330, none: 392, lift: 2.8 }, up: [360, 480], neck: { pivot: [335, 286], top: 266, bottom: 302, wide: 80 },
    soft: [[330, 350, 26, 22], [345, 305, 32, 28]], bounce: 0.9, frame: { focus: [282, 212], at: [0.47, 0.5], tall: 270 }, before: 'boss8_atk_a', face: [352, 226]
  }),
  boss6_hurt_a: pose('boss6_hurt_a', {
    fx: { depth: -0.6, burst: [200, 190] },
    body: BODY,
    scarf: { depth: 0.6, hang: vert(236, 74, [7, 4], [0.03, 0, 0.6], 1.6, 1, 256) },
    beard: { depth: 1, hang: { ...stream(312, 168, 108, [6, 9], [0.03, 0, 0], [4, -2]), wave: 1.8 } }
  }, {
    breath: { full: 270, none: 335, lift: 3 }, up: [320, 450], neck: { pivot: [255, 166], top: 148, bottom: 182, wide: 78 },
    soft: [[312, 235, 34, 26], [260, 220, 26, 20]], bounce: 0.9, glow: [175, 65, 125, 95], frame: { focus: [272, 182], at: [0.47, 0.5], tall: 254 }, before: 'boss6_atk_a', face: [296, 140]
  }),
  boss6_atk_a: pose('boss6_atk_a', {
    fx: { depth: -0.6, burst: [395, 300] },
    body: BODY,
    scarf: { depth: 0.6, hang: { ...stream(156, 196, 145, [9, 11], [0.024, 0, 0], [-4, -3]), wave: 2 } },
    beard: { depth: 0.8, hang: vert(192, 66, [5, 3], [0.03, 0, 0.6], 1.6, 1, 258) }
  }, {
    breath: { full: 285, none: 350, lift: 2.8 }, up: [330, 460], neck: { pivot: [262, 180], top: 160, bottom: 196, wide: 82 },
    soft: [[205, 270, 44, 34], [180, 196, 28, 24]], bounce: 0.8, glow: [350, 258, 72, 74], frame: { focus: [258, 212], at: [0.48, 0.5], tall: 292 }
  })
};

// PATCH 228 (user): a man's chest (or a beast's) does not bounce. No soft masses there: what swings is
// his coat, scarf and cape; hair and beard only stir a little. Chest breathing stays (the whole torso).
const FIRM = /^(striker|vanguard|archer|boss(1|2|3|5|6|8|9))(_|$)/;
const CLOTH = /^(coat|cape|rag|tail|scarf|tabard|rope|hem)/, HAIR = /^(hair|mane|beard|lock)/;
for (const [key, rig] of Object.entries(LAYER_RIGS)) {
  if (!FIRM.test(key)) continue;
  rig.soft = [[-999, -999, 1, 1], [-999, -999, 1, 1]];
  const box = RIG_BOXES[key]?.box ?? {};
  for (const layer of rig.layers) {
    const name = Object.keys(box).find(n => box[n] === layer.box) ?? '', gain = CLOTH.test(name) ? 1.25 : HAIR.test(name) ? 0.6 : 1;
    if (layer.hang && gain !== 1) layer.hang = { ...layer.hang, move: [layer.hang.move[0] * gain, layer.hang.move[1] * gain] };
  }
}

export const hasLayerRig = (id: string) => id in LAYER_RIGS;
export const layerRigPath = (id: string) => `${import.meta.env.BASE_URL}assets/rigs/${id}.webp`;

const VERT = `precision highp float;
attribute vec2 p;varying vec2 src;varying vec2 art;
uniform vec2 atlas;uniform vec4 org;uniform vec2 view;uniform vec3 cam;uniform float t,wind,par;
uniform float body,held,rock;uniform vec2 up;uniform vec4 pin,hem,burst;uniform float gain,amp;uniform vec2 nudge;uniform float turn;uniform vec2 root;uniform vec4 hang;uniform vec4 move;uniform vec3 phase;uniform vec2 grip,fly;
uniform vec3 breath;uniform float air,late;uniform vec2 sway;uniform vec4 neck;uniform float tilt,wide;uniform vec4 soft[2];uniform vec2 loose;
float blob(vec2 q,vec4 e){vec2 d=(q-e.xy)/e.zw;float r=dot(d,d);return exp(-r*r*.9);}
vec2 torso(vec2 q){
  float u=1.-smoothstep(up.x,up.y,q.y);
  vec2 d=vec2(sway.x*u,sway.y*u-breath.z*air*(1.-smoothstep(breath.x,breath.y,q.y)));
  float a=blob(q,soft[0]),b=blob(q,soft[1]),w=min(1.,a+b);
  vec2 c=(soft[0].xy+soft[1].xy)*.5;
  float low=mix(.55,1.15,smoothstep(-1.,1.,(q.y-c.y)/soft[1].w));
  d+=vec2((q.x-c.x)*.035*air,1.*air-2.2*late)*w;
  d+=loose*w*low;
  float h=(1.-smoothstep(neck.z,neck.w,q.y))*(1.-smoothstep(wide*.6,wide,abs(q.x-neck.x)));
  d+=h*vec2(-(q.y-neck.y),q.x-neck.x)*tilt;
  if(pin.z>0.)d*=smoothstep(.6,1.4,length((q-pin.xy)/pin.zw));
  return d;
}
float clip01(float v){return clamp(v,0.,1.15);}
float flow(float s,float f){
  return (sin(2.09*t-2.4*s+f)*.62+sin(3.27*t-4.08*s+f*1.7)*.24+sin(1.08*t-1.44*s+f)*.45)*(1.+.35*sin(1.05*t+.5)+wind);
}
void main(){
  vec2 d=torso(p);
  if(hang.x>0.){
    float s=clip01((hang.w>0.?distance(p,root):p.y-root.y)/hang.x);
    float a=pow(s,hang.y),f=dot(p,phase.xy)+phase.z;
    d=mix(d,torso(root),held>=1.?1.:held*s);
    d+=a*(vec2(move.x*flow(s*hang.z,f),move.y*flow(s*hang.z,f+1.3))+move.zw);
  }
  if(grip.x>0.){float a=rock;vec2 r=p-grip;d=torso(grip)+vec2(-r.y,r.x)*a;}
  if(body>.5&&hem.y>0.){float s=smoothstep(hem.x,hem.y,p.y)*(1.-smoothstep(hem.z-7.,hem.z+7.,p.x)*(1.-smoothstep(hem.w-7.,hem.w+7.,p.x)));d.x+=3.2*gain*s*flow(s*1.4,p.x*.02+.5);}
  if(burst.x>0.){
    vec2 r=p-burst.xy;float c=cos(burst.w),s=sin(burst.w);
    d=vec2(c*r.x-s*r.y,s*r.x+c*r.y)*burst.z-r+vec2(sin(1.4*t+p.y*.045),cos(1.2*t+p.x*.04))*1.4+fly;
  }
  src=p-org.zw+org.xy;art=p;
  vec2 q=(p+d*amp+vec2(par,0.))*cam.z+cam.xy;
  if(turn>.5)q.x=view.x-q.x;
  q+=nudge;
  gl_Position=vec4(q/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
const FRAG = `precision highp float;varying vec2 src;varying vec2 art;uniform sampler2D tex;uniform vec2 atlas;uniform vec4 org;
uniform float sharp,lid,body,t,sweep;uniform vec4 eye[2];uniform vec4 glow;uniform float shine,fade,flat_,burn;
vec4 px(vec2 v){v-=.5;vec2 i=floor(v),f=clamp((v-i-.5)*sharp+.5,0.,1.);return texture2D(tex,(i+f+.5)/atlas);}
void main(){
  vec4 c=px(src);
  if(flat_>.5){if(c.a<.5)discard;gl_FragColor=vec4(.165,.138,.202,.78);return;}
  if(body>.5&&lid>0.)for(int i=0;i<2;i++){
    vec4 k=eye[i];vec2 r=floor(art-k.xy);
    if(r.x>=0.&&r.x<k.z&&r.y>=0.&&r.y<k.w){
      float line=floor(lid*k.w+.01)-1.-((r.x<1.||r.x>=k.z-1.)?1.:0.);
      vec4 under=texture2D(tex,(vec2(k.x+k.z*.5,k.y+k.w+1.5)-org.zw+org.xy)/atlas);
      if(r.y<line)c=under;else if(r.y==line)c=vec4(.25,.17,.25,1.);else if(lid>.95)c=under;
    }
  }
  if(shine>.5){
    vec2 g=(art-glow.xy)/glow.zw;float band=smoothstep(.8,1.,sin((art.x*.7+art.y)*.05-2.09*t));
    c.rgb+=c.a*exp(-dot(g,g))*(.1+.1*sin(2.09*t)+.42*band)*vec3(.75,.95,1.);
  }
  float w=(art.x*.9+art.y*.5-sweep)/18.;c.rgb+=c.a*exp(-w*w)*.38*vec3(.8,.95,1.);
  c.rgb=mix(c.rgb,vec3(1.,.93,.7)*c.a,burn);
  gl_FragColor=vec4(min(c.rgb,c.aaa),c.a)*fade;
}`;

const ease = (a: number, b: number, v: number) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
/** in a little faster than out, a short rest at the bottom */
const breathAt = (t: number) => { const p = (((t / 3) % 1) + 1) % 1; return ease(0, 0.42, p) * (1 - ease(0.5, 0.97, p)); };
/** she shifts her weight from one leg to the other: quick eased steps with a small dip, then stillness */
const weightAt = (t: number): V2 => {
  const n = Math.floor(t / 4), u = t - n * 4, k = ease(0, 0.6, u), side = n % 2 ? 1 : -1;
  return [side * (k * 2 - 1) * 1.7, 1.8 * ease(0, 0.28, u) * (1 - ease(0.3, 0.95, u))];
};
function blinkAt(t: number): number {
  const n = Math.floor(t / 3.7), u = t - n * 3.7 - 2.1;
  const one = (v: number) => (v < 0 || v > 0.32 ? 0 : v < 0.09 ? v / 0.09 : v < 0.14 ? 1 : 1 - (v - 0.14) / 0.18);
  return Math.max(one(u), n % 3 === 1 ? one(u - 0.36) : 0);
}

export interface RigFrame {
  /** pieces marked `gone` flew off earlier */
  lost?: boolean;
  cam?: V3; wind?: number; depth?: number; sweep?: number; burst?: V3;
  /** 0 = exactly the still picture, 1 = full motion */
  amp?: number;
  /** hard drop shadow, canvas px */
  shadow?: V2;
  /** cracks shown so far (0-3); seconds since the armour burst; 1 = white hot */
  crack?: number; since?: number; burn?: number;
}
interface Loaded { rig: LayerRig; tex: WebGLTexture | null; vbo: WebGLBuffer | null; ibo: WebGLBuffer | null; parts: { l: Layer; from: number; n: number }[] }

export class LayerRigView {
  readonly canvas = document.createElement('canvas');
  lost = false;
  private gl: WebGLRenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private all = new Map<string, Loaded>();
  private now!: Loaded;
  /** shoves the whole body (a hit, the stop after a dash); art px, by time */
  jolt: (t: number) => V2 = () => [0, 0];
  private t = 0; private x: V2 = [0, 0]; private v: V2 = [0, 0];

  get rig(): LayerRig { return this.now.rig; }

  constructor() {
    const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    const prog = gl.createProgram()!;
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('layerRig ' + gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('layerRig link');
    gl.useProgram(prog);
    for (const n of ['atlas', 'org', 'view', 'cam', 't', 'wind', 'par', 'body', 'held', 'root', 'hang', 'move', 'phase', 'grip', 'breath', 'air', 'late', 'sway', 'neck', 'tilt', 'soft', 'loose', 'sharp', 'lid', 'sweep', 'eye', 'glow', 'shine', 'fade', 'rock', 'up', 'pin', 'hem', 'burst', 'gain', 'amp', 'nudge', 'flat_', 'wide', 'turn', 'fly', 'burn']) this.u[n] = gl.getUniformLocation(prog, n);
    gl.enableVertexAttribArray(0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  /** uploads one picture; the first one is picked at once */
  add(key: string, img: HTMLImageElement): void {
    if (this.all.has(key)) return;
    this.all.set(key, this.load(LAYER_RIGS[key], img));
    if (!this.now) { this.pick(key); this.reset(1); }
    else this.pick([...this.all].find(([, v]) => v === this.now)![0]); // the upload changed the bound buffers
  }

  private load(rig: LayerRig, img: HTMLImageElement): Loaded {
    const { gl } = this, pts: number[] = [], idx: number[] = [], C = 4, parts: Loaded['parts'] = [];
    // one mesh of 4px cells per layer
    for (const l of rig.layers) {
      const [, , x, y, w, h] = l.box, nx = Math.ceil(w / C), ny = Math.ceil(h / C), base = pts.length / 2, from = idx.length;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pts.push(x + Math.min(w, i * C), y + Math.min(h, j * C));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i, b = a + nx + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      parts.push({ l, from, n: idx.length - from });
    }
    const vbo = gl.createBuffer(), ibo = gl.createBuffer(), tex = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return { rig, tex, vbo, ibo, parts };
  }

  keys(): string[] { return [...this.all.keys()]; }

  /** switches to another loaded picture */
  pick(key: string): boolean {
    const { gl, u } = this, it = this.all.get(key);
    if (!it) return false;
    this.now = it;
    const { rig } = it;
    gl.bindTexture(gl.TEXTURE_2D, it.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, it.vbo);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.ibo);
    gl.uniform2fv(u.atlas, rig.atlas);
    gl.uniform3f(u.breath, rig.breath.full, rig.breath.none, rig.breath.lift);
    gl.uniform2fv(u.up, rig.up);
    gl.uniform4f(u.neck, ...rig.neck.pivot, rig.neck.top, rig.neck.bottom);
    gl.uniform1f(u.wide, rig.neck.wide ?? 9999);
    gl.uniform4fv(u.soft, rig.soft.flat());
    gl.uniform4fv(u.pin, rig.pin ?? [0, 0, 0, 0]);
    gl.uniform4f(u.hem, ...(rig.hem?.y ?? [0, 0] as V2), ...(rig.hem?.x ?? [0, 0] as V2));
    gl.uniform4fv(u.eye, (rig.eyes ?? [[0, 0, 0, 0], [0, 0, 0, 0]]).flat());
    gl.uniform4fv(u.glow, rig.glow ?? [-999, -999, 1, 1]);
    gl.uniform1f(u.gain, rig.gain ?? 1);
    return true;
  }

  /** `push` throws the soft parts (the hero has just stopped after a dash) */
  reset(t: number, push: V2 = [0, 0]): void {
    this.t = t; this.x = this.anchor(t); this.v = push;
  }
  private anchor(t: number): V2 {
    const w = weightAt(t), j = this.jolt(t);
    return [Math.sin(1.05 * t) * 1.4 + w[0] + j[0], w[1] + j[1] - this.rig.breath.lift * breathAt(t)];
  }

  draw(t: number, f: RigFrame = {}): void {
    const { gl, u, rig, canvas } = this;
    if (this.lost) return;
    if (t < this.t || t - this.t > 0.5) this.reset(t);
    // damped spring, small fixed steps: overshoots once or twice, then rests
    while (this.t < t - 1e-4) {
      const dt = Math.min(1 / 120, t - this.t);
      this.t += dt;
      const a = this.anchor(this.t);
      for (const i of [0, 1] as const) {
        this.v[i] += (-40 * (this.x[i] - a[i]) - 3 * this.v[i]) * dt;
        this.x[i] += this.v[i] * dt;
      }
    }
    const a = this.anchor(t), w = weightAt(t), j = this.jolt(t), lim = (v: number, m: number) => m * Math.tanh(v / m);
    const cam = f.cam ?? [0, 0, canvas.width / rig.size[0]];
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.view, canvas.width, canvas.height);
    gl.uniform3fv(u.cam, cam);
    gl.uniform1f(u.sharp, Math.max(1, cam[2]));
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.wind, f.wind ?? 0);
    gl.uniform1f(u.air, breathAt(t));
    gl.uniform1f(u.late, breathAt(t - 0.25));
    const g = rig.gain ?? 1, b = (rig.bounce ?? 1) * g;
    gl.uniform2f(u.sway, (Math.sin(1.05 * t) * 1.4 + w[0]) * g + j[0], w[1] * g + j[1]);
    gl.uniform1f(u.tilt, -0.021 * Math.sin(1.05 * t - 0.7) - 0.006 * Math.sin(2.1 * t - 0.4) - w[0] * 0.004 - j[0] * 0.005);
    gl.uniform2f(u.loose, b * lim((this.x[0] - a[0]) * 1.3, 2.6), b * lim((this.x[1] - a[1]) * 2.1, 4.2));
    gl.uniform1f(u.lid, rig.eyes ? blinkAt(t) : 0);
    gl.uniform1f(u.sweep, f.sweep ?? -999);
    gl.uniform1f(u.amp, f.amp ?? 1);
    gl.uniform1f(u.turn, this.rig.mirror ? 1 : 0);
    gl.uniform1f(u.burn, f.burn ?? 0);
    const since = f.since ?? 9, flown = 0.74 * (1 - Math.exp(-9 * since)) + 0.13 * since; // bursts out, hangs in the air, then falls
    for (const flat of f.shadow ? [1, 0] : [0]) {
    gl.uniform1f(u.flat_, flat);
    gl.uniform2fv(u.nudge, flat ? f.shadow! : [0, 0]);
    if (flat) gl.disable(gl.BLEND); else gl.enable(gl.BLEND);
    for (const { l, from, n } of this.now.parts) {
      if (l.crack && l.crack > (f.crack ?? 0) || l.gone && f.lost) continue;
      const h = l.hang, sh = l.shard;
      gl.uniform4f(u.org, l.box[0], l.box[1], l.box[2], l.box[3]);
      gl.uniform1f(u.par, l.depth * (f.depth ?? 0));
      gl.uniform1f(u.body, l.body ? 1 : 0);
      gl.uniform1f(u.shine, l.grip && rig.glow ? 1 : 0);
      const nod = (a: number) => ease(a, a + 0.13, since) * (1 - ease(a + 0.17, a + 0.36, since));
      gl.uniform1f(u.rock, l.beckon ? l.beckon * (nod(0.62) + nod(1.02)) : 0.0087 * (l.rock ?? 1) * Math.sin(1.05 * t - 0.3));
      const [size, turn, alpha] = sh ? [1 + sh[3] * flown, sh[2] * (flown + 0.5 * since), 1] : f.burst ?? [1, 0, 1];
      gl.uniform2f(u.fly, sh ? sh[0] * flown : 0, sh ? sh[1] * flown + 24 * since * since : 0);
      gl.uniform4f(u.burst, ...(l.burst ?? [0, 0] as V2), size, turn);
      gl.uniform1f(u.fade, l.burst ? alpha : 1);
      gl.uniform2fv(u.grip, l.grip ?? [0, 0]);
      gl.uniform4f(u.hang, h?.len ?? 0, h?.curve ?? 1, h?.wave ?? 0, h?.radial ? 1 : 0);
      if (h) {
        gl.uniform1f(u.held, h.hold);
        gl.uniform2fv(u.root, h.root);
        gl.uniform4f(u.move, ...h.move, ...(h.push ?? [0, 0] as V2));
        gl.uniform3fv(u.phase, h.phase);
      }
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2);
    }
    }
  }
  free(): void { this.lost = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function build(ids: string[]): Promise<LayerRigView | null> {
  if (calm()) return null;
  const got = (await Promise.all(ids.filter(id => LAYER_RIGS[id]).map(async id => (await preloadSprite(layerRigPath(id)) ? id : '')))).filter(Boolean);
  if (!got.length) return null;
  try {
    const v = new LayerRigView();
    for (const id of got) v.add(id, sharedImage(layerRigPath(id)));
    return v;
  } catch (e) { console.warn(e); return null; }
}

// ---- menus: ONE live portrait at a time, one WebGL context for all of them (PATCH 222) ----
let portraits: LayerRigView | null = null, noPortraits = false;
let live: { img: HTMLImageElement; id: string; raf: number; timer: number } | null = null;
let sharpness = 3; // canvas px per CSS px at most; drops by itself on a slow phone

/** Back to the still picture (before it glides away, or when the screen closes). */
export function restPortrait(): void {
  if (!live) return;
  cancelAnimationFrame(live.raf);
  clearTimeout(live.timer);
  live.img.style.visibility = '';
  live = null;
  portraits?.canvas.remove();
}

/**
 * Brings the picture in front to life once it has stopped moving (`wait` ms). The motion fades in from the
 * exact still picture, so the swap is invisible. Everything else on the screen stays a plain <img>.
 */
export function livePortrait(img: HTMLImageElement | null, id: string, opt: { wait: number; shadow?: boolean }): void {
  if (live && live.img === img && live.id === id && img.isConnected) return;
  restPortrait();
  if (!img || noPortraits || !(id in LAYER_RIGS) || calm()) return;
  const me = live = { img, id, raf: 0, timer: 0 };
  void preloadSprite(layerRigPath(id));
  me.timer = window.setTimeout(async () => {
    const ok = await preloadSprite(layerRigPath(id));
    if (live !== me || !ok) return;
    try {
      if (!portraits || portraits.lost) portraits = new LayerRigView();
      portraits.add(id, sharedImage(layerRigPath(id)));
    } catch (e) { console.warn(e); noPortraits = true; restPortrait(); return; }
    const v = portraits, c = v.canvas, size = LAYER_RIGS[id].size;
    v.pick(id);
    v.reset(1);
    let px = 1;
    const fit = () => {
      const r = img.getBoundingClientRect(), k = Math.min(r.width / size[0], r.height / size[1]) || 1;
      px = Math.min(sharpness, window.devicePixelRatio || 1);
      const z = Math.max(1, k * px);
      [c.width, c.height] = [Math.round(size[0] * z), Math.round(size[1] * z)];
      px = z / k;
    };
    fit();
    c.className = img.className + ' rig-live';
    let t = 1, last = 0, n = 0, sum = 0, shown = false;
    const tick = (now: number) => {
      if (live !== me) return;
      if (v.lost || !img.isConnected) { restPortrait(); return; }
      me.raf = requestAnimationFrame(tick);
      if (!img.offsetParent) { last = 0; return; }
      const dt = last ? now - last : 0;
      last = now;
      if (dt > 0 && dt < 200) { sum += dt; n++; }
      if (n >= 30) { // too slow for this phone: fewer canvas pixels, same picture
        if (sum / n > 24 && sharpness > 1) { sharpness = Math.max(1, Math.min(sharpness, window.devicePixelRatio || 1) - 0.75); fit(); }
        n = sum = 0;
      }
      const debug = (window as unknown as { __rigT?: number }).__rigT;
      t = import.meta.env.DEV && debug !== undefined ? debug : t + Math.min(0.1, dt / 1000);
      v.draw(t, { amp: ease(1, 1.7, t), shadow: opt.shadow ? [-4 * px, 4 * px] : undefined });
      if (!shown) { shown = true; img.after(c); img.style.visibility = 'hidden'; }
    };
    me.raf = requestAnimationFrame(tick);
  }, opt.wait);
}

// ---- cut-ins: one prepared view with every pose of the heroes in this fight, built behind the loading screen ----
const POSES = ['atk_a', 'atk_b', 'atk_c', 'hurt_0', 'hurt_a', 'hurt_b', 'hurt_c'];
export const cutInRigKeys = (heroes: string[]) => heroes.flatMap(h => POSES.map(p => `${h}_${p}`)).filter(k => k in LAYER_RIGS);
let ready: LayerRigView | null = null;
// one art pixel is about one CSS px in the band: 2x is already sharp, 3x only costs frames
let bandDpr = 2; // drops by itself when a phone cannot keep up, and stays there
const cutInDpr = () => Math.min(bandDpr, window.devicePixelRatio || 1);
export async function warmCutInRig(heroes: string[]): Promise<void> {
  const keys = cutInRigKeys(heroes);
  if (ready && !ready.lost && keys.every(k => ready!.keys().includes(k))) return;
  ready?.free();
  ready = null;
  const view = keys.length ? await build(keys) : null;
  if (!view) return;
  ready = view;
  // drawn once at the real size, so the first cut-in does not stall while the canvas and textures are set up
  view.canvas.width = Math.round(Math.min(window.innerWidth, 430) * cutInDpr());
  view.canvas.height = Math.round(220 * cutInDpr());
  for (const k of view.keys()) { view.pick(k); view.draw(1); }
  // and shown once, unseen, while the loading screen is still up: the browser builds its layer now, not mid-fight
  view.canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:220px;opacity:0.01;pointer-events:none';
  document.body.appendChild(view.canvas);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (view.canvas.parentElement === document.body) view.canvas.remove();
  view.canvas.style.cssText = '';
}

/**
 * Attack: the hero rushes in, stops, the blow bursts open and hair, cloth and body follow through.
 * Hurt: the blow throws the hero back from the enemy's side, shards fly, everything swings after it and settles.
 */
export interface CutInRig { canvas: HTMLCanvasElement; draw(k: number, sec: number): void; /** seconds until the armour bursts (0 = at once) */ breakAt: number; proud: boolean }
/** When the cracks run, then the burst (seconds). */
export const BREAK = { cracks: [0.2, 0.33, 0.44], at: 0.56 };
export function openCutInRig(hero: string, stage: number, hurt: boolean, cssW: number, cssH: number): CutInRig | null {
  // the pose of this armour stage, or the nearest one that exists (bosses: 1-3 attack, 1-3 hurt poses)
  const want = hurt ? ['hurt_c', 'hurt_b', 'hurt_a'].slice(3 - Math.max(1, Math.min(3, stage))) : ['atk_c', 'atk_b', 'atk_a'].slice(2 - Math.min(2, stage));
  const key = want.map(p => `${hero}_${p}`).find(k => k in LAYER_RIGS);
  if (!key || !ready || ready.lost || !ready.pick(key)) return null;
  const v = ready, c = v.canvas, { focus, at, tall } = v.rig.frame!, proud = !!v.rig.proud, look = v.rig.beforeFocus;
  const own = key.endsWith(want[0]); // a later stage without its own picture must not put the lost armour back on
  const before = own && v.rig.before && v.keys().includes(v.rig.before) ? v.rig.before : '', breakAt = before ? BREAK.at : 0;
  const T0 = 0.95;
  let dpr = 1, art = 1, last = 0, slow = 0, burst = !before;
  const fit = () => {
    dpr = cutInDpr(); art = (cssH / tall) * dpr;
    const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h]; // a new drawing buffer only when the size really changes
  };
  fit();
  const from = hurt ? 0.02 : 0.3; // when the body meets the stop
  v.jolt = t => {
    const s = t - T0 - from - breakAt;
    if (s < 0) return [0, 0];
    if (proud) return [0, 5 * Math.exp(-4 * s) * Math.sin(9 * s)];
    return hurt
      ? [-11 * Math.exp(-3.2 * s) * Math.sin(Math.min(8.5 * s, 40)), 5 * Math.exp(-3.6 * s) * Math.sin(10 * s)]
      : [8 * Math.exp(-3.6 * s) * Math.sin(8.5 * s), 3 * Math.exp(-4 * s) * Math.sin(9 * s)];
  };
  /** the armour takes the blow, cracks run over it, he shakes harder and harder */
  const crackle = (sec: number) => {
    v.pick(before);
    const b = v.rig.frame!, mid = look ?? b.focus, step = BREAK.cracks.filter(q => sec >= q).length, z = (cssH / b.tall) * dpr * (1.02 + 0.07 * (sec / breakAt));
    const since = step ? sec - BREAK.cracks[step - 1] : 9, shake = dpr * (step ? 1 + 5 * Math.exp(-since * 16) : 0), e = 1 - (1 - Math.min(1, sec / 0.2)) ** 3;
    v.draw(T0 + sec, {
      cam: [c.width * (b.at[0] + 0.12 * (1 - e)) - mid[0] * z + shake * Math.sin(sec * 90), c.height * b.at[1] - mid[1] * z + shake * Math.cos(sec * 77), z],
      wind: 0.6, depth: -1, crack: step, lost: true, burst: [0.5 + 0.5 * e, 0, e], burn: 0.35 * Math.exp(-since * 14) * (step ? 1 : 0)
    });
  };
  v.reset(T0, hurt ? [-30, 30] : [18, 26]);
  return {
    canvas: c, breakAt, proud,
    draw(k, sec) {
      const ms = (sec - last) * 1000;
      last = sec;
      slow = ms > 24 && ms < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow >= 6 && dpr > 1) { bandDpr = Math.max(1, dpr - 0.5); slow = 0; fit(); }
      if (sec < breakAt) { crackle(sec); return; }
      if (!burst) { burst = true; v.pick(key); v.reset(T0 + sec, proud ? [0, 0] : [-30, 30]); }
      const now = sec;
      sec -= breakAt;
      const e = 1 - (1 - Math.min(1, sec / (hurt ? 0.7 : 0.5))) ** 3;
      const open = 1 - (1 - Math.max(0, Math.min(1, (sec - (hurt ? 0 : 0.14)) / (hurt ? 0.55 : 0.5)))) ** 3;
      const burn = before ? (proud ? 1 - ease(0.12, 0.5, sec) : 0.9 * Math.exp(-sec * 13)) : 0;
      if (proud) { // no pain any more: the light fades, he stands there and grins
        const z = art * (1 + 0.08 * ease(0, 1.6, sec) + 0.16 * (1 - e));
        v.draw(T0 + now, { cam: [c.width * at[0] - focus[0] * z, c.height * at[1] - focus[1] * z, z], wind: 0.4, since: sec, burn });
        return;
      }
      const z = art * (hurt ? 1.1 - 0.08 * ease(0, 1, k) + 0.1 * (1 - e) : 1 + 0.05 * ease(0, 1, k) + 0.12 * (1 - e));
      const shake = hurt ? 5 * dpr * Math.exp(-sec * 7) : 0;
      const x = c.width * (at[0] + (hurt ? -0.02 : 0.02) * (k - 0.5) + (hurt ? (before ? 0.12 : 0.3) : -0.5) * (1 - e)) + shake * Math.sin(sec * 70);
      v.draw(T0 + now, {
        since: sec, burn, lost: !own,
        cam: [x - focus[0] * z, c.height * at[1] - focus[1] * z + shake * Math.cos(sec * 61), z],
        wind: (hurt ? 2 : 1.6) * Math.exp(-sec * 1.9), depth: (1 - e) * (hurt ? -4 : 5) - 1.2 + 1.8 * k,
        burst: hurt ? [0.35 + 0.65 * open + 0.09 * sec, 0, Math.min(1, sec / 0.08)] : [0.5 + 0.5 * open + 0.03 * sec, -0.7 * (1 - open) + 0.035 * sec, Math.min(1, open * 2)],
        sweep: hurt || sec < 0.45 ? -999 : 60 + 420 * Math.min(1, (sec - 0.45) / 0.7)
      });
    }
  };
}

/** test hook (scratch capture scripts) */
export const __view = () => (import.meta.env.DEV ? ready : undefined);
