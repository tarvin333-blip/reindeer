from rig import *
import os
K=3;T=6.0;FPS=25;N=int(T*FPS);W0=2*np.pi/T
S=np.sin;clip=np.clip
def sm(a,b,v): t=clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
# output grid in art px
OY,OX=np.mgrid[0:H*K,0:W*K].astype(np.float32);OY=(OY+.5)/K;OX=(OX+.5)/K;CY,CX=np.mgrid[0:H,0:W].astype(np.float32);CY+=.5;CX+=.5
import cv2
cv2.setNumThreads(1)
def big(im): return cv2.resize(im,(W*K,H*K),interpolation=cv2.INTER_NEAREST)
def sample(im,sx,sy): return cv2.remap(big(im),(sx*K-.5).astype(np.float32),(sy*K-.5).astype(np.float32),cv2.INTER_LINEAR)
def pre(im): o=im/255.;o[...,:3]*=o[...,3:];return o.astype(np.float32)
PL={k:pre(v) for k,v in L.items()}
def breath(t): # in a little faster than out, rests at the bottom
  p=(t/ (T/2))%1;return sm(0,.42,p)*(1-sm(.5,.97,p))
def bodyfield(x,y,t):
  b=breath(t);late=breath(t-.22)
  sway=S(W0*t)*2.0+S(2*W0*t+.6)*.5
  up=1-sm(185,300,y)
  dx=sway*up;dy=-2.4*b*(1-sm(178,246,y))
  # rib cage opens; the front of the chest arrives a moment after the shoulders
  cx,cy=150,186;w=np.exp(-(((x-cx)/34)**2+((y-cy)/21)**2)**1.4)
  dx+=(x-cx)*.035*b*w;dy+=(-1.9*late+1.0*b)*w+(y-cy)*.02*b*w
  # head: leans the other way, a beat later
  hw=(1-sm(132,154,y))
  a=np.radians(-1.25*S(W0*t-.7)-.35*S(2*W0*t-.4));px,py=157,140
  dx+=hw*(-(y-py)*np.sin(a));dy+=hw*((x-px)*np.sin(a))
  return dx,dy
GX=[0.]
def gust(t): return 1+.35*S(W0*t+.5)+GX[0]
def flow(s,t,ph,k=2.4): return (S(2*W0*t-k*s+ph)*.62+S(3*W0*t-k*1.7*s+ph*1.7)*.24+S(W0*t-k*.6*s+ph)*.45)*gust(t)
def field(n,x,y,t):
  dx,dy=bodyfield(x,y,t)
  if n=='tail':
    bx,by=bodyfield(np.array(183.),np.array(100.),t);dx=dx*0+bx;dy=dy*0+by
    s=clip(np.hypot(x-184,y-102)/95,0,1.25);st=(x-184)*.016-(y-102)*.006
    a=s**1.5;dx+=9*a*flow(s*1.5,t,st);dy+=4.2*a*flow(s*1.5,t,st+1.2)-1.2*a
  elif n=='cape':
    s=clip((y-196)/100,0,1.1);side=np.where(x<150,-1,1);bx,by=bodyfield(np.array(150.),np.array(200.),t)
    a=s**1.35;ph=x*.035;dx=dx*(1-s)+bx*s+8*a*flow(s*1.6,t,ph)+side*1.5*a;dy=dy*(1-s)+by*s*.6+3.6*a*flow(s*1.6,t,ph+1.4)
  elif n in('pL','pR','pM'):
    y0=300;s=clip((y-y0)/145,0,1.05);a=s**1.4;ph=x*.022+(0 if n=='pL' else .9);m={'pL':6.5,'pR':7,'pM':2.2}[n]
    sd={'pL':-1,'pR':1,'pM':-.6}[n]
    f=flow(s*1.7,t,ph);dx+=m*a*(f*.8+sd*.12);dy+=m*.36*a*flow(s*1.7,t,ph+1.3)
  elif n in('lL','lR'):
    y0=126 if n=='lL' else 120;s=clip((y-y0)/45,0,1);a=s**1.3
    rx=142. if n=='lL' else 171.;bx,by=bodyfield(np.array(rx),np.array(float(y0)),t)
    dx=dx*0+bx+3.4*a*flow(s*1.3,t,.4 if n=='lL' else 1.);dy=dy*0+by+.8*a*S(2*W0*t-1)
  elif n=='staff':
    bx,by=bodyfield(np.array(112.),np.array(150.),t);a=np.radians(.5*S(W0*t-.3))
    dx=bx-(y-150)*np.sin(a);dy=by+(x-112)*np.sin(a)
  elif n=='body':
    s=sm(330,440,y)*(1-sm(118,132,x)*(1-sm(176,190,x)));dx=dx+3.2*s*flow(s*1.4,t,x*.02+.5)
  return dx,dy
