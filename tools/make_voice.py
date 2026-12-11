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

# letter: (name as phonemes, sound as phonemes, example word)
# Names are phonemes, not spellings: Kokoro reads the spelling "ay" as "eye" and "eff" as "E-F-F".
PH = {
    'a': ('ˈeɪ', 'æ', 'apple'), 'b': ('bˈiː', 'bə', 'ball'), 'c': ('sˈiː', 'kə', 'cat'), 'd': ('dˈiː', 'də', 'dog'),
    'e': ('ˈiː', 'ɛ', 'egg'), 'f': ('ˈɛf', 'fːː', 'fish'), 'g': ('dʒˈiː', 'ɡə', 'goat'), 'h': ('ˈeɪtʃ', 'hə', 'hat'),
    'i': ('ˈaɪ', 'ɪ', 'igloo'), 'j': ('dʒˈeɪ', 'ʤə', 'jam'), 'k': ('kˈeɪ', 'kə', 'kite'), 'l': ('ˈɛl', 'lːː', 'leaf'),
    'm': ('ˈɛm', 'mːː', 'moon'), 'n': ('ˈɛn', 'nːː', 'nest'), 'o': ('ˈoʊ', 'ɑ', 'octopus'), 'p': ('pˈiː', 'pə', 'pig'),
    'q': ('kjˈuː', 'kwə', 'queen'), 'r': ('ˈɑːɹ', 'ɹːː', 'rabbit'), 's': ('ˈɛs', 'sːː', 'sun'), 't': ('tˈiː', 'tə', 'top'),
    'u': ('jˈuː', 'ʌ', 'umbrella'), 'v': ('vˈiː', 'vːː', 'van'), 'w': ('dˈʌbəljˌuː', 'wə', 'web'), 'x': ('ˈɛks', 'ks', 'fox'),
    'y': ('wˈaɪ', 'jə', 'yo-yo'), 'z': ('zˈiː', 'zːː', 'zebra'),
}
NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
FIXED = {
    'watch': 'Watch me write it.', 'trace': 'Your turn! Trace it.', 'solo': 'Now write it all by yourself!',
    'praise-0': 'Hooray!', 'praise-1': 'You did it!', 'praise-2': 'Amazing!', 'praise-3': 'Super writing!',
    'praise-4': 'Wow, great job!', 'praise-5': 'Fantastic!', 'try': "Hello! I am Little Scribe. Let's write!",
}


# Lines that speech-to-text (Whisper) heard wrongly with the default settings, and the
# version that checked out: a slower name, a short pause before it, or no "!" after "six".
TWEAK = {
    'wrote-upper-l': [('mix', 'You wrote big {N}!', 'ˈɛl', 0.82)],
    'wrote-upper-x': [('mix', 'You wrote big {N}!', 'ˈɛks', 0.82)],
    'wrote-lower-b': [('mix', 'You wrote little — {N}!', 'bˈiː', 0.85)],
    'wrote-lower-u': [('mix', 'You wrote little {N}!', 'jˈuː', 0.82)],
    'wrote-lower-e': [('mix', 'You wrote little {N}.', 'ˈiː')],
    'wrote-lower-n': [('mix', 'You wrote little {N}.', 'ˈɛn')],
    'count-6': [('ph', 'sˈɪks', 0.92)],
    'intro-num-6': [('ph', 'sˈɪks', 0.92)],
    'praise-0': [('ph', 'hʊɹˈeɪ!', 0.92)],
    'praise-3': [('ph', 'sˈupəɹ ɹˈaɪtɪŋ!', 0.92)],
}


def lines():
    """key -> list of parts: ('text', s), ('ph', phonemes), ('gap', seconds),
    or ('mix', 'text with {N}', name phonemes): the words are phonemized and the name dropped in exactly."""
    out = {k: [('text', v)] for k, v in FIXED.items()}
    for i in range(1, 10):
        out[f'count-{i}'] = [('text', NUMW[i].capitalize() + '!')]
    for l, (name, snd, word) in PH.items():
        for case, big in (('upper', 'Big'), ('lower', 'Little')):
            out[f'intro-{case}-{l}'] = [('mix', f'{big} {{N}}.', name), ('gap', .25), ('mix', '{N} says', name),
                                        ('gap', .12), ('ph', snd), ('gap', .3), ('ph', snd), ('gap', .2), ('text', f'like {word}.')]
            out[f'wrote-{case}-{l}'] = [('mix', f'You wrote {big.lower()} {{N}}!', name)]
        out[f'isfor-{l}'] = [('mix', f'{{N}} is for {word}!', name)]
    for d in range(10):
        out[f'intro-num-{d}'] = [('text', NUMW[d].capitalize() + '.')]
        out[f'wrote-num-{d}'] = [('text', f'You wrote {NUMW[d]}!')]
    out.update(TWEAK)
    return out


def mix(template, name):
    """Phonemize the words around {N} and put the letter name's phonemes in its place."""
    from kokoro_onnx.tokenizer import Tokenizer
    tok = mix.tok = getattr(mix, 'tok', None) or Tokenizer()
    out = []
    for piece in re.split(r'(\{N\}|—)', template):
        if piece == '{N}':
            out.append(name)
        elif piece.strip() == '—':
            out.append('—')
        elif re.search(r'[A-Za-z]', piece):
            out.append(tok.phonemize(piece.strip(), LANG))
        elif piece.strip():
            out.append(piece.strip())
    return re.sub(r' ([.!?,])', r'\1', ' '.join(out))


def render(k, parts):
    audio, sr = [], 24000
    for part in parts:
        kind, v = part[0], part[1]
        if kind == 'mix':
            speed = part[3] if len(part) > 3 else 0.92
            a, sr = k.create(mix(v, part[2]), voice=VOICE, speed=speed, lang=LANG, is_phonemes=True)
            audio.append(trim(a, sr))
            continue
        if kind == 'gap':
            audio.append(np.zeros(int(sr * v), dtype=np.float32))
            continue
        if kind == 'ph':
            a, sr = k.create(v, voice=VOICE, speed=part[2] if len(part) > 2 else 0.85, lang=LANG, is_phonemes=True)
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
