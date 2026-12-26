import { ART_COST, ART_LEVEL, ART_MAX, ARTS, artId, artRank, comboStep, ironShare, lightKeep, spentPoints } from '../src/data/classArts';
import { ironWeight } from '../src/data/classPower';

const ok = (c: unknown, m: string): void => { if (!c) throw new Error(m); };
for (const [c, a] of Object.entries(ARTS)) ok(a.ranks.length === ART_MAX && a.ranks.every(t => t.length <= 80), `${c}: five short ranks`);
ok(artRank({}, 'striker') === 1 && artRank(undefined, 'cleric') === 1, 'rank 1 is free');
ok(artRank({ [artId('striker')]: 9 }, 'striker') === ART_MAX, 'never past the top');
ok(spentPoints({ st_flurry: 3 }) === 3 && spentPoints({ st_flurry: 5 }) === 7, 'the last two levels cost double');
ok(spentPoints({ art_vanguard: 4 }) === ART_COST.reduce((a, b) => a + b, 0), 'art costs');
ok(ART_LEVEL.every((l, i) => !i || l > ART_LEVEL[i - 1]), 'ladder');
ok(comboStep(1) === 0.15 && lightKeep(1) === 1 && ironShare(1) === 0.5, 'rank 1 is the old passive');
ok(ironWeight(100, 1000) === 250 && ironWeight(100, 1000, 0.75, 2.25) === 325, 'iron grows');
console.log('class arts ok');
