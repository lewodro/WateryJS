import {
  BackSide, CanvasTexture, Mesh, MeshBasicMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace
} from 'three'
import { mix, noise, random, ridge, sat, turn } from './seed.js'

// A small, procedural far-field probe. The world axis looking upriver
// points to the middle of the film, +Y to the top. Near objects have
// their own geometry and are reflected from the depth buffer.
function canvas(w, h) {
  const panel = document.createElement('canvas')
  panel.width = w
  panel.height = h
  return panel.getContext('2d', { alpha: false })
}

function mountain(ctx, width, x0, salt, level, height, tint, treeline) {
  const line = new Float32Array(width)
  const roll = random(salt)
  ctx.fillStyle = tint
  ctx.beginPath()
  ctx.moveTo(0, width * 0.31)
  for (let x = 0; x < width; x++) {
    const s = x / width * turn
    const u = 12 * Math.cos(s), v = 12 * Math.sin(s)
    const a = ridge(u * 0.18 + salt, v * 0.18 + salt)
    const b = ridge(u * 2.3 + salt, v * 2.3 + salt)
    const gap = Math.exp(-(((x / width - x0) * 13) ** 2))
    const y = width * (level - height * (a + b * 0.18 + 0.023 * roll()) + 0.018 * gap)
    line[x] = y
    ctx.lineTo(x, y)
  }
  ctx.lineTo(width, width * 0.31)
  ctx.fill()
  if (!treeline) return
  ctx.beginPath()
  for (let i = 0; i < width * 0.75; i++) {
    const x = Math.floor(roll() * width), y = line[x] + 2
    const h = (0.32 + roll() ** 2) * width * treeline, w = (0.09 + 0.19 * roll()) * h
    ctx.moveTo(x, y - h)
    for (let j = 1; j <= 7; j++) {
      const t = j / 7
      ctx.lineTo(x - t * w * (0.75 + 0.47 * roll()), y - h * (1 - t))
      ctx.lineTo(x - t * w * 0.32, y - h * (1 - t) - 0.071 * h)
    }
    for (let j = 7; j > 0; j--) {
      const t = j / 7
      ctx.lineTo(x + t * w * (0.75 + 0.47 * roll()), y - h * (1 - t))
      ctx.lineTo(x + t * w * 0.32, y - h * (1 - t) - 0.071 * h)
    }
    ctx.lineTo(x, y - h)
  }
  ctx.fill()
}

export function horizon(scene, style, intensity) {
  const gold = style === 'evening', rain = style === 'rain'
  const width = gold ? 3072 : 2048, height = width / 2
  const ctx = canvas(width, height)
  const world = ctx.createLinearGradient(0, 0, 0, height * 0.515)
  const colours = style==='slate' ? ['#536d86','#8198af','#c5d0d5','#e5e9e9','#bfc9cc'] :
    gold ? ['#344f78','#8794ae','#f4b77a','#ffdc99','#e79045'] :
    rain ? ['#465a6a','#768891','#a2b3b9','#c8cec9','#9ea9aa'] :
    ['#557e99','#839fc0','#f0f3db','#fff9da','#c9dfd6']
  for (const [i, stop] of [0, 0.54, 0.87, 0.95, 1].entries()) world.addColorStop(stop, colours[i])
  ctx.fillStyle = world
  ctx.fillRect(0, 0, width, height)
  const sunX = 0.485
  if (gold) {
    const glow = ctx.createRadialGradient(width * sunX, height * 0.438, 0, width * sunX, height * 0.468, 0.15 * width)
    glow.addColorStop(0, '#fffce6')
    glow.addColorStop(0.19, '#ffe6adbc')
    glow.addColorStop(1, '#fdae5100')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, width, height)
    const strip = ctx.getImageData(0, Math.round(height * 0.15), width, Math.round(height * 0.32))
    for (let y = 0, k = 0; y < strip.height; y++) for (let x = 0; x < width; x++, k += 4) {
      const a = x / width, b = y / width
      const cloud = ridge(a * 31 + 1, b * 154 + 2)
      const lum = sat((cloud - 0.525) * 3.35) * sat((0.16 - b) * 39)
      const d = noise(a * 201, b * 630)
      const pigment = [137 + d * 77, 117 + d * 28, 121 - 27 * d]
      for (let j = 0; j < 3; j++) strip.data[k + j] = mix(strip.data[k + j], pigment[j], lum * 0.71)
    }
    ctx.putImageData(strip, 0, Math.round(height * 0.15))
    mountain(ctx, width, sunX, 37, 0.254, 0.044, '#b08776', 0)
    mountain(ctx, width, sunX, 66, 0.252, 0.032, '#806668', 0.0016)
    mountain(ctx, width, sunX, 2, 0.255, 0.023, '#4d4450', 0.0031)
    mountain(ctx, width, sunX, 7, 0.251, 0.015, '#292b34', 0.0061)
    ctx.fillStyle = '#fffdf5'
    ctx.beginPath()
    ctx.arc(width * sunX, height * 0.438, 0.0025 * width, 0, turn)
    ctx.fill()
  } else if (style === 'slate') {
    mountain(ctx,width,sunX,37,.249,.077,'#acb8bd',0)
    mountain(ctx,width,sunX,66,.251,.056,'#8e9ba2',0)
    mountain(ctx,width,sunX,2,.254,.041,'#647177',.0021)
    mountain(ctx,width,sunX,7,.255,.03,'#454e52',.0028)
  } else if (style !== 'open') {
    mountain(ctx, width, sunX, 61, 0.25, 0.046, rain ? '#47534f' : '#425b42', 0.007)
    mountain(ctx, width, sunX, 14, 0.252, 0.033, rain ? '#243834' : '#26361f', 0.011)

  }
  const map = new CanvasTexture(ctx.canvas)
  map.wrapS = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  const dome = new SphereGeometry(150, 100, 54)
  // Three's sphere begins at -X. Advance its UVs so -Z has u = 0.5.
  const uv = dome.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1.25 - uv.getX(i))
  const material = new MeshBasicMaterial({ map, side: BackSide, depthWrite: false, fog: false })
  material.color.setScalar(intensity)
  const sky = new Mesh(dome, material)
  sky.renderOrder = -10
  scene.add(sky)
  return { map, sky }
}
