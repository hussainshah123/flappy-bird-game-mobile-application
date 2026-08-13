export interface Settings {
  sound: boolean;
  music: boolean;
  screenShake: boolean;
}

export interface SaveData {
  version: number;
  bestScore: number;
  /** Spendable balance. */
  stars: number;
  /** Lifetime collected, never spent down — drives achievements. */
  totalStars: number;
  totalPipes: number;
  totalRuns: number;
  bestStarsInRun: number;
  powerupsUsed: number;
  shieldSaves: number;
  bestRocketRun: number;
  unlocked: string[];
  selected: string;
  achievements: string[];
  settings: Settings;
}

/** Flattened view of `SaveData` that achievement predicates read. */
export interface PlayerStats {
  bestScore: number;
  totalStars: number;
  totalPipes: number;
  totalRuns: number;
  bestStarsInRun: number;
  powerupsUsed: number;
  shieldSaves: number;
  bestRocketRun: number;
  unlockedCount: number;
}

/** Everything a single run reports back when it ends. */
export interface RunResult {
  score: number;
  stars: number;
  shieldSaves: number;
  powerupsUsed: number;
  bestRocketRun: number;
}

export interface RunOutcome {
  isBest: boolean;
  previousBest: number;
  starsEarned: number;
  /** Achievements newly unlocked by this run, in display order. */
  unlockedAchievements: string[];
  achievementReward: number;
}
