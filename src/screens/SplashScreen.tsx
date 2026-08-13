import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useRef } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { birdById } from '../data/birds';
import { useStore } from '../state/GameStore';
import { colors, fontFamily, fs, radii, s, spacing } from '../theme/theme';
import { BirdPreview } from '../ui/BirdPreview';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { OutlinedText } from '../ui/OutlinedText';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

/** Minimum time on screen, so the splash never flickers past on a fast device. */
const MIN_MS = 1500;

export function SplashScreen({ navigation }: Props) {
  const { ready, data } = useStore();
  const progress = useSharedValue(0);
  const enter = useSharedValue(0);
  const glide = useSharedValue(0);

  useEffect(() => {
    enter.value = withTiming(1, {
      duration: 520,
      easing: Easing.out(Easing.cubic),
    });
    progress.value = withTiming(1, {
      duration: MIN_MS,
      easing: Easing.inOut(Easing.quad),
    });
    glide.value = withDelay(
      200,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      ),
    );
  }, [enter, progress, glide]);

  // Measured from mount, not from when the save finished loading, so a slow
  // disk read eats into the minimum rather than adding to it.
  const mountedAt = useRef(Date.now());

  useEffect(() => {
    if (!ready) return;
    const wait = Math.max(0, MIN_MS - (Date.now() - mountedAt.current));
    const timer = setTimeout(() => navigation.replace('Home'), wait);
    return () => clearTimeout(timer);
  }, [ready, navigation]);

  const titleStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * s(18) }],
  }));

  const birdStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: -glide.value * s(16) },
      { rotate: `${(glide.value - 0.5) * -10}deg` },
    ],
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const skin = birdById(data.selected);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <MenuBackdrop dim={0.06} />

      <View style={styles.content}>
        <Animated.View style={birdStyle}>
          <BirdPreview skin={skin} size={s(90)} box={s(150)} amplitude={0.7} periodMs={500} />
        </Animated.View>

        <Animated.View style={[styles.titleBlock, titleStyle]}>
          <OutlinedText size={fs(40)} letterSpacing={1.5}>
            FLAPPY WINGS
          </OutlinedText>
          <OutlinedText size={fs(26)} color={colors.star} letterSpacing={4}>
            ADVENTURE
          </OutlinedText>
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
        <Text allowFontScaling={false} style={styles.loading}>
          Loading…
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.skyTop,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  titleBlock: {
    alignItems: 'center',
    gap: s(2),
  },
  footer: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: s(64),
    gap: s(10),
    alignItems: 'center',
  },
  track: {
    width: '70%',
    height: s(8),
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.star,
  },
  loading: {
    fontFamily,
    fontSize: fs(13),
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 1,
  },
});
