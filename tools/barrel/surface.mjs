// A coarse pilot field supplies the least-variance axis of a flattened
// particle kernel. Accumulate only near the free surface. Bulk liquid
// is filled from the pilot to keep the cost independent of its depth.
export function fineSurface(r,width,film=false){
  const nx=20*r,ny=8*r,nz=12*r,plane=nx*ny
  const sx=2*nx,sy=2*ny,sz=2*nz,stride=sx*sy
  const density=new Float32Array(stride*sz)
  const bytes=new Uint8Array(4*density.length)
  function deposit(p,mass,origin,lateral){
    for(let a=0;a<p.length;a+=6){
      const x=p[a]-origin,y=p[a+1]-3*r,z=p[a+2]-lateral
      if(x<1||x>=nx-1||y<1||y>=ny-1||z<1||z>=nz-1)continue
      const i=(x|0)+nx*(y|0)+plane*(z|0)
      const dx=mass[i-1]-mass[i+1],dy=mass[i-nx]-mass[i+nx],dz=mass[i-plane]-mass[i+plane]
      const gradient=dx*dx+dy*dy+dz*dz
      if(mass[i]>.82&&gradient<.08)continue
      // Opposite faces of a thin sheet can cancel the first derivative.
      // Estimate its normal from the strongest negative second difference.
      let ax=dx,ay=dy,az=dz
      let stretch=1.08/(gradient+.055)
      if(film&&mass[i]<.72){
        const xx=2*mass[i]-mass[i-1]-mass[i+1]
        const yy=2*mass[i]-mass[i-nx]-mass[i+nx]
        const zz=2*mass[i]-mass[i-plane]-mass[i+plane]
        const peak=Math.max(xx,yy,zz)
        if(peak>.21&&peak>1.3*(xx+yy+zz-peak)){
          if(gradient<.08){
            // A Hessian column retains the tilt of oblique sheets.
            const xy=(mass[i+nx-1]+mass[i-nx+1]-mass[i+nx+1]-mass[i-nx-1])*.25
            const xz=(mass[i+plane-1]+mass[i-plane+1]-mass[i+plane+1]-mass[i-plane-1])*.25
            const yz=(mass[i+plane-nx]+mass[i-plane+nx]-mass[i+plane+nx]-mass[i-plane-nx])*.25
            if(peak===xx){ax=xx;ay=xy;az=xz}
            else if(peak===yy){ax=xy;ay=yy;az=yz}
            else{ax=xz;ay=yz;az=zz}
          }
          stretch=3.1/(ax*ax+ay*ay+az*az+.012)
        }
      }
      const X=2*x-.5,Y=2*y-.5,Z=2*z-.5
      const x0=Math.floor(X)-1,y0=Math.floor(Y)-1,z0=Math.floor(Z)-1
      for(let k=z0;k<z0+4;k++){
        const w=k-Z
        for(let j=y0;j<y0+4;j++){
          const v=j-Y,q=v*v+w*w,t=v*ay+w*az
          if(q>=4)continue
          const row=sx*j+k*stride
          for(let l=x0;l<x0+4;l++){
            const u=l-X,normal=t+u*ax
            const d=1-.25*(q+u*u+stretch*normal*normal)
            if(d>0)density[row+l]+=d*d*d
          }
        }
      }
    }
  }
  function frame(p,coarse,mass,origin,lateral){
    density.fill(0)
    if(typeof p==='function')p(chunk=>deposit(chunk,mass,origin,lateral))
    else deposit(p,mass,origin,lateral)
    const margin=Math.max(2,Math.ceil((12-width)*r)+4)
    for(let k=0;k<sz;k++){
      // Continue the last interior transect into the lateral guard band.
      const z=Math.max(margin,Math.min(sz-margin-1,k))
      const z0=(z-1)>>1,w=z%2?.25:.75
      for(let j=0;j<sy;j++){
        const y=Math.min(sy-4,Math.max(3,j)),v=y%2?.25:.75
        const base=nx*((y-1)>>1)+plane*z0
        for(let l=0;l<sx;l++){
          const x=Math.min(sx-4,Math.max(3,l)),u=x%2?.25:.75
          const i=4*(base+((x-1)>>1)),out=4*(l+j*sx+k*stride)
          for(let c=0;c<4;c++){
            const a=i+c,b=a+4*nx,e=a+4*plane,f=b+4*plane
            const low=(1-v)*((1-u)*coarse[a]+u*coarse[a+4])+v*((1-u)*coarse[b]+u*coarse[b+4])
            const high=(1-v)*((1-u)*coarse[e]+u*coarse[e+4])+v*((1-u)*coarse[f]+u*coarse[f+4])
            bytes[out+c]=Math.round(low*(1-w)+high*w)
          }
          const m=bytes[out],idx=x+y*sx+z*stride
          const d=.58*density[idx]+.07*(density[idx+1]+density[idx-1]+density[idx+sx]+
            density[idx-sx]+density[idx+stride]+density[idx-stride])
          const blend=.48*Math.max(0,Math.min(1,(154-m)/55))
          bytes[out]=Math.min(255,Math.round(m*(1-blend)+blend*d*48))
        }
      }
    }
    if(film&&r>=5){
      // Reuse the deposit grid. A separable binomial pass has a zero at
      // the solver frequency on this doubled lattice. Keep the original
      // shoulder of the kernel at low-support threads and droplets.
      for(let i=0;i<density.length;i++)density[i]=bytes[4*i]
      function line(start,step,count){
        let left=density[start]
        for(let j=1,i=start+step;j<count-1;j++,i+=step){
          const value=density[i]
          density[i]=(left+2*value+density[i+step])*.25
          left=value
        }
      }
      for(let i=0;i<density.length;i+=sx)line(i,1,sx)
      for(let k=0;k<sz;k++)for(let i=0;i<sx;i++)line(k*stride+i,sx,sy)
      for(let i=0;i<stride;i++)line(i,stride,sz)
      for(let i=0;i<density.length;i++){
        const d=density[i],a=bytes[4*i]
        const weight=Math.min(1,d/48)
        bytes[4*i]=Math.round(a+weight*(d-a))
      }
    }
    return bytes
  }
  return frame
}

// Box-filter the fine reconstruction for the bundled preview only.
// Quantize the filtered channels before compression.
export function previewVolume(fine,r,out){
  const nx=20*r,ny=8*r,plane=nx*ny
  const offsets=[0,4,8*nx,8*nx+4,16*plane,16*plane+4,16*plane+8*nx,16*plane+8*nx+4]
  for(let k=0;k<12*r;k++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const i=x+y*nx+k*plane,b=8*x+16*y*nx+32*k*plane
    for(let d=0;d<4;d++){
      let total=0
      for(const delta of offsets)total+=fine[b+delta+d]
      out[4*i+d]=Math.min(255,Math.round(total/32)*4)
    }
  }
  return out
}
