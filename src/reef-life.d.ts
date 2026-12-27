import type { Group } from 'three'

/** Geometry and baked animation data for transfer from a worker. */
export interface ReefDetail {
  attributes: Record<'position' | 'normal' | 'pigment' | 'bend' | 'relief', {
    array: Float32Array
    itemSize: number
  }>
  sections: Array<{
    indices: Uint32Array
    center: [number, number, number]
    radius: number
  }>
  focus: number | null
  lightField: Uint8Array
  leaves: Uint8Array
  shelters: Array<{ tip: { x: number, y: number, z: number }, a: number, w: number }>
  swimSeed: number
  lanes: [number, number, number, number, number][]
  profiles: Array<Array<Float32Array | undefined>>
}

export interface ReefLifeOptions {
  seed?: number
  light?: boolean
  preview?: boolean
  /** Build a local opening at this X coordinate in metres. Defaults to the full dive. */
  focus?: number | null
  /** Restore a payload built with the same quality and seed. */
  initial?: ReefDetail | null
}

export interface ReefLife {
  group: Group
  /** Shares live buffers. Transfer only from a producer that has finished using them. */
  detail(): ReefDetail
  /** Replace the regional geometry with the full dive between frames. */
  refine(data: ReefDetail, blend?: boolean): void
  /** Set distance visibility from zero to one after refine(data, true). */
  reveal(amount: number): void
  /** Seek to absolute time in seconds. */
  update(seconds: number): void
  dispose(): void
}

export function createReefLife(options?: ReefLifeOptions): ReefLife
