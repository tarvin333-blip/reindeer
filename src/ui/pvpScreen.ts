import { SFX } from '../audio/sfx';
import { startPvpBattle } from '../battle/battleController';
import { CLASSES } from '../data/racesAndClasses';
import { getUnitById } from '../data/units';
import { drawHero24 } from '../graphics/heroRenderer';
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

type PvpTab = 'hof' | 'match' | 'defense';
type HofSort = 'rating' | 'power';

let activeTab: PvpTab = 'hof';
let hofSort: HofSort = 'rating';
let showServerCfg = false;

export function openPvpArena(): void {
  if (isCampQuestLocked()) {
    SFX.click();
    showToast('🔒 ทำภารกิจฝึกหัดในหมู่บ้าน (จัดเด็ค → ซื้อยูนิต → อัปยูนิต) ให้ครบก่อนเข้าลาน PvP นะ!');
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
    showToast(pvpState.mode !== 'local' ? 'อัปเดต Hall of Fame จากเซิฟเวอร์แล้ว!' : 'อัปเดตอันดับล่าสุดแล้ว!');
  });
}

export function uploadMyPvpDefense(): void {
  SFX.craft();
  void publishMyDefenseProfile().then(res => {
    renderPvpScreen();
    if (res.online) {
      showToast('☁️ อัปโหลดตัวละครขึ้นเซิฟเวอร์สำเร็จ!');
    } else if (res.error) {
      showToast(`บันทึกในเครื่องแล้ว (เซิฟเวอร์: ${res.error})`);
    } else {
      showToast('อัปเดตทีมป้องกันใน Hall of Fame แล้ว!');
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
      showToast('Firebase URL ต้องขึ้นต้นด้วย https://...firebasedatabase.app หรือ firebaseio.com');
      return;
    }
  }
  if (urlEl && keyEl) {
    const ok = saveSupabaseConfig(urlEl.value, keyEl.value);
    if (!ok) {
      showToast('กรุณากรอก Supabase URL และ Anon Key ให้ถูกต้อง (หรือปล่อยว่างถ้าใช้ Firebase)');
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
          ? '🟢 เชื่อมต่อ Firebase สำเร็จ!'
          : pvpState.mode === 'supabase'
            ? '🟢 เชื่อมต่อ Supabase สำเร็จ!'
            : 'สลับกลับโหมดจำลองเซิฟเวอร์แล้ว'
      );
    });
}

export function challengePvpById(profileId: string): void {
  const opp = pvpState.profiles.find(p => p.id === profileId);
  if (!opp) return;
  const me = buildLocalPlayerProfile();
  if (opp.id === me.id) {
    showToast('ไม่สามารถท้าดวลตัวเองได้!');
    return;
  }
  startPvpBattle(opp);
}

function formatSyncTime(ts: number): string {
  if (!ts) return 'ยังไม่ซิงค์';
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 5) return 'เมื่อสักครู่';
  if (sec < 60) return `${sec} วิที่แล้ว`;
  const min = Math.floor(sec / 60);
  return `${min} นาทีที่แล้ว`;
}

