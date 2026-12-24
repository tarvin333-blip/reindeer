/**
 * PATCH 254 (the user's idea): the gate in front of every guardian's pass is locked, and each zone opens it in its own way.
 * Pure rules only (tests/bossDoors.test.ts); the map part lives in src/explore/bossDoor.ts.
 */
import { makeEncounterStage, ZONE_MONSTERS } from './exploreData';
import type { StageDef } from './itemsAndStages';

export interface DoorDef {
  name: string;
  /** what is counted, in capitals for the plate over the gate */
  tag: string;
  count: number;
  /** what the gate tells the hero, said the first time and every time after */
  how: string;
  /** said when it opens */
  open: string;
}
export const DOORS: Record<number, DoorDef> = {
  1: { name: 'Chocolate Gate', tag: 'LEVERS', count: 4, how: 'A huge chocolate button blocks the way. Its four holes belong to <b>four candy cane levers</b> somewhere in the meadow. Pull them all and it rolls aside.', open: 'Far in the north the chocolate button rolls aside!' },
  2: { name: 'Storm Gate', tag: 'TORCHES', count: 3, how: 'Frost holds the lock. Light a torch, then <b>beat a monster before the storm blows it out</b>. A torch that is won burns for good, and three of them melt the frost.', open: 'Three torches burn. The frost on the lock melts!' },
  3: { name: 'Gem Gate', tag: 'GEMS', count: 4, how: 'Four sockets, four <b>gems buried in the cave</b>. Rings of light run out from your feet when one is near: <b>the faster they come, the closer you are</b>.', open: 'Four gems light up, and the ice doors swing open!' },
  4: { name: 'Toll Bridge', tag: 'TOLL', count: 1, how: 'An old yeti keeps the bridge. He takes coins, or a <b>hot bowl of soup</b> from his sister\'s pot.', open: 'Clank, clank, clank: up goes the portcullis!' },
  5: { name: 'Prison Gate', tag: 'NEEDS A KEY', count: 1, how: 'Only the <b>Jailer</b> has a key. He walks the avenue of the citadel with a red-hot trident, and he will not hand it over.', open: 'The Jailer drops his key. The prison gate is yours!' },
  6: { name: 'Foundry Gate', tag: 'NEEDS A KEY', count: 1, how: 'The key was never made. Take a <b>bar of iron</b> from the ore cart and bring it to the anvil here <b>while it still glows</b>. It cools on the way, but a step into the lava heats it again. It heats you too.', open: 'The new key fits. The foundry gate opens!' },
  7: { name: 'Gingerbread Face', tag: 'ANSWERS', count: 3, how: '"The Peppermint Witch baked me to ask questions. <b>Three right answers</b> and you may pass. A wrong one, and I bite!"', open: '"Mmh. Clever AND crunchy. In you go!"' },
  8: { name: 'Star Gate', tag: 'FIND ITS RING', count: 1, how: 'This slab has no lock. Four <b>silver star rings</b> stand in the Deep, each under its own star sign, and only one of them leads <b>behind</b> the gate: the one with the sign on this door. The others throw you across the map.', open: 'You step out behind the gate, and it sinks into the floor!' },
  9: { name: 'Midnight Gate', tag: 'WRONG TIME', count: 1, how: 'The clock over the gate has lost its hands. <b>Set the right time</b> and it opens. Two old street clocks in the yard remember when it stopped, but neither of them runs true.', open: 'The clock strikes. The brass doors swing open!' },
  10: { name: 'Lantern Shrine', tag: 'LANTERNS', count: 4, how: 'Four <b>stone lanterns</b> must burn. They only catch light <b>while the northern lights shine</b>, so be there when the sky turns green.', open: 'Four lanterns glow, and the shrine opens its doors!' }
};
/** Ids in expedition.used: 540+ one per part, 559 = the gate was visited (parts are marked on the map), 560 = open. */
export const DOOR_PART = 540, DOOR_SEEN = 559, DOOR_OPEN = 560;
export const doorPay = (zone: number): { coins: number; stones: number } => ({ coins: 15 * zone, stones: 1 });

