/**
 * Keep the screen on (PATCH 325): always while the game plays itself (doll AUTO, DEV auto play and bot),
 * and all the time with Settings > Keep screen on. The phone drops the lock when you switch away, so it is asked again.
 */
import { dev } from '../state/saveStore';
import { autoOn } from '../battle/playerAuto';

const KEY = 'reindeer_awake_v1';
type Lock = { release(): Promise<void>; released: boolean };
let lock: Lock | null = null, asking = false;

export function awakeAlways(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function setAwakeAlways(on: boolean): void {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* this visit only */ }
  syncWakeLock();
}
export function syncWakeLock(): void {
  const api = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<Lock> } }).wakeLock;
  if (!api || asking || document.hidden) return;
  const want = awakeAlways() || !!dev.auto || autoOn();
  const held = !!lock && !lock.released;
  if (want && !held) {
    asking = true;
    api.request('screen').then(l => { lock = l; }).catch(() => { /* low battery or not allowed: the phone decides */ }).finally(() => { asking = false; });
  } else if (!want && held) {
    void lock!.release().catch(() => {});
    lock = null;
  }
}
export function initWakeLock(): void {
  document.addEventListener('visibilitychange', syncWakeLock);
  document.addEventListener('pointerdown', syncWakeLock, true);
  window.setInterval(syncWakeLock, 3000);
  syncWakeLock();
}
