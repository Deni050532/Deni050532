import numpy as np, soundfile as sf, json, sys
from scipy import signal
SR=48000
v,_=sf.read('work/voice.wav'); v=signal.resample_poly(v,2,1)
m,_=sf.read('work/music.wav'); f,_=sf.read('work/sfx.wav')
def grms(x):
    x=x if x.ndim==1 else x.mean(1); w=int(.05*SR); n=len(x)//w; r=np.sqrt((x[:n*w].reshape(n,w)**2).mean(1)+1e-12); g=r[r>r.max()*10**(-1.5)]; return np.sqrt((g**2).mean())
rv=grms(v); m=m.mean(1)*0.5*rv/grms(m); f=f.mean(1)*0.32*rv/grms(f)
cap=0.7*np.abs(v).max()
if np.abs(f).max()>cap: f*=cap/np.abs(f).max()
tl=json.load(open('work/timeline.json'))
out=[]
for s in tl['sentences']:
    a,b=int(s['s']*SR),int(s['e']*SR)
    vv=np.sqrt((v[a:b]**2).mean()); mm=np.sqrt((m[a:b]**2).mean()); ff=np.sqrt((f[a:b]**2).mean()); bb=np.sqrt(((m[a:b]+f[a:b])**2).mean())
    out.append(f"{s['i']}:{20*np.log10(bb/vv):+.1f}(m{20*np.log10(mm/vv):+.0f},s{20*np.log10(ff/vv):+.0f})")
print(' '.join(out))
