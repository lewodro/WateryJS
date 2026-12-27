import {streamNoise} from './plunge.js'
import {BackSide,MeshBasicNodeMaterial,DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter,RedFormat} from 'three/webgpu'
import {Fn,If,Loop,Break,float,vec2,vec3,texture,texture3D,mix,cameraPosition,positionWorld,
  reflect,refract,mx_noise_float as noise} from 'three/tsl'

// World axes are propagation, elevation above the cache floor, and crest.
export function waterMaterial(map,film,r,clock,lateral){
  const mat=new MeshBasicNodeMaterial({side:BackSide})
  const map2D=new DataTexture(Uint8Array.from(streamNoise(1763).lattice,x=>127.5+127*x),256,256,RedFormat)
  map2D.wrapS=map2D.wrapT=RepeatWrapping
  map2D.magFilter=LinearFilter
  map2D.minFilter=LinearMipmapLinearFilter
  map2D.generateMipmaps=true
  map2D.needsUpdate=true
  mat.addEventListener('dispose',()=>map2D.dispose())
  const band=(uv,x,y)=>texture(map2D,uv.mul(vec2(x,y)).div(256)).r
  const step=(film?.24:.42)/r
  const size=vec3(20,8,12)
  const sample=Fn(([point])=>{
    const coord=point.add(vec3(10,0,0)).div(size).toVar()
    const shoulder=point.z.sub(6).abs().sub(5).max(0)
    coord.x.addAssign(shoulder.mul(.013))
    const guard=vec3(1.7/r).div(size)
    const s=texture3D(map,coord.clamp(guard,guard.oneMinus())).level(0).toVar()
    const taper=coord.x.mul(coord.x.oneMinus()).smoothstep(0,.102)
      .mul(shoulder.smoothstep(0,6.6).oneMinus())
    const sea=point.y.smoothstep(1.74,2.14).oneMinus().mul(.79)
    s.r.assign(mix(sea,s.r,taper))
    s.b.mulAssign(taper.mul(shoulder.smoothstep(0,2).oneMinus()))
    return s
  })
  const sky=Fn(([dir])=>{
    const tint=mix(vec3(.71,.86,.98),vec3(.07,.31,.64),dir.y.smoothstep(0,.48))
    const uv=dir.mul(vec3(2.6,22,4.4)).toVar()
    const curl=noise(uv.mul(.33)).toVar()
    const cirrus=noise(uv.add(curl.mul(.8))).mul(.63).add(noise(uv.mul(2.4)).mul(.25))
      .add(noise(uv.mul(6.7)).mul(.095)).smoothstep(.035,.46)
    return mix(tint,vec3(.93,.98,1),cirrus.mul(.33).mul(dir.y.smoothstep(.03,.24)))
  })
  mat.colorNode=Fn(()=>{
    const ray=positionWorld.sub(cameraPosition).normalize().toVar()
    const p=cameraPosition.toVar()
    const alpha=float(0).toVar(),scatter=vec3(0).toVar()
    const found=float(0).toVar(),prev=float(0).toVar()
    const distance=positionWorld.sub(cameraPosition).length().toVar()
    Loop(Math.ceil(34/step),({i})=>{
      If(float(i).mul(step).greaterThan(distance),()=>{Break()})
      const s=sample(p).toVar()
      const a=s.b.mul(float(i).mul(step).smoothstep(.15,.83)).mul(step*2.55).min(.95).mul(alpha.oneMinus()).toVar()
      const shadow=s.a.toVar()
      If(s.b.greaterThan(.025),()=>{
        const curl=p.xy.add(p.zx.mul(vec2(.74,-.39))).add(s.g.mul(1.7))
        const billow=texture(map2D,curl.mul(.015)).level(0).r.sub(.5)
        const fine=texture(map2D,curl.mul(.081)).level(0).r.sub(.5)
        const detail=billow.mul(1.58).add(fine.mul(.76))
        a.mulAssign(detail.add(.74).clamp(.05,1.52))
        shadow.mulAssign(detail.mul(.49).add(.77).clamp(.14,1.12))
      })
      const sun=ray.dot(vec3(-.6,.65,.46)).max(0).pow(6)
      // Single forward lobe plus a broad second scattering term
      // from the optical depth of the enclosing column.
      const diffuse=shadow.sqrt().mul(.73).add(.095)
      const lit=mix(vec3(.31,.52,.76),vec3(1,.995,.98),diffuse)
        .add(sun.mul(s.a).mul(.23)).add(s.b.mul(.02))
      scatter.addAssign(lit.mul(a))
      alpha.addAssign(a)
      If(s.r.greaterThan(.193),()=>{
        p.subAssign(ray.mul(s.r.sub(.193).div(s.r.sub(prev).max(.001)).clamp().mul(step)))
        found.assign(1)
        Break()
      })
      prev.assign(s.r)
      p.addAssign(ray.mul(step))
    })
    const color=mix(vec3(.018,.19,.27),sky(ray),ray.y.smoothstep(-.045,.005)).toVar()
    // Continue the same surface shading past the last voxel.
    If(found.lessThan(.5).and(ray.y.lessThan(-.001)),()=>{
      p.assign(cameraPosition.add(ray.mul(cameraPosition.y.sub(2.01).div(ray.y.negate()))))
      found.assign(1)
    })
    If(found.greaterThan(0),()=>{
      const h=1.18/r
      const diff=d=>sample(p.sub(d)).r.sub(sample(p.add(d)).r)
      const normal=vec3(diff(vec3(h,0,0)),diff(vec3(0,h,0)),diff(vec3(0,0,h))).normalize().toVar()
      const field=sample(p).toVar()
      const drift=field.g.mul(25.5).sub(2.4)
      const q=p.add(vec3(clock.sub(drift),0,lateral)).toVar()
      const sea=normal.y.smoothstep(.35,.91).mul(p.y.smoothstep(2.15,3.35).oneMinus())
      const uv=q.xz.add(vec2(q.z.mul(.22),q.x.mul(-.17)))
      const gust=band(uv,2,1.3).sub(.5)
      const wind=band(uv,12,4.3).sub(.5)
      const fine=band(uv,29,9).sub(.5)
      const capillary=band(uv,68,31).sub(.5)
      const ripple=gust.mul(.09).add(wind.mul(.18)).add(fine.mul(.086)).add(capillary.mul(.047))
      const wall=vec2(q.z.add(q.x.mul(.095)),q.y.sub(q.x.mul(.64)))
      const lines=band(wall,39,2.1).sub(.5).add(band(wall,82,5.6).sub(.5).mul(.52))
      const slope=mix(lines.mul(.053),ripple,sea)
      normal.assign(normal.add(vec3(slope,0,wind.mul(.08).sub(slope.mul(.28)))).normalize())
      const path=refract(ray,normal,1/1.333).toVar()
      // Integrate partial cells and attenuate across a gap continuously.
      // This avoids a binary switch to a distant wall when the lip thins.
      const thickness=float(0).toVar(),sunDepth=float(0).toVar()
      const probe=p.toVar(),lightProbe=p.sub(normal.mul(.045)).toVar()
      const connected=float(1).toVar(),litPath=float(1).toVar()
      const ds=film?.068:.136
      Loop(film?62:31,()=>{
        probe.addAssign(path.mul(ds))
        lightProbe.addAssign(vec3(-.72,.64,.27).mul(ds))
        const liquid=sample(probe).r.smoothstep(.095,.32).toVar()
        const cover=sample(lightProbe).r.smoothstep(.095,.32).toVar()
        thickness.addAssign(liquid.mul(connected).mul(ds))
        sunDepth.addAssign(cover.mul(litPath).mul(ds))
        connected.mulAssign(liquid.oneMinus().mul(-8*ds).exp())
        litPath.mulAssign(cover.oneMinus().mul(-8*ds).exp())
      })
      const trans=vec3(-2.15,-.74,-.87).mul(thickness).exp()
      const exit=sky(path).mul(vec3(.055,.64,.59))
      const glow=sunDepth.mul(-3.1).exp().mul(thickness.mul(-.91).exp())
        .mul(normal.y.oneMinus().clamp().mul(field.b.mul(.8).oneMinus())).mul(p.y.smoothstep(2.4,3.8))
      const face=mix(vec3(.001,.085,.097),exit,trans).add(vec3(.05,.42,.18).mul(glow))
      const fresnel=normal.dot(ray.negate()).clamp().oneMinus().pow(5).mul(.98).add(.02)
      const reflected=reflect(ray,normal)
      const reflectedLight=sky(reflected).toVar()
      If(normal.y.greaterThan(.55),()=>{
        const trace=p.toVar()
        Loop(12,()=>{
          trace.addAssign(reflected.mul(.45))
          const mist=sample(trace).b
          reflectedLight.assign(mix(reflectedLight,vec3(.82,.93,1),mist.mul(.48)))
        })
      })
      const body=mix(face,vec3(.004,.139,.184),sea.mul(.8))
      const water=mix(body,reflectedLight,fresnel.mul(.64))
      const lace=band(uv,2.7,.58).add(wind.mul(.29)).add(fine.mul(.16)).sub(.54).abs()
      const old=lace.smoothstep(.016,.054).oneMinus().mul(gust.add(capillary.mul(.52)).smoothstep(.15,.43)).mul(sea)
      const streak=lines.smoothstep(.34,.66).mul(field.b.smoothstep(.02,.26))
      const cells=noise(q.mul(vec3(6,10,7))).add(noise(q.mul(24)).mul(.39))
      const foam=field.b.mul(1.6).add(cells.mul(.18).mul(field.b.smoothstep(.01,.25))).smoothstep(.19,.89).max(old.mul(.51)).max(streak.mul(.52))
      color.assign(mix(water,vec3(.88,.97,1).mul(field.a.mul(.42).add(.58)),foam))
    })
    return color.mul(alpha.oneMinus()).add(scatter)
  })()
  return mat
}
