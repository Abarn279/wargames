import { Game } from './game/Game';
import './styles.css';
import { find } from './ui/dom';

declare global {
  interface Window {
    /** For debugging, and for driving the game from browser tests. */
    kitewake: Game;
    /** Present when the game runs as a Claude artifact. */
    claude?: { hot?: { snapshot?: (save: () => object) => void } };
  }
}

const game = new Game(find<HTMLCanvasElement>('#view'));
window.kitewake = game;
game.start();

// Artifact pages are swapped for newer versions while open, so save before that happens.
window.claude?.hot?.snapshot?.(() => {
  if (!game.isOnTitleScreen) game.save();
  return {};
});
