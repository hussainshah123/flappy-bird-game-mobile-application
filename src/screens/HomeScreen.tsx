import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdBanner } from '../ads/AdBanner';
import { birdById } from '../data/birds';
import { useStore } from '../state/GameStore';
import {
  colors,
  displayFontFamily,
  fs,
  radii,
  s,
  spacing,
} from '../theme/theme';
import { BirdPreview } from '../ui/BirdPreview';
import { Button } from '../ui/Button';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { OutlinedText } from '../ui/OutlinedText';
import { StarPill } from '../ui/kit';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const { data } = useStore();
  const insets = useSafeAreaInsets();
  const skin = useMemo(() => birdById(data.selected), [data.selected]);

  const glide = useSharedValue(0);
  useEffect(() => {
    glide.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [glide]);

  const birdStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -glide.value * s(14) },
      { rotate: `${(glide.value - 0.5) * -8}deg` },
    ],
  }));

  const go = useCallback(
    (route: keyof RootStackParamList) => () =>
      navigation.navigate(route as 'Game'),
    [navigation],
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <MenuBackdrop dim={0.04} />

      <View
        style={[
          styles.content,
          { paddingTop: insets.top + s(12), paddingBottom: s(16) },
        ]}
      >
        <View style={styles.topRow}>
          <StarPill value={data.stars} />
          <View style={styles.bestChip}>
            <Text allowFontScaling={false} style={styles.bestLabel}>
              BEST
            </Text>
            <Text allowFontScaling={false} style={styles.bestValue}>
              {data.bestScore}
            </Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Animated.View style={birdStyle}>
            <BirdPreview
              skin={skin}
              size={s(96)}
              box={s(160)}
              amplitude={0.62}
              periodMs={560}
            />
          </Animated.View>

          <View style={styles.titleBlock}>
            <OutlinedText size={fs(38)} letterSpacing={1.2}>
              FLAPPY WINGS
            </OutlinedText>
            <OutlinedText size={fs(24)} color={colors.star} letterSpacing={4}>
              ADVENTURE
            </OutlinedText>
          </View>
        </View>

        <View style={styles.menu}>
          <Button label="PLAY" icon="▶" onPress={go('Game')} />
          <View style={styles.menuRow}>
            <Button
              label="BIRDS"
              icon="🐦"
              variant="secondary"
              compact
              onPress={go('Birds')}
              style={styles.flex}
            />
            <Button
              label="AWARDS"
              icon="🏆"
              variant="secondary"
              compact
              onPress={go('Achievements')}
              style={styles.flex}
            />
          </View>
          <Button
            label="SETTINGS"
            icon="⚙"
            variant="ghost"
            compact
            onPress={go('Settings')}
          />
        </View>
      </View>

      <View style={{ paddingBottom: insets.bottom }}>
        <AdBanner />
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
    paddingHorizontal: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(8),
    paddingHorizontal: s(14),
    height: s(38),
    borderRadius: radii.pill,
    backgroundColor: 'rgba(12, 30, 22, 0.5)',
  },
  bestLabel: {
    fontFamily: displayFontFamily,
    fontSize: fs(11),
    letterSpacing: 1.4,
    color: 'rgba(255,255,255,0.7)',
    includeFontPadding: false,
  },
  bestValue: {
    fontFamily: displayFontFamily,
    fontSize: fs(16),
    color: colors.white,
    includeFontPadding: false,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  titleBlock: {
    alignItems: 'center',
    gap: s(2),
  },
  menu: {
    gap: s(10),
  },
  menuRow: {
    flexDirection: 'row',
    gap: s(10),
  },
  flex: {
    flex: 1,
  },
});
