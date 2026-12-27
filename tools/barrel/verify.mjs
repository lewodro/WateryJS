// Fixed-time WebGL2 checks, including the two sides of the geometry seam.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const lite=process.argv.includes('--lite')
const server=await createServer({server:{host:'127.0.0.1',hmr:false}})
let browser
try{
  await server.listen()
  const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:384,height:216}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  for(const view of ['outside','tube']){
    const url=new URL('examples/barrel.html',server.resolvedUrls.local[0])
    url.search=new URLSearchParams({view,quality:lite?'lite':'film',frame:'0'})
    await page.goto(url.href)
    await page.waitForFunction(()=>typeof window.draw==='function')
    const result=await page.evaluate(()=>{
      const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
      const pixels=new Uint8Array(canvas.width*canvas.height*4)
      let worst=0,seam=0,previous
      for(let i=0;i<20;i++){
        window.draw(i<18?i/18:1+(i===18?-1:1)*.00001)
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let clipped=0,range=0
        for(let k=0;k<pixels.length;k+=4){
          const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
          if(Math.max(r,g,b)===255)clipped++
          range+=Math.abs(r-b)
          if(i===19)for(let j=k;j<k+3;j++)seam+=Math.abs(pixels[j]-previous[j])
        }
        if(range<pixels.length)throw Error('Missing colour signal')
        worst=Math.max(worst,4*clipped/pixels.length)
        if(i===18)previous=pixels.slice()
      }
      return {worst,seam:seam/(canvas.width*canvas.height*3*255)}
    })
    console.log(view,result)
    assert.deepEqual(errors,[])
    assert.ok(result.worst<.01)
    assert.ok(result.seam<.005)
  }
}finally{
  await browser?.close()
  await server.close()
}