// ── Zone 2: seconds of board time for one torch; the storm is kinder after every miss
export const torchTime = (misses: number): number => 70 + Math.min(4, misses) * 20;
/** One of the zone's own monsters with a clock running (`hurry`, shown in a strip over the stage). */
export function torchStage(i: number, misses: number): StageDef {
  const stage = makeEncounterStage(2, false, ZONE_MONSTERS[2][i % ZONE_MONSTERS[2].length]), s = torchTime(misses);
  stage.hurry = { left: s, total: s, label: 'TORCH', out: 'BLOWN OUT' };
  return stage;
}
// ── Zone 5: the Jailer is an elite with a look of his own, not a guardian: no stars, no Boss Cores, no zone clear
export function jailerStage(zone: number): StageDef {
  const s = makeEncounterStage(zone, true, ZONE_MONSTERS[zone][0]);
  return {
    ...s, boss: 'The Jailer', type: 'realm56', captain: true, hp: Math.round(s.hp * 1.25),
    hazards: { regular: 'armor', moves: [{ op: 'squeeze', where: 'edges', turns: 1 }, { op: 'drop', kind: 'armor', aim: 'tall', n: 2 }] },
    intents: [
      { type: 'attack', label: 'Trident Thrust', value: s.atk },
      { type: 'hazard', label: 'Lock the Cells', value: 1 },
      { type: 'attack', label: 'Trident Thrust', value: s.atk },
      { type: 'heavy', label: 'Red-Hot Trident Thrust', value: Math.round(s.atk * 1.45) }
    ]
  };
}
// ── Zone 4
export const toll = (mode: 'normal' | 'hard' | 'hell'): number => mode === 'hell' ? 600 : mode === 'hard' ? 400 : 250;
/** Seconds the soup stays hot for a walk of `tiles`; more after every cold bowl. */
export const soupTime = (tiles: number, misses: number): number => Math.round(tiles / 4.9 * (1.7 + Math.min(4, misses) * 0.4) + 6);
// ── Zone 6: a bar loses its glow in this many seconds; `tiles` = the walk from the nearest lava to the anvil
export const coolTime = (tiles: number): number => Math.max(14, Math.min(34, tiles / 4.9 * 1.9 + 5));
export const FORGE_HEAT = 0.35, REHEAT = 1.3;

// ── Zone 7: the first answer is the right one; the window shuffles them
export interface Riddle { q: string; a: [string, string, string] }
export const RIDDLES: Riddle[] = [
  { q: 'What makes a whole group of blocks shatter?', a: ['A Crash Orb of the same colour', 'Three blocks in a row', 'Shouting at them'] },
  { q: 'Four blocks of one colour lie in a square. What do they become?', a: ['A Power Block', 'A snowman', 'Four smaller blocks'] },
  { q: 'You break three or more colours before you strike. What helps you then?', a: ['The PRISM bonus', 'The enemy', 'A free nap'] },
  { q: 'Your blocks rest above the dashed line. What happens?', a: ['The fight is lost', 'You get a present', 'The line moves up'] },
  { q: 'What does the SWAP button do?', a: ['The two blocks of a pair change places', 'It swaps you with the enemy', 'It sells a block'] },
  { q: 'Falling in the Wilds costs you...', a: ['Some XP', 'All your coins', 'Your best weapon'] },
  { q: 'A warp stone heals you. What else does it do?', a: ['It remembers your place on the map', 'It wakes the guardian', 'It sells bombs'] },
  { q: 'Where do Enhance Stones make your gear stronger?', a: ['At the Forge', 'In the stew', 'Under the pillow'] },
  { q: 'What does amber syrup do to a pair of boots?', a: ['It slows them down', 'It makes them fly', 'It cleans them'] },
  { q: 'An enemy bomb lies on your board. How do you get rid of it?', a: ['Break blocks right beside it', 'Ask it nicely', 'Drop a pair on it and wait'] },
  { q: 'Three pieces of one gear set are worn. What can wake up now?', a: ['The skill of the set', 'The shopkeeper', 'A second hero'] },
  { q: 'One drop breaks a group, the blocks fall and another group breaks. What is that called?', a: ['A CHAIN', 'Bad luck', 'A traffic jam'] },
  { q: 'Who is waiting behind me?', a: ['The Peppermint Witch', 'The Gingerbread General', 'My grandmother'] },
  { q: 'Rudolph runs in front. How many reindeer pull the sleigh?', a: ['Nine', 'Six', 'Twelve'] },
  { q: 'I fall all night and nobody hears me. What am I?', a: ['Snow', 'A drummer', 'A star'] },
  { q: 'I have a carrot nose and I am afraid of spring. Who am I?', a: ['A snowman', 'A rabbit', 'A carrot cake'] },
  { q: 'It hangs by the fire, empty at night and full in the morning. What is it?', a: ['A stocking', 'A lantern', 'A fish'] },
  { q: 'The more it dries, the wetter it gets. What is it?', a: ['A towel', 'A candle', 'A river'] },
  { q: 'It grows when it eats and dies when it drinks. What is it?', a: ['Fire', 'A reindeer', 'A bell'] },
  { q: 'I have a neck but no head, and I wear a cap. What am I?', a: ['A bottle', 'A giraffe', 'A mitten'] },
  { q: 'You take it before others see it, and then it is on paper for ever. What is it?', a: ['A photo', 'A cookie', 'A nap'] },
  { q: 'Which key opens no door but has feathers?', a: ['A turkey', 'A piano key', 'A golden key'] },
  { q: 'The more you take away from it, the bigger it gets. What is it?', a: ['A hole', 'A snowball', 'A debt'] },
  { q: 'I am made of gingerbread. What must you never do with me on a long walk?', a: ['Leave me out in the rain', 'Say good morning', 'Tell me a joke'] }
];
const mix = (n: number): number => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
/** Question number `n` of this trip: none comes twice before all were asked. `order` = where answers 0-2 of the riddle stand. */
export function riddle(seed: number, n: number): { q: string; a: string[]; right: number } {
  const list = RIDDLES.map((_, i) => i).sort((a, b) => mix(seed + a * 7919) - mix(seed + b * 7919));
  const r = RIDDLES[list[n % list.length]], order = [0, 1, 2].sort((a, b) => mix(seed + n * 31 + a * 101) - mix(seed + n * 31 + b * 101));
  return { q: r.q, a: order.map(i => r.a[i]), right: order.indexOf(0) };
}
export const BITE = 0.06;

