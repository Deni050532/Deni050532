#!/usr/bin/env python3
"""Original score + sound design, synthesized from scratch and cued to the
narration timeline. Writes work/music.wav and work/sfx.wav (48 kHz stereo).
All themes, chord progressions and sounds here are original.
usage: python3 tools/audio.py work/timeline.json work
"""
import json, sys
import numpy as np
from scipy import signal
import soundfile as sf

SR = 48000
tl = json.load(open(sys.argv[1])); OUT = sys.argv[2]
DUR = tl['duration']; N = int(DUR * SR) + SR
rng = np.random.default_rng(1234)

def _strip(w): return w.rstrip('.,?!…').rstrip('.')
def ws(w, n=1):
    c = 0
    for x in tl['words']:
        if x['w'] == w or _strip(x['w']) == w:
            c += 1
            if c == n: return x['s']
    raise KeyError((w, n))
def we(w, n=1):
    c = 0
    for x in tl['words']:
        if x['w'] == w or _strip(x['w']) == w:
            c += 1
            if c == n: return x['e']
    raise KeyError((w, n))

# ---- cue times (mirror web/scenes.js) ----
tSnap = ws('snapped') + 0.04
c1 = ws('Imagine') - 0.12; c2 = ws('But') - 0.08; c3 = ws('And') - 0.06; c4 = ws('Doctor') - 0.1
c5 = ws('But', 2) - 0.1; c6 = ws('Shuri') - 0.14; c7 = ws('But', 3) - 0.1; c8 = ws('But', 4) - 0.12
c9 = ws('Instead') - 0.1; tSnap2 = ws('back') + 0.02; c10 = ws('Would') - 0.45
tIron = ws('Iron') - 0.08; tCap = ws('Captain') - 0.08; tThor = ws('Thor') - 0.08; tHulk = ws('Hulk') - 0.1; tTurn = ws('turn') + 0.05
tSurv = ws('survives'); tHands = ws('left') - 0.1; tMentor = ws('mentor')
tStr = ws('Doctor') - 0.06; tPan = ws('Black') - 0.08; tWit = ws('Scarlet') - 0.08; tSpi = ws('Spider-Man', 2) - 0.25; tBec = ws('become') - 0.05
tStark = ws('Stark'); tWho = ws('who'); tTime = ws('time'); tAns = ws('The') - 0.1; tSurp = ws('surprise')
tShuri = ws('Shuri'); tHank = ws('Hank'); tTog = ws('Together') - 0.1; tUnlock = ws('unlock'); tQR = ws('Quantum'); tRev = ws('reverse')
tChg = ws('changes'); tFace = ws('Thanos', 2) - 0.1; tSW = ws('Scarlet', 2); tDS = ws('Doctor', 2); tTogether = ws('together.')
tRem = ws('Remember,') - 0.1; tThis = ws('This') - 0.1; tNever = ws('never'); tReach = ws('reach'); tGaunt = ws('Gauntlet.')
tSac = ws('ultimate') - 0.1; tImag = ws('Imagine', 2) - 0.1; tWear = ws('wearing'); tGt = ws('Gauntlet.', 2)
tPeter = ws('Peter', 3) - 0.1; tSacs = ws('sacrifices'); tBring = ws('bring') - 0.05; tUni = ws('universe...')
tKneel = ws('of', 4) + 0.1; tHeart = ws('heartbreaking?'); tClose = tHeart - 0.1
hit = tTogether + 0.25

