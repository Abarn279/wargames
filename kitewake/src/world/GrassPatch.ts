import * as THREE from 'three';
import { SeededRandom } from '../math/random';
import { createToonMaterial } from '../rendering/materials';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { shaderGlobals } from '../rendering/shaderGlobals';
import type { IslandTerrain } from './IslandTerrain';

/** [local x, local z, radius] of ground to be kept clear. */
export type Clearing = readonly [number, number, number];

export interface GrassOptions {
  tufts: number;
  colors: readonly [string, string];
  clearings: readonly Clearing[];
  seed: number;
}

interface Tuft {
  index: number;
  position: THREE.Vector3;
  isCut: boolean;
}

/** An island's grass. It sways with the wind and can be cut. */
export class GrassPatch {
  private readonly mesh: THREE.InstancedMesh;
  private readonly tufts: Tuft[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly land: IslandTerrain,
    private readonly options: GrassOptions,
  ) {
    const geometry = createTuftGeometry(options.colors);
    this.mesh = new THREE.InstancedMesh(geometry, grassMaterial, options.tufts);
    this.mesh.receiveShadow = true;
    this.plant();
    scene.add(this.mesh);
  }

  get color(): string {
    return this.options.colors[0];
  }

  setVisible(visible: boolean): void {
    this.mesh.visible = visible;
  }

  /** Cuts every tuft the test accepts, and returns where they stood. */
  cut(isHit: (position: THREE.Vector3) => boolean): THREE.Vector3[] {
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    const hit = this.tufts.filter((tuft) => !tuft.isCut && isHit(tuft.position));
    for (const tuft of hit) {
      tuft.isCut = true;
      this.mesh.setMatrixAt(tuft.index, hidden);
    }
    if (hit.length > 0) this.mesh.instanceMatrix.needsUpdate = true;
    return hit.map((tuft) => tuft.position);
  }

  private plant(): void {
    const { tufts, seed } = this.options;
    const random = new SeededRandom(seed);
    const spread = this.land.radius * 1.3;
    const clumps = Array.from({ length: 14 }, () => [
      (random.next() - 0.5) * spread,
      (random.next() - 0.5) * spread,
    ]);
    const matrix = new THREE.Matrix4();
    for (let attempt = 0; attempt < tufts * 20 && this.tufts.length < tufts; attempt++) {
      const [clumpX, clumpZ] = clumps[Math.floor(random.next() * clumps.length)];
      const localX = clumpX + (random.next() + random.next() - 1) * 9;
      const localZ = clumpZ + (random.next() + random.next() - 1) * 9;
      if (!this.canGrowAt(localX, localZ)) continue;
      const position = new THREE.Vector3(this.land.x + localX, 0, this.land.z + localZ);
      position.y = this.land.heightAt(position.x, position.z);
      const size = 0.7 + random.next() * 0.6;
      matrix.makeRotationY(random.next() * 6).scale(new THREE.Vector3(size, size, size));
      matrix.setPosition(position.x, position.y - 0.05, position.z);
      const index = this.tufts.length;
      this.mesh.setMatrixAt(index, matrix);
      this.tufts.push({ index, position, isCut: false });
    }
    this.mesh.count = this.tufts.length;
  }

  private canGrowAt(localX: number, localZ: number): boolean {
    const x = this.land.x + localX;
    const z = this.land.z + localZ;
    if (!this.land.covers(x, z) || !this.land.covers(x + 1, z + 1)) return false;
    const height = this.land.heightAt(x, z);
    const isLevel =
      Math.abs(this.land.heightAt(x + 0.7, z) - height) <= 0.35 &&
      Math.abs(this.land.heightAt(x, z + 0.7) - height) <= 0.35;
    const isClear = this.options.clearings.every(
      ([cx, cz, radius]) => Math.hypot(localX - cx, localZ - cz) >= radius - 0.8,
    );
    return height >= 2.1 && isLevel && isClear;
  }
}

const grassMaterial = createGrassMaterial();

function createGrassMaterial(): THREE.MeshToonMaterial {
  const material = createToonMaterial({ side: THREE.DoubleSide });
  const applyToonLook = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    applyToonLook.call(material, shader, renderer);
    shader.uniforms.time = shaderGlobals.time;
    shader.uniforms.wind = shaderGlobals.wind;
    shader.vertexShader = `uniform float time; uniform vec2 wind;\n${shader.vertexShader.replace(
      '#include <project_vertex>',
      /* glsl */ `
      vec4 blade=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        blade=instanceMatrix*blade;
      #endif
      { float bend=position.y*position.y*.75; vec3 world=(modelMatrix*blade).xyz;
        float gust=.55+.45*sin(time*3.2-dot(world.xz,wind)*.45); blade.xz+=wind*bend*gust; }
      vec4 mvPosition=modelViewMatrix*blade; gl_Position=projectionMatrix*mvPosition;`,
    )}`;
  };
  material.customProgramCacheKey = () => 'grass';
  return material;
}

function createTuftGeometry([dark, light]: readonly [string, string]): THREE.BufferGeometry {
  const tuft = new ModelBuilder();
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.26;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const place = {
      at: [sin * 0.2, 0.42, cos * 0.2],
      turn: [cos * 0.28, 0, -sin * 0.28],
    } as const;
    tuft.cone(0.13, 1, i % 2 ? dark : light, place, 3);
  }
  return tuft.toGeometry();
}
