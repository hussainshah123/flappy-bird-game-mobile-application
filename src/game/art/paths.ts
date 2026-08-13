import {
  Skia,
  type SkPath,
  type SkPathBuilder,
} from '@shopify/react-native-skia';

import { sf } from '../../theme/theme';

/**
 * Every backdrop element is generated once at module load and reused for the
 * life of the app. Nothing here allocates during a frame.
 *
 * The generators are driven by a seeded PRNG so the scenery is identical on
 * every launch and on every device — a hand-drawn look without shipping art.
 *
 * Paths are assembled with `Skia.PathBuilder`; the mutating methods on `SkPath`
 * itself are deprecated in Skia 2.x and log a warning on first use.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Finish a builder and flatten overlapping contours into one outline. Used
 * wherever a shape is drawn as a pile of overlapping discs — without it the
 * seams show through at any opacity below 1.
 */
function simplified(builder: SkPathBuilder): SkPath {
  const path = builder.detach();
  return Skia.Path.Simplify(path) ?? path;
}

/* ------------------------------------------------------------------ clouds */

export function buildClouds(
  tileW: number,
  height: number,
  seed: number,
): SkPath {
  const rnd = mulberry32(seed);
  const b = Skia.PathBuilder.Make();
  const count = Math.max(3, Math.round(tileW / sf(150)));

  for (let i = 0; i < count; i++) {
    // Even spacing plus jitter reads as random without ever clumping.
    const cx = ((i + rnd() * 0.7) / count) * tileW;
    const cy = lerp(height * 0.16, height * 0.78, rnd());
    const scale = lerp(0.7, 1.35, rnd());
    const r = sf(24) * scale;

    // A cloud is a run of overlapping discs sitting on a flat base.
    const puffs = 3 + Math.floor(rnd() * 3);
    let x = cx - (puffs * r * 0.55) / 2;
    for (let p = 0; p < puffs; p++) {
      const pr =
        r * lerp(0.6, 1, Math.sin((p / (puffs - 1 || 1)) * Math.PI) * 0.6 + 0.5);
      b.addCircle(x, cy, pr);
      x += pr * 1.05;
    }
    b.addRRect(
      Skia.RRectXY(
        Skia.XYWHRect(cx - r * 1.5, cy, r * 3.1, r * 0.9),
        r * 0.45,
        r * 0.45,
      ),
    );
  }
  return simplified(b);
}

/* --------------------------------------------------------------- mountains */

export function buildMountains(
  tileW: number,
  baseY: number,
  minH: number,
  maxH: number,
  seed: number,
): { body: SkPath; snow: SkPath } {
  const rnd = mulberry32(seed);
  const body = Skia.PathBuilder.Make();
  const snow = Skia.PathBuilder.Make();

  const peaks = Math.max(3, Math.round(tileW / sf(160)));
  const step = tileW / peaks;

  body.moveTo(-step, baseY);
  const tops: { x: number; y: number; halfW: number }[] = [];

  for (let i = 0; i <= peaks; i++) {
    const px = i * step + (rnd() - 0.5) * step * 0.25;
    const h = lerp(minH, maxH, rnd());
    const halfW = step * lerp(0.5, 0.75, rnd());
    const topY = baseY - h;

    body.lineTo(px - halfW, baseY);
    // A slight kink on the way up keeps the ridge from looking like a triangle.
    body.lineTo(px - halfW * 0.34, topY + h * 0.28);
    body.lineTo(px, topY);
    body.lineTo(px + halfW * 0.42, topY + h * 0.22);
    body.lineTo(px + halfW, baseY);

    tops.push({ x: px, y: topY, halfW });
  }
  body.lineTo(tileW + step, baseY);
  body.close();

  for (const t of tops) {
    const capH = (baseY - t.y) * 0.24;
    const capW = t.halfW * 0.3;
    snow.moveTo(t.x, t.y);
    snow.lineTo(t.x + capW, t.y + capH);
    snow.lineTo(t.x + capW * 0.4, t.y + capH * 0.78);
    snow.lineTo(t.x, t.y + capH * 1.15);
    snow.lineTo(t.x - capW * 0.45, t.y + capH * 0.7);
    snow.lineTo(t.x - capW, t.y + capH);
    snow.close();
  }

  return { body: body.detach(), snow: snow.detach() };
}

