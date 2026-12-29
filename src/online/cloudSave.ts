/**
 * Recovery-code cloud save (Firebase Realtime Database REST, free Spark plan).
 * The save is stored at /saves/{CODE}.json. The 8-character code is the "password":
 * the database root of /saves is NOT listable, so a save can only be read by someone who knows its code.
 */
import { backupHero } from '../state/heroBackup';
import { heroOfSave } from '../state/roster';
import { dev, persistSave, save } from '../state/saveStore';

const DB_URL = 'https://reindeer-7a802-default-rtdb.asia-southeast1.firebasedatabase.app';
const CODE_KEY = 'xmas_merge_cloud_code_v1';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

function genCode(): string {
  const a = new Uint32Array(8);
  crypto.getRandomValues(a);
  return [...a].map(n => ALPHABET[n % ALPHABET.length]).join('');
}

export function getStoredCode(): string | null {
  try { return localStorage.getItem(CODE_KEY); } catch { return null; }
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '').replace(/I/g, '').slice(0, 8);
}

export async function backupToCloud(): Promise<string> {
  if (dev.sandbox) throw new Error('turn the DEV sandbox off first');
  let code = getStoredCode();
  if (!code || code.length !== 8) code = genCode();
  persistSave();
  const body = { v: 1, ts: Date.now(), data: JSON.stringify(save) };
  const res = await fetch(`${DB_URL}/saves/${code}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  try { localStorage.setItem(CODE_KEY, code); } catch { /* ignore */ }
  return code;
}

export async function restoreFromCloud(rawCode: string): Promise<void> {
  const code = normalizeCode(rawCode);
  if (code.length !== 8) throw new Error('Code must be 8 characters');
  const res = await fetch(`${DB_URL}/saves/${code}.json`);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const json = await res.json();
  if (!json || typeof json.data !== 'string') throw new Error('No save found for that code');
  const parsed = JSON.parse(json.data);
  if (!parsed || typeof parsed !== 'object') throw new Error('Save data is corrupted');
  if (save.hasSave) backupHero(heroOfSave(save), 'replace');
  localStorage.setItem('xmas_merge_rpg_cozy_v4', JSON.stringify(parsed));
  localStorage.setItem(CODE_KEY, code);
  location.reload();
}

function setMsg(text: string, ok = true): void {
  const el = document.getElementById('cloudMsg');
  if (el) { el.textContent = text; el.style.color = ok ? 'var(--sage-d)' : 'var(--berry-d)'; }
}

export function openCloudModal(): void {
  document.getElementById('cloudModal')?.classList.add('open');
  const c = getStoredCode();
  const el = document.getElementById('cloudCode');
  if (el) el.textContent = c ?? '— none yet —';
  setMsg(c ? 'Back up again any time to update your cloud save.' : 'Press BACK UP to create your recovery code.');
}

export function closeCloudModal(): void {
  document.getElementById('cloudModal')?.classList.remove('open');
}

export async function cloudBackupClick(): Promise<void> {
  setMsg('Saving...');
  try {
    const code = await backupToCloud();
    const el = document.getElementById('cloudCode');
    if (el) el.textContent = code;
    setMsg('Saved! Write this code down — it restores your game on any device.');
  } catch (e) {
    setMsg(`Could not save: ${(e as Error).message}`, false);
  }
}

export async function cloudRestoreClick(): Promise<void> {
  const input = document.getElementById('cloudInput') as HTMLInputElement | null;
  if (!input) return;
  if (!confirm('Restoring replaces the save on THIS device. Continue?')) return;
  setMsg('Loading...');
  try {
    await restoreFromCloud(input.value);
  } catch (e) {
    setMsg(`Could not restore: ${(e as Error).message}`, false);
  }
}
