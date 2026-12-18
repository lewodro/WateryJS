// Local preview only. This entry point never starts a coding agent, changes
// source files, commits, installs software, publishes or contacts a remote.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cases, lab } from './tools/study.mjs'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const output='test-results/watery', site=output+'/site'
const catalog={
  R02:['Motorboot auf dem See','02 – 06','Mit W und S Gas geben und bremsen. A und D lenken. Schau in der Kurve auf die alte Spur.'],
  R01:['Arbeitsboot im Seegang','01','Die Bordwand verdrängt Wasser. Mit ↑ und ↓ änderst du den Seegang.'],
  R03:['Schaumkante am Strand','07 + 09','Wechsle zur Nahaufnahme. Die Welle teilt sich, läuft zurück und lässt Wasser in den Mulden.'],
  R04:['Unter der Wasserlinie','08','E und Q ändern die Höhe. Die Kamera „Durchtauchen“ wechselt von selbst zwischen Luft und Wasser.'],
  W01:['Wirbel im Bach','W01','Verfolge den abreißenden Wirbel hinter dem Stein.'],
  W02:['Nasses Ufer','W02','Der Wasserstand sinkt. In den Rinnen läuft das Restwasser später ab.'],
  W03:['Durch die Oberfläche','W03','Im See zieht die Wasserlinie am Objektiv entlang.'],
  W04:['Wasserfall','W04','Vom Überlauf bis zur Rückströmung im Becken.'],
  W05:['Wind und Regen','W05','Böen laufen über die offene Fläche und verlieren im Windschatten an Kraft.'],
  W06:['Schritt aufs Eis','W06','Ziehe die Zeitlupe über den ersten Riss. Die Kamera „Frost und Tau“ zeigt einen Winter im Zeitraffer.'],
  W07:['Offene See','W07','Windsee und Dünung kreuzen sich.'],
  W08:['Brechende Welle','W08','Im Profil rollt die Lippe über den Wellenfuß.'],
  W09:['Brandung','W09','Aufschlag und Rückzug der Wellen.'],
  W10:['Furt','W10','Schritte verdrängen Wasser und wirbeln Sediment auf.'],
  W11:['Gewässerverbund','W11','Mehrere Gewässer liegen in einer Szene.']
}

function ready(id){
  return ['gpu','gl'].every(key=>{
    const f=output+'/'+id+'-'+key
    if(!fs.existsSync(f+'.json')||!fs.existsSync(f+'.jpg'))return false
    const data=JSON.parse(fs.readFileSync(f+'.json','utf8'))
    return !data.errors.length&&data.id===id&&data.metrics.length===6&&
      data.metrics.every(m=>Number.isFinite(m.value))&&new Set(data.metrics.map(m=>m.hash)).size>=3
  })
}
function path(id) {
  const [scene,study,,v]=cases[id],view=Array.isArray(v)?v[0]:v
  return '../?scene='+scene+'&amp;study='+study+(view?'&amp;view='+view:'')
}