/* ------------------------------------------------------------------- trees */

/** A band of jungle canopy: overlapping rounded crowns on short trunks. */
export function buildTreeLine(
  tileW: number,
  baseY: number,
  minH: number,
  maxH: number,
  seed: number,
): SkPath {
  const rnd = mulberry32(seed);
  const b = Skia.PathBuilder.Make();
  const count = Math.max(4, Math.round(tileW / sf(74)));
  const step = tileW / count;

  for (let i = -1; i <= count; i++) {
    const cx = i * step + (rnd() - 0.5) * step * 0.4;
    const h = lerp(minH, maxH, rnd());
    const crownR = h * lerp(0.34, 0.46, rnd());
    const trunkW = crownR * 0.28;
    const crownY = baseY - h + crownR;

    b.addRRect(
      Skia.RRectXY(
        Skia.XYWHRect(cx - trunkW / 2, crownY, trunkW, baseY - crownY),
        trunkW * 0.4,
        trunkW * 0.4,
      ),
    );
    // Three offset crowns give the canopy a soft, non-circular silhouette.
    b.addCircle(cx, crownY, crownR);
    b.addCircle(cx - crownR * 0.72, crownY + crownR * 0.42, crownR * 0.68);
    b.addCircle(cx + crownR * 0.7, crownY + crownR * 0.38, crownR * 0.72);
  }
  return simplified(b);
}

/** Low foreground shrubs — a wavy filled band. */
export function buildBushLine(
  tileW: number,
  baseY: number,
  height: number,
  seed: number,
): SkPath {
  const rnd = mulberry32(seed);
  const b = Skia.PathBuilder.Make();
  const count = Math.max(5, Math.round(tileW / sf(52)));
  const step = tileW / count;

  for (let i = -1; i <= count; i++) {
    const cx = i * step + (rnd() - 0.5) * step * 0.35;
    const r = height * lerp(0.55, 1, rnd());
    b.addCircle(cx, baseY, r);
    b.addCircle(cx + r * 0.6, baseY + r * 0.2, r * 0.7);
  }
  b.addRect(Skia.XYWHRect(-step, baseY, tileW + step * 2, height * 1.6));
  return simplified(b);
}

/* ------------------------------------------------------------------ ground */

/** Scalloped grass edge, drawn as a closed band `grassH` tall. */
export function buildGrassEdge(
  width: number,
  grassH: number,
  bladeW: number,
): SkPath {
  const b = Skia.PathBuilder.Make();
  b.moveTo(0, grassH);
  let x = 0;
  let up = true;
  while (x < width + bladeW) {
    const nx = x + bladeW;
    // Alternating tall/short scallops read as clumped grass rather than a comb.
    b.quadTo(x + bladeW / 2, up ? -grassH * 0.45 : grassH * 0.1, nx, 0);
    up = !up;
    x = nx;
  }
  b.lineTo(width + bladeW, grassH);
  b.close();
  return b.detach();
}

/** Pebbles and dirt flecks scattered through the soil band. */
export function buildSoilSpecks(
  width: number,
  top: number,
  height: number,
  seed: number,
): SkPath {
  const rnd = mulberry32(seed);
  const b = Skia.PathBuilder.Make();
  const count = Math.round(width / sf(26));
  for (let i = 0; i < count; i++) {
    const x = rnd() * width;
    const y = top + rnd() * height * 0.85;
    const r = sf(1.6) + rnd() * sf(3.4);
    b.addOval(Skia.XYWHRect(x - r, y - r * 0.62, r * 2, r * 1.24));
  }
  return b.detach();
}

