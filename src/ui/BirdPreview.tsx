import { Canvas, Group } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';

import type { BirdSkin } from '../data/birds';
import { BirdSprite, useIdleWing } from '../game/render/BirdSprite';

/**
 * A single bird flapping in place, for menus and previews. Each instance owns
 * its own idle animation, so previews stay alive without the game loop.
 */
export const BirdPreview = React.memo(function BirdPreviewBase({
  skin,
  size,
  box,
  amplitude = 0.55,
  periodMs = 620,
}: {
  skin: BirdSkin;
  /** Bird width. */
  size: number;
  /** Canvas edge length; should comfortably exceed `size`. */
  box: number;
  amplitude?: number;
  periodMs?: number;
}) {
  const wing = useIdleWing(amplitude, periodMs);
  const center = useMemo(
    () => [{ translateX: box / 2 }, { translateY: box / 2 }],
    [box],
  );
  const style = useMemo(() => ({ width: box, height: box }), [box]);

  return (
    <Canvas style={style}>
      <Group transform={center}>
        <BirdSprite skin={skin} size={size} wingAngle={wing} />
      </Group>
    </Canvas>
  );
});
