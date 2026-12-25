/**
 * BOSS RAID screen (PATCH 231): pick a guardian, then a friend's room code or a random partner.
 * One canvas (2 CSS px per art pixel, ~10 fps, asleep when hidden) shows the boss in its own hall with both heroes.
 */
import { SFX } from '../audio/sfx';
import { cancelRaid, hostRaid, joinRaid, onRaidLobbyChange, raidLobby, randomRaid } from '../battle/coopRaid';
import type { Difficulty } from '../data/difficulty';
import { HELP, HELP_MIN, raidOpen, raidStage, RAID_DAILY, type HelpColor } from '../data/raid';
import type { ClassId } from '../data/racesAndClasses';
import { ZONE_COUNT } from '../data/realms';
import { arenaPath, paintScene } from '../graphics/arenaArt';
import { bossSheetPath, preloadSprite } from '../graphics/assetLoader';
import { drawChibi, isChibi } from '../graphics/chibiBoss';
import { mapHeroFrame, mapHeroPath } from '../graphics/heroSprites';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { persistSave, save } from '../state/saveStore';
import { isCampQuestLocked } from './lobbyScreen';
import { showScreen, showToast } from './screenManager';
import { challenge, isHere, registerInvite } from '../online/world';

let zone = 0, diff: Difficulty = 'normal', timer = 0;
/** a hero from the village I am about to invite (PATCH 273) */
let guest: { id: string; name: string } | null = null;
export function inviteToRaid(id: string, name: string): void {
  if (!isHere(id)) { showToast(`${name} just left the village.`); return; }
  openRaid();
  guest = { id, name };
  if (isShown()) renderRaidScreen();
}
async function sendInvite(): Promise<void> {
  const g = guest;
  if (!g) return;
  persistSave();
  await hostRaid(zone, diff);
  const code = raidLobby().code;
  if (raidLobby().status !== 'waiting' || !code) return;
  if (!isHere(g.id) || !await challenge(g.id, code, true)) { showToast(`${g.name} left the village. Your room stays open.`); return; }
  showToast(`🤝 ${g.name} got your invitation!`);
}
const muted = new Map<string, number>();
registerInvite(ch => {
  const box = document.getElementById('visitorModal'), body = document.getElementById('visitorModalBody');
  if (!box || !body || !document.getElementById('lobbyScreen')?.classList.contains('active') || isCampQuestLocked()) return;
  if ((muted.get(ch.from) || 0) > Date.now()) return;
  SFX.win();
  // in the middle of something: the code alone is enough
  if (document.querySelector('.modal-bg.open') || document.getElementById('campDrawer')?.classList.contains('open')) { showToast(`🤝 ${ch.name} invites you to a boss raid! Code ${ch.code}`); return; }
  body.innerHTML = `<div class="px-inset" style="padding:10px; font-size:16px; line-height:1.4; text-align:center;"><b>${ch.name}</b> invites you to a <b>BOSS RAID</b>!<br><span style="font-size:14px;">You both fight the same boss. Losing costs nothing.</span></div>
    <div style="display:flex; gap:6px;"><button class="px-btn btn-gold" data-yes style="flex:1; font-size:15.5px; padding:8px 6px;">🤝 JOIN</button><button class="px-btn" data-no style="flex:1; font-size:15.5px; padding:8px 6px;">NOT NOW</button></div>`;
  const shut = (): void => { box.classList.remove('open'); };
  body.querySelector<HTMLButtonElement>('[data-yes]')!.onclick = () => { shut(); openRaid(); void joinRaid(ch.code); };
  body.querySelector<HTMLButtonElement>('[data-no]')!.onclick = () => { SFX.click(); shut(); muted.set(ch.from, Date.now() + 5 * 60_000); };
  box.classList.add('open');
});
const bossCv = document.createElement('canvas');
const shade = document.createElement('canvas');
shade.width = shade.height = 32;
const isShown = () => !!document.getElementById('raidScreen')?.classList.contains('active');