/* ------------------------------------------------------------------- props */

/** Hanging leaf cluster used on the obstacle caps. */
export function buildLeafCluster(size: number, seed: number): SkPath {
  const rnd = mulberry32(seed);
  const b = Skia.PathBuilder.Make();
  const leaves = 5;
  for (let i = 0; i < leaves; i++) {
    const t = i / (leaves - 1);
    const x = lerp(-size * 0.95, size * 0.95, t);
    const drop =
      size * (0.35 + Math.sin(t * Math.PI) * 0.55) * lerp(0.8, 1.2, rnd());
    const w = size * lerp(0.26, 0.4, rnd());
    // Each leaf is a lens: two quadratics meeting at tip and stem.
    b.moveTo(x, 0);
    b.quadTo(x - w, drop * 0.55, x, drop);
    b.quadTo(x + w, drop * 0.55, x, 0);
    b.close();
  }
  return b.detach();
}

/** Five-pointed star centred on the origin. */
export function buildStar(outer: number, inner: number): SkPath {
  const b = Skia.PathBuilder.Make();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) b.moveTo(x, y);
    else b.lineTo(x, y);
  }
  b.close();
  return b.detach();
}

/* ------------------------------------------------------ power-up glyphs */

export function buildShieldGlyph(r: number): SkPath {
  const b = Skia.PathBuilder.Make();
  b.moveTo(0, -r);
  b.lineTo(r * 0.82, -r * 0.55);
  b.lineTo(r * 0.82, r * 0.18);
  b.quadTo(r * 0.78, r * 0.82, 0, r);
  b.quadTo(-r * 0.78, r * 0.82, -r * 0.82, r * 0.18);
  b.lineTo(-r * 0.82, -r * 0.55);
  b.close();
  return b.detach();
}

export function buildRocketGlyph(r: number): SkPath {
  const b = Skia.PathBuilder.Make();
  b.moveTo(0, -r);
  b.quadTo(r * 0.55, -r * 0.25, r * 0.46, r * 0.42);
  b.lineTo(r * 0.78, r * 0.78);
  b.lineTo(r * 0.2, r * 0.66);
  b.lineTo(0, r * 0.86);
  b.lineTo(-r * 0.2, r * 0.66);
  b.lineTo(-r * 0.78, r * 0.78);
  b.lineTo(-r * 0.46, r * 0.42);
  b.quadTo(-r * 0.55, -r * 0.25, 0, -r);
  b.close();
  return b.detach();
}

/** Clock hands for the slow-motion glyph; the dial itself is a stroked Circle. */
export function buildClockHands(r: number): SkPath {
  const w = r * 0.11;

  // Hour hand, built on its own so it can be rotated towards four o'clock.
  const hand = Skia.PathBuilder.Make()
    .addRRect(Skia.RRectXY(Skia.XYWHRect(-w, -w, r * 0.58, w * 2), w, w))
    .detach();
  const m = Skia.Matrix();
  m.rotate(Math.PI / 4.5);

  return Skia.PathBuilder.Make()
    // Minute hand, straight up.
    .addRRect(Skia.RRectXY(Skia.XYWHRect(-w, -r * 0.62, w * 2, r * 0.68), w, w))
    .addPath(hand, m)
    .detach();
}

/**
 * Horseshoe magnet, meant to be *stroked* rather than filled: the arc gives the
 * body and the two short legs give the poles.
 */
export function buildMagnetGlyph(r: number): SkPath {
  const rad = r * 0.66;
  const legY = r * 0.62;
  return Skia.PathBuilder.Make()
    .arcToOval(
      Skia.XYWHRect(-rad, -rad * 0.9, rad * 2, rad * 2),
      180,
      180,
      true,
    )
    .moveTo(-rad, 0)
    .lineTo(-rad, legY)
    .moveTo(rad, 0)
    .lineTo(rad, legY)
    .detach();
}
