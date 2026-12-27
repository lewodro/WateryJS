import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {rawFrame} from '../barrel/raw.mjs'

// First sustained entry of the falling front into the contact band.
// Regress arrival time on physical crest distance, excluding the end walls.
export function contact(directory){
  const {r,width=16}=JSON.parse(readFileSync(join(directory,'config.json')))
  const arrival=new Array(width*2).fill(null)
  const previous=new Uint8Array(arrival.length),now=previous.slice()
  for(let f=24;f<=80;f++){
    now.fill(0)
    const lo=r*(.355*f+9.9),hi=lo+2.4*r
    rawFrame(join(directory,f+'.raw'))(p=>{
      for(let j=0;j<p.length;j+=6){
        if(p[j]>lo&&p[j]<hi&&p[j+4]<-1.65&&p[j+1]>5.2*r&&p[j+1]<5.78*r)
          now[Math.floor(p[j+2]*2/r)]=1
      }
    })
    for(let i=0;i<now.length;i++)if(previous[i]&&now[i])arrival[i]??=f-1
    previous.set(now)
  }
  let n=0,x=0,y=0,xx=0,xy=0
  arrival.forEach((f,i)=>{
    const z=(i+.5)/2
    if(f===null||z<1.5||z>width-1.5)return
    n++;x+=z;y+=f;xx+=z*z;xy+=z*f
  })
  const slope=(n*xy-x*y)/(n*xx-x*x)
  if(n<width||!Number.isFinite(slope)||slope>=0)throw Error('Insufficient descending contact front')
  return {arrival,slope,intercept:(y-slope*x)/n,speed:-24/slope}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  for(const path of process.argv.slice(2))console.log(path,JSON.stringify(contact(path)))
