import type { Action, Controls } from './Controls';

const DEAD_ZONE = 0.18;
const BUTTON_ACTIONS: ReadonlyArray<readonly [number, Action]> = [
  [0, 'jump'],
  [1, 'roll'],
  [2, 'attack'],
  [3, 'use'],
  [4, 'bell'],
  [5, 'flare'],
  [6, 'lock'],
  [7, 'flare'],
  [8, 'chart'],
  [9, 'pause'],
];

const withDeadZone = (value = 0): number => (Math.abs(value) < DEAD_ZONE ? 0 : value);

/** Gamepads have no events for their buttons, so this is polled once per frame. */
export class GamepadDevice {
  private readonly buttonsDown = new Set<number>();

  constructor(private readonly controls: Controls) {}

  poll(): void {
    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    if (!pad) return;
    this.controls.setStick('gamepad', withDeadZone(pad.axes[0]), -withDeadZone(pad.axes[1]));
    this.controls.addLook(withDeadZone(pad.axes[2]) * 14, withDeadZone(pad.axes[3]) * 9);
    for (const [button, action] of BUTTON_ACTIONS) {
      const isDown = pad.buttons[button]?.pressed ?? false;
      const wasDown = this.buttonsDown.has(button);
      if (isDown && !wasDown) {
        this.controls.press(action);
        this.buttonsDown.add(button);
      } else if (!isDown && wasDown) {
        this.controls.release(action);
        this.buttonsDown.delete(button);
      }
    }
  }
}
