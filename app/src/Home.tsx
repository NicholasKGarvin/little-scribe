import React, {useMemo, useRef, useState, useEffect} from 'react';
import {View, Text, Pressable, ScrollView, Image, StyleSheet, Animated, Easing, useWindowDimensions} from 'react-native';
import {Canvas, Path, Group, Skia, DashPathEffect, Line, vec} from '@shopify/react-native-skia';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {SETS, getGlyph, setOf, INK} from './glyphs';
import {store, save, starsOf} from './store';
import {sfx, stopVoice} from './sound';
import {openChar, refresh} from './engine';
import {IMAGES} from './media';
import Icon from './Icon';
import {Btn, F} from './ui';

/* the little letter on each tile (same as glyphSVG in the web app) */
function Glyph({ch, color, w, h}: {ch: string; color: string; w: number; h: number}) {
  const g = useMemo(() => {
    const gl = getGlyph(ch), lower = setOf(ch) === 'lower', yTop = -14, yBot = lower ? 152 : 114, b = gl.bbox;
    const vw = Math.max(b.x1 - b.x0 + 32, (yBot - yTop) * .72), cx = (b.x0 + b.x1) / 2, vx = cx - vw / 2;
    let d = '';
    for (const s of gl.strokes) {
      if (s.dot) {d += `M${s.pts[0][0]} ${s.pts[0][1]}h0.01`; continue;}
      d += s.pts.filter((p: number[], i: number) => i % 2 === 0 || i === s.pts.length - 1).map((p: number[], i: number) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    }
    return {path: Skia.Path.MakeFromSVGString(d)!, vx, vw, yTop, vh: yBot - yTop};
  }, [ch]);
  const k = Math.min(w / g.vw, h / g.vh), ox = (w - g.vw * k) / 2 - g.vx * k, oy = (h - g.vh * k) / 2 - g.yTop * k;
  return (
    <View pointerEvents="none"><Canvas style={{width: w, height: h}}>
      <Group transform={[{translateX: ox}, {translateY: oy}, {scale: k}]}>
        <Line p1={vec(g.vx, 0)} p2={vec(g.vx + g.vw, 0)} color="#cfe3ee" strokeWidth={2.5} />
        <Line p1={vec(g.vx, 100)} p2={vec(g.vx + g.vw, 100)} color="#cfe3ee" strokeWidth={2.5} />
        <Line p1={vec(g.vx, 50)} p2={vec(g.vx + g.vw, 50)} color="#cfe3ee" strokeWidth={2.5}><DashPathEffect intervals={[6, 6]} /></Line>
        <Group transform={[{translateY: 3}]}><Path path={g.path} style="stroke" strokeWidth={14} strokeCap="round" strokeJoin="round" color="rgba(46,42,69,.12)" /></Group>
        <Path path={g.path} style="stroke" strokeWidth={14} strokeCap="round" strokeJoin="round" color={color} />
        <Group transform={[{translateX: -1.5}, {translateY: -2.5}]}><Path path={g.path} style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" color="rgba(255,255,255,.35)" /></Group>
      </Group>
    </Canvas></View>
  );
}

function Tile({ch, i, size, onPress}: {ch: string; i: number; size: number; onPress: () => void}) {
  const n = starsOf(ch), full = n >= 3;
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {Animated.spring(a, {toValue: 1, delay: i * 25, friction: 6, tension: 80, useNativeDriver: true}).start();}, []);
  return (
    <Animated.View style={{opacity: a, transform: [{translateY: a.interpolate({inputRange: [0, 1], outputRange: [24, 0]})}, {scale: a.interpolate({inputRange: [0, 1], outputRange: [.9, 1]})}]}}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={ch}
        style={({pressed}) => [st.tile, {width: size, height: size * 1.1}, full && st.tileFull, pressed && {transform: [{translateY: 6}, {scale: .96}]}]}>
        <Glyph ch={ch} color={full ? INK[i % INK.length] : '#3d6f8a'} w={size * .82} h={size * 1.1 - 56} />
        <View style={st.stars}>{[1, 2, 3].map(k => <Image key={k} source={IMAGES.star} style={[st.star, k > n && st.starOff]} />)}</View>
      </Pressable>
    </Animated.View>
  );
}

/* grown-ups: press and hold the lock for 2 seconds */
function Lock({onOpen}: {onOpen: () => void}) {
  const p = useRef(new Animated.Value(0)).current, anim = useRef<Animated.CompositeAnimation | null>(null);
  const start = () => {anim.current = Animated.timing(p, {toValue: 1, duration: 2000, easing: Easing.linear, useNativeDriver: false});
    anim.current.start(({finished}) => {p.setValue(0); if (finished) onOpen();});};
  const stop = () => {anim.current && anim.current.stop(); p.setValue(0);};
  return (
    <Pressable onPressIn={start} onPressOut={stop} accessibilityLabel="Grown-ups: press and hold" style={st.lock}>
      <Animated.View style={[st.lockRing, {opacity: p.interpolate({inputRange: [0, .02, 1], outputRange: [0, 1, 1]}), transform: [{scale: p.interpolate({inputRange: [0, 1], outputRange: [.6, 1]})}]}]} />
      <View style={{opacity: .6}}><Icon name="lock" size={28} /></View>
    </Pressable>
  );
}

