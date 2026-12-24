/** The glowing arc drawn behind a swing. */
export interface SlashArc {
  /** How far through the swing, 0..1. */
  progress: number;
  overhead?: boolean;
  /** Which way the hook travels. */
  direction?: 1 | -1;
  /** Extra turn around the body, for the spin. */
  turn?: number;
}

/** Where every joint wants to be, in radians. The model eases towards it. */
export interface Pose {
  leftArm: number;
  rightArm: number;
  leftArmSpread: number;
  rightArmSpread: number;
  leftLeg: number;
  rightLeg: number;
  lean: number;
  hipHeight: number;
  /** Somersault around the hips. */
  tumble: number;
  /** Turn of the hips relative to the feet. */
  twist: number;
  hook: 'onBack' | 'level' | 'raised';
  /** Arms snap rather than ease during a swing. */
  isSnappy: boolean;
  hasKiteOpen: boolean;
  slash: SlashArc | null;
}

export const STANDING: Readonly<Pose> = {
  leftArm: 0,
  rightArm: 0,
  leftArmSpread: 0.15,
  rightArmSpread: -0.15,
  leftLeg: 0,
  rightLeg: 0,
  lean: 0,
  hipHeight: 0.47,
  tumble: 0,
  twist: 0,
  hook: 'onBack',
  isSnappy: false,
  hasKiteOpen: false,
  slash: null,
};
