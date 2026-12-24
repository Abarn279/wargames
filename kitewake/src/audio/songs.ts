export type SongName = 'sea' | 'isle' | 'shrine' | 'fight' | 'boss' | 'end';

/** Four bars of 12/8: 48 pulses, with one bass root per bar. Notes are MIDI numbers. */
export interface Song {
  beatsPerMinute: number;
  roots: readonly number[];
  /** Semitones above the root, picked one after another. */
  picking: readonly number[];
  /** [pulse, note] pairs. */
  melody: ReadonlyArray<readonly [number, number]>;
  /** Urgent songs always play every layer, however few lamps are lit. */
  alwaysFull?: boolean;
  urgent?: boolean;
  /** Sparse songs pick on every beat only, have no drums, and always carry their melody. */
  sparse?: boolean;
}

export const SONGS: Record<SongName, Song> = {
  sea: {
    beatsPerMinute: 92,
    roots: [50, 57, 55, 48],
    picking: [0, 7, 12, 14, 19, 14],
    melody: [
      [0, 74],
      [5, 76],
      [6, 78],
      [9, 81],
      [12, 76],
      [18, 73],
      [21, 71],
      [24, 74],
      [27, 79],
      [29, 78],
      [30, 74],
      [36, 72],
      [39, 76],
      [42, 79],
      [45, 76],
    ],
  },
  isle: {
    beatsPerMinute: 76,
    roots: [53, 50, 58, 48],
    picking: [0, 12, 7, 16, 12, 7],
    melody: [
      [0, 77],
      [3, 81],
      [8, 79],
      [12, 77],
      [15, 74],
      [24, 70],
      [27, 74],
      [30, 77],
      [36, 76],
      [42, 72],
    ],
  },
  shrine: {
    beatsPerMinute: 58,
    roots: [45, 46, 45, 41],
    picking: [0, 13, 7, 0, 12, 6],
    melody: [
      [0, 69],
      [9, 70],
      [24, 64],
      [33, 65],
    ],
    sparse: true,
  },
  fight: {
    beatsPerMinute: 126,
    roots: [45, 45, 48, 44],
    picking: [0, 12, 7, 0, 10, 7],
    melody: [
      [0, 69],
      [2, 72],
      [3, 71],
      [12, 69],
      [15, 67],
      [24, 72],
      [26, 76],
      [27, 74],
      [36, 68],
      [39, 71],
      [42, 74],
    ],
    alwaysFull: true,
    urgent: true,
  },
  boss: {
    beatsPerMinute: 138,
    roots: [38, 39, 38, 44],
    picking: [0, 12, 13, 0, 7, 6],
    melody: [
      [0, 74],
      [3, 75],
      [5, 74],
      [9, 68],
      [12, 75],
      [18, 72],
      [24, 74],
      [27, 77],
      [29, 80],
      [36, 80],
      [39, 79],
      [42, 75],
    ],
    alwaysFull: true,
    urgent: true,
  },
  end: {
    beatsPerMinute: 84,
    roots: [50, 55, 57, 50],
    picking: [0, 7, 16, 12, 19, 16],
    melody: [
      [0, 78],
      [3, 81],
      [6, 86],
      [12, 83],
      [15, 79],
      [18, 81],
      [24, 76],
      [27, 79],
      [30, 85],
      [36, 81],
      [42, 86],
    ],
    alwaysFull: true,
  },
};
