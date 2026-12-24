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
# 1 hook: the bar the finale ends on, a rising wrong-note slide as the hand arrives, dead stop on WAIT
G(0, c['GRAB'] - .02, ['Dm'], .8); boom(perc, c['GRAB'], .7); riser(music, c['cutB'], .75, .3); hit_(c['cutB'], .8)
for i in range(4): pizz([62, 63][i % 2], c['cutB'] + .14 + i * .16, .15)
hit_(c['cutC'], .7); choir('Dm', c['cutC'], c['cutD'] - .2, .12); hit_(c['cutD'], .9); G(c['cutD'], c['cut2'] - .04, ['Dm', 'Bb'], 1.05, march=True)
# 2 eagles: heroic fanfare, then the flock eats the key
for i, m in enumerate([62, 65, 69, 74]): brass([m, m - 5], c['cut2'] + .02 + i * .13, .11 if i < 3 else .55, .32)
G(c['cut2'] + .1, c['tBal'], ['Bb', 'C'], .95); twang(50, c['tBal'] + .5, .25)
nn = int((c['dk1'] - c['tBal']) * SR); k_ = np.linspace(0, 1, nn); put(music, np.sin(2 * np.pi * np.cumsum(40 + 18 * k_ ** 2) / SR) * k_, c['tBal'], .38); choir('Dm', c['tBal'] + .4, c['dk1'], .15)
t = c['tBal'] + .5; g = .13
while t < c['dk1'] - .1: taiko(t, g, dec=.25); g *= 1.09; t += B / 2
riser(music, c['dk1'], 1.2, .35); hit_(c['lamp'], .9)
for i in range(6): pizz([50, 51, 50, 53, 50, 49][i], c['cutF1'] + .1 + i * .19, .16)
for i, m in enumerate([62, 66, 69]): pizz(m, c['reveal'] + .12 + i * .07, .16)
hit_(c['oE'], .6)
# 3 steel: anvil-heavy work groove, triumphant chord, whistle, everything stops; lunch gets a lazy bass and a flute
hit_(c['h1'], .6); hit_(c['h2'], .6); G(c['h2'] + .1, c['up1'], ['Dm', 'Gm'], 1.0, march=True)
for i, m in enumerate([62, 66, 69, 74]): brass([m, m - 5, m - 12], c['up1'] - .02 + i * .09, .08 if i < 3 else .28, .4)
for m, d, L_ in [(74, .1, .3), (72, .44, .2), (69, .68, .5)]: flute(m, c['cutL'] + d, L_, .09)
for i in range(3): bass_note([38, 45, 38][i], c['cutL'] + .1 + i * .36, .3, .28)
# 4 Texas: swagger, then all of it at once; Dallas gets the slowest guitar again
for i, (m, d) in enumerate([(62, 0), (69, .2), (62, .4), (69, .6), (65, .78)]): twang(m, c['cut4'] + .06 + d)
for i in range(4): bass_note(38, c['cut4'] + i * .22, .2, .3)
hit_(c['zo'], .8); G(c['zo'], c['cut4b'], ['D', 'Gsus'], 1.05, march=True); twang(50, c['cut4b'] + .1, .34); twang(45, c['cut4b'] + .32, .34)
for i in range(6): taiko(c['tNot'] + .02 + i * .085, .12 + .06 * i, dec=.2)
hit_(c['run'], .9); G(c['run'], c['cutF'] - .04, ['D', 'Gsus'], .95, march=True)
for i, m in enumerate([58, 57, 56, 55]): brass([m - 12, m], c['o5'] + .02 + i * .16, .13 if i < 3 else .36, .4)
# 5 stampede, and the longest drum fill in Buffalo
G(c['cut5'], c['smash'] - .03, ['Dm', 'Bb'], 1.1, march=True); hit_(c['smash'], 1.1); G(c['smash'] + .35, c['tTab'] - .1, ['Bb', 'C'], .95)
pad('F', c['tTab'], c['jump'], .1, att=.05, rel=.2, bright=2400)
for i, m in enumerate([65, 69, 72, 77]): pizz(m, c['tTab'] + .02 + i * .06, .12)
riser(music, c['fzA'], .4, .3); hit_(c['imp'], 1.4); G(c['imp'] + .14, c['cut6'], ['Bb', 'C'], 1.05, march=True)
# 6 war groove -> clash -> a tired little waltz for the referee
G(c['cut6'], c['tDet'], ['Dm', 'Gm'], 1.0); hit_(c['tDet'] + .3, .7); riser(music, c['bang'], .6, .3); hit_(c['bang'], 1.2); G(c['bang'] + .1, c['cut7'] + .3, ['Dm', 'Gm'], 1.1, march=True)
for i, m in enumerate([62, 60, 57, 55, 53]): twang(m, c['toss'] + .1 + i * .3, .22); bass_note(m - 24, c['toss'] + .1 + i * .3, .24, .26)
# 7 nothing but footsteps
pad('A', c['cut8'], c['st1'] - .1, .07, att=.2, bright=800)
for i, x in enumerate([c['st1'], c['st2']] + c['hits']): boom(perc, x, .7 + .07 * i); braam(x, .16 + .06 * i, dur=1.0)
nn = int((c['cut9'] - c['st2']) * SR); k_ = np.linspace(0, 1, nn); put(music, np.sin(2 * np.pi * (36.7 + 6 * k_) * np.arange(nn) / SR) * k_ ** 1.5, c['st2'], .3)
for i, x in enumerate(c['hits']): brass([50 + i, 57 + i, 62 + i], x, .13, .36)
# 8 the Giants' own fanfare; the shadow lands on it; whisper; full reveal
hit_(c['cut9'], .7); G(c['cut9'], c['tBk'], ['Dm', 'Bb'], 1.0, march=True)
for i, m in enumerate([62, 66, 69]): brass([m, m + 5], c['tBk'] + i * .1, .09 if i < 2 else .42, .34)
pad('Dm', c['shade'], c['cut10'], .08, att=.4, bright=700); choir('Dm', c['cut9b'], c['tUp'], .08)
for i, m in enumerate([62, 61, 60, 59]): pizz(m, c['tUp'] + .02 + i * .17, .14)
riser(music, c['tTi'], .95, .45); choir('Dm', c['cut10'], c['tTi'], .13); hit_(c['tTi'], 1.6); boom(music, c['tTi'], .8, 60, 25, 1.5)
choir('Dm', c['tTi'], c['cut10d'], .15); braam(c['cut10c'] + .1, .45); pad('Dm', c['cut10c'], c['stomp'], .1, att=.1, bright=1000); hit_(c['stomp'], 1.3)
goofy(c['cut10e'] + .05, c['cut10f'], [62, 61, 62, 65, 64, 62, 61, 57], .15)
for i in range(6): pizz([57, 58, 60, 61, 62, 63][i], c['cut10f'] + .1 + i * .1, .15)
pizz(74, c['cut10f'] + .82, .18)
# 9 the lightning trick, dead air, delivered back
G(c['cut11'], c['chg'], ['Bb', 'C'], .95); pad('Dm', c['chg'], c['fire'], .12, att=.2, bright=1700); riser(music, c['fire'], .8, .4); hit_(c['fire'], 1.1)
pad('Gm', c['fire'] + .3, c['grab'] - .05, .1, att=.1, bright=1100); boom(perc, c['grab'], .9); pizz(50, c['cut11c'] + .12, .16)
riser(music, c['thr'], .5, .3); hit_(c['thr'], .8); hit_(c['boom'], 1.6)
for i, m in enumerate([58, 57, 56, 55]): brass([m - 12, m], c['oC'] + .02 + i * .11, .09 if i < 3 else .2, .38)
# 10 trophy: smug march, wrong, heaven, stare-down
goofy(c['cut12'] + .08, c['tWr'] - .1, [62, 66, 69, 66], .14); hit_(c['tWr'], 1.0)
choir('F', c['tWr'], c['cut12c'], .17); pad('F', c['tWr'], c['tSt'], .12, att=.1, bright=2600); pad('C', c['tSt'], c['cut12c'], .12, att=.1, bright=2600)
for i, m in enumerate([65, 69, 72, 77, 81, 77, 84, 81]): piano(m, c['cut12b'] + .05 + i * .14, .8, .14)
hit_(c['cut12c'], .9); G(c['cut12c'], c['cut12d'], ['Dm', 'Bb'], 1.05, march=True); choir('Dm', c['cut12c'], c['cut12d'], .12)
t = c['cut12d'] + .02
for m in [50, 50, 51, 50, 50, 53, 51, 50, 49]: twang(m, t, .24); t += .29
for x in (c['cut12d'], c['ey2'], c['ey3'], c['ey4']): taiko(x, .5, dec=.4)
# 11 the heist: tiptoe
for i in range(12): pizz([50, 57, 53, 57, 51, 57, 50, 45, 50, 57, 53, 49][i], c['cut13'] + .06 + i * .145, .16)
pizz(81, c['cut13b'] + .1, .2); riser(music, c['cut14'], .45, .3)
# 12 finale: same key and bar as frame one, no ending
hit_(c['cut14'], 1.0); G(c['cut14'], DUR, ['Dm', 'Bb'], 1.0, march=True); riser(music, DUR, .9, .25)

