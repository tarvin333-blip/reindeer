# Run after heads.py. gear_mask.png: one row per class (chibi | map in the first 32 px rows, act below). red = weapon, green = antler, blue = the Archer's own cap
from PIL import Image
import json,colorsys
import os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
ROOT=HERE+'../../'
R=ROOT+'public/assets/sprites/'
J=json.load(open(HERE+'heads.json'))
A={'striker':[(7,4,13,8),(19,4,25,8)],'frost':[(6,1,13,8),(19,1,26,7)],'vanguard':[(6,1,13,8),(19,1,26,8)],'cleric':[(4,0,10,6),(16,0,22,6)],'archer':[(5,0,12,8),(19,0,25,8)],'scythe':[(5,0,12,9),(19,0,25,8)]}
def hsv(p): h,s,v=colorsys.rgb_to_hsv(*[c/255 for c in p[:3]]);return h*360,s,v
def wpn(c,p):
  h,s,v=hsv(p)
  if c=='frost': return 185<h<230 and s>.45 and v>.5
  if c=='cleric': return 25<h<55 and s>.5 and v>.55
  if c=='vanguard': return 245<h<300 and s>.15 and v>.45 or 25<h<50 and s>.35 and v>.75 or v>.85 and s<.2
  if c=='archer': return (h<14 or h>340) and s>.5 and v>.25
  if c=='scythe': return 180<h<225 and s>.18 and v>.6 or s<.18 and v>.93
  if c=='striker': return s<.35 and v>.55 and (h>150 or s<.06)
MINX={'frost':0,'cleric':0,'vanguard':20,'archer':21,'scythe':0,'striker':0}
def frame(c,sh,f,a):
  B=a.height;ox,oy=(16,28)if B==64 else(0,0);dx,dy=J['res'][c][sh][f];ox+=dx;oy+=dy;q=a.load();m=Image.new('RGBA',(B,B));w=m.load()
  x0,x1,y0,y1,cx,br=J['C'][c]
  inb=lambda x,y,b:b[0]+ox<=x<b[2]+ox and b[1]+oy<=y<b[3]+oy
  for y in range(B):
    for x in range(B):
      if not q[x,y][3]: continue
      h,s,v=hsv(q[x,y])
      if any(inb(x,y,b) for b in A[c]):
        X=x-ox;Y=y-oy
        if c=='striker' or c=='archer' and not(80<h<170 and s>.3) or c in('frost','cleric','scythe') and (v<.45 or 5<h<40 and s>.35 and v<.8) or c=='vanguard':
          top={'striker':9,'frost':5,'vanguard':6,'cleric':5,'archer':5,'scythe':6}[c]
          if Y<top or (5<h<40 and s>.35 and .25<v<.8 and c!='striker'): w[x,y]=(0,255,0,255)
      if c=='archer' and 80<h<170 and s>.3 and y<oy+br+2: w[x,y]=(0,0,255,255)
  body=(x0,y0-2,x1,y1+1)
  front=c=='vanguard' and sh=='act' and f==1
  seen=set()
  for y in range(B):
    for x in range(B):
      if (x,y) in seen or not q[x,y][3] or not wpn(c,q[x,y]) or inb(x,y,body): continue
      st=[(x,y)];comp=[]
      while st:
        X,Y=st.pop()
        if (X,Y) in seen or not(0<=X<B and 0<=Y<B) or not q[X,Y][3] or not wpn(c,q[X,Y]) or (inb(X,Y,body)): continue
        seen.add((X,Y));comp.append((X,Y));st+=[(X+i,Y+j)for i in(-1,0,1)for j in(-1,0,1)]
      xs=[p[0]-ox for p in comp];ys=[p[1]-oy for p in comp]
      ok=len(comp)>=3
      if c=='vanguard': ok=len(comp)>=12 and (max(xs)>=23 or front and max(xs)>=18)
      if c=='archer': ok=ok and max(xs)>=23
      if c=='cleric': ok=ok and (max(xs)>=22 or min(xs)<=5) and not (min(ys)<4 and max(xs)<22)
      if c=='frost': ok=max(xs)>=24 or min(xs)<=5
      if c=='scythe': ok=ok and (max(xs)>=23 or min(xs)<=5 or min(ys)<0)
      if c=='striker': ok=sh=='act' and f<7 and len(comp)>=5 and (max(xs)>=25 or min(xs)<=5 or min(ys)<2)
      if ok:
        for p in comp: w[p]=(255,0,0,255)
  if c=='striker' and (sh=='map' or sh=='chibi' and f!=2 or sh=='act' and f>6): # the sheathed blade behind the hip
    sx=ox-dx+(dx if sh!='act' else round(dx*.4));sy=oy if sh!='act' else oy-dy
    for X,Y in((9,21),(8,22),(7,22),(6,23),(5,24),(4,24),(3,25),(2,26)):
      if 0<=X+sx<B and not q[X+sx,Y+sy][3]: w[X+sx,Y+sy]=(255,255,0,255)
  return m
if __name__=='__main__':
  W=Image.new('RGBA',(704,96*6))
  for r,c in enumerate(J['C']):
    for sh,X,Y in(('chibi',0,0),('map',416,0),('act',0,32)):
      im=Image.open(f'{R}{c}_{sh}.png').convert('RGBA');B=im.height
      for f in range(im.width//B): W.paste(frame(c,sh,f,im.crop((f*B,0,f*B+B,B))),(X+f*B,r*96+Y))
  W.save(R+'gear_mask.png')
