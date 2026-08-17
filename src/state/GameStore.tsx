import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ACHIEVEMENTS, isEarned } from '../data/achievements';
import { BIRDS, DEFAULT_BIRD } from '../data/birds';
import type {
  PlayerStats,
  RunOutcome,
  RunResult,
  SaveData,
  Settings,
} from './types';

const STORAGE_KEY = 'fwa.save.v1';
const SAVE_VERSION = 1;

const INITIAL: SaveData = {
  version: SAVE_VERSION,
  bestScore: 0,
  stars: 0,
  totalStars: 0,
  totalPipes: 0,
  totalRuns: 0,
  bestStarsInRun: 0,
  powerupsUsed: 0,
  shieldSaves: 0,
  bestRocketRun: 0,
  unlocked: [DEFAULT_BIRD],
  selected: DEFAULT_BIRD,
  achievements: [],
  settings: { sound: true, music: true, screenShake: true },
};

function statsOf(d: SaveData): PlayerStats {
  return {
    bestScore: d.bestScore,
    totalStars: d.totalStars,
    totalPipes: d.totalPipes,
    totalRuns: d.totalRuns,
    bestStarsInRun: d.bestStarsInRun,
    powerupsUsed: d.powerupsUsed,
    shieldSaves: d.shieldSaves,
    bestRocketRun: d.bestRocketRun,
    unlockedCount: d.unlocked.length,
  };
}