music = np.zeros((N, 2)); sfx = np.zeros((N, 2))
def put(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N: return
    if x.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        x = np.stack([x * l * 1.414, x * r * 1.414], 1)
    n = min(len(x), N - i)
    if i < 0: x = x[-i:]; n = min(len(x), N); i = 0
    buf[i:i + n] += x[:n] * gain

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def env_adsr(n, a, d, s, r, sr=SR):
    a, d, r = int(a * sr), int(d * sr), int(r * sr)
    e = np.full(n, s, float)
    e[:a] = np.linspace(0, 1, a) if a else e[:a]
    if d: e[a:a + d] = np.linspace(1, s, min(d, max(0, n - a)))[:len(e[a:a + d])]
    if r and n > r: e[-r:] *= np.linspace(1, 0, r)
    return e
def lp(x, f, o=2): b, a = signal.butter(o, min(f, SR / 2 - 100), 'low', fs=SR); return signal.lfilter(b, a, x, axis=0)
def hp(x, f, o=2): b, a = signal.butter(o, f, 'high', fs=SR); return signal.lfilter(b, a, x, axis=0)
def bp(x, f1, f2, o=2): b, a = signal.butter(o, [f1, f2], 'band', fs=SR); return signal.lfilter(b, a, x, axis=0)
def noise(n): return rng.standard_normal(n)
def saw(f, n, ph=0.0, vib=0.0, vr=5.0):
    t = np.arange(n) / SR
    fr = f * (1 + vib * np.sin(2 * np.pi * vr * t + ph * 7))
    p = np.cumsum(fr) / SR + ph
    return 2 * (p % 1) - 1
def sine_sweep(f0, f1, n, curve=3.0):
    k = np.linspace(0, 1, n); f = f1 + (f0 - f1) * np.exp(-curve * k * 5) if f1 < f0 else f0 + (f1 - f0) * k ** curve
    return np.sin(2 * np.pi * np.cumsum(f) / SR)

def reverb(x, secs=2.6, damp=4000, seed=3, pre=0.02):
    r = np.random.default_rng(seed); n = int(secs * SR); t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for c in range(2):
        v = r.standard_normal(n) * np.exp(-t * 6.9 / secs)
        v = lp(v, damp); v[:int(pre * SR)] = 0; ir[:, c] = v / np.sqrt((v ** 2).sum())
    out = np.zeros_like(x)
    for c in range(2): out[:, c] = signal.fftconvolve(x[:, c], ir[:, c])[:len(x)]
    return out

# ================== MUSIC ==================
CH = {
    'Dm': [50, 53, 57, 62, 65, 69], 'Bb': [50, 53, 58, 62, 65, 70], 'Gm': [50, 55, 58, 62, 67, 70],
    'A': [49, 52, 57, 61, 64, 69], 'F': [48, 53, 57, 60, 65, 69], 'C': [48, 52, 55, 60, 64, 67],
    'D': [50, 54, 57, 62, 66, 69], 'Gsus': [50, 55, 60, 62, 67, 72],
}
ROOT = {'Dm': 38, 'Bb': 34, 'Gm': 31, 'A': 33, 'F': 29, 'C': 36, 'D': 38, 'Gsus': 31}

pads = np.zeros((N, 2)); bass = np.zeros((N, 2)); perc = np.zeros((N, 2)); keys = np.zeros((N, 2)); lead = np.zeros((N, 2))
def pad(chord, t0, t1, gain=0.12, att=0.8, rel=1.4, bright=2600, voices=5, top=6):
    n = int((t1 - t0 + rel) * SR)
    out = np.zeros((n, 2))
    for k, m in enumerate(CH[chord][:top]):
        for v in range(voices):
            det = (v - (voices - 1) / 2) * 0.006
            x = saw(mtof(m) * (1 + det), n, ph=rng.random(), vib=0.003, vr=4.5 + v * 0.3)
            pan = ((v / (voices - 1)) - 0.5) * 1.4
            out[:, 0] += x * np.cos((pan + 1) * np.pi / 4); out[:, 1] += x * np.sin((pan + 1) * np.pi / 4)
    out = lp(out, bright, 2)
    e = env_adsr(n, att, 0.1, 1.0, rel)
    put(pads, out * e[:, None] / (voices * 3), t0, gain)
def bass_note(m, t, dur, gain=0.35):
    n = int((dur + 0.2) * SR); tt = np.arange(n) / SR
    f = mtof(m)
    x = np.sin(2 * np.pi * f * tt) + 0.35 * lp(saw(f, n), 500)
    e = np.exp(-tt / (dur * 0.7)) * np.minimum(1, tt / 0.004)
    put(bass, x * e, t, gain)
def taiko(t, gain=0.8, f0=95, f1=48, dec=0.5, pan=0.0):
    n = int(1.2 * SR); tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt * 25)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / dec)
    x += lp(noise(n), 1200) * np.exp(-tt / 0.03) * 0.5
    put(perc, x, t, gain, pan)
def snare(t, gain=0.3):
    n = int(0.4 * SR); tt = np.arange(n) / SR
    x = bp(noise(n), 400, 5000) * np.exp(-tt / 0.08) + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.05) * 0.6
    put(perc, x, t, gain)
def braam(t, gain=0.5, notes=(26, 38, 45, 50), dur=3.2):
    n = int(dur * SR); tt = np.arange(n) / SR
    x = sum(saw(mtof(m) * (1 + d), n, ph=rng.random()) for m in notes for d in (-0.004, 0, 0.005))
    x = np.tanh(x * 0.6)
    bright, dark = lp(x, 2200), lp(x, 260)
    mixk = np.exp(-tt / 0.45)
    y = (bright * mixk + dark * (1 - mixk)) * np.minimum(1, tt / 0.03) * np.exp(-tt / (dur * 0.45))
    put(perc, np.stack([y, np.roll(y, 240)], 1) / len(notes), t, gain)
