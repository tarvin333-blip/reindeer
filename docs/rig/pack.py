# python3 pack.py  -> public/assets/rigs/frost.webp + layer boxes for layerRig.ts + the cleaned still portrait
from rig import *
G=3;out=[];AW=512
items=[]
for n in ['cape','tail','body','pL','pR','pM','lL','lR','staff']:
  v=L[n].clip(0,255).astype('uint8');im=Image.fromarray(v);b=im.getbbox();items.append((n,b,im.crop(b)))
x=y=G;row=0;pos={}
for n,b,im in sorted(items,key=lambda i:-i[2].height):
  if x+im.width+G>AW: x=G;y+=row+G;row=0
  pos[n]=(x,y);x+=im.width+G;row=max(row,im.height)
at=Image.new('RGBA',(AW,y+row+G))
for n,b,im in items: at.paste(im,pos[n]);print(f"    {n}: [{pos[n][0]}, {pos[n][1]}, {b[0]}, {b[1]}, {im.width}, {im.height}],")
import os;R='../../public/assets/';os.makedirs(R+'rigs',exist_ok=True);at.save(R+'rigs/frost.webp',lossless=True,exact=False);print(at.size)
# the rig keeps the source direction (LayerRig.mirror turns it); the still portrait faces right like every hero
Image.open('art.png').transpose(Image.FLIP_LEFT_RIGHT).resize((W*2,H*2),0).save(R+'portraits/frost.png',optimize=True)
