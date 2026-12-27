import type {Group} from 'three'

export interface BarrelOptions {
  cache: ArrayBuffer
  quality?: 'realtime' | 'film'
}

export interface BarrelChunk {
  chunk: Uint8Array
  origin: number
  lateral: number
}

export interface BarrelFrame {
  volume: Uint8Array
  drops: Uint8Array
  origin: number
  lateral: number
}

export interface Barrel {
  readonly group: Group
  readonly first: number
  readonly count: number
  readonly resolution: number
  decode(index: number): Promise<BarrelFrame>
  update(frame: BarrelFrame): void
  dispose(): void
}

export function createBarrel(options: BarrelOptions): Barrel
export function indexBarrel(buffer: ArrayBuffer): {r:number,first:number,frames:BarrelChunk[]}
export function decodeBarrel(frame: BarrelChunk,r: number): Promise<BarrelFrame>
export function openBarrel(options: {url: string | URL, quality?: 'film' | 'realtime'}): Promise<Barrel>
