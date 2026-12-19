// Dark mountains around the cove, with snow on every ledge that can hold it.
// The mesh is coarse. Colour and relief sit in two maps of the same height.
import {BufferAttribute,BufferGeometry,DataTexture,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,ObjectSpaceNormalMap,
  RGBAFormat,SRGBColorSpace,Vector2} from 'three'
import {noise,smooth,mix,sat} from '../seed.js'

export function createLand(front,{seed=1,cells=[960,800],skip=4}={}){
  const {width,depth}=front,[cx,cz]=cells
  const X=i=>{const u=i/cx*2-1,a=Math.abs(u);return Math.sign(u)*(a*width*1.05+a**4*3600)}
  const Z=j=>{const u=j/cz;return 900-u*1300-u**2.8*(depth*2+900)}
  // Sharp crests, quiet hollows: each octave only roughens what stands out.
  const peak=(x,z)=>{
    let a=x/1250+seed,b=z/1250,h=0,g=.52,f=1,keep=1
    a+=.22*noise(b*2.1,a*1.3);b+=.22*noise(a*1.9+7,b)
    for(let i=0;i<8;i++){
      const n=1-Math.abs(2*noise(a*f+17.3*i,b*f-9.1*i)-1),r=n*n
      h+=g*r*keep;keep=Math.min(1,r*1.3+.05);g*=.46;f*=2.13
    }
    return h
  }
  // Low cliffs by the shore: tilted beds of rock that broke off in steps.
  const crag=(x,z)=>{
    const a=1-Math.abs(2*noise(x/74+seed,z/58)-1),b=1-Math.abs(2*noise(x/27-z/90,z/23+seed)-1),c=1-Math.abs(2*noise(x/9.5,z/8.5+x/30)-1)
    const y=58*a*a*(.45+.55*b)+9*b*c,s=7.5,k=(y+.12*x)/s,f=k-Math.floor(k)
    return y+s*.75*(smooth(.45,.8,f)-f)
  }
  const height=(x,z)=>{
    const d=Math.max(0,-z),v=front.valley(z<0?z:0),side=x<v.x?-1:1
    // The cove opens towards the viewer, the valley closes behind the ice.
    const shore=v.half-10+(z>0?.62*z:0)+30*(noise(x/90+seed,z/70)-.5)
    const out=side*(x-v.x)-shore,end=smooth(-depth*.85,-depth*2.2,z)
    const rim=d?smooth(0,90,d)*(front.surface(v.x+side*v.half,z)-14):0
    const rise=Math.max(smooth(-14,430,out),end)
    const tall=(side<0?1050:820)*(1-.42*smooth(150,900,z))+380*end
    const y=rim-26+32*smooth(-30,12,out)+(rise>0?rise*(60+tall*peak(x,z)):0)+sat(out/60)*(out>0?crag(x,z):0)
    return out<0?mix(y,-40+(d?rim-30:0),smooth(0,-60,out)*(1-end)):y
  }
  const xs=Float64Array.from({length:cx+1},(_,i)=>X(i)),zs=Float64Array.from({length:cz+1},(_,j)=>Z(j)),w=cx+1,h=cz+1,map=new Float32Array(w*h)
  for(let j=0,o=0;j<h;j++){const z=zs[j];for(let i=0;i<w;i++,o++)map[o]=height(xs[i],z)}
  const colour=new Uint8Array(w*h*4),relief=new Uint8Array(w*h*4)
  const byte=v=>Math.max(0,Math.min(255,Math.round(v*255))),encode=v=>byte(v<.0031308?12.92*v:1.055*v**(1/2.4)-.055)
  for(let j=0,o=0;j<h;j++)for(let i=0;i<w;i++,o++){
    const l=Math.max(0,i-1),r=Math.min(cx,i+1),a=Math.max(0,j-1),b=Math.min(cz,j+1)
    const x=xs[i],y=map[o],z=zs[j],sx=(map[o-i+r]-map[o-i+l])/(xs[r]-xs[l]),sz=(map[b*w+i]-map[a*w+i])/(zs[b]-zs[a])
    const s=1/Math.hypot(sx,1,sz),f=noise(x/13,z/13),g=noise(x/46+3,z/46)
    // Where the ground lies hollow the wind leaves more snow.
    const L=Math.max(0,i-5),R=Math.min(cx,i+5),A=Math.max(0,j-5),B=Math.min(cz,j+5)
    const hollow=((map[o-i+L]+map[o-i+R]+map[A*w+i]+map[B*w+i])/4-y)/(xs[R]-xs[L]+zs[A]-zs[B])
    const snow=smooth(.70,.79,s+.05*(f-.5)+.09*(g-.5)+Math.max(-.22,Math.min(.22,hollow*2.6))+.07*smooth(80,600,y))*smooth(14,90,y+60*(g-.5))
    const bed=.5+noise(y/9+x/130+z/170,x/260),warm=noise(y/31+x/210,z/300)
    for(let k=0;k<3;k++)colour[4*o+k]=encode(mix(([.030,.036,.052][k]+[.016,.012,.010][k]*warm)*(.45+.75*bed)*(.75+.5*f),[.70,.79,.90][k],snow))
    colour[4*o+3]=255
    relief[4*o]=byte(.5-.5*sx*s);relief[4*o+1]=byte(.5+.5*s);relief[4*o+2]=byte(.5-.5*sz*s);relief[4*o+3]=255
  }
  const texture=(data,space)=>{
    const t=new DataTexture(data,w,h,RGBAFormat)
    if(space)t.colorSpace=space
    t.generateMipmaps=true;t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;t.anisotropy=8;t.needsUpdate=true
    return t
  }
  const nx=Math.floor(cx/skip)+1,nz=Math.floor(cz/skip)+1,p=new Float32Array(nx*nz*3),uv=new Float32Array(nx*nz*2),index=[]
  for(let j=0,o=0;j<nz;j++)for(let i=0;i<nx;i++,o++){
    p.set([X(i*skip),map[j*skip*w+i*skip],Z(j*skip)],3*o)
    uv.set([(i*skip+.5)/w,(j*skip+.5)/h],2*o)
    if(i&&j)index.push(o-nx-1,o-1,o,o-nx-1,o,o-nx)
  }
  for(let i=0;i<index.length;i+=3){const t=index[i+1];index[i+1]=index[i+2];index[i+2]=t}
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(p,3));g.setAttribute('uv',new BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals()
  const material=new MeshStandardMaterial({map:texture(colour,SRGBColorSpace),normalMap:texture(relief),normalMapType:ObjectSpaceNormalMap,
    normalScale:new Vector2(1,1),roughness:.93,metalness:0})
  const mesh=new Mesh(g,material)
  mesh.name='Mountains';mesh.castShadow=mesh.receiveShadow=true
  return {mesh,height,dispose(){g.dispose();material.map.dispose();material.normalMap.dispose();material.dispose()}}
}
