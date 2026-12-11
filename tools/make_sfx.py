"""Render the web app's sound effects (made on the fly with WebAudio there) to small m4a files for the iPad app.
Same notes, lengths and envelopes as sfx in index.html.  Run with any Python that has numpy."""
import numpy as np, wave, subprocess, os, sys
SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else 'app/assets/sfx'
os.makedirs(OUT, exist_ok=True)

def tone(buf, f, dur, type='sine', vol=.2, when=0, slide=0):
    n = int((dur + .05) * SR); t = np.arange(n) / SR
    freq = f * (slide ** np.minimum(t / dur, 1)) if slide else np.full(n, f)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    w = np.sin(ph) if type == 'sine' else 2 / np.pi * np.arcsin(np.sin(ph))
    # exponential attack to vol in 12 ms, then down to silence at dur
    env = np.where(t < .012, .0001 * (vol / .0001) ** (t / .012),
                   vol * (.0001 / vol) ** (np.clip((t - .012) / (dur - .012), 0, 1)))
    env[t > dur] = 0
    i0 = int(when * SR); end = i0 + n
    if end > len(buf): buf.resize(end, refcheck=False)
    buf[i0:end] += w * env
    return buf

def render(name, parts):
    buf = np.zeros(1)
    for p in parts: buf = tone(buf, *p[:2], **p[2])
    buf = np.concatenate([buf, np.zeros(int(.02 * SR))])
    pcm = (np.clip(buf, -1, 1) * 32767).astype('<i2')
    wav = os.path.join(OUT, name + '.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '96000', wav, os.path.join(OUT, name + '.m4a')], check=True)
    os.remove(wav)

for i in range(5):
    f = 523 * 2 ** ([0, 4, 7, 12, 16][i] / 12)
    render(f'pop{i}', [(f, .2, dict(type='tri', vol=.22, slide=1.25)), (f * 2, .12, dict(vol=.05))])
render('boop', [(392, .32, dict(vol=.15, slide=.62)), (196, .3, dict(type='tri', vol=.05, slide=.7))])
render('hint', [(660, .1, dict(vol=.08)), (880, .12, dict(vol=.07, when=.1))])
render('stage', [(f, .3, dict(type='tri', vol=.16, when=i * .08)) for i, f in enumerate([784, 988, 1175, 1568])])
fan = []
for i, f in enumerate([523, 659, 784, 1047, 784, 1047, 1319]):
    fan += [(f, .42, dict(type='tri', vol=.19, when=i * .12)), (f * 2, .3, dict(vol=.04, when=i * .12))]
fan += [(f, .6, dict(vol=.045, when=.95 + i * .07)) for i, f in enumerate([1568, 1760, 2093, 2637])]
render('fanfare', fan)
print('ok', sorted(os.listdir(OUT)))
