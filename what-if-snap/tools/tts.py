#!/usr/bin/env python3
"""Narration: Kokoro-82M (ONNX) American male voice, synthesized one sentence
at a time with hand-placed dramatic pauses. Emits voice.wav plus a word-level
timeline (work/timeline.json) taken from the model's own phoneme durations, so
subtitles and picture are locked to the real audio.

usage: python3 tools/tts.py MODEL_DIR OUT_DIR [--voice am_michael:0.6,am_fenrir:0.4] [--speed 0.95]
The model dir must hold kokoro-dur.onnx (kokoro-v1.0.onnx with the encoder's
per-token duration exposed as an int64 output named "duration") and voices-v1.0.bin.
"""
import argparse, json, re, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

SR = 24000

# (sentence, pause after in seconds). Longer pauses sit before the reveals.
SCRIPT = [
    ("What if Thanos snapped the other half of the universe?", 0.75),
    ("Imagine watching Iron Man, Captain America, Thor, and Hulk turn to dust.", 0.55),
    ("But Spider-Man survives.", 0.55),
    ("And suddenly, Peter Parker is left without his mentor.", 0.85),
    ("Doctor Strange, Black Panther, Scarlet Witch, and Spider-Man become humanity's last hope.", 0.75),
    ("But without Tony Stark, who would figure out time travel?", 0.6),
    ("The answer might surprise you.", 1.0),
    ("Shuri and Hank Pym.", 0.6),
    ("Together, they could unlock the secrets of the Quantum Realm and attempt to reverse the Snap.", 0.8),
    ("But here's where everything changes.", 0.65),
    ("Thanos would have to face Scarlet Witch and Doctor Strange together.", 0.5),
    ("Remember, Wanda nearly defeated him alone in Endgame.", 0.55),
    ("This time, Thanos might never reach the Infinity Gauntlet.", 0.95),
    ("But someone would still need to make the ultimate sacrifice.", 0.8),
    ("Imagine Peter Parker wearing the Gauntlet.", 0.9),
    ("Instead of Tony sacrificing himself to save the universe...", 0.75),
    ("Peter sacrifices himself to bring Tony back.", 1.25),
    ("Would this version of Endgame have been even more heartbreaking?", 0.0),
]
LEAD_IN = 0.35   # the picture opens on the snap; voice comes in right after
TAIL = 3.2       # ending music + final question card

# Pronunciation fixes (espeak defaults -> how fans say them)
PRON = {
    "thanos": "θˈænoʊs",
    "shuri": "ʃˈʊɹi",
    "endgame": "ˈɛndɡeɪm",
    "pym": "pˈɪm",
}


def phonemize_words(k, sentence):
    words = sentence.split()
    ph = k.tokenizer.phonemize(sentence, "en-us").split()
    if len(ph) != len(words):
        # espeak sometimes fuses function words ("of the" -> "ʌvðə"); re-phonemize
        # the fused stretch word by word so every word keeps its own timing
        fixed, wi = [], 0
        for p in ph:
            single = k.tokenizer.phonemize(words[wi], "en-us").strip()
            if single.replace("ˈ", "").replace("ˌ", "") == p.replace("ˈ", "").replace("ˌ", ""):
                fixed.append(p); wi += 1; continue
            # try to cover p with consecutive words
            acc, j = "", wi
            while j < len(words) and len(acc.replace("ˈ", "").replace("ˌ", "")) < len(p.replace("ˈ", "").replace("ˌ", "")):
                acc += k.tokenizer.phonemize(words[j], "en-us").strip(); j += 1
            if j - wi >= 2:
                for w in words[wi:j]:
                    q = k.tokenizer.phonemize(w, "en-us").strip()
                    if w.lower() in ("of", "the", "to", "a", "and", "in"):
                        q = q.replace("ˈ", "")
                    fixed.append(q)
                wi = j
            else:
                fixed.append(p); wi += 1
        ph = fixed
    if len(ph) != len(words):
        sys.exit(f"word/phoneme count mismatch: {words} vs {ph}")
    out = []
    for w, p in zip(words, ph):
        key = re.sub(r"[^a-z]", "", w.lower())
        if key in PRON:
            tail = re.sub(r"^.*?([,.!?;:…]*)$", r"\1", p)
            p = PRON[key] + tail
        out.append(p)
    return words, out


