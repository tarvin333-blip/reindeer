import { save } from '../state/saveStore';
import { myGear } from '../graphics/gearLook';
import { SFX } from '../audio/sfx';
import { startPvpBattle } from '../battle/battleController';
import { cancelLiveDuel, getDuelLobbyState, hostLiveDuel, joinLiveDuel, randomLiveDuel, onDuelLobbyChange } from '../battle/liveDuel';
import { CLASSES } from '../data/racesAndClasses';
import { getUnitById } from '../data/units';
import { drawMenuHero } from '../graphics/heroSprites';
import { unitName } from '../data/evolution';
import { drawUnitIcon } from '../graphics/blockArt';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import {
  getFirebaseConfig,
  getSupabaseConfig,
  pickMatchmakingOpponents,
  publishMyDefenseProfile,
  pvpState,
  saveFirebaseConfig,
  saveSupabaseConfig,
  syncHallOfFame
} from '../online/pvpService';
import { buildLocalPlayerProfile, calcEloDelta, getProfileDeck, type PvpHeroProfile } from '../online/pvpTypes';
import { isCampQuestLocked } from './lobbyScreen';
import { preloadSprite } from '../graphics/assetLoader';
import { PVP_ART, setRing } from './pvpRing';
import { showScreen, showToast } from './screenManager';

type PvpTab = 'hof' | 'match' | 'defense' | 'live';
type HofSort = 'rating' | 'power';

let activeTab: PvpTab = 'hof';
let hofSort: HofSort = 'rating';
let showServerCfg = false;
let selected = '';

export function openPvpArena(): void {
  if (isCampQuestLocked()) {
    SFX.deny();
    showToast('🔒 Finish the village training quests (set deck → buy a unit → upgrade a unit) before entering the PvP arena!');
    return;
  }
  SFX.open();
  PVP_ART.forEach(a => void preloadSprite(a));
  showScreen('pvpScreen');
  void syncHallOfFame(false).then(() => renderPvpScreen());
}

export function setPvpTab(tab: PvpTab): void {
  SFX.click();
  activeTab = tab;
  renderPvpScreen();
}

export function setHofSort(sort: HofSort): void {
  SFX.click();
  hofSort = sort;
  renderPvpScreen();
}

export function togglePvpServerConfig(): void {
  SFX.click();
  showServerCfg = !showServerCfg;
  renderPvpScreen();
}

export function refreshPvpHallOfFame(): void {
  SFX.click();
  void syncHallOfFame(true, true).then(() => {
    renderPvpScreen();
    showToast(pvpState.mode !== 'local' ? 'Hall of Fame updated from the server!' : 'Rankings refreshed!');
  });
}

export function uploadMyPvpDefense(): void {
  SFX.craft();
  void publishMyDefenseProfile().then(res => {
    renderPvpScreen();
    if (res.online) {
      showToast('☁️ Character uploaded to the server!');
    } else if (res.error) {
      showToast(`Saved locally (server: ${res.error})`);
    } else {
      showToast('Defense team updated in the Hall of Fame!');
    }
  });
}

export function applyPvpServerConfig(): void {
  SFX.click();
  const fbEl = document.getElementById('pvpFirebaseUrl') as HTMLInputElement | null;
  const urlEl = document.getElementById('pvpSupaUrl') as HTMLInputElement | null;
  const keyEl = document.getElementById('pvpSupaKey') as HTMLInputElement | null;
  if (fbEl) {
    const fbOk = saveFirebaseConfig(fbEl.value);
    if (!fbOk) {
      showToast('Firebase URL must start with https://...firebasedatabase.app or firebaseio.com');
      return;
    }
  }
  if (urlEl && keyEl) {
    const ok = saveSupabaseConfig(urlEl.value, keyEl.value);
    if (!ok) {
      showToast('Please enter a valid Supabase URL and Anon Key (or leave blank if using Firebase)');
      return;
    }
  }
  showServerCfg = false;
  void publishMyDefenseProfile()
    .then(() => syncHallOfFame(true))
    .then(() => {
      renderPvpScreen();
      showToast(
        pvpState.mode === 'firebase'
          ? '🟢 Connected to Firebase!'
          : pvpState.mode === 'supabase'
            ? '🟢 Connected to Supabase!'
            : 'Switched back to simulated server mode'
      );
    });
}

