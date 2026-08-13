import {
  Canvas,
  Group,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';

import type { BirdSkin } from '../../data/birds';
import { SCREEN_H, SCREEN_W, colors } from '../../theme/theme';
import { BIRD_W, BIRD_X, PLAY_H } from '../config';
import type { World } from '../entities';
import { BirdSprite } from './BirdSprite';
import { Collectibles } from './Collectibles';
import { Obstacles } from './Obstacles';
import { ParticleField } from './Particles';
import { GroundLayer, Scenery } from './Scenery';

/**
 * The entire game world in one Skia canvas.
 *
 * Nothing in here re-renders during play: every moving value is a Reanimated
 * shared value read on the UI thread, so React is only involved when the bird
 * skin or the shake setting changes.
 */

interface Props {
  world: World;
  skin: BirdSkin;
  shakeEnabled: boolean;
}

export const GameCanvas = React.memo(function GameCanvasBase({
  world,
  skin,
  shakeEnabled,
}: Props) {
  // Shake is a deterministic Lissajous wobble rather than per-frame randomness,
  // which keeps it smooth instead of buzzy at high frame rates.
  const shakeTransform = useDerivedValue(() => {
    const a = shakeEnabled ? world.shake.value : 0;
    if (a <= 0) return STILL;
    const t = world.realClock.value;
    return [
      { translateX: Math.sin(t * 61) * a },
      { translateY: Math.cos(t * 47) * a * 0.8 },
    ];
  });

  const birdTransform = useDerivedValue(() => [
    { translateX: BIRD_X },
    { translateY: world.birdY.value },
    { rotate: world.birdRot.value },
    { scaleX: 1 + world.stretch.value * 0.07 },
    { scaleY: 1 - world.stretch.value * 0.09 },
  ]);

  const wingAngle = useDerivedValue(() => {
    // A slightly asymmetric curve: fast downstroke, slower recovery.
    const p = world.wingPhase.value * Math.PI * 2;
    return Math.sin(p) * 0.55 + Math.sin(p * 2) * 0.18;
  });

  const flashOpacity = useDerivedValue(() => world.flash.value * 0.85);
  const vignetteOpacity = useDerivedValue(() => world.vignette.value * 0.5);

  const trail = useMemo(() => skin.trail, [skin.trail]);

  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Group transform={shakeTransform}>
        <Scenery scroll={world.scroll} />

        <Obstacles pipes={world.pipes} />
        <Collectibles stars={world.starsPool} powerups={world.powerups} />

        <ParticleField pool={world.debris} color={colors.woodDark} shape="square" />
        <ParticleField pool={world.sparkles} color={colors.starShine} shape="dot" />

        <Group transform={birdTransform}>
          <BirdSprite
            skin={skin}
            size={BIRD_W}
            wingAngle={wingAngle}
            shield={world.shield}
            invuln={world.invuln}
          />
        </Group>

        <ParticleField pool={world.feathers} color={trail} shape="feather" />

        <GroundLayer scroll={world.scroll} />
      </Group>

      {/* Full-bleed hit flash. */}
      <Rect
        x={0}
        y={0}
        width={SCREEN_W}
        height={SCREEN_H}
        color="#FFFFFF"
        opacity={flashOpacity}
      />

      {/* Darkened corners once the run has ended. */}
      <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H} opacity={vignetteOpacity}>
        <RadialGradient
          c={vec(SCREEN_W / 2, PLAY_H / 2)}
          r={Math.max(SCREEN_W, SCREEN_H) * 0.72}
          colors={['rgba(10, 26, 18, 0)', 'rgba(10, 26, 18, 0.95)']}
          positions={[0.45, 1]}
        />
      </Rect>
    </Canvas>
  );
});

const STILL = [{ translateX: 0 }, { translateY: 0 }];
