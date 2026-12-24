import type * as THREE from 'three';
import type { PersonModel } from '../characters/PersonModel';
import { clamp, damp, lerp } from '../math/scalar';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';

const LINKS = 5;

/** A chain of five links that streams out behind Tansy at speed. */
export class Scarf {
  private readonly links: THREE.Mesh[] = [];

  constructor(person: PersonModel) {
    const collar = new ModelBuilder().torus(0.2, 0.085, PALETTE.navy, {
      at: [0, -0.02, 0],
      turn: [Math.PI / 2, 0, 0],
    });
    person.head.add(person.mesh(collar));
    for (let i = 0; i < LINKS; i++) {
      const color = i === LINKS - 1 ? '#fff0c8' : PALETTE.navy;
      const cloth = new ModelBuilder().box(0.2 - i * 0.012, 0.05, 0.27, color, {
        at: [0, 0, -0.13],
      });
      const link = person.mesh(cloth);
      if (i === 0) {
        link.position.set(0.06, -0.02, -0.17);
        person.head.add(link);
      } else {
        link.position.set(0, 0, -0.25);
        this.links[i - 1].add(link);
      }
      this.links.push(link);
    }
  }

  update(dt: number, time: number, speed: number): void {
    this.links.forEach((link, i) => {
      const hang = lerp(-1.25, 0.1, clamp(speed / 6));
      const ripple = Math.sin(time * 6 - i) * 0.14 * clamp(0.3 + speed / 8) - 0.06;
      link.rotation.x = damp(link.rotation.x, i === 0 ? hang : ripple, 8, dt);
      link.rotation.y = Math.sin(time * 4.4 - i * 0.9) * 0.18;
    });
  }
}
