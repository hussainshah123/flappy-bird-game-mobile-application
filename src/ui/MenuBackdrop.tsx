import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { SPEED_START } from '../game/config';
import { GroundLayer, Scenery } from '../game/render/Scenery';
import { SCREEN_H, SCREEN_W } from '../theme/theme';

/**
 * The live jungle used behind every menu. Same Skia scenery as the game, drawn
 * at a lazy drift speed — it costs one shared value and one frame callback, and
 * keeps the menus visually continuous with play.
 */
export const MenuBackdrop = React.memo(function MenuBackdropBase({
  dim = 0.1,
}: {
  dim?: number;
}) {
  const scroll = useSharedValue(0);

  useFrameCallback(frame => {
    'worklet';
    const dt = Math.min((frame.timeSincePreviousFrame ?? 16.7) / 1000, 0.05);
    scroll.value += SPEED_START * 0.22 * dt;
  }, true);

  const a = (alpha: number) => `rgba(12, 30, 22, ${alpha})`;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Scenery scroll={scroll} />
        <GroundLayer scroll={scroll} />

        {/*
          Legibility scrim. A flat wash over the whole screen turns white
          clouds grey and mutes the sky, so instead it is a vertical gradient
          that only darkens the bands where UI actually sits — the status bar
          and header at the top, the button stack at the bottom — and stays
          near-clear through the middle where the artwork reads. Titles carry
          their own hard outline, so they need no help from it.
        */}
        <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, SCREEN_H)}
            colors={[
              a(0.45 + dim),
              a(0.06 + dim),
              a(0.04 + dim),
              a(0.34 + dim),
              a(0.52 + dim),
            ]}
            positions={[0, 0.16, 0.55, 0.85, 1]}
          />
        </Rect>
      </Canvas>
    </View>
  );
});
