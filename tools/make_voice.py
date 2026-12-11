#!/usr/bin/env python3
"""Record every line Little Scribe says in Heart's voice.

Heart is the voice `af_heart` of the open speech model Kokoro v1.0 (Apache 2.0 licence).
Clips go to voice/<key>.m4a.

Run with a Python that has kokoro-onnx installed:
    python tools/make_voice.py          # make what is missing
    ... tools/make_voice.py --redo intro-upper-b                                       # make one again
    ... tools/make_voice.py --all                                                      # make everything again
MODEL is the folder holding kokoro-v1.0.onnx and voices-v1.0.bin (default ./model); needs `pip install kokoro-onnx soundfile`. Needs macOS `afconvert`.

Letter sounds are given to Heart as phonemes (not spellings like "buh"), so the
sound is the real one: a as in apple, m as a hum, and so on.
"""
import os, re, subprocess, sys, tempfile
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'voice')
MODEL = os.environ.get('MODEL', 'model')
VOICE, LANG = 'af_heart', 'en-us'

# letter: (name as read, sound as phonemes, example word)
PH = {
    'a': ('ay', 'æ', 'apple'), 'b': ('bee', 'bə', 'ball'), 'c': ('see', 'kə', 'cat'), 'd': ('dee', 'də', 'dog'),
    'e': ('ee', 'ɛ', 'egg'), 'f': ('eff', 'fːː', 'fish'), 'g': ('jee', 'ɡə', 'goat'), 'h': ('aitch', 'hə', 'hat'),
    'i': ('eye', 'ɪ', 'igloo'), 'j': ('jay', 'ʤə', 'jam'), 'k': ('kay', 'kə', 'kite'), 'l': ('ell', 'lːː', 'leaf'),
    'm': ('em', 'mːː', 'moon'), 'n': ('en', 'nːː', 'nest'), 'o': ('oh', 'ɑ', 'octopus'), 'p': ('pee', 'pə', 'pig'),
    'q': ('cue', 'kwə', 'queen'), 'r': ('ar', 'ɹːː', 'rabbit'), 's': ('ess', 'sːː', 'sun'), 't': ('tee', 'tə', 'top'),
    'u': ('you', 'ʌ', 'umbrella'), 'v': ('vee', 'vːː', 'van'), 'w': ('double you', 'wə', 'web'), 'x': ('ex', 'ks', 'fox'),
    'y': ('why', 'jə', 'yo-yo'), 'z': ('zee', 'zːː', 'zebra'),
}
NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
FIXED = {
    'watch': 'Watch me write it.', 'trace': 'Your turn! Trace it.', 'solo': 'Now write it all by yourself!',
    'praise-0': 'Hooray!', 'praise-1': 'You did it!', 'praise-2': 'Amazing!', 'praise-3': 'Super writing!',
    'praise-4': 'Wow, great job!', 'praise-5': 'Fantastic!', 'try': "Hello! I am Little Scribe. Let's write!",
}


def lines():
    """key -> list of parts; a part is ('text', s) or ('ph', phonemes) or ('gap', seconds)."""
    out = {k: [('text', v)] for k, v in FIXED.items()}
    for i in range(1, 10):
        out[f'count-{i}'] = [('text', NUMW[i].capitalize() + '!')]
    for l, (name, snd, word) in PH.items():
        for case, big in (('upper', 'Big'), ('lower', 'Little')):
            out[f'intro-{case}-{l}'] = [('text', f'{big} {name}.'), ('gap', .25), ('text', f'{name.capitalize()} says'),
                                        ('gap', .12), ('ph', snd), ('gap', .3), ('ph', snd), ('gap', .2), ('text', f'like {word}.')]
            out[f'wrote-{case}-{l}'] = [('text', f'You wrote {big.lower()} {name}!')]
        out[f'isfor-{l}'] = [('text', f'{name.capitalize()} is for {word}!')]
    for d in range(10):
        out[f'intro-num-{d}'] = [('text', NUMW[d].capitalize() + '.')]
        out[f'wrote-num-{d}'] = [('text', f'You wrote {NUMW[d]}!')]
    return out


def render(k, parts):
    audio, sr = [], 24000
    for kind, v in parts:
        if kind == 'gap':
            audio.append(np.zeros(int(sr * v), dtype=np.float32))
            continue
        if kind == 'ph':
            a, sr = k.create(v, voice=VOICE, speed=0.85, lang=LANG, is_phonemes=True)
        else:
            a, sr = k.create(v, voice=VOICE, speed=0.92, lang=LANG)
        audio.append(trim(a, sr))
    a = np.concatenate(audio)
    return np.concatenate([np.zeros(int(sr * .05), dtype=np.float32), a, np.zeros(int(sr * .12), dtype=np.float32)]), sr


def trim(a, sr, thr=0.008):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx):
        return a
    pad = int(sr * .03)
    return a[max(0, idx[0] - pad):min(len(a), idx[-1] + pad)]


def main():
    k = Kokoro(os.path.join(MODEL, 'kokoro-v1.0.onnx'), os.path.join(MODEL, 'voices-v1.0.bin'))
    os.makedirs(OUT, exist_ok=True)
    todo = lines()
    if '--redo' in sys.argv:
        keys = sys.argv[sys.argv.index('--redo') + 1:]
        todo = {x: todo[x] for x in keys}
    elif '--all' not in sys.argv:
        todo = {x: p for x, p in todo.items() if not os.path.exists(os.path.join(OUT, x + '.m4a'))}
    bad = []
    for n, (key, parts) in enumerate(todo.items(), 1):
        a, sr = render(k, parts)
        dur = len(a) / sr
        if dur < 0.3 or np.sqrt(np.mean(a ** 2)) < 0.01:
            bad.append((key, dur))
            continue
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
            wav = f.name
        sf.write(wav, a * 0.95, sr, subtype='PCM_16')
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', wav, os.path.join(OUT, key + '.m4a')], check=True)
        os.remove(wav)
        print(f'{n}/{len(todo)} {key} {dur:.2f}s', flush=True)
    for key, dur in bad:
        print('CHECK (too short or silent):', key, f'{dur:.2f}s')
    print('done')


if __name__ == '__main__':
    main()
