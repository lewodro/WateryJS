// Fixed-step shallow disturbances. Each gas release kicks one cell, then
// the four-neighbour wave equation carries that impulse to the ledge.
export function ventWaves(cells,span){
  const side=cells+1, scale=cells/span
  const height=new Float32Array(side*side), velocity=height.slice()
  const speed=.87, step=1/60, coupling=(speed*scale*step)**2
  if(coupling>=.5) throw new RangeError('Unstable vent wave resolution')
  let pending=0
  function pop(x,z,radius){
    const u=Math.round(x*scale+cells/2), v=Math.round(z*scale+cells/2)
    if(u<=0||v<=0||u>=cells||v>=cells) return
    const i=u+v*side
    velocity[i]=Math.max(-.005,velocity[i]-radius*scale*.007)
  }
  function advance(dt){
    pending+=dt
    while(pending>=step){
      for(let j=1;j<cells;j++) for(let i=j*side+1;i<j*side+cells;i++){
        const lap=height[i-1]+height[i+1]+height[i-side]+height[i+side]-4*height[i]
        velocity[i]=.94*velocity[i]+coupling*lap
      }
      for(let i=side;i<height.length-side;i++) height[i]=.982*(height[i]+velocity[i])
      pending-=step
    }
  }
  return {pop,advance,height}
}
