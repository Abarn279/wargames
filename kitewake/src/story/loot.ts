import type { Belonging } from '../game/Progress';

export type Treasure = Belonging | 'flask';
/** What a chest can hold. */
export type Loot = Treasure | { shells: number };

export const TREASURE_CARDS: Record<Treasure, { title: string; text: string }> = {
  hook: {
    title: 'The boathook',
    text: 'Three quick strikes, or hold and release for a spin. Hold your target with Q (right mouse, or Lock).',
  },
  bell: {
    title: 'The weather bell',
    text: 'Ring it with R (or Bell), choose a direction, and ring again. The wind obeys.',
  },
  flare: {
    title: 'The flare caster',
    text: 'Press F (or Flare) to throw fire. It lights lamps, snuffs snuffers and dazzles wardens.',
  },
  kite: {
    title: 'Pell\u2019s big kite',
    text: 'Jump, then hold jump in the air to glide. Gold rings on the ground mean rising air.',
  },
  flask: {
    title: 'A flask of lamp oil',
    text: 'Your lantern burns brighter. One more flame.',
  },
  sail: { title: 'A silk kite', text: 'Thimble is much faster now. Try not to scream.' },
  brass: { title: 'A brass hook tip', text: 'Every strike hits harder.' },
};
