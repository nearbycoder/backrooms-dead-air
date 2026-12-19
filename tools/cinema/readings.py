"""Render the narrators and caller offline, then pass their voices through
an imperfect tape transport or a narrow telephone channel. See the audio notes for model download links.
No TTS model or remote synthesis service is used in the game.
"""

import json
from pathlib import Path
import sys
import subprocess
import hashlib
import numpy as np
from scipy import signal
import onnxruntime as ort
from kokoro_onnx import Kokoro

root = Path(".work/speaker")
out = Path("public/media/recordings")
out.mkdir(exist_ok=True, parents=True)
options = ort.SessionOptions()
options.intra_op_num_threads = 5
options.inter_op_num_threads = 1
session = ort.InferenceSession(
    str(root / "kokoro-v1.0.onnx"),
    sess_options=options,
    providers=["CPUExecutionProvider"],
)
speaker = Kokoro.from_session(session, str(root / "voices-v1.0.bin"))
female = {"af_nicole": 0.62, "af_bella": 0.24, "af_heart": 0.14}
male = {"am_michael": 0.62, "am_fenrir": 0.23, "am_echo": 0.15}


june = {"af_sarah": 0.61, "af_bella": 0.21, "af_heart": 0.18}
caller = {"am_eric": 0.52, "am_adam": 0.23, "am_echo": 0.25}


def voice(cast):
    return sum(speaker.get_voice_style(name) * amount for name, amount in cast.items())


def print_through(recording, rate, seed, is_master):
    rand = np.random.default_rng(seed)
    # A slight variation in the capstan speed and two dead spots in the oxide.
    data = np.pad(recording, (int(rate * 0.28), int(rate * 0.39)))
    n = len(data)
    t = np.arange(n) / rate
    phase = np.sin(t * 4.44) * 0.00081 + np.sin(t * 50.3) * 0.000063 + np.cos(t * 148.2) * 0.000017
    pitch = np.interp((t + phase) * rate, np.arange(n), data)
    thin = signal.sosfilt(
        signal.butter(2, [112, 3970 if is_master else 4760], fs=rate, btype="band", output="sos"), pitch
    )
    rms = np.sqrt(np.mean(thin**2))
    clean = np.tanh(thin * 0.174 / rms) * 0.77
    track = clean.copy()
    for delay, scale in [(0.024, 0.131), (0.059, 0.091), (0.165, 0.051), (0.327, 0.037), (-0.493, 0.021)]:
        track += np.roll(clean, round(delay * rate)) * scale
    for at in rand.uniform(0.32, t[-1] - 0.12, 3):
        track *= 1 - 0.35 * np.exp(-(((t - at) / rand.uniform(0.009, 0.031)) ** 2))
    hiss = rand.normal(0, 0.0048 if is_master else 0.0033, n)
    track += signal.sosfilt(signal.butter(2, 6100, fs=rate, btype="lowpass", output="sos"), hiss)
    track += 0.0054 * np.sin(2 * np.pi * 59.87 * t) + 0.0023 * np.sin(2 * np.pi * 119.9 * t)
    for at in [0.014, 0.085, t[-1] - 0.149, t[-1] - 0.057]:
        tail = np.clip(t - at, 0, 1)
        track += ((0.045 * np.sin(2 * np.pi * 531 * tail) + hiss * 16) * np.exp(-79 * tail)) * (t > at)
    track *= np.minimum(np.minimum(1, t / 0.01), (t[-1] - t) / 0.043)
    return track.astype("<f4")


def handset(pcm, rate, seed):
    # A carbon microphone, narrow switching channel and two relay contacts.
    # The faint delayed return is a copy from the far end of this same line.
    rng = np.random.default_rng(seed)
    dry = np.pad(pcm, (int(rate * 0.21), int(rate * 0.54)))
    n = dry.size
    t = np.arange(n) / rate
    band = signal.butter(5, [316, 3150], fs=rate, btype="band", output="sos")
    speech = signal.sosfilt(band, dry)
    speech = np.tanh(speech * 0.45 / np.sqrt(np.mean(speech**2))) * 0.6
    speech += 0.09 * np.roll(speech, int(rate * 0.072))
    on = np.minimum(np.clip((t - 0.038) * 330, 0, 1), np.clip((t[-1] - t - 0.185) * 80, 0, 1))
    noise = rng.normal(0, 1, n)
    line = 0.011 * noise + 0.006 * np.sin(t * 2 * np.pi * 419)
    for at in [0.029, 0.099, t[-1] - 0.19, t[-1] - 0.126]:
        tail = t - at
        line += (
            (tail > 0)
            * np.exp(-138 * np.maximum(0, tail))
            * (0.29 * noise + 0.31 * np.sin(2 * np.pi * 1651 * tail))
        )
    return signal.sosfilt(band, speech + line * (0.1 + on)).astype("<f4")


script = json.loads((root / "lines.json").read_text()) + json.loads((root / "calls.json").read_text())
for rec in script:
    name = rec["file"]
    if sys.argv[1:] and name not in sys.argv[1:]:
        continue
    master = name.startswith("reel")
    message = name.startswith("channel-")
    phone = name.startswith("call-") or message
    text = rec["text"].replace("418", "four eighteen").replace("HOME", "home").replace("’", "'")
    pcm, rate = speaker.create(
        text,
        voice=voice(june if message else caller if phone else male if master else female),
        speed=0.931 if message else 0.984 if phone else 0.945 if master else 0.919,
        sentence_pause=0.41,
        clause_pause=0.16,
    )
    seed = int(hashlib.sha256(name.encode()).hexdigest()[:8], 16)
    result = handset(pcm, rate, seed) if phone else print_through(pcm, rate, seed, master)
    if message:
        # The answering machine tape adds head rumble, a small delay
        # and a slow pitch drift after the signal leaves the phone line.
        result = print_through(result, rate, seed + 7, False)
        t = np.arange(round(0.31 * rate)) / rate
        tone = (
            np.sin(2 * np.pi * 852 * t) * 0.117 * np.minimum(1, np.maximum(0, np.minimum(t, 0.16 - t) * 160))
        )
        result = np.concatenate([tone, result]).astype("<f4")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "f32le",
            "-ar",
            str(rate),
            "-ac",
            "1",
            "-i",
            "-",
            "-af",
            "loudnorm=I=-17:TP=-2.5:LRA=8",
            "-ar",
            "24000",
            "-b:a",
            "64k",
            "-map_metadata",
            "-1",
            str(out / (name + ".mp3")),
        ],
        input=result.tobytes(),
        check=True,
    )
    print(name, len(result) / rate, flush=True)
