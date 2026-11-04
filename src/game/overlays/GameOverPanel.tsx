import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ACHIEVEMENTS } from '../../data/achievements';
import type { RunOutcome, RunResult } from '../../state/types';
import {
  colors,
  displayFontFamily,
  fontFamily,
  fs,
  radii,
  s,
  shadow,
  spacing,
} from '../../theme/theme';
import { Button } from '../../ui/Button';
import { OutlinedText } from '../../ui/OutlinedText';
import { MILESTONES } from '../config';

/**
 * End-of-run results. Entrance is staged — panel, then medal, then the reward
 * rows — so the player reads the numbers in the order they earned them.
 */

function medalFor(score: number): { tier: string; glyph: string } | null {
  let found: { tier: string; glyph: string } | null = null;
  for (const m of MILESTONES) {
    if (score >= m.score) {
      found = {
        tier: m.tier,
        glyph: m.tier === 'gold' ? '🥇' : m.tier === 'silver' ? '🥈' : '🥉',
      };
    }
  }
  return found;
}

function Row({
  label,
  value,
  tint,
}: {
  label: string;
  value: string;
  tint?: string;
}) {
  return (
    <View style={styles.row}>
      <Text allowFontScaling={false} style={styles.rowLabel}>
        {label}
      </Text>
      <Text
        allowFontScaling={false}
        style={[styles.rowValue, tint ? { color: tint } : null]}
      >
        {value}
      </Text>
    </View>
  );
}

interface Props {
  result: RunResult;
  outcome: RunOutcome;
  best: number;
  onRetry: () => void;
  onHome: () => void;
  /** Continue the run (an ad plays first when `needsAd`). */
  onContinue: () => void;
  /** Whether Retry/Continue will play an ad first this time. */
  needsAd: boolean;
  /** Whether Continue can be pressed (false while an ad is on screen). */
  canContinue: boolean;
}

