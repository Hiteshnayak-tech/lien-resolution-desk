"""Build the underscore, micro-SFX and final audio mix for the Lien Resolution Desk explainer.

Output: audio/mix.wav (stereo, 48 kHz pre-master), audio/mix_master.wav (-14 LUFS via ffmpeg loudnorm).
All sounds are synthesised procedurally with numpy, so the whole soundtrack is reproducible.
"""
from __future__ import annotations

import json
import math
import random
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "audio"
SR = 48000
FPS = 30
random.seed(7)
np.random.seed(7)

tl = json.loads((AUDIO / "timeline.json").read_text(encoding="utf-8"))
TOTAL = tl["total"]
N = int(round(TOTAL * SR)) + SR  # extra tail safety
BEAT = {b["id"]: b for b in tl["beats"]}


def t_of(beat_id: str, word: str | None = None, offset: float = 0.0) -> float:
    b = BEAT[beat_id]
    if word is None:
        return b["start"] + offset
    for w in b["words"]:
        if w["w"].strip(".,!?;:'\"“”").lower() == word.strip(".,!?;:'\"“”").lower():
            return w["start"] + offset
    raise KeyError(f"word {word!r} not in beat {beat_id}")


# --------------------------------------------------------------------------- utils
def mtof(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def read_wav(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as w:
        assert w.getframerate() == SR and w.getnchannels() == 1
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0


def add(buf: np.ndarray, sig: np.ndarray, start: float, gain: float = 1.0, pan: float = 0.0) -> None:
    """Mix mono `sig` into stereo `buf` at `start` seconds with constant-power pan (-1..1)."""
    i0 = int(round(start * SR))
    if i0 >= len(buf):
        return
    i1 = min(len(buf), i0 + len(sig))
    s = sig[: i1 - i0]
    ang = (pan + 1) * math.pi / 4
    buf[i0:i1, 0] += s * gain * math.cos(ang) * 1.15
    buf[i0:i1, 1] += s * gain * math.sin(ang) * 1.15


def env_ad(n: int, attack: float, decay: float, curve: float = 2.0) -> np.ndarray:
    t = np.arange(n) / SR
    e = np.where(t < attack, t / max(attack, 1e-5), np.exp(-(t - attack) / max(decay, 1e-5) * curve))
    return e.astype(np.float32)


def lowpass_fft(sig: np.ndarray, cutoff: float) -> np.ndarray:
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1 / SR)
    spec *= 1 / (1 + (freqs / cutoff) ** 4)
    return np.fft.irfft(spec, len(sig)).astype(np.float32)


def bandpass(sig: np.ndarray, lo: float, hi: float) -> np.ndarray:
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1 / SR)
    hp = 1 / (1 + (lo / np.maximum(freqs, 1e-6)) ** 4)
    hp[freqs < 1] = 0
    lp = 1 / (1 + (freqs / hi) ** 4)
    return np.fft.irfft(spec * hp * lp, len(sig)).astype(np.float32)


# --------------------------------------------------------------------------- instruments
def marimba(midi: float, dur: float = 0.6, hard: float = 0.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(midi)
    sig = (
        np.sin(2 * np.pi * f * t) * np.exp(-t / (0.22 + 0.1 * (1 - hard)))
        + 0.32 * hard * np.sin(2 * np.pi * f * 4.0 * t + 0.3) * np.exp(-t / 0.045)
        + 0.10 * hard * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.02)
    ).astype(np.float32)
    click = np.random.randn(n).astype(np.float32) * np.exp(-t / 0.004) * 0.18 * hard
    a = int(0.004 * SR)
    sig[:a] *= np.linspace(0, 1, a, dtype=np.float32)
    return (sig + bandpass(click, 1200, 5200)) * env_ad(n, 0.002, dur, 1.0)


def bass_pluck(midi: float, dur: float = 0.85) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(midi)
    sig = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.08 * np.sin(2 * np.pi * 3 * f * t)
    sig = sig.astype(np.float32) * env_ad(n, 0.012, 0.32, 2.2)
    return sig


