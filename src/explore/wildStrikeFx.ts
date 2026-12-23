// Map strikes use the same 16px world grid as Wilds. Only one target is affected.
import type { ClassId } from '../data/racesAndClasses';
import { sharedImage } from '../graphics/assetLoader';
import { classFxImage as art, ROW } from '../graphics/classFx';

const RANGE: Record<ClassId, number> = {
  striker: 32, vanguard: 32, scythe: 40, cleric: 72, frost: 80, archer: 88
};
export const wildStrikeRange = (cls: ClassId, boss = false): number => RANGE[cls] + (boss ? 26 : 0);
export const isRangedStrike = (cls: ClassId): boolean => cls === 'frost' || cls === 'cleric' || cls === 'archer';
export function wildStrikeTiming(cls: ClassId) {
  const ranged = isRangedStrike(cls);
  return { release: ranged ? .18 : .09, impact: ranged ? .48 : .24, end: ranged ? .90 : .68, cooldown: ranged ? 1.02 : .80 };
}
const ice = sharedImage(import.meta.env.BASE_URL + 'assets/vfx/ice_bolt.png');
const star = sharedImage(import.meta.env.BASE_URL + 'assets/vfx/star_bolt.png');
const flurry = sharedImage(import.meta.env.BASE_URL + 'assets/vfx/flurry_slash.png');
const shield = sharedImage(import.meta.env.BASE_URL + 'assets/vfx/shield_slam.png');
/** The sheet a class's strike needs, for the loading screen. */
export const wildStrikeArt = (cls: ClassId): string[] => ['class_fx.webp', ...({ frost: ['ice_bolt.png'], cleric: ['star_bolt.png'], striker: ['flurry_slash.png'], vanguard: ['shield_slam.png'] } as Partial<Record<ClassId, string[]>>)[cls] ?? []].map(f => `${import.meta.env.BASE_URL}assets/vfx/${f}`);
const PALETTE: Record<ClassId, [string,string,string]> = {
  frost:['#227cc6','#63dbff','#eaffff'],
  cleric:['#d09424','#ffdc69','#fffbe4'],
  archer:['#24915b','#7de5a2','#eeffe4'],
  striker:['#c77b2c','#ffd36e','#fff6db'],
  vanguard:['#bc763d','#ffe3a4','#fff9e9'],
  scythe:['#7652b8','#c6a2ff','#f8eaff']
};
function pixel(c: CanvasRenderingContext2D,x:number,y:number,size:number,color:string):void {
  c.fillStyle=color; c.fillRect(Math.round(x-size/2),Math.round(y-size/2),size,size);
}
function line(c:CanvasRenderingContext2D,x:number,y:number,tx:number,ty:number,w:number,color:string):void {
  const n=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/2));
  for(let i=0;i<=n;i++) pixel(c,x+(tx-x)*i/n,y+(ty-y)*i/n,w,color);
}
function ring(c:CanvasRenderingContext2D,x:number,y:number,r:number,w:number,color:string,flat=1):void {
  const n=Math.max(12,Math.ceil(r*3));
  for(let i=0;i<n;i++){const a=i*Math.PI*2/n;pixel(c,x+Math.cos(a)*r,y+Math.sin(a)*r*flat,w,color);}
}
interface Point { x: number; y: number }
const DIR8 = Array.from({length: 8}, (_, i) => {
  const angle = i * Math.PI / 4;
  const snap = (v: number) => Math.abs(v) < 1e-8 ? 0 : v;
  return { x: snap(Math.cos(angle)), y: snap(Math.sin(angle)), angle };
});
/** Compass bearings in screen order, starting east. Aim from feet, not the elevated boss artwork. */
export function wildStrikeDirection(dx: number, dy: number): number {
  return (Math.round(Math.atan2(dy, dx) * 4 / Math.PI) + 8) % 8;
}
function sheet(c: CanvasRenderingContext2D, img: HTMLImageElement, frame: number, sw: number, sh: number,
               x: number, y: number, w: number, dir: number, row = 0): boolean {
  if (!img.complete || !img.naturalWidth) return false;
  const h = Math.round(w * sh / sw);
  const { x: u, y: v } = DIR8[dir];
  // The source FX face east. Use a fixed basis for the whole cast, with no spinning or hero transforms.
  c.save();
  c.transform(u, v, -v, u, Math.round(x), Math.round(y));
  c.drawImage(img, frame * sw, row * sh, sw, sh, -Math.round(w / 2), -Math.round(h / 2), w, h);
  c.restore();
  return true;
}
/** The art uses eight poses. The flight path still ends on the exact target between bearings. */
export function drawWildStrikeFx(c:CanvasRenderingContext2D,cls:ClassId,elapsed:number,hero:Point,enemy:Point,boss:boolean,dir:number,hit=true):void {
  const {release,impact,end}=wildStrikeTiming(cls);
  if(elapsed<0||elapsed>=end)return;
  const [dark,mid,light]=PALETTE[cls];
  const dx=enemy.x-hero.x,dy=enemy.y-hero.y,d=Math.max(1,Math.hypot(dx,dy));
  const {x:ux,y:uy,angle}=DIR8[dir];
  const sx=hero.x+ux*8,sy=hero.y+uy*8;
  const ranged=isRangedStrike(cls);
  c.save(); c.imageSmoothingEnabled=false;
  if(elapsed<release){
    const p=elapsed/release;
    if(ranged){
      ring(c,sx,sy,8+Math.round(p*4),2,dark,.8);
      for(let i=0;i<6;i++){const a=i*Math.PI/3+p*3;pixel(c,sx+Math.cos(a)*(14-p*7),sy+Math.sin(a)*(14-p*7),3,mid);}
      const drawn=cls==='frost'?sheet(c,ice,p<.55?0:1,32,32,sx,sy,30,dir):cls==='cleric'?sheet(c,star,Math.min(2,Math.floor(p*3)),64,54,sx,sy,44,dir):false;
      if(!drawn){pixel(c,sx,sy,7,dark);pixel(c,sx,sy,4,light);}
    }else{
      const cx=hero.x+ux*8,cy=hero.y+uy*8;
      if(cls==='vanguard')sheet(c,shield,0,32,32,cx,cy,32,dir);
      line(c,cx-uy*5,cy+ux*5,cx+uy*5,cy-ux*5,3,mid);
      pixel(c,cx,cy,4,light);
    }
  }else if(elapsed<impact){
    const p=Math.min(1,(elapsed-release)/(impact-release)), f=p*p*(3-2*p);
    if(ranged){
      const x=sx+(enemy.x-sx)*f,y=sy+(enemy.y-sy)*f;
      const r=cls==='archer'?3:5;
      for(let i=5;i>=1;i--){
        const tail=Math.max(0,f-i*.075),tx=sx+(enemy.x-sx)*tail,ty=sy+(enemy.y-sy)*tail;
        pixel(c,tx,ty,Math.max(2,r+2-i),i>2?dark:mid);
      }
      if(cls==='archer'&&sheet(c,art,0,64,64,x-ux*8,y-uy*8,40,dir,ROW.arrow)){ /* emerald arrow with its wind trail */ }
      else if(cls==='archer'){
        line(c,x-ux*17,y-uy*17,x,y,3,mid);line(c,x-ux*13,y-uy*13,x,y,1,light);
        line(c,x-ux*6-uy*4,y-uy*6+ux*4,x,y,3,dark);
        line(c,x-ux*6+uy*4,y-uy*6-ux*4,x,y,3,dark);pixel(c,x,y,4,light);
      }else{
        // User-provided normal-attack frames, backed by a vivid pixel projectile if not loaded yet.
        ring(c,x,y,7,2,dark);pixel(c,x,y,10,mid);pixel(c,x,y,5,light);
        if(cls==='frost')sheet(c,ice,2,32,32,x,y,32,dir);
        else sheet(c,star,3,64,54,x,y,44,dir);
      }
    }else{
      const x=hero.x+dx*f,y=hero.y+dy*f;
      if(cls==='vanguard'){
        // Match the shield-bearing lunge in exploreScene. The image is the existing shield ring.
        const jump=Math.max(0,d-(boss?23:13))*f;
        const hx=sx+dx/d*jump,hy=sy+dy/d*jump;
        sheet(c,shield,p<.45?1:2,32,32,hx,hy,34,dir);
        for(let i=1;i<6;i++)line(c,hx-ux*i*4-uy*5,hy-uy*i*4+ux*5,hx-ux*i*4+uy*5,hy-uy*i*4-ux*5,2,i%2?mid:light);
      }else if(cls==='scythe'&&art.naturalWidth){
        for(const lag of [.24,0]){const g=Math.max(0,f-lag);
          c.globalAlpha=lag?.35:Math.min(1,.4+p);
          sheet(c,art,0,64,64,hero.x+dx*g,hero.y+dy*g,lag?36:44,dir,ROW.reap);}
        c.globalAlpha=1;
      }else if(cls==='striker'){
        // The horizontal sword arc is drawn along the attack axis, tapering at both ends.
        const reach=19+Math.round(5*p);
        for(let i=0;i<=32;i++){
          const a=-Math.PI*.72+i*Math.PI*1.44/32;
          const along=Math.cos(a)*reach, across=Math.sin(a)*9;
          const px=x+ux*along-uy*across,py=y+uy*along+ux*across;
          const w=1+Math.round(4*Math.sin(Math.PI*i/32));
          pixel(c,px,py,w,dark);
          pixel(c,px-ux*2,py-uy*2,Math.max(1,w-1),mid);
          if(w>=3)pixel(c,px-ux*3,py-uy*3,2,light);
        }
        line(c,x-ux*17,y-uy*17,x+ux*20,y+uy*20,3,mid);
        line(c,x-ux*12,y-uy*12,x+ux*19,y+uy*19,1,light);
      }else{
        const r=19, a0=angle-1.2+p*.9;
        for(let i=0;i<15;i++){
          const a=a0+i*.13;
          pixel(c,x+Math.cos(a)*r,y+Math.sin(a)*r,4,dark);
          pixel(c,x+Math.cos(a)*(r-2),y+Math.sin(a)*(r-2),3,mid);
          if(i%2===0)pixel(c,x+Math.cos(a)*(r-4),y+Math.sin(a)*(r-4),2,light);
        }
      }
    }
  }else if(hit){
    const p=(elapsed-impact)/(end-impact), r=(boss?21:14)+p*14;
    c.globalAlpha=1-Math.max(0,(p-.54)/.46)*.92;
    // Ground ring is readable against both snow and dark caves; saturated colour, not an outline.
    ring(c,enemy.x,enemy.y+9,r,3,dark,.55);
    ring(c,enemy.x,enemy.y+9,r-3,2,mid,.55);
    if(cls==='vanguard')sheet(c,shield,Math.min(5,3+Math.floor(p*3)),32,32,enemy.x,enemy.y,boss?52:42,dir);
    const big=boss?80:60, f9=Math.min(8,Math.floor(p**1.2*9));
    if(cls==='archer')sheet(c,art,f9,64,64,enemy.x,enemy.y,big,0,ROW.star);
    if(cls==='scythe'){
      sheet(c,art,f9,64,64,enemy.x+ux*p*10,enemy.y+uy*p*10,big,dir,ROW.reap);
      if(p>.12)sheet(c,art,f9,64,64,enemy.x-ux*p*8,enemy.y-uy*p*8,big-16,(dir+4)%8,ROW.reap);
    }
    if(cls==='striker')sheet(c,flurry,p<.14?1:p<.6?2:3,64,64,enemy.x,enemy.y,big,0);
    if(cls==='frost')sheet(c,ice,3,32,32,enemy.x,enemy.y,boss?64:48,dir);
    if(cls==='cleric')sheet(c,star,Math.min(7,4+Math.floor(p*4)),64,54,enemy.x,enemy.y,boss?64:48,dir);
    for(let i=0;i<(cls==='archer'||cls==='scythe'?0:10);i++){
      const a=angle+i*Math.PI/5, r0=5+p*(boss?24:18)*(1+.38*Math.cos(a-angle));
      const x=enemy.x+Math.cos(a)*r0,y=enemy.y+Math.sin(a)*r0;
      line(c,x,y,x+Math.cos(a)*(8-4*p),y+Math.sin(a)*(8-4*p),i%2?3:4,i%2?mid:dark);
      pixel(c,x,y,2,light);
    }
    if(p<.35&&cls!=='archer'&&cls!=='scythe'&&cls!=='striker'){
      line(c,enemy.x-ux*9,enemy.y-uy*9,enemy.x+ux*17,enemy.y+uy*17,4,mid);
      line(c,enemy.x-uy*9,enemy.y+ux*9,enemy.x+uy*9,enemy.y-ux*9,3,light);
      pixel(c,enemy.x,enemy.y,7,light);
    }
  }
  c.restore();
}
