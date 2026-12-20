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

const fox = ['r.....r','ror.ror','rooooor','okoooko','wwokoww','.wwwww.','..rrr..'];
const key = ['..yy...','.y..y..','.y..y..','..yy...','...y...','...yyy.','...y...'];
const hut = ['...w...','..www..','.wwwww.','wrrrrrw','.tytyt.','.ttktt.','.ttktt.'];
const palette:Record<string,string>={r:'#b33f38',o:'#ff9140',w:'#fff8e6',k:'#37233f',y:'#ffcf49',t:'#92503d'};
function sprite(c: CanvasRenderingContext2D, rows:string[], x:number, y:number, scale:number) {
  rows.forEach((row,j)=>[...row].forEach((p,i)=>{
    if(p!=='.'){c.fillStyle=palette[p]; c.fillRect(x+i*scale,y+j*scale,scale,scale);}
  }));
}

export function drawRescue(c:CanvasRenderingContext2D,x:number,y:number,t:number,zone:number,done:boolean) {
  c.save();
  c.translate(Math.round(x)-56,Math.round(y)-96);
  c.scale(2,2);
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  const trim=['#23826c','#3c5e96','#7270c4','#426a89','#ac3752'][zone-1];
  rect(4,41,48,6,'#7398b9');rect(2,39,52,5,'#c6e6fa');rect(5,38,46,4,palette.w);
  for(const a of [6,48]){
    rect(a,27,2,12,'#654043');
    for(let i=0;i<3;i++){
      rect(a-3-i,19+5*i,8+2*i,6,trim);
      rect(a-2-i,18+5*i,6+2*i,2,palette.w);
    }
  }
  rect(12,20,32,19,'#64364a');
  for(let i=0;i<5;i++)rect(13,20+i*4,30,3,i%2?'#ad6042':'#ce7951');
  rect(34,7,5,10,'#79424a');rect(33,6,7,2,palette.w);
  for(let i=0;i<10;i++){
    rect(26-2*i,3+2*i,4+4*i,4,trim);
    rect(26-2*i,2+2*i,4+4*i,2,i%3===2?'#a0c3db':palette.w);
    rect(25-2*i,3+2*i,2,2,'#6086a6');
    rect(29+2*i,3+2*i,2,2,'#6086a6');
  }
  rect(23,11,10,9,trim);rect(24,10,8,2,trim);
  rect(25,12,6,6,'#6f3943');rect(26,13,4,4,palette.y);
  rect(27,13,1,4,palette.w);rect(26,14,4,1,palette.w);
  rect(8,21,40,2,'#add6ef');rect(8,20,40,2,palette.w);
  rect(23,25,10,14,palette.k);rect(24,26,8,13,done?'#ffd478':trim);
  rect(30,32,1,2,palette.y);
  for(const a of [15,35]){
    rect(a,26,6,7,palette.k);rect(a+1,27,4,5,'#ffcf66');
    rect(a+3,27,1,5,'#9d5239');rect(a,29,6,1,'#9d5239');rect(a-1,33,8,2,palette.w);
  }
  const tick=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.floor(t*3)%4;
  if(!done) sprite(c,fox,12,35-(tick===1?1:0),1);
  else sprite(c,fox,24,32,1);
  rect(37,37,5,4,trim);rect(38,36,3,2,'#eb4851');
  rect(36,41,7,1,'#845548');
  c.restore();
}

export function mountRescue(body:HTMLElement,zone:number,seed:number,solve:()=>void) {
  const map=rescueTrail(zone,seed);
  let pos=map.indexOf('S'), hasKey=false, finished=false;
  body.innerHTML='<div style="text-align:center">Tap a neighboring snow tile. Find the key, then reach the cabin.</div><div style="display:grid;grid-template-columns:repeat(4,44px);gap:3px;justify-content:center;margin:6px auto"></div><div role="status" style="text-align:center"></div>';
  const grid=body.children[1], status=body.children[2];
  const tiles=map.map((kind,i)=>{
    const btn=document.createElement('button');
    btn.style.cssText='height:44px;padding:0;display:grid;place-items:center;border:2px solid #607697';
    const canvas=document.createElement('canvas');canvas.width=canvas.height=28;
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
      c.clearRect(0,0,28,28);
      const art=i===pos?fox:k==='H'?hut:k==='K'&&!hasKey?key:null;
      if(art)sprite(c,art,0,0,4);
      if(wall){c.fillStyle='#7295b3';c.fillRect(4,12,20,4);c.fillRect(12,8,4,12);}
      btn.setAttribute('aria-label', (art===fox?'Fox':art===hut?'Cabin':art===key?'Key':wall?'Gap':'Snow')+' '+(i+1));
    });
  }
  paint();
}
