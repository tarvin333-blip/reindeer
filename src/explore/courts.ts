import { detailing, relic } from './courtDetail';
import { box, oval, hash } from './meadow';
import { REALMS } from '../data/realms';

// One glyph per 16px cell. Rows 4–13. The landing on row 14 follows the pass.
// . paving, : runner, = steps, + bridge, @ boss, ~ void, # wall.
// Every piece of furniture replaces one solid cell, including its foot shadow.
const plans:Record<number,string[]> = {
  1: [ // Commissary, dispatch table and open muster yard
    '##F#O#O########',
    '#c.....##F#R#R#',
    '#..ttt.#......#',
    '#......#..cc..#',
    '#...@.........#',
    '##....===.....#',
    '##ss..:::..sss#',
    '~~~...:::....c#',
    '~~~...:::....##',
    '~~~~~.:::..~~~~',
  ],
  2: [ // Glacier court: stepped dais, two long galleries
    '~~~~#P#T#P#~~~~',
    '~~~##..:..##~~~',
    '~~#F...@...F#~~',
    '~~#..==:==..#~~',
    '~#P...:::...P#~',
    '~#..~~:::~~..#~',
    '~#..~~:::~~..#~',
    '~#P...:::...P#~',
    '~~##..===..##~~',
    '~~~~~..:..~~~~~',
  ],
  3: [ // Barracks: pass the two offset shield walls
    '##RRR#F####F###',
    '#......#...cc.#',
    '#.cc...#..tt..#',
    '#........@....#',
    '###...........#',
    '~~#...ssssssss#',
    '~~#...........#',
    '~~#sssssss....#',
    '~~~~~#.......R#',
    '~~~~~~...######',
  ],
  4: [ // Hanging ice palace, western throne and eastern landing
    '##P#T#P#~~~~~~~',
    '#G..:..G~~~~~~~',
    '#...:..#~~~#G##',
    '#...@..#~~~...#',
    '#..===..+++...#',
    '##.....#~~~.P.#',
    '~##GG###~~~...#',
    '~~~~~~~#G..==.#',
    '~~~~~~#......G#',
    '~~~~~~#..######',
  ],
  5: [ // Krampus: chains, holding pens and a recessed infernal seat
    '###H#F#T#F#H###',
    '#c.#...:...#.c#',
    '#..H...:...H..#',
    '#..#...@...#..#',
    '#r.#.==:==.#.r#',
    '#.....:::.....#',
    '##..L.:::.L..##',
    '~~##..:::..##~~',
    '~~~~L.:::.L~~~~',
    '~~~~~.:::..~~~~',
  ],
  7: [ // Sugar kitchen with return stair around the baking island
    '#OO#F#JJJ##O#O#',
    '#.............#',
    '#...ttt..@.tt.#',
    '#...#.........#',
    '#...#########.#',
    '#...#JJJ#O#J#.#',
    '#==.#.........#',
    '#...#..ttttt..#',
    '#.............#',
    '######...######',
  ],
  8: [ // Ring observatory and open star well
    '~~~~~##A##~~~~~',
    '~~~#.......#~~~',
    '~~#...:::...#~~',
    '~#..:..~..@..#~',
    '~..:.~~~~~.:..~',
    'A..:.~~~~~.:..A',
    '~..:.~~~~~.:..~',
    '~#..:..~..:..#~',
    '~~#...:::...#~~',
    '~~~~~..+..~~~~~',
  ],
  9: [ // Gear train, service catwalk and offset switchback
    '#W#D#W#~~~~~~~~',
    '#.....#~~~#WDW#',
    '#...@.#~~~....#',
    '#.....++++....#',
    '##WDW##~~~#.==#',
    '~~~~~~~~~~#...#',
    '~~~#WDW#......#',
    '~~~#.....#WDW##',
    '~~~#==.########',
    '~~~#.....~~~~~~',
  ],
  10: [ // Organ loft, transept, narrow causeway
    '~~~~#UUUUU#~~~~',
    '~~~#P..:..P#~~~',
    '~~~#...@...#~~~',
    '~#U#..===..#U#~',
    'P.....:::.....P',
    '...L..:::..L...',
    'P....=====....P',
    '~###~~+++~~###~',
    '~~~~~~+++~~~~~~',
    '~~~~~P.:.P~~~~~',
  ],
};
const open = '.:=+@';
export type Court={left:number;rows:string[];boss:[number,number];zone:number};
export function assemble(kind:Uint8Array,cols:number,zone:number,gate:number):Court {
  const mid=cols>>1;
  const rows=plans[zone].map(r=>'~'+r+'~');
  const offset=gate-mid;
  rows.push(Array.from({length:17},(_,i)=>i-8>=Math.min(0,offset)&&i-8<=Math.max(0,offset)?'+':'~').join(''));
  const boss:[number,number]=[0,0];
  for(let j=0;j<4;j++)kind.fill(3,j*cols+mid-8,j*cols+mid+9);
  rows.forEach((row,j)=>[...row].forEach((tile,i)=>{
    kind[(4+j)*cols+mid+i-8]=open.includes(tile)?0:3;
    if(tile==='@') {boss[0]=i-8;boss[1]=j-5;}
  }));
  return {left:mid-8,rows,boss,zone};
}
type C=CanvasRenderingContext2D;
const ink='#140f29', white='#fffbdc',gold='#ffca64';
const scheme=[
  ['#472537','#af4031','#fac365','#fff0cd','#be8052'],
  ['#132753','#354da0','#9edfff','#f7ffff','#618abb'],
  ['#12253d','#9f273b','#e7b95f','#87fff5','#35617c'],
  ['#1f1649','#774eb1','#96e7ff','#e6feff','#534e97'],
  ['#250f2e','#971938','#eca049','#ff7752','#573247'],
  ...REALMS.slice(0,5).map(({palette:p})=>[p[9],p[10],p[11],p[12],p[3]]),
];

