import React from 'react';
import {Pressable, StyleSheet, ViewStyle, StyleProp} from 'react-native';

export const F = {fontFamily: 'ui-rounded', fontWeight: '900' as const};

/* glossy round button */
export function Btn({size, w, h, label, onPress, style, children}: {size?: number; w?: number; h?: number; label: string; onPress: () => void;
  style?: StyleProp<ViewStyle>; children?: React.ReactNode}) {
  const W = w || size || 76, H = h || size || 76;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({pressed}) => [st.btn, {width: W, height: H, borderRadius: Math.min(W, H) / 2}, style, pressed && st.pressed]}>
      {children}
    </Pressable>
  );
}
const st = StyleSheet.create({
  btn: {alignItems: 'center', justifyContent: 'center', backgroundColor: '#f7f9fd',
    shadowColor: '#2e2a45', shadowOpacity: .16, shadowOffset: {width: 0, height: 7}, shadowRadius: 0},
  pressed: {transform: [{translateY: 5}, {scale: .97}], shadowOffset: {width: 0, height: 2}},
});