def pad_chord(notes: list[int], dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n, dtype=np.float32)
    for i, m in enumerate(notes):
        f = mtof(m)
        for det, g in ((1.0, 0.5), (1.003, 0.28), (0.997, 0.28), (2.0, 0.07)):
            ph = random.random() * 6.283
            out += (g * np.sin(2 * np.pi * f * det * t + ph) * (0.75 + 0.25 * np.sin(2 * np.pi * (0.11 + 0.03 * i) * t + ph))).astype(np.float32)
    # gentle attack / release window
    n_in = int(min(1.1, dur * 0.35) * SR)
    n_out = int(min(1.4, dur * 0.4) * SR)
    env = np.ones(n, dtype=np.float32)
    env[:n_in] = np.linspace(0, 1, n_in, dtype=np.float32) ** 1.6
    env[-n_out:] = np.linspace(1, 0, n_out, dtype=np.float32) ** 1.6
    return lowpass_fft(out * env, 1400) / (len(notes) * 0.8)


def soft_lead(midi: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(midi)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.1 * t)
    phase = 2 * np.pi * f * np.cumsum(vib) / SR
    sig = (np.sin(phase) + 0.22 * np.sin(2 * phase) + 0.05 * np.sin(3 * phase)).astype(np.float32)
    env = np.ones(n, dtype=np.float32)
    a = int(0.06 * SR)
    r = int(0.25 * SR)
    env[:a] = np.linspace(0, 1, a, dtype=np.float32)
    env[-r:] = np.linspace(1, 0, r, dtype=np.float32)
    return sig * env


def shaker(dur: float = 0.07, bright: float = 0.7) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = np.random.randn(n).astype(np.float32)
    sig = bandpass(noise, 4500 * bright, 11000)
    return sig * env_ad(n, 0.004, 0.022, 1.0)


def kick(dur: float = 0.22) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = 46 + 70 * np.exp(-t / 0.03)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    sig = np.sin(phase).astype(np.float32) * env_ad(n, 0.002, 0.08, 1.6)
    return sig


def rim(dur: float = 0.1) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = np.random.randn(n).astype(np.float32) * np.exp(-t / 0.014)
    tone = np.sin(2 * np.pi * 185 * t).astype(np.float32) * np.exp(-t / 0.02) * 0.6
    return bandpass(noise, 900, 3600) * 0.8 + tone


