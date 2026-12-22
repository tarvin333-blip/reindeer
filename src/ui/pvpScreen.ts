import { SFX } from '../audio/sfx';
import { startPvpBattle } from '../battle/battleController';
import { cancelLiveDuel, getDuelLobbyState, hostLiveDuel, joinLiveDuel, randomLiveDuel, onDuelLobbyChange } from '../battle/liveDuel';
import { CLASSES } from '../data/racesAndClasses';
import { getUnitById } from '../data/units';
import { drawMenuHero } from '../graphics/heroSprites';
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
import { showScreen, showToast } from './screenManager';

type PvpTab = 'hof' | 'match' | 'defense' | 'live';
type HofSort = 'rating' | 'power';

let activeTab: PvpTab = 'hof';
let hofSort: HofSort = 'rating';
let showServerCfg = false;

export function openPvpArena(): void {
  if (isCampQuestLocked()) {
    SFX.click();
    showToast('🔒 Finish the village training quests (set deck → buy a unit → upgrade a unit) before entering the PvP arena!');
    return;
  }
  SFX.click();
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
    abStage: 0,
    flipX: flip
  });
}

export function renderPvpScreen(): void {
  const me = buildLocalPlayerProfile();
  const list = pvpState.profiles.length > 0 ? pvpState.profiles : [me];
  const sortedByRating = [...list].sort((a, b) => b.rating - a.rating || b.powerScore - a.powerScore);
  const myRank = sortedByRating.findIndex(p => p.id === me.id) + 1;

  const eloEl = document.getElementById('pvpMyElo');
  if (eloEl) eloEl.textContent = String(me.rating);

  const statusBar = document.getElementById('pvpStatusBar');
  if (statusBar) {
    const modeLabel =
      pvpState.mode === 'firebase'
        ? '<span style="color:var(--sage-d);">🟢 ONLINE Firebase (syncs on change)</span>'
        : pvpState.mode === 'supabase'
          ? '<span style="color:var(--sage-d);">🟢 ONLINE Supabase (syncs on change)</span>'
          : '<span style="color:var(--gold-d);">🏠 SIMULATED SERVER (ready for Firebase)</span>';
    statusBar.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
        <span style="font-size:13px; font-weight:700;">${modeLabel}</span>
        <span style="font-size:12.5px; color:var(--ink-muted);">UPDATED: ${pvpState.isSyncing ? 'syncing...' : formatSyncTime(pvpState.lastSyncedAt)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; font-size:13.5px; font-weight:700;">
        <span>YOUR RANK: <b style="color:var(--berry-d);">#${myRank || 1}</b> • POWER <b>${me.powerScore}</b></span>
        <span>WINS <b style="color:var(--sage-d);">${me.wins}</b> / LOSSES <b style="color:var(--berry-d);">${me.losses}</b></span>
      </div>
    `;
  }

  const tabsEl = document.getElementById('pvpTabs');
  if (tabsEl) {
    tabsEl.innerHTML = `
      <button class="px-btn ${activeTab === 'hof' ? 'btn-gold' : ''}" style="flex:1; font-size:13.5px; padding:6px 4px;" onclick="setPvpTab('hof')">🏆 Hall of Fame</button>
      <button class="px-btn ${activeTab === 'match' ? 'btn-berry' : ''}" style="flex:1; font-size:13.5px; padding:6px 4px;" onclick="setPvpTab('match')">⚔️ MATCHMAKING</button>
      <button class="px-btn ${activeTab === 'defense' ? 'btn-sage' : ''}" style="flex:1; font-size:13.5px; padding:6px 4px;" onclick="setPvpTab('defense')">🪪 DEFENSE</button>
      <button class="px-btn ${activeTab === 'live' ? 'btn-berry' : ''}" style="flex:1; font-size:13.5px; padding:6px 4px;" onclick="setPvpTab('live')">🔴 LIVE DUEL</button>
    `;
  }

  const body = document.getElementById('pvpBody');
  if (!body) return;

  const avatarJobs: Array<{ id: string; profile: PvpHeroProfile; flip?: boolean }> = [];

  if (activeTab === 'live') {
    body.innerHTML = liveDuelHtml();
  } else if (activeTab === 'hof') {
    const displayList =
      hofSort === 'power'
        ? [...list].sort((a, b) => b.powerScore - a.powerScore || b.rating - a.rating)
        : sortedByRating;

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:6px;">
        <span style="font-size:13.5px; font-weight:700; color:var(--ink-muted);">HALL OF FAME (${displayList.length} players)</span>
        <div style="display:flex; gap:4px;">
          <button class="px-btn ${hofSort === 'rating' ? 'btn-gold' : ''}" style="font-size:12.5px; padding:3px 6px;" onclick="setHofSort('rating')">SORT: ELO</button>
          <button class="px-btn ${hofSort === 'power' ? 'btn-gold' : ''}" style="font-size:12.5px; padding:3px 6px;" onclick="setHofSort('power')">SORT: POWER</button>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${displayList
          .slice(0, 25)
          .map((p, idx) => {
            const rank = idx + 1;
            const isMe = p.id === me.id;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            const cls = CLASSES[p.classId] || CLASSES.striker;
            const cid = `hofAv_${idx}`;
            avatarJobs.push({ id: cid, profile: p });
            const winGain = calcEloDelta(me.rating, p.rating, true);
            return `<div class="list-card ${isMe ? 'pvp-me-card' : ''}">
              <div class="pvp-rank-badge ${rank <= 3 ? 'top' : ''}">${medal}</div>
              <div class="px-surface" style="padding:2px; background-color:var(--stage-slate);">
                <canvas id="${cid}" class="px sp-24-2x" width="24" height="24"></canvas>
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                  <span style="font-size:15px; font-weight:700; color:var(--ink);">${p.name}</span>
                  ${isMe ? '<span class="pvp-tag-me">YOU</span>' : p.isBot ? '<span class="pvp-tag-bot">RIVAL AI</span>' : '<span class="pvp-tag-real">PLAYER</span>'}
                </div>
                <div style="font-size:12.5px; color:var(--ink-muted);">LV.${p.level} ${cls.en} • POWER ${p.powerScore} • ★${p.starsTotal}</div>
                <div style="font-size:13px; font-weight:700; color:var(--gold-d);">🏆 ELO ${p.rating} <span style="color:var(--ink-muted); font-weight:600;">(${p.wins}W-${p.losses}L)</span></div>
              </div>
              ${
                isMe
                  ? `<span style="font-size:13px; font-weight:700; color:var(--sage-d); padding:0 4px;">RANK ${rank}</span>`
                  : `<button class="px-btn btn-berry" style="font-size:13px; padding:5px 8px; flex-direction:column; gap:1px;" onclick="challengePvpById('${p.id}')">
                      <span>⚔️ CHALLENGE</span>
                      <span style="font-size:11px; opacity:0.9;">+${winGain} ELO · KO -5% XP</span>
                    </button>`
              }
            </div>`;
          })
          .join('')}
      </div>
    `;
  } else if (activeTab === 'match') {
    const picks = pickMatchmakingOpponents(list, me.id, me.rating);
    const tierLabels = ['🟢 Similar rival', '🟡 Close match', '🔴 Elite challenger'];

    body.innerHTML = `
      <div class="px-inset" style="padding:7px 9px; font-size:13.5px; line-height:1.45; margin-bottom:8px;">
        <b>⚔️ Online PvP (Fair Deck AI):</b> Rivals use the <b>real skills of the 5 units in their owner\'s deck</b> to simulate blast combos + send nuisance blocks to your board! Win to earn <b>ELO + coins + gems</b>. Defeat costs 5% current XP.
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${picks.length ? '' : '<div class="px-inset" style="padding:10px; font-size:14px; text-align:center; line-height:1.5;">No other heroes online yet.<br>Invite a friend, or try 🔴 LIVE DUEL > 🎲 RANDOM MATCH.</div>'}
        ${picks
          .map((p, idx) => {
            const cls = CLASSES[p.classId] || CLASSES.striker;
            const cid = `matchAv_${idx}`;
            avatarJobs.push({ id: cid, profile: p, flip: true });
            const winGain = calcEloDelta(me.rating, p.rating, true);
            const rewardCoins = 70 + p.level * 14;
            const rewardGems = p.rating >= me.rating ? 1 : 0;
            const deckNames = getProfileDeck(p)
              .map(uid => getUnitById(uid).name)
              .join(' • ');
            return `<div class="px-panel" style="padding:8px; display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; font-weight:700;">
                <span>${tierLabels[idx] || '⚔️ Rival'}</span>
                <span style="color:var(--gold-d);">🏆 ELO ${p.rating}</span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <div class="px-surface" style="padding:3px; background-color:var(--stage-slate);">
                  <canvas id="${cid}" class="px sp-24-2x" width="24" height="24"></canvas>
                </div>
                <div style="flex:1; min-width:0;">
                  <div style="font-size:16px; font-weight:700;">${p.name} ${p.isBot ? '<span class="pvp-tag-bot">RIVAL AI</span>' : '<span class="pvp-tag-real">PLAYER</span>'}</div>
                  <div style="font-size:13px; color:var(--ink-muted);">LV.${p.level} ${cls.th} • POWER ${p.powerScore}</div>
                  <div style="font-size:13px; font-weight:700; color:var(--sage-d);">WIN REWARD: +${winGain} ELO • +${rewardCoins}G${rewardGems ? ' • +1 gem' : ''}</div>
                </div>
              </div>
              <div style="font-size:11.5px; color:var(--ink-muted); background:rgba(67,57,79,0.08); padding:3px 6px;">🎴 DECK: ${deckNames}</div>
              <button class="px-btn btn-berry" style="width:100%; font-size:15.5px; padding:7px;" onclick="challengePvpById('${p.id}')">
                ⚔️ CHALLENGE ${p.name}!
              </button>
            </div>`;
          })
          .join('')}
      </div>
    `;
  } else {
    const cls = CLASSES[me.classId] || CLASSES.striker;
    const fb = getFirebaseConfig();
    const cfg = getSupabaseConfig();
    const myDeckNames = getProfileDeck(me)
      .map(uid => `${getUnitById(uid).name} (LV.${me.deckLevels?.[uid] || 1})`)
      .join(' • ');
    avatarJobs.push({ id: 'pvpMyDefCanvas', profile: me });
    body.innerHTML = `
      <div class="px-panel" style="padding:10px; display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <div class="px-surface" style="padding:4px; background-color:var(--stage-slate);">
            <canvas id="pvpMyDefCanvas" class="px sp-24-3x" width="24" height="24"></canvas>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:17px; font-weight:700;">${me.name} (LV.${me.level})</div>
            <div style="font-size:13.5px; color:var(--berry-d); font-weight:700;">${cls.en} — ${cls.th}</div>
            <div style="font-size:13px; color:var(--ink-muted);">HP ${me.stats.maxHp} • ATK ${me.stats.atk} • DEF ${me.stats.def} • SPD ${me.stats.spd}</div>
            <div style="font-size:13.5px; font-weight:700; color:var(--gold-d); margin-top:2px;">TOTAL POWER: ${me.powerScore} • ELO ${me.rating}</div>
          </div>
        </div>
        <div style="font-size:12.5px; color:var(--ink); background:rgba(67,57,79,0.08); padding:4px 6px;">🎴 <b>YOUR DEFENSE DECK:</b> ${myDeckNames}</div>
        <div class="px-inset" style="padding:7px; font-size:13px; color:var(--ink-muted); line-height:1.45;">
          After upgrading gear or units in camp, press the button below to update your defender so other players on the server can challenge it (it also updates automatically after every PvP match).
        </div>
        <button class="px-btn btn-sage" style="width:100%; font-size:15.5px; padding:8px;" onclick="uploadMyPvpDefense()">
          ☁️ UPLOAD DEFENDER TO SERVER
        </button>
      </div>

      <div class="px-panel" style="padding:9px; margin-top:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:14.5px; font-weight:700;">🔥 ONLINE SERVER SETUP (Firebase / Supabase)</span>
          <button class="px-btn" style="font-size:12.5px; padding:3px 7px;" onclick="togglePvpServerConfig()">${showServerCfg ? 'HIDE' : 'SETUP'}</button>
        </div>
        <div style="font-size:12.5px; color:var(--ink-muted); margin-top:3px;">
          STATUS: <b>${fb ? '🔥 Firebase (' + fb.dbUrl.replace('https://', '').slice(0, 26) + '...)' : cfg ? 'Supabase (' + cfg.url.replace('https://', '').slice(0, 24) + '...)' : 'Simulated server mode'}</b>
        </div>
        ${
          showServerCfg
            ? `<div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
                <label style="font-size:12.5px; font-weight:700; color:var(--berry-d);">🔥 Firebase Realtime Database URL (recommended — just one field!)</label>
                <input id="pvpFirebaseUrl" class="px-input" placeholder="https://your-app-default-rtdb.asia-southeast1.firebasedatabase.app" value="${fb?.dbUrl || ''}" />
                <label style="font-size:12.5px; font-weight:700; color:var(--ink-muted); margin-top:2px;">or Supabase (if not using Firebase)</label>
                <input id="pvpSupaUrl" class="px-input" placeholder="https://xxxxx.supabase.co" value="${cfg?.url || ''}" />
                <input id="pvpSupaKey" class="px-input" placeholder="Supabase Anon Public Key" value="${cfg?.anonKey || ''}" />
                <button class="px-btn btn-gold" style="width:100%; font-size:14.5px; padding:6px;" onclick="applyPvpServerConfig()">SAVE & SYNC SERVER</button>
              </div>`
            : ''
        }
      </div>
    `;
  }

  avatarJobs.forEach(j => renderAvatarLater(j.id, j.profile, j.flip));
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
    statusHtml = `<div class="px-inset duel-wait">
        <div style="font-size:13px; color:var(--ink-muted);">ROOM CODE — tell your friend:</div>
        <div class="duel-code">${st.code}</div>
        <div style="font-size:13px; color:var(--ink-muted);" class="duel-dots">Waiting for your friend to join</div>
        <button class="px-btn" style="font-size:13px; padding:5px 10px; margin-top:6px;" onclick="cancelLiveDuelClick()">CANCEL</button>
      </div>`;
  } else if (st.status === 'searching') {
    statusHtml = `<div class="px-inset duel-wait">
        <div class="duel-dots">🎲 Looking for an opponent</div>
        <div style="font-size:12.5px; color:var(--ink-muted);">Keep this screen open. Anyone who taps RANDOM MATCH joins you.</div>
        <button class="px-btn" style="font-size:13px; padding:5px 10px; margin-top:6px;" onclick="cancelLiveDuelClick()">CANCEL</button>
      </div>`;
  } else if (st.status === 'creating') {
    statusHtml = `<div class="px-inset duel-wait duel-dots">Opening a room</div>`;
  } else if (st.status === 'joining') {
    statusHtml = `<div class="px-inset duel-wait"><span class="duel-dots">Joining room ${st.code || ''}</span>
        <button class="px-btn" style="font-size:13px; padding:5px 10px; margin-top:6px;" onclick="cancelLiveDuelClick()">CANCEL</button></div>`;
  } else if (st.status === 'starting') {
    statusHtml = `<div class="px-inset duel-wait">⚔️ Starting the duel...</div>`;
  } else if (st.status === 'error') {
    statusHtml = `<div class="px-inset duel-wait" style="color:var(--berry-d); font-weight:700;">⚠️ ${st.error || 'Something went wrong.'}</div>`;
  }
  return `
    <div class="px-panel" style="padding:10px; display:flex; flex-direction:column; gap:8px;">
      <div style="font-size:16px; font-weight:700;">🔴 LIVE DUEL</div>
      <div style="font-size:13px; color:var(--ink-muted); line-height:1.45;">
        Both of you play your OWN board at the same time. Every strike, skill and ULT you land hits your opponent for real,
        your freezes hold their strikes, and big hits push junk onto their board. First one knocked out (or overflowed) loses.
        Defeat: -2% current XP. No ELO change.
      </div>
      ${statusHtml}
      <button class="px-btn btn-gold" style="width:100%; font-size:15.5px; padding:8px;" ${busy || st.status === 'waiting' ? 'disabled' : ''} onclick="randomLiveDuelClick()">🎲 RANDOM MATCH</button>
      <div style="font-size:12.5px; color:var(--ink-muted); text-align:center;">or play a friend with a room code</div>
      <button class="px-btn btn-berry" style="width:100%; font-size:15.5px; padding:8px;" ${busy || st.status === 'waiting' ? 'disabled' : ''} onclick="hostLiveDuelClick()">🏠 CREATE ROOM</button>
      <div style="display:flex; gap:6px; align-items:stretch;">
        <input id="duelCodeInput" class="px-input" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters"
          style="flex:1; text-transform:uppercase; letter-spacing:4px; font-size:18px; text-align:center;" />
        <button class="px-btn btn-sage" style="font-size:15px; padding:6px 12px;" ${busy || st.status === 'waiting' ? 'disabled' : ''} onclick="joinLiveDuelClick()">JOIN</button>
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
