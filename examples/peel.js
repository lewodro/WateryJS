// Fixed topology in the translating contact frame. X is shoreward, Z along the crest.
export function decode(buffer,lite=false){
  const h=new DataView(buffer)
  const count=h.getUint32(4,true), stored=h.getUint32(8,true), storedCols=h.getUint32(12,true)
  const width=(storedCols-2)*2
  if(h.getUint32(0)!==0x57424c31||count!==24||stored!==145||![193,321].includes(storedCols)||
     buffer.byteLength<=20+count*stored*width*2||(buffer.byteLength-20-count*stored*width*2)%20)throw Error('Invalid phased surface')
  const input=new Int16Array(buffer,20,count*stored*width)
  const sources=new Float32Array(buffer,20+input.byteLength)
  // Refine only the silhouette visible through the near tube. Uniform
  // cubic interpolation preserves every original sample and end cap.
  const cols=lite?(storedCols+3)/2:storedCols
  const rows=lite?(stored+1)/2:stored+48,size=rows*(cols-2)*2
  const data=new Int16Array(count*size)
  if(lite){
    let out=0
    for(let f=0;f<count;f++)for(let row=0;row<stored;row+=2){
      const start=(f*stored+row)*width
      for(let j=start;j<start+width;j+=4){
        data[out++]=input[j]
        data[out++]=input[j+1]
      }
    }
  }
  if(!lite)for(let f=0;f<count;f++){
    let out=f*size
    for(let i=0;i<stored;i++){
      const start=(f*stored+i)*width
      data.set(input.subarray(start,start+width),out)
      out+=width
      if(i<38||i>=62)continue
      for(let step=1;step<=2;step++){
        const t=step/3
        for(let j=start;j<start+width;j++){
          const a=input[j-width],b=input[j],c=input[j+width],d=input[j+2*width]
          const v=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
          data[out++]=Math.round(Math.max(-32768,Math.min(32767,v)))
        }
      }
    }
  }
  // Relax the collapsed return into a sloping bore behind contact.
  // Leave the air interval at the lens and all unbroken sections intact.
  for(let row=1;row<(lite?19:38);row++){
    const z=5-row/(lite?4:8)
    const t=Math.min(1,(z-.25)/1.18,Math.max(0,4.875-z))
    const blend=t*t*(3-2*t)
    for(let j=0;j<cols-2;j++){
      const x=7-10*j/(cols-3)
      const u=Math.min(1,Math.max(0,(5.32-x)/4.3))
      const y=2.07+2.31*u*u*(3-2*u)
      for(let f=0;f<count;f++){
        const k=f*size+row*(cols-2)*2+j*2
        data[k]=Math.round(data[k]+blend*(4096*x-data[k]))
        data[k+1]=Math.round(data[k+1]+blend*(4096*y-data[k+1]))
      }
    }
  }
  // Relax the join across the spent lanes without moving the lens row.
  const pitch=2*(cols-2)
  const line=new Int16Array(pitch)
  for(let f=0;f<count;f++)for(let pass=0;pass<(lite?2:6);pass++){
    const end=f*size+(lite?19:38)*pitch
    for(let k=end-(lite?6:12)*pitch;k<end;k+=pitch){
      for(let j=0;j<pitch;j++){
        const prev=j+k
        const value=data[prev]
        if(k>end-(lite?6:12)*pitch)
          data[prev]=Math.round((line[j]+2*value+data[prev+pitch])*.25)
        line[j]=value
      }
    }
  }
  const stride=cols+2, length=rows*stride
  const positions=new Float32Array(length*3),normals=new Float32Array(length*3)
  const thickness=new Float32Array(length)
  const triangles=[]
  for(let i=0;i<rows-1;i++)for(let j=0;j<stride;j++){
    const a=i*stride+j,b=i*stride+(j+1)%stride
    triangles.push(a,a+stride,b,b,a+stride,b+stride)
  }
  // The terminal sections are horizontal. Fan from the lower rear corner.
  const end=length-stride
  for(let j=0;j<stride-2;j++){
    const a=(cols+1+j)%stride,b=(a+1)%stride
    triangles.push(cols,a,b,end+cols,end+b,end+a)
  }
  const index=new Uint16Array(triangles)
  function sample(t){
    const phase=(t%count+count)%count,i=Math.floor(phase),u=phase-i
    let a=size*i,b=size*((i+1)%count)
    for(let row=0;row<rows;row++){
      const section=lite?2*row:row<=38?row:row>=110?row-48:38+(row-38)/3
      const z=row===0?180:row===rows-1?-180:5-section/8
      for(let j=0;j<stride;j++){
        const k=(row*stride+j)*3
        if(j>0&&j<cols-1){
          positions[k]=(data[a]+u*(data[b]-data[a]))/4096
          positions[k+1]=(data[a+1]+u*(data[b+1]-data[a+1]))/4096
          a+=2;b+=2
        }else{
          positions[k]=j===0||j===cols+1?180:-180
          positions[k+1]=j>=cols?-6:2.4
        }
        positions[k+2]=z
      }
    }
    for(let row=0;row<rows;row++){
      const start=row*stride
      opticalPath(positions,thickness,start+1,start+cols-2)
      // Soften the shadow boundary where the vertical ray grazes a fold.
      const step=42/cols
      for(let j=start+2;j<start+cols-1;j++)thickness[j]=Math.min(thickness[j],thickness[j-1]+step)
      for(let j=start+cols-3;j>start;j--)thickness[j]=Math.min(thickness[j],thickness[j+1]+step)
    }
    // Limit discontinuities between adjacent sections at grazing incidence.
    for(let i=stride;i<length;i++)thickness[i]=Math.min(thickness[i],thickness[i-stride]+.32)
    for(let i=length-stride-1;i>=0;i--)thickness[i]=Math.min(thickness[i],thickness[i+stride]+.32)
    // Centred tangents avoid triangle diagonal highlights.
    for(let i=0;i<length;i++){
      const k=i*3,j=i%stride
      const l=j?k-3:k,r=j<cols-1?k+3:k
      const f=i>=stride?k-stride*3:k,g=i<length-stride?k+stride*3:k
      const dx=positions[r]-positions[l],dy=positions[r+1]-positions[l+1]
      const x=positions[f]-positions[g],y=positions[f+1]-positions[g+1],z=positions[f+2]-positions[g+2]
      const nx=z*dy,ny=-z*dx,nz=y*dx-x*dy
      const scale=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-20)
      normals[k]=nx*scale;normals[k+1]=j<cols?ny*scale:-1;normals[k+2]=nz*scale
    }
  }
  return {sample,thickness,lensRow:lite?19:38,index,positions,normals,sources,count,rows,stride,speed:h.getFloat32(16,true)}
}

