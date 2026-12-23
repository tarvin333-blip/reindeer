import { drawFox } from './poiArt';
// Four rotations of each trail keep the route stable on a resumed trip.
const trails = [
  ['S..#','.#.K','..##','#..H'],
  ['S.#H','#..K','..#.','.##.'],
  ['S.#K','.#..','...#','##.H'],
  ['S..H','##.#','K...','..#.'],
  ['S#..','...#','.#.K','H#..']
];
export function rescueTrail(zone: number, seed: number) {
  const rows = trails[zone-1];
  return Array.from({length:16}, (_,i)=>{
    let x=i%4, y=i>>2;
    for(let j=0;j<seed%4;j++) [x,y]=[y,3-x];
    return rows[y][x];
  });
}

export function mountRescue(body:HTMLElement,zone:number,seed:number,solve:()=>void) {
  const map=rescueTrail(zone,seed);
  let pos=map.indexOf('S'), hasKey=false, finished=false;
  body.innerHTML='<div style="text-align:center">Tap a neighboring snow tile. Find the key, then reach the cabin.</div><div style="display:grid;grid-template-columns:repeat(4,44px);gap:3px;justify-content:center;margin:6px auto"></div><div role="status" style="text-align:center"></div>';
  const grid=body.children[1], status=body.children[2];
  const tiles=map.map((kind,i)=>{
    const btn=document.createElement('button');
    btn.style.cssText='height:44px;padding:0;display:grid;place-items:center;border:2px solid #607697';
    const canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.className='px';
    btn.append(canvas);grid.append(btn);
    btn.onclick=()=>{
      if(finished || Math.abs(pos%4-i%4)+Math.abs((pos>>2)-(i>>2))!==1 || kind==='#')return;
      if(kind==='H'&&!hasKey){status.textContent='Locked! Find the gold key first.';return;}
      pos=i;
      if(kind==='K')hasKey=true;
      if(kind==='H'){finished=true;solve();return;}
      paint();
    };
    return btn;
  });
  function paint(){
    status.textContent=hasKey?'Key found! Return to the cabin.':'Find the gold key.';
    tiles.forEach((btn,i)=>{
      const k=map[i], wall=k==='#', near=Math.abs(pos%4-i%4)+Math.abs((pos>>2)-(i>>2))===1;
      btn.disabled=wall||!near;
      btn.style.background=wall?'#344668':near?'#fff6d5':'#b7daee';
      btn.style.borderColor=near&&!wall?'#c68b36':'#607697';
      const c=(btn.firstChild as HTMLCanvasElement).getContext('2d')!;
      c.clearRect(0,0,32,32);
      const art=i===pos?0:k==='H'?3:k==='K'&&!hasKey?2:wall?4:-1;
      if(art>=0)drawFox(c,art,0,0);
      btn.setAttribute('aria-label', (['Fox','','Key','Cabin','Hole'][art]??'Snow')+' '+(i+1));
    });
  }
  paint();
}
