// Reconstruct one intermediate surface from matched FLIP rows. No mesh
// index correspondence is assumed across tetrahedral topology changes.
import {openSync,readSync,closeSync,writeFileSync,fstatSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {rawFrame} from '../barrel/raw.mjs'
import {reconstruction} from '../barrel/reconstruct.mjs'
import {fineSurface} from '../barrel/surface.mjs'
import {waveMesh} from './wave-mesh.mjs'
import {fair} from './fair.mjs'
import {shoulders} from './shoulders.mjs'

export function interpolate(root,time){
  const n=Math.floor(time),u=time-n
  const source=rawFrame(join(root,n+'.raw'))
  if(!u)return source
  return visit=>{
    const fd=openSync(join(root,(n+1)+'.raw'),'r')
    try{
      const bytes=fstatSync(fd).size
      source((a,start,total)=>{
        if(total*24!==bytes)throw Error('Marker count changed')
        const b=new Float32Array(a.length)
        const buf=Buffer.from(b.buffer)
        for(let i=0;i<buf.length;){
          const got=readSync(fd,buf,i,buf.length-i,start*24+i)
          if(!got)throw Error('Truncated marker frame')
          i+=got
        }
        for(let i=0;i<a.length;i++)a[i]+=u*(b[i]-a[i])
        visit(a,start,total)
      })
    }finally{closeSync(fd)}
  }
}

function surface(root,time,r,seed,out){
  const raw=interpolate(root,time)
  const field=reconstruction(r,seed,16,true,true)(raw,time)
  field.grain=new Float32Array(field.mass.length)
  field.bytes=new Uint8Array(4*field.mass.length)
  for(let i=0;i<field.mass.length;i++)field.bytes[i*4]=Math.min(255,200*field.mass[i])
  const wings=shoulders(r,16)
  wings.save(field,time,[])
  const volume=fineSurface(r,16)(raw,field.bytes,field.mass,field.origin,field.lateral)
  const {vertices,indices}=waveMesh(volume,r,16,field,time,wings)
  fair(vertices,indices,r)
  const fd=openSync(out,'w')
  try{
    writeFileSync(fd,new Int32Array([vertices.length/8,indices.length/3,field.origin,field.lateral]))
    writeFileSync(fd,vertices)
    writeFileSync(fd,indices)
  }finally{closeSync(fd)}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,time,r,seed,out]=process.argv.slice(2)
  surface(root,+time,+r,+seed,out)
}
