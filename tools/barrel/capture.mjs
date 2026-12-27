// Fixed-time rendering. Save each frame even if software rendering takes
// longer than the interval between samples.
import {launch} from './browser.mjs'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'

const [file,output,count='6',width='1280',samples='4']=process.argv.slice(2).filter(s=>!s.startsWith('--'))
if(!file||!output||![count,width,samples].every(x=>Number.isInteger(+x)&&+x>0)||+samples>64)
  throw Error('Usage: node tools/barrel/capture.mjs cache.wbc output frames width samples [--software]')
const software=process.argv.includes('--software')
const server=await createServer({server:{host:'127.0.0.1'}})
let browser
try{
  await server.listen()
  browser=await launch(software)
  const page=await browser.newPage({viewport:{width:+width,height:Math.round(width*9/16)}})
  page.setDefaultTimeout(300000)
  page.on('pageerror',console.error)
  page.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,400))})
  mkdirSync(output,{recursive:true})
  for(const view of ['outside','tube','collapse','sheet']){
    const url=new URL('examples/barrel.html',server.resolvedUrls.local[0])
    url.search=new URLSearchParams({frame:'0',quality:'film',view,cache:'/'+file,samples})
    if(process.argv.includes('--gl'))url.searchParams.set('gl','1')
    await page.goto(url.href)
    await page.waitForFunction(()=>window.draw)
    for(let i=0;i<+count;i++){
      const png=await page.evaluate(i=>window.draw(i/24),i)
      writeFileSync(output+'/'+view+'-'+String(i).padStart(3,'0')+'.png',Buffer.from(png.split(',')[1],'base64'))
    }
  }
}finally{
  await browser?.close()
  await server.close()
}
