import { useCallback, useEffect, useMemo, useRef } from 'react';
import { runOnJS, runOnUI, useFrameCallback } from 'react-native-reanimated';

import { playSfx } from '../audio/SoundManager';
import type { RunResult } from '../state/types';
import { SCREEN_W, sf } from '../theme/theme';
import {
  BIRD_X,
  FLAP_V,
  GAP_MARGIN_BOTTOM,
  GAP_MARGIN_TOP,
  GAP_MAX_STEP,
  GAP_START,
  GRAVITY,
  HIT_RX,
  HIT_RY,
  MAGNET_PULL,
  MAGNET_RADIUS,
  MAGNET_DURATION,
  MAX_FALL,
  MAX_RISE,
  PIPE_LEAD_IN,
  PIPE_SPACING,
  PIPE_W,
  POWERUP_CHANCE,
  POWERUP_FIRST_PIPE,
  POWERUP_MIN_SPACING,
  POWERUP_PICKUP_R,
  PLAY_H,
  Phase,
  PowerUp,
  ROCKET_DURATION,
  ROCKET_HOLD_Y,
  ROCKET_LERP,
  ROCKET_SPEED_MULT,
  ROT_DOWN,
  ROT_FALL_REF,
  ROT_LERP,
  ROT_UP,
  SHIELD_INVULN,
  SLOW_DURATION,
  SLOW_FACTOR,
  SPEED_START,
  STAR_PICKUP_R,
  STAR_RUN,
  STAR_RUN_GAP,
  START_Y,
  gapAt,
  speedAt,
} from './config';
import {
  createWorld,
  type Collectible,
  type Pipe,
  type World,
} from './entities';
import {
  clamp,
  clearParticles,
  damp,
  ellipseHitsRect,
  emit,
  lerp,
  rand,
  randRange,
  stepParticles,
} from './physics';

/* ---------------------------------------------------------------- helpers */

function freeSlot(pool: Collectible[]): number {
  'worklet';
  for (let i = 0; i < pool.length; i++) {
    if (pool[i].active.value === 0) return i;
  }
  return -1;
}

/**
 * Position a recycled pipe at `x` and decide what floats in front of it.
 *
 * Gap height comes from the current score, and the gap centre may only move
 * `GAP_MAX_STEP` from the previous one — an unconstrained random gap produces
 * jumps no player can physically make.
 */
function placePipe(w: World, p: Pipe, x: number) {
  'worklet';
  const gapH = gapAt(w.score.value);
  const minTop = GAP_MARGIN_TOP;
  const maxTop = PLAY_H - GAP_MARGIN_BOTTOM - gapH;
  const prevTop = w.lastGapTop.value;

  let top = prevTop + randRange(w.seed, -GAP_MAX_STEP, GAP_MAX_STEP);
  top = clamp(top, minTop, maxTop);

  p.x.value = x;
  p.gapTop.value = top;
  p.gapH.value = gapH;
  p.scored.value = 0;
  p.broken.value = 0;

  const idx = w.pipeCounter.value;
  p.index.value = idx;
  w.pipeCounter.value = idx + 1;

  const prevCenter = prevTop + gapH * 0.5;
  const centerY = top + gapH * 0.5;

  let placedPower = false;
  if (
    idx >= POWERUP_FIRST_PIPE &&
    idx - w.lastPowerupPipe.value >= POWERUP_MIN_SPACING &&
    rand(w.seed) < POWERUP_CHANCE
  ) {
    const slot = freeSlot(w.powerups);
    if (slot >= 0) {
      const c = w.powerups[slot];
      const r = rand(w.seed);
      c.kind.value =
        r < 0.34
          ? PowerUp.Shield
          : r < 0.6
          ? PowerUp.Slow
          : r < 0.84
          ? PowerUp.Magnet
          : PowerUp.Rocket;
      c.x.value = x + PIPE_W * 0.5;
      c.y.value = centerY;
      c.phase.value = rand(w.seed) * 6.283;
      c.collected.value = 0;
      c.active.value = 1;
      w.lastPowerupPipe.value = idx;
      placedPower = true;
    }
  }

  // Stars ride the open air between two pipes, on a shallow arc that traces
  // the line a player would fly anyway.
  if (!placedPower || rand(w.seed) < 0.5) {
    const runX = x - PIPE_SPACING * 0.5;
    const bow = sf(20);
    for (let i = 0; i < STAR_RUN; i++) {
      const slot = freeSlot(w.starsPool);
      if (slot < 0) break;
      const t = (i + 1) / (STAR_RUN + 1);
      const c = w.starsPool[slot];
      c.x.value = runX + (i - (STAR_RUN - 1) * 0.5) * STAR_RUN_GAP;
      c.y.value = clamp(
        lerp(prevCenter, centerY, t) - Math.sin(t * Math.PI) * bow,
        GAP_MARGIN_TOP * 0.7,
        PLAY_H - sf(44),
      );
      c.kind.value = 0;
      c.phase.value = i * 0.7;
      c.collected.value = 0;
      c.active.value = 1;
    }
  }

  w.lastGapTop.value = top;
  w.lastPipeX.value = x;
}

