/**
 * Village quest runtime (PATCH 122): counters, status, accept / claim, rewards.
 * Data lives in src/data/quests.ts. Game code reports actions with bumpQuest(key).
 */
import { ITEMS } from '../data/itemsAndStages';
import { LOOT } from '../data/exploreData';
import { QUESTS, QUEST_MAP, rewardText, type QKey, type QuestDef, type QuestPerk } from '../data/quests';
import { dailyList, dailyOpen } from '../data/daily';
import { holdsSlot, pickOffers } from '../data/questReveal';
import type { VillageNpcId } from '../data/campEvents';
import { persistSave, save } from './saveStore';

export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'claimed';

let onChange: (() => void) | null = null;
let notify: ((msg: string) => void) | null = null;
/** UI hooks: refresh the tracker / log, and show a toast. */
export function setQuestHooks(change: () => void, toast: (msg: string) => void): void {
  onChange = change;
  notify = toast;
}

function store(): NonNullable<typeof save.quests> {
  if (!save.quests || typeof save.quests !== 'object') save.quests = {};
  return save.quests;
}
function counters(): Record<string, number> {
  if (!save.qc || typeof save.qc !== 'object') save.qc = {};
  return save.qc;
}

export const chainOf = (q: QuestDef): string => q.chain || q.npc;

export function questProgress(q: QuestDef): number {
  const st = store()[q.id];
  let v: number;
  if (q.state) v = q.state(save);
  else if (q.key) v = st ? (counters()[q.key] || 0) - st.b : 0;
  else v = 0;
  return Math.max(0, Math.min(q.target, v));
}

export function questStatus(q: QuestDef): QuestStatus {
  const st = store()[q.id];
  if (st?.s === 'done') return 'claimed';
  if (st?.s === 'active') return questProgress(q) >= q.target ? 'ready' : 'active';
  // the previous quest of the same chain must be claimed first
  const chain = QUESTS.filter(x => chainOf(x) === chainOf(q));
  const i = chain.indexOf(q);
  if (i > 0 && store()[chain[i - 1].id]?.s !== 'done') return 'locked';
  if (q.when && !q.when(save)) return 'locked';
  if (q.minLevel && save.level < q.minLevel) return 'locked';
  if (q.needStar && !(save.stars?.[q.needStar] > 0)) return 'locked';
  return 'available';
}

/** Why a quest is still locked (for the log). */
export function lockReason(q: QuestDef): string {
  const chain = QUESTS.filter(x => chainOf(x) === chainOf(q));
  const i = chain.indexOf(q);
  if (i > 0 && store()[chain[i - 1].id]?.s !== 'done') return `Finish "${chain[i - 1].title}" first`;
  if (q.minLevel && save.level < q.minLevel) return `Hero LV.${q.minLevel}`;
  return '';
}

/** The few quests villagers hand out right now (the tour quests are accepted by their own tour). */
export function offeredIds(): Set<string> {
  const wins = counters().win || 0;
  const done: Record<string, number> = {};
  let busy = 0;
  const waiting: QuestDef[] = [];
  for (const q of QUESTS) {
    if (chainOf(q).startsWith('tour_')) continue;
    const s = questStatus(q);
    if (s === 'claimed') done[chainOf(q)] = (done[chainOf(q)] || 0) + 1;
    else if (s === 'available') waiting.push(q);
    else if (s === 'active' && holdsSlot(store()[q.id]?.w, wins)) busy++;
  }
  return new Set(pickOffers(waiting.map(q => ({ id: q.id, chain: chainOf(q), done: done[chainOf(q)] || 0 })), busy));
}

/** Quests a villager offers right now (to accept or to turn in). */
export function npcQuestState(npc: VillageNpcId): { ready?: QuestDef; offer?: QuestDef } {
  let ready: QuestDef | undefined;
  let offer: QuestDef | undefined;
  const open = offeredIds();
  for (const q of QUESTS) {
    if (q.npc !== npc) continue;
    const s = questStatus(q);
    if (s === 'ready' && !ready) ready = q;
    if (open.has(q.id) && !offer) offer = q;
  }
  return { ready, offer };
}

