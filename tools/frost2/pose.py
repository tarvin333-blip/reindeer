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
    # what was left of the old staff's shade on her cheek: blush like on the other side, and hair
    for P,c in({(37,47):(237,180,166,255),(37,48):(183,184,197,255)} if w=='witch' else {(36,47):(237,180,166,255)}).items(): L['head'].putpixel(P,c); L['face'].putpixel(P,c)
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
    # the locks in front of the ears come off the head, so they can swing over ear, cheek and collar
    h=L['head']; g=h.getpixel; a=27 if w=='sage' else 28; R=37 if w=='sage' else 38; SKIN=(252,224,198,255)
    L['lockL'],L['lockR']=Image.new('RGBA',(64,64)),Image.new('RGBA',(64,64)); L['x']=(a,R)
    for y in range(42,50):
        for x in(a,a+1): L['lockL'].putpixel((x,y),g((x,y)))
        under=g((a-1,y)); h.putpixel((a,y),under); h.putpixel((a+1,y),SKIN if y<49 else INK)
        e=R if y<48 else R-1
        for x in range(e,R+4): L['lockR'].putpixel((x,y),g((x,y))); h.putpixel((x,y),(0,0,0,0))
        h.putpixel((e,y),SKIN if y<49 else INK)
    L['half']=L['eyes'].copy()                                             # half a blink: the lashes come down one pixel
    for x in range(64):
        c=L['eyes'].getpixel((x,43))
        if c[3]: L['half'].putpixel((x,43),(0,0,0,0)); L['half'].putpixel((x,44),c)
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
dark=lambda c:c[0]*.3+c[1]*.59+c[2]*.11<62
def bend(im,f):
    """Bends a part without ever tearing it: every NEW pixel asks where it came from (f gives the shift there), so there are no
    holes; the dark rim is taken off first and drawn again round the new shape, so it stays one pixel thin."""
    a=im.load(); W,H=im.size; core=Image.new('RGBA',im.size); c=core.load(); rim=set()
    for y in range(H):
        for x in range(W):
            if a[x,y][3] and dark(a[x,y]) and any(not(0<=x+i<W and 0<=y+j<H) or not a[x+i,y+j][3] for i,j in((1,0),(-1,0),(0,1),(0,-1))): rim.add((x,y))
            elif a[x,y][3]: c[x,y]=a[x,y]
    o=Image.new('RGBA',im.size); q=o.load(); shut=set()
    for y in range(H):
        for x in range(W):
            dx,dy=f(x,y); u,v=round(x-dx),round(y-dy)
            if 0<=u<W and 0<=v<H:
                if c[u,v][3]: q[x,y]=c[u,v]
                elif (u,v) in rim: shut.add((x,y))
    solid={(x,y) for y in range(H) for x in range(W) if q[x,y][3]}
    for x,y in solid:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i,y+j) not in solid and 0<=x+i<W and 0<=y+j<H: q[x+i,y+j]=INK
    for x,y in shut:
        if not q[x,y][3] and sum((x+i,y+j) in solid for i in(-1,0,1) for j in(-1,0,1))>1: q[x,y]=INK
    return o
up=lambda v:max(0.,min(1.,v))
def line(o,a,b,col,wide=1):
    n=max(abs(b[0]-a[0]),abs(b[1]-a[1]),1); pts=[]
    for i in range(int(n)+1):
        X,Y=round(a[0]+(b[0]-a[0])*i/n),round(a[1]+(b[1]-a[1])*i/n); pts+=[(X+k,Y) for k in range(wide)]
    for X,Y in pts:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (X+i,Y+j) not in pts: o.putpixel((X+i,Y+j),INK)
    for X,Y in pts: o.putpixel((X,Y),col)
def ribbon(o,x,y,n,cols,lag,ph,wide):
    """A strip of cloth hanging from (x, y): each piece leans a little more with the wind than the one above it."""
    X,Y=x,y; pts={}
    for i in range(n*2):
        q=i/(n*2); a=math.radians(112)+up(abs(lag)/5)*(1 if lag<0 else -1)*(.4+q)*.95+math.sin(ph-q*5)*(.22+.5*q)
        X+=math.cos(a)*.5; Y+=math.sin(a)*.5
        flat=abs(math.sin(a))<.6
        for k in range(wide if q<.75 else max(1,wide-1)): pts[(round(X)+(0 if flat else k),round(Y)+(k if flat else 0))]=cols[(0 if k==0 else 1) if math.sin(ph-q*5)>-.35 else 2]
    for X,Y in pts:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (X+i,Y+j) not in pts and 0<=X+i<64 and 0<=Y+j<60: o.putpixel((X+i,Y+j),INK)
    for (X,Y),c in pts.items():
        if 0<=X<64 and 0<=Y<59: o.putpixel((X,Y),c)
