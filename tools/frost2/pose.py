# Frost Witch / Aurora Sage: every pose is put together from the owner's approved layers (src/*_layers.png, commit bc46142).
# Nothing is redrawn and nothing stretches: parts only move by whole pixels and the arm is never longer than ARM.
# usage: python3 -I pose.py <outdir>
import sys, os, math
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); PUB=HERE+'/../../public/assets/'
ARM=4; INK=(36,28,48,255); SKIN=[(255,232,214,255),(236,190,170,255)]
N='cape hairBack footL footR dress face fringe eyes sleeveL sleeveR hat antlers staff hand otherStaff beanie'.split()
SHOULDER=(21,23)
SLEEVE={'witch':[(255,255,255,255),(150,140,190,255)],'sage':[(255,255,255,255),(150,190,200,255)]}
def P(h=(0,0),t=(0,0),hair=None,cape=None,l=(0,0),r=(0,0),hand=(23,24,62),back=0,shut=0):
    return dict(h=h,t=t,hair=hair or h,cape=cape or t,l=l,r=r,hand=hand,back=back,shut=shut)
rest=P(); low=P((0,1),(0,1),hair=(0,0),hand=(23,25,62)); sink=P((0,1),(0,0),hair=(0,1))
CHIBI=[rest,low,
 P((-2,0),(-1,0),hair=(-1,0),l=(-1,0),hand=(6,18,132),back=1),
 P((2,0),(1,0),hair=(1,0),cape=(-1,0),l=(-1,0),r=(2,0),hand=(27,21,34)),
 P((3,1),(2,0),hair=(2,1),cape=(0,0),l=(-1,0),r=(3,0),hand=(28,24,8)),
 P((0,-1),(0,0),hair=(0,0),hand=(25,18,64)),
 P((-1,0),(0,0),hair=(0,0),hand=(22,24,62),shut=1),
 P((-3,1),(-2,0),hair=(-1,1),cape=(0,0),l=(-1,0),hand=(21,25,62),shut=1),
 P((-2,1),(-1,0),hair=(-2,1),cape=(-1,0),l=(-1,0),hand=(22,25,62),shut=1),
 P((-1,0),(0,0),hair=(-1,0)),
 sink,P((0,1),(0,1),hand=(23,25,62),shut=1),P((0,0),(0,1),hair=(0,1),hand=(23,25,62))]
MAP=[rest,low,
 P((0,0),(0,0),hair=(-1,0),cape=(-1,0),l=(-1,0),r=(1,-1)),P((0,-1),(0,-1),hair=(-1,0),cape=(-1,0),l=(1,-1),r=(0,0),hand=(23,23,62)),
 P((0,0),(0,0),hair=(-1,0),cape=(-1,0),l=(1,-1),r=(-1,0)),P((0,-1),(0,-1),hair=(-1,0),cape=(-1,0),l=(0,0),r=(1,-1),hand=(23,23,62)),
 sink,P((0,1),(0,1),hand=(23,25,62),shut=1),P((0,0),(0,1),hair=(0,1),hand=(23,25,62))]
ACT=[P((-2,0),(-1,0),hair=(-1,0),l=(-1,0),hand=(23,23,60)),
 P((-4,1),(-2,0),hair=(-2,1),cape=(-1,0),l=(-2,0),hand=(8,18,150),back=1),
 P((0,-1),(0,-1),hair=(-2,0),cape=(-2,0),l=(-1,0),r=(1,-1),hand=(21,8,98),back=1),
 P((5,0),(4,0),hair=(3,0),cape=(1,0),l=(0,0),r=(6,0),hand=(30,20,32)),
 P((7,1),(6,0),hair=(5,1),cape=(3,0),l=(1,0),r=(8,0),hand=(31,24,2)),
 P((7,1),(6,0),hair=(6,1),cape=(5,0),l=(2,0),r=(8,0),hand=(31,25,-6)),
 P((4,0),(3,0),hair=(5,0),cape=(4,0),l=(1,0),r=(4,0),hand=(27,24,30))]
