#!/usr/bin/env python3
"""
aamotion Pro Timing, Subtitle (.srt) & 30fps Lip-Sync Extractor (timing.py)

Usage:
  python3 tools/timing.py voice.wav [script.txt] [--out work/] [--srt]

Outputs in --out directory:
  - words.json    : Word-level timestamps [{w, s, e}] for pure-white word-by-word subtitles
  - phrases.json  : Phrase-level timestamps + duration + frame count at 30fps
  - lipsync.json  : 30fps normalized RMS speech amplitude [0.0..1.0] for reactive mouth animation
  - subtitles.srt : Optional word-chunked SubRip (.srt) file when --srt is passed
"""
import array
import functools
import json
import math
import os
import re
import subprocess
import sys


def syll(w: str) -> int:
    w = re.sub(r"[^a-z0-9]", "", w.lower())
    if not w:
        return 1
    if w.isdigit():
        return max(2, len(w))
    v = re.findall(r"[aeiouy]+", w)
    return max(1, len(v))


def duration(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    return float(out)


def extract_lipsync(path: str, fps: int = 30) -> list:
    """Extract 30fps normalized RMS amplitude envelope (0.0..1.0) via ffmpeg PCM."""
    sr = 16000
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    )
    samples = array.array("h")
    samples.frombytes(proc.stdout)
    if not samples:
        return []
    win = max(1, sr // fps)
    rms_vals = []
    for i in range(0, len(samples), win):
        chunk = samples[i : i + win]
        if not chunk:
            break
        s2 = sum(x * x for x in chunk) / len(chunk)
        rms_vals.append(math.sqrt(s2))
    peak = max(rms_vals) if rms_vals else 1.0
    if peak < 1e-6:
        peak = 1.0
    # Normalize with mild soft-knee compression so speech sits nicely in 0.25..1.0
    env = []
    for v in rms_vals:
        n = min(1.0, (v / peak) ** 0.65)
        env.append(round(0.0 if n < 0.08 else n, 3))
    return env


def speech_segments(path: str, db: int = -35, mind: float = 0.12):
    err = subprocess.run(
        ["ffmpeg", "-i", path, "-af", f"silencedetect=n={db}dB:d={mind}", "-f", "null", "-"],
        capture_output=True,
        text=True,
    ).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    D = duration(path)
    segs = []
    cur = 0.0
    for s, e in zip(starts, ends + [D] * (len(starts) - len(ends))):
        if s - cur > 0.08:
            segs.append([cur, s])
        cur = e
    if D - cur > 0.08:
        segs.append([cur, D])
    if not segs:
        segs = [[0.0, D]]
    return segs, D


def whisper_words(path: str):
    try:
        from faster_whisper import WhisperModel
        m = WhisperModel("base", compute_type="int8")
        segs, _ = m.transcribe(path, word_timestamps=True)
        return [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words if w.word.strip()]
    except Exception:
        pass
    try:
        import whisper
        r = whisper.load_model("base").transcribe(path, word_timestamps=True)
        return [{"w": w["word"].strip(), "s": round(w["start"], 3), "e": round(w["end"], 3)} for s in r["segments"] for w in s["words"] if w["word"].strip()]
    except Exception:
        return None


def align(script: str, segs: list):
    raw = re.findall(r"[^,.;:!?]+[,.;:!?\"”']*", script.replace("\n", " "))
    phrases = [p.strip() for p in raw if p.strip()]
    P, S = len(phrases), len(segs)
    syl = [sum(syll(w) for w in p.split()) for p in phrases]
    tot_syl = max(1, sum(syl))
    tot_dur = max(0.1, sum(e - s for s, e in segs))
    rate = tot_syl / tot_dur
    INF = 1e9

    @functools.lru_cache(None)
    def best(i, j):
        if i == P and j == S:
            return (0.0, ())
        if i == P or j == S:
            return (INF, ())
        out = (INF, ())
        for k in range(i + 1, min(P, i + 4) + 1):
            for l in range(j + 1, min(S, j + 3) + 1):
                if k - i > 1 and l - j > 1:
                    continue
                d = segs[l - 1][1] - segs[j][0]
                s_ = sum(syl[i:k]) / rate
                cost = (d - s_) ** 2 / max(d, 0.3)
                cost += sum(0.35 for m in range(i, k - 1) if re.search(r"[.!?][\"”']?$", phrases[m]))
                cost += sum(1.5 * (segs[m + 1][0] - segs[m][1]) for m in range(j, l - 1))
                sub = best(k, l)
                if sub[0] + cost < out[0]:
                    out = (sub[0] + cost, ((i, k, j, l),) + sub[1])
        return out

    cost, plan = best(0, 0)
    if not plan or cost >= INF * 0.5:
        # Fallback: proportional distribution across total speech span
        a, b = segs[0][0], segs[-1][1]
        ws = script.split()
        sy = [syll(w) for w in ws]
        T = max(1, sum(sy))
        t = a
        words = []
        for w, s_ in zip(ws, sy):
            d = (b - a) * s_ / T
            words.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)})
            t += d
        phr = [{"text": script.strip(), "s": round(a, 3), "e": round(b, 3)}]
        return words, phr, 0.0

    words, phr = [], []
    for i, k, j, l in plan:
        a, b = segs[j][0], segs[l - 1][1]
        text = " ".join(phrases[i:k])
        ws = text.split()
        sy = [syll(w) for w in ws]
        T = max(1, sum(sy))
        t = a
        phr.append({"text": text, "s": round(a, 3), "e": round(b, 3)})
        for w, s_ in zip(ws, sy):
            d = (b - a) * s_ / T
            words.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)})
            t += d
    return words, phr, cost