// Paint the static masonry once. Neighbours determine cliff faces and rug edges.
export function pave(c:C,room:Court,cols:number){
  const {rows,zone:z}=room;
  const [dark,main,trim,light,floor]=scheme[z-1];
  const left=((cols>>1)-8)*16;
  box(c,ink,left,0,272,240);
  for(let j=0;j<15;j++)for(let i=0;i<17;i++){
    const tile=rows[j-4]?.[i]??'~', x=left+i*16,y=j*16;
    const above=rows[j-5]?.[i]??'~';
    const r=(col:string,u:number,v:number,w=1,h=1)=>box(c,col,x+u,y+v,w,h);
    const n=hash(i+j*73);
    if(tile==='~'){
      r(dark,0,0,16,16);r('#09071e99',0,0,16,16);
      if(j<4 && rows[0][i]!=='~' && z!==8 && z!==9 && z!==10){
        // A recessed window between two courses of masonry.
        for(let k=0;k<16;k+=4){
          r(floor,0,k,16,3);r('#0e071ead',0,k,16,3);
          r(ink,(k+j)%8, k,1,3);
        }
        if(i%3===0 && j>=1){
          for(let k=0;k<16;k++){
            const h=(j-1)*16+k,w=Math.min(6,1+h);
            r(dark,7-w,k,2*w+2);
            if(h<30){r(trim,8-w,k,2*w);r(main,9-w,k,2*w-2);r(light,7,k,2);}
          }
          r(dark,0,11,16,2);
        }
        if(j===3){r(trim,0,12,16,1);r(dark,0,13,16,3);}
      }else if(above!=='~'){
        for(let k=0;k<16;k+=2){
          const d=5+(hash(n+k)%12);
          r(floor,k,0,2,d);r(dark,k,2,1,d-2);r('#10091e86',k,3,2,13);
        }
        r(trim,0,0,16,1);
      } else if(z===8||z===10||n%5===1) r(n%7?floor:light,n%14,(n>>5&15),2);
      continue;
    }
    if(tile==='#'||j===4){
      for(let k=0;k<16;k+=5){
        r(floor,0,k,16,4);r('#1008216a',0,k,16,4);
        r(dark,k%2?4:12,k,1,5);r('#ffffff27',0,k,16);
      }
      r(dark,0,12,16,4);r(trim,0,12,16);
      continue;
    }
    r(dark,0,0,16,16);r(floor,0,0,15,15);
    r('#ffffff29',0,0,15);r('#180e3138',0,14,15);
    if(z===1||z===9||tile==='+'){
      for(let k=0;k<16;k+=4){
        r(floor,0,k,16,3);r('#ffffff25',0,k,16);
        if(k===4||k===12)r(dark,n%9,k+1);
      }
    } else if(z===7&&(i+j)%2)r('#e7638177',0,0,15,15);
    else if(n%2)r('#130b2622',0,0,15,15);
    if(tile==='+'||tile==='='){
      r(trim,0,0,16);r('#ffffff29',0,2,16,10);
    }
    if(tile==='='){
      for(let k=0;k<16;k+=4){
        r(dark,0,k,16,4);r(floor,0,k,16,2);r(trim,0,k+1,16);
      }
    }
    if(tile===':'||tile==='@'&&above===':'){
      r(main,0,0,16,16);
      for(const s of [-1,1])if(rows[j-4][i+s]!==':'){
        r(trim,s<0?0:14,0,2,16);r(dark,s<0?3:12,0,1,16);
      }
      for(let k=-3;k<=3;k++)r(trim,5+Math.abs(k),7+k,7-2*Math.abs(k));
    }
    if(rows[j-3]?.[i]==='~')r(trim,0,14,16,2);
    if(above==='#')r('#0b062b55',0,0,16,5);
  }
  detailing(c,z,left,rows,scheme[z-1]);
}

