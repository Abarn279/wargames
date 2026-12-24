import { find, setShown } from './dom';

/** Fades to dark, changes something unseen, and fades back. */
export class ScreenFade {
  private readonly overlay = find('#fade');
  private pending = 0;

  /** True until the last change has been made. */
  get isActive(): boolean {
    return this.pending > 0;
  }

  through(change: () => void, milliseconds = 420): void {
    this.pending++;
    setShown(this.overlay, true);
    setTimeout(() => {
      this.pending--;
      change();
      setShown(this.overlay, this.isActive);
    }, milliseconds);
  }
}
