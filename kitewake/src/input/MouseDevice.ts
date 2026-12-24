import type { Action, Controls } from './Controls';

const BUTTON_ACTIONS: Record<number, Action> = { 0: 'attack', 2: 'lock' };
const DRAG_SENSITIVITY = 1.5;

/** Looks around under pointer lock, or by dragging where the browser refuses to lock. */
export class MouseDevice {
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor(
    private readonly controls: Controls,
    private readonly canvas: HTMLCanvasElement,
    private readonly mayCapturePointer: () => boolean,
  ) {
    canvas.addEventListener('mousedown', (event) => this.onDown(event));
    addEventListener('mouseup', (event) => this.onUp(event));
    addEventListener('mousemove', (event) => this.onMove(event));
    addEventListener('contextmenu', (event) => event.preventDefault());
  }

  private onDown(event: MouseEvent): void {
    if (this.controls.usingTouch) return;
    this.dragging = true;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    const action = BUTTON_ACTIONS[event.button];
    if (action) this.controls.press(action);
    if (event.button === 0 && this.mayCapturePointer()) void this.capturePointer();
  }

  private onUp(event: MouseEvent): void {
    this.dragging = false;
    const action = BUTTON_ACTIONS[event.button];
    if (action) this.controls.release(action);
  }

  private onMove(event: MouseEvent): void {
    if (this.controls.usingTouch) return;
    if (document.pointerLockElement === this.canvas) {
      this.controls.addLook(event.movementX, event.movementY);
    } else if (this.dragging) {
      this.controls.addLook(
        (event.clientX - this.lastX) * DRAG_SENSITIVITY,
        (event.clientY - this.lastY) * DRAG_SENSITIVITY,
      );
      this.lastX = event.clientX;
      this.lastY = event.clientY;
    }
  }

  private async capturePointer(): Promise<void> {
    try {
      await this.canvas.requestPointerLock();
    } catch {
      // Refused by the browser or its frame. Dragging still works.
    }
  }
}
