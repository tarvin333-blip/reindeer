import wave,numpy as np,subprocess,json,sys
SR=44100;N=SR*32;A='../../public/audio/sfx/'
def rd(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout
    return np.frombuffer(r,'<f4').reshape(-1,2).copy()
db=lambda d:10**(d/20)
mix=np.zeros((N+SR*4,2))
def put(x,t,g=0,fi=0,fo=0):
    x=x*db(g)
    if fi:n=int(fi*SR);x[:n]*=np.linspace(0,1,n)[:,None]**1.5
    if fo:n=int(fo*SR);x[-n:]*=np.linspace(1,0,n)[:,None]**1.5
    i=int(t*SR);mix[i:i+len(x)]+=x[:len(mix)-i]
m=rd('m1_2.mp3');cut=24.932
if len(sys.argv)>1:
    for a,b in((.4,4),(5,8),(29.2,32)):
        x=m[int(a*SR):int(b*SR)].mean(1);S=np.abs(np.fft.rfft(x*np.hanning(len(x))))**2;f=np.fft.rfftfreq(len(x),1/SR);k=np.argsort(S)[::-1]
        pk=[];
        for i in k[:4000]:
            if all(abs(f[i]-p)>8 for p in pk):pk.append(f[i])
            if len(pk)>9:break
        print(a,'centroid %.0f'%((S*f).sum()/S.sum()),'flat %.5f'%(np.exp(np.log(S+1e-12).mean())/S.mean()),[int(p) for p in pk],'side/mid %.2f'%(np.abs(m[int(a*SR):int(b*SR),0]-m[int(a*SR):int(b*SR),1]).mean()/np.abs(m[int(a*SR):int(b*SR)]).mean()))
    sys.exit()
put(m[:int(cut*SR)].copy(),0,0,0,.02)
# the hall answers when the music is cut
rng=np.random.default_rng(3);L=int(1.6*SR);ir=rng.normal(size=(L,2))*np.exp(-np.arange(L)/SR*5)[:,None];
for c in(0,1):ir[:,c]=np.convolve(ir[:,c],np.ones(14)/14,'same')
src=m[int((cut-.35)*SR):int(cut*SR)]*np.linspace(0,1,int(cut*SR)-int((cut-.35)*SR))[:,None]
n=len(src)+L;tail=np.stack([np.fft.irfft(np.fft.rfft(src[:,c],n)*np.fft.rfft(ir[:,c],n),n) for c in(0,1)],1);tail*=.10/np.abs(tail).max();put(tail,cut-.35,0)
boom=rd('s_boom_1.mp3');rise=rd('s_riser_1.mp3');roar=rd('s_roar_1.mp3');who=rd('s_whoosh_1.mp3');wind=rd('s_wind_1.mp3')
put(wind[:9*SR].copy(),0,20,1.5,2);put(wind[2*SR:int(6.6*SR)].copy(),27.0,17,1.2,1)
put(boom.copy(),9.68,-9);put(roar.copy(),10.75,-13,.2,.5);put(rise.copy(),12.834-3.99,-12,.5);put(boom.copy(),12.834,-5)
put(boom.copy(),18.62,-9,0,1);put(rise.copy()[SR*2:],23.617-1.99,-11,.3);put(boom[:int(1.315*SR)].copy(),23.617,-3,0,.03);put(who.copy(),23.1,-6);put(rd(A+'fx_shatter.wav')[:int(.5*SR)],24.5,-6,0,.1)
cuts=json.load(open('cuts.json'))
names=['','','','fx_skill_charge','','','atk_archer','atk_cleric','atk_scythe','atk_striker','skill_frost','skill_striker','skill_archer','skill_vanguard','skill_scythe','atk_frost','atk_striker','boss_hit','atk_vanguard','boss_enrage','atk_archer','boss_hit','atk_scythe','atk_striker','fx_boom']
for t,n in zip(cuts,names):
    if n:
        x=rd(A+n+'.wav');x=x[:int(1.4*SR)];put(x,max(0,t-(.12 if n.startswith('atk') else .02)),-10,0,.2)
end=rd('m1_2.mp3');put(end[int(.42*SR):int(4.6*SR)].copy(),27.5,2,.05,.6)
# THUMMM: a falling sub, with overtones so that phone speakers can say it too
tt=np.arange(int(3*SR))/SR;ph=2*np.pi*np.cumsum(36+30*np.exp(-tt*7))/SR
s=np.sin(ph)*np.exp(-tt*1.25);h=np.tanh(3.2*np.sin(ph))*np.exp(-tt*2.1)*.34+np.sin(2*ph)*np.exp(-tt*1.7)*.3
kick=np.convolve(rng.normal(size=len(tt)),np.ones(60)/60,'same')*np.exp(-tt*38)*1.1
th=(s*.62+h+kick)*np.minimum(1,tt/.004);put(np.stack([th,th],1),cut+.52,-4,0,.6)
low=boom.copy()
for _ in range(3):low=np.stack([np.convolve(low[:,c],np.ones(90)/90,'same') for c in(0,1)],1)
put(low,cut+.52,-5,0,1)
# nothing of the battle may ring on into the silence
a,b=int(24.94*SR),int(24.98*SR)
mix=mix[:N];n=int(.5*SR);mix[-n:]*=np.linspace(1,0,n)[:,None]
g=db(5);y=np.tanh(mix*g*.92)/.92*.93
o=wave.open('mix.wav','wb');o.setnchannels(2);o.setsampwidth(2);o.setframerate(SR);o.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes());o.close()
r=[20*np.log10(np.sqrt((y[i:i+SR//2]**2).mean())+1e-6) for i in range(0,N,SR//2)];print(' '.join('%d'%v for v in r))
