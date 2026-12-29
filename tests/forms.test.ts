/** The high-class looks of the Ice Mage: frames, hands and films fit together (tools/frost2/pose.py). */
import { readFileSync } from 'node:fs';
import { FORM_COLS, FORM_FILMS, FORM_HOLD, FORM_ROWS } from '../src/graphics/formAtlas';

const ok = (yes: boolean, what: string): void => { if (!yes) throw new Error(what); };
let next = 0;
for (const [name, [at, n]] of Object.entries(FORM_FILMS)) { ok(at === next, `${name} starts at ${at}, not ${next}`); ok(n > 1, `${name} is empty`); next += n; }
ok(next === FORM_HOLD.length && next <= FORM_COLS * FORM_ROWS, 'every frame needs a hand and a cell');
FORM_HOLD.forEach(([dx, dy, x, y, , back], i) => {
  ok(Math.abs(dx) < 12 && Math.abs(dy) < 6, `head of frame ${i} is too far away`);
  ok(x >= 16 && x < 60 && y >= 28 && y < 60, `hand of frame ${i} is outside the body's cell: ${x}, ${y}`);
  ok(back === 0 || back === 1, `frame ${i}: behind or in front?`);
});
for (const f of ['witch', 'sage']) {
  const png = readFileSync(`public/assets/sprites/frost_${f}.png`);
  ok(png.readUInt32BE(16) === FORM_COLS * 64 && png.readUInt32BE(20) === FORM_ROWS * 3 * 64, `frost_${f}.png does not match formAtlas.ts: run tools/frost2/pose.py`);
}
// a blink swaps the lids in the middle of a film: same length, same hands, same head
for (const f of ['idle', 'walk'] as const) for (const lid of ['Half', 'Shut'] as const) {
  const [a, n] = FORM_FILMS[f], [b, m] = FORM_FILMS[`${f}${lid}`]; ok(n === m, `${f}${lid} has another length`);
  for (let i = 0; i < n; i++) ok(String(FORM_HOLD[a + i]) === String(FORM_HOLD[b + i]), `${f}${lid} ${i} stands differently`);
}
// the frames heroSprites.ts holds while a blow is announced: staff in front and high, so the star is on the stage
for (let i = 2; i < 10; i++) ok(FORM_HOLD[FORM_FILMS.attack[0] + i][5] === 0, 'the announced blow holds the staff in front');
console.log('forms ok');
