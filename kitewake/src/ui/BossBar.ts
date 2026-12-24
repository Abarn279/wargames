import { clamp } from '../math/scalar';
import { find, setShown } from './dom';

export class BossBar {
  private readonly bar = find('#boss');
  private readonly fill = find('#boss i');

  show(): void {
    setShown(this.bar, true);
  }

  hide(): void {
    setShown(this.bar, false);
  }

  update(fraction: number): void {
    this.fill.style.width = `${clamp(fraction) * 100}%`;
  }
}