export function acceptQuest(id: string): void {
  const q = QUEST_MAP[id];
  if (!q || questStatus(q) !== 'available') return;
  store()[id] = { s: 'active', b: q.key ? counters()[q.key] || 0 : 0, w: counters().win || 0 };
  save.questTrack = id;
  persistSave();
  onChange?.();
}

export const itemName = (id: string): string => ITEMS[id]?.name || id;
export const lootName = (id: string): string => {
  const l = LOOT.find(x => x.id === id);
  return l ? `${l.icon} ${l.name}` : id;
};
export const questRewardLines = (q: QuestDef): string[] => rewardText(q.reward, itemName, lootName);

/** Gives the reward. Returns the reward lines, or null when the quest is not ready. */
export function claimQuest(id: string): string[] | null {
  const q = QUEST_MAP[id];
  if (!q || questStatus(q) !== 'ready') return null;
  const r = q.reward;
  if (r.coins) save.coins += r.coins;
  if (r.gems) save.gems += r.gems;
  if (r.sp) save.questSp = (save.questSp || 0) + r.sp;
  if (r.cores) save.bossCores = (save.bossCores || 0) + r.cores;
  if (r.item && !save.inventory.includes(r.item)) save.inventory.push(r.item);
  if (!save.loot) save.loot = {};
  for (const [lid, n] of Object.entries(r.loot || {})) save.loot[lid] = (save.loot[lid] || 0) + n;
  if (r.perk) {
    if (!save.questPerks) save.questPerks = [];
    if (!save.questPerks.includes(r.perk)) save.questPerks.push(r.perk);
  }
  store()[id] = { s: 'done', b: 0 };
  if (save.questTrack === id) save.questTrack = pickNextTrack();
  persistSave();
  onChange?.();
  return questRewardLines(q);
}

function pickNextTrack(): string | undefined {
  const act = QUESTS.filter(q => store()[q.id]?.s === 'active');
  return (act.find(q => questStatus(q) === 'active') || act[0])?.id;
}

/** The quest in the HUD tracker (falls back to any active one). */
export function trackedQuest(): QuestDef | null {
  // a finished quest always shows first so the player knows to claim it
  const ready = QUESTS.find(q => store()[q.id]?.s === 'active' && questProgress(q) >= q.target);
  if (ready) return ready;
  const t = save.questTrack && QUEST_MAP[save.questTrack];
  if (t && store()[t.id]?.s === 'active') return t;
  const n = pickNextTrack();
  return n ? QUEST_MAP[n] : null;
}

export function trackQuest(id: string): void {
  if (store()[id]?.s !== 'active') return;
  save.questTrack = id;
  persistSave();
  onChange?.();
}

export function hasPerk(p: QuestPerk): boolean {
  return !!save.questPerks?.includes(p);
}

/** Number of quests waiting to be turned in / accepted (badge on the 📜 button). */
export function questBadge(): { ready: number; offers: number } {
  let ready = 0;
  let offers = 0;
  for (const q of QUESTS) {
    const s = questStatus(q);
    if (s === 'ready') ready++;
  }
  offers = offeredIds().size;
  return { ready, offers };
}

/** Report a player action. Active quests reading this counter advance; a finished one pops a toast. */
export function bumpQuest(key: QKey, n = 1): void {
  if (n <= 0) return;
  const before = QUESTS.filter(q => q.key === key && questStatus(q) === 'active');
  // read before counting: a new day starts from the counters as they stand
  const daily = dailyOpen(save) ? dailyList(save).find(t => t.key === key && t.have < t.n) : undefined;
  counters()[key] = (counters()[key] || 0) + n;
  let changed = before.length > 0 || !!daily;
  if (daily && daily.have + n >= daily.n) setTimeout(() => notify?.('📅 DAILY DONE: tap the 📜 bar to claim'), 1400);
  for (const q of before) {
    // delayed so the action's own toast ("Equipped ...") doesn't cover it
    if (questStatus(q) === 'ready') setTimeout(() => notify?.(`📜 QUEST DONE: ${q.title} — tap the 📜 bar to claim`), 1400);
  }
  // state quests (gear +N, bonds, bosses) are re-checked on every report
  for (const q of QUESTS) if (q.state && store()[q.id]?.s === 'active') changed = true;
  if (changed) onChange?.();
}
