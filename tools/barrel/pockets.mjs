// Air volume per metre of crest under an overhang. Track in basin
// coordinates so a moving window cannot manufacture compression.
export function airPockets(r,width){
  const nx=20*r,ny=8*r,plane=nx*ny
  const area=new Float32Array(width*r)
  const pressure=new Float32Array(width*r)
  const vent=new Float32Array(12*r)
  function measure(mass,lateral){
    for(let k=1;k<12*r-1;k++){
      const column=k+lateral
      if(column<0||column>=pressure.length)continue
      let volume=0
      for(let x=8*r;x<17*r;x++){
        let bottom=-1
        for(let y=r;y<6*r;y++){
          const i=k*plane+x+y*nx
          if(mass[i]<.24)continue
          if(bottom>=0&&y-bottom>1)volume+=y-bottom-1
          bottom=y
        }
      }
      const previous=area[column]
      area[column]=volume/(r*r)
      // Leaky adiabatic pocket. The floor accounts for unresolved voids.
      const ratio=(previous+.16)/(area[column]+.16)
      const compressed=(pressure[column]+1)*ratio**1.4-1
      pressure[column]=Math.min(1.6,Math.max(0,compressed)*.78)
      vent[k]=Math.sqrt(pressure[column])
    }
  }
  return {measure,vent,history:[area,pressure]}
}