/** Tolerates partial / older payloads without throwing away what is valid. */
function migrate(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') return { ...INITIAL };
  const r = raw as Partial<SaveData>;
  const num = (v: unknown, fallback = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  const validIds = new Set(BIRDS.map(b => b.id));
  const unlocked = Array.isArray(r.unlocked)
    ? r.unlocked.filter(id => validIds.has(id))
    : [];
  if (!unlocked.includes(DEFAULT_BIRD)) unlocked.push(DEFAULT_BIRD);
  const selected =
    typeof r.selected === 'string' && unlocked.includes(r.selected)
      ? r.selected
      : DEFAULT_BIRD;
  const knownAchievements = new Set(ACHIEVEMENTS.map(a => a.id));

  return {
    version: SAVE_VERSION,
    bestScore: num(r.bestScore),
    stars: num(r.stars),
    totalStars: num(r.totalStars),
    totalPipes: num(r.totalPipes),
    totalRuns: num(r.totalRuns),
    bestStarsInRun: num(r.bestStarsInRun),
    powerupsUsed: num(r.powerupsUsed),
    shieldSaves: num(r.shieldSaves),
    bestRocketRun: num(r.bestRocketRun),
    unlocked,
    selected,
    achievements: Array.isArray(r.achievements)
      ? r.achievements.filter(id => knownAchievements.has(id))
      : [],
    settings: {
      sound: r.settings?.sound !== false,
      music: r.settings?.music !== false,
      screenShake: r.settings?.screenShake !== false,
    },
  };
}

interface Store {
  ready: boolean;
  data: SaveData;
  stats: PlayerStats;
  /** Folds a finished run into the save and returns what the player earned. */
  commitRun: (result: RunResult) => RunOutcome;
  buyBird: (id: string) => boolean;
  /** Unlock a bird for free after the player watches a rewarded ad. */
  unlockBirdViaAd: (id: string) => boolean;
  selectBird: (id: string) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  resetProgress: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function GameStoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<SaveData>(INITIAL);

  // Writes are debounced and always reflect the newest state, so a burst of
  // updates at the end of a run costs one disk write instead of five.
  const pending = useRef<SaveData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {
      /* A failed write must never interrupt play; the run is still valid. */
    });
  }, []);

  const persist = useCallback(
    (next: SaveData) => {
      pending.current = next;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 300);
    },
    [flush],
  );

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => {
        if (!alive) return;
        if (raw) {
          try {
            setData(migrate(JSON.parse(raw)));
          } catch {
            setData({ ...INITIAL });
          }
        }
      })
      .catch(() => {
        /* First launch, or storage unavailable — defaults are fine. */
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => flush, [flush]);

  const apply = useCallback(
    (fn: (prev: SaveData) => SaveData) => {
      setData(prev => {
        const next = fn(prev);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  // `commitRun` has to return the outcome synchronously so the game-over
  // screen can render it immediately, hence the ref mirror of the state.
  const latest = useRef(data);
  latest.current = data;

  const commitRun = useCallback(
    (result: RunResult): RunOutcome => {
      const prev = latest.current;
      const previousBest = prev.bestScore;
      const isBest = result.score > previousBest;

      const merged: SaveData = {
        ...prev,
        bestScore: Math.max(prev.bestScore, result.score),
        stars: prev.stars + result.stars,
        totalStars: prev.totalStars + result.stars,
        totalPipes: prev.totalPipes + result.score,
        totalRuns: prev.totalRuns + 1,
        bestStarsInRun: Math.max(prev.bestStarsInRun, result.stars),
        powerupsUsed: prev.powerupsUsed + result.powerupsUsed,
        shieldSaves: prev.shieldSaves + result.shieldSaves,
        bestRocketRun: Math.max(prev.bestRocketRun, result.bestRocketRun),
      };

      // Achievements are evaluated against the *merged* stats so a run can
      // unlock several at once, and their rewards land in the same payout.
      const stats = statsOf(merged);
      const already = new Set(merged.achievements);
      const newlyUnlocked: string[] = [];
      let reward = 0;
      for (const a of ACHIEVEMENTS) {
        if (already.has(a.id) || !isEarned(a, stats)) continue;
        newlyUnlocked.push(a.id);
        reward += a.reward;
      }

      const next: SaveData = {
        ...merged,
        achievements: [...merged.achievements, ...newlyUnlocked],
        stars: merged.stars + reward,
        totalStars: merged.totalStars + reward,
      };

      latest.current = next;
      setData(next);
      persist(next);

      return {
        isBest,
        previousBest,
        starsEarned: result.stars,
        unlockedAchievements: newlyUnlocked,
        achievementReward: reward,
      };
    },
    [persist],
  );

  const buyBird = useCallback(
    (id: string) => {
      const prev = latest.current;
      const bird = BIRDS.find(b => b.id === id);
      if (!bird || prev.unlocked.includes(id) || prev.stars < bird.cost) {
        return false;
      }
      const next: SaveData = {
        ...prev,
        stars: prev.stars - bird.cost,
        unlocked: [...prev.unlocked, id],
        selected: id,
      };
      latest.current = next;
      setData(next);
      persist(next);
      return true;
    },
    [persist],
  );

  const unlockBirdViaAd = useCallback(
    (id: string) => {
      const prev = latest.current;
      const bird = BIRDS.find(b => b.id === id);
      if (!bird || prev.unlocked.includes(id)) {
        return false;
      }
      const next: SaveData = {
        ...prev,
        unlocked: [...prev.unlocked, id],
        selected: id,
      };
      latest.current = next;
      setData(next);
      persist(next);
      return true;
    },
    [persist],
  );

  const selectBird = useCallback(
    (id: string) => {
      apply(prev =>
        prev.unlocked.includes(id) && prev.selected !== id
          ? { ...prev, selected: id }
          : prev,
      );
    },
    [apply],
  );

  const setSetting = useCallback(
    <K extends keyof Settings>(key: K, value: Settings[K]) => {
      apply(prev => ({ ...prev, settings: { ...prev.settings, [key]: value } }));
    },
    [apply],
  );

  const resetProgress = useCallback(() => {
    const next: SaveData = {
      ...INITIAL,
      settings: { ...latest.current.settings },
    };
    latest.current = next;
    setData(next);
    persist(next);
  }, [persist]);

  const value = useMemo<Store>(
    () => ({
      ready,
      data,
      stats: statsOf(data),
      commitRun,
      buyBird,
      unlockBirdViaAd,
      selectBird,
      setSetting,
      resetProgress,
    }),
    [
      ready,
      data,
      commitRun,
      buyBird,
      unlockBirdViaAd,
      selectBird,
      setSetting,
      resetProgress,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <GameStoreProvider>');
  return ctx;
}
