import { Vector3 } from 'three';
import type { GameContext } from '../game/GameContext';
import { groundDistance } from '../math/heading';
import { clamp } from '../math/scalar';
import type { Marker, Objective, Objectives } from '../story/Objectives';
import { find } from './dom';

const MAX_MARKERS = 5;
const REFRESH_SECONDS = 0.25;
const SIDE_MARGIN = 92;
const TOP_MARGIN = 104;

interface MarkerElement {
  root: HTMLElement;
  label: HTMLElement;
}

/** The current objective, and signposts to it that stay on the edge of the screen. */
export class ObjectiveMarkers {
  private readonly text = find('#goal');
  private readonly elements: MarkerElement[];
  private objective: Objective = { text: '', markers: [] };
  private secondsUntilRefresh = 0;

  constructor(
    private readonly game: GameContext,
    private readonly objectives: Objectives,
  ) {
    const container = find('#markers');
    this.elements = Array.from({ length: MAX_MARKERS }, () => {
      const root = document.createElement('div');
      const label = document.createElement('span');
      root.append(document.createElement('i'), label);
      container.append(root);
      return { root, label };
    });
  }

  update(realDt: number): void {
    this.secondsUntilRefresh -= realDt;
    if (this.secondsUntilRefresh < 0) {
      this.secondsUntilRefresh = REFRESH_SECONDS;
      this.objective = this.objectives.current();
      this.text.textContent = this.objective.text;
    }
    this.elements.forEach((element, i) => {
      const marker = this.game.isPlaying ? this.objective.markers[i] : undefined;
      element.root.style.display = marker ? '' : 'none';
      if (marker) this.place(element, marker);
    });
  }

  private place({ root, label }: MarkerElement, marker: Marker): void {
    const { x, y } = this.toScreen(marker);
    const left = clamp((x * 0.5 + 0.5) * innerWidth, SIDE_MARGIN, innerWidth - SIDE_MARGIN);
    const top = clamp((-y * 0.5 + 0.5) * innerHeight, TOP_MARGIN, innerHeight * 0.62);
    root.style.transform = `translate(${left}px,${top}px)`;
    const metres = Math.round(groundDistance(marker, this.game.player.position));
    label.textContent = `${marker.label} ${metres} m`;
  }

  /** Screen position in -1..1. Things behind the camera are sent to the nearer side. */
  private toScreen({ x, y, z }: Marker): { x: number; y: number } {
    const { camera } = this.game.camera;
    const point = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const isAhead = point.z < 0;
    point.applyMatrix4(camera.projectionMatrix);
    if (isAhead) return point;
    const side = -point.x;
    return { x: Math.abs(side) < 1 ? (side < 0 ? -2 : 2) : side, y: -0.6 };
  }
}
