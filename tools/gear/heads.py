# src/graphics/headAtlas.ts: where the head is in every hero frame. Run after a sprite sheet changes.
# where the head is in every frame: match the hair and face of frame 0, by colour
from PIL import Image
import numpy as np,json
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
ROOT=HERE+'../../'
R=ROOT+'public/assets/sprites/'
# hair x0,x1, rows, centre (2x), brow row, hair top
C={'striker':(8,24,8,18,32,12),'frost':(9,24,6,17,33,10),'vanguard':(8,23,7,18,31,11),'cleric':(7,20,6,16,27,10),'archer':(8,24,6,17,32,12),'scythe':(8,23,7,17,30,11)}
res={}
for c,(x0,x1,y0,y1,cx,brow) in C.items():
  res[c]={}
  for sh in('chibi','map','act'):
    im=np.array(Image.open(f'{R}{c}_{sh}.png').convert('RGBA')).astype(int);B=im.shape[0]
    base=np.array(Image.open(f'{R}{c}_{"map" if sh=="map" else "chibi"}.png').convert('RGBA')).astype(int)[:, :32]
    T=base[y0:y1,x0:x1];m=T[...,3]>0;L=[]
    ox,oy=(16,28)if B==64 else(0,0)
    for f in range(im.shape[1]//B):
      F=np.zeros((B+40,B+40,4),int);F[20:-20,20:-20]=im[:,f*B:f*B+B]
      best=None
      for dy in range(-9,11):
        for dx in range(-9,10):
          P=F[20+oy+dy+y0:20+oy+dy+y1,20+ox+dx+x0:20+ox+dx+x1]
          if P.shape!=T.shape: continue
          e=np.abs(P[...,:3]-T[...,:3]).sum(-1).clip(0,220);e[P[...,3]==0]=260
          s=(e*m).sum()+ (abs(dx)+abs(dy))*25
          if best is None or s<best[0]: best=(s,dx,dy)
      L.append([best[1],best[2]])
    res[c][sh]=L
  print(c,res[c])

json.dump({'C':C,'res':res},open(HERE+'heads.json','w'))
o="// Generated (PATCH 261, tools/gear/heads.py): where each hero's head is in every frame of the three sheets, as [dx, dy] from frame 0.\n// cx2 = twice the middle of the head, brow = the row a hat's brim lies on, both in frame 0. Masks: gear_mask.png.\nexport const HEADS: Record<string, { cx2: number; brow: number; x0: number; x1: number; chibi: number[][]; map: number[][]; act: number[][] }> = {\n"
for c,(x0,x1,y0,y1,cx,br) in C.items():
  o+=f"  {c}: {{ cx2: {cx}, brow: {br}, x0: {x0}, x1: {x1},\n"+",\n".join(f"    {k}: {json.dumps(v)}" for k,v in res[c].items())+" },\n"
open(ROOT+'src/graphics/headAtlas.ts','w').write(o+"};\n")
