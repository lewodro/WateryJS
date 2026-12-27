import type {Group, MeshStandardNodeMaterial} from 'three/webgpu'

type Segment = [number, number, number, number]
export interface IceMarks {
  thickness: number
  cuts: [number, number, number, number, number?][]
  faults: Segment[]
  chips: [number, number, number, number?][]
  air: [number, number, number, number, number][]
}
export interface ClearIceOptions {
  seed?: number
  marks?: IceMarks
  size?: number
  loss?: [number, number, number]
  fog?: [number, number, number]
  light?: Uint8Array
  n?: number
}
export interface ClearIce {
  object: Group
  submerged<T extends MeshStandardNodeMaterial>(material: T): T
  update(hits: ArrayLike<number>): void
  dispose(): void
}
export function iceMarks(options?: {seed?: number, thickness?: number}): IceMarks
export function createClearIce(options?: ClearIceOptions): Promise<ClearIce>
