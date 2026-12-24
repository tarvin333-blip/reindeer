import { existsSync, readFileSync } from 'node:fs';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const read = (f: string) => readFileSync(f, 'utf8');

// every sample the game knows is a file
const sfx = read('src/audio/sfx.ts'), list = sfx.slice(sfx.indexOf('ALL_SFX_KEYS'));
const keys = [...list.slice(0, list.indexOf('];')).matchAll(/'([a-z_]+)'/g)].map(m => m[1]);
ok(keys.length > 50, 'sample list found');
for (const k of keys) ok(existsSync(`public/audio/sfx/${k}.wav`), `${k}.wav is missing`);

// the samples the cues, the board and the enemies ask for are in that list (a typo would be silent)
const cues = read('src/audio/cues.ts');
for (const [, k] of cues.matchAll(/(?:s: |\[)'([a-z]+_[a-z_]+)'/g)) ok(keys.includes(k), `cues.ts plays ${k}, which is not in ALL_SFX_KEYS`);

// every skill, special and ULT has its own sound, as long as its picture
const drawn = new Set([...read('src/data/skills.ts').matchAll(/vfx: '([a-z_]+)'/g)].map(m => m[1]));
for (const m of read('src/data/classSpecials.ts').matchAll(/ fx: '([a-z_]+)'/g)) if (m[1] !== 'slash') drawn.add(m[1]); // plain weapon blow
for (const c of ['striker', 'frost', 'vanguard', 'cleric', 'archer', 'scythe']) drawn.add(`${c}_skill`);
drawn.delete('skill_polar'); // one long sample: SFX.polar
ok(drawn.size > 25, 'effects found');
for (const v of drawn) ok(new RegExp(`^  ${v}: \\[`, 'm').test(cues), `${v} has no row in src/audio/cues.ts`);
