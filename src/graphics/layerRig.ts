/**
 * Layered full-art rig (PATCH 220): the illustration is cut into layers (docs/rig/pack.py), every layer is
 * a fine mesh bent in the vertex shader, and soft parts hang on a damped spring. Art pixels keep crisp
 * faces while their edges glide by fractions of a pixel, so the motion is smooth and still pixel art.
 * All numbers are art pixels. A new hero = cut layers + one LAYER_RIGS entry.
 */
import { preloadSprite, sharedImage } from './assetLoader';

type V2 = [number, number];
type V3 = [number, number, number];
type V4 = [number, number, number, number];
interface Layer {
  /** [atlas x, atlas y, art x, art y, width, height] */
  box: [number, number, number, number, number, number];
  /** parallax: > 0 is nearer than the body */
  depth: number;
  /** cloth or hair: hangs from `root`, `len` long; radial = measured from the root point, else straight down */
  hang?: { root: V2; len: number; radial?: boolean; curve: number; move: V2; phase: V3; wave: number; push?: V2; hold: number };
  /** a stiff thing held at `grip` */
  grip?: V2;
  body?: boolean;
}
interface LayerRig {
  size: V2; atlas: V2;
  layers: Layer[]; // back to front
  /** chest line lifts by `lift`; still below `none` */
  breath: { full: number; none: number; lift: number };
  neck: { pivot: V2; top: number; bottom: number };
  /** soft masses [cx, cy, rx, ry] that follow the body on a spring */
  soft: [V4, V4];
  eyes: [V4, V4];
  glow: V4;
  /** cut-in framing: the point put at the picture's focus */
  focus: V2;
}

const vert = (y0: number, len: number, move: V2, phase: V3, wave: number, hold: number, x = 0, curve = 1.35) =>
  ({ root: [x, y0] as V2, len, curve, move, phase, wave, hold });

const LAYER_RIGS: Record<string, LayerRig> = {
  frost: {
    size: [321, 481], atlas: [512, 571],
    layers: [
      { box: [3, 433, 63, 170, 181, 135], depth: -1.6, hang: vert(196, 100, [8, 3.6], [0.035, 0, 0], 1.6, 0.6, 150) },
      { box: [219, 433, 170, 99, 68, 92], depth: -1.1, hang: { root: [184, 102], len: 95, radial: true, curve: 1.5, move: [9, 4.2], phase: [0.016, -0.006, -2.3], wave: 1.5, push: [0, -1.2], hold: 1 } },
      { box: [3, 3, 73, 42, 161, 427], depth: 0, body: true },
      { box: [383, 3, 52, 300, 59, 144], depth: 0.5, hang: { ...vert(300, 145, [5.4, 2.4], [0.022, 0, 0], 1.7, 0), push: [-0.8, 0] } },
      { box: [302, 3, 190, 298, 78, 151], depth: 0.5, hang: { ...vert(300, 145, [5.8, 2.6], [0.022, 0, 0.9], 1.7, 0), push: [0.8, 0] } },
      { box: [187, 433, 110, 318, 29, 124], depth: 0.6, hang: vert(300, 145, [1.8, 0.8], [0.022, 0, 0.9], 1.7, 0) },
      { box: [313, 433, 129, 126, 17, 39], depth: 0.7, hang: vert(126, 45, [3.4, 0.6], [0, 0, 0.4], 1.3, 1, 142) },
      { box: [290, 433, 161, 118, 20, 51], depth: 0.7, hang: vert(120, 45, [3.4, 0.6], [0, 0, 1], 1.3, 1, 171) },
      { box: [167, 3, 68, 52, 132, 293], depth: 1.3, grip: [112, 150] }
    ],
    breath: { full: 178, none: 246, lift: 2.4 },
    neck: { pivot: [157, 140], top: 132, bottom: 154 },
    soft: [[128, 184, 17, 20], [160, 184, 21, 21]],
    eyes: [[137, 116, 8, 4], [155, 111, 11, 6]],
    glow: [86, 85, 26, 34],
    focus: [152, 112]
  }
};

export const hasLayerRig = (id: string) => id in LAYER_RIGS;
export const layerRigPath = (id: string) => `${import.meta.env.BASE_URL}assets/rigs/${id}.webp`;

