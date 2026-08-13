import {
  Circle,
  Group,
  LinearGradient,
  Path,
  vec,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { useDerivedValue } from 'react-native-reanimated';

import { colors, sf } from '../../theme/theme';
import {
  buildClockHands,
  buildMagnetGlyph,
  buildRocketGlyph,
  buildShieldGlyph,
  buildStar,
} from '../art/paths';
import { POWERUP_R, PowerUp, STAR_R } from '../config';
import type { Collectible } from '../entities';

/**
 * Stars and power-up bubbles share one pool shape: a slot is either free, live,
 * or playing its pickup animation. Nothing is mounted or unmounted at runtime —
 * a free slot simply scales to zero.
 */

const SHRINK = [{ scale: 0.86 }];
const GLINT_OFFSET = [
  { translateX: -STAR_R * 0.3 },
  { translateY: -STAR_R * 0.34 },
];

function StarNode({ item }: { item: Collectible }) {
  const star = useMemo(() => buildStar(STAR_R, STAR_R * 0.46), []);
  const glint = useMemo(() => buildStar(STAR_R * 0.42, STAR_R * 0.16), []);

  const transform = useDerivedValue(() => {
    if (item.active.value === 0) return [{ scale: 0 }];
    const pick = item.collected.value;
    // Bob and spin while idle, then pop outwards on pickup.
    const bob = Math.sin(item.phase.value) * sf(4);
    const scale = pick > 0 ? 1 + pick * 0.9 : 1 + Math.sin(item.phase.value * 1.4) * 0.06;
    return [
      { translateX: item.x.value },
      { translateY: item.y.value + bob },
      { rotate: Math.sin(item.phase.value * 0.7) * 0.22 },
      { scale },
    ];
  });

  const opacity = useDerivedValue(() =>
    item.active.value === 0 ? 0 : 1 - item.collected.value,
  );

  return (
    <Group transform={transform} opacity={opacity}>
      <Circle cx={0} cy={0} r={STAR_R * 1.35} color={colors.star} opacity={0.16} />
      <Path path={star} color={colors.starDeep} />
      <Group transform={SHRINK}>
        <Path path={star}>
          <LinearGradient
            start={vec(0, -STAR_R)}
            end={vec(0, STAR_R)}
            colors={[colors.starShine, colors.star]}
          />
        </Path>
      </Group>
      <Group transform={GLINT_OFFSET}>
        <Path path={glint} color="#FFFFFF" opacity={0.85} />
      </Group>
    </Group>
  );
}

const POWER_STYLE: Record<
  number,
  { fill: string; dark: string; stroke: boolean }
> = {
  [PowerUp.Shield]: { fill: colors.shield, dark: '#2A9BCB', stroke: false },
  [PowerUp.Slow]: { fill: colors.slow, dark: '#6E4FD1', stroke: true },
  [PowerUp.Magnet]: { fill: colors.magnet, dark: '#C93F2A', stroke: true },
  [PowerUp.Rocket]: { fill: colors.rocket, dark: '#D6741F', stroke: false },
};

function PowerUpNode({ item }: { item: Collectible }) {
  const glyphs = useMemo(
    () => ({
      shield: buildShieldGlyph(POWERUP_R * 0.56),
      clock: buildClockHands(POWERUP_R * 0.5),
      magnet: buildMagnetGlyph(POWERUP_R * 0.56),
      rocket: buildRocketGlyph(POWERUP_R * 0.58),
    }),
    [],
  );

  const transform = useDerivedValue(() => {
    if (item.active.value === 0) return [{ scale: 0 }];
    const pick = item.collected.value;
    const bob = Math.sin(item.phase.value) * sf(5);
    const scale = pick > 0 ? 1 + pick * 1.1 : 1 + Math.sin(item.phase.value * 1.6) * 0.05;
    return [
      { translateX: item.x.value },
      { translateY: item.y.value + bob },
      { scale },
    ];
  });

  const opacity = useDerivedValue(() =>
    item.active.value === 0 ? 0 : 1 - item.collected.value,
  );

  // All four faces stay mounted and only the matching one is opaque. Toggling
  // an opacity is far cheaper than remounting Skia nodes mid-run.
  const shieldOp = useDerivedValue(() =>
    item.kind.value === PowerUp.Shield ? 1 : 0,
  );
  const slowOp = useDerivedValue(() =>
    item.kind.value === PowerUp.Slow ? 1 : 0,
  );
  const magnetOp = useDerivedValue(() =>
    item.kind.value === PowerUp.Magnet ? 1 : 0,
  );
  const rocketOp = useDerivedValue(() =>
    item.kind.value === PowerUp.Rocket ? 1 : 0,
  );

  const faces = [
    { op: shieldOp, style: POWER_STYLE[PowerUp.Shield], glyph: glyphs.shield, stroked: false },
    { op: slowOp, style: POWER_STYLE[PowerUp.Slow], glyph: glyphs.clock, stroked: false },
    { op: magnetOp, style: POWER_STYLE[PowerUp.Magnet], glyph: glyphs.magnet, stroked: true },
    { op: rocketOp, style: POWER_STYLE[PowerUp.Rocket], glyph: glyphs.rocket, stroked: false },
  ];

  return (
    <Group transform={transform} opacity={opacity}>
      {faces.map((f, i) => (
        <Group key={i} opacity={f.op}>
          <Circle cx={0} cy={0} r={POWERUP_R * 1.28} color={f.style.fill} opacity={0.2} />
          <Circle cx={0} cy={0} r={POWERUP_R}>
            <LinearGradient
              start={vec(0, -POWERUP_R)}
              end={vec(0, POWERUP_R)}
              colors={[f.style.fill, f.style.dark]}
            />
          </Circle>
          <Circle
            cx={0}
            cy={0}
            r={POWERUP_R}
            color="rgba(255,255,255,0.85)"
            style="stroke"
            strokeWidth={sf(2.5)}
          />
          {/* Slow-motion needs a dial behind its hands. */}
          {i === 1 ? (
            <Circle
              cx={0}
              cy={0}
              r={POWERUP_R * 0.56}
              color="#FFFFFF"
              style="stroke"
              strokeWidth={sf(2.6)}
            />
          ) : null}
          <Path
            path={f.glyph}
            color="#FFFFFF"
            style={f.stroked ? 'stroke' : 'fill'}
            strokeWidth={sf(3.4)}
            strokeCap="round"
          />
        </Group>
      ))}
    </Group>
  );
}

export const Collectibles = React.memo(function CollectiblesBase({
  stars,
  powerups,
}: {
  stars: Collectible[];
  powerups: Collectible[];
}) {
  return (
    <>
      {stars.map((c, i) => (
        <StarNode key={`s${i}`} item={c} />
      ))}
      {powerups.map((c, i) => (
        <PowerUpNode key={`p${i}`} item={c} />
      ))}
    </>
  );
});
