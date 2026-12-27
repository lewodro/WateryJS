import type { BufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'

export type SurfaceSample = (x: number, z: number) => number

export interface LivingOptions {
  /** Width of the centred square in metres. Defaults to 6. */
  size?: number
  quality?: 'low' | 'high'
  seed?: number
}

export interface LivingLayer {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>
  update(elapsedSeconds: number): void
  dispose(): void
}

export interface DuckweedOptions extends LivingOptions {
  coverage?: SurfaceSample
  sunlight?: SurfaceSample
}

export interface Duckweed extends LivingLayer {
  touch(x: number, z: number): void
  dent(x: number, z: number, radius: number, depth: number): void
}

export interface SurfaceFilmOptions extends LivingOptions {
  warm?: boolean
}

export interface ClingingFoamOptions extends LivingOptions {
  height?: SurfaceSample
  segments?: number
}

export interface ClingingFoam extends LivingLayer {
  wash(level: number): void
  washAt(x: number, z: number, level: number): void
  surge(level: number, seconds: number): void
}

export declare function createDuckweed(options?: DuckweedOptions): Duckweed
export declare function createSurfaceFilm(options?: SurfaceFilmOptions): LivingLayer
export declare function createClingingFoam(options?: ClingingFoamOptions): ClingingFoam
export declare function shoreSampler(position: Pick<BufferAttribute, 'getY'>, segments: number, size?: number): SurfaceSample
