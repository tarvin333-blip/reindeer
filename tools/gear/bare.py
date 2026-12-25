# Run after mask.py. The heroes WITHOUT their painted weapon in every frame -> bare.png (same places as gear_mask.png),
# and where the hand is in each frame -> src/graphics/holdAtlas.ts. A frame is
#   (grip x, y, direction the weapon points [0 = right, 90 = up], [boxes to clear], options)
# options: back = weapon behind the body, aim = where a bow aims, paint = [(box, colour)], shield = middle of a shield.
# 'idle' frames share the entry of frame 0 and follow the painted weapon as it bobs.
from PIL import Image
import numpy as np, os, json
from mask import R, ROOT
INK=(36,28,48); SK=(240,180,132); TR=(66,58,66)
CLS=['striker','frost','vanguard','cleric','archer','scythe']
KIND={'chibi':(32,0,0),'map':(32,416,0),'act':(64,0,32)}
b='back'
H={
 'striker':{'idle':(22,25,62,[(23,20,27,27)],{}),'chibi':{2:(23,21,40,[],{}),3:(22,23,35,[(23,20,26,24)],{}),4:(22,23,35,[(23,20,26,24)],{})},
  'act':[(26,52,165,[(4,43,24,54)],{b:1}),(25,56,186,[(3,49,23,61),(24,54,25,58)],{b:1}),(36,29,118,[(29,8,36,26),(22,8,30,23),(34,26,36,30)],{}),
   (45,43,-14,[(45,39,47,47),(48,43,63,52)],{}),(44,54,-16,[(44,51,46,57),(47,54,63,62)],{}),(44,54,-14,[(44,51,46,57),(47,54,63,62)],{}),(41,52,-8,[(41,48,62,60)],{}),
   (36,53,45,[],{}),(36,51,50,[],{}),(36,51,50,[],{}),(36,51,50,[],{})]},
 'frost':{'idle':(25,24,78,[(25,11,31,19),(24,19,31,31),(23,27,31,31)],{}),'chibi':{2:(23,22,38,[(24,16,31,23)],{}),3:(24,20,76,[(25,8,31,16),(24,14,31,22)],{}),4:(24,21,30,[(24,9,31,22)],{})},
  'act':[(23,45,158,[(14,39,21,46)],{b:1}),(23,48,180,[(14,45,21,52)],{b:1}),(23,48,180,[(14,45,21,52)],{b:1}),(38,53,-8,[(38,51,48,58)],{}),(39,52,0,[(39,49,51,59)],{}),(40,51,-4,[(40,49,50,56)],{}),(39,52,-6,[(39,50,48,57)],{})]},
 'vanguard':{'idle':(23,25,66,[(20,19,31,31),(22,16,31,31)],{'arm':(19,23)}),
  'chibi':{3:(22,23,-10,[(14,18,25,28)],{'paint':[((14,19,18,20),TR),((14,21,18,24),SK),((14,25,18,28),TR)]}),6:(25,17,82,[(21,8,28,17)],{})},
  'act':[(38,51,84,[(37,46,48,58)],{'arm':(35,51),b:1}),(37,50,104,[(27,47,41,57)],{b:1,'paint':[((27,47,35,48),TR),((27,49,35,52),SK),((27,53,35,57),TR)]}),
   (41,49,85,[(39,43,48,55)],{'arm':(37,49)}),(42,49,-8,[(39,43,49,55)],{'arm':(37,49)}),(43,49,-22,[(40,42,50,55)],{'arm':(39,49)}),(43,49,-22,[(40,42,50,55)],{'arm':(38,49)}),(42,51,35,[(40,44,48,57)],{'arm':(37,50)}),
   (38,51,48,[(36,43,46,55)],{'arm':(35,51)}),(38,48,68,[(32,36,41,48)],{}),(38,49,60,[(33,39,43,49)],{}),(38,51,55,[(36,43,46,56)],{'arm':(35,51)})]},
 'cleric':{'idle':(22,22,76,[(20,5,31,19),(22,0,31,5),(21,19,31,31),(20,24,31,31)],{}),
  'chibi':{2:(9,19,132,[(0,5,9,17)],{b:1}),3:(21,23,-4,[(22,16,31,28)],{}),4:(24,22,58,[(24,6,27,10)],{}),5:(24,22,58,[(24,6,27,10)],{}),6:(22,19,88,[(20,0,31,10),(22,8,29,25),(16,0,31,4)],{})},
  'act':[(20,45,125,[(10,31,18,42),(19,33,19,42)],{b:1}),(20,46,132,[(9,33,19,44)],{b:1}),(20,46,132,[(9,33,19,44)],{b:1}),(38,52,-5,[(38,46,54,60)],{}),(39,52,-8,[(39,48,55,59)],{}),(39,51,-8,[(39,48,55,60)],{}),(39,52,-6,[(39,48,55,59)],{}),
   (35,51,74,[(33,31,43,45),(35,45,41,50),(34,50,40,58)],{}),(36,50,82,[(32,33,42,45),(31,31,42,33),(35,44,40,55)],{}),(37,50,70,[(34,33,43,45),(36,44,42,57)],{}),(37,51,72,[(35,32,44,45),(37,44,42,50),(36,50,41,58)],{})]},
 'archer':{'idle':(25,22,66,'near',{}),'chibi':{2:(27,19,20,'near',{}),3:(27,19,10,'near',{}),4:(24,21,50,'near',{}),5:(27,18,80,'near',{'aim':50})},
  'act':[(41,46,80,'near',{b:1}),(42,47,100,'near',{b:1}),(42,47,60,'near',{}),(43,47,-5,'near',{}),(43,47,-20,'near',{}),(42,47,-10,'near',{}),(41,47,30,'near',{})]},
 'scythe':{'idle':(22,24,82,[(23,9,31,31),(25,4,31,9),(21,27,24,30)],{}),
  'chibi':{2:(8,19,142,[(0,8,5,17),(21,19,25,25)],{b:1}),3:(21,22,8,[(20,15,31,25),(0,21,7,25)],{}),4:(22,23,75,[(22,9,31,31),(24,4,31,9)],{}),5:(22,18,86,[(22,0,31,20)],{})},
  'act':[(22,42,150,[(10,26,18,46),(18,34,20,39),(39,45,46,54)],{b:1}),(22,42,150,[(10,26,18,46),(18,34,20,39),(39,45,46,54)],{b:1}),(36,33,92,[(35,12,37,29)],{b:1}),
   (39,50,14,[(39,46,43,52)],{}),(39,51,10,[(39,46,52,57),(43,26,53,47)],{}),(39,51,8,[(39,40,54,57)],{}),(39,50,42,[(40,38,52,52)],{}),(37,53,38,[(37,45,48,59)],{}),(36,53,12,[(36,48,46,57)],{}),(37,49,20,[(37,40,49,56),(20,50,23,53)],{}),(37,51,78,[(38,34,51,59)],{})]}}