def boom(buf, t, gain=0.9, f0=70, f1=28, dec=1.8):
    n = int((dec * 2.5) * SR); tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt * 4)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / dec) * np.minimum(1, tt / 0.005)
    x += lp(noise(n), 300) * np.exp(-tt / 0.4) * 0.6
    put(buf, x, t, gain)
def piano(m, t, dur=2.5, gain=0.3):
    n = int((dur + 1.5) * SR); tt = np.arange(n) / SR; f = mtof(m)
    x = np.zeros(n)
    for k in range(1, 12):
        fk = k * f * np.sqrt(1 + 0.0004 * k * k)
        if fk > 12000: break
        x += np.sin(2 * np.pi * fk * tt + rng.random()) * (1 / k ** 1.3) * np.exp(-tt * (0.6 + 0.45 * k) / max(0.6, dur / 2.5))
    x += lp(noise(n), 3000) * np.exp(-tt / 0.006) * 0.08
    x *= np.minimum(1, tt / 0.003)
    rel = np.ones(n); rr = int(dur * SR)
    if rr < n: rel[rr:] = np.exp(-(tt[rr:] - dur) / 0.25)
    put(keys, x * rel, t, gain, pan=(m - 62) / 30)
def choir(chord, t0, t1, gain=0.08):
    n = int((t1 - t0 + 1.5) * SR)
    out = np.zeros(n)
    for m in CH[chord][1:5]:
        for d in (-0.005, 0.0, 0.006):
            out += saw(mtof(m + 12) * (1 + d), n, ph=rng.random(), vib=0.006, vr=5.2)
    y = bp(out, 650, 900) * 1.0 + bp(out, 1050, 1300) * 0.6 + bp(out, 2500, 3000) * 0.25
    y *= env_adsr(n, 1.2, 0.1, 1, 1.5)
    put(lead, np.stack([y, np.roll(y, 480)], 1) / 12, t0, gain)
def arp_note(m, t, gain=0.08, dec=0.16):
    n = int(0.5 * SR); tt = np.arange(n) / SR
    x = np.sign(np.sin(2 * np.pi * mtof(m) * tt)) * 0.6 + np.sin(2 * np.pi * mtof(m) * tt)
    x = lp(x, 2600) * np.exp(-tt / dec) * np.minimum(1, tt / 0.002)
    put(lead, x, t, gain, pan=np.sin(t * 3) * 0.6)
def riser(buf, t_end, dur, gain=0.35, f0=200, f1=2400):
    n = int(dur * SR); k = np.linspace(0, 1, n)
    x = bp(noise(n), 300, 9000) * k ** 2.2 * 0.7
    x += np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * k ** 2) / SR) * k ** 2 * 0.25
    put(buf, x, t_end - dur, gain)

# --- A: hook ---
pad('Dm', 0, tSnap + 0.2, 0.10, att=0.05, bright=1200, top=3)
riser(music, tSnap, 1.25, 0.32)
braam(tSnap, 0.9); boom(perc, tSnap, 1.0); taiko(tSnap, 0.9)
pad('Dm', tSnap + 0.1, c1 + 0.3, 0.09, att=0.6, bright=1500)
# --- B: dust / survivors ---
prog = [(c1, tCap, 'Dm'), (tCap, tThor, 'Bb'), (tThor, tHulk, 'Gm'), (tHulk, c2, 'A'), (c2, c3, 'Dm'),
        (c3, tHands, 'Bb'), (tHands, c4, 'Gm'), (c4, tPan, 'Dm'), (tPan, tWit, 'F'), (tWit, tSpi, 'C'), (tSpi, tBec, 'Bb'), (tBec, c5, 'F')]
for a, b, ch in prog:
    g = 0.11 if a < c3 or a >= c4 else 0.08
    pad(ch, a, b, g, att=0.5 if a > c1 else 0.2, bright=2200 if a >= tBec else 1800)
BPM = 92; e8 = 60 / BPM / 2
def ostinato(t0, t1, chords, gain=0.3, pattern=(1, 0.6, 0.8, 0.6, 1, 0.6, 0.8, 0.9)):
    t = t0; i = 0
    while t < t1:
        ch = next((c for a, b, c in chords if a <= t < b), chords[-1][2])
        bass_note(ROOT[ch] + 12, t, e8 * 0.9, gain * pattern[i % len(pattern)])
        t += e8; i += 1
