import * as THREE from 'three';
import { createFlashableMaterial } from '../rendering/materials';
import { ModelBuilder } from '../rendering/ModelBuilder';

export interface PersonLook {
  skin: string;
  hair: string;
  coat: string;
  trim: string;
  leggings: string;
  boots: string;
  apron?: string;
  bearded?: boolean;
  size?: number;
  /** Hair and hat, which do most to tell people apart. */
  headwear: (look: PersonLook) => ModelBuilder;
}

const INK = '#2a1a35';

/** A jointed figure. The groups are joints; whoever owns the model poses them. */
export class PersonModel {
  readonly root = new THREE.Group();
  readonly hips = new THREE.Group();
  readonly head = new THREE.Group();
  readonly torso: THREE.Mesh;
  readonly leftArm: THREE.Group;
  readonly rightArm: THREE.Group;
  readonly leftLeg: THREE.Group;
  readonly rightLeg: THREE.Group;
  readonly material = createFlashableMaterial();

  constructor(private readonly look: PersonLook) {
    this.torso = this.mesh(this.buildCoat());
    this.head.add(this.mesh(this.buildHead()));
    this.head.position.y = 0.72;
    this.leftArm = this.createArm(1);
    this.rightArm = this.createArm(-1);
    this.leftLeg = this.createLeg(1);
    this.rightLeg = this.createLeg(-1);
    this.hips.position.y = 0.47;
    this.hips.add(this.torso, this.head, this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);
    this.root.add(this.hips);
    this.root.scale.setScalar(look.size ?? 1);
  }

  /** Builds a mesh that flashes along with the rest of the figure. */
  mesh(builder: ModelBuilder): THREE.Mesh {
    return builder.toMesh({ material: this.material });
  }

  private buildCoat(): ModelBuilder {
    const { coat, trim, apron } = this.look;
    const profile = [
      [0, 0],
      [0.4, 0],
      [0.42, 0.06],
      [0.3, 0.42],
      [0.2, 0.66],
      [0.12, 0.72],
      [0, 0.72],
    ] as const;
    const builder = new ModelBuilder()
      .lathe(profile, coat, { at: [0, -0.12, 0] })
      .torus(0.405, 0.035, trim, { at: [0, -0.08, 0], turn: [Math.PI / 2, 0, 0] })
      .cylinder(0.035, 0.035, 0.02, trim, { at: [0, 0.2, 0.33], turn: [1.3, 0, 0] })
      .cylinder(0.035, 0.035, 0.02, trim, { at: [0, 0.36, 0.27], turn: [1.3, 0, 0] });
    if (apron) builder.box(0.34, 0.5, 0.04, apron, { at: [0, 0.18, 0.3], turn: [-0.28, 0, 0] });
    return builder;
  }

  private buildHead(): ModelBuilder {
    const { skin, hair, bearded, headwear } = this.look;
    const builder = new ModelBuilder()
      .sphere(0.3, skin, { at: [0, 0.22, 0], scale: [1, 0.96, 0.94] }, 14)
      .sphere(0.05, skin, { at: [0, 0.18, 0.29] })
      .sphere(0.07, skin, { at: [0.29, 0.2, 0] })
      .sphere(0.07, skin, { at: [-0.29, 0.2, 0] })
      .box(0.09, 0.02, 0.02, '#7a3245', { at: [0, 0.085, 0.275], turn: [0.2, 0, 0] });
    for (const side of [-1, 1]) {
      builder
        .sphere(0.045, INK, { at: [side * 0.11, 0.25, 0.265], scale: [1, 1.5, 0.5] }, 8)
        .box(0.1, 0.022, 0.02, hair, {
          at: [side * 0.115, 0.37, 0.262],
          turn: [-0.2, side * 0.3, side * -0.12],
        })
        .sphere(0.05, '#e88b7a', { at: [side * 0.19, 0.13, 0.225], scale: [1, 0.6, 0.4] }, 8);
    }
    if (bearded) builder.sphere(0.22, hair, { at: [0, 0.02, 0.13], scale: [1, 1, 0.8] });
    return builder.append(headwear(this.look));
  }

  private createArm(side: 1 | -1): THREE.Group {
    const { coat, skin } = this.look;
    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.56, 0);
    const sleeve = new ModelBuilder()
      .cylinder(0.075, 0.11, 0.36, coat, { at: [side * 0.03, -0.16, 0], turn: [0, 0, side * 0.12] })
      .sphere(0.085, skin, { at: [side * 0.055, -0.38, 0] });
    arm.add(this.mesh(sleeve));
    return arm;
  }

  private createLeg(side: 1 | -1): THREE.Group {
    const { leggings, boots } = this.look;
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, -0.05, 0);
    const boot = new ModelBuilder()
      .cylinder(0.08, 0.08, 0.3, leggings, { at: [0, -0.12, 0] })
      .cylinder(0.1, 0.12, 0.24, boots, { at: [0, -0.28, 0] })
      .sphere(0.13, boots, { at: [0, -0.36, 0.06], scale: [0.9, 0.6, 1.3] });
    leg.add(this.mesh(boot));
    return leg;
  }
}
