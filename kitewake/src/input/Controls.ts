export type Action =
  | 'attack'
  | 'jump'
  | 'roll'
  | 'lock'
  | 'flare'
  | 'bell'
  | 'use'
  | 'chart'
  | 'pause'
  /** Not a button: fires when a thumb leaves the on-screen stick. */
  | 'stickReleased';

export type StickSource = 'keyboard' | 'touch' | 'gamepad';

export interface Stick {
  /** Right is positive. */
  x: number;
  /** Forward is positive. */
  y: number;
  /** How far the stick is pushed, 0..1. */
  length: number;
}

/** Device-independent record of what the player is asking for. Devices write; the game reads. */
export class Controls {
  usingTouch = false;

  private readonly held = new Set<Action>();
  private readonly pressed = new Set<Action>();
  private readonly sticks = new Map<StickSource, { x: number; y: number }>();
  private lookX = 0;
  private lookY = 0;

  /** Picks the instruction that suits the device in use. */
  wording(forKeyboard: string, forTouch: string): string {
    return this.usingTouch ? forTouch : forKeyboard;
  }

  press(action: Action): void {
    if (!this.held.has(action)) this.pressed.add(action);
    this.held.add(action);
  }

  release(action: Action): void {
    this.held.delete(action);
  }

  tap(action: Action): void {
    this.press(action);
    this.release(action);
  }

  isHeld(action: Action): boolean {
    return this.held.has(action);
  }

  /** True once per press. */
  consume(action: Action): boolean {
    return this.pressed.delete(action);
  }

  /** Consumes every listed action, and says whether any had been pressed. */
  consumeAny(...actions: Action[]): boolean {
    return actions.filter((action) => this.consume(action)).length > 0;
  }

  forgetPresses(): void {
    this.pressed.clear();
  }

  releaseEverything(): void {
    this.held.clear();
    this.sticks.clear();
  }

  setStick(source: StickSource, x: number, y: number): void {
    this.sticks.set(source, { x, y });
  }

  readStick(): Stick {
    let x = 0;
    let y = 0;
    for (const stick of this.sticks.values()) {
      x += stick.x;
      y += stick.y;
    }
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length, length: 1 } : { x, y, length };
  }

  addLook(x: number, y: number): void {
    this.lookX += x;
    this.lookY += y;
  }

  /** Camera movement since the last call. */
  takeLook(): { x: number; y: number } {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = this.lookY = 0;
    return look;
  }
}