export function challengePvpById(profileId: string): void {
  const opp = pvpState.profiles.find(p => p.id === profileId);
  if (!opp) return;
  const me = buildLocalPlayerProfile();
  if (opp.id === me.id) {
    showToast('You cannot challenge yourself!');
    return;
  }
  startPvpBattle(opp);
}

function formatSyncTime(ts: number): string {
  if (!ts) return 'Not synced yet';
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 5) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  return `${min} min ago`;
}

function renderAvatarLater(canvasId: string, p: PvpHeroProfile, flip = false): void {
  drawMenuHero(document.getElementById(canvasId) as HTMLCanvasElement | null, {
    raceId: p.raceId,
    classId: p.classId,
    hairColor: p.hairColor,
    hairStyle: p.hairStyle,
    trimColor: p.trimColor,
    equipped: p.equipped,
    gear: p.id === save.pvpId ? myGear() : p.look,
    abStage: 0,
    flipX: flip
  });
}

const online = () => pvpState.mode !== 'local';
const foeOf = (id: string, list: PvpHeroProfile[], meId: string) =>
  list.find(p => p.id === id && p.id !== meId) ?? list.find(p => p.id !== meId) ?? null;

export function selectPvpHero(id: string): void {
  SFX.click();
  selected = id;
  renderPvpScreen();
}

/** one hero as a row of the list */
function rowHtml(p: PvpHeroProfile, lead: string, sel: boolean, me: boolean): string {
  return `<button class="pvp-row ${sel ? 'sel' : ''} ${me ? 'me' : ''}" onclick="selectPvpHero('${p.id}')">
    <span class="pvp-lead">${lead}</span>
    <canvas id="av_${p.id}" class="px sp-24-2x" width="24" height="24"></canvas>
    <span class="pvp-who"><b>${p.name}</b>${me ? '<i>YOU</i>' : ''}<small>LV.${p.level} ${(CLASSES[p.classId] || CLASSES.striker).en}</small></span>
    <span class="pvp-num"><b>🏆 ${p.rating}</b><small>⚔ ${p.powerScore}</small></span>
  </button>`;
}

const deckHtml = (p: PvpHeroProfile, lv = false) =>
  `<div class="pvp-deck">${getProfileDeck(p).map(id => `<span title="${unitName({ evolved: p.evo }, id)}"><canvas data-unit="${id}" data-evo="${p.evo?.includes(id) ? 1 : 0}"></canvas>${lv ? `<small>LV.${p.deckLevels?.[id] || 1}</small>` : ''}</span>`).join('')}</div>`;

/** the parchment under the list: who is this, what is at stake, CHALLENGE */
function foePanel(p: PvpHeroProfile, me: PvpHeroProfile): string {
  const gem = p.rating >= me.rating;
  return `<div class="pvp-scroll">
    <div class="pvp-vsline"><b>${p.name}</b><span>${p.wins} W · ${p.losses} L · ★ ${p.starsTotal}</span></div>
    ${deckHtml(p)}
    <div class="pvp-stake"><span class="win">WIN +${calcEloDelta(me.rating, p.rating, true)} ELO · 🪙 ${70 + p.level * 14}\u00a0G${gem ? ' · 💎 1' : ''}</span><span class="lose">LOSE ${calcEloDelta(me.rating, p.rating, false)} ELO · -5% XP</span></div>
    <button class="px-btn btn-berry pvp-go" onclick="challengePvpById('${p.id}')">⚔️ CHALLENGE</button>
  </div>`;
}

const tag = (x: string, cls: string, name: string, sub: string) => `<span class="pvp-tag ${cls}" style="left:${x}"><b>${name}</b><small>${sub}</small></span>`;

