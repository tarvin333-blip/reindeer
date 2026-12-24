# The owner's boss parts (PATCH 256): every part comes as its own picture, some of them enlarged. Each is matched against the
# full picture (size, turn, place), then merged into the few layers the rig moves, at art-pixel size, LOOKING RIGHT.
# python3 docs/rig/parts.py <pose> <unpacked zip>   ->  docs/rig/boss/{pose}/{layer}.png   (needs opencv-python-headless)
# A new pose = one entry: fist = outline of the hand that holds the weapon, cut = where the hem starts to swing (part of the
# height), loose = parts that move by themselves (they must be whole in the zip), numbers = pixels of the full picture.
import cv2,numpy as np,sys,glob,os
POSE={
'2_parts':dict(fist=[(612,470),(640,462),(700,480),(712,520),(706,575),(690,592),(640,590),(622,560)],cut=.60,loose={}),
'2_hit1_parts':dict(fist=[(712,652),(800,640),(824,668),(820,715),(792,752),(750,748),(713,712)],cut=.585,loose={'hat':'01','arm':'06'},
  tails=590,joint={'06':[(0,0),(322,0),(322,318),(334,340),(331,372),(322,392),(322,500),(0,500)]})}
POSE['2_hit2_parts']={**POSE['2_hit1_parts'],'off':(0,0)} # the scarf is torn off and flies by itself in the game (off = moved by x, y); the hat went in the stage before
# the arm turns in the fold beside the shoulder
N=sys.argv[1];C=POSE[N];B=sys.argv[2];OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),f'boss/{N}/');K=.3
rd=lambda p:cv2.imread(p,cv2.IMREAD_UNCHANGED)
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
def comp(*l):
  o=np.zeros((H,W,4),'float32')
  for q in l:o=o*(1-q[...,3:]/255)+q
  return o
f=F.astype('float32');f[...,:3]*=f[...,3:]/255
wide=lambda a,n:cv2.dilate((a>40).astype('uint8'),np.ones((n,n)))>0
# body: his own pixels wherever nothing that moves lies on top, the hidden parts underneath
for k,q in C.get('joint',{}).items():
  m=np.zeros((H,W),'uint8');cv2.fillPoly(m,[np.int32(q)],1);P[k]=P[k]*m[...,None]
away=C['loose'].values();body=comp(*[P[k] for k in ('08b','09','10','05','06','04','02a','07','01') if k not in away and not ('off' in C and k in ('02a','01'))])
own=(f[...,3]>250)&(body[...,3]>250)&~wide(P['03'][...,3],9)&~wide(P['08a'][...,3],3)
for k in away: own&=~wide(P[k][...,3],5)
if 'off' in C:
  for k in ('02a','02b','01'): own&=~wide(P[k][...,3],7)
body[own]=f[own]
fist=np.zeros((H,W),'uint8');cv2.fillPoly(fist,[np.int32(C['fist'])],1)
mace=P['03'].copy();on=(fist>0)&(P['07'][...,3]>128);mace[on]=P['07'][on];mace[on]=f[on]
# belt and upper skirt stay on the body, only the hem swings; under the hem lies its own dark lining, never bare hips
sk=P['08a'];cut=int(H*C['cut']);top=sk.copy();top[cut:]=0;lining=sk.copy();lining[...,:3]*=.42;body=comp(body,lining,top)
hem=sk.copy();hem[:cut-24]=0
sc=P['02b'].copy()
if 'off' in C: sc=cv2.warpAffine(comp(P['02b'],P['02a']),np.float32([[1,0,-C['off'][0]],[0,1,C['off'][1]]]),(W,H));C['loose']={k:v for k,v in C['loose'].items() if k!='hat'}
elif 'tails' in C: loop=sc.copy();loop[:,C['tails']+14:]=0;sc[:,:C['tails']]=0;body=comp(loop,body) # only the tails fly, the loop stays round his neck
L={'scarf':sc,'body':body,'skirt':hem,'mace':mace}
for n,k in C['loose'].items():
  a=P[k].copy();on=(a[...,3]>250)&(f[...,3]>250)&~wide(P['02a'][...,3],5);a[on]=f[on];L[n]=a
os.makedirs(OUT,exist_ok=True)
for n,a in L.items():
  a=cv2.resize(a[:,::-1],(round(W*K),round(H*K)),interpolation=cv2.INTER_AREA);al=a[...,3:]
  cv2.imwrite(OUT+n+'.png',np.dstack([np.clip(a[...,:3]*255/np.maximum(al,1),0,255),np.where(al>120,255,0)]).round().astype('uint8')*(al>120))
