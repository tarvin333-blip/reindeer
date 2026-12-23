/** How big and how see-through the board scenery stands (PATCH 237, user: "let the player set it"). Used in Shop > SKINS and in Settings. */
import { VIEW_DEFAULT, VIEW_RANGE, boardView, equippedBoard, previewBoard, setBoardView, visibleBoards } from '../graphics/boardSkins';

type Key = 'size' | 'alpha';
const NAME: Record<Key, string> = { size: 'Size', alpha: 'Opacity' };
export function boardSliders(): string {
  const v = boardView();
  return (['size', 'alpha'] as const).map(k =>
    `<label class="control-slider board-slider">${NAME[k]}<input type="range" data-view="${k}" min="${VIEW_RANGE[k][0]}" max="${VIEW_RANGE[k][1]}" step="5" value="${v[k]}"><output></output></label>`).join('');
}
export function bindBoardSliders(root: HTMLElement, changed: () => void): void {
  let frame = 0;
  root.querySelectorAll<HTMLInputElement>('[data-view]').forEach(el => {
    const show = () => {
      el.style.setProperty('--v', (el.valueAsNumber - +el.min) / (+el.max - +el.min) * 100 + '%');
      el.parentElement!.querySelector('output')!.value = el.value + '%';
    };
    show();
    el.oninput = () => {
      setBoardView({ [el.dataset.view as Key]: el.valueAsNumber });
      show();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(changed);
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
    ${boardSliders()}
    <div class="control-caption">Bigger art covers more blocks. It turns glassy when you aim behind it.</div>
    <div class="control-tabs">
      <button class="px-btn" data-reset>RESET</button>
      <button class="px-btn btn-sage" onclick="setSettingsTab('settings')">DONE</button>
    </div>`;
  body.scrollTop = 0;
  const paint = () => previewBoard(body.querySelector<HTMLCanvasElement>('.board-preview')!, board);
  paint();
  bindBoardSliders(body, paint);
  body.querySelector<HTMLButtonElement>('[data-reset]')!.onclick = () => { setBoardView(VIEW_DEFAULT); editBoardView(body); };
}
