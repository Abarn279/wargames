import type { GameContext } from '../game/GameContext';
import type { Belonging } from '../game/Progress';
import { find, setShown } from './dom';

const TOAST_SECONDS = 3.6;
const HINT_SECONDS = 6;
/** Belongings that add buttons or key hints. */
const TOOLS: readonly Belonging[] = ['hook', 'bell', 'flare', 'kite'];

/** What hides the HUD: the title screen and cutscenes. */
export type ScreenMode = 'title' | 'cinematic' | 'play';

/** Health, shells, messages and prompts. */
export class Hud {
  private readonly flames = find('#flames');
  private readonly shells = find('#shells b');
  private readonly windArrow = find<SVGElement>('#wind svg');
  private readonly prompt = find('#prompt');
  private readonly promptLabel = find('#prompt span');
  private readonly message = find('#toast');
  private readonly place = find('#place');
  private messageSeconds = 0;
  private lastPlace = '';

  constructor(private readonly game: GameContext) {
    this.prompt.addEventListener('click', () => game.controls.tap('use'));
  }

  /** Call whenever health, shells or belongings change. */
  refresh(): void {
    const { player, progress } = this.game;
    const flames = Array.from({ length: player.maxHealth / 2 }, (_, i) =>
      createFlame(player.health - i * 2),
    );
    this.flames.replaceChildren(...flames);
    this.shells.textContent = String(progress.shells);
    document.body.dataset.has = TOOLS.filter((tool) => progress.has(tool)).join(' ');
  }

  toast(text: string, seconds = TOAST_SECONDS): void {
    this.message.textContent = text;
    this.messageSeconds = seconds;
    setShown(this.message, true);
  }

  /** Explains something once per save. Waits its turn if another message has just appeared. */
  hint(id: string, text: string): void {
    const { hintsSeen } = this.game.progress;
    if (hintsSeen.has(id) || this.messageSeconds > 1.5) return;
    hintsSeen.add(id);
    this.toast(text, HINT_SECONDS);
  }

  showPrompt(label: string | null): void {
    setShown(this.prompt, label !== null);
    if (label !== null && this.promptLabel.textContent !== label) {
      this.promptLabel.textContent = label;
    }
  }

  announcePlace(name: string): void {
    if (name === this.lastPlace) return;
    this.lastPlace = name;
    this.place.textContent = name;
    setShown(this.place, false);
    // Reading the width restarts the animation.
    void this.place.offsetWidth;
    setShown(this.place, true);
  }

  /** Lets the same place be announced again on the next visit. */
  forgetPlace(): void {
    this.lastPlace = '';
  }

  setMode(mode: ScreenMode): void {
    document.body.dataset.mode = mode;
  }

  update(realDt: number): void {
    this.messageSeconds -= realDt;
    if (this.messageSeconds < 0) setShown(this.message, false);
    const { wind, camera } = this.game;
    this.windArrow.style.transform = `rotate(${camera.heading - wind.heading}rad)`;
  }
}

/** One lantern flame, worth two points of health. */
function createFlame(health: number): SVGElement {
  const template = find<HTMLTemplateElement>('#flame');
  const flame = template.content.firstElementChild!.cloneNode(true) as SVGElement;
  if (health >= 2) flame.classList.add('full');
  else if (health === 1) flame.classList.add('half');
  return flame;
}
