/**
 * Full-art rig (PATCH 180): makes ONE still illustration move without extra art.
 * A small WebGL shader bends the picture by painted regions: hair and cape sway from their roots,
 * the shoulders breathe, the head tilts a hair, the eyelids close and light travels along the crystal.
 * Every number is in SOURCE pixels, so a new character only needs a new RIGS entry.
 */
type V4 = [number, number, number, number];
interface Rig {
  size: [number, number];
  /** soft ellipses [cx, cy, rx, ry]; `root` = where it is attached, `move` = px at the tip, `lag` = follow-through (s) */
  cloth: { area: V4; root: [number, number]; move: [number, number]; lag: number }[];
  /** head turns around `pivot`; full strength above `full`, none below `none` (y) */
  head: { pivot: [number, number]; full: number; none: number; angle: number };
  /** the chest line lifts by `lift` px; still below `none` (y) */
  breath: { full: number; none: number; lift: number };
  /** each eye: [cx, lash line y, half width, eye height], tilt = slope, skin = eyelid colour 0..1 */
  eyes: { box: V4; tilt: number; skin: [number, number, number] }[];
  glow: V4;
}

const RIGS: Record<string, Rig> = {
  frost: {
    size: [484, 768],
    cloth: [
      { area: [412, 270, 66, 150], root: [340, 100], move: [9, 3], lag: 0.35 }, // ponytail
      { area: [50, 545, 95, 130], root: [130, 420], move: [-9, 4], lag: 0.6 }, // cape left
      { area: [430, 540, 85, 130], root: [350, 420], move: [10, 4], lag: 0.8 }, // cape right
      { area: [283, 270, 24, 66], root: [285, 205], move: [3, 1], lag: 0.2 }, // side lock right
      { area: [186, 235, 22, 62], root: [185, 175], move: [-3, 1], lag: 0.3 } // side lock left
    ],
    head: { pivot: [235, 262], full: 215, none: 285, angle: 0.012 },
    breath: { full: 330, none: 520, lift: 2.6 },
    eyes: [
      { box: [212, 197, 14, 9], tilt: 0.06, skin: [0.93, 0.76, 0.69] },
      { box: [261, 185, 17, 10], tilt: -0.18, skin: [0.97, 0.82, 0.74] }
    ],
    glow: [55, 85, 48, 75]
  }
};

