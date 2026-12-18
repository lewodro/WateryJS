import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
const file = name => new URL('../' + name, import.meta.url)
const notices = ['LICENSE', 'SierraWater.txt', 'demo/land/LICENSE', 'demo/land/WeedsJS.txt', 'node_modules/three/LICENSE']
const text = await Promise.all(notices.map(path => readFile(file(path), 'utf8')))
await writeFile(file('dist/LICENSE.txt'), text.join('\n\n'))
await writeFile(file('dist/.nojekyll'), '')
await copyFile(file('promo/WateryJS-Launch.mp4'),file('dist/WateryJS-Launch.mp4'))

const media=['WateryJS.mp4','creek.jpg']
let film=true
for (const name of media) {
  await mkdir(file('dist/media/'),{recursive:true})
  try { await copyFile(file('media/'+name),file('dist/media/'+name)) }
  catch(e) { if(e.code!=='ENOENT')throw e; film=false }
}

// Let the browser buffer the short reel before playback and leave sound
// behind a user gesture. The water renderer is never loaded on this page.
if(film)await writeFile(file('dist/media/index.html'),`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,"><title>WateryJS · Drifting eddies</title>
<style>body{margin:0;background:#061513}video{display:block;width:100%;height:100vh;height:100dvh;object-fit:contain}</style>
</head><body><video controls playsinline preload="auto" width="1920" height="720"
aria-label="WateryJS · Drifting eddies and foam, version 0.4.0 on the left and 0.5.0 on the right"
poster="./creek.jpg" src="./WateryJS.mp4"></video></body></html>`)
