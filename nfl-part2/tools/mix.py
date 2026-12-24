#!/usr/bin/env python3
"""Level-locked mix: music at 50 % (-6 dB) of the voice's gated RMS, SFX at 50 %
with peaks capped at 0.7x the voice peak. One linear gain per stem, then gentle ducking under the voice.
usage: python3 tools/mix.py voice.wav music.wav sfx.wav out.wav"""
import sys, numpy as np, soundfile as sf
from scipy import signal
SR = 48000
SFX_RATIO = 0.42   # effects about -8 dB under the voice
def load(p):
    x, sr = sf.read(p, always_2d=True)
    if sr != SR:
        x = signal.resample_poly(x, SR, sr, axis=0)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    return x
def gated_rms(x, rel_db=-30):
    m = x.mean(1); w = int(0.05 * SR); n = len(m) // w
    r = np.sqrt((m[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12)
    g = r[r > r.max() * 10 ** (rel_db / 20)]
    return np.sqrt((g ** 2).mean())
v, mu, fx = load(sys.argv[1]), load(sys.argv[2]), load(sys.argv[3])
N = max(len(v), len(mu), len(fx))
pad = lambda x: np.pad(x, ((0, N - len(x)), (0, 0)))
v, mu, fx = pad(v), pad(mu), pad(fx)
rv = gated_rms(v)
mu *= 0.42 * rv / gated_rms(mu)
fx *= SFX_RATIO * rv / gated_rms(fx)
cap = 0.7 * np.abs(v).max()
if np.abs(fx).max() > cap: fx *= cap / np.abs(fx).max()
db = lambda a: 20 * np.log10(a + 1e-12)
print(f"voice gated RMS {db(rv):.1f} dBFS | music {db(gated_rms(mu)) - db(rv):+.1f} dB vs voice | sfx {db(gated_rms(fx)) - db(rv):+.1f} dB vs voice | sfx peak/voice peak {np.abs(fx).max()/np.abs(v).max():.2f}")
# ducking: bed breathes down under the narrator and back up in the pauses
w = int(.02 * SR); e = np.abs(v.mean(1)); e = np.sqrt(signal.fftconvolve(e ** 2, np.ones(w) / w, 'same').clip(0)); on = (e > rv * .16).astype(float)
k = np.hanning(int(.26 * SR)); on = np.clip(signal.fftconvolve(on, k / k.sum(), 'same') * 1.6, 0, 1)
mu *= (1.45 - .62 * on)[:, None]; fx *= (1.35 - .5 * on)[:, None]
mix = v + mu + fx
sf.write(sys.argv[4], mix.astype(np.float32), SR, subtype='FLOAT')
print('mix peak', np.abs(mix).max())
