import {simulation} from './flip.mjs'
import {writeFileSync} from 'node:fs'
const r=+process.argv[2]||8
const sim=simulation(r)
const {particles:p,nx,ny}=sim
for(let f=0;f<=72;f++){
  if(f%4===0){
    const img=Buffer.alloc(nx*ny)
    for(let i=0;i<p.length;i+=6)img[(p[i]|0)+(ny-1-(p[i+1]|0))*nx]=255
    writeFileSync('/tmp/s'+String(f).padStart(2,'0')+'.pgm',Buffer.concat([Buffer.from('P5\n'+nx+' '+ny+'\n255\n'),img]))
    console.log(f,Object.values(sim.stats).map(v=>v.toFixed(2)).join(' '))
  }
  sim.frame()
}
