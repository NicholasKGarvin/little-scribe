/* Saved progress: stars and settings, kept on this iPad only. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'littleScribe.v1';
export const store = {stars: {}, sound: true, set: 'upper', voice: 'heart', style: 'mix'};
export async function loadStore() {
  try {Object.assign(store, JSON.parse((await AsyncStorage.getItem(KEY)) || '{}'));} catch (e) {}
}
export const save = () => {AsyncStorage.setItem(KEY, JSON.stringify(store)).catch(() => {});};
export const starsOf = ch => store.stars[ch] || 0;
export function award(ch, n) {if (n > starsOf(ch)) {store.stars[ch] = n; save();}}
