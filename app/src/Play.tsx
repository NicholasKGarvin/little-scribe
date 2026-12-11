import React, {useEffect, useRef, useState} from 'react';
import {View, Image, StyleSheet, Animated, Easing, useWindowDimensions, GestureResponderEvent} from 'react-native';
import {Canvas, Picture, Skia, createPicture} from '@shopify/react-native-skia';
import {useSharedValue} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {starsOf} from './store';
import {IMAGES} from './media';
import {S, ui, layout, setStage, goHome, step, sayAgain, touchDown, touchMove, touchUp, BORDER, wordImage} from './engine';
import Icon from './Icon';
import {Btn} from './ui';

type UI = typeof ui;

function Owl({state, portrait}: {state: string; portrait: boolean}) {
  const bob = useRef(new Animated.Value(0)).current, hop = useRef(new Animated.Value(0)).current, vis = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    bob.stopAnimation(); hop.setValue(0);
    Animated.timing(vis, {toValue: state === 'away' ? 0 : 1, duration: 300, useNativeDriver: true}).start();
    if (state === 'hop') Animated.timing(hop, {toValue: 1, duration: 550, easing: Easing.bezier(.3, 1.6, .5, 1), useNativeDriver: true}).start();
    const d = state === 'happy' ? 350 : 1300;
    Animated.loop(Animated.sequence([Animated.timing(bob, {toValue: 1, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
      Animated.timing(bob, {toValue: 0, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true})])).start();
  }, [state]);
  const happy = state === 'happy';
  const h = happy ? (portrait ? '24%' : '44%') : '27%';
  const src = happy ? IMAGES.owl_happy : state === 'hop' ? IMAGES.owl_b : IMAGES.owl_a;
  return (
    <Animated.Image source={src} pointerEvents="none" resizeMode="contain"
      style={[st.owl, {height: h, bottom: happy && portrait ? '21%' : '1%', opacity: vis, transform: [
        {translateY: Animated.add(bob.interpolate({inputRange: [0, 1], outputRange: [0, happy ? -24 : -6]}), hop.interpolate({inputRange: [0, .3, .6, 1], outputRange: [0, -40, 0, 0]}))},
        {rotate: bob.interpolate({inputRange: [0, 1], outputRange: happy ? ['-4deg', '4deg'] : ['0deg', '-2deg']})}]}]} />
  );
}

function WordPic({ch, mode, portrait, cardH}: {ch: string | null; mode: string; portrait: boolean; cardH: number}) {
  const a = useRef(new Animated.Value(0)).current, wig = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    a.setValue(0); wig.stopAnimation(); wig.setValue(.5);
    if (mode) Animated.spring(a, {toValue: 1, friction: 5, tension: 70, useNativeDriver: true}).start();
    if (mode === 'big') Animated.loop(Animated.sequence([Animated.timing(wig, {toValue: 1, duration: 700, useNativeDriver: true}),
      Animated.timing(wig, {toValue: 0, duration: 700, useNativeDriver: true})])).start();
  }, [mode, ch]);
  if (!ch || !mode) return null;
  const src = wordImage(ch); if (!src) return null;
  const big = mode === 'big', hh = cardH * (big ? (portrait ? .26 : .42) : .3);
  const pos = big && portrait ? {alignSelf: 'center' as const, top: '2%' as const} : {right: '3%' as const, top: big ? '4%' as const : '5%' as const};
  return (
    <Animated.Image source={src} pointerEvents="none" resizeMode="contain"
      style={[st.word, pos, {height: hh, width: hh, opacity: a, transform: [{scale: a.interpolate({inputRange: [0, 1], outputRange: [.3, 1]})},
        {rotate: Animated.add(a.interpolate({inputRange: [0, 1], outputRange: [-20, 0]}), wig.interpolate({inputRange: [0, 1], outputRange: big ? [-5, 5] : [0, 0]})).interpolate({inputRange: [-30, 30], outputRange: ['-30deg', '30deg']})}]}]} />
  );
}

function StageBtn({n, s, has, bump, size}: {n: number; s: UI; has: boolean; bump: number; size: number}) {
  const ref = useRef<any>(null), b = useRef(new Animated.Value(0)).current, got = useRef(new Animated.Value(has ? 1 : 0)).current;
  const measure = () => ref.current?.measureInWindow((x: number, y: number, w: number) => {S.targets[n] = {x: x + w - 4, y: y + 26};});
  useEffect(() => {Animated.spring(got, {toValue: has ? 1 : 0, friction: 4, useNativeDriver: true}).start();}, [has]);
  useEffect(() => {if (bump) {b.setValue(0); Animated.timing(b, {toValue: 1, duration: 500, useNativeDriver: true}).start();}}, [bump]);
  const on = s.stage === n;
  return (
    <View ref={ref} onLayout={measure}><Animated.View style={{transform: [{scale: b.interpolate({inputRange: [0, .4, 1], outputRange: [1, 1.35, 1]})}]}}>
      <Btn size={size} label={['Watch', 'Trace', 'By yourself'][n - 1]} onPress={() => setStage(n)} style={on && st.stageOn}>
        <Icon name={['eye', 'trace', 'solo'][n - 1]} size={size * .56} color={on ? '#fff' : undefined} />
        <Animated.Image source={IMAGES.star} style={[st.got, {opacity: got, transform: [{scale: got}]}]} />
      </Btn>
    </Animated.View></View>
  );
}

