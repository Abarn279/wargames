import type { Action, Controls } from './Controls';

const KEY_ACTIONS: Record<string, Action> = {
  Space: 'jump',
  ShiftLeft: 'roll',
  ShiftRight: 'roll',
  KeyJ: 'attack',
  KeyF: 'flare',
  KeyR: 'bell',
  KeyE: 'use',
  Enter: 'use',
  KeyQ: 'lock',
  Tab: 'lock',
  KeyM: 'chart',
  Escape: 'pause',
  KeyP: 'pause',
};

export class KeyboardDevice {
  private readonly keysDown = new Set<string>();

  constructor(private readonly controls: Controls) {
    addEventListener('keydown', (event) => this.onKeyDown(event));
    addEventListener('keyup', (event) => this.onKeyUp(event));
    addEventListener('blur', () => {
      this.keysDown.clear();
      controls.releaseEverything();
    });
  }

  private onKeyDown(event: KeyboardEvent): void {
    const pressingButton = event.target instanceof HTMLButtonElement && event.code === 'Enter';
    if (pressingButton) return;
    const action = KEY_ACTIONS[event.code];
    if (action || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    this.keysDown.add(event.code);
    if (action) this.controls.press(action);
    this.updateStick();
  }

  private onKeyUp(event: KeyboardEvent): void {
    this.keysDown.delete(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) this.controls.release(action);
    this.updateStick();
  }

  private updateStick(): void {
    const axis = (positive: string[], negative: string[]): number =>
      Number(positive.some((key) => this.keysDown.has(key))) -
      Number(negative.some((key) => this.keysDown.has(key)));
    const x = axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
    const y = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    this.controls.setStick('keyboard', x, y);
  }
}