function resetWorld(w: World) {
  'worklet';
  w.phase.value = Phase.Ready;
  w.paused.value = 0;
  w.clock.value = 0;

  w.birdY.value = START_Y;
  w.birdV.value = 0;
  w.birdRot.value = 0;
  w.stretch.value = 0;

  w.scroll.value = 0;
  w.speed.value = SPEED_START;
  w.timeScale.value = 1;
  w.timeScaleTarget.value = 1;

  w.score.value = 0;
  w.stars.value = 0;

  w.shield.value = 0;
  w.invuln.value = 0;
  w.slowT.value = 0;
  w.magnetT.value = 0;
  w.rocketT.value = 0;
  w.rocketPipes.value = 0;

  w.shieldSaves.value = 0;
  w.powerupsUsed.value = 0;
  w.bestRocketRun.value = 0;

  w.flash.value = 0;
  w.shake.value = 0;
  w.vignette.value = 0;
  w.banner.value = 0;
  w.bannerT.value = 0;

  w.pipeCounter.value = 0;
  w.lastPowerupPipe.value = -99;
  w.lastGapTop.value = (PLAY_H - GAP_START) * 0.5;

  for (let i = 0; i < w.starsPool.length; i++) {
    w.starsPool[i].active.value = 0;
    w.starsPool[i].collected.value = 0;
  }
  for (let i = 0; i < w.powerups.length; i++) {
    w.powerups[i].active.value = 0;
    w.powerups[i].collected.value = 0;
  }
  clearParticles(w.debris);
  clearParticles(w.sparkles);
  clearParticles(w.feathers);

  let x = SCREEN_W + PIPE_LEAD_IN;
  for (let i = 0; i < w.pipes.length; i++) {
    placePipe(w, w.pipes[i], x);
    x += PIPE_SPACING;
  }
}

/* ------------------------------------------------------------------- hook */

export interface GameEngine {
  world: World;
  /** Worklet — safe to call straight from a gesture handler on the UI thread. */
  flap: () => void;
  restart: () => void;
  setPaused: (paused: boolean) => void;
}

