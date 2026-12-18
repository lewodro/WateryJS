import{B as e,Co as t,V as n}from"./three.core-BkCwB-2w.js";function r(t){let{side:r,count:i,length:a,margin:o}=t,s=new Float32Array(i*3),c=a/(r-2*o-1);for(let e=0,t=0;e<r;e++)for(let n=0;n<r;n++,t+=3)s[t]=(n-o)*c,s[t+1]=(e-o)*c;let l=new n;return l.setAttribute(`position`,new e(s,3)),l.setIndex(new e(t.index,1)),l}var i={blending:2,transparent:!0,side:2,forceSinglePass:!0,depthTest:!1,depthWrite:!1,toneMapped:!1,fog:!1},a=`
fn mapPhoton(p:vec3f, tileInfo:vec4f, layer:vec4f, sun:vec4f, below:vec4f, cap:f32, field:texture_2d<f32>, sm:sampler)->vec3f{
  let h=2.*tileInfo.z;
  let uv=p.xy/tileInfo.x+tileInfo.z;
  let dx=vec2f(h,0.);
  let dz=vec2f(0.,h);
  let ray=bendRay(uv,sun,below,field,sm);
  let dr=layer.x/(2.*tileInfo.x*h);
  let tx=(bendRay(uv+dx,sun,below,field,sm)-bendRay(uv-dx,sun,below,field,sm))*dr;
  let tz=(bendRay(uv+dz,sun,below,field,sm)-bendRay(uv-dz,sun,below,field,sm))*dr;
  let det=(1.+tx.x)*(1.+tz.y)-tx.y*tz.x;
  let gain=1./(max(abs(det),.0001)+1./cap);
  return vec3f(2.*(p.xy+layer.x*ray)/tileInfo.x-1.,gain);
}
fn bendRay(uv:vec2f, sun:vec4f, below:vec4f, field:texture_2d<f32>, sm:sampler)->vec2f{
  let v=textureSampleLevel(field,sm,uv,0.).yz;
  let b=refract(-sun.xyz,normalize(vec3f(-v.x,1.,-v.y)),1./1.333);
  return b.xz/(-b.y)+below.xz/below.y;
}
`;function o(e,n,r){return new t({...i,uniforms:{lgTiles:e.lgTiles,lgSun:e.lgSun,lgSunW:e.lgSunW,lgLayers:e.lgLayers,layer:{value:n},field:{value:r}},vertexShader:`
      uniform vec4 lgTiles,lgSun,lgSunW,lgLayers,layer;
      uniform highp sampler2D field;
      varying vec3 energy;
      vec2 bendRay(vec2 q){
        vec2 v=textureLod(field,q,0.).yz;
        vec3 b=refract(-lgSun.xyz,normalize(vec3(-v.x,1.,-v.y)),1./1.333);
        return b.xz/(-b.y)+lgSunW.xz/lgSunW.y;
      }
      void main(){
        float h=2.*lgTiles.z;
        vec2 q=position.xy/lgTiles.x+lgTiles.z;
        vec2 dx=vec2(h,0.),dz=vec2(0.,h);
        vec2 ray=bendRay(q);
        float dr=layer.x/(2.*lgTiles.x*h);
        vec2 tx=(bendRay(q+dx)-bendRay(q-dx))*dr;
        vec2 tz=(bendRay(q+dz)-bendRay(q-dz))*dr;
        float det=(1.+tx.x)*(1.+tz.y)-tx.y*tz.x;
        energy=layer.yzw/(max(abs(det),.0001)+1./lgLayers.w);
        gl_Position=vec4(2.*(position.xy+layer.x*ray)/lgTiles.x-1.,0.,1.);
      }
    `,fragmentShader:`varying vec3 energy;void main(){gl_FragColor=vec4(energy,1.);}`})}var s=Object.freeze([`lgSun`,`lgSunW`,`lgSunColor`,`lgSkyE`,`lgZenith`,`lgHorizon`,`lgAbsorb`,`lgDown`,`lgLevel`,`lgTiles`,`lgLayers`,`lgSwellM`,`lgEye`,`lgFwd`,`lgRight`,`lgUp`,`lgScreen`,`lgBedBox`,`lgSolidBox`,`lgBedInfo`,`lgLandA`,`lgLandP`,`lgKind`]),c=Object.freeze([2,3,5,7]);function l(e,t){let n=e.base;for(let r=0;r<4;r++)n+=e.amplitudes[r]*Math.sin(c[r]*t+e.phases[r]);return n}export{i as a,r as i,l as n,a as o,o as r,s as t};