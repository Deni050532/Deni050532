#!/usr/bin/env python3
"""V4 narration take (work/voice4.wav): forced alignment of the script -> tools/words4.json"""
import wave,re,json,numpy as np,soundfile as sf
from pocketsphinx import Decoder
S="""Thirty-two NFL teams. One survivor. And the team that wins might be the last one you'd expect. If every NFL team became its actual name... Miami's already eliminated. We're playing on grass. Detroit unleashes an entire pride of lions. Chicago brings bears. Congratulations. The NFC North is now a wildlife documentary. Dallas brings cowboys. Philly sends an army of eagles. And somehow... Dallas still finds a way to lose. Minnesota brings Vikings. Tampa Bay brings pirates. The referees have officially given up. Twenty-four more teams are gone. Only four remain. And then... the New York Jets arrive. With actual fighter jets. Game over, right? Except the New York Giants are catching airplanes like footballs. But being the tallest team on the field comes with one massive problem. Lightning. The Los Angeles Chargers! The Chargers finally win something. Wait... Did we forget the New Orleans Saints have divine intervention? Be honest. Who's actually winning this battle?"""
W=S.split(); parts=[(i,p) for i,x in enumerate(W) for p in x.split('-')]; norm=lambda w:re.sub(r"[^a-z']","",w.lower())
w=wave.open('work/v4_16.wav'); pcm=w.readframes(w.getnframes())
d=Decoder(samprate=16000,loglevel='FATAL',beam=1e-80,wbeam=1e-60,pbeam=1e-80)
X={'nfl':'EH N EH F EH L','nfc':'EH N EH F S IY',"miami's":'M AY AE M IY Z','unleashes':'AH N L IY SH IH Z'}
for x in dict.fromkeys(norm(p) for _,p in parts):
    if d.lookup_word(x) is None: print('OOV',x); d.add_word(x,X[x],True)
d.set_align_text(' '.join(norm(p) for _,p in parts)); d.start_utt(); d.process_raw(pcm,full_utt=True); d.end_utt()
g=[s for s in d.seg() if not s.word.startswith(('<','['))]; assert len(g)==len(parts),(len(g),len(parts))
o=[dict(w=x,s=1e9,e=0) for x in W]
for (i,_),s in zip(parts,g): o[i]['s']=min(o[i]['s'],round(s.start_frame/100,3)); o[i]['e']=max(o[i]['e'],round((s.end_frame+1)/100,3))
json.dump(o,open('tools/words4.json','w')); print(' '.join(f"{x['w']}[{x['s']:.2f}-{x['e']:.2f}]" for x in o))
v,_=sf.read('work/voice4.wav'); n=480; r=np.sqrt((v[:len(v)//n*n].reshape(-1,n)**2).mean(1)); q=r<10**(-45/20)
i=0;out=[]
while i<len(q):
    j=i
    while j<len(q) and q[j]: j+=1
    if j-i>=8: out.append(f'{i/100:.2f}-{j/100:.2f}')
    i=j+1
print('SIL',out)
