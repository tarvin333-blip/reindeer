/**
 * Only the game opened or used LAST may write the save (PATCH 343, a friend lost progress on one phone).
 * A tab left open (a link tapped twice in a chat) still holds the old hero in memory: once another tab has
 * started, it never writes again, and reloads the moment the player comes back to it.
 */
const KEY = 'xmas_live_tab_v1';
const me = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function claimTab(): void {
  try { localStorage.setItem(KEY, me); } catch { /* ignore */ }
}

export function liveTab(): boolean {
  try {
    if (localStorage.getItem('xmas_duel_local_v1') === '1') return true; // two-tab duel test
    const owner = localStorage.getItem(KEY);
    return !owner || owner === me;
  } catch {
    return true;
  }
}

export function watchLiveTab(reload: () => void): void {
  let going = false;
  const check = (e: Event): void => {
    if (going || document.hidden || liveTab()) return;
    going = true;
    e.stopPropagation(); // the old screen must not act on this tap
    reload();
  };
  document.addEventListener('visibilitychange', check, true);
  window.addEventListener('pageshow', check);
  window.addEventListener('focus', check);
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, check, true);
}
