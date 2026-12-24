#!/usr/bin/env python3
"""Part 2 narration take (work/voice5.wav): forced alignment of the script -> tools/words.json"""
import wave,re,json,numpy as np,soundfile as sf
from pocketsphinx import Decoder
S="""If every NFL team became its actual name... who would survive? Philadelphia brings an army of Eagles. Baltimore brings so many Ravens... the sun disappears. Good luck finding the football. Pittsburgh builds an entire steel fortress. Unfortunately... it's lunchtime. Houston brings the entire state of Texas. And somehow... Dallas gets eliminated AGAIN. Buffalo unleashes a stampede. And Bills Mafia finally finds a table they haven't destroyed yet. Minnesota brings Vikings. Detroit brings Lions. At this point, the referee has officially resigned. But then... the entire stadium starts shaking. The New York Giants are back. And for the first time... they're looking UP. The Tennessee Titans. Actual ancient Titans. They make the Giants look like action figures. The Chargers try their lightning trick again. Tennessee catches it. And throws it right back. So that's it, right? Wrong. The New Orleans Saints have divine intervention. But while everyone's arguing about who's stronger... Baltimore just stole the trophy. So who's actually winning this battle?"""
W=S.split(); parts=[(i,p) for i,x in enumerate(W) for p in x.split('-')]; norm=lambda w:re.sub(r"[^a-z']","",w.lower())
w=wave.open('work/v5_16.wav'); pcm=w.readframes(w.getnframes())
d=Decoder(samprate=16000,loglevel='FATAL',beam=1e-80,wbeam=1e-60,pbeam=1e-80)
X={'nfl':'EH N EH F EH L','nfc':'EH N EH F S IY',"miami's":'M AY AE M IY Z','unleashes':'AH N L IY SH IH Z'}
for x in dict.fromkeys(norm(p) for _,p in parts):
    if d.lookup_word(x) is None: print('OOV',x); d.add_word(x,X[x],True)
d.set_align_text(' '.join(norm(p) for _,p in parts)); d.start_utt(); d.process_raw(pcm,full_utt=True); d.end_utt()
g=[s for s in d.seg() if not s.word.startswith(('<','['))]; assert len(g)==len(parts),(len(g),len(parts))
o=[dict(w=x,s=1e9,e=0) for x in W]
for (i,_),s in zip(parts,g): o[i]['s']=min(o[i]['s'],round(s.start_frame/100,3)); o[i]['e']=max(o[i]['e'],round((s.end_frame+1)/100,3))
json.dump(o,open('tools/words.json','w')); print(' '.join(f"{x['w']}[{x['s']:.2f}-{x['e']:.2f}]" for x in o))
v,_=sf.read('work/voice5.wav'); n=480; r=np.sqrt((v[:len(v)//n*n].reshape(-1,n)**2).mean(1)); q=r<10**(-45/20)
i=0;out=[]
while i<len(q):
    j=i
    while j<len(q) and q[j]: j+=1
    if j-i>=8: out.append(f'{i/100:.2f}-{j/100:.2f}')
    i=j+1
print('SIL',out)
