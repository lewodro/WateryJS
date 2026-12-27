// Retiming in the translating crest frame. Marker order is invariant in
// raw v2. Label each trajectory once, before the lip starts to overturn.
import {openSync,closeSync,readSync,writeSync,statSync,readFileSync,writeFileSync,mkdirSync,renameSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

export function phase(frame,z){
  const shift=3+(8-z)*2.12
  // Ease the source clock at both cache limits without holding frames.
  const a=frame-shift
  return 24+Math.log1p(Math.exp((a-24)*.5))*2-Math.log1p(Math.exp((a-80)*.5))*2
}

export function marker(out,i,a,b,t,r,offset,rate){
  const h=t*t*(3-2*t),dt=r/24
  for(let k=i;k<i+3;k++){
    const u=a[k+3],v=b[k+3],d=b[k]-a[k]
    const drift=k===i?.355:0
    out[k]=a[k]+h*d+dt*t*(1-t)*((1-t)*u-t*v)+drift*r*offset
    const velocity=6*t*(1-t)*d/dt+(1-t)*(1-3*t)*u+t*(3*t-2)*v
    out[k+3]=velocity*rate+24*drift*(1-rate)
  }
}

function run(input,output){
  if(!output||existsSync(join(output,'gpu.json')))throw Error('Use a separate output directory')
  const meta=JSON.parse(readFileSync(join(input,'config.json')))
  const {r,width=16}=meta
  if(meta.version!==2||width!==16||meta.peel)throw Error('Expected original 16 m v2 cache')
  const files=Array.from({length:57},(_,i)=>join(input,(24+i)+'.raw'))
  const bytes=statSync(files[0]).size
  if(!bytes||bytes%24||files.some(f=>statSync(f).size!==bytes))throw Error('Incomplete marker range')
  const config=JSON.stringify({...meta,peel:1})
  mkdirSync(output,{recursive:true})
  const manifest=join(output,'config.json')
  if(existsSync(manifest)&&readFileSync(manifest,'utf8')!==config)throw Error('Different output cache')
  writeFileSync(manifest,config)
  const sources=files.map(f=>openSync(f,'r'))
  const block=32768*6
  const labels=new Float32Array(block),out=new Float32Array(block)
  const src=files.map(()=>new Float32Array(block))
  const time=new Float64Array(block/6),rate=new Float32Array(block/6)
  // Tabulate the phase and its derivative at millimetre intervals.
  const clock=new Float64Array(16001),speed=new Float64Array(16001)
  function read(fd,data,offset,n){
    let done=0
    while(done<n){
      const size=readSync(fd,data,done,n-done,offset+done)
      if(!size)throw Error('Short raw read')
      done+=size
    }
  }
  for(let frame=24;frame<=80;frame++){
    const path=join(output,frame+'.raw')
    if(existsSync(path)&&statSync(path).size===bytes)continue
    for(let i=0;i<clock.length;i++){
      clock[i]=phase(frame,i/1000)
      speed[i]=(phase(frame+.01,i/1000)-phase(frame-.01,i/1000))*50
    }
    const fd=openSync(path+'.part','w')
    try{
      for(let offset=0;offset<bytes;offset+=out.byteLength){
        const n=Math.min(out.byteLength,bytes-offset)
        read(sources[0],labels,offset,n)
        const loaded=new Set()
        for(let i=0;i<n/24;i++){
          const z=labels[i*6+2]*1000/r
          if(!(z>=0&&z<=16000))throw Error('Invalid marker label')
          const j=Math.min(15999,Math.floor(z)),u=z-j
          const t=time[i]=clock[j]+(clock[j+1]-clock[j])*u
          rate[i]=speed[j]+(speed[j+1]-speed[j])*u
          const a=Math.floor(t)-24
          for(let k=a;k<=a+1;k++)if(!loaded.has(k)){
            read(sources[k],src[k],offset,n)
            loaded.add(k)
          }
        }
        for(let i=0;i<n/24;i++){
          const f=Math.floor(time[i])
          marker(out,i*6,src[f-24],src[f-23],time[i]-f,r,frame-time[i],rate[i])
        }
        for(let done=0;done<n;)done+=writeSync(fd,out,done,n-done)
      }
    }finally{closeSync(fd)}
    renameSync(path+'.part',path)
    console.log(frame)
  }
  for(const fd of sources)closeSync(fd)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run(...process.argv.slice(2))