// Intersect the actual interpolated row at lens height. The first interval
// in front of the rear wall ends at the lip if it reaches this height.
export function lens(wave){
  const p=wave.positions,begin=wave.lensRow*wave.stride*3
  let left=-Infinity,right=4
  for(let i=begin+3;i<begin+(wave.stride-3)*3;i+=3){
    const y=p[i+1],h=p[i-2]
    if((y>2.84)===(h>2.84))continue
    const x=p[i]+(p[i-3]-p[i])*(2.84-y)/(h-y)
    if(left===-Infinity)left=x
    else{right=x;break}
  }
  if(!Number.isFinite(left)||!(right-left>.23))throw Error('Insufficient tube clearance')
  const margin=Math.min(.29,(right-left)*.5)
  return Math.max(left+margin,Math.min(2.36,right-margin))
}

// A vertical ray stays in its crest section. Each run of increasing X is
// the underside of a fold. Walk the two opposing polylines in lockstep
// to measure the water column at both sets of vertices, in metres.
export function opticalPath(p,depth,first,last){
  for(let k=first;k<=last;k++)depth[k]=p[3*k+1]+6
  for(let i=first;i<last;i++){
    if(p[3*i]>=p[3*i+3])continue
    const start=i
    while(i<last&&p[3*i]<p[3*i+3])i++
    let j=i
    for(let k=i;k>=start;k--){
      const x=p[3*k]
      while(j<last&&p[3*j+3]>x)j++
      if(j===last||p[3*j]<x)break
      const dx=p[3*j]-p[3*j+3]
      if(dx>0){
        const y=p[3*j+1]+(p[3*j+4]-p[3*j+1])*(p[3*j]-x)/dx
        depth[k]=Math.max(0,y-p[3*k+1])
      }
    }
    let k=i
    for(j=i+1;j<=last&&p[3*j]>=p[3*start]&&p[3*j]<p[3*j-3];j++){
      const x=p[3*j]
      while(k>start+1&&p[3*k-3]>x)k--
      const u=(p[3*k]-x)/(p[3*k]-p[3*k-3])
      depth[j]=Math.max(0,p[3*j+1]-p[3*k+1]-u*(p[3*k-2]-p[3*k+1]))
    }
  }
}
