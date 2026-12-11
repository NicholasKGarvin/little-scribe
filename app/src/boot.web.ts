// Web is only used to test the app in a desktop browser; Skia needs its WebAssembly build loaded first.
import {registerRootComponent} from 'expo';
import {LoadSkiaWeb} from '@shopify/react-native-skia/lib/module/web';

LoadSkiaWeb({locateFile: () => '/canvaskit.wasm'}).then(() => {
  registerRootComponent(require('../App').default);
  (globalThis as any).__scribe = {engine: require('./engine'), glyphs: require('./glyphs'), store: require('./store'), ctx: require('./ctx2d'), skia: require('@shopify/react-native-skia')};
});
