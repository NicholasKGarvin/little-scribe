// The web app's button icons (40x40 SVG symbols), drawn with Skia.
import React, {useMemo} from 'react';
import {View} from 'react-native';
import {Canvas, Path, Group, Skia, DashPathEffect} from '@shopify/react-native-skia';

type P = {d: string; stroke?: string; w?: number; fill?: string; dash?: number[]; join?: 'round'};
const T = '#1f6f71';
const ICONS: Record<string, P[]> = {
  home: [{d: 'M6 19 20 7l14 12M10 16v16h20V16', stroke: T, w: 4, join: 'round'}, {d: 'M17 32v-8h6v8', stroke: T, w: 4, join: 'round'}],
  speak: [{d: 'M7 16h6l8-7v22l-8-7H7z', fill: '#ffc22e', stroke: T, w: 3.5, join: 'round'}, {d: 'M26 14c3 3 3 9 0 12M30 10c5.5 5 5.5 15 0 20', stroke: T, w: 3.5}],
  mute: [{d: 'M7 16h6l8-7v22l-8-7H7z', fill: '#ddd', stroke: T, w: 3.5, join: 'round'}, {d: 'M26 15l9 10M35 15l-9 10', stroke: T, w: 3.5}],
  left: [{d: 'M25 8 13 20l12 12', stroke: T, w: 5, join: 'round'}],
  right: [{d: 'M15 8l12 12-12 12', stroke: T, w: 5, join: 'round'}],
  again: [{d: 'M31 20a11 11 0 1 1-4-8.5', stroke: T, w: 4.5}, {d: 'M28 5v8h-8', stroke: T, w: 4.5, join: 'round'}],
  eye: [{d: 'M3 20s6-10 17-10 17 10 17 10-6 10-17 10S3 20 3 20z', stroke: T, w: 3.5, join: 'round'}, {d: 'M25 20a5 5 0 1 1-10 0a5 5 0 1 1 10 0', stroke: T, w: 3.5}],
  trace: [{d: 'M6 32C10 14 26 30 32 8', stroke: T, w: 3.5, dash: [1, 6]}, {d: 'M10 32a4 4 0 1 1-8 0a4 4 0 1 1 8 0', stroke: T, w: 3.5}],
  solo: [{d: 'M27 6l7 7-17 17-9 2 2-9z', stroke: T, w: 3.5, join: 'round'}, {d: 'M23 10l7 7', stroke: T, w: 3.5}],
  lock: [{d: 'M12 18h16a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4z', stroke: '#2e2a45', w: 3.5}, {d: 'M13 18v-5a7 7 0 0 1 14 0v5', stroke: '#2e2a45', w: 3.5}],
};

export default function Icon({name, size, color}: {name: string; size: number; color?: string}) {
  const parts = useMemo(() => (ICONS[name] || []).map(p => ({...p, path: Skia.Path.MakeFromSVGString(p.d)!})), [name]);
  const k = size / 40;
  return (
    <View pointerEvents="none"><Canvas style={{width: size, height: size}}>
      <Group transform={[{scale: k}]}>
        {parts.map((p, i) => (
          <Group key={i}>
            {p.fill ? <Path path={p.path} color={p.fill} /> : null}
            {p.stroke ? (
              <Path path={p.path} style="stroke" strokeWidth={p.w} color={color || p.stroke} strokeCap="round" strokeJoin={p.join || 'round'}>
                {p.dash ? <DashPathEffect intervals={p.dash} /> : null}
              </Path>
            ) : null}
          </Group>
        ))}
      </Group>
    </Canvas></View>
  );
}
