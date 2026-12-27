import {randomStream} from './fracture.js'

// Cylindrical winter skyline. Store the opacity of each depth band
// independently so haze and the reflected footprint can vary by view.
export function winterSkyline(seed,width=4096){
  const height=width/32,data=new Uint8Array(width*height*4)
  const r=randomStream(seed+397)
  for(let layer=0;layer<3;layer++){
    const count=[2200,1240,670][layer]
    // Clusters follow the sheltered lee of a ridge. Vary their width
    // and leave stretches where only low undergrowth survives.
    const groves=Array.from({length:[122,75,35][layer]},()=>({
      centre:r(),width:.002+.017*r()**2,exposure:r()
    }))
    const ground=a=>.5+.24*Math.sin(a*7+layer)+.18*Math.cos(23*a+layer*7)
    // Uneven snow shelves at the front of the nearest grove also
    // support the roots. Keep a continuous base across the wrap seam.
    const elevation=a=>Math.floor(height*(layer===2
      ?.038+.069*ground(a)+.019*Math.sin(a*83)+.013*Math.sin(a*177)+.009*Math.cos(347*a)
      :(2-layer)*(.03+.14*ground(a))))
    for(let x=0;x<width;x++){
      const foot=elevation(x*2*Math.PI/width)
      for(let j=0;j<foot;j++)data[(j*width+x)*4+layer]=232
    }
    for(let i=0;i<count;i++){
      const grove=groves[Math.floor(r()*groves.length)]
      const scattered=r()<.17
      const x=width*(scattered?r():(1+grove.centre+(r()-r())*grove.width)%1)
      const a=x*2*Math.PI/width
      const ridge=ground(a)
      const foot=Math.max(0,elevation(Math.floor(x)*2*Math.PI/width)-1)
      // Exposed patches grow scrub, while the sheltered pockets retain
      // tall spires. Break up both canopy height and local density.
      const shelter=.5+.3*Math.cos(a*15+layer)+.2*Math.sin(a*41-layer)
      const scrub=r()>shelter*.67+.46*grove.exposure||scattered&&r()<.72
      const scale=scrub?.22+.39*r():.69+.38*shelter
      const crown=Math.min(height-foot-1,height*(.18+.32*r())*(.44+ridge)*scale)
      const lean=(r()-.5)*crown*.12
      const spread=scrub?.31+.36*r():.142+.203*r()**1.6
      const trunk=.035+.116*r()
      const shade=.61+.39*r()
      const tiers=5+9*r(),phase=r()*6.28,loss=r()**4*.62
      const bend=(r()-.5)*crown*.073
      for(let j=foot;j<foot+crown;j++){
        const t=Math.max(0,(j-foot)/crown)
        const shape=scrub?Math.sqrt(t*(1-t)):Math.pow(1-t,.73)
        const whorl=.76+.23*Math.sin(t*tiers*6.28+phase)
        const branch=shape*crown*spread*(.53+.67*r())*whorl
        const radius=t<trunk?.76:Math.max(.63*(1-t),branch)
        for(let dx=-Math.ceil(radius);dx<=Math.ceil(radius);dx++){
          const pixel=Math.floor(x+lean*t+bend*t*t+dx+width)%width
          const k=(j*width+pixel)*4+layer
          const broken=j>foot&&Math.abs(dx)>.55
          const extent=broken?radius*(dx<0?1-loss:1+.16*Math.cos(21*t+phase)):radius
          const cover=Math.min(1,Math.max(0,extent+.6-Math.abs(dx)))*(broken?.34+.66*r():1)
          data[k]=Math.max(data[k],cover*255*shade)
        }
      }
    }
  }
  // Store the bank in the fourth channel. Reeds occlude both its
  // snow cap and the trees behind it, including in the reflected ray.
  const grass=randomStream(seed+798)
  for(let x=0;x<width;x++){
    const a=2*Math.PI*x/width
    const drift=Math.max(.006,.026+.022*Math.sin(a*19)+.011*Math.cos(a*117)+.015*grass())
    const top=Math.floor(height*drift)
    for(let j=0;j<=top;j++){
      const k=(j*width+x)*4
      data[k+3]=j===0?78:Math.min(255,91+114*j/top+grass()*39)
      data[k+2]=239
    }
  }
  for(let i=0;i<94;i++){
    const x=grass()*width,reach=height*(.028+.119*grass()**2)
    for(let stem=0;stem<13;stem++){
      const root=x+height*.19*(grass()-.5),lean=grass()-.38
      const length=reach*(.32+.68*grass())
      for(let j=0;j<length;j++){
        const k=Math.floor(root+width+j*lean)%width
        const pixel=(j*width+k)*4
        data[pixel+2]=209
        data[pixel+3]=26+grass()*51
      }
    }
  }
  return {data,width,height}
}