// ── Zone 8: star signs on a 7 x 7 field, stars and the lines between them
export interface Sign { name: string; stars: [number, number][]; lines: [number, number][] }
export const SIGNS: Sign[] = [
  { name: 'THE CROWN', stars: [[0, 1], [2, 4], [3, 0], [4, 4], [6, 1], [5, 6], [1, 6]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]] },
  { name: 'THE BELL', stars: [[3, 0], [1, 2], [0, 5], [6, 5], [5, 2], [3, 6]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { name: 'THE ARROW', stars: [[3, 6], [3, 3], [3, 0], [0, 3], [6, 3]], lines: [[0, 1], [1, 2], [2, 3], [2, 4]] },
  { name: 'THE SLED', stars: [[0, 2], [0, 5], [5, 5], [6, 3], [4, 2]], lines: [[0, 1], [1, 2], [2, 3], [0, 4], [4, 2]] }
];
/** Which sign each of the four rings carries, and the one on the gate. */
export function signsFor(seed: number): { rings: number[]; gate: number } {
  const rings = [0, 1, 2, 3].sort((a, b) => mix(seed + a * 577) - mix(seed + b * 577));
  return { rings, gate: mix(seed + 99) % 4 };
}

// ── Zone 9: times are minutes on a twelve hour face, always a quarter
export const FACE = 720;
export interface Witness { shows: number; says: string }
export function clockTask(seed: number): { time: number; witnesses: [Witness, Witness] } {
  const time = mix(seed + 5) % 48 * 15, fast = [60, 120, 180][mix(seed + 6) % 3], slow = [30, 45, 90][mix(seed + 7) % 3];
  const turn = (v: number): number => ((v % FACE) + FACE) % FACE;
  return {
    time, witnesses: [
      { shows: turn(time + fast), says: `I am always ${fast / 60} hour${fast > 60 ? 's' : ''} FAST.` },
      { shows: turn(time - slow), says: `I am always ${slow} minutes SLOW.` }
    ]
  };
}
export const clockText = (v: number): string => `${Math.floor(v / 60) || 12}:${String(v % 60).padStart(2, '0')}`;
/** What the bell says about a wrong time: the shorter way round the face. */
export const tooEarly = (set: number, time: number): boolean => ((time - set + FACE) % FACE) <= FACE / 2;
export const BELL = 0.05;
