import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three'

// Raised blades share the carpet's triangular deformation field. Store the
// three anchor indices and barycentric weights once per blade.
export function raisedFronds(layer, blades, cells) {
  const count=blades.length/5, stride=9
  const indices=[], anchors=new Uint32Array(3*count), weights=new Float32Array(3*count)
  const p=new BufferAttribute(new Float32Array(count*stride*3),3)
  const color=new BufferAttribute(new Float32Array(count*stride*4),4)
  for(let i=0;i<count;i++){
    const u=blades[i*5]*cells, v=blades[i*5+1]*cells
    const radius=blades[i*5+2], angle=blades[i*5+3], g=blades[i*5+4]
    const x=Math.floor(u), z=Math.floor(v), a=z*(cells+1)+x, s=u-x,t=v-z
    if(s+t<1){
      anchors.set([a,a+1,a+cells+1],3*i)
      weights.set([1-s-t,s,t],3*i)
    }else{
      anchors.set([a+cells+2,a+cells+1,a+1],3*i)
      weights.set([s+t-1,1-s,1-t],3*i)
    }
    const start=i*stride
    for(let j=0;j<stride;j++){
      const theta=(j-1)*Math.PI/4
      const dx=j?Math.cos(theta)*radius:0
      const dz=j?Math.sin(theta)*radius*(.46+.12*(i%4))*(1+.26*Math.cos(theta)):0
      p.setXYZ(start+j,dx*Math.cos(angle)-dz*Math.sin(angle),
        .0008+radius*(j?.09*Math.sin(theta):.27),dx*Math.sin(angle)+dz*Math.cos(angle))
      const l=g*(j?.54+.33*Math.sin(theta+angle):1.21)
      color.setXYZW(start+j,l*.42,l,l*.035,1)
      if(j) indices.push(start,start+j,start+1+j%8)
    }
  }
  const offsets=p.array.slice()
  const geo=new BufferGeometry()
  geo.setAttribute('position',p)
  geo.setAttribute('color',color)
  geo.setIndex(indices)
  const mesh=new Mesh(geo,new MeshBasicMaterial({side:DoubleSide,vertexColors:true,transparent:true,depthWrite:false}))
  mesh.material.forceSinglePass=true
  mesh.renderOrder=1
  layer.mesh.add(mesh)
  const grid=layer.mesh.geometry.attributes
  function sync(){
    for(let i=0;i<count;i++){
      let x=0,y=0,z=0,alpha=0
      for(let j=i*3;j<i*3+3;j++){
        const w=weights[j],a=anchors[j]
        x+=w*grid.position.getX(a)
        y+=w*grid.position.getY(a)
        z+=w*grid.position.getZ(a)
        alpha+=w*grid.color.getW(a)
      }
      for(let j=i*stride;j<(i+1)*stride;j++){
        p.setXYZ(j,x+offsets[3*j],y+offsets[3*j+1],z+offsets[3*j+2])
        color.setW(j,alpha)
      }
    }
    p.needsUpdate=true
    color.needsUpdate=true
  }
  sync()
  return {sync,dispose(){geo.dispose();mesh.material.dispose()}}
}
