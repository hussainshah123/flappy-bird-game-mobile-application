import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SoundManager } from '../audio/SoundManager';
import { useStore } from '../state/GameStore';
import {
  colors,
  displayFontFamily,
  fontFamily,
  fs,
  s,
  spacing,
} from '../theme/theme';
import { Button } from '../ui/Button';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { OutlinedText } from '../ui/OutlinedText';
import { IconButton, Panel, SectionTitle, Toggle } from '../ui/kit';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props) {
  const { data, stats, setSetting, resetProgress } = useStore();
  const insets = useSafeAreaInsets();
  const [confirming, setConfirming] = useState(false);

  const onSound = useCallback(
    (on: boolean) => {
      setSetting('sound', on);
      SoundManager.setSoundEnabled(on);
      if (on) SoundManager.play('click');
    },
    [setSetting],
  );

  const onMusic = useCallback(
    (on: boolean) => {
      setSetting('music', on);
      SoundManager.setMusicEnabled(on);
    },
    [setSetting],
  );

  const onShake = useCallback(
    (on: boolean) => setSetting('screenShake', on),
    [setSetting],
  );

  const onReset = useCallback(() => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    Alert.alert(
      'Reset all progress?',
      'Your best score, stars, unlocked birds and achievements will be erased. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => setConfirming(false) },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetProgress();
            setConfirming(false);
          },
        },
      ],
    );
  }, [confirming, resetProgress]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <MenuBackdrop dim={0.18} />

      <View style={[styles.content, { paddingTop: insets.top + s(10) }]}>
        <View style={styles.header}>
          <IconButton glyph="‹" label="Back" onPress={navigation.goBack} />
          <OutlinedText size={fs(22)} letterSpacing={1.6}>
            SETTINGS
          </OutlinedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + s(24) },
          ]}
        >
          <Panel>
            <SectionTitle>Audio</SectionTitle>
            <Toggle label="Sound effects" value={data.settings.sound} onChange={onSound} />
            <View style={styles.hr} />
            <Toggle label="Music" value={data.settings.music} onChange={onMusic} />
            {!SoundManager.isAvailable() ? (
              <Text allowFontScaling={false} style={styles.note}>
                Audio is unavailable on this build — rebuild the native app to
                enable it.
              </Text>
            ) : null}
          </Panel>

          <Panel>
            <SectionTitle>Display</SectionTitle>
            <Toggle
              label="Screen shake"
              value={data.settings.screenShake}
              onChange={onShake}
            />
          </Panel>

          <Panel>
            <SectionTitle>Your record</SectionTitle>
            <View style={styles.statGrid}>
              <Stat label="Best score" value={stats.bestScore} />
              <Stat label="Runs played" value={stats.totalRuns} />
              <Stat label="Obstacles cleared" value={stats.totalPipes} />
              <Stat label="Stars collected" value={stats.totalStars} />
              <Stat label="Power-ups used" value={stats.powerupsUsed} />
              <Stat label="Birds unlocked" value={stats.unlockedCount} />
            </View>
          </Panel>

          <Panel>
            <SectionTitle>Danger zone</SectionTitle>
            <Text allowFontScaling={false} style={styles.dangerText}>
              {confirming
                ? 'Tap again to confirm.'
                : 'Erase every score, star, bird and achievement.'}
            </Text>
            <Button
              label={confirming ? 'TAP AGAIN TO RESET' : 'RESET PROGRESS'}
              variant="danger"
              compact
              onPress={onReset}
              style={styles.resetButton}
            />
          </Panel>

          <Text allowFontScaling={false} style={styles.version}>
            Flappy Wings Adventure
          </Text>
        </ScrollView>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text allowFontScaling={false} style={styles.statValue}>
        {value.toLocaleString()}
      </Text>
      <Text allowFontScaling={false} style={styles.statLabel}>
        {label}
      </Text>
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
  },
  headerSpacer: {
    width: s(44),
  },
  list: {
    gap: s(12),
    paddingTop: spacing.md,
  },
  hr: {
    height: s(1),
    backgroundColor: colors.panelEdge,
  },
  note: {
    marginTop: s(8),
    fontFamily,
    fontSize: fs(12),
    color: colors.inkFaint,
    lineHeight: fs(17),
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: s(12),
  },
  stat: {
    width: '50%',
    paddingVertical: s(8),
  },
  statValue: {
    fontFamily: displayFontFamily,
    fontSize: fs(22),
    color: colors.ink,
    includeFontPadding: false,
  },
  statLabel: {
    fontFamily,
    fontSize: fs(12),
    color: colors.inkFaint,
  },
  dangerText: {
    marginTop: s(10),
    fontFamily,
    fontSize: fs(13),
    color: colors.inkSoft,
  },
  resetButton: {
    marginTop: s(12),
  },
  version: {
    marginTop: s(8),
    textAlign: 'center',
    fontFamily,
    fontSize: fs(12),
    color: 'rgba(255,255,255,0.7)',
  },
});
