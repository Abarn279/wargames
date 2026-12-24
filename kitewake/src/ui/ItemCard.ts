import { find, setShown } from './dom';

/** Names and explains something new. */
export class ItemCard {
  private readonly card = find('#card');
  private readonly title = find('#card h2');
  private readonly text = find('#card p');
  private readonly footer = find('#card small');

  constructor(onClick: () => void) {
    this.card.addEventListener('click', onClick);
  }

  show(title: string, text: string, footer: string): void {
    this.title.textContent = title;
    this.text.textContent = text;
    this.footer.textContent = footer;
    setShown(this.card, true);
  }

  hide(): void {
    setShown(this.card, false);
  }
}
