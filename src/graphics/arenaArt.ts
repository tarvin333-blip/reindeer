import { REALMS } from '../data/realms';
import type { StageDef } from '../data/itemsAndStages';
import { sharedImage } from './assetLoader';

const root = import.meta.env.BASE_URL + 'assets/scenes/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const homes: Record<string,number> = { striker:10, vanguard:8, frost:2, cleric:9, archer:11, scythe:3 };
export function homeScene(id: string) { return homes[id] ?? 10; }
export function homeBackground(id: string) {
  const i = homeScene(id);
  return `url(${root}row${Math.floor(i/3)}.webp) ${i%3*50}% center / 300% 100%`;
}
let scene = 0, boss = false;
function sceneFor(stage: StageDef, duel: boolean) {
  const region = REALMS[stage.zone-6];
  return duel ? 9 : stage.siteScene ?? (stage.towerFloor ? 14 :
    region ? 5 + region.theme : (!duel && stage.isBoss ? 12 : 0) + stage.zone - 1);
}
const rowPath = (i: number) => root + 'row' + (i < 15 ? Math.floor(i/3) : 5 + Math.floor((i-15)/2)) + '.webp';
/** Start loading a class's home scene (class select). */
export const homeArt = (id: string) => sharedImage(rowPath(homeScene(id)));
/** The backdrop a fight will use, so the loading screen can fetch it first. */
export const arenaPath = (stage: StageDef, duel: boolean) => rowPath(sceneFor(stage, duel));
/** CSS background showing one scene cropped to a wide card (World Map). */
export function sceneCard(stage: StageDef): string {
  const i = sceneFor(stage, false), n = i < 15 ? 3 : 2;
  return `url(${rowPath(i)}) ${(i < 15 ? i % 3 : (i - 15) % 2) * 100 / (n - 1)}% 58% / ${n * 100}% auto`;
}
/** A stage's backdrop drawn into any canvas, cropped to its shape (raid screen). */
export function paintScene(c: CanvasRenderingContext2D, stage: StageDef, W: number, H: number): boolean {
  const i = sceneFor(stage, false), img = sharedImage(rowPath(i));
  if (!img.complete || !img.naturalWidth) return false;
  const w = i < 15 ? 418 : 627, h = img.naturalHeight - 6, k = Math.max(W / (w - 6), H / h), sw = W / k, sh = H / k;
  c.drawImage(img, (i < 15 ? i % 3 : (i - 15) % 2) * w + 3 + (w - 6 - sw) / 2, 3 + (h - sh) * 0.67, sw, sh, 0, 0, W, H);
  return true;
}
export function setArena(stage: StageDef, duel: boolean) {
  boss = !duel && stage.isBoss;
  scene = sceneFor(stage, duel);
  drawArena(0);
}
const frames = new WeakMap<HTMLCanvasElement,string>();
export function drawArena(t: number, hero?: string) {
  const cv = document.getElementById(hero ? 'lodgeCanvas' : 'stageBgCanvas') as HTMLCanvasElement;
  const c = cv?.getContext('2d');
  if (!c) return;
  const i = hero ? homeScene(hero) : scene;
  const epic = !hero && boss;
  const frame = reduced.matches ? 0 : Math.floor(t*16);
  const key = [i, epic, frame].join('/');
  if (frames.get(cv) === key) return;
  const w = i < 15 ? 418 : 627;
  const img = sharedImage(rowPath(i));
  if (!img.naturalWidth) {
    c.fillStyle = '#344369'; c.fillRect(0,0,cv.width,cv.height);
    return;
  }
  frames.set(cv,key);
  const W=420,H=hero?210:178;
  if(cv.width!==W || cv.height!==H){cv.width=W;cv.height=H;}
  const col = i < 15 ? i%3 : (i-15)%2;
  const h = img.naturalHeight-6;
  const srcH = Math.min(h,(w-6)*H/W);
  c.drawImage(img,col*w+3,3+(h-srcH)*.67,w-6,srcH,0,0,W,H);
  const shade=c.createLinearGradient(0,0,hero?W:0,hero?0:H);
  shade.addColorStop(0, hero?'#130f2cbf':'#14132f66');
  shade.addColorStop(.55,'#14132f24');
  shade.addColorStop(1,'#100c254a');
  c.fillStyle=shade;c.fillRect(0,0,W,H);
  t=frame/16;
  const fire=[5,8,10,12,16,17].includes(i), snow=[0,1,9,13].includes(i);
  const tint=fire?'#ffaf45':snow?'#defaff':i===11||i===18?'#8affb4':i===6?'#ffb4e0':'#9deaff';
  if(epic){
    // Moving shafts frame the guardian without crossing the foreground sprites.
    c.save();c.globalCompositeOperation='lighter';
    for(let j=0;j<6;j++){
      const x=35+j*69+Math.round(9*Math.sin(t+j));
      c.fillStyle=tint;c.globalAlpha=.045+.025*Math.sin(t*2+j);
      c.beginPath();c.moveTo(x,0);c.lineTo(x+8,0);c.lineTo(x+50,H);c.lineTo(x+12,H);c.fill();
    }
    c.restore();
  }
  for(let n=0;n<(epic?40:i===1?36:19);n++){
    const v=9+n%7*3;
    const y=(n*71+t*v)%H;
    const x=Math.floor((n*137+W+Math.sin(n+t)*9+(i===1?t*83:0))%W);
    const py=Math.floor(snow?y:H-y);
    c.globalAlpha=(.65+.33*Math.sin(t*2+n))*Math.sin(y/H*Math.PI);
    c.fillStyle=tint;
    const s=n%3===0?3:2;
    c.fillRect(x,py,i===1?7:s,s);
    if(!snow && n%4===0){
      c.globalAlpha*=.35;c.fillRect(x-2,py,7,2);c.fillRect(x,py-2,2,7);
    }
  }
  c.globalAlpha=1;
}
