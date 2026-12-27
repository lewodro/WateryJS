import {driftField} from './drift.js'
import * as T from 'three'
import {freezeNoise} from './freeze.js'
import {ramp,randomStream} from './fracture.js'

export function iceSubstrate(kind,green,quality,seed){
  if(kind==='lake')return {}
  // Separate basins have independent catchments and debris streams.
  const n=quality==='light'?768:1536,noise=freezeNoise(seed^(green?5501:5682)),rand=randomStream(seed^5911)
  const data=new Uint8ClampedArray(n*n*4),map=new Uint8ClampedArray(data.length)
  const puddle=kind==='puddle',vessel=kind==='vessel'
  const trains=green&&kind==='aerial'?driftField(n,seed):null
  const levels=[.416,.579,.647,.822]
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const x=i/n-.5,y=j/n-.5
    const a=noise(x*8,y*8),b=noise(x*37,y*37),c=noise(x*148,y*148),f=rand()-.5
    const grit=noise(x*850,y*850),grain=a*.43+b*.4+c*.46+f*.41+grit*.72
    let slope=1,relief=.25,r,g,h,ice=1,rim=0,water=0
    if(vessel){
      const d=Math.hypot(x,y)
      // Project the curved wall onto the floor along the incoming
      // window direction. The opposite arc gathers a narrow caustic.
      const facing=(y*.91-x*.41)/Math.max(d,.001)
      const focus=.333-.031*Math.max(0,facing)+.009*b
      const caustic=ramp(.027,.002,Math.abs(d-focus))*ramp(-.26,.85,facing)
      const shade=ramp(.236,.36,d)*ramp(.4,-.78,facing)
      const light=138-95*x+grain*23+41*caustic-76*shade+Math.sin(11*x+4*y)*19
      // Concentric turning marks and a diffuse reflection on the base
      // give the air lenses a substrate to displace.
      const brush=noise(d*1560,3*x)*14+noise(d*231,2*y)*12
      const pane=ramp(-.068,.064,x+.37*y+.115)*ramp(.18,.034,x+.37*y)
      const floor=light+brush-35*pane+11*b
      r=floor;g=floor-4;h=floor-6
    }else{
      const u=x+.16*a+.032*b,v=y+.094*b+.038*c+.046*Math.sin(12*x)
      const d=puddle?0:Math.hypot(u*2.94,v*5.78)+.51*a+.31*b+.18*c+.07*grit
      slope=ramp(.97,1.42,d)
      const soil=.88+grain*1.34
      r=93*soil;g=(puddle?72:85)*soil;h=(puddle?59:66)*soil
      if(!puddle){
        const moss=ramp(-.17,.23,a+b*.5+c*.14)
        const channel=ramp(.09,.008,Math.abs(b+.3*c+grit*.15))
        const scarp=ramp(.12,.006,Math.abs(d-1.08+.31*a))
        const light=34*(noise(x*148-.9,y*148-.3)-c)-29*scarp
        const runoff=ramp(.018,.004,Math.abs(a+.48*b+.09*c))
        r+=light-23*runoff;g+=light-16*runoff;h+=light-12*runoff
        g+=moss*13-channel*11;r-=moss*14+channel*13;h-=channel*9
      }
      if(puddle){
        // A shallow bay drains towards the right. Successive shorelines
        // retreat along the local grade, faster on the exposed mud flat.
        const along=x-.32+.042*Math.sin(19*y+1)
        const across=y+.024*Math.sin(6*x)+.017*a
        const m=Math.hypot(along*1.94,across*4.77)+.12*a+.013*b
        const fissure=noise(x*54+2*a,y*112)
        const rough=m+.29*b+.15*c+.086*grit+.08*fissure
        ice=ramp(1.026,.965,rough)
        // The high-water mark lies on the grade, not at a cliff.
        // Embed the outer lip in saturated silt and isolated mud hummocks.
        slope=ramp(.97,1.31,m+.16*b+.048*c)
        const damp=ramp(1.3,1.01,rough)
        const stain=.99-.39*damp+.14*grit
        r*=stain;g*=stain;h*=stain
        // Beyond the high-water mark only soil displacement is needed.
        if(rough<1.09){
          const basin=ramp(.427,.35,m+.12*b+.049*c+.033*fissure)
          const pocket=ramp(-.18,.19,b+c*.56+fissure*.63)
          // Silt touches the underside in islands. A draining tongue traps
          // small lenses between those contacts underneath a smooth skin.
          const seep=noise(x*32+y*15,y*93+3*b)
          const seal=ramp(-.042,.038,seep+.46*c+.22*fissure+.49*b-.036)
          const backing=ramp(.38,.57,m+.16*b+.072*c)
          water=backing*(.14+.36*pocket+.32*seal)
          let lip=0,shadow=0,cavity=0
          for(let k=0;k<4;k++){
            const level=levels[k]
            const contour=m-level+.009*fissure+.003*grit+.011*Math.sin(27*x+3*k)+.036*a*k+.013*b+.005*c+.032*Math.sin(13*y+k+4*x)
            const width=.0028+.0025*ramp(-.2,.3,b)
            const strength=ramp(-.14,.18,c*.38+a+.18*Math.sin(k+y*24)+.055)
            lip+=strength*ramp(width,0,Math.abs(contour))
            // A draining cavity extends inwards until a tongue of mud
            // reconnects the shelf to the bed. The next level seals it.
            const span=.016+.071*pocket+.023*b
            const sealed=ramp(.009,.007,span)*ramp(-.49,-.29,contour)
            const gap=Math.max(sealed,ramp(-Math.max(.012,span),-.008,contour))*ramp(.006,-.006,contour)
            const hollow=gap*ramp(-.23,.14,a+fissure+.36*c+.11)
            cavity=Math.max(cavity,hollow)
            shadow+=strength*ramp(.006,0,Math.abs(contour-.006))*(.33+.67*pocket)
            shadow+=.23*ramp(.005,0,Math.abs(contour+span))*(1-pocket)
            lip+=.18*ramp(.69,.98,hollow)*ramp(.002,0,Math.abs(contour+span*.85))
            lip+=.34*pocket*ramp(.003,0,Math.abs(contour+.019+.021*b))
            relief+=.009*ramp(-.002,.003,contour)
          }
          // Adjacent terraces can seal the same pocket. Its ceiling
          // displaces once, independent of how many contours overlap.
          water=Math.max(water,.88*cavity)
          relief+=.008*cavity*(.75+.41*c+.19*grit)
          const tongue=ramp(.38,-.16,b+.62*c+grit*.33)
          const chalk=ramp(.71,1.03,rough+.28*c+.21*b)*tongue
          const ingress=ramp(.73,1.1,rough-.32*b+.22*c+.17*grit)
          const l=93+grain*29+39*a+54*water-39*shadow+104*Math.min(1,lip)+21*chalk
          if(ice>.24){
            const mud=Math.min(1,basin*.75+ingress*.91+.15*(1-water)*(1-pocket)+.18*grit+.18*c)
            r=l*(1-mud)+r*mud;g=(l+9)*(1-mud)+g*mud;h=(l+17)*(1-mud)+h*mud
          }
          const angle=Math.atan2(across,along)
          const needles=noise(angle*147,3*m)+noise(329*angle,9*m)*.56
          const lace=ramp(.12,.32,needles)*ramp(.68,.95,rough)
          rim=chalk*(.13+.67*needles)+lip*.14+lace*(.51+.46*fissure)
        }
      }else if(d<1){
        water=1
        const edge=ramp(.81,1,d)
        let l
        if(!green){
          const flank=x-.036-y*.24-.003*b-.0014*c-.004*Math.max(0,9*y)
          const hinge=Math.max(0,.042-y)*.028-Math.max(0,.008-y)*.041
          const worn=noise(y*260,flank*57)
          const lead=Math.abs(flank+hinge)-.0047+y*.019+.0018*worn
            -.0025*ramp(.002,.021,-flank)*ramp(.3,.02,Math.abs(b))
          const fork=Math.abs(flank+.69*(y+.057)+.005*c)-.001+.029*Math.abs(y+.057)
          const distance=Math.min(lead,y<-.057?fork:1)
          // A refrozen ledge grows on the sheltered flank. Stress opens
          // small oblique joints back into the older sheet.
          const ledge=ramp(.003,-.002,distance)*ramp(-.004,0,distance+.002*b)
            *ramp(-.21,.19,b+.31*c+flank*19)
          const split=ramp(-.74/n,.74/n,distance)
          const joint=Math.abs(noise(y*74+flank*31,flank*4))
          const shelf=ramp(.93,.87,d+a*.46+.15*b+.08*c)
          ice=Math.max(split,.53*ledge)*shelf
          const track=lead-.003-.009*b-.005*c
          const ridge=ramp(.0037,0,Math.abs(track))
          const pressure=ramp(.024,0,Math.abs(distance))*(.28+c+.42*grit)+ridge*(.42+worn)
          const lee=ramp(.008,0,Math.abs(track-.006))*(.61+grit)
          const chips=ramp(.021,.002,distance)*ramp(.041,.002,joint)*split
          const glaze=ramp(.001,.006,distance+.012*c)*ramp(.017,.004,distance)
          const drift=y-.066+.23*x+.056*a+.011*c
          const seam=ramp(.012,0,Math.abs(drift))*(.64+b)
          const plume=y-.43*x+.03*a+.014*b
          const crust=noise(x*22,drift*138)+noise(14*x,plume*260)
          const wind=noise(7*x,plume*48)+.4*noise(17*x,plume*136)
          const scour=ramp(.19,.42,wind-.46*b)
          const old=ramp(.16,-.12,a-.4*b+.12*crust+.17)
          l=ice*(187+grain*43+58*a+27*b+seam*38+pressure*46+crust*33-old*59-scour*46-lee*23-41*chips-38*glaze)
          // Wind strips snow off the raised lip and deposits it in
          // scalloped lobes downwind of the lead.
          const down=flank+.006*c+.009*b
          const length=.041+.11*ramp(-.26,.27,noise(7*x,37*y))
          const band=noise(y*97-x*34+2*a,9*x)
          const bare=ramp(.048,.002,Math.abs(down))*ramp(-.29,.21,band+b)
          const tail=ramp(.003,.019,down)*ramp(length,.016,down)
            *ramp(-.25,.25,band+.6*crust+.4*grain)
          l+=ice*(tail*39-bare*63)
          relief+=ice*(.026*tail-.01*bare)
          relief+=ice*(seam*.018+pressure*.042)-.009*ledge-.005*chips
        }else{
          const fan=x-.24*y+.22*y*y+.024*b
          const drag=noise(102*fan,6*y)+.51*noise(261*fan,18*y)
          const packed=ramp(.43,.99,d+.33*a+.14*c+drag*.65)
          const streak=noise(x*144+y*24,7*y+3*a)
          const wake=1-Math.exp(-trains[k/4]*.31)
          const brash=wake+packed*(.68+.98*drag+streak+.32*grain)
          ice=Math.max(0,Math.min(1,brash*(.8+1.4*grit+.7*c)+.6*edge**9))
          l=ice*(157+grain*62)+Math.max(0,streak+drag*.5)*13
        }
        r=5+l;g=(green?43+18*a:11)+l;h=(green?27+19*a:10)+l
        rim=edge**6
        if(d>.73&&c+.6*grit>.19){
          const x0=x*132+b*.31,y0=y*132+c*.11
          let first=5,second=5,shade=0
          for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
            const ix=Math.floor(x0)+u,iy=Math.floor(y0)+v
            const hash=Math.imul(ix,374761393)+Math.imul(iy,668265263)
            const bits=Math.imul(hash^(hash>>>13),1274126177)
            const dd=(x0-ix-(bits&255)/256)**2+(y0-iy-((bits>>>8)&255)/256)**2
            if(dd<first){second=first;first=dd;shade=(bits>>>16)/65536}
            else if(dd<second)second=dd
          }
          if(second-first>.064&&shade>.25){
            r=g=h=54+grain*68+shade*102+51*ramp(.2,.064,second-first)
            ice=1
          }
        }
      }else ice=0
    }
    // Signed displacement stored separately from colour and optical coverage.
    if(!vessel){
      const land=puddle?(1-ice)*slope:slope*(1-water)
      // Runoff threads around compact clods. Lower the channel along
      // with its albedo and leave a band of drier clay at the shoulder.
      const drain=Math.abs(x+.31+.29*y+.087*a+.019*b+.011*c)
      const hollow=ramp(.049,.006,drain)*land
      const clay=ramp(.041,.003,Math.abs(drain-.062))*land
      const moss=ramp(.063,.31,a+b*.71+.31*grit)*land
      r+=17*clay-24*hollow-17*moss
      g+=5*clay-16*hollow+5*moss
      h-=10*hollow+8*moss
      const bank=.34+.29*a+.24*b+.22*c+.12*grit-.154*hollow+.064*clay
      relief+=land*Math.max(.015,bank)
      if(!puddle)relief+=ice*(.013+.018*rim)
    }
    data[k]=r;data[k+1]=g;data[k+2]=h;data[k+3]=255
    map[k]=255*ice;map[k+1]=255*rim;map[k+2]=255*water;map[k+3]=255*relief
  }
  if(puddle){
    // Bake the lit bevel and contact occlusion of the cavity perimeter
    // using the undisturbed air channel on both sides of the shelf.
    const reach=Math.max(1,Math.round(n*.0014))
    for(let y=reach;y<n-reach;y++)for(let x=reach;x<n-reach;x++){
      const k=(y*n+x)*4
      if(map[k]<125)continue
      const step=4*(reach*n+Math.round(.25*reach))
      const face=(map[k+2]-map[k+2-step])/255
      const side=Math.abs(map[k+2+4*reach]-map[k+2-4*reach])/255
      const light=face*29+side*9
      for(let j=0;j<3;j++)data[k+j]+=light
      map[k+3]+=Math.max(0,face)*2
    }
  }
  if(puddle&&typeof OffscreenCanvas!=='undefined')debris(n,data,map,rand)
  function tile(bytes,srgb){
    const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
    if(srgb)t.colorSpace=T.SRGBColorSpace
    t.needsUpdate=true
    return t
  }
  return {bed:tile(data,true),cover:tile(map,false)}
}

