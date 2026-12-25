import { VOICES, pickLine, shoutFor } from '../src/data/shouts';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const known = /^[A-Z0-9!?.,' &-]+$/;
for (const id of ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe', ...Array.from({ length: 10 }, (_, i) => `boss${i + 1}`)]) {
  const v = VOICES[id];
  ok(v && v.cry.length > 1 && v.chant.length > 1 && v.hurt.length === 3 && v.hurt.every(h => h.length > 1), `${id} has a voice for everything`);
  for (const l of [...v.cry, ...v.hurt.flat()]) ok(known.test(l) && l.length <= 18, `${id}: "${l}" can be drawn and fits`);
  for (const l of v.chant) ok(l.length <= 48, `${id}: "${l}" fits on the ribbon`);
}
for (let i = 0, last = ''; i < 20; i++) { const l = pickLine('t', ['a', 'b', 'c'], i / 20); ok(l !== last, 'never the same twice'); last = l; }
ok(shoutFor('nobody', true, 0) === null && shoutFor('boss1', false, 9)!.cry, 'strangers and late stages');
console.log('shouts ok');
