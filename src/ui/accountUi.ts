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

const esc = (t: string): string => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const className = (id: string): string => (CLASSES as Record<string, { en: string }>)[id]?.en || id;

function heroCard(title: string, name: string, level: number, classId: string): string {
  return `<div class="px-inset acc-hero"><div class="acc-hero-t">${title}</div>
    <div class="acc-hero-n">${esc(name || 'Hero')}</div><div class="acc-hero-s">LV.${level} ${esc(className(classId))}</div></div>`;
}

function bodyHtml(): string {
  const c = accountConflict();
  if (c) {
    return `<div class="acc-txt">This Google account already has a <b>different hero</b>. Which one do you want to play?</div>
      <div class="acc-pair">${heroCard('ON YOUR ACCOUNT', c.account.name, c.account.level, c.account.classId)}
      ${heroCard('ON THIS DEVICE', c.device.name, c.device.level, c.device.classId)}</div>
      <button class="px-btn btn-sage acc-wide" onclick="accountAct('keepAccount')">PLAY THE ACCOUNT HERO</button>
      <div class="acc-note">This device's hero is kept as a backup on this device.</div>
      <button class="px-btn btn-gold acc-wide" onclick="accountAct('keepDevice')">LINK THIS DEVICE'S HERO</button>
      <div class="acc-note">The account's old hero is kept as a backup in the cloud.</div>
      <button class="px-btn acc-wide" onclick="accountAct('cancel')">CANCEL (STAY GUEST)</button>`;
  }
  const u = currentAccount();
  if (u) {
    return `<div class="px-inset acc-me">👤 <b>${esc(u.name)}</b><div class="acc-mail">${esc(u.email)}</div></div>
      <div class="acc-txt">Your hero <b>${esc(save.name || '—')}</b> is linked to this Google account and saves to the cloud automatically.
      Sign in with the same account on any phone or computer to keep playing.</div>
      <button class="px-btn acc-wide" onclick="accountAct('signOut')">SIGN OUT</button>
      <div class="acc-note">After signing out you play as a guest; this device keeps a copy of your hero.</div>`;
  }
  return `<div class="px-inset acc-me">👤 <b>GUEST</b><div class="acc-mail">Your hero is saved on this device only.</div></div>
    <div class="acc-txt">Sign in with Google to link ${save.hasSave ? `your hero <b>${esc(save.name || '—')}</b>` : 'your hero'} to your account:
    it saves to the cloud and follows you to any device.</div>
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

export async function accountAct(what: string): Promise<void> {
  SFX.click();
  if (working) return;
  working = true;
  msg = '';
  render();
  let err: string | null = null;
  try {
    if (what === 'signIn') err = await signInWithGoogle();
    else if (what === 'signOut') { await signOutAccount(); msg = 'Signed out. You are a guest now.'; }
    else if (what === 'keepAccount') err = await resolveConflict('account');
    else if (what === 'keepDevice') { err = await resolveConflict('device'); if (!err) msg = 'Linked! This hero now saves to your account.'; }
    else if (what === 'cancel') { await cancelConflict(); msg = 'Cancelled. You are still a guest.'; }
  } catch (e) {
    err = (e as Error).message;
  }
  working = false;
  if (err) msg = err;
  else if (what === 'signIn' && currentAccount() && !accountConflict()) msg = save.hasSave ? 'Signed in! Your hero is linked to this account.' : 'Signed in!';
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