export const GameOverPanel = React.memo(function GameOverPanelBase({
  result,
  outcome,
  best,
  onRetry,
  onHome,
  onContinue,
  needsAd,
  canContinue,
}: Props) {
  const enter = useSharedValue(0);
  const medalPop = useSharedValue(0);
  const bestPulse = useSharedValue(0);

  // Stagger the continue button in after the rest of the panel so the eye
  // lands on the score first.
  const [showContinue, setShowContinue] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowContinue(true), 520);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    enter.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.back(1.4)),
    });
    medalPop.value = withDelay(
      220,
      withSpring(1, { damping: 11, stiffness: 220 }),
    );
    if (outcome.isBest) {
      bestPulse.value = withDelay(
        380,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 420, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 420, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      );
    }
  }, [enter, medalPop, bestPulse, outcome.isBest]);

  const panelStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: (1 - enter.value) * s(28) },
      { scale: 0.94 + enter.value * 0.06 },
    ],
  }));

  const medalStyle = useAnimatedStyle(() => ({
    opacity: medalPop.value,
    transform: [{ scale: 0.5 + medalPop.value * 0.5 }],
  }));

  const bestStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + bestPulse.value * 0.06 }],
  }));

  const continueStyle = useAnimatedStyle(() => ({
    opacity: showContinue ? 1 : 0,
    transform: [{ translateY: (showContinue ? 0 : s(12)) * (1 - enter.value) }],
  }));

  const medal = useMemo(() => medalFor(result.score), [result.score]);

  const unlocked = useMemo(
    () =>
      outcome.unlockedAchievements
        .map(id => ACHIEVEMENTS.find(a => a.id === id))
        .filter((a): a is (typeof ACHIEVEMENTS)[number] => !!a),
    [outcome.unlockedAchievements],
  );

  const totalStars = outcome.starsEarned + outcome.achievementReward;

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.panelWrap, panelStyle]}>
        {outcome.isBest ? (
          <Animated.View style={[styles.bestBadge, bestStyle]}>
            <OutlinedText size={fs(18)} color={colors.star} letterSpacing={1.2}>
              🎉 NEW BEST!
            </OutlinedText>
          </Animated.View>
        ) : (
          <OutlinedText size={fs(30)} letterSpacing={1.6}>
            GAME OVER
          </OutlinedText>
        )}

        <View style={styles.card}>
          {medal ? (
            <Animated.View style={[styles.medal, medalStyle]}>
              <Text allowFontScaling={false} style={styles.medalGlyph}>
                {medal.glyph}
              </Text>
            </Animated.View>
          ) : null}

          <Text allowFontScaling={false} style={styles.scoreLabel}>
            SCORE
          </Text>
          <Text allowFontScaling={false} style={styles.scoreValue}>
            {result.score}
          </Text>

          <View style={styles.divider} />

          <Row label="Best" value={String(best)} />
          <Row
            label="Stars collected"
            value={`+${outcome.starsEarned}`}
            tint={colors.gold}
          />
          {outcome.achievementReward > 0 ? (
            <Row
              label="Achievement bonus"
              value={`+${outcome.achievementReward}`}
              tint={colors.accent}
            />
          ) : null}
          {outcome.achievementReward > 0 ? (
            <>
              <View style={styles.divider} />
              <Row label="Total earned" value={`★ ${totalStars}`} />
            </>
          ) : null}

          {unlocked.length ? (
            <View style={styles.unlockBlock}>
              {unlocked.map(a => (
                <View key={a.id} style={styles.unlockRow}>
                  <Text allowFontScaling={false} style={styles.unlockGlyph}>
                    🏆
                  </Text>
                  <View style={styles.unlockText}>
                    <Text allowFontScaling={false} style={styles.unlockTitle}>
                      {a.title}
                    </Text>
                    <Text allowFontScaling={false} style={styles.unlockDesc}>
                      {a.desc}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <Animated.View style={[styles.actions, continueStyle]}>
          <Button
            label="CONTINUE"
            icon={needsAd ? '📺' : '▶'}
            variant="primary"
            disabled={!canContinue}
            onPress={onContinue}
          />
          <Button
            label="RETRY"
            icon={needsAd ? '📺' : '↻'}
            disabled={!canContinue}
            onPress={onRetry}
          />
          <Button label="HOME" variant="secondary" onPress={onHome} />
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  panelWrap: {
    width: '100%',
    maxWidth: s(360),
    alignItems: 'center',
    gap: spacing.md,
  },
  bestBadge: {
    paddingHorizontal: s(6),
  },
  card: {
    width: '100%',
    backgroundColor: colors.panel,
    borderRadius: radii.lg,
    borderWidth: s(2),
    borderColor: colors.panelEdge,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    alignItems: 'stretch',
    ...shadow.card,
  },
  medal: {
    alignSelf: 'center',
    marginBottom: s(4),
  },
  medalGlyph: {
    fontSize: fs(44),
  },
  scoreLabel: {
    fontFamily: displayFontFamily,
    fontSize: fs(12),
    letterSpacing: 2,
    color: colors.inkFaint,
    textAlign: 'center',
    includeFontPadding: false,
  },
  scoreValue: {
    fontFamily: displayFontFamily,
    fontSize: fs(52),
    color: colors.ink,
    textAlign: 'center',
    includeFontPadding: false,
  },
  divider: {
    height: s(2),
    backgroundColor: colors.panelEdge,
    marginVertical: s(12),
    borderRadius: radii.pill,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: s(5),
  },
  rowLabel: {
    fontFamily,
    fontSize: fs(15),
    color: colors.inkSoft,
  },
  rowValue: {
    fontFamily: displayFontFamily,
    fontSize: fs(17),
    color: colors.ink,
    includeFontPadding: false,
  },
  unlockBlock: {
    marginTop: s(12),
    gap: s(8),
  },
  unlockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(10),
    backgroundColor: 'rgba(55, 165, 92, 0.1)',
    borderRadius: radii.sm,
    padding: s(10),
  },
  unlockGlyph: {
    fontSize: fs(20),
  },
  unlockText: {
    flex: 1,
  },
  unlockTitle: {
    fontFamily: displayFontFamily,
    fontSize: fs(14),
    color: colors.accentDark,
    includeFontPadding: false,
  },
  unlockDesc: {
    fontFamily,
    fontSize: fs(12),
    color: colors.inkSoft,
  },
  actions: {
    width: '100%',
    gap: s(10),
  },
});
