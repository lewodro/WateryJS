import {winterSkyline} from './treeline.js'
import {impactPlates} from './plates.js'
import {DataTexture,RGFormat,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from 'three'
import {createWaterGrain} from '../microstructure.js'
import {iceMargin,frostFlowers} from './margin.js'
import {iceSubstrate} from './substrate.js'
import {gasLayers,impactField,vesselGasExtent} from './freeze.js'
import {edgeResponse,ramp} from './fracture.js'

export async function createSeasonalIce({kind='lake',seed=6138,quality='high',brash=false,bed,cover}={}){
  const size={lake:2.4,vessel:.26,puddle:1.6,aerial:3000}[kind]
  if(!Number.isFinite(size)||!Number.isFinite(seed)||!['high','light'].includes(quality))throw RangeError('Invalid ice field')
  if(!!bed!==!!cover||bed&&!(bed.isTexture&&cover.isTexture))throw TypeError('Expected bed and cover textures together')
  const T=await import('three/webgpu')
  const {vec2,vec3,uniform,texture,positionWorld,positionLocal,cameraPosition,mix,uv:meshUV,positionWorldDirection}=await import('three/tsl')
  const material=new T.MeshBasicNodeMaterial(),grain=createWaterGrain(seed),owned=[grain]
  const light=quality==='light',count=light?3:5,n=light?1024:2048
  const lake=kind==='lake',vessel=kind==='vessel',puddle=kind==='puddle'
  const relief=!lake&&!vessel&&!bed
  if(!lake&&!bed){
    const generated=iceSubstrate(kind,brash,quality,seed)
    bed=generated.bed
    cover=generated.cover
    owned.push(bed,cover)
  }
  const margin=lake?frostFlowers(grain,size,seed,light):relief?iceMargin(cover,size,seed,light,puddle):null
  if(margin)owned.push(margin)
  const damage=uniform(0),elapsed=uniform(0),advance=uniform(0),hit=uniform(new T.Vector2())
  const plates=puddle&&relief?impactPlates(seed):null
  if(plates)owned.push(plates.geometry)
  let fracture
  if(puddle){
    fracture=new DataTexture(new Uint8Array(impactField(seed).buffer),512,512)
    fracture.generateMipmaps=true
    fracture.minFilter=LinearMipmapLinearFilter
    fracture.magFilter=LinearFilter
    fracture.needsUpdate=true
    owned.push(fracture)
  }
  const controls={thickness:uniform(lake?.18:vessel?.005:puddle?.014:.43),age:uniform(.65),
    bubbles:uniform(1),cracks:uniform(1),snow:uniform(.35)}
  const {thickness,age,bubbles,cracks,snow}=controls
  // Local XY plane rotated onto XZ by the host. Sample a fixed mip
  // level in the vertex stage to avoid screen-dependent terrain heights.
  if(relief){
    const uv=vec2(positionLocal.x,positionLocal.y.negate()).div(size).add(.5)
    const section=texture(cover,uv).level(0)
    // The alpha field spans hills and thin plates. Use metre-scale
    // freeboard on the water side, retaining the full terrain range.
    const vertical=puddle?.042:mix(.059,.003,section.b)
    const height=section.a.sub(64/255).mul(size).mul(vertical)
    const local=uv.sub(.5).mul(size).sub(hit).div(.72).add(.5)
    // Match the footprint of a displaced vertex to the fracture atlas.
    // Preserve the full resolution seam only in the fragment stage.
    const drop=puddle?texture(fracture,local).level(light?4:3).b.smoothstep(.014,.22).mul(damage).mul(.019)
      .mul(texture(cover,uv).level(0).r):0
    const anchor=meshUV().y.mul(meshUV().x.smoothstep(5.2,5.5).oneMinus())
    const ground=mix(height.sub(drop),anchor,meshUV().x.smoothstep(1.2,1.5))
    material.positionNode=vec3(positionLocal.xy,ground.add(positionLocal.z))
  }
  if(vessel){
    // A wetted meniscus and rolled vessel lip rise above the frozen film.
    const d=positionLocal.xy.length().div(size)
    const wetEdge=thickness.div(size).min(.026).mul(.43)
    const rise=d.smoothstep(.337,.354).pow(2).mul(wetEdge)
      .add(d.smoothstep(.356,.371).mul(wetEdge.negate().add(.053)))
    const roll=d.smoothstep(.371,.387).mul(.024)
    const drop=d.smoothstep(.387,.418)
    // Fold the outer rings down to form a tapered pan, then spread
    // the remaining rings onto the supporting plane.
    const radius=d.sub(drop.mul(.05)).add(d.sub(.422).max(0).mul(90))
    const xy=positionLocal.xy.mul(radius.div(d.max(.0001)))
    material.positionNode=vec3(xy,rise.sub(roll).sub(drop.mul(.18)).mul(size))
  }
  const p=positionWorld.xz.div(size).add(.5),v=cameraPosition.sub(positionWorld).normalize()
  const noise=q=>texture(grain,q).b.sub(.5)
  const micro=texture(grain,p.mul(7)),wind=noise(p.mul(vec2(.6,4)))
  let slope=micro.rg.sub(.5).mul(.061).add(wind.mul(.026))
  let solar
  if(relief){
    // Use the physical height scale of the vertex field. A wider footprint
    // than one texel avoids sharp specular flashes at shale-sized steps.
    const delta=light?1/192:1/448
    const height=(x,z)=>texture(cover,p.add(vec2(x*delta,z*delta))).a
    const gradient=vec2(height(-1,0).sub(height(1,0)),height(0,-1).sub(height(0,1)))
      .mul((puddle?.042:.059)/delta*.5)
    const facing=gradient.dot(vec2(-.25,-.956))
    solar=facing.mul(.42).clamp(-.44,.47).add(1)
    const wet=texture(cover,p).b
    slope=slope.add(gradient.clamp(-.38,.38).mul(puddle?.58:mix(.58,.038,wet)))
    if(!puddle){
      // Two crossing wind systems lose fetch in the lee of the pack.
      const lakeMask=texture(cover,p)
      const fetch=lakeMask.r.mul(age).smoothstep(.06,.68).oneMinus().mul(wet)
      const q=positionWorld.xz
      const gust=noise(q.mul(.0013))
      const bent=q.add(vec2(gust.mul(.64),gust.mul(.22)))
      const chop=texture(grain,bent.mul(vec2(.024,.135))).rg.sub(.5)
      const cross=vec2(q.dot(vec2(.046,.025)),q.dot(vec2(-.14,.26)))
      const capillary=texture(grain,cross).gr.sub(.5)
      slope=slope.add(chop.mul(.14).add(capillary.mul(.11))
        .mul(gust.add(.87)).mul(fetch))
    }
  }
  let abrasion
  if(lake){
    // Wind scours shallow grooves into the upper interface. Keep their
    // coordinates independent of the refracted volume below them.
    const along=p.x.add(p.y.mul(.67))
    const across=p.y.sub(p.x.mul(.67))
    const comb=noise(vec2(along.mul(.043),across.mul(5.2)))
    const worn=noise(p.mul(.31)).smoothstep(-.19,.25)
    const grooves=noise(vec2(along.mul(.12),across.mul(13).add(comb.mul(.047))))
    const shoulder=comb.abs().smoothstep(.09,.31)
    abrasion=grooves.abs().smoothstep(.125,.34).mul(worn).mul(shoulder)
    slope=slope.add(vec2(-.67,1).mul(comb).mul(worn).mul(.17))
  }
  if(vessel)slope=slope.mul(.13)
  const normal=vec3(slope.x,1,slope.y).normalize()
  const ray=v.negate().refract(normal,1/1.31)
  const path=thickness.div(ray.y.negate().max(.5)),shift=ray.xz.mul(path.div(size))
  const trans=vec3(.86,.29,.21).mul(path.negate()).exp()
  const frost=vec3(.79,.93,.97)
  const mask=cover?texture(cover,p):vec3(1,0,0)
  const ground=bed?texture(bed,p).rgb:vec3(.0003,.006,.005)
  let clearLeaf
  let base=bed?texture(bed,p.add(shift)).rgb:ground
  if(puddle&&relief){
    // Resolve a near-surface leaf above the bed mip chain. The blade
    // curls away from the midrib, increasing its refractive offset.
    const delta=p.add(shift.mul(.46)).sub(vec2(.493,.552))
    const u=delta.dot(vec2(.83,-.56)).div(.046)
    const across=delta.dot(vec2(.56,.83)).div(.046)
    const curve=u.mul(3.8).sin().mul(.058).add(u.mul(u).mul(.13))
    const t=across.add(curve).add(shift.y.mul(across.abs()).mul(5))
    const phase=u.mul(5).add(u.mul(u).mul(.91)).add(noise(p.mul(.44)).mul(.38)).sub(t.abs().mul(4)).add(t.mul(.41))
    const phaseSide=phase.add(t.smoothstep(-.05,.05).mul(.36)).add(t.mul(t).mul(1.7))
    const rib=phaseSide.fract().sub(.5).abs()
    const bite=noise(p.mul(1.09)).smoothstep(.07,.32).mul(.22)
    const lobe=phaseSide.mul(6.283).cos().mul(.043).add(.41)
      .add(noise(p.mul(4)).mul(.27)).sub(bite).add(t.mul(.16))
    const edge=t.abs().sub(u.mul(u).oneMinus().mul(lobe))
    const aa=edge.fwidth().clamp(.004,.08)
    const blade=edge.div(aa).smoothstep(-1,1).oneMinus()
    const vein=rib.smoothstep(.01,.065).oneMinus().mul(.24)
      .mul(t.abs().smoothstep(.14,.43).oneMinus())
    const stemWidth=u.smoothstep(-1.3,1).mul(-.016).add(.024)
    const stem=t.abs().div(stemWidth).smoothstep(.12,1.22).oneMinus()
      .mul(u.smoothstep(-1.38,-1.34)).mul(u.smoothstep(.84,1).oneMinus())
    // Decay progresses between veins first. Retain the rib network
    // through the translucent patches and punch holes in the weakest cells.
    const cells=noise(p.mul(3.2)).add(noise(p.mul(15)).mul(.46))
    const weak=cells.add(rib.mul(.19)).sub(vein).sub(stem)
    const holes=weak.smoothstep(.31,.42)
    const tarnish=weak.abs().smoothstep(.08,.38)
    const fibres=phaseSide.mul(4.5).add(t.mul(32)).fract().sub(.5).abs()
      .smoothstep(.02,.115).oneMinus().mul(rib.smoothstep(.08,.34).oneMinus()).mul(.12)
    const tissue=vec3(.27,.088,.027).mul(t.smoothstep(-.04,.04).mul(.58).add(.52))
      .mul(micro.b.add(.42)).mul(bite.mul(2.6).oneMinus()).mul(tarnish.mul(-.61).add(1))
      .add(vec3(.31,.19,.078).mul(vein.add(stem.mul(.69)).add(fibres)))
    // Gas rejected by the early freeze front gathers just beyond
    // the blade. Leave a transparent zone inside this beaded boundary.
    // Heat diffuses beyond the serrations and down the petiole.
    const tip=u.abs().sub(.96).max(0)
    const margin=u.mul(u).oneMinus().max(0).mul(.39)
      .add(phaseSide.mul(6.283).cos().mul(.007)).sub(bite.mul(.42))
      .add(t.mul(.11)).add(noise(p.mul(.32)).mul(.106))
    const outline=vec2(t.abs().sub(margin).max(0),tip).length()
    const petiole=vec2(u.add(1.14).abs().sub(.21).max(0),t).length().add(.044)
    const border=outline.min(petiole).add(noise(p.mul(.92)).mul(.061))
    const melt=border.add(cells.mul(.076)).add(t.mul(.046))
    clearLeaf=melt.smoothstep(.006,.206).oneMinus()
    const bead=melt.sub(.136).abs().smoothstep(.003,.031).oneMinus()
      .mul(micro.b.smoothstep(.38,.72))
    const amber=base.mul(vec3(.71,.67,.59)).add(vec3(.022,.016,.009))
    const wall=melt.sub(.094).abs().smoothstep(.002,.063).oneMinus()
    base=mix(base,amber,clearLeaf).mul(wall.mul(.095).oneMinus())
      .add(frost.mul(bead).mul(t.smoothstep(-.17,.23).mul(.075).add(.024)))
    base=mix(base,tissue,blade.mul(holes.oneMinus()).max(stem).mul(.88))
  }
  let col=base.mul(trans).add(vec3(.002,.038,.045).mul(trans.oneMinus())).toVar()
  const extinction=[]
  if(lake||vessel){
    const layers=gasLayers(seed,n,count,vessel)
    for(let i=count-1;i>=0;i--){
      const t=new DataTexture(new Uint8Array(layers[i].buffer),n,n,RGFormat)
      t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter
      t.wrapS=t.wrapT=RepeatWrapping;t.generateMipmaps=true;t.needsUpdate=true
      owned.push(t)
      const depth=lake?.025+.95*i/(count-1):(i+.5)/count,q=p.add(shift.mul(depth))
      const gasUV=vessel?q.sub(.5).div(vesselGasExtent).add(.5):q
      const gas=texture(t,gasUV).rg
      const lens=gas.mul(bubbles).mul(age.add(.42)).clamp()
      if(lake){
        // A common folded front persists through successive freeze
        // depths. Fine seams follow that front, deep gas diffuses out.
        const warp=texture(grain,q.mul(.41).add(depth*.039)).rg.sub(.5)
        // A corrugated inclusion front spans part of the gap between
        // gas planes. Offset its ray intersection independently of the discs.
        const relief=warp.y.mul(1.34).add(noise(q.mul(.123))).clamp(-1,1)
        const offset=relief.mul(Math.min(depth,1-depth,.48/(count-1)))
        const drift=q.add(shift.mul(offset)).add(warp.mul(.024))
          .add(vec2(.019,-.041).mul(depth))
        const sheet=noise(drift.mul(vec2(.115,.065)).add(vec2(.12,.22)))
        const w=vec2(drift.x.add(drift.y.mul(.54)),drift.y.sub(drift.x.mul(.28)))
          .add(vec2(i*.47,i*.137))
        const fold=noise(w.mul(vec2(.27-.13*depth,.068+.12*depth)))
        const silk=noise(w.mul(vec2(7.5-6*depth,1.31)))
        const pores=light?micro.b.sub(.5):noise(w.mul(21-13*depth))
        // Fold a layer back on itself along its own drift direction.
        // Narrow clear channels separate ridges of rejected air.
        const stratum=sheet.add(fold.mul(.32)).add(warp.x.mul(.23))
        const channel=stratum.sub(.12+.08*depth).add(silk.mul(.14)).add(pores.mul(.061)).abs()
          .smoothstep(.004,.064).oneMinus()
        const bank=stratum.sub(.21).abs().smoothstep(.015,.081).oneMinus()
        const concentration=fold.mul(.84).add(silk.mul(.27)).add(pores.mul(.26))
          .add(sheet.mul(.74)).add(bank.mul(.092)).sub(channel.mul(.164))
        const fringe=concentration.smoothstep(.018,.28).mul(pores.add(.46).max(0))
        const cloud=concentration.smoothstep(.19-.057*depth,.49+.085*depth)
          .add(fringe.mul(.16)).clamp()
        // Disc shadows fall across the next millimetres of porous ice.
        // Keep the shallower planes free to obscure a deeper column.
        const shadow=texture(t,gasUV.sub(vec2(.00068,.0026))).r
          .mul(bubbles).mul(age).mul(.74)
        // Sunlight travels down and across the folded front. Dense
        // upstream ice shades the next fold while thin edges stay bright.
        const upstream=noise(drift.sub(vec2(.25,.956).mul(thickness.div(size)).mul(.38))
          .mul(vec2(.115,.065)).add(vec2(.12,.22)))
        const shade=upstream.sub(sheet).smoothstep(-.09,.19)
        // A folded inclusion has two boundaries. The lower return
        // travels farther through ice and sits in the upper lip's shadow.
        const span=cloud.mul(.52/(count-1)).mul(1-depth)
        const lower=drift.add(shift.mul(span))
        const backing=noise(lower.mul(vec2(.115,.065)).add(vec2(.12,.22)))
        const fissure=noise(lower.mul(vec2(1.74,.61))).add(pores.mul(.43))
        const density=backing.add(fissure.mul(.39)).smoothstep(.043,.26)
        const voids=fissure.add(silk.mul(.38)).smoothstep(-.16,.024)
        const melt=noise(drift.mul(vec2(.43,.29))).add(fissure.mul(.41))
        const throat=melt.smoothstep(-.19,.06)
        const ceiling=cloud.mul(voids.mul(.79).add(.21)).mul(throat)
        const floor=cloud.mul(density).mul(ceiling.oneMinus()).mul(.43)
        const scatter=ceiling.add(floor).mul(age).mul((light?1.19:1)*(.87-.46*depth))
          .mul(shadow.oneMinus()).clamp()
        const selfShade=shade.mul(.44).add(floor.mul(1.38)).clamp()
        const tint=mix(frost,vec3(.18,.37,.43),selfShade)
        col=mix(col,tint.mul(trans.pow(depth*2.7)),scatter).toVar()
        extinction.push({depth,opacity:scatter.oneMinus().mul(lens.x.oneMinus()).oneMinus().toVar()})
      }
      if(vessel){
        // Reconstruct a transverse normal from the optical depth of
        // each inclusion. Deeper lenses have less room to bend the ray.
        const right=texture(t,gasUV.add(vec2(1/n,0))).r
        const down=texture(t,gasUV.add(vec2(0,1/n))).r
        const gradient=vec2(right,down).sub(gas.r)
        const offset=gradient.mul(thickness.div(size)).mul(1.7-depth)
        const transmitted=texture(bed,p.add(shift).add(offset)).rgb.mul(trans)
        col=mix(col,transmitted,lens.x.mul(.81)).toVar()
      }
      const core=vessel?lens.x.mul(.58):lens.x.mul(.84).add(lens.x.smoothstep(.22,.72).mul(.16))
      col=col.mul(core.oneMinus()).toVar()
      const energy=vessel?frost.mul(1.08):frost.mul(trans.pow(depth)).mul(.91-.34*depth)
      col=col.add(energy.mul(lens.y)).toVar()
    }
  }
  if(puddle){
    // Air trapped below a receding shelf reflects light back through the slab.
    const air=texture(cover,p.add(shift)).b.mul(relief?clearLeaf.oneMinus():1)
    if(relief){
      const ceiling=mask.b.mul(clearLeaf.oneMinus())
      const displaced=texture(cover,p.sub(vec2(.25,.956).mul(thickness.div(size)))).b
      const shade=displaced.sub(ceiling).max(0).mul(clearLeaf.oneMinus())
      const side=ceiling.sub(air).abs()
      col=col.mul(shade.mul(.52).oneMinus())
        .add(frost.mul(side).mul(micro.b.add(.2)).mul(.38).mul(age))
    }
    col=mix(col.mul(vec3(.39,.34,.28)),col,age.smoothstep(.02,.59))
    const bounce=ray.y.negate().oneMinus().pow(5).mul(.982).add(.018)
    col=mix(col,vec3(.85,.89,.92),air.mul(bounce.mul(3).add(micro.b.mul(.18))).mul(age))
  }
  const drift=noise(p.mul(vec2(.56,1.3))).add(wind.mul(.32)).add(micro.b.sub(.5).mul(.3))
  const hoar=micro.a.oneMinus().mul(micro.b).mul(.17)
  let white=drift.add(snow.mul(.81)).add(hoar).smoothstep(.54,.86).mul(age).mul(snow.mul(4).clamp())
  if(lake){
    // Snow carried off the windward patch settles in fine streamers.
    const streak=noise(p.mul(vec2(1.13,18))).add(micro.b.sub(.5))
    const offset=vec2(.018,wind.mul(.005).add(.003))
    const source=noise(p.sub(offset).mul(vec2(.56,1.3)))
      .add(snow.mul(.81)).smoothstep(.46,.79)
    const grains=streak.smoothstep(.03,.41).mul(source).mul(age).mul(snow)
    white=white.add(grains.mul(white.oneMinus()))
  }
  // Intersect the refracted segment with upright healed planes.
  if(lake){
    // A younger fracture terminates against an older stress relief plane.
    // Evaluate the kinks at both ends of the refracted segment.
    const warp=wind.mul(.003).add(noise(p.mul(.49)).mul(.009))
    const primary=q=>q.dot(vec2(.62,1)).sub(.77).add(warp)
    for(const [x,y,d] of [[.62,1,.77],[-.44,1,.39],[1,.12,.43]]){
      const axis=vec2(x,y)
      const plane=q=>{
        const offset=q.dot(axis).sub(d).add(warp)
        if(x<0)return offset.add(q.x.sub(.31).max(0).mul(.17))
        if(x===1)return offset.sub(q.y.sub(.54).max(0).mul(.23))
        return offset
      }
      const side=plane(p)
      const span=plane(p.add(shift)).sub(side)
      const z=side.negate().mul(span).div(span.mul(span).add(.0000001)).clamp()
      const distance=side.add(span.mul(z)).abs()
      const along=p.add(shift.mul(z)).dot(vec2(-y,x))
      const fibres=noise(vec2(along.mul(5),z.mul(.12)))
      const pockets=noise(vec2(along.mul(.49),z.mul(.75)))
      const clear=pockets.add(fibres.mul(.53)).smoothstep(-.21,.38)
      // Only inclusions between this intersection and the surface
      // attenuate its light. Reuse the gas samples from the colour pass.
      const point=p.add(shift.mul(z))
      let visible=cracks
      if(x<0)visible=visible.mul(primary(point).smoothstep(-.032,0).oneMinus())
      if(x===1)visible=visible.mul(primary(point).smoothstep(.0,.021))
      for(const {depth,opacity} of extinction){
        const ahead=z.smoothstep(depth-.015,depth+.015)
        visible=visible.mul(opacity.mul(ahead).oneMinus())
      }
      const depthLoss=trans.pow(z.mul(2))
      const edge=side.abs().smoothstep(.0001,.00085).oneMinus()
      // Resolve both edges of an upright fracture. Suspended frost
      // follows the intersection along the wall down to the lower lip.
      const seam=noise(vec2(along.mul(.24),x))
      const reach=seam.mul(.84).add(noise(vec2(along.mul(2),y)).mul(.27).add(.69)).clamp()
      const bottom=z.sub(reach).abs().smoothstep(.005,.047).oneMinus()
        .mul(distance.smoothstep(.00008,.00042).oneMinus())
      const column=noise(vec2(along.mul(12),z.mul(.033)))
      const wall=distance.smoothstep(.00012,.00078).oneMinus()
      const active=reach.sub(z).smoothstep(-.05,.14)
      // Tilted facets turn in and out of internal reflection as the
      // refracted sight line crosses the critical angle of a healed seam.
      const tilt=pockets.mul(.41).add(seam.mul(.28))
      const face=vec3(axis.x.add(column.mul(.21)),tilt,axis.y).normalize()
      const incidence=ray.dot(face).abs()
      const critical=incidence.smoothstep(.601,.682).oneMinus()
      const returnRay=ray.reflect(face)
      const glint=returnRay.xz.dot(vec2(-.25,-.956)).smoothstep(.21,.62)
      const flash=glint.mul(critical).mul(fibres.smoothstep(-.16,.19))
      const veil=wall.mul(clear.mul(.295).add(.044)).mul(column.add(.64)).mul(active)
        .mul(flash.mul(1.34).add(critical.mul(.38)).add(.61))
        .add(edge.mul(.18)).add(bottom.mul(clear).mul(.063))
      col=col.mul(wall.mul(active).mul(clear).mul(visible).mul(.37).oneMinus()).toVar()
      col=col.add(frost.mul(depthLoss).mul(veil).mul(visible)).toVar()
    }
    // Blade contact trails off at either end of a stroke. Resolve
    // both scored edges and the bright burr on the trailing side.
    for(const [x,y,r] of [[-.24,1.08,.975],[-.26,1.1,1.025],[1.84,2,2.01]]){
      const offset=p.sub(vec2(x,y))
      const signed=offset.length().sub(r)
      const width=signed.fwidth().max(.00026)
      const pressure=noise(offset.mul(.52)).add(.32).clamp()
      const spacing=pressure.mul(.0011).add(.00027)
      const blade=signed.abs().sub(spacing).abs()
      const line=blade.div(width).smoothstep(0,1).oneMinus().mul(.00025).div(width)
      const burr=signed.sub(spacing).abs().smoothstep(.0001,.004).oneMinus()
        .mul(micro.b.smoothstep(.64,.89)).mul(.17)
      col=col.add(line.add(burr).mul(pressure).mul(cracks)).toVar()
    }
  }
  // Use one environment on either side of the horizon. The reflected
  // solar disc and ridge are widened by the optical surface roughness.
  let forest
  if(lake||puddle){
    const {data,width,height}=winterSkyline(seed,light?2048:4096)
    forest=new DataTexture(data,width,height)
    forest.wrapS=RepeatWrapping
    forest.generateMipmaps=true
    forest.minFilter=LinearMipmapLinearFilter
    forest.magFilter=LinearFilter
    forest.needsUpdate=true
    owned.push(forest)
  }
  function radiance(dir,polished){
    if(vessel){
      // Broad diffused backlight and a darker return from the worktop.
      // Share the angular source between the film, metal and background.
      const blur=polished?.029:.125
      const depth=dir.z.negate().max(.08)
      const u=dir.x.div(depth).add(.31)
      const h=dir.y.div(depth).sub(1.43)
      const window=u.abs().smoothstep(.39-blur,.39+blur).oneMinus()
        .mul(h.abs().smoothstep(.64-blur,.64+blur).oneMinus())
        .mul(dir.z.negate().smoothstep(.12,.34))
      const frame=u.abs().smoothstep(.017,.017+blur)
        .mul(h.abs().smoothstep(.026,.026+blur))
      const room=mix(vec3(.092,.077,.07),vec3(.39,.38,.37),dir.y.smoothstep(-.16,.5))
      return room.add(vec3(3.9,4.23,4.47).mul(window).mul(frame.mul(.88).add(.12)))
    }
    const relief=k=>noise(dir.xz.mul(k))
    const ridge=relief(.16).mul(.074).add(relief(.92).mul(.024)).add(.021)
    const needles=light?relief(3).mul(.034):relief(4.7).mul(.042).add(relief(2.4).mul(.016))
    let air=mix(vec3(.52,.53,.49),vec3(.118,.218,.314),dir.y.mul(2.94).clamp())
    if(forest){
      // Project wind-sheared cloud layers at two apparent altitudes.
      const dome=dir.xz.div(dir.y.max(.01).add(.12))
      const cirrus=noise(dome.mul(vec2(.012,.077)))
      const deck=noise(dome.mul(.026)).add(cirrus.mul(.57))
      const veil=deck.smoothstep(-.06,.32).mul(dir.y.smoothstep(.04,.21))
      air=mix(air,vec3(.68,.65,.58),veil.mul(.66))
    }
    const back=dir.y.sub(ridge.mul(.73)).smoothstep(.007,.034)
    const haze=mix(vec3(.22,.269,.282),air,back)
    const line=dir.y.sub(ridge).sub(needles)
    const width=polished?.009:.0016
    let sky=mix(vec3(.047,.079,.089),haze,line.smoothstep(-width,width))
    if(forest){
      const theta=dir.x.atan(dir.z.negate()).mul(1/(2*Math.PI))
      // Intersect three concentric stands in world space. Reflections
      // start at the ice and sight lines at the camera.
      const origin=polished?positionWorld:cameraPosition
      const range=dir.xz.length().max(.001)
      const bearing=dir.xz.div(range)
      const projection=origin.xz.dot(bearing)
      const lateral=origin.xz.dot(vec2(bearing.y,bearing.x.negate()))
      function stand(radius){
        const distance=lateral.mul(lateral).negate().add(radius*radius)
          .max(.001).sqrt().sub(projection).max(.001)
        const point=origin.xz.add(bearing.mul(distance))
        const azimuth=point.x.atan(point.y.negate()).mul(1/(2*Math.PI))
        const elevation=dir.y.mul(distance).div(range).add(origin.y).mul(6.6/radius)
        return texture(forest,vec2(azimuth,elevation)).bias(polished?.8:0)
      }
      sky=mix(air,vec3(.29,.343,.37),stand(210).r)
      sky=mix(sky,vec3(.133,.193,.198),stand(84).g)
      const near=stand(32)
      sky=mix(sky,vec3(.032,.067,.067),near.b)
      const reeds=mix(vec3(.091,.069,.042),vec3(.38,.433,.47),near.a.smoothstep(.33,.86))
      sky=mix(sky,reeds,near.a.smoothstep(.02,.13).mul(polished?.58:.89))
      // A low layer of vapour sits between the first stand and the eye.
      // Evaluate at a common world distance for ice and sky rays.
      const mistPoint=origin.xz.add(bearing.mul(19))
      const lift=noise(mistPoint.mul(.003)).mul(.36).add(.39)
      const altitude=origin.y.add(dir.y.mul(19).div(range))
      const fog=altitude.sub(lift).abs().smoothstep(.03,.61).oneMinus()
        .mul(noise(mistPoint.mul(.012)).add(.55)).mul(.49)
      sky=mix(sky,vec3(.55,.54,.49),fog)
      if(puddle){
        const earth=vec3(.096,.058,.032).mul(relief(1.47).add(.77))
        const scrub=noise(vec2(theta.mul(26),dir.y.mul(2.4)))
        const bank=dir.y.add(scrub.mul(.035)).add(relief(.31).mul(.061))
        sky=mix(earth.mul(scrub.add(.81)),sky,bank.smoothstep(-.032,.026))
      }
    }
    const sun=dir.dot(vec3(-.25,.153,-.956).normalize()).clamp()
    return sky.add(vec3(1,.72,.41).mul(sun.pow(85).mul(.63).add(sun.pow(polished?1760:3200).mul(3.2))))
  }
  const backgroundNode=radiance(positionWorldDirection.normalize(),false)
  const reflected=v.negate().reflect(normal)
  let sky=radiance(reflected,true)
  if(relief&&!puddle){
    // Trace the reflected direction against the same bed that displaces
    // the bank. March from far to near so nearer slopes occlude far ones.
    const count=light?6:11
    let bank=sky
    for(let i=count;i>0;i--){
      const distance=.61*(i/count)**1.5
      const point=p.add(reflected.xz.mul(distance))
      const section=texture(cover,point).level(light?3:2)
      const hill=section.a.sub(64/255).mul(.059)
      const above=hill.sub(reflected.y.mul(distance)).sub(positionWorld.y.div(size))
      const hit=above.smoothstep(-.0008,.001).mul(section.b.oneMinus())
      const land=texture(bed,point).level(light?3:2).rgb.mul(.84)
      bank=mix(bank,land,hit).toVar()
    }
    sky=bank
  }
  const fresnel=normal.dot(v).clamp().oneMinus().pow(5).mul(.982).add(.018)
  if(lake){
    // Rougher polish scatters the distant reflection away from the eye.
    const polish=noise(p.mul(vec2(.19,.62))).smoothstep(-.19,.25)
    const grazing=v.y.smoothstep(.018,.19).oneMinus()
    sky=sky.mul(polish.mul(grazing).mul(.29).oneMinus())
    // Broken solar path from small wind facets. The half vector
    // selects the slope that redirects the disc towards the viewer.
    const half=v.add(vec3(-.25,.153,-.956)).normalize()
    const polishUV=p.mul(vec2(1.7,13))
    const grainSlope=texture(grain,polishUV).rg.sub(.5)
    const glint=half.xz.sub(slope).sub(grainSlope.mul(vec2(.12,.34)))
      .mul(vec2(1,.48)).length().smoothstep(.006,.048).oneMinus()
    const resolvedGlint=v.y.smoothstep(.053,.151)
      .mul(noise(p.mul(vec2(.52,3))).smoothstep(-.19,.14))
    sky=sky.add(vec3(3.1,2.38,1.42).mul(glint).mul(resolvedGlint))
    col=col.add(frost.mul(abrasion).mul(age).mul(.19))
  }
  col=mix(col,sky,fresnel).toVar()
  if(clearLeaf)white=white.mul(clearLeaf.oneMinus())
  if(cover)col=col.add(mask.g.mul(cracks).mul(.35).mul(clearLeaf?clearLeaf.oneMinus():1)).toVar()
  if(!vessel)col=mix(col,frost.mul(micro.b.mul(.32).add(.74)),lake?white.mul(.61):white).toVar()

  if(puddle){
    const delta=positionWorld.xz.sub(hit)
    const cell=texture(fracture,delta.div(.72).add(.5))
    const fall=cell.r.mul(damage)
    // Resolve the waterline in the fracture field. A wider footprint
    // displaces the mesh without exposing its triangle pattern at the seam.
    const border=texture(fracture,delta.div(.72).add(.5)).level(1).b
    const cut=cell.b.mul(.68).add(border.mul(.32))
    const opening=plates?cut.smoothstep(.013,.079).mul(damage.smoothstep(0,.27))
      :fall.smoothstep(.19,.235)
    const front=advance.mul(.42).sub(delta.length()).smoothstep(.005,.068)
    const seam=cell.g.mul(front).mul(micro.b.add(.25))
    const shard=texture(bed,p.add(shift).add(delta.mul(fall).mul(.73))).rgb
      .mul(cell.b.mul(.8).add(.43)).add(sky.mul(.29))
    // Pressure and rebound launch short wave packets across the gap.
    const radius=delta.length().max(.0001)
    const radial=delta.div(radius)
    const travel=radius.sub(elapsed.mul(.51))
    const rebound=radius.sub(elapsed.sub(.32).mul(.39))
    const pulse=x=>x.mul(209).sin().mul(x.mul(x).mul(-91).exp())
    const wave=pulse(travel).mul(.21).add(pulse(rebound).mul(.12))
    const ripple=radial.mul(wave).add(micro.rg.sub(.5).mul(.12))
    const wetNormal=vec3(ripple.x,1,ripple.y).normalize()
    const reflection=radiance(v.negate().reflect(wetNormal),true)
    const sheen=wetNormal.dot(v).clamp().oneMinus().pow(5).mul(.98).add(.02)
    const mud=texture(bed,p.add(ripple.mul(.034))).rgb
    const water=mix(vec3(.003,.012,.009).add(mud.mul(.055)),reflection,sheen)
    const edge=opening.mul(opening.oneMinus()).mul(.46)
    col=mix(col,shard,cell.a.oneMinus().mul(damage))
    col=mix(col.add(frost.mul(seam)),water,opening).add(frost.mul(edge))
  }
  let soil=ground
  if(puddle&&relief){
    // Millimetre grit shares sheet coordinates with the bank. Reduce
    // albedo and catch a narrow wet reflection just above the waterline.
    const sand=texture(grain,p.mul(38))
    const clods=noise(p.mul(16).add(sand.rg.mul(.015)))
    const pores=clods.mul(1.63).add(sand.b.sub(.5).mul(1.21)).add(1).max(.16)
    const wet=mask.a.smoothstep(.33,.56).oneMinus()
    const fleck=sand.a.oneMinus().mul(sand.b.smoothstep(.61,.86))
    const deposit=clods.add(sand.b.sub(.49)).add(noise(p.mul(1.43)))
      .smoothstep(.26,.65).mul(wet).mul(age)
    soil=ground.mul(pores).mul(wet.mul(.34).oneMinus())
      .add(sky.mul(fleck).mul(wet).mul(.42))
    soil=mix(soil,frost.mul(sand.b),deposit)
  }
  const result=mix(soil,col,mask.r)
  material.colorNode=result
  if(kind==='aerial'){
    const open=mask.r.oneMinus().mul(mask.b)
    const water=mix(ground,sky,fresnel.mul(open))
    const winter=mix(result,water,open)
    const melt=mix(vec3(.002,.021,.014),sky,fresnel)
    material.colorNode=mix(winter,melt,mask.b.mul(age.smoothstep(.03,.72).oneMinus()))
  }
  if(vessel){
    const radial=p.sub(.5)
    const d=radial.length()
    const wall=radial.div(d.max(.001))
    const facing=wall.dot(vec2(-.86,.51))
    const turn=d.smoothstep(.354,.392)
    const tangent=turn.mul(Math.PI)
    const axis=vec3(wall.x.mul(tangent.cos()).negate(),tangent.sin(),wall.y.mul(tangent.cos()).negate())
    const bounce=v.negate().reflect(axis)
    const band=bounce.y.smoothstep(-.28,.22)
    const highlight=radiance(bounce,true).mul(.39)
    const metal=mix(vec3(.061,.049,.043),vec3(.53,.51,.49),band)
      .mul(facing.mul(.42).add(.73)).add(highlight).add(micro.b.mul(.02))
    // Gas and rime collect where the contact line pins to the wall.
    // Follow the circumference without introducing an angular seam.
    const height=positionWorld.y.div(size)
    const beads=noise(wall.mul(1.63))
    const damp=noise(wall.mul(.095)).add(beads.mul(.58)).smoothstep(-.19,.24)
    const tide=d.add(beads.mul(.006)).add(damp.mul(.007)).sub(.003)
    const grainLine=noise(vec2(wall.x.add(wall.y).mul(1.7),d.mul(94)))
    const film=tide.smoothstep(.35,.361).mul(tide.smoothstep(.358,.371).oneMinus())
    const inner=height.smoothstep(-.003,.006).mul(d.smoothstep(.363,.372).oneMinus())
    const frostLine=film.mul(grainLine.add(.45)).mul(age).mul(damp).mul(inner)
    const stain=height.sub(damp.mul(.015)).smoothstep(.002,.021).oneMinus().mul(inner)
    const lip=metal.mul(grainLine.mul(.21).add(1))
    const side=height.smoothstep(-.151,.03)
    // Resolve the curved wall against the same window as the film.
    // Below the horizon the reflected ray meets the warm support plane.
    const wallNormal=vec3(wall.x,side.mul(.21).sub(.17),wall.y).normalize()
    const outward=v.negate().reflect(wallNormal)
    const room=radiance(outward,true)
    const footprint=p.add(outward.xz.mul(height.add(.151).div(outward.y.negate().max(.08))))
    const bounceGrain=noise(footprint.mul(vec2(.07,1.3)))
    const woodLight=vec3(.21,.158,.121).mul(bounceGrain.mul(.38).add(.78))
    const strip=outward.x.add(outward.z.mul(.37)).abs().smoothstep(.015,.33).oneMinus()
    const reflectedLight=strip.mul(outward.z.smoothstep(-.28,.22))
    const worktop=woodLight.mul(outward.y.add(1.31)).add(vec3(.29,.33,.36).mul(reflectedLight))
    const glazeLight=mix(worktop,room,outward.y.smoothstep(-.21,.06))
    const polish=noise(vec2(wall.x.add(wall.y).mul(.79),height.mul(63)))
    // Diffuse porcelain under a clear reflecting coat.
    const diffuse=vec3(.54,.51,.444).mul(side.mul(.51).add(.38))
      .mul(outward.x.mul(-.17).add(.84)).mul(polish.mul(.08).add(1))
    const coat=v.dot(wallNormal).abs().clamp().oneMinus().pow(4).mul(.64).add(.18)
    const porcelain=mix(diffuse,glazeLight,coat).add(strip.mul(.12))
    const rim=mix(porcelain,lip,height.smoothstep(.022,.035).max(inner.mul(.65)))
      .mul(stain.mul(.36).oneMinus()).add(frost.mul(frostLine))
    const grainUV=vec2(p.x.add(p.y.mul(.18)),p.y.sub(p.x.mul(.18)))
    const grainBend=noise(grainUV.mul(vec2(.069,.21)))
    const knot=grainUV.sub(vec2(1.13,.14)).mul(vec2(.49,1)).length()
    const rings=knot.add(grainBend.mul(.012)).mul(462).sin()
    const curl=knot.smoothstep(.017,.16).oneMinus()
    const woodUV=grainUV.add(vec2(0,grainBend.mul(.043).add(curl.mul(.053))))
    const wood=noise(woodUV.mul(vec2(.08,1.22)))
      .add(noise(woodUV.mul(vec2(.29,7.6))).mul(.48))
      .add(rings.mul(.17).sub(.21).mul(curl)).add(micro.b.sub(.5).mul(.42))
    const boards=grainUV.y.mul(2.4).add(micro.r.sub(.5).mul(.009))
    const seam=boards.fract().sub(.5).abs()
    // Filter the joint before wrapping to avoid unstable derivatives
    // where a pixel straddles the boundary between two boards.
    const footprintWidth=boards.fwidth().max(.009)
    const gap=seam.div(footprintWidth).smoothstep(0,1).oneMinus()
      .mul(.009).div(footprintWidth).oneMinus()
    const contact=d.smoothstep(.36,.49)
    const shadow=radial.sub(vec2(.065,.18)).length().smoothstep(.28,.51)
    const board=vec3(.24,.164,.112).mul(wood.add(.84)).mul(gap.mul(.8).add(.2))
      .mul(contact.mul(.82).add(.18)).mul(shadow.mul(.67).add(.33))
    const shade=d.smoothstep(.313,.357).mul(facing.mul(.27).add(.55))
    const wet=tide.sub(.349).abs().smoothstep(.0004,.004).oneMinus()
      .mul(damp.mul(.31).add(.028)).mul(radiance(bounce,true))
    // Trace the bottom of the film separately from its wet upper lip.
    const bottom=radial.add(shift).length()
    const collar=bottom.smoothstep(.341,.349).mul(d.smoothstep(.35,.356).oneMinus())
    const bend=d.smoothstep(.338,.355).pow(2).mul(1.43)
    const curved=vec3(wall.x.negate().mul(bend),1,wall.y.negate().mul(bend)).normalize()
    const arc=radiance(v.negate().reflect(curved),true)
    const seal=d.sub(.351).abs().smoothstep(.00035,.0016).oneMinus()
    const face=mix(col.mul(shade.oneMinus()),arc,bend.mul(.4).clamp())
      .mul(collar.mul(.39).oneMinus()).add(frost.mul(collar).mul(.072))
      .add(arc.mul(seal).mul(.57)).add(wet)
    const pan=mix(face,rim,d.smoothstep(.354,.357))
    material.colorNode=mix(board,pan,height.smoothstep(-.151,-.147))
  }
  if(relief)material.colorNode=material.colorNode.mul(solar)
  if(lake){
    const u=meshUV().x
    const growth=snow.sub(meshUV().y).smoothstep(0,.14).mul(age.smoothstep(.04,.44))
    const crystal=u.smoothstep(1.1,1.8)
    material.positionNode=vec3(positionLocal.xy,positionLocal.z.mul(growth)
      .sub(crystal.mul(growth.oneMinus()).mul(.0006)))
    const packed=u.smoothstep(3.35,3.98)
    const powder=noise(p.mul(42)).mul(.77).add(noise(p.mul(16)).mul(.58))
    // Diffuse sky fill reaches the lee face even in direct shadow.
    const reflectance=mix(u.sub(2).max(0),u.sub(4).mul(.64).add(.39),packed)
    const facet=frost.mul(reflectance).mul(micro.b.mul(.53).add(.69).add(packed.mul(powder)).max(.12))
    const shade=u.sub(1.2).max(0).mul(u.smoothstep(1.8,2).oneMinus())
    // When a single sample spans several blades, blend back to
    // the filtered surface deposit. Include the projected shadow.
    const footprint=positionWorld.dFdx().length().max(positionWorld.dFdy().length())
    const resolved=footprint.smoothstep(.0012,.007).oneMinus()
    // The thin skirt transmits the buried ice between grains. Wind
    // scours gaps right through it, leaving the raised crest opaque.
    const depth=positionWorld.y.mul(184).clamp()
    const scour=noise(p.mul(vec2(3.2,12))).add(powder.mul(.64))
    const retention=depth.add(scour).smoothstep(.063,.72)
    const coverage=growth.mul(resolved.max(packed.mul(.82)))
      .mul(u.fwidth().smoothstep(.42,1.8).oneMinus())
      .mul(mix(1,retention,packed))
    const shaded=material.colorNode.mul(shade.mul(coverage).oneMinus())
    material.colorNode=mix(shaded,facet,u.smoothstep(1.8,2).mul(coverage))
  }
  if(margin&&!lake){
    const u=meshUV().x
    const facet=(puddle?vec3(.62,.39,.19):frost).mul(u.sub(2).max(0)).mul(micro.b.mul(.24).add(.78))
    let lit=facet
    if(puddle){
      const needle=frost.mul(u.sub(1.48).mul(1.75)).mul(micro.b.add(.42))
      // Crumb apexes and grass tips catch rime above the wet soil.
      const crest=u.smoothstep(2.12,2.38)
      const rime=noise(p.mul(6)).add(micro.b).smoothstep(.36,.79)
        .mul(mask.a.smoothstep(.31,.63).oneMinus()).mul(age).mul(crest)
      const grit=mix(facet,frost.mul(micro.b.add(.18)),rime)
      lit=mix(mix(material.colorNode,needle,age.smoothstep(.1,.58)),grit,u.smoothstep(1.94,2))
    }
    if(!puddle){
      const face=positionWorld.dFdx().cross(positionWorld.dFdy()).normalize()
      const bevel=face.y.abs().smoothstep(.42,.88).oneMinus()
      const coarse=noise(positionWorld.xz.mul(.42).add(positionWorld.y))
      const inner=vec3(.21,.36,.39).mul(face.dot(vec3(-.25,.153,-.956)).mul(.38).add(.64))
      const dry=positionLocal.z.add(coarse.mul(.04)).smoothstep(.0,.085)
      const chipped=mix(facet,inner.add(coarse.mul(.16)).mul(dry.mul(.77).add(.23)),bevel)
      const glint=sky.r.smoothstep(.52,1.3).mul(micro.b).mul(.44)
      lit=mix(chipped,sky,fresnel.mul(.54).mul(bevel.oneMinus())).add(facet.mul(glint))
    }
    material.colorNode=mix(material.colorNode,lit,u.smoothstep(1.2,1.5).mul(puddle?1:age.smoothstep(.03,.42)))
  }
  if(plates){
    const u=meshUV().x
    // Geometric derivatives follow each rigid face through its turn.
    const facet=positionWorld.dFdx().cross(positionWorld.dFdy()).normalize()
    const specular=radiance(v.negate().reflect(facet),true)
    const grazing=facet.dot(v).abs().clamp().oneMinus().pow(5)
    const side=facet.y.abs().smoothstep(.42,.64).oneMinus()
    const waterDepth=positionWorld.y.negate().add(.002).max(0)
    const pass=waterDepth.mul(-67).exp()
    const rigid=u.smoothstep(5.2,5.5)
    const rest=meshUV().sub(vec2(6,0))
    const materialUV=mix(p,rest.add(hit).div(size).add(.5),rigid)
    const chips=noise(materialUV.mul(23))
    const cut=texture(fracture,rest.div(.72).add(.5)).g
    const broken=mix(u.add(chips.mul(.19)).smoothstep(4.78,4.99),cut,rigid)
    const rim=broken.mul(micro.b.mul(.47).add(.16)).mul(chips.mul(1.7).add(.71))
    // A rough dry cap grades into a clear, wet bevel. Resolve bands
    // along the exposed wall in metres rather than planar sheet UVs.
    const level=positionWorld.y.add(chips.mul(.0018))
    const dry=level.smoothstep(-.0015,.003)
    const meniscus=level.abs().smoothstep(.0001,.0011).oneMinus()
    const flutes=noise(materialUV.mul(14).add(level.mul(3)))
    const facing=facet.dot(vec3(-.25,.153,-.956)).mul(.38).add(.58)
    const internal=vec3(.23,.44,.49).mul(flutes.mul(.61).add(.61))
      .mul(facing).mul(dry.mul(.74).add(.26))
    const lip=frost.mul(meniscus.mul(.25).add(dry.mul(.084)))
    const cap=frost.mul(rim.add(.062)).mul(micro.b.add(.33))
    const fractured=mix(cap,internal.add(lip),side)
    const under=texture(bed,materialUV.add(shift).add(facet.xz.mul(thickness.div(size)))).rgb
    const submerged=vec3(.006,.021,.022).add(under.mul(.12)).add(internal.mul(.23))
    const face=mix(submerged,mix(under.mul(side.mul(-.48).add(.66)).add(fractured),
      specular,grazing.mul(.81).add(.12)),pass)
    material.colorNode=mix(material.colorNode,face,u.smoothstep(3,3.8))
  }
  let split=Infinity,release=Infinity
  function reset(){plates?.pose(0,0,0,0);damage.value=0;elapsed.value=0;advance.value=0;split=release=Infinity}
  function step(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))throw RangeError('Invalid load position')
    reset()
    if(plates){
      const {width,data}=cover.image
      const i=Math.floor((x/size+.5)*width),j=Math.floor((z/size+.5)*width)
      if(i<0||j<0||i>=width||j>=width||data[4*(j*width+i)]<128)return Infinity
    }
    hit.value.set(x,z)
    const response=edgeResponse(0,{thickness:thickness.value,heel:0,toe:.28,detach:Infinity})
    split=response.split
    release=response.release
    return release
  }
  function update(seconds){
    if(!Number.isFinite(seconds))throw new RangeError('Expected finite seconds')
    elapsed.value=Math.min(2,Math.max(0,seconds-release))
    advance.value=ramp(0,.19,seconds-split)
    damage.value=ramp(0,.29,seconds-release)
    plates?.pose(hit.value.x,hit.value.y,thickness.value,damage.value,seconds-release)
    return damage.value
  }
  return {material,margin,plates:plates?.geometry,backgroundNode,size,segments:vessel?(light?160:320):relief?(light?192:448):1,controls,step,update,reset,dispose(){material.dispose();for(const t of owned)t.dispose()}}
}
