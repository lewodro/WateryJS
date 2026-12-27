import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

// Intersect the facets with parallel scan lines and sample at 12 times
// the grid rate. Integrate the normal components at 1, 2 and 3 cycles
// per cell. A Hann window limits leakage from the large-scale slope.
export function spectrum(vertices,indices,r,wall=false,cross=false){
  const n=cross?(wall?12:36)*r:48*r,lines=16,step=cross?.17:wall?.043:.16
  const samples=new Float64Array(lines*n*4)
  const height=wall?0:2,across=cross?1:2-height,along=cross?2-height:1
  const start=cross?-7.2:wall?2.54:4.7
  const offset=cross?(wall?2.38:4.6):-4,scale=(cross?12:-12)*r
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*8,b=indices[i+1]*8,c=indices[i+2]*8
    const x=(vertices[a+across]-start)/step,y=(vertices[a+along]-offset)*scale
    const u=(vertices[b+across]-vertices[a+across])/step,v=(vertices[b+along]-vertices[a+along])*scale
    const l=(vertices[c+across]-vertices[a+across])/step,m=(vertices[c+along]-vertices[a+along])*scale
    const det=u*m-v*l
    if(Math.abs(det)<1e-10)continue
    const lo=Math.max(0,Math.ceil(x+Math.min(0,u,l))),hi=Math.min(lines-1,x+Math.max(0,u,l))
    if(lo>hi)continue
    const h=vertices[a+height],p=vertices[b+height]-h,q=vertices[c+height]-h
    const sx=(p*m-q*v)/(det*step),sy=(q*u-p*l)*12*r/det
    const norm=1/Math.sqrt(1+sx*sx+sy*sy)
    for(let j=lo;j<=hi;j++){
      const end=Math.min(n-1,y+Math.max(0,v,m))
      for(let k=Math.max(0,Math.ceil(y+Math.min(0,v,m)));k<=end;k++){
        const s=((j-x)*m-(k-y)*l)/det,t=((k-y)*u-(j-x)*v)/det
        if(s<0||t<0||s+t>1)continue
        const d=(j*n+k)*4,z=h+s*p+t*q
        if(z<=samples[d]||z>(wall?2.7:2.9))continue
        samples[d]=z;samples[d+1]=-sx*norm;samples[d+2]=-sy*norm;samples[d+3]=norm
      }
    }
  }
  let count=0
  const energy=[0,0,0]
  for(let j=0;j<lines;j++){
    let valid=true
    for(let k=0;k<n;k++)if(!samples[(j*n+k)*4])valid=false
    if(!valid)continue
    count++
    for(let d=1;d<=3;d++)for(let f=1;f<=3;f++){
      let re=0,im=0
      for(let k=0;k<n;k++){
        const a=samples[(j*n+k)*4+d]*(1-Math.cos(2*Math.PI*k/n))/n
        re+=a*Math.cos(2*Math.PI*k*f/12)
        im+=a*Math.sin(2*Math.PI*k*f/12)
      }
      energy[f-1]+=re*re+im*im
    }
  }
  if(!count)throw Error('No continuous scan across the requested region')
  return {count,energy:energy.map(x=>x/count)}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const path of process.argv.slice(2)){
    const b=readFileSync(path),n=b.readUInt32LE(8),t=b.readUInt32LE(12),r=b.readUInt32LE(20)
    const v=new Float32Array(b.buffer,b.byteOffset+64,8*n)
    const faces=new Uint32Array(b.buffer,b.byteOffset+64+32*n,3*t)
    for(const wall of [false,true])for(const cross of [false,true]){
      const {count,energy}=spectrum(v,faces,r,wall,cross)
      console.log(path,wall?'wall':'floor',cross?'across':'along',count,energy.map(x=>x.toExponential(3)).join(' '))
    }
  }
}