def synth(k, style_vec, phon_words, speed):
    phon = " ".join(phon_words)
    known = k.tokenizer.known(phon)
    tokens = k.tokenizer.tokenize(phon)
    assert len(tokens) == len(known), (len(tokens), len(known))
    style = k._style_for(style_vec, len(tokens))
    audio, dur = k._infer(tokens, style, speed)
    dur = np.asarray(dur).ravel().astype(np.int64)
    assert len(dur) == len(tokens) + 2, (len(dur), len(tokens))
    spu = len(audio) / dur.sum()            # samples per duration unit
    edges = np.concatenate([[0], np.cumsum(dur)]) * spu   # edges[i] = start of token i-1 (pad first)
    # token j (0-based in `tokens`) spans edges[j+1] .. edges[j+2]
    # word spans: walk the known string, split on spaces
    spans, j, cur = [], 0, None
    for ch in known:
        if ch == " ":
            if cur:
                spans.append(cur); cur = None
        elif ch in ",.!?;:…":
            pass
        else:
            s, e = edges[j + 1], edges[j + 2]
            cur = [s, e] if cur is None else [cur[0], e]
        j += 1
    if cur:
        spans.append(cur)
    return np.asarray(audio, dtype=np.float32), spans


def trim_bounds(audio, thr_db=-42):
    a = np.abs(audio)
    win = 240
    env = np.sqrt(np.convolve(a ** 2, np.ones(win) / win, mode="same") + 1e-12)
    thr = env.max() * 10 ** (thr_db / 20)
    idx = np.where(env > thr)[0]
    return max(0, idx[0] - 600), min(len(audio), idx[-1] + 1800)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("model_dir")
    ap.add_argument("out_dir")
    ap.add_argument("--voice", default="am_michael:0.6,am_fenrir:0.4")
    ap.add_argument("--speed", type=float, default=0.95)
    a = ap.parse_args()

    k = Kokoro(f"{a.model_dir}/kokoro-dur.onnx", f"{a.model_dir}/voices-v1.0.bin")
    style = None
    for part in a.voice.split(","):
        name, w = (part.split(":") + ["1"])[:2]
        v = k.get_voice_style(name) * float(w)
        style = v if style is None else style + v

    pieces = [np.zeros(int(LEAD_IN * SR), np.float32)]
    t = LEAD_IN
    words_out, sents_out = [], []
    for si, (sentence, pause) in enumerate(SCRIPT):
        words, phw = phonemize_words(k, sentence)
        audio, spans = synth(k, style, phw, a.speed)
        if len(spans) != len(words):
            sys.exit(f"span mismatch in {sentence!r}: {len(spans)} vs {len(words)}")
        s0, s1 = trim_bounds(audio)
        audio = audio[s0:s1]
        # short fades so cuts never click
        f = 120
        audio[:f] *= np.linspace(0, 1, f)
        audio[-f:] *= np.linspace(1, 0, f)
        st = t
        for w, (ws, we) in zip(words, spans):
            words_out.append({
                "w": w, "s": round(st + max(0, ws - s0) / SR, 3),
                "e": round(st + max(0, we - s0) / SR, 3), "sent": si,
            })
        t += len(audio) / SR
        sents_out.append({"i": si, "text": sentence, "s": round(st, 3), "e": round(t, 3)})
        pieces.append(audio)
        pieces.append(np.zeros(int(pause * SR), np.float32))
        t += int(pause * SR) / SR
    pieces.append(np.zeros(int(TAIL * SR), np.float32))
    t += TAIL
    voice = np.concatenate(pieces)
    peak = np.abs(voice).max()
    voice = voice / peak * 0.89
    sf.write(f"{a.out_dir}/voice_raw.wav", voice, SR, subtype="PCM_16")
    dur = len(voice) / SR
    json.dump({"duration": round(dur, 3), "fps": 30, "frames": int(round(dur * 30)),
               "voice": a.voice, "speed": a.speed, "sentences": sents_out, "words": words_out},
              open(f"{a.out_dir}/timeline.json", "w"), indent=1)
    print(f"duration {dur:.2f}s  frames {int(round(dur*30))}  words {len(words_out)}")
    for s in sents_out:
        print(f"  {s['s']:6.2f}-{s['e']:6.2f}  {s['text']}")


if __name__ == "__main__":
    main()
