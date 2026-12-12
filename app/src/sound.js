/* Sound: Heart's recordings and the little sound effects are bundled files; Korean and the
   optional device voices use the iPad's own speech. Nothing is downloaded or sent anywhere. */
import {createAudioPlayer, setAudioModeAsync} from 'expo-audio';
import * as Speech from 'expo-speech';
import {VOICE, SFX} from './media';
import {line} from './glyphs';
import {store} from './store';

setAudioModeAsync({playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false}).catch(() => {});

/* sound effects: a few players each so quick repeats can overlap */
const fx = {};
function fxPlay(name) {
  if (!store.sound || !SFX[name]) return;
  const pool = fx[name] || (fx[name] = {i: 0, list: [0, 1, 2].map(() => createAudioPlayer(SFX[name]))});
  const p = pool.list[pool.i++ % pool.list.length];
  try {p.seekTo(0); p.play();} catch (e) {}
}
export const sfx = {
  pop(i = 0) {fxPlay('pop' + (i % 5));},
  boop() {fxPlay('boop');}, hint() {fxPlay('hint');}, stage() {fxPlay('stage');}, fanfare() {fxPlay('fanfare');},
};

/* voice */
let tok = 0, player = null;
function playClip(key) {
  return new Promise(res => {
    if (!VOICE[key]) return res(false);
    try {
      if (!player) player = createAudioPlayer(VOICE[key]); else player.replace(VOICE[key]);
      let done = false;
      const finish = ok => {if (done) return; done = true; sub && sub.remove(); clearTimeout(timer); res(ok);};
      const sub = player.addListener('playbackStatusUpdate', s => {if (s.didJustFinish) finish(true);});
      const timer = setTimeout(() => finish(true), 9000);
      player.__finish = finish;
      player.seekTo(0); player.play();
    } catch (e) {res(false);}
  });
}
export function stopVoice() {
  tok++;
  if (player) {try {player.pause(); player.__finish && player.__finish(true);} catch (e) {}}
  Speech.stop().catch(() => {});
}
export async function speak(keys, {queue = false} = {}) {
  if (!store.sound) return;
  if (!queue) stopVoice();
  const t = tok;
  for (const k of [].concat(keys)) {
    if (t !== tok) return;
    const ko = k.startsWith('ko-');
    const ok = store.voice === 'heart' && !ko ? await playClip(k) : false;
    if (t !== tok) return;
    if (!ok) await deviceSay(line(k), ko ? 'ko' : 'en');
  }
}

/* device voices (Korean always; English only if a grown-up picks one) */
let voices = [];
export async function loadVoices() {
  try {voices = await Speech.getAvailableVoicesAsync();} catch (e) {voices = [];}
  return voices;
}
// Apple's novelty and robot voices are left out of the grown-ups' list
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Pipe Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Deranged|Hysterical|Fred|Junior|Ralph|Kathy)\b/;
export const englishVoices = () => voices.filter(v => /^en[-_]US/i.test(v.language) && !NOVELTY.test(v.name))
  .sort((a, b) => (b.quality === 'Enhanced') - (a.quality === 'Enhanced') || a.name.localeCompare(b.name));
/* Korean is spoken only by a real Korean voice; with none installed it stays
   silent rather than being mangled by an English voice. */
export function koreanVoice() {
  const vs = voices.filter(v => /^ko/i.test(v.language) && !NOVELTY.test(v.name));
  return vs.find(v => /Yuna/.test(v.name) && v.quality === 'Enhanced') || vs.find(v => /Yuna/.test(v.name))
    || vs.find(v => v.quality === 'Enhanced') || vs.find(v => /^ko[-_]KR/i.test(v.language)) || vs[0] || null;
}
function pick(lang) {
  if (lang === 'ko') return (koreanVoice() || {}).identifier;
  const vs = englishVoices();
  /* only voices still on the grown-ups' list can be picked: a novelty voice
     saved by an older version falls back to the sensible default */
  const want = store.voice !== 'heart' ? vs.find(v => v.identifier === store.voice) : null;
  return (want || vs.find(v => v.quality === 'Enhanced') || vs.find(v => /^(Ava|Zoe|Samantha)\b/.test(v.name)) || vs[0] || {}).identifier;
}
export async function deviceSay(text, lang = 'en') {
  if (!text) return;
  if (!voices.length) await loadVoices();
  const voice = pick(lang);
  if (lang === 'ko' && !voice) return; /* silent, never the wrong language */
  return new Promise(res => {
    const t = setTimeout(res, 7000), done = () => {clearTimeout(t); res();};
    Speech.speak(text, {language: lang === 'ko' ? 'ko-KR' : 'en-US', voice, rate: lang === 'ko' ? .8 : .9, pitch: 1,
      onDone: done, onStopped: done, onError: done});
  });
}
