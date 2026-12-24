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
def pizz(m, t, g=.16): n = int(.4 * SR); tt = np.arange(n) / SR; put(keys, (np.sin(2 * np.pi * mtof(m) * tt) + .4 * np.sin(4 * np.pi * mtof(m) * tt)) * np.exp(-tt / .09), t, g, .2)
def goofy(t0, t1, line, g=.17):
    t = t0; k = 0
    while t < t1 - .1:
        (bass_note(38 if (k // 4) % 2 == 0 else 33, t, .22, .3) if k % 2 == 0 else pizz(57, t, g * .7)); pizz(line[k % len(line)] + 12, t, g); t += B / 2; k += 1
def flute(m, t, d, g=.085): n = int((d + .15) * SR); tt = np.arange(n) / SR; f = mtof(m) * (1 + .005 * np.sin(2 * np.pi * 5.5 * tt) * np.minimum(1, tt / .2)); ph = 2 * np.pi * np.cumsum(f) / SR; put(lead, (np.sin(ph) + .18 * np.sin(2 * ph) + .02 * noise(n)) * np.minimum(1, tt / .05) * np.minimum(1, (n / SR - tt) / .15), t, g, .2)
def twang(m, t, g=.2): n = int(.9 * SR); tt = np.arange(n) / SR; put(keys, lp(saw(mtof(m), n, vib=.004), 2600) * np.exp(-tt / .28) * np.minimum(1, tt / .003), t, g, -.2)
G = groove
# 1 hook: tiger over buffalo, then a foot that is far too large. the finale runs straight back into this bar
G(0, c['cA2'], ['Dm'], .95, march=True); hit_(c['cA2'], .6); G(c['cA2'], c['foot0'] - .16, ['Bb', 'C'], 1.0, march=True); riser(music, c['foot0'], .5, .3); hit_(c['foot0'], 1.3); boom(perc, c['foot0'], .8, 52, 24, 1.4)
hit_(c['cA3b'], .9); choir('Dm', c['cA3b'], c['cA4'] - .3, .12); hit_(c['cA4'], .6); G(c['cA4'], c['cB1'] - .04, ['Dm', 'Bb'], 1.05, march=True)
# 2 Bengals sneak, a table is found, then the longest drum fill in Buffalo
for i, m in enumerate([50, 53, 52, 53, 50, 57, 56, 53, 50, 53, 52, 53]): pizz(m + 12, c['cB1'] + .05 + i * .22, .15); (bass_note(38, c['cB1'] + .05 + i * .22, .2, .28) if i % 2 == 0 else None)
G(c['cB3'] + .9, c['tUn'] - .1, ['Dm', 'Gm'], .8); nn = int((c['cB5'] - c['tSk']) * SR); k_ = np.linspace(0, 1, nn); put(music, np.sin(2 * np.pi * np.cumsum(38 + 20 * k_ ** 2) / SR) * k_, c['tSk'], .34)
t = c['tSk'] + .1; g = .12
while t < c['cB5'] - .08: taiko(t, g, dec=.22); g *= 1.07; t += B / 2
hit_(c['cB5'], 1.0); G(c['cB5'] + .05, c['slo'] - .02, ['Bb', 'C'], 1.12, march=True); hit_(c['slam'], 1.4); [pizz(m, c['cB7'] + .1 + i * .15, .2) for i, m in enumerate([62, 58, 50])]
# 3 pirates against horses: sea-shanty bounce, twang for the ranch, dead stop when the rope goes tight
goofy(c['cC1'], c['cC2'], [62, 65, 69, 65], .17); G(c['cC2'], c['cC3'] - .1, ['Dm', 'C'], .9)
for i, m in enumerate([62, 57, 53, 50]): twang(m, c['cC3'] + .06 + i * .16, .24)
[pizz(m, c['cC4'] + .2 + i * .22, .16) for i, m in enumerate([50, 49, 48])]; pad('Dm', c['cC4'] + .95, c['cC5'] - .3, .1, att=.2, bright=700, rel=.2); hit_(c['cC5'], .7); G(c['cC5'] + .05, c['kk'] - .02, ['Dm', 'Gm'], 1.1, march=True); slide_ = c['toss']; hit_(c['toss'], .8); riser(music, c['brd'], .8, .3); hit_(c['brd'], 1.2)
for i, m in enumerate([62, 66, 69, 74]): twang(m, c['cC7'] + .12 + i * .13, .2)
# 4 ram against longhorn: stare-down, heartbeat, silence, KA-BOOM
for i in range(5): bass_note([38, 38, 41, 38, 33][i], c['cD1'] + .05 + i * .28, .24, .32); twang([62, 62, 65, 62, 57][i], c['cD1'] + .05 + i * .28, .18)
G(c['cD2'], c['cD4'] - .04, ['Dm', 'Bb'], 1.0, march=True); riser(music, c['cD4'], .8, .35); hit_(c['hitH'], 1.6); boom(music, c['hitH'], .8, 60, 25, 1.4)
for i, m in enumerate([58, 57, 56, 55]): brass([m - 12, m], c['cD6'] + .05 + i * .17, .14 if i < 3 else .4, .38)
# 5 two bushes, one clock, and a sound they have both heard before
goofy(c['cE1'] + .04, c['cE2'], [57, 60, 57, 62], .14)
for i in range(9): pizz([74, 69][i % 2], c['cE2'] + .05 + i * .115, .11)
pad('Dm', c['cE2'], c['cE3'], .1, att=.4, bright=900); riser(music, c['cE4'], 1.0, .3); hit_(c['cE4'], .7); G(c['cE4'], c['tSee'] - .15, ['Dm', 'Bb'], 1.0); riser(music, c['sweep'], .4, .3); hit_(c['sweep'], 1.2); G(c['sweep'] + .1, c['cE5'] + .1, ['Bb', 'C'], 1.1, march=True)
for i, m in enumerate([62, 60, 57]): pizz(m, c['cE5'] + .3 + i * .16, .16)
# 6 birds: fanfare, dogfight, then tiptoe
for i, m in enumerate([62, 65, 69, 74]): brass([m, m - 5], c['cF1'] + .02 + i * .11, .1 if i < 3 else .4, .32)
G(c['cF2'], c['cF3'] - .1, ['Bb', 'C', 'Dm'], 1.1, march=True); hit_(c['ram'], .7)
for i in range(13): pizz([50, 57, 53, 57, 51, 57, 50, 45, 50, 57, 53, 49, 50][i], c['cF3'] + .06 + i * .152, .16)
choir('F', c['cF4'], c['cF5'], .16); pad('F', c['cF4'], c['cF5'], .1, att=.05, bright=2600); pizz(50, c['cF5'] + .1, .18); pizz(49, c['cF5'] + .35, .18); pad('Dm', c['cF5'], c['cG1'] - .1, .08, att=.2, bright=800)
# 7 the Giants' own fanfare. footsteps stop it. nothing. then him.
hit_(c['cG1'], .8); G(c['cG1'], c['cG2'], ['Dm', 'Bb'], 1.1, march=True)
for i, m in enumerate([62, 66, 69]): brass([m, m + 5], c['cG2'] + i * .1, .09 if i < 2 else .42, .34)
goofy(c['cG2'] + .5, c['cG3'] - .15, [62, 66, 69, 66], .15)
for i, x in enumerate(c['hits']): boom(perc, x, .75 + .09 * i); braam(x, .2 + .07 * i, dur=.9); brass([50 + i, 57 + i, 62 + i], x, .13, .36)
nn = int((c['tTi'] - c['cH1']) * SR); k_ = np.linspace(0, 1, nn); put(music, np.sin(2 * np.pi * np.cumsum(30 + 26 * k_ ** 2) / SR) * k_ ** 1.2, c['cH1'], .5)
riser(music, c['tTi'], .8, .5); choir('Dm', c['cH1'], c['tTi'], .15); hit_(c['tTi'], 1.7); boom(music, c['tTi'], .9, 60, 24, 1.6); choir('Dm', c['tTi'], c['cH4'], .2)
hit_(c['stomp'], 1.6); boom(music, c['stomp'], 1.0, 52, 22, 1.8); G(c['cH3'], c['cH4'], ['Dm', 'Bb'], .9, march=True); hit_(c['cH4'] - .22, .9)
pad('Dm', c['cH4'], c['GT'], .1, att=.05, bright=1000); hit_(c['GT'], .8); goofy(c['cH5'] + .05, c['cH6'] - .1, [62, 61, 62, 65, 64, 62], .16); G(c['cH6'], c['block2'] - .1, ['Dm', 'Gm'], 1.0, march=True); hit_(c['block2'], 1.2)
# 8 a slow oom-pah for a very relaxed Titan; heaven; the bang; one enormous sustained argument
for i in range(4): bass_note([26, 33][i % 2] + 12, c['cS1'] + .05 + i * .24, .2, .4)
choir('F', c['cS2'] - .5, c['cS4'], .19); pad('F', c['cS2'] - .3, c['cS3'], .13, att=.25, bright=2600); pad('C', c['cS3'], c['cS4'], .13, att=.1, bright=2800)
for i, m in enumerate([65, 69, 72, 77, 81, 77, 84, 81, 77, 72]): piano(m, c['cS2'] + .05 + i * .16, .8, .14)
for i, m in enumerate([62, 66, 69, 74]): brass([m, m - 5, m - 12], c['cS3'] + .02 + i * .1, .09 if i < 3 else .4, .36)
riser(music, c['blast'], .6, .45); hit_(c['blast'], 1.2); hit_(c['block'], 1.6); G(c['block'] + .1, c['cV2'], ['Dm', 'Bb', 'Gm', 'A'], 1.2, march=True); choir('Dm', c['block'], c['cV2'], .16)
for i in range(3): hit_(c['cV2'] + i * .07, .5)
G(c['cV2'] + .2, c['cW1'], ['Dm', 'A'], 1.25, march=True)
# 9 cut mid-bar to a sunny afternoon
for i in range(8): pizz([62, 66, 69, 66, 62, 57, 62, 66][i], c['cW1'] + .16 + i * .17, .1)
pizz(74, c['reach'] + .1, .16); pizz(78, c['reach'] + .2, .16); pizz(86, c['wink'], .2); riser(music, c['cX'], .7, .35); pizz(50, c['cW3'] + .03, .2)
# 10 finale: same key and bar as frame one, no ending
hit_(c['cX'], 1.2); G(c['cX'], DUR, ['Dm', 'Bb'], 1.0, march=True); riser(music, DUR, .9, .25)

mus = pads + bass + perc + keys + lead + music
mus = mus + reverb(pads * .6 + keys * .6 + lead * .7 + perc * .2, 1.6, 4500) * .4
gate = np.ones(N)
for a, b_ in [(c['foot0'] - .1, c['foot0'] - .01), (c['cB5'] - .08, c['cB5'] - .01), (c['tUn'] + .3, c['tSk'] - .02), (c['slo'], c['slam'] - .01), (c['cC3'] - .08, c['cC3'] + .01), (c['kk'], c['toss'] - .01), (c['block2'] - .06, c['block2'] - .01), (c['reach'] - .3, c['reach'] + .08), (c['cD4'], c['hitH'] - .01), (c['tSee'] - .1, c['sweep'] - .3), (c['cF4'] - .08, c['cF4'] - .01), (c['cG3'] - .05, c['hits'][0] - .01), (c['cG4'] + .1, c['cH1'] - .02), (c['tTi'] - .16, c['tTi'] - .01), (c['stomp'] - .1, c['stomp'] - .01), (c['block'] - .04, c['block'] - .01), (c['cW1'] - .01, c['cW1'] + .12), (c['cX'] - .06, c['cX'] - .01)]: gate[int(a * SR):int(b_ * SR)] = .02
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
for a, b_ in [(c['tUn'] + .25, c['tSk']), (c['slo'], c['slam'] - .01), (c['cC4'] + .1, c['cC5'] - .1), (c['cD4'], c['hitH'] - .02), (c['cG3'], c['tTi'] - .02), (c['cW1'], c['cX'])]: bed[int(a * SR):int(b_ * SR)] = .05
sfx *= signal.filtfilt([.002], [1, -.998], bed)[:, None]
def whistle(t, g=.4, dur=.6, **k): smp('whistle', t, g, dur=dur, fo=.08, **k)
STEP = c['hits']
def buzz(x): blip(x, 880, .26); blip(x + .08, 587, .26); boom(sfx, x, .25, 80, 40, .25)
def steps(t0, n, d, g=.16):
    for i in range(n): thud(t0 + i * d, g)
def gallop(t0, t1, g=.2, d=.13):
    t = t0
    while t < t1:
        for q in (0, .045, .08): boom(sfx, t + q, g * .5, 110, 55, .06); put(sfx, bp(noise(int(.05 * SR)), 300, 1800) * np.exp(-np.arange(int(.05 * SR)) / SR / .012), t + q, g * .5, np.sin(t * 9) * .5)
        t += d
def mega(t, g=1.0):   # a foot the size of a parking lot: slam, sub, debris
    thud(t, 1.3 * g); boom(sfx, t, 1.0 * g, 50, 21, 1.1); smp('cannon', t, .8 * g, rate=.55, fo=.7); smp('crash', t + .03, .45 * g, rate=.7, dur=1.1, fo=.5); crackle(t + .1, .7, .25 * g, 700)
# 1 hook
smp('tiger', .0, .8, dur=.9); whoosh(.25, .5, .5, 200, 1800); gallop(0, 1.4, .3, .1); smp('buffalo', .35, .5, dur=.9, pan=.4); smp('cheer', .3, .35, dur=1.2, a=.3); smp('crash', c['cA2'], .4, dur=.6); thud(c['cA2'], .6)
whoosh(c['foot0'] - .12, .5, .8, 60, 200); mega(c['foot0'], .95); smp('gasp', c['foot0'] + .1, .35, dur=.5); slide(c['foot0'] + .25, .4, 700, 420, .07); smp('thunder', c['cA3b'], .7, dur=.95, fo=.3); smp('lion', c['cA3b'] + .1, .4, rate=.45, dur=.7); whoosh(c['cA4'], .4, .5, 300, 3000); smp('cheer', c['cA4'], .5, dur=1.6, fo=.3); thud(c['cA4'], .7)
# 2 Bengals / Bills
for i in range(3): smp('tiger', c['cB1'] + .1 + i * .55, .22 + .05 * i, dur=.45, rate=1.15 - .1 * i, pan=(i - 1) * .5)
clank(c['cB3'] + .1, .1, 1700); clank(c['cB3'] + .22, .09, 2100, .4); smp('squeak', c['cB3'] + .5, .12, dur=.2); smp('buffalo', c['cB2'] + .25, .3, dur=.8, rate=1.15); pop(c['cB2'] + .1, .25)
chime(c['tUn'] + 1.0, 96, .16); [boom(sfx, c['tSk'] + .02 + i * .15, .2 + .07 * i, 60, 34, .2) for i in range(5)]; crackle(c['tSk'], .8, .22, 300); gallop(c['tSk'], c['cB4'], .1); gallop(c['cB4'], c['cB5'], .22); gallop(c['cB5'], c['cB6'] + .1, .34, .09); smp('gasp', c['tSk'] + .2, .3, dur=.5); smp('buffalo', c['rise'], .7, rate=.85, dur=1.4, fo=.3); smp('buffalo', c['cB5'], .9, dur=1.3); smp('buffalo', c['cB5'] + .4, .5, rate=1.15, dur=.9, pan=.5)
smp('crash', c['launch'], .7, dur=1.0, fo=.4); thud(c['launch'], 1.0); boing(c['launch'] + .02, .3, 200)
for i in range(3): smp('tiger', c['launch'] + .06 + i * .16, .4, rate=1.4 + .12 * i, dur=.4, pan=(i - 1) * .7)
slide(c['launch'], .9, 380, 1300, .1); buzz(c['launch'] + .14); [thud(c['launch'] + q, .5) for q in (.4, .7, 1.0)]; gallop(c['cB6'], c['cB6'] + .28, .4, .08); boing(c['cB6'] + .3, .3, 160); smp('buffalo', c['slo'], .5, rate=.6, dur=.4, fo=.05); whoosh(c['slo'] + .2, .4, .5, 1500, 120); smp('table', c['slam'] - .01, 1.0, fo=.3); smp('table', c['slam'] + .02, .7, rate=.75, fo=.4); thud(c['slam'], 1.4); [click_snap(c['slam'] + .06 + i * .07, .4 - .06 * i) for i in range(5)]; clank(c['slam'] + .3, .2, 520, .4); clank(c['slam'] + .5, .12, 610, -.4); [thud(c['cB7'] + .02 + i * .09, .45) for i in range(3)]; smp('squeak', c['cB7'] + .3, .1, dur=.15); smp('cheer', c['slam'] + .03, .5, a=.4, dur=.6, fo=.15)
# 3 Raiders / Broncos
whoosh(c['cC1'], .35, .35); clank(c['cC1'] + .2, .2, 2100, -.4); clank(c['cC1'] + .45, .16, 2500, .4); smp('laugh', c['cC1'] + .3, .3, dur=.8); smp('horse', c['cC2'] + .02, .7, dur=1.2); gallop(c['cC2'] + .3, c['cC3'], .14); pop(c['cC2'] + .8, .25)
for i in range(4): whoosh(c['cC3'] + .1 + i * .17, .2, .28, 300, 1200, (-1) ** i * .5)
[smp('squeak', c['cC4'] + .15 + i * .2, .1, dur=.2, rate=.7) for i in range(3)]; smp('steam', c['cC4'] + 1.1, .4, dur=.4); smp('horse', c['cC5'], .8, rate=1.05, dur=1.0); gallop(c['cC5'] + .15, c['kk'], .3, .1); smp('squeak', c['kk'] + .1, .12, dur=.2, rate=.6); slide(c['kk'] + .1, max(.15, c['toss'] - c['kk'] - .12), 200, 420, .08)
boing(c['cC5'] + .24, .3, 200); mega(c['toss'], .8); smp('cannon', c['toss'], .8, rate=1.1, fo=.3); [clank(c['toss'] + .15 + i * .13, .2, 1900 + 250 * i, (-1) ** i * .5) for i in range(5)]
boing(c['toss'], .4, 220); slide(c['toss'], .85, 420, 1500, .13); whoosh(c['toss'] + .1, .7, .5, 200, 2400); smp('crash', c['brd'], .8, rate=1.15, dur=1.0, fo=.4); thud(c['brd'], 1.0); zap(c['brd'], .5, .4); zap(c['brd'] + .3, .3, .22, .4); buzz(c['brd'] + .16); crackle(c['brd'] + .1, .5, .3, 700)
smp('horse', c['cC7'] + .1, .5, rate=1.15, dur=.9); pop(c['hatOn'], .4)
# 4 Rams / Texans
whoosh(c['cD1'], .4, .35); smp('steam', c['cD1'] + .3, .35, dur=.35, pan=-.4); smp('steam', c['cD1'] + .75, .35, dur=.35, pan=.4); smp('buffalo', c['cD1'] + .2, .3, rate=1.35, dur=.6)
for i in range(4): thud(c['cD2'] + .1 + i * .2, .4); dust_hiss(c['cD2'] + .1 + i * .2, .2, .3, (-1) ** i * .4)
smp('steam', c['cD2'] + .7, .5, dur=.4); gallop(c['cD3'], c['cD4'], .34, .085); whoosh(c['cD4'], .5, .6, 120, 900); heartbeat(c['cD4'] + .08, .6); smp('gasp', c['cD4'] + .3, .15, dur=.3)
smp('crash', c['hitH'], 1.0, fo=.5); smp('cannon', c['hitH'], .9, rate=.75, fo=.6); mega(c['hitH'], .9); clank(c['hitH'], .6, 210); smp('table', c['hitH'] + .3, .5, rate=.8)
for i in range(8): clank(c['hitH'] + .22 + i * .13, .2 - .018 * i, 260 + 70 * (i % 4), (-1) ** i * .6); thud(c['hitH'] + .3 + i * .14, .3)
buzz(c['hitH'] + .24); [(thud(q, .7), boing(q + .02, .2, 170)) for q in (c['land1'], c['land2'])]; crackle(c['cD6'], .6, .25, 600); clank(c['cD6'] + .5, .25, 240, .4); smp('steam', c['cD6'] + .8, .25, dur=.4); shimmer(c['cD6'] + .1, .9, .06, 1900)
# 5 Jaguars / Panthers
for i in range(4): dust_hiss(c['cE1'] + .08 + i * .3, .24, .5, (-1) ** i * .7)
smp('tiger', c['cE1'] + .35, .16, rate=1.3, dur=.35, pan=-.7); smp('tiger', c['cE1'] + .85, .16, rate=.85, dur=.4, pan=.7)
for i in range(9): blip(c['cE2'] + .05 + i * .115, 1500 if i % 2 else 1100, .09)
boom(sfx, c['cE2'] + .55, .6, 46, 24, .7); smp('tiger', c['cE3'] + .1, .4, rate=1.2, dur=.5, pan=-.5); smp('tiger', c['cE3'] + .55, .45, rate=.8, dur=.6, pan=.5); whoosh(c['cE4'] + .1, .4, .6, 200, 2200); smp('tiger', c['cE4'] + .05, .8, dur=.9)
gallop(c['tSee'] - .3, c['sweep'], .16); smp('gasp', c['tSee'], .35, dur=.4); smp('buffalo', c['sweep'] - .12, .95, dur=1.4); smp('crash', c['sweep'] + .06, .7, dur=1.0, fo=.4); thud(c['sweep'] + .06, 1.0); gallop(c['sweep'], c['cE5'] + .3, .36, .085); buzz(c['sweep'] + .32); smp('squeak', c['cE5'] + .4, .12, dur=.2)
# 6 Eagles / Ravens
whoosh(c['cF1'], .5, .45); smp('eagle', c['cF1'] + .05, .5, dur=1.0); smp('eagle', c['cF2'] + .5, .35, rate=1.15, dur=.6, pan=-.5); smp('caw', c['cF2'] + .05, .5, pan=.5); smp('caw', c['ram'] + .2, .4, rate=1.2, dur=.5, pan=.5); smp('flock', c['cF2'], .5, dur=1.5, fi=.1, fo=.2); [thud(q, .7) for q in c['sky3']]; pop(c['ram'] + .02, .4)
for i in range(6): whoosh(c['cF1'] + .2 + i * .3, .24, .22, 300, 1500, (-1) ** i * .6)
for i in range(8): blip(c['cF3'] + .06 + i * .23, 1500 + 120 * (i % 2), .05); smp('squeak', c['cF3'] + .08 + i * .23, .05, dur=.12)
shimmer(c['cF4'], .8, .2, 1500); chime(c['cF4'] + .02, 86, .16); chime(c['cF4'] + .12, 90, .14); boom(sfx, c['cF4'] + .25, .5, 46, 24, .6); slide(c['cF5'] + .3, .3, 380, 300, .08); smp('caw', c['cF5'] + .75, .22, rate=1.2, dur=.4)
# 7 Giants. footsteps. quiet. the Titan
whoosh(c['cG1'], .4, .4); smp('cheer', c['cG1'] + .1, .4, dur=1.6, fo=.2); smp('buffalo', c['cG1'] + .35, .3, rate=1.3, dur=.7)
for q in (.2, .62, 1.04): thud(c['cG1'] + q, .75); boom(sfx, c['cG1'] + q, .4, 70, 32, .5)
for i in range(4): smp('squeak', c['cG2'] + .15 + i * .29, .09, dur=.14, rate=.9)
smp('buffalo', c['cG2'] + .5, .14, rate=1.6, dur=.4); clank(c['cG2'] + .3, .12, 300, .5); clank(c['cG2'] + .9, .12, 340, .5); slide(c['cG3'] - .3, .25, 500, 300, .06)
for i, x in enumerate(c['hits']):
    mega(x, .55 + .14 * i); click_snap(x + .02, .35); blip(x + .02, 880 - 90 * i, .22); blip(x + .08, 587 - 60 * i, .18)
smp('gasp', c['hits'][0] + .1, .35, rate=1.1, dur=.6); smp('horse', c['hits'][1] + .05, .35, rate=1.2, dur=.6, pan=.5); gallop(c['hits'][0], c['cG4'], .14, .1)
slide(c['tUp'] + .1, .5, 620, 330, .035); boom(sfx, c['last'], .9, 48, 22, .9)
smp('thunder', c['cH1'], .3, dur=.7, fo=.2); mega(c['tTi'], 1.15); smp('thunder', c['tTi'], 1.0, dur=2.2, fo=1.0); smp('lion', c['tTi'] + .04, .8, rate=.45, dur=1.3); smp('bear', c['tTi'] + .02, .7, rate=.5, dur=1.0); zap(c['tTi'], .4, .3)
whoosh(c['stomp'] - .16, .5, .9, 50, 160); mega(c['stomp'], 1.5); smp('thunder', c['stomp'] + .05, .6, rate=.8, dur=1.5, fo=.8); smp('gasp', c['stomp'] + .16, .3, dur=.5); dust_hiss(c['stomp'] + .1, .9, .4); whoosh(c['cH3'] + .4, .9, .55, 80, 500); hum(c['cH3'], c['cH4'], 46, .18, 3)
whoosh(c['cH4'] + .15, .6, .6, 70, 260); pop(c['GT'], .45); smp('squeak', c['GT'] + .02, .3, dur=.3); smp('gasp', c['GT'] + .05, .5, rate=1.2, dur=.5); slide(c['GT'] + .06, .55, 340, 1100, .12)
for i in range(4): smp('squeak', c['cH5'] + .1 + i * .28, .11, dur=.15, rate=1.2)
pop(c['cH5'] + .28, .3); hum(c['cH5'], c['cH6'], 50, .14, 2); smp('bear', c['cH5'] + .75, .3, rate=.5, dur=.6)
gallop(c['cH6'] + .28, c['pun'][0], .3, .1)
for x in c['pun']: thud(x, 1.0); clank(x, .4, 190); smp('crash', x, .3, rate=1.3, dur=.4)
smp('bear', c['cH7'], .3, rate=.55, dur=.5); gallop(c['cH7'], c['block2'], .35, .09); mega(c['block2'], 1.0); boing(c['block2'] + .03, .25, 120); [smp('squeak', c['block2'] + .25 + i * .16, .13, dur=.12) for i in range(4)]
# 8 Saints
for i in range(4): smp('bear', c['cS1'] + .28 + i * .2, .5, rate=.6, dur=.2, a=.1)
for i in range(3): thud(c['cS1'] + .3 + i * .32, .35)
smp('choir', c['cS2'] - .45, .7, dur=3.2, fo=.7); shimmer(c['cS2'] - .2, 1.8, .22, 1500); whoosh(c['cS2'], .9, .45, 300, 1400)
for i, m in enumerate([77, 81, 84, 89]): chime(c['cS3'] + i * .09, m, .15, (i - 1.5) / 2)
hum(c['cS3'] + .2, c['blast'], 180, .12, 14); whoosh(c['blast'] - .1, .6, .7, 300, 3200); zap(c['blast'], .4, .4); smp('cannon', c['blast'], .7, rate=.9, fo=.4); mega(c['block'], 1.1); smp('thunder', c['block'], .9, dur=1.6, fo=.7); clank(c['block'], .5, 160)
hum(c['block'], c['cW1'] - .02, 74, .16, 8)
for i in range(11): zap(c['block'] + .2 + i * .33, .26, .2, (-1) ** i * .6)
smp('lion', c['cS5'] + .2, .5, rate=.5, dur=1.2); smp('crash', c['cV'] + .28, .6, dur=1.0, fo=.4); smp('cheer', c['cV'], .4, dur=1.6); pop(c['cV'] + .18, .35); pop(c['cV'] + .55, .35); thud(c['cV'] + .3, .8); thud(c['cV'] + .9, .8)
for i in range(3): whoosh(c['cV2'] + i * .04, .24, .5, 300, 2600); thud(c['cV2'] + .06 + i * .04, .5)
smp('lion', c['cV2'] + .1, .4, rate=.55, dur=.85, fo=.02); smp('bear', c['cV2'] + .25, .4, rate=.8, dur=.7, fo=.02)
# 9 heist: birdsong and very small feet
for i in range(4): blip(c['cW1'] + .2 + i * .33, 3100 + 500 * (i % 2), .035, .5); blip(c['cW1'] + .26 + i * .33, 3700, .03, .5)
for i in range(6): smp('squeak', c['cW1'] + .14 + i * .2, .09, dur=.12, rate=1.1)
clank(c['reach'] + .02, .16, 1500); pop(c['reach'] + .1, .35); chime(c['wink'], 96, .2); smp('caw', c['fly'], .55, rate=1.1, dur=.6); whoosh(c['fly'] + .12, .5, .7, 300, 2800); smp('flock', c['fly'], .4, dur=.5)
slide(c['cW3'] + .05, .2, 420, 520, .08); smp('gasp', c['cW3'] + .1, .5, rate=.85, dur=.35); smp('lion', c['cW3'] + .22, .55, rate=.6, dur=.45); pop(c['cW3'] + .22, .4)
# 10 finale
smp('caw', c['cX'] + .1, .6); whoosh(c['cX'], .6, .6, 200, 2600); smp('cheer', c['cX'] + .1, .5, dur=3.2, fo=.6); smp('lion', c['cX'] + .3, .3, rate=.5, dur=1.2)
for i, q in enumerate([.1, .9, 1.7, 2.5, 3.3, 4.1]): mega(c['cX'] + q, .5 if i else .7)
for i in range(4): pop(c['pick'] + i * .07, .36)
smp('caw', c['cX'] + 2.6, .25, pan=.5, rate=1.1); smp('tiger', c['cX'] + 4.4, .2, dur=.5); whoosh(c['FR'] - .1, .5, .6, 200, 2200); gallop(c['FR'], DUR, .3, .1); smp('tiger', c['FR'] - .02, .4, dur=.4, fo=.05)

FADE = [(ws('stadium') - .14, ws('loses') + .3, .55, .7), (c['cE1'] - .02, we('other') + .02, .45, .4), (ws('up') - .05, ws('up') + .21, .6, .35), (c['cS1'] - .02, we('Titan') + .02, .5, .42), (ws('you', 2) - .1, ws('Saints') - .02, .5, .55), (c['cF3'], c['cF5'], .7, .7), (c['cW1'], c['cW3'], .5, .55), (c['pick'] - .05, we('battle') + .05, .6, .45)]
sfx_out = sfx + reverb(sfx, 1.6, 6000, seed=9) * 0.3
for a_, b_ in [(c['cG4'] + .12, c['last'] - .02), (c['last'] + .28, c['cH1']), (c['cW1'], c['cW1'] + .12), (c['tTi'] - .16, c['tTi'] - .015)]:   # true quiet: tails and reverb are cut as well
    k_ = np.ones(N); k_[int(a_ * SR):int(b_ * SR)] = .06; k_ = signal.filtfilt([.004], [1, -.996], k_); sfx_out *= k_[:, None]; mus *= k_[:, None]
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
for a_, b_, gm, gf in FADE:
    fader(mus, a_, b_, gm); fader(sfx_out, a_, b_, gf)
sf.write(f'{OUT}/music.wav', mus.astype(np.float32), SR)
sf.write(f'{OUT}/sfx.wav', sfx_out.astype(np.float32), SR)
print('music/sfx written', N / SR, 's')
