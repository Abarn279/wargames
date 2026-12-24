import type { Vector3 } from 'three';
import { groundDistance } from '../math/heading';
import { TAU } from '../math/scalar';
import type { GameContext } from '../game/GameContext';
import { isInterior } from '../world/Terrain';

const BOARDING_REACH = 7.5;
const WHISTLE_DISTANCE = 14;
/** Too fast to step off. */
const LANDING_SPEED = 9;

interface ContextAction {
  label: string;
  perform(): void;
}

/** Works out the single thing that the "use" button would do right now. */
export class ContextActions {
  constructor(private readonly game: GameContext) {}

  update(): void {
    const { player, hud, controls } = this.game;
    const action = player.isSailing ? this.whenSailing() : this.whenAshore();
    hud.showPrompt(action?.label ?? null);
    if (action && controls.consume('use')) action.perform();
  }

  private whenSailing(): ContextAction | null {
    const { boat, player, audio } = this.game;
    if (Math.abs(boat.speed) >= LANDING_SPEED) return null;
    const landing = this.findLanding(boat.position);
    if (!landing) return null;
    return {
      label: 'Step ashore',
      perform: () => {
        player.disembark(landing.x, landing.y, landing.z);
        boat.speed = 0;
        audio.play('jump');
        this.game.save();
      },
    };
  }

  /** Looks around the boat in widening circles for somewhere dry to stand. */
  private findLanding(from: Vector3): { x: number; y: number; z: number } | null {
    const { collision } = this.game;
    for (let radius = 3; radius < 10; radius += 1.4) {
      for (let i = 0; i < 16; i++) {
        const angle = (i * TAU) / 16;
        const spot = { x: from.x + Math.sin(angle) * radius, z: from.z + Math.cos(angle) * radius };
        const y = collision.groundAt(spot.x, spot.z, 1.4);
        if (y <= -0.25 || y >= 2.4) continue;
        const isCrowded = collision.pushOut({ ...spot }, 0.5, y + 0.56, y + 1.4);
        if (!isCrowded) return { ...spot, y };
      }
    }
    return null;
  }

  private whenAshore(): ContextAction | null {
    const { player, props, progress, boat } = this.game;
    const { position } = player;
    const interactable = props.nearestInteractable(position);
    if (interactable) {
      return { label: interactable.label, perform: () => interactable.activate() };
    }
    if (isInterior(position) || !progress.has('bell')) return null;
    const distance = groundDistance(boat.position, position);
    if (distance < BOARDING_REACH && position.y < 3) {
      return { label: 'Board Thimble', perform: () => this.board() };
    }
    const isByTheSea = player.isSwimming || (player.body.grounded && position.y < 1.3);
    if (distance > WHISTLE_DISTANCE && isByTheSea) {
      return { label: 'Whistle for Thimble', perform: () => this.whistle() };
    }
    return null;
  }

  private board(): void {
    const { player, camera, boat, audio, hud, controls } = this.game;
    player.board();
    camera.lookAlong(boat.heading);
    audio.play('kite');
    hud.hint(
      'sail',
      controls.wording(
        'Steer with WASD. The kite pulls hardest downwind. R turns the wind.',
        'Push the stick where you want to go. The kite pulls hardest downwind.',
      ),
    );
  }

  private whistle(): void {
    const { audio, journey, hud } = this.game;
    audio.play('dodge');
    if (!journey.summonBoat()) hud.toast('No clear water nearby.');
  }
}
