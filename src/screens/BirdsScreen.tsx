import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRewardedAdFlow } from '../ads/AdService';
import { SoundManager } from '../audio/SoundManager';
import { BIRDS } from '../data/birds';
import { useStore } from '../state/GameStore';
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
import { BirdPreview } from '../ui/BirdPreview';
import { Button } from '../ui/Button';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { OutlinedText } from '../ui/OutlinedText';
import { IconButton, StarPill } from '../ui/kit';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Birds'>;

const CARD = s(84);

export function BirdsScreen({ navigation }: Props) {
  const { data, buyBird, selectBird, unlockBirdViaAd } = useStore();
  const insets = useSafeAreaInsets();

  // Rewarded ad for the "Watch Ad to Unlock" button.
  const { isLoaded: adLoaded, isShowing: adShowing, showAd } = useRewardedAdFlow();

  const selectedIndex = Math.max(
    0,
    BIRDS.findIndex(b => b.id === data.selected),
  );
  const [focused, setFocused] = useState(selectedIndex);
  const bird = BIRDS[focused];
  const unlocked = data.unlocked.includes(bird.id);
  const affordable = data.stars >= bird.cost;

  // Cross-fade the hero whenever the focused bird changes.
  const swap = useSharedValue(1);
  useEffect(() => {
    swap.value = withSequence(
      withTiming(0, { duration: 90, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 220, easing: Easing.out(Easing.back(1.6)) }),
    );
  }, [focused, swap]);

  const heroStyle = useAnimatedStyle(() => ({
    opacity: swap.value,
    transform: [{ scale: 0.86 + swap.value * 0.14 }],
  }));

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.sin(shake.value * Math.PI * 6) * s(7) }],
  }));

  const onCard = useCallback(
    (index: number) => () => {
      SoundManager.play('click');
      setFocused(index);
    },
    [],
  );

  const onAction = useCallback(() => {
    if (unlocked) {
      selectBird(bird.id);
      SoundManager.play('click');
      return;
    }
    if (buyBird(bird.id)) {
      SoundManager.play('unlock');
      return;
    }
    // Not enough stars: refuse with a shake rather than a silent no-op.
    SoundManager.play('hit');
    shake.value = withSequence(
      withTiming(1, { duration: 340, easing: Easing.linear }),
      withTiming(0, { duration: 0 }),
    );
  }, [unlocked, selectBird, bird.id, buyBird, shake]);

  const onWatchAd = useCallback(async () => {
    if (adShowing) return;
    const earned = await showAd();
    if (earned && unlockBirdViaAd(bird.id)) {
      SoundManager.play('unlock');
    }
  }, [adShowing, showAd, unlockBirdViaAd, bird.id]);

  const actionLabel = useMemo(() => {
    if (!unlocked) return `UNLOCK  ★ ${bird.cost.toLocaleString()}`;
    return data.selected === bird.id ? 'SELECTED' : 'SELECT';
  }, [unlocked, bird.cost, bird.id, data.selected]);

  // Show the "Watch Ad" button only for locked birds the player can't afford.
  const canWatchAd = !unlocked && !affordable && adLoaded && !adShowing;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <MenuBackdrop dim={0.12} />

      <View style={[styles.content, { paddingTop: insets.top + s(10) }]}>
        <View style={styles.header}>
          <IconButton glyph="‹" label="Back" onPress={navigation.goBack} />
          <OutlinedText size={fs(22)} letterSpacing={1.6}>
            CHOOSE BIRD
          </OutlinedText>
          <StarPill value={data.stars} />
        </View>

        <View style={styles.hero}>
          <Animated.View style={heroStyle}>
            <BirdPreview
              skin={bird}
              size={s(110)}
              box={s(180)}
              amplitude={0.6}
              periodMs={540}
            />
          </Animated.View>

          <OutlinedText size={fs(26)} letterSpacing={1}>
            {bird.name}
          </OutlinedText>
          <Text allowFontScaling={false} style={styles.tagline}>
            {bird.tagline}
          </Text>

          {!unlocked ? (
            <View style={styles.lockNote}>
              <Text allowFontScaling={false} style={styles.lockNoteText}>
                {affordable
                  ? 'Ready to unlock'
                  : `${(bird.cost - data.stars).toLocaleString()} more stars needed`}
              </Text>
            </View>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {BIRDS.map((b, i) => {
            const owned = data.unlocked.includes(b.id);
            const active = i === focused;
            return (
              <Pressable
                key={b.id}
                accessibilityRole="button"
                accessibilityLabel={`${b.name}${owned ? '' : ', locked'}`}
                accessibilityState={{ selected: active }}
                onPress={onCard(i)}
                style={[styles.card, active && styles.cardActive]}
              >
                <View style={styles.cardArt}>
                  <BirdPreview
                    skin={b}
                    size={s(40)}
                    box={s(58)}
                    amplitude={active ? 0.5 : 0.24}
                    periodMs={active ? 620 : 1100}
                  />
                  {!owned ? <View style={styles.cardVeil} /> : null}
                </View>
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={[styles.cardName, active && styles.cardNameActive]}
                >
                  {b.name.split(' ')[0]}
                </Text>
                <Text allowFontScaling={false} style={styles.cardMark}>
                  {owned ? (data.selected === b.id ? '✓' : ' ') : '🔒'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Animated.View
          style={[
            styles.action,
            shakeStyle,
            { paddingBottom: insets.bottom + s(12) },
          ]}
        >
          {canWatchAd ? (
            <Button
              label="WATCH AD"
              icon="📺"
              variant="secondary"
              onPress={onWatchAd}
            />
          ) : null}
          <Button
            label={actionLabel}
            variant={unlocked ? 'primary' : affordable ? 'primary' : 'secondary'}
            disabled={unlocked && data.selected === bird.id}
            onPress={onAction}
          />
        </Animated.View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: s(8),
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(4),
  },
  tagline: {
    fontFamily,
    fontSize: fs(14),
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginTop: s(2),
  },
  lockNote: {
    marginTop: s(10),
    paddingHorizontal: s(14),
    paddingVertical: s(6),
    borderRadius: radii.pill,
    backgroundColor: 'rgba(12, 30, 22, 0.5)',
  },
  lockNoteText: {
    fontFamily: displayFontFamily,
    fontSize: fs(12),
    letterSpacing: 0.8,
    color: colors.star,
    includeFontPadding: false,
  },
  strip: {
    gap: s(10),
    paddingVertical: s(10),
    paddingHorizontal: s(2),
  },
  card: {
    width: CARD,
    height: s(116),
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 253, 246, 0.9)',
    borderWidth: s(2),
    borderColor: 'transparent',
    paddingVertical: s(8),
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.button,
  },
  cardActive: {
    borderColor: colors.star,
    backgroundColor: colors.panel,
  },
  cardArt: {
    position: 'relative',
  },
  cardVeil: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(185, 196, 188, 0.62)',
    borderRadius: radii.sm,
  },
  cardName: {
    fontFamily: displayFontFamily,
    fontSize: fs(11),
    color: colors.inkSoft,
    includeFontPadding: false,
  },
  cardNameActive: {
    color: colors.ink,
  },
  cardMark: {
    fontSize: fs(12),
    lineHeight: fs(14),
    marginTop: s(2),
    color: colors.accent,
    includeFontPadding: false,
  },
  action: {
    paddingTop: s(6),
    gap: s(10),
  },
});
