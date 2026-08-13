import React, { useCallback, useEffect } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { SoundManager } from '../audio/SoundManager';
import {
  colors,
  displayFontFamily,
  fontFamily,
  fs,
  radii,
  s,
  shadow,
  spacing,
} from '../theme/theme';

/* ------------------------------------------------------------------ pill */

export const StarPill = React.memo(function StarPillBase({
  value,
  style,
  tone = 'dark',
}: {
  value: number;
  style?: StyleProp<ViewStyle>;
  tone?: 'dark' | 'light';
}) {
  const light = tone === 'light';
  return (
    <View
      style={[
        styles.pill,
        light ? styles.pillLight : styles.pillDark,
        style,
      ]}
    >
      <Text style={styles.pillStar}>★</Text>
      <Text
        allowFontScaling={false}
        style={[styles.pillValue, light && { color: colors.ink }]}
      >
        {value.toLocaleString()}
      </Text>
    </View>
  );
});

/* ------------------------------------------------------------------ panel */

export const Panel = React.memo(function PanelBase({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.panel, style]}>{children}</View>;
});

export const SectionTitle = React.memo(function SectionTitleBase({
  children,
}: {
  children: string;
}) {
  return (
    <Text allowFontScaling={false} style={styles.sectionTitle}>
      {children}
    </Text>
  );
});

/* ------------------------------------------------------------ icon button */

export const IconButton = React.memo(function IconButtonBase({
  glyph,
  onPress,
  label,
  style,
}: {
  glyph: string;
  onPress: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const pressed = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.08 }],
    opacity: 1 - pressed.value * 0.15,
  }));

  const handlePress = useCallback(() => {
    SoundManager.play('click');
    onPress();
  }, [onPress]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={s(10)}
      onPressIn={() => (pressed.value = withTiming(1, { duration: 60 }))}
      onPressOut={() =>
        (pressed.value = withSpring(0, { damping: 15, stiffness: 300 }))
      }
      onPress={handlePress}
      style={style}
    >
      <Animated.View style={[styles.iconButton, anim]}>
        <Text allowFontScaling={false} style={styles.iconGlyph}>
          {glyph}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

/* ---------------------------------------------------------------- toggle */

const TRACK_W = s(56);
const TRACK_PAD = s(4);
const KNOB = s(24);
const KNOB_TRAVEL = TRACK_W - KNOB - TRACK_PAD * 2;

export const Toggle = React.memo(function ToggleBase({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  const t = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    t.value = withSpring(value ? 1 : 0, { damping: 18, stiffness: 260 });
  }, [value, t]);

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value * KNOB_TRAVEL }],
  }));
  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      t.value,
      [0, 1],
      [colors.locked, colors.accent],
    ),
  }));

  const handlePress = useCallback(() => {
    SoundManager.play('click');
    onChange(!value);
  }, [onChange, value]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={handlePress}
      style={styles.toggleRow}
    >
      <Text allowFontScaling={false} style={styles.toggleLabel}>
        {label}
      </Text>
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.knob, knobStyle]} />
      </Animated.View>
    </Pressable>
  );
});

/* --------------------------------------------------------------- progress */

export const ProgressBar = React.memo(function ProgressBarBase({
  value,
  goal,
  tint,
}: {
  value: number;
  goal: number;
  tint: string;
}) {
  const pct = Math.max(0, Math.min(1, goal > 0 ? value / goal : 0));
  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          { width: `${pct * 100}%`, backgroundColor: tint },
        ]}
      />
    </View>
  );
});

/* ------------------------------------------------------------------ style */

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(6),
    paddingHorizontal: s(14),
    height: s(38),
    borderRadius: radii.pill,
  },
  pillDark: {
    backgroundColor: 'rgba(12, 30, 22, 0.5)',
  },
  pillLight: {
    backgroundColor: colors.panel,
    borderWidth: s(2),
    borderColor: colors.panelEdge,
  },
  pillStar: {
    fontSize: fs(17),
    color: colors.star,
  },
  pillValue: {
    fontFamily: displayFontFamily,
    fontSize: fs(16),
    color: colors.white,
    includeFontPadding: false,
  },
  panel: {
    backgroundColor: colors.panel,
    borderRadius: radii.lg,
    borderWidth: s(2),
    borderColor: colors.panelEdge,
    padding: spacing.lg,
    ...shadow.card,
  },
  sectionTitle: {
    fontFamily: displayFontFamily,
    fontSize: fs(13),
    letterSpacing: 1.6,
    color: colors.inkFaint,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  iconButton: {
    width: s(44),
    height: s(44),
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(12, 30, 22, 0.45)',
  },
  iconGlyph: {
    fontSize: fs(20),
    color: colors.white,
    includeFontPadding: false,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: s(12),
  },
  toggleLabel: {
    fontFamily,
    fontWeight: '600',
    fontSize: fs(16),
    color: colors.ink,
  },
  track: {
    width: TRACK_W,
    height: s(32),
    borderRadius: radii.pill,
    padding: TRACK_PAD,
    justifyContent: 'center',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  progressTrack: {
    height: s(8),
    borderRadius: radii.pill,
    backgroundColor: 'rgba(30, 58, 44, 0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
  },
});
