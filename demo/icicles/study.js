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
// Freezes, holds and melts once.
export const season=t=>smooth(.4,12,t)*(1-smooth(15,25,t))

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
  // Water creeps along the stone to every root. The same film ices the lip.
  const roots=[front,back].flatMap(({plan,count})=>Array.from({length:count},(_,i)=>[...plan.root.subarray(4*i,4*i+3),.05+.22*plan.form[4*i]]))
  const glaze=await iceCrust({renderer:r,seed,geometry:rock.geometry,thickness:.02,rim:4,cover:p=>{
    if(p.y<1.3)return 0
    const [y,z]=rock.lipAt(p.x),d=Math.hypot(p.y-y,(p.z-z)*.75),n=noise(p.x*2.3+50,p.z*2.3+9)-.5+.5*(noise(p.x*6+9,p.y*5+p.z*5)-.5)
    let c=1-3.6*d
    for(const [a,b,e,w] of roots)c=Math.max(c,1.1-Math.hypot(p.x-a,(p.y-b)*.8,p.z-e)/w)
    return c+.9*n
  }})
  site.add(front.object,back.object,glaze.object)
  const key=new T.DirectionalLight(0xffc08a,4.8);key.position.copy(sun).multiplyScalar(12);key.position.y+=.6
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.012;key.shadow.bias=-.0002
  Object.assign(key.shadow.camera,{left:-5,right:5,top:4.5,bottom:-2,near:2,far:24})
  scene.add(key,new T.HemisphereLight(0x93a9ff,0xc9a9c9,1.9))
  // The longest one near the middle hangs in the close view.
  const {root,form}=front.plan
  let hero=0
  for(let i=0;i<front.count;i++)if(Math.abs(root[4*i])<1.1&&(form[4*i]>form[4*hero]||Math.abs(root[4*hero])>=1.1))hero=i
  const [hx,hy,hz]=root.subarray(4*hero),end=hy-.8*form[4*hero]
  const tip=[hx-.3,end-.07,hz+.82, hx+.07,end+.04,hz, 34]
  const aim=new T.Vector3(),arm=new T.Vector3(),sph=new T.Spherical()
  let view='wall',freeze=0
  function draw(t,dt,name){
    view=name
    const [x,y,z,ax,ay,az,fov]=shots[view]??tip
    site.localToWorld(aim.set(ax,ay,az));site.localToWorld(arm.set(x,y,z)).sub(aim)
    sph.setFromVector3(arm);sph.theta+=inputs.yaw;sph.phi=T.MathUtils.clamp(sph.phi-inputs.pitch,.6,2.1);sph.radius*=inputs.zoom*Math.max(1,1.3/camera.aspect)
    camera.position.copy(aim).add(arm.setFromSpherical(sph));camera.position.y=Math.max(.25,camera.position.y)
    camera.fov=fov;camera.near=.03;camera.updateProjectionMatrix();camera.lookAt(aim)
    freeze=season(t)
    for(const ice of [front,back])ice.set({freeze,seconds:t})
    glaze.set({freeze})
    r.render(scene,camera)
  }
  return {water,draw,hint:'Drag to orbit · Scroll to zoom · R to replay',
    timeline:{duration:()=>length},
    proof:()=>({study:'icicles',view,value:freeze*100,unit:'% frozen'}),
    dispose(){
      front.dispose();back.dispose();glaze.dispose();rock.geometry.dispose();grain.dispose();stone.dispose();snow.dispose();plain.geometry.dispose();plain.material.dispose();key.shadow.dispose()
      sky?.geometry.dispose();sky?.material.dispose();map?.dispose()
    }}
}
