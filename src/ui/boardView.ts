/** How big and how see-through the board scenery stands (PATCH 237, user: "let the player set it"). Used in Shop > SKINS and in Settings. */
import { VIEW_DEFAULT, VIEW_RANGE, boardView, dragPreview, equippedBoard, previewBoard, setBoardView, visibleBoards, type Pair } from '../graphics/boardSkins';

type Key = 'size' | 'alpha';
const NAME: Record<Key, string> = { size: 'Size', alpha: 'Opacity' };
export function boardSliders(): string {
  const v = boardView();
  return (['size', 'alpha'] as const).map(k =>
    `<label class="control-slider board-slider">${NAME[k]}<input type="range" data-view="${k}" min="${VIEW_RANGE[k][0]}" max="${VIEW_RANGE[k][1]}" step="5" value="${v[k]}"><output></output></label>`).join('');
}
/** Off = the figures always look the same; on = a figure turns glassy while you aim behind it. */
export const boardGlass = '<button class="px-btn board-glass" data-glass></button>';
const RESET = '<button class="px-btn" data-reset>RESET</button>';
/** LEFT / RIGHT switch each figure on or off; with one of them left, x2 puts it on both sides and MIRROR turns it round. `reset` = with the way back to the first look. */
export const boardPairs = (reset = false): string =>
  `<div class="board-pairs"><button class="px-btn" data-side="0">LEFT</button><button class="px-btn" data-side="1">RIGHT</button><button class="px-btn" data-twin aria-label="Same figure on both sides">x2</button><button class="px-btn" data-mirror>MIRROR</button>${reset ? RESET : ''}</div>`;
/** Which figures are in use, and whether the only one stands on both sides. */
const inUse = (p: Pair) => ({ on: [p !== 'right' && p !== 'onlyR', p !== 'left' && p !== 'onlyL'], twin: p === 'left' || p === 'right' });
export function bindBoardSliders(root: HTMLElement, changed: () => void): void {
  let frame = 0;
  const again = (): void => { cancelAnimationFrame(frame); frame = requestAnimationFrame(changed); };
  const canvas = root.querySelector<HTMLCanvasElement>('.board-preview');
  if (canvas && root.querySelector('[data-view]')) dragPreview(canvas, () => { mark(); again(); });
  const figures = [...root.querySelectorAll<HTMLButtonElement>('[data-side]')], twin = root.querySelector<HTMLButtonElement>('[data-twin]'), mirror = root.querySelector<HTMLButtonElement>('[data-mirror]'), reset = root.querySelector<HTMLButtonElement>('[data-reset]'), glass = root.querySelector<HTMLButtonElement>('[data-glass]');
  const sliders: (() => void)[] = [];
  const mark = (): void => {
    const v = boardView(), { on, twin: two } = inUse(v.pair), turned = two ? v.mirror : v.turn;
    figures.forEach((b, i) => { b.classList.toggle('btn-gold', on[i]); b.setAttribute('aria-pressed', String(on[i])); });
    if (glass) { glass.textContent = `FADE WHILE AIMING: ${v.glass ? 'ON' : 'OFF'}`; glass.classList.toggle('btn-sage', v.glass); glass.setAttribute('aria-pressed', String(v.glass)); }
    // grey while everything is as it came
    if (reset) reset.disabled = (Object.keys(VIEW_DEFAULT) as (keyof typeof v)[]).every(k => v[k] === VIEW_DEFAULT[k]);
    if (!mirror || !twin) return;
    twin.disabled = mirror.disabled = v.pair === 'both';
    twin.classList.toggle('btn-sage', two);
    mirror.classList.toggle('btn-sage', turned && v.pair !== 'both');
    mirror.textContent = v.pair === 'both' ? 'MIRROR' : `MIRROR ${turned ? 'ON' : 'OFF'}`;
  };
  const pick = (pair: Pair): void => { setBoardView({ pair }); mark(); again(); };
  // switching one off leaves the other; one figure always stays, so switching off the last one calls the other
  figures.forEach((b, i) => {
    b.onclick = () => {
      const { on, twin: two } = inUse(boardView().pair);
      pick(!on[i] ? 'both' : i ? (two ? 'left' : 'onlyL') : (two ? 'right' : 'onlyR'));
    };
  });
  if (twin) twin.onclick = () => { const { on, twin: two } = inUse(boardView().pair); pick(on[0] ? (two ? 'onlyL' : 'left') : (two ? 'onlyR' : 'right')); };
  if (mirror) mirror.onclick = () => { const v = boardView(); setBoardView(inUse(v.pair).twin ? { mirror: !v.mirror } : { turn: !v.turn }); mark(); again(); };
  if (glass) glass.onclick = () => { setBoardView({ glass: !boardView().glass }); mark(); };
  if (reset) reset.onclick = () => { setBoardView(VIEW_DEFAULT); sliders.forEach(f => f()); mark(); again(); };
  mark();
  root.querySelectorAll<HTMLInputElement>('[data-view]').forEach(el => {
    const show = () => {
      el.style.setProperty('--v', (el.valueAsNumber - +el.min) / (+el.max - +el.min) * 100 + '%');
      el.parentElement!.querySelector('output')!.value = el.value + '%';
    };
    show();
    sliders.push(() => { el.value = String(boardView()[el.dataset.view as Key]); show(); });
    el.oninput = () => {
      setBoardView({ [el.dataset.view as Key]: el.valueAsNumber });
      show();
      mark();
      again();
    };
  });
}

let shown = '';
/** Settings page: the worn skin (or a sample while Classic is worn) with both sliders. */
export function editBoardView(body: HTMLElement): void {
  const themed = visibleBoards().filter(b => b.id !== 'classic'), worn = equippedBoard();
  const board = themed.find(b => b.id === (worn.id === 'classic' ? shown : worn.id)) ?? themed[0];
  shown = board.id;
  body.innerHTML = `
    <div class="control-caption">${worn.id === 'classic' ? `Sample: ${board.name}. Skins are sold in the Item Shop` : board.name}</div>
    <canvas class="board-preview" width="560" height="660" aria-hidden="true"></canvas>
    <div class="control-caption">Drag a figure to move it.</div>
    ${boardSliders()}
    ${boardPairs()}
    ${boardGlass}
    <div class="control-tabs">
      ${RESET}
      <button class="px-btn btn-sage" onclick="setSettingsTab('settings')">DONE</button>
    </div>`;
  body.scrollTop = 0;
  const paint = () => previewBoard(body.querySelector<HTMLCanvasElement>('.board-preview')!, board);
  paint();
  bindBoardSliders(body, paint);
}
