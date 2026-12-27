import { bakeWaveAtlasCPU, waterBands } from '../spectrum.js'

// Four independent periodic relief fields. Bake the short octaves once so
// even the fine structure of a creek costs one filtered read per scale.
export function relief(seed = 7321, size = 512) {
  const values = new Float32Array(size * size * 4)
  const grid = new Float32Array(size * size)
  for (let channel = 0; channel < 4; channel++) {
    for (let n = 8; n <= size; n *= 2) {
      for (let i = 0; i < n*n; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        grid[i] = seed / 4294967296 - .5
      }
      const weight = 175 * (8/n)**(channel === 3 ? .61 : 1.15)
      for (let y = 0; y < size; y++) {
        const v = y*n/size, j = Math.floor(v), b = (v-j)**2*(3-2*(v-j))
        const row = j*n, next = ((j+1)%n)*n
        for (let x = 0; x < size; x++) {
          const u = x*n/size, i = Math.floor(u), a = (u-i)**2*(3-2*(u-i)), k = (i+1)%n
          values[(y*size+x)*4+channel] += weight * (
            (grid[row+i]*(1-a)+grid[row+k]*a)*(1-b) +
            (grid[next+i]*(1-a)+grid[next+k]*a)*b)
        }
      }
    }
  }
  return Uint8Array.from(new Uint8ClampedArray(values.map(x => x+128)))
}

export function seaAtlas(light) {
  const bands = waterBands.map(b => ({...b, n:light ? 64 : 128, frames:light ? 32 : 96}))
  return {size:bands[0].n, frames:bands[0].frames, data:bakeWaveAtlasCPU(undefined,0,bands)}
}

// Periodic upper envelope of clustered ellipsoid crowns. Pack height,
// horizontal normal and a per-tree leaf tint into a single filtered read.
export function crownField(seed=8149){
  const n=512, pixels=new Uint8ClampedArray(n*n*4)
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  for(let tree=0;tree<1900;tree++){
    const x=random()*n, y=random()*n, size=3+random()*8
    const base=28+random()*94, tint=52+random()*176
    for(let b=0;b<6;b++){
      const radius=size*(b===0?.81:.27+random()*.36)
      const cx=x+(random()-.5)*size, cy=y+(random()-.5)*size
      for(let j=Math.floor(cy-radius);j<=cy+radius;j++){
        for(let i=Math.floor(cx-radius);i<=cx+radius;i++){
          const u=(i-cx)/radius, v=(j-cy)/radius
          if(u*u+v*v>=1)continue
          const at=4*((i&511)+n*(j&511))
          const h=base+radius*13*Math.sqrt(1-u*u-v*v)
          if(h<=pixels[at])continue
          pixels[at]=h
          pixels[at+1]=128+121*u
          pixels[at+2]=128+121*v
          pixels[at+3]=tint+random()*31
        }
      }
    }
  }
  return new Uint8Array(pixels.buffer)
}
