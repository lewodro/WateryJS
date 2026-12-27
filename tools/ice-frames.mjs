// Run against the local dev server after changing the default cameras or ice.
import {mkdir, writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const site=new URL('/examples/ice-studies.html',process.argv[2]||'http://127.0.0.1:5173')
const directory=new URL('../examples/ice-frames/',import.meta.url)
await mkdir(directory,{recursive:true})
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  for(const name of ['lake','grazing','puddle','vessel','needles']){
    site.search=name==='needles'?'gl&view=vessel&angle=close':'gl&view='+name
    await page.goto(site.href)
    await page.waitForSelector('body[data-ready="true"]',{timeout:120000})
    await page.addStyleTag({content:'header,footer{display:none}'})
    const frame=await page.locator('canvas').screenshot({timeout:120000})
    const webp=await page.evaluate(async png=>{
      const image=new Image()
      image.src='data:image/png;base64,'+png
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.width
      canvas.height=image.height
      canvas.getContext('2d').drawImage(image,0,0)
      return canvas.toDataURL('image/webp',.94).split(',')[1]
    },frame.toString('base64'))
    await writeFile(new URL(name+'.webp',directory),Buffer.from(webp,'base64'))
  }
}finally{
  await browser.close()
}
