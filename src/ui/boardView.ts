/** How big and how see-through the board scenery stands (PATCH 237, user: "let the player set it"). Used in Shop > SKINS and in Settings. */
import { VIEW_DEFAULT, VIEW_RANGE, boardView, dragPreview, equippedBoard, previewBoard, setBoardView, visibleBoards, type Pair } from '../graphics/boardSkins';

type Key = 'size' | 'alpha';
const NAME: Record<Key, string> = { size: 'Size', alpha: 'Opacity' };
export function boardSliders(): string {
  const v = boardView();
  return (['size', 'alpha'] as const).map(k =>
    `<label class="control-slider board-slider">${NAME[k]}<input type="range" data-view="${k}" min="${VIEW_RANGE[k][0]}" max="${VIEW_RANGE[k][1]}" step="5" value="${v[k]}"><output></output></label>`).join('');
}
const PAIRS: [Pair, string][] = [['both', 'BOTH'], ['left', 'LEFT x2'], ['right', 'RIGHT x2']];
const RESET = '<button class="px-btn" data-reset>RESET</button>';
/** Both figures, or the same one on both sides (turned round or not). `reset` = with the way back to the first look. */
export const boardPairs = (reset = false): string =>
  `<div class="board-pairs">${PAIRS.map(([id, name]) => `<button class="px-btn" data-pair="${id}">${name}</button>`).join('')}<button class="px-btn" data-mirror>MIRROR</button>${reset ? RESET : ''}</div>`;
export function bindBoardSliders(root: HTMLElement, changed: () => void): void {
  let frame = 0;
  const again = (): void => { cancelAnimationFrame(frame); frame = requestAnimationFrame(changed); };
  const canvas = root.querySelector<HTMLCanvasElement>('.board-preview');
  if (canvas && root.querySelector('[data-view]')) dragPreview(canvas, () => { mark(); again(); });
  const pairs = [...root.querySelectorAll<HTMLButtonElement>('[data-pair]')], mirror = root.querySelector<HTMLButtonElement>('[data-mirror]'), reset = root.querySelector<HTMLButtonElement>('[data-reset]');
  const sliders: (() => void)[] = [];
  const mark = (): void => {
    const v = boardView();
    pairs.forEach(b => b.classList.toggle('btn-gold', b.dataset.pair === v.pair));
    // grey while everything is as it came
    if (reset) reset.disabled = (Object.keys(VIEW_DEFAULT) as (keyof typeof v)[]).every(k => v[k] === VIEW_DEFAULT[k]);
    if (!mirror) return;
    mirror.disabled = v.pair === 'both';
    mirror.classList.toggle('btn-sage', v.mirror && v.pair !== 'both');
    mirror.textContent = v.pair === 'both' ? 'MIRROR' : `MIRROR ${v.mirror ? 'ON' : 'OFF'}`;
  };
  pairs.forEach(b => { b.onclick = () => { setBoardView({ pair: b.dataset.pair as Pair }); mark(); again(); }; });
  if (mirror) mirror.onclick = () => { setBoardView({ mirror: !boardView().mirror }); mark(); again(); };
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
    <div class="control-caption">Drag a figure to move it. It turns glassy when you aim behind it.</div>
    ${boardSliders()}
    ${boardPairs()}
    <div class="control-tabs">
      ${RESET}
      <button class="px-btn btn-sage" onclick="setSettingsTab('settings')">DONE</button>
    </div>`;
  body.scrollTop = 0;
  const paint = () => previewBoard(body.querySelector<HTMLCanvasElement>('.board-preview')!, board);
  paint();
  bindBoardSliders(body, paint);
}
