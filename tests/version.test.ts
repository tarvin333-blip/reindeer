import { readFileSync } from 'node:fs';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
// vite.config.ts reads these two lines as text for version.json: the running update line of older builds shows them
const src = readFileSync('src/version.ts', 'utf8');
ok(Number(src.match(/PATCH = (\d+)/)?.[1]) >= 249, 'patch number found');
const note = src.match(/WHATS_NEW = '([^']*)'/)?.[1] ?? '';
ok(note.length >= 10 && note.length <= 80, 'WHATS_NEW is one short line');
ok(!/[.<>]$|[<>]/.test(note), 'no full stop at the end (the line adds it), no markup');
