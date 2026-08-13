import { Platform } from 'react-native';
import type SoundType from 'react-native-sound';

/**
 * Thin wrapper around react-native-sound.
 *
 * Two things it buys us over touching `Sound` directly:
 *
 * 1. **Voice pooling.** One `Sound` instance is one player, so a second
 *    `play()` while the first is still ringing cuts it off. Effects that can
 *    overlap (flaps, star pickups) get a small round-robin pool instead.
 * 2. **Graceful absence.** Every native call is guarded. If the pod/gradle
 *    module is missing the game runs silently rather than crashing.
 */

export type SfxName =
  | 'flap'
  | 'score'
  | 'star'
  | 'power'
  | 'hit'
  | 'fall'
  | 'shield'
  | 'click'
  | 'unlock'
  | 'best';

interface SfxSpec {
  voices: number;
  volume: number;
}

const SFX: Record<SfxName, SfxSpec> = {
  flap: { voices: 3, volume: 0.5 },
  score: { voices: 2, volume: 0.65 },
  star: { voices: 4, volume: 0.55 },
  power: { voices: 2, volume: 0.7 },
  hit: { voices: 1, volume: 0.8 },
  fall: { voices: 1, volume: 0.6 },
  shield: { voices: 1, volume: 0.7 },
  click: { voices: 2, volume: 0.4 },
  unlock: { voices: 1, volume: 0.7 },
  best: { voices: 1, volume: 0.75 },
};

const MUSIC_VOLUME = 0.32;
/** Music drops to this while a run is in progress so SFX stay legible. */
const MUSIC_DUCKED = 0.14;

interface Pool {
  voices: SoundType[];
  next: number;
  volume: number;
}

let Sound: typeof SoundType | null = null;
let available = false;
let initialised = false;

let pools: Partial<Record<SfxName, Pool>> = {};
let music: SoundType | null = null;
let musicWanted = false;
let musicDucked = false;

let soundEnabled = true;
let musicEnabled = true;

function loadModule(): boolean {
  if (Sound) return true;
  try {
    // Required lazily: the module reads native constants at import time, which
    // throws if the native side was never linked.
    Sound = require('react-native-sound').default as typeof SoundType;
    return !!Sound;
  } catch {
    Sound = null;
    return false;
  }
}

/** iOS needs an absolute bundle path; Android resolves bare names from res/raw. */
function basePath(): string | undefined {
  if (Platform.OS === 'android') return undefined;
  return Sound?.MAIN_BUNDLE;
}

function createSound(file: string): SoundType | null {
  if (!Sound) return null;
  try {
    const snd = new Sound(file, basePath(), () => {
      /* A single missing clip should not take the rest of the audio down. */
    });
    return snd;
  } catch {
    return null;
  }
}

export const SoundManager = {
  init(settings?: { sound?: boolean; music?: boolean }) {
    if (settings) {
      if (typeof settings.sound === 'boolean') soundEnabled = settings.sound;
      if (typeof settings.music === 'boolean') musicEnabled = settings.music;
    }
    if (initialised) return;
    initialised = true;

    if (!loadModule() || !Sound) return;

    try {
      // "Ambient" keeps the phone's silent switch authoritative and lets the
      // player keep their own music going underneath.
      Sound.setCategory('Ambient', true);
    } catch {
      /* Not fatal — category is iOS-only sugar. */
    }

    let loadedAny = false;
    (Object.keys(SFX) as SfxName[]).forEach(name => {
      const spec = SFX[name];
      const voices: SoundType[] = [];
      for (let i = 0; i < spec.voices; i++) {
        const snd = createSound(`${name}.wav`);
        if (!snd) continue;
        snd.setVolume(spec.volume);
        voices.push(snd);
      }
      if (voices.length) {
        loadedAny = true;
        pools[name] = { voices, next: 0, volume: spec.volume };
      }
    });

    music = createSound('music.wav');
    if (music) {
      music.setNumberOfLoops(-1);
      music.setVolume(MUSIC_VOLUME);
      loadedAny = true;
    }

    available = loadedAny;
    if (musicWanted) SoundManager.startMusic();
  },

  isAvailable(): boolean {
    return available;
  },

  play(name: SfxName) {
    if (!available || !soundEnabled) return;
    const pool = pools[name];
    if (!pool || !pool.voices.length) return;

    const voice = pool.voices[pool.next];
    pool.next = (pool.next + 1) % pool.voices.length;
    try {
      // Rewinding rather than stop()->play() keeps retriggers gapless; stop()
      // is async and its callback would land a frame or two late.
      voice.setCurrentTime(0);
      voice.play();
    } catch {
      /* Ignore: a dropped sound effect is not worth interrupting play. */
    }
  },

  setSoundEnabled(on: boolean) {
    soundEnabled = on;
  },

  setMusicEnabled(on: boolean) {
    musicEnabled = on;
    if (on) {
      if (musicWanted) SoundManager.startMusic();
    } else {
      SoundManager.stopMusic();
    }
  },

  startMusic() {
    musicWanted = true;
    if (!available || !musicEnabled || !music) return;
    try {
      if (!music.isPlaying()) music.play();
      music.setVolume(musicDucked ? MUSIC_DUCKED : MUSIC_VOLUME);
    } catch {
      /* no-op */
    }
  },

  stopMusic() {
    musicWanted = false;
    if (!music) return;
    try {
      music.stop();
    } catch {
      /* no-op */
    }
  },

  /** Lower the bed during gameplay without stopping and restarting it. */
  duckMusic(ducked: boolean) {
    musicDucked = ducked;
    if (!available || !music) return;
    try {
      music.setVolume(ducked ? MUSIC_DUCKED : MUSIC_VOLUME);
    } catch {
      /* no-op */
    }
  },

  /** Called when the app backgrounds; music resumes via startMusic(). */
  pauseMusic() {
    if (!music) return;
    try {
      music.pause();
    } catch {
      /* no-op */
    }
  },

  resumeMusic() {
    if (!available || !musicEnabled || !musicWanted || !music) return;
    try {
      music.play();
    } catch {
      /* no-op */
    }
  },

  release() {
    Object.values(pools).forEach(pool => {
      pool?.voices.forEach(v => {
        try {
          v.release();
        } catch {
          /* no-op */
        }
      });
    });
    pools = {};
    try {
      music?.release();
    } catch {
      /* no-op */
    }
    music = null;
    available = false;
    initialised = false;
  },
};

/** Worklet-callable via runOnJS — never call this on the UI thread directly. */
export function playSfx(name: SfxName) {
  SoundManager.play(name);
}
