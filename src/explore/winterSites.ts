import { sharedImage } from '../graphics/assetLoader';

export const puzzleKinds = ['parcels', 'windmill', 'chimes', 'gondola', 'observatory'];
const cell = 56;
const atlas = import.meta.env.BASE_URL + 'assets/maps/puzzle_sites.webp?v=158';
const colors = ['#ffde72','#fffaff','#86ffff','#ffc185','#fff6aa'];

export function drawPuzzle(c: CanvasRenderingContext2D, frame: number, x: number, y: number, t: number) {
  const img = sharedImage(atlas);
  if (!img.naturalWidth) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(img, cell * frame, 0, cell, cell, x-56, y-100, 112, 112);
  c.restore();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  c.save();
  c.fillStyle = colors[frame];
  const alpha = c.globalAlpha;
  for (let i=0; i<9; i++) {
    const phase = (t*0.32+i*0.37)%1;
    const dx = Math.round((i*37)%93-46+Math.sin(t+i)*4);
    c.globalAlpha = alpha*Math.sin(Math.PI*phase);
    c.fillRect(x+dx,y-9-Math.round(phase*80),i%3===0 ? 3 : 2,2);
  }
  c.restore();
}

export function vignette(frame: number) {
  return `<div style="margin:auto;width:112px;height:112px;background:url('${atlas}') -${frame*112}px 0 no-repeat;background-size:672px 112px;image-rendering:pixelated"></div>`;
}

// The same expedition always gives the same clue, including after leaving and resuming.
export function winterPuzzle(frame: number, seed: number) {
  const n = seed % 3;
  switch (frame) {
    case 0: {
      const weights = [[4,7,1],[8,2,5],[6,3,1]][n];
      return { clue:'Pack the sleigh from heaviest to lightest.', labels:weights.map(w=>w+' kg'),
        order:[0,1,2].sort((a,b)=>weights[b]-weights[a]), result:'The last parcel fits perfectly!' };
    }
    case 1: {
      const compass = ['N','E','S','W'];
      const from = seed%4;
      return { clue:`Wind blows FROM ${compass[from]}. Which way does the windsock point?`,
        labels:compass, order:[(from+2)%4], result:'The rescue crew can fly again!' };
    }
    case 2: {
      const labels = ['Low','Mid','High'];
      const notes = [n,(n+1)%3,(n+2)%3,n];
      return { clue:'Play this echo backwards<br><b>'+notes.map(i=>labels[i]).join(' • ')+'</b>',
        labels, order:notes.reverse(), result:'The crystal door rings open!' };
    }
    case 3: {
      const weights = [2,4,7];
      const pair = [n,(n+1)%3];
      return { clue:`Load two different crates to balance ${weights[n]+weights[pair[1]]} kg. Either order works.`,
        labels:weights.map(w=>w+' kg'), order:pair, unordered:true, result:'The lift glides across the rift!' };
    }
    default: {
      const labels = ['Sun','Moon','Star'];
      const first = labels[n], last = labels[(n+2)%3];
      return { clue:`Align all three lenses. ${last} comes last. ${first} comes before ${labels[(n+1)%3]}.`,
        labels, order:[n,(n+1)%3,(n+2)%3], result:'A hidden constellation appears!' };
    }
  }
}

export function mountPuzzle(body: HTMLElement, frame: number, seed: number, solve: (result:string)=>void) {
  const puzzle = winterPuzzle(frame,seed);
  const picked: number[] = [];
  body.innerHTML = vignette(frame)+`<div style="text-align:center">${puzzle.clue}
    <div role="status" style="margin:6px 0;color:var(--sage-d)">0 / ${puzzle.order.length}</div>
    <div style="display:flex;gap:4px"></div></div>`;
  const status = body.querySelector('[role=status]')!;
  const row = body.lastElementChild!.lastElementChild!;
  puzzle.labels.forEach((label,i)=>{
    const button = document.createElement('button');
    button.textContent = label;
    button.className = 'px-btn btn-sage';
    button.style.cssText = 'flex:1;min-width:0;min-height:44px;padding:4px;font-size:15px';
    button.onclick = ()=>{
      const correct = puzzle.unordered ? puzzle.order.includes(i) && !picked.includes(i) : puzzle.order[picked.length]===i;
      if (!correct) {
        picked.length = 0;
        status.textContent = 'Try again from the start!';
        return;
      }
      picked.push(i);
      status.textContent = picked.map(k=>puzzle.labels[k]).join(' • ');
      if (picked.length === puzzle.order.length) solve(puzzle.result);
    };
    row.appendChild(button);
  });
}
