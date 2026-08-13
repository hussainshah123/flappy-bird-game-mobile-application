import React, { useMemo } from 'react';
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { colors, displayFontFamily } from '../theme/theme';

/**
 * Arcade-style text with a hard outline.
 *
 * React Native exposes a single text shadow and no stroke, so the outline is
 * eight offset copies underneath the fill. All of them are static, so this
 * costs layout once and nothing per frame.
 */

const RING: [number, number][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

interface Props {
  children: string;
  size: number;
  color?: string;
  outline?: string;
  /** Outline thickness in points. */
  weight?: number;
  letterSpacing?: number;
  style?: ViewStyle;
  align?: TextStyle['textAlign'];
}

export const OutlinedText = React.memo(function OutlinedTextBase({
  children,
  size,
  color = colors.white,
  outline = colors.outline,
  weight,
  letterSpacing = 0,
  style,
  align = 'center',
}: Props) {
  const w = weight ?? Math.max(1.5, size * 0.075);

  const base = useMemo<TextStyle>(
    () => ({
      fontFamily: displayFontFamily,
      fontSize: size,
      lineHeight: size * 1.16,
      letterSpacing,
      textAlign: align,
      includeFontPadding: false,
    }),
    [size, letterSpacing, align],
  );

  return (
    <View style={[styles.wrap, style]}>
      {RING.map(([dx, dy], i) => (
        <Text
          key={i}
          allowFontScaling={false}
          style={[
            base,
            styles.shadow,
            {
              color: outline,
              // Translate rather than offsetting left/top: the copy keeps the
              // in-flow box exactly, so centred text stays centred.
              transform: [{ translateX: dx * w }, { translateY: dy * w }],
            },
          ]}
        >
          {children}
        </Text>
      ))}
      <Text allowFontScaling={false} style={[base, { color }]}>
        {children}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignSelf: 'center',
  },
  shadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
