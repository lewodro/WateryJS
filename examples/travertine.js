import { BufferAttribute, CanvasTexture, MirroredRepeatWrapping } from 'three'
import { paint, pixels } from '../src/living/field.js'
import { surfaceLayer } from '../src/living/layers.js'

// Steps share world coordinates with the optical depth field. Vary their
// widths independently so shallow shelves can overtake an older rim.
export function travertine(noise, random, low){
  function rise(x){
    const t=Math.max(0,Math.min(1,x))
    return t*t*(3-2*t)
  }
  // Runoff fans separate deposits along each ledge. Winding cuts
  // direct fresh water across both the old lip and the outer bank.
  function channel(x,z){
    const u=x+.19*noise(4*x,3*z)+.08*z
    const v=z+.28*noise(3*x,4*z)
    const line=noise(3*u,2*v)+.14*noise(u*14,v*10)
    const radius=Math.hypot(.43*x,.56*(z-.22))
    const bend=.42*noise(x*3,z*3)+.15*noise(x*11,z*11)
    const stream=Math.sin(9*Math.atan2(z-.22,x)+1.4*radius+bend)
    const branch=rise(1-3.1*Math.abs(stream))*rise(3*(noise(.86*x,1.3*z)-.22))
    return Math.max(.69*rise(1-10*Math.abs(line-.57)),branch)
  }
  // Desiccation fractures stop at older joints. The texture and the
  // exposed surface sample the same creases at different resolutions.
  function crack(x,z){
    const u=2.74*x+1.9*z+.74*noise(4*x,3*z)+.115*noise(33*x,31*z)
    const v=3.63*z-1.6*x+.52*noise(5*x,7*z)+noise(Math.floor(u),66)
    const bridge=.16*rise(4*(noise(x*3,z*3)-.47))
    return Math.min(Math.abs(u-Math.round(u))+bridge,Math.abs(v-Math.round(v)))
  }
  function elevation(x,z){
    const fault=noise(1.7*x,1.9*z)-.5
    const cut=.22*fault+.077*(noise(6*x,6*z)-.5)
    const b=Math.hypot(.43*x,.56*(z-.22))+cut+.16*(noise(x,z)-.5)
    const bowl=.72*rise((b-.39+.17*fault)*5)
    const shelf=.36*rise((b-.66+.09*noise(x*3,z*3))*11)
    const lip=.21*rise((b-.86)*16)
    const spur=.11*noise(2*x,3*z)-.08*noise(5*x,4*z)
    const bank=.074*rise((b-1+spur)*19)+.106*rise((b-1.13-spur)*21)+.31*rise((b-1.18)*3)*noise(x,z)
    const rim=rise((b-.79)*6)
    const ledge=rise((b-1.11+.17*fault)*12)*.15*noise(x*2,z*3)
    const runoff=rim*channel(x,z)
    const ground=-1.259+bowl+shelf+lip+bank+ledge-.108*runoff
    const level=ground*16+.49*noise(3*x,4*z)
    const fraction=level-Math.floor(level)
    const step=(rise((fraction-.48)*6)-fraction)*(.019+.034*noise(4*x,4*z))*(1-.82*runoff)
    const joint=.029*rise(1-10*crack(x,z))
    return ground+rise((ground+.095)*8)*(step-joint)+.011*noise(15*x,13*z)
  }
  const strata=paint(low?768:1536)
  pixels(strata,(u,v,d,i)=>{
    const x=8*u-4,z=8*v-4,h=elevation(x,z)
    const grain=noise(x*32,z*32)+.64*noise(x*94,z*91)
    const seam=crack(x,z)
    const split=rise(1-28*seam)*rise(12*h)
    const chip=rise(1-29*Math.abs(seam-.05))*rise(9*h)
    const rim=Math.exp(-18*Math.abs(h-.04))
    const mineral=noise(3*x,4*z)+.23*grain
    const fan=channel(x,z)
    // Bands follow the margins of the cooling outflow. A hot yellow
    // core gives way to orange and then iron-brown at the drier edge.
    const path=h+.048-.112*fan+.026*(grain-.8)
    const colony=rise(6*(mineral+.53*fan-.58))*rise(24*(h+.094))
    const trail=rise((fan-.29)*2)*rise(8*h)*rise(6*(.45-h))
    const extent=colony*Math.max(.86*trail,rise(18*(.155-Math.abs(path-.043))))
    const amber=rise(14*(path+.019))
    const iron=rise(12*(path-.064-.081*trail))
    const l=141+57*grain-109*split+28*chip+46*rim+28*random()-24*fan
    const stain=.76+.24*grain-.27*split-.12*trail
    d[i]=(l+14)*(1-extent)+extent*stain*(252-29*amber-105*iron)
    d[i+1]=(l-7)*(1-extent)+extent*stain*(212-108*amber-54*iron)
    d[i+2]=(l-19)*(1-extent)+extent*stain*(69-39*amber-7*iron)
    d[i+3]=255
  })
  const layer=surfaceLayer(strata.canvas,8,low?192:448,false)
  const geo=layer.mesh.geometry, p=geo.attributes.position
  const color=new BufferAttribute(new Float32Array(p.count*3),3)
  function extend(x){
    return x+Math.sign(x)*Math.max(0,Math.abs(x)-3.4)**2*6
  }
  for(let i=0;i<p.count;i++){
    const x=extend(p.getX(i)),z=extend(p.getZ(i))
    p.setXYZ(i,x,elevation(x,z),z)
  }
  geo.computeVertexNormals()
  // Cross sections on steep walls use elevation as a texture axis.
  // The same bands trace finer contours across the shallow shelves.
  const bands=paint(512)
  pixels(bands,(u,v,d,i)=>{
    const y=21*v+1.23*noise(6*u,8*v)+.26*noise(37*u,42*v)
    const edge=y-Math.floor(y)
    const voids=noise(u*117,v*82)
    d[i]=255-(67*rise(1-edge*4)+31*voids)*rise(3*(noise(13*u,y*.7)-.14))
    d[i+3]=255
  })
  const cross=new CanvasTexture(bands.canvas)
  cross.channel=1
  cross.wrapS=cross.wrapT=MirroredRepeatWrapping
  layer.mesh.material.aoMap=cross
  const sections=new BufferAttribute(new Float32Array(p.count*2),2)
  geo.setAttribute('uv1',sections)
  const normal=geo.attributes.normal
  for(let i=0;i<p.count;i++){
    const h=p.getY(i), depth=Math.max(0,-h)
    const x=p.getX(i), z=p.getZ(i)
    sections.setXY(i,.48*x-.35*z,h+.041*noise(2*x,3*z))
    const sun=Math.max(0,.66*normal.getY(i)-.6*normal.getZ(i)-.45*normal.getX(i))
    const light=(.25+sun+.13*normal.getY(i))*(.83+.46*Math.exp(-10*Math.abs(h)))*Math.max(.4,1-.23*p.getZ(i))
    color.setXYZ(i,light*Math.exp(-6*depth),light*Math.exp(-2.2*depth),light*Math.exp(-.96*depth))
  }
  geo.setAttribute('color',color)
  layer.mesh.material.vertexColors=true
  return {mesh:layer.mesh,elevation,channel}
}
