/**
 * Quest Log + HUD tracker (PATCH 122, user: "quests need their own HUD and screen").
 * One-screen layout: tabs fixed on top, quest list scrolls, info panel with goal / progress / reward / buttons.
 */
import { SFX } from '../audio/sfx';
import { QUESTS, QUEST_MAP, type QuestDef } from '../data/quests';
import { claimDaily, DAILY_BONUS, DAILY_LEVEL, dailyCoins, dailyList, dailyOpen, dailyReady } from '../data/daily';
import { TAVERN_QUESTS } from '../data/tavernData';
import { VILLAGE_NPC_MAP } from '../data/campEvents';
import { persistSave, save } from '../state/saveStore';
import {
  acceptQuest,
  claimQuest,
  lockReason,
  offeredIds,
  questBadge,
  questProgress,
  questRewardLines,
  questStatus,
  setQuestHooks,
  trackQuest,
  trackedQuest,
  type QuestStatus
} from '../state/questState';
import { THANKS } from '../data/questThanks';
import { playStorySequence } from './guidedTutorial';
import { showToast } from './screenManager';
import { gateTask, setExplorePaused, wildsGoal } from '../explore/exploreScene';
import { claimTavernQuest, closeFacilityDrawer, openFacilityDrawer, openFacilityTab, renderLobby } from './lobbyScreen';

type Tab = 'active' | 'new' | 'daily' | 'bounty' | 'done';
let tab: Tab = 'active';
let sel = '';
let inWilds = false; // opened from the Wilds HUD: the explore scene is paused and GO is hidden

const NPC_ICON: Record<string, string> = { elder: '🦌', forge: '🔨', gear_sets: '🔨', shop: '💰', tavern: '🍲', wilds: '🌲' };
const iconOf = (q: QuestDef): string => NPC_ICON[q.chain || q.npc] || '📜';
const npcName = (q: QuestDef): string => (q.chain === 'wilds' ? 'Elder (Wilds)' : VILLAGE_NPC_MAP[q.npc]?.shortName || q.npc);

function esc(t: string): string {
  return t.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
}

function listFor(t: Tab): QuestDef[] {
  const want: Record<Tab, QuestStatus[]> = {
    active: ['ready', 'active'],
    new: ['available', 'locked'],
    daily: [],
    bounty: [],
    done: ['claimed']
  };
  const order: Record<QuestStatus, number> = { ready: 0, active: 1, available: 0, locked: 1, claimed: 0 };
  // only what villagers offer now: the rest arrive as these are finished (PATCH 307)
  const open = t === 'new' ? offeredIds() : null;
  const out = QUESTS.filter(q => open ? open.has(q.id) : want[t].includes(questStatus(q)));
  return out.sort((a, b) => order[questStatus(a)] - order[questStatus(b)]);
}

/** The giver sums up what you did, in their own voice. */
export function questThanks(q: QuestDef, lines: string[]): { speaker: string; pointer: string; title: string; body: string; leftArt: string; rightArt: string; activeSide: 'right' } {
  const npc = VILLAGE_NPC_MAP[q.npc];
  return {
    speaker: `🦌 ${npc?.name || 'Elder'}`, pointer: '📜 Quest complete', title: q.title,
    body: `${THANKS[q.id] || 'Well done.'}<br><br>${lines.map(l => `<b>${l}</b>`).join('<br>')}`,
    leftArt: `./assets/portraits/${save.classId}.png`, rightArt: npc?.art || './assets/npcs/cabin.png', activeSide: 'right'
  };
}

function bar(cur: number, max: number): string {
  const pct = Math.round((cur / Math.max(1, max)) * 100);
  return `<div class="q-bar"><div style="width:${pct}%"></div></div>`;
}

function rowHtml(q: QuestDef): string {
  const st = questStatus(q);
  const p = questProgress(q);
  const tag = st === 'ready' ? '<span class="q-tag ready">DONE!</span>' : st === 'locked' ? `<span class="q-tag">🔒</span>` : st === 'available' ? '<span class="q-tag new">NEW</span>' : '';
  const prog = st === 'active' || st === 'ready' ? `<span class="q-num">${p}/${q.target}</span>` : '';
  return `<button class="q-row ${sel === q.id ? 'sel' : ''} ${st}" onclick="selectQuest('${q.id}')">
    <span class="q-ic">${iconOf(q)}</span><span class="q-title">${esc(q.title)}</span>${prog}${tag}</button>`;
}

