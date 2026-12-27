import {openSync,closeSync,readSync,fstatSync} from 'node:fs'

// Reusable 4.5 MiB block. The fine reconstruction makes a second pass
// after the pilot density is available. Neither pass retains the block.
export function rawFrame(path){
  const block=new Float32Array(196608*6)
  return visit=>{
    const fd=openSync(path,'r')
    try{
      const size=fstatSync(fd).size
      if(!size||size%24)throw Error('Incomplete XYZ/velocity records in '+path)
      for(let offset=0;offset<size;offset+=block.byteLength){
        const length=Math.min(size-offset,block.byteLength)
        const data=Buffer.from(block.buffer,0,length)
        let done=0
        while(done<length){
          const n=readSync(fd,data,done,length-done,null)
          if(!n)throw Error('Truncated '+path)
          done+=n
        }
        visit(block.subarray(0,length/4),offset/24,size/24)
      }
    }finally{closeSync(fd)}
  }
}