export default function Play({s, onFrame}: {s: UI; onFrame: (cb: null | ((c: any) => void)) => void}) {
  const {width, height} = useWindowDimensions(), ins = useSafeAreaInsets();
  const small = width <= 900;
  const pic = useSharedValue(createPicture(() => {}));
  const card = useRef<any>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  useEffect(() => {onFrame(c => {pic.value = c;}); return () => onFrame(null);}, []);
  const measure = () => card.current?.measureInWindow((x: number, y: number) => {S.cardX = x + 8; S.cardY = y + 8;});
  const loc = (e: GestureResponderEvent) => e.nativeEvent.changedTouches.map(t => ({id: t.identifier, x: t.locationX, y: t.locationY}));
  const portrait = size.h > size.w;
  const icon = small ? 62 : 76, stageSize = small ? 54 : 68;
  const n = s.ch ? starsOf(s.ch) : 0;
  return (
    <View style={{flex: 1, paddingTop: Math.max(12, ins.top), paddingBottom: Math.max(14, ins.bottom), paddingLeft: Math.max(14, ins.left), paddingRight: Math.max(14, ins.right)}}>
      <View style={st.top}>
        <Btn size={icon} label="Home" onPress={goHome}><Icon name="home" size={icon * .56} /></Btn>
        <View style={st.stages}>
          {[1, 2, 3].map(k => <StageBtn key={k} n={k} s={s} has={k <= n} bump={Math.floor(s.bump / 1000) === k ? s.bump : 0} size={stageSize} />)}
        </View>
        <Btn size={icon} label="Hear it again" onPress={sayAgain}><Icon name="speak" size={icon * .56} /></Btn>
      </View>
      <View style={st.row}>
        <Btn w={small ? 56 : 78} h={small ? 100 : 124} label="Previous" onPress={() => step(-1)} style={{alignSelf: 'center'}}><Icon name="left" size={small ? 34 : 44} /></Btn>
        <View ref={card} style={[st.card, BORDER[s.theme as keyof typeof BORDER] ? {borderColor: BORDER[s.theme as keyof typeof BORDER]} : null]}
          onLayout={e => {const {width: w, height: h} = e.nativeEvent.layout; const cw = w - 16, ch = h - 16; setSize({w: cw, h: ch}); layout(cw, ch); measure();}}>
          <View style={st.inner}
            onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
            onResponderGrant={e => {measure(); loc(e).forEach(t => touchDown(t.id, t.x, t.y));}}
            onResponderMove={e => loc(e).forEach(t => touchMove(t.id, t.x, t.y))}
            onResponderRelease={e => loc(e).forEach(t => touchUp(t.id))}
            onResponderTerminate={e => loc(e).forEach(t => touchUp(t.id))}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none"><Canvas style={StyleSheet.absoluteFill}><Picture picture={pic} /></Canvas></View>
            <Owl state={s.owl} portrait={portrait} />
            <WordPic ch={s.ch} mode={s.word} portrait={portrait} cardH={size.h} />
          </View>
          {s.doneBar ? (
            <View style={st.done} pointerEvents="box-none">
              <Btn size={height < 600 ? 78 : 98} label="Again" onPress={() => setStage(1)}><Icon name="again" size={50} /></Btn>
              <Btn size={height < 600 ? 98 : 128} label="Next" onPress={() => step(1)} style={st.go}><Icon name="right" size={64} color="#fff" /></Btn>
              <Btn size={height < 600 ? 78 : 98} label="Home" onPress={goHome}><Icon name="home" size={50} /></Btn>
            </View>
          ) : null}
        </View>
        <Btn w={small ? 56 : 78} h={small ? 100 : 124} label="Next" onPress={() => step(1)} style={{alignSelf: 'center'}}><Icon name="right" size={small ? 34 : 44} /></Btn>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  top: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  stages: {flexDirection: 'row', gap: 16, backgroundColor: 'rgba(255,255,255,.6)', paddingVertical: 9, paddingHorizontal: 16, borderRadius: 50},
  stageOn: {backgroundColor: '#ff9a48', shadowColor: '#d4621c', shadowOpacity: 1, shadowOffset: {width: 0, height: 6}, transform: [{scale: 1.12}]},
  got: {position: 'absolute', right: -10, top: -10, width: 34, height: 34},
  row: {flex: 1, flexDirection: 'row', alignItems: 'stretch', gap: 14, marginTop: 14},
  card: {flex: 1, borderRadius: 40, borderWidth: 8, borderColor: '#fff', backgroundColor: '#fff',
    shadowColor: '#2e2a45', shadowOpacity: .18, shadowOffset: {width: 0, height: 10}, shadowRadius: 10},
  inner: {flex: 1, borderRadius: 32, overflow: 'hidden'},
  owl: {position: 'absolute', left: '1.5%', aspectRatio: 1},
  word: {position: 'absolute'},
  done: {position: 'absolute', left: 0, right: 0, bottom: 22, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 30},
  go: {backgroundColor: '#2fbf71', shadowColor: '#1f8f52', shadowOpacity: 1, shadowOffset: {width: 0, height: 8}},
});