RIB={'witch':[((116,84,170,255),(148,110,204,255),(84,60,130,255)),((150,196,255,255),(196,226,255,255),(98,140,214,255))],
     'sage':[((255,150,200,255),(255,196,224,255),(222,104,164,255)),((124,220,204,255),(186,244,232,255),(84,172,164,255))]}
HAIR=[(255,255,255,255),(232,230,240,255),(196,192,214,255),(206,234,250,255)]
def ponytail(o,x,y,hl,bl,ph):
    lock(o,x,y,hl,bl,ph,40,1.9,108) # ONE lock (owner's rule), never a second strand
def lock(o,x,y,hl,bl,ph,N,fat,fall):
    """One silky lock along a swinging line: slim at the band, fullest a third of the way down, then a long taper that ends in a needle."""
    X,Y=float(x),float(y); got={}; needle=[]; lift=max(-.2,up(abs(hl)/5)*(1 if hl<0 else -1)) # never curls into the head
    for i in range(N):
        q=i/(N-1); a=math.radians(196-fall*up(q*2))                        # out of the band to the left, then down
        a=a+lift*(.25+.75*q)*1.0+bl*.12*q+math.sin(ph-q*4.2)*(.08+.6*q*q)  # wind lifts it, a wave runs to the tip
        a-=.55*up((q-.6)/.4)                                               # the tip flicks outwards
        X+=math.cos(a)*.55; Y+=math.sin(a)*.55
        if q>.86: needle.append((round(X),round(Y))); continue             # the point itself is one dark pixel wide
        wide=fat*(.55+.45*up(q/.3) if q<.3 else 1-((q-.3)/.56)**1.15); nx,ny=-math.sin(a),math.cos(a)
        if nx>0 or (abs(nx)<.01 and ny>0): nx,ny=-nx,-ny
        m=max(1,int(wide*4))
        for k in range(-m,m+1):
            v=k/m; P=(round(X+nx*wide*v),round(Y+ny*wide*v))
            c=HAIR[2] if v<-.5 else HAIR[1] if v<.2 else HAIR[0]
            if v>.2 and .18<q<.34: c=HAIR[3]                               # a band of light across the bend: silk
            if P not in got or abs(v)<got[P][1]: got[P]=(c,abs(v))
    for X,Y in got:
        for i,j in((1,0),(-1,0),(0,1),(0,-1)):
            if (X+i,Y+j) not in got and 0<=X+i<64 and 0<=Y+j<64: o.putpixel((X+i,Y+j),INK)
    for X,Y in needle:
        if 0<=X<64 and 0<=Y<64: o.putpixel((X,Y),INK)
    for (X,Y),(c,_) in got.items():
        if 0<=X<64 and 0<=Y<64: o.putpixel((X,Y),c)
LEG=(255,232,214,255)
def holes(o):
    """Every see-through spot that is closed in on all sides."""
    a=o.load(); W,H=o.size; seen=set(); found=[]
    for y in range(H):
        for x in range(W):
            if a[x,y][3] or (x,y) in seen: continue
            st=[(x,y)]; seen.add((x,y)); part=[]; edge=False
            while st:
                X,Y=st.pop(); part.append((X,Y))
                for i,j in((1,0),(-1,0),(0,1),(0,-1)):
                    u,v=X+i,Y+j
                    if not(0<=u<W and 0<=v<H): edge=True
                    elif not a[u,v][3] and (u,v) not in seen: seen.add((u,v)); st.append((u,v))
            if not edge: found.append(part)
    return found
def mend(o):
    for part in holes(o):
        if len(part)<=6:
            for P in part: o.putpixel(P,INK)
    return o
