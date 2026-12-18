import test from 'node:test'
import assert from 'node:assert/strict'
import {createIceLeadGeometry} from 'wateryjs/ice'

test('lead mesh has a fine central patch and a continuous upward-facing surface',()=>{
  for(const options of [{},{segments:32,extent:1,focus:.05},{segments:300},{segments:384,extent:100,focus:.95}]){
    const {segments=192,extent=19}=options
    const geo=createIceLeadGeometry(options)
    const {position:p,normal,uv}=geo.attributes,idx=geo.index.array
    assert.equal(p.count,(segments+1)**2)
    assert.equal(idx.length,segments*segments*6)
    assert.ok(idx instanceof (p.count>65535?Uint32Array:Uint16Array))
    assert.ok(geo.boundingBox.min.y<=-.012 && geo.boundingBox.max.y>=.012)
    assert.equal(p.getX(0),-extent)
    assert.equal(p.getX(segments),extent)
    for(let i=0;i<segments;i++){
      const x=p.getX(i),d=p.getX(i+1)-x
      assert.ok(d>0)
      if(!options.segments&&Math.abs(x)<.30)assert.ok(d>=.005&&d<=.008)
      assert.equal(x,p.getZ((segments+1)*i))
      assert.equal(normal.getY(i),1)
      assert.ok(Math.abs(uv.getX(i)-(.5+x/(2*extent)))<1e-6)
    }
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2]
      assert.ok((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))>(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a)))
    }
    geo.dispose()
  }
  for(const bad of [{segments:33},{segments:30},{segments:386},{focus:0},{focus:1},{extent:NaN},{extent:0}])
    assert.throws(()=>createIceLeadGeometry(bad),RangeError)
})
