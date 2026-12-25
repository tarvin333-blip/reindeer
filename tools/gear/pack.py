# hats.png from the chosen PixelLab tiles in hats/: every hat is TAILORED to each hero's head (one row per class,
# order of headAtlas.ts), never one size for all. Run: python3 tools/gear/pack.py
from PIL import Image
import os,re
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
ROOT=HERE+'../../'
TW,TH=32,28
REF=16          # this row of a tile lies on the brow
OPEN=(255,0,255,255)   # the opening of a hood: the hero shows, and where nothing is drawn, its dark lining
# head of map frame 0, outline included, ears and ponytail left out: left, right, top, brow, chin
HEAD={'striker':(8,23,7,12,20),'frost':(8,24,5,10,20),'vanguard':(8,22,6,11,19),'cleric':(3,19,4,10,18),'archer':(7,23,6,12,19),'scythe':(6,22,5,11,19)}
NAMES=['beanie','helm','wizard','hood','crown','elfcap','summit','wolfhood','toycrown','hellcrown','elderwreath','ginger','holly','snowking','nutcracker','star','queen','krampus','caldera','sugar','astral','clockwork','aurora']
# hoods and helmets: last row above the opening, rows the dome needs at least
HOOD={'helm':(11,6),'hood':(9,6),'summit':(9,6),'wolfhood':(13,10),'ginger':(12,7),'holly':(10,6),'krampus':(9,6),'caldera':(12,9),'astral':(8,6)}
# hats: columns wider than the head, rows the lowest row hangs below the brow
HAT={'beanie':(3,1),'wizard':(5,0),'crown':(2,0),'elfcap':(2,0),'toycrown':(2,0),'hellcrown':(2,0),'elderwreath':(2,0),'snowking':(2,0),'nutcracker':(2,0),'star':(2,0),'queen':(2,2),'sugar':(3,0),'clockwork':(4,0),'aurora':(2,2)}
TALL={'toycrown':15,'snowking':14,'nutcracker':14,'hellcrown':13}
atlas=open(ROOT+'src/graphics/headAtlas.ts').read()
MID={c:int(m)>>1 for c,m in re.findall(r'(\w+): \{ cx2: (\d+)',atlas)}

def load(n):
  a=Image.open(HERE+'hats/'+n+'.png').convert('RGBA')
  return [[(p[:3]+(255,)) if (p:=a.getpixel((x,y)))[3]>=128 else None for x in range(a.width)] for y in range(a.height)]
def box(g):
  ys=[y for y,r in enumerate(g) if any(r)];xs=[x for r in g for x,p in enumerate(r) if p]
  return min(xs),min(ys),max(xs),max(ys)
def crop(g,l,t,r,b): return [row[l:r+1] for row in g[t:b+1]]
def diff(a,b): return sum(0 if p==q else 400 if (p is None)!=(q is None) else sum(abs(i-j) for i,j in zip(p,q)) for p,q in zip(a,b))
def fit(rows,n,lo,hi):
  """rows of a list -> n of them: the ones most like their neighbour are doubled or dropped, never the edges"""
  rows=[list(r) for r in rows];last=[]
  while len(rows)!=n:
    hi2=len(rows)-hi
    cand=[i for i in range(lo,hi2-1)] or list(range(1,len(rows)-2))
    i=min(cand,key=lambda i:diff(rows[i],rows[i+1])+300*sum(abs(i-k)<2 for k in last)+abs(i-len(rows)/2))
    if len(rows)<n: rows.insert(i,list(rows[i]));last=[k+(k>=i) for k in last]+[i]
    else: del rows[i];last=[k-(k>i) for k in last]+[i]
  return rows
T=lambda g:[list(c) for c in zip(*g)]
def widen(g,w,lo=3,hi=3): return T(fit(T(g),w,lo,hi))

def beanie(g,w):
  # the source leans: keep the red cap and its bobble, lay a straight fur band round the head
  l,t,r,b=box(g);cap=widen(crop(g,l,t,r,12),w,7,5)
  ink,fur,sh=(20,24,44,255),(244,252,255,255),(196,216,230,255)
  for y in range(len(cap)):
    for x in range(w):
      p=cap[y][x]
      if p and min(p[:3])>150 and x>6: cap[y][x]=(168,32,44,255)
  band=[[ink]+[fur]*(w-2)+[ink] for _ in range(3)]
  band[0]=[None,ink]+[fur]*(w-4)+[ink,None]
  for x in range(2,w-2):
    if x%4==1: band[1][x]=sh
    if x%4!=3: band[2][x]=sh
  out=cap[:-1]+band+[[None]+[ink]*(w-2)+[None]]
  # the bobble hangs over the band on the left
  for y,s in enumerate(['.oo.','oWWo','oWwo','.oo.']):
    for x,c in enumerate(s):
      if c!='.': out[len(cap)-3+y][x]={'o':ink,'W':(255,255,255,255),'w':sh}[c]
  return out
def wreath(g):
  l,t,r,b=box(g)
  for y in range(t+3,b-1):
    c=[x for x,p in enumerate(g[y]) if p]
    for x in range(min(c),max(c)): g[y][x]=g[y][x] or (28,84,50,255)
  for x,y in((l+3,b-3),(l+8,b-4),(l+12,b-3)):
    for i,j in((x,y),(x+1,y),(x,y+1),(x+1,y+1)): g[j][i]=(224,48,64,255)
    g[y][x]=(255,170,170,255)
  return g

