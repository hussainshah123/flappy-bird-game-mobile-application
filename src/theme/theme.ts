import { Dimensions, PixelRatio, Platform } from 'react-native';

const window = Dimensions.get('window');

export const SCREEN_W = window.width;
export const SCREEN_H = window.height;

/**
 * Everything is authored against a 390x844 reference frame (iPhone 14) and
 * scaled uniformly. Uniform scaling — rather than scaling width and height
 * independently — keeps the bird circular and the pipes square-cornered on
 * every aspect ratio.
 */
const REF_W = 390;
const REF_H = 844;

export const SCALE = Math.min(SCREEN_W / REF_W, SCREEN_H / REF_H);

const PIXEL_RATIO = PixelRatio.get();

/**
 * The three scale helpers are worklets.
 *
 * The game loop and every Skia/Reanimated derived value runs on the UI thread,
 * and a plain JS function called from there is treated as a *remote function* —
 * Worklets throws "Tried to synchronously call a Remote Function". Marking them
 * as worklets lets the same helper serve layout code on the JS thread and
 * physics code on the UI thread.
 *
 * They must therefore stay pure arithmetic over captured numbers: no
 * `PixelRatio.roundToNearestPixel`, whose module cannot cross the runtime
 * boundary. `PIXEL_RATIO` is read once at import and the rounding is inlined,
 * which is exactly what `roundToNearestPixel` does.
 */

/** Scale a reference-frame value and snap it to a device pixel boundary. */
export function s(value: number): number {
  'worklet';
  return Math.round(value * SCALE * PIXEL_RATIO) / PIXEL_RATIO;
}

/** Scale without snapping — for values fed into Skia, which is sub-pixel accurate. */
export function sf(value: number): number {
  'worklet';
  return value * SCALE;
}

/** Font sizes scale more gently than layout so text stays readable on small phones. */
export function fs(value: number): number {
  'worklet';
  return (
    Math.round(value * (1 + (SCALE - 1) * 0.6) * PIXEL_RATIO) / PIXEL_RATIO
  );
}

export const colors = {
  // Sky, back to front.
  skyTop: '#3FB8E0',
  skyMid: '#7FD8EF',
  skyLow: '#C6EFEA',
  skyHaze: '#E8F7DE',

  cloud: '#FFFFFF',
  cloudShade: '#DCF0F8',

  mountainFar: '#8FC3BC',
  mountainNear: '#6FAB9F',
  mountainSnow: '#E8F6F3',

  treeFar: '#4E9C79',
  treeMid: '#3A8262',
  treeNear: '#2C6A4E',
  bush: '#245840',

  groundSoil: '#C9985C',
  groundSoilDark: '#A87844',
  groundGrass: '#7EC24F',
  groundGrassDark: '#5FA23A',

  woodLight: '#C08A50',
  wood: '#A26F3C',
  woodDark: '#7C5029',
  woodEdge: '#5E3A1C',
  vine: '#4FA36B',
  vineDark: '#3B8054',
  leaf: '#63BE7B',

  star: '#FFC93C',
  starDeep: '#F2A31B',
  starShine: '#FFF3C4',

  shield: '#56C6F5',
  slow: '#9C7BF5',
  magnet: '#F5684F',
  rocket: '#FF9E3D',

  // UI
  ink: '#1E3A2C',
  inkSoft: '#4B6B59',
  inkFaint: '#8AA396',
  panel: '#FFFDF6',
  panelEdge: '#E4DCC8',
  overlay: 'rgba(14, 32, 24, 0.55)',
  white: '#FFFFFF',
  outline: '#173026',
  accent: '#37A55C',
  accentDark: '#2A8047',
  danger: '#E4573D',
  gold: '#F5B31F',
  silver: '#BFC7CE',
  bronze: '#C88348',
  locked: '#B9C4BC',
} as const;

export const radii = {
  sm: s(10),
  md: s(16),
  lg: s(24),
  pill: s(999),
} as const;

export const spacing = {
  xs: s(4),
  sm: s(8),
  md: s(14),
  lg: s(20),
  xl: s(28),
  xxl: s(40),
} as const;

export const fontFamily = Platform.select({
  ios: 'System',
  default: 'sans-serif',
});

/**
 * A blocky, high-contrast display face for scores and titles. Avenir Next on
 * iOS and the Roboto condensed face on Android are both bundled with the OS,
 * so there is no font file to load and no layout shift on first paint.
 */
export const displayFontFamily = Platform.select({
  ios: 'AvenirNext-Heavy',
  default: 'sans-serif-black',
});

export const shadow = {
  card: {
    shadowColor: '#0E2018',
    shadowOpacity: 0.18,
    shadowRadius: s(14),
    shadowOffset: { width: 0, height: s(6) },
    elevation: 8,
  },
  button: {
    shadowColor: '#0E2018',
    shadowOpacity: 0.22,
    shadowRadius: s(8),
    shadowOffset: { width: 0, height: s(4) },
    elevation: 6,
  },
} as const;