def fmt_srt_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(words: list, out_path: str):
    """Write 4-6 word chunked SRT file synced to word timestamps."""
    chunks = []
    cur = []
    for i, w in enumerate(words):
        cur.append(w)
        ends_punct = bool(re.search(r"[.!?;:,]$", w["w"]))
        next_gap = (words[i + 1]["s"] - w["e"]) if i + 1 < len(words) else 99.0
        if len(cur) >= 5 or (len(cur) >= 3 and ends_punct) or next_gap > 0.45:
            chunks.append(cur)
            cur = []
    if cur:
        chunks.append(cur)

    lines = []
    for idx, ch in enumerate(chunks, 1):
        lines.append(str(idx))
        lines.append(f"{fmt_srt_time(ch[0]['s'])} --> {fmt_srt_time(ch[-1]['e'])}")
        lines.append(" ".join(x["w"] for x in ch))
        lines.append("")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    raw_args = sys.argv[1:]
    want_srt = "--srt" in raw_args
    out_dir = "."
    if "--out" in raw_args:
        idx = raw_args.index("--out")
        out_dir = raw_args[idx + 1]
    pos = [a for i, a in enumerate(raw_args) if not a.startswith("--") and not (i > 0 and raw_args[i - 1] == "--out")]
    if not pos:
        print("Usage: python3 tools/timing.py voice.wav [script.txt] [--out work/] [--srt]")
        sys.exit(1)

    os.makedirs(out_dir, exist_ok=True)
    audio = pos[0]
    script = None
    if len(pos) > 1:
        script = open(pos[1], encoding="utf-8").read() if os.path.exists(pos[1]) else pos[1]

    words = whisper_words(audio)
    segs, D = speech_segments(audio)
    if words:
        phr, cur = [], []
        for w in words:
            cur.append(w)
            if re.search(r"[,.;:!?]$", w["w"]):
                phr.append({"text": " ".join(x["w"] for x in cur), "s": cur[0]["s"], "e": cur[-1]["e"]})
                cur = []
        if cur:
            phr.append({"text": " ".join(x["w"] for x in cur), "s": cur[0]["s"], "e": cur[-1]["e"]})
        src = "whisper"
    elif script:
        words, phr, cost = align(script, segs)
        src = f"silence-align (cost {cost:.2f})"
    else:
        print("NO_ASR: Whisper tidak tersedia dan script.txt tidak diberikan.")
        sys.exit(2)

    lipsync = extract_lipsync(audio, fps=30)

    json.dump(words, open(os.path.join(out_dir, "words.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    json.dump(
        {"duration": round(D, 3), "frames30": int(round(D * 30)), "source": src, "segments": segs, "phrases": phr},
        open(os.path.join(out_dir, "phrases.json"), "w", encoding="utf-8"),
        indent=1,
        ensure_ascii=False,
    )
    json.dump(lipsync, open(os.path.join(out_dir, "lipsync.json"), "w", encoding="utf-8"))

    if want_srt:
        write_srt(words, os.path.join(out_dir, "subtitles.srt"))

    print(f"[timing] source={src} duration={D:.2f}s frames={int(round(D * 30))} words={len(words)} lipsync_frames={len(lipsync)}")
    if want_srt:
        print(f"[timing] SRT written -> {os.path.join(out_dir, 'subtitles.srt')}")