function infoHtml(q: QuestDef | undefined): string {
  if (!q) return '<div class="info-text" style="opacity:.7">Tap a quest to see its goal and reward. Villagers with a <b>?</b> over their head have a quest for you.</div>';
  const st = questStatus(q);
  const p = questProgress(q);
  const rew = questRewardLines(q).map(l => `<div class="q-rew">${l}</div>`).join('');
  let btns = '';
  if (st === 'available') btns = `<button class="px-btn btn-sage" onclick="acceptQuestClick('${q.id}')">✅ ACCEPT</button>`;
  else if (st === 'ready') btns = `<button class="px-btn btn-gold" onclick="claimQuestClick('${q.id}')">🎁 CLAIM</button>`;
  else if (st === 'active') {
    btns = (save.questTrack === q.id ? '' : `<button class="px-btn" onclick="trackQuestClick('${q.id}')">TRACK</button>`) +
      (q.go && !inWilds ? `<button class="px-btn btn-sage" onclick="questGo('${q.id}')">GO ▶</button>` : '');
  }
  const lock = st === 'locked' ? `<div class="q-lock">🔒 ${esc(lockReason(q))}</div>` : '';
  const prog = st === 'active' || st === 'ready' ? `<div class="q-prog"><b>${p}/${q.target}</b>${bar(p, q.target)}</div>` : '';
  return `<div class="info-head"><span>${iconOf(q)} ${esc(q.title)}</span><span class="info-tag">${esc(npcName(q))}</span></div>
    <div class="info-text"><b>GOAL:</b> ${esc(q.goal)}</div>
    ${prog}${lock}
    <div class="info-text q-teach">${q.teach}</div>
    <div class="q-rewbox"><div class="q-rewlbl">REWARD</div>${rew}</div>
    <div class="info-actions">${btns}</div>`;
}

/** Finished ones first, paid ones last (PATCH 278). */
export function bountyOrder(): typeof TAVERN_QUESTS {
  const rank = (q: (typeof TAVERN_QUESTS)[number]): number => save.claimedQuests.includes(q.id) ? 2 : q.getProgress(save) >= q.target ? 0 : 1;
  return [...TAVERN_QUESTS].sort((a, b) => rank(a) - rank(b));
}
const bountyReady = (): typeof TAVERN_QUESTS => TAVERN_QUESTS.filter(q => !save.claimedQuests.includes(q.id) && q.getProgress(save) >= q.target);

/** One button for a whole page of them; not worth a row for a single one. */
function allBtn(n: number, take: boolean): string {
  return n < 2 ? '' : `<button class="px-btn ${take ? 'btn-gold' : 'btn-sage'} q-all" onclick="questAllClick()">${take ? `🎁 CLAIM ALL ${n}` : `✅ ACCEPT ALL ${n}`}</button>`;
}
export function questAllClick(): void {
  if (tab === 'new') {
    const track = trackedQuest()?.id, list = listFor('new').filter(q => questStatus(q) === 'available');
    list.forEach(q => acceptQuest(q.id));
    save.questTrack = track || list[0]?.id;
    persistSave();
    SFX.note();
    showToast(`📜 ${list.length} quests accepted`);
    tab = 'active';
    sel = trackedQuest()?.id || '';
  } else {
    const had = [save.coins, save.gems];
    let n = 0, more = false;
    if (tab === 'active') for (const q of listFor('active')) {
      const lines = claimQuest(q.id);
      if (lines) { n++; more ||= !!(q.reward.item || q.reward.loot || q.reward.sp || q.reward.cores || q.reward.perk); }
    }
    else if (tab === 'bounty') for (const q of bountyReady()) { save.claimedQuests.push(q.id); save.coins += q.rewardCoins; save.gems += q.rewardGems; n++; }
    else dailyList(save).forEach((_, i) => { const got = claimDaily(save, i); if (got) { n++; more ||= got.bonus; } });
    if (!n) return;
    persistSave();
    SFX.win();
    SFX.coins(true);
    const coins = save.coins - had[0], gems = save.gems - had[1];
    showToast(`🎁 ${n} rewards: ${[coins ? `+${coins}\u00a0G` : '', gems ? `+${gems} gems` : '', more ? 'and more' : ''].filter(Boolean).join(', ')}`);
    if (!inWilds) renderLobby();
  }
  render();
}

function bountyHtml(): string {
  const rows = bountyOrder().map(q => {
    const p = Math.min(q.target, q.getProgress(save));
    const claimed = save.claimedQuests.includes(q.id);
    const ready = !claimed && p >= q.target;
    return `<div class="q-bounty ${claimed ? 'claimed' : ''}">
      <div class="q-bt"><b>${esc(q.title)}</b><span>${claimed ? '✅' : `${p}/${q.target}`}</span></div>
      <div class="q-bd">${esc(q.desc)} <span class="q-pay">💰 ${q.rewardCoins}\u00a0G 💎 ${q.rewardGems}</span></div>
      ${ready ? `<button class="px-btn btn-gold" style="font-size:12px;padding:2px 8px" onclick="claimBountyClick('${q.id}')">🎁 CLAIM</button>` : bar(p, q.target)}
    </div>`;
  }).join('');
  return `${allBtn(bountyReady().length, true)}<div class="fit-scroll q-list">${rows}</div>`;
}