mus = pads + bass + perc + keys + lead + music
mus = mus + reverb(pads * .6 + keys * .6 + lead * .7 + perc * .2, 1.6, 4500) * .4
gate = np.ones(N)
for a, b_ in [(c['cutB'] - .08, c['cutB'] - .01), (c['up1'] + .5, c['cutL'] + .02), (c['stl'] - .3, c['cut4'] - .01), (c['tNot'] - .06, c['tNot'] + .02), (c['cutF'] - .02, c['o5'] - .01), (c['fzA'] + .04, c['imp'] - .01), (c['cut7'] + .3, c['toss'] + .02), (c['tQ'] + .3, c['cut8'] - .02), (c['st1'] - .4, c['st1'] - .02), (c['shade'] - .2, c['shade'] - .02), (c['tTi'] - .14, c['tTi'] - .01), (c['cut10b'], c['cut10c'] - .02), (c['cut11'] - .06, c['cut11'] - .01), (c['grab'] + .22, c['cut11d'] - .02), (c['thr'] + .22, c['boom'] - .01), (c['tWr'] - .2, c['tWr'] - .01), (c['ey4'] + .5, c['cut13'] + .01), (c['shh'] + .5, c['cut13b'] + .02)]: gate[int(a * SR):int(b_ * SR)] = .03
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
for a, b_ in [(c['tW'] + .5, c['cut4']), (c['fzA'], c['imp'] - .02), (c['st1'] - .55, c['cut9']), (c['shade'], c['tTi'] - .02), (c['cut10b'], c['cut11']), (c['grab'] + .1, c['boom'] - .02), (c['tWr'], c['cut14'])]: bed[int(a * SR):int(b_ * SR)] = .05
sfx *= signal.filtfilt([.002], [1, -.998], bed)[:, None]
def whistle(t, g=.4, dur=.6, **k): smp('whistle', t, g, dur=dur, fo=.08, **k)
STEP = [c['st1'], c['st2']] + c['hits']
def buzz(x): blip(x, 880, .26); blip(x + .08, 587, .26); boom(sfx, x, .25, 80, 40, .25)
def steps(t0, n, d, g=.16):
    for i in range(n): thud(t0 + i * d, g)