function furthest(): number {
  let z = 1;
  while (z < ZONE_COUNT && raidOpen(save, z + 1, 'normal')) z++;
  return z;
}
export function openRaid(): void {
  if (isCampQuestLocked()) { SFX.deny(); showToast('🔒 Finish the village training quests first!'); return; }
  SFX.open();
  if (!zone || !raidOpen(save, zone, diff)) { zone = furthest(); diff = 'normal'; }
  void preloadSprite(bossSheetPath());
  void preloadSprite(mapHeroPath(save.classId) ?? '');
  guest = null;
  showScreen('raidScreen');
}
export function closeRaid(): void {
  SFX.close();
  cancelRaid();
  showScreen('lobbyScreen');
}

const paidToday = (): number => (save.raidDay?.d === new Date().toISOString().slice(0, 10) ? save.raidDay.n : 0);

function draw(): void {
  const el = document.getElementById('raidRing') as HTMLCanvasElement | null;
  if (!el || !isShown()) { clearInterval(timer); timer = 0; return; }
  const w = Math.round(el.clientWidth / 2), h = Math.round(el.clientHeight / 2), t = performance.now() / 1000;
  if (!w || !h) return;
  if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
  const c = el.getContext('2d')!, stage = raidStage(zone, diff), floor = h - 12;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#241d45'; c.fillRect(0, 0, w, h);
  paintScene(c, stage, w, h);
  // the hall is dim, so the fighters stand out
  c.fillStyle = 'rgba(16, 12, 37, 0.28)'; c.fillRect(0, 0, w, h);
  const shadow = (x: number, r: number) => {
    c.fillStyle = 'rgba(12, 10, 34, 0.5)';
    c.fillRect(x - r + 2, floor - 2, r * 2 - 4, 1); c.fillRect(x - r, floor - 1, r * 2, 2); c.fillRect(x - r + 2, floor + 1, r * 2 - 4, 1);
  };
  const st = raidLobby().status, seeking = st !== 'idle' && st !== 'error';
  const hero = (cls: ClassId, x: number, dark: boolean) => {
    const f = mapHeroFrame(false, 0, t + x * 0.037, dark ? cls : undefined);
    if (!f) return;
    shadow(x, 11);
    let src: CanvasImageSource = f;
    if (dark) {
      const s = shade.getContext('2d')!;
      s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, 32, 32); s.drawImage(f, 0, 0);
      s.globalCompositeOperation = 'source-in'; s.fillStyle = '#15163c'; s.fillRect(0, 0, 32, 32);
      src = shade;
    }
    const pad = dark ? 0 : f.width - 32;
    c.drawImage(src, x - 16 - pad / 2, floor - 31 - pad);
  };
  const left = Math.max(20, Math.round(w * 0.14)), mate = left + 34;
  const all: ClassId[] = ['cleric', 'vanguard', 'frost', 'archer', 'scythe', 'striker'];
  hero(all[Math.floor(t * (seeking ? 4 : 0.5)) % all.length], mate, true);
  c.fillStyle = '#ffd98a';
  ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'].forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') c.fillRect(mate - 5 + i * 2, floor - 24 + j * 2, 2, 2); }));
  hero(save.classId, left, false);
  if (isChibi(stage)) {
    drawChibi(bossCv, stage.type, 0, false);
    const x = Math.round(w * 0.76), s = 1; // one art pixel per art pixel, like the heroes
    shadow(x, 19);
    c.drawImage(bossCv, Math.round(x - bossCv.width * s / 2), floor - bossCv.height + 2);
  }
}

