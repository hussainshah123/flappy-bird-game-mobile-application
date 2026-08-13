import type { SharedValue } from 'react-native-reanimated';

import { PARTICLE_GRAVITY } from './config';
import type { ParticlePool } from './entities';

/**
 * Worklets shared by the engine. Every function here runs on the UI thread and
 * must stay allocation-free — no object literals, no array methods that build
 * intermediates.
 */

export function clamp(v: number, lo: number, hi: number): number {
  'worklet';
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

/**
 * Frame-rate independent exponential smoothing. `rate` is roughly "how many
 * times per second the remaining gap is closed", so the result is identical at
 * 60Hz and 120Hz — a plain `lerp(a, b, 0.1)` is not.
 */
export function damp(a: number, b: number, rate: number, dt: number): number {
  'worklet';
  return b + (a - b) * Math.exp(-rate * dt);
}

/** Deterministic LCG so a run is reproducible and no JS `Math.random` is needed. */
export function rand(seed: SharedValue<number>): number {
  'worklet';
  seed.value = (seed.value * 1664525 + 1013904223) % 4294967296;
  return seed.value / 4294967296;
}

export function randRange(
  seed: SharedValue<number>,
  lo: number,
  hi: number,
): number {
  'worklet';
  return lo + rand(seed) * (hi - lo);
}

/**
 * Axis-aligned ellipse against an axis-aligned rectangle.
 *
 * Clamping the centre into the rect gives the closest point on the rect; the
 * ellipse contains it when the normalised distance is under 1. Exact for the
 * face regions and a very slightly generous approximation at the corners,
 * which is the direction a hitbox should err anyway.
 */
export function ellipseHitsRect(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  'worklet';
  const nx = clamp(cx, x, x + w);
  const ny = clamp(cy, y, y + h);
  const dx = (cx - nx) / rx;
  const dy = (cy - ny) / ry;
  return dx * dx + dy * dy < 1;
}

/**
 * Emit one particle. The pool is a ring buffer: when every slot is live the
 * oldest is stolen, so a burst never allocates and never fails.
 */
export function emit(
  pool: ParticlePool,
  x: number,
  y: number,
  vx: number,
  vy: number,
  life: number,
  size: number,
  spin: number,
) {
  'worklet';
  const i = pool.cursor.value % pool.items.length;
  pool.cursor.value = i + 1;
  const p = pool.items[i];
  p.x.value = x;
  p.y.value = y;
  p.vx.value = vx;
  p.vy.value = vy;
  p.life.value = life;
  p.maxLife.value = life;
  p.size.value = size;
  p.rot.value = 0;
  p.spin.value = spin;
}

/**
 * Advance a particle pool. `scrollDelta` is how far the world moved this frame
 * so debris stays glued to the scenery instead of hanging in screen space.
 */
export function stepParticles(
  pool: ParticlePool,
  dt: number,
  scrollDelta: number,
  gravityScale: number,
) {
  'worklet';
  const items = pool.items;
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    if (p.life.value <= 0) continue;
    p.life.value -= dt;
    if (p.life.value <= 0) {
      p.life.value = 0;
      continue;
    }
    p.vy.value += PARTICLE_GRAVITY * gravityScale * dt;
    p.x.value += p.vx.value * dt - scrollDelta;
    p.y.value += p.vy.value * dt;
    p.rot.value += p.spin.value * dt;
  }
}

export function clearParticles(pool: ParticlePool) {
  'worklet';
  for (let i = 0; i < pool.items.length; i++) {
    pool.items[i].life.value = 0;
  }
  pool.cursor.value = 0;
}