ostinato(c1, c3 - 0.1, prog)
ostinato(c4, c5 - 0.2, prog, 0.28)
for t in [c1, tIron, tCap, tThor, tHulk, c2, c4, tPan, tWit]: taiko(t, 0.45, pan=0.2 * np.sin(t))
taiko(tTurn, 0.7); boom(perc, tTurn + 0.1, 0.5)
braam(tSurv, 0.45, notes=(38, 45, 50)); taiko(tSpi + 0.32, 0.8)
piano(62, tHands + 0.2, 1.6, 0.22); piano(57, tHands + 1.0, 1.4, 0.18); piano(53, tMentor - 0.1, 2.2, 0.22); piano(50, tMentor + 0.6, 2.5, 0.2)
choir('F', tBec, c5, 0.1)
for i, t in enumerate(np.arange(tBec, c5, e8 * 2)): taiko(t, 0.25 + 0.05 * i, f0=110, f1=60, dec=0.3)
# --- C: the question ---
pad('Dm', c5, tAns + 0.5, 0.07, att=0.3, bright=900, top=3)
boom(perc, c5 + 0.05, 0.6)
n = int((c6 - c5) * SR); tt = np.arange(n) / SR
drone = (np.sin(2 * np.pi * mtof(26) * tt) * 0.6 + lp(saw(mtof(38), n), 220) * 0.4) * np.minimum(1, tt / 1.0)
put(music, drone, c5, 0.22)
trem = np.sin(2 * np.pi * mtof(76) * tt) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 7 * tt))) * np.minimum(1, tt / 2) * (tt < (tAns - c5))
put(music, lp(trem, 3000), c5, 0.025)
t = tWho; k = 0
while t < tAns:
    m = 1 if t < tTime else -1
    nn = int(0.06 * SR); x = bp(noise(nn), 2500 if k % 2 else 1800, 6000) * np.exp(-np.arange(nn) / SR / 0.008)
    put(perc, x, t, 0.35); k += 1
    t += 0.5 if m > 0 else max(0.12, 0.5 - (t - tTime) * 0.4)
riser(music, c6, 1.1, 0.3)
# --- D: the lab ---
labprog = [(c6, tTog, 'Dm'), (tTog, tQR, 'Bb'), (tQR, tRev, 'F'), (tRev, c7, 'C')]
for a, b, ch in labprog: pad(ch, a, b, 0.09, att=0.3, bright=2400)
taiko(c6, 0.7); boom(perc, c6, 0.4)
ARP = {'Dm': [62, 65, 69, 76], 'Bb': [58, 62, 65, 74], 'F': [60, 65, 69, 77], 'C': [60, 64, 67, 76]}
s16 = 60 / 104 / 4; t = c6 + 0.1; i = 0
while t < c7 - 0.3:
    ch = next(c for a, b, c in labprog if a <= t < b)
    arp_note(ARP[ch][[0, 1, 2, 3, 2, 1][i % 6]] + (12 if t > tRev else 0), t, 0.07 + 0.05 * min(1, (t - c6) / 6))
    t += s16; i += 1
ostinato(tTog, c7 - 0.3, labprog, 0.22, pattern=(1, 0.5, 0.7, 0.5))
riser(music, c7, 1.6, 0.4)
# --- E: the fight ---
fight = [(c7, tFace, 'Dm'), (tFace, tSW, 'Bb'), (tSW, tDS, 'Gm'), (tDS, tRem, 'A'), (tRem, tThis, 'Dm'), (tThis, tNever, 'Bb'), (tNever, c8, 'A')]
for a, b, ch in fight: pad(ch, a, b, 0.11, att=0.15, bright=2600)
choir('Dm', tRem, tThis + 0.3, 0.12)
braam(c7, 0.6); boom(perc, c7, 0.55); braam(tChg, 0.8); boom(perc, tChg, 0.8)
braam(hit, 0.65); boom(perc, hit, 0.7); braam(tRem, 0.55, notes=(38, 45, 50)); braam(tGaunt, 0.7)
BPMf = 96; b8 = 60 / BPMf / 2
patt = [1, 0, 0.5, 0.8, 0, 0.6, 1, 0.4, 0.9, 0, 0.5, 0.8, 0, 0.6, 1, 0.7]
t = tChg + 0.4; i = 0
while t < c8 - 0.25:
    v = patt[i % 16]
    if v: taiko(t, 0.34 * v, f0=100 + 20 * (i % 3), pan=0.3 * np.sin(i))
    if i % 4 == 2: snare(t, 0.16)
    t += b8; i += 1
ostinato(tFace, c8 - 0.3, fight, 0.24)
riser(music, c8 - 0.1, 1.2, 0.25)
# --- F: the sacrifice (quiet, emotional) ---
pad('Dm', c8, tSac, 0.06, att=1.0, bright=1300, voices=4)
pad('Bb', tSac, tImag, 0.06, att=0.8, bright=1300, voices=4)
pad('Gm', tImag, c9, 0.08, att=0.8, bright=1700, voices=4)
theme = [(69, 0.75), (65, 0.75), (64, 0.75), (62, 1.5), (64, 0.5), (65, 0.5), (67, 0.75), (69, 1.8)]
t = c8 + 0.5
for m, d in theme:
    piano(m, t, d * 1.6, 0.2); t += d
