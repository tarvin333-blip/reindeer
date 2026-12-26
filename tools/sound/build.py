"""Cuts and stretches the sounds the owner picked by ear (picks/*.flac, PixelLab) to the length of their animations.
Writes 22.05 kHz mono wav into public/audio/sfx/. Needs numpy, scipy and ffmpeg with rubberband:  python3 tools/sound/build.py [out dir]"""
import numpy as np,subprocess,os,sys,tempfile
from scipy.io import wavfile
from scipy.signal import resample_poly,butter,sosfiltfilt,sosfilt
SR=44100;HERE=os.path.dirname(os.path.abspath(__file__));TMP=tempfile.mkdtemp()
OUT=os.path.join(sys.argv[1] if len(sys.argv)>1 else os.path.join(HERE,'../../public/audio/sfx'),'');os.makedirs(OUT,exist_ok=True)
def rd(k):
    w=os.path.join(TMP,k+'.wav');subprocess.run(['ffmpeg','-y','-loglevel','error','-i',os.path.join(HERE,'picks',k+'.flac'),w],check=True)
    sr,a=wavfile.read(w);assert sr==SR
    return a.astype(float).reshape(len(a),-1).mean(1)/32768
s=lambda t:int(round(t*SR))
def fade(a,i=.004,o=.03,p=1):
    a=a.copy();n=min(s(i),len(a)//2);m=min(s(o),len(a))
    if n:a[:n]*=np.linspace(0,1,n)**p
    if m:a[-m:]*=np.linspace(1,0,m)
    return a
def rms(a,w=.02):
    n=s(w);k=len(a)//n;return np.sqrt((a[:k*n].reshape(k,n)**2).mean(1))
def norm(a,top=.2,pk=.9):
    e=np.sort(rms(a))[-max(3,len(a)//s(.02)//4):];g=min(top/np.sqrt((e**2).mean()),pk/np.abs(a).max());return a*g
def save(k,a):
    b=resample_poly(a,1,2);b=np.clip(b,-.97,.97)
    wavfile.write(OUT+k+'.wav',SR//2,(b*32767).astype('<i2'));print(f'{k:12s} {len(a)/SR:.2f}s')
def add(dst,a,t,g=1.):
    i=s(t);n=min(len(a),len(dst)-i)
    if n>0:dst[i:i+n]+=a[:n]*g
def rb(a,ratio,pitch=1.):
    """time stretch with ffmpeg's rubberband: ratio 2 = twice as long"""
    t1,t2=(os.path.join(TMP,n) for n in ('a.wav','b.wav'));wavfile.write(t1,SR,(np.clip(a,-1,1)*32767).astype('<i2'))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',t1,'-af',f'rubberband=tempo={1/ratio}:pitch={pitch}:transients=smooth:detector=soft:window=long',t2],check=True)
    return wavfile.read(t2)[1].astype(float).reshape(-1)/32768
def rate(a,r):
    x=np.arange(0,len(a)-1,r);return np.interp(x,np.arange(len(a)),a)
def room(a,dur,wet=.35,seed=3,lo=300,hi=6000):
    """a soft hall so a stretched end dies away by itself"""
    n=s(dur);r=np.random.default_rng(seed).standard_normal(n)*np.exp(-np.arange(n)/n*6.2)
    r=sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),r);r/=np.sqrt((r**2).sum())
    y=np.convolve(a,r)if len(a)<2000 else np.fft.irfft(np.fft.rfft(a,len(a)+n)*np.fft.rfft(r,len(a)+n),len(a)+n)
    y[:len(a)]=y[:len(a)]*wet+a;y[len(a):]*=wet;return y
def loopable(a,x):
    """seamless loop: the last x seconds melt into the first"""
    n=s(x);b=a[:-n].copy();t=np.linspace(0,np.pi/2,n);b[:n]=a[:n]*np.sin(t)+a[-n:]*np.cos(t);return b

# farm actions (cartoon set): silence trimmed off both ends, same loudness
for n in ('seed','sweep','pluck','giant','sell','pat','cast','catch'):
    a=rd('farm_'+n);on=np.where(np.abs(a)>np.abs(a).max()*.012)[0]
    save('farm_'+n,norm(fade(a[max(0,on[0]-s(.005)):on[-1]+s(.02)],.002,.06),.17))

# short ones: only trimmed
def cut(k,name,a,b,o=.05,top=.2,i=.002): save(name,norm(fade(rd(k)[s(a):s(b)],i,o),top))
cut('drop_A','fx_drop',.075,.43,.06,.16)
cut('clear_C','fx_clear',.118,.66,.12)
# one stone gives way: the first clack is the blow, the crumbling after it gets quieter
c=fade(rd('crunch_B')[s(.182):s(.62)],.001,.12);T=np.arange(len(c))/SR;c=c*np.interp(T,[0,.10,.2,.44],[2.4,1.5,.75,.55]);save('fx_crunch',norm(np.tanh(c/np.abs(c).max()*2.6),.2,.92))
cut('icebreak_B','fx_shatter',.118,.96,.22)
cut('fuse_C','fx_fuse',.075,.72,.14)
cut('orb_B','fx_orb',.0,1.0,.45,.14)
cut('hit_A','fx_hit',.108,.56,.16)
cut('fight_A','fx_fight',.0,1.5,.5,.22)
cut('craft_B','fx_craft',.0,1.12,.35,.17)
# heart: lub and dub moved apart so their peaks sit on the block's own beat (40 ms and 240 + 40 ms)
h=rd('heart_A');lub=fade(h[:s(.21)],.004,.08);dub=fade(h[s(.355):s(.60)],.03,.09)
pk=lambda a:(np.argmax(np.convolve(a**2,np.ones(s(.03)),'same')))/SR
o=np.zeros(s(.42));L,D=pk(lub),pk(dub);print('lub',L,'dub',D)
off=max(0,L-.04);add(o,fade(lub[s(off):],.012,.08),max(0,.04-L));add(o,dub[s(max(0,D-.28)):],max(0,.28-D),.8)
save('fx_heart',norm(fade(o,.002,.08),.22))
# wind: three gusts of different length laid over each other, loops without a seam
g=norm(rd('gale_A')[:s(1.16)],.2);bed=np.zeros(s(3.3))
for k,(t,r) in enumerate([(0,1.),(.62,.9),(1.32,1.06),(1.9,.95),(2.5,1.)]):
    b=rate(g,r);n=len(b);w=np.sin(np.linspace(0,np.pi,n))**.7;add(bed,b*w,t)
save('fx_gale',norm(loopable(bed[s(.1):s(3.1)],.6),.2))
# aurora: swells until the light falls (1.2 s), stays, then rings out over the lift (2.6-3.0 s) and a breath after it
p=rd('polar_A');a=p[s(.04):s(1.0)];b=p[s(.8):s(2.36)]
a2=rb(a,1.2/.96);b2=rb(b,1.5);x=s(.25);t=np.linspace(0,np.pi/2,x)
y=np.concatenate([a2[:-x],a2[-x:]*np.cos(t)+b2[:x]*np.sin(t),b2[x:]])[:s(3.0)]
w=s(.12);lvl=np.sqrt(np.convolve(y**2,np.ones(w)/w,'same'));y=y/np.maximum(lvl,lvl.max()*.06) # flat first, then one clear curve
T=np.arange(len(y))/SR;env=np.where(T<1.2,.06+.94*np.clip(T/1.2,0,1)**1.8,1-.45*np.clip((T-1.2)/1.1,0,1)**.8)*np.where(T>2.3,(1-np.clip((T-2.3)/.8,0,1))**2,1)
y=room(y/np.abs(y).max()*.5*env,1.1,.5);save('fx_polar',norm(fade(y[:s(3.5)],.03,.5),.2))
# READY: one big taiko, then a roll that comes closer and faster until FIGHT!! (1.8 s)
r=rd('ready_B')[s(.055):];one=fade(r[:s(.75)],.001,.4);o=np.zeros(s(2.0));add(o,one,0,.95)
hits=[.46,.74,.98,1.18,1.34,1.47,1.575,1.66,1.73]
for i,t in enumerate(hits): add(o,fade(rate(one,[1.0,1.08][i%2]),.001,.3),t,.30+.62*(i/(len(hits)-1))**1.5)
o[s(1.79):]*=np.linspace(1,0,len(o)-s(1.79))**2
save('fx_ready',norm(o,.22))
# not a success: the second note is held and lets go slowly
f=rd('fail_A')*1.;n1=f[:s(.49)];n2=f[s(.485):s(.80)];lng=rb(f[s(.56):s(.80)],5.5);x=s(.05);t=np.linspace(0,np.pi/2,x);hd=f[s(.485):s(.62)]
q=np.concatenate([hd[:-x],hd[-x:]*np.cos(t)+lng[:x]*np.sin(t),lng[x:]]);T=np.arange(len(q))/SR
q*=np.where(T<.16,1,np.exp(-(T-.16)*2.6))*np.clip((1.45-T)/.4,0,1)
y=room(np.concatenate([n1,q[:s(1.45)]]),.6,.22);save('fx_fail',norm(fade(y[:s(2.1)],.005,.35),.15))
# a refused tap: only the first note, short
save('fx_deny',norm(fade(rd('fail_A')[s(.02):s(.36)],.005,.22),.15))
# curtain: longer, thinner towards the end
c=rd('spin_A')[s(.17):s(.80)];c=rb(c,1.45);T=np.arange(len(c))/SR;c*=np.where(T<.2,1,np.exp(-(T-.2)*3.6))
save('ui_spin',norm(fade(c,.05,.3),.15))
# magic firework: no gun-like crack: the bang swells in, is rounded off and hands over to the falling sparkles
b=rd('burst_A')[:s(.96)];lo=sosfiltfilt(butter(2,900,'low',fs=SR,output='sos'),b);hi=sosfilt(butter(3,2600,'high',fs=SR,output='sos'),b)
T=np.arange(len(b))/SR;bang=lo*np.minimum(1,T/.04)**1.5*np.where(T>.1,np.exp(-(T-.1)*14),1)
w=s(.03);l=np.sqrt(np.convolve(hi**2,np.ones(w)/w,'same'));sp=hi/np.maximum(l,.012)**.75       # evens out the crackle: glitter instead of shots
sp*=np.clip((T-.10)/.10,0,1)*np.exp(-np.maximum(0,T-.2)*3.2)
bang/=np.abs(bang).max();sp/=np.sort(np.abs(sp))[-s(.01)]
y=room(bang*.75+sp*.30,.7,.35,5,900,9000);save('fx_burst',norm(fade(y[:s(1.2)],.008,.45),.18))
# the smith's anvil (Forge > ENHANCE): one clear ping
cut('anvil_C','fx_anvil',.075,.49,.14,.17,.001)
