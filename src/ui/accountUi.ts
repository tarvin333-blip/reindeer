/**
 * 👤 ACCOUNT modal (PATCH 90): guest / Google sign-in / which hero to keep when the account and this
 * device hold different heroes. Logic lives in src/online/account.ts.
 */
import { SFX } from '../audio/sfx';
import { CLASSES } from '../data/racesAndClasses';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import {
  accountConflict, accountEnabled, accountReady, cancelConflict, currentAccount, onAccountChange,
  preloadAccount, resolveConflict, signInWithGoogle, signOutAccount
} from '../online/account';
import { save } from '../state/saveStore';

let msg = '';
let working = false;
let pick: number[] = [];

const esc = (t: string): string => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const className = (id: string): string => (CLASSES as Record<string, { en: string }>)[id]?.en || id;


function bodyHtml(): string {
  const c = accountConflict();
  if (c) {
    if (pick.length === 0 || pick.some(i => i >= c.heroes.length)) pick = c.heroes.slice(0, c.keep).map((_, i) => i);
    const rows = c.heroes.map((h, i) => `<button class="px-inset acc-pick ${pick.includes(i) ? 'on' : ''}" onclick="accountAct('pick',${i})">
      <span class="acc-box">${pick.includes(i) ? '✔' : ''}</span>
      <span class="acc-pick-n">${esc(h.name || 'Hero')}</span><span class="acc-hero-s">LV.${h.level} ${esc(className(h.classId))}</span></button>`).join('');
    return `<div class="acc-txt">Your account and this device have <b>${c.heroes.length} heroes</b> together, but one ID holds ${c.keep}. Pick the ${c.keep} to keep:</div>
      <div class="acc-list">${rows}</div>
      <button class="px-btn btn-gold acc-wide" ${pick.length ? '' : 'disabled'} onclick="accountAct('keepPicked')">KEEP ${pick.length} HERO${pick.length === 1 ? '' : 'ES'}</button>
      <div class="acc-note">Heroes you don't pick are kept as a backup in the cloud.</div>
      <button class="px-btn acc-wide" onclick="accountAct('cancel')">CANCEL (STAY GUEST)</button>`;
  }
  const u = currentAccount();
  if (u) {
    return `<div class="px-inset acc-me">👤 <b>${esc(u.name)}</b><div class="acc-mail">${esc(u.email)}</div></div>
      <div class="acc-txt">Your heroes (up to 4) are linked to this Google account and save to the cloud automatically.
      Sign in with the same account on any phone or computer to keep playing.</div>
      <button class="px-btn acc-wide" onclick="accountAct('signOut')">SIGN OUT</button>
      <div class="acc-note">After signing out you play as a guest; this device keeps a copy of your hero.</div>`;
  }
  return `<div class="px-inset acc-me">👤 <b>GUEST</b><div class="acc-mail">Your hero is saved on this device only.</div></div>
    <div class="acc-txt">Sign in with Google to link all your heroes (up to 4) to your account:
    they save to the cloud and follow you to any device.</div>
    <button class="px-btn btn-gold acc-wide" ${working ? 'disabled' : ''} onclick="accountAct('signIn')">${working ? 'SIGNING IN...' : accountReady() ? 'SIGN IN WITH GOOGLE' : 'LOADING...'}</button>
    <div class="acc-note">Not signing in is fine: you keep playing as a guest.</div>`;
}

function render(): void {
  const body = document.getElementById('accountBody');
  if (!body) return;
  body.innerHTML = bodyHtml() + `<div class="acc-msg">${esc(msg)}</div>`;
  hydrateAllIcons();
  renderAccountBadge();
}

/** Small "👤 Guest / name" line on the title screen. */
export function renderAccountBadge(): void {
  const el = document.getElementById('titleAccount');
  if (!el) return;
  if (!accountEnabled()) { el.style.display = 'none'; return; }
  const u = currentAccount();
  el.style.display = '';
  el.innerHTML = u ? `👤 ${esc(u.name)}` : '👤 Guest · tap to sign in';
  hydrateAllIcons();
}

export function settingsAccountRow(): string {
  if (!accountEnabled()) return '';
  void preloadAccount();
  const u = currentAccount();
  return `<div class="set-row"><span>👤 ${u ? esc(u.name) : 'Guest'}</span><button class="px-btn ${u ? '' : 'btn-gold'}" onclick="settingsAct('account')">${u ? 'ACCOUNT' : 'SIGN IN'}</button></div>`;
}

export function openAccount(): void {
  SFX.click();
  msg = '';
  void preloadAccount();
  render();
  document.getElementById('accountModal')?.classList.add('open');
}
export function closeAccount(): void {
  SFX.click();
  if (accountConflict()) return; // a choice is required (or CANCEL)
  document.getElementById('accountModal')?.classList.remove('open');
}

export async function accountAct(what: string, arg = -1): Promise<void> {
  SFX.click();
  if (what === 'pick') {
    const c = accountConflict();
    if (!c) return;
    if (pick.includes(arg)) pick = pick.filter(i => i !== arg);
    else if (pick.length < c.keep) pick = [...pick, arg];
    render();
    return;
  }
  if (working) return;
  working = true;
  msg = '';
  render();
  let err: string | null = null;
  try {
    if (what === 'signIn') err = await signInWithGoogle();
    else if (what === 'signOut') { await signOutAccount(); msg = 'Signed out. You are a guest now.'; }
    else if (what === 'keepPicked') { err = await resolveConflict(pick); if (!err) { pick = []; msg = 'Done! Your heroes are linked to your account.'; } }
    else if (what === 'cancel') { await cancelConflict(); msg = 'Cancelled. You are still a guest.'; }
  } catch (e) {
    err = (e as Error).message;
  }
  working = false;
  if (err) msg = err;
  else if (what === 'signIn' && currentAccount() && !accountConflict()) msg = 'Signed in! Your heroes are linked to this account.';
  render();
}

export function initAccountUi(): void {
  onAccountChange(() => {
    if (document.getElementById('accountModal')?.classList.contains('open')) render();
    else renderAccountBadge();
  });
  window.addEventListener('account-conflict', () => {
    msg = '';
    render();
    document.getElementById('accountModal')?.classList.add('open');
  });
  renderAccountBadge();
}
