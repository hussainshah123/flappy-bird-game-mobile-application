import { SCREEN_H, SCREEN_W, sf } from '../theme/theme';

/* ------------------------------------------------------------------ world */

export const GROUND_H = sf(118);
/** Vertical band the bird may actually fly in. */
export const PLAY_H = SCREEN_H - GROUND_H;

export const HUD_SAFE_TOP = sf(96);

/* ------------------------------------------------------------------- bird */

export const BIRD_X = Math.min(SCREEN_W * 0.3, sf(150));
export const BIRD_W = sf(46);
export const BIRD_H = sf(34);

/**
 * The collision ellipse is deliberately smaller than the drawn bird. Players
 * read a near-miss as a miss, so a forgiving hitbox feels *more* accurate.
 */
export const HIT_RX = sf(16);
export const HIT_RY = sf(12.5);

export const START_Y = PLAY_H * 0.42;

/* ---------------------------------------------------------------- physics */

export const GRAVITY = sf(2350);
export const FLAP_V = sf(-620);
export const MAX_FALL = sf(980);
/** Cap on upward speed so held-down tapping cannot rocket off the top. */
export const MAX_RISE = sf(-720);

export const ROT_UP = -0.42; // rad, ~ -24deg
export const ROT_DOWN = 1.52; // rad, ~ 87deg
/** Velocity at which the bird reaches full nose-down rotation. */
export const ROT_FALL_REF = sf(760);
export const ROT_LERP = 11; // per second

/* --------------------------------------------------------------- obstacles */

export const PIPE_W = sf(72);
export const PIPE_SPACING = sf(248);
export const PIPE_COUNT = Math.ceil(SCREEN_W / PIPE_SPACING) + 2;
export const PIPE_LEAD_IN = sf(210);

export const GAP_START = sf(206);
export const GAP_MIN = sf(158);
/** Score at which gap and speed reach their hardest values. */
export const DIFFICULTY_PEAK = 45;

export const SPEED_START = sf(175);
export const SPEED_MAX = sf(255);

export const GAP_MARGIN_TOP = sf(84);
export const GAP_MARGIN_BOTTOM = sf(36);
/** Largest allowed vertical jump between two consecutive gaps. */
export const GAP_MAX_STEP = sf(168);

/* ------------------------------------------------------------ collectibles */

export const STAR_POOL = 12;
export const STAR_R = sf(13);
export const STAR_PICKUP_R = sf(26);
/** Stars spawn in short arcs of this many. */
export const STAR_RUN = 3;
export const STAR_RUN_GAP = sf(38);

export const POWERUP_POOL = 2;
export const POWERUP_R = sf(20);
export const POWERUP_PICKUP_R = sf(32);
/** Earliest pipe index that may carry a power-up, then one every N pipes at most. */
export const POWERUP_FIRST_PIPE = 4;
export const POWERUP_MIN_SPACING = 5;
export const POWERUP_CHANCE = 0.55;

/* ---------------------------------------------------------------- powerups */

export const PowerUp = {
  None: 0,
  Shield: 1,
  Slow: 2,
  Magnet: 3,
  Rocket: 4,
} as const;
export type PowerUpKind = (typeof PowerUp)[keyof typeof PowerUp];

export const SLOW_DURATION = 5.5;
export const SLOW_FACTOR = 0.55;
/** Seconds spent easing the time scale in and out of slow motion. */
export const SLOW_BLEND = 0.35;

export const MAGNET_DURATION = 8;
export const MAGNET_RADIUS = sf(165);
export const MAGNET_PULL = sf(560);

export const ROCKET_DURATION = 3.4;
export const ROCKET_SPEED_MULT = 1.85;
export const ROCKET_HOLD_Y = PLAY_H * 0.42;
export const ROCKET_LERP = 6;

/** Grace period after a shield absorbs a hit, so the player can fly clear. */
export const SHIELD_INVULN = 1.15;

/* --------------------------------------------------------------- particles */

export const PARTICLE_POOL = 30;
export const PARTICLE_GRAVITY = sf(1500);

/* -------------------------------------------------------------- parallax */

export const PARALLAX = {
  clouds: 0.12,
  mountains: 0.24,
  treesFar: 0.42,
  treesNear: 0.68,
  ground: 1,
} as const;

/* -------------------------------------------------------------- game flow */

export const Phase = {
  Ready: 0,
  Playing: 1,
  Dying: 2,
  Over: 3,
} as const;
export type PhaseKind = (typeof Phase)[keyof typeof Phase];

/** Reward paid out per pipe cleared, on top of collected stars. */
export const STARS_PER_PIPE = 0;
export const MILESTONES = [
  { score: 10, tier: 'bronze' as const },
  { score: 25, tier: 'silver' as const },
  { score: 50, tier: 'gold' as const },
];

/* ------------------------------------------------------------------ helpers */

/** 0 at score 0, 1 once the run has reached peak difficulty. */
export function difficultyAt(score: number): number {
  'worklet';
  const t = score / DIFFICULTY_PEAK;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

export function gapAt(score: number): number {
  'worklet';
  return GAP_START + (GAP_MIN - GAP_START) * difficultyAt(score);
}

export function speedAt(score: number): number {
  'worklet';
  return SPEED_START + (SPEED_MAX - SPEED_START) * difficultyAt(score);
}
