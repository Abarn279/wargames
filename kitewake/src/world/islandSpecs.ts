import { valueNoise } from '../math/random';
import type { TerrainPalette } from '../rendering/materials';
import type { TerrainSculptor } from './TerrainSculptor';

export type LampIslandId = 'cinder' | 'mills' | 'mirror';
export type IsletId = 'i1' | 'i2' | 'i3' | 'i4' | 'i5' | 'i6';
export type IslandId = 'thistle' | LampIslandId | 'quiet' | IsletId;

export interface IslandSpec {
  id: IslandId;
  name: string;
  /** Centre, in metres east and south of Thistle Cay. */
  x: number;
  z: number;
  radius: number;
  palette: TerrainPalette;
  /** Where the player lands or revives, local to the island. */
  arrival: readonly [number, number];
  /** Islets are small and share one low hill. */
  isIslet?: boolean;
  sculpt?: (ground: TerrainSculptor) => void;
}

const MEADOW: TerrainPalette = {
  sand: '#f3d9a4',
  grass: '#7fae5b',
  grassPatch: '#94bf62',
  rock: '#a9718a',
  rockStrata: '#8d5c7c',
};

const islet = (id: IsletId, name: string, x: number, z: number, radius: number): IslandSpec => ({
  id,
  name,
  x,
  z,
  radius,
  palette: MEADOW,
  arrival: [0, radius * 0.5],
  isIslet: true,
});

export const ISLAND_SPECS: readonly IslandSpec[] = [
  {
    id: 'thistle',
    name: 'Thistle Cay',
    x: 0,
    z: 0,
    radius: 72,
    palette: MEADOW,
    arrival: [5, 28],
    sculpt: (ground) =>
      ground
        .plateau(5, 18, 26, 2.6, 7)
        .plateau(16, -26, 11, 6.5, 3)
        .plateau(-18, -22, 17, 11, 3.5)
        .ramp([20, 6, 2.6], [18, -17, 6.5], 3)
        .ramp([11, -28, 6.5], [-4, -26, 11], 3),
  },
  {
    id: 'cinder',
    name: 'The Cinder Stair',
    x: 400,
    z: -170,
    radius: 76,
    palette: {
      sand: '#8c7480',
      grass: '#d98a4e',
      grassPatch: '#e8a45a',
      rock: '#5c4a6b',
      rockStrata: '#493a59',
    },
    arrival: [32, 39],
    sculpt: (ground) =>
      ground
        .plateau(0, 0, 36, 5, 4)
        .plateau(-4, -6, 22, 11, 2.5)
        .plateau(-6, -10, 12, 18, 2.5)
        .ramp([34, 40, 1.2], [20, 22, 5], 3.4)
        .ramp([29, 8, 5], [14, 1, 11], 2.6)
        .ramp([-21, 6, 11], [-10, -4, 18], 2.6),
  },
  {
    id: 'mills',
    name: 'Mill Reach',
    x: -380,
    z: -230,
    radius: 84,
    palette: {
      sand: '#f6e3b8',
      grass: '#5fae92',
      grassPatch: '#7cc29c',
      rock: '#d3906f',
      rockStrata: '#b97560',
    },
    arrival: [6, 56],
    sculpt: (ground) =>
      ground
        .plateau(0, 0, 56, 3, 8)
        .plateau(0, -10, 14, 25, 3)
        .plateau(40, 20, 9, 8, 2.5)
        .ramp([22, 38, 3], [37, 24, 8], 2.6)
        .plateau(-42, 10, 6, 5, 6)
        .plateau(30, -42, 6, 5, 6)
        .plateau(-20, 46, 6, 4.5, 6),
  },
  {
    id: 'mirror',
    name: 'Mirror Shoals',
    x: 60,
    z: 430,
    radius: 84,
    palette: {
      sand: '#f7dfd0',
      grass: '#c58fb4',
      grassPatch: '#d6a3c0',
      rock: '#6f8fb0',
      rockStrata: '#5c7a9e',
    },
    arrival: [-14, 50],
    sculpt: (ground) =>
      ground
        .cap(1.1 + 1.5 * (valueNoise(ground.x * 0.06 + 9, ground.z * 0.06) - 0.55))
        .plateau(0, 12, 34, 1.6, 6)
        .plateau(0, -36, 14, 9, 2.5)
        .ramp([2, -13, 1.6], [1, -29, 9], 3),
  },
  {
    id: 'quiet',
    name: 'The Quiet',
    x: 0,
    z: -580,
    radius: 62,
    palette: {
      sand: '#6d6480',
      grass: '#6d6480',
      grassPatch: '#766c8a',
      rock: '#3d3452',
      rockStrata: '#322a45',
    },
    arrival: [0, 42],
    sculpt: (ground) => ground.plateau(0, 0, 33, 3, 3).ramp([0, 46, 0.8], [0, 30, 3], 5),
  },
  islet('i1', 'Gull\u2019s Thumb', 210, 60, 24),
  islet('i2', 'Two Matches', 230, -330, 26),
  islet('i3', 'The Teacup', -200, -60, 22),
  {
    ...islet('i4', 'Needle Rock', -260, 230, 26),
    sculpt: (ground) => ground.plateau(0, -4, 5, 17, 2),
  },
  islet('i5', 'Lost Button', 330, 270, 22),
  islet('i6', 'Old Molar', -190, -430, 24),
];

export const LAMP_ISLANDS: readonly LampIslandId[] = ['cinder', 'mills', 'mirror'];
