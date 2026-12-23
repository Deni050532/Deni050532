#!/usr/bin/env python3
"""Forced alignment of the exact script to the narration -> work/timeline.json (word start/end)."""
import json, re, wave
from pocketsphinx import Decoder
SCRIPT="""What if every NFL team became its actual name? Who would be the last one standing?
First of all, the Dolphins are in serious trouble. We're playing on grass.
Detroit brings an entire pride of lions. Chicago brings bears. And suddenly, the NFC North is a wildlife documentary.
Dallas shows up with cowboys. But Philadelphia sends an army of eagles. Good luck aiming at that.
Minnesota brings Vikings. Tampa Bay brings pirates. And somehow, we've turned football into a history lesson.
Then everybody hears something. The New York Jets. Actual fighter jets.
At this point, you're probably thinking it's over. But there's one massive problem. The New York Giants.
These guys are literally catching airplanes like footballs.
And just when the Giants start celebrating... Here come the Los Angeles Chargers.
Lightning strikes the tallest thing on the field. Game over. The Chargers finally win something.
But wait. Did we forget that the Saints might have divine intervention? Who's actually winning this battle?"""
words=SCRIPT.split()
norm=lambda w: re.sub(r"[^a-z']","",w.lower())
extra={'nfl':'EH N EH F EH L','nfc':'EH N EH F S IY'}
w=wave.open('work/v16.wav'); pcm=w.readframes(w.getnframes()); dur=w.getnframes()/16000
d=Decoder(samprate=16000,loglevel='FATAL',beam=1e-80,wbeam=1e-60,pbeam=1e-80)
for x in dict.fromkeys(map(norm,words)):
    if d.lookup_word(x) is None:
        print('OOV',x); d.add_word(x,extra[x],True)
d.set_align_text(' '.join(map(norm,words)))
d.start_utt(); d.process_raw(pcm,full_utt=True); d.end_utt()
seg=[s for s in d.seg() if not s.word.startswith(('<','['))]
assert len(seg)==len(words),(len(seg),len(words))
out=[dict(w=a,s=round(s.start_frame/100,3),e=round((s.end_frame+1)/100,3)) for a,s in zip(words,seg)]
json.dump(dict(duration=dur,words=out),open('work/timeline.json','w'),indent=0)
print(' '.join(f"{o['w']}[{o['s']:.2f}-{o['e']:.2f}]" for o in out))
