/* The grown-ups panel: the only words in the app. A child gets here only by holding the lock for
   2 seconds and then answering a sum written in words (a parental gate, App Store Guideline 1.3). */
import React, {useMemo, useState, useEffect} from 'react';
import {View, Text, Pressable, ScrollView, StyleSheet, Linking, useWindowDimensions} from 'react-native';
import {store, save} from './store';
import {speak, englishVoices, loadVoices, deviceSay, koreanVoice} from './sound';
import {restyle, refresh} from './engine';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const STYLES: [string, string][] = [['mix', 'A different style for each letter'], ['classic', 'Classic glossy ink'], ['brush', 'Brush on hanji paper'],
  ['subway', 'Subway line'], ['lantern', 'Lotus lanterns'], ['mugunghwa', 'Mugunghwa vine'], ['chalk', 'Chalkboard'], ['sea', 'Songdo sea bubbles'], ['gimbap', 'Gimbap']];

function Gate({onPass, onClose}: {onPass: () => void; onClose: () => void}) {
  const q = useMemo(() => {
    const a = 11 + Math.floor(Math.random() * 9), b = 3 + Math.floor(Math.random() * 7), ans = a + b;
    const opts = new Set([ans]); while (opts.size < 4) opts.add(ans + [-10, -2, -1, 1, 2, 10][Math.floor(Math.random() * 6)]);
    return {a, b, ans, opts: [...opts].sort((x, y) => x - y)};
  }, []);
  return (
    <View>
      <Text style={st.h2}>For grown-ups</Text>
      <Text style={st.p}>To open the settings, tap the answer: what is {WORDS[q.a]} plus {WORDS[q.b]}?</Text>
      <View style={[st.row, {justifyContent: 'space-between'}]}>
        {q.opts.map(o => <Pressable key={o} onPress={() => (o === q.ans ? onPass() : onClose())} style={st.num}><Text style={st.numText}>{o}</Text></Pressable>)}
      </View>
      <View style={[st.row, {marginTop: 18}]}><View style={{flex: 1}} /><Pressable onPress={onClose} style={st.pill}><Text style={st.pillText}>Cancel</Text></Pressable></View>
    </View>
  );
}

export default function Grown({onClose}: {onClose: () => void}) {
  const {height} = useWindowDimensions();
  const [ok, setOk] = useState(false), [, force] = useState(0), [sure, setSure] = useState(0);
  const [voices, setVoices] = useState(englishVoices());
  const [ko, setKo] = useState(koreanVoice());
  useEffect(() => {loadVoices().then(() => {setVoices(englishVoices()); setKo(koreanVoice());});}, []);
  const set = (k: 'voice' | 'style', v: string) => {(store as any)[k] = v; save(); force(x => x + 1); if (k === 'voice') speak(['try']); else restyle();};
  return (
    <View style={st.modal}>
      <View style={[st.panel, {maxHeight: height * .9}]}>
        {!ok ? <Gate onPass={() => setOk(true)} onClose={onClose} /> : (
          <ScrollView>
            <Text style={st.h2}>Grown-ups</Text>
            <Text style={st.label}>Voice</Text>
            {[{identifier: 'heart', name: 'Heart (recorded voice)'}, ...voices.map(v => ({identifier: v.identifier, name: v.name + ' – device voice'}))].map(v => (
              <Pressable key={v.identifier} onPress={() => set('voice', v.identifier)} style={[st.opt, store.voice === v.identifier && st.optOn]}>
                <Text style={st.optText}>{v.name}</Text>
              </Pressable>
            ))}
            <View style={[st.row, {gap: 10}]}><Pressable style={st.pill} onPress={() => speak(['try'])}><Text style={st.pillText}>▶ Listen</Text></Pressable><Pressable style={st.pill} onPress={() => deviceSay('기역. 공!', 'ko')}><Text style={st.pillText}>▶ 한국어</Text></Pressable></View>
            <Text style={st.small}>{ko
              ? `Heart is a recorded voice that comes with the app. Korean letters use this iPad's Korean voice (${ko.name}).`
              : "Heart is a recorded voice that comes with the app. No Korean voice is installed on this iPad, so Korean letters will be silent rather than spoken wrongly. To add one: Settings › Accessibility › Spoken Content › Voices › Korean, then reopen Little Scribe."}</Text>
            <Text style={st.label}>Trace style</Text>
            <View style={[st.row, {flexWrap: 'wrap', gap: 8}]}>
              {STYLES.map(([k, name]) => (
                <Pressable key={k} onPress={() => set('style', k)} style={[st.chip, (store.style || 'mix') === k && st.optOn]}><Text style={st.optText}>{name}</Text></Pressable>
              ))}
            </View>
            <View style={[st.row, {marginTop: 20}]}>
              <Pressable style={[st.pill, st.warn]} onPress={() => {if (sure === 1) {store.stars = {}; save(); refresh(); setSure(2);} else setSure(1);}}>
                <Text style={[st.pillText, {color: '#b3261e'}]}>{sure === 1 ? 'Tap again to clear' : sure === 2 ? 'Cleared' : 'Clear all stars'}</Text>
              </Pressable>
              <View style={{flex: 1}} />
              <Pressable style={[st.pill, st.ok]} onPress={onClose}><Text style={[st.pillText, {color: '#fff'}]}>Done</Text></Pressable>
            </View>
            <Text style={st.small}>Stars are saved only on this iPad. Nothing is collected or sent anywhere.</Text>
            <View style={[st.row, {gap: 18}]}>
              <Text style={st.link} onPress={() => Linking.openURL('https://littlescribe.github.io/privacy/')}>Privacy policy</Text>
              <Text style={st.link} onPress={() => Linking.openURL('https://littlescribe.github.io/support/')}>Support</Text>
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  modal: {position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(46,42,69,.4)', alignItems: 'center', justifyContent: 'center', zIndex: 60},
  panel: {backgroundColor: '#fff', borderRadius: 28, paddingVertical: 24, paddingHorizontal: 28, width: 460, maxWidth: '92%'},
  h2: {fontSize: 22, fontWeight: '800', color: '#2e2a45', marginBottom: 12},
  p: {fontSize: 18, color: '#2e2a45', lineHeight: 25, marginBottom: 14},
  label: {fontSize: 15, fontWeight: '700', color: '#6b6585', marginTop: 14, marginBottom: 6},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8},
  num: {width: 84, height: 64, borderRadius: 16, backgroundColor: '#eef1f8', alignItems: 'center', justifyContent: 'center'},
  numText: {fontSize: 26, fontWeight: '800', color: '#2e2a45'},
  opt: {paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: '#e6e2f0', marginBottom: 6},
  chip: {paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 2, borderColor: '#e6e2f0'},
  optOn: {borderColor: '#2fbf71', backgroundColor: '#e8f8ef'},
  optText: {fontSize: 16, color: '#2e2a45'},
  pill: {paddingVertical: 12, paddingHorizontal: 18, borderRadius: 999, backgroundColor: '#eef1f8'},
  pillText: {fontSize: 17, fontWeight: '800', color: '#2e2a45'},
  warn: {backgroundColor: '#ffe3df'}, ok: {backgroundColor: '#2fbf71'},
  small: {fontSize: 14, color: '#6b6585', marginTop: 4, lineHeight: 19},
  link: {fontSize: 15, color: '#1f6f71', textDecorationLine: 'underline', marginTop: 8},
});