# --------------------------------------------------------------------------- compose the underscore
def compose() -> np.ndarray:
    out = np.zeros((N, 2), dtype=np.float32)
    bpm = 96.0
    spb = 60.0 / bpm  # seconds per beat
    bar = 4 * spb
    chords = [
        [50, 57, 65, 64],  # Dm add9
        [46, 53, 62, 69],  # Bbmaj7
        [53, 60, 69, 67],  # F add9
        [48, 55, 64, 62],  # C add9
    ]
    roots = [38, 34, 41, 36]
    arp_shapes = [
        [0, 1, 2, 3, 2, 1, 0, 2],
        [0, 2, 1, 3, 2, 3, 1, 2],
        [1, 2, 3, 2, 0, 2, 1, 3],
        [0, 1, 3, 2, 1, 2, 3, 1],
    ]
    lead_notes = {0: [72, 69, 72, 65], 1: [69, 65, 69, 62], 2: [72, 69, 72, 74], 3: [76, 74, 72, 69]}

    # section gain envelopes over time (seconds)
    def sect(t: float, pts: list[tuple[float, float]]) -> float:
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        return float(np.interp(t, xs, ys))

    kick_g = lambda t: sect(t, [(0, 0), (38.8, 0), (39.4, 0.55), (77.0, 0.6), (78.2, 0.12), (108.6, 0.12), (109.4, 0.62), (130.6, 0.6), (131.4, 0.0), (TOTAL, 0)])
    shaker_g = lambda t: sect(t, [(0, 0.1), (13.4, 0.16), (14.2, 0.42), (38.8, 0.42), (39.4, 0.55), (77.0, 0.55), (78.2, 0.34), (108.6, 0.34), (109.4, 0.55), (130.6, 0.55), (131.6, 0.25), (TOTAL, 0.2)])
    bass_g = lambda t: sect(t, [(0, 0), (9.6, 0.0), (10.2, 0.34), (13.6, 0.34), (14.2, 0.62), (38.8, 0.62), (39.4, 0.7), (77.0, 0.7), (78.2, 0.5), (108.6, 0.5), (109.4, 0.7), (130.6, 0.7), (131.6, 0.5), (140.8, 0.45), (142.2, 0.0), (TOTAL, 0)])
    mar_g = lambda t: sect(t, [(0, 0.42), (9.6, 0.42), (13.4, 0.5), (14.2, 0.62), (38.8, 0.62), (39.4, 0.56), (77.0, 0.56), (78.2, 0.52), (108.6, 0.52), (109.4, 0.62), (130.6, 0.62), (131.6, 0.55), (136.5, 0.6), (141.2, 0.42), (142.4, 0.0), (TOTAL, 0)])
    pad_g = lambda t: sect(t, [(0, 0.55), (13.4, 0.55), (14.2, 0.52), (38.8, 0.52), (39.4, 0.56), (77.0, 0.56), (78.2, 0.7), (108.6, 0.7), (109.4, 0.6), (130.6, 0.6), (131.4, 0.78), (141.2, 0.72), (142.8, 0.0), (TOTAL, 0)])
    lead_g = lambda t: sect(t, [(0, 0), (77.6, 0), (80.0, 0.34), (108.6, 0.34), (109.4, 0.2), (120.4, 0.2), (120.8, 0), (131.0, 0), (131.8, 0.4), (138.0, 0.34), (141.0, 0.2), (142.4, 0.0), (TOTAL, 0)])
    rim_g = lambda t: sect(t, [(0, 0), (108.8, 0), (109.4, 0.5), (120.6, 0.5), (121.2, 0.12), (130.6, 0.12), (131.4, 0), (TOTAL, 0)])

    n_bars = int(math.ceil(TOTAL / bar)) + 1
    for b_idx in range(n_bars):
        t0 = b_idx * bar
        ch = chords[b_idx % 4]
        root = roots[b_idx % 4]

        # Pad chord (starts half a beat early for overlap)
        pad = pad_chord(ch, bar + 1.4)
        add(out, pad, t0, gain=pad_g(t0 + bar / 2), pan=0.0)

        # Marimba pattern (8th notes, with light 16th ghost notes in data act)
        shape = arp_shapes[b_idx % 4]
        for step in range(8):
            ts = t0 + step * spb / 2
            if ts > TOTAL:
                break
            g = mar_g(ts)
            if g <= 0.001:
                continue
            note = ch[shape[step] % len(ch)] + (12 if (step + b_idx) % 3 == 2 else 0)
            accent = 1.0 if step in (0, 3, 6) else 0.72
            add(out, marimba(note, 0.55, hard=0.55 + 0.25 * accent), ts, gain=0.26 * g * accent, pan=0.28 if step % 2 else -0.22)
            if 39.4 < ts < 77.2 or 109.4 < ts < 130.8:
                if step in (1, 5):
                    add(out, marimba(ch[(shape[step] + 1) % len(ch)] + 12, 0.3, hard=0.35), ts + spb / 4, gain=0.12 * g, pan=0.45)

        # Bass: root on beat 1, fifth on beat 2-and, root on beat 3, approach on 4
        for bt, m, d in ((0, root, 0.8), (1.5, root + 7, 0.5), (2, root, 0.7), (3.0, root + (2 if b_idx % 2 else 10), 0.55)):
            ts = t0 + bt * spb
            g = bass_g(ts)
            if g > 0.001:
                add(out, bass_pluck(m, d), ts, gain=0.5 * g, pan=0.0)

        # Shaker on off-beat 8ths + soft 16ths
        for step in range(8):
            ts = t0 + step * spb / 2 + spb / 4
            g = shaker_g(ts)
            if g > 0.001 and ts < TOTAL:
                add(out, shaker(0.07, 0.75 if step % 2 else 0.6), ts, gain=0.11 * g, pan=0.42 if step % 2 else -0.3)

        # Kick four-on-the-floor (gain envelope keeps it out of gentle sections)
        for bt in (0, 1, 2, 3):
            ts = t0 + bt * spb + (0.0 if bt else 0.0)
            g = kick_g(ts)
            if g > 0.001 and ts < TOTAL:
                add(out, kick(0.2), ts, gain=0.34 * g, pan=0.0)
        for bt in (1, 3):
            ts = t0 + bt * spb
            g = rim_g(ts)
            if g > 0.001 and ts < TOTAL:
                add(out, rim(0.09), ts, gain=0.16 * g, pan=0.1)

        # Lead melody in the warm act and close
        if lead_g(t0 + 1.0) > 0.02:
            for i, note in enumerate(lead_notes[b_idx % 4]):
                ts = t0 + i * spb
                g = lead_g(ts)
                if g > 0.02 and ts < TOTAL:
                    add(out, soft_lead(note, spb * 1.15), ts, gain=0.115 * g, pan=-0.15)

    # closing shimmer chord (F major add9) and a soft button
    for m, g, pan in ((65, 0.045, -0.3), (69, 0.04, 0.3), (72, 0.05, -0.1), (76, 0.035, 0.2), (79, 0.03, 0.0)):
        n = int(3.2 * SR)
        t = np.arange(n) / SR
        sig = (np.sin(2 * np.pi * mtof(m) * t) * env_ad(n, 0.25, 1.6, 1.6)).astype(np.float32)
        add(out, sig, 139.4, gain=g, pan=pan)

    return out


