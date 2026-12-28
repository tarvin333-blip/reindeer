/** BACKUPS (PATCH 317): earlier copies of every hero, opened from YOUR HEROES. Tap one, press RESTORE twice. */
import { SFX } from '../audio/sfx';
import { keyOf, type Backup } from '../data/backupRules';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { drawMenuHero } from '../graphics/heroSprites';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { backups, restoreBackup } from '../state/heroBackup';
import { getRoster } from '../state/roster';
import { showToast } from './screenManager';

let list: Backup[] = [], sel = 0, sure = false;
const WHY = { day: 'Daily copy', delete: 'Before it was deleted', replace: 'Before it was replaced', bot: 'Before the bot played' };
const esc = (t: string): string => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const cls = (id: string) => (CLASSES as Record<string, (typeof CLASSES)[ClassId]>)[id] || CLASSES.striker;
function when(t: number): string {
  const d = new Date(t), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
  return `${days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
const modal = (): HTMLElement => {
  let m = document.getElementById('backupModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'backupModal'; m.className = 'modal-bg'; m.style.zIndex = '61';
    m.onclick = e => { if (e.target === m) close(); };
    document.getElementById('app')!.append(m);
  }
  return m;
};
function close(): void { SFX.close(); modal().classList.remove('open'); }

export function openBackups(): void {
  SFX.open();
  list = backups(); sel = 0; sure = false;
  draw();
  modal().classList.add('open');
}
function draw(): void {
  const m = modal(), r = getRoster(), b = list[sel], here = b && r.slots.find(h => h && keyOf(h) === keyOf(b.hero)), full = b && !here && r.slots.every(Boolean);
  const top = m.querySelector('.fit-scroll')?.scrollTop ?? 0;
  m.innerHTML = `<div class="px-panel modal-box">
    <div class="bk-head"><b>BACKUPS</b><button class="px-btn" data-x>✕ CLOSE</button></div>
    <div class="fit-scroll">${list.map((q, i) => `<button class="acc-pick px-inset ${i === sel ? 'on' : ''}" data-i="${i}"><canvas width="24" height="24" class="px sp-24-2x"></canvas>
      <span class="acc-pick-n">${esc(q.hero.name || 'Hero')}<small>${when(q.at)}</small></span><span class="acc-hero-s">LV.${Number(q.hero.level) || 1}</span></button>`).join('') || '<div class="acc-txt">No copies yet. The first one is made when a hero reaches LV.2.</div>'}</div>
    ${b ? `<div class="px-inset info-panel"><div class="info-head"><b>${esc(b.hero.name || 'Hero')}</b><span class="info-tag">LV.${Number(b.hero.level) || 1} ${esc(cls(b.hero.classId).en)}</span></div>
      <div class="info-text">${WHY[b.why] ?? WHY.day}, ${when(b.at)}. ${here ? `This hero is LV.${Number(here.level) || 1} now and goes back to this copy. The hero of today is kept as a copy too.` : full ? 'All 4 places are taken. Delete a hero first (it gets a copy as well).' : 'Comes back into an empty place.'}</div>
      <div class="info-actions"><button class="px-btn ${sure ? 'btn-berry' : 'btn-gold'}" data-go ${full ? 'disabled' : ''}>${sure ? 'SURE? TAP AGAIN' : here ? 'GO BACK TO THIS' : 'BRING BACK'}</button></div></div>` : ''}</div>`;
  m.querySelector('.fit-scroll')!.scrollTop = top;
  m.querySelector<HTMLElement>('[data-x]')!.onclick = close;
  m.querySelectorAll<HTMLElement>('[data-i]').forEach(el => {
    const i = Number(el.dataset.i), c = cls(list[i].hero.classId);
    drawMenuHero(el.querySelector('canvas'), { classId: c.id, raceId: c.raceId });
    el.onclick = () => { SFX.click(); sel = i; sure = false; draw(); };
  });
  const go = m.querySelector<HTMLElement>('[data-go]');
  if (go) go.onclick = () => {
    if (!sure) { SFX.click(); sure = true; draw(); return; }
    if (restoreBackup(b) !== 'ok') { SFX.deny(); showToast('This copy could not be restored.'); }
  };
  hydrateAllIcons();
}
