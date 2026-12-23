#!/usr/bin/env python3
"""V4 narration: one take (work/voice4.wav, words in tools/words4.json) re-paced at its own pauses.
Writes work/voice.wav + work/timeline.json."""
import json, subprocess, numpy as np, soundfile as sf
SR = 48000; TEMPO = 1.155
V = sf.read('work/voice4.wav')[0]; W4 = json.load(open('tools/words4.json'))
# in, out, pause after
SEG = [(0, 2.13, 0.1), (2.42, 3.9, 0.12), (4.18, 7.66, 0.2), (8.22, 11.06, 0.16), (11.27, 13.1, 0.45), (13.6, 15.2, 0.7), (15.6, 18.95, 0.12), (19.25, 21.03, 0.65), (21.36, 25.2, 0.3), (25.5, 27.34, 0.1), (27.6, 29.88, 0.35), (30.17, 33.09, 0.22), (33.42, 35.32, 0.1), (35.5, 37.32, 0.7), (37.62, 39.92, 0.25), (40.35, 42.44, 1.1), (42.65, 44.12, 0.3), (44.56, 45.22, 0.4), (45.68, 47.38, 0.15), (47.65, 49.52, 0.45), (49.91, 50.92, 0.35), (51.22, 51.63, 1.22), (51.63, 52.6, 0.35), (52.6, 54.55, 0.75), (54.88, 58.69, 0.25), (59.17, 59.95, 0.3), (60.32, 62.27, 1.25), (62.62, 64.68, 0.35), (65.15, 65.46, 0.5), (65.84, 69.02, 0.25), (69.48, 70.18, 0.08), (70.38, 72.05, 0)]
def tempo(x):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={TEMPO}:transients=crisp', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).astype(float)
out, words, t = [], [], 0.
for a, b, gap in SEG:
    x = V[int(a * SR):int(b * SR)].copy(); f = int(.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); x = tempo(x); L = len(x) / SR; k = L / (b - a)
    out += [x, np.zeros(int(gap * SR))]
    for w in W4:
        if a <= (w['s'] + w['e']) / 2 <= b: words.append(dict(w=w['w'], s=round((max(w['s'], a) - a) * k + t, 3), e=round((min(w['e'], b) - a) * k + t, 3)))
    t += L + int(gap * SR) / SR
v = np.concatenate(out); assert len(words) == len(W4), (len(words), len(W4)); sf.write('work/voice.wav', v, SR)
json.dump(dict(duration=len(v) / SR, words=words), open('work/timeline.json', 'w'), indent=0)
print(len(v) / SR, len(words)); print(' '.join(f"{w['w']}[{w['s']:.2f}]" for w in words))
