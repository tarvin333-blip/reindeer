# The owner's boss parts (PATCH 256): every part comes as its own picture, some of them enlarged. Each is matched against the
# full picture (size, turn, place), then merged into the few layers the rig moves, at art-pixel size, LOOKING RIGHT.
# python3 docs/rig/parts.py <pose> <unpacked zip>   ->  docs/rig/boss/{pose}/{layer}.png   (needs opencv-python-headless)
# A pack whose layers already lie on the canvas of the full picture ("paperdoll") goes through DOLL: no matching needed.
# fist = outline of the hand that holds the weapon, cut = where the hem starts to swing (part of the height), numbers = pixels of the full picture.
import cv2,numpy as np,sys,glob,os
POSE={'2_parts':dict(fist=[(612,470),(640,462),(700,480),(712,520),(706,575),(690,592),(640,590),(622,560)],cut=.60)}
# fore / arm = forearm with the weapon / free forearm: they turn at the elbow, cut along the fur of the bracer. chest = the base
# layer is used down to here only (neck and shoulders under the scarf); belt and loincloth belong to him in every stage.
# tails = right of this x the scarf flies, the rest stays round his neck. A stage with `off` loses the scarf as a whole.
_h=dict(cut=.585,chest=600,tails=590,fore=[(0,0),(330,0),(330,250),(216,338),(224,352),(238,372),(241,398),(238,420),(228,440),(222,520),(0,600)],
  arm=[(668,575),(676,548),(694,524),(716,506),(742,497),(772,494),(796,512),(900,560),(900,800),(660,800),(660,600)])
DOLL={'2_hit1_parts':_h,'2_hit2_parts':{**_h,'off':True}}
N=sys.argv[1];C={**POSE,**DOLL}[N];B=sys.argv[2];OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),f'boss/{N}/');K=.3
rd=lambda p:cv2.imread(p,cv2.IMREAD_UNCHANGED)
def save(L,H,W):
  os.makedirs(OUT,exist_ok=True)
  for n,a in L.items():
    a=cv2.resize(a[:,::-1],(round(W*K),round(H*K)),interpolation=cv2.INTER_AREA);al=a[...,3:]
    cv2.imwrite(OUT+n+'.png',np.dstack([np.clip(a[...,:3]*255/np.maximum(al,1),0,255),np.where(al>120,255,0)]).round().astype('uint8')*(al>120))
wide=lambda a,n:cv2.dilate((a>40).astype('uint8'),np.ones((n,n)))>0
def comp(*l):
  o=np.zeros_like(l[0])
  for q in l:o=o*(1-q[...,3:]/255)+q
  return o
def doll():
  def g(n):
    a=rd(glob.glob(B+'/**/'+n+'*.png',recursive=True)[0]).astype('float32');a[...,:3]*=a[...,3:]/255;return a
  f,back,lin,mace,base,front,scarf,hat=(g(n) for n in ('00_','01_','02_','03_','04_','05_','06_','07_'));H,W=f.shape[:2]
  def area(q): m=np.zeros((H,W),'uint8');cv2.fillPoly(m,[np.int32(q)],1);return m>0
  core=cv2.morphologyEx((base[...,3]>250).astype('uint8'),cv2.MORPH_OPEN,np.ones((9,9)));base*=(cv2.dilate(core,np.ones((9,9)))>0)[...,None] # no puffs of breath: they become hard specks
  base[C['chest']:]=0;inner=lambda m:cv2.erode(m.astype('uint8'),np.ones((25,25)))>0
  fore=area(C['fore']);arm=area(C['arm']);on=wide(mace[...,3],3)
  M=np.where((fore&~wide(hat[...,3],3)|on)[...,None],f,0);A=np.where((arm&~wide(front[...,3],3)&~wide(lin[...,3],3))[...,None],f,0)
  legs=np.where(((np.arange(H)[:,None]>=C['chest']-40)&~arm&~fore&~on)[...,None],f,0) # below the chest his own finished picture, dressed
  chest=np.where((inner(arm)|inner(fore)|on&~(inner(fore)^fore))[...,None],0,base) # reaches a little under the fur
  cut=int(H*C['cut']);top=front.copy();top[cut:]=0;lining=front.copy();lining[...,:3]*=.42;hem=front.copy();hem[:cut-24]=0
  body=comp(lin,chest,legs,lining,top);tail=back.copy()
  if C.get('off'): tail=comp(back,scarf)
  else: loop=back.copy();loop[:,C['tails']+14:]=0;tail[:,:C['tails']]=0;body=comp(loop,body,scarf) # only the tails fly
  L={'scarf':tail,'body':body,'skirt':hem,'mace':M,'arm':A}
  if not C.get('off'): L['hat']=hat
  save(L,H,W)