# --------------------------------------------------------------------------- sound effects
def sfx_whoosh(dur: float = 0.7, up: bool = True) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = np.random.randn(n).astype(np.float32)
    # simple time-varying filter via overlap of three bands
    lo = bandpass(noise, 120, 700)
    mid = bandpass(noise, 500, 2200)
    hi = bandpass(noise, 1600, 6500)
    x = t / dur
    env = np.sin(np.pi * np.clip(x, 0, 1)) ** 1.7
    if up:
        w_lo, w_mid, w_hi = (1 - x) ** 2, 2 * x * (1 - x), x ** 2
    else:
        w_lo, w_mid, w_hi = x ** 2, 2 * x * (1 - x), (1 - x) ** 2
    return ((lo * w_lo + mid * w_mid * 1.1 + hi * w_hi * 0.8) * env).astype(np.float32)


def sfx_paper(dur: float = 0.34) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = bandpass(np.random.randn(n).astype(np.float32), 1600, 6500)
    env = env_ad(n, 0.012, 0.085, 1.2)
    flutter = 0.65 + 0.35 * np.sin(2 * np.pi * 38 * t + 0.4)
    return (noise * env * flutter).astype(np.float32)


def sfx_marker(dur: float = 0.38) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = bandpass(np.random.randn(n).astype(np.float32), 1400, 4200)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.8 * (0.55 + 0.45 * np.sin(2 * np.pi * 24 * t) ** 2)
    return (noise * env).astype(np.float32)


def sfx_stamp(dur: float = 0.5, weight: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 64 + 70 * np.exp(-t / 0.035)
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.085)
    knock = bandpass(np.random.randn(n).astype(np.float32), 250, 2400) * np.exp(-t / 0.014) * 0.7
    ring = np.sin(2 * np.pi * 132 * t) * np.exp(-t / 0.18) * 0.14
    sig = (thump * weight + knock + ring).astype(np.float32)
    sig[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR), dtype=np.float32)
    return sig