def body(w,L,p,bare=False,soft=(0,0,0,0),tail=True):
    """soft = (hair lag, cloth lag, bob lag, phase) in pixels: how far the loose things hang behind the body."""
    hl,cl,bl,ph=soft; o=Image.new('RGBA',(64,64)); T,H=p['t'],p['h']
    ribbon(o,26+T[0],49+T[1],9,RIB[w][0],cl,ph,3); ribbon(o,28+T[0],51+T[1],8,RIB[w][1],cl*1.15,ph+1.9,2)
    # legs first: they join the skirt to feet that have stepped away
    for hx,(k,fx) in((31,('l',31)),(34,('r',35))): line(o,(hx+T[0],55+T[1]),(fx+p[k][0]-0,57+p[k][1]),LEG)
    put(o,L['footL'],p['l']); put(o,L['footR'],p['r'])
    # neck and shoulders between head and body
    n=max(abs(H[0]-T[0]),abs(H[1]-T[1]))
    top=L['dress'].copy(); top.paste((0,0,0,0),(0,53,64,64))
    for i in range(n,0,-1): put(o,top,(round(T[0]+(H[0]-T[0])*i/n),round(T[1]+(H[1]-T[1])*i/n)))
    hem=lambda x,y:(cl*.55*up((y-51)/6)+math.sin(ph+x*.55)*.55*up((y-52)/4),0)
    put(o,bend(L['dress'],hem),T); put(o,L['sleeveL'],T)
    if w=='sage' and tail: ponytail(o,26+H[0],35+H[1],hl,bl,ph)
    head=L['bald' if bare else 'head']
    def locks(x,y): # the hair behind: only the tips move, the face never does
        d=up((y-41)/8)*up((26-x)/3) if x<26 else 0; dx=hl*1.05*d+math.sin(ph-y*.5)*1.2*d
        return (max(dx,x-25) if x<26 else 0, bl*.5*d-abs(hl)*.25*d) # hair is only drawn out of hair, never out of the cheek
    b=bend(head,locks); b.paste((0,0,0,0),(0,0,64,40)); b.paste(head.crop((0,0,64,40)),(0,0))
    # right of the back hair nothing was bent: take the head as it is, then let the fringe swing strand by strand
    a,R=L['x']; b.paste((0,0,0,0),(26,40,64,64)); b.paste(head.crop((26,40,64,64)),(26,40)); q,z=b.load(),head.load()
    for y in range(38,44):
        d=up((y-36)/6)
        for x in range(a+2,R):
            dx=round(d*(hl*.3+math.sin(ph+.9-y*.45+x*.3)*1.15)); q[x,y]=z[max(a+2,min(R-1,x-dx)),y]
    put(o,b,H)
    for side,sgn in(('lockL',0),('lockR',1.7)):                             # the locks before the ears, each with its own beat
        im=L[side].load(); n=Image.new('RGBA',(64,64)); m=n.load()
        def way(y):
            v=round(up((y-41)/6)*(hl*.5+math.sin(ph-y*(.3 if sgn else .55)-sgn)*1.25)); return max(0 if y<47 else -1,min(2,v)) if sgn else max(-2,min(1,v))
        for y in range(42,50):
            dx=way(y) if not sgn or y!=47 else min(way(46),way(47))       # the row above the tip never sticks out of the outline
            for x in range(64):
                if im[x,y][3]: m[x+dx,y]=im[x,y]
        put(o,n,H)
    put(o,L[('eyes','shut','half')[p['shut']]],H)
    return o
def ownhat(L,p,soft):
    hl,cl,bl,ph=soft
    def tip(x,y): d=up((30-x)/9)*up((42-y)/6); return (hl*.7*d+math.sin(ph-1)*.6*d, bl*.9*d-abs(hl)*.3*d+math.sin(ph-1.6)*1.1*d)
    return bend(L['hat'],tip)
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
def frame(w,L,p,hat=None,wpn=None,soft=(0,0,0,0)):
    o=body(w,L,p,bare=bool(hat),soft=soft)
    big=Image.new('RGBA',(96,96)); big.paste(o,(16,16))
    if hat=='own': 
        put2=shift(ownhat(L,p,soft),p['h']); big.alpha_composite(put2,(16,16)); big.alpha_composite(shift(L['antlers'],p['h']),(16,16))
    elif hat:
        H=Image.open(PUB+'sprites/hats.png').convert('RGBA'); t=H.crop((HATS[hat]*32,28,HATS[hat]*32+32,56)); q=t.load()
        for y in range(28):
            for x in range(32):
                if q[x,y][:3]==(255,0,255): q[x,y]=(0,0,0,0)
        big.alpha_composite(t,(16+16+16+p['h'][0]-16,16+28+10+p['h'][1]-16))
    a=big.crop((16,16,80,80)); sleeve(a,w,p); fist(a,p); big.paste(a,(16,16)); mend(big)
    if wpn:
        W=weapon(wpn,p['hand'][2]); x,y=16+16+p['hand'][0]-24,16+28+p['hand'][1]-24
        if p['back']: c=Image.new('RGBA',(96,96)); c.alpha_composite(W,(x,y)); c.alpha_composite(big); big=c
        else: big.alpha_composite(W,(x,y))
    a=big.crop((16,16,80,80)); fist(a,p); big.paste(a,(16,16))
    return big