SHEETS={'chibi':CHIBI,'map':MAP,'act':ACT}
def load(w):
    im=Image.open(f'{HERE}/src/{w}_layers.png').convert('RGBA'); L={n:im.crop((0,i*64,64,i*64+64)) for i,n in enumerate(N)}
    shut=im.crop((11*64,7*64,12*64,8*64)); L['shut']=Image.new('RGBA',(64,64)); L['shut'].paste(shut,(0,-1))
    b=Image.open(f'{HERE}/src/{w}_head.png').convert('RGBA').crop((0,0,32,22)); L['head']=Image.new('RGBA',(64,64)); L['head'].paste(b,(16,28))
    # no eyes on the head itself: skin under them, eyes come from their own layer
    for y in range(64):
        for x in range(64):
            if L['eyes'].getpixel((x,y))[3] or L['shut'].getpixel((x,y))[3]: 
                if L['face'].getpixel((x,y))[3]: L['head'].putpixel((x,y),L['face'].getpixel((x,y)))
    if w=='sage':
        L['tail']=L['hairBack'].copy(); L['tail'].paste((0,0,0,0),(25,0,64,64))
        for y in range(64):
            for x in range(25):
                if L['tail'].getpixel((x,y))[3]: L['head'].putpixel((x,y),(0,0,0,0))
    L['bald']=L['head'].copy()
    for y in range(64):
        for x in range(64):
            p=L['head'].getpixel((x,y))
            if y<28+10 and p[3] and p[0]>p[2]+25 and p[0]<190: L['bald'].putpixel((x,y),(0,0,0,0))
    for y in range(28,28+6):
        for x in range(1,63):
            if all(L['bald'].getpixel((x+i,y+j))[3]==0 or sum(L['bald'].getpixel((x+i,y+j))[:3])<220 for i in(-1,0,1) for j in(-1,0,1)): L['bald'].putpixel((x,y),(0,0,0,0))
    return L
def put(o,im,d): o.alpha_composite(im,(0,0)) if d==(0,0) else o.alpha_composite(shift(im,d))
def shift(im,d):
    n=Image.new('RGBA',im.size); n.paste(im,d); return n