// Local origin is the foot of a single prop, never the centre of a scene.
export function furnish(c:C,z:number,id:string,x:number,y:number,t:number){
  const [d,m,a,l,f]=scheme[z-1];
  const r=(col:string,u:number,v:number,w=1,h=1)=>box(c,col,x+u,y+v,w,h);
  const o=(col:string,u:number,v:number,w:number,h:number)=>oval(c,col,x+u,y+v,w,h);
  function post(u:number,h:number){
    r(ink,u-4,-h,9,h);r(f,u-3,1-h,7,h-2);r(a,u-3,1-h,2,h-2);
    for(const k of [-h,-h+4,-4]){r(d,u-5,k,11,4);r(a,u-5,k,11,2);r(l,u-4,k,5);}
  }
  function gem(u:number,v:number,s:number){
    for(let k=-s;k<=s;k++){
      const w=Math.floor((s-Math.abs(k))*.58);
      r(a,u-w,v+k,w*2+1);r(l,u-w,v+k,w+1);
    }
  }
  o('#0b052e80',0,-1,8,3);
  switch(id){
    case 'T':
      for(let k=0;k<5;k++){
        const h=53-6*k;
        for(const side of [-1,1]){
          const u=k*side*4;
          r(d,u-3,-h,7,h);r(m,u-2,2-h,5,h-4);r(a,u-2,1-h,5,2);
        }
      }
      for(const side of [-1,1]){
        post(side*16,41);gem(side*16,-44,6);
        r(d,side*12-4,-14,9,15);r(a,side*12-4,-14,9,3);
      }
      gem(0,-37,9);r(a,-10,-11,21,9);r(m,-9,-10,19,5);r(l,-9,-11,17);
      break;
    case 'P':post(0,37);gem(0,-41,7);break;
    case 'G':
      for(const u of [-5,5,0]){const h=u?13:25;gem(u,-h/2|0,h>>1);}
      break;
    case 'U':
      for(const u of [-5,0,5]){
        const h=22+Math.floor(32*(1+Math.cos((x+u-520)/13))/2);
        r(d,u-2,-h,5,h);r(a,u-1,1-h,3,h-2);r(l,u-1,1-h,1,h-3);r(d,u-1,4-h,3,4);
      }
      r(a,-8,-5,16,4);r(l,-8,-5,16);break;
    case 'F':
      r(d,-1,-32,2,31);r(gold,-9,-32,19,2);
      for(let k=0;k<23;k++){const w=k<17?7:23-k;r(m,-w,-30+k,w*2+1);r(a,-w,-30+k);r(a,w,-30+k);}
      gem(0,-20,5);break;
    case 'L':case 'O':
      if(id==='O'){
        r(d,-7,-32,14,30);r(f,-6,-30,12,28);o(ink,0,-10,7,9);
        for(const v of [-29,-25,-21])r(a,-7,v,15,1);
      }else post(0,8);
      for(let k=26;k>4;k-=2)o('#ff732309',0,-10,k,k);o('#ff5524',0,-9,5,6);
      o(gold,0,-9,3,5+Math.round(Math.sin(t*6+x)));r(white,-1,-11,2,6);
      r(d,-7,-4,15,5);r(gold,-6,-4,13);break;
    case 'H':case 'r':
      for(let u=-6;u<=6;u+=6)for(let v=-31;v<-1;v+=5){
        r(ink,u-2,v,5,6);r(a,u-1,v,3,5);r(d,u,v+1,1,3);
      }
      if(id==='r')for(const v of [-28,-10])r(f,-8,v,16,3);
      break;
    case 's':case 'R':
      for(const u of [-5,2]){
        r('#a16b47',u,-22,2,22);gem(u,-22,5);
      }
      r(d,-8,-12,16,9);r(a,-8,-12,16,2);
      if(id==='s')for(let k=0;k<15;k++){
        const w=Math.min(6,15-k);
        r(gold,-w,k-14,2*w+1);if(k>1)r('#9c3032',1-w,k-14,2*w-1);
        r(white,0,k-14);
      }
      break;
    case 't':case 'c':case 'J':
      r(ink,-8,-12,16,13);r('#834132',-7,-11,14,10);
      for(const u of [-6,5])r(gold,u,-10,2,9);
      r('#cb7c48',-8,-15,16,8);r('#ffcf86',-8,-9,16);
      if(id==='c')for(let k=0;k<9;k++)r('#d79156',k-4,-k-1,2);
      if(id==='t'){r(white,-6,-14,10,5);r(m,-3,-13,4);r(d,0,-11,2);}
      if(id==='J')for(const u of [-4,3]){
        r(gold,u-1,-24,3,6);o(u<0?'#49dbcf':'#f04875',u,-16,3,5);r(white,u-2,-19,2,4);
      }
      break;
    case 'D':post(0,29);r(gold,-8,-19,16,3);break;
    case 'A':case 'W': {
      post(0,10);
      const sky=id==='A', radius=sky?19:14;
      for(let i=0;i<144;i++){
        const theta=i*Math.PI/72+t*(sky?.35:-.4);
        const u=Math.round(radius*Math.cos(theta)),v=Math.round(radius*Math.sin(theta));
        if(sky){
          r(gold,u,v-23,2,2);r(a,u,Math.round(v*.38)-23);r(l,Math.round(u*.45),v-23);
        }else{
          if(i%12<6)r('#d48639',u-2,v-19,5,5);
          r(gold,Math.round(u*.8),Math.round(v*.8)-17,2,2);
          if(i%24===0)for(let k=1;k<12;k++)r(a,Math.round(u*k/14),Math.round(v*k/14)-17,2,2);
        }
      }
      o(d,0,sky?-23:-17,6,6);o(sky?l:gold,0,sky?-23:-17,4,4);
      if(sky)o(white,Math.round(19*Math.cos(t)),Math.round(19*Math.sin(t))-23,2,2);
      break;
    }
  }
}