export function useGameEngine(onGameOver: (r: RunResult) => void): GameEngine {
  const world = useMemo(() => createWorld(), []);

  // The frame callback closes over `finish` once. Routing through a ref keeps
  // the worklet stable across re-renders of the screen above it.
  const overRef = useRef(onGameOver);
  overRef.current = onGameOver;

  const finish = useCallback(
    (
      score: number,
      stars: number,
      shieldSaves: number,
      powerupsUsed: number,
      bestRocketRun: number,
    ) => {
      overRef.current({
        score,
        stars,
        shieldSaves,
        powerupsUsed,
        bestRocketRun,
      });
    },
    [],
  );

  useEffect(() => {
    runOnUI(resetWorld)(world);
  }, [world]);

  useFrameCallback(frame => {
    'worklet';
    const w = world;
    const rawDt = clamp((frame.timeSincePreviousFrame ?? 16.7) / 1000, 0, 0.05);
    w.realClock.value += rawDt;

    // Wings keep beating in every phase, including on the menus.
    w.wingBoost.value = Math.max(0, w.wingBoost.value - rawDt * 3.4);
    w.wingPhase.value =
      (w.wingPhase.value + rawDt * (5.5 + w.wingBoost.value * 13)) % 1000;

    if (w.paused.value === 1) return;

    if (w.flash.value > 0) {
      w.flash.value = Math.max(0, w.flash.value - rawDt * 3.4);
    }
    if (w.shake.value > 0) {
      w.shake.value = Math.max(0, w.shake.value - rawDt * sf(70));
    }
    if (w.bannerT.value > 0) {
      w.bannerT.value = Math.max(0, w.bannerT.value - rawDt);
    }

    const phase = w.phase.value;

    /* ------------------------------------------------------------- ready */
    if (phase === Phase.Ready) {
      // Scenery keeps drifting so the title screen never looks frozen.
      w.scroll.value += SPEED_START * 0.35 * rawDt;
      const t = w.realClock.value * 2.6;
      w.birdY.value = START_Y + Math.sin(t) * sf(9);
      w.birdV.value = Math.cos(t) * sf(9) * 2.6;
      w.birdRot.value = damp(w.birdRot.value, Math.cos(t) * 0.1, 9, rawDt);
      w.stretch.value = 0;
      return;
    }

    /* ------------------------------------------------------------- dying */
    if (phase === Phase.Dying) {
      w.birdV.value = Math.min(MAX_FALL, w.birdV.value + GRAVITY * rawDt);
      w.birdY.value += w.birdV.value * rawDt;
      w.birdRot.value = damp(w.birdRot.value, ROT_DOWN, 5.5, rawDt);
      stepParticles(w.debris, rawDt, 0, 1);
      stepParticles(w.sparkles, rawDt, 0, 0.25);
      stepParticles(w.feathers, rawDt, 0, 0.45);

      if (w.birdY.value + HIT_RY >= PLAY_H) {
        w.birdY.value = PLAY_H - HIT_RY;
        w.birdV.value = 0;
        w.phase.value = Phase.Over;
        w.shake.value = sf(9);
        for (let i = 0; i < 8; i++) {
          emit(
            w.debris,
            BIRD_X + randRange(w.seed, -sf(14), sf(14)),
            PLAY_H - sf(4),
            randRange(w.seed, -sf(140), sf(140)),
            randRange(w.seed, -sf(200), -sf(60)),
            0.5,
            randRange(w.seed, sf(2), sf(4.5)),
            randRange(w.seed, -8, 8),
          );
        }
        runOnJS(finish)(
          w.score.value,
          w.stars.value,
          w.shieldSaves.value,
          w.powerupsUsed.value,
          Math.max(w.bestRocketRun.value, w.rocketPipes.value),
        );
      }
      return;
    }

    /* -------------------------------------------------------------- over */
    if (phase === Phase.Over) {
      stepParticles(w.debris, rawDt, 0, 1);
      stepParticles(w.sparkles, rawDt, 0, 0.25);
      stepParticles(w.feathers, rawDt, 0, 0.45);
      return;
    }

    /* ----------------------------------------------------------- playing */

    // Power-up clocks tick in real time; slow-motion must not extend itself.
    if (w.slowT.value > 0) w.slowT.value = Math.max(0, w.slowT.value - rawDt);
    if (w.magnetT.value > 0) {
      w.magnetT.value = Math.max(0, w.magnetT.value - rawDt);
    }
    if (w.invuln.value > 0) {
      w.invuln.value = Math.max(0, w.invuln.value - rawDt);
    }

    const rocketOn = w.rocketT.value > 0;
    if (rocketOn) {
      w.rocketT.value = Math.max(0, w.rocketT.value - rawDt);
      if (w.rocketT.value === 0) {
        w.bestRocketRun.value = Math.max(
          w.bestRocketRun.value,
          w.rocketPipes.value,
        );
        w.rocketPipes.value = 0;
        w.birdV.value = FLAP_V * 0.4;
      }
    }

    w.timeScale.value = damp(
      w.timeScale.value,
      w.slowT.value > 0 ? SLOW_FACTOR : 1,
      8,
      rawDt,
    );

    const dt = rawDt * w.timeScale.value;
    w.clock.value += dt;

    const worldSpeed = speedAt(w.score.value) * (rocketOn ? ROCKET_SPEED_MULT : 1);
    w.speed.value = worldSpeed;
    const dx = worldSpeed * dt;
    w.scroll.value += dx;

    /* bird ---------------------------------------------------------------- */
    if (rocketOn) {
      w.birdY.value = damp(w.birdY.value, ROCKET_HOLD_Y, ROCKET_LERP, rawDt);
      w.birdV.value = 0;
      w.birdRot.value = damp(w.birdRot.value, -0.16, 10, rawDt);
      w.stretch.value = -0.5;
      // Flame trail.
      if (rand(w.seed) < 0.85) {
        emit(
          w.sparkles,
          BIRD_X - sf(22),
          w.birdY.value + randRange(w.seed, -sf(5), sf(5)),
          randRange(w.seed, -sf(220), -sf(120)),
          randRange(w.seed, -sf(30), sf(30)),
          0.34,
          randRange(w.seed, sf(2.5), sf(5)),
          0,
        );
      }
    } else {
      w.birdV.value = clamp(
        w.birdV.value + GRAVITY * dt,
        MAX_RISE,
        MAX_FALL,
      );
      w.birdY.value += w.birdV.value * dt;
      const target =
        w.birdV.value < 0
          ? ROT_UP * clamp(w.birdV.value / MAX_RISE, 0, 1)
          : ROT_DOWN * clamp(w.birdV.value / ROT_FALL_REF, 0, 1);
      w.birdRot.value = damp(w.birdRot.value, target, ROT_LERP, rawDt);
      w.stretch.value = clamp(w.birdV.value / MAX_FALL, -1, 1);
    }

    /* death, declared before use by the collision loop below ------------- */
    const die = () => {
      w.phase.value = Phase.Dying;
      w.birdV.value = FLAP_V * 0.34;
      w.flash.value = 0.85;
      w.shake.value = sf(15);
      w.vignette.value = 1;
      w.slowT.value = 0;
      w.magnetT.value = 0;
      w.rocketT.value = 0;
      for (let i = 0; i < 7; i++) {
        emit(
          w.feathers,
          BIRD_X + randRange(w.seed, -sf(12), sf(12)),
          w.birdY.value + randRange(w.seed, -sf(10), sf(10)),
          randRange(w.seed, -sf(180), sf(120)),
          randRange(w.seed, -sf(260), -sf(40)),
          0.9,
          randRange(w.seed, sf(4), sf(7)),
          randRange(w.seed, -6, 6),
        );
      }
      runOnJS(playSfx)('hit');
      runOnJS(playSfx)('fall');
    };

    /* screen bounds ------------------------------------------------------- */
    if (!rocketOn && w.birdY.value + HIT_RY >= PLAY_H) {
      w.birdY.value = PLAY_H - HIT_RY;
      die();
      return;
    }
    if (rocketOn) {
      w.birdY.value = clamp(w.birdY.value, sf(20), PLAY_H - HIT_RY - sf(4));
    } else if (w.birdY.value <= 0) {
      // The ceiling is lethal, but only once the bird's centre clears the top
      // edge — clipping the very top of a flap should not end a run.
      w.birdY.value = 0;
      die();
      return;
    }

    /* pipes --------------------------------------------------------------- */
    const pipes = w.pipes;
    for (let i = 0; i < pipes.length; i++) {
      const p = pipes[i];
      p.x.value -= dx;

      if (p.broken.value > 0 && p.broken.value < 1) {
        p.broken.value = Math.min(1, p.broken.value + rawDt * 2.6);
      }

      const overlapsBird =
        p.x.value < BIRD_X + HIT_RX && p.x.value + PIPE_W > BIRD_X - HIT_RX;

      if (p.scored.value === 0 && p.x.value + PIPE_W < BIRD_X - HIT_RX) {
        p.scored.value = 1;
        w.score.value += 1;
        if (rocketOn) w.rocketPipes.value += 1;
        runOnJS(playSfx)('score');
      }

      if (rocketOn && p.broken.value === 0 && overlapsBird) {
        p.broken.value = 0.001;
        w.shake.value = Math.max(w.shake.value, sf(8));
        for (let k = 0; k < 6; k++) {
          emit(
            w.debris,
            p.x.value + randRange(w.seed, 0, PIPE_W),
            w.birdY.value + randRange(w.seed, -sf(60), sf(60)),
            randRange(w.seed, -sf(60), sf(320)),
            randRange(w.seed, -sf(260), sf(160)),
            0.7,
            randRange(w.seed, sf(3), sf(7)),
            randRange(w.seed, -9, 9),
          );
        }
        runOnJS(playSfx)('hit');
      }

      if (
        !rocketOn &&
        w.invuln.value <= 0 &&
        p.broken.value === 0 &&
        overlapsBird
      ) {
        const bottomY = p.gapTop.value + p.gapH.value;
        const hit =
          ellipseHitsRect(
            BIRD_X,
            w.birdY.value,
            HIT_RX,
            HIT_RY,
            p.x.value,
            -PLAY_H,
            PIPE_W,
            PLAY_H + p.gapTop.value,
          ) ||
          ellipseHitsRect(
            BIRD_X,
            w.birdY.value,
            HIT_RX,
            HIT_RY,
            p.x.value,
            bottomY,
            PIPE_W,
            PLAY_H - bottomY + sf(20),
          );

        if (hit) {
          if (w.shield.value > 0) {
            w.shield.value = 0;
            w.invuln.value = SHIELD_INVULN;
            w.shieldSaves.value += 1;
            w.flash.value = 0.45;
            w.shake.value = sf(9);
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * 6.283;
              emit(
                w.sparkles,
                BIRD_X + Math.cos(a) * sf(20),
                w.birdY.value + Math.sin(a) * sf(20),
                Math.cos(a) * sf(200),
                Math.sin(a) * sf(200),
                0.5,
                sf(4),
                0,
              );
            }
            runOnJS(playSfx)('shield');
          } else {
            die();
            return;
          }
        }
      }

      if (p.x.value + PIPE_W < -sf(10)) {
        placePipe(w, p, w.lastPipeX.value + PIPE_SPACING);
      }
    }

    /* stars --------------------------------------------------------------- */
    const magnetOn = w.magnetT.value > 0;
    const starsPool = w.starsPool;
    for (let i = 0; i < starsPool.length; i++) {
      const c = starsPool[i];
      if (c.active.value === 0) continue;
      c.x.value -= dx;
      c.phase.value += rawDt * 3.2;

      if (c.collected.value > 0) {
        c.collected.value += rawDt * 4.5;
        if (c.collected.value >= 1) {
          c.active.value = 0;
          c.collected.value = 0;
        }
        continue;
      }

      if (c.x.value < -sf(40)) {
        c.active.value = 0;
        continue;
      }

      let ddx = BIRD_X - c.x.value;
      let ddy = w.birdY.value - c.y.value;

      if (magnetOn) {
        const d = Math.sqrt(ddx * ddx + ddy * ddy);
        if (d < MAGNET_RADIUS && d > 0.001) {
          // Pull ramps up as the star gets closer, so it snaps in rather than
          // drifting alongside the bird.
          const pull = MAGNET_PULL * rawDt * (1.35 - d / MAGNET_RADIUS);
          c.x.value += (ddx / d) * pull;
          c.y.value += (ddy / d) * pull;
          ddx = BIRD_X - c.x.value;
          ddy = w.birdY.value - c.y.value;
        }
      }

      if (ddx * ddx + ddy * ddy < STAR_PICKUP_R * STAR_PICKUP_R) {
        c.collected.value = 0.001;
        w.stars.value += 1;
        for (let k = 0; k < 5; k++) {
          emit(
            w.sparkles,
            c.x.value,
            c.y.value,
            randRange(w.seed, -sf(150), sf(150)),
            randRange(w.seed, -sf(170), sf(40)),
            0.42,
            randRange(w.seed, sf(2), sf(4)),
            0,
          );
        }
        runOnJS(playSfx)('star');
      }
    }

    /* power-ups ------------------------------------------------------------ */
    const powerups = w.powerups;
    for (let i = 0; i < powerups.length; i++) {
      const c = powerups[i];
      if (c.active.value === 0) continue;
      c.x.value -= dx;
      c.phase.value += rawDt * 2.2;

      if (c.collected.value > 0) {
        c.collected.value += rawDt * 3.4;
        if (c.collected.value >= 1) {
          c.active.value = 0;
          c.collected.value = 0;
        }
        continue;
      }

      if (c.x.value < -sf(50)) {
        c.active.value = 0;
        continue;
      }

      const ddx = BIRD_X - c.x.value;
      const ddy = w.birdY.value - c.y.value;
      if (ddx * ddx + ddy * ddy > POWERUP_PICKUP_R * POWERUP_PICKUP_R) {
        continue;
      }

      c.collected.value = 0.001;
      w.powerupsUsed.value += 1;
      w.banner.value = c.kind.value;
      w.bannerT.value = 1.4;

      const kind = c.kind.value;
      if (kind === PowerUp.Shield) {
        w.shield.value = 1;
      } else if (kind === PowerUp.Slow) {
        w.slowT.value = SLOW_DURATION;
      } else if (kind === PowerUp.Magnet) {
        w.magnetT.value = MAGNET_DURATION;
      } else if (kind === PowerUp.Rocket) {
        w.rocketT.value = ROCKET_DURATION;
        w.rocketPipes.value = 0;
      }

      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * 6.283;
        emit(
          w.sparkles,
          c.x.value + Math.cos(a) * sf(12),
          c.y.value + Math.sin(a) * sf(12),
          Math.cos(a) * sf(240),
          Math.sin(a) * sf(240),
          0.55,
          randRange(w.seed, sf(2.5), sf(5)),
          0,
        );
      }
      runOnJS(playSfx)('power');
    }

    /* particles ------------------------------------------------------------ */
    stepParticles(w.debris, dt, dx, 1);
    stepParticles(w.sparkles, dt, dx, 0.22);
    stepParticles(w.feathers, dt, dx, 0.45);
  }, true);

  const flap = useCallback(() => {
    'worklet';
    const w = world;
    if (w.paused.value === 1) return;
    if (w.phase.value === Phase.Ready) {
      w.phase.value = Phase.Playing;
      w.birdV.value = FLAP_V;
      w.wingBoost.value = 1;
      return;
    }
    if (w.phase.value !== Phase.Playing) return;
    // The rocket flies itself; swallowing the tap avoids fighting the player.
    if (w.rocketT.value > 0) return;
    w.birdV.value = FLAP_V;
    w.wingBoost.value = 1;
  }, [world]);

  const restart = useCallback(() => {
    runOnUI(resetWorld)(world);
  }, [world]);

  const setPaused = useCallback(
    (paused: boolean) => {
      world.paused.value = paused ? 1 : 0;
    },
    [world],
  );

  return { world, flap, restart, setPaused };
}
