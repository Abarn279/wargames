import type { GameContext } from '../game/GameContext';
import { groundDistance } from '../math/heading';
import type { Archipelago } from '../islands/Archipelago';
import { LAMP_ISLANDS } from '../world/islandSpecs';
import { isInterior } from '../world/Terrain';

export interface Marker {
  x: number;
  y: number;
  z: number;
  label: string;
}

export interface Objective {
  text: string;
  markers: Marker[];
}

/** Works out what to do next from what has been done, so it can never fall out of step. */
export class Objectives {
  constructor(
    private readonly game: GameContext,
    private readonly archipelago: Archipelago,
  ) {}

  current(): Objective {
    const { player, progress, terrain } = this.game;
    if (isInterior(player.position)) return this.archipelago.kiln.objective();
    if (progress.isFinished) {
      return { text: 'The sea is awake. Sail anywhere.', markers: [] };
    }
    const prologue = this.archipelago.thistle.prologue();
    if (prologue) return prologue;
    if (progress.allLampsLit) return this.answerTheHush();
    const island = player.isSailing ? null : terrain.islandAt(player.position);
    const local = island && this.archipelago.find(island.id).objective();
    return local ?? this.relightTheLamps();
  }

  private answerTheHush(): Objective {
    const quiet = this.game.terrain.island('quiet');
    const hasArrived = groundDistance(this.game.player.position, quiet) < 60;
    const marker = { x: quiet.x, y: 15, z: quiet.z, label: 'The Quiet' };
    return { text: 'Sail north and answer the Hush', markers: hasArrived ? [] : [marker] };
  }

  private relightTheLamps(): Objective {
    const { progress, terrain } = this.game;
    const markers = LAMP_ISLANDS.filter((id) => !progress.isLampLit(id)).map((id) => {
      const { x, z, name } = terrain.island(id);
      return { x, y: 24, z, label: name };
    });
    return { text: `Relight the lamps (${progress.lampsLit} of 3)`, markers };
  }
}
