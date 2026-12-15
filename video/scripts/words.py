"""Word timings for karaoke captions: transcribes each prepared voice line (public/vo/NN.wav) with
word timestamps and maps them onto the caption's own words (which use real token names, e.g. WIF for "Wiff").
Writes src/data/words.json: {"01": [{"w": "They're", "s": 0.02, "e": 0.41}, ...]} in seconds from the line's start."""
import json, os, re
from difflib import SequenceMatcher
import numpy as np
from faster_whisper import WhisperModel

src = open("src/timeline.ts", encoding="utf8").read()
CAPTIONS = {m.group(1): m.group(2) for m in re.finditer(r'n: "(\d+)", who: "\w+", shot: "\w+", at: [\d.]+, max: [\d.]+, text: "((?:[^"\\]|\\.)*)"', src)}
NUM = {"1": "one", "2": "two", "3": "three", "10": "ten", "60": "sixty", "5": "five"}
def norm(w):
    w = re.sub(r"[^a-z0-9]", "", w.lower())
    return NUM.get(w, w)
ALIAS = {"wif": {"with", "wiff", "whiff", "wif"}, "pnut": {"peanut"}, "zerebro": {"zerebro", "zrebro"}}
def cost(a, b):
    if a == b or b in ALIAS.get(a, ()): return 0.0
    r = SequenceMatcher(None, a, b).ratio()
    if r >= 0.6 or (len(a) > 2 and len(b) > 2 and (a.startswith(b) or b.startswith(a))): return 0.35
    return 1.0

def align(D, R):
    n, m, GAP = len(D), len(R), 0.7
    T = np.zeros((n + 1, m + 1)); T[:, 0] = np.arange(n + 1) * GAP; T[0, :] = np.arange(m + 1) * GAP
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            T[i, j] = min(T[i-1, j-1] + cost(D[i-1], R[j-1]), T[i-1, j] + GAP, T[i, j-1] + GAP)
    pairs, i, j = {}, n, m
    while i > 0 and j > 0:
        if T[i, j] == T[i-1, j-1] + cost(D[i-1], R[j-1]): pairs[i-1] = j-1; i, j = i-1, j-1
        elif T[i, j] == T[i-1, j] + GAP: i -= 1
        else: j -= 1
    return pairs

model = WhisperModel("small.en", device="cpu", compute_type="int8")
out = {}
for n, text in sorted(CAPTIONS.items()):
    f = f"public/vo/{n}.wav"
    if not os.path.exists(f): continue
    segs, info = model.transcribe(f, language="en", word_timestamps=True, beam_size=5)
    rec = [(norm(w.word), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    dur = info.duration
    disp = text.split()
    D = [norm(w) for w in disp]
    pairs = align(D, [r[0] for r in rec])
    # recognised words nobody claimed join the display word on their left (e.g. "coin" in "Fart coin")
    owner = {}
    for di, rj in pairs.items(): owner[rj] = di
    last = None
    span = [[None, None] for _ in disp]
    for rj, (w, s, e) in enumerate(rec):
        di = owner.get(rj, last)
        if di is None: continue
        last = di
        span[di][0] = s if span[di][0] is None else min(span[di][0], s)
        span[di][1] = e if span[di][1] is None else max(span[di][1], e)
    # display words with no voice (e.g. "Dex" inside "DGenDex") share time with their neighbours by length
    k = 0
    while k < len(disp):
        if span[k][0] is not None: k += 1; continue
        j = k
        while j < len(disp) and span[j][0] is None: j += 1
        left = k - 1 if k > 0 else None
        a = span[left][0] if left is not None else 0.0
        b = span[j][0] if j < len(disp) else (span[left][1] if left is not None else dur)
        group = ([left] if left is not None else []) + list(range(k, j))
        chars = [max(1, len(disp[g])) for g in group]
        t = a
        for g, c in zip(group, chars):
            d = (b - a) * c / sum(chars)
            span[g] = [t, t + d]; t += d
        k = j
    words = [{"w": w, "s": round(max(0.0, s), 3), "e": round(min(dur, max(e, s + 0.05)), 3)} for w, (s, e) in zip(disp, span)]
    for i in range(1, len(words)):  # keep them in order
        words[i]["s"] = max(words[i]["s"], words[i-1]["s"] + 0.02)
    out[n] = words
    print(n, " ".join(f"{w['w']}@{w['s']:.2f}" for w in words)[:150])
json.dump(out, open("src/data/words.json", "w"), indent=0)
print("lines with word timings:", len(out))
