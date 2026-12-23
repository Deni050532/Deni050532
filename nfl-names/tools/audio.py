#!/usr/bin/env python3
"""Original score + sound design, synthesized from scratch and cued to the
scene cues (tools/cues.mjs). Writes work/music.wav and work/sfx.wav (48 kHz stereo).
All themes, chord progressions and sounds here are original.
usage: python3 tools/audio.py work/timeline.json work
"""
import json, sys
import numpy as np
from scipy import signal
import soundfile as sf

SR = 48000
tl = json.load(open(sys.argv[1])); OUT = sys.argv[2]
C = json.load(open(f'{OUT}/cues.json')); DUR = C['DUR']; N = int(DUR * SR) + SR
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


ROOT.update({'Em': 28})
c = C
def brass(notes, t, dur, gain=0.3):
    n = int((dur + .25) * SR); tt = np.arange(n) / SR
    x = sum(saw(mtof(m) * (1 + d), n, ph=rng.random(), vib=.002) for m in notes for d in (-.003, .003))
    e = np.minimum(1, tt / .03) * np.where(tt < dur, 1, np.exp(-(tt - dur) / .07)); k = np.exp(-tt / .25)
    y = (lp(x, 3200) * k + lp(x, 1300) * (1 - k)) * e / (2 * len(notes)); put(lead, np.stack([y, np.roll(y, 300)], 1), t, gain)
def hat(t, g=.05): n = int(.06 * SR); put(perc, hp(noise(n), 6000) * np.exp(-np.arange(n) / SR / .015), t, g)
BPM = 126; B = 60 / BPM
def groove(t0, t1, ch, lvl=1.0, march=False, horns=True):
    """stadium-sports groove: big drums, driving strings, call-and-answer horns"""
    k = 0; t = t0
    while t < t1 - .08:
        bar = k // 16; h = ch[bar % len(ch)]; p = k % 16
        if p in (0, 6, 8) or (p == 14 and bar % 2): taiko(t, .55 * lvl, dec=.35)
        if p in (4, 12): snare(t, .34 * lvl); taiko(t, .2 * lvl, 180, 110, .15)
        if march and p % 2 == 1: snare(t, .09 * lvl)
        if p % 2 == 0: bass_note(ROOT[h] + 12, t, B * .42, .34 * lvl); hat(t, .05 * lvl)
        if p % 4 != 1: arp_note(CH[h][3 + (p * 5 % 3)], t, .05 * lvl, .1)
        if horns and p == 0: brass(CH[h][1:5], t, B * .7, .34 * lvl)
        if horns and p in (6, 10): brass(CH[h][2:6], t, B * .35, .28 * lvl)
        if p == 0: pad(h, t, min(t + 4 * B, t1), .09 * lvl, att=.05, rel=.3, bright=2400)
        t += B / 4; k += 1
