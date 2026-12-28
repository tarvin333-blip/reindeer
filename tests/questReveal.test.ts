import { holdsSlot, OPEN, pickOffers, STALE } from '../src/data/questReveal';
import { QUESTS } from '../src/data/quests';
import { THANKS } from '../src/data/questThanks';

const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); console.log('ok', m); };
const w = (id: string, chain: string, done = 0) => ({ id, chain, done });
const list = [w('farm', 'farm'), w('forge', 'forge'), w('elder', 'elder', 2), w('wild', 'wilds')];
ok(pickOffers(list, 0).join() === 'wild,forge', 'two offers, least-done areas first');
ok(pickOffers(list, 1).length === 1 && pickOffers(list, OPEN).length === 0 && pickOffers(list, 9).length === 0, 'running quests take slots');
ok(holdsSlot(3, 3) && !holdsSlot(3, 3 + STALE) && !holdsSlot(undefined, 0), 'old or stale quests free their slot');
const missing = QUESTS.filter(q => !q.id.startsWith('qt_') || !q.id.match(/^qt_(hard|hard1|hell1|rune|special|summit)$/)).filter(q => !THANKS[q.id]).map(q => q.id);
ok(!missing.length, 'every quest has a line: ' + missing.join());
ok(Object.values(THANKS).every(t => t.length <= 130), 'lines stay short');
