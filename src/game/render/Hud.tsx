import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  type SharedValue,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { OutlinedText } from '../../ui/OutlinedText';
import { IconButton } from '../../ui/kit';
import {
  colors,
  fs,
  radii,
  s,
  SCREEN_W,
} from '../../theme/theme';
import {
  MAGNET_DURATION,
  Phase,
  PowerUp,
  ROCKET_DURATION,
  SLOW_DURATION,
} from '../config';
import type { World } from '../entities';

/**
 * The HUD lives in React Native views rather than inside the Skia canvas, so
 * it gets real system typography and accessibility for free.
 *
 * The only thing that ever triggers a React re-render here is the score and
 * star counters changing — and those change at most a couple of times a second.
 * Everything else (prompts, power-up rail, timers) is driven straight off
 * shared values on the UI thread.
 */

/* ------------------------------------------------------------- counters */

function Counter({
  value,
  size,
  prefix,
}: {
  value: SharedValue<number>;
  size: number;
  prefix?: string;
}) {
  const [n, setN] = useState(0);
  const pop = useSharedValue(0);

  useAnimatedReaction(
    () => value.value,
    (cur, prev) => {
      if (prev === null || cur === prev) return;
      runOnJS(setN)(cur);
      pop.value = withSequence(
        withTiming(1, { duration: 70 }),
        withSpring(0, { damping: 12, stiffness: 300 }),
      );
    },
    [],
  );

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pop.value * 0.18 }],
  }));

  return (
    <Animated.View style={style}>
      <OutlinedText size={size}>{prefix ? `${prefix}${n}` : String(n)}</OutlinedText>
    </Animated.View>
  );
}

/* ---------------------------------------------------------- power-up rail */

const PILL = s(46);
const PILL_GAP = s(10);

interface RailEntry {
  timer: SharedValue<number>;
  duration: number;
  color: string;
  glyph: string;
  label: string;
}

function PowerPill({
  entry,
  index,
  entries,
}: {
  entry: RailEntry;
  index: number;
  entries: RailEntry[];
}) {
  // Each pill works out its own slot from the pills before it, so the rail
  // stays centred and closes its gaps without any layout pass.
  const style = useAnimatedStyle(() => {
    let before = 0;
    let total = 0;
    for (let i = 0; i < entries.length; i++) {
      const on = entries[i].timer.value > 0;
      if (on) total += 1;
      if (on && i < index) before += 1;
    }
    const active = entry.timer.value > 0;
    const span = total * PILL + Math.max(0, total - 1) * PILL_GAP;
    const x = -span / 2 + before * (PILL + PILL_GAP);
    // Fade over the final sixth of a second so the pill does not just vanish.
    const opacity = Math.min(1, entry.timer.value * 6);
    return {
      opacity,
      transform: [
        { translateX: active ? x : 0 },
        { scale: active ? 1 : 0.7 },
      ],
    };
  });

  const bar = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, entry.timer.value / entry.duration));
    return { width: `${t * 100}%` };
  });

  return (
    <Animated.View style={[styles.pill, style]} pointerEvents="none">
      <View style={[styles.pillFace, { backgroundColor: entry.color }]}>
        <Text allowFontScaling={false} style={styles.pillGlyph}>
          {entry.glyph}
        </Text>
      </View>
      <View style={styles.pillTrack}>
        <Animated.View
          style={[styles.pillBar, { backgroundColor: entry.color }, bar]}
        />
      </View>
    </Animated.View>
  );
}

function PowerRail({ world }: { world: World }) {
  const entries: RailEntry[] = React.useMemo(
    () => [
      {
        timer: world.shield,
        // Shield has no clock; a full bar simply means "held".
        duration: 1,
        color: colors.shield,
        glyph: '🛡',
        label: 'Shield',
      },
      {
        timer: world.slowT,
        duration: SLOW_DURATION,
        color: colors.slow,
        glyph: '⏱',
        label: 'Slow motion',
      },
      {
        timer: world.magnetT,
        duration: MAGNET_DURATION,
        color: colors.magnet,
        glyph: '🧲',
        label: 'Star magnet',
      },
      {
        timer: world.rocketT,
        duration: ROCKET_DURATION,
        color: colors.rocket,
        glyph: '🚀',
        label: 'Rocket',
      },
    ],
    [world],
  );

  return (
    <View style={styles.rail} pointerEvents="none">
      {entries.map((e, i) => (
        <PowerPill key={e.label} entry={e} index={i} entries={entries} />
      ))}
    </View>
  );
}

/* ------------------------------------------------------------- announcer */

