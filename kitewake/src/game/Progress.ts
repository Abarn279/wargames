import { LAMP_ISLANDS, type IslandId, type LampIslandId } from '../world/islandSpecs';

/** Things Tansy can own. */
export type Belonging = 'hook' | 'bell' | 'flare' | 'kite' | 'sail' | 'brass';

export type StoryFlag =
  | Belonging
  | `lamp_${LampIslandId}`
  | `c_${string}`
  | `f_${string}`
  | 'camp0'
  | 'oilshop'
  | 'ember'
  | 'k1'
  | 'k2'
  | 'k3'
  | 'cm1'
  | 'cw1'
  | `m${0 | 1 | 2}`
  | 'beam'
  | 'mirrorgate'
  | `mir${number}`
  | 'done';

export type StoryFlags = Partial<Record<StoryFlag, number>>;

/** The stored format. Its field names are fixed, because players already have saves. */
export interface SaveData {
  v: 1;
  flags: StoryFlags;
  shells: number;
  maxHp: number;
  at: IslandId;
  p: [number, number, number] | null;
  hints: string[];
}

/** What the player has done so far. */
export class Progress {
  shells: number;
  readonly hintsSeen: Set<string>;
  private readonly flags: StoryFlags;

  constructor(save: SaveData | null) {
    this.flags = { ...save?.flags };
    this.shells = save?.shells ?? 0;
    this.hintsSeen = new Set(save?.hints);
  }

  has(flag: StoryFlag): boolean {
    return Boolean(this.flags[flag]);
  }

  set(flag: StoryFlag, value = 1): void {
    this.flags[flag] = value;
  }

  /** A stored number, or undefined if nothing was ever stored. */
  value(flag: StoryFlag): number | undefined {
    return this.flags[flag];
  }

  isLampLit(id: LampIslandId): boolean {
    return this.has(`lamp_${id}`);
  }

  get lampsLit(): number {
    return LAMP_ISLANDS.filter((id) => this.isLampLit(id)).length;
  }

  get allLampsLit(): boolean {
    return this.lampsLit === LAMP_ISLANDS.length;
  }

  get isFinished(): boolean {
    return this.has('done');
  }

  exportFlags(): StoryFlags {
    return { ...this.flags };
  }
}
