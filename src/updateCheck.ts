import { BUILD } from './version';
import { persistSave } from './state/saveStore';
import { AUTOPLAY_KEY } from './state/roster';

// Phone tabs and the home-screen app never reload by themselves, so players kept old builds for days.
// version.json is read (no-store) on start, every 3 min and whenever the tab comes back. When a newer build is
// live, one line runs through the strip under the game, which covers nothing, with a small REFRESH button
// (PATCH 249, user: the old banner lay on the HP bars; the player decides when). During a fight the strip stays quiet.
// Only the title screen updates by itself: there is nothing to lose there yet.
const IN_GAME = ['lobbyScreen', 'exploreScreen', 'pvpScreen', 'raidScreen', 'farmScreen'];
/** The line runs through this many times, then a short note stands still. */
const PASSES = 2, PX_PER_S = 62;
let live: { hash: string; patch?: number; note?: string } | null = null;

const current = (): string => document.querySelector('.screen.active')?.id ?? '';

function reload(auto: boolean): void {
  if (auto) {
    // loop guard: if the CDN still serves the old page, never reload more than twice for the same build
    const key = 'xmas_update_' + live?.hash, n = Number(sessionStorage.getItem(key) || 0);
    if (n >= 2) return;
    sessionStorage.setItem(key, String(n + 1));
  } else if (IN_GAME.includes(current())) sessionStorage.setItem(AUTOPLAY_KEY, '1'); // straight back to the village
  try { persistSave(); } catch { /* ignore */ }
  const u = new URL(location.href);
  u.searchParams.set('v', String(Date.now())); // bust any cached index.html
  location.replace(u.toString());
}

function build(strip: HTMLElement): void {
  const run = document.createElement('span'), line = document.createElement('b'), btn = document.createElement('button');
  run.className = 'up-run';
  btn.className = 'up-go';
  btn.type = 'button';
  btn.textContent = 'REFRESH';
  btn.setAttribute('aria-label', 'Refresh the game to get the new version');
  btn.onclick = () => { btn.disabled = true; btn.textContent = 'LOADING'; reload(false); };
  run.append(line);
  strip.prepend(run);
  strip.append(btn);
}

/** Called on every change of screen: shows the line everywhere except in a fight. */
export function syncUpdateLine(): void {
  const strip = document.getElementById('patchLabel');
  if (!live || !strip) return;
  const on = current() !== 'battleScreen' && current() !== 'titleScreen';
  if (strip.classList.contains('update') === on) return;
  if (!strip.querySelector('.up-go')) build(strip);
  strip.classList.toggle('update', on);
  window.dispatchEvent(new Event('resize')); // the strip is a little higher while it shows
  if (!on) return;
  const run = strip.querySelector<HTMLElement>('.up-run')!, line = run.querySelector('b')!;
  const rest = (): void => { line.textContent = 'NEW VERSION READY'; line.className = ''; };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { rest(); return; }
  line.className = '';
  line.textContent = `NEW VERSION READY${live.patch ? ` - PATCH ${live.patch}` : ''}${live.note ? `: ${live.note}` : ''}. Your hero is saved. Press REFRESH whenever you like.`;
  const from = run.clientWidth, way = from + line.offsetWidth;
  line.style.setProperty('--from', from + 'px');
  line.style.setProperty('--to', -line.offsetWidth + 'px');
  line.style.animationDuration = (way / PX_PER_S).toFixed(1) + 's';
  line.style.animationIterationCount = String(PASSES);
  line.onanimationend = rest;
  line.className = 'go';
}

async function check(): Promise<void> {
  if (BUILD === 'dev') return;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    if (typeof v?.hash !== 'string' || v.hash === BUILD) return;
    live = { hash: v.hash, patch: Number(v.patch) || undefined, note: typeof v.note === 'string' ? v.note.slice(0, 90) : undefined };
    syncUpdateLine();
  } catch { /* offline: try later */ }
}

export function startUpdateCheck(): void {
  void check();
  setInterval(() => void check(), 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
  setInterval(() => { if (live && current() === 'titleScreen' && !document.body.classList.contains('overlay-modal-open')) reload(true); }, 1500);
}