function renderAvatarLater(canvasId: string, p: PvpHeroProfile, flip = false): void {
  drawHero24(document.getElementById(canvasId) as HTMLCanvasElement | null, {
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
        ? '<span style="color:var(--sage-d);">🟢 ออนไลน์ Firebase (ซิงค์เมื่อมีเปลี่ยนแปลง)</span>'
        : pvpState.mode === 'supabase'
          ? '<span style="color:var(--sage-d);">🟢 ออนไลน์ Supabase (ซิงค์เมื่อมีเปลี่ยนแปลง)</span>'
          : '<span style="color:var(--gold-d);">🏠 โหมดจำลองเซิฟ (พร้อมเชื่อม Firebase)</span>';
    statusBar.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
        <span style="font-size:10px; font-weight:700;">${modeLabel}</span>
        <span style="font-size:9.5px; color:var(--ink-muted);">อัปเดต: ${pvpState.isSyncing ? 'กำลังซิงค์...' : formatSyncTime(pvpState.lastSyncedAt)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; font-size:10.5px; font-weight:700;">
        <span>อันดับของคุณ: <b style="color:var(--berry-d);">#${myRank || 1}</b> • พลัง <b>${me.powerScore}</b></span>
        <span>ชนะ <b style="color:var(--sage-d);">${me.wins}</b> / แพ้ <b style="color:var(--berry-d);">${me.losses}</b></span>
      </div>
    `;
  }

  const tabsEl = document.getElementById('pvpTabs');
  if (tabsEl) {
    tabsEl.innerHTML = `
      <button class="px-btn ${activeTab === 'hof' ? 'btn-gold' : ''}" style="flex:1; font-size:10.5px; padding:6px 4px;" onclick="setPvpTab('hof')">🏆 Hall of Fame</button>
      <button class="px-btn ${activeTab === 'match' ? 'btn-berry' : ''}" style="flex:1; font-size:10.5px; padding:6px 4px;" onclick="setPvpTab('match')">⚔️ จับคู่ท้าดวล</button>
      <button class="px-btn ${activeTab === 'defense' ? 'btn-sage' : ''}" style="flex:1; font-size:10.5px; padding:6px 4px;" onclick="setPvpTab('defense')">🪪 ทีมป้องกัน</button>
    `;
  }

  const body = document.getElementById('pvpBody');
  if (!body) return;

  const avatarJobs: Array<{ id: string; profile: PvpHeroProfile; flip?: boolean }> = [];

  if (activeTab === 'hof') {
    const displayList =
      hofSort === 'power'
        ? [...list].sort((a, b) => b.powerScore - a.powerScore || b.rating - a.rating)
        : sortedByRating;

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:6px;">
        <span style="font-size:10.5px; font-weight:700; color:var(--ink-muted);">ทำเนียบยอดนักรบ (${displayList.length} คน)</span>
        <div style="display:flex; gap:4px;">
          <button class="px-btn ${hofSort === 'rating' ? 'btn-gold' : ''}" style="font-size:9.5px; padding:3px 6px;" onclick="setHofSort('rating')">เรียง ELO</button>
          <button class="px-btn ${hofSort === 'power' ? 'btn-gold' : ''}" style="font-size:9.5px; padding:3px 6px;" onclick="setHofSort('power')">เรียงพลัง</button>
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
                  <span style="font-size:11.5px; font-weight:700; color:var(--ink);">${p.name}</span>
                  ${isMe ? '<span class="pvp-tag-me">YOU</span>' : p.isBot ? '<span class="pvp-tag-bot">RIVAL AI</span>' : '<span class="pvp-tag-real">PLAYER</span>'}
                </div>
                <div style="font-size:9.5px; color:var(--ink-muted);">LV.${p.level} ${cls.en} • พลัง ${p.powerScore} • ★${p.starsTotal}</div>
                <div style="font-size:10px; font-weight:700; color:var(--gold-d);">🏆 ELO ${p.rating} <span style="color:var(--ink-muted); font-weight:600;">(${p.wins}W-${p.losses}L)</span></div>
              </div>
              ${
                isMe
                  ? `<span style="font-size:10px; font-weight:700; color:var(--sage-d); padding:0 4px;">อันดับ ${rank}</span>`
                  : `<button class="px-btn btn-berry" style="font-size:10px; padding:5px 8px; flex-direction:column; gap:1px;" onclick="challengePvpById('${p.id}')">
                      <span>⚔️ ท้าดวล</span>
                      <span style="font-size:8.5px; opacity:0.9;">+${winGain} ELO</span>
                    </button>`
              }
            </div>`;
          })
          .join('')}
      </div>
    `;
  } else if (activeTab === 'match') {
    const picks = pickMatchmakingOpponents(list, me.id, me.rating);
    const tierLabels = ['🟢 คู่แข่งใกล้เคียง', '🟡 คู่ปรับสูสี', '🔴 ยอดฝีมือท้าทาย'];

    body.innerHTML = `
      <div class="px-inset" style="padding:7px 9px; font-size:10.5px; line-height:1.45; margin-bottom:8px;">
        <b>⚔️ ระบบต่อสู้ PvP ออนไลน์ (Fair Deck AI):</b> คู่แข่งจะใช้ <b>สกิลยูนิตจริง 5 ตัวในเด็คของเจ้าของ</b> จำลองคอมโบระเบิด + ส่งบล็อกกวนใส่กระดานเรา! ชนะรับ <b>ELO + เหรียญ + เพชร</b>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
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
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; font-weight:700;">
                <span>${tierLabels[idx] || '⚔️ คู่แข่ง'}</span>
                <span style="color:var(--gold-d);">🏆 ELO ${p.rating}</span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <div class="px-surface" style="padding:3px; background-color:var(--stage-slate);">
                  <canvas id="${cid}" class="px sp-24-2x" width="24" height="24"></canvas>
                </div>
                <div style="flex:1; min-width:0;">
                  <div style="font-size:12.5px; font-weight:700;">${p.name} ${p.isBot ? '<span class="pvp-tag-bot">RIVAL AI</span>' : '<span class="pvp-tag-real">PLAYER</span>'}</div>
                  <div style="font-size:10px; color:var(--ink-muted);">LV.${p.level} ${cls.th} • พลัง ${p.powerScore}</div>
                  <div style="font-size:10px; font-weight:700; color:var(--sage-d);">รางวัลชนะ: +${winGain} ELO • +${rewardCoins}G${rewardGems ? ' • +1 เพชร' : ''}</div>
                </div>
              </div>
              <div style="font-size:9px; color:var(--ink-muted); background:rgba(67,57,79,0.08); padding:3px 6px;">🎴 เด็ค: ${deckNames}</div>
              <button class="px-btn btn-berry" style="width:100%; font-size:12px; padding:7px;" onclick="challengePvpById('${p.id}')">
                ⚔️ ท้าดวล ${p.name}!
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
            <div style="font-size:13px; font-weight:700;">${me.name} (LV.${me.level})</div>
            <div style="font-size:10.5px; color:var(--berry-d); font-weight:700;">${cls.en} — ${cls.th}</div>
            <div style="font-size:10px; color:var(--ink-muted);">HP ${me.stats.maxHp} • ATK ${me.stats.atk} • DEF ${me.stats.def} • SPD ${me.stats.spd}</div>
            <div style="font-size:10.5px; font-weight:700; color:var(--gold-d); margin-top:2px;">พลังรวม: ${me.powerScore} • ELO ${me.rating}</div>
          </div>
        </div>
        <div style="font-size:9.5px; color:var(--ink); background:rgba(67,57,79,0.08); padding:4px 6px;">🎴 <b>เด็คป้องกันของคุณ:</b> ${myDeckNames}</div>
        <div class="px-inset" style="padding:7px; font-size:10px; color:var(--ink-muted); line-height:1.45;">
          เมื่อคุณอัปเกรดของหรือยูนิตในแคมป์ กดปุ่มด้านล่างเพื่ออัปเดตตัวละครป้องกันให้ผู้เล่นคนอื่นในเซิฟเวอร์ได้ท้าดวล (ระบบจะอัปเดตให้อัตโนมัติหลังจบทุกแมตช์ PvP เช่นกัน)
        </div>
        <button class="px-btn btn-sage" style="width:100%; font-size:12px; padding:8px;" onclick="uploadMyPvpDefense()">
          ☁️ อัปโหลดตัวละครป้องกันขึ้นเซิฟเวอร์
        </button>
      </div>

      <div class="px-panel" style="padding:9px; margin-top:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11px; font-weight:700;">🔥 ตั้งค่าเซิฟเวอร์ออนไลน์ (Firebase / Supabase)</span>
          <button class="px-btn" style="font-size:9.5px; padding:3px 7px;" onclick="togglePvpServerConfig()">${showServerCfg ? 'ซ่อน' : 'ตั้งค่า'}</button>
        </div>
        <div style="font-size:9.5px; color:var(--ink-muted); margin-top:3px;">
          สถานะ: <b>${fb ? '🔥 Firebase (' + fb.dbUrl.replace('https://', '').slice(0, 26) + '...)' : cfg ? 'Supabase (' + cfg.url.replace('https://', '').slice(0, 24) + '...)' : 'โหมดจำลองเซิฟเวอร์'}</b>
        </div>
        ${
          showServerCfg
            ? `<div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
                <label style="font-size:9.5px; font-weight:700; color:var(--berry-d);">🔥 Firebase Realtime Database URL (แนะนำ — ใส่แค่ช่องเดียว!)</label>
                <input id="pvpFirebaseUrl" class="px-input" placeholder="https://your-app-default-rtdb.asia-southeast1.firebasedatabase.app" value="${fb?.dbUrl || ''}" />
                <label style="font-size:9.5px; font-weight:700; color:var(--ink-muted); margin-top:2px;">หรือ Supabase (ถ้าไม่ใช้ Firebase)</label>
                <input id="pvpSupaUrl" class="px-input" placeholder="https://xxxxx.supabase.co" value="${cfg?.url || ''}" />
                <input id="pvpSupaKey" class="px-input" placeholder="Supabase Anon Public Key" value="${cfg?.anonKey || ''}" />
                <button class="px-btn btn-gold" style="width:100%; font-size:11px; padding:6px;" onclick="applyPvpServerConfig()">บันทึกและซิงค์เซิฟเวอร์</button>
              </div>`
            : ''
        }
      </div>
    `;
  }

  avatarJobs.forEach(j => renderAvatarLater(j.id, j.profile, j.flip));
  hydrateAllIcons();
}
