# hats.png from the chosen PixelLab tiles in hats/. Run: python3 tools/gear/pack.py
from PIL import Image,ImageDraw
import sys
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
ROOT=HERE+'../../'
S=HERE
# id: source, row of the source picture that lies on the brow line, columns to add in the middle, open face
H={'beanie':('hats/beanie',-1,0,0),'helm':('hats/helm',10,4,1),'wizard':('hats/wizard',-1,2,0),'hood':('hats/hood',9,5,1),'crown':('hats/crown',-2,0,0),'elfcap':('hats/elfcap',-1,2,0),
'summit':('hats/summit',9,4,1),'wolfhood':('hats/wolfhood',12,4,1),'toycrown':('hats/toycrown',-1,2,0),'hellcrown':('hats/hellcrown',-1,0,0),'elderwreath':('hats/elderwreath',-1,1,0),
'ginger':('hats/ginger',10,3,1),'holly':('hats/holly',9,4,1),'snowking':('hats/snowking',-1,0,0),'nutcracker':('hats/nutcracker',-1,1,0),'star':('hats/star',-1,1,0),'queen':('hats/queen',-1,0,0),
'krampus':('hats/krampus',13,2,1),'caldera':('hats/caldera',12,3,2),'sugar':('hats/sugar',-2,0,0),'astral':('hats/astral',9,4,1),'clockwork':('hats/clockwork',-1,1,0),'aurora':('hats/aurora',-1,0,0)}
TW,TH,REF=28,28,17
out={}
for n,(src,ref,wide,face) in H.items():
  a=Image.open(S+src+'.png').convert('RGBA');q=a.load()
  for y in range(24):
    for x in range(24): 
      if q[x,y][3]<128: q[x,y]=(0,0,0,0)
      else: q[x,y]=q[x,y][:3]+(255,)
  if face:
    l,t,r,b=a.getbbox();cx=(l+r)//2
    dark=lambda p:p[3] and sum(p[:3])<(175 if n=='astral' else 120)
    st=[(cx,y) for y in range(ref+1,b)]
    seen=set()
    while st:
      x,y=st.pop()
      if (x,y) in seen or not(l<x<r-1 and ref<y<b) : continue
      if not (dark(q[x,y]) or face==2 and abs(x-cx+.5)<4): continue
      seen.add((x,y));st+=[(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
    # keep a one pixel rim of the opening
    for x,y in seen:
      q[x,y]=(0,0,0,0)
  l,t,r,b=a.getbbox();cx=(l+r)//2
  if ref<0: ref=b+ref
  w=Image.new('RGBA',(24+wide,24));w.paste(a.crop((0,0,cx,24)),(0,0))
  for i in range(wide): w.paste(a.crop((cx if i%2 else cx-1,0,(cx if i%2 else cx-1)+1,24)),(cx+i,0))
  w.paste(a.crop((cx,0,24,24)),(cx+wide,0))
  if n=='elderwreath':
    z=w.load();l,t,r,b=w.getbbox()
    for y in range(t+3,b-1):
      cols=[x for x in range(24) if z[x,y][3]]
      for x in range(min(cols),max(cols)):
        if not z[x,y][3]: z[x,y]=(28,84,50,255)
    for x,y in((l+3,b-3),(l+8,b-4),(l+12,b-3),(l+5,b-6)):
      for p in((x,y),(x+1,y),(x,y+1),(x+1,y+1)): z[p]=(224,48,64,255)
      z[x,y]=(255,170,170,255)
  l,t,r,b=w.getbbox()
  while ref-t+1>12:
    rows=[y for y in range(t+3,ref-2)]
    diff=lambda y:sum(abs(p-q) for x in range(l,r) for p,q in zip(w.getpixel((x,y)),w.getpixel((x,y+1))))
    y=min(rows,key=diff);v=Image.new('RGBA',w.size);v.paste(w.crop((0,0,w.width,y)),(0,1));v.paste(w.crop((0,y+1,w.width,24)),(0,y+1));w=v;l,t,r,b=w.getbbox()
  o=Image.new('RGBA',(TW,TH));o.paste(w.crop((l,t,r,b)),(14-(r-l+1)//2,REF-(ref-t)))
  out[n]=o
names=list(H)
sh=Image.new('RGBA',(TW*len(names),TH))
for i,n in enumerate(names): sh.paste(out[n],(i*TW,0))
if __name__=='__main__':
  sh.save(ROOT+'public/assets/sprites/hats.png');print(names)