function page(pictures){
  const dir=pictures?'bilder':'stand'
  fs.mkdirSync(site+'/'+dir,{recursive:true})
  const cards=Object.entries(catalog).filter(([id])=>ready(id)&&id.startsWith(pictures?'R':'W')).map(([id,[title,ref,description]])=>{
    const cover=fs.existsSync(output+'/'+id+'-cover.jpg')
    for(const mode of (cover?['cover','gpu','gl']:['gpu','gl'])){
      const file=id+'-'+mode+'.jpg'
      fs.copyFileSync(output+'/'+file,site+'/'+dir+'/'+file)
    }
    const p=path(id)
    return `<article><a class="poster" href="${p}"><img width="864" height="486" src="${id}-${cover?'cover':'gpu'}.jpg" alt="${title}"><span>${pictures?'Motiv ':''}${ref}</span></a>
      <h2><a href="${p}">${title} <i>↗</i></a></h2><p>${description}</p>
      <footer><a class="view" href="${p}">Szene öffnen</a>
      <a href="${id}-gpu.jpg">WebGPU</a><a href="${id}-gl.jpg">WebGL 2</a></footer></article>`
  }).join('\n')
  const heading=pictures?'Vier Wasserstudien':'Gewässer im Test'
  fs.writeFileSync(site+'/'+dir+'/index.html',`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>WateryJS · ${heading}</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#e9f2f1;background:#0c181c;font:15px/1.53 system-ui,sans-serif}
main{width:min(1210px,92%);margin:0 auto 4rem}header,footer{display:flex;gap:1.55em;align-items:center}
header{margin:1rem 0 2.5rem;padding:1rem 0 1.4rem;border-bottom:1px solid #26444b;flex-wrap:wrap}
b{margin-right:auto;letter-spacing:-.03em;font-size:21px}b:before{content:'≈';margin-right:.45em;font-size:22px;color:#8cead6}
a{color:inherit;text-decoration:none}a:hover{color:#93eed6;text-decoration:underline;text-underline-offset:.18em}
h1,h2{letter-spacing:-.045em;margin:0;font-weight:550;line-height:1.15}h1{font-size:clamp(34px,5vw,63px)}
h2{font-size:clamp(22px,2.1vw,30px);margin:.68em 0 .28em}p{color:#b4c8c9;max-width:60ch;margin:.4em 0 .95em}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.9rem 2rem;margin-top:2rem}
article{display:flex;flex-direction:column}img{width:100%;height:auto;display:block;border-radius:12px}
.poster{position:relative}span{position:absolute;background:#0f1f26d9;padding:5px 12px;border-radius:18px;top:15px;left:15px;font-size:13px;font-weight:550}
i{font-style:normal;color:#84dcc9}footer{margin-top:auto;color:#a6c2c0;font-size:14px}.view{margin-right:auto;color:#9aefda;font-weight:600}
@media(max-width:720px){body{font-size:14px}section{grid-template-columns:1fr;gap:2.25rem}header{gap:1em;font-size:13px;margin:0 auto 1.75rem}footer{gap:1em}b{font-size:18px}}
</style></head>
<body><main><header><b>WateryJS</b><a href="../">Bach &amp; See</a>
<a href="../${pictures?'stand':'bilder'}/">${pictures?'Weitere Studien':'Bildmotive'}</a></header>
<h1>${heading}</h1><p>Die Szenen laufen in Echtzeit. Unter WebGPU und WebGL 2 findest du jeweils sechs gerenderte Vergleichsbilder.</p>
<section>${cards}</section></main></body></html>`)
}

const [command,...ids]=process.argv.slice(2)
if(command==='stage'){
  const html=fs.readFileSync('dist/index.html','utf8')
  if(!html.includes('/assets/'))throw Error('Run npm run build first')
  fs.mkdirSync(site,{recursive:true})
  fs.cpSync('dist/assets',site+'/assets',{recursive:true})
  if(fs.existsSync('dist/favicon.ico'))fs.copyFileSync('dist/favicon.ico',site+'/favicon.ico')
  fs.writeFileSync(site+'/index.html.new',html)
  fs.renameSync(site+'/index.html.new',site+'/index.html')
  page(true);page(false)
  console.log('Prepared local preview in '+site)
}else if(command==='preview'){
  if(!fs.existsSync(site+'/index.html'))throw Error('Run node WATERY.mjs stage first')
  const {preview}=await import('vite')
  const server=await preview({configFile:false,build:{outDir:site},preview:{host:'127.0.0.1',port:5349,strictPort:true}})
  server.printUrls()
}else if(command==='status'){
  for(const [id,[label]] of Object.entries(catalog)) console.log(id,ready(id)?'✓':'·',label)
}else if(['check','shader','pack'].includes(command)){
  await lab(command)
}else if(['proof','gl','legacy','bench','compare'].includes(command)){
  if(!ids.length)throw Error('Expected study IDs, e.g. R01 R02')
  for(const id of ids) for(const pass of command==='compare'?['proof','gl']:[command])await lab(pass,id)
}else{
  console.log('node WATERY.mjs check | status | compare R01 R02 R03 R04 | legacy W12 | bench R02 | pack | stage | preview')
  if(command) process.exitCode=1
}