if N in DOLL: doll();sys.exit()
F=rd(glob.glob(B+'/*full.png')[0]);H,W=F.shape[:2]
def gray(a):
  al=a[...,3:]/255.;return cv2.cvtColor((a[...,:3]*al+128*(1-al)).astype('uint8'),cv2.COLOR_BGR2GRAY)
sift=cv2.SIFT_create(6000,contrastThreshold=.015);kf,df=sift.detectAndCompute(gray(F),(F[...,3]>200).astype('uint8')*255)
def place(f):
  a=rd(f);best=(0,None)
  for pre in (1,.6,.4): # like sizes give like details
    b=cv2.resize(a,None,fx=pre,fy=pre,interpolation=cv2.INTER_AREA);k,d=sift.detectAndCompute(gray(b),(b[...,3]>200).astype('uint8')*255)
    m=[x for x,y in cv2.BFMatcher().knnMatch(d,df,k=2) if x.distance<.8*y.distance]
    if len(m)<6: continue
    M,i=cv2.estimateAffinePartial2D(np.float32([k[x.queryIdx].pt for x in m])/pre,np.float32([kf[x.trainIdx].pt for x in m]),ransacReprojThreshold=4,maxIters=20000,confidence=.999)
    if M is not None and i.sum()>best[0]: best=(int(i.sum()),M)
  n,M=best;s=np.hypot(M[0,0],M[1,0]);print(os.path.basename(f),n,'points, scale %.2f'%s)
  p=a.astype('float32');p[...,:3]*=p[...,3:]/255
  if s<.8: p=cv2.GaussianBlur(p,(0,0),.35/s)
  return cv2.warpAffine(p,M,(W,H))
P={os.path.basename(f)[:2 if f[-7:-4]!='ont' and f[-7:-4]!='ack' else 3]:place(f) for f in sorted(glob.glob(B+'/parts/*.png')) if '_full' not in f}
f=F.astype('float32');f[...,:3]*=f[...,3:]/255
# body: his own pixels wherever nothing that moves lies on top, the hidden parts underneath
body=comp(*[P[k] for k in ('08b','09','10','05','06','04','02a','07','01')])
own=(f[...,3]>250)&(body[...,3]>250)&~wide(P['03'][...,3],9)&~wide(P['08a'][...,3],3)
body[own]=f[own]
fist=np.zeros((H,W),'uint8');cv2.fillPoly(fist,[np.int32(C['fist'])],1)
mace=P['03'].copy();on=(fist>0)&(P['07'][...,3]>128);mace[on]=P['07'][on];mace[on]=f[on]
# belt and upper skirt stay on the body, only the hem swings; under the hem lies its own dark lining, never bare hips
sk=P['08a'];cut=int(H*C['cut']);top=sk.copy();top[cut:]=0;lining=sk.copy();lining[...,:3]*=.42;body=comp(body,lining,top)
hem=sk.copy();hem[:cut-24]=0
save({'scarf':P['02b'],'body':body,'skirt':hem,'mace':mace},H,W)
