var e=Object.freeze([.298,.058,.044]),t=.22,n=.03,r=Object.freeze([.47459,5.8254,2.6168,29.6214]),i=`
  const vec3 lakeAbsorption=${(e=>`vec3(`+e.map(e=>e.toFixed(3)).join(`,`)+`)`)(e)};
  const vec3 lakeExtinction=lakeAbsorption+${t};
  vec3 lakeOpticalDepth(float path,float incoming,float drop){
    return lakeAbsorption*(path+incoming)+${t}*path+${n}*drop;
  }
`,[a,o,s,c]=r,l=i+`
float waterFresnel(float incident){
  float n=1.333;
  float transmitted=sqrt(1.-(1.-incident*incident)/(n*n));
  float s=(incident-n*transmitted)/(incident+n*transmitted);
  float p=(n*incident-transmitted)/(n*incident+transmitted);
  return .5*(s*s+p*p);
}
vec3 waterColumnLight(vec3 bed,vec3 body,vec3 silt,float path,float incoming,float drop){
  vec3 loss=lakeOpticalDepth(path,incoming,drop)+silt*(path+.24*incoming);
  vec3 veil=1.-exp(-(lakeExtinction+silt)*path);
  // Diffuse upward light reflected back to the bed. The low-order fit
  // sums repeated bounces. Do not feed HDR highlights back into the sum.
  vec3 tau=drop*(lakeAbsorption+${n}+.24*silt);
  vec3 poly=1.+tau*(${o}+tau*(${s}+${c}*tau));
  vec3 bounce=poly/(poly-${a}*smoothstep(.04,.28,drop)*clamp(bed,vec3(0.),vec3(.81)));
  return bed*bounce*exp(-loss)+body*veil;
}
`;export{l as t};