def sfx_pop(freq: float = 880.0, dur: float = 0.14) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1 + 0.6 * np.exp(-t / 0.012))
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, 0.002, 0.035, 1.5)
    return sig.astype(np.float32)


def sfx_lock(dur: float = 0.3) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    a = np.sin(2 * np.pi * 210 * t) * np.exp(-t / 0.03) * 0.7
    b = bandpass(np.random.randn(n).astype(np.float32), 900, 4200) * np.exp(-t / 0.012) * 0.6
    c = np.sin(2 * np.pi * 76 * t) * np.exp(-t / 0.06) * 0.8
    return (a + b + c).astype(np.float32)


def sfx_portal(dur: float = 1.25) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = t / dur
    noise = np.random.randn(n).astype(np.float32)
    sweep = bandpass(noise, 180, 2600) * np.sin(np.pi * x) ** 1.4
    # rising then falling wobble tone (cartoon portal)
    f = 180 + 520 * np.sin(np.pi * x) ** 2 + 60 * np.sin(2 * np.pi * 9 * t) * (1 - x)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR + 2.2 * np.sin(2 * np.pi * 13 * t)) * np.sin(np.pi * x) ** 1.2
    fizz = bandpass(noise, 3200, 9000) * (np.exp(-((x - 0.72) ** 2) / 0.012)) * 0.5
    sig = sweep * 0.75 + tone * 0.42 + fizz
    return sig.astype(np.float32)


def sfx_riser(dur: float = 0.9) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = t / dur
    f = 220 * (2 ** (1.6 * x))
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * x ** 1.6
    noise = bandpass(np.random.randn(n).astype(np.float32), 800, 6000) * x ** 2.2
    return (tone * 0.35 + noise * 0.5).astype(np.float32) * 0.8


