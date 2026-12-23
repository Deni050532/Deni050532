#!/usr/bin/env python3
"""V2 narration: V1 performance (work/voice1.wav, words in work/timeline1.json) re-paced at its own pauses,
plus the two new lines (work/voice2.wav, same voice). Writes work/voice.wav + work/timeline.json."""
import json, numpy as np, soundfile as sf
SR = 48000
mono = lambda p: (lambda v: v if v.ndim == 1 else v.mean(1))(sf.read(p)[0])
SRC = {1: mono('work/voice1.wav'), 2: mono('work/voice2.wav') * 10 ** (2.0 / 20)}
W1 = json.load(open('work/timeline1.json'))['words']
for w in W1:
    if w['w'] == 'And' and 28 < w['s'] < 29: w['s'] = 28.76
W2 = [dict(w=w, s=s, e=e) for w, s, e in [('If', .0, .22), ('every', .26, .56), ('NFL', .6, 1.04), ('team', 1.08, 1.32), ('became', 1.34, 1.64), ('its', 1.7, 1.86), ('actual', 1.88, 2.34), ('name,', 2.38, 2.8), ('who', 3.12, 3.26), ('would', 3.26, 3.46), ('survive?', 3.5, 4.1),
    ('Be', 4.57, 4.74), ('honest...', 4.76, 5.32), ("who's", 5.61, 5.88), ('actually', 5.95, 6.42), ('winning', 6.46, 6.78), ('this', 6.8, 6.94), ('battle?', 6.96, 7.32)]]
# source, in, out, pause after
SEG = [(2, 0, 4.10, .12), (1, 5.32, 9.285, .30), (1, 9.29, 9.93, .42), (1, 10.18, 14.72, .45), (1, 14.91, 18.29, .15), (1, 18.56, 23.39, .33), (1, 23.61, 24.79, .35),
       (1, 25.09, 28.53, .30), (1, 28.75, 31.80, .38), (1, 32.23, 33.66, .75), (1, 34.58, 36.0, .40), (1, 36.55, 38.17, 1.20), (1, 38.51, 43.2, .33), (1, 43.74, 45.32, .20),
       (1, 45.50, 48.66, .15), (1, 48.75, 50.92, .50), (1, 51.40, 53.54, .30), (1, 53.73, 56.24, .28), (1, 56.66, 57.34, .22), (1, 57.70, 59.54, .65), (1, 60.13, 60.46, .40), (1, 60.94, 63.80, .13), (2, 4.47, 7.36, 0)]
out, words, t = [], [], 0.
for src, a, b, gap in SEG:
    x = SRC[src][int(a * SR):int(b * SR)].copy(); f = int(.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    out += [x, np.zeros(int(gap * SR))]
    for w in (W1 if src == 1 else W2):
        m = (w['s'] + w['e']) / 2
        if a <= m <= b: words.append(dict(w=w['w'], s=round(max(w['s'], a) - a + t, 3), e=round(min(w['e'], b) - a + t, 3)))
    t += (b - a) + gap
v = np.concatenate(out); sf.write('work/voice.wav', v, SR)
json.dump(dict(duration=len(v) / SR, words=words), open('work/timeline.json', 'w'), indent=0)
print(len(v) / SR, len(words)); print(' '.join(f"{w['w']}[{w['s']:.2f}]" for w in words))
