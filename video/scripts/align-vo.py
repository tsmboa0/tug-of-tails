"""Cuts vo/rick.mp3 and vo/val.mp3 into lines 01-28 by transcribing them with word timestamps
(faster-whisper, local model) and matching the words to the script. Prints what was heard for each line."""
import json, os, re, subprocess, sys
from difflib import SequenceMatcher
import numpy as np
from faster_whisper import WhisperModel

DIR = os.environ.get("VO_DIR", "vo")
LINES = json.load(open(os.path.join(os.path.dirname(__file__), "lines.json")))
AUDIO = re.compile(r"\.(mp3|wav|m4a|ogg|flac|aac)$", re.I)
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())

def sim(a, b):
    if a == b: return 0.0
    r = SequenceMatcher(None, a, b).ratio()
    return 0.3 if r >= 0.7 or (len(a) > 2 and len(b) > 2 and (a.startswith(b) or b.startswith(a))) else 1.0

def align(T, S):
    n, m, GAP = len(T), len(S), 0.8
    D = np.zeros((n + 1, m + 1)); D[:, 0] = np.arange(n + 1) * GAP; D[0, :] = np.arange(m + 1) * GAP
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            D[i, j] = min(D[i-1, j-1] + sim(T[i-1], S[j-1]), D[i-1, j] + GAP, D[i, j-1] + GAP)
    pairs, i, j = [], n, m
    while i > 0 and j > 0:
        if D[i, j] == D[i-1, j-1] + sim(T[i-1], S[j-1]): pairs.append((i-1, j-1)); i, j = i-1, j-1
        elif D[i, j] == D[i-1, j] + GAP: i -= 1
        else: j -= 1
    return pairs[::-1]

model = WhisperModel("small.en", device="cpu", compute_type="int8")
files = os.listdir(DIR) if os.path.isdir(DIR) else []
for who in ("RICK", "VAL"):
    name = next((f for f in files if AUDIO.search(f) and who.lower() in f.lower()), None)
    if not name: continue
    src = os.path.join(DIR, name)
    lines = [l for l in LINES if l["who"] == who]
    segs, _ = model.transcribe(src, language="en", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    words = [(norm(w.word), w.start, w.end, w.word.strip()) for s in segs for w in s.words if norm(w.word)]
    script = [(norm(w), i) for i, l in enumerate(lines) for w in re.sub(r"\[[^\]]*\]", "", l["say"]).replace("-", " ").replace("…", " ").split() if norm(w)]
    pairs = align([w[0] for w in words], [s[0] for s in script])
    owner = {}  # transcript word -> line
    for ti, sj in pairs: owner[ti] = script[sj][1]
    # every transcript word belongs to the line of its nearest aligned neighbour
    last = 0
    line_of = []
    for ti in range(len(words)):
        last = owner.get(ti, last); line_of.append(last)
    pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout, dtype=np.int16).astype(np.float32)
    hop = 160; rms = np.sqrt(np.convolve(pcm ** 2, np.ones(hop) / hop, mode="same")[::hop] + 1e-9)
    dur = len(pcm) / 16000
    def quietest(a, b):
        fa, fb = max(0, int(a * 100)), min(len(rms) - 1, int(b * 100))
        if fb <= fa: return (a + b) / 2
        seg = 20 * np.log10(rms[fa:fb + 1]); thr = seg.min() + 6
        best, run, start = (0, fa), 0, fa
        for k, v in enumerate(seg):
            if v <= thr:
                if run == 0: start = fa + k
                run += 1
                if run > best[0]: best = (run, start)
            else: run = 0
        return (best[1] + best[0] / 2) / 100
    cuts = []
    for i in range(len(lines) - 1):
        ends = [words[t][2] for t in range(len(words)) if line_of[t] == i]
        starts = [words[t][1] for t in range(len(words)) if line_of[t] == i + 1]
        if not ends or not starts: print(f"  !! could not place the cut after line {lines[i]['n']}"); cuts.append(None); continue
        e, s = max(ends), min(starts)
        cuts.append(quietest(min(e, s) - 0.12, max(e, s) + 0.12))
    bounds = [0.0] + cuts + [dur]
    print(f"{who}: {name} ({dur:.1f}s)")
    for i, l in enumerate(lines):
        a, b = bounds[i], bounds[i + 1]
        if a is None or b is None: continue
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ss", f"{max(0, a - 0.02):.3f}", "-to", f"{b + 0.02:.3f}", "-c:a", "pcm_s16le", os.path.join(DIR, f"{l['n']}.wav")], check=True)
        heard = " ".join(words[t][3] for t in range(len(words)) if line_of[t] == i)
        want = re.sub(r"\[[^\]]*\]\s*", "", l["say"])
        score = SequenceMatcher(None, norm(heard.replace(" ", "")), norm(want.replace(" ", "").replace("-", ""))).ratio()
        flag = "  " if score >= 0.8 else "??"
        print(f" {flag} {l['n']} {score:.2f}  heard: {heard}")