const POWER_NAMES: Record<number, string> = {
  [PowerUp.Shield]: 'SHIELD UP',
  [PowerUp.Slow]: 'SLOW MOTION',
  [PowerUp.Magnet]: 'STAR MAGNET',
  [PowerUp.Rocket]: 'ROCKET BOOST',
};

function Announcer({ world }: { world: World }) {
  const [text, setText] = useState('');

  useAnimatedReaction(
    () => world.banner.value,
    (cur, prev) => {
      if (cur === prev || cur === 0) return;
      runOnJS(setText)(POWER_NAMES[cur] ?? '');
    },
    [],
  );

  const style = useAnimatedStyle(() => {
    const t = world.bannerT.value;
    if (t <= 0) return { opacity: 0, transform: [{ translateY: s(10) }] };
    // Rise and settle in the first 0.25s, hold, then fade out at the end.
    const inT = Math.min(1, (1.4 - t) / 0.25);
    const outT = Math.min(1, t / 0.3);
    return {
      opacity: Math.min(inT, outT),
      transform: [{ translateY: (1 - inT) * s(14) }],
    };
  });

  return (
    <Animated.View style={[styles.announcer, style]} pointerEvents="none">
      <OutlinedText size={fs(22)} color={colors.star}>
        {text}
      </OutlinedText>
    </Animated.View>
  );
}

/* ----------------------------------------------------------- tap prompt */

function TapPrompt({ world }: { world: World }) {
  const style = useAnimatedStyle(() => ({
    opacity: world.phase.value === Phase.Ready ? 1 : 0,
  }));

  const bob = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.sin(world.realClock.value * 3.4) * s(6) }],
  }));

  return (
    <Animated.View style={[styles.prompt, style]} pointerEvents="none">
      <Animated.View style={bob}>
        <Text allowFontScaling={false} style={styles.promptIcon}>
          👆
        </Text>
      </Animated.View>
      <OutlinedText size={fs(20)} letterSpacing={1.4}>
        TAP TO FLY
      </OutlinedText>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ HUD */

export const Hud = React.memo(function HudBase({
  world,
  onPause,
  topInset,
}: {
  world: World;
  onPause: () => void;
  topInset: number;
}) {
  const handlePause = useCallback(() => onPause(), [onPause]);

  // The score and star readouts hide once the run is over — the results panel
  // takes over from there.
  const liveStyle = useAnimatedStyle(() => ({
    opacity: world.phase.value === Phase.Over ? 0 : 1,
  }));

  return (
    <View
      style={[styles.root, { paddingTop: topInset + s(8) }]}
      pointerEvents="box-none"
    >
      <View style={styles.topRow} pointerEvents="box-none">
        <Animated.View style={liveStyle}>
          <View style={styles.starRow}>
            <Text style={styles.starGlyph}>★</Text>
            <Counter value={world.stars} size={fs(20)} />
          </View>
        </Animated.View>

        <IconButton glyph="❚❚" label="Pause" onPress={handlePause} />
      </View>

      <Animated.View style={[styles.scoreWrap, liveStyle]} pointerEvents="none">
        <Counter value={world.score} size={fs(54)} />
      </Animated.View>

      <PowerRail world={world} />
      <Announcer world={world} />
      <TapPrompt world={world} />
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: s(18),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(6),
  },
  starGlyph: {
    fontSize: fs(20),
    color: colors.star,
    textShadowColor: colors.outline,
    textShadowRadius: 2,
    textShadowOffset: { width: 0, height: 1 },
  },
  scoreWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    alignItems: 'center',
    marginTop: s(58),
  },
  rail: {
    position: 'absolute',
    left: SCREEN_W / 2,
    top: 0,
    marginTop: s(132),
  },
  pill: {
    position: 'absolute',
    left: -PILL / 2,
    width: PILL,
    alignItems: 'center',
  },
  pillFace: {
    width: PILL,
    height: PILL,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: s(2),
    borderColor: 'rgba(255,255,255,0.85)',
  },
  pillGlyph: {
    fontSize: fs(20),
  },
  pillTrack: {
    marginTop: s(4),
    width: PILL,
    height: s(4),
    borderRadius: radii.pill,
    backgroundColor: 'rgba(12, 30, 22, 0.4)',
    overflow: 'hidden',
  },
  pillBar: {
    height: '100%',
    borderRadius: radii.pill,
  },
  announcer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '34%',
    alignItems: 'center',
  },
  prompt: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '22%',
    alignItems: 'center',
    gap: s(6),
  },
  promptIcon: {
    fontSize: fs(34),
  },
});