export function renderRaidScreen(): void {
  const body = document.getElementById('raidBody');
  if (!body) return;
  if (!zone) zone = furthest();
  const stage = raidStage(zone, diff), st = raidLobby(), left = Math.max(0, RAID_DAILY - paidToday());
  void preloadSprite(arenaPath(stage, false));
  const busy = st.status !== 'idle' && st.status !== 'error';
  const typed = (document.getElementById('raidCodeInput') as HTMLInputElement | null)?.value ?? '';
  const max = furthest(), off = busy ? 'disabled' : '';
  const mode = (d: Difficulty) => `<button class="${diff === d ? 'on' : ''}" ${busy || !raidOpen(save, zone, d) ? 'disabled' : ''} onclick="raidAct('${d}')">${d.toUpperCase()}</button>`;
  const cancel = '<button class="px-btn" onclick="raidAct(\'cancel\')">CANCEL</button>';
  const wait: Record<string, string> = {
    creating: '<div class="duel-dots">Opening a room</div>',
    waiting: `<div>${guest ? `Invitation sent to ${guest.name}. Your room code:` : 'ROOM CODE: tell your friend'}</div><div class="duel-code">${st.code}</div><div class="duel-dots">Waiting for ${guest ? guest.name : 'your friend'}</div>${cancel}`,
    searching: `<div class="duel-dots">🎲 Looking for a partner</div><small>Keep this screen open. If somebody is already waiting, you join their boss.</small>${cancel}`,
    joining: `<div class="duel-dots">Joining the room</div>${cancel}`,
    starting: '<div>⚔️ Here we go!</div>',
    error: `<div class="bad">⚠️ ${st.error || 'Something went wrong.'}</div>`
  };
  body.innerHTML = `
    <div class="raid-pick">
      <button class="px-btn btn-gold" ${busy || zone <= 1 ? 'disabled' : ''} aria-label="Previous boss" onclick="raidAct('prev')">&lt;</button>
      <div class="pvp-plate"><b>${stage.boss}</b><span>ZONE ${zone} · HP ${stage.hp.toLocaleString('en-US')}</span></div>
      <button class="px-btn btn-gold" ${busy || zone >= max ? 'disabled' : ''} aria-label="Next boss" onclick="raidAct('next')">&gt;</button>
    </div>
    ${save.hardUnlocked ? `<div class="raid-modes">${mode('normal')}${mode('hard')}${mode('hell')}</div>` : ''}
    <div class="fit-scroll">
      ${wait[st.status] ? `<div class="pvp-plate raid-wait">${wait[st.status]}</div>` : ''}
      ${busy ? '' : `<div class="pvp-plate raid-help"><b>Break ${HELP_MIN}+ blocks at once to help:</b>
        ${(Object.keys(HELP) as HelpColor[]).map(k => `<span class="h-${k}"><i>${HELP[k].icon}</i><b>${HELP[k].color}</b> ${HELP[k].what}</span>`).join('')}
        <span><i>💔</i><b>DOWN?</b> your partner breaks blocks to wake you</span>
        <span><i>🔒</i><b>TEAM LOCK</b> both break their own colour</span>
        <span><i>⚡</i><b>DUO FINISH</b> two ULTs within 12 seconds</span></div>`}
    </div>
    <div class="pvp-scroll">
      <div class="raid-pay">${left ? `Full rewards left today: <b>${left}/${RAID_DAILY}</b>` : 'Today\'s full rewards are used up'} · losing costs nothing</div>
      ${guest ? `<button class="px-btn btn-gold pvp-go" ${off} onclick="raidAct('invite')">🤝 INVITE ${guest.name}</button>` : ''}
      <button class="px-btn ${guest ? '' : 'btn-gold'} pvp-go" ${off} onclick="raidAct('random')">🎲 RANDOM PARTNER</button>
      <div class="pvp-room">
        <button class="px-btn btn-berry" ${off} onclick="raidAct('host')">🏠 CREATE ROOM</button>
        <input id="raidCodeInput" class="px-input" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" aria-label="Room code" />
        <button class="px-btn btn-sage" ${off} onclick="raidAct('join')">JOIN</button>
      </div>
    </div>`;
  (document.getElementById('raidCodeInput') as HTMLInputElement).value = typed;
  draw();
  if (!timer) timer = window.setInterval(draw, 100);
  hydrateAllIcons();
}
onRaidLobbyChange(() => { if (isShown()) renderRaidScreen(); });

export function raidAct(a: string): void {
  SFX.click();
  if (a === 'cancel') { cancelRaid(); return; }
  if (a === 'invite') { void sendInvite(); return; }
  if (a === 'random' || a === 'host') { persistSave(); void (a === 'host' ? hostRaid : randomRaid)(zone, diff); return; }
  if (a === 'join') {
    const v = ((document.getElementById('raidCodeInput') as HTMLInputElement | null)?.value || '').replace(/[^a-z0-9]/gi, '');
    if (v.length !== 4) showToast('Type the 4-letter room code from your friend.');
    else void joinRaid(v);
    return;
  }
  if (a === 'prev' || a === 'next') {
    zone = Math.max(1, Math.min(furthest(), zone + (a === 'next' ? 1 : -1)));
    if (!raidOpen(save, zone, diff)) diff = 'normal';
  } else if (raidOpen(save, zone, a as Difficulty)) diff = a as Difficulty;
  renderRaidScreen();
}
