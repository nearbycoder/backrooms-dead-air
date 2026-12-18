"""Render the two narrators offline, then pass their voices through an
imperfect tape transport. See the audio notes for model download links.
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

def voice(cast):
    return sum(speaker.get_voice_style(name) * amount for name, amount in cast.items())

def print_through(recording, rate, seed, is_master):
    rand = np.random.default_rng(seed)
    # A slight variation in the capstan speed and two dead spots in the oxide.
    data = np.pad(recording, (int(rate*.28), int(rate*.39)))
    n = len(data)
    t = np.arange(n) / rate
    phase = np.sin(t*4.44) * .00081 + np.sin(t*50.3) * .000063 + np.cos(t*148.2) * .000017
    pitch = np.interp((t+phase)*rate, np.arange(n), data)
    thin = signal.sosfilt(signal.butter(2, [112, 3970 if is_master else 4760], fs=rate, btype='band', output='sos'), pitch)
    rms = np.sqrt(np.mean(thin**2))
    clean = np.tanh(thin * .174 / rms)*.77
    track = clean.copy()
    for delay, scale in [(.024, .131), (.059, .091), (.165,.051), (.327,.037), (-.493,.021)]:
        track += np.roll(clean, round(delay*rate)) * scale
    for at in rand.uniform(.32,t[-1]-.12,3):
        track *= 1-.35*np.exp(-((t-at)/rand.uniform(.009,.031))**2)
    hiss = rand.normal(0,.0048 if is_master else .0033,n)
    track += signal.sosfilt(signal.butter(2, 6100, fs=rate, btype='lowpass', output='sos'), hiss)
    track += .0054*np.sin(2*np.pi*59.87*t) + .0023*np.sin(2*np.pi*119.9*t)
    for at in [.014,.085,t[-1]-.149,t[-1]-.057]:
        tail = np.clip(t-at,0,1)
        track += ((.045*np.sin(2*np.pi*531*tail)+hiss*16)*np.exp(-79*tail))*(t>at)
    track *= np.minimum(np.minimum(1,t/.01),(t[-1]-t)/.043)
    return track.astype('<f4')

for rec in json.loads((root / 'lines.json').read_text()):
    name=rec['file']
    if sys.argv[1:] and name not in sys.argv[1:]:
        continue
    master=name.startswith('reel')
    text=rec['text'].replace('418', 'four eighteen').replace('HOME', 'home').replace('’', "'")
    pcm, rate=speaker.create(text,voice=voice(male if master else female),speed=.945 if master else .919,sentence_pause=.41,clause_pause=.16)
    seed=int(hashlib.sha256(name.encode()).hexdigest()[:8],16)
    result=print_through(pcm,rate,seed,master)
    subprocess.run([
        'ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(rate),'-ac','1','-i','-',
        '-af','loudnorm=I=-17:TP=-2.5:LRA=8','-ar','24000','-b:a','64k','-map_metadata','-1',
        str(out/(name+'.mp3'))
    ], input=result.tobytes(),check=True)
    print(name,len(result)/rate,flush=True)
