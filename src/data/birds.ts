/**
 * Bird skins. Every bird is drawn from the same Skia primitives (see
 * `BirdArt`), so a skin is purely a palette plus a few shape switches — no
 * sprite sheets to load and nothing to decode at runtime.
 */
export interface BirdSkin {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  /** Body fill, top to bottom. */
  body: string;
  bodyDark: string;
  belly: string;
  wing: string;
  wingDark: string;
  beak: string;
  beakDark: string;
  tail: string;
  /** Crest feathers on the back of the head. */
  crest: string | null;
  /** Trail particle tint, also used for the rocket flame. */
  trail: string;
  /** Extra outer glow, for the showpiece birds. */
  glow: string | null;
}

export const BIRDS: BirdSkin[] = [
  {
    id: 'forest',
    name: 'Forest Bird',
    tagline: 'Where every adventure starts.',
    cost: 0,
    body: '#F5C63C',
    bodyDark: '#E0A61E',
    belly: '#FFF0B4',
    wing: '#E89B1C',
    wingDark: '#C77E10',
    beak: '#F4762E',
    beakDark: '#D45A18',
    tail: '#D99416',
    crest: null,
    trail: '#FFD976',
    glow: null,
  },
  {
    id: 'parrot',
    name: 'Parrot',
    tagline: 'Loud colours, louder flying.',
    cost: 150,
    body: '#3FC46A',
    bodyDark: '#2A9E51',
    belly: '#CFF5D8',
    wing: '#1FA9C4',
    wingDark: '#1687A0',
    beak: '#F5A623',
    beakDark: '#D2851A',
    tail: '#E4483F',
    crest: '#F5D93C',
    trail: '#7BE8A4',
    glow: null,
  },
  {
    id: 'eagle',
    name: 'Eagle',
    tagline: 'Rides the high thermals.',
    cost: 350,
    body: '#8A6247',
    bodyDark: '#6B4832',
    belly: '#F2EAE0',
    wing: '#5E4130',
    wingDark: '#472F22',
    beak: '#F2B233',
    beakDark: '#CE8F1C',
    tail: '#F2EAE0',
    crest: null,
    trail: '#D8C4B0',
    glow: null,
  },
  {
    id: 'owl',
    name: 'Owl',
    tagline: 'Sees the gap before you do.',
    cost: 600,
    body: '#9B8CB5',
    bodyDark: '#7B6C96',
    belly: '#EFE8F7',
    wing: '#6F5F8C',
    wingDark: '#584A71',
    beak: '#E8C24A',
    beakDark: '#C69E29',
    tail: '#7B6C96',
    crest: '#C6B8DC',
    trail: '#CBBFE0',
    glow: null,
  },
  {
    id: 'golden',
    name: 'Golden Bird',
    tagline: 'Worth its weight in stars.',
    cost: 1000,
    body: '#FFD34E',
    bodyDark: '#E8AC12',
    belly: '#FFF6D2',
    wing: '#F0B21C',
    wingDark: '#CE900B',
    beak: '#FF8A2B',
    beakDark: '#DB6A15',
    tail: '#FFE690',
    crest: '#FFF0B0',
    trail: '#FFE9A3',
    glow: '#FFD34E',
  },
  {
    id: 'phoenix',
    name: 'Phoenix',
    tagline: 'Comes back from every crash.',
    cost: 1800,
    body: '#FF6B35',
    bodyDark: '#DB4318',
    belly: '#FFD8A8',
    wing: '#E23E2C',
    wingDark: '#B62A1D',
    beak: '#FFC24A',
    beakDark: '#E09B1E',
    tail: '#FF9A3C',
    crest: '#FFD24A',
    trail: '#FF9E4A',
    glow: '#FF7A3D',
  },
];

export const DEFAULT_BIRD = BIRDS[0].id;

export function birdById(id: string): BirdSkin {
  return BIRDS.find(b => b.id === id) ?? BIRDS[0];
}
