import type { PlayerStats } from '../state/types';

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  /** Star payout, granted once, the first time the achievement is met. */
  reward: number;
  /** Current progress towards `goal`, used for the progress bar. */
  progress: (s: PlayerStats) => number;
  goal: number;
  tier: 'bronze' | 'silver' | 'gold';
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-flight',
    title: 'First Flight',
    desc: 'Clear your first obstacle.',
    reward: 10,
    progress: s => s.bestScore,
    goal: 1,
    tier: 'bronze',
  },
  {
    id: 'bronze-wing',
    title: 'Bronze Wing',
    desc: 'Reach a score of 10.',
    reward: 25,
    progress: s => s.bestScore,
    goal: 10,
    tier: 'bronze',
  },
  {
    id: 'silver-wing',
    title: 'Silver Wing',
    desc: 'Reach a score of 25.',
    reward: 60,
    progress: s => s.bestScore,
    goal: 25,
    tier: 'silver',
  },
  {
    id: 'gold-wing',
    title: 'Golden Wing',
    desc: 'Reach a score of 50.',
    reward: 150,
    progress: s => s.bestScore,
    goal: 50,
    tier: 'gold',
  },
  {
    id: 'legend',
    title: 'Jungle Legend',
    desc: 'Reach a score of 100.',
    reward: 400,
    progress: s => s.bestScore,
    goal: 100,
    tier: 'gold',
  },
  {
    id: 'collector',
    title: 'Star Collector',
    desc: 'Collect 100 stars in total.',
    reward: 25,
    progress: s => s.totalStars,
    goal: 100,
    tier: 'bronze',
  },
  {
    id: 'hoarder',
    title: 'Star Hoarder',
    desc: 'Collect 1,000 stars in total.',
    reward: 120,
    progress: s => s.totalStars,
    goal: 1000,
    tier: 'silver',
  },
  {
    id: 'treasure',
    title: 'Treasure Run',
    desc: 'Collect 15 stars in a single run.',
    reward: 50,
    progress: s => s.bestStarsInRun,
    goal: 15,
    tier: 'silver',
  },
  {
    id: 'persistent',
    title: 'Never Give Up',
    desc: 'Play 25 runs.',
    reward: 40,
    progress: s => s.totalRuns,
    goal: 25,
    tier: 'bronze',
  },
  {
    id: 'marathon',
    title: 'Marathon Flyer',
    desc: 'Clear 500 obstacles in total.',
    reward: 130,
    progress: s => s.totalPipes,
    goal: 500,
    tier: 'gold',
  },
  {
    id: 'powered',
    title: 'Fully Charged',
    desc: 'Use 10 power-ups.',
    reward: 45,
    progress: s => s.powerupsUsed,
    goal: 10,
    tier: 'bronze',
  },
  {
    id: 'shielded',
    title: 'Close Call',
    desc: 'Survive 3 hits with a shield.',
    reward: 35,
    progress: s => s.shieldSaves,
    goal: 3,
    tier: 'silver',
  },
  {
    id: 'rocketeer',
    title: 'Rocketeer',
    desc: 'Blast through 5 obstacles on one rocket.',
    reward: 70,
    progress: s => s.bestRocketRun,
    goal: 5,
    tier: 'silver',
  },
  {
    id: 'flock',
    title: 'Full Flock',
    desc: 'Unlock every bird.',
    reward: 250,
    progress: s => s.unlockedCount,
    goal: 6,
    tier: 'gold',
  },
];

export function isEarned(a: Achievement, stats: PlayerStats): boolean {
  return a.progress(stats) >= a.goal;
}
