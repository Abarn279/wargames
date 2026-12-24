import type { Vector3 } from 'three';
import type { GameContext } from '../game/GameContext';
import type { ItemCard } from '../ui/ItemCard';

export interface Shot {
  from: Vector3;
  lookAt: Vector3;
  seconds: number;
  onStart?: () => void;
}

/** Shows a found item long enough to be noticed before it can be dismissed. */
const MINIMUM_CARD_SECONDS = 0.5;

interface ShotSequence {
  kind: 'shots';
  shots: readonly Shot[];
  index: number;
  onEnd: () => void;
}

interface Presentation {
  kind: 'item';
  onEnd: () => void;
}

/** Runs cutscenes: sequences of camera shots, and the holding up of new belongings. */
export class Cinematics {
  private scene: ShotSequence | Presentation | null = null;
  private seconds = 0;

  constructor(
    private readonly game: GameContext,
    private readonly card: ItemCard,
  ) {}

  get isActive(): boolean {
    return this.scene !== null;
  }

  get isPresentingItem(): boolean {
    return this.scene?.kind === 'item';
  }

  get currentShot(): Shot | null {
    return this.scene?.kind === 'shots' ? this.scene.shots[this.scene.index] : null;
  }

  get shotSeconds(): number {
    return this.seconds;
  }

  play(shots: readonly Shot[], role: { armsRaised: boolean }, onEnd: () => void): void {
    this.game.player.beginScene(role);
    this.begin({ kind: 'shots', shots, index: 0, onEnd });
    shots[0].onStart?.();
  }

  presentItem(title: string, text: string, onEnd: () => void = () => {}): void {
    this.game.player.beginScene({ armsRaised: true });
    this.card.show(title, text, this.game.controls.wording('E to continue', 'Tap to continue'));
    this.begin({ kind: 'item', onEnd });
  }

  update(realDt: number): void {
    if (!this.scene) return;
    this.seconds += realDt;
    if (this.scene.kind === 'item') this.waitForDismissal();
    else if (this.seconds > this.scene.shots[this.scene.index].seconds) this.cut(this.scene);
  }

  private begin(scene: ShotSequence | Presentation): void {
    this.scene = scene;
    this.seconds = 0;
  }

  private waitForDismissal(): void {
    if (this.seconds < MINIMUM_CARD_SECONDS) return;
    if (!this.game.controls.consumeAny('use', 'attack', 'jump')) return;
    this.card.hide();
    this.end();
  }

  private cut(sequence: ShotSequence): void {
    this.seconds = 0;
    if (sequence.index === sequence.shots.length - 1) {
      this.game.camera.snap();
      this.end();
      return;
    }
    sequence.index++;
    sequence.shots[sequence.index].onStart?.();
  }

  private end(): void {
    const onEnd = this.scene?.onEnd;
    this.scene = null;
    this.game.controls.forgetPresses();
    this.game.player.endScene();
    onEnd?.();
  }
}
