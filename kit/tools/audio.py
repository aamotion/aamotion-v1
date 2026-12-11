#!/usr/bin/env python3
"""
aamotion Pro Procedural BGM (6 Genres) + 15+ Foley SFX + Voiceover Mixer (audio.py)
Pure Python + FFmpeg (zero external audio asset downloads required!).

Usage:
  python3 tools/audio.py --voice voice.wav --genre ambient_warm --out work/mix.wav [--sfx work/sfx.json] [--bgm-db -19]

Genres:
  ambient_warm, epic_history, mystery_noir, playful_pop, cinematic_space, documentary_pulse

SFX cues JSON format (optional):
  [{"t": 0.4, "type": "whoosh", "vol": 0.7}, {"t": 2.8, "type": "ding", "vol": 0.8}]
  Supported SFX types (15):
    whoosh, swoosh, pop, ding, chime, boom, thud, sparkle, alert, tick, step, paper, crowd, wind, water
"""
import argparse
import array
import json
import math
import os
import random
import subprocess
import sys
import wave

SR = 44100


def get_duration(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    return float(out)


def read_wav_mono(path: str) -> list:
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    )
    arr = array.array("h")
    arr.frombytes(proc.stdout)
    return [x / 32768.0 for x in arr]


def write_wav_mono(path: str, samples: list):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    peak = max((abs(x) for x in samples), default=1.0)
    scale = 0.96 / peak if peak > 0.96 else 1.0
    pcm = array.array("h", [max(-32767, min(32767, int(x * scale * 32767))) for x in samples])
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


# ---------------- 6-Genre Procedural BGM Synthesizer ----------------
GENRE_PRESETS = {
    "ambient_warm": {
        "chords": [(261.63, 329.63, 392.00), (220.00, 261.63, 329.63), (174.61, 220.00, 261.63), (196.00, 246.94, 293.66)],
        "bar_sec": 3.2,
        "pulse": 0.12,
        "arp": True,
        "warmth": 1.0,
    },
    "epic_history": {
        "chords": [(146.83, 220.00, 293.66), (116.54, 174.61, 233.08), (130.81, 196.00, 261.63), (110.00, 164.81, 220.00)],
        "bar_sec": 2.8,
        "pulse": 0.35,
        "arp": False,
        "warmth": 0.7,
    },
    "mystery_noir": {
        "chords": [(130.81, 155.56, 196.00), (123.47, 146.83, 185.00), (116.54, 138.59, 174.61), (110.00, 130.81, 164.81)],
        "bar_sec": 3.6,
        "pulse": 0.18,
        "arp": True,
        "warmth": 0.5,
    },
    "playful_pop": {
        "chords": [(261.63, 329.63, 392.00), (196.00, 246.94, 293.66), (220.00, 261.63, 329.63), (174.61, 220.00, 261.63)],
        "bar_sec": 2.0,
        "pulse": 0.25,
        "arp": True,
        "warmth": 1.1,
    },
    "cinematic_space": {
        "chords": [(110.00, 164.81, 246.94), (98.00, 146.83, 220.00), (87.31, 130.81, 196.00), (98.00, 146.83, 246.94)],
        "bar_sec": 4.2,
        "pulse": 0.08,
        "arp": False,
        "warmth": 0.85,
    },
    "documentary_pulse": {
        "chords": [(196.00, 246.94, 293.66), (164.81, 196.00, 246.94), (174.61, 220.00, 261.63), (146.83, 196.00, 220.00)],
        "bar_sec": 2.4,
        "pulse": 0.28,
        "arp": True,
        "warmth": 0.9,
    },
}


