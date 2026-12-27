import {piece} from '../land/piece.js'
import {randomStream} from '../../src/ice/fracture.js'
import {scoreIce} from '../../src/ice/marks.js'
import {timber} from './timber.js'

export function crane(t){
  const u=t*24/239,s=u*u*(3-2*u)
  // Match the mid-shot glide but bring all five velocities to zero at rest.
  const glide=u-u*(1-u)**6+(1-u)*u**6
  return [-1.6+2.35*s,.34+3.46*s,2.1-7.5*(glide*.54+s*.46),.16-.24*s,-.89+.89*s]
}

// A glacial trough between two rocky spurs. All distances in metres.
// The same rectangular grid drives the browser, Cycles and planting.
function terrain(seed){
  const r=randomStream(seed),xs=[],zs=[],cm=[]
  for(let i=-96;i<=96;i++)xs.push(i*.62+.00015*i**3)
  for(let j=0;j<=96;j++){
    const d=12+.44*j+.000193*j**3
    if(d>105&&d<197)zs.push((zs.at(-1)-d)*.5)
    zs.push(-d)
  }
  // One watershed with a broad western shoulder and a glacial notch.
  function ridge(x,y){
    const divide=162+7*Math.sin(.052*x)+4*Math.cos(.115*x)
    const v=y-divide,u=x+.28*v+2*Math.sin(.19*x+.12*v)
    const summit=32+34*Math.exp(-Math.abs(u-27)/24)
      +13*Math.exp(-((u+69)**2)/850)-10*Math.exp(-((u+23)**2)/310)
    const spurs=4.6*Math.sin(.155*u)+2.4*Math.cos(.38*u+.04*v)
    const gullies=Math.abs(Math.sin(.32*u+.9*Math.sin(.17*v+.23*u)))
    return summit+spurs+4*gullies-.82*Math.abs(v)+1.4*Math.cos(.81*u-.33*v)
  }
  for(const z of zs)for(const x of xs){
    const y=-z
    const edge=39-17*Math.exp(-((x+19)**2)/105)-11*Math.exp(-((x-26)**2)/143)+1.4*Math.sin(x*.48)
    const rise=y-edge
    const bank=rise*(.114+.052*Math.sin(x*.18))+.46*Math.sin(.51*x+.31*y)
      +.15*Math.sin(1.13*x-.78*y)+.06*Math.sin(2.4*x+.3*y)
    const h=Math.max(rise<0?bank+rise*.48:bank,ridge(x,y)+r()*.81)
    cm.push(Math.round(100*h))
  }
  const trees=[]
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
    const k=j*xs.length+i,y=cm[k]/100,x=xs[i],z=zs[j]
    if(y<.46||y>13||z< -89||Math.abs(x)>100||r()>.57+.23*Math.sin(.42*x+z*.17))continue
    // Low regeneration in the avalanche chute beneath the main spur.
    const chute=Math.exp(-(((x+.17*z)/6.7)**2))
    trees.push([x,y,z,1.35+r()**1.42*(8.4+3*Math.sin(x*.21))*(1-.83*chute)])
  }
  return {xs,zs,cm,trees}
}

export function bay(seed){
  const scene=timber(seed^3501,true),r=randomStream(seed^7141)
  const {trees,...land}=terrain(seed)
  scene.trees=trees
  const rocks=Array.from({length:5},(_,id)=>{
    const {positions,indices}=piece({id,seed,rock:'granite',segments:id===0?16:8,size:[1,1,1],weathering:.47})
    return {positions:Array.from(positions),indices:Array.from(indices)}
  })
  // Each talus column is rooted in the sediment. Its upper support stays
  // below the slab even when viewed nearly parallel to the ice.
  const blocks=[]
  for(const [x,z,top,w] of [[-2.55,1.44,-.72,1.38],[.88,-1.7,-1.14,1.7],[-2.8,-4.8,-1.25,2.8],[3.1,-7,-1.6,4.4]]){
    let cap=top
    for(let i=0;cap> -11.9;i++){
      const span=w*(1+i*.36),h=span*(.66+r()*.32)
      blocks.push([i%5,x,z,cap-h/2,span,h,span*.85,r()*6.28])
      cap-=h*.56
    }
  }
  for(let j=1;j<land.zs.length;j++)for(let i=0;i<land.xs.length;i++){
    const h=land.cm[j*land.xs.length+i]/100
    if(h<-.17||h>1.82||r()>.29)continue
    const w=.2+3.8*r()**4
    blocks.push([i%5,land.xs[i],land.zs[j],Math.max(.001,h-w*.16),w,w*(.48+.38*r()),w*(.57+.39*r()),r()*6.28])
  }
  const {air}=scene.marks
  for(const lens of air)lens[3]=Math.min(lens[3],.125)
  for(const [x,z,scale] of [[-1.76,1.82,.044],[-1.42,1.7,.033],[-1.51,1.38,.026],[-1.05,.41,.097],[-.64,-1.9,.072]]){
    const layers=2+Math.floor(r()*2)
    for(let i=0;i<layers;i++){
      const u=x+.003*i+.005*(r()-.5),v=z+.012*i+.005*(r()-.5)
      const y=-.015-i*.115/(layers-1)
      air.push([u,y,v,scale*(.65+.21*r())*(1-.19*i),.0025+.0017*r()])
      for(let j=0;j<7;j++){
        const a=r()*Math.PI*2,d=scale*(1.15+r())
        air.push([u+d*Math.cos(a),y-.006*r(),v+d*Math.sin(a),.001+.004*r()**3,.00051])
      }
    }
  }
  scene.crust=[[-1.86,1.59,.055],[-.7,-2.62,.105]]
  // Shallow turns and thermal seams beyond the original traffic corridor.
  const trail=randomStream(seed^8523)
  for(const [x,z,radius,phase] of [[-5,-10,5.6,-.64],[3,-17,7,2.4],[-5,-21,8.5,.4]]){
    let u=x+radius*Math.cos(phase),v=z+radius*Math.sin(phase)
    for(let i=1;i<=86;i++){
      const a=phase+i*.013
      const nextX=x+radius*Math.cos(a),nextZ=z+radius*Math.sin(a)
      scoreIce(scene.marks,trail,u,v,nextX,nextZ,i/86,.34+.14*Math.sin(i*.27))
      u=nextX;v=nextZ
    }
  }
  for(let i=0;i<6;i++){
    let x=trail()*16-8,z=-8-13*trail(),a=trail()*Math.PI
    for(let j=0;j<28;j++){
      a+=(trail()-.48)*.18
      const u=x+.19*Math.cos(a),v=z-.19*Math.sin(a)
      scene.marks.faults.push([x,z,u,v])
      x=u;z=v
    }
  }
  return {...scene,land,rocks,blocks}
}
