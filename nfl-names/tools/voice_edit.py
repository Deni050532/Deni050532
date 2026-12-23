#!/usr/bin/env python3
"""V3 narration: V1 performance (work/voice1.wav, words in work/timeline1.json) re-paced at its own pauses,
plus re-recorded lines (work/voice2.wav, voice3.wav, same voice). Writes work/voice.wav + work/timeline.json."""
import json, numpy as np, soundfile as sf
SR = 48000
mono = lambda p: (lambda v: v if v.ndim == 1 else v.mean(1))(sf.read(p)[0])
SRC = {1: mono('work/voice1.wav'), 2: mono('work/voice2.wav') * 10 ** (2.0 / 20), 3: mono('work/voice3.wav') * 10 ** (1.1 / 20)}
TEMPO = 1.045   # whole read a touch tighter; pauses keep their own length
W1 = json.load(open('work/timeline1.json'))['words']
for w in W1:
    if w['w'] == 'And' and 28 < w['s'] < 29: w['s'] = 28.76
W2 = [dict(w=w, s=s, e=e) for w, s, e in [('If', .0, .22), ('every', .26, .56), ('NFL', .6, 1.04), ('team', 1.08, 1.32), ('became', 1.34, 1.64), ('its', 1.7, 1.86), ('actual', 1.88, 2.34), ('name,', 2.38, 2.8), ('who', 3.12, 3.26), ('would', 3.26, 3.46), ('survive?', 3.5, 4.1),
    ('Be', 4.57, 4.74), ('honest...', 4.76, 5.32), ("who's", 5.61, 5.88), ('actually', 5.95, 6.42), ('winning', 6.46, 6.78), ('this', 6.8, 6.94), ('battle?', 6.96, 7.32)]]
W3 = json.load(open('tools/words3.json'))
# source, in, out, pause after
SEG = [(2, 0, 4.10, .22), (3, 0, 2.72, .18), (3, 3.30, 4.32, .42), (3, 4.62, 5.46, .62), (1, 10.18, 14.72, .40), (1, 14.91, 18.29, .38),
       (3, 5.94, 7.88, .18), (3, 8.16, 10.48, .30), (3, 10.90, 13.92, .55), (1, 25.09, 28.53, .42), (3, 14.34, 17.85, 2.35), (3, 18.28, 19.02, .65),
       (3, 19.55, 21.42, .22), (3, 21.64, 23.80, .55), (3, 24.20, 25.78, .35), (3, 26.08, 28.34, .38), (3, 28.76, 30.48, .35), (3, 30.70, 33.56, .75),
       (3, 34.00, 35.78, .28), (3, 36.26, 38.42, .65), (1, 51.40, 53.54, 1.35), (1, 57.70, 59.54, .65), (3, 38.82, 39.16, .40), (3, 39.52, 42.25, .16), (2, 4.47, 7.36, 0)]
import subprocess
def tempo(x):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={TEMPO}', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).astype(float)
out, words, t = [], [], 0.
for src, a, b, gap in SEG:
    x = SRC[src][int(a * SR):int(b * SR)].copy(); f = int(.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); x = tempo(x); L = len(x) / SR; k = L / (b - a)
    out += [x, np.zeros(int(gap * SR))]
    for w in {1: W1, 2: W2, 3: W3}[src]:
        m = (w['s'] + w['e']) / 2
        if a <= m <= b: words.append(dict(w=w['w'], s=round((max(w['s'], a) - a) * k + t, 3), e=round((min(w['e'], b) - a) * k + t, 3)))
    t += L + int(gap * SR) / SR
v = np.concatenate(out); sf.write('work/voice.wav', v, SR)
json.dump(dict(duration=len(v) / SR, words=words), open('work/timeline.json', 'w'), indent=0)
print(len(v) / SR, len(words)); print(' '.join(f"{w['w']}[{w['s']:.2f}]" for w in words))
