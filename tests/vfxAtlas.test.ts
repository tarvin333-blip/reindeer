import { readFileSync } from 'node:fs';
import { BUFF } from '../src/graphics/buffAtlas';
import { HITS } from '../src/graphics/hitAtlas';
import { BOSS_FX } from '../src/graphics/bossAtlas';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Size of a lossless WebP. */
const size = (f: string): [number, number] => { const b = readFileSync(f), v = b.readUInt32LE(21); ok(b.toString('latin1', 12, 16) === 'VP8L', f); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; };

const seen = new Set<string>();
for (const [file, atlas] of [['hits', HITS], ['boss_fx', BOSS_FX], ['buff_fx', BUFF]] as const) {
  const [w, h] = size(`public/assets/vfx/${file}.webp`);
  for (const [name, cels] of Object.entries(atlas)) {
    ok(!seen.has(name), `${name}: one name, one sheet (frames() looks it up by name)`);
    seen.add(name);
    ok(cels.length > 0, `${name} has frames`);
    // an empty cel (0 × 0) is the end of a hit that has already dissolved
    ok(cels.some(c => c[2] > 0 && c[3] > 0), `${name} shows something`);
    for (const [x, y, cw, ch] of cels) ok(x >= 0 && y >= 0 && x + cw <= w && y + ch <= h, `${name} lies inside ${file}.webp`);
  }
}
// strips that are bent into a ring must keep one size, or the ring jumps while it turns
for (const n of ['flames', 'lowFlames', 'wind', 'windb', 'curtain', 'gem', 'gemFar', 'iceRing', 'iceRingFar', 'script', 'scriptFar'] as const)
  ok(BUFF[n].every(c => c[2] === BUFF[n][0][2]), `${n}: every frame is one whole turn`);
console.log('vfx atlases ok');
