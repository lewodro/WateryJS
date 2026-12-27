export function seabed(r,width,slice,profile){
  const nx=42*r,nz=slice?1:width*r
  const bottom=new Int32Array(nx*nz)
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const front=x/r-10-(slice?0:.35*(z/r-width/2))
    let bed=Math.round(r*(1+(slice?3.25:3.05+.105*(z/r-width/2))*Math.min(1,Math.max(0,front/3.5))))
    if(profile){
      const X=(x+.5)/nx*(profile[0].length-1),Z=(z+.5)/nz*(profile.length-1)
      const i=Math.floor(X),j=Math.floor(Z),u=X-i,v=Z-j
      const a=profile[j],b=profile[j+1]??a
      bed=Math.round(r*((1-v)*((1-u)*a[i]+u*a[i+1])+v*((1-u)*b[i]+u*b[i+1])))
    }
    bottom[z*nx+x]=bed
  }
  return bottom
}

// Grid units for positions, metres and seconds for velocity and time.
// MAC face i stores the flux entering cell i from the negative axis.
export function simulation(r,seed=6138,slice=true,{width=16,initialOnly=false,bed:profile}={}){
  const nx=42*r,ny=12*r,nz=slice?1:width*r,n=nx*ny*nz
  const field=()=>new Float32Array(n)
  const axes=slice?[1,nx]:[1,nx,nx*ny]
  const solid=new Uint8Array(n)
  const bottom=seabed(r,width,slice,profile)
  let state=seed|0
  function rand(){
    state=(Math.imul(state,1664525)+1013904223)|0
    return state/4294967296
  }
  let count=0
  const surface=new Float32Array(nx*nz)
  const g=9.81,h=4,A=3.55,c=Math.sqrt(g*(h+A)),k=Math.sqrt(3*A/(4*h**3))
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const col=z*nx+x
    const bed=bottom[col]
    const eta=A/Math.cosh(k*((x+.5)/r-7+(slice?0:.23*(z/r-width/2))))**2
    surface[col]=5+eta
    for(let y=0;y<ny;y++){
      const i=x+nx*(y+ny*z)
      solid[i]=+(x===0||x===nx-1||y<bed||y===ny-1||(!slice&&(z===0||z===nz-1)))
      if(!solid[i]&&y+.5<surface[col]*r)count+=slice?4:8
    }
  }
  // Interleaved position and velocity. No reseeding or deletion.
  const particles=new Float32Array(count*6)
  let p=0
  for(let z=0;z<nz;z++)for(let x=1;x<nx-1;x++){
    const col=z*nx+x
    for(let y=bottom[col];y+.5<surface[col]*r;y++){
      if(solid[x+nx*(y+ny*z)])continue
      for(let j=0;j<(slice?4:8);j++){
        const X=x+.25+.5*(j&1)+.14*rand(),Y=y+.25+.5*((j>>1)&1)+.14*rand()
        const a=k*(X/r-7+(slice?0:.23*(z/r-width/2))),e=A/Math.cosh(a)**2
        particles[p++]=X
        particles[p++]=Y
        particles[p++]=slice?.5:z+.25+.5*(j>>2)+.14*rand()
        particles[p++]=c*e/(h+e)
        particles[p++]=(Y/r-1)*2*k*c*h*e*Math.tanh(a)/(h+e)**2
        particles[p++]=0
      }
    }
  }
  if(initialOnly)return {particles,bottom,nx,ny,nz}
  const faces=axes.map((stride,d)=>({stride,d,v:field(),old:field(),weight:field()}))
  const wet=new Uint8Array(n)
  const pressure=field(),rhs=field(),diag=field(),active=new Int32Array(n)
  const offsets=slice?[0,1,nx,nx+1]:[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1]
  function transfer(f,gather){
    const {v,old,weight,d}=f
    for(let a=0;a<particles.length;a+=6){
      const x=particles[a]-(d===0?0:.5),y=particles[a+1]-(d===1?0:.5)
      const z=slice?0:particles[a+2]-(d===2?0:.5)
      const i=x|0,j=y|0,l=z|0,base=i+nx*(j+ny*l)
      const u=x-i,b=y-j,w=z-l,vel=particles[a+3+d]
      let pic=0,delta=0
      for(let t=0;t<offsets.length;t++){
        const id=base+offsets[t]
        const m=(t&1?u:1-u)*(t&2?b:1-b)*(t&4?w:1-w)
        if(gather){
          pic+=m*v[id]
          delta+=m*(v[id]-old[id])
        }else{
          v[id]+=vel*m
          weight[id]+=m
        }
      }
      if(gather)particles[a+3+d]=.975*(vel+delta)+.025*pic
    }
  }
  let used=0
  function divergence(i){
    let s=0
    for(let d=0;d<faces.length;d++){
      const f=faces[d]
      s+=f.v[i+f.stride]-f.v[i]
    }
    return s
  }
  const stats={before:0,after:0,energy:0,volume:0,peak:0}
  function step(dt){
    wet.fill(0)
    for(let a=0;a<particles.length;a+=6){
      wet[(particles[a]|0)+nx*((particles[a+1]|0)+ny*(particles[a+2]|0))]=1
    }
    used=0
    for(let i=0;i<n;i++){
      if(wet[i]&&!solid[i])active[used++]=i
      else pressure[i]=0
    }
    for(const f of faces){
      const {v,old,weight,stride}=f
      v.fill(0);weight.fill(0)
      transfer(f,false)
      for(let i=stride;i<n;i++){
        old[i]=weight[i]>0?v[i]/weight[i]:0
        v[i]=solid[i]||solid[i-stride]?0:old[i]-(f.d===1?g*dt:0)
      }
    }
    let before=0,after=0
    for(let a=0;a<used;a++){
      const i=active[a]
      let m=0
      for(const s of axes)m+=2-solid[i+s]-solid[i-s]
      diag[i]=1/Math.max(1,m)
      rhs[i]=-divergence(i)
      before+=rhs[i]**2
    }
    // Warm started SOR on the occupied cells. Free surface p=0,
    // normal wall flux zero. Pressure includes dt / (rho dx).
    const plane=nx*ny
    for(let pass=0;pass<12+3*r;pass++){
      for(let a=0;a<used;a++){
        const i=active[a]
        const sum=pressure[i+1]+pressure[i-1]+pressure[i+nx]+pressure[i-nx]+
          (slice?0:pressure[i+plane]+pressure[i-plane])
        pressure[i]+=1.72*((rhs[i]+sum)*diag[i]-pressure[i])
      }
    }
    for(const f of faces){
      const {stride:s,v}=f
      for(let i=s;i<n;i++)if(!solid[i]&&!solid[i-s])v[i]+=pressure[i-s]-pressure[i]
      transfer(f,true)
    }
    for(let a=0;a<used;a++)after+=divergence(active[a])**2
    let energy=0,peak=0
    for(let a=0;a<particles.length;a+=6){
      for(let d=0;d<axes.length;d++){
        const v=a+3+d
        particles[a+d]+=dt*r*particles[v]
        if(d!==1){
          const limit=d===0?nx:nz
          if(particles[a+d]<1||particles[a+d]>=limit-1){
            particles[a+d]=Math.max(1.001,Math.min(limit-1.001,particles[a+d]))
            particles[v]=0
          }
        }
      }
      const bed=bottom[(particles[a]|0)+nx*(particles[a+2]|0)]
      if(particles[a+1]<bed){
        particles[a+1]=bed+.01
        particles[a+4]=Math.max(0,particles[a+4])
      }
      if(particles[a+1]>=ny-1){particles[a+1]=ny-1.01;particles[a+4]=0}
      const damp=Math.min(1,particles[a]/(3*r),(nx-particles[a])/(3*r))
      const speed=particles[a+3]**2+particles[a+4]**2+particles[a+5]**2
      peak=Math.max(peak,speed)
      energy+=speed*.5+g*particles[a+1]/r
      if(damp<1)for(let d=3;d<6;d++)particles[a+d]*=Math.exp(-dt*5*(1-damp))
    }
    stats.before=r*Math.sqrt(before/used)
    stats.after=r*Math.sqrt(after/used)
    stats.energy=energy/count
    stats.volume=used/(slice?r*r:r**3)
    stats.peak=Math.sqrt(peak)
  }
  function frame(){
    const steps=Math.max(1,Math.ceil(r*Math.max(10,stats.peak)/16))
    for(let s=0;s<steps;s++)step(1/(24*steps))
  }
  return {particles,frame,stats,r,nx,ny,nz,pressure,wet,solid,faces}
}
