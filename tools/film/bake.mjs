import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {mkdirSync,writeFileSync,renameSync,readFileSync,existsSync} from 'node:fs'
import {randomStream} from '../../src/ice/fracture.js'
import {bay,crane} from '../../demo/ice/bay.js'
import {timber,shot} from '../../demo/ice/timber.js'
import {makeWaterGrain} from '../../src/microstructure.js'

// Forward splat a uniform bundle through the slope field. Periodic boundaries
// conserve flux even when multiple incoming rays land in the same footprint.
function focus(n,seed,depth){
  const size=256,grain=makeWaterGrain(seed,size)
  const field=new Float32Array(n*n),mask=n-1
  function slope(x,y,c){
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
    const k=(i&255)*4+c,l=((i+1)&255)*4+c,p=(j&255)*1024,q=((j+1)&255)*1024
    return (grain[p+k]*(1-a)+grain[p+l]*a)*(1-b)+(grain[q+k]*(1-a)+grain[q+l]*a)*b
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u0=i*size/n,v0=j*size/n
    const offset=n*(depth*.000009+.000023/depth)
    const x=i+(slope(u0,v0,0)-128)*offset,y=j+(slope(u0,v0,1)-128)*offset
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
    field[(b&mask)*n+(a&mask)]+=(1-u)*(1-v)
    field[(b&mask)*n+((a+1)&mask)]+=u*(1-v)
    field[((b+1)&mask)*n+(a&mask)]+=(1-u)*v
    field[((b+1)&mask)*n+((a+1)&mask)]+=u*v
  }
  const flux=field.reduce((a,b)=>a+b,0)/field.length
  if(Math.abs(flux-1)>1e-6)throw Error('Light loss')
  console.log({depth,flux})
  const encoded=new Uint8ClampedArray(n*n)
  for(let i=0;i<field.length;i++)encoded[i]=72*Math.sqrt(field[i])
  return new Uint8Array(encoded.buffer)
}

// Bake highlights from a fixed distribution of chip normals. Sample the
// reflected solar disc with a finite angular width for subpixel crystals.
function glints(seed,chips){
  const rand=randomStream(seed),rays=new Float32Array(3*chips.length)
  for(let i=0;i<rays.length;i+=3){
    const angle=rand()*Math.PI*2,y=rand(),radius=Math.sqrt(1-y*y)
    rays[i]=Math.cos(angle)*radius
    rays[i+1]=y
    rays[i+2]=Math.sin(angle)*radius
  }
  return ([x,y,z])=>{
    const hits=[]
    for(let i=0;i<chips.length;i++){
      const dx=x-chips[i][0],dz=z-chips[i][1]
      const cosine=(rays[i*3]*dx+rays[i*3+1]*y+rays[i*3+2]*dz)/Math.sqrt(dx*dx+y*y+dz*dz)
      if(cosine>.998){
        const t=Math.min(1,(cosine-.998)*500)
        const energy=Math.round(255*t*t*(3-2*t))
        if(energy)hits.push(i,energy)
      }
    }
    return hits
  }
}

if(!isMainThread){
  const {n,seed,d}=workerData,bytes=focus(n,seed,d)
  parentPort.postMessage(bytes,[bytes.buffer])
}else{
  const {values}=parseArgs({options:{scene:{type:'string',default:'own'},res:{type:'string'},seed:{type:'string'},out:{type:'string'},resume:{type:'boolean'}}})
  const n=Number(values.res??256),seed=Number(values.seed??6138),out=values.out??'test-results/ice'
  if(!Number.isInteger(seed)||![128,256,512,1024,2048].includes(n))throw RangeError('Invalid bake')
  mkdirSync(out,{recursive:true})
  if(!['own','test'].includes(values.scene))throw RangeError('Invalid scene')
  const own=values.scene==='own'
  const start=performance.now(),key='WIC2m-'+values.scene+'-'+seed+'-'+n
  function save(path,data){
    writeFileSync(path+'.tmp',data)
    renameSync(path+'.tmp',path)
  }
  const layers=await Promise.all([1,3,7].map(d=>new Promise((resolve,reject)=>{
    const file=out+'/'+key+'-'+d+'.raw'
    if(values.resume&&existsSync(file)){
      const data=readFileSync(file)
      if(data.length===n*n)return resolve(data)
    }
    const w=new Worker(new URL(import.meta.url),{workerData:{n,seed,d}})
    w.on('error',reject).on('message',data=>{save(file,data);resolve(data)})
  })))
  const scene=own?bay(seed):timber(seed),views={},sparkles={}
  const sample=glints(seed,scene.marks.chips)
  for(const name of own?['own']:['down','trunks','shore','glide','far']){
    views[name]=Array.from({length:own?240:name==='glide'?144:1},(_,i)=>own?crane(i/24):shot(name,i/24))
    sparkles[name]=views[name].map((pose,i)=>{
      const file=out+'/'+key+'-'+name+'-'+i+'.json'
      if(values.resume&&existsSync(file))return JSON.parse(readFileSync(file))
      const hits=sample(pose)
      save(file,JSON.stringify(hits))
      return hits
    })
  }
  const meta={format:'WIC2',seed,n,views,sparkles,...scene}
  save(out+'/light.bin',Buffer.concat(layers))
  save(out+'/scene.json',JSON.stringify(meta,(_,x)=>typeof x==='number'?+x.toFixed(6):x))
  console.log(Math.round(performance.now()-start),'ms',process.resourceUsage().maxRSS,'KiB')
}
