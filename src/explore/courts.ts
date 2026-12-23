import { detailing, relic } from './courtDetail';
import { box, hash } from './meadow';
import { sharedImage } from '../graphics/assetLoader';
import { REALMS } from '../data/realms';

// One glyph per 16px cell. Rows 4–13. The landing on row 14 follows the pass.
// . paving, : runner, = steps, + bridge, @ boss, ~ void, # wall.
// E the room's story, X the guardian's hoard (both stand on three solid cells: e, x). The hero walks up from below.
// Every piece of furniture replaces one solid cell, including its foot shadow.
const plans:Record<number,string[]> = {
  1: [ // Commissary: the locked pantry on the right, the general's map table and hoard on the left
    '##F##O##F#O##F#',
    '#xXx...#.eEe..#',
    '#..ttt.#......#',
    '#......#......#',
    '#...@.......R.#',
    '##....===.....#',
    '##ss..:::.....#',
    '~~~...:::...cc#',
    '~~~...:::....##',
    '~~~~~.:::..~~~~',
  ],
  2: [ // Glacier court: stepped dais, the frozen fisherman and the hoard in the two galleries
    '~~~~#P#T#P#~~~~',
    '~~~##..:..##~~~',
    '~~#F...@...F#~~',
    '~~#..==:==..#~~',
    '~#....:::....#~',
    '~#eEe~:::~xXx#~',
    '~#...~:::~...#~',
    '~#....:::....#~',
    '~~##..===..##~~',
    '~~~~~L.:.L~~~~~',
  ],
  3: [ // Barracks: two offset shield walls, the toymaker's cage between them
    '##RR##F####F###',
    '#......#......#',
    '#.xXx..#..tt..#',
    '#........@...t#',
    '###...........#',
    '~~#sss........#',
    '~~#........eEe#',
    '~~#..sss......#',
    '~~~~~#......cc#',
    '~~~~~~...######',
  ],
  4: [ // Hanging ice palace, western throne and the memory mirror on the eastern landing
    '##P#T#P#~~~~~~~',
    '#G..:xX#~~~~~~~',
    '#...:..#~~~####',
    '#...@..#~~~eEe#',
    '#..===..+++...#',
    '##.....#~~~...#',
    '~#######~~~...#',
    '~~~~~~~#G..==.#',
    '~~~~~~#......P#',
    '~~~~~~#..######',
  ],
  5: [ // Krampus: the children's cage and the hoard on either side of a recessed infernal seat
    '###H#F#T#F#H###',
    '####...:...####',
    '#eEe...:...xXx#',
    '#......@......#',
    '#..#.==:==.#..#',
    '#r....:::....c#',
    '##....:::....##',
    '~~##..:::..##~~',
    '~~~~L.:::.L~~~~',
    '~~~~~.:::..~~~~',
  ],
  7: [ // Sugar kitchen: return stair around the baking island, the sweet trap in the front room
    '#O##F##JJ#F####',
    '#..........xXx#',
    '#...ttt..@....#',
    '#...#.........#',
    '#...#########.#',
    '#...#JJ######.#',
    '#==.#.........#',
    '#...#.eEe.....#',
    '#c...........D#',
    '######...######',
  ],
  8: [ // Ring observatory, open star well and the caged star
    '~~~~~##A##~~~~~',
    '~~~#......L#~~~',
    '~~#eEe:::...#~~',
    '~#..:..~..@..#~',
    '~..:.~~~~~.:..~',
    'A..:.~~~~~.:..A',
    '~..:.~~~~~.:..~',
    '~#D.:..~..:xX#~',
    '~~#...:::....#~',
    '~~~~~..+..~~~~~',
  ],
  9: [ // Gear train, service catwalk and the workbench with the clockwork fawn
    '#F#D#F#~~~~~~~~',
    '#.....#~~~#####',
    '#...@.#~~~eEe.#',
    '#.....++++....#',
    '#######~~~#.==#',
    '~~~~~~~~~~#..W#',
    '~~~#####......#',
    '~~~#xXx..#eDe##',
    '~~~#==..#######',
    '~~~#L....~~~~~~',
  ],
  10: [ // Organ loft, the scales in the west transept, the hoard in the east, narrow causeway
    '~~~~#UeeeU#~~~~',
    '~~~#P..:..P#~~~',
    '~~~#...@...#~~~',
    '~###..===..###~',
    'P.eEe.:::.xXx.P',
    '......:::......',
    'L....=====....L',
    '~#D#~~+++~~#D#~',
    '~~~~~~+++~~~~~~',
    '~~~~~P.:.P~~~~~',
  ],
};
const open = '.:=+@';
type Spot=[number,number];
export type Court={left:number;rows:string[];boss:Spot;story:Spot;hoard:Spot;zone:number};
export function assemble(kind:Uint8Array,cols:number,zone:number,gate:number):Court {
  const mid=cols>>1;
  const rows=plans[zone].map(r=>'~'+r+'~');
  const offset=gate-mid;
  rows.push(Array.from({length:17},(_,i)=>i-8>=Math.min(0,offset)&&i-8<=Math.max(0,offset)?'+':'~').join(''));
  const at:Record<string,Spot>={'@':[0,0],E:[0,0],X:[0,0]};
  for(let j=0;j<4;j++)kind.fill(3,j*cols+mid-8,j*cols+mid+9);
  rows.forEach((row,j)=>[...row].forEach((tile,i)=>{
    kind[(4+j)*cols+mid+i-8]=open.includes(tile)?0:3;
    if(at[tile]) at[tile]=[i-8,j-5];
  }));
  return {left:mid-8,rows,boss:at['@'],story:at.E,hoard:at.X,zone};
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

/**
 * Furniture (PATCH 235): `court-kit.webp`, 64px cells, feet on row 62. Rows 0-2 = still pieces (16 per row),
 * from row 3 on two animated pieces per row (8 frames each). One glyph = one kind of piece per zone.
 */
const kit = ():string => `${import.meta.env.BASE_URL}assets/maps/court-kit.webp`;
export const courtArt = ():string[] => [kit()];
const pieces:Record<number,Record<string,number>> = {
  1:{F:1,O:0,c:2,R:3,s:4,t:2}, 2:{P:16,F:17,L:20}, 3:{R:5,F:6,c:7,t:8,s:9}, 4:{P:18,G:19},
  5:{H:15,F:11,c:12,r:13,L:14}, 7:{O:32,J:33,t:34,F:35,D:36,c:37}, 8:{A:23,D:22,L:25}, 9:{W:40,D:41,R:43,F:44,L:46}, 10:{P:26,U:27,L:28,D:29}
};
const moving = [0,14,20,28,32,40];
const wide:Record<number,number> = {2:54,4:50,7:54,9:50,19:46,33:46};
// Local origin is the foot of a single prop, never the centre of a scene.
export function furnish(c:C,z:number,id:string,x:number,y:number,t:number){
  const n=pieces[z]?.[id], img=sharedImage(kit());
  if(n===undefined||!img.naturalWidth)return;
  const m=moving.indexOf(n);
  const col=m<0?n%16:(m%2)*8+Math.floor(t*7+x*.13)%8, row=m<0?n>>4:3+(m>>1);
  c.drawImage(img,col*64,row*64,64,64,Math.round(x)-32,Math.round(y)-62,64,64);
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
    // A run of equal cells holds as many pieces as really fit, spread evenly.
    let from=i,to=i;
    while(row[from-1]===tile)from--;
    while(row[to+1]===tile)to++;
    const n=to-from+1, fit=Math.max(1,Math.round(n*16/(wide[pieces[room.zone]?.[tile]]??16)));
    const run=n>1&&!(j===rowIndex&&Math.abs(i-anchor)<=span)?i-from:-1;
    if(run>=fit)return;
    const x=run<0?(room.left+i)*16+8:Math.round((room.left+from+(run+.5)*n/fit)*16), y=(5+j)*16-2;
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