export const hasRig = (id: string) => id in RIGS;

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform vec2 size;uniform float t;uniform float lid;
uniform vec4 area[5];uniform vec2 root[5];uniform vec3 mv[5];uniform vec4 head;uniform vec2 pivot;uniform vec3 breath;uniform vec4 eye[2];uniform float tilt[2];uniform vec3 skin[2];uniform vec4 glow;
float soft(vec2 q,vec4 a){vec2 d=(q-a.xy)/a.zw;return 1.-smoothstep(.55,1.15,length(d));}
void main(){
  vec2 q=v*size;
  float b=sin(t*1.75);
  q.y+=breath.z*(b*.5+.5)*(1.-smoothstep(breath.x,breath.y,q.y));
  float h=1.-smoothstep(head.x,head.y,q.y);
  float a=head.z*sin(t*.87-.4)*h;
  vec2 r=q-pivot;q=pivot+vec2(r.x*cos(a)-r.y*sin(a),r.x*sin(a)+r.y*cos(a));
  vec2 off=vec2(0.);
  for(int i=0;i<5;i++){
    float w=soft(q,area[i]);
    float far=clamp(distance(q,root[i])/(area[i].w*1.6),0.,1.);
    float s=sin(t*1.3-mv[i].z*2.-far*1.5)*.75+sin(t*2.17-mv[i].z*3.-far*2.4)*.25;
    off+=mv[i].xy*w*far*far*s;
  }
  q-=off;
  vec2 e=step(vec2(0.),q)*step(q,size);
  vec4 c=texture2D(tex,q/size)*e.x*e.y;
  // Eyelids: the lash line slides down over the eye and skin from above the lashes fills in behind it.
  for(int i=0;i<2;i++){
    float x=q.x-eye[i].x;float u=abs(x)/eye[i].z;
    if(u<1.){
      float y=q.y-(eye[i].y+tilt[i]*x);
      float drop=lid*eye[i].w*(1.-u*u*.8);
      if(y>-7.&&y<eye[i].w+6.){
        vec3 raw=c.rgb;
        vec4 under=texture2D(tex,vec2(q.x,q.y+mix(max(y,0.),eye[i].w+4.5,smoothstep(.35,.85,lid)*step(y,eye[i].w+4.5))-y)/size);
        vec4 lash=texture2D(tex,vec2(q.x,q.y-drop)/size);
        vec3 lidc=skin[i]*(1.-.07*smoothstep(drop-6.,drop,y));
        float dark=(1.-smoothstep(.30,.62,dot(lash.rgb,vec3(.33))))*(1.-smoothstep(.02,.12,lash.b-lash.r));
        vec3 k=mix(lidc,under.rgb,smoothstep(drop-1.,drop+1.,y));
        k=mix(k,lash.rgb,dark*step(-4.5,y-drop)*step(y-drop,2.2)*(1.-smoothstep(1.,2.2,y-drop)));
        float hair=step(y,-1.)*smoothstep(-.02,.03,raw.b-raw.r)*step(.55,raw.g);
        c.rgb=mix(raw,k,smoothstep(0.,.3,lid)*(1.-smoothstep(.75,1.,u))*smoothstep(-7.,-3.,y)*(1.-smoothstep(eye[i].w+3.,eye[i].w+6.,y))*(1.-hair));
      }
    }
  }
  float g=soft(q,glow);
  float band=smoothstep(.86,1.,sin((q.x*.6+q.y)*.028-t*1.6));
  c.rgb+=c.a*g*(vec3(.10,.20,.24)*(b*.5+.5)+vec3(.35,.45,.45)*band)*smoothstep(.25,.7,c.b);
  gl_FragColor=c;
}`;

/** 0 = open, 1 = shut. Quick close, slower open; now and then a double blink. */
function blink(t: number): number {
  const n = Math.floor(t / 3.7);
  const one = (u: number) => (u < 0 || u > 0.3 ? 0 : u < 0.09 ? u / 0.09 : u < 0.14 ? 1 : 1 - (u - 0.14) / 0.16);
  const u = t - n * 3.7 - 2.4;
  return Math.max(one(u), n % 3 === 1 ? one(u - 0.36) : 0);
}

export interface RigView { canvas: HTMLCanvasElement; stop(): void }

/** Returns null when the art has no rig, WebGL is missing or the player asked for reduced motion: keep the still image. */
export function mountRig(id: string, img: HTMLImageElement, onReady: () => void): RigView | null {
  const rig = RIGS[id];
  if (!rig || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = rig.size;
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('artRig', gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const cloth = Array.from({ length: 5 }, (_, i) => rig.cloth[i] ?? { area: [-999, -999, 1, 1], root: [0, 0], move: [0, 0], lag: 0 });
  gl.uniform2fv(u('size'), rig.size);
  gl.uniform4fv(u('area'), cloth.flatMap(c => c.area));
  gl.uniform2fv(u('root'), cloth.flatMap(c => c.root));
  gl.uniform3fv(u('mv'), cloth.flatMap(c => [...c.move, c.lag]));
  gl.uniform4f(u('head'), rig.head.full, rig.head.none, rig.head.angle, 0);
  gl.uniform2fv(u('pivot'), rig.head.pivot);
  gl.uniform3f(u('breath'), rig.breath.full, rig.breath.none, rig.breath.lift);
  gl.uniform4fv(u('eye'), rig.eyes.flatMap(e => e.box));
  gl.uniform1fv(u('tilt'), rig.eyes.map(e => e.tilt));
  gl.uniform3fv(u('skin'), rig.eyes.flatMap(e => e.skin));
  gl.uniform4fv(u('glow'), rig.glow);
  const uT = u('t'), uLid = u('lid');

  let raf = 0, last = 0, stopped = false, shown = false;
  const t0 = performance.now();
  const frame = (now: number) => {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 31 || !canvas.isConnected || !canvas.offsetParent) return; // ~30 fps, idle while hidden
    last = now;
    const debug = (window as unknown as { __rigT?: number }).__rigT;
    const t = import.meta.env.DEV && debug !== undefined ? debug : (now - t0) / 1000;
    gl.uniform1f(uT, t);
    gl.uniform1f(uLid, blink(t));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!shown) { shown = true; onReady(); }
  };
  void img.decode().then(() => {
    if (stopped) return;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    raf = requestAnimationFrame(frame);
  }).catch(() => {});
  canvas.addEventListener('webglcontextlost', () => { stopped = true; cancelAnimationFrame(raf); canvas.dispatchEvent(new Event('rigfail')); });
  return {
    canvas,
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
