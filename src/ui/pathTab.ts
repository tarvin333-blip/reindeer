/** Cabin > PATH (PATCH 334): the Ice Mage reads both high classes and picks one. Open after the Elder's quest; switching is free. */
import { SFX } from '../audio/sfx';
import { activeForm, formOpen, type HighClass, PATH_INFO } from '../data/highClass';
import { preloadSprite } from '../graphics/assetLoader';
import { FORM_FILMS } from '../graphics/formAtlas';
import { dressedFrame, formPath, gearLookSheets, myGear } from '../graphics/gearLook';
import { dev, persistSave, save } from '../state/saveStore';

type Key = HighClass | 'none';
const KEYS: Key[] = ['none', 'witch', 'sage'];
let shown: Key | null = null;

/** The hero as that path looks, in the gear worn now, cut to its own outline and drawn as large as whole pixels allow. */
function portrait(cv: HTMLCanvasElement, key: Key): void {
  const shape = key === 'none' ? dressedFrame('frost', 'act', 0, myGear()) : dressedFrame(key, 'act', FORM_FILMS.idle[0], myGear());
  const c = cv.getContext('2d')!;
  if (!shape) return;
  const src = shape.cv, data = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width, y0 = src.height, x1 = 0, y1 = 0;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (data[(y * src.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0) return;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.max(1, Math.floor(Math.min(cv.width / w, cv.height / h)));
  c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
  c.drawImage(src, x0, y0, w, h, Math.floor((cv.width - w * k) / 2), cv.height - h * k, w * k, h * k);
}

export function renderPath(box: HTMLElement, tabs: string, redraw: () => void): void {
  const open = formOpen(save), now: Key = activeForm(save, dev.form) ?? 'none', sel: Key = shown ?? now, info = PATH_INFO[sel];
  const old = !!(dev.oldUlt ?? save.oldUlt);
  box.innerHTML = tabs + `
    <div class="path-row">${KEYS.map(k => `<button class="icon-tile path-card ${k === sel ? 'sel' : ''}" data-path="${k}"><canvas class="px" width="76" height="76"></canvas><b>${PATH_INFO[k].name}</b>${k === now ? '<span class="gear-eq">E</span>' : ''}</button>`).join('')}</div>
    <div class="fit-scroll"><div class="info-panel">
      <div class="info-head"><b>${info.name}</b></div>
      <div class="info-text">${info.how.map((l, i) => `${info.how.length > 1 ? `${i + 1}. ` : ''}${l}`).join('<br/>')}<br/><b style="color:var(--berry-d);">⚡ ULT</b> ${info.ult}
        ${open ? '' : '<br/><b style="color:var(--gold-d);">LOCKED:</b> LV.20, beat Krampus, then the Elder’s quest.'}</div>
      <div class="info-actions">
        ${open && now !== 'none' ? `<button class="px-btn" data-ult>ULT: ${old ? 'OLD' : 'NEW'}</button>` : ''}
        ${sel === now ? '<button class="px-btn" disabled>✓ IN USE</button>' : `<button class="px-btn btn-sage" data-use ${open ? '' : 'disabled'}>USE</button>`}
      </div>
    </div></div>`;
  const draw = (): void => box.querySelectorAll<HTMLButtonElement>('[data-path]').forEach(b => portrait(b.querySelector('canvas')!, b.dataset.path as Key));
  void Promise.all([formPath('witch'), formPath('sage'), ...gearLookSheets()].map(p => preloadSprite(p))).then(draw);
  draw();
  box.querySelectorAll<HTMLButtonElement>('[data-path]').forEach(b => { b.onclick = () => { SFX.click(); shown = b.dataset.path as Key; renderPath(box, tabs, redraw); }; });
  const use = box.querySelector<HTMLButtonElement>('[data-use]');
  if (use) use.onclick = () => {
    SFX.learn();
    save.form = sel === 'none' ? undefined : sel;
    // the owner's DEV pick would hide the choice just made
    dev.form = undefined;
    try { localStorage.removeItem('reindeer_dev_form_v1'); } catch { /* nothing to forget */ }
    persistSave(); redraw();
  };
  const ult = box.querySelector<HTMLButtonElement>('[data-ult]');
  if (ult) ult.onclick = () => { SFX.click(); save.oldUlt = !old; dev.oldUlt = undefined; persistSave(); redraw(); };
}
