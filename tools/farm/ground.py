# the ground of every season: sun, half shade and shade in flat tones, their edges cut into blades of grass
from PIL import Image
import numpy as np, sys
from scipy.ndimage import label,binary_opening,binary_closing,gaussian_filter,binary_dilation
F='public/assets/farm/'; O='/tmp/farm/' # orig-{season}.png = the painted land before its ground is replaced (git show 286^:public/assets/farm/land*.webp)
H,W=462,476
def hx(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
def noise(rng,s,h=H,w=W,wrap=False):
    n=gaussian_filter(rng.standard_normal((h,w)),s,mode='wrap' if wrap else 'reflect'); return n/n.std()
def blades(rng,f,lo,hi):
    """every column (2 px clumps) reads the field a little lower: the edge grows blades that point up; between rows they shift"""
    h,w=f.shape; y,x=np.mgrid[0:h,0:w]
    cell=8; L=np.repeat(rng.integers(lo,hi+1,(h//cell+3,w//2+8)),2,1); row=(y+rng.integers(0,cell,(w,))[None,:])//cell
    t=(y+x//2*3)%cell; d=np.maximum(0,L[row,x]-(t<2)*2); lean=(rng.integers(-1,2,(h//cell+3,w+8))[row,x])*((y%cell)>3)
    return f[np.clip(y+d,0,h-1),np.clip(x+lean,0,w-1)]
T={ # sun, sun fleck, half shade, its fleck, shade, its fleck, flower in the sun, flower in the shade, heart
'spring':('#a3c95f','#c3e07c','#7fb25a','#98c468','#5a9668','#74ac6c','#fff4ea','#d6c4ee','#ffd76a'),
'summer':('#8cc24a','#b4dc64','#62a648','#80ba54','#3f8060','#5a9a5c','#fff2dc','#c8bcf0','#ffb84a'),
'autumn':('#dcb256','#f0cc74','#c4903f','#d8a64c','#a4743c','#bc8a48','#f6e2b0','#d89a5c','#c4502c'),
'winter':('#f6faff','#ffffff','#dde8f8','#eef4ff','#bccfec','#d2e0f6','#ffffff','#e6f0ff','#9fc0ec')}
DEEP=dict(spring='#437c7e',summer='#2d6a68',autumn='#7e5648',winter='#a3bbe2')
def ground(n):
    src=O+'land0.png' if n=='summer' else O+f'orig-{n}.png'
    a=np.array(Image.open(src).convert('RGB')); p=a.astype(float)
    mid=np.median(p[150:330,150:330].reshape(-1,3),0); dist=np.abs(p-mid).sum(-1)
    m=dist<dict(winter=120,autumn=66).get(n,95); m=binary_closing(binary_opening(m,iterations=2),iterations=5)
    l,k=label(m); m=l==np.bincount(l.ravel())[1:].argmax()+1
    m=binary_closing(m,iterations=9); from scipy.ndimage import binary_fill_holes; m=binary_fill_holes(m)
    rng=np.random.default_rng(12); y,x=np.mgrid[0:H,0:W]
    # shade gathers under the trees round the clearing, loose patches lie further in
    from scipy.ndimage import distance_transform_edt as edt
    q=np.pad(m,1); e=edt(q)[1:-1,1:-1]
    f=noise(rng,26)*.62+noise(rng,9)*.42+noise(rng,3.2)*.2-1.9*np.exp(-e/19)-.05
    lo,hi=(0,2) if n=='winter' else (0,8)
    f=blades(rng,f,lo,hi); c=[hx(h) for h in T[n]]
    o=p.copy(); z=np.where(f<-1.75,3,np.where(f<-1.0,2,np.where(f<-.38,1,0)))
    for i in range(4): o[m&(z==i)]=c[i*2] if i<3 else hx(DEEP[n])
    # flecks: short upright strokes in small families
    for _ in range(330 if n!='winter' else 90):
        cx,cy=rng.integers(20,W-20),rng.integers(20,H-20)
        for _ in range(rng.integers(2,6)):
            X,Y=int(np.clip(cx+rng.integers(-9,10),3,W-4)),int(np.clip(cy+rng.integers(-6,7),6,H-4)); h=rng.integers(2,5)
            if m[Y-4:Y+1,X-1:X+2].all():
                q=z[Y,X]; o[Y-h+1:Y+1,X]=(c[q*2+1] if q<3 else c[4])
                if h>3 and n!='winter': o[Y-h+1,X]=p[Y,X]*0+(c[q*2] if q<3 else c[4]); o[Y-h+1,X+(1 if X%2 else -1)]=(c[q*2+1] if q<3 else c[4])
    # little star flowers
    fl=[(0,-3),(0,-2),(0,-1),(0,1),(-3,-1),(-2,0),(-2,-1),(-1,0),(1,0),(2,0),(2,-1),(3,-1),(-1,1),(1,1),(-2,2),(2,2),(-1,-1),(1,-1)]
    for _ in range(0 if n=='winter' else 34 if n!='autumn' else 16):
        X,Y=rng.integers(30,W-30),rng.integers(40,H-30)
        if m[Y-4:Y+5,X-4:X+5].all():
            q=z[Y,X]
            for dx,dy in fl: o[Y+dy,X+dx]=c[7] if q>1 else c[6]
            o[Y,X]=c[8]
    Image.fromarray(o.astype('u1')).save(F+('land.webp' if n=='winter' else f'land-{n}.webp'),lossless=True); print(n,round(m.mean(),2))
import os,shutil
for n in ('spring','autumn','winter'):
    if not os.path.exists(O+f'orig-{n}.png'): Image.open(F+('land.webp' if n=='winter' else f'land-{n}.webp')).convert('RGB').save(O+f'orig-{n}.png')
for n in sys.argv[1:]: ground(n)
