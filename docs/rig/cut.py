from anim import *
w,h=780,440;CF=25;D=3.4;M=int(D*CF)
eo=lambda v:1-(1-clip(v,0,1))**3
rg=np.random.default_rng(9);ST=[(rg.random()*h,rg.random(),rg.uniform(1.0,2.6),rg.integers(60,240),rg.integers(1,4),rg.uniform(.15,.5)) for _ in range(46)]
SH=[(rg.random(),rg.random(),rg.uniform(.5,1.2),rg.integers(4,11),rg.random()*6.28) for _ in range(16)]
def one(i):
  t=i/CF;GX[0]=1.5*np.exp(-t*1.9)                      # the entrance wind dies down, hair and cloth settle
  y,x=np.mgrid[0:h,0:w].astype(np.float32)
  q=np.zeros((h,w,3),np.float32);q[:]=[.07,.12,.27]
  g=np.exp(-(((x-420)/330)**2+((y-200)/230)**2));q+=g[...,None]*np.array([.16,.34,.50])
  a=np.arctan2(y-215,x-410);ray=sm(.35,1,S(a*9+t*.35))*.5+sm(.5,1,S(a*14-t*.25))*.35
  q+=(ray*.20*sm(40,330,np.hypot(x-410,y-215)))[...,None]*np.array([.55,.85,1])
  for yy0,p,v,l,th,al in ST:
    X=((p+t*v*.55)%1.3)*w*1.2-260;c0=max(0,int(X));c1=min(w,int(X+l))
    if c1>c0: q[int(yy0):int(yy0)+th,c0:c1]+=np.linspace(0,al,c1-c0)[None,:,None]*np.array([.6,.85,1])
  e=eo(t/.55);drift=t*3.2
  par=(1-e)*5+(-1.4+t*.95);c=char(t+1.5,par)
  z=1.03+.045*sm(0,D,t)+.10*(1-e);cx,cy=152*K,112*K
  Mx=np.float32([[z,0,410-cx*z+(1-e)*-330+drift],[0,z,212-cy*z]])
  c=cv2.warpAffine(c,Mx,(w,h),flags=cv2.INTER_LINEAR)
  # rim light and a sweep of light that crosses her once
  al=c[...,3];rim=np.clip(al-np.roll(np.roll(al,4,1),3,0),0,1);sh=cv2.GaussianBlur(al,(0,0),14)
  q*=(1-.35*sh)[...,None]
  sw=np.exp(-((x*.9+y*.5-(-200+1500*clip((t-.55)/.8,0,1)))/55)**2)*(t>.55)
  c[...,:3]+=(al*sw*.38)[...,None]*np.array([.8,.95,1]);c[...,:3]=np.minimum(c[...,:3],al[...,None])
  q=q*(1-al[...,None])+c[...,:3]
  for px,py,v,s,ph in SH:   # out-of-focus ice in front
    X=((px+t*v*.32)%1.2)*w-60;Y=((py+t*v*.16)%1.1)*h-20+8*S(t*2+ph)
    if 270<X<480 and 120<Y<300: continue
    m=(np.abs(x-X)*(.55+.45*abs(S(t*2.2+ph)))**-1+np.abs(y-Y)<s);q[m]=q[m]*.45+np.array([.78,.93,1])*.55
  fl=max(0,1-t/.18)*.8;q=q*(1-fl)+fl
  o=eo(t/.22) if t<D-.24 else 1-eo((t-(D-.24))/.22)*.999
  hh=int(h/2*max(o,0));r=np.zeros_like(q);r[:]=[.03,.04,.08]
  if hh>0:
    r[h//2-hh:h//2+hh]=q[h//2-hh:h//2+hh]
    for a0 in (h//2-hh,h//2+hh-4): r[max(0,a0):a0+4]=[.75,.93,1]
  Image.fromarray((r.clip(0,1)*255).astype('uint8')).save(f'c/{i:03d}.png')
if __name__=='__main__':
  os.makedirs('c',exist_ok=True)
  with Pool(4) as p: p.map(one,range(M),chunksize=4)
