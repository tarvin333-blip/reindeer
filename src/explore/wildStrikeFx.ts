// Map strikes use the same 16px world grid as Wilds. Only one target is affected.
import type { ClassId } from '../data/racesAndClasses';
import { sharedImage } from '../graphics/assetLoader';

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
const shield = sharedImage(import.meta.env.BASE_URL + 'assets/vfx/shield_slam.png');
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
function sheet(c:CanvasRenderingContext2D,img:HTMLImageElement,frame:number,sw:number,sh:number,x:number,y:number,w:number,flip:boolean):boolean {
  if(!img.complete||!img.naturalWidth)return false;
  const h=Math.round(w*sh/sw);
  c.save();c.translate(Math.round(x),Math.round(y));if(flip)c.scale(-1,1);
  c.drawImage(img,frame*sw,0,sw,sh,-Math.round(w/2),-Math.round(h/2),w,h);
  c.restore();return true;
}
interface Point {x:number;y:number}
/** Charge → travel/swing → impact/recoil. Integer pixels, no black border, no sprite scaling animation. */
export function drawWildStrikeFx(c:CanvasRenderingContext2D,cls:ClassId,elapsed:number,hero:Point,enemy:Point,boss:boolean):void {
  const {release,impact,end}=wildStrikeTiming(cls);
  if(elapsed<0||elapsed>=end)return;
  const [dark,mid,light]=PALETTE[cls];
  const dx=enemy.x-hero.x,dy=enemy.y-hero.y,d=Math.max(1,Math.hypot(dx,dy)),ux=dx/d,uy=dy/d;
  const flip=ux<0, sx=hero.x+ux*8,sy=hero.y+uy*8;
  const ranged=isRangedStrike(cls);
  c.save(); c.imageSmoothingEnabled=false;
  if(elapsed<release){
    const p=elapsed/release;
    if(ranged){
      ring(c,sx,sy,8+Math.round(p*4),2,dark,.8);
      for(let i=0;i<6;i++){const a=i*Math.PI/3+p*3;pixel(c,sx+Math.cos(a)*(14-p*7),sy+Math.sin(a)*(14-p*7),3,mid);}
      const drawn=cls==='frost'?sheet(c,ice,p<.55?0:1,32,32,sx,sy,30,flip):cls==='cleric'?sheet(c,star,Math.min(2,Math.floor(p*3)),64,54,sx,sy,44,flip):false;
      if(!drawn){pixel(c,sx,sy,7,dark);pixel(c,sx,sy,4,light);}
    }else{
      const cx=hero.x+ux*8,cy=hero.y+uy*8;
      if(cls==='vanguard')sheet(c,shield,0,32,32,cx,cy,32,flip);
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
      if(cls==='archer'){
        line(c,x-ux*17,y-uy*17,x,y,3,mid);line(c,x-ux*13,y-uy*13,x,y,1,light);
        line(c,x-ux*6-uy*4,y-uy*6+ux*4,x,y,3,dark);
        line(c,x-ux*6+uy*4,y-uy*6-ux*4,x,y,3,dark);pixel(c,x,y,4,light);
      }else{
        // User-provided normal-attack frames, backed by a vivid pixel projectile if not loaded yet.
        ring(c,x,y,7,2,dark);pixel(c,x,y,10,mid);pixel(c,x,y,5,light);
        if(cls==='vanguard')sheet(c,shield,Math.min(5,3+Math.floor(p*3)),32,32,enemy.x,enemy.y,boss?52:42,flip);
    if(cls==='frost')sheet(c,ice,2,32,32,x,y,32,flip);
        else sheet(c,star,3,64,54,x,y,44,flip);
      }
    }else{
      const x=hero.x+dx*f,y=hero.y+dy*f;
      if(cls==='vanguard'){
        // Match the shield-bearing lunge in exploreScene. The image is the existing shield ring.
        const jump=Math.max(0,d-(boss?23:13))*f;
        const hx=hero.x+ux*(jump+8),hy=hero.y+uy*(jump+8);
        sheet(c,shield,p<.45?1:2,32,32,hx,hy,34,flip);
        for(let i=1;i<6;i++)line(c,hx-ux*i*4-uy*5,hy-uy*i*4+ux*5,hx-ux*i*4+uy*5,hy-uy*i*4-ux*5,2,i%2?mid:light);
      }else if(cls==='striker'){
        // A broad horizontal crescent, not a vertical X or a tiny contact sparkle.
        const reach=19+Math.round(5*p), side=flip?-1:1;
        for(let i=0;i<=22;i++){
          const a=-Math.PI*.72+i*Math.PI*1.44/22;
          const px=x+Math.cos(a)*reach*side,py=y+Math.sin(a)*9;
          pixel(c,px,py,5,dark);
          pixel(c,px-side*2,py,3,mid);
          if(i%2===0)pixel(c,px-side*3,py-1,2,light);
        }
        line(c,x-side*17,y+2,x+side*20,y-1,3,mid);
        line(c,x-side*12,y+1,x+side*19,y,1,light);
      }else{
        const r=19, a0=Math.atan2(dy,dx)-1.2+p*.9;
        for(let i=0;i<15;i++){
          const a=a0+i*.13;
          pixel(c,x+Math.cos(a)*r,y+Math.sin(a)*r,4,dark);
          pixel(c,x+Math.cos(a)*(r-2),y+Math.sin(a)*(r-2),3,mid);
          if(i%2===0)pixel(c,x+Math.cos(a)*(r-4),y+Math.sin(a)*(r-4),2,light);
        }
      }
    }
  }else{
    const p=(elapsed-impact)/(end-impact), r=(boss?21:14)+p*14;
    c.globalAlpha=1-Math.max(0,(p-.54)/.46)*.92;
    // Ground ring is readable against both snow and dark caves; saturated colour, not an outline.
    ring(c,enemy.x,enemy.y+9,r,3,dark,.55);
    ring(c,enemy.x,enemy.y+9,r-3,2,mid,.55);
    if(cls==='vanguard')sheet(c,shield,Math.min(5,3+Math.floor(p*3)),32,32,enemy.x,enemy.y,boss?52:42,flip);
    if(cls==='frost')sheet(c,ice,3,32,32,enemy.x,enemy.y,boss?64:48,flip);
    if(cls==='cleric')sheet(c,star,Math.min(7,4+Math.floor(p*4)),64,54,enemy.x,enemy.y,boss?64:48,flip);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5+.2, r0=5+p*(boss?24:18);
      const x=enemy.x+Math.cos(a)*r0,y=enemy.y+Math.sin(a)*r0;
      line(c,x,y,x+Math.cos(a)*(8-4*p),y+Math.sin(a)*(8-4*p),i%2?3:4,i%2?mid:dark);
      pixel(c,x,y,2,light);
    }
    if(p<.35){line(c,enemy.x-11,enemy.y,enemy.x+11,enemy.y,4,mid);line(c,enemy.x,enemy.y-11,enemy.x,enemy.y+11,4,mid);pixel(c,enemy.x,enemy.y,7,light);}
  }
  c.restore();
}
