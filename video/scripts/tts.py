"""Synthesise the narration beat by beat with edge-tts and assemble word-level timings.

Outputs:
  audio/vo-<beat>.mp3 / .wav    per-beat voiceover (48 kHz mono)
  audio/timeline.json           beats, global word timings and per-frame lip-sync envelope
  audio/vo_full.wav             voiceover placed on the global timeline (48 kHz mono, 16-bit)
"""
from __future__ import annotations

import asyncio
import json
import math
import subprocess
import sys
import wave
from pathlib import Path

import edge_tts
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
AUDIO = ROOT / "audio"
AUDIO.mkdir(exist_ok=True)
SR = 48000


async def synth_beat(beat: dict, voice: str, rate: str, pitch: str) -> dict:
    mp3 = AUDIO / f"vo-{beat['id']}.mp3"
    boundaries: list[dict] = []
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(beat["text"], voice, rate=rate, pitch=pitch, boundary="WordBoundary")
            with open(mp3, "wb") as fh:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        fh.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        boundaries.append(
                            {
                                "w": chunk["text"],
                                "offset": chunk["offset"] / 1e7,
                                "duration": chunk["duration"] / 1e7,
                            }
                        )
            if mp3.stat().st_size > 1000 and boundaries:
                break
        except Exception as exc:  # noqa: BLE001
            print(f"  retry {beat['id']} ({attempt + 1}): {exc}")
            await asyncio.sleep(1.5)
    else:
        raise RuntimeError(f"TTS failed for beat {beat['id']}")
    wav = mp3.with_suffix(".wav")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", str(SR), "-sample_fmt", "s16", str(wav)],
        check=True,
    )
    with wave.open(str(wav), "rb") as w:
        dur = w.getnframes() / w.getframerate()
    return {"mp3": str(mp3), "wav": str(wav), "duration": dur, "boundaries": boundaries}


def read_wav(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as w:
        assert w.getframerate() == SR and w.getnchannels() == 1 and w.getsampwidth() == 2
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return data


def write_wav(path: Path, samples: np.ndarray) -> None:
    clipped = np.clip(samples, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def main() -> None:
    script = json.loads((SCRIPTS / "script.json").read_text(encoding="utf-8"))
    fps = script["fps"]
    voice, rate, pitch, lead = script["voice"], script["rate"], script["pitch"], script["lead"]
    print(f"voice={voice} rate={rate} pitch={pitch} beats={len(script['beats'])}")

    async def run() -> list[dict]:
        out = []
        for b in script["beats"]:
            r = await synth_beat(b, voice, rate, pitch)
            print(f"  {b['id']:9s} {r['duration']:6.2f}s  words={len(r['boundaries'])}")
            out.append(r)
        return out

    results = asyncio.run(run())

    # Global timeline: each beat begins, VO starts `lead` seconds later, tail lets the visual breathe.
    beats = []
    cursor = 0.0
    for spec, res in zip(script["beats"], results):
        start = cursor
        vo_start = start + lead
        vo_end = vo_start + res["duration"]
        end_raw = vo_end + spec.get("tail", 0.45)
        end = math.ceil(end_raw * fps) / fps
        words = []
        for b in res["boundaries"]:
            wstart = vo_start + b["offset"]
            wend = wstart + max(0.06, b["duration"])
            words.append({"w": b["w"], "start": round(wstart, 4), "end": round(wend, 4)})
        beats.append(
            {
                "id": spec["id"],
                "act": spec["act"],
                "scene": spec["scene"],
                "text": spec["text"],
                "start": round(start, 4),
                "end": round(end, 4),
                "dur": round(end - start, 4),
                "lead": lead,
                "voStart": round(vo_start, 4),
                "voEnd": round(vo_end, 4),
                "tail": spec.get("tail", 0.45),
                "words": words,
                "wav": res["wav"],
            }
        )
        cursor = end

    total = cursor
    total_frames = int(round(total * fps))
    total = total_frames / fps
    n_samples = int(math.ceil(total * SR))

    # Assemble the full voiceover and the lip-sync envelope (RMS per animation frame).
    vo = np.zeros(n_samples, dtype=np.float32)
    for beat in beats:
        data = read_wav(Path(beat["wav"]))
        i0 = int(round(beat["voStart"] * SR))
        i1 = min(n_samples, i0 + len(data))
        vo[i0:i1] += data[: i1 - i0]
    write_wav(AUDIO / "vo_full.wav", vo)

    # Mild peak normalisation of the voice stem before it meets the music.
    peak = float(np.max(np.abs(vo))) or 1.0
    vo_norm = vo / peak * 0.89
    write_wav(AUDIO / "vo_norm.wav", vo_norm)

    win = SR / fps
    env_global = []
    for f in range(total_frames):
        a = int(f * win)
        b = int((f + 1) * win)
        seg = vo_norm[a:b]
        env_global.append(float(np.sqrt(np.mean(seg * seg))) if len(seg) else 0.0)
    env_arr = np.asarray(env_global)
    ref = float(np.percentile(env_arr[env_arr > 0.005], 92)) if np.any(env_arr > 0.005) else 1.0
    env_scaled = np.clip(env_arr / ref, 0.0, 1.0)
    env_scaled = np.power(env_scaled, 0.72)
    for beat in beats:
        f0 = int(round(beat["start"] * fps))
        f1 = int(round(beat["end"] * fps))
        beat["env"] = [round(float(v), 3) for v in env_scaled[f0:f1]]

    timeline = {
        "title": script["title"],
        "fps": fps,
        "width": script["width"],
        "height": script["height"],
        "voice": voice,
        "total": round(total, 4),
        "totalFrames": total_frames,
        "beats": beats,
    }
    (AUDIO / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=1), encoding="utf-8")
    (ROOT / "public" / "timeline.json").parent.mkdir(exist_ok=True)
    # compact copy for the web app
    compact = {
        **{k: timeline[k] for k in ("title", "fps", "width", "height", "total", "totalFrames")},
        "beats": [{k: v for k, v in b.items() if k not in ("wav", "text")} | {"text": b["text"]} for b in beats],
    }
    (ROOT / "public" / "timeline.json").write_text(json.dumps(compact, ensure_ascii=False), encoding="utf-8")
    print(f"timeline total={total:.2f}s frames={total_frames}")
    for b in beats:
        print(f"  {b['id']:9s} {b['start']:7.2f} -> {b['end']:7.2f}  ({b['dur']:.2f}s)")


if __name__ == "__main__":
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8")
    main()
