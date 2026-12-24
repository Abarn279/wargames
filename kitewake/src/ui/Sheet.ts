import { find, setShown } from './dom';

/** A full-screen panel that pauses the game while it is open. */
export class Sheet {
  protected readonly element: HTMLElement;

  constructor(selector: string) {
    this.element = find(selector);
  }

  get isOpen(): boolean {
    return this.element.classList.contains('on');
  }

  open(): void {
    setShown(this.element, true);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close(): void {
    setShown(this.element, false);
  }
}
