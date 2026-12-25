/**
 * The victory window pays out step by step (PATCH 274): each line lands by itself, numbers count up, the XP bar
 * fills from where it was. It never holds the player: the buttons work at once and a tap shows everything.
 */
import { SFX } from '../audio/sfx';
import { save, xpToNext } from '../state/saveStore';

const STEP = 150, COUNT = 420, BAR = 620;
let before = { lv: 1, xp: 0 }, run = 0;
/** Before the reward is added. */
export function markXp(): void { before = { lv: save.level, xp: save.xp }; }

const pct = (xp: number, lv: number): number => Math.max(0, Math.min(100, Math.round(xp / xpToNext(lv) * 100)));

export function openWinModal(): void {
  const modal = document.getElementById('winModal'), box = document.getElementById('winRewards');
  if (!modal) return;
  const fresh = !modal.classList.contains('open');
  modal.classList.add('open');
  if (!box || !fresh) return;
  const mine = ++run, up = save.level > before.lv, gained = up || save.xp !== before.xp;
  // one XP bar for every kind of victory, right under its number
  let fill = box.querySelector<HTMLElement>('.bond-bar-fill');
  const xpRow = [...box.children].find(e => e.classList.contains('win-summary-row') && /\bXP\b|EXPERIENCE/.test(e.textContent || ''));
  if (!fill && xpRow && gained) {
    xpRow.insertAdjacentHTML('afterend', '<div class="bond-bar-track"><div class="bond-bar-fill" style="background-color:var(--sage)"></div></div>');
    fill = box.querySelector<HTMLElement>('.bond-bar-fill');
  }
  const track = fill?.parentElement;
  track?.classList.add('xp-pay');
  const end = pct(save.xp, save.level);
  if (fill) fill.style.width = `${end}%`;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const rows = [...box.children] as HTMLElement[];
  const nums = rows.flatMap((row, i) => [...row.querySelectorAll('b')].flatMap(b => {
    const t = b.firstChild, m = t?.nodeType === 3 ? /^\+(\d+)/.exec(t.nodeValue || '') : null;
    return m && +m[1] > 1 ? [{ t: t!, i, to: +m[1], rest: t!.nodeValue!.slice(m[0].length), last: '' }] : [];
  }));
  rows.forEach(r => r.classList.add('pay-wait'));
  if (fill) fill.style.width = `${pct(before.xp, before.lv)}%`;
  const start = performance.now() + 320, barAt = track ? rows.indexOf(track) * STEP + 80 : 0;
  const total = Math.max(rows.length * STEP + COUNT, barAt + BAR);
  let shown = 0, rung = false;
  const paint = (t: number): void => {
    while (shown < rows.length && t >= shown * STEP) {
      rows[shown].classList.replace('pay-wait', 'pay-in');
      if (t < total) SFX.payTick(shown);
      shown++;
    }
    for (const n of nums) {
      const q = Math.max(0, Math.min(1, (t - n.i * STEP) / COUNT)), v = `+${Math.round(n.to * (1 - (1 - q) ** 3))}${n.rest}`;
      if (v !== n.last) { n.t.nodeValue = v; n.last = v; }
    }
    if (!fill) return;
    const q = Math.max(0, Math.min(1, (t - barAt) / BAR)), e = 1 - (1 - q) ** 2, from = pct(before.xp, before.lv);
    // a level-up runs to the end of the old bar first, then starts the new one
    const w = !up ? from + (end - from) * e : e < 0.6 ? from + (100 - from) * e / 0.6 : end * (e - 0.6) / 0.4;
    fill.style.width = `${Math.round(w)}%`;
    if (up && e >= 0.6 && !rung) {
      rung = true;
      track!.classList.add('xp-full');
      document.getElementById('winTitle')?.classList.add('pay-pop');
      if (t < total) SFX.win();
    }
  };
  document.getElementById('winTitle')?.classList.remove('pay-pop');
  const skip = (): void => { if (mine === run) { run++; paint(1e9); } };
  modal.addEventListener('pointerdown', skip, { once: true });
  const tick = (now: number): void => {
    if (mine !== run) return;
    if (!modal.classList.contains('open')) { skip(); return; }
    paint(now - start);
    if (now - start < total) requestAnimationFrame(tick);
    else { run++; modal.removeEventListener('pointerdown', skip); }
  };
  requestAnimationFrame(tick);
}