for k, m in enumerate([50, 45, 46, 43]): piano(m - 12 + 12, c8 + 0.5 + k * 1.6, 2.4, 0.12)
# --- G: build to the snap ---
for a, b, ch in [(c9, c9 + 1.3, 'Bb'), (c9 + 1.3, c9 + 2.6, 'F'), (c9 + 2.6, tPeter, 'C'), (tPeter, tBring, 'Dm'), (tBring, tSnap2, 'A')]:
    pad(ch, a, b, 0.1 + 0.04 * (a > tPeter), att=0.4, bright=2000 + 1200 * (a > tPeter))
choir('Dm', tPeter, tSnap2, 0.14)
for k, m in enumerate([58, 57, 55, 57]): piano(m, c9 + 0.2 + k * 1.05, 1.6, 0.17)
t = tPeter; i = 0
while t < tSnap2 - 0.05:
    taiko(t, 0.2 + 0.5 * (t - tPeter) / (tSnap2 - tPeter), f0=120, f1=70, dec=0.25)
    t += max(0.07, 0.34 - (t - tPeter) * 0.1); i += 1
riser(music, tSnap2, 2.4, 0.45)
braam(tSnap2, 1.0); boom(perc, tSnap2, 1.1, dec=2.4)
# --- I: resolution ---
res = [(c10, c10 + 1.4, 'Bb'), (c10 + 1.4, tKneel + 0.6, 'F'), (tKneel + 0.6, tClose + 0.4, 'C'), (tClose + 0.4, tHeart - 0.1, 'Gsus'), (tHeart - 0.1, DUR + 0.5, 'D')]
for a, b, ch in res: pad(ch, a, b, 0.11, att=0.9, bright=2400, rel=2.0)
choir('D', tHeart - 0.1, DUR, 0.11)
endtheme = [(66, 0.8), (64, 0.8), (62, 0.8), (57, 1.2), (59, 0.6), (62, 0.6), (64, 0.8), (66, 2.4)]
t = c10 + 0.6
for m, d in endtheme: piano(m, t, d * 1.5, 0.2); t += d
boom(perc, tHeart - 0.1, 0.5, f0=60, f1=32, dec=2.5); piano(50, tHeart - 0.1, 4, 0.2); piano(57, tHeart - 0.05, 4, 0.15)

# assemble music
mus = pads + bass * 1.0 + perc + keys + lead
mus = mus + reverb(pads * 0.6 + keys * 0.9 + lead * 0.8 + perc * 0.25, 2.8, 4500) * 0.55
# silence after the snap (ringing tone only), then fade in resolution handled by pads
k0, k1 = int((tSnap2 + 0.9) * SR), int((c10 + 0.2) * SR)
gate = np.ones(N); gate[k0:k1] = 0.08; gate = signal.lfilter([0.0006], [1, -0.9994], gate)
mus *= gate[:, None]
# carve a little room for the voice (static EQ, not ducking)
b, a = signal.iirpeak(2200, 0.6, fs=SR)
mus = mus - 0.35 * signal.lfilter(b, a, mus, axis=0)
fade = np.ones(N); fe = int(DUR * SR); fade[fe - int(1.2 * SR):fe] = np.linspace(1, 0, int(1.2 * SR)); fade[fe:] = 0
mus *= fade[:, None]

# ================== SFX ==================
def whoosh(t, dur=0.6, gain=0.4, f0=400, f1=3000, pan=0.0):
    n = int(dur * SR); k = np.linspace(0, 1, n)
    x = noise(n)
    lo = bp(x, max(60, f0 * 0.6), min(SR / 2 - 500, f0 * 1.6), 1)
    hi = bp(x, max(60, f1 * 0.6), min(SR / 2 - 500, f1 * 1.6), 1)
    m = np.sin(np.pi * k * 0.5) ** 2
    out = lo * (1 - m) + hi * m
    e = np.sin(np.pi * k) ** 1.5
    put(sfx, lp(out * e, 6000), t - dur * 0.5, gain, pan)
def click_snap(t, gain=0.7):
    n = int(0.08 * SR); tt = np.arange(n) / SR
    x = bp(noise(n), 1800, 7000) * np.exp(-tt / 0.006) + np.sin(2 * np.pi * 1400 * tt) * np.exp(-tt / 0.01) * 0.5
    put(sfx, x, t, gain)
