import { ITEMS } from '../src/data/itemsAndStages';
import { armOf } from '../src/graphics/gearLook';
import { HEADS } from '../src/graphics/headAtlas';
import { HOLD } from '../src/graphics/holdAtlas';
import { equipmentTile } from '../src/graphics/winterArt';

const fail = (m: string): never => { throw new Error(m); };
// every frame of every hero has a hand, and it lies inside the frame
for (const cls of Object.keys(HEADS)) for (const kind of ['chibi', 'map', 'act'] as const) {
  if (HOLD[cls][kind].length !== HEADS[cls][kind].length) fail(`${cls} ${kind}: ${HOLD[cls][kind].length} hands for ${HEADS[cls][kind].length} frames`);
  const size = kind === 'act' ? 64 : 32;
  for (const [x, y] of HOLD[cls][kind]) if (x < 0 || y < 0 || x >= size || y >= size) fail(`${cls} ${kind}: hand outside`);
}
// every weapon can be held and has a picture of its own
let n = 0;
for (const [id, it] of Object.entries(ITEMS)) if (it.slot === 'weapon') {
  n++;
  if (!armOf(id)) fail(`${id}: nobody knows how to hold it`);
  if (!(equipmentTile(id)[2] >= 0)) fail(`${id}: no picture`);
}
console.log(`holds ok: ${n} weapons`);
