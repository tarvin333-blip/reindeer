import { gearLookSheets } from '../graphics/gearLook';
import { stopZoneAudio } from '../audio/zoneAudio';
import { playBgm, SFX, startPrelude, stopPrelude, syncBgmMute } from '../audio/sfx';
import { drawPixelIcon, hydrateAllIcons } from '../graphics/pixelPrimitives';
import { hasChosenAdultMode, isAdultMode, outing, persistSave, save, setAdultMode } from '../state/saveStore';
import { runLoading } from './loadingScreen';
import { syncUpdateLine } from '../updateCheck';
import { clearTutorialSpotlight } from './tutorialSpotlight';

export type ScreenId =
  | 'titleScreen'
  | 'heroSelectScreen'
  | 'charCreateScreen'
  | 'classSelectScreen'
  | 'lobbyScreen'
  | 'worldMapScreen'
  | 'exploreScreen'
  | 'pvpScreen'
  | 'raidScreen'
  | 'farmScreen'
  | 'battleScreen';

const screenRenderers = new Map<ScreenId, () => void>();
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function registerScreenRenderer(id: ScreenId, fn: () => void): void {
  screenRenderers.set(id, fn);
}

export function showToast(msg: string): void {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  // In a fight the message lies on the plank under the stage, never on the HP plates (PATCH 223)
  const bar = document.getElementById('heldInfoBar'), box = t.offsetParent as HTMLElement | null ?? t.parentElement;
  const fight = !!bar?.offsetHeight && !!box && !!document.getElementById('battleScreen')?.classList.contains('active');
  t.classList.toggle('in-battle', fight);
  // in the Wilds it lies on the map, beside the mini-map: HOME and HP stay free (PATCH 251)
  const map = document.getElementById('exViewport'), wilds = !fight && !!box && !!map?.offsetHeight && !!document.getElementById('exploreScreen')?.classList.contains('active');
  t.classList.toggle('in-wilds', wilds);
  t.style.top = '';
  if (fight || wilds) {
    const r = box!.getBoundingClientRect(), zoom = r.height / box!.offsetHeight || 1;
    t.style.top = `${Math.round(((fight ? bar! : map!).getBoundingClientRect().top - r.top) / zoom) + (wilds ? 8 : 0)}px`;
  }
  t.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), Math.max(2000, msg.length * 70)); // long ones need time to read
}

/** "Not now": the same line, with the sound of a refused tap. */
export function refuse(msg: string): void { SFX.deny(); showToast(msg); }

export function updateAdultModeButtons(): void {
  const on = isAdultMode();
  const tBtn = document.getElementById('titleAdultBtn');
  if (tBtn) {
    tBtn.textContent = on ? '🔞 18+ MODE: ON (full cut-ins)' : '🛡️ 18+ MODE: OFF (SAFE)';
    tBtn.className = `px-btn ${on ? 'btn-berry' : ''}`;
  }
  const lBtn = document.getElementById('lobbyAdultBtn');
  if (lBtn) {
    lBtn.textContent = on ? '18+' : 'SFW';
    lBtn.className = `px-btn ${on ? 'btn-berry' : ''}`;
    lBtn.title = on ? '18+ mode is ON (click to turn off)' : '18+ mode is OFF (click to turn on)';
  }
}

export function toggleAdultMode(): void {
  SFX.click();
  const next = !isAdultMode();
  setAdultMode(next);
  updateAdultModeButtons();
  showToast(next ? '🔞 18+ mode ON (Armor-Break cut-ins shown)' : '🛡️ 18+ mode OFF (all revealing cut-ins hidden)');
}

export function openAgeGateIfNeeded(): void {
  updateAdultModeButtons();
  if (hasChosenAdultMode()) return;
  document.getElementById('ageGateModal')?.classList.add('open');
}

export function selectAdultModeGate(enabled: boolean): void {
  SFX.click();
  setAdultMode(enabled);
  updateAdultModeButtons();
  document.getElementById('ageGateModal')?.classList.remove('open');
  showToast(enabled ? '🔞 18+ mode ON (change it any time in ⚙️ Settings)' : '🛡️ Normal mode (18+ cut-ins OFF)');
}

export function updateSoundIcons(): void {
  const icon = save.muted ? 'sound_off' : 'sound_on';
  const tIco = document.getElementById('titleSoundIco') as HTMLCanvasElement | null;
  const lIco = document.getElementById('lobbySoundIco') as HTMLCanvasElement | null;
  const tTxt = document.getElementById('titleSoundTxt');
  if (tIco) {
    tIco.setAttribute('data-icon', icon);
    drawPixelIcon(tIco, icon);
  }
  if (lIco) {
    lIco.setAttribute('data-icon', icon);
    drawPixelIcon(lIco, icon);
  }
  if (tTxt) {
    tTxt.textContent = save.muted ? 'SOUND: OFF' : 'SOUND: ON';
  }
}

export function toggleMute(): void {
  save.muted = !save.muted;
  persistSave();
  updateSoundIcons();
  syncBgmMute();
  if (save.muted) {
    stopPrelude();
  } else {
    SFX.click();
    if (document.getElementById('titleScreen')?.classList.contains('active')) {
      startPrelude();
    }
  }
}

export function showScreen(id: ScreenId): void {
  clearTutorialSpotlight();
  if (id === 'lobbyScreen') outing.ult = 0; // home: the ULT gauge empties
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
  if (id !== 'titleScreen') stopPrelude();
  if (id !== 'exploreScreen') stopZoneAudio();
  if (id === 'titleScreen') {
    playBgm('intro');
  } else if (id === 'classSelectScreen' || id === 'lobbyScreen' || id === 'raidScreen' || id === 'farmScreen') {
    playBgm('main');
  }

  const renderFn = screenRenderers.get(id);
  if (renderFn) renderFn();
  updateAdultModeButtons();
  hydrateAllIcons();
  syncUpdateLine();
}

export function enterLobbyWithPreload(onEntered?: () => void): void {
  const base = import.meta.env.BASE_URL;
  runLoading(
    {
      label: 'PREPARING REINDEER VILLAGE...',
      images: [
        ...gearLookSheets(),
        `${base}assets/maps/camp_bg.png`,
        ...['room_arena.webp', 'pvp_podium.png', 'pvp_vs.png'].map(f => `${base}assets/ui/${f}`),
        `${base}assets/npcs/cabin.png`,
        `${base}assets/npcs/shop.png`,
        `${base}assets/npcs/forge.png`,
        `${base}assets/npcs/tavern.png`,
        `${base}assets/portraits/${save.classId || 'striker'}.png`,
        // rooms and gear sheets the drawers show at once (PATCH 197)
        ...['room_cabin', 'room_shop', 'room_forge', 'room_tavern', 'room_gate', 'room_bag', 'room_quest', 'village_edge'].map(n => `${base}assets/ui/${n}.webp`),
        ...(save.farm ? ['land', 'build', 'decor'].map(n => n + (save.farm!.season && save.farm!.season !== 'winter' ? '-' + save.farm!.season : '')).concat('farm', 'wild', 'tufts').map(n => `${base}assets/farm/${n}.webp`) : []),
        ...['gear', 'sets', 'weapons', 'starter', 'goods', 'deep'].map(n => `${base}assets/winter/${n}.webp`)
      ],
      audio: ['audio/bgm_town.mp3'],
      sfxPack: true,
      minMs: 500
    },
    () => {
      showScreen('lobbyScreen');
      if (onEntered) onEntered();
    }
  );
}