def synth_bgm(dur: float, genre: str = "ambient_warm") -> list:
    cfg = GENRE_PRESETS.get(genre, GENRE_PRESETS["ambient_warm"])
    n = int(dur * SR)
    out = [0.0] * n
    chords = cfg["chords"]
    bar = cfg["bar_sec"]
    pulse = cfg["pulse"]
    arp = cfg["arp"]

    for i in range(n):
        t = i / SR
        c_idx = int(t / bar) % len(chords)
        local = (t % bar) / bar
        f1, f2, f3 = chords[c_idx]

        # Smooth pad envelope per bar
        bar_env = min(1.0, local * 6.0) * min(1.0, (1.0 - local) * 6.0)
        pad = (
            0.38 * math.sin(2 * math.pi * f1 * t)
            + 0.26 * math.sin(2 * math.pi * f2 * t)
            + 0.22 * math.sin(2 * math.pi * f3 * t)
            + 0.14 * math.sin(2 * math.pi * (f1 * 0.5) * t)
        ) * (0.65 + 0.35 * bar_env)

        # Gentle rhythmic pulse
        beat = (t * 2.0) % 1.0
        kick_env = math.exp(-beat * 9.0) * pulse
        sub = math.sin(2 * math.pi * (f1 * 0.5) * t) * kick_env

        # Soft plucky arpeggio
        pl = 0.0
        if arp:
            step_t = (t * 4.0) % 1.0
            note_f = chords[c_idx][int(t * 4.0) % 3] * 2.0
            pl = 0.12 * math.sin(2 * math.pi * note_f * t) * math.exp(-step_t * 7.5)

        # Global fade-in (0.4s) & fade-out (1.2s)
        fade = min(1.0, t / 0.4) * min(1.0, max(0.0, (dur - t) / 1.2))
        out[i] = (pad * 0.35 + sub * 0.4 + pl) * fade
    return out


