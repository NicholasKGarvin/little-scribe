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

## iPad app (App Store)

`app/` is the same app built natively with Expo (React Native) for iPad, so it can be published in the App Store's Kids Category.
The letter shapes, tracing rules and trace styles are the same code as the web app; drawing uses react-native-skia.

- `app/src/glyphs.js`: letter shapes and spoken lines (copied from `index.html`)
- `app/src/engine.js`: tracing, the three stages, rewards and the trace styles
- `app/src/ctx2d.js`: a small canvas layer so the web drawing code runs on Skia
- `app/src/media.js`: written by `tools/sync_app_assets.py`, which copies pictures and voice clips into `app/assets/`
- `tools/make_sfx.py`: renders the sound effects (the web app makes them live with WebAudio)

To try it in a desktop browser (a test build only; the iPad app is the real one):

    cd app && npm install && cp node_modules/canvaskit-wasm/bin/full/canvaskit.wasm public/ && npx expo start --web

### How updates work

Every push to `main` that changes `app/` builds the iPad app in the cloud and sends it to App Store Connect
(`app/.eas/workflows/deploy-to-production.yml`, run by EAS Workflows). The build number goes up by itself.

There are no over-the-air updates: the app has no `expo-updates`, so nothing about the iPad is sent to Expo or
anyone else. The other side of that is that **every change, however small, is a new build that goes through
App Review** before children see it.

### Privacy (Kids Category)

The app collects nothing: no analytics, ads, accounts, crash reporting or network calls. Stars and settings stay on
the iPad. Links to the privacy policy and support page are in the grown-ups panel, which opens only after holding the
lock for 2 seconds and answering a sum written in words. If any of this changes, update `privacy/index.html` and the
App Privacy answers in App Store Connect first.

## Credits

- The English voice is "Heart" (`af_heart`) from the open speech model [Kokoro v1.0](https://huggingface.co/hexgrad/Kokoro-82M), released under the Apache 2.0 licence.
- Korean words are spoken by the device's built-in Korean voice.
- The pictures are original 3D renders made with Blender for this app.
