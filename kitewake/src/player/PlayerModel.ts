import * as THREE from 'three';
import { createKiteModel } from '../boat/kiteModel';
import { lanternPinBob } from '../characters/headwear';
import { PersonModel } from '../characters/PersonModel';
import { damp, lerp } from '../math/scalar';
import { groupOf, ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { Pose, SlashArc } from './Pose';
import { Scarf } from './Scarf';

const EASY = 18;
const SNAPPY = 45;

export interface ModelStatus {
  position: THREE.Vector3;
  heading: number;
  time: number;
  /** How fast the scarf thinks we are going. */
  airSpeed: number;
  /** Turn of the head towards a locked target. */
  headTurn: number;
  hasHook: boolean;
  isFlashing: boolean;
  isVisible: boolean;
  /** The next strike hits triple, so its arc is drawn in another colour. */
  isRiposteReady: boolean;
}

/** Tansy's body, scarf, boathook and kite. Poses go in, joints ease towards them. */
export class PlayerModel {
  private readonly person = new PersonModel({
    skin: '#8a5238',
    hair: '#2f8f8a',
    coat: '#f4b22f',
    trim: '#fff0c8',
    leggings: '#2d3568',
    boots: '#d8453c',
    headwear: lanternPinBob,
  });
  private readonly scarf = new Scarf(this.person);
  private readonly hook = createHookModel();
  private readonly kite = createKiteModel(0.62);
  private readonly slash: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly slashPivot: THREE.Group;
  private lean = 0;

  constructor(scene: THREE.Scene) {
    this.slash = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 2.5, 26, 1, 0, 2.5),
      new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.slash.rotation.x = -Math.PI / 2;
    this.slashPivot = groupOf(this.slash);
    this.slashPivot.position.y = 0.85;
    this.kite.position.y = 2.15;
    this.person.root.add(this.kite, this.slashPivot);
    scene.add(this.person.root);
  }

  update(dt: number, pose: Pose, status: ModelStatus): void {
    const { root, material } = this.person;
    root.position.copy(status.position);
    root.rotation.y = status.heading;
    root.visible = status.isVisible;
    material.emissiveIntensity = status.isFlashing ? 0.8 : 0;
    this.poseLimbs(dt, pose);
    this.poseBody(dt, pose, status);
    this.holdHook(pose, status.hasHook);
    this.drawSlash(pose.slash, status.isRiposteReady);
    this.kite.visible = pose.hasKiteOpen;
    this.scarf.update(dt, status.time, status.airSpeed);
  }

  private poseLimbs(dt: number, pose: Pose): void {
    const { leftArm, rightArm, leftLeg, rightLeg } = this.person;
    const armRate = pose.isSnappy ? SNAPPY : EASY;
    leftArm.rotation.x = damp(leftArm.rotation.x, pose.leftArm, armRate, dt);
    rightArm.rotation.x = damp(rightArm.rotation.x, pose.rightArm, armRate, dt);
    leftArm.rotation.z = damp(leftArm.rotation.z, pose.leftArmSpread, EASY, dt);
    rightArm.rotation.z = damp(rightArm.rotation.z, pose.rightArmSpread, EASY, dt);
    leftLeg.rotation.x = damp(leftLeg.rotation.x, pose.leftLeg, EASY, dt);
    rightLeg.rotation.x = damp(rightLeg.rotation.x, pose.rightLeg, EASY, dt);
  }

  private poseBody(dt: number, pose: Pose, { time, headTurn }: ModelStatus): void {
    const { hips, torso, head } = this.person;
    const breath = Math.sin(time * 2.2) * 0.02;
    this.lean = damp(this.lean, pose.lean, 12, dt);
    hips.position.y = pose.hipHeight;
    hips.rotation.x = pose.tumble + this.lean;
    hips.rotation.y = pose.twist;
    torso.scale.y = 1 + breath;
    head.position.y = 0.72 + breath;
    head.rotation.y = damp(head.rotation.y, headTurn, 8, dt);
    head.rotation.x = damp(head.rotation.x, -pose.lean * 0.8, 8, dt);
  }

  private holdHook(pose: Pose, isOwned: boolean): void {
    const { hook } = this;
    hook.visible = isOwned;
    if (pose.hook === 'onBack') {
      this.person.hips.add(hook);
      hook.position.set(0, 0.3, -0.36);
      hook.rotation.set(0, 0, 0.7);
    } else {
      this.person.rightArm.add(hook);
      hook.position.set(-0.05, -0.38, 0.1);
      hook.rotation.set(pose.hook === 'raised' ? 1.2 : 1.7, 0, 0);
    }
  }

  private drawSlash(arc: SlashArc | null, isRiposte: boolean): void {
    this.slash.visible = arc !== null;
    if (!arc) return;
    const { progress, overhead = false, direction = 1, turn = 0 } = arc;
    this.slash.material.opacity = 0.75 * (1 - progress);
    this.slash.material.color.set(isRiposte ? '#8ff0e0' : '#fff3c4');
    if (overhead) {
      this.slashPivot.rotation.set(0, 0, Math.PI / 2);
      this.slash.rotation.z = lerp(0.4, -0.9, progress);
    } else {
      this.slashPivot.rotation.set(0, turn, direction * 0.25);
      this.slash.rotation.z = -Math.PI / 2 - 1.25 + direction * lerp(-0.6, 0.6, progress);
    }
  }
}

const createHookModel = (): THREE.Mesh =>
  new ModelBuilder()
    .cylinder(0.035, 0.04, 1.75, PALETTE.wood, { at: [0, 0.35, 0] }, 7)
    .cylinder(0.055, 0.055, 0.16, PALETTE.gold, { at: [0, 1.15, 0] })
    .cone(0.055, 0.32, '#ffe9a8', { at: [0, 1.42, 0] }, 7)
    .torus(0.17, 0.038, PALETTE.gold, { at: [0, 1.2, 0.16], turn: [0, Math.PI / 2, 0] })
    .sphere(0.055, PALETTE.red, { at: [0, -0.52, 0] })
    .toMesh();
