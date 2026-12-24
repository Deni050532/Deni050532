#!/usr/bin/env python3
"""Part 2 narration take (work/voice6.wav): forced alignment of the script -> tools/words.json"""
import wave,re,json,numpy as np,soundfile as sf
from pocketsphinx import Decoder
S="""If every NFL team became its actual name... who would survive? Part two. The Bengals see one buffalo and think it's dinner. Unfortunately, Buffalo brought the entire Bills Mafia. The Raiders try to steal Denver's horses. There's just one problem. Nobody told the Broncos. The Rams challenge the Texans to a headbutt. The stadium loses. Jacksonville and Carolina spend ten minutes trying to ambush each other. Neither sees Buffalo coming. The Eagles control the sky. But Baltimore isn't even fighting. They're watching the trophy. The Giants thought they were the biggest things on the field. Then... the Tennessee Titans showed up. And suddenly, the Giants didn't look so giant anymore. But how do you beat a Titan? Apparently, you call in the Saints. And while everybody's arguing about who's stronger... Baltimore just stole the trophy. Be honest. Who actually wins this battle?"""
W=S.split(); parts=[(i,p) for i,x in enumerate(W) for p in x.split('-')]; norm=lambda w:re.sub(r"[^a-z']","",w.lower())
w=wave.open('work/v6_16.wav'); pcm=w.readframes(w.getnframes())
d=Decoder(samprate=16000,loglevel='FATAL',beam=1e-80,wbeam=1e-60,pbeam=1e-80)
X={'bengals':'B EH NG G AH L Z','headbutt':'HH EH D B AH T','raiders':'R EY D ER Z','broncos':'B R AA NG K OW Z','texans':'T EH K S AH N Z',"denver's":'D EH N V ER Z',"everybody's":'EH V R IY B AA D IY Z',"there's":'DH EH R Z','nfl':'EH N EH F EH L','nfc':'EH N EH F S IY',"miami's":'M AY AE M IY Z','unleashes':'AH N L IY SH IH Z'}
for x in dict.fromkeys(norm(p) for _,p in parts):
    if d.lookup_word(x) is None: print('OOV',x); d.add_word(x,X[x],True)
d.set_align_text(' '.join(norm(p) for _,p in parts)); d.start_utt(); d.process_raw(pcm,full_utt=True); d.end_utt()
g=[s for s in d.seg() if not s.word.startswith(('<','['))]; assert len(g)==len(parts),(len(g),len(parts))
o=[dict(w=x,s=1e9,e=0) for x in W]
for (i,_),s in zip(parts,g): o[i]['s']=min(o[i]['s'],round(s.start_frame/100,3)); o[i]['e']=max(o[i]['e'],round((s.end_frame+1)/100,3))
json.dump(o,open('tools/words.json','w')); print(' '.join(f"{x['w']}[{x['s']:.2f}-{x['e']:.2f}]" for x in o))
v,_=sf.read('work/voice6.wav'); n=480; r=np.sqrt((v[:len(v)//n*n].reshape(-1,n)**2).mean(1)); q=r<10**(-45/20)
i=0;out=[]
while i<len(q):
    j=i
    while j<len(q) and q[j]: j+=1
    if j-i>=8: out.append(f'{i/100:.2f}-{j/100:.2f}')
    i=j+1
print('SIL',out)