function dailyHtml(): string {
  if (!dailyOpen(save)) return `<div class="fit-scroll q-list"><div class="info-text" style="padding:8px">Daily tasks begin at hero <b>LV.${DAILY_LEVEL}</b>.</div></div>`;
  const list = dailyList(save), paid = list.filter(t => t.got).length, h = Math.max(1, Math.ceil(24 - (Date.now() % 864e5) / 36e5));
  const rows = list.map((t, i) => `<div class="q-bounty q-daily ${t.got ? 'claimed' : ''}">
      <div class="q-bt"><b>${t.icon} ${esc(t.text)}</b><span>${t.got ? '✅' : `${t.have}/${t.n}`}</span></div>
      <div class="q-bd">💰 ${dailyCoins(save.level)}\u00a0G</div>
      ${!t.got && t.have >= t.n ? `<button class="px-btn btn-gold" style="font-size:14px;padding:6px 8px" onclick="claimDailyClick(${i})">🎁 CLAIM</button>` : bar(t.have, t.n)}
    </div>`).join('');
  return `${allBtn(dailyReady(save), true)}<div class="fit-scroll q-list">${rows}</div>
    <div class="px-inset info-panel"><div class="info-head"><span>🎁 ALL THREE</span><span class="info-tag">${paid}/3</span></div>
    <div class="info-text">${paid === 3 ? '<b>All done for today.</b> Well played!' : `Claim all three for <b>${DAILY_BONUS.gems} Snow Gems</b> and <b>${DAILY_BONUS.stones} Enhance Stones</b>.`}</div>
    <div class="info-text q-teach">They count by themselves. New tasks in ${h}h. Missing a day costs nothing.</div></div>`;
}
export function claimDailyClick(i: number): void {
  const r = claimDaily(save, i);
  if (!r) return;
  SFX.win();
  persistSave();
  showToast(r.bonus ? `🎁 All three done! ${DAILY_BONUS.gems} Snow Gems and ${DAILY_BONUS.stones} Enhance Stones` : `🎁 Daily task: +${r.coins}\u00a0G`);
  if (!inWilds) renderLobby();
  render();
}

function render(): void {
  const body = document.getElementById('questModalBody');
  if (!body) return;
  const b = questBadge();
  const tabBtn = (t: Tab, label: string, badge = 0) =>
    `<button class="inv-filter-btn ${tab === t ? 'active' : ''}" onclick="setQuestTab('${t}')">${label}${badge ? ` (${badge})` : ''}</button>`;
  const tabs = `<div class="fit-tabs q-tabs">${tabBtn('active', 'ACTIVE', b.ready)}${tabBtn('new', 'NEW', b.offers)}${tabBtn('daily', 'DAILY', dailyReady(save))}${tabBtn('bounty', 'BOUNTY', bountyReady().length)}${tabBtn('done', 'DONE')}</div>`;
  if (tab === 'daily') {
    body.innerHTML = tabs + dailyHtml();
    return;
  }
  if (tab === 'bounty') {
    body.innerHTML = tabs + bountyHtml();
    return;
  }
  const list = listFor(tab);
  if (!list.find(q => q.id === sel)) sel = list[0]?.id || '';
  const empty = tab === 'active' ? 'No active quests. Check the NEW tab or talk to villagers with a <b>?</b>.' : tab === 'new' ? 'No new quests yet. Finish one you have, or win a few fights.' : 'Nothing finished yet.';
  body.innerHTML = `${tabs}${tab === 'new' ? allBtn(list.filter(q => questStatus(q) === 'available').length, false) : tab === 'active' ? allBtn(b.ready, true) : ''}<div class="fit-scroll q-list">${list.length ? list.map(rowHtml).join('') : `<div class="info-text" style="padding:8px;opacity:.75">${empty}</div>`}</div>
    <div class="px-inset info-panel q-info">${infoHtml(QUEST_MAP[sel])}</div>`;
}

/** From the Wilds HUD: pause the map while the log is open. */
export function openQuestLogWilds(): void {
  inWilds = true;
  setExplorePaused(true);
  openQuestLog();
}

export function openQuestLog(t?: Tab): void {
  SFX.open();
  const b = questBadge();
  tab = t || (!b.ready && dailyReady(save) ? 'daily' : b.ready || trackedQuest() ? 'active' : b.offers ? 'new' : 'active');
  sel = tab === 'active' ? trackedQuest()?.id || '' : '';
  document.getElementById('questModal')?.classList.add('open');
  render();
}

