// Diffuse only the normal component of the offset to the one-ring
// centroid. Tangential motion would distort the fine tetrahedral edges.
// Opposing normals at folds reduce the step, keeping thin sheets apart.
export function fair(vertices,indices,r){
  const n=vertices.length/8
  const sums=new Float32Array(7*n)
  for(let pass=0;pass<6;pass++){
    sums.fill(0)
    for(let i=0;i<indices.length;i+=3){
      const a=8*indices[i],b=8*indices[i+1],c=8*indices[i+2]
      const x=vertices[a],y=vertices[a+1],z=vertices[a+2]
      if(z<1.6||Math.abs(x)>10||Math.abs(y+6)>15)continue
      const u=vertices[b]-x,v=vertices[b+1]-y,w=vertices[b+2]-z
      const l=vertices[c]-x,m=vertices[c+1]-y,h=vertices[c+2]-z
      const nx=v*h-w*m,ny=w*l-u*h,nz=u*m-v*l
      const area=Math.sqrt(nx*nx+ny*ny+nz*nz)
      const cx=x+(u+l)/3,cy=y+(v+m)/3,cz=z+(w+h)/3
      for(let j=i;j<i+3;j++){
        const d=indices[j]*7
        sums[d]+=nx;sums[d+1]+=ny;sums[d+2]+=nz
        sums[d+3]+=area*cx;sums[d+4]+=area*cy;sums[d+5]+=area*cz
        sums[d+6]+=area
      }
    }
    for(let i=0;i<n;i++){
      const d=7*i,p=8*i,a=sums[d+6]
      if(a<1e-12)continue
      const x=sums[d]/a,y=sums[d+1]/a,z=sums[d+2]/a
      const delta=x*(sums[d+3]/a-vertices[p])+y*(sums[d+4]/a-vertices[p+1])+z*(sums[d+5]/a-vertices[p+2])
      const coherence=Math.max(0,Math.min(1,(x*x+y*y+z*z-.72)*4))
      const step=coherence*Math.max(-.043/r,Math.min(.043/r,.88*delta))
      vertices[p]+=step*x;vertices[p+1]+=step*y;vertices[p+2]+=step*z
    }
  }
}
