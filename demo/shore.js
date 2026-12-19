import { DirectionalLight, FogExp2, HemisphereLight, Mesh, MeshStandardMaterial, PlaneGeometry, Vector2 } from 'three'
import { createBreaker, currentMap, createCoastalForcing, createOceanSpectrum } from '../src/index.js'
import { mineral } from './mineral.js'
import { horizon } from './horizon.js'

// An intentionally bare test beach, with no imported scenery or surf VFX.
export function shore(scene,seed,neutral=false) {
  const {map}=horizon(scene,'open',.54)
  scene.fog=new FogExp2(0xb9d3dc,.024)
  const sun=[-.47,.53,-.7]
  const light=new DirectionalLight(0xfff3e7,2.1)
  light.position.fromArray(sun).multiplyScalar(15)
  scene.add(light,new HemisphereLight(0xb8deff,0xd7b497,1.05))
  const bed=(x,z)=>.16*z-.013+.022*Math.sin(x*1.83+z*.83)+.013*Math.sin(4.3*z-x)
  const ground=new PlaneGeometry(190,122,288,256).rotateX(-Math.PI/2)
  const {position,uv}=ground.attributes
  for(let i=0;i<position.count;i++){
    // Keep bed sampling finer than the hydrodynamic cells in the wet/dry
    // band. Larger triangles there would cut through the millimetre film.
    const u=position.getX(i)/95,v=position.getZ(i)/61
    const x=8.2*u+86.8*u**13,z=-1.38+5.9*v+(v<0?98:12)*v**15
    position.setXYZ(i,x,bed(x,z),z)
    uv.setXY(i,x*.5,z*.5)
  }
  ground.computeVertexNormals()
  const soil=new MeshStandardMaterial({...mineral(false),color:neutral ? 0xaaa9a4 : 0xbfb5a4,normalScale:new Vector2(.12,.12),roughness:.88})
  scene.add(new Mesh(ground,soil))
  const spectrum=createOceanSpectrum({seed,n:64,depth:4,lengths:[96,14,2.4],
    swell:{heading:[-.37,1],height:1.04,period:5.5,spread:18},
    wind:{heading:[.73,1],height:.52,period:3.74}})
  const forcing=createCoastalForcing({spectrum,boundaryZ:-24,period:4.8,referenceHeight:1.68})
  const backend=new URLSearchParams(location.search).get('solver')??'auto'
  const sheet=createBreaker({seed,bed,columns:210,rows:232,runout:{backend,rate:120},forcing,impactTime:3.33,cacheLaunch:true})
  const field=currentMap({minX:-9,maxX:9,minZ:-10,maxZ:2,width:192,height:128,
    sample(x,z,v){
      v.z=-.49*Math.exp(-.6*z*z)
      v.depth=-bed(x,z)
    }})
  const emitters=Array.from({length:104},(_,i)=>({x:-6.18+i*.122,z:0,vz:1.04,speed:2.41,radius:.085,size:.0032}))
  return {bed,seed,emitters,track:sheet.spray,settings:{
    bank:null,sheet,sheetOnly:true,field,environment:map,level:0,sun,horizon:[.42,.61,.77],sunlight:[1,.92,.79],
    tint:[.008,.109,.123],wind:.52,flow:1,density:.86,caustics:.46,haze:.009,rain:0,intensity:1.13,
    wetSand:true
  }}
}

export function surfStudy(scene,water,{site,spray}){
  const {sheet}=site.settings
  const params=new URLSearchParams(location.search)
  const study=params.get('study')
  if(params.get('foam')==='0')sheet.foam=0
  const views={
    front:[-.69,.85,.85,.19,.31,-3.19], tube:[-2.84,.39,-2.36,.62,.31,-2.74],
    curl:[-2.14,.42,-1.22,.21,.34,-2.92], low:[-.25,.25,-.28,.6,.22,-3.14],
    foam:[-1.11,1.08,1.98,.11,.075,-.13], aerial:[.13,3.54,.06,.02,.074,-1.28],
    crash:[-1.77,.63,-.44,.22,.21,-2.3], submerged:[.1,-.143,-2.1,.38,.27,-3.53]
  }
  // Follow the air pocket of the reference breaker. A planar mirror at
  // mean sea level sees dry ground through the curling face here.
  const clip=study==='barrel' && params.get('view')==='ride'
    ? {start:2.625,end:2.93675,speed:.16} : null
  if(clip)water.set({reflections:false})
  return {clip,shot:name=>views[name]??(study==='barrel'?views.curl:views.crash),
    pose(name,t,camera,target){
      if(!clip||name!=='ride')return false
      const f=Math.max(0,Math.min(clip.end-clip.start,t-clip.start))/.3625
      const e=f*f*(3-2*f)
      // The lip sinks into the trough as it lands. Duck back under the roof.
      const q=Math.max(0,Math.min(1,(f-.45)/.42)), duck=q*q*(3-2*q)
      const x=-1.24+1.35*f, y=.216+.03*e-.05*duck, z=-3.527+1.408*f+.358*f*f-.16*duck
      camera.position.set(x,y,z)
      camera.fov=camera.aspect<.86?84:66
      camera.updateProjectionMatrix()
      target.set(x+1,y+.099-.05*e,z+.497-.22*e)
      camera.lookAt(target)
      return true
    },
    async proof(){
      const {height,foam,turnback,hitEnergy}=sheet.stats
      const landward=await sheet.runout.measureReach()
      return {study,value:study==='barrel'?turnback:landward,unit:'m',height,foam,turnback,hitEnergy,landward,
        backend:sheet.runout.backend,particles:spray.object.count}
    },dispose(){}}
}
