/**
 * Full-art rig (PATCH 180): makes ONE still illustration move without extra art.
 * A small WebGL shader bends the picture by painted regions: hair and cape sway from their roots,
 * the shoulders breathe, the head tilts a hair, the eyelids close and light travels along the crystal.
 * Every number is in ART pixels (the portrait files are 2x), so a new character only needs a new RIGS entry.
 * PATCH 198: pixel-art portraits. Sampling is NEAREST, so every part moves in whole art pixels.
 */
type V4 = [number, number, number, number];
interface Rig {
  size: [number, number];
  /** soft ellipses [cx, cy, rx, ry]; `root` = where it is attached, `move` = px at the tip, `lag` = follow-through (s) */
  cloth: { area: V4; root: [number, number]; move: [number, number]; lag: number }[];
  /** the chest line and everything above it lifts by `lift` px; still below `none` (y) */
  breath: { full: number; none: number; lift: number };
  /** each eye: [left, top, width, height]; the lid colour is taken from the skin just under it */
  eyes: [V4, V4];
  glow: V4;
}

const RIGS: Record<string, Rig> = {
  striker: {
    size: [314, 472],
    cloth: [
      { area: [75, 320, 45, 60], root: [105, 230], move: [-6, 2], lag: 0.4 }, // coat left
      { area: [240, 310, 34, 60], root: [215, 230], move: [6, 2], lag: 0.7 } // coat right
    ],
    breath: { full: 150, none: 240, lift: 2.4 },
    eyes: [[160, 87, 9, 4], [179, 87, 6, 4]],
    glow: [-999, -999, 1, 1]
  },
  vanguard: {
    size: [395, 593],
    cloth: [{ area: [80, 440, 45, 80], root: [110, 300], move: [-6, 2], lag: 0.5 }], // cape
    breath: { full: 190, none: 300, lift: 2.8 },
    eyes: [[177, 106, 10, 4], [198, 107, 7, 4]],
    glow: [310, 340, 40, 70]
  },
  archer: {
    size: [307, 460],
    cloth: [
      { area: [212, 152, 36, 34], root: [170, 135], move: [3, 7], lag: 0.3 }, // scarf
      { area: [125, 73, 14, 14], root: [138, 88], move: [-2, 2], lag: 0.1 } // feather
    ],
    breath: { full: 160, none: 235, lift: 2.4 },
    eyes: [[143, 105, 8, 5], [157, 106, 6, 4]],
    glow: [-999, -999, 1, 1]
  },
  frost: {
    size: [321, 481],
    cloth: [
      { area: [190, 160, 28, 55], root: [175, 100], move: [6, 2], lag: 0.35 }, // ponytail
      { area: [65, 270, 28, 45], root: [105, 210], move: [-6, 3], lag: 0.6 }, // cape left
      { area: [215, 270, 28, 45], root: [185, 205], move: [6, 3], lag: 0.8 }, // cape right
      { area: [40, 410, 45, 45], root: [100, 300], move: [-4, 1], lag: 0.9 }, // gown left
      { area: [245, 410, 42, 45], root: [200, 300], move: [4, 1], lag: 1.1 } // gown right
    ],
    breath: { full: 170, none: 240, lift: 2.4 },
    eyes: [[137, 116, 8, 4], [155, 111, 11, 6]],
    glow: [52, 75, 35, 45]
  },
  cleric: {
    size: [458, 687],
    cloth: [
      { area: [110, 235, 48, 65], root: [175, 150], move: [-7, 3], lag: 0.4 }, // hair
      { area: [110, 450, 48, 60], root: [170, 330], move: [-5, 2], lag: 0.8 } // coat
    ],
    breath: { full: 230, none: 330, lift: 3 },
    eyes: [[202, 159, 17, 12], [236, 161, 13, 13]],
    glow: [-999, -999, 1, 1]
  },
  scythe: {
    size: [418, 627],
    cloth: [
      { area: [60, 390, 52, 90], root: [130, 240], move: [-8, 3], lag: 0.5 }, // cape left
      { area: [362, 390, 36, 80], root: [310, 240], move: [8, 3], lag: 0.8 }, // cape right
      { area: [365, 200, 22, 45], root: [345, 110], move: [5, 2], lag: 0.3 } // ribbon
    ],
    breath: { full: 220, none: 320, lift: 2.8 },
    eyes: [[201, 155, 12, 5], [224, 158, 10, 5]],
    glow: [225, 62, 130, 42]
  }
};

export const hasRig = (id: string) => id in RIGS;

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform vec2 size;uniform float t;uniform float lid;
uniform vec4 area[5];uniform vec2 root[5];uniform vec3 mv[5];uniform vec3 breath;uniform vec4 eye[2];uniform vec4 glow;
float soft(vec2 q,vec4 a){vec2 d=(q-a.xy)/a.zw;return 1.-smoothstep(.55,1.15,length(d));}
void main(){
  vec2 q=floor(v*size)+.5;
  float b=sin(t*1.75);
  q.y+=breath.z*(b*.5+.5)*(1.-smoothstep(breath.x,breath.y,q.y));
  vec2 off=vec2(0.);
  for(int i=0;i<5;i++){
    float w=soft(q,area[i]);
    float far=clamp(distance(q,root[i])/(area[i].w*1.6),0.,1.);
    float s=sin(t*1.3-mv[i].z*2.-far*1.5)*.75+sin(t*2.17-mv[i].z*3.-far*2.4)*.25;
    off+=mv[i].xy*w*far*far*s;
  }
  q=floor(q-off)+.5;
  vec2 e=step(vec2(0.),q)*step(q,size);
  vec4 c=texture2D(tex,q/size)*e.x*e.y;
  // Eyelids: rows close from the top down; the last closed row is the lash line, its ends one pixel higher.
  for(int i=0;i<2;i++){
    vec4 k=eye[i];vec2 r=floor(q-k.xy);
    if(r.x>=0.&&r.x<k.z&&r.y>=0.&&r.y<k.w){
      float line=floor(lid*k.w+.01)-1.-((r.x<1.||r.x>=k.z-1.)?1.:0.);
      vec4 under=texture2D(tex,vec2(k.x+k.z*.5,k.y+k.w+1.5)/size);
      if(r.y<line)c=under;
      else if(r.y==line)c=vec4(.20,.11,.16,1.);
      else if(lid>.95)c=under;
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
  [canvas.width, canvas.height] = [rig.size[0] * 2, rig.size[1] * 2];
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
  gl.uniform3f(u('breath'), rig.breath.full, rig.breath.none, rig.breath.lift);
  gl.uniform4fv(u('eye'), rig.eyes.flat());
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
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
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