export default function Home({onGrown}: {onGrown: () => void}) {
  const {width, height} = useWindowDimensions(), ins = useSafeAreaInsets();
  const [, force] = useState(0);
  const small = width <= 900;
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {Animated.loop(Animated.sequence([
    Animated.timing(sway, {toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true}),
    Animated.timing(sway, {toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true})])).start();}, []);
  const pad = Math.max(22, ins.left), gap = small ? 14 : 20, min = small ? 100 : 132;
  const inner = width - pad * 2 - 12, cols = Math.max(2, Math.floor((inner + gap) / (min + gap))), size = (inner - gap * (cols - 1)) / cols;
  const setTab = (s: string) => {store.set = s; save(); sfx.pop(1); force(x => x + 1);};
  const list = SETS[store.set as keyof typeof SETS];
  return (
    <View style={{flex: 1, paddingTop: Math.max(18, ins.top), paddingLeft: pad, paddingRight: Math.max(22, ins.right)}}>
      <View style={st.top}>
        <View style={st.logo}>
          <Image source={IMAGES.icon} style={[st.logoImg, small && {width: 52, height: 52}]} />
          {width > 700 ? <Text style={[st.logoText, small && {fontSize: 28}]} numberOfLines={1}>Little Scribe</Text> : null}
        </View>
        <View style={st.tabs}>
          {([['upper', 'ABC', 'Capital letters'], ['lower', 'abc', 'Small letters'], ['num', '123', 'Numbers'], ['hangul', '가나', 'Korean letters']] as const).map(([k, label, a]) => (
            <Pressable key={k} onPress={() => setTab(k)} accessibilityLabel={a} style={[st.tab, small && st.tabSmall, store.set === k && st.tabOn]}>
              <Text style={[st.tabText, small && {fontSize: 28}, store.set === k && {color: '#fff'}]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Btn size={small ? 62 : 76} label="Sound on or off" onPress={() => {store.sound = !store.sound; save(); if (!store.sound) stopVoice(); sfx.pop(2); force(x => x + 1);}}>
          <Icon name={store.sound ? 'speak' : 'mute'} size={(small ? 62 : 76) * .56} />
        </Btn>
      </View>
      <ScrollView key={store.set} style={{flex: 1}} contentContainerStyle={{flexDirection: 'row', flexWrap: 'wrap', gap, paddingTop: 24, paddingHorizontal: 6, paddingBottom: height * .3}}>
        {list.map((ch: string, i: number) => <Tile key={ch} ch={ch} i={i} size={size} onPress={() => openChar(ch)} />)}
      </ScrollView>
      {width > 1000 && height > 700 ? (
        <Animated.Image source={IMAGES.owl_b} pointerEvents="none" style={[st.owl, {right: Math.max(18, ins.right), height: Math.min(230, height * .26), width: Math.min(230, height * .26),
          transform: [{translateY: sway.interpolate({inputRange: [0, 1], outputRange: [0, -6]})}, {rotate: sway.interpolate({inputRange: [0, 1], outputRange: ['-3deg', '3deg']})}]}]} />
      ) : null}
      <View style={{position: 'absolute', left: Math.max(14, ins.left), bottom: Math.max(14, ins.bottom)}}><Lock onOpen={onGrown} /></View>
    </View>
  );
}
export const refreshHome = refresh;

const st = StyleSheet.create({
  top: {flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap'},
  logo: {flexDirection: 'row', alignItems: 'center', gap: 14, marginRight: 'auto', flexShrink: 1},
  logoImg: {width: 72, height: 72, borderRadius: 20, borderWidth: 4, borderColor: '#fff'},
  logoText: {...F, fontSize: 40, color: '#fff', letterSpacing: .5, textShadowColor: '#1f6f71', textShadowOffset: {width: 0, height: 3}, textShadowRadius: 2},
  tabs: {flexDirection: 'row', gap: 12, flexGrow: 1, flexShrink: 1, flexBasis: 420, maxWidth: 640, backgroundColor: 'rgba(255,255,255,.55)', padding: 8, borderRadius: 48},
  tab: {flex: 1, height: 72, paddingHorizontal: 10, borderRadius: 36, backgroundColor: '#fbfcfe', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#2e2a45', shadowOpacity: .14, shadowOffset: {width: 0, height: 5}, shadowRadius: 0},
  tabSmall: {height: 60},
  tabOn: {backgroundColor: '#ff9a48', shadowColor: '#d4621c', shadowOpacity: 1, transform: [{scale: 1.06}]},
  tabText: {...F, fontSize: 36, color: '#1f6f71'},
  tile: {borderRadius: 30, backgroundColor: '#fffaf0', borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingTop: 8, paddingBottom: 10,
    shadowColor: '#e8d8bd', shadowOpacity: 1, shadowOffset: {width: 0, height: 8}, shadowRadius: 0},
  tileFull: {backgroundColor: '#fff3cc', shadowColor: '#f0cf6e'},
  stars: {flexDirection: 'row', gap: 2, height: 30},
  star: {width: 30, height: 30},
  starOff: {opacity: .3},
  owl: {position: 'absolute', bottom: -6},
  lock: {width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,.75)', alignItems: 'center', justifyContent: 'center'},
  lockRing: {position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 29, borderWidth: 5, borderColor: '#ff8a3d'},
});
