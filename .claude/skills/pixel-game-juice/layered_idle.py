# Layered idle builder (overlapping action). Each part = mask over frame 0; frames = per-part y offsets.
# Parts move WITH their outline; gaps are filled only when sandwiched between opaque pixels.
import sys, numpy as np
from PIL import Image
S='/home/user/reindeer/public/assets/sprites/'
def masks(cls, base):
  ys,xs=np.mgrid[0:32,0:32]; op=base[...,3]>0
  if cls=='striker':
    head=op&(ys<=20); arms=op&(ys>=22)&(ys<=27)&((xs<=10)|(xs>=20))
    torso=op&(ys>=21)&(ys<=25)&~arms
    return dict(body=head|torso, lag=arms, fixed=op&~head&~arms&~torso)
  if cls=='cleric':
    staff=op&(xs>=20)&(ys>=5)               # planted staff stays put (map sheet: xs>=21)
    hair=op&(xs<=8)&(ys>=8)&(ys<=26)        # long hair = follow-through
    body=op&(ys<=26)&~staff&~hair
    return dict(body=body, lag=hair, fixed=op&~body&~hair)
  if cls=='vanguard':
    shield=op&(xs>=20)&(ys>=19)             # planted shield stays put (PixelLab v2 art)
    cape=op&(xs<=7)&(ys>=19)&(ys<=27)       # cape = follow-through
    body=op&(ys<=26)&~shield&~cape
    return dict(body=body, lag=cape, fixed=op&~body&~cape)
  if cls=='frost':
    staff=op&(xs>=24)                       # planted staff stays put
    hair=op&(xs<=7)&(ys>=7)&(ys<=20)        # long side hair = follow-through
    body=op&(ys<=27)&~staff&~hair
    return dict(body=body, lag=hair, fixed=op&~body&~hair)
def frame(base,m,db,dl):
  out=np.zeros_like(base)
  for k,d in (('fixed',0),('body',db),('lag',dl)):
    yy,xx=np.where(m[k]); ok=yy+d<32; out[yy[ok]+d,xx[ok]]=base[yy[ok],xx[ok]]
  for _ in range(2):
    a=out[...,3]>0; fill=[]
    for y in range(1,31):
      for x in range(1,31):
        if a[y,x]: continue
        if a[y-1,x] and a[y+1,x]: fill.append((y,x,out[y+1,x]))
        elif a[y,x-1] and a[y,x+1] and (a[y-1,x] or a[y+1,x]): fill.append((y,x,out[y,x-1]))
    for y,x,c in fill: out[y,x]=c
  return out
def build(cls):
  base=np.array(Image.open(S+f'{cls}_chibi.png'))[:,:32]
  m=masks(cls,base)
  return base,[frame(base,m,1,0),frame(base,m,1,1),frame(base,m,0,1)]
if __name__=='__main__':
  for cls,chibiKeep,mapKeep in (('frost',10,6),('striker',5,6)):
    base,F=build(cls)
    ch=np.array(Image.open(S+f'{cls}_chibi.png'))[:,:chibiKeep*32]
    Image.fromarray(np.concatenate([ch]+F,1)).save(S+f'{cls}_chibi.png')
    mp=np.array(Image.open(S+f'{cls}_map.png'))[:,:mapKeep*32]
    Image.fromarray(np.concatenate([mp]+F,1)).save(S+f'{cls}_map.png')
    seq=[base,base,F[0],F[1],F[1],F[2]]; fr=[]
    for f in seq:
      im=Image.new('RGBA',(32,32),(40,44,70,255)); im.alpha_composite(Image.fromarray(f)); fr.append(im.resize((256,256),Image.NEAREST))
    fr[0].save(f'/tmp/claude-0/s/661465489856/scratchpad/idle/{cls}.gif',save_all=True,append_images=fr[1:],duration=220,loop=0)
    st=Image.new('RGBA',(128,32),(40,44,70,255)); st.alpha_composite(Image.fromarray(np.concatenate([base]+F,1))); st.resize((1024,256),Image.NEAREST).save(f'/tmp/claude-0/s/661465489856/scratchpad/idle/{cls}.png')
    print(cls, Image.open(S+f'{cls}_chibi.png').size, Image.open(S+f'{cls}_map.png').size)
