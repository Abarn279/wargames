import type { Action, Controls } from './Controls';

const STICK_REACH = 48;
const KNOB_TRAVEL = 36;
/** The left part of the screen is the stick; the rest turns the camera. */
const STICK_ZONE = 0.46;

/** A floating stick on the left, camera drag on the right, and the on-screen buttons. */
export class TouchDevice {
  private stickTouch: { id: number; x: number; y: number } | null = null;
  private lookTouch: { id: number; x: number; y: number } | null = null;

  constructor(
    private readonly controls: Controls,
    canvas: HTMLCanvasElement,
    private readonly stick: HTMLElement,
    private readonly knob: HTMLElement,
    buttons: Iterable<HTMLElement>,
  ) {
    canvas.addEventListener('touchstart', (event) => this.onStart(event), { passive: false });
    addEventListener('touchmove', (event) => this.onMove(event), { passive: true });
    addEventListener('touchend', (event) => this.onEnd(event));
    addEventListener('touchcancel', (event) => this.onEnd(event));
    for (const button of buttons) this.bindButton(button);
  }

  private bindButton(button: HTMLElement): void {
    const action = button.dataset.action as Action;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      this.controls.press(action);
    });
    button.addEventListener('pointerup', () => this.controls.release(action));
    button.addEventListener('pointercancel', () => this.controls.release(action));
  }

  private onStart(event: TouchEvent): void {
    event.preventDefault();
    this.controls.usingTouch = true;
    document.body.classList.add('touch');
    for (const touch of event.changedTouches) {
      const start = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      if (touch.clientX < innerWidth * STICK_ZONE && !this.stickTouch) {
        this.stickTouch = start;
        this.stick.style.left = `${start.x}px`;
        this.stick.style.top = `${start.y}px`;
      } else if (!this.lookTouch) {
        this.lookTouch = start;
      }
    }
  }

  private onMove(event: TouchEvent): void {
    for (const touch of event.changedTouches) {
      if (touch.identifier === this.stickTouch?.id) this.moveStick(touch, this.stickTouch);
      else if (touch.identifier === this.lookTouch?.id) {
        const { x, y } = this.lookTouch;
        this.controls.addLook((touch.clientX - x) * 2.2, (touch.clientY - y) * 2);
        this.lookTouch = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      }
    }
  }

  private moveStick(touch: Touch, origin: { x: number; y: number }): void {
    let x = (touch.clientX - origin.x) / STICK_REACH;
    let y = (touch.clientY - origin.y) / STICK_REACH;
    const length = Math.max(1, Math.hypot(x, y));
    x /= length;
    y /= length;
    this.controls.setStick('touch', x, -y);
    this.knob.style.transform = `translate(${x * KNOB_TRAVEL}px, ${y * KNOB_TRAVEL}px)`;
  }

  private onEnd(event: TouchEvent): void {
    for (const touch of event.changedTouches) {
      if (touch.identifier === this.stickTouch?.id) {
        this.stickTouch = null;
        this.controls.setStick('touch', 0, 0);
        this.controls.tap('stickReleased');
        this.knob.style.transform = this.stick.style.left = this.stick.style.top = '';
      }
      if (touch.identifier === this.lookTouch?.id) this.lookTouch = null;
    }
  }
}