# 1 hook
heartbeat(.02, .5); heartbeat(.4, .4); slide(.12, .55, 420, 760, .06); whoosh(c['GRAB'] + .1, .7, .55, 90, 260); smp('gasp', c['GRAB'] + .12, .35, dur=.4); thud(1.18, .6); clank(1.18, .16, 240); whoosh(c['cutB'], .5, .6, 200, 1800); slide(c['cutB'] - .15, .5, 300, 900, .14)
pop(c['cutB'] + .1, .35); 
for i in range(3): smp('squeak', c['cutB'] + .2 + i * .22, .14, dur=.16, rate=1.1 + .1 * i)
smp('cheer', c['cutC'], .55, dur=.7, rate=1.25, fo=.1); smp('gasp', c['cutC'], .5, dur=.5); whoosh(c['cutD'], .4, .5, 300, 3000)
steps(c['cutD'], 11, .095, .24); smp('lion', c['cutD'] + .12, .4, dur=.7, pan=.5); smp('caw', c['cutD'] + .3, .3, dur=.6, pan=-.4); clank(c['cutD'] + .4, .1, 600)
# 2 eagles / ravens
whoosh(c['cut2'], .5, .4); smp('eagle', c['cut2'] + .1, .4, dur=.9); smp('eagle', c['cut2b'] + .1, .28, rate=.9, dur=.5)
for i in range(12): whoosh(c['cut2'] + .1 + i * .2, .2, .1, 200, 600, (-1) ** i * .5)
smp('caw', c['tBal'] + .42, .35, pan=.5); smp('flock', c['tBal'] + .3, .34, fi=.8, dur=2.9, fo=.4); smp('flock', c['cut2c'] - .1, .5, a=.4, dur=2.3, rate=.92, fi=.3, fo=.15); smp('eagle', ws('so'), .4, rate=1.2, dur=.5)
smp('gasp', c['cut2c'] + .1, .25, dur=.5); slide(c['dk1'] - .45, .42, 420, 90, .14); clank(c['lamp'], .4, 180); click_snap(c['lamp'], .5); hum(c['lamp'], c['cutF1'] + .2, 120, .05)
click_snap(c['cutF1'] + .06, .4); smp('caw', c['cutF1'] + .75, .14, pan=-.6, dur=.5); smp('squeak', c['cutF1'] + .2, .1, dur=.2); click_snap(c['reveal'] + .08, .35); smp('caw', c['reveal'] + .22, .3, rate=1.25, dur=.4); pop(c['reveal'] + .2, .3)
thud(c['oE'], .7); buzz(c['oE']); whoosh(c['cut3'] - .12, .3, .3)
# 3 steel
for x in (c['h1'], c['h2']): clank(x, .7, 330); clank(x, .3, 517); thud(x, .8)
whoosh(c['cut3b'] + .1, .3, .3); clank(c['clk1'], .6, 250); thud(c['clk1'], .6); zap(c['clk1'], .3, .2); 
for i in range(8): x = c['up0'] + .1 + i * (c['up1'] - c['up0']) / 8; thud(x, .45); clank(x, .16, 260 + 40 * (i % 4), (-1) ** i * .4)
clank(c['up1'], .5, 200); thud(c['up1'], .9); smp('steam', c['tW'], .75, dur=1.05, fo=.25)
for q in (.14, .22): clank(c['cutL'] + q, .1, 900)
for i in range(3): crackle(c['cutL'] + .35 + i * .25, .16, .22, 700)
smp('caw', c['stl'] - .42, .1, rate=1.2, dur=.3, pan=.6); clank(c['stl'] + .1, .14, 1900, .4); pop(c['stl'] - .05, .3); whoosh(c['stl'] + .38, .3, .16, 300, 900, .5)
for q in range(3): blip(c['stl'] + .22 + q * .05, 4200, .04)
# 4 Texas / Dallas
whoosh(c['cut4'], .4, .35); click_snap(c['cut4'] + .3, .15); clank(c['cut4'] + .45, .08, 1900); whoosh(c['zo'] + .35, .9, .6, 200, 2200); smp('cheer', c['zo'] + .25, .6, dur=1.9, fo=.4); smp('horn', c['zo'] + .7, .22, rate=1.5, dur=.6, pan=.5); steps(c['zo'] + .3, 14, .12, .13)
slide(c['tNot'] - .25, .22, 900, 600, .07); pop(c['tNot'], .3); steps(c['tNot'], 7, .08, .22); smp('buffalo', c['run'] - .05, .4, dur=1.3, rate=1.2, fo=.2); smp('cheer', c['run'], .55, a=.3, dur=1.35, fo=.1); smp('horn', c['run'] + .7, .3, rate=1.45, dur=.4, pan=.4); whoosh(c['run'] + .15, .4, .5, 300, 3000); slide(c['run'] + .15, .9, 500, 1100, .08)
thud(c['o5'], .6); buzz(c['o5']); slide(c['o5'] + .25, .55, 700, 330, .07)
# 5 buffalo / table
smp('buffalo', c['cut5'], .85, dur=1.5, fo=.3); steps(c['cut5'], 15, .085, .3); smp('buffalo', c['cut5b'], .6, a=.3, dur=1.1, rate=.9); smp('crash', c['smash'], 1.0, fo=.5); clank(c['smash'], .5, 210); clank(c['smash'] + .16, .3, 330, .4); clank(c['smash'] + .34, .25, 280, -.4); thud(c['smash'], 1.1); buzz(c['smash'] + .2)
crackle(c['smash'] + .55, .18, .25, 700)
for i in range(4): thud(c['smash'] + .35 + i * .12, .25)
smp('cheer', c['cut5c'], .35, dur=1.7, fo=.3); chime(c['tTab'] + .02, 86, .16); chime(c['tTab'] + .12, 90, .14); boing(c['jump'], .3, 200); slide(c['jump'], .3, 400, 1200, .12); heartbeat(c['fzA'] + .08, .45)
slide(c['imp'] - .16, .15, 1300, 500, .14); smp('table', c['imp'] - .01, 1.0, fo=.4); smp('crash', c['imp'], .6, rate=1.2, dur=.8, fo=.4); thud(c['imp'], 1.3); smp('cheer', c['imp'] + .12, .8, a=.4, dur=1.0, fo=.25); pop(c['imp'] + .22, .4)
# 6 vikings / lions / resignation
smp('horn', c['cut6'], .4, dur=.9, rate=.85); smp('cheer', c['cut6'] + .1, .35, rate=.85, dur=1.2, a=.4); steps(c['cut6'], 14, .11, .22); smp('lion', c['tDet'] + .28, .8, dur=.8); steps(c['tDet'] + .1, 9, .12, .22)
smp('crash', c['bang'], .8, rate=1.1, dur=.9, fo=.4); thud(c['bang'], 1.2); clank(c['bang'], .4, 260); buzz(c['bang'] + .2)
for i in range(6): clank(c['bang'] + .16 + i * .13, .12, 420 + 90 * (i % 3), (-1) ** i * .5); thud(c['bang'] + .1 + i * .14, .25)
smp('squeak', c['strip'] - .05, .2, dur=.2); whoosh(c['toss'], .3, .4); clank(c['drop'] + .47, .12, 2300); clank(c['drop'] + .62, .06, 2300); pop(c['tQ'] - .22, .4)
steps(c['tQ'] + .45, 4, .24, .1); whoosh(c['tw'] - .3, .3, .22, 300, 800, -.3); smp('whistle', c['tw'], .55, dur=.3, fo=.06); smp('caw', c['tw'] + .24, .14, rate=1.3, dur=.3, pan=.5)
# 7 footsteps
smp('gasp', c['st1'] + .12, .18, dur=.4)
for i, x in enumerate(STEP): thud(x, .75 + .07 * i); boom(sfx, x, .55, 55, 24, .8)
for k in range(8): clank(c['st2'] + .06 + k * .07, .09 - .008 * k, 2300 + 300 * (k % 3), (k % 3 - 1) * .5)
slide(c['st2'] + .08, .4, 500, 900, .04)
for i, x in enumerate(c['hits']): click_snap(x + .02, .35); blip(x + .02, 880 - 90 * i, .24); blip(x + .08, 587 - 60 * i, .2)
smp('gasp', c['hits'][0], .3, rate=1.1, dur=.6)
# 8 giants / titans
for q in (.3, .75, 1.2): thud(c['cut9'] + q, .5)
smp('cheer', c['cut9'] + .1, .4, dur=2.1, fo=.2); whoosh(c['shade'] + .3, 1.1, .5, 60, 180); smp('gasp', c['shade'] + .55, .22, dur=.6); slide(c['tUp'], .45, 700, 330, .07); heartbeat(c['cut10'] + .1, .5); heartbeat(c['cut10'] + .5, .55)
thud(c['tTi'], 1.4); smp('thunder', c['tTi'], 1.0, dur=2.0, fo=1.0); boom(sfx, c['tTi'], .8, 58, 24, 1.0); smp('lion', c['tTi'] + .05, .35, rate=.5, dur=1.0); smp('gasp', c['cut10b'] + .02, .6, dur=.45, fo=.1)
hum(c['cut10c'], c['cut10d'] + .1, 48, .16, 3); zap(c['cut10c'] + .12, .3, .14); dust_hiss(c['cut10c'], .9, .2); whoosh(c['stomp'] - .1, .4, .6, 60, 160); thud(c['stomp'], 1.4); smp('cannon', c['stomp'], .7, rate=.6, fo=.6); smp('bear', c['stomp'] + .12, .4, rate=.55, dur=.7)
whoosh(c['cut10e'] + .15, .5, .4, 90, 300); pop(c['fair'], .35)
for i in range(3): smp('squeak', c['fair'] + .05 + i * .2, .13, dur=.15, rate=1.2)
for i in range(4): thud(c['cut10f'] + .12 + i * .14, .3)
clank(c['cut10f'] + .66, .2, 300); smp('gasp', c['cut10f'] + .7, .16, rate=1.3, dur=.35)
# 9 lightning
whoosh(c['cut11'], .35, .35); pop(c['bWk'] + .1, .35); smp('thunder', c['chg'], .45, dur=1.2, rate=.85, fo=.5)
for i in range(4): zap(c['chg'] + .05 + i * .18, .22, .12 + .05 * i, (-1) ** i * .5)
smp('thunder', c['fire'], 1.0, dur=1.2, fo=.5); zap(c['fire'], .5, .4); thud(c['fire'], 1.1); zap(c['grab'], .3, .35); thud(c['grab'], 1.1); clank(c['grab'], .2, 200); hum(c['grab'] + .05, c['cut11c'] + .06, 110, .08, 9)
slide(c['cut11c'] + .06, .3, 640, 300, .07); pop(c['cut11c'] + .12, .3); whoosh(c['thr'], .4, .7, 150, 2200); smp('lion', c['thr'] - .1, .4, rate=.55, dur=.45); zap(c['thr'], .4, .3)
smp('thunder', c['boom'], 1.0, dur=1.4, fo=.8); smp('cannon', c['boom'], .8, rate=.8, fo=.5); thud(c['boom'], 1.4); zap(c['boom'], .4, .35); buzz(c['oC']); dust_hiss(c['oC'], .4, .15); smp('squeak', c['oC'] + .12, .12, dur=.2)
# 10 trophy / saint
whoosh(c['cut12'] + .3, .9, .4, 70, 200); shimmer(c['cut12'] + .1, .9, .1, 2000); smp('choir', c['tWr'] - .02, .55, dur=3.0, fo=.9); thud(c['tWr'], .7); shimmer(c['tWr'], 1.6, .2, 1500)
for i, m in enumerate([77, 81, 84, 89]): chime(c['tSt'] - .15 + i * .09, m, .14, (i - 1.5) / 2)
whoosh(c['cut12c'], .4, .5); thud(c['cut12c'], .7); hum(c['cut12c'], c['cut12d'], 70, .14, 6)
for i in range(6): zap(c['cut12c'] + .15 + i * .29, .24, .16, (-1) ** i * .5)
for x in (c['cut12d'], c['ey2'], c['ey3'], c['ey4']): whoosh(x, .22, .35, 300, 2500); thud(x, .3)
# 11 heist
for i in range(5): blip(c['cut13'] + .06 + i * .19, 1500 + 120 * (i % 2), .06); smp('squeak', c['cut13'] + .1 + i * .19, .05, dur=.12)
clank(c['shh'] - .02, .12, 1300); pop(c['shh'] + .02, .35); slide(c['cut13b'] + .05, .4, 300, 420, .08); smp('gasp', c['cut13b'] + .18, .35, rate=.8, dur=.35)
# 12 finale
smp('caw', c['cut14'], .7); whoosh(c['cut14'], .6, .6, 200, 2600); thud(c['cut14'] + .1, .7); smp('lion', c['cut14'] + .3, .3, rate=.55, dur=1.2); smp('cheer', c['cut14'] + .1, .5, dur=2.6, fo=.6)
for i in range(4): pop(c['pick'] + i * .07, .36)
smp('caw', c['cut14'] + 1.5, .22, pan=.5, rate=1.1); thud(c['cut14'] + 1.1, .4); thud(c['cut14'] + 2.0, .4); whoosh(c['FR'] - .15, .6, .6, 80, 260); smp('gasp', c['FR'] + .02, .3, dur=.45)

FADE = [(ws('the') - .05, 10.36, .35, .18), (10.36, 10.8, .2, .12), (c['cutL'], we('lunchtime') + .03, .4, .4), (c['cut4b'] - .05, ws('somehow'), .6, .5), (ws('yet') - .1, c['imp'] - .02, .3, .3),
 (c['cut7'] - .15, c['strip'], .45, .4), (c['cut8'] - .05, c['cut8'] + .3, .3, .25), (c['cut8b'], c['st2'] + .35, .55, .5), (ws('And', 3) - .05, we('And', 3) + .1, .5, .4), (ws("they're") - .05, c['cut10'] - .02, .35, .3), (ws('figures') - .05, we('figures'), .6, .5), (c['pick'] - .05, we('battle') + .05, .55, .45)]   # filled after the narration check (tools: snr)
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
for a_, b_, gm, gf in FADE:
    fader(mus, a_, b_, gm); fader(sfx_out, a_, b_, gf)
sf.write(f'{OUT}/music.wav', mus.astype(np.float32), SR)
sf.write(f'{OUT}/sfx.wav', sfx_out.astype(np.float32), SR)
print('music/sfx written', N / SR, 's')