export function fixtures(c:C,room:Court,cx:number,cy:number,t:number,queue:{y:number;draw:()=>void}[],hx:number,hy:number){
  if(cy>240)return;
  // Furniture anchors use the run of solid cells already reserved in the plan.
  const centers:Record<number,[number,number,number]>={
    1:[5,2,1],2:[8,0,0],3:[3,0,1],4:[5,0,0],5:[8,0,0],
    7:[6,2,1],8:[8,0,0],9:[4,0,1],10:[8,0,0]
  };
  const [anchor,rowIndex,span]=centers[room.zone];
  room.rows.forEach((row,j)=>[...row].forEach((tile,i)=>{
    if(open.includes(tile)||tile==='#'||tile==='~')return;
    const x=(room.left+i)*16+8,y=(5+j)*16-2;
    queue.push({y,draw:()=>{
      c.save();
      if(hy<y && y-hy<44 && Math.abs(x-hx)<21)c.globalAlpha=.45;
      const central=j===rowIndex && Math.abs(i-anchor)<=span;
      if(room.zone===3 && j===2 && (i===11||i===12)){
        if(i===11)relic(c,1,x-cx+8,y-cy,t);
      }else if(central && i===anchor){
        if(!relic(c,room.zone,x-cx,y-cy,t)) furnish(c,room.zone,tile,x-cx,y-cy,t);
      }else if(!central) furnish(c,room.zone,tile,x-cx,y-cy,t);
      c.restore();
    }});
  }));
}
