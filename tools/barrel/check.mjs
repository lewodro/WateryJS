import {readFileSync} from 'node:fs'

const dir=process.argv[2]
const {r,width=16}=JSON.parse(readFileSync(dir+'/config.json'))
function read(f){
  const b=readFileSync(dir+'/'+f+'.raw')
  return new Float32Array(b.buffer,b.byteOffset,b.length/4)
}
// Track the foremost elevated parcel in the central metre until it
// reaches half a metre above still water. Keep its particle ID.
const start=47,p=read(start)
let a=-1
for(let i=0;i<p.length;i+=6){
  if(Math.abs(p[i+2]/r-width/2)<.5&&p[i+1]/r>6.25&&(a<0||p[i]>p[a]))a=i
}
if(a<0)throw Error('Missing lip')
const g=9.81,height=p[a+1]/r-5.5,vy=p[a+4]
const free=(vy+Math.sqrt(vy*vy+2*g*height))/g
let y=height
for(let f=start+1;f<=80;f++){
  const q=read(f)
  if(q.length!==p.length)throw Error('Particle count changed')
  const h=q[a+1]/r-5.5
  if(h<=0){
    console.log({height,vy,free,measured:(f-1-start+y/(y-h))/24})
    process.exit(0)
  }
  y=h
}
throw Error('Parcel did not cross the measuring plane')
