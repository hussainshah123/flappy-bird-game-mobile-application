/**
 * Jest environment for the game.
 *
 * Skia, gesture-handler and worklets each ship their own setup; the rest are
 * small native modules the game touches at import time, so they need stubs
 * before any module under test is required.
 */

require('react-native-gesture-handler/jestSetup');

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(key => Promise.resolve(store.get(key) ?? null)),
      setItem: jest.fn((key, value) => {
        store.set(key, value);
        return Promise.resolve();
      }),
      removeItem: jest.fn(key => {
        store.delete(key);
        return Promise.resolve();
      }),
      clear: jest.fn(() => {
        store.clear();
        return Promise.resolve();
      }),
    },
  };
});

// react-native-sound reads native constants at import time, which no JS-only
// environment can provide.
jest.mock('react-native-sound', () => {
  class SoundMock {
    static MAIN_BUNDLE = '';
    static setCategory = jest.fn();
    constructor(_file, _basePath, onError) {
      if (typeof onError === 'function') onError(null, {});
    }
    setVolume = jest.fn().mockReturnThis();
    setNumberOfLoops = jest.fn().mockReturnThis();
    setCurrentTime = jest.fn().mockReturnThis();
    play = jest.fn().mockReturnThis();
    pause = jest.fn().mockReturnThis();
    stop = jest.fn().mockReturnThis();
    release = jest.fn().mockReturnThis();
    isPlaying = jest.fn(() => false);
    isLoaded = jest.fn(() => true);
  }
  return { __esModule: true, default: SoundMock };
});
