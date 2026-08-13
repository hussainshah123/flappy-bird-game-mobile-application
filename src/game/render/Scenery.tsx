import {
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue } from 'react-native-reanimated';

import { SCREEN_H, SCREEN_W, colors, sf } from '../../theme/theme';
import {
  buildBushLine,
  buildClouds,
  buildGrassEdge,
  buildMountains,
  buildSoilSpecks,
  buildTreeLine,
} from '../art/paths';
import { GROUND_H, PARALLAX, PLAY_H } from '../config';

/**
 * Tile widths differ per layer so the repeats never line up into a single
 * visible seam marching across the screen. Each must be at least one screen
 * wide, since exactly two copies are drawn.
 */
const TILE = {
  clouds: SCREEN_W * 1.62,
  mountains: SCREEN_W * 1.34,
  treesFar: SCREEN_W * 1.18,
  treesNear: SCREEN_W * 1.06,
  bushes: SCREEN_W * 1.0,
  soil: SCREEN_W * 1.0,
};

const GRASS_H = sf(18);
const BLADE_W = sf(22);

/**
 * Draws `children` twice, one tile apart, and slides the pair by the scrolled
 * distance modulo the tile width. Two copies is always enough because the
 * offset stays within (-tileW, 0].
 */
function Band({
  scroll,
  factor,
  tileW,
  children,
}: {
  scroll: SharedValue<number>;
  factor: number;
  tileW: number;
  children: React.ReactNode;
}) {
  const transform = useDerivedValue(() => [
    { translateX: -((scroll.value * factor) % tileW) },
  ]);
  const second = useMemo(() => [{ translateX: tileW }], [tileW]);

  return (
    <Group transform={transform}>
      {children}
      <Group transform={second}>{children}</Group>
    </Group>
  );
}

function Sky() {
  return (
    <>
      <Rect x={0} y={0} width={SCREEN_W} height={PLAY_H + sf(2)}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, PLAY_H)}
          colors={[
            colors.skyTop,
            colors.skyMid,
            colors.skyLow,
            colors.skyHaze,
          ]}
          positions={[0, 0.42, 0.78, 1]}
        />
      </Rect>
      {/* Low sun behind the ridge line, warming the horizon. */}
      <Circle cx={SCREEN_W * 0.74} cy={PLAY_H * 0.3} r={sf(130)}>
        <RadialGradient
          c={vec(SCREEN_W * 0.74, PLAY_H * 0.3)}
          r={sf(130)}
          colors={['rgba(255, 246, 214, 0.85)', 'rgba(255, 246, 214, 0)']}
        />
      </Circle>
    </>
  );
}

function Ground({ scroll }: { scroll: SharedValue<number> }) {
  const grass = useMemo(
    () => buildGrassEdge(SCREEN_W + BLADE_W * 2, GRASS_H, BLADE_W),
    [],
  );
  const specks = useMemo(
    () => buildSoilSpecks(TILE.soil, GRASS_H, GROUND_H - GRASS_H, 0xbeef),
    [],
  );

  // The scallop pattern alternates, so its true period is two blades.
  const period = BLADE_W * 2;
  const grassTransform = useDerivedValue(() => [
    { translateX: -(scroll.value % period) },
  ]);
  const toGround = useMemo(() => [{ translateY: PLAY_H }], []);
  const grassShadow = useMemo(() => [{ translateY: sf(3) }], []);

  return (
    <Group transform={toGround}>
      <Rect x={0} y={0} width={SCREEN_W} height={GROUND_H}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, GROUND_H)}
          colors={[colors.groundSoil, colors.groundSoilDark]}
        />
      </Rect>

      <Band scroll={scroll} factor={PARALLAX.ground} tileW={TILE.soil}>
        <Path path={specks} color="rgba(120, 82, 44, 0.35)" />
      </Band>

      {/* Grass band: a darker under-layer offset by a pixel gives it depth. */}
      <Group transform={grassTransform}>
        <Group transform={grassShadow}>
          <Path path={grass} color={colors.groundGrassDark} />
        </Group>
        <Path path={grass} color={colors.groundGrass} />
      </Group>

      <Rect
        x={0}
        y={GROUND_H - sf(4)}
        width={SCREEN_W}
        height={sf(4)}
        color="rgba(94, 58, 28, 0.35)"
      />
    </Group>
  );
}

/**
 * Everything behind the obstacles. Pure function of `scroll` — no React state,
 * so this subtree never re-renders once mounted.
 */
export const Scenery = React.memo(function SceneryBase({
  scroll,
}: {
  scroll: SharedValue<number>;
}) {
  const clouds = useMemo(
    () => buildClouds(TILE.clouds, PLAY_H * 0.46, 0x51a7),
    [],
  );
  const mountains = useMemo(
    () =>
      buildMountains(
        TILE.mountains,
        PLAY_H + sf(4),
        sf(96),
        sf(178),
        0x3c19,
      ),
    [],
  );
  const treesFar = useMemo(
    () => buildTreeLine(TILE.treesFar, PLAY_H + sf(4), sf(74), sf(124), 0x77b2),
    [],
  );
  const treesNear = useMemo(
    () =>
      buildTreeLine(TILE.treesNear, PLAY_H + sf(4), sf(104), sf(168), 0x2ee5),
    [],
  );
  const bushes = useMemo(
    () => buildBushLine(TILE.bushes, PLAY_H - sf(2), sf(24), 0x9a41),
    [],
  );

  return (
    <>
      <Sky />

      <Band scroll={scroll} factor={PARALLAX.clouds} tileW={TILE.clouds}>
        <Path path={clouds} color={colors.cloud} opacity={0.92} />
      </Band>

      <Band scroll={scroll} factor={PARALLAX.mountains} tileW={TILE.mountains}>
        <Path path={mountains.body} color={colors.mountainFar} />
        <Path path={mountains.snow} color={colors.mountainSnow} opacity={0.8} />
      </Band>

      <Band scroll={scroll} factor={PARALLAX.treesFar} tileW={TILE.treesFar}>
        <Path path={treesFar} color={colors.treeFar} />
      </Band>

      <Band scroll={scroll} factor={PARALLAX.treesNear} tileW={TILE.treesNear}>
        <Path path={treesNear} color={colors.treeMid} />
      </Band>

      <Band scroll={scroll} factor={PARALLAX.ground} tileW={TILE.bushes}>
        <Path path={bushes} color={colors.bush} />
      </Band>
    </>
  );
});

export const GroundLayer = React.memo(Ground);

/** Height of the sky band, exported so other layers can align to the horizon. */
export const HORIZON = PLAY_H;
export const SCENE_HEIGHT = SCREEN_H;