SKIN={'striker':((250,196,146),(214,140,100)),'frost':((255,232,214),(236,190,170)),'vanguard':((240,180,132),(200,132,92)),'cleric':((255,228,206),(240,180,156)),'archer':((196,160,132),(140,104,80)),'scythe':((236,214,200),(190,160,150))}
SLEEVE={'vanguard':((240,180,132),(200,132,92))}
M=Image.open(R+'gear_mask.png').convert('RGBA')
out=Image.new('RGBA',M.size); hold={}
lum=lambda p:(p[0]*.3+p[1]*.59+p[2]*.11)
for r,c in enumerate(CLS):
  hold[c]={'skin':['#%02x%02x%02x'%t for t in SKIN[c]]}
  for k,(B,mx,my) in KIND.items():
    im=Image.open(f'{R}{c}_{k}.png').convert('RGBA'); hold[c][k]=[]
    base=None
    for f in range(im.width//B):
      a=np.array(im.crop((f*B,0,f*B+B,B))); m=np.array(M.crop((mx+f*B,r*96+my,mx+f*B+B,r*96+my+B)))
      w=(m[...,3]>0)&(m[...,0]>0); horn=(m[...,3]>0)&(m[...,0]==0)&(m[...,1]>0)
      wx=np.nonzero(w); pos=(int(round((wx[1].min()+wx[1].max())/2)),int(round((wx[0].min()+wx[0].max())/2))) if len(wx[0]) else None
      if k=='act': e=H[c]['act'][f]; d=(0,0)
      elif k=='chibi' and f in H[c]['chibi']: e=H[c]['chibi'][f]; d=(0,0)
      else:
        e=H[c]['idle']
        if k=='chibi' and f==0: base0=pos
        d=(pos[0]-base0[0],pos[1]-base0[1]) if pos else (0,0)
        if max(map(abs,d))>4: d=(0,0)
      x,y,deg,cut,o=e; x+=d[0]; y+=d[1]; E=np.zeros((B,B),bool)
      if cut=='near':
        for yy,xx in zip(*wx):
          for j in range(-2,3):
            for i in range(-2,3):
              X,Y=xx+i,yy+j
              if not(0<=X<B and 0<=Y<B) or not a[Y,X,3]: continue
              p=a[Y,X]; far=max(abs(i),abs(j))>1
              if w[Y,X] or lum(p)<34 and (not far or i>0) or i>=0 and xx>=np.percentile(wx[1],60) and p[0]>p[1]*1.5: E[Y,X]=1
        if k=='act':
          if f in(1,2): E[43:50,44:50]=1
          if f in(0,1,2,5,6): E[34:40,39:48]=1
          if f in(5,6): E[50:59,39:48]=1
        elif f not in(2,3,5) or k=='map': E[9+d[1]:,24+d[0]:]=1
      else:
        for x0,y0,x1,y1 in cut: E[max(0,y0+d[1]):y1+d[1]+1,max(0,x0+d[0]):x1+d[0]+1]=1
        E|=w
      if c=='striker' and k=='act' and f in(3,4,5): # the arc of light stays
        arc=(a[...,0]>200)&(a[...,2]<200)&(a[...,1]>25)|(a[...,0]>130)&(a[...,2]<60); g=np.zeros_like(E); X0=48 if f==3 else 47; g[:,X0:]=1; E&=~(arc&g)
      if c=='scythe' and k=='act' and f in(2,3,4): # so does the frost crescent
        g=np.zeros_like(E); g[:,:] = 1
        if f==4: g[38:,:]=0
        E&=~(w&g)
      E&=~horn
      if c=='vanguard': # white sparks round the shield belong to it
        white=(a[...,:3].min(-1)>225); 
        for yy,xx in zip(*np.nonzero(white)):
          if pos and abs(xx-pos[0])<9 and abs(yy-pos[1])<9 and yy>=(46 if B==64 else 18): E[yy,xx]=1
      E&=a[...,3]>0; a[E]=0; q=a.copy()
      for (x0,y0,x1,y1),col in o.get('paint',[]):
        for Y in range(y0,y1+1):
          for X in range(x0,x1+1):
            if not a[Y,X,3]: a[Y,X]=(*col,255)
      if 'arm' in o: # upper arm: two pixels of sleeve with a dark rim
        sx,sy=o['arm']; sx+=d[0]; sy+=d[1]; n=max(abs(x-sx),abs(y-sy),1); lit,dark=SLEEVE[c]; pts=set()
        for i in range(n+1):
          X=round(sx+(x-sx)*i/n);Y=round(sy+(y-sy)*i/n); pts|={(X,Y,0),(X,Y+1,1)}
        for X,Y,s in pts:
          if s==0 or (X,Y,0) not in pts: a[Y,X]=(*(dark if s else lit),255)
        for X,Y,s in pts:
          for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if not a[Y+j,X+i,3]: a[Y+j,X+i]=(*INK,255)
      solid=(a[...,3]>0); s2=a.copy() # close the outline where something was cut away
      for Y,X in zip(*np.nonzero(E&~solid)):
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
          if 0<=X+i<B and 0<=Y+j<B and solid[Y+j,X+i] and lum(a[Y+j,X+i])>62 and not(c=='striker' and k=='act' and X>46) and not(c=='scythe' and k=='act' and w[Y+j,X+i]): s2[Y,X]=(*INK,255)
      # crumbs
      sol=s2[...,3]>0; seen=np.zeros_like(sol)
      for Y,X in zip(*np.nonzero(sol)):
        if seen[Y,X]: continue
        st=[(Y,X)];comp=[];seen[Y,X]=1
        while st:
          v,u=st.pop();comp.append((v,u))
          for j in(-1,0,1):
            for i in(-1,0,1):
              if 0<=v+j<B and 0<=u+i<B and sol[v+j,u+i] and not seen[v+j,u+i]: seen[v+j,u+i]=1;st.append((v+j,u+i))
        if len(comp)<=5 and E.any() and not(k=='act' and c in('striker','scythe')):
          for v,u in comp: s2[v,u]=0
      out.paste(Image.fromarray(s2),(mx+f*B,r*96+my))
      if c=='vanguard' and k=='act' and f==1: # the shield hides his whole front here: with other weapons he keeps the pose before
        out.paste(out.crop((mx,r*96+my,mx+B,r*96+my+B)),(mx+f*B,r*96+my)); x,y=hold[c][k][0][:2]
      h=[x,y,deg,1 if b in o else 0,o.get('aim',0)]
      if c=='vanguard': h+=list(pos)
      hold[c][k].append(h)
out.save(R+'bare.png')
s='/** Made by tools/gear/bare.py. Per frame: the hand x, y; where the weapon points (0 right, 90 up); 1 = behind the body; where a bow aims; Vanguard: middle of the shield. */\nexport const HOLD: Record<string, { skin: string[]; chibi: number[][]; map: number[][]; act: number[][] }> = {\n'
s+=',\n'.join(f"  {c}: {{ skin: {json.dumps(v['skin'])}, chibi: {json.dumps(v['chibi'],separators=(',',':'))}, map: {json.dumps(v['map'],separators=(',',':'))}, act: {json.dumps(v['act'],separators=(',',':'))} }}" for c,v in hold.items())+'\n};\n'
open(ROOT+'src/graphics/holdAtlas.ts','w').write(s)
