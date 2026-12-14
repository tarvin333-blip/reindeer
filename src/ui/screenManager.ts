import { playBgm, SFX, startPrelude, stopPrelude, syncBgmMute } from '../audio/sfx';
import { drawPixelIcon, hydrateAllIcons } from '../graphics/pixelPrimitives';
import { hasChosenAdultMode, isAdultMode, persistSave, save, setAdultMode } from '../state/saveStore';
import { runLoading } from './loadingScreen';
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

export function updateAdultModeButtons(): void {
  const on = isAdultMode();
  const tBtn = document.getElementById('titleAdultBtn');
  if (tBtn) {
    tBtn.textContent = on ? '🔞 โหมด 18+: เปิด (คัตอินเต็มรูปแบบ)' : '🛡️ โหมด 18+: ปิด (ปลอดภัย)';
    tBtn.className = `px-btn ${on ? 'btn-berry' : ''}`;
  }
  const lBtn = document.getElementById('lobbyAdultBtn');
  if (lBtn) {
    lBtn.textContent = on ? '18+' : 'SFW';
    lBtn.className = `px-btn ${on ? 'btn-berry' : ''}`;
    lBtn.title = on ? 'โหมด 18+ เปิดอยู่ (คลิกเพื่อปิด)' : 'โหมด 18+ ปิดอยู่ (คลิกเพื่อเปิด)';
  }
}

export function toggleAdultMode(): void {
  SFX.click();
  const next = !isAdultMode();
  setAdultMode(next);
  updateAdultModeButtons();
  showToast(next ? '🔞 เปิดโหมด 18+ แล้ว (แสดงคัตอิน Armor-Break)' : '🛡️ ปิดโหมด 18+ แล้ว (ซ่อนคัตอินโป๊เปลือยทั้งหมด)');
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
  showToast(enabled ? '🔞 เปิดโหมด 18+ แล้ว (เปลี่ยนได้ตลอดที่หน้าแรก/แคมป์)' : '🛡️ เข้าเล่นโหมดปกติ (ปิดคัตอิน 18+ ทั้งหมด)');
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
  updateAdultModeButtons();
  hydrateAllIcons();
}

export function enterLobbyWithPreload(onEntered?: () => void): void {
  const base = import.meta.env.BASE_URL;
  runLoading(
    {
      label: 'กำลังเตรียมหมู่บ้านเรนเดียร์...',
      images: [
        `${base}assets/maps/camp_bg.png`,
        `${base}assets/npcs/cabin.png`,
        `${base}assets/npcs/shop.png`,
        `${base}assets/npcs/forge.png`,
        `${base}assets/npcs/tavern.png`,
        `${base}assets/portraits/${save.classId || 'striker'}.png`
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
