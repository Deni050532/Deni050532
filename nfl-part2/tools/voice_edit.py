#!/usr/bin/env python3
"""Part 2 narration: one take (work/voice5.wav, words in tools/words.json), original speed, only the pauses are re-cut.
Writes work/voice.wav + work/timeline.json."""
import json, numpy as np, soundfile as sf
SR = 48000
V = sf.read('work/voice5.wav')[0]; W4 = json.load(open('tools/words.json'))
# in, out, pause after
SEG = [(0, 2.78, .10), (3.08, 4.02, .2), (4.8, 7.39, .1), (8.0, 10.58, .2), (11.1, 12.36, .2), (12.95, 14.47, .42), (15.04, 17.78, .3), (18.26, 19.22, .22), (19.47, 20.24, .85), (20.82, 23.53, .12), (23.97, 27.08, .4), (27.56, 29.67, .1), (30.02, 33.52, .55), (33.96, 35.67, .08), (35.9, 37.48, .42), (37.94, 40.66, .35), (41.2, 41.78, .38), (42.28, 44.21, .28), (44.92, 47.22, .15), (47.77, 48.84, .28), (49.27, 50.22, .62), (50.79, 52.33, .28), (52.67, 54.53, .12), (54.74, 57.03, .18), (57.43, 59.38, .5), (59.79, 60.74, .32), (61.02, 62.63, .55), (62.97, 63.82, .2), (64.31, 64.98, .18), (65.34, 68.27, .1), (68.63, 71.06, .25), (71.36, 73.05, .75), (73.45, 75.4, .62)]
out, words, t = [], [], 0.
for a, b, gap in SEG:
    x = V[int(a * SR):int(b * SR)].copy(); f = int(.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); L = len(x) / SR
    out += [x, np.zeros(int(gap * SR))]
    for w in W4:
        if a <= (w['s'] + w['e']) / 2 <= b: words.append(dict(w=w['w'], s=round(max(w['s'], a) - a + t, 3), e=round(min(w['e'], b) - a + t, 3)))
    t += L + int(gap * SR) / SR
v = np.concatenate(out); N = 72 * SR; assert len(v) <= N, len(v) / SR; print('raw', len(v) / SR); v = np.concatenate([v, np.zeros(N - len(v))]); assert len(words) == len(W4), (len(words), len(W4)); sf.write('work/voice.wav', v, SR)
json.dump(dict(duration=len(v) / SR, words=words), open('work/timeline.json', 'w'), indent=0)
print(len(v) / SR, len(words)); print(' '.join(f"{w['w']}[{w['s']:.2f}]" for w in words))
