import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ACHIEVEMENTS } from '../data/achievements';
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
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { OutlinedText } from '../ui/OutlinedText';
import { IconButton, ProgressBar } from '../ui/kit';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Achievements'>;

const TIER_TINT = {
  bronze: colors.bronze,
  silver: colors.silver,
  gold: colors.gold,
} as const;

const TIER_GLYPH = {
  bronze: '🥉',
  silver: '🥈',
  gold: '🥇',
} as const;

export function AchievementsScreen({ navigation }: Props) {
  const { data, stats } = useStore();
  const insets = useSafeAreaInsets();

  const earned = useMemo(() => new Set(data.achievements), [data.achievements]);

  // Unearned first, most-progressed at the top — the next goal is what the
  // player actually came here to see.
  const ordered = useMemo(() => {
    return [...ACHIEVEMENTS].sort((a, b) => {
      const ea = earned.has(a.id) ? 1 : 0;
      const eb = earned.has(b.id) ? 1 : 0;
      if (ea !== eb) return ea - eb;
      if (ea === 1) return 0;
      return b.progress(stats) / b.goal - a.progress(stats) / a.goal;
    });
  }, [earned, stats]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <MenuBackdrop dim={0.18} />

      <View style={[styles.content, { paddingTop: insets.top + s(10) }]}>
        <View style={styles.header}>
          <IconButton glyph="‹" label="Back" onPress={navigation.goBack} />
          <OutlinedText size={fs(22)} letterSpacing={1.6}>
            ACHIEVEMENTS
          </OutlinedText>
          <View style={styles.countChip}>
            <Text allowFontScaling={false} style={styles.countText}>
              {earned.size}/{ACHIEVEMENTS.length}
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + s(24) },
          ]}
        >
          {ordered.map(a => {
            const done = earned.has(a.id);
            const value = Math.min(a.progress(stats), a.goal);
            return (
              <View
                key={a.id}
                style={[styles.card, done && styles.cardDone]}
                accessible
                accessibilityLabel={`${a.title}. ${a.desc} ${
                  done ? 'Unlocked' : `${value} of ${a.goal}`
                }`}
              >
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: done ? TIER_TINT[a.tier] : colors.locked },
                  ]}
                >
                  <Text allowFontScaling={false} style={styles.badgeGlyph}>
                    {done ? TIER_GLYPH[a.tier] : '🔒'}
                  </Text>
                </View>

                <View style={styles.body}>
                  <View style={styles.titleRow}>
                    <Text allowFontScaling={false} style={styles.title}>
                      {a.title}
                    </Text>
                    <Text
                      allowFontScaling={false}
                      style={[styles.reward, done && styles.rewardDone]}
                    >
                      ★ {a.reward}
                    </Text>
                  </View>

                  <Text allowFontScaling={false} style={styles.desc}>
                    {a.desc}
                  </Text>

                  {done ? (
                    <Text allowFontScaling={false} style={styles.doneTag}>
                      UNLOCKED
                    </Text>
                  ) : (
                    <View style={styles.progressBlock}>
                      <ProgressBar
                        value={value}
                        goal={a.goal}
                        tint={TIER_TINT[a.tier]}
                      />
                      <Text allowFontScaling={false} style={styles.progressText}>
                        {value.toLocaleString()} / {a.goal.toLocaleString()}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>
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
  countChip: {
    paddingHorizontal: s(12),
    height: s(38),
    borderRadius: radii.pill,
    backgroundColor: 'rgba(12, 30, 22, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontFamily: displayFontFamily,
    fontSize: fs(14),
    color: colors.white,
    includeFontPadding: false,
  },
  list: {
    gap: s(10),
    paddingTop: spacing.md,
  },
  card: {
    flexDirection: 'row',
    gap: s(12),
    backgroundColor: colors.panel,
    borderRadius: radii.md,
    borderWidth: s(2),
    borderColor: colors.panelEdge,
    padding: s(12),
    ...shadow.button,
  },
  cardDone: {
    borderColor: 'rgba(55, 165, 92, 0.5)',
  },
  badge: {
    width: s(46),
    height: s(46),
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeGlyph: {
    fontSize: fs(22),
  },
  body: {
    flex: 1,
    gap: s(3),
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: s(8),
  },
  title: {
    flex: 1,
    fontFamily: displayFontFamily,
    fontSize: fs(15),
    color: colors.ink,
    includeFontPadding: false,
  },
  reward: {
    fontFamily: displayFontFamily,
    fontSize: fs(13),
    color: colors.inkFaint,
    includeFontPadding: false,
  },
  rewardDone: {
    color: colors.gold,
  },
  desc: {
    fontFamily,
    fontSize: fs(12.5),
    color: colors.inkSoft,
  },
  progressBlock: {
    marginTop: s(6),
    gap: s(4),
  },
  progressText: {
    fontFamily,
    fontSize: fs(11),
    color: colors.inkFaint,
    textAlign: 'right',
  },
  doneTag: {
    marginTop: s(4),
    fontFamily: displayFontFamily,
    fontSize: fs(11),
    letterSpacing: 1.4,
    color: colors.accent,
    includeFontPadding: false,
  },
});