# --------------------------------------------------------------------------- cue sheet
# Anchors: (beat id, word, offset seconds, sfx name, gain, pan)
CUES: list[tuple[str, str | None, float, str, float, float]] = [
    ("hook", None, 0.05, "whoosh", 0.42, 0.0),
    ("hook", "Frozen", 0.0, "stamp", 0.62, 0.0),
    ("hook", None, 2.0, "riser", 0.2, 0.0),
    ("hook", "frozen", 0.0, "lock", 0.35, 0.0),
    ("hook", "Rohan", 0.0, "pop", 0.26, -0.2),
    ("hook", "So", 0.0, "riser", 0.28, 0.0),
    ("host", None, 0.0, "portal", 0.5, 0.25),
    ("host", "Rick", 0.0, "pop", 0.42, 0.1),
    ("trap1", None, 0.0, "whoosh", 0.34, 0.0),
    ("trap1", "trap", 0.0, "stamp", 0.28, 0.0),
    ("trap1", "cyber-fraud", 0.0, "paper", 0.34, -0.25),
    ("trap1", "innocent", 0.0, "pop", 0.28, 0.0),
    ("trap1", "holds", 0.0, "stamp", 0.46, 0.0),
    ("trap2", "Only", 0.0, "marker", 0.36, -0.15),
    ("trap2", "two", 0.0, "pop", 0.24, 0.0),
    ("trap2", "sixty-two", 0.0, "pop", 0.34, 0.1),
    ("trap2", "usable", 0.0, "lock", 0.22, 0.0),
    ("trap3", None, 0.0, "riser", 0.24, 0.0),
    ("trap3", "hold", 0.0, "marker", 0.34, 0.0),
    ("trap3", "not", 0.0, "stamp", 0.66, 0.0),
    ("money1", None, 0.0, "whoosh", 0.42, 0.0),
    ("money1", "replay", 0.0, "pop", 0.3, 0.0),
    ("money1", "Chronologically", 0.0, "lock", 0.24, -0.2),
    ("money1", "Oldest", 0.0, "lock", 0.24, 0.2),
    ("money1", "paise", 0.0, "pop", 0.28, 0.0),
    ("money2", "Eleven", 0.0, "pop", 0.3, -0.2),
    ("money2", "Fifteen", 0.0, "pop", 0.3, 0.0),
    ("money2", "Four", 0.0, "pop", 0.3, 0.2),
    ("money2", "Clean", 0.0, "marker", 0.34, -0.1),
    ("money2", "Mixed", 0.0, "paper", 0.32, 0.15),
    ("money2", "Loops", 0.0, "pop", 0.26, 0.0),
    ("money2", "Gone", 0.0, "stamp", 0.44, 0.0),
    ("money3", "Two", 0.0, "pop", 0.3, -0.15),
    ("money3", "Seventy", 0.0, "pop", 0.3, 0.0),
    ("money3", "One", 0.0, "pop", 0.3, 0.15),
    ("money3", "Four", 0.0, "lock", 0.28, 0.0),
    ("money3", "conserved", 0.0, "marker", 0.32, 0.0),
    ("money3", "clickable", 0.0, "pop", 0.36, 0.0),
    ("proof1", None, 0.0, "whoosh", 0.42, 0.0),
    ("proof1", "invoice", 0.0, "paper", 0.34, -0.3),
    ("proof1", "delivery", 0.0, "paper", 0.3, -0.1),
    ("proof1", "chat", 0.0, "paper", 0.3, 0.1),
    ("proof1", "statement", 0.0, "paper", 0.3, 0.3),
    ("proof1", "phone", 0.0, "pop", 0.32, 0.0),
    ("proof2", "amount", 0.0, "marker", 0.32, -0.1),
    ("proof2", "date", 0.0, "pop", 0.3, 0.0),
    ("proof2", "what's", 0.0, "pop", 0.26, 0.1),
    ("proof2", "original", 0.0, "lock", 0.24, 0.0),
    ("proof3", "evidence", 0.0, "stamp", 0.6, 0.0),
    ("proof3", "never", 0.0, "marker", 0.3, 0.0),
    ("proof3", "ignore", 0.0, "pop", 0.28, -0.1),
    ("proof3", "flagged", 0.0, "stamp", 0.5, 0.0),
    ("proof4", "A", 0.0, "pop", 0.3, -0.1),
    ("proof4", "decides", 0.0, "pop", 0.34, 0.1),
    ("proof4", "English", 0.0, "pop", 0.34, -0.2),
    ("proof4", "Hindi", 0.0, "pop", 0.34, 0.0),
    ("proof4", "Marathi", 0.0, "pop", 0.34, 0.2),
    ("proof4", "next", 0.0, "lock", 0.22, 0.0),
    ("console1", None, 0.0, "whoosh", 0.42, 0.0),
    ("console1", "release", 0.0, "pop", 0.3, -0.2),
    ("console1", "partial", 0.0, "pop", 0.3, -0.05),
    ("console1", "continue", 0.0, "pop", 0.3, 0.1),
    ("console1", "escalate", 0.0, "pop", 0.3, 0.25),
    ("console2", "can't", 0.0, "stamp", 0.56, 0.0),
    ("console2", "different", 0.0, "marker", 0.28, 0.0),
    ("console2", "note", 0.0, "paper", 0.32, 0.15),
    ("console3", "Police", 0.0, "pop", 0.3, -0.1),
    ("console3", "shared", 0.0, "marker", 0.3, 0.0),
    ("console3", "direct", 0.0, "pop", 0.3, 0.1),
    ("console3", "timeline", 0.0, "lock", 0.26, -0.1),
    ("console3", "append-only", 0.0, "lock", 0.34, 0.1),
    ("console3", "hash-chained", 0.0, "lock", 0.34, 0.2),
    ("console3", "Nobody", 0.0, "stamp", 0.4, 0.0),
    ("close", None, 0.0, "whoosh", 0.34, 0.0),
    ("close", "Clear", 0.0, "pop", 0.32, -0.2),
    ("close", "Replayable", 0.0, "pop", 0.32, 0.0),
    ("close", "Proof", 0.0, "pop", 0.32, 0.2),
    ("close", "Lien", 0.0, "marker", 0.34, 0.0),
    ("close", "Now", 0.0, "portal", 0.46, 0.25),
    ("close", "something", 0.55, "stamp", 0.5, 0.0),
]


