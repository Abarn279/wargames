import type { GameContext } from '../game/GameContext';
import { TAU } from '../math/scalar';
import type { IslandTerrain } from '../world/IslandTerrain';
import { CHART_WIDTH } from '../world/Sea';
import { isInterior } from '../world/Terrain';
import { find } from './dom';
import { Sheet } from './Sheet';

const SIZE = 720;
const SCALE = SIZE / CHART_WIDTH;
const GRID_LINES = 8;
const INK = '#2a1a35';

/** [lowest height, colour], from high ground down to deep water. */
const HEIGHT_COLOURS = [
  [1.7, [201, 158, 92]],
  [0, [235, 200, 140]],
  [-3, [150, 205, 190]],
  [-6.5, [186, 219, 200]],
  [-Infinity, [240, 226, 196]],
] as const;

const toChart = (metres: number): number => (metres + CHART_WIDTH / 2) * SCALE;

/** A paper chart of the whole sea, redrawn each time it is opened. */
export class SeaChart extends Sheet {
  private readonly canvas = find<HTMLCanvasElement>('#chart canvas');
  private readonly context: CanvasRenderingContext2D;

  constructor(private readonly game: GameContext) {
    super('#chart');
    this.canvas.width = this.canvas.height = SIZE;
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not available');
    this.context = context;
    this.element.addEventListener('click', () => this.close());
  }

  override open(): void {
    this.drawDepths();
    this.drawGrid();
    for (const island of this.game.terrain.islands) this.drawIsland(island);
    this.drawPlayer();
    super.open();
  }

  private drawDepths(): void {
    const image = this.context.createImageData(SIZE, SIZE);
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        const height = this.game.sea.chartedHeight(column / SIZE, row / SIZE);
        const [, colour] = HEIGHT_COLOURS.find(([lowest]) => height > lowest)!;
        image.data.set([...colour, 255], (row * SIZE + column) * 4);
      }
    }
    this.context.putImageData(image, 0, 0);
  }

  private drawGrid(): void {
    const { context } = this;
    context.strokeStyle = 'rgba(42,26,53,.13)';
    context.lineWidth = 1;
    context.beginPath();
    for (let i = 1; i < GRID_LINES; i++) {
      const position = (i / GRID_LINES) * SIZE;
      context.moveTo(position, 0);
      context.lineTo(position, SIZE);
      context.moveTo(0, position);
      context.lineTo(SIZE, position);
    }
    context.stroke();
  }

  private drawIsland({ id, name, x, z, radius, spec }: IslandTerrain): void {
    const { context, game } = this;
    const [chartX, chartY] = [toChart(x), toChart(z)];
    const lighthouse = game.props.lighthouses.get(id);
    context.textAlign = 'center';
    if (lighthouse) {
      context.beginPath();
      context.arc(chartX, chartY, 9, 0, TAU);
      context.fillStyle = lighthouse.isLit ? '#f2b03d' : '#4a3d5e';
      context.fill();
      context.lineWidth = 3;
      context.strokeStyle = INK;
      context.stroke();
    }
    context.fillStyle = INK;
    if (game.progress.has(`c_${id}`) && !lighthouse) {
      context.font = '700 20px sans-serif';
      context.fillText('\u2713', chartX, chartY + 7);
    }
    context.font = `600 ${spec.isIslet ? 17 : 23}px "Alegreya Sans",sans-serif`;
    context.fillText(name, chartX, chartY + radius * SCALE + 20);
  }

  private drawPlayer(): void {
    const { context, game } = this;
    const { position, heading } = game.player;
    // The kiln is under the Cinder Stair, whatever its coordinates say.
    const { x, z } = isInterior(position) ? game.terrain.island('cinder') : position;
    context.save();
    context.translate(toChart(x), toChart(z));
    context.rotate(Math.PI - heading);
    context.beginPath();
    context.moveTo(0, -17);
    context.lineTo(11, 12);
    context.lineTo(0, 6);
    context.lineTo(-11, 12);
    context.closePath();
    context.fillStyle = '#d8513f';
    context.fill();
    context.lineWidth = 2.5;
    context.strokeStyle = '#fff7e8';
    context.stroke();
    context.restore();
  }
}
