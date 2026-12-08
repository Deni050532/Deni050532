#!/usr/bin/env python3
"""Cinematic polish for the narration: rumble high-pass, warm low shelf,
presence lift, gentle compression and a short dark room reverb. Timing is untouched."""
import sys, numpy as np, soundfile as sf
from scipy import signal
x, sr = sf.read(sys.argv[1]); x = x.astype(np.float64)
def biquad_shelf(f0, gain_db, sr, kind, q=0.707):
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f0 / sr; al = np.sin(w) / (2 * q); c = np.cos(w)
    if kind == 'low':
        b = [A*((A+1)-(A-1)*c+2*np.sqrt(A)*al), 2*A*((A-1)-(A+1)*c), A*((A+1)-(A-1)*c-2*np.sqrt(A)*al)]
        a = [(A+1)+(A-1)*c+2*np.sqrt(A)*al, -2*((A-1)+(A+1)*c), (A+1)+(A-1)*c-2*np.sqrt(A)*al]
    else:  # peaking
        b = [1+al*A, -2*c, 1-al*A]; a = [1+al/A, -2*c, 1-al/A]
    return np.array(b)/a[0], np.array(a)/a[0]
b, a = signal.butter(2, 70, 'highpass', fs=sr); x = signal.lfilter(b, a, x)
b, a = biquad_shelf(160, 2.5, sr, 'low'); x = signal.lfilter(b, a, x)
b, a = biquad_shelf(3200, 1.5, sr, 'peak', q=0.9); x = signal.lfilter(b, a, x)
b, a = biquad_shelf(7500, -1.5, sr, 'peak', q=1.2); x = signal.lfilter(b, a, x)
# soft compression (RMS follower, 3:1 above -20 dBFS)
env = np.sqrt(signal.lfilter([0.002], [1, -0.998], x**2) + 1e-10)
db = 20*np.log10(env + 1e-9); thr = -20; over = np.maximum(0, db - thr)
gain = 10 ** (-(over - over/3) / 20); x = x * gain
# short dark reverb (exponential noise tail), ~9% wet
rng = np.random.default_rng(7); n = int(0.9*sr); t = np.arange(n)/sr
ir = rng.standard_normal(n) * np.exp(-t/0.22); b, a = signal.butter(2, 3000, fs=sr); ir = signal.lfilter(b, a, ir)
ir[:int(0.012*sr)] = 0; ir /= np.sqrt((ir**2).sum())
wet = signal.fftconvolve(x, ir)[:len(x)]
x = x + 0.09 * wet * (np.sqrt((x**2).mean()) / (np.sqrt((wet**2).mean()) + 1e-9))
x = x / np.abs(x).max() * 0.89
sf.write(sys.argv[2], x.astype(np.float32), sr, subtype='PCM_16')
print('voice polished', len(x)/sr)
