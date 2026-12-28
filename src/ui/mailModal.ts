/**
 * MAIL (PATCH 233): letters, official gifts, news, and writing to friends. Plus the news banner that opens in the village.
 * One-screen rule: tabs and the letter in hand stay put, only the list scrolls.
 */
import { SFX } from '../audio/sfx';
import { isCampQuestLocked, openFacilityDrawer, renderLobby } from './lobbyScreen';
import { onMail, banners, blockSender, claimed, claimLetter, claimOfficial, deleteMail, fetchLetters, FRIEND_GIFT, giftSentTo, giftText, letters, lettersLeft, loadNews, official, sendLetter, TEXT_MAX, unread } from '../online/mail';
import { fetchProfile } from '../online/pvpService';
import { period, type Banner } from '../data/news';
import type { ClassId } from '../data/racesAndClasses';
import { boards, equippedBoard, ownsBoard, previewBoard } from '../graphics/boardSkins';
import { preloadSprite } from '../graphics/assetLoader';
import { drawMenuHero } from '../graphics/heroSprites';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { bumpQuest } from '../state/questState';
import { dev, persistSave, save } from '../state/saveStore';
import { openRaid } from './raidScreen';
import { openQuestLog } from './questLog';
import { showToast } from './screenManager';

type Tab = 'mail' | 'news' | 'write';
let tab: Tab = 'mail', sel = '', to = '', draft = '', gift = true, sending = false;
/** Heroes we can write to: friends, whoever wrote to us, and a hero just tapped in the village. */
const people = new Map<string, { name: string; cls: ClassId }>();
const $ = (id: string) => document.getElementById(id);
const isOpen = () => !!$('mailModal')?.classList.contains('open');
const art = (b: Banner) => `${import.meta.env.BASE_URL}assets/news/${b.art}.webp`;