def dust_hiss(t, dur=1.6, gain=0.25, pan=0.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    # soft ash/sand trickle: sparse dark grains, no steady hiss bed (that read as noise)
    grains = np.zeros(n)
    for _ in range(int(dur * 320)):
        p = rng.integers(0, n - 600); L = rng.integers(120, 600)
        grains[p:p + L] += rng.standard_normal(L) * np.hanning(L) * rng.random()
    x = bp(grains, 900, 4500) * np.sin(np.pi * np.minimum(1, tt / dur)) ** 0.7
    put(sfx, x, t, gain * 0.55, pan)
def shimmer(t, dur=1.4, gain=0.2, base=1200, pan=0.0):
    n = int(dur * SR); tt = np.arange(n) / SR; x = np.zeros(n)
    for _ in range(26):
        f = base * (1 + rng.random() * 3); st = rng.random() * dur * 0.7
        m = tt >= st; a = tt[m] - st
        x[m] += np.sin(2 * np.pi * f * a * (1 + 0.02 * a)) * np.exp(-a / 0.25) * 0.3
    x *= np.sin(np.pi * tt / dur) ** 0.5
    put(sfx, x, t, gain, pan)
def crackle(t, dur=1.0, gain=0.25, dens=400, pan=0.0, hi=True):
    n = int(dur * SR); x = np.zeros(n)
    idx = rng.integers(0, n - 50, int(dens * dur * 0.5))
    for i in idx: x[i:i + 30] += rng.standard_normal(30) * np.exp(-np.arange(30) / 6) * rng.random()
    x = bp(x, 1200, 5000) if hi else lp(x, 3000)
    x *= np.sin(np.pi * np.arange(n) / n) ** 0.4
    put(sfx, x, t, gain * 0.6, pan)
def zap(t, dur=0.5, gain=0.3, pan=0.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    buzz = np.sign(np.sin(2 * np.pi * (90 + 40 * np.sin(2 * np.pi * 13 * tt)) * tt)) * 0.3
    x = (bp(noise(n), 1200, 5000) * (rng.random(n) > 0.6) + lp(buzz, 3000)) * np.exp(-tt / (dur * 0.4))
    put(sfx, x, t, gain, pan)
def thunder(t, gain=0.5):
    n = int(3.0 * SR); tt = np.arange(n) / SR
    x = lp(noise(n), 400) * (np.exp(-tt / 0.9) + 0.6 * np.exp(-((tt - 0.4) ** 2) / 0.05)) + bp(noise(n), 1500, 6000) * np.exp(-tt / 0.05) * 0.5
    put(sfx, x, t, gain)
def clank(t, gain=0.35, f=420, pan=0.0):
    n = int(1.2 * SR); tt = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * r * tt) * np.exp(-tt / (0.5 / r)) * a for r, a in [(1, 1), (2.76, 0.6), (5.4, 0.4), (8.9, 0.25)])
    x += lp(noise(n), 4000) * np.exp(-tt / 0.01) * 0.6
    put(sfx, x, t, gain, pan)
def blip(t, f=1800, gain=0.12, pan=0.0):
    n = int(0.12 * SR); tt = np.arange(n) / SR
    put(sfx, np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.03), t, gain, pan)
def glitch(t, dur=0.45, gain=0.25):
    n = int(dur * SR); x = np.zeros(n); i = 0
    while i < n:
        L = int(rng.integers(400, 2400)); kind = rng.integers(0, 3)
        seg = (np.sign(np.sin(2 * np.pi * rng.integers(200, 1600) * np.arange(L) / SR)) if kind == 0 else
               rng.standard_normal(L) if kind == 1 else np.zeros(L)) * rng.random()
        x[i:i + L] = seg[:len(x[i:i + L])]; i += L
    put(sfx, lp(x, 7000), t, gain)
def whoom(t, dur=1.8, gain=0.45, up=True):
    n = int(dur * SR); k = np.linspace(0, 1, n)
    f = 40 + 120 * (k if up else 1 - k)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.8 + lp(noise(n), 800) * 0.5
    put(sfx, x * np.sin(np.pi * k) ** 0.8, t, gain)
def chime(t, m, gain=0.22, pan=0.0):
    n = int(2.4 * SR); tt = np.arange(n) / SR; f = mtof(m)
    x = sum(np.sin(2 * np.pi * f * r * tt) * np.exp(-tt / (1.4 / r)) * a for r, a in [(1, 1), (2.0, 0.4), (3.01, 0.25), (4.2, 0.15)])
    put(sfx, x * np.minimum(1, tt / 0.002), t, gain, pan)
def heartbeat(t, gain=0.5):
    for d, a in [(0, 1), (0.28, 0.7)]:
        n = int(0.4 * SR); tt = np.arange(n) / SR
        put(sfx, np.sin(2 * np.pi * (55 + 30 * np.exp(-tt * 30)) * tt) * np.exp(-tt / 0.12) * a, t + d, gain)
