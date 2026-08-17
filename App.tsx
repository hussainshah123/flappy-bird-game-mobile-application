/**
 * Flappy Wings Adventure
 *
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initAdMob, requestConsent } from './src/ads/AdService';
import { SoundManager } from './src/audio/SoundManager';
import { RootNavigator } from './src/navigation/RootNavigator';
import { GameStoreProvider, useStore } from './src/state/GameStore';

/**
 * Boots audio once the saved settings are known, and keeps the mixer in sync
 * with the toggles afterwards. Kept out of the provider so a settings change
 * re-runs only these effects.
 */
function AudioBridge() {
  const { ready, data } = useStore();
  const { sound, music } = data.settings;

  useEffect(() => {
    if (!ready) return;
    SoundManager.init({ sound, music });
    if (music) SoundManager.startMusic();
  }, [ready, sound, music]);

  useEffect(() => {
    SoundManager.setSoundEnabled(sound);
  }, [sound]);

  useEffect(() => {
    SoundManager.setMusicEnabled(music);
  }, [music]);

  useEffect(() => () => SoundManager.release(), []);

  return null;
}

/**
 * Initialises Google Mobile Ads once on mount. Consent is requested first
 * (best-effort), then the SDK is initialised and the first rewarded ad is
 * pre-loaded so it's ready by the time the player reaches the Game Over screen.
 */
function AdMobBridge() {
  useEffect(() => {
    requestConsent()
      .then(() => initAdMob())
      .catch(e => console.warn('[AdMobBridge] init error:', e));
  }, []);

  return null;
}

function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar
          barStyle="light-content"
          translucent
          backgroundColor="transparent"
        />
        <GameStoreProvider>
          <AudioBridge />
          <AdMobBridge />
          <RootNavigator />
        </GameStoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

export default App;
