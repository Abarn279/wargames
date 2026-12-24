import { find, setShown } from './dom';

/** The large dial for choosing where the wind should blow. */
export class WindRose {
  private readonly rose = find('#rose');
  private readonly arrow = find<SVGGElement>('#rose g');
  private readonly instructions = find('#rose p');

  show(usingTouch: boolean): void {
    this.instructions.textContent = usingTouch
      ? 'Push the stick, then let go'
      : 'Point the wind with WASD, then press R';
    setShown(this.rose, true);
  }

  /** Points the arrow, given its heading relative to the camera. */
  point(relativeHeading: number): void {
    this.arrow.style.transform = `rotate(${-relativeHeading}rad)`;
  }

  hide(): void {
    setShown(this.rose, false);
  }
}
