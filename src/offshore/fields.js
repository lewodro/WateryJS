import {
  DataArrayTexture,DataUtils,HalfFloatType,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping
} from 'three'
import {createOceanReference} from './spectrum.js'

// Standalone and ship-relative seas share the exact same layer layout,
// Fourier phases, whitecap history, mip filter and fallback.
export async function createOceanFields(renderer,s,compute,signal){
  const n=s.n
  const tiles=compute?new (await import('three/webgpu')).StorageArrayTexture(n,n,9):
    new DataArrayTexture(new Uint16Array(n*n*36),n,n,9)
  tiles.name='WateryJS displacement, gradients, whitecaps and slope moments'
  tiles.wrapS=tiles.wrapT=RepeatWrapping
  tiles.type=HalfFloatType;tiles.flipY=false
  tiles.generateMipmaps=true;tiles.mipmapsAutoUpdate=false
  tiles.minFilter=LinearMipmapLinearFilter;tiles.magFilter=LinearFilter
  tiles.needsUpdate=true
  if(compute){
    try{
      const {createOceanTransform}=await import('./transform.js')
      renderer.initTexture(tiles)
      const gpu=renderer.backend
      const sim=await createOceanTransform(gpu.device,s,gpu.get(tiles).texture,{signal})
      return {tiles,sim}
    }catch(error){tiles.dispose();throw error}
  }
  const ref=createOceanReference(s),data=tiles.image.data
  let version=0
  return {tiles,sim:{update(seconds,wind,swell){
    const grid=ref.update(seconds,wind,swell)
    if(ref.version===version)return
    for(let i=0;i<grid.length;i++)data[i]=DataUtils.toHalfFloat(grid[i])
    tiles.needsUpdate=true;version=ref.version
  },get version(){return version},bytes:ref.grid.byteLength,dispose(){}}}
}
