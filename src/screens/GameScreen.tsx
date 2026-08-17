import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StatusBar, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRewardedAdFlow } from '../ads/AdService';
import { SoundManager, playSfx } from '../audio/SoundManager';
import { birdById } from '../data/birds';
import { useGameEngine } from '../game/useGameEngine';
import { GameCanvas } from '../game/render/GameCanvas';
import { Hud } from '../game/render/Hud';
import { GameOverPanel } from '../game/overlays/GameOverPanel';
import { PauseOverlay } from '../game/overlays/PauseOverlay';
import { useStore } from '../state/GameStore';
import type { RunOutcome, RunResult } from '../state/types';
import { colors } from '../theme/theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Game'>;

interface Results {
  result: RunResult;
  outcome: RunOutcome;
  best: number;
}

export function GameScreen({ navigation }: Props) {
  const { data, commitRun } = useStore();
  const insets = useSafeAreaInsets();
  const skin = useMemo(() => birdById(data.selected), [data.selected]);

  const [results, setResults] = useState<Results | null>(null);
  const [paused, setPaused] = useState(false);

  // Rewarded ad for the "Continue" button.
  const { isLoaded: adLoaded, isShowing: adShowing, showAd } = useRewardedAdFlow();

  // The engine calls this from the UI thread via runOnJS the moment the bird
  // hits the ground, so it must not depend on any render-scoped state.
  const handleGameOver = useCallback(
    (result: RunResult) => {
      const outcome = commitRun(result);
      setResults({
        result,
        outcome,
        best: Math.max(outcome.previousBest, result.score),
      });
      if (outcome.isBest) {
        SoundManager.play('best');
      } else if (outcome.unlockedAchievements.length) {
        SoundManager.play('unlock');
      }
    },
    [commitRun],
  );

  const engine = useGameEngine(handleGameOver);
  const { world, flap, restart, setPaused: setEnginePaused } = engine;

  /* --------------------------------------------------------------- input */

  const tap = useMemo(
    () =>
      Gesture.Tap()
        // Effectively disables the fail conditions: any touch down is a flap,
        // even if the finger drifts or lingers.
        .maxDuration(100000)
        .maxDistance(10000)
        .onBegin(() => {
          'worklet';
          if (world.paused.value === 1) return;
          flap();
          runOnJS(playSfx)('flap');
        }),
    [flap, world],
  );

  /* ------------------------------------------------------------- pausing */

  const pause = useCallback(() => {
    setEnginePaused(true);
    setPaused(true);
  }, [setEnginePaused]);

  const resume = useCallback(() => {
    setEnginePaused(false);
    setPaused(false);
  }, [setEnginePaused]);

  const doRestart = useCallback(() => {
    setResults(null);
    setPaused(false);
    restart();
    setEnginePaused(false);
  }, [restart, setEnginePaused]);

  const goHome = useCallback(() => {
    navigation.navigate('Home');
  }, [navigation]);

  /* ------------------------------------------------------- continue (ad) */

  const handleContinue = useCallback(async () => {
    if (adShowing) return;
    const earned = await showAd();
    if (earned) {
      // The player watched the ad — restart the run so they can fly again.
      SoundManager.play('unlock');
      doRestart();
    }
    // If not earned (ad not ready / dismissed early), the Game Over panel
    // simply stays in place.
  }, [adShowing, showAd, doRestart]);

  // Backgrounding the app must never cost the player a run.
  const resultsRef = useRef(results);
  resultsRef.current = results;

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        SoundManager.pauseMusic();
        if (!resultsRef.current) {
          setEnginePaused(true);
          setPaused(true);
        }
      } else {
        SoundManager.resumeMusic();
      }
    });
    return () => sub.remove();
  }, [setEnginePaused]);

  // Navigating away freezes the world; coming back leaves it paused so the
  // player chooses when to resume.
  useFocusEffect(
    useCallback(() => {
      SoundManager.duckMusic(true);
      return () => {
        SoundManager.duckMusic(false);
        setEnginePaused(true);
      };
    }, [setEnginePaused]),
  );

  /* -------------------------------------------------------------- render */

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <GestureDetector gesture={tap}>
        <View style={styles.fill} collapsable={false}>
          <GameCanvas
            world={world}
            skin={skin}
            shakeEnabled={data.settings.screenShake}
          />
        </View>
      </GestureDetector>

      <Hud world={world} onPause={pause} topInset={insets.top} />

      {paused && !results ? (
        <PauseOverlay
          onResume={resume}
          onRestart={doRestart}
          onHome={goHome}
        />
      ) : null}

      {results ? (
        <GameOverPanel
          result={results.result}
          outcome={results.outcome}
          best={results.best}
          onRetry={doRestart}
          onHome={goHome}
          onContinue={handleContinue}
          canContinue={adLoaded && !adShowing}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.skyTop,
  },
  fill: {
    flex: 1,
  },
});
