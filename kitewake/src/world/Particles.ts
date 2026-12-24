import * as THREE from 'three';
import type { Triple } from '../rendering/ModelBuilder';
import { createGlowMaterial } from '../rendering/materials';
import { randomBetween, TAU } from '../math/scalar';

const MAX_PARTICLES = 420;
const MAX_RINGS = 6;

export interface ParticleOptions {
  velocity: Triple;
  color: string;
  seconds?: number;
  size?: number;
  gravity?: number;
}

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  gravity: number;
  size: number;
  remaining: number;
  lifetime: number;
}

interface Ring {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  radius: number;
  remaining: number;
  lifetime: number;
}

/** Sparks, dust, splashes and shock rings, all drawn from fixed pools. */
export class Particles {
  private readonly mesh: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly rings: Ring[] = [];
  private nextParticle = 0;
  private nextRing = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.IcosahedronGeometry(0.16, 0);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), MAX_PARTICLES);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const [position, velocity] = [new THREE.Vector3(), new THREE.Vector3()];
      this.particles.push({ position, velocity, gravity: 0, size: 1, remaining: 0, lifetime: 1 });
      this.mesh.setColorAt(i, new THREE.Color('#fff'));
      this.mesh.setMatrixAt(i, hidden);
    }
    scene.add(this.mesh);
    for (let i = 0; i < MAX_RINGS; i++) this.rings.push(this.createRing(scene));
  }

  emit(at: Triple, options: ParticleOptions): void {
    const { velocity, color, seconds = 0.6, size = 1, gravity = 12 } = options;
    const particle = this.particles[this.nextParticle];
    particle.position.set(...at);
    particle.velocity.set(...velocity);
    Object.assign(particle, { gravity, size, remaining: seconds, lifetime: seconds });
    this.mesh.setColorAt(this.nextParticle, new THREE.Color(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.nextParticle = (this.nextParticle + 1) % MAX_PARTICLES;
  }

  /** Throws a handful of particles outwards in every direction. */
  burst(at: Triple, count: number, colors: readonly string[], speed = 5, size = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(0, TAU);
      const lift = randomBetween(-0.2, 1);
      const force = randomBetween(0.4, 1) * speed;
      this.emit(at, {
        velocity: [Math.sin(angle) * force, lift * force, Math.cos(angle) * force],
        color: colors[i % colors.length],
        seconds: randomBetween(0.35, 0.8),
        size: randomBetween(0.6, 1.5) * size,
      });
    }
  }

  /** A flat ring that spreads along the ground and fades. */
  ring([x, y, z]: Triple, radius: number, color: string, seconds = 0.4): void {
    const ring = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % MAX_RINGS;
    ring.mesh.position.set(x, y + 0.12, z);
    ring.mesh.material.color.set(color);
    ring.mesh.visible = true;
    ring.radius = radius;
    ring.remaining = ring.lifetime = seconds;
  }

  update(dt: number): void {
    const matrix = new THREE.Matrix4();
    this.particles.forEach((particle, i) => {
      if (particle.remaining <= 0) return;
      particle.remaining -= dt;
      particle.velocity.y -= particle.gravity * dt;
      particle.position.addScaledVector(particle.velocity, dt);
      const scale = Math.max(0, particle.remaining / particle.lifetime) * particle.size;
      this.mesh.setMatrixAt(
        i,
        matrix.makeScale(scale, scale, scale).setPosition(particle.position),
      );
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const ring of this.rings) this.updateRing(ring, dt);
  }

  private createRing(scene: THREE.Scene): Ring {
    const material = createGlowMaterial('#fff', 0.9);
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, radius: 1, remaining: 0, lifetime: 1 };
  }

  private updateRing(ring: Ring, dt: number): void {
    if (ring.remaining <= 0) return;
    ring.remaining -= dt;
    const progress = 1 - Math.max(0, ring.remaining / ring.lifetime);
    ring.mesh.scale.setScalar(Math.max(0.01, ring.radius * progress));
    ring.mesh.material.opacity = 1 - progress;
    ring.mesh.visible = ring.remaining > 0;
  }
}
