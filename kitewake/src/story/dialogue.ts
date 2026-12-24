export interface Choice {
  label: string;
  choose(): void;
}

/** One box of text, spoken by someone or written on something. */
export interface Line {
  speaker: string;
  text: string;
  choices?: Choice[];
  /** Happens when the reader moves on. */
  then?: () => void;
}

/** Several boxes in a row from the same speaker. */
export const speech = (speaker: string, ...texts: string[]): Line[] =>
  texts.map((text) => ({ speaker, text }));