def blink(t):
  u=t-3.55;o=lambda u:0 if u<0 or u>.34 else (u/.1 if u<.1 else 1 if u<.15 else 1-(u-.15)/.19)
  return max(o(u),o(t-1.2)*0)
EY=[(137,116,8,4),(155,111,11,6)]
def bodytex(t):
  l=blink(t)
  if l<=0: return PL['body']
  o=PL['body'].copy()
  for x,y,w,h in EY:
    n=l*h
    for r in range(h):
      c=clip(n-r,0,1)
      if c<=0: continue
      u=o[y+h+1,x:x+w].copy();u=o[y+h+1,x+w//2].copy()
      o[y+r,x:x+w]=o[y+r,x:x+w]*(1-c)+u*c
    r=min(h-1,int(n));
    if n>.5:
      o[y+r,x+1:x+w-1]=[.25,.17,.25,1];o[y+max(0,r-1),[x,x+w-1]]=[.25,.17,.25,1]
  return o
DP=dict(cape=-1.6,tail=-1.1,body=0,pL=.5,pR=.5,pM=.6,lL=.7,lR=.7,staff=1.3)
ORD=['cape','tail','body','pL','pR','pM','lL','lR','staff']
def char(t,par=0.):
  out=np.zeros((H*K,W*K,4),np.float32)
  for n in ORD:
    dx,dy=field(n,CX,CY,t);dx2,dy2=[cv2.resize(np.asarray(v,np.float32),(W*K,H*K),interpolation=cv2.INTER_LINEAR) for v in field(n,CX-dx,CY-dy,t)]
    im=bodytex(t) if n=='body' else PL[n]
    sx,sy=OX-dx2-par*DP[n],OY-dy2;c=sample(im,sx,sy)
    if n=='staff':
      g=np.exp(-(((sx-86)/26)**2+((sy-85)/34)**2));band=sm(.8,1,S((sx*.7+sy)*.05-2*W0*t))
      c[...,:3]+=(c[...,3]*g*(.10+.10*S(2*W0*t)+.42*band))[...,None]*np.array([.75,.95,1])
      c[...,:3]=np.minimum(c[...,:3],c[...,3:])
    out=c+out*(1-c[...,3:])
  return out
rng=np.random.default_rng(4);FL=[(rng.random(),rng.random(),rng.integers(1,3),rng.random()*6.28,rng.integers(3,8)) for _ in range(34)]
def bg(t,w,h):
  y,x=np.mgrid[0:h,0:w];q=np.zeros((h,w,3),np.float32);v=y/h
  q[:]=np.stack([.09+.10*v,.12+.17*v,.25+.22*v],-1)
  g=np.exp(-(((x/w-.5)/.42)**2+((v-.42)/.40)**2));return q+g[...,None]*np.array([.12,.22,.30])
def flakes(q,t,front):
  h,w=q.shape[:2]
  for i,(a,b,n,ph,sz) in enumerate(FL):
    if (i%4==0)!=front: continue
    y=((b+n*t/T)%1)*(h+40)-20;x=(a*w+26*S(W0*t+ph)+10*S(2*W0*t+ph)+y*.12)%w;r=sz//2+(1 if front else 0)
    for dy in range(-r,r+1):
      e=r-abs(dy);ya=int(y)+dy
      if 0<=ya<h: q[ya,max(0,int(x)-e):int(x)+e+1]=q[ya,max(0,int(x)-e):int(x)+e+1]*.35+np.array([.80,.93,1])*.65
def frame(i,sc=2):
  t=i/FPS;c=char(t);h,w=c.shape[:2];q=bg(t,w,h);flakes(q,t,False)
  q=q*(1-c[...,3:])+c[...,:3];flakes(q,t,True)
  Image.fromarray((q.clip(0,1)*255).astype('uint8')).save(f'f/{i:03d}.png')
if __name__=='__main__':
  os.makedirs('f',exist_ok=True)
  l=range(N) if len(sys.argv)<2 else [int(v) for v in sys.argv[1].split(',')]
  with Pool(4) as p: p.map(frame,l,chunksize=4)
