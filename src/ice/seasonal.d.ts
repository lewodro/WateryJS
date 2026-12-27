import type {BufferGeometry, MeshBasicNodeMaterial, Node, Texture} from 'three/webgpu'

export type SeasonalIceKind = 'lake' | 'puddle' | 'vessel'
export type SeasonalIceOptions = {
  kind?: SeasonalIceKind
  quality?: 'light' | 'high'
  seed?: number
} & ({bed: Texture, cover: Texture} | {bed?: never, cover?: never})

export interface SeasonalIce {
  material: MeshBasicNodeMaterial
  size: number
  segments: number
  margin: BufferGeometry | null
  plates?: BufferGeometry
  backgroundNode: Node
  controls: Record<'thickness' | 'age' | 'bubbles' | 'cracks' | 'snow', {value: number}>
  /** World X and Z in metres. Returns seconds to release, or Infinity. */
  step(x: number, z: number): number
  /** Absolute seconds since step. Returns the normalized damage. */
  update(seconds: number): number
  reset(): void
  dispose(): void
}

export function createSeasonalIce(options?: SeasonalIceOptions): Promise<SeasonalIce>
