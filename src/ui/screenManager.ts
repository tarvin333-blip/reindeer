import { playBgm, SFX, startPrelude, stopPrelude, syncBgmMute } from '../audio/sfx';
import { drawPixelIcon, hydrateAllIcons } from '../graphics/pixelPrimitives';
import { persistSave, save } from '../state/saveStore';
import { clearTutorialSpotlight } from './tutorialSpotlight';

export type ScreenId =
  | 'titleScreen'
  | 'charCreateScreen'
  | 'classSelectScreen'
  | 'lobbyScreen'
  | 'worldMapScreen'
  | 'pvpScreen'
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
  t.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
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
    tTxt.textContent = save.muted ? 'เสียง: ปิด' : 'เสียง: เปิด';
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
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
  if (id !== 'titleScreen') stopPrelude();
  if (id === 'titleScreen') {
    playBgm('intro');
  } else if (id === 'classSelectScreen' || id === 'lobbyScreen') {
    playBgm('main');
  }

  const renderFn = screenRenderers.get(id);
  if (renderFn) renderFn();
  hydrateAllIcons();
}