export function closeQuestLog(): void {
  SFX.close();
  document.getElementById('questModal')?.classList.remove('open');
  if (inWilds) setExplorePaused(false);
  inWilds = false;
}

export function setQuestTab(t: Tab): void {
  SFX.click();
  tab = t;
  sel = '';
  render();
}

export function selectQuest(id: string): void {
  SFX.click();
  sel = id;
  render();
}

export function acceptQuestClick(id: string): void {
  acceptQuest(id);
  SFX.note();
  showToast(`📜 Quest accepted: ${QUEST_MAP[id]?.title}`);
  // more to choose from: stay on this page and offer the next one
  if (!listFor('new').some(q => questStatus(q) === 'available')) { tab = 'active'; sel = id; }
  render();
}

export function claimQuestClick(id: string): void {
  const lines = claimQuest(id);
  if (!lines) return;
  SFX.win();
  playStorySequence(null, [questThanks(QUEST_MAP[id], lines)]);
  if (!inWilds) renderLobby();
  render();
}

export function claimBountyClick(id: string): void {
  claimTavernQuest(id);
  render();
}

export function trackQuestClick(id: string): void {
  SFX.click();
  trackQuest(id);
  render();
}

/** GO ▶: jump to the place where the quest is done. */
export function questGo(id: string): void {
  const q = QUEST_MAP[id];
  if (!q?.go) return;
  document.getElementById('questModal')?.classList.remove('open');
  if (q.go === 'wilds') openFacilityDrawer('gate');
  else if (q.go === 'farm') (window as unknown as { openFarm?: () => void }).openFarm?.();
  else if (q.go === 'raid') (window as unknown as { openRaid?: () => void }).openRaid?.();
  else if (q.go === 'pvp') (window as unknown as { openPvpArena?: () => void }).openPvpArena?.();
  else {
    closeFacilityDrawer();
    openFacilityTab(q.go.fac, q.go.sub || '');
  }
}

/** HUD trackers in the village and the Wilds (DOM touched only when the text changes). */
export function renderQuestTrackers(): void {
  const q = trackedQuest();
  const b = questBadge();
  const daily = b.ready ? 0 : dailyReady(save);
  let html: string;
  let cls = 'quest-tracker';
  if (daily) {
    html = `<span class="qt-ic">📅</span><span class="qt-main"><b>Daily task done!</b> tap to claim</span><span class="qt-num">🎁</span>`;
    cls += ' ready';
  } else if (q) {
    const st = questStatus(q);
    const p = questProgress(q);
    const rew = questRewardLines(q)[0]?.split(':')[0] || '';
    if (st === 'ready') cls += ' ready';
    html = `<span class="qt-ic">📜</span><span class="qt-main"><b>${esc(q.title)}</b> ${st === 'ready' ? '— DONE! tap to claim' : `— ${esc(q.goal)}`}</span>` +
      `<span class="qt-num">${st === 'ready' ? '🎁' : `${p}/${q.target}`}</span><span class="qt-rew">${rew}</span>`;
  } else if (b.ready || b.offers) {
    html = `<span class="qt-ic">📜</span><span class="qt-main">${b.ready ? `<b>${b.ready} quest${b.ready > 1 ? 's' : ''} done!</b> tap to claim` : `<b>${b.offers} new quest${b.offers > 1 ? 's' : ''}</b> — talk to villagers with a ?`}</span>`;
    if (b.ready) cls += ' ready';
  } else {
    html = `<span class="qt-ic">📜</span><span class="qt-main">QUESTS</span>`;
  }
  // out in the Wilds nobody can hand out quests: without one to follow, the strip names the goal of this map
  const task = b.ready || daily ? null : gateTask();
  const wilds = !task && (q || b.ready || daily) ? html : `<span class="qt-ic">🧭</span><span class="qt-main">${task ?? wildsGoal()}</span>`;
  for (const [id, show] of [['questTracker', html], ['exQuestTracker', wilds]]) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.dataset.qh !== show) {
      el.dataset.qh = show;
      el.innerHTML = show;
    }
    if (el.className !== cls) el.className = cls;
  }
}

export function initQuestLog(): void {
  setQuestHooks(
    () => {
      renderQuestTrackers();
      if (document.getElementById('questModal')?.classList.contains('open')) render();
    },
    msg => showToast(msg)
  );
  // state quests (gear +N, bond, boss beaten) can finish without a counter: re-check now and then
  setInterval(() => renderQuestTrackers(), 1500);
  renderQuestTrackers();
}
