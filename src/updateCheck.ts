import { BUILD } from './version';
import { persistSave } from './state/saveStore';

// Players keep old builds for days (phone tabs never reload, home-screen app). Poll version.json
// (no-store) on start, every 3 min and whenever the tab comes back; when a newer build is live,
// reload — but only on a safe screen (title / lobby / class select), never mid-battle or in the Wilds.
const SAFE = ['titleScreen', 'lobbyScreen', 'classSelectScreen'];
let pending = false;
let pendingAt = 0;

function onSafeScreen(): boolean {
  const a = document.querySelector('.screen.active');
  if (!a || !SAFE.includes(a.id)) return false;
  if (document.getElementById('campDrawer')?.classList.contains('open')) return false; // shopping / cabin open
  return a.id === 'titleScreen' || !document.body.classList.contains('overlay-modal-open');
}

function reloadNow(): void {
  // loop guard: if the CDN is still serving the old page, don't reload more than twice per tab
  const n = Number(sessionStorage.getItem('xmas_update_reloads') || 0);
  if (n >= 2) return;
  sessionStorage.setItem('xmas_update_reloads', String(n + 1));
  try { persistSave(); } catch { /* ignore */ }
  const u = new URL(location.href);
  u.searchParams.set('v', String(Date.now())); // bust any cached index.html
  location.replace(u.toString());
}

function showBanner(): void {
  if (document.getElementById('updateBanner')) return;
  const el = document.createElement('div');
  el.id = 'updateBanner';
  el.textContent = 'NEW VERSION! It installs when you return to the village (tap to update now).';
  el.onclick = reloadNow;
  document.body.appendChild(el);
}

async function check(): Promise<void> {
  if (BUILD === 'dev' || pending) return;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const { hash } = await r.json();
    if (hash && hash !== BUILD) { pending = true; pendingAt = Date.now(); showBanner(); }
  } catch { /* offline: try later */ }
}

export function startUpdateCheck(): void {
  check();
  setInterval(check, 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(() => { if (pending && Date.now() - pendingAt > 4000 && onSafeScreen()) reloadNow(); }, 1500);
}
