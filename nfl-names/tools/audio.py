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
# hook: groove from frame one (it is the same bar the finale ends on), dead stop on the freeze frame, line-up drums
groove(0, c['FZ'] - .02, ['Dm', 'Bb'], .95); riser(music, c['cut1b'], .5, .3); hit_(c['cut1b'], .7); hit_(c['FZ'], 1.3); hit_(c['bolt0'], 1.4); choir('Dm', c['cutA'], c['mys'], .14)
for i in range(7): taiko(c['cutA'] + .06 + i * .08, .2 + .05 * i, dec=.2)
hit_(c['cutA'], .7); hit_(c['sq'], .8)
def pizz(m, t, g=.16): n = int(.4 * SR); tt = np.arange(n) / SR; put(keys, (np.sin(2 * np.pi * mtof(m) * tt) + .4 * np.sin(4 * np.pi * mtof(m) * tt)) * np.exp(-tt / .09), t, g, .2)
def goofy(t0, t1, line, g=.17):
    t = t0; k = 0
    while t < t1 - .1:
        (bass_note(38 if (k // 4) % 2 == 0 else 33, t, .22, .3) if k % 2 == 0 else pizz(57, t, g * .7)); pizz(line[k % len(line)] + 12, t, g); t += B / 2; k += 1
# mystery trophy: low pulse, two-note strings; then a cheerful little march that the magic interrupts
pad('Bb', c['mys'], c['last'], .11, att=.15, bright=1300); pad('A', c['last'], c['tfm'], .12, att=.05, bright=1700); hit_(c['last'], .6)
for i in range(10): pizz([50, 53, 50, 56][i % 4], c['mys'] + .1 + i * .31, .13); taiko(c['mys'] + .1 + i * .31, .16, dec=.25)
goofy(c['tfm'], c['poof'] - .05, [62, 66, 69, 66, 67, 66, 64, 62], .16)
for i in range(5): snare(c['tfm'] + .12 + i * .3, .12)
riser(music, c['poof'], .7, .25)
for i in range(3): brass([62 + 4 * i, 69 + 4 * i], c['poof'] + i * .24, .16, .4); boom(perc, c['poof'] + i * .24, .35, dec=.4)
# 3 dolphin: goofy pizzicato, dead stop on GRASS, sad trombone on the flop
goofy(c['cut2'], c['land'], [57, 61, 64, 69]); goofy(c['land'] + .3, c['still'] + .06, [62, 65, 64, 62, 61, 62, 57, 57])
for i, m in enumerate([62, 61, 60]): brass([m - 12], c['faint'] + .06 + i * .16, .13 if i < 2 else .5, .42)
# 4 beasts: war groove, roars land in the gaps; then a mock nature-documentary theme (flute, harp, warm strings)
groove(c['cut3'], c['r1'] - .1, ['Dm', 'Gm'], .85); hit_(c['r1'], .8); hit_(c['r2'], .9)
for i in range(9): taiko(c['circ'] + i * .115, .25 + .05 * i, 110, 60, .2); pizz([62, 63][i % 2], c['circ'] + i * .115, .13)      # the circle closes: two notes, faster and louder
riser(music, c['bang'], .8, .3); hit_(c['bang'], 1.0); groove(c['bang'] + .1, c['tDoc'], ['Dm', 'Gm'], 1.1, march=True)
def flute(m, t, d, g=.085): n = int((d + .15) * SR); tt = np.arange(n) / SR; f = mtof(m) * (1 + .005 * np.sin(2 * np.pi * 5.5 * tt) * np.minimum(1, tt / .2)); ph = 2 * np.pi * np.cumsum(f) / SR; put(lead, (np.sin(ph) + .18 * np.sin(2 * ph) + .02 * noise(n)) * np.minimum(1, tt / .05) * np.minimum(1, (n / SR - tt) / .15), t, g, .2)
pad('F', c['tDoc'], c['cut4'], .13, att=.1, rel=.3, bright=1700)
for i, m in enumerate([53, 57, 60, 65, 69, 72, 77]): pizz(m, c['tDoc'] + .02 + i * .05, .08)
for m, d, L in [(77, .1, .3), (81, .42, .22), (79, .66, .22), (77, .9, .3), (74, 1.2, .35)]: flute(m, c['tDoc'] + d, L)
# 5 western swagger -> shadow -> eagles
def twang(m, t, g=.2): n = int(.9 * SR); tt = np.arange(n) / SR; put(keys, lp(saw(mtof(m), n, vib=.004), 2600) * np.exp(-tt / .28) * np.minimum(1, tt / .003), t, g, -.2)
for i, (m, d) in enumerate([(62, 0), (69, .22), (62, .44), (69, .66), (62, .88), (65, 1.32), (67, 1.5)]): twang(m, c['cut4'] + .06 + d)
for i in range(7): (bass_note(38, c['cut4'] + i * .24, .2, .3), snare(c['cut4'] + .12 + i * .24, .1))
nn = int((c['dive'] - c['shd']) * SR); k_ = np.linspace(0, 1, nn); put(music, np.sin(2 * np.pi * np.cumsum(41 + 14 * k_ ** 2) / SR) * k_, c['shd'], .4); choir('Dm', c['shd'], c['dive'], .1)
hit_(c['dive'], .8); groove(c['dive'] + .1, c['steal'] - .02, ['Bb', 'C'], 1.0, march=True); choir('Bb', c['dive'], c['steal'], .1); twang(50, c['ser'] + .1, .35); twang(45, c['ser'] + .3, .35)
for i in range(8): snare(c['flee'] + i * .09, .16 - .012 * i); pizz([69, 70, 72, 74][i % 4], c['flee'] + i * .09, .1)
for i, m in enumerate([62, 60, 57, 50]): twang(m, c['cutF'] + .1 + i * .28, .3)          # the slowest, saddest guitar in Texas
for i, m in enumerate([58, 57, 56, 55]): brass([m - 12, m], we('lose') - .12 + i * .15, .13 if i < 3 else .42, .42)      # defeat trombone
# 6 ships: 6/8 shanty
t = c['crash']; k = 0; sh = ['Dm', 'Dm', 'C', 'Dm']
for i in range(6): taiko(c['cut5'] + i * .098, .2 + .09 * i, dec=.2)
hit_(c['crash'], .9)
while t < c['can'] - .1:
    h = sh[(k // 6) % 4]
    if k % 3 == 0: taiko(t, .5 if k % 6 == 0 else .3, dec=.3); bass_note(ROOT[h] + 12, t, .3, .35); brass(CH[h][1:4], t, .24, .3)
    pizz([74, 72, 69, 70, 69, 65][k % 6], t, .1); t += B / 3 * 1.05; k += 1
hit_(c['pin'], .7)
for i in range(6): taiko(c['ram'] - .55 + i * .09, .2 + .08 * i, dec=.15)
hit_(c['ram'], 1.0); goofy(c['cutR'] + .05, c['thr'] - .3, [65, 64, 62, 61, 62, 61, 57, 50], .15); pizz(74, c['thr'], .2); pizz(81, c['thr'] + .12, .2)
for i, m in enumerate([62, 65, 69]): brass([m, m + 12], c['thr'] + .38 + i * .13, .1, .25)
for i in range(4): pizz([57, 50][i % 2], c['thr'] + .42 + i * .13, .15)       # and off they walk
groove(c['g1'], c['bd'], ['Dm', 'Bb', 'Gm'], 1.0, march=True); hit_(c['k1'], .6); hit_(c['k2'], .6); hit_(c['k3'], .7)
# montage: double-time drums, every elimination step one semitone up, then the full stop
groove(c['bd'], c['bOut'] - .04, ['Dm', 'Bb', 'Gm', 'A'], 1.1, march=True)
for i, x in enumerate(c['batch']): brass([50 + i, 57 + i, 62 + i, 69 + i], x, .16, .45); boom(perc, x, .3 + .07 * i, dec=.5)
hit_(c['bn'], 1.35)
# 7 near-silence -> build -> jets
nn = int((c['cut7'] - c['hush']) * SR); k_ = np.linspace(0, 1, nn); put(music, np.sin(2 * np.pi * 36.7 * np.arange(nn) / SR) * k_ ** 2, c['hush'], .28)
riser(music, c['cut8'], c['cut8'] - c['cut7'], .4); choir('Dm', c['cut7'], c['cut8'], .16)
t = c['cut7']; g = .15
while t < c['cut8']: taiko(t, g, dec=.25); g *= 1.09; t += B / 4
hit_(c['cut8'], 1.1); groove(c['cut8'], c['cut9'] - .06, ['Dm', 'Bb'], 1.1); hit_(c['cut9'], 1.3); groove(c['cut9'] + .3, c['cut10'], ['Bb', 'C'], 1.0)
groove(c['cut10'] + .1, c['tBut'], ['Bb', 'C', 'Dm'], .7)
# 8 giants: music drops out, footsteps only, then the full reveal
ST = sorted(c['stp'])
for i, x in enumerate(ST): boom(perc, x, .55 + .07 * i); braam(x, .14 + .05 * i, dur=1.0)
choir('Dm', c['cut11'], c['cut12'], .16); hit_(c['tG'], 1.2)
for i, m in enumerate([50, 57, 62, 65]): brass([m, m + 12], c['tG'] + .12 + i * .16, .12 if i < 3 else .5, .36)
groove(c['cut12'], c['C0'] - .34, ['Dm', 'Bb'], .95); riser(music, c['C0'], .9, .35); hit_(c['C0'], 1.5); groove(c['tuck'], c['cut13'], ['D'], .95)
groove(c['cut13'], c['calm'], ['D', 'Gsus'], 1.1, march=True)
for i, m in enumerate([62, 66, 69, 74]): brass([m, m + 4], c['cut13'] + i * .11, .1 if i < 3 else .5, .32)
# 9 storm
pad('Dm', c['calm'] + .2, c['tT'], .09, att=.8, bright=900); pad('Gm', c['tT'], c['tall'] + .4, .1, att=.1, bright=1100)
for i in range(6): pizz([50, 51][i % 2], c['tall'] + .34 + i * .14, .16)      # two giants trying to be short
pad('A', c['tall'] + 1.0, c['tLt'], .09, att=.2, bright=1100); hit_(c['tLt'], 1.0)
pad('Dm', c['tHere'] - .1, c['hit'] - .12, .12, att=.4, bright=1700); choir('Dm', c['tHere'], c['hit'] - .12, .17); riser(music, c['hit'] - .1, 2.0, .45); hit_(c['tCh'], .8); hit_(c['hit'], 1.4)
t = c['tHere']; g = .14
while t < c['hit'] - .15: taiko(t, g, dec=.3); g *= 1.07; t += B / 2
for i, m in enumerate([65, 64, 62, 57]): brass([m - 12, m], c['tGO'] + i * .13, .1 if i < 3 else .25, .32)
# 10 victory -> cut dead on "wait"
for i, m in enumerate([62, 62, 62, 66]): brass([m, m + 4, m + 7], c['cut14'] + i * .13, .09 if i < 3 else .5, .22)
groove(c['cut14'] + .45, c['tWait'], ['D', 'Gsus'], 1.0, march=True)
pad('Bb', c['tDid'] - .1, c['tSt'], .1, att=.5, bright=1800); pad('F', c['tSt'], c['cut15'], .12, att=.4, bright=2600); choir('Bb', c['tDid'], c['tSt'], .07); choir('F', c['tSt'], c['cut15'] - .2, .08)
for i, m in enumerate([70, 74, 77, 81, 77, 74, 72, 77, 81, 84, 81, 77]): piano(m, c['tDid'] + .1 + i * .2, .8, .12)
# 12 finale: same key and groove as bar one of the hook, no ending
hit_(c['cut15'], .8); groove(c['cut15'], DUR, ['Dm', 'Bb'], 1.0); riser(music, DUR, 1.0, .28)

mus = pads + bass + perc + keys + lead + music
mus = mus + reverb(pads * .6 + keys * .6 + lead * .7 + perc * .2, 1.6, 4500) * .4
gate = np.ones(N)
for a, b_ in [(c['bolt0'] - .1, c['bolt0'] - .01), (c['still'] + .06, c['faint'] - .02), (c['steal'] + .05, c['ser'] + .02), (c['bn'] + .3, c['hush'] - .02), (c['cut7'] - .2, c['cut7'] - .02), (c['tBut'], c['stp'][0] - .02), (c['C0'] - .3, c['C0'] - .02), (c['tT2'] - .1, c['tLt'] - .01), (c['hit'] - .1, c['hit'] - .01), (c['tWait'] + .02, c['tDid'] - .1)]: gate[int(a * SR):int(b_ * SR)] = .03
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
for a, b_ in [(c['still'], c['faint']), (c['bn'] + .4, c['cut7'] + .5), (c['stp'][0], c['cut11']), (c['tT2'] - .1, c['tLt'] - .01), (c['hit'] - .1, c['hit']), (c['tWait'], c['tDid'] + .4)]: bed[int(a * SR):int(b_ * SR)] = .04
sfx *= signal.filtfilt([.002], [1, -.998], bed)[:, None]
def whistle(t, g=.4, dur=.6, **k): smp('whistle', t, g, dur=dur, fo=.08, **k)
# hook: jet at the lens, glove whoosh, freeze-frame hit, crowd gasp
smp('jet', 0, .6, a=.6, dur=.55, fi=.005, fo=.05); whoosh(.4, .5, .5, 200, 1500, -.4); whoosh(c['cut1b'], .35, .5, 300, 4000); smp('jet', c['cut1b'], .5, a=.3, dur=.22, pan=.5, fo=.02); whoosh(c['FZ'] - .25, .4, .4, 200, 900, -.4)
thud(c['FZ'], 1.2); boom(sfx, c['FZ'], .7, 60, 26, .7); click_snap(c['FZ'], .4); smp('gasp', c['cut1c'] - .12, .35, dur=.3, fo=.08); smp('thunder', c['bolt0'], 1.0, dur=1.6, fo=.9); zap(c['bolt0'], .45, .45, .3); thud(c['bolt0'], 1.2); boom(sfx, c['bolt0'], .6, 60, 26, .7)
# trophy / the names come true
whoosh(c['mys'], .5, .35, 200, 900); shimmer(c['mys'] + .15, 1.3, .1, 1700); heartbeat(c['last'] - .5, .3); thud(c['last'], .5); chime(c['last'] + .03, 81, .14); smp('gasp', c['last'] + .1, .25, dur=.6)
whoosh(c['tfm'], .4, .4); whistle(c['tfm'] + .15, .22, .3)
for i in range(3):
    x = c['poof'] + i * .24; pop(x, .5); thud(x, .45); whoosh(x + .05, .3, .35, 500, 2500, i - 1); shimmer(x, .5, .12, 1800)
smp('eagle', c['poof'] + .55, .35, dur=.5); smp('gasp', c['poof'] + .5, .3, dur=.5)
# line-up
for i in range(16): pop(c['cutA'] + .02 + i * .02, .05)
whoosh(c['cutA'], .45, .4); smp('lion', c['sq'], .3, dur=.7, pan=-.5); smp('bear', c['sq'] + .04, .3, dur=.7, pan=.5); thud(c['sq'], .5); 
# dolphin
slide(c['cut2'], c['land'] - c['cut2'], 1500, 320, .14); thud(c['land'], .85); boing(c['land'] + .02, .3, 110); blip(c['land'] + .55, 900, .15); blip(c['land'] + .84, 1100, .15)
for q in (.1, .26, .5): blip(c['grass'] + q, 520 - 260 * q, .1)
smp('dolphin', c['land'] + 1.42, .5, dur=.9)
for q, f in [(k * (c['still'] - c['run3']) / 4, 190 + 25 * k) for k in range(4)]: boing(c['run3'] + q, .18, f, .25); thud(c['run3'] + q + .24, .3)
pop(c['bot'], .3)
for q in (.1, .3, .45): clank(c['bot'] + q, .07, 1300)
for j in range(3): blip(c['still'] + .1 + j * .05, 4200, .05)                    # one cricket
slide(c['faint'], .22, 900, 300, .12); thud(c['faint'] + .2, .75); smp('flop', c['faint'] + .24, .75, dur=.95, fo=.1); smp('squeak', c['faint'] + .55, .4, dur=.4); whistle(c['faint'] + .24, .42, .5); thud(c['faint'] + .3, .5)
# beasts
whoosh(c['tL'], .7, .28, pan=-.5)
for i in range(12): thud(c['tL'] - .05 + i * .135, .15)
smp('lion', c['tL'] + 1.7, .4, dur=.8, pan=-.4); whoosh(c['tB'] + .05, .6, .28, pan=.5)
for i in range(6): thud(c['tB'] - .2 + i * .14, .14)
smp('lion', c['r1'], .85, dur=.9, pan=-.4); smp('bear', c['r2'], .9, dur=.8, pan=.4)
for i in range(11): thud(c['circ'] + i * .1, .13 + .012 * i, )
smp('lion', c['circ'] + .1, .45, rate=1.1, dur=.8, pan=.5); smp('lion', c['circ'] + .5, .45, rate=.92, dur=.8, pan=-.5); whoosh(c['bang'] - .12, .3, .4); thud(c['bang'], .95); clank(c['bang'], .2, 260)
for i in range(8): thud(c['bang'] + .22 + i * .15, .18); clank(c['bang'] + .28 + i * .15, .06, 300 + 60 * (i % 3))
whoosh(c['crowd'], .4, .4); smp('lion', c['crowd'] + .15, .5, rate=1.05, dur=.7, pan=-.4); smp('bear', c['crowd'] + .45, .35, rate=1.3, dur=.6)
for i in range(11): thud(c['crowd'] + .03 + i * .085, .2)
for q in (0, .07): click_snap(c['tDoc'] + q, .2)
smp('bear', c['tDoc'] + .15, .16, rate=1.25, dur=.7); smp('lion', c['tDoc'] + .5, .14, rate=1.3, dur=.7); slide(c['quit'], .3, 1900, 2400, .06); pop(c['quit'] + .3, .4); thud(c['clear4'] + .12, .4)
# cowboys / eagles
whoosh(c['cut4'], .4, .3)
for i in range(6): clank(c['cut4'] + .1 + i * .26, .07, 1900)
click_snap(c['hatT'] + .2, .18); whoosh(c['shd'] + .2, .8, .4, 90, 260); smp('eagle', c['cu'], .3, rate=.9, dur=.5); smp('eagle', c['dive'], .65); smp('eagle', c['dive'] + .55, .45, rate=1.15, pan=.4); smp('eagle', c['dive'] + .9, .4, rate=.95, pan=-.5, dur=.7); smp('eagle', c['steal'] - .3, .5, dur=.6, rate=1.1)
for i in range(13): whoosh(c['dive'] + .5 + i * .09, .22, .14, 200, 700, (-1) ** i * .5)
whoosh(c['steal'] - .05, .3, .5); slide(c['steal'] + .02, .3, 500, 1300, .15); pop(c['steal'] + .04, .45); thud(c['steal'], .4); boing(c['ser'] + .45, .18, 160); pop(c['ser'] + .12, .35)
for i in range(8): thud(c['flee'] + .02 + i * .085, .16)
pop(c['cutF'] + .1, .4); thud(c['o5'], .5); whistle(we('lose') + .02, .4, .45); blip(we('lose') + .04, 440, .2); blip(we('lose') + .15, 330, .2); smp('laugh', c['o5'] - .02, .6, dur=c['cut5'] - c['o5'] + .02, fo=.12)
# ships
for i in range(5): thud(c['cut5'] + .1 + i * .11, .2 + .1 * i)
smp('crash', c['crash'], 1.0, fo=.5); thud(c['crash'], 1.0); smp('horn', c['crash'] + .15, .5, dur=1.3); smp('cheer', c['crash'] + .1, .4, dur=1.4)
smp('crash', c['pin'], .7, rate=1.15, fo=.5, pan=.4); thud(c['pin'], .8); smp('horn', c['pin'] + .1, .4, rate=.8, dur=.8, pan=.4)
smp('cannon', c['can'] - .01, 1.0, fo=.5, pan=.3); whoosh(c['can'] + .12, .2, .4, 1500, 500); smp('crash', c['chit'], .5, rate=1.3, dur=.6, pan=-.4); thud(c['chit'], .8)
smp('crash', c['ram'] - .02, .95, fo=.6); thud(c['ram'], 1.0); boing(c['ram'] + .1, .2, 140)
whistle(c['cutR'] + .05, .3, .3)
pop(c['cutR'] + .3, .35); click_snap(c['up1'] + .04, .2); whoosh(c['thr'], .35, .5, 400, 2500); boing(c['thr'] + .05, .2, 260); clank(c['thr'] + .3, .12, 1500); smp('gasp', c['thr'] + .08, .25, dur=.4)
# three quick exits
whoosh(c['g1'], .3, .3)
for i in range(6): pop(c['g1'] + .06 + i * .07, .22)
slide(c['g1'] + .24, .18, 500, 1400, .12); thud(c['k1'], .9); smp('tape', c['k1'] + .02, .7, dur=.32, fo=.05)
smp('buffalo', c['g2'], .9, dur=.85, fo=.1)
for i in range(8): thud(c['g2'] + .02 + i * .085, .28)
boing(c['k2'] - .06, .3, 150); slide(c['k2'] - .04, .35, 600, 1700, .12); clank(c['k2'] + .1, .12, 900); thud(c['k2'], .6)
whoosh(c['k3'] - .12, .25, .4, 400, 2500); clank(c['k3'], .7, 300); clank(c['k3'] + .01, .3, 517); thud(c['k3'], .8); thud(c['k3'] + .3, .6)
# montage: one hit + one buzzer per step
whistle(c['bd'], .42, .4); smp('cheer', c['bd'], .45, dur=2.0, fo=.3)
for i, x in enumerate(c['batch']): thud(x, .6 + .08 * i); blip(x, 880 - 90 * i, .28); blip(x + .05, 587 - 60 * i, .24); click_snap(x + .01, .3); clank(x, .1, 420 + 80 * i)
thud(c['bn'], 1.1); boom(sfx, c['bn'], .5, 60, 28, .7); smp('gasp', c['bn'] + .08, .4, dur=.6)
for x in (c['faint'] + .18, c['o4'], c['o5'], c['k1'], c['k2'], c['k3']): blip(x, 880, .26); blip(x + .08, 587, .26); boom(sfx, x, .25, 80, 40, .25)
# silence: breeze, one cricket, engines far away, then a held breath
for j in range(3): blip(c['look1'] + .1 + j * .05, 4200, .045)
whoosh(c['hush'] + .2, .9, .16, 300, 500); smp('jet', c['hush'], .13, a=0, dur=c['cut7'] - c['hush'] - .15, rate=.7, fi=.4, fo=.1); whoosh(c['shadow'] + .25, .55, .35, 80, 200)
smp('jet', c['cut7'], .5, a=0, dur=c['cut8'] - c['cut7'], fi=1.3)
for q, pn, rr_ in [(-.1, -.6, 1), (.22, .6, 1.08), (.4, 0, 1.15)]: smp('jet', c['cut8'] + q, .75, a=.7, dur=1.2, rate=rr_, pan=pn, fo=.4)
smp('gasp', c['cut8'] + .1, .4)
smp('cannon', c['cut9'], .9, rate=.7, fo=.6); smp('thunder', c['cut9'] + .02, .7, dur=1.3, fo=.7); boom(sfx, c['cut9'], 1.0, 75, 26, .9); whoosh(c['cut9'] + .25, .9, .6, 300, 3000); smp('jet', c['cut9'] + .5, .4, a=.7, dur=1.0, rate=1.2, pan=.5, fo=.5); smp('cheer', c['cut9'] + .3, .35, dur=1.2)
clank(c['cut10'] + .05, .2, 700); smp('jet', c['cut10'], .2, a=.4, dur=2.0); pop(ws('over'), .3)
# giants
slide(c['stp'][0], .4, 700, 260, .1)
for i, x in enumerate(ST): thud(x, .55 + .1 * i)
for x in (c['stp'][1], c['stp'][6]):                                             # water cups rattling
    for k in range(6): clank(x + .05 + k * .055, .06 - .007 * k, 2300 + 300 * (k % 3), (k % 3 - 1) * .5)
    slide(x + .06, .25, 500, 900, .04)
whoosh(c['shT'] + .4, 1.0, .4, 70, 200); smp('gasp', c['shT'] + .25, .4, dur=.7)
thud(c['tG'], 1.1); smp('gasp', c['cut11'] + .1, .55); smp('lion', c['tG'] + .1, .22, rate=.55, dur=1.2)
smp('jet', c['cut12'], .5, a=.6, dur=c['cut12b'] - c['cut12'], fo=.04); whoosh(c['cut12b'], .35, .45, 300, 4000); smp('jet', c['cut12b'], .5, a=.3, dur=c['C0'] - c['cut12b'] - .3, pan=.5, fo=.15); smp('jet', c['C0'] - .34, .3, a=.5, dur=.32, rate=.5, pan=.4, fo=.02); heartbeat(c['C0'] - .32, .5)
thud(c['C0'], 1.3); clank(c['C0'], .45, 210); boom(sfx, c['C0'], .7, 60, 26, .7); whoosh(c['C0'] + .2, .7, .5, 1500, 300)
smp('cheer', c['C0'] + .1, .8, a=.35, dur=1.8, fo=.5); pop(c['tuck'], .3); smp('squeak', c['tuck'] + .15, .2, dur=.4); whistle(c['cutRef'] + .1, .55, .6); chime(c['cutRef'] + .26, 86, .12); chime(c['cutRef'] + .36, 90, .12)
smp('cheer', c['cut13'], .75, a=.4, dur=c['calm'] - c['cut13'] + .15, fo=.3)
for i in range(3): thud(c['cut13'] + .3 + i * .4, .4)
# storm
smp('thunder', c['calm'] + .1, .4, dur=2, rate=.8, fi=.3, fo=.8); smp('thunder', c['tall'] + .02, .4, dur=1.6, rate=.9, fo=.8); zap(c['tall'], .3, .2, .4); slide(c['tall'] + .34, .35, 700, 260, .14); pop(c['tall'] + .56, .35); thud(c['tall'] + .68, .7); smp('thunder', c['tLt'], .95, dur=2.4, fo=1.0); thud(c['tLt'], .8); zap(c['tLt'], .5, .35)
for i in range(7): zap(c['tT2'] + .3 + i * .38, .22, .1 + .02 * i, (-1) ** (i + 1) * .7); smp('gasp', c['tHere'] + .1, .3)
for i in range(6): zap(c['tHere'] + .3 + i * .33, .3, .12 + .02 * i, (-1) ** i * .5)
thud(c['hit'], 1.2); smp('thunder', c['hit'], 1.0, fo=1.0); zap(c['hit'], .7, .5); zap(c['hit'] + .3, .4, .32, .3); boom(sfx, c['hit'], .6, 60, 26, .7)
dust_hiss(c['soot'], .5, .2); click_snap(c['soot'] + .12, .24); slide(c['tGO'] + .1, .4, 900, 300, .1); thud(c['fallGO'], .95); thud(c['fallGO'] + .2, .6)
# victory
smp('cheer', c['cut14'], .6, a=.4, dur=c['tWait'] - c['cut14'] + .02, fo=.05); pop(c['cut14'] + .1, .4); pop(c['cut14'] + .22, .4)
for i, m in enumerate([74, 78, 81, 86]): chime(c['fin'] + i * .09, m, .14)
pop(c['tSome'], .3); slide(c['tWait'] + .02, .3, 1500, 200, .16); heartbeat(c['tWait'] + .15, .4)
smp('choir', c['tDid'] - .3, .3, dur=3.0, fo=1.0); shimmer(c['tDid'] + .1, 2.2, .16, 1500)
for i, m in enumerate([74, 77, 81, 86, 89]): chime(c['tSt'] + i * .1, m, .13, (i - 2) / 3)
shimmer(c['tDiv'] + .1, 1.0, .14, 2200); slide(c['tDiv'] + .1, .8, 700, 1200, .05); pop(c['tDiv'] + .32, .35); smp('gasp', c['tDiv'] + .9, .25, dur=.35)
# finale
whoosh(c['cut15'], .5, .35); thud(c['cut15'] + .05, .5); smp('cheer', c['cut15'] + .1, .4, dur=2.8, fo=.6); smp('jet', c['cut15'] + .3, .3, a=.5, dur=1.6, fi=.4, fo=.6)
for i in range(4): pop(c['pick'] + i * .07, .36)
zap(c['cut15'] + .55, .4, .18, -.4); chime(c['cut15'] + .8, 81, .12, .4); whoosh(c['FR'], .35, .45, 300, 4000); smp('jet', c['FR'], .5, a=0, dur=DUR - c['FR'], fi=.12, fo=.005)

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
for a_, b_, gm, gf in [(c['tDid'], c['cut15'] - .1, .5, .4), (c['cut15'] + .02, DUR - .5, .75, .7), (c['tDoc'] + .1, c['quit'] + .5, .7, .55), (c['cut14'] + .02, c['cut14'] + .35, .55, .45), (ws('arrive') - .05, c['cut8'] - .06, .38, .16), (c['calm'] - .55, c['calm'] + .1, .5, .35), (ws('to') - .05, we('lose') - .02, .6, .3), (c['look1'] - .35, c['look1'] + .15, .4, .3), (ws('NFC') - .3, ws('NFC'), .7, .6), (ws('something') - .02, we('something'), .75, .6), (c['bolt0'] + .16, we('teams') + .05, .35, .25), (c['tLt'] + .12, c['tHere'] + .75, .5, .32), (ws('If') - .04, we('every'), .6, .4), (ws('might') - .04, we('be'), .55, .5), (c['g2'], we('gone'), .7, .6), (c['cut14'] + .35, ws('finally'), .7, .6), (ws('We\'re'), ws('grass'), .7, .6), (ws('The', 2) - .05, we('NFC'), .6, .5)]:
    fader(mus, a_, b_, gm); fader(sfx_out, a_, b_, gf)
sf.write(f'{OUT}/music.wav', mus.astype(np.float32), SR)
sf.write(f'{OUT}/sfx.wav', sfx_out.astype(np.float32), SR)
print('music/sfx written', N / SR, 's')