def body(w,L,p,bare=False,arm=True):
    o=Image.new('RGBA',(64,64)); lag=[]
    a,b=p['hair'],p['h']; n=max(abs(a[0]-b[0]),abs(a[1]-b[1]),1)
    put(o,L['cape'],p['cape']); put(o,L['cape'],((p['cape'][0]+p['t'][0])//2,p['t'][1]))
    put(o,L['footL'],p['l']); put(o,L['footR'],p['r'])
    for k in('dress','sleeveL'): put(o,L[k],p['t'])
    head=L['bald' if bare else 'head']
    if w=='sage': # the ponytail follows a beat later: one tail, stretched between the two places, ink only on its rim
        for i in range(n+1): lag.append(shift(L['tail'],(round(a[0]+(b[0]-a[0])*i/n),round(a[1]+(b[1]-a[1])*i/n))).load())
        for y in range(64):
            for x in range(64):
                q=[g[x,y] for g in lag if g[x,y][3]]
                if q: o.putpixel((x,y),next((c for c in q if sum(c[:3])>150),q[0]) if n>2 else next((c for c in q if sum(c[:3])>150),q[0]) if n==2 and len(q)==len(lag) and lag[0][x,y][3] and sum(lag[0][x,y][:3])<150 and sum(lag[1][x,y][:3])>150 and x<16+16+a[0]-8 else q[0])
    put(o,head,p['h']); put(o,L['shut' if p['shut'] else 'eyes'],p['h'])
    return o
def sleeve(o,w,p):
    if p['back']: return
    sx,sy=SHOULDER[0]+16+p['t'][0],SHOULDER[1]+28+p['t'][1]; x,y=p['hand'][0]+16,p['hand'][1]+28
    n=max(abs(x-sx),abs(y-sy),1); assert n<=ARM+4,(p,n)
    pts=set()
    for i in range(n+1):
        X=round(sx+(x-sx)*i/n);Y=round(sy+(y-sy)*i/n); pts|={(X,Y),(X,Y+1)} if abs(x-sx)>=abs(y-sy) else {(X,Y),(X+1,Y)}
    for X,Y in pts:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (X+i,Y+j) not in pts: o.putpixel((X+i,Y+j),INK)
    for X,Y in pts: o.putpixel((X,Y),SLEEVE[w][0 if (X,Y+1) in pts or (X+1,Y) in pts else 1])
def fist(o,p):
    if p['back']: return
    x,y=p['hand'][0]+16,p['hand'][1]+28
    for a,b in((-1,0),(-1,1),(2,0),(2,1),(0,-1),(1,-1),(0,2),(1,2)): o.putpixel((x+a,y+b),INK)
    for a in(0,1):
        for b in(0,1): o.putpixel((x+a,y+b),SKIN[b])
ST=dict(grip=(14,27),axis=45,scale=.54,lean=0)
WPN={'icestaff':('starter',8,18,ST),'aurorastaff':('gear',5,4,dict(grip=(15,27),axis=50,scale=.6,lean=24)),'queen':('weapons',12,24+5,ST),'aurora':('weapons',12,24+11,ST),'hammer':('starter',8,17,dict(grip=(10,31),axis=45,scale=.56,lean=26))}
cache={}
def weapon(name,d):
    sh,c,n,a=WPN[name]; 
    if 45<d<100: d-=a['lean']
    t=round((a['axis']-d)/2)*2; key=(name,t)
    if key in cache: return cache[key]
    im=Image.open(f'{PUB}winter/{sh}.webp').convert('RGBA'); tx,ty=n%c*40,n//c*40; o=Image.new('RGBA',(48,48)); r=math.radians(t); K=5
    for y in range(48):
        for x in range(48):
            lit={};ink=[0,0,0,0];m=0
            for k in range(25):
                X=(x+(k%K+.5)/K-24.5)/a['scale'];Y=(y+(k//K+.5)/K-24.5)/a['scale']
                sx=math.floor(X*math.cos(r)+Y*math.sin(r)+a['grip'][0]+.5);sy=math.floor(-X*math.sin(r)+Y*math.cos(r)+a['grip'][1]+.5)
                if not(0<=sx<40 and 0<=sy<40): continue
                q=im.getpixel((tx+sx,ty+sy))
                if q[3]<129: continue
                if (q[0]*.3+q[1]*.59+q[2]*.11)/255>.225: e=lit.setdefault(tuple(v>>5 for v in q[:3]),[0,0,0,0]);m+=1
                else: e=ink
                for i in range(3): e[i]+=q[i]
                e[3]+=1
            if m+ink[3]<11: continue
            b=max(lit.values(),key=lambda e:e[3]) if m>=8 else ink
            o.putpixel((x,y),(b[0]//b[3],b[1]//b[3],b[2]//b[3],255))
    s=o.copy()
    for y in range(1,47):
        for x in range(1,47):
            if not o.getpixel((x,y))[3] and any(o.getpixel((x+i,y+j))[3] and sum(o.getpixel((x+i,y+j))[:3])>150 for i,j in((1,0),(-1,0),(0,1),(0,-1))): s.putpixel((x,y),INK)
    cache[key]=s; return s
HATS={'beanie':0,'crown':4,'holly':12,'queen':16,'aurora':22}
def frame(w,L,p,hat=None,wpn=None):
    o=body(w,L,p,bare=bool(hat))
    big=Image.new('RGBA',(96,96)); big.paste(o,(16,16))
    if hat=='own': 
        put2=shift(L['hat'],p['h']); big.alpha_composite(put2,(16,16)); big.alpha_composite(shift(L['antlers'],p['h']),(16,16))
    elif hat:
        H=Image.open(PUB+'sprites/hats.png').convert('RGBA'); t=H.crop((HATS[hat]*32,28,HATS[hat]*32+32,56)); q=t.load()
        for y in range(28):
            for x in range(32):
                if q[x,y][:3]==(255,0,255): q[x,y]=(0,0,0,0)
        big.alpha_composite(t,(16+16+16+p['h'][0]-16,16+28+10+p['h'][1]-16))
    a=big.crop((16,16,80,80)); sleeve(a,w,p); big.paste(a,(16,16))
    if wpn:
        W=weapon(wpn,p['hand'][2]); x,y=16+16+p['hand'][0]-24,16+28+p['hand'][1]-24
        if p['back']: c=Image.new('RGBA',(96,96)); c.alpha_composite(W,(x,y)); c.alpha_composite(big); big=c
        else: big.alpha_composite(W,(x,y))
    a=big.crop((16,16,80,80)); fist(a,p); big.paste(a,(16,16))
    return big
if __name__=='__main__':
    out=sys.argv[1]
    for w in('witch','sage'):
        L=load(w)
        for k,F in SHEETS.items():
            for n,(hat,wpn) in {'bare':(None,None),'worn':('own' if w=='witch' else None,'icestaff' if w=='witch' else 'aurorastaff')}.items():
                s=Image.new('RGBA',(96*len(F),96))
                for i,p in enumerate(F): s.paste(frame(w,L,p,hat,wpn),(96*i,0))
                s.save(f'{out}/{w}_{n}_{k}.png')
