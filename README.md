# Little Scribe

A handwriting app for young children. Children watch a letter being written, trace it with a finger, then write it from memory to earn up to three stars.

- Capital letters, small letters, numbers 0–9, and Korean Hangul (14 basic consonants and 10 basic vowels)
- Numbered start dots, a direction arrow, and a gentle snap-back when the finger goes off the path
- Three stages: watch, trace, write from memory
- Eight trace styles: classic ink, brush on hanji, subway line, lotus lanterns, mugunghwa vine, chalkboard, Songdo sea bubbles, gimbap
- Letter-word pictures (apple, ball, cat …), with Korean words for Hangul where a picture fits
- Works on iPad and in any modern browser, and offline after the first visit
- No ads, no links out, no accounts, and nothing sent anywhere. Stars are saved only on the device.

## Grown-ups

Press and hold the lock in the bottom-left corner for 2 seconds to open the settings. There you can choose the voice, pick one trace style for every letter, and clear the stars.

## Running it

It is a static site. Serve the folder with any web server, for example:

    python3 -m http.server 8000

Then open http://localhost:8000. On an iPad, open the site in Safari and choose Share → Add to Home Screen.

## Files

- `index.html`: the whole app (built from `src/template.html` plus the letter shapes)
- `assets/`: pictures rendered in Blender by the scripts in `tools/blender/`
- `voice/`: the English voice clips
- `tools/make_voice.py`: re-records the voice clips
- `sw.js`, `manifest.webmanifest`: offline use and home-screen install

## Credits

- The English voice is "Heart" (`af_heart`) from the open speech model [Kokoro v1.0](https://huggingface.co/hexgrad/Kokoro-82M), released under the Apache 2.0 licence.
- Korean words are spoken by the device's built-in Korean voice.
- The pictures are original 3D renders made with Blender for this app.
