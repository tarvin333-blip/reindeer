"""Puts the three Unit Lodges (PATCH 289) into columns 9-11 of build*.webp: python3 tools/farm/lodge.py a.png b.png c.png
The seasons are the winter picture with the snow on the roof recoloured, with the colours the other buildings already wear."""
import sys,os,numpy as np
from PIL import Image
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/assets/farm/')
rd=lambda s:np.array(Image.open(F+f'build{s}.webp').convert('RGBA'))
snow=lambda a:(a[...,3]>0)&(a[...,:3].min(-1)>150)&(a[...,2].astype(int)>=a[...,0])
win=rd('')
new=[]
for f in sys.argv[1:4]:
    i=Image.open(f).convert('RGBA');a=np.array(i);a[...,3]=np.where(a[...,3]>127,255,0);a[a[...,3]==0]=0
    ys,xs=np.nonzero(a[...,3]);t=np.zeros_like(a);h=ys.max()-ys.min()+1;w=xs.max()-xs.min()+1
    y0=max(0,62-h+1);x0=32-w//2;t[y0:y0+h,x0:x0+w]=a[ys.min():ys.max()+1,xs.min():xs.max()+1][:64-y0];new.append(t)
for s in ('','-spring','-summer','-autumn'):
    b=rd(s);ref=slice(0,64*3) # the farmhouses teach the roof colours
    m=snow(win[:,ref]);A=win[:,ref][m][:,:3].astype(int);B=b[:,ref][m][:,:3]
    for k,t in enumerate(new):
        o=t.copy()
        if s:
            q=snow(t);P=t[q][:,:3].astype(int);n=((P[:,None]-A[None])**2).sum(-1).argmin(1);o[q,:3]=B[n]
        b[:,(9+k)*64:(10+k)*64]=o
    Image.fromarray(b).save(F+f'build{s}.webp',lossless=True,exact=True)