# ---------------- 15-Sound Procedural Foley SFX Library ----------------
def synth_sfx(kind: str, seed: int = 1) -> list:
    rng = random.Random(seed)
    if kind in ("whoosh", "swoosh"):
        dur = 0.38 if kind == "whoosh" else 0.26
        n = int(dur * SR)
        out, lp = [], 0.0
        for i in range(n):
            u = i / n
            env = math.sin(math.pi * u) ** 1.4
            alpha = 0.04 + 0.28 * math.sin(math.pi * u)
            lp = lp + alpha * (rng.uniform(-1, 1) - lp)
            out.append(lp * env * 0.85)
        return out

    if kind == "pop":
        n = int(0.11 * SR)
        return [math.sin(2 * math.pi * (240 + 520 * (i / n)) * (i / SR)) * math.exp(-i / (0.025 * SR)) * 0.75 for i in range(n)]

    if kind == "ding":
        n = int(0.65 * SR)
        return [(0.65 * math.sin(2 * math.pi * 1046.5 * (i / SR)) + 0.35 * math.sin(2 * math.pi * 2093.0 * (i / SR))) * math.exp(-i / (0.18 * SR)) * 0.7 for i in range(n)]

    if kind == "chime":
        n = int(0.85 * SR)
        return [(0.4 * math.sin(2 * math.pi * 784 * (i / SR)) + 0.35 * math.sin(2 * math.pi * 1046.5 * (i / SR)) + 0.25 * math.sin(2 * math.pi * 1568 * (i / SR))) * math.exp(-i / (0.28 * SR)) * 0.65 for i in range(n)]

    if kind == "boom":
        n = int(0.95 * SR)
        return [(math.sin(2 * math.pi * (95 * math.exp(-i / (0.25 * SR)) + 32) * (i / SR)) + 0.2 * rng.uniform(-1, 1) * math.exp(-i / (0.12 * SR))) * math.exp(-i / (0.32 * SR)) * 0.9 for i in range(n)]

    if kind == "thud":
        n = int(0.24 * SR)
        return [math.sin(2 * math.pi * (120 * math.exp(-i / (0.06 * SR)) + 45) * (i / SR)) * math.exp(-i / (0.07 * SR)) * 0.85 for i in range(n)]

    if kind == "sparkle":
        n = int(0.55 * SR)
        freqs = [1318.5, 1568.0, 2093.0, 2637.0]
        out = [0.0] * n
        for k, f in enumerate(freqs):
            off = int(k * 0.06 * SR)
            for i in range(off, n):
                dt = (i - off) / SR
                out[i] += 0.25 * math.sin(2 * math.pi * f * dt) * math.exp(-dt * 9.0)
        return out

    if kind == "alert":
        n = int(0.36 * SR)
        return [math.sin(2 * math.pi * (880 if i < n // 2 else 1174.66) * (i / SR)) * math.exp(-((i % (n // 2)) / (0.09 * SR))) * 0.65 for i in range(n)]

    if kind == "tick":
        n = int(0.06 * SR)
        return [math.sin(2 * math.pi * 1800 * (i / SR)) * math.exp(-i / (0.012 * SR)) * 0.6 for i in range(n)]

    if kind == "step":
        n = int(0.14 * SR)
        return [(0.6 * math.sin(2 * math.pi * 110 * (i / SR)) + 0.4 * rng.uniform(-1, 1)) * math.exp(-i / (0.035 * SR)) * 0.6 for i in range(n)]

    if kind == "paper":
        n = int(0.28 * SR)
        return [rng.uniform(-1, 1) * math.sin(math.pi * (i / n)) * 0.35 for i in range(n)]

    if kind in ("crowd", "wind", "water"):
        dur = 1.6
        n = int(dur * SR)
        out, lp = [], 0.0
        alpha = 0.03 if kind == "wind" else (0.08 if kind == "water" else 0.14)
        for i in range(n):
            u = i / n
            env = math.sin(math.pi * u) ** 0.7
            lp = lp + alpha * (rng.uniform(-1, 1) - lp)
            out.append(lp * env * 0.5)
        return out

    return synth_sfx("pop", seed)


def mix_audio(voice_path: str, out_path: str, genre: str = "ambient_warm", bgm_db: float = -19.0, sfx_path: str = None):
    voice = read_wav_mono(voice_path)
    dur = len(voice) / SR
    bgm = synth_bgm(dur, genre)
    bgm_gain = 10.0 ** (bgm_db / 20.0)

    mix = [0.0] * len(voice)
    # Gentle voice-reactive ducking so voiceover stays crystal clear
    for i in range(len(voice)):
        v = voice[i]
        duck = 0.68 if abs(v) > 0.04 else 1.0
        mix[i] = v + bgm[i] * bgm_gain * duck

    # Mix optional timed Foley SFX cues
    if sfx_path and os.path.exists(sfx_path):
        cues = json.load(open(sfx_path, "r", encoding="utf-8"))
        for idx, cue in enumerate(cues):
            t0 = float(cue.get("t", 0.0))
            kind = str(cue.get("type", "pop"))
            vol = float(cue.get("vol", 0.45))
            sfx = synth_sfx(kind, seed=idx + 1)
            start = int(t0 * SR)
            for j, s in enumerate(sfx):
                pos = start + j
                if 0 <= pos < len(mix):
                    mix[pos] += s * vol

    write_wav_mono(out_path, mix)
    print(f"[audio] Mixed {dur:.2f}s ({genre}, bgm={bgm_db}dB) -> {out_path}")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="aamotion Pro Procedural BGM + Foley SFX Mixer")
    p.add_argument("--voice", required=True, help="Path to voiceover audio (.wav/.mp3)")
    p.add_argument("--genre", default="ambient_warm", choices=list(GENRE_PRESETS.keys()))
    p.add_argument("--bgm-db", type=float, default=-19.0)
    p.add_argument("--sfx", default=None, help="Optional JSON list of SFX cues")
    p.add_argument("--out", required=True, help="Output WAV path (e.g. work/mix.wav)")
    args = p.parse_args()
    mix_audio(args.voice, args.out, args.genre, args.bgm_db, args.sfx)
