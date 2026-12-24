import { find } from './dom';

export interface TitleScreenOptions {
  hasSave: boolean;
  onContinue: () => void;
  onNewGame: () => void;
}

export class TitleScreen {
  private readonly screen = find('#title');

  constructor({ hasSave, onContinue, onNewGame }: TitleScreenOptions) {
    const start = find('#start');
    const newGame = find('#new-game');
    if (hasSave) start.textContent = 'Continue';
    newGame.hidden = !hasSave;
    start.addEventListener('click', onContinue);
    newGame.addEventListener('click', onNewGame);
    find('#loading').remove();
    find('#title .buttons').hidden = false;
  }

  hide(): void {
    this.screen.classList.add('off');
  }
}
