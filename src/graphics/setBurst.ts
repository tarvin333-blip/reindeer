import type { SetP3 } from '../data/gearSets';

const colors: Record<SetP3,string> = {
  cookieWall:'#ffac44', hollyBloom:'#47ff94', avalanche:'#74dbff',
  cannonVolley:'#ff6936', wishingStar:'#ffe047', queensPrison:'#bcabff', bloodFeast:'#ff2861'
};

// A short-lived layer on the battle stage. It never drives combat timing.
export function setBurst(kind: SetP3): void {
  const stage = document.getElementById('battleStage');
  if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('canvas');
  layer.width = 240;
  layer.height = 120;
  layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;z-index:4';
  layer.setAttribute('aria-hidden','true');
  const c = layer.getContext('2d')!;
  const hue = colors[kind];
  stage.append(layer);
  const start = performance.now();
  function frame(now: number) {
    const t = Math.max(0,(now-start)/880);
    if (t >= 1 || !layer.isConnected) { layer.remove(); return; }
    const p = t*t*(3-2*t);
    c.clearRect(0,0,240,120);
    c.globalAlpha = Math.sin(t*Math.PI);
    c.shadowColor = hue;
    c.shadowBlur = 5;
    function dot(x:number,y:number,w=3,h=3,color=hue) {
      c.fillStyle = color;
      c.fillRect(Math.round(x),Math.round(y),w,h);
    }
    for (let i=0;i<18;i++) {
      const a = i*Math.PI/9 + p*1.6;
      const x = Math.cos(a), y = Math.sin(a);
      switch (kind) {
        case 'cookieWall': {
          const row = Math.floor(i/6);
          const left = 23+i%6*12+(row%2)*6, top = 96-row*9-p*24;
          dot(left,top,11,8);
          dot(left+1,top,9,2,'#fff3ca');
          dot(left+4,top+4,2,2,'#ae482f');
          break;
        }
        case 'hollyBloom':
          dot(54+36*x*p,83+20*y*p-p*28,7,3);
          dot(56+36*x*p,81+20*y*p-p*28,3,7,i%3 ? '#fffde6':'#ff5858');
          break;
        case 'avalanche': {
          const top = (i*19+p*116)%96;
          const left = 148+i*23%82-top*.3;
          dot(left,top,5,10);
          dot(left,top+5,2,7,'white');
          break;
        }
        case 'cannonVolley': {
          const u = Math.max(0,Math.min(1,p*1.7-i%3*.26-Math.floor(i/3)*.035));
          dot(54+134*u,70-34*Math.sin(u*Math.PI)+(i%3-1)*12,7,5,i<3?'#fffacf':hue);
          break;
        }
        case 'wishingStar': {
          const r = i%2 ? 18 : 38;
          dot(120+x*r*p,54+y*r*p,9,3);
          dot(123+x*r*p,51+y*r*p,3,9,'#fffde0');
          break;
        }
        case 'queensPrison': {
          const h = Math.round((60+18*Math.cos(i))*p);
          dot(148+i*4,96-h,3,h);
          dot(149+i*4,91-h,1,h,'#e6ffff');
          break;
        }
        case 'bloodFeast':
          dot(184-133*p+x*26,66+y*22-25*Math.sin(p*Math.PI),4,8);
          dot(185-133*p+x*26,67+y*22-25*Math.sin(p*Math.PI),2,3,'#ffb5c6');
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