def hit_(t, g=1.0): braam(t, .5 * g); boom(perc, t, .6 * g); brass([50, 57, 62, 65], t, .5, .45 * g)
# 1-2 hook + arena
riser(music, c['CATCH'], .85, .3); groove(0, c['cut1'], ['Dm', 'Bb'], .85); hit_(c['CATCH'], 1.0); riser(music, c['cut1'], .8, .3)
hit_(c['cut1'] + .1, .8); groove(c['cut1'], c['cut2'], ['Dm', 'C'], 1.0, march=True); choir('Dm', c['cut1'], c['cut2'], .1)
# 3 dolphin: goofy pizzicato + bassoon-ish oompah
def pizz(m, t, g=.16): n = int(.4 * SR); tt = np.arange(n) / SR; put(keys, (np.sin(2 * np.pi * mtof(m) * tt) + .4 * np.sin(4 * np.pi * mtof(m) * tt)) * np.exp(-tt / .09), t, g, .2)
def goofy(t0, t1, line, g=.17):
    t = t0; k = 0
    while t < t1 - .1:
        (bass_note(38 if (k // 4) % 2 == 0 else 33, t, .22, .3) if k % 2 == 0 else pizz(57, t, g * .7)); pizz(line[k % len(line)] + 12, t, g); t += B / 2; k += 1
goofy(c['land'] + .3, c['grass'], [62, 65, 64, 62, 61, 62, 57, 57]); 
for i, m in enumerate([62, 61, 60, 59]): brass([m - 12], c['grass'] + .32 + i * .2 if i < 3 else c['grass'] + .92, .16 if i < 3 else .5, .4)
# 4 beasts
groove(c['cut3'], c['roar'] - .1, ['Dm', 'Gm'], .85); hit_(c['roar'], 1.0); goofy(c['tDoc'] - .5, c['cut4'], [69, 67, 65, 64, 65, 62, 64, 57], .14)
# 5 western -> eagles
def twang(m, t, g=.2): n = int(.9 * SR); tt = np.arange(n) / SR; put(keys, lp(saw(mtof(m) * (1 + 0), n, vib=.004), 2600) * np.exp(-tt / .28) * np.minimum(1, tt / .003), t, g, -.2)
for i, (m, d) in enumerate([(62, 0), (69, .22), (62, .44), (69, .66), (62, .88), (65, 1.32), (67, 1.54)]): twang(m, c['cut4'] + .08 + d)
for i in range(8): (bass_note(38, c['cut4'] + i * .24, .2, .3), snare(c['cut4'] + .12 + i * .24, .1))
groove(c['tE'], c['steal'], ['Bb', 'C'], .95, march=True); choir('Bb', c['tE'], c['steal'], .12); twang(50, c['ser'] + .1, .35); twang(45, c['ser'] + .55, .35)
# 6 ships: 6/8 shanty
t = c['cut5']; k = 0; sh = ['Dm', 'Dm', 'C', 'Dm']
while t < c['stare'] - .1:
    h = sh[(k // 6) % 4]
    if k % 3 == 0: taiko(t, .5 if k % 6 == 0 else .3, dec=.3); bass_note(ROOT[h] + 12, t, .3, .35); brass(CH[h][1:4], t, .24, .3)
    pizz([74, 72, 69, 70, 69, 65][k % 6], t, .1); t += B / 3 * 1.05; k += 1
hit_(c['stare'], .6); pad('A', c['stare'], c['maps'], .07, att=.1, bright=1200); goofy(c['maps'] + .1, c['cut6'], [65, 64, 62, 61, 62, 61, 57, 50], .15)
# 7 silence -> build -> jets
nn = int((c['cut7'] - c['cut6'] - .6) * SR); tt = np.arange(nn) / SR; put(music, np.sin(2 * np.pi * 36.7 * tt) * np.linspace(0, 1, nn) ** 2, c['cut6'] + .6, .3)
riser(music, c['cut8'], c['cut8'] - c['cut7'], .4); choir('Dm', c['cut7'], c['cut8'], .16)
t = c['cut7']; g = .15
while t < c['cut8']: taiko(t, g, dec=.25); g *= 1.09; t += B / 4
hit_(c['cut8'], 1.1); groove(c['cut8'], c['tBut'], ['Dm', 'Bb', 'C', 'Dm'], 1.05)
# 8 giants: stomps, then full groove
for i, x in enumerate([c['tBut'] + .55, c['tMass'] + .12, c['tMass'] + .68, c['tMass'] + 1.2]): boom(perc, x, .7 + .1 * i); braam(x, .16 + .06 * i, dur=1.2)
hit_(c['cut11'], 1.0); choir('Dm', c['cut11'], c['cut12'], .16); hit_(c['tG'], .9); groove(c['cut12'], c['cat'] - .12, ['Gm', 'A'], .9); hit_(c['cat'], 1.1); groove(c['cat'] + B, c['cut13'], ['D', 'Gsus'], .9)
groove(c['cut13'], c['tHere'] - .25, ['D', 'Gsus'], 1.1, march=True)
for i, m in enumerate([62, 66, 69, 74]): brass([m], c['cut13'] + i * .12, .1 if i < 3 else .6, .3)
# 9 storm
pad('Dm', c['tHere'] - .1, c['hit'], .11, att=.4, bright=1500); choir('Dm', c['tHere'], c['hit'], .15); riser(music, c['hit'], 1.6, .45); hit_(c['hit'], 1.2)
for i, m in enumerate([65, 64, 62, 57]): brass([m - 12, m], c['tGO'] + i * .19, .14 if i < 3 else .5, .32)
# 10 victory -> cut dead on "wait"
for i, m in enumerate([62, 62, 62, 66]): brass([m, m + 4, m + 7], c['cut14'] + i * .13, .09 if i < 3 else .5, .22)
groove(c['cut14'] + .5, c['tWait'], ['D', 'Gsus'], 1.0, march=True)
pad('Bb', c['tDid'] - .1, c['tSt'], .1, att=.5, bright=1800); pad('F', c['tSt'], c['cut15'], .12, att=.4, bright=2600); choir('Bb', c['tDid'], c['tSt'], .07); choir('F', c['tSt'], c['cut15'] - .2, .08)
for i, m in enumerate([70, 74, 77, 81, 77, 74, 72, 77, 81, 84, 81, 77]): piano(m, c['tDid'] + .1 + i * .2, .8, .12)
# 12 finale groove leads back into bar 1 of the hook
hit_(c['cut15'], .8); groove(c['cut15'], DUR, ['Dm', 'Bb', 'C'], 1.0); riser(music, DUR, 1.3, .3)

mus = pads + bass + perc + keys + lead + music
mus = mus + reverb(pads * .6 + keys * .6 + lead * .7 + perc * .2, 1.6, 4500) * .4
gate = np.ones(N)
for a, b_ in [(c['steal'] + .05, c['tThrow'] + .1), (c['cut6'], c['cut6'] + .6), (c['tWait'] + .02, c['tDid'] - .1)]: gate[int(a * SR):int(b_ * SR)] = .04
gate = signal.lfilter([.004], [1, -.996], gate); gate[0:2000] = 1; mus *= gate[:, None]
b, a = signal.iirpeak(2200, 0.6, fs=SR); mus = mus - .35 * signal.lfilter(b, a, mus, axis=0)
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


_c = {}
def smp(name, t, g=1.0, a=0.0, dur=None, pan=0.0, rate=1.0, fi=.01, fo=.15):
    """ElevenLabs sample, peak-normalised, optionally trimmed / re-pitched"""
    if name not in _c:
        x, sr = sf.read(f'{OUT}/sfxsrc/{name}.wav', always_2d=True); _c[name] = x / np.abs(x).max()
    x = _c[name][int(a * SR):]
    if rate != 1: x = signal.resample_poly(x, 100, int(100 * rate), axis=0)
    if dur: x = x[:int(dur * SR)]
    x = x.copy(); i, o = int(fi * SR), min(int(fo * SR), len(x) // 2); x[:i] *= np.linspace(0, 1, i)[:, None]; x[-o:] *= np.linspace(1, 0, o)[:, None]
    put(sfx, x * [np.sqrt(1 - max(0, pan)), np.sqrt(1 + min(0, pan))], t, g)
def boing(t, g=.35, f=180, dur=.5): n = int(dur * SR); tt = np.arange(n) / SR; put(sfx, np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * tt) * (1 + .25 * np.sin(2 * np.pi * 17 * tt) * np.exp(-tt * 4))) / SR) * np.exp(-tt / .16), t, g)
def slide(t, dur, f0, f1, g=.2): n = int(dur * SR); k = np.linspace(0, 1, n); put(sfx, np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * k + 12 * np.sin(2 * np.pi * 7 * k * dur)) / SR) * np.sin(np.pi * k) ** .3, t, g)
def pop(t, g=.3): n = int(.09 * SR); tt = np.arange(n) / SR; put(sfx, np.sin(2 * np.pi * np.cumsum(380 + 6500 * tt) / SR) * np.exp(-tt / .03), t, g)
def thud(t, g=.6): impact(t, g)
for t in np.arange(0, DUR, 11.0):   # crowd bed, muted for the silent beats
    smp('ambience', t, .32, dur=12, fi=.5 if t else .01, fo=1.0)
bed = np.ones(N)
for a, b_ in [(c['cut6'], c['cut7'] + .8), (c['tWait'], c['tDid'] + .4)]: bed[int(a * SR):int(b_ * SR)] = .03
sfx *= signal.filtfilt([.002], [1, -.998], bed)[:, None]
# hook
smp('jet', 0, .22, a=.6, dur=c['CATCH'] + .25, pan=.5, fo=.3); thud(c['CATCH'], .95); clank(c['CATCH'], .35, 190); smp('cheer', c['CATCH'] + .1, .5, dur=2.2, fo=.8); whoosh(1.4, .6, .35); boing(1.6, .22, 240); click_snap(c['fr0'], .5)
# arena
whoosh(c['cut1'], .5, .4)
for i in range(16): pop(c['cut1'] + .02 + i * .056, .1 + .004 * i)
thud(c['cut1'] + .42, .7); smp('cheer', c['cut1'] + .3, .45, dur=1.7, fo=.6)
# dolphin
slide(c['cut2'] - .02, c['land'] - c['cut2'], 1500, 320, .16); thud(c['land'], .8); boing(c['land'] + .02, .3, 110); smp('dolphin', c['land'] + .75, .6); pop(c['land'] + .95, .35); blip(c['land'] + .5, 900, .15); blip(c['land'] + 1.1, 700, .15)
whoosh(c['run3'] + .1, .5, .25); pop(c['run3'] + .35, .3)
for k in range(2): boing(c['run3'] + .25 + k * .2, .18, 200 + 50 * k, .3)
thud(c['grass'] + .28, .5); smp('dolphin', c['grass'] + .3, .4, rate=.7); clank(c['grass'] + .34, .25, 260)
# beasts
whoosh(c['tL'], .7, .3, pan=-.5); smp('lion', c['tL'] + .5, .45, dur=1.5, pan=-.5); whoosh(c['tB'] + .1, .7, .3, pan=.5); smp('lion', c['roar'], .75, pan=-.4); smp('bear', c['roar'] + .05, .75, pan=.4); smp('gasp', c['roar'] + .8, .2)
for i in range(9): taiko(c['tL'] - .1 + i * .13, .0) ; thud(c['tL'] - .05 + i * .14, .12)
for i in range(7): thud(c['tB'] - .2 + i * .14, .14)
pop(c['tDoc'], .3); 
for i in range(7): thud(c['tDoc'] + .3 + i * .19, .22); clank(c['tDoc'] + .36 + i * .19, .06, 300 + 60 * (i % 3))
smp('bear', c['tDoc'] + .35, .22, rate=1.25); smp('lion', c['tDoc'] + .7, .2, rate=1.3); pop(c['quit'], .4)
# cowboys / eagles
whoosh(c['cut4'], .4, .3)
for i in range(6): clank(c['cut4'] + .1 + i * .29, .07, 1900)
smp('eagle', c['tE'] + .05, .6); smp('eagle', c['tE'] + .8, .45, rate=1.15, pan=.4); smp('eagle', c['steal'] - .5, .55, dur=.9, rate=1.1)
for i in range(12): whoosh(c['tE'] + .2 + i * .15, .28, .14, 200, 700, (-1) ** i * .4)
whoosh(c['steal'], .35, .5); slide(c['steal'] + .02, .3, 500, 1300, .15); pop(c['steal'] + .05, .4); whoosh(c['tThrow'] + .2, .5, .3); boing(c['tThrow'] + .5, .2, 160); pop(c['ser'] + .05, .35)
# ships
smp('horn', c['cut5'] + .15, .6); whoosh(c['cut5'] + .4, 1.4, .25, 200, 900); thud(c['cut5'] + 1.2, .35); smp('horn', c['tP'] - .05, .5, rate=.8, dur=1.9); thud(c['tP'] + .95, .45); clank(c['tP'] + 1.0, .2, 330)
zap(c['stare'], .7, .25); whoosh(c['maps'], .3, .35, 1500, 4000); pop(c['maps'] + .1, .25); whoosh(c['bonk'] - .3, .4, .35); thud(c['bonk'], .4); boing(c['bonk'], .4, 330); pop(c['wrong'], .4)
# silence: only a tumbleweed breeze and a lone cricket
whoosh(c['cut6'] + 1.0, 1.6, .16, 300, 500)
for k in range(3):
    for j in range(3): blip(c['cut6'] + .45 + k * .55 + j * .05, 4200, .035)
smp('gasp', c['cut7'] - .25, .4); smp('jet', c['cut7'] + .2, .55, a=0, dur=c['cut8'] - c['cut7'], fi=1.4)
for i, p in enumerate([-.6, .6, 0]): smp('jet', c['cut8'] - .1 + i * .33, .75, a=.7, dur=1.6, rate=1 + .08 * i, pan=p, fo=.6)
whoosh(c['cut9'], .9, .7, 300, 4000); thud(c['cut9'], .7); smp('cheer', c['cut9'], .5, dur=1.6)
for i in range(6): slide(c['cut9'] + .15 + i * .08, .3, 700 + 90 * i, 1500 + 90 * i, .05)
hum(c['cut10'], c['tBut'] + .4, 90, .06, 6); smp('jet', c['cut10'], .25, a=.4, dur=2.4); pop(c['cut10'] + 1.2, .3)
# giants
slide(c['tBut'] + .3, .5, 700, 260, .12)
for i, x in enumerate([c['tBut'] + .55, c['tMass'] + .12, c['tMass'] + .68, c['tMass'] + 1.2]): thud(x, .6 + .12 * i)
thud(c['cut11'], 1.0); thud(c['tG'], .8); smp('gasp', c['cut11'], .6); smp('cheer', c['tG'] + .1, .5, dur=2.2, fo=.8)
smp('jet', c['cut12'], .5, a=.5, dur=c['cat'] - c['cut12'] + .1, pan=-.4); whoosh(c['cat'] - .35, .4, .4); thud(c['cat'], .9); clank(c['cat'], .3, 210); thud(c['cat'] + .42, .9); smp('cheer', c['cat'] + .2, .55, dur=2.6, fo=1); boing(c['cat'] + .75, .2, 260); pop(c['cat'] + .6, .3)
smp('cheer', c['cut13'], .6, dur=2.3, fo=.4)
for i in range(4): slide(c['cut13'] + .1 + i * .55, .22, 1900, 2300, .05)
# storm
smp('thunder', c['tHere'] - .3, .6, dur=3, fo=1); whoosh(c['tHere'], .8, .3, 200, 600); smp('gasp', c['tHere'] + .1, .4)
for i in range(4): zap(c['tHere'] + .5 + i * .55, .4, .18, (-1) ** i * .5)
thud(c['hit'], 1.1); smp('thunder', c['hit'], .95); zap(c['hit'], .9, .5); zap(c['hit'] + .5, .7, .35, .3); zap(c['hit'] + 1.0, .6, .3, -.3)
dust_hiss(c['hit'] + 1.7, .8, .2); blip(c['tGO'], 520, .2); blip(c['tGO'] + .1, 390, .2); slide(c['tGO'] + .1, .45, 900, 300, .1); thud(c['fallGO'], .95); boing(c['fallGO'] + .05, .15, 90)
# victory
smp('cheer', c['cut14'], .75, dur=c['tWait'] - c['cut14'] + .02, fo=.05); pop(c['cut14'] + .1, .4); pop(c['cut14'] + .22, .4)
for i, m in enumerate([74, 78, 81, 86]): chime(c['fin'] + i * .09, m, .16)
pop(c['tSome'], .35); slide(c['tWait'] + .02, .3, 1500, 200, .16)            # record-stop
heartbeat(c['tWait'] + .15, .4)
smp('choir', c['tDid'] - .3, .2, dur=3.2, fo=1.2); shimmer(c['tDid'] + .1, 2.2, .16, 1500)
for i, m in enumerate([74, 77, 81, 86, 89]): chime(c['tSt'] + i * .1, m, .13, (i - 2) / 3)
pop(c['tDiv'] + .22, .35); smp('gasp', c['tDiv'] + 1.05, .25, dur=.6)
# finale
whoosh(c['cut15'], .5, .4); thud(c['cut15'] + .05, .5); smp('cheer', c['cut15'] + .1, .5, dur=4.5, fo=1.5)
for i in range(4): pop(c['pick'] + i * .11, .35); clank(c['pick'] + i * .11, .06, 700 + 80 * i)
whoosh(c['out'] + .4, .8, .3); smp('jet', DUR - 1.0, .55, a=0, dur=1.0, pan=.5, fi=.3, fo=.01)

sfx_out = sfx + reverb(sfx, 1.6, 6000, seed=9) * 0.3
sfx_out[int(DUR * SR):] = 0; mus[int(DUR * SR):] = 0   # no fade: the last bar runs straight into the first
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
# scene faders: the narrator is softest on these lines, so the bed sits lower there
def fader(buf, a, b, g):
    k = np.ones(N); k[int(a * SR):int(b * SR)] = g; w = int(.12 * SR); k = np.convolve(np.pad(k, w, 'edge'), np.ones(w) / w, 'same')[w:-w]; buf *= k[:, None]
for a_, b_, gm, gf in [(c['tDid'], c['cut15'] - .1, .5, .4), (.36, .62, .7, .45), (15.7, 15.95, .7, .5), (c['wrong'] + .7, c['cut6'] - .1, .7, .6), (c['tSome'], c['tSome'] + .5, .75, .6), (c['cut14'] + .05, c['cut14'] + .3, .75, .6)]:
    fader(mus, a_, b_, gm); fader(sfx_out, a_, b_, gf)
sf.write(f'{OUT}/music.wav', mus.astype(np.float32), SR)
sf.write(f'{OUT}/sfx.wav', sfx_out.astype(np.float32), SR)
print('music/sfx written', N / SR, 's')
