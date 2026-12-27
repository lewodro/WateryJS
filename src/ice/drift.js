import {randomStream} from './fracture.js'

// Deposit narrow trains of brash along the surface current. Nearby parcels
// see the same eddies, then diverge through a constriction. Coordinates
// are fractions of the catchment width. This runs only at field creation.
export function driftField(n,seed){
  const density=new Float32Array(n*n),r=randomStream(seed+171)
  const vortices=[[-.16,-.075,.084,.005],[.16,-.025,-.112,.003],[.045,.16,.054,.005]]
  const steps=Math.ceil(.85*n)
  for(let i=0;i<850;i++){
    const source=i%7
    let x=-.395+r()*.053,y=[.024,.028,.029,.031,.048,.049,-.126][source]+(r()-.5)**3*.065
    if(source===6){x=-.21+r()*.025;y=.064+r()*.006}
    // A second inflow peels off the north bank, curls in the eddy
    // and thins as it crosses the open centre.
    const north=i>=620
    if(north){
      x=-.113+r()*.012
      y=-.12+(i%3)*.008+(r()-.5)**3*.031
    }
    const weight=(north?3.8:1)*(.13+.87*r())*(1-Math.abs(y)*6)
    let spread=0
    for(let j=0;j<steps;j++){
      let u=1,v=(north?.21:.017)+.049*Math.sin(24*x+13*y)
      for(const [a,b,strength,core] of vortices){
        const dx=x-a,dy=y-b,f=strength/(core+dx*dx+dy*dy)
        u-=f*dy;v+=f*dx
      }
      spread=spread*.98+(r()-.5)*.011
      x+=u/n;y+=(v+spread)/n
      const px=(x+.5)*n,py=(y+.5)*n
      if(px<0||py<0||px>=n-1||py>=n-1)break
      const a=px|0,b=py|0,t=px-a,s=py-b,k=b*n+a
      const f=weight*r()*n/1536*(north?Math.max(0,1-j/(n*.56)):1)
      density[k]+=(1-t)*(1-s)*f;density[k+1]+=t*(1-s)*f
      density[k+n]+=(1-t)*s*f;density[k+n+1]+=t*s*f
    }
  }
  return density
}
