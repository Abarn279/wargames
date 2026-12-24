import type { GameContext } from '../game/GameContext';
import { find } from './dom';
import { Sheet } from './Sheet';

export class PauseMenu extends Sheet {
  constructor(game: GameContext) {
    super('#menu');
    const sound = find('#sound');
    find('#resume').addEventListener('click', () => this.close());
    sound.addEventListener('click', () => {
      sound.textContent = game.audio.toggleMute() ? 'Sound: off' : 'Sound: on';
    });
    find('#home').addEventListener('click', () => {
      this.close();
      if (!game.bossFight.isActive) game.journey.returnHome();
    });
  }
}
