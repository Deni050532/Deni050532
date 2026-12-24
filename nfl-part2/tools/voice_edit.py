#!/usr/bin/env python3
"""Part 2 narration: one take (work/voice6.wav, words in tools/words.json), original speed, only the pauses are re-cut.
Writes work/voice.wav + work/timeline.json."""
import json, numpy as np, soundfile as sf
SR = 48000
V = sf.read('work/voice6.wav')[0]; W4 = json.load(open('tools/words.json'))
# in, out, pause after
SEG = [(0, 2.78, .12), (3.03, 4.09, .2), (4.67, 5.45, .28),
       (6.09, 9.13, .55), (9.6, 10.62, .9), (10.97, 13.45, 3.15),
       (13.99, 16.66, .4), (17.0, 18.55, .75), (18.93, 20.68, 1.85),
       (21.1, 23.74, 1.25), (24.05, 25.39, .95),
       (25.85, 29.56, .4), (29.98, 31.9, 1.0),
       (32.26, 34.34, .25), (34.66, 36.48, .22), (36.79, 37.94, .8),
       (38.33, 41.44, 2.05), (41.71, 42.24, 1.3), (42.55, 44.42, 1.05), (44.69, 47.88, 1.7),
       (48.15, 49.5, .3), (49.93, 52.2, 1.9),
       (52.48, 55.32, .85), (55.49, 57.27, 1.75),
       (57.55, 58.3, .22), (58.52, 60.4, 2.0)]
out, words, t = [], [], 0.
for a, b, gap in SEG:
    x = V[int(a * SR):int(b * SR)].copy(); f = int(.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); L = len(x) / SR
    out += [x, np.zeros(int(gap * SR))]
    for w in W4:
        if a <= (w['s'] + w['e']) / 2 <= b: words.append(dict(w=w['w'], s=round(max(w['s'], a) - a + t, 3), e=round(min(w['e'], b) - a + t, 3)))
    t += L + int(gap * SR) / SR
v = np.concatenate(out); N = int(77.6 * SR); assert len(v) <= N, len(v) / SR; print('raw', len(v) / SR); v = np.concatenate([v, np.zeros(N - len(v))]); assert len(words) == len(W4), (len(words), len(W4)); sf.write('work/voice.wav', v, SR)
json.dump(dict(duration=len(v) / SR, words=words), open('work/timeline.json', 'w'), indent=0)
print(len(v) / SR, len(words)); print(' '.join(f"{w['w']}[{w['s']:.2f}]" for w in words))
