import {
  Group,
  LinearGradient,
  Path,
  Rect,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { useDerivedValue } from 'react-native-reanimated';

import { colors, sf } from '../../theme/theme';
import { buildLeafCluster } from '../art/paths';
import { PIPE_W, PLAY_H } from '../config';
import type { Pipe } from '../entities';

/**
 * Jungle obstacles: a carved wooden column with a stone-and-wood collar at the
 * gap end and a few leaves spilling over it.
 *
 * The column geometry is completely static. Only two transforms move per pipe
 * per frame — the pair's position, and the bottom half's offset by the gap
 * height — so a pipe costs two shared-value reads no matter how detailed it is.
 */

const CAP_H = sf(30);
const CAP_OVER = sf(8);
const COL_H = PLAY_H + sf(80);
const LEAF = sf(19);

const WOOD_STOPS = [
  colors.woodEdge,
  colors.woodLight,
  colors.wood,
  colors.woodDark,
];
const WOOD_POS = [0, 0.22, 0.6, 1];

function Column({ y, height }: { y: number; height: number }) {
  return (
    <>
      <Rect x={0} y={y} width={PIPE_W} height={height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(PIPE_W, 0)}
          colors={WOOD_STOPS}
          positions={WOOD_POS}
        />
      </Rect>
      {/* Two grain lines break up the flat cylinder. */}
      <Rect
        x={PIPE_W * 0.3}
        y={y}
        width={sf(2)}
        height={height}
        color="rgba(92, 56, 26, 0.22)"
      />
      <Rect
        x={PIPE_W * 0.68}
        y={y}
        width={sf(3)}
        height={height}
        color="rgba(92, 56, 26, 0.3)"
      />
      <Rect
        x={PIPE_W * 0.17}
        y={y}
        width={sf(5)}
        height={height}
        color="rgba(255, 236, 202, 0.22)"
      />
    </>
  );
}

function Cap({ y }: { y: number }) {
  return (
    <>
      <RoundedRect
        x={-CAP_OVER}
        y={y}
        width={PIPE_W + CAP_OVER * 2}
        height={CAP_H}
        r={sf(7)}
      >
        <LinearGradient
          start={vec(-CAP_OVER, 0)}
          end={vec(PIPE_W + CAP_OVER, 0)}
          colors={[
            colors.woodDark,
            colors.woodLight,
            colors.wood,
            colors.woodEdge,
          ]}
          positions={WOOD_POS}
        />
      </RoundedRect>
      <Rect
        x={-CAP_OVER + sf(4)}
        y={y + sf(4)}
        width={sf(6)}
        height={CAP_H - sf(8)}
        color="rgba(255, 236, 202, 0.26)"
      />
    </>
  );
}

function PipePair({ pipe }: { pipe: Pipe }) {
  const leaves = useMemo(() => buildLeafCluster(LEAF, 0x4c17), []);

  const position = useDerivedValue(() => [
    { translateX: pipe.x.value },
    { translateY: pipe.gapTop.value },
  ]);
  const bottom = useDerivedValue(() => [{ translateY: pipe.gapH.value }]);
  // Rocket-smashed pipes fade out rather than popping.
  const opacity = useDerivedValue(() => 1 - pipe.broken.value);
  const shatter = useDerivedValue(() => [
    { scale: 1 + pipe.broken.value * 0.14 },
  ]);

  const topLeaves = useMemo(() => [{ translateX: PIPE_W * 0.5 }], []);
  const bottomLeaves = useMemo(
    () => [{ translateX: PIPE_W * 0.5 }, { translateY: CAP_H }, { scaleY: -1 }],
    [],
  );

  return (
    <Group transform={position} opacity={opacity}>
      <Group transform={shatter} origin={vec(PIPE_W / 2, 0)}>
        {/* Upper obstacle: grows away from the gap edge at y = 0. */}
        <Column y={-COL_H} height={COL_H - CAP_H} />
        <Cap y={-CAP_H} />
        <Group transform={topLeaves}>
          <Path path={leaves} color={colors.leaf} />
        </Group>

        {/* Lower obstacle, offset by the gap height. */}
        <Group transform={bottom}>
          <Cap y={0} />
          <Column y={CAP_H} height={COL_H} />
          <Group transform={bottomLeaves}>
            <Path path={leaves} color={colors.vine} />
          </Group>
        </Group>
      </Group>
    </Group>
  );
}

export const Obstacles = React.memo(function ObstaclesBase({
  pipes,
}: {
  pipes: Pipe[];
}) {
  return (
    <>
      {pipes.map((p, i) => (
        <PipePair key={i} pipe={p} />
      ))}
    </>
  );
});