# --- films: a pose stays a pose, but hair and cloth get a new picture every ~80 ms and swing on a spring behind the body
R0=CHIBI[0]
FILMS={'idle':[(CHIBI[0],3),(CHIBI[10],3),(CHIBI[12],2),(CHIBI[1],3),(P((0,0),(0,1),hand=(23,25,62)),2),(CHIBI[0],3)],
 'walk':[(MAP[2],2),(MAP[3],1),(MAP[4],2),(MAP[5],1)]*2,
 # the staff goes high and stays there while the blow is announced: behind her it would hang off the stage
 'attack':[(ACT[0],1),(ACT[1],1),(P((-1,0),(-1,0),hair=(-1,0),cape=(-1,0),l=(-1,0),r=(1,0),hand=(26,15,72)),8),(ACT[2],1),(ACT[3],1),(ACT[4],4),(ACT[5],2),(ACT[6],2),(R0,5)],
 'cast':[(CHIBI[2],1),(dict(CHIBI[5],shut=1),4),(CHIBI[5],5),(CHIBI[4],4),(R0,4)],
 'hurt':[(CHIBI[6],1),(CHIBI[7],4),(CHIBI[8],3),(CHIBI[9],2),(R0,4)]}
WIND={'idle':0,'walk':-3.2,'attack':0,'cast':-1.6,'hurt':0}
TICK=80
def film(name):
    """[(pose, ms, soft)] with the loose parts simulated: they are left behind when the body jumps, overshoot and settle."""
    seq=[p for p,n in FILMS[name] for _ in range(n)]; hx=vx=hc=vc=hb=vb=0.; out=[]; last=seq[-1]; T=len(seq)*TICK
    loops=2; turn=round(T/900) or 1
    for r in range(loops):
        for i,p in enumerate(seq):
            hx-=(p['h'][0]-last['h'][0])*1.1; hc-=(p['t'][0]-last['t'][0])*1.1; hb-=(p['h'][1]-last['h'][1])*1.3; last=p
            for _ in range(TICK//10):
                dt=.01
                vx+=((WIND[name]-hx)*130-vx*9)*dt; hx+=vx*dt
                vc+=((WIND[name]-hc)*95-vc*7)*dt; hc+=vc*dt
                vb+=(-hb*150-vb*9)*dt; hb+=vb*dt
            hx=max(-5,min(4,hx)); hc=max(-6,min(4,hc)); hb=max(-2,min(2,hb))
            if r==loops-1: out.append((p,TICK,(hx,hc,hb,2*math.pi*turn*i/len(seq))))
    return out
COLS=22
def cell(w,L,p,soft,tail=True):
    o=body(w,L,p,soft=soft,tail=tail); sleeve(o,w,p); fist(o,p); return mend(o)
def horns(L,p):
    """The antler pixels of this frame, so a hat can hide them and an antler crown can colour them."""
    o=Image.new('RGBA',(64,64)); a,b,q=L['head'].load(),L['bald'].load(),o.load()
    for y in range(64):
        for x in range(64):
            if a[x,y][3] and not b[x,y][3]: q[x,y]=a[x,y]
    return shift(o,p['h'])
if __name__=='__main__':
    # Game sheets: 64px cells, COLS a row, three banks: body, antlers, and the own hat (Witch) or the body with her tail tucked in (Sage).
    root=HERE+'/../../'; frames=[]; at={}
    for name in FILMS: F=film(name); at[name]=[len(frames),len(F)]; frames+=F
    for name in('idle','walk'):                                            # the same frames once more with lids half down and closed: a blink at any moment
        a,n=at[name]
        for k,v in(('Half',2),('Shut',1)): at[name+k]=[len(frames),n]; frames+=[(dict(p,shut=v),ms,soft) for p,ms,soft in frames[a:a+n]]
    rows=-(-len(frames)//COLS)
    for w in('witch','sage'):
        L=load(w); S=Image.new('RGBA',(COLS*64,rows*3*64))
        for i,(p,ms,soft) in enumerate(frames):
            hat=shift(ownhat(L,p,soft),p['h']); hat.alpha_composite(shift(L['antlers'],p['h']))
            for b,im in enumerate((cell(w,L,p,soft),horns(L,p),hat if w=='witch' else cell(w,L,p,soft,False))): S.paste(im,(i%COLS*64,(b*rows+i//COLS)*64))
        S.save(root+f'public/assets/sprites/frost_{w}.png',optimize=True)
    piv=[[*p['h'],p['hand'][0]+16,p['hand'][1]+28,p['hand'][2],p['back']] for p,_,_ in frames]
    films=', '.join(f'{k}: [{a}, {n}]' for k,(a,n) in at.items())
    open(root+'src/graphics/formAtlas.ts','w').write(f'''/** Made by tools/frost2/pose.py: the two high-class looks of the Ice Mage (assets/sprites/frost_witch.png, frost_sage.png). */
export const FORM_COLS = {COLS}, FORM_ROWS = {rows}, FORM_TICK = {TICK};
/** first frame and number of frames of each film; hair and cloth have a new picture in every one */
export const FORM_FILMS = {{ {films} }};
/** head dx, dy from the first frame; hand x, y in the 64px cell; where the weapon points; 1 = behind the body */
export const FORM_HOLD: number[][] = [
  {(","+chr(10)+"  ").join(str(v) for v in piv)}
];
''')
