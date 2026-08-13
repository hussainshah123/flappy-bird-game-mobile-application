import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { colors, fs, s, spacing } from '../../theme/theme';
import { Button } from '../../ui/Button';
import { OutlinedText } from '../../ui/OutlinedText';

export const PauseOverlay = React.memo(function PauseOverlayBase({
  onResume,
  onRestart,
  onHome,
}: {
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}) {
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withTiming(1, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [enter]);

  const scrim = useAnimatedStyle(() => ({ opacity: enter.value }));
  const panel = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * s(20) }],
  }));

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]} />
      <Animated.View style={[styles.panel, panel]}>
        <OutlinedText size={fs(32)} letterSpacing={2}>
          PAUSED
        </OutlinedText>
        <View style={styles.actions}>
          <Button label="RESUME" icon="▶" onPress={onResume} />
          <Button label="RESTART" variant="secondary" onPress={onRestart} />
          <Button label="HOME" variant="ghost" onPress={onHome} />
        </View>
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
  scrim: {
    backgroundColor: colors.overlay,
  },
  panel: {
    width: '100%',
    maxWidth: s(340),
    alignItems: 'center',
    gap: spacing.lg,
  },
  actions: {
    width: '100%',
    gap: s(10),
  },
});
