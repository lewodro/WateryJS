import {randomStream,ramp} from '../../src/ice/fracture.js'
import {iceMarks,scoreIce} from '../../src/ice/marks.js'

export function timber(seed,bay=false){
  const r=randomStream(seed),wood=[],trees=[]
  function stem(x,y,z,X,Y,Z,radius,branches=14){
    wood.push([x,y,z,X,Y,Z,radius])
    for(let j=0;j<branches;j++){
      const root=j<Math.min(4,branches-1),t=root?0:r(),a=r()*6.28
      let u=x+t*(X-x),v=y+t*(Y-y),w=z+t*(Z-z)
      let width=Math.min(.025,radius*(root?.29:.13)*(1-t*.7))
      const length=(root?.35:r()**3+.035)*(.4+r())
      for(let k=0;k<4;k++){
        const b=a+k*.21,p=u+Math.cos(b)*length*.25,q=v+length*(k-1.6)*.08,s=w+Math.sin(b)*length*.25
        if(q>-.22)break
        wood.push([u,v,w,p,q,s,width])
        u=p;v=q;w=s;width*=.68
      }
    }
  }
  if(bay){
    stem(-3,-.84,.6,1,-1.28,2.8,.096)
    stem(-2.2,-1.37,-3.6,2.6,-.64,.35,.13)
  }else{
    stem(-2,-.92,-2,3,-.48,.5,.122)
    stem(1,-.72,-4,-1.7,-1.36,2,.079)
  }
  // Six strata. Each fan has a preferred transport direction, with
  // a few crosswise snags caught in it. Keep the top layer sparse.
  for(let layer=0;layer<6;layer++){
    const count=[5,8,9,11,12,15][layer]
    for(let heap=0;heap<count;heap++){
      const cx=r()*21-10.5,cz=r()*27-19,bearing=r()*Math.PI
      for(let j=0;j<(bay?14:20);j++){
        const a=bearing+(r()+r()-1)*.52+(j%7===0?1.27:0)
        const x=cx+(r()+r()-1)*5,z=cz+(r()+r()-1)*5
        const l=1.6+7.7*r()**1.5,y=-1.24-layer*1.35-r()*1.25
        const radius=.03+.115*r()**1.8
        if(j===0&&heap%2===0){
          stem(x,-10.7,z,x+r()-.5,heap%4===0?-.59:y,z+r()-.5,radius,3)
        }else{
          stem(x,y,z,x+l*Math.cos(a),y+.32-1.42*r(),z+l*Math.sin(a),radius,2)
        }
      }
    }
  }
  for(let i=0;i<820;i++){
    const x=r()*120-60,d=r()**1.5*25
    trees.push([x,d*.14,-32-d,3.5+r()*9.2])
  }
  const marks=iceMarks({seed})
  if(bay)marks.cuts=marks.cuts.slice(0,480)
  // Leave the near bole readable through the largest bubble lenses.
  for(const bubble of marks.air){
    if(bubble[3]>.04&&Math.abs(bubble[0])<.9&&Math.abs(bubble[2])<1.6)bubble[0]-=1.6
  }
  // Overlapping turns. Shavings collect on the loaded edge.
  for(const [cx,cz,radius] of bay?[[-3.1,-2.4,2.7]]:[[1.14,.36,1.42],[-.84,-1.23,1.62],[1.9,-4.75,2.38],[-1.78,-8.05,2.17]]){
    let x,z
    for(let i=0;i<=120;i++){
      const a=i*.021-1.22+(cx>0?Math.PI:0),c=Math.cos(a),s=Math.sin(a)
      const u=cx+c*radius,v=cz+s*radius
      if(i){
        const load=.48+.43*Math.sin(a*9)+.31*Math.cos(a*17)+.82*Math.exp(-((i-73)**2)/14)
        scoreIce(marks,r,x,z,u,v,i/120,load,cx<0,cx>0||cz< -5)
      }
      x=u;z=v
    }
  }
  const dust=randomStream(seed^427)
  for(let i=0;i<2300;i++){
    const x=(dust()+dust()-1)*2.1,z=dust()*2.5-1.3
    marks.chips.push([x,z,.00022+.0012*dust()**3,dust()*6.28])
  }
  for(const [x,z,radius] of [[.54,.21,.036],[1.4,-3.3,.038],[-1.3,-7,.082]]){
    for(let j=0;j<4;j++)marks.air.push([x+radius*.16*Math.sin(2*j),-.024-j*.023,z+radius*.12*j,radius*(1-.22*j),.003])
  }
  // Braking throws a short fan to the outside of each loaded edge.
  const spray=randomStream(seed^714)
  for(const [x,z,angle] of bay?[]:[[-.25,.23,-1.34],[.51,-.47,.84],[-.47,-4.68,-1.64],[-.31,-8.4,.91]]){
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let i=0;i<310;i++){
      const along=(spray()+spray()-1)*.142,side=spray()**2*.145
      const size=(.0006+.009*spray()**4)*Math.exp(-side*13-Math.abs(along)*9)
      marks.chips.push([x+c*along-s*side,z+s*along+c*side,size,angle+spray()*.85])
    }
  }
  for(let i=0;i<32;i++){
    const radius=.001+.011*r()**4
    marks.air.push([r()*3-1,-.012-r()*.12,r()*2-1,radius,radius*.42])
  }
  for(let j=0;j<5;j++)marks.air.push([.36+.002*j,-.025-.023*j,.19,.014-.001*j,.002])
  // Keep the large air lens off the glide corridor.
  for(const a of marks.air)if(a[3]>.095&&Math.abs(a[0])<2)a[0]+=4
  marks.air.push([5,-.076,-2,.15,.003])
  const crust=[[1.4,-3.3,.118],[-1.09,-4.08,.054],[.57,-7.3,.065]]
  return {wood,trees,marks,crust,fog:[.002,.132,.148],loss:[.84,.187,.134]}
}

export function shot(view,t){
  if(view==='trunks')return [0,.83,.14,.12,-.97]
  if(view==='shore')return [-1,.74,-7,.14,-.024]
  if(view==='far')return [0,6,9,0,-.32]
  if(view==='down')return [.5,1.7,.81,-.09,-1.32]
  if(view!=='glide')throw RangeError(view)
  return [.3*Math.sin(t),1.7,2-2*t,.08*Math.sin(t*.6),-1.34+1.26*ramp(.6,6,t)]
}