// Bury plant fragments in the same coordinates as the refracted bed.
function debris(n,data,map,r){
  const ctx=new OffscreenCanvas(n,n).getContext('2d',{willReadFrequently:true})
  ctx.putImageData(new ImageData(data,n,n),0,0)
  function line(x,y,u,v,col,w){
    ctx.strokeStyle=col;ctx.lineWidth=w
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  for(let i=0;i<31000;i++){
    const x=Math.floor(n*r()),y=Math.floor(n*r()),k=(x+y*n)*4
    if(map[k]>132&&r()>.00085)continue
    ctx.save();ctx.translate(x,y)
    ctx.rotate(6.28*r())
    const size=(n/1536)*(.45+4*r()**5)
    ctx.scale(size,size)
    if(i<114||map[k]>132){
      ctx.scale(1.4,1.4)
      ctx.fillStyle=r()<.45?'#674432cc':'#99663ed6'
      ctx.beginPath()
      for(let j=0;j<=28;j++){
        const a=j*Math.PI/14
        ctx.lineTo(7*Math.cos(a),Math.sin(a)*(2+r()))
      }
      ctx.fill()
      line(-10,0,6,0,'#deb67a99',.24)
      for(let j=-5;j<4;j+=1.3)for(const d of [-1,1])line(j,0,j+2,d*2,'#43211175',.2)
    }else{
      const length=r()<.055?8*r():1+r()
      line(-length,.42,length,.28,'#180f0bc9',1.2)
      line(-length,0,length,0,r()<.5?'#b59a7766':'#503a24af',.86)
      line(-length,-.44,.5,-.4,'#ecd4a65c',.19)
    }
    ctx.restore()
  }
  // Curled leaves resting on the bottom. Broken lobes shadow the mud,
  // while the central rib and veins catch the transmitted light.
  for(let i=0;i<13;i++){
    const x=i===0?.327:i===1?.71:r(),y=i===0?.61:i===1?.315:r()
    const size=n*(.009+.022*r())
    ctx.save()
    ctx.translate(x*n,y*n)
    ctx.rotate(6.28*r())
    ctx.scale(size,size)
    const col=ctx.createLinearGradient(0,-.55,0,.55)
    col.addColorStop(0,'#422a1cc9')
    col.addColorStop(.49,'#ae6836dc')
    col.addColorStop(.54,'#5d3523d9')
    col.addColorStop(1,'#92613ab0')
    ctx.beginPath()
    for(let k=0;k<=66;k++){
      const t=k*Math.PI/33
      const w=.33+.11*Math.cos((8+2*(i%4))*t)+r()*.24
      ctx.lineTo(Math.cos(t),Math.sin(t)*w+.12*Math.sin(2*t))
    }
    ctx.closePath()
    ctx.globalAlpha=.54+.35*r();ctx.fillStyle=col
    ctx.shadowColor='#210f08bb';ctx.shadowBlur=3;ctx.shadowOffsetY=2
    ctx.fill();ctx.shadowColor='transparent'
    line(-1.5,.04,.96,0,'#c7a670aa',.029)
    for(let j=0;j<6;j++)for(const side of [-1,1]){
      const u=j*.28-.81
      line(u,.012,u+.32,side*.4*(1-u*u),'#f5c48674',.012)
    }
    ctx.restore()
  }
  data.set(ctx.getImageData(0,0,n,n).data)
}
