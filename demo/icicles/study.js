import * as T from 'three'
import {createIcicles,iceCrust} from '../../src/ice/index.js'
import {eveningSun,horizon} from '../horizon.js'
import {noise,smooth} from '../seed.js'
import {grit,shelter} from './rock.js'

// eye, aim, field of view in the space of the shelter. `tip` follows from the ice
const shots={
  wall:[-1.25,1.12,2.55, .12,1.83,0, 40],
  behind:[1.3,1.3,-1.2, -.55,1.83,1.1, 50]
}
const length=26
// Opens frozen, melts, rests and freezes again.
export const season=t=>.84*(1-smooth(1.2,11,t))+smooth(12.2,24,t)

export async function build({r,scene,camera,params,seed,inputs}){
  const water={stats:{renderer:r.isWebGPURenderer?'webgpu':'webgl2'}}
  const {sky,map}=horizon(scene,'evening',1)
  const site=new T.Group()
  // The low sun rakes along the wall and shines into the shelter.
  const sun=new T.Vector3(...eveningSun).normalize()
  site.rotation.y=Math.atan2(sun.x,sun.z)+.98
  scene.add(site);site.updateMatrixWorld()
  const rock=shelter(),grain=grit(),stone=new T.MeshStandardMaterial({vertexColors:true,map:grain,bumpMap:grain,bumpScale:1.6,roughness:.86,side:T.DoubleSide})
  const snow=new T.MeshStandardMaterial({vertexColors:true,roughness:.95})
  const wall=new T.Mesh(rock.geometry,[stone,snow]);wall.castShadow=wall.receiveShadow=true;wall.name='Rock shelter'
  site.add(wall)
  // The snowfield runs out into the haze of the painted horizon.
  const plain=new T.Mesh(new T.CircleGeometry(120,64).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0xf2f5ff,roughness:.95}))
  plain.position.y=-.3;plain.receiveShadow=true;scene.add(plain)
  scene.fog=new T.Fog(0xd9aec8,9,95)
  const line=pts=>({line:pts.map(position=>({position,normal:[0,0,1]}))})
  const front=await createIcicles({renderer:r,seed,anchors:line(rock.lip),count:132,length:[.07,1.25],radius:[.005,.055],fall:1.6})
  const back=await createIcicles({renderer:r,seed:seed+7,anchors:line(rock.ceiling),count:60,length:[.05,.7],radius:[.004,.032],fall:1.8,rows:28})
  // A clear film where the lip stays wet, running down its face in tongues and
  // pooling round the roots. Behind the lip only a collar for each icicle.
  const roots=[front,back].flatMap(({plan,count})=>Array.from({length:count},(_,i)=>[...plan.root.subarray(4*i,4*i+3),plan.form[4*i]]))
  const film=await iceCrust({renderer:r,seed,geometry:rock.geometry,thickness:.024,rim:2,cover:(p,n)=>{
    if(p.y<1.3)return -1
    const [y,z]=rock.lipAt(p.x),tongue=noise(p.x*2.7+50,3)*.75+noise(p.x*8+9,7)*.25
    let c=1.25*tongue+.12-Math.abs(p.y-y-.06)*(2.6-1.7*tongue)-Math.max(0,n.y)*.5-4*Math.max(0,z-.04-p.z)
    for(const [a,b,e,l] of roots){
      const d=Math.hypot(p.x-a,(p.y-b)*.7,p.z-e)
      if(d<.3)c=Math.max(c,.75-d/(.035+.1*l))
    }
    return c
  }})
  const cap=await iceCrust({renderer:r,seed:seed+3,geometry:rock.mantle,thickness:.09,rim:2.4,snow:1,
    cover:(p,n)=>.62+2.2*(n.y-.72)+.3*(noise(p.x*1.6+7,p.z*1.6+30)-.5)})
  cap.set({freeze:1})
  site.add(front.object,back.object,film.object,cap.object)
  const key=new T.DirectionalLight(0xffc08a,4.8);key.position.copy(sun).multiplyScalar(12);key.position.y+=.6
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.012;key.shadow.bias=-.0002
  Object.assign(key.shadow.camera,{left:-5,right:5,top:4.5,bottom:-2,near:2,far:24})
  scene.add(key,new T.HemisphereLight(0x93a9ff,0xc9a9c9,1.7))
  // The longest one near the middle hangs in the close view.
  const {root,form}=front.plan
  let hero=0
  for(let i=0;i<front.count;i++)if(Math.abs(root[4*i])<1.1&&(form[4*i]>form[4*hero]||Math.abs(root[4*hero])>=1.1))hero=i
  const [hx,hy,hz]=root.subarray(4*hero),long=form[4*hero]
  // The camera rises with the melting tip, so the drop stays in the picture.
  const close=f=>{
    const g=T.MathUtils.clamp((f-form[4*hero+2])/(form[4*hero+3]-form[4*hero+2]),0,1),l=long*(1-(1-Math.min(1,g/.8))**1.7)
    const y=hy-long+.17+.82*(long-l)
    return [hx-.34,y-.07,hz+.9, hx+.05,y,hz, 36]
  }
  const aim=new T.Vector3(),arm=new T.Vector3(),sph=new T.Spherical()
  let view='wall',freeze=0
  function draw(t,dt,name){
    view=name
    const [x,y,z,ax,ay,az,fov]=shots[view]??close(season(t))
    site.localToWorld(aim.set(ax,ay,az));site.localToWorld(arm.set(x,y,z)).sub(aim)
    sph.setFromVector3(arm);sph.theta+=inputs.yaw;sph.phi=T.MathUtils.clamp(sph.phi-inputs.pitch,.6,2.1);sph.radius*=inputs.zoom*Math.max(1,1.3/camera.aspect)
    camera.position.copy(aim).add(arm.setFromSpherical(sph));camera.position.y=Math.max(.25,camera.position.y)
    camera.fov=fov;camera.near=.03;camera.updateProjectionMatrix();camera.lookAt(aim)
    freeze=season(t)
    for(const ice of [front,back])ice.set({freeze,seconds:t})
    film.set({freeze:.35*Math.min(1,4*freeze)+.65*freeze})
    r.render(scene,camera)
  }
  return {water,draw,hint:'Drag to orbit · Scroll to zoom · R to replay',
    timeline:{duration:()=>length},
    proof:()=>({study:'icicles',view,value:freeze*100,unit:'% frozen'}),
    dispose(){
      front.dispose();back.dispose();film.dispose();cap.dispose();rock.geometry.dispose();rock.mantle.dispose();grain.dispose();stone.dispose();snow.dispose();plain.geometry.dispose();plain.material.dispose();key.shadow.dispose()
      sky?.geometry.dispose();sky?.material.dispose();map?.dispose()
    }}
}
