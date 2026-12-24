import { randomBetween } from '../math/scalar';
import { noteFrequency, type Synth } from './Synth';

type SoundEffect = (synth: Synth, variant: number) => void;

function bellRun(notes: readonly number[], spacing: number, volume: number): SoundEffect {
  return (synth) => notes.forEach((note, i) => synth.bell(note, volume, synth.now + i * spacing));
}

/** Recipes for every sound. `variant` is a combo step, or a voice pitch for `talk`. */
export const SOUND_EFFECTS = {
  swing: (s, step) =>
    s.hiss({ from: 900 + step * 300, to: 2600, sharpness: 1.4, seconds: 0.16, volume: 0.4 }),
  hit: (s, step) => {
    s.tone({ type: 'square', from: 240 + step * 60, to: 90, seconds: 0.1, volume: 0.16 });
    s.hiss({ from: 1800, sharpness: 0.8, seconds: 0.1, volume: 0.5 });
  },
  clang: (s) => {
    s.bell(83, 0.1);
    s.hiss({ from: 4200, sharpness: 3, seconds: 0.08, volume: 0.3 });
  },
  hurt: (s) => {
    s.tone({ type: 'sawtooth', from: 320, to: 90, seconds: 0.22, volume: 0.16 });
    s.hiss({ from: 600, sharpness: 1, seconds: 0.16, volume: 0.4 });
  },
  jump: (s) => s.tone({ type: 'sine', from: 260, to: 520, seconds: 0.13, volume: 0.13 }),
  land: (s) => s.hiss({ from: 300, sharpness: 0.8, seconds: 0.09, volume: 0.35 }),
  roll: (s) => s.hiss({ from: 500, to: 1100, sharpness: 0.8, seconds: 0.24, volume: 0.3 }),
  footstep: (s) =>
    s.hiss({ from: randomBetween(500, 800), sharpness: 1.5, seconds: 0.04, volume: 0.1 }),
  shell: (s) => {
    s.tone({ type: 'sine', from: 1180, seconds: 0.08, volume: 0.12 });
    s.tone({ type: 'sine', from: 1570, seconds: 0.16, volume: 0.12, at: s.now + 0.06 });
  },
  heal: (s) =>
    [72, 76, 79].forEach((note, i) =>
      s.tone({
        type: 'sine',
        from: noteFrequency(note),
        seconds: 0.3,
        volume: 0.12,
        at: s.now + i * 0.07,
      }),
    ),
  pop: (s) => {
    s.tone({ type: 'sine', from: 500, to: 60, seconds: 0.28, volume: 0.3 });
    s.hiss({ from: 900, to: 200, sharpness: 0.6, seconds: 0.22, volume: 0.4 });
  },
  flare: (s) => {
    s.hiss({ from: 1400, to: 4000, sharpness: 0.7, seconds: 0.35, volume: 0.45 });
    s.tone({ type: 'sawtooth', from: 500, to: 1100, seconds: 0.18, volume: 0.05 });
  },
  burn: (s) => s.hiss({ from: 1200, to: 500, sharpness: 0.5, seconds: 0.5, volume: 0.4 }),
  bell: (s) => {
    s.bell(74, 0.3);
    s.bell(81, 0.12);
  },
  gust: (s) => s.hiss({ from: 300, to: 1200, sharpness: 1.2, seconds: 1.7, volume: 0.5 }),
  kite: (s) => s.hiss({ from: 700, to: 1700, sharpness: 1, seconds: 0.3, volume: 0.35 }),
  splash: (s) => s.hiss({ from: 1500, to: 300, sharpness: 0.5, seconds: 0.4, volume: 0.5 }),
  talk: (s, pitch) =>
    s.tone({
      type: 'triangle',
      from: pitch * randomBetween(0.9, 1.15),
      to: pitch,
      seconds: 0.05,
      volume: 0.07,
    }),
  gate: (s) => {
    s.tone({ type: 'sawtooth', from: 70, to: 50, seconds: 0.7, volume: 0.12 });
    s.hiss({ from: 200, sharpness: 1, seconds: 0.7, volume: 0.5 });
  },
  select: (s) => s.tone({ type: 'sine', from: 660, to: 880, seconds: 0.07, volume: 0.1 }),
  chest: bellRun([62, 66, 69, 74, 78], 0.11, 0.11),
  lamp: bellRun([50, 57, 62, 66, 69, 74, 81], 0.16, 0.13),
  slam: (s) => {
    s.tone({ type: 'sine', from: 110, to: 28, seconds: 0.6, volume: 0.6 });
    s.hiss({ from: 160, sharpness: 0.5, seconds: 0.5, volume: 0.8 });
  },
  mirror: (s) => s.bell(86, 0.1),
  dodge: (s) => s.tone({ type: 'sine', from: 900, to: 1800, seconds: 0.3, volume: 0.12 }),
  toll: (s) => {
    s.bell(38, 0.5);
    s.bell(45, 0.3);
    s.bell(62, 0.2);
  },
} satisfies Record<string, SoundEffect>;

export type SoundName = keyof typeof SOUND_EFFECTS;
