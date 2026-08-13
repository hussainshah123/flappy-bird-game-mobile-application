import {
  Circle,
  Group,
  LinearGradient,
  Oval,
  Path,
  Skia,
  vec,
  type SkPath,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { BirdSkin } from '../../data/birds';

/**
 * The bird is assembled from Skia primitives rather than a sprite sheet.
 *
 * Two reasons: the wing is a real rotating part, so the flap reads correctly at
 * any frame rate instead of stepping through three fixed poses, and a skin is
 * just a palette — six birds cost six colour tables, not six texture atlases.
 *
 * Geometry is authored in a unit box (-0.5..0.5 on both axes) and scaled by
 * `size`, so the same component serves the 46px in-game bird and the 120px
 * showcase bird on the selection screen.
 */

interface Geometry {
  body: SkPath;
  tail: SkPath;
  wing: SkPath;
  beakTop: SkPath;
  beakBottom: SkPath;
  crest: SkPath;
}

function buildGeometry(size: number): Geometry {
  const w = size;
  const h = size * 0.74;

  const tail = Skia.PathBuilder.Make()
    .moveTo(-w * 0.3, -h * 0.06)
    .lineTo(-w * 0.62, -h * 0.34)
    .lineTo(-w * 0.56, h * 0.02)
    .lineTo(-w * 0.64, h * 0.3)
    .lineTo(-w * 0.28, h * 0.16)
    .close()
    .detach();

  const body = Skia.Path.Oval(Skia.XYWHRect(-w * 0.5, -h * 0.5, w, h));

  // Wing: a rounded blade that hinges near the shoulder.
  const wing = Skia.PathBuilder.Make()
    .moveTo(0, 0)
    .quadTo(-w * 0.1, h * 0.42, -w * 0.34, h * 0.5)
    .quadTo(-w * 0.46, h * 0.34, -w * 0.36, h * 0.06)
    .quadTo(-w * 0.24, -h * 0.12, 0, 0)
    .close()
    .detach();

  const beakTop = Skia.PathBuilder.Make()
    .moveTo(w * 0.34, -h * 0.1)
    .lineTo(w * 0.68, -h * 0.02)
    .lineTo(w * 0.34, h * 0.06)
    .close()
    .detach();

  const beakBottom = Skia.PathBuilder.Make()
    .moveTo(w * 0.34, h * 0.04)
    .lineTo(w * 0.58, h * 0.07)
    .lineTo(w * 0.34, h * 0.18)
    .close()
    .detach();

  const crestBuilder = Skia.PathBuilder.Make();
  for (let i = 0; i < 3; i++) {
    const x = -w * 0.06 + i * w * 0.11;
    const lift = h * (0.42 + (i === 1 ? 0.16 : 0));
    crestBuilder
      .moveTo(x, -h * 0.36)
      .quadTo(
        x - w * 0.04,
        -h * 0.36 - lift * 0.7,
        x + w * 0.09,
        -h * 0.36 - lift,
      )
      .quadTo(x + w * 0.12, -h * 0.36 - lift * 0.3, x + w * 0.1, -h * 0.3)
      .close();
  }

  return {
    body,
    tail,
    wing,
    beakTop,
    beakBottom,
    crest: crestBuilder.detach(),
  };
}

export interface BirdSpriteProps {
  skin: BirdSkin;
  size: number;
  /** Radians. 0 is the neutral mid-flap pose. */
  wingAngle: SharedValue<number>;
  /** Set while the shield power-up is held, to draw the bubble. */
  shield?: SharedValue<number>;
  /** Blinks the bird during post-shield invulnerability. */
  invuln?: SharedValue<number>;
}

export const BirdSprite = React.memo(function BirdSpriteBase({
  skin,
  size,
  wingAngle,
  shield,
  invuln,
}: BirdSpriteProps) {
  const g = useMemo(() => buildGeometry(size), [size]);
  const h = size * 0.74;

  // Hinge the wing at the shoulder: translate to the pivot, rotate, translate back.
  const px = -size * 0.04;
  const py = -h * 0.1;
  const wingTransform = useDerivedValue(() => [
    { translateX: px },
    { translateY: py },
    { rotate: wingAngle.value },
    { translateX: -px },
    { translateY: -py },
  ]);

  // The far wing lags the near one, which is what sells the volume.
  const farWingTransform = useDerivedValue(() => [
    { translateX: px },
    { translateY: py },
    { rotate: wingAngle.value * 0.72 - 0.12 },
    { translateX: -px },
    { translateY: -py },
    { scaleX: 0.9 },
    { scaleY: 0.9 },
  ]);

  const bodyOpacity = useDerivedValue(() => {
    if (!invuln || invuln.value <= 0) return 1;
    // 12Hz blink, easing back to solid as the grace period runs out.
    return 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(invuln.value * 75));
  });

  const shieldOpacity = useDerivedValue(() =>
    shield ? (shield.value > 0 ? 1 : 0) : 0,
  );
  const shieldRadius = size * 0.86;

  return (
    <Group>
      {skin.glow ? (
        <Circle cx={0} cy={0} r={size * 0.78} color={skin.glow} opacity={0.22} />
      ) : null}

      <Group opacity={bodyOpacity}>
        {/* Far wing sits behind the body. */}
        <Group transform={farWingTransform}>
          <Path path={g.wing} color={skin.wingDark} />
        </Group>

        <Path path={g.tail} color={skin.tail} />

        {skin.crest ? <Path path={g.crest} color={skin.crest} /> : null}

        <Path path={g.body}>
          <LinearGradient
            start={vec(0, -h * 0.5)}
            end={vec(0, h * 0.5)}
            colors={[skin.body, skin.bodyDark]}
          />
        </Path>

        {/* Belly highlight. */}
        <Oval
          x={-size * 0.3}
          y={-h * 0.02}
          width={size * 0.62}
          height={h * 0.46}
          color={skin.belly}
          opacity={0.9}
        />

        <Path path={g.beakBottom} color={skin.beakDark} />
        <Path path={g.beakTop} color={skin.beak} />

        {/* Eye. */}
        <Circle cx={size * 0.2} cy={-h * 0.19} r={h * 0.2} color="#FFFFFF" />
        <Circle cx={size * 0.24} cy={-h * 0.19} r={h * 0.1} color="#20303A" />
        <Circle
          cx={size * 0.21}
          cy={-h * 0.24}
          r={h * 0.04}
          color="#FFFFFF"
          opacity={0.95}
        />

        <Group transform={wingTransform}>
          <Path path={g.wing}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(-size * 0.4, h * 0.5)}
              colors={[skin.wing, skin.wingDark]}
            />
          </Path>
        </Group>
      </Group>

      {shield ? (
        <Group opacity={shieldOpacity}>
          <Circle
            cx={0}
            cy={0}
            r={shieldRadius}
            color="rgba(86, 198, 245, 0.18)"
          />
          <Circle
            cx={0}
            cy={0}
            r={shieldRadius}
            color="rgba(150, 226, 255, 0.9)"
            style="stroke"
            strokeWidth={size * 0.055}
          />
        </Group>
      ) : null}
    </Group>
  );
});

/**
 * A self-contained flap for menus and previews, where there is no game loop
 * driving `wingPhase`.
 */
export function useIdleWing(amplitude = 0.6, periodMs = 620) {
  const v = useSharedValue(-amplitude);
  React.useEffect(() => {
    v.value = withRepeat(
      withTiming(amplitude, {
        duration: periodMs,
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );
  }, [v, amplitude, periodMs]);
  return v;
}