def main() -> None:
    print("composing underscore …")
    music = compose()
    print("building SFX …")
    sfx = np.zeros_like(music)
    synth = {
        "whoosh": lambda: sfx_whoosh(0.7, True),
        "whoosh_down": lambda: sfx_whoosh(0.7, False),
        "paper": lambda: sfx_paper(0.34),
        "marker": lambda: sfx_marker(0.36),
        "stamp": lambda: sfx_stamp(0.5, 1.0),
        "stamp_soft": lambda: sfx_stamp(0.42, 0.72),
        "pop": lambda: sfx_pop(980, 0.14),
        "pop_hi": lambda: sfx_pop(1280, 0.12),
        "lock": lambda: sfx_lock(0.3),
        "portal": lambda: sfx_portal(1.25),
        "riser": lambda: sfx_riser(0.9),
    }
    for beat_id, word, offset, name, gain, pan in CUES:
        t = t_of(beat_id, word, offset)
        add(sfx, synth[name](), t, gain=gain, pan=pan)

    # voice stem
    vo = read_wav(AUDIO / "vo_norm.wav")
    vo_full = np.zeros(N, dtype=np.float32)
    vo_full[: len(vo)] = vo

    # ducking envelope from the voice RMS (fast attack, slow release)
    win = int(0.03 * SR)
    power = np.convolve(vo_full**2, np.ones(win) / win, mode="same")
    rms = np.sqrt(np.maximum(power, 1e-9))
    active = (rms > 0.012).astype(np.float32)
    # smooth the activity with a long release filter
    release = np.exp(-1 / (0.35 * SR))
    smooth = np.empty_like(active)
    acc = 0.0
    step = 64
    for i in range(0, len(active), step):
        block = active[i : i + step]
        tgt = float(np.max(block)) if len(block) else 0.0
        acc = max(tgt, acc * (release**step))
        smooth[i : i + step] = acc
    duck = 1.0 - 0.52 * smooth

    music_d = music * 0.30
    music_d[:, 0] *= duck
    music_d[:, 1] *= duck
    sfx_d = sfx * 0.55

    mix = music_d + sfx_d
    mix[:, 0] += vo_full * 0.92
    mix[:, 1] += vo_full * 0.92
    # trim to actual total
    n_total = int(round(TOTAL * SR))
    mix = mix[:n_total]
    # fades
    fade_in = int(0.08 * SR)
    fade_out = int(1.2 * SR)
    mix[:fade_in] *= np.linspace(0, 1, fade_in, dtype=np.float32)[:, None]
    mix[-fade_out:] *= np.linspace(1, 0, fade_out, dtype=np.float32)[:, None] ** 1.2
    pk = float(np.max(np.abs(mix))) or 1.0
    print(f"pre-master peak={pk:.3f}  rms={float(np.sqrt(np.mean(mix**2))):.4f}")
    mix = mix / pk * 0.92
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(AUDIO / "mix.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())

    # two-pass loudnorm to -14 LUFS
    target = "I=-14:TP=-1.5:LRA=11"
    p1 = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(AUDIO / "mix.wav"), "-af", f"loudnorm={target}:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    txt = p1.stderr
    js = json.loads(txt[txt.rindex("{") : txt.rindex("}") + 1])
    af = (
        f"loudnorm={target}:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:"
        f"measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true:print_format=summary"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(AUDIO / "mix.wav"), "-af", af, "-ar", str(SR), "-ac", "2", str(AUDIO / "mix_master.wav")],
        check=True,
    )
    print("wrote audio/mix.wav and audio/mix_master.wav")


if __name__ == "__main__":
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8")
    main()
