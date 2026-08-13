import React, { useCallback } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { SoundManager } from '../audio/SoundManager';
import { colors, displayFontFamily, fs, radii, s, shadow } from '../theme/theme';

/**
 * Chunky arcade button with a solid bottom lip. Pressing sinks the face into
 * the lip, which reads as a physical key press without a shadow animation.
 */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const FACE: Record<ButtonVariant, { face: string; lip: string; label: string }> = {
  primary: { face: colors.accent, lip: colors.accentDark, label: colors.white },
  secondary: { face: colors.panel, lip: colors.panelEdge, label: colors.ink },
  ghost: { face: 'rgba(255,255,255,0.16)', lip: 'rgba(0,0,0,0.18)', label: colors.white },
  danger: { face: colors.danger, lip: '#B33C27', label: colors.white },
};

const LIP = s(5);

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Optional leading glyph, e.g. an emoji or a single character. */
  icon?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const Button = React.memo(function ButtonBase({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  fullWidth = true,
  compact = false,
  style,
  testID,
}: Props) {
  const pressed = useSharedValue(0);
  const palette = FACE[variant];

  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pressed.value * LIP }],
  }));
  const lipStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.value * 0.4,
  }));

  const onIn = useCallback(() => {
    pressed.value = withTiming(1, { duration: 60 });
  }, [pressed]);

  const onOut = useCallback(() => {
    pressed.value = withSpring(0, { damping: 16, stiffness: 320 });
  }, [pressed]);

  const handlePress = useCallback(() => {
    SoundManager.play('click');
    onPress();
  }, [onPress]);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={onIn}
      onPressOut={onOut}
      onPress={handlePress}
      style={[
        styles.hit,
        fullWidth ? styles.full : styles.auto,
        disabled && styles.disabled,
        style,
      ]}
    >
      <View style={styles.stack}>
        <Animated.View
          style={[
            styles.lip,
            { backgroundColor: palette.lip, borderRadius: radii.md },
            lipStyle,
          ]}
        />
        <Animated.View
          style={[
            styles.face,
            compact ? styles.faceCompact : null,
            { backgroundColor: palette.face },
            variant === 'secondary' && styles.secondaryBorder,
            faceStyle,
          ]}
        >
          {icon ? (
            <Text style={[styles.icon, { color: palette.label }]}>{icon}</Text>
          ) : null}
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              styles.label,
              compact ? styles.labelCompact : null,
              { color: palette.label },
            ]}
          >
            {label}
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  hit: {
    alignSelf: 'center',
  },
  full: {
    width: '100%',
  },
  auto: {
    alignSelf: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  stack: {
    justifyContent: 'flex-end',
  },
  lip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: LIP,
  },
  face: {
    minHeight: s(56),
    borderRadius: radii.md,
    paddingHorizontal: s(22),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(10),
    marginBottom: LIP,
    ...shadow.button,
  },
  faceCompact: {
    minHeight: s(44),
    paddingHorizontal: s(16),
  },
  secondaryBorder: {
    borderWidth: s(2),
    borderColor: colors.panelEdge,
  },
  label: {
    fontFamily: displayFontFamily,
    fontSize: fs(19),
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  labelCompact: {
    fontSize: fs(16),
  },
  icon: {
    fontSize: fs(19),
  },
});
