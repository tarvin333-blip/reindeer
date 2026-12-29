import { addCracks, COFFIN_MAX, crackBlow, CRACK_MAX, cracksFor, litBlocks, nextBand } from '../src/data/highClass';
const ok = (yes: boolean, what: string): void => { if (!yes) throw new Error(what); };
ok(cracksFor(0, false) === 0 && cracksFor(1, false) === 1 && cracksFor(5, false) === 3, 'one crack for two blocks');
ok(cracksFor(5, true) === 5, 'the coffin cracks twice as fast');
ok(addCracks(9, 8, false) === CRACK_MAX && addCracks(18, 8, true) === COFFIN_MAX, 'cracks stop at their limit');
for (let n = 1; n <= COFFIN_MAX; n++) ok(crackBlow(n, 100) > crackBlow(n - 1, 100), 'every crack is worth something');
const board = [0, 0, 0, 1, 2, 4, 6, 6, 6, 6];
for (let prev = 0; prev < 10; prev++) for (let i = 0; i < 100; i++) {
  const r = nextBand(board, prev, i / 100);
  ok(r !== prev && r >= 4 && r < 10, `light went from ${prev} to ${r}`);
}
for (const prev of [0, 5, 9]) { const r = nextBand(Array(10).fill(0), prev, 0.5); ok(r >= 8 && r !== prev, 'an empty board keeps the light at the bottom'); }
ok(litBlocks([4, 5, 5, 6], 5, false) === 2 && litBlocks([4, 5, 5, 6], 5, true) === 4, 'blocks in the light');
console.log('high classes ok');
