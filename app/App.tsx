import React, {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {View, ImageBackground, StyleSheet, AppState, Platform, useWindowDimensions} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Canvas, Picture, createPicture} from '@shopify/react-native-skia';
import {useSharedValue} from 'react-native-reanimated';
import {IMAGES} from './src/media';
import {loadStore} from './src/store';
import {loadVoices, stopVoice} from './src/sound';
import {Ctx2D} from './src/ctx2d';
import {subscribe, getUI, loadImages, tick, drawCard, drawFx, busyFx, S} from './src/engine';
import Home from './src/Home';
import Play from './src/Play';
import Grown from './src/Grown';

export default function App() {
  const s = useSyncExternalStore(subscribe, getUI);
  const [ready, setReady] = useState(false), [grown, setGrown] = useState(false);
  const {width, height} = useWindowDimensions();
  const fx = useSharedValue(createPicture(() => {}));
  const cardCb = useRef<null | ((p: any) => void)>(null);

  if (Platform.OS === 'web') (globalThis as any).__openGrown = () => setGrown(true); // test hook for the web test build only
  useEffect(() => {Promise.all([loadStore(), loadImages(), loadVoices()]).finally(() => setReady(true));}, []);
  useEffect(() => {const sub = AppState.addEventListener('change', st => {if (st !== 'active') stopVoice();}); return () => sub.remove();}, []);

  // one loop draws the letter card and the full-screen layer (sparkles, flying stars, the writing owl)
  useEffect(() => {
    let raf = 0, fxIdle = false;
    const loop = () => {
      const dt = tick();
      if (cardCb.current && S.g && S.w) cardCb.current(createPicture(c => drawCard(new Ctx2D(c)), {width: S.w, height: S.h}));
      if (busyFx()) {fx.value = createPicture(c => drawFx(new Ctx2D(c), dt), {width, height}); fxIdle = false;}
      else if (!fxIdle) {fx.value = createPicture(() => {}); fxIdle = true;}
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [width, height]);

  return (
    <SafeAreaProvider>
      <ImageBackground source={IMAGES.garden} style={st.bg} imageStyle={st.bgImg} resizeMode="cover">
        <StatusBar style="dark" hidden={s.screen === 'play'} />
        {ready ? (s.screen === 'home' ? <Home onGrown={() => setGrown(true)} key={'h' + s.starsV} /> : <Play s={s} onFrame={cb => {cardCb.current = cb;}} />) : null}
        <View style={StyleSheet.absoluteFill} pointerEvents="none"><Canvas style={StyleSheet.absoluteFill}><Picture picture={fx} /></Canvas></View>
        {grown ? <Grown onClose={() => setGrown(false)} /> : null}
      </ImageBackground>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  bg: {flex: 1, backgroundColor: '#a8daff'},
  bgImg: {resizeMode: 'cover'},
});
