import { makeMutable, type SharedValue } from 'react-native-reanimated';

import {
  PARTICLE_POOL,
  PIPE_COUNT,
  POWERUP_POOL,
  STAR_POOL,
} from './config';

type SV = SharedValue<number>;

/**
 * The whole world is held in scalar shared values.
 *
 * Scalars specifically — not objects or arrays inside a shared value. Every
 * field can then be read and written from the UI thread with no allocation and
 * no structural sharing, which is what keeps the frame callback allocation-free
 * and lets Skia subscribe to exactly the values a given node depends on.
 */

export interface Pipe {
  /** Left edge, in screen pixels. */
  x: SV;
  gapTop: SV;
  gapH: SV;
  /** 1 once this pipe has been counted towards the score. */
  scored: SV;
  /** 0 = intact, ramps to 1 as a rocket-smashed pipe fades out. */
  broken: SV;
  /** Monotonic spawn index, used to space power-ups out. */
  index: SV;
}

export interface Collectible {
  x: SV;
  y: SV;
  /** 0 = free slot, 1 = live. */
  active: SV;
  /** For power-ups: the PowerUp kind. Unused for stars. */
  kind: SV;
  /** Free-running phase for the idle bob / spin. */
  phase: SV;
  /** 0..1 pickup animation; the slot stays rendered while it plays out. */
  collected: SV;
}

export interface Particle {
  x: SV;
  y: SV;
  vx: SV;
  vy: SV;
  /** Seconds remaining. */
  life: SV;
  maxLife: SV;
  size: SV;
  rot: SV;
  spin: SV;
}

export interface ParticlePool {
  items: Particle[];
  /** Round-robin cursor; oldest particle is recycled when the pool is full. */
  cursor: SV;
}

export interface World {
  /* flow */
  phase: SV;
  paused: SV;
  /** Seconds elapsed in the current run, after time scaling. */
  clock: SV;
  /** Free-running real-time clock, used for idle animation while paused. */
  realClock: SV;

  /* bird */
  birdY: SV;
  birdV: SV;
  birdRot: SV;
  wingPhase: SV;
  wingBoost: SV;
  /** 0..1, squash-and-stretch driven by vertical speed. */
  stretch: SV;

  /* world scroll */
  scroll: SV;
  speed: SV;
  timeScale: SV;
  timeScaleTarget: SV;

  /* score */
  score: SV;
  stars: SV;

  /* power-ups */
  shield: SV;
  invuln: SV;
  slowT: SV;
  magnetT: SV;
  rocketT: SV;
  rocketPipes: SV;

  /* run stats */
  shieldSaves: SV;
  powerupsUsed: SV;
  bestRocketRun: SV;

  /* fx */
  flash: SV;
  /** Screen-shake amplitude in pixels; decays to zero. */
  shake: SV;
  vignette: SV;
  /** Kind of the power-up to announce, and how long the banner has left. */
  banner: SV;
  bannerT: SV;

  /* rng */
  seed: SV;

  /* pools */
  pipes: Pipe[];
  starsPool: Collectible[];
  powerups: Collectible[];
  debris: ParticlePool;
  sparkles: ParticlePool;
  feathers: ParticlePool;

  /** X of the right-most pipe, so recycling never has to scan the pool. */
  lastPipeX: SV;
  lastGapTop: SV;
  pipeCounter: SV;
  lastPowerupPipe: SV;
}

const m = (v: number) => makeMutable(v);

function makePipe(): Pipe {
  return {
    x: m(0),
    gapTop: m(0),
    gapH: m(0),
    scored: m(0),
    broken: m(0),
    index: m(0),
  };
}

function makeCollectible(): Collectible {
  return {
    x: m(0),
    y: m(0),
    active: m(0),
    kind: m(0),
    phase: m(0),
    collected: m(0),
  };
}

function makeParticlePool(size: number): ParticlePool {
  const items: Particle[] = [];
  for (let i = 0; i < size; i++) {
    items.push({
      x: m(0),
      y: m(0),
      vx: m(0),
      vy: m(0),
      life: m(0),
      maxLife: m(1),
      size: m(1),
      rot: m(0),
      spin: m(0),
    });
  }
  return { items, cursor: m(0) };
}

export function createWorld(): World {
  return {
    phase: m(0),
    paused: m(0),
    clock: m(0),
    realClock: m(0),

    birdY: m(0),
    birdV: m(0),
    birdRot: m(0),
    wingPhase: m(0),
    wingBoost: m(0),
    stretch: m(0),

    scroll: m(0),
    speed: m(0),
    timeScale: m(1),
    timeScaleTarget: m(1),

    score: m(0),
    stars: m(0),

    shield: m(0),
    invuln: m(0),
    slowT: m(0),
    magnetT: m(0),
    rocketT: m(0),
    rocketPipes: m(0),

    shieldSaves: m(0),
    powerupsUsed: m(0),
    bestRocketRun: m(0),

    flash: m(0),
    shake: m(0),
    vignette: m(0),
    banner: m(0),
    bannerT: m(0),

    seed: m(0x2f6f58),

    pipes: Array.from({ length: PIPE_COUNT }, makePipe),
    starsPool: Array.from({ length: STAR_POOL }, makeCollectible),
    powerups: Array.from({ length: POWERUP_POOL }, makeCollectible),
    debris: makeParticlePool(Math.round(PARTICLE_POOL * 0.4)),
    sparkles: makeParticlePool(Math.round(PARTICLE_POOL * 0.4)),
    feathers: makeParticlePool(Math.round(PARTICLE_POOL * 0.2)),

    lastPipeX: m(0),
    lastGapTop: m(0),
    pipeCounter: m(0),
    lastPowerupPipe: m(-99),
  };
}