const VERT = `precision highp float;
attribute vec2 p;varying vec2 src;varying vec2 art;
uniform vec2 atlas;uniform vec4 org;uniform vec2 view;uniform vec3 cam;uniform float t,wind,par;
uniform float body,held;uniform vec2 root;uniform vec4 hang;uniform vec4 move;uniform vec3 phase;uniform vec2 grip;
uniform vec3 breath;uniform float air,late;uniform vec2 sway;uniform vec4 neck;uniform float tilt;uniform vec4 soft[2];uniform vec2 loose;
float blob(vec2 q,vec4 e){vec2 d=(q-e.xy)/e.zw;float r=dot(d,d);return exp(-r*r*.9);}
vec2 torso(vec2 q){
  float up=1.-smoothstep(185.,300.,q.y);
  vec2 d=vec2(sway.x*up,sway.y*up-breath.z*air*(1.-smoothstep(breath.x,breath.y,q.y)));
  float a=blob(q,soft[0]),b=blob(q,soft[1]),w=min(1.,a+b);
  vec2 c=(soft[0].xy+soft[1].xy)*.5;
  float low=mix(.55,1.15,smoothstep(-1.,1.,(q.y-c.y)/soft[1].w));
  d+=vec2((q.x-c.x)*.035*air,1.*air-2.2*late)*w;
  d+=loose*w*low;
  float h=1.-smoothstep(neck.z,neck.w,q.y);
  return d+h*vec2(-(q.y-neck.y),q.x-neck.x)*tilt;
}
float clip01(float v){return clamp(v,0.,1.15);}
float flow(float s,float f){
  return (sin(2.09*t-2.4*s+f)*.62+sin(3.27*t-4.08*s+f*1.7)*.24+sin(1.08*t-1.44*s+f)*.45)*(1.+.35*sin(1.05*t+.5)+wind);
}
void main(){
  vec2 d=torso(p);
  if(hang.x>0.){
    float s=clip01((hang.w>0.?distance(p,root):p.y-root.y)/hang.x);
    float a=pow(s,hang.y),f=dot(p,phase.xy)+phase.z;
    d=mix(d,torso(root),held>=1.?1.:held*s);
    d+=a*(vec2(move.x*flow(s*hang.z,f),move.y*flow(s*hang.z,f+1.3))+move.zw);
  }
  if(grip.x>0.){float a=.0087*sin(1.05*t-.3);vec2 r=p-grip;d=torso(grip)+vec2(-r.y,r.x)*a;}
  if(body>.5){float s=smoothstep(330.,440.,p.y)*(1.-smoothstep(118.,132.,p.x)*(1.-smoothstep(176.,190.,p.x)));d.x+=3.2*s*flow(s*1.4,p.x*.02+.5);}
  src=p-org.zw+org.xy;art=p;
  vec2 q=(p+d+vec2(par,0.))*cam.z+cam.xy;
  gl_Position=vec4(q/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
const FRAG = `precision highp float;varying vec2 src;varying vec2 art;uniform sampler2D tex;uniform vec2 atlas;uniform vec4 org;
uniform float sharp,lid,body,t,sweep;uniform vec4 eye[2];uniform vec4 glow;uniform float shine;
vec4 px(vec2 v){v-=.5;vec2 i=floor(v),f=clamp((v-i-.5)*sharp+.5,0.,1.);return texture2D(tex,(i+f+.5)/atlas);}
void main(){
  vec4 c=px(src);
  if(body>.5&&lid>0.)for(int i=0;i<2;i++){
    vec4 k=eye[i];vec2 r=floor(art-k.xy);
    if(r.x>=0.&&r.x<k.z&&r.y>=0.&&r.y<k.w){
      float line=floor(lid*k.w+.01)-1.-((r.x<1.||r.x>=k.z-1.)?1.:0.);
      vec4 under=texture2D(tex,(vec2(k.x+k.z*.5,k.y+k.w+1.5)-org.zw+org.xy)/atlas);
      if(r.y<line)c=under;else if(r.y==line)c=vec4(.25,.17,.25,1.);else if(lid>.95)c=under;
    }
  }
  if(shine>.5){
    vec2 g=(art-glow.xy)/glow.zw;float band=smoothstep(.8,1.,sin((art.x*.7+art.y)*.05-2.09*t));
    c.rgb+=c.a*exp(-dot(g,g))*(.1+.1*sin(2.09*t)+.42*band)*vec3(.75,.95,1.);
  }
  float w=(art.x*.9+art.y*.5-sweep)/18.;c.rgb+=c.a*exp(-w*w)*.38*vec3(.8,.95,1.);
  gl_FragColor=vec4(min(c.rgb,c.aaa),c.a);
}`;

const ease = (a: number, b: number, v: number) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
/** in a little faster than out, a short rest at the bottom */
const breathAt = (t: number) => { const p = (((t / 3) % 1) + 1) % 1; return ease(0, 0.42, p) * (1 - ease(0.5, 0.97, p)); };
/** she shifts her weight from one leg to the other: quick eased steps with a small dip, then stillness */
const weightAt = (t: number): V2 => {
  const n = Math.floor(t / 4), u = t - n * 4, k = ease(0, 0.6, u), side = n % 2 ? 1 : -1;
  return [side * (k * 2 - 1) * 1.7, 1.8 * ease(0, 0.28, u) * (1 - ease(0.3, 0.95, u))];
};
function blinkAt(t: number): number {
  const n = Math.floor(t / 3.7), u = t - n * 3.7 - 2.1;
  const one = (v: number) => (v < 0 || v > 0.32 ? 0 : v < 0.09 ? v / 0.09 : v < 0.14 ? 1 : 1 - (v - 0.14) / 0.18);
  return Math.max(one(u), n % 3 === 1 ? one(u - 0.36) : 0);
}

export interface RigFrame { cam?: V3; wind?: number; depth?: number; sweep?: number }

export class LayerRigView {
  readonly canvas = document.createElement('canvas');
  lost = false;
  private gl: WebGLRenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private parts: { l: Layer; from: number; n: number }[] = [];
  private t = 0; private x: V2 = [0, 0]; private v: V2 = [0, 0];

  constructor(readonly rig: LayerRig, img: HTMLImageElement) {
    const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    const prog = gl.createProgram()!;
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('layerRig ' + gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('layerRig link');
    gl.useProgram(prog);
    for (const n of ['atlas', 'org', 'view', 'cam', 't', 'wind', 'par', 'body', 'held', 'root', 'hang', 'move', 'phase', 'grip', 'breath', 'air', 'late', 'sway', 'neck', 'tilt', 'soft', 'loose', 'sharp', 'lid', 'sweep', 'eye', 'glow', 'shine']) this.u[n] = gl.getUniformLocation(prog, n);
    // one mesh of 4px cells per layer
    const pts: number[] = [], idx: number[] = [], C = 4;
    for (const l of rig.layers) {
      const [, , x, y, w, h] = l.box, nx = Math.ceil(w / C), ny = Math.ceil(h / C), base = pts.length / 2, from = idx.length;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pts.push(x + Math.min(w, i * C), y + Math.min(h, j * C));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i, b = a + nx + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      this.parts.push({ l, from, n: idx.length - from });
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2fv(this.u.atlas, rig.atlas);
    gl.uniform3f(this.u.breath, rig.breath.full, rig.breath.none, rig.breath.lift);
    gl.uniform4f(this.u.neck, ...rig.neck.pivot, rig.neck.top, rig.neck.bottom);
    gl.uniform4fv(this.u.soft, rig.soft.flat());
    gl.uniform4fv(this.u.eye, rig.eyes.flat());
    gl.uniform4fv(this.u.glow, rig.glow);
    this.reset(1);
  }

  /** `push` throws the soft parts (the hero has just stopped after a dash) */
  reset(t: number, push: V2 = [0, 0]): void {
    this.t = t; this.x = this.anchor(t); this.v = push;
  }
  private anchor(t: number): V2 {
    const w = weightAt(t);
    return [Math.sin(1.05 * t) * 1.4 + w[0], w[1] - this.rig.breath.lift * breathAt(t)];
  }

  draw(t: number, f: RigFrame = {}): void {
    const { gl, u, rig, canvas } = this;
    if (this.lost) return;
    if (t < this.t || t - this.t > 0.5) this.reset(t);
    // damped spring, small fixed steps: overshoots once or twice, then rests
    while (this.t < t - 1e-4) {
      const dt = Math.min(1 / 120, t - this.t);
      this.t += dt;
      const a = this.anchor(this.t);
      for (const i of [0, 1] as const) {
        this.v[i] += (-40 * (this.x[i] - a[i]) - 3 * this.v[i]) * dt;
        this.x[i] += this.v[i] * dt;
      }
    }
    const a = this.anchor(t), w = weightAt(t), lim = (v: number, m: number) => m * Math.tanh(v / m);
    const cam = f.cam ?? [0, 0, canvas.width / rig.size[0]];
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.view, canvas.width, canvas.height);
    gl.uniform3fv(u.cam, cam);
    gl.uniform1f(u.sharp, Math.max(1, cam[2]));
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.wind, f.wind ?? 0);
    gl.uniform1f(u.air, breathAt(t));
    gl.uniform1f(u.late, breathAt(t - 0.25));
    gl.uniform2f(u.sway, Math.sin(1.05 * t) * 1.4 + w[0], w[1]);
    gl.uniform1f(u.tilt, -0.021 * Math.sin(1.05 * t - 0.7) - 0.006 * Math.sin(2.1 * t - 0.4) - w[0] * 0.004);
    gl.uniform2f(u.loose, lim((this.x[0] - a[0]) * 1.3, 2.6), lim((this.x[1] - a[1]) * 2.1, 4.2));
    gl.uniform1f(u.lid, blinkAt(t));
    gl.uniform1f(u.sweep, f.sweep ?? -999);
    for (const { l, from, n } of this.parts) {
      const h = l.hang;
      gl.uniform4f(u.org, l.box[0], l.box[1], l.box[2], l.box[3]);
      gl.uniform1f(u.par, l.depth * (f.depth ?? 0));
      gl.uniform1f(u.body, l.body ? 1 : 0);
      gl.uniform1f(u.shine, l.grip ? 1 : 0);
      gl.uniform2fv(u.grip, l.grip ?? [0, 0]);
      gl.uniform4f(u.hang, h?.len ?? 0, h?.curve ?? 1, h?.wave ?? 0, h?.radial ? 1 : 0);
      if (h) {
        gl.uniform1f(u.held, h.hold);
        gl.uniform2fv(u.root, h.root);
        gl.uniform4f(u.move, ...h.move, ...(h.push ?? [0, 0] as V2));
        gl.uniform3fv(u.phase, h.phase);
      }
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2);
    }
  }
  free(): void { this.lost = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function build(id: string): Promise<LayerRigView | null> {
  const path = layerRigPath(id);
  if (!LAYER_RIGS[id] || calm() || !(await preloadSprite(path))) return null;
  try { return new LayerRigView(LAYER_RIGS[id], sharedImage(path)); } catch (e) { console.warn(e); return null; }
}

/** Living portrait for a menu. `rigfail` fires on the canvas when the still image has to come back. */
export function mountLayerRig(id: string, onReady: () => void, onFail: () => void): { canvas: HTMLCanvasElement; stop(): void } {
  const host = document.createElement('canvas'); // swapped for the real one as soon as the layers are loaded
  let view: LayerRigView | null = null, raf = 0, off = false;
  void build(id).then(v => {
    if (!v) { onFail(); return; }
    if (off || !host.isConnected) { v.free(); return; }
    view = v;
    const c = v.canvas, S = 3;
    [c.width, c.height] = [v.rig.size[0] * S, v.rig.size[1] * S];
    for (const { name, value } of [...host.attributes]) if (name !== 'width' && name !== 'height') c.setAttribute(name, value);
    host.replaceWith(c);
    let t = 1, last = 0, shown = false;
    const tick = (now: number) => {
      if (off) return;
      if (v.lost) { onFail(); c.remove(); return; }
      raf = requestAnimationFrame(tick);
      if (!c.isConnected || !c.offsetParent || (shown && c.classList.contains('pos-back'))) { last = 0; return; }
      const debug = (window as unknown as { __rigT?: number }).__rigT;
      t = import.meta.env.DEV && debug !== undefined ? debug : t + (last ? Math.min(0.1, (now - last) / 1000) : 0);
      last = now;
      v.draw(t);
      if (!shown) { shown = true; c.style.visibility = ''; onReady(); }
    };
    raf = requestAnimationFrame(tick);
  });
  return { canvas: host, stop() { off = true; cancelAnimationFrame(raf); view?.free(); } };
}

// ---- cut-in: one prepared view, built behind the loading screen ----
let ready: { id: string; view: LayerRigView } | null = null;
export async function warmCutInRig(id: string): Promise<void> {
  if (!hasLayerRig(id) || (ready?.id === id && !ready.view.lost)) return;
  ready?.view.free();
  ready = null;
  const view = await build(id);
  if (!view) return;
  ready = { id, view };
  view.canvas.width = view.canvas.height = 8;
  view.draw(1);
}

/** The hero rushes in, stops, and hair, cloth and body settle while the camera creeps closer (k = 0..1). */
export function openCutInRig(id: string, cssW: number, cssH: number): { canvas: HTMLCanvasElement; draw(k: number, sec: number): void } | null {
  if (!ready || ready.id !== id || ready.view.lost) return null;
  const v = ready.view, dpr = Math.min(3, window.devicePixelRatio || 1), c = v.canvas;
  [c.width, c.height] = [Math.round(cssW * dpr), Math.round(cssH * dpr)];
  const T0 = 0.95;
  v.reset(T0, [16, 26]);
  const art = (cssH / 147) * dpr; // the band shows about 147 art px of her
  return {
    canvas: c,
    draw(k, sec) {
      const e = 1 - (1 - Math.min(1, sec / 0.5)) ** 3;
      const z = art * (1.02 + 0.06 * ease(0, 1, k) + 0.1 * (1 - e));
      const x = c.width * (0.45 + 0.02 * k) - (1 - e) * c.width * 0.45;
      v.draw(T0 + sec, {
        cam: [x - v.rig.focus[0] * z, c.height * 0.48 - v.rig.focus[1] * z, z],
        wind: 1.5 * Math.exp(-sec * 2.2), depth: (1 - e) * 5 - 1.4 + 1.6 * k,
        sweep: sec < 0.45 ? -999 : 60 + 320 * Math.min(1, (sec - 0.45) / 0.7)
      });
    }
  };
}

/** test hook (scratch capture scripts) */
export const __view = () => (import.meta.env.DEV ? ready?.view : undefined);
