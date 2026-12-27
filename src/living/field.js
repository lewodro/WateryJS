// Seeded value noise. Coordinates are in lattice cells.
export function randomStream(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

export function noiseField(seed) {
  const rand = randomStream(seed), table = Float32Array.from({ length: 65536 }, rand)
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y)
    let u = x - i, v = y - j
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8
    return (table[a+c]*(1-u)+table[b+c]*u)*(1-v)+(table[a+d]*(1-u)+table[b+d]*u)*v
  }
}

export function paint(size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas.getContext('2d',{willReadFrequently:true})
}

export function pixels(ctx, sample) {
  const n = ctx.canvas.width, image = ctx.createImageData(n,n), data = image.data
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) sample(x/n,y/n,data,4*(x+y*n))
  ctx.putImageData(image,0,0)
}
