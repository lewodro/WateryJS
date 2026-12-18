# Stereo water

The sound engine builds a shoreline out of irregular swells, filtered
turbulence and short, rising bubble resonances. Rain adds a brighter wash
and individual taps. A splash starts with displaced water and scatters
smaller droplets across the next half second. It has a separate random
sequence, so skipping a splash leaves the surrounding ambience in time.

## Live

Call the following from a click or tap handler. The host owns the
`AudioContext` and decides when to resume, suspend and close it.

```js
import { createWaterSound } from 'wateryjs/sound'

const context = new AudioContext()
await context.resume()
const water = await createWaterSound(context, {
  seed: 56, wind: 0.18, current: 0.09, gain: 0.72
})

// Moving from a pool towards a rapid on the left
water.set({ current: 0.86, pan: -0.46 })

// A nearby stone lands to the right of that current
water.disturb(0.65, 0.8)
```

Keep the instance while moving through the scene. Call `water.dispose()`
when leaving. It fades a running voice over 80 ms, releases its node and
leaves the context and other sources alone. A suspended voice disconnects
immediately. A muted voice still advances in time.

| Control | Default | Meaning |
| --- | ---: | --- |
| `current` | 0.2 | Fine gravel chatter through a full rushing stream |
| `wind` | 0.25 | Low swell, shore wash and gusts |
| `rain` | 0 | Density of drops hitting the surface |
| `submerged` | 0 | Fraction of the submerged sound path, from open air to a two-stage low-pass response |
| `gain` | 0.7 | Output level, zero for silence |
| `pan` | 0 | Whole field from −1 left to +1 right |

`set(partial)` accepts any subset. Inputs are finite numbers, clamped to
0–1 except for pan. The mix glides between values. To use velocities in
metres per second, divide local speed by a representative fast current in
your scene. A useful starting point is `Math.hypot(flow.x, flow.z) / 1.8`.

During a crossing use `water.set({submerged: fraction})` on the sound instance. The demo smoothly maps the signed distance from the local water height, from 4.5 cm above to 5.6 cm below. Both filters follow the signal continuously so the transition preserves the current swell and splash tails.

`disturb(strength = 1, pan = 0)` creates a single impact. Its strength
ranges from 0 to 1. The local pan precedes the whole-field pan. Keep the
field centred for a full-width pond. Scale each impact by proximity.
The fixed pool holds up to 64 ringing voices. The broad splash continues
when the pool is full.

Pass an integer `seed` (default 42, low 32 bits) at construction. For an
effects bus, pass `destination` as an already connected node in the same
context. The default destination is the context output.

Live sound needs AudioWorklet on HTTPS or localhost. The processor lives
in a single standalone module. Vite resolves the URL relative to
`src/sound.js`. If a bundler moves or prebundles the library, copy
`src/sound-dsp.js` to a public JavaScript asset and pass its URL as
`moduleURL` on first use. Each context installs the processor once.

## Render a film track

Use the same synthesis in Node, a worker or a browser without an audio
device. This seven-second edit produces 336,000 samples per channel.

```js
import { renderWaterSound } from 'wateryjs/sound'

const [left, right] = renderWaterSound({
  duration: 7, sampleRate: 48000, seed: 56,
  wind: 0.18, current: 0.09, gain: 0.86,
  events: [
    { time: 0.55, disturb: 0.62, pan: -0.38 },
    { time: 1.72, current: 0.92, gain: 0.58 },
    { time: 3.40, current: 0.12, rain: 0.8 },
    { time: 5.12, rain: 0, current: 0.04, wind: 0.52, gain: 0.8 },
    { time: 6.90, gain: 0 }
  ]
})
```

The result is a pair of planar `Float32Array` channels. The defaults are
seven seconds and 48 kHz. Integer rates from 8 to 384 kHz are supported.
Duration and event times are seconds rounded to the closest sample.
Supply events in any order. Events on the same sample keep input order.
On a cue containing `disturb`, `pan` belongs to that impact alone.
Use a second cue for a simultaneous change of field pan.

For reproducible cuts, render the whole track in one call. Live updates
arrive at audio block boundaries, while offline events can land on any
sample. Both paths use the same DSP and require no recorded audio.