def hum(t0, t1, f=55, gain=0.12, wob=0.8):
    n = int((t1 - t0) * SR); tt = np.arange(n) / SR
    x = (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 2.01 * tt) + 0.2 * np.sin(2 * np.pi * f * 3.02 * tt)) * (0.7 + 0.3 * np.sin(2 * np.pi * wob * tt))
    x *= np.minimum(1, tt / 0.3) * np.minimum(1, (tt[-1] - tt) / 0.4)
    put(sfx, x, t0, gain)
def impact(t, gain=0.7):
    boom(sfx, t, gain * 0.9); n = int(0.5 * SR); tt = np.arange(n) / SR
    put(sfx, bp(noise(n), 200, 5000) * np.exp(-tt / 0.06), t, gain * 0.6)

# hook
hum(0, tSnap, 48, 0.18, 2.5); crackle(0.05, tSnap, 0.2, 250); zap(0.25, 0.4, 0.2, -0.4); zap(0.9, 0.4, 0.2, 0.4); thunder(0.25, 0.3)
click_snap(tSnap, 0.9); shimmer(tSnap, 2.0, 0.22, 1600); impact(tSnap + 0.02, 0.8)
whoosh(tSnap + 0.3, 1.4, 0.4, 2500, 300); whoom(tSnap + 0.2, 2.2, 0.4, up=False)
dust_hiss(tSnap + 0.9, 2.6, 0.18, 0.3)
# heroes dusting
whoosh(c1, 0.5, 0.25)
for t, p in [(tIron, -0.3), (tCap, 0.3), (tThor, -0.2), (tHulk, 0.2)]: dust_hiss(t, 1.3, 0.28, p); whoosh(t, 0.35, 0.2, 800, 4000, p)
zap(tThor + 0.05, 0.5, 0.25); dust_hiss(tTurn, 1.8, 0.35); whoosh(tTurn + 0.1, 1.0, 0.3, 3000, 400)
whoosh(c2, 0.5, 0.25); dust_hiss(c2, 2.2, 0.18, 0.4); shimmer(tSurv, 1.2, 0.12, 900)
whoosh(c3, 0.45, 0.2); dust_hiss(c3 + 0.2, 1.8, 0.22, 0.5); whoosh(tHands, 0.5, 0.2, 600, 2000)
dust_hiss(tHands + 0.3, 2.3, 0.3, 0.4); heartbeat(tMentor + 0.1, 0.35)
# survivors
whoosh(c4, 0.5, 0.3); crackle(tStr + 0.05, 1.2, 0.25, 500, -0.4); shimmer(tStr, 1.2, 0.14, 1400, -0.4)
whoosh(tPan + 0.05, 0.5, 0.3, 500, 2500); boom(sfx, tPan + 0.35, 0.3, 90, 40, 0.5)
whoosh(tWit + 0.05, 0.5, 0.25); shimmer(tWit + 0.1, 1.2, 0.15, 700, 0.1); hum(tWit + 0.1, tWit + 1.2, 110, 0.06, 4)
whoosh(tSpi + 0.1, 0.5, 0.35, 3000, 600, 0.4); impact(tSpi + 0.32, 0.55)
whoosh(tBec + 0.2, 1.4, 0.18, 300, 1200)
# the question
whoosh(c5, 0.6, 0.25); hum(c5 + 0.1, tWho, 120, 0.05, 6); glitch(tStark - 0.05, 0.5, 0.3); blip(tWho, 1200, 0.12)
whoosh(tTime, 0.8, 0.2, 2000, 500); glitch(tAns - 0.3, 0.3, 0.15); shimmer(tSurp, 0.8, 0.08, 2400)
whoosh(c6 - 0.15, 0.6, 0.4, 600, 5000)
# lab
for k in range(5): clank(c6 + k * 0.07, 0.18, 150 + k * 20)
blip(tShuri, 1800, 0.14, -0.4); blip(tShuri + 0.08, 2400, 0.1, -0.4); blip(tHank, 1500, 0.14, 0.4); blip(tHank + 0.08, 2000, 0.1, 0.4)
for i in range(8):
    arr = tTog + 0.2 + i * 0.16 + ((tUnlock - tTog - 1.32) if i == 7 else 0)
    whoosh(arr + 0.15, 0.35, 0.12, 2000, 600, np.cos(i / 8 * 2 * np.pi)); clank(arr + 0.35, 0.22, 300 + 30 * i, np.cos(i / 8 * 2 * np.pi) * 0.6)