interface Row { id: string; title: string; from: string; text: string; when: string; gift?: string; skin?: string; got: boolean; read: boolean; sender?: string; cls?: ClassId }
function ago(t: number): string {
  const m = Math.max(0, (Date.now() - t) / 60000);
  return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`;
}
function rows(): Row[] {
  return [
    ...official().map(m => ({ id: m.id, title: m.title, from: 'Snowy Post Office', text: m.text, when: period(m), gift: m.gift && giftText(m.gift), skin: m.gift?.skin, got: claimed(m.id), read: !!save.newsRead?.includes(m.id) })),
    ...letters().map(l => ({ id: l.k, title: l.t || 'A gift for you!', from: l.n, text: l.t || 'No words, just a gift.', when: ago(l.at), gift: l.g && giftText(FRIEND_GIFT), got: !!l.got, read: !!l.r, sender: l.f, cls: l.c }))
  ];
}

function mailTab(): string {
  const list = rows(), cur = list.find(r => r.id === sel) ?? (sel = list[0]?.id || '', list[0]);
  if (!cur) return `<div class="fit-scroll mail-list"><div class="mail-empty">📬<b>No letters yet</b>Gifts and news from the game land here, and letters from your friends too.</div></div>`;
  if (!cur.read) {
    const l = letters().find(x => x.k === cur.id);
    if (l) l.r = 1; else (save.newsRead ??= []).push(cur.id);
    cur.read = true;
    persistSave();
  }
  const open = list.filter(r => r.gift && !r.got).length;
  return `<div class="fit-scroll mail-list">${list.map(r => `
      <button class="mail-row ${r === cur ? 'sel' : ''} ${r.read ? '' : 'new'}" data-row="${r.id}">
        <i>${r.gift && !r.got ? '🎁' : '✉️'}</i><span><b>${r.title}</b><small>${r.from} · ${r.when}</small></span></button>`).join('')}</div>
    <div class="px-inset info-panel mail-paper">
      <div class="mail-head">${cur.sender ? '<canvas id="mailFace" class="px" width="24" height="24"></canvas>' : ''}<span><b>${cur.sender ? cur.from : cur.title}</b><small>${cur.sender ? cur.when : 'From: ' + cur.from}</small></span></div>
      <div class="mail-text">${cur.text}</div>
      ${cur.skin ? '<canvas class="board-preview mail-skin" width="560" height="660" aria-hidden="true"></canvas>' : ''}
      ${cur.gift ? `<div class="mail-gift">${cur.got ? '✔ Opened: ' : '🎁 '}${cur.gift}</div>` : ''}
      <div class="info-actions">
        <button class="px-btn" data-del>${cur.gift && !cur.got ? 'THROW AWAY' : 'DELETE'}</button>
        ${cur.sender ? '<button class="px-btn" data-block>BLOCK</button><button class="px-btn btn-sage" data-reply>REPLY</button>' : ''}
        ${cur.gift && !cur.got ? `<button class="px-btn btn-gold" data-claim>${open > 1 ? 'OPEN GIFT' : '🎁 OPEN GIFT'}</button>` : ''}
        ${cur.skin && cur.got ? `<button class="px-btn btn-gold" data-wear="${cur.skin}" ${equippedBoard().id === cur.skin ? 'disabled' : ''}>${equippedBoard().id === cur.skin ? 'ON YOUR BOARD' : 'PUT IT ON'}</button>` : ''}
      </div></div>
    ${open > 1 ? `<button class="px-btn btn-gold" data-all>🎁 OPEN ALL ${open} GIFTS</button>` : ''}`;
}

function newsTab(): string {
  const list = banners();
  if (!list.length) return '<div class="fit-scroll mail-list"><div class="mail-empty">📢<b>All quiet</b>Events, schedules and updates are posted here.</div></div>';
  return `<div class="fit-scroll mail-list">${list.map((b, i) => `<button class="news-card" data-news="${i}" style="background-image:url('${art(b)}')">
    <span class="news-tag t-${b.tag}">${b.tag}</span><span class="news-cap"><b>${b.title}</b><small>${period(b)}</small></span></button>`).join('')}</div>`;
}

function writeTab(): string {
  const ids = [...new Set([...(to ? [to] : []), ...(save.friends || []), ...letters().map(l => l.f)])].slice(0, 30);
  if (!ids.length) return `<div class="fit-scroll mail-list"><div class="mail-empty">🤝<b>Nobody to write to yet</b>Tap a hero in the village, then ADD FRIEND or SEND A LETTER.</div></div>`;
  if (!to) to = ids[0];
  const name = people.get(to)?.name ?? 'Friend', sent = giftSentTo(to);
  return `<div class="mail-lead">Who gets your letter?</div>
    <div class="fit-scroll mail-list"><div class="mail-people">${ids.map(id => `<button class="mail-hero ${id === to ? 'sel' : ''}" data-to="${id}"><canvas class="px" data-face="${id}" width="24" height="24"></canvas><small>${people.get(id)?.name ?? 'Friend'}</small></button>`).join('')}</div></div>
    <div class="px-inset info-panel mail-paper">
      <div class="mail-head"><span><b>To ${name}</b><small>${lettersLeft()} letters left today</small></span></div>
      <textarea id="mailText" class="px-input" maxlength="${TEXT_MAX}" rows="3" placeholder="Write a few kind words..." aria-label="Your letter"></textarea>
      <div class="mail-foot"><small>Keep secrets out: letters are not private.</small><small id="mailCount"></small></div>
      <div class="info-actions">
        <button class="px-btn ${gift && !sent ? 'btn-sage' : ''}" data-gift ${sent ? 'disabled' : ''}>🎁 ${sent ? 'GIFT SENT TODAY' : gift ? 'WITH A GIFT' : 'NO GIFT'}</button>
        <button class="px-btn btn-gold" data-send ${sending ? 'disabled' : ''}>${sending ? 'FLYING...' : 'SEND'}</button></div>
      <div class="mail-foot"><small>Gift: ${giftText(FRIEND_GIFT)}. Free for you, once a day per friend.</small></div>
    </div>`;
}

function render(): void {
  const body = $('mailModalBody');
  if (!body || !isOpen()) return;
  const n = unread(), t = (k: Tab, label: string) => `<button class="inv-filter-btn ${tab === k ? 'active' : ''}" data-tab="${k}">${label}</button>`;
  const scroll = body.querySelector('.fit-scroll')?.scrollTop ?? 0;
  body.innerHTML = `<div class="fit-tabs">${t('mail', `MAIL${n ? ` (${n})` : ''}`)}${t('news', 'NEWS')}${t('write', 'WRITE')}</div>` + (tab === 'mail' ? mailTab() : tab === 'news' ? newsTab() : writeTab());
  const list = body.querySelector('.fit-scroll');
  if (list) list.scrollTop = scroll;
  const on = (q: string, fn: (el: HTMLElement) => void) => body.querySelectorAll<HTMLElement>(q).forEach(el => { el.onclick = () => { SFX.click(); fn(el); }; });
  on('[data-tab]', el => { tab = el.dataset.tab as Tab; render(); });
  on('[data-row]', el => { sel = el.dataset.row!; render(); });
  on('[data-news]', el => openNews(Number(el.dataset.news)));
  on('[data-del]', () => { deleteMail(sel); sel = ''; render(); });
  on('[data-block]', () => {
    const l = letters().find(x => x.k === sel);
    if (l) { blockSender(l.f); showToast(`${l.n} can no longer write to you.`); }
    sel = ''; render();
  });
  on('[data-reply]', () => { to = letters().find(x => x.k === sel)?.f || to; tab = 'write'; render(); });
  on('[data-claim]', () => openGifts([sel]));
  on('[data-wear]', el => {
    const b = boards.find(x => x.id === el.dataset.wear);
    if (!b || !ownsBoard(b)) return;
    save.boardSkin = b.id; persistSave(); SFX.wear('outfit');
    showToast(`${b.name} is on your board!`);
    render();
  });
  const pic = body.querySelector<HTMLCanvasElement>('.mail-skin'), inside = boards.find(b => b.id === rows().find(r => r.id === sel)?.skin);
  if (pic && inside) previewBoard(pic, inside);
  on('[data-all]', () => openGifts(rows().filter(r => r.gift && !r.got).map(r => r.id)));
  on('[data-to]', el => { to = el.dataset.to!; render(); });
  on('[data-gift]', () => { gift = !gift; render(); });
  on('[data-send]', () => void send());
  const face = $('mailFace') as HTMLCanvasElement | null;
  if (face) drawMenuHero(face, { classId: letters().find(l => l.k === sel)?.c, abStage: 0 });
  body.querySelectorAll<HTMLCanvasElement>('[data-face]').forEach(cv => { const p = people.get(cv.dataset.face!); if (p) drawMenuHero(cv, { classId: p.cls, abStage: 0 }); else void meet(cv.dataset.face!); });
  const ta = $('mailText') as HTMLTextAreaElement | null, count = () => { const c = $('mailCount'); if (c) c.textContent = `${draft.length}/${TEXT_MAX}`; };
  if (ta) { ta.value = draft; ta.oninput = () => { draft = ta.value; count(); }; count(); }
  hydrateAllIcons();
}
const asked = new Set<string>();
async function meet(id: string): Promise<void> {
  const l = letters().find(x => x.f === id);
  if (l) people.set(id, { name: l.n, cls: l.c });
  if (!asked.has(id)) {
    asked.add(id);
    const p = await fetchProfile(id);
    if (p) people.set(id, { name: p.name, cls: p.classId });
    else if (!people.has(id)) people.set(id, { name: 'Hero', cls: 'striker' });
  }
  if (tab === 'write' && document.activeElement !== $('mailText')) render();
}

function openGifts(ids: string[]): void {
  let n = 0, why: string | null = null;
  for (const id of ids) {
    const no = letters().some(l => l.k === id) ? claimLetter(id) : claimOfficial(id);
    if (no) why ??= no; else n++;
  }
  if (n) { SFX.win(); renderLobby(); }
  showToast(why && !n ? why : `🎁 ${n > 1 ? `${n} gifts opened!` : 'Gift opened!'}${why ? ' ' + why : ''}`);
  render();
}
async function send(): Promise<void> {
  if (sending) return;
  sending = true; render();
  const who = people.get(to)?.name ?? 'your friend', withGift = gift && !giftSentTo(to);
  const no = await sendLetter(to, draft, withGift);
  sending = false;
  if (no) showToast(no);
  else {
    draft = '';
    bumpQuest('mail_send');
    persistSave();
    SFX.win();
    showToast(`✉️ The owl is on its way to ${who}!`);
  }
  render();
}

export function openMail(t: Tab = 'mail', hero?: { id: string; name: string; classId: ClassId }): void {
  SFX.open();
  if (dev.training) return;
  tab = t; sel = '';
  if (hero) { to = hero.id; people.set(hero.id, { name: hero.name, cls: hero.classId }); $('visitorModal')?.classList.remove('open'); }
  $('mailModal')?.classList.add('open');
  render();
  void fetchLetters(true).then(render);
  void loadNews().then(render);
}
export function closeMail(): void {
  SFX.close();
  $('mailModal')?.classList.remove('open');
  paintBadge();
}

/* ---------------- News banner ---------------- */
const SEEN = 'xmas_news_seen_v1';
const read = (): { ids: string[]; day: string; quiet: boolean } => {
  try { const v = JSON.parse(localStorage.getItem(SEEN) || '{}'); return { ids: Array.isArray(v.ids) ? v.ids.map(String) : [], day: String(v.day || ''), quiet: v.quiet === true }; } catch { return { ids: [], day: '', quiet: false }; }
};
const write = (v: ReturnType<typeof read>) => { try { localStorage.setItem(SEEN, JSON.stringify(v)); } catch { /* private mode */ } };
let page = 0, shown: Banner[] = [];

/** First visit to the village each day, or as soon as something new is posted (the player can ask for "only new"). */
async function autoNews(): Promise<void> {
  await loadNews();
  const list = banners(), s = read(), day = new Date().toDateString(), fresh = list.filter(b => !s.ids.includes(b.id));
  if (!list.length || (!fresh.length && (s.quiet || s.day === day))) return;
  shown = [...fresh, ...list.filter(b => !fresh.includes(b))];
  await Promise.all(shown.map(b => preloadSprite(art(b))));
  // the player may have walked on while the pictures loaded
  if (!$('lobbyScreen')?.classList.contains('active') || document.querySelector('.modal-bg.open, .unlock-layer.scene, .unlock-layer.tour, #campDrawer.open')) return;
  write({ ids: list.map(b => b.id), day, quiet: s.quiet });
  page = 0;
  paintNews();
}
function openNews(i: number): void {
  shown = banners(); page = Math.min(i, shown.length - 1);
  paintNews();
}
function paintNews(): void {
  const el = $('newsPopup'), b = shown[page];
  if (!el || !b) return;
  const s = read(), many = shown.length > 1, go = b.go && !(b.go === 'mail' && isOpen());
  el.innerHTML = `<div class="news-box">
    <div class="news-art" style="background-image:url('${art(b)}')"><span class="news-tag t-${b.tag}">${b.tag}</span></div>
    <div class="news-title px-font">${b.title}</div>
    <div class="news-body">${period(b) ? `<div class="news-when">${period(b)}</div>` : ''}<p>${b.text}</p>${b.lines.map(l => `<div class="news-line">${l}</div>`).join('')}</div>
    ${many ? `<div class="news-nav"><button class="px-btn" data-n="-1" aria-label="Previous">&lt;</button><span>${shown.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('')}</span><button class="px-btn" data-n="1" aria-label="Next">&gt;</button></div>` : ''}
    <div class="news-act"><button class="px-btn" data-x>CLOSE</button>${go ? '<button class="px-btn btn-gold" data-go>TAKE ME THERE</button>' : ''}</div>
    <button class="news-quiet ${s.quiet ? 'on' : ''}" data-q aria-pressed="${s.quiet}"><i></i>Only open when something is new</button></div>`;
  el.classList.add('open');
  const on = (q: string, fn: (e: HTMLElement) => void) => el.querySelectorAll<HTMLElement>(q).forEach(x => { x.onclick = () => { SFX.click(); fn(x); }; });
  on('[data-n]', x => { page = (page + Number(x.dataset.n) + shown.length) % shown.length; paintNews(); });
  on('[data-x]', shut);
  on('[data-q]', () => { write({ ...read(), quiet: !s.quiet }); paintNews(); });
  on('[data-go]', () => {
    shut();
    $('mailModal')?.classList.remove('open');
    if (b.go === 'raid') openRaid();
    else if (b.go === 'farm') (window as unknown as { openFarm?: () => void }).openFarm?.();
    else if (b.go === 'pvp') (window as unknown as { openPvpArena: () => void }).openPvpArena();
    else if (b.go === 'mail') openMail();
    else if (b.go === 'quests') openQuestLog();
    else openFacilityDrawer(b.go === 'shop' ? 'shop' : 'gate');
  });
  hydrateAllIcons();
}
const shut = () => { $('newsPopup')?.classList.remove('open'); };

/* ---------------- Village ---------------- */
export function paintBadge(): void {
  const b = $('mailBadge'), n = unread();
  if (!b) return;
  b.textContent = String(Math.min(99, n));
  b.classList.toggle('on', n > 0);
}
let greeted = false;
/** Called whenever the village is on screen with no building open. */
export function mailTick(): void {
  if (!save.hasSave) return;
  paintBadge();
  if (isCampQuestLocked() || !save.seenCampTut) return;
  // the news waits until the hero has been out in the Wilds once (PATCH 276)
  if (!greeted && save.seenHints?.includes('explore_tut') && !dev.sandbox && !dev.training && !dev.bot) { greeted = true; void autoNews(); }
  void fetchLetters();
}
onMail(fresh => {
  paintBadge();
  if (isOpen() && tab !== 'write') render();
  if (fresh && $('lobbyScreen')?.classList.contains('active')) { SFX.click(); showToast(`📬 ${fresh > 1 ? `${fresh} new letters!` : 'A new letter!'}`); }
});
// the village asks for letters by itself while it is on screen
window.setInterval(() => { if (!document.hidden && $('lobbyScreen')?.classList.contains('active')) mailTick(); }, 30_000);
