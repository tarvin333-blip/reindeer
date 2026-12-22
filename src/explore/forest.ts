import { candyArt } from './candy';
import { forgeArt } from './magma';
import { REALMS } from '../data/realms';
// PATCH 128. Static terrain is baked once; only the visible canopy and glints animate.
import { box, hash, oval, stamp, strip } from './meadow';
type C = CanvasRenderingContext2D;
const white = '#fffdf1',
  ruby = '#d93645',
  gold = '#ffc34f',
  ink = '#372940';
const themes = [
  // floor, shade, fleck, path, path edge, water, depths, shore, glint, needles (shadow/mid/light), snow
  [
    '#e0eff8',
    '#c9dfee',
    '#f8feff',
    '#edc5a2',
    '#be9079',
    '#48b9cf',
    '#258ab4',
    '#8ee8e0',
    '#e1fff2',
    '#123f50',
    '#166557',
    '#389373',
    '#faffff',
  ],
  [
    '#93adc9',
    '#819bbe',
    '#b9d3e3',
    '#8399b3',
    '#566989',
    '#679cc0',
    '#3d648e',
    '#91eafa',
    '#f5ffff',
    '#172d4b',
    '#244566',
    '#52839c',
    '#d5ecfa',
  ],
  [
    '#517fa5',
    '#42668e',
    '#689ec0',
    '#78bec9',
    '#367799',
    '#0e809b',
    '#10416b',
    '#24e5ed',
    '#b5fff9',
    '#142b53',
    '#165787',
    '#449eb4',
    '#afffff',
  ],
  [
    '#736594',
    '#5b507e',
    '#877bab',
    '#9485ab',
    '#49456d',
    '#241941',
    '#100e27',
    '#494579',
    '#91efff',
    '#231d48',
    '#403a78',
    '#8263b0',
    '#bac3ff',
  ],
  [
    '#c6ddec',
    '#93b6d5',
    '#e5faff',
    '#9b274f',
    '#edbf6d',
    '#448ac2',
    '#295b97',
    '#71daf9',
    '#d5feff',
    '#233665',
    '#416397',
    '#80b3ce',
    '#f7ffff',
  ],
];
themes.push(...REALMS.map(({palette:p})=>p));
function spark(c: C, x: number, y: number, f: number, col: string) {
  box(c, col, x, y);
  if (f === 0) {
    box(c, col, x - 1, y, 3);
    box(c, col, x, y - 1, 1, 3);
    box(c, white, x, y);
  }
}
// Unequal swept boughs overlap at the trunk. Snow rests on the upper face of each branch.
function evergreen(c: C, z: number, v: number, f: number) {
  const p = themes[z - 1],
    sway = [0, 1, 0, -1][f],
    height = [36, 29, 38, 24, 32, 34][v],
    top = 40 - height;
  const lean = (v % 3) - 1;
  box(c, ink, 13, 31, 6, 10);
  box(c, '#93563b', 14, 32, 3, 8);
  box(c, '#d48c52', 14, 35, 1, 4);
  for (let level = 3; level >= 0; level--) {
    const t = level / 3,
      cy = top + Math.floor((height - 14) * t);
    const cx = 16 + Math.round((1 - t) * (sway + lean * 2));
    const width = 5 + level * 2 + (v === 2 ? -1 : v === 1 ? 2 : 0);
    for (const side of [-1, 1]) {
      const len = width + ((v + level + (side > 0 ? 1 : 0)) % 3);
      for (let a = len; a >= 0; a--) {
        const n = a / len,
          x = cx + a * side;
        const y = cy + Math.floor(7 * n + Math.sin(n * Math.PI) * 2) + (side === 1 ? 1 : 0);
        const tuft = (a + v + level) % 4,
          hanging = tuft === 0 ? 2 : tuft === 1 ? 1 : 0;
        const h = Math.floor(9 - 6 * n) + hanging;
        box(c, p[9], x, y, 1, h);
        box(c, p[10], x, y, 1, h - 2);
        if (side < 0 || tuft === 1) box(c, p[11], x, y, 1, Math.max(1, h - 4));
        if (z !== 3 && (n < 0.83 || level === 0)) {
          const snow = 1 + Math.floor((1 - n) * 3) + ((a + level) % 5 === 0 ? 1 : 0);
          box(c, z === 4 ? '#b793d6' : '#91c5d6', x, y, 1, snow + 1);
          if (side < 0 || n < 0.45 || tuft === 0) box(c, p[12], x, y - 1, 1, snow);
        }
      }
    }
    if ((v === 0 || v === 4) && level > 0) {
      for (let a = -width + 2; a <= width - 2; a++) {
        const y = cy + 7 + Math.round(2 * Math.cos((a * 3) / width));
        box(c, '#774939', cx + a, y);
        if ((a + width) % 5 === 2) {
          const bright = (f + level + a + 12) % 4 === 0;
          box(c, bright ? gold : ruby, cx + a - 1, y, 3, 3);
          box(c, white, cx + a - 1, y);
          if (bright) spark(c, cx + a, y, 0, gold);
        }
      }
    }
  }
  if (v === 0) {
    const x = 16 + sway + lean * 2;
    box(c, gold, x - 2, top, 5, 2);
    box(c, gold, x, top - 2, 1, 6);
    spark(c, x, top, f, white);
  }
}
function shard(c: C, x: number, y: number, h: number, r: number, tilt: number, colors: string[]) {
  for (let a = 0; a < h; a++) {
    const w = Math.min(r, Math.floor((h - a) * 0.6)),
      mid = x + Math.round((tilt * a) / h);
    box(c, colors[0], mid - w, y - a, w * 2 + 1);
    box(c, colors[1], mid - w, y - a, w + 1);
    if (a > h * 0.38) box(c, colors[2], mid - w, y - a, 1 + Math.floor(w / 2));
    if (a > h * 0.75) box(c, white, mid, y - a);
  }
}
// Endgame scenery
function realmProp(c:C,z:number,v:number,f:number) {
  const {theme,palette:p}=REALMS[z-6];
  const [dark,mid,light,cap]=p.slice(9);
  const h=12+v%3*3, x=16, y=40-h;
  oval(c,p[1],x,39,12,3);
  box(c,dark,12,y,8,h);
  box(c,mid,14,y,4,h);
  if (theme===0 || theme===4) {
    for (const d of [-7,7,0]) {
      const top=y-(d===0?15:4)+v%2*3;
      for(let j=top;j<39;j++){
        const w=Math.min(d===0?6:4,1+Math.floor((j-top)/2));
        box(c,dark,x+d-w,j,w*2+1);
        box(c,mid,x+d-w+1,j,w);
        box(c,light,x+d-w,j,1);
        if(j-top<4 || (j+v)%9===0)box(c,cap,x+d-w,j,w);
      }
      box(c,cap,x+d+f,top+3-f*2,2,2);
    }
  } else if (theme===1) {
    for(let j=y;j<39;j+=5)box(c,cap,13,j,5,2);
    oval(c,dark,x,y-3,12,12);
    oval(c,cap,x,y-4,11,11);
    for(let j=0;j<64;j++){
      const a=j*.19+v+f*.09,r=j*.14;
      box(c,mid,15+Math.round(Math.cos(a)*r),y-5+Math.round(Math.sin(a)*r),3,3);
    }
    box(c,'#fff',10,y-11,4,2);
  } else {
    if(theme===3)for(let j=0;j<8;j++){
      const a=j*Math.PI/4+f*.19;
      box(c,light,14+Math.round(11*Math.cos(a)),y-6+Math.round(11*Math.sin(a)),5,5);
    }
    oval(c,dark,x,y-4,11,11);
    oval(c,light,x,y-4,10,10);
    oval(c,mid,x,y-4,8,8);
    if(theme===2){
      for(let j=-15;j<16;j++)box(c,cap,x+j,y-4-Math.floor(j/3),1,2);
      box(c,p[7],5+f*6,y-11,3,3);
    }else{
      box(c,cap,x,y-10,2,7);
      box(c,cap,x,y-4,6,2);
      box(c,dark,13,32,6,6);
      box(c,cap,13+[0,1,3,1][f],34,3,3);
    }
  }
}
function prop(c: C, z: number, v: number, f: number) {
  if (z>5) return realmProp(c,z,v,f);
  const p = themes[z - 1];
  oval(c, '#35294c44', 16, 39, 13, 3);
  if ((z === 1 && v < 5) || (z === 2 && v < 3)) {
    evergreen(c, z, v, f);
    return;
  }
  if (z === 1) {
    for (let j = 0; j < 3; j++) {
      const x = 7 + j * 8,
        y = 34 - (j % 2) * 6;
      oval(c, p[9], x, y, 7, 6);
      oval(c, p[11], x, y - 2, 6, 4);
      oval(c, white, x, y - 5, 5, 2);
      box(c, ruby, x - 2, y, 3, 3);
      box(c, gold, x + 2, y - 1, 2, 2);
    }
    return;
  }
  if (z === 5) {
    // Alternating crenellated walls and pointed watchtowers.
    const tower = v >= 4,
      top = tower ? 15 : 22,
      x = tower ? 6 : 8,
      w = 32 - x * 2;
    box(c, p[9], x, top, w, 40 - top);
    for (let y = top + 2; y < 38; y += 5) {
      box(c, p[10], x + 1, y, w - 2, 4);
      box(c, p[11], x + 1, y, w - 2, 1);
      box(c, p[9], x + 4 + (y % 2) * 7, y, 1, 4);
    }
    for (const y of [top, 37]) {
      box(c, p[9], x - 1, y - 1, w + 2, 4);
      box(c, p[11], x - 1, y, w + 2, 2);
      box(c, p[12], x - 1, y, w + 2);
    }
    if (tower) {
      for (let j = 0; j < 13; j++) {
        const r = Math.floor(j * 0.8);
        box(c, p[9], 16 - r, j + 2, 2 * r + 1);
        box(c, p[7], 16 - r, j + 2, r + 1);
        box(c, p[12], 16 - r, j + 2, 2);
      }
      box(c, gold, 15, 1, 3, 3);
      box(c, p[9], 12, 22, 8, 12);
      box(c, p[9], 14, 20, 4, 3);
      box(c, f === 2 ? white : gold, 14, 23, 4, 9);
      box(c, p[9], 15, 23, 1, 9);
      box(c, p[9], 13, 26, 6);
    } else {
      for (const xx of [8, 14, 20]) {
        box(c, p[9], xx, top - 6, 4, 5);
        box(c, p[11], xx, top - 6, 3, 4);
        box(c, white, xx, top - 6, 4);
      }
      if (v === 1) {
        box(c, p[3], 12, 23, 8, 11);
        box(c, gold, 15, 24, 2, 7);
        box(c, gold, 13, 26, 6, 2);
      }
    }
    return;
  }
  if (z === 2 || (z === 3 && v < 3) || (z === 4 && v < 4)) {
    // Layered ice shelves, vertical fractures and hanging icicles.
    const top = 7 + (v % 3) * 4;
    for (let j = 0; j < 22; j++) {
      const h = top + Math.floor(Math.abs(10 - j) / 3) + (hash(j + v) % 3);
      const x = j + 5;
      box(c, p[9], x, h, 1, 40 - h);
      box(c, p[10], x, h, 1, 34 - h - (j % 5));
      if (j % 7 < 4) box(c, p[11], x, h, 1, 28 - h + (j % 6));
      box(c, p[12], x, h, 1, 3 + (j % 4));
      if (j % 5 === 0) box(c, p[12], x, h + 3, 1, 5 + (j % 7));
    }
    if (z === 2 && v !== 3) {
      // Trapped hare or wrecked cart under a blue sheet of ice.
      const dark = '#132747';
      box(c, '#74b9d0', 6, 15, 19, 20);
      box(c, '#bcecf5', 7, 16, 2, 16);
      box(c, '#5284a2', 22, 16, 3, 18);
      if (v === 4) {
        oval(c, dark, 14, 29, 6, 4);
        oval(c, dark, 19, 25, 4, 4);
        box(c, dark, 17, 15, 2, 8);
        box(c, dark, 14, 17, 2, 4);
        box(c, dark, 15, 20, 2, 4);
        box(c, '#d8ffff', 20, 24);
        box(c, dark, 8, 25, 3, 3);
        box(c, dark, 16, 32, 6, 2);
      } else {
        box(c, dark, 8, 24, 15, 6);
        box(c, p[10], 9, 26, 13);
        for (const x of [10, 20]) {
          oval(c, dark, x, 31, 3, 3);
          oval(c, p[11], x, 31, 1, 1);
        }
        for (let j = 0; j < 9; j++) box(c, dark, 10 + j, 25 - j, 2, 2);
      }
      box(c, '#96f4ff31', 6, 15, 19, 20);
      for (let j = 0; j < 10; j++) box(c, '#deffff99', 7 + j, 24 - j, 2);
    }
    spark(c, 10 + v, top + 3, f, p[8]);
    return;
  }
  const col =
    z === 3
      ? ['#156088', '#19b4bf', '#a2fff7']
      : v % 2
        ? ['#3f468d', '#2999bb', '#6dffee']
        : ['#573689', '#a466dc', '#f4aeff'];
  shard(c, 15, 37, 20 + v * 3, 7, v % 2 ? 3 : -2, col);
  shard(c, 11, 39, 13 + v, 5, -6, col);
  shard(c, 21, 40, 16 + v, 5, 5, col);
  spark(c, 14, 17 - v * 3, f, p[8]);
  spark(c, 23, 25, (f + 2) % 4, p[8]);
}
function ornament(c: C, z: number, i: number) {
  const p = themes[z - 1];
  oval(c, '#49395230', 8, 13, 7, 2);
  if (i === 0) {
    // Paired lantern posts at the village entrance.
    box(c, ink, 7, 3, 3, 11);
    box(c, ink, 4, 3, 9, 7);
    box(c, p[9], 3, 2, 11, 2);
    box(c, p[12], 5, 1, 7, 2);
    box(c, z === 4 ? p[7] : gold, 5, 4, 7, 5);
    box(c, white, 6, 4, 3, 4);
    box(c, ink, 8, 4, 1, 5);
  } else if (z === 1) {
    if (i === 1) {
      box(c, white, 5, 4, 3, 10);
      box(c, white, 6, 2, 6, 3);
      box(c, white, 10, 4, 3, 3);
      for (let y = 5; y < 14; y += 4) box(c, ruby, 5, y, 3, 2);
      box(c, ruby, 8, 2, 2, 3);
    } else {
      for (let j = 0; j < 3; j++) {
        oval(c, p[10], 4 + j * 4, 10 - (j % 2) * 3, 3, 2);
        box(c, ruby, 4 + j * 3, 10 - j, 2, 2);
      }
      box(c, white, 3, 7, 4, 1);
    }
  } else if (z === 3) {
    for (const x of [4, 9]) {
      box(c, p[9], x, 7 + (x % 3), 2, 6);
      oval(c, p[7], x, 6 + (x % 3), 3, 2);
      box(c, p[8], x - 1, 5 + (x % 3), 2);
    }
  } else if (z === 5) {
    box(c, p[9], 5, 10, 6, 4);
    box(c, gold, 7, 4, 2, 7);
    box(c, p[9], 4, 6, 8, 2);
    oval(c, p[7], 8, 4, 2, 3);
    box(c, white, 7, 3, 1, 3);
  } else {
    const col = z === 4 ? ['#7c529c', '#cb82db', '#fff1ff'] : ['#6497ba', '#96deef', '#ffffff'];
    shard(c, 6, 13, 6 + i, 2, -2, col);
    shard(c, 10, 13, 6, 2, 2, col);
  }
}
function build(z: number) {
  const p = themes[z - 1];
  return {
    canopy: strip(32, 44, 24, (c, i) => prop(c, z, i >> 2, i % 4)),
    decor: strip(16, 16, 3, (c, i) => ornament(c, z, i)),
    ground: strip(16, 16, 8, (c, i) => {
      box(c, p[0], 0, 0, 16, 16);
      for (let j = 0; j < 5; j++) {
        const v = hash(98 + i * 7 + j);
        box(c, j % 2 ? p[1] : p[2], v % 14, (v >>> 9) % 16, 1 + (v % 3));
      }
      if (z === 5) {
        box(c, p[1], 0, 0, 16);
        box(c, p[1], 0, 0, 1, 16);
        box(c, p[2], 1, 1, 15);
        box(c, p[2], 1, 1, 1, 15);
        for (let j = 0; j < 4; j++) {
          box(c, p[1], 6 + j, 8 - j);
          box(c, p[1], 6 + j, 8 + j);
        }
      }
      if (i === 7 && z !== 5) {
        box(c, p[1], 2, 10, 10, 2);
        box(c, p[2], 4, 9, 8);
        box(c, p[1], 10, 7, 3);
      }
    }),
    edges: strip(16, 16, 32, (c, i) => {
      const wet = i >= 16;
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const a = Math.min(i & 1 ? y : 16, i & 4 ? 15 - y : 16),
            b = Math.min(i & 8 ? x : 16, i & 2 ? 15 - x : 16);
          const d = Math.min(a, b, Math.floor((a + b - 2) * 0.75)),
            v = hash(x + 16 * y);
          let col = wet ? (d < 1 ? p[2] : d === 1 ? p[4] : d < 4 ? p[7] : p[5]) : d < 1 ? p[0] : d === 1 ? p[4] : p[3];
          if (!wet && d > 2 && (v % 19 === 1 || (z === 5 && (x === 3 || x === 12 || (x === 8 && y === 7))))) col = p[4];
          box(c, col, x, y);
        }
    }),
  };
}
const kits = new Map<number, ReturnType<typeof build>>();
export function forestKit(z: number) {
  if (z > 5) z = 6 + REALMS[z-6].theme;
  if (!kits.has(z)) kits.set(z, build(z));
  return kits.get(z)!;
}
interface MapArt {
  magma?: { cliff: Uint8Array };
  zone: number;
  seed: number;
  kind: Uint8Array;
  gate: { x: number; y: number };
  landmarks: { tx: number; ty: number }[];
  events: { x: number; y: number }[];
  warps: { x: number; y: number }[];
  chests: { x: number; y: number }[];
}
export function paintTerrain(c: C, st: MapArt, trail: Uint8Array) {
  const { kind, zone: z, seed } = st,
    k = forestKit(z),
    p = themes[z - 1],
    w = c.canvas.width / 16;
  const reserved = new Set(
    [...st.events, ...st.warps, ...st.chests].map((o) => Math.floor(o.y / 16) * w + Math.floor(o.x / 16)),
  );
  for (let i = 0; i < kind.length; i++) {
    const tx = i % w,
      ty = Math.floor(i / w),
      x = tx * 16,
      y = ty * 16,
      v = hash(i ^ seed),
      wet = kind[i] === 2;
    if (wet || (!kind[i] && trail[i])) {
      const same = (n: number) => (wet ? kind[n] === 2 : !kind[n] && trail[n]);
      const mask = (same(i - w) ? 0 : 1) | (same(i + 1) ? 0 : 2) | (same(i + w) ? 0 : 4) | (same(i - 1) ? 0 : 8);
      stamp(c, k.edges, mask + (wet ? 16 : 0), x, y);
      // Distance to adjacent banks, including inside corners. Dither only the transition.
      if (wet) {
        if (mask === 0 && same(i - w - 1) && same(i - w + 1) && same(i + w - 1) && same(i + w + 1)) {
          box(c, p[6], x, y, 16, 16);
          if (z === 4 && v % 6 === 0) box(c, p[10], x + (v % 14), y + 6, 1, 2);
        } else
          for (let dy = 0; dy < 16; dy++)
            for (let dx = 0; dx < 16; dx++) {
              const u = dx < 8 ? dx : 15 - dx,
                b = dy < 8 ? dy : 15 - dy;
              const di = dx < 8 ? -1 : 1,
                dj = dy < 8 ? -w : w;
              const d = Math.min(
                same(i + di) ? 16 : u,
                same(i + dj) ? 16 : b,
                same(i + di + dj) ? 16 : Math.max(u, b) + Math.min(u, b) * 0.5,
              );
              const n = hash(x + dx + 2048 * (y + dy));
              if (d >= 5 && d >= 7 + (n % 4)) box(c, p[6], x + dx, y + dy);
              else if (d >= 4 && d < 7 && n % 8 === 0) box(c, p[7], x + dx, y + dy);
            }
        if (z === 4 && mask & 1) {
          for (let j = 0; j < 16; j++) {
            const h = 4 + (hash(x + j) % 8);
            box(c, p[9], x + j, y + 2, 1, h);
            box(c, p[10], x + j, y + 2, 1, Math.floor(h / 2));
          }
        }
        if (z === 2 && v % 3 === 1)
          for (let j = 0; j < 9; j++) box(c, p[8], x + 4 + j, y + 10 - Math.floor(j / 3), 1, 1);
      }
      continue;
    }
    stamp(c, k.ground, v % 8, x, y);
    if(z===7 && !kind[i] && v%4===0) {
      for(let j=0;j<3;j++){
        const sx=x+2+(v+j*5)%11, sy=y+2+((v>>>6)+7*j)%11;
        box(c,['#fff7db','#d44178','#49b6a4'][j],sx,sy,2,1);
        box(c,'#fff7df',sx+1,sy+1);
      }
    }
    if (z===6 && !kind[i] && v%5===0) {
      // Fractured cooling plates and veins of copper in the ash.
      for(let j=0;j<11;j++) {
        const sx=x+2+j, sy=y+4+Math.floor(Math.sin(j*.5+v)*2+j*.35);
        box(c,'#362335',sx,sy,1,2);
        if(j%3!==0) box(c,v%7?'#754244':'#a25139',sx,sy+2);
      }
    }
    if (z === 4 && !kind[i] && ty % 18 < 3 && [1, 2, 3].some((d) => kind[i - d * w] === 2 || kind[i + d * w] === 2)) {
      for (let j = 0; j < 16; j += 4) {
        box(c, p[9], x + j, y, 4, 16);
        box(c, '#b58a74', x + j, y, 3, 16);
        box(c, '#dfb798', x + j, y, 1, 16);
        if (ty % 18 !== 1) {
          const rail = y + (ty % 18 === 0 ? 1 : 12);
          box(c, p[9], x + j, rail, 4, 3);
          box(c, gold, x + j, rail, 4);
          if (j === 0) box(c, p[9], x, rail - 2, 3, 6);
        }
      }
    }
    if (kind[i] === 1) {
      if(z===7) {
        // Chocolate paving beneath grouped trees leaves the collision edge visible.
        box(c,'#63283b',x,y,16,16);
        box(c,'#b6654a',x+1,y+1,14,12);
        box(c,'#e79867',x+1,y+1,14,2);
        box(c,'#e79867',x+1,y+2,2,10);
        box(c,'#883a35',x+3,y+11,12,2);
        box(c,'#9e5139',x+4,y+4,8,6);
      } else box(c, p[9] + '44', x, y, 16, 16);
      continue;
    }
    if (kind[i] || reserved.has(i) || st.landmarks.some((l) => Math.abs(l.tx - tx) < 4 && Math.abs(l.ty - ty) < 5))
      continue;
    const fringe = [i - 1, i + 1, i - w, i + w].some((j) => kind[j] === 1);
    if (fringe && z === 1 && v % 3 === 0) {
      oval(c, p[1], x + 8, y + 10, 7, 3);
      oval(c, p[2], x + 7, y + 9, 6, 2);
    }
    if (z!==7 && v % (fringe ? 5 : 43) === 0) stamp(c, k.decor, 1 + ((v >> 8) & 1), x, y);
    if (!fringe && v % 17 === 0) {
      for (let j = 0; j < 3; j++) box(c, p[1], x + 4 + j * 3, y + 8 - (j % 2) * 3, 2, 3);
    }
  }
  for (const dx of [-40, 24]) {
    stamp(c, k.decor, 0, st.gate.x + dx, st.gate.y - 16);
    if (z === 1) {
      const side = dx < 0 ? -1 : 1;
      stamp(c, k.decor, 2, st.gate.x + dx + side * 10, st.gate.y - 12);
      stamp(c, k.decor, 1, st.gate.x + dx + side * 17, st.gate.y - 22);
    }
  }
}
export function paintForest(
  c: C,
  st: MapArt & { hx: number; hy: number; explored: Uint8Array },
  q: { y: number; draw: () => void }[],
  cx: number,
  cy: number,
  w: number,
  h: number,
  cols: number,
  t: number,
) {
  const k = forestKit(st.zone),
    frame = Math.floor(t * 4),
    p = themes[st.zone - 1];
  for (let y = Math.max(0, cy >> 4); y <= (cy + h + 36) >> 4; y++)
    for (let x = Math.max(0, (cx - 10) >> 4); x < cols && x <= (cx + w + 10) >> 4; x++) {
      const i = y * cols + x;
      if (!st.explored[i] || st.magma?.cliff[i]) continue;
      const v = hash(i ^ st.seed),
        px = x * 16 - cx,
        py = y * 16 - cy;
      if (st.kind[i] === 2 && st.zone !== 4 && v % 3 === 0) {
        const u = (v + frame) % 8;
        box(c, p[8], px + 3 + Math.min(u, 8 - u), py + 6, 5);
        box(c, p[7], px + 5, py + 9, 3);
        if (u === 2) spark(c, px + 6, py + 5, 0, p[8]);
      }
      if (st.kind[i] !== 1) continue;
      if(st.zone===7 && (x+y)%2 && [i-1,i+1,i-cols,i+cols].some(j=>st.kind[j]===1)) continue;
      let type = (v >>> 8) % 6;
      if (st.zone === 2 && type >= 4 && (st.kind[i + cols] === 1 || v % 4 !== 0)) type = 3;
      if (st.zone === 5) type = y % 6 === 0 && x % 3 !== 0 ? 4 : v % 4;
      const aligned = st.zone === 5;
      const dx = aligned ? 0 : (v % 5) - 2,
        dy = aligned ? 0 : ((v >>> 16) % 5) - 2;
      q.push({
        y: y * 16 + 8,
        draw: () => {
          const behind = Math.abs(st.hx - x * 16 - 8) < 23 && st.hy < y * 16 + 8 && st.hy > y * 16 - 34;
          if (behind) c.globalAlpha = 0.42;
          const size = 23 + v%10;
          const sweet = st.zone===7 && candyArt(c,3+hash((x>>2)+97*(y>>2)+st.seed)%3,px+8+dx,py+17+dy,26+v%7);
          const rock = st.zone === 6 && forgeArt(c,type%3,px+8+dx,py+16+dy,size);
          if (!sweet && !rock) stamp(c, k.canopy, type * 4 + ((frame + Math.floor(x / 3) + y) % 4), px - 8 + dx, py - 26 + dy);
          if (behind) c.globalAlpha = 1;
        },
      });
    }
}