clank(tUnlock + 0.05, 0.4, 220); whoom(tQR, 2.2, 0.45); shimmer(tQR + 0.3, 2.0, 0.15, 1000)
hum(tQR + 0.4, c7, 65, 0.1, 3); whoom(tRev, 1.6, 0.35, up=False); whoosh(c7 - 0.1, 0.8, 0.5, 400, 6000)
# fight
thunder(c7 + 0.4, 0.45); impact(tChg, 0.9); thunder(tChg + 0.3, 0.3)
hum(tSW, tSW + 2.5, 82, 0.08, 5); crackle(tDS, 1.6, 0.25, 500, 0.4); shimmer(tDS, 1.4, 0.12, 1300, 0.4)
whoosh(tTogether, 0.5, 0.4, 500, 3000); zap(tTogether + 0.05, 0.6, 0.3); impact(hit, 0.95); thunder(hit + 0.1, 0.3)
whoosh(tRem, 0.7, 0.35); hum(tRem + 0.1, tThis, 70, 0.12, 6); crackle(tRem + 0.3, 2.5, 0.12, 200, -0.3)
whoosh(tThis, 0.6, 0.3); crackle(tNever - 0.1, 1.8, 0.3, 600, 0.3); shimmer(tNever, 1.2, 0.12, 1100, 0.3)
whoosh(tReach + 0.1, 0.6, 0.3, 2500, 300, 0.3); impact(tGaunt + 0.02, 0.55); crackle(tGaunt, 0.5, 0.35, 900, 0.3)
# sacrifice
hum(c8 + 0.3, tSac, 60, 0.06, 1.2); whoosh(tSac, 0.7, 0.15, 300, 900); heartbeat(tSac + 0.4, 0.3); heartbeat(tSac + 1.3, 0.25)
for i, m in enumerate([74, 76, 78, 81, 83, 86]): chime(tWear + 0.12 + i * 0.14, m, 0.16, (i - 2.5) / 3)
zap(tWear + 0.3, 0.8, 0.2); whoom(tGt - 0.3, 1.5, 0.35); crackle(tWear + 0.5, c9 - tWear - 0.5, 0.15, 300)
# the snap
whoosh(c9, 0.8, 0.25, 300, 1200); crackle(tUni - 0.1, 1.4, 0.3, 700, 0.0, hi=False); whoosh(tUni + 0.4, 0.8, 0.2, 2000, 300)
hum(tPeter, tSnap2, 50, 0.16, 9); zap(tPeter + 0.1, 0.6, 0.25, -0.3); zap(tPeter + 0.9, 0.6, 0.2, 0.3)
heartbeat(tSacs + 0.3, 0.4); heartbeat(tSacs + 1.0, 0.45); whoosh(tBring + 0.05, 0.5, 0.3, 500, 2500)
click_snap(tSnap2, 1.0); impact(tSnap2 + 0.02, 1.0); shimmer(tSnap2 + 0.1, 3.0, 0.2, 2000)
n = int(2.2 * SR); tt = np.arange(n) / SR
put(sfx, np.sin(2 * np.pi * 2600 * tt) * np.exp(-tt / 0.9) * np.minimum(1, tt / 0.2), tSnap2 + 0.3, 0.03)
# return
shimmer(c10 + 0.1, 2.0, 0.15, 900); dust_hiss(c10 + 0.2, 1.6, 0.12); whoosh(c10 + 0.3, 1.6, 0.12, 2500, 400)
whoosh(tKneel, 0.5, 0.12, 300, 900); shimmer(tClose + 1.0, 1.2, 0.06, 2600)

sfx_out = sfx + reverb(sfx, 1.6, 6000, seed=9) * 0.3
sfx_out *= fade[:, None]
# stem mastering: slow leveler so the score sits at an even level under the narration
# (applied to the music stem itself before the level lock, so mix.py's ratio is untouched)
def level(x, win=1.2, strength=0.75, lo=-12, hi=4):
    m = x.mean(1); w = int(0.05 * SR); n = len(m) // w
    r = np.sqrt((m[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12)
    k = int(win / 0.05); env = np.sqrt(np.convolve(r ** 2, np.ones(k) / k, 'same'))
    act = env > env.max() * 10 ** (-40 / 20)
    target = np.median(env[act])
    gdb = np.clip(20 * np.log10(target / (env + 1e-9)) * strength, lo, hi); gdb[~act] = 0
    gdb = np.convolve(gdb, np.ones(6) / 6, 'same')
    g = np.interp(np.arange(len(m)), np.arange(n) * w + w / 2, 10 ** (gdb / 20))
    return x * g[:, None]
mus = level(mus, strength=0.9, lo=-14)
# the SFX stem is band-limited to 8 kHz (no hiss on top) and only ever turned down, never up,
# so quiet noisy tails are not lifted into an audible bed
sfx_out = lp(sfx_out, 8000, 4)
sfx_out = level(sfx_out, win=0.6, strength=0.5, lo=-9, hi=0)
sf.write(f'{OUT}/music.wav', mus.astype(np.float32), SR)
sf.write(f'{OUT}/sfx.wav', sfx_out.astype(np.float32), SR)
print('music/sfx written', N / SR, 's')