def hat(n,c):
  L,R,top,brow,chin=HEAD[c];extra,low=HAT[n];g=load(n);w=R-L+1+extra
  if n=='elderwreath': g=wreath(g)
  if n=='beanie': a=beanie(g,w)
  else:
    a=crop(g,*box(g))
    if n=='elfcap':      # the feather may stick out; the cap itself fits the head
      a=widen(a,w+2,4,8)
    else: a=widen(a,w)
  tall=TALL.get(n,12)+low
  if len(a)>tall: a=fit(a,tall,3,4)
  x0=L-extra//2
  if n=='beanie': x0=L-2
  return a,x0,brow+low-len(a)+1
def hood(n,c):
  L,R,top,brow,chin=HEAD[c];ref,need=HOOD[n];g=load(n);l,t,r,b=box(g)
  dark=lambda p:p and sum(p[:3])<(175 if n=='astral' else 120)
  seen=set();st=[((l+r)//2,y) for y in range(ref+1,b)]
  while st:
    x,y=st.pop()
    if (x,y) in seen or not(l<x<r and ref<y<b): continue
    if not(dark(g[y][x]) or n=='caldera' and abs(x-(l+r)/2)<2): continue
    seen.add((x,y));st+=[(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
  body=[x for x,p in enumerate(g[b-4]) if p];bl,br=min(body),max(body)      # without horns, wings, leaves
  w=R-L+3;grow=w-(br-bl+1)
  dome=widen(crop(g,l,t,r,ref),r-l+1+grow,bl-l+3,r-br+3)
  rows=max(need,brow-top+2);dome=fit(dome,rows,3 if n in('wolfhood','caldera') else 2,2) if len(dome)!=rows else dome
  o=bl-l;ink=(20,20,38,255)
  N=len(dome);inset=[4,2,1,1]+[0]*N if N>7 else [3,1,1]+[0]*N
  if n in('hood','astral','holly'):        # the dome is as wide as the sides under it
    for y,row in enumerate(dome):
      xs=[x for x in range(o,o+w) if row[x]]
      if not xs: continue
      span=row[min(xs):max(xs)+1];want=w-2*inset[y]
      while len(span)<want: span.insert(len(span)//2,span[len(span)//2])
      while len(span)>want: del span[len(span)//2]
      for x in range(o,o+w): row[x]=None if n!='holly' or x>o+3 else row[x]
      for i,p in enumerate(span):
        if n!='holly' or x>o+3 or p: row[o+inset[y]+i]=p
      if n!='holly' or y>1: row[o+inset[y]]=row[o+inset[y]] if n=='holly' else ink
      row[o+w-1-inset[y]]=ink
    if n!='holly': dome[0]=[None]*(o+inset[0])+[ink]*(w-2*inset[0])+[None]*(len(dome[0])-o-w+inset[0])
  if n in('summit','krampus'):             # wings and horns stay, the cap between them is drawn to fit
    hi,mid,lo=((122,180,72,255),(82,142,52,255),(46,92,44,255)) if n=='summit' else ((74,72,80,255),(50,49,56,255),(30,29,40,255))
    for y in range(N):
      a,z=o+inset[y],o+w-1-inset[y]
      for x in range(a,z+1):
        dome[y][x]=ink if y==0 or x in(a,z) or x<o+inset[y-1] or x>o+w-1-inset[y-1] else hi if y<3 and x<(a+z)//2+3 else lo if x>z-3 or y==N-1 else mid
  side=[]
  for y in range(ref+1,b+1):
    xs=[x for x in range(l,r+1) if (x,y) in seen]
    if not xs: continue
    row=g[y];a=[(x,row[x]) for x in range(l,min(xs)) if row[x]];z=[(x,row[x]) for x in range(max(xs)+1,r+1) if row[x]]
    a=[p for p in a if p[0]>=bl] or a;z=[p for p in z if p[0]<=br] or z
    pick=lambda q:[q[0][1],q[1][1] if len(q)>1 else q[0][1],q[-1][1]]
    if len(a)<2 or len(z)<2: continue
    out=[None]*(r-l+1+grow);A=pick(a);Z=pick(z[::-1])[::-1];o=bl-l
    for i in range(3): out[o+i]=A[i];out[o+w-3+i]=Z[i]
    for i in range(o+3,o+w-3): out[i]=OPEN
    # horns and wings beside the opening stay
    for x in range(l,bl): out[x-l]=row[x]
    for x in range(br+1,r+1): out[x-l+grow]=row[x]
    side.append(out)
  side=fit(side,chin-brow,1,1)
  foot=[None]*len(side[0])
  for i in(1,2): foot[o+i]=foot[o+w-1-i]=ink
  a=dome+side+[foot]
  if n=='krampus':                         # the curled horns, whole, in front of the cap's corners
    for y in range(9):
      for x in range(7):
        for sx,dx in((l+x,o-5+x),(r-x,o+w+4-x)):
          p=g[t+y][sx]
          if p and 0<=dx<len(a[0]): a[y][dx]=p
  return a,L-1-o,brow-len(dome)+1

sh=Image.new('RGBA',(TW*len(NAMES),TH*len(HEAD)))
for r,c in enumerate(HEAD):
  brow=HEAD[c][3]
  for i,n in enumerate(NAMES):
    a,x0,y0=(hood if n in HOOD else hat)(n,c)
    for y,row in enumerate(a):
      for x,p in enumerate(row):
        X,Y=x+x0-MID[c]+16,y+y0-brow+REF
        if p:
          assert 0<=X<TW and 0<=Y<TH,(n,c,X,Y)
          sh.putpixel((i*TW+X,r*TH+Y),p)
sh.save(ROOT+'public/assets/sprites/hats.png')