export function renderPvpScreen(): void {
  const me = buildLocalPlayerProfile();
  const list = pvpState.profiles.length > 0 ? pvpState.profiles : [me];
  const byElo = [...list].sort((a, b) => b.rating - a.rating || b.powerScore - a.powerScore);
  const body = document.getElementById('pvpBody'), status = document.getElementById('pvpStatusBar');
  const tabs = document.getElementById('pvpTabs'), tags = document.getElementById('pvpRingTags');
  if (!body || !status || !tabs || !tags) return;
  const eloEl = document.getElementById('pvpMyElo');
  if (eloEl) eloEl.textContent = String(me.rating);

  status.innerHTML = `<span>RANK <b class="gold">#${byElo.findIndex(p => p.id === me.id) + 1 || 1}</b></span><span>⚔ POWER <b>${me.powerScore}</b></span>
    <span><b class="win">${me.wins} W</b> · <b class="lose">${me.losses} L</b></span>
    <span title="Updated ${formatSyncTime(pvpState.lastSyncedAt)}">${online() ? '🟢 ONLINE' : '🏠 OFFLINE'}</span>`;
  const tab = (t: PvpTab, label: string) => `<button class="${activeTab === t ? 'active' : ''}" onclick="setPvpTab('${t}')">${label}</button>`;
  tabs.innerHTML = tab('hof', '🏆 RANKS') + tab('match', '⚔️ RIVALS') + tab('live', '🔴 LIVE') + tab('defense', '🛡️ TEAM');

  const keep = document.getElementById('pvpList')?.scrollTop ?? 0;
  const drawn: PvpHeroProfile[] = [];
  const none = `<div class="pvp-empty">No other heroes here yet.<br>Invite a friend, or try 🔴 LIVE &gt; 🎲 RANDOM MATCH.</div>`;

  if (activeTab === 'hof') {
    const rows = (hofSort === 'power' ? [...list].sort((a, b) => b.powerScore - a.powerScore || b.rating - a.rating) : byElo).slice(0, 25);
    const foe = foeOf(selected, rows, me.id);
    drawn.push(...rows);
    body.innerHTML = `
      <div class="pvp-sort"><span>${list.length} ${list.length === 1 ? 'HERO' : 'HEROES'}</span>
        <button class="${hofSort === 'rating' ? 'on' : ''}" onclick="setHofSort('rating')">BY ELO</button><button class="${hofSort === 'power' ? 'on' : ''}" onclick="setHofSort('power')">BY POWER</button></div>
      <div id="pvpList" class="fit-scroll">${rows.map((p, i) => rowHtml(p, ['🥇', '🥈', '🥉'][i] ?? `#${i + 1}`, p.id === foe?.id, p.id === me.id)).join('')}${foe ? '' : none}</div>
      ${foe ? foePanel(foe, me) : ''}`;
    setRing({ kind: 'podium', top: rows.slice(0, 3).map(p => p.classId), gear: rows.slice(0, 3).map(p => p.id === save.pvpId ? myGear() : p.look ?? null) });
    const sub = (p: PvpHeroProfile) => hofSort === 'power' ? `⚔ ${p.powerScore}` : `🏆 ${p.rating}`;
    tags.innerHTML = [[1, 'calc(50% - 76px)'], [0, '50%'], [2, 'calc(50% + 72px)']].map(([i, x]) => rows[+i] ? tag(String(x), `p${i}`, rows[+i].name, sub(rows[+i])) : '').join('');
  } else if (activeTab === 'match') {
    const picks = pickMatchmakingOpponents(list, me.id, me.rating);
    const foe = foeOf(selected, picks, me.id);
    drawn.push(...picks);
    const tier = (p: PvpHeroProfile) => p.rating <= me.rating ? '🟢' : p.rating - me.rating < 120 ? '🟡' : '🔴';
    body.innerHTML = `
      <div id="pvpList" class="fit-scroll">${picks.map(p => rowHtml(p, tier(p), p.id === foe?.id, false)).join('') || none}
        <div class="pvp-note">Rivals fight as avatars: their owner's 5 units, combo skill and gear. They also drop junk on your board. 🟢 even · 🟡 close · 🔴 stronger</div></div>
      ${foe ? foePanel(foe, me) : ''}`;
    setRing({ kind: 'duel', me: me.classId, foe: foe?.classId ?? null, foeGear: foe?.look ?? null });
    tags.innerHTML = tag('max(62px, calc(50% - 132px))', 'side', me.name, `LV.${me.level}`) + tag('min(calc(100% - 62px), calc(50% + 132px))', 'side foe', foe?.name ?? '???', foe ? `LV.${foe.level}` : 'nobody yet');
  } else if (activeTab === 'live') {
    const typed = (document.getElementById('duelCodeInput') as HTMLInputElement | null)?.value ?? '';
    body.innerHTML = liveDuelHtml();
    const input = document.getElementById('duelCodeInput') as HTMLInputElement | null;
    if (input) input.value = typed;
    const st = getDuelLobbyState().status;
    setRing({ kind: 'duel', me: me.classId, foe: null, seeking: st === 'searching' || st === 'waiting' || st === 'joining' });
    tags.innerHTML = tag('max(62px, calc(50% - 132px))', 'side', me.name, `LV.${me.level}`) + tag('min(calc(100% - 62px), calc(50% + 132px))', 'side foe', '???', st === 'searching' ? 'searching' : 'live player');
  } else {
    const cls = CLASSES[me.classId] || CLASSES.striker, fb = getFirebaseConfig(), cfg = getSupabaseConfig();
    body.innerHTML = `
      <div id="pvpList" class="fit-scroll">
        <div class="pvp-plate pvp-stats"><b>${me.name}</b><span>LV.${me.level} ${cls.en}</span>
          <div><span>❤ ${me.stats.maxHp}</span><span>⚔ ${me.stats.atk}</span><span>🛡 ${me.stats.def}</span><span>✨ ${me.stats.mag}</span><span>⚡ ${me.stats.spd}</span></div></div>
        <div class="pvp-note">This is the team other players fight when they challenge you, even while you are away.</div>
        <div class="pvp-plate pvp-server"><span>${fb ? '🟢 Firebase' : cfg ? '🟢 Supabase' : '🏠 No server'} · updated ${formatSyncTime(pvpState.lastSyncedAt)}</span><button onclick="togglePvpServerConfig()">${showServerCfg ? 'HIDE' : 'SERVER'}</button>
        ${showServerCfg ? `<div class="pvp-cfg">
            <label>Firebase Realtime Database URL</label>
            <input id="pvpFirebaseUrl" class="px-input" placeholder="https://your-app.firebasedatabase.app" value="${fb?.dbUrl || ''}" />
            <label>or Supabase</label>
            <input id="pvpSupaUrl" class="px-input" placeholder="https://xxxxx.supabase.co" value="${cfg?.url || ''}" />
            <input id="pvpSupaKey" class="px-input" placeholder="Supabase Anon Public Key" value="${cfg?.anonKey || ''}" />
            <button class="px-btn btn-gold" onclick="applyPvpServerConfig()">SAVE & SYNC</button></div>` : ''}</div>
      </div>
      <div class="pvp-scroll"><div class="pvp-vsline"><b>DEFENSE DECK</b><span>change it in Cabin &gt; DECK</span></div>${deckHtml(me, true)}
        <button class="px-btn btn-sage pvp-go" onclick="uploadMyPvpDefense()">☁️ UPDATE MY TEAM</button></div>`;
    setRing({ kind: 'defense', me: me.classId, deck: getProfileDeck(me) });
    tags.innerHTML = '';
  }

  const el = document.getElementById('pvpList');
  if (el) el.scrollTop = keep;
  drawn.forEach(p => renderAvatarLater(`av_${p.id}`, p, activeTab === 'match'));
  body.querySelectorAll<HTMLCanvasElement>('canvas[data-unit]').forEach(c => drawUnitIcon(c, c.dataset.unit!, c.dataset.evo ? c.dataset.evo === '1' : undefined));
  hydrateAllIcons();
}

/* ---------------- LIVE FRIEND DUEL (PATCH 65) ---------------- */
onDuelLobbyChange(() => {
  if (activeTab === 'live' && document.getElementById('pvpScreen')?.classList.contains('active')) renderPvpScreen();
});

function liveDuelHtml(): string {
  const st = getDuelLobbyState();
  const busy = st.status === 'creating' || st.status === 'joining' || st.status === 'starting' || st.status === 'searching';
  let statusHtml = '';
  if (st.status === 'waiting' && st.code) {
    statusHtml = `<div class="pvp-plate duel-wait">
        <div style="font-size:13px; color:var(--ink-muted);">ROOM CODE — tell your friend:</div>
        <div class="duel-code">${st.code}</div>
        <div style="font-size:13px; color:var(--ink-muted);" class="duel-dots">Waiting for your friend to join</div>
        <button class="px-btn" style="font-size:13px; padding:5px 10px; margin-top:6px;" onclick="cancelLiveDuelClick()">CANCEL</button>
      </div>`;
  } else if (st.status === 'searching') {
    statusHtml = `<div class="pvp-plate duel-wait">
        <div class="duel-dots">🎲 Looking for an opponent</div>
        <div style="font-size:12.5px; color:var(--ink-muted);">Keep this screen open. Anyone who taps RANDOM MATCH joins you.</div>
        <button class="px-btn" style="font-size:13px; padding:5px 10px; margin-top:6px;" onclick="cancelLiveDuelClick()">CANCEL</button>
      </div>`;
  } else if (st.status === 'creating') {
    statusHtml = `<div class="pvp-plate duel-wait duel-dots">Opening a room</div>`;
  } else if (st.status === 'joining') {
    statusHtml = `<div class="pvp-plate duel-wait"><span class="duel-dots">Joining room ${st.code || ''}</span>
        <button class="px-btn" style="font-size:13px; padding:5px 10px; margin-top:6px;" onclick="cancelLiveDuelClick()">CANCEL</button></div>`;
  } else if (st.status === 'starting') {
    statusHtml = `<div class="pvp-plate duel-wait">⚔️ Starting the duel...</div>`;
  } else if (st.status === 'error') {
    statusHtml = `<div class="pvp-plate duel-wait" style="color:var(--berry-d); font-weight:700;">⚠️ ${st.error || 'Something went wrong.'}</div>`;
  }
  const off = busy || st.status === 'waiting' ? 'disabled' : '';
  return `
    <div id="pvpList" class="fit-scroll">
      ${statusHtml || `<div class="pvp-plate pvp-rules">
        <span>⚔️ Both play your OWN board at the same time.</span>
        <span>💥 Your strikes, skills and ULT hit for real.</span>
        <span>❄ Freezes hold their strikes, big hits send junk.</span>
        <span>🏆 First one knocked out or overflowed loses.</span></div>
        <div class="pvp-note">No ELO change. Defeat: -2% current XP.</div>`}
    </div>
    <div class="pvp-scroll">
      <button class="px-btn btn-gold pvp-go" ${off} onclick="randomLiveDuelClick()">🎲 RANDOM MATCH</button>
      <div class="pvp-or">or play a friend with a room code</div>
      <div class="pvp-room">
        <button class="px-btn btn-berry" ${off} onclick="hostLiveDuelClick()">🏠 CREATE ROOM</button>
        <input id="duelCodeInput" class="px-input" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" />
        <button class="px-btn btn-sage" ${off} onclick="joinLiveDuelClick()">JOIN</button>
      </div>
    </div>`;
}

export function randomLiveDuelClick(): void {
  SFX.click();
  void randomLiveDuel();
}
export function hostLiveDuelClick(): void {
  SFX.click();
  void hostLiveDuel();
}
export function joinLiveDuelClick(): void {
  SFX.click();
  const v = (document.getElementById('duelCodeInput') as HTMLInputElement | null)?.value || '';
  if (v.replace(/[^a-z0-9]/gi, '').length !== 4) {
    showToast('Type the 4-letter room code from your friend.');
    return;
  }
  void joinLiveDuel(v);
}
export function cancelLiveDuelClick(): void {
  SFX.click();
  cancelLiveDuel();
}
