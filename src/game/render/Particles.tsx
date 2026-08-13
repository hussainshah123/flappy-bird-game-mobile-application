import { Circle, Group, Oval, Rect } from '@shopify/react-native-skia';
import React from 'react';
import { useDerivedValue } from 'react-native-reanimated';

import type { Particle, ParticlePool } from '../entities';

/**
 * Particles are drawn from a fixed pool with a fixed tint per pool, which keeps
 * every colour a compile-time constant — no animated paint objects, and no
 * string allocation on the UI thread.
 *
 * A dead particle scales to zero instead of unmounting, so the Skia node tree
 * is created once and never touched again.
 */

type Shape = 'square' | 'dot' | 'feather';

function ParticleNode({
  p,
  color,
  shape,
}: {
  p: Particle;
  color: string;
  shape: Shape;
}) {
  const transform = useDerivedValue(() => {
    if (p.life.value <= 0) return [{ scale: 0 }];
    return [
      { translateX: p.x.value },
      { translateY: p.y.value },
      { rotate: p.rot.value },
      { scale: p.size.value },
    ];
  });

  const opacity = useDerivedValue(() => {
    if (p.life.value <= 0) return 0;
    const t = p.life.value / p.maxLife.value;
    // Hold full opacity, then fade over the last 55% of the lifetime.
    return t > 0.55 ? 1 : t / 0.55;
  });

  return (
    <Group transform={transform} opacity={opacity}>
      {shape === 'square' ? (
        <Rect x={-1} y={-1} width={2} height={2} color={color} />
      ) : shape === 'feather' ? (
        <Oval x={-1.5} y={-0.7} width={3} height={1.4} color={color} />
      ) : (
        <Circle cx={0} cy={0} r={1} color={color} />
      )}
    </Group>
  );
}

export const ParticleField = React.memo(function ParticleFieldBase({
  pool,
  color,
  shape,
}: {
  pool: ParticlePool;
  color: string;
  shape: Shape;
}) {
  return (
    <>
      {pool.items.map((p, i) => (
        <ParticleNode key={i} p={p} color={color} shape={shape} />
      ))}
    </>
  );
});
