// Local east, north, up coordinates in metres. Positive depth is submerged.
export const scene = `
float sat(float v){return clamp(v,0.,1.);}
float line(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));
}
// Smooth union of channel distances over a finite junction length.
float confluence(float a,float b,float span){
  float weight=sat(.5+.5*(b-a)/span);
  return mix(b,a,weight)-span*weight*(1.-weight);
}
float mole(vec2 p){
  return min(line(p,vec2(-636.,-338.),vec2(-418.,-186.)),
             line(p,vec2(-418.,-186.),vec2(-332.,-196.)));
}
vec4 basin(vec2 p){
  return basinAt(clamp(.5+p/2048.,vec2(.001),vec2(.999)));
}
vec4 riverHistory(vec2 p,vec4 n,vec4 f){
  float upland=smoothstep(746.,2179.,-p.x);
  return basin(p+43.*n.xy+4.*f.xy+vec2(0.,upland*(362.*n.z+253.*sin(.003*p.x))));
}
vec2 saltPans(vec2 q,vec4 n){
  // Linked fault depressions and an interrupted ridge across the playa.
  vec2 fault=q+vec2(128.*n.y+36.*n.w,86.*n.z);
  float core=line(fault,vec2(-188.,-231.),vec2(24.,38.))-175.+88.*n.x;
  vec2 spur=fault+vec2(52.*sin(fault.y*.014)+119.*n.w,42.*n.x);
  float throat=line(spur,vec2(6.,0.),vec2(106.,286.))-33.-84.*n.y+26.*n.x;
  float northPan=length((fault-vec2(206.,313.))*vec2(.75,1.43))-99.-92.*n.z;
  float ravine=line(spur,vec2(152.,242.),vec2(43.,481.))-17.+61.*n.y;
  throat=min(throat,min(northPan,ravine));
  float lagoon=line(fault,vec2(-264.,-218.),vec2(-378.,-119.))-25.+47.*n.z;
  float ridge=line(fault,vec2(-97.,-32.),vec2(-96.,127.))-42.;
  float islet=line(fault,vec2(-199.,-156.),vec2(-141.,-37.))-16.-34.*n.w;
  float basin=max(min(core,min(throat,lagoon)),-min(ridge,islet));
  float pan=line(fault,vec2(439.,96.),vec2(561.,239.))-107.-83.*n.w;
  float rimBar=line(fault,vec2(389.,185.),vec2(472.,242.))-24.-23.*n.w;
  float tongue=line(fault,vec2(518.,154.),vec2(621.,-18.))-25.-31.*n.x;
  float panEdge=max(confluence(pan,tongue,72.),-rimBar);
  // Narrow cross-faults strand resistant ribs and leave a chain of
  // shallow remnant basins beyond the southwest end of the graben.
  vec2 tilted=fault+vec2(34.*n.z,53.*n.x);
  float rib=line(tilted,vec2(-339.,-372.),vec2(-186.,-252.))-21.+47.*n.y;
  float stack=line(tilted,vec2(-61.,-178.),vec2(-41.,-127.))-16.+29.*n.w;
  float inlet=line(tilted,vec2(-225.,-232.),vec2(-495.,-301.))-39.+65.*n.w;
  float remnant=line(tilted,vec2(-546.,-261.),vec2(-647.,-333.))-24.+49.*n.x;
  basin=max(min(confluence(basin,inlet,42.),remnant),-min(rib,stack));
  float divide=line(tilted,vec2(394.,43.),vec2(533.,168.))-17.+31.*n.z;
  return vec2(basin,max(panEdge,-divide));
}
vec2 tidalUV(vec2 p,vec4 n,vec4 f,vec4 region){
    vec2 flood=p+193.*n.xy+9.*f.zw+noiseAt(p/624.).yx*57.+vec2(53.*sin(.009*p.y),0.);
    float coastScale=smoothstep(740.,2150.,abs(p.x));
    flood+=vec2(0.,coastScale*(688.*region.x+237.*sin(.002*p.x)));
    float inland=smoothstep(701.,1588.,flood.y);
    // Vary drainage density and shoreline orientation between basins.
    // Keep the central spill tree at its surveyed scale.
    float flank=smoothstep(802.,2110.,abs(p.x));
    float spacing=flank*(.19*p.x+522.*region.w+167.*sin(p.x*.004));
    flood+=vec2(inland*region.z*573.+spacing,flank*(271.*region.y+.23*flood.y));

    float bankX=abs(4096.*fract((flood.x+1024.)/4096.)-2048.)-1024.;
    return vec2(-bankX,flood.y);
}
vec2 fanPoint(vec2 p,vec4 n,vec4 f){
  // The unconfined lower fan widens toward the shelf. Turn each
  // distributary by its cross-fan position as the valley walls recede.
  float release=smoothstep(12.,417.,-p.y);
  float crossFan=p.x+.31*p.y+112.*n.y+68.*sin(.006*p.y);
  float turn=release*(87.*sin(.006*crossFan+.004*p.y)+171.*n.w);
  return vec2((crossFan+turn)/(1.+.54*release),p.y+72.*n.x)+5.*f.xy;
}
float bed(vec2 p,float place,vec4 n,vec4 f,float pixel){
  vec4 region=noiseAt(p/12417.+vec2(.127*place,.367));
  float farField=smoothstep(530.,2650.,length(p));
  vec2 q=p+67.*n.xy+5.*f.xy+farField*region.xy*1240.;
  float x=q.x;
  float y=q.y;
  if(place<.5){
    float r=length((q-vec2(-190.,-550.))*vec2(.73,1.));
    float spit=abs(r-570.)-clamp(52.-.09*x,7.,122.)+max(0.,x-465.)*.75+max(0.,-y-290.)*.76;
    vec4 cape=noiseAt(p/8731.);
    float head=min(y+175.-.37*(x+540.),length(q+vec2(1760.,1450.))-1070.);
    head=max(head,x+528.-.22*(y+175.))+126.*n.z+37.*f.z;
    head+=smoothstep(740.,2250.,length(q))*(1150.*cape.w+730.*cape.x);
    float tongue=sin(.028*r+.008*x+2.6*n.y+.6*f.z);
    float bars=tongue*smoothstep(8.,94.,spit)*(.92+1.6*n.w);
    vec2 end=q-vec2(367.,-253.);
    float curl=length(end*vec2(.89,1.07));
    float arc=abs(curl-94.+22.*n.z)-17.+9.*f.y;
    float hook=arc+max(0.,-end.x-.32*end.y-25.);
    float ledge=line(q+vec2(0.,54.*sin(x*.012)),vec2(397.,-369.),vec2(120.,-539.));
    vec2 shelf=q+vec2(58.*n.z,79.*sin(x*.011+.65)+87.*n.x);
    float floodBar=line(shelf,vec2(513.,-223.),vec2(843.,-125.));
    float shoal=min(ledge*.034+.73,floodBar*.032+1.23)+2.4*n.w;
    float gut=abs(y+274.+.24*(x-265.)+48.*n.y);
    shoal+=2.6*exp(-gut*.024);
    float beach=min(confluence(spit*.036+bars*2.35,hook*.064,.74),shoal)+.72*f.y;
    float cut=abs(y+299.+.24*(x-265.)+48.*n.y);
    float scour=3.65*exp(-cut*.029)*smoothstep(68.,262.,x)*(1.-smoothstep(372.,465.,x));
    return min(min(beach+scour,head*.113),.52*(mole(p)-9.+3.*f.z));
  }
  if(place<1.5){
    float localDetail=1.-smoothstep(2.,11.,pixel);
    vec2 catchUV=tidalUV(p,n,f*localDetail,region);
    float north=catchUV.y;
    vec2 samplePoint=vec2(catchUV.x,1024.-abs(north-1024.));
    float creek=(255.*basin(samplePoint).r-64.)/32.;
    float level=-.46+.98*n.w+.26*f.x*localDetail-.00034*north;
    float seaEdge=-.017*(north+206.+155.*n.z+66.*sin(p.x*.006));
    float margin=smoothstep(1120.,1840.,north+589.*region.x);
    float base=max(level,creek-4.*margin);
    if(pixel>1.3 && seaEdge<1.){
      // Integrate in the warped basin once. Clamp each dry sample at
      // the local meadow so upland relief cannot bury narrow creeks.
      float radius=min(pixel*.47,12.);
      vec2 a=radius*vec2(.89,.46);
      vec2 b=radius*vec2(-.46,.89);
      float threshold=(level+4.*margin)*32.+64.;
      float sum=max(threshold,255.*basin(samplePoint+a).r)+max(threshold,255.*basin(samplePoint-a).r);
      sum+=max(threshold,255.*basin(samplePoint+b).r)+max(threshold,255.*basin(samplePoint-b).r);
      float mean=(sum*.25-64.)/32.-4.*margin;
      base=mix(base,mean,.73*smoothstep(1.3,6.,pixel));
    }
    // Deposition on the flanks of the three ebb jets. Leave the
    // scoured centre open and taper the platform out to sea.
    float flank=min(abs(catchUV.x+826.),min(abs(catchUV.x+14.),abs(catchUV.x-710.)));
    float shelf=smoothstep(29.,74.,flank)*(1.-smoothstep(122.,216.,flank+89.*n.x));
    shelf*=1.-smoothstep(52.,141.,abs(north+203.+43.*n.w));
    float terrace=-.071+.18*f.z+.32*n.x;
    return mix(max(seaEdge,base),max(creek,terrace),shelf);
  }
  if(place<2.5){
    vec2 fanUV=fanPoint(p,n,f);
    float braid=(255.*basin(fanUV).g-64.)/32.;
    float flood=smoothstep(113.,548.,-p.y+139.*n.z);
    float edge=-.012*(p.y+298.+221.*n.z+99.*n.w+32.*f.y+52.*sin(.009*p.x)+81.*exp(-abs(fanUV.x)*.005));
    float terrace=-.66-.000011*fanUV.x*fanUV.x+.43*n.w+.13*f.x;
    // Older braid belts are mostly filled. Compaction leaves damp
    // gravel swales on the flanks and ponds in former deep runs.
    float flank=smoothstep(235.,495.,abs(fanUV.x));
    if(flank>0.){
      float abandoned=fanUV.x-sign(fanUV.x)*(513.+.22*p.y+147.*n.z);
      vec2 course=vec2(abandoned+.28*p.y+74.*sin(p.y*.008),p.y+167.*n.w);
      float remnant=basin(course).g;
      float fill=-1.52+1.79*remnant+.48*n.w+.21*f.z;
      float limit=1.-smoothstep(825.,1110.,abs(p.y));
      terrace=mix(terrace,max(terrace,fill),flank*limit);
    }
    float valley=max(edge,max(terrace,braid+.12*f.y+.39*flood));
    // A stranded gravel tongue beside the last approach. Its upstream
    // head is blunt, with a low taper downstream into the current.
    vec2 local=p-vec2(105.,37.);
    if(abs(local.x)<62. && abs(local.y)<83.){
      // Bar head splits at an oblique chute. Floods leave a much
      // lower toe that curves back into the faster thread.
      float across=local.x+.39*local.y+4.*n.z+3.4*f.w+3.9*sin(local.y*.16);
      float width=2.+10.*smoothstep(-26.,18.,local.y)+1.4*f.z;
      float nose=max(-local.y-25.,local.y-30.);
      float shoal=length(vec2(across,max(0.,nose)))-width;
      float chute=abs(across-.59*local.y-1.6+.84*f.x);
      float split=1.-smoothstep(.42,3.54,chute);
      float height=.36+.55*smoothstep(-14.,19.,local.y)+.53*f.z+.31*f.x;
      height+=.21*sin(.59*across+.24*local.y+1.5*f.y);
      height-=1.39*split;
      float edgeFade=smoothstep(.78,1.,max(abs(local.x)/62.,abs(local.y)/83.));
      valley=mix(min(valley,max(-height,.185*shoal+.18*f.y)),valley,edgeFade);
    }
    return valley;
  }
  if(place<3.5){
    vec4 history=riverHistory(p,n,f);
    float scar=(history.b*255.-64.)/32.;
    if(history.w<.001){
      vec2 terrace=p+175.*n.zw+21.*f.xy;
      vec4 side=riverHistory(terrace,n,f);
      float edgeFade=smoothstep(770.,1018.,max(abs(terrace.x),abs(terrace.y)));
      scar=mix((side.b*255.-64.)/32.,-1.6,max(edgeFade,smoothstep(.0,.01,side.w)));
    }
    float plain=-1.24+.85*n.w+.26*f.z;
    float inner=smoothstep(.002,.021,history.w)*(1.-smoothstep(.047,.132,history.w));
    float shoal=inner*(.34+1.07*sin(.025*p.y+.014*p.x+4.*n.x)+.64*n.w);
    float floodAge=smoothstep(.22,.39,history.w)*(1.-smoothstep(.85,.99,history.w));
    float ponding=floodAge*smoothstep(-.17,.23,n.w+.64*f.z);
    float cutoff=smoothstep(.86,.99,history.w);
    float infill=0.;
    if(cutoff>0.){
      // Sedges colonise shoaling arms in clumps, leaving narrow
      // fingers of water between the bars behind the plugs.
      vec4 peat=noiseAt((p+13.*f.xy+34.*n.zw)/vec2(172.,86.));
      float shoalEdge=1.-smoothstep(.23,1.96,scar);
      infill=shoalEdge*smoothstep(-.23,.26,peat.x+.71*f.y)*(.74+.71*peat.z);
    }
    return max(plain,scar+.87*n.z+.28*f.w-shoal+.46*ponding+cutoff*(.41*f.y+.16*f.x-infill));
  }
  vec2 pans=saltPans(q,n);
  vec2 fault=q+vec2(128.*n.y+36.*n.w,86.*n.z);
  float pool=min(pans.x,pans.y);
  pool=min(pool,530.-farField*(1450.*region.z+420.*n.w+660.*region.x));
  float playa=-.035*pool+2.6*n.z+.42*f.z;
  vec4 runnel=noiseAt((fault+41.*n.xy+f.zw*5.)/vec2(93.,411.));
  float incision=1.-smoothstep(.0,.064,abs(runnel.y+.24*runnel.z+.093*f.x));
  incision*=smoothstep(-.26,.17,runnel.w+.38*f.w);
  // Former lake levels leave shelves. Dissolution cuts the lips
  // where several shallow runoff paths converge.
  float shore=1.-smoothstep(.17,2.2,abs(playa));
  vec4 rinse=noiseAt((fault+13.*f.zw)/vec2(151.,369.));
  float basinLevel=playa+.16*rinse.x;
  float stepHeight=.068*sin(11.*basinLevel+2.*rinse.z);
  float gullies=smoothstep(.04,.33,rinse.w+.44*f.z);
  // A hard cap preserves two uneven scarps above the runoff fan.
  // Leave the active waterline intact where the fan cuts the cap.
  float exposure=smoothstep(-.23,.26,n.y-.63*rinse.z+.17);
  float lower=smoothstep(.86,1.52,-playa+.63*n.x);
  float upper=smoothstep(3.2,4.1,-playa+1.36*n.w);
  float scarp=(.81*lower+1.67*upper)*exposure*(1.-.7*gullies);
  return playa-scarp+shore*(stepHeight+.47*incision+.26*gullies-.11);
}
// Approximate the boundary of each drying polygon by the distance gap
// between its nearest and second nearest nucleation sites.
float saltCracks(vec2 p,float width){
  vec2 cell=floor(p);
  vec2 local=fract(p);
  float nearD=8.;
  float nextD=8.;
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 neighbour=vec2(float(i),float(j));
      vec2 seed=noiseAt((cell+neighbour)*.197).xy;
      vec2 v=neighbour+vec2(.5)+clamp(1.63*seed,vec2(-.45),vec2(.45))-local;
      float d=dot(v,v);
      nextD=min(nextD,max(d,nearD));
      nearD=min(nearD,d);
    }
  }
  return 1.-smoothstep(.0,width,sqrt(nextD)-sqrt(nearD));
}
// A translating planing hull, divergent wave trains and fading prop wash.
// Stationary deep-water wave trains on either side of the Kelvin cusp.
// Return aerated coverage and a signed light perturbation separately.
vec2 wake(vec2 q,float speed,float detail,float pixel){
  if(q.x>7. || q.x< -223. || abs(q.y)>95.){return vec2(0.);}
  float age=max(0.,-q.x);
  float beam=abs(q.y);
  float bow=exp(-abs(beam-1.61+.28*q.x)*1.6)*smoothstep(-6.,-1.,q.x)*(1.-smoothstep(3.,6.,q.x));
  float tail=smoothstep(0.,6.,age)*(1.-smoothstep(142.,223.,age));
  float reach=max(1.,age);
  float spread=1.6+.032*age;
  float foamAge=age/speed;
  float filtered=sqrt(spread*spread+.47*pixel*pixel);
  float wash=exp(-beam*beam/(filtered*filtered)-.073*foamAge)*sat(.83+1.6*detail)*spread/filtered;
  float r=max(.018,beam/reach);
  float cusp=1.-smoothstep(.336,.372+pixel/reach,r);
  float root=sqrt(max(0.,1.-8.*r*r));
  vec2 tangent=vec2(2.*r/(1.+root),(1.+root)/(4.*r));
  vec2 scale=sqrt(1.+tangent*tangent);
  vec2 phase=(9.81/(speed*speed))*scale*(age-beam*tangent)+vec2(.785,-.785);
  vec2 band=1.-smoothstep(vec2(1.2),vec2(3.1),pixel*9.81/(speed*speed)*scale*scale);
  vec2 crests=cos(phase+.54*detail)*band;
  float crest=max(crests.x*.83,crests.y);
  float energy=cusp*tail*exp(-.024*foamAge)*(.47+.53*smoothstep(.09,.32,r));
  // Integrate unresolved crest coverage across the wedge instead
  // of losing both branches as soon as the wavelengths fall below a pixel.
  float unresolved=1.-.5*(band.x+band.y);
  float foamMean=(.087+.137*smoothstep(.17,.34,r))*unresolved;
  float froth=(smoothstep(.51,.97,crest+.42*detail)+foamMean)*energy;
  return vec2(bow+tail*wash+.49*froth,.098*energy*(crests.x+crests.y));
}
// Warp a periodic crown field with the same displacement on both passes.
vec4 stand(vec2 p,vec4 terrain){
  return crownAt((p+43.*terrain.zw)/283.);
}
float woodland(vec2 p,float site,float rise,vec4 n,vec4 shrub){
  float wooded=1.-smoothstep(3.,4.,site);
  float dry=smoothstep(.55,1.52,rise);
  float opening=smoothstep(-.21,.19,shrub.y+n.w+.32*n.z);
  if(site>2.5 && site<3.5){
    // Alder stands occupy drained ridges above the wet swales.
    float levee=smoothstep(.19,.62,rise)*(1.-smoothstep(1.02,1.43,rise));
    vec4 lots=noiseAt((p+81.*n.xy+12.*shrub.xy)/897.);
    float clearing=smoothstep(-.17,.09,lots.y+.35*n.z+.38*shrub.z);
    float groves=smoothstep(-.16,.11,n.z+.41*shrub.z+.53*lots.w);
    // Root establishment requires a stable surface. Keep fresh
    // gravel exposed and avoid the frequently flooded swales.
    float history=riverHistory(p,n,shrub).w;
    float floodplain=smoothstep(.24,.32,history)*(1.-smoothstep(.72,.86,history));
    float colonisation=history+.048*lots.z+.018*shrub.z;
    float pioneer=smoothstep(.005,.021,history)*(1.-smoothstep(.048,.123,colonisation));
    float stable=1.-floodplain*(1.-smoothstep(.39,1.34,rise))*.91;
    return stable*(1.-pioneer)*clearing*max(dry,levee*(.39+.61*groves));
  }
  return dry*opening*wooded*(1.-smoothstep(.0,.8,1.-abs(site-1.)));
}
// Tussocks break up the contact line at metre scale. The same patches
// affect the skyline, the rush canopy and the water in their lee.
float tussocks(vec2 p,vec4 f){
  vec4 tuft=crownAt((p+2.7*f.xy)/vec2(32.,43.));
  return smoothstep(.08,.72,tuft.x)*smoothstep(-.28,.25,f.z+.24*tuft.w);
}
// Alluvial cobbles in metres, elongated along the local channel.
// Keep cast shadows and lit faces inside the same jittered cell.
vec3 gravelFace(vec3 base,vec2 point,float level,float pixel){
  vec2 bed=vec2(.92*point.x+.39*point.y,.92*point.y-.39*point.x);
  vec4 fines=noiseAt(bed/4.7);
  vec4 gravelRuns=noiseAt(bed/22.);
  vec2 cell=(bed+.72*gravelRuns.xy+.17*fines.zw)/vec2(.43,.58);
  cell+=vec2(.49*floor(cell.y),0.);
  vec4 seed=noiseAt(floor(cell)*.217);
  vec2 delta=fract(cell)-.5-.32*seed.xy;
  float radius=.186+.26*seed.w;
  float blur=clamp(pixel*1.7,.038,.29);
  float mask=1.-smoothstep(radius-blur,radius+blur,length(delta));
  float shadow=1.-smoothstep(radius-blur,radius+blur,length(delta+vec2(.084,.051)));
  float wet=1.-smoothstep(.06,.46,level+.12*fines.z);
  float light=clamp(dot(delta,vec2(.77,.64))/radius,-1.,1.);
  vec3 stone=mix(vec3(.308,.283,.239),vec3(.764,.691,.518),.5+seed.z);
  vec3 gravel=mix(base*(1.-.52*shadow),stone*(.93+.61*light),mask);
  float broken=smoothstep(-.28,.27,gravelRuns.z+.84*fines.x+.52*seed.y);
  return mix(base,gravel*(1.-.29*wet)+.16*fines.y,broken*(1.-smoothstep(.069,.43,pixel)));
}
// Estimate the long axis of a pixel on the bank from the relative
// slope of the ray and the sampled surface. Integrate along that axis.
vec3 filteredGravel(vec3 base,vec2 point,float level,float pixel,vec2 forward,float incidence){
  float span=pixel/max(.064,abs(incidence));
  float width=max(pixel,.33*span);
  if(width>=.43){return base;}
  vec3 center=gravelFace(base,point,level,width);
  if(span<=.067){return center;}
  vec2 stepUV=forward*(.319*span);
  vec3 nearStone=gravelFace(base,point-stepUV,level,width);
  vec3 farStone=gravelFace(base,point+stepUV,level,width);
  return mix(center,.5*(nearStone+farStone),.63*smoothstep(.067,.16,span));
}
// Angular height and radiance of one depth layer. Reuse its horizon
// below the waterline for the reflected ray.
vec4 skyline(vec2 origin,vec2 bearing,float reach,float place){
  vec2 shore=origin+bearing*reach;
  vec4 coarse=noiseAt(shore/2540.+noiseAt(shore/9256.).xy*.39);
  vec4 scrub=noiseAt(shore/174.);
  float ground=-bed(shore,place,coarse,scrub,0.);
  float exposed=smoothstep(.02,.85,ground);
  float salt=smoothstep(3.,4.,place);
  float forest=smoothstep(.45,1.52,ground)*(1.-salt);
  vec4 top=noiseAt(shore/29.);
  float marsh=1.-smoothstep(.15,.83,abs(place-1.));
  vec4 tree=stand(shore,coarse);
  float grove=woodland(shore,place,ground,coarse,scrub);
  float gap=smoothstep(.04,.31,tree.x);
  float crowns=gap*(1.-marsh)*grove*smoothstep(.7,1.82,ground)*(1.3+8.8*tree.x+1.6*top.w);
  if(place<.5){
    // Project the shoulders of neighbouring crowns into this bearing.
    // The sample spacing grows with distance, so retain small openings
    // near the beach and integrate more foliage on the far bank.
    vec2 side=vec2(-bearing.y,bearing.x)*mix(1.37,3.8,smoothstep(32.,281.,reach));
    vec4 west=stand(shore-side,coarse);
    vec4 east=stand(shore+side,coarse);
    float shoulders=max(west.x,east.x);
    float lobes=noiseAt(shore/12.).w;
    float canopy=max(tree.x,.84*shoulders-.07);
    float occupied=smoothstep(.04,.26,canopy);
    crowns=occupied*grove*smoothstep(.58,1.44,ground)*(1.32+6.78*sqrt(max(0.,canopy))+.96*lobes);
    gap=occupied;
  }
  float trees=forest*(.84+.7*top.y+crowns)*(1.-.56*marsh);
  float rushes=marsh*tussocks(shore,scrub);
  float bluff=min(ground*(1.-.43*salt),6.+coarse.y*6.)*(1.-.61*marsh);
  // Distant terraces rise behind the immediate shore. Vary their
  // elevation by catchment so the tidal horizon stays low.
  vec4 ridge=noiseAt(shore/5380.+vec2(.31*place,.18));
  float upland=smoothstep(251.,855.,reach)*(.34+.66*(1.-marsh));
  float distant=9.+32.*ridge.z+14.*coarse.w+6.*scrub.y;
  float height=exposed*(1.-.31*salt)*(max(0.,bluff)+trees+.46+.63*top.y+upland*max(0.,distant));
  float marshEdge=marsh*smoothstep(-.14,.11,ground);
  float bladeTips=smoothstep(-.17,.23,top.z+.46*top.w);
  height+=rushes*(.43+.64*bladeTips)*marshEdge;
  float gravel=1.-smoothstep(.0,.5,abs(place-2.));
  float lowBar=gravel*(1.-smoothstep(.85,1.67,ground));
  height=mix(height,max(0.,ground+.067*top.y),lowBar);
  vec3 bank=mix(vec3(.382,.354,.268),vec3(.118,.204,.149),forest);
  if(place>3.5){
    // Crust follows the cap surface down to the wet ledge. Avoid
    // lifting a second horizontal shelf above the actual terrace.
    float slab=smoothstep(.04,.44,ground+.23*top.w);
    vec3 plate=mix(vec3(.348,.312,.24),vec3(.838,.819,.738),slab);
    bank=mix(plate,vec3(.664,.562,.422),smoothstep(2.,6.,ground));
    height=mix(max(0.,ground+.067*top.y),height,smoothstep(78.,245.,reach));
  }
  vec3 rush=mix(vec3(.156,.24,.122),vec3(.462,.408,.233),sat(.38+coarse.z+scrub.x+.32*top.w));
  bank=mix(bank,rush,marshEdge*max(forest,rushes));
  bank*=1.-.24*rushes*marshEdge*(1.-bladeTips);
  vec2 lightAxis=normalize(vec2(.58+.18*cos(place*2.1),.43*cos(place*2.8)));
  float leafLight=dot(tree.yz*2.-vec2(1.),lightAxis);
  float cover=grove*gap;
  float shade=stand(shore+lightAxis*5.,coarse).x-tree.x;
  bank=mix(bank,vec3(.183,.276,.114)*(.64+.81*tree.w+.48*leafLight),cover);
  bank*=1.-.36*grove*smoothstep(.09,.6,shade);
  bank=mix(bank,vec3(.334,.324,.291)+.24*ridge.z,upland*.36);
  bank*=1.+.54*top.x+.31*coarse.w;
  bank*=.94+.37*scrub.x+.37*top.w;
  if(place<.5){
    float wall=1.-smoothstep(7.,10.,mole(shore));
    float deck=1.-smoothstep(3.4,5.7,mole(shore));
    height=mix(height,mix(1.81+.94*top.w,2.82,deck),wall);
    bank=mix(bank,vec3(.376,.355,.318)+.22*top.w,wall);
  }
  bank=mix(bank,mix(vec3(.36,.329,.261),vec3(.69,.591,.405),exposed)+.14*top.z,lowBar);
  return vec4(mix(bank,vec3(.71,.79,.832),1.-exp(-reach*(.00109-.00042*marsh))),height);
}
// Dense near the camera, with increasing sample spacing out to 1.2 km.
float bankRange(float row){
  return 5.+row*(.88+.0105*row*row);
}
vec4 bankSample(vec2 uv,vec2 origin,float place,float heading){
  float angle=heading+(uv.x-.5)*3.14159265;
  vec4 bank=skyline(origin,vec2(sin(angle),cos(angle)),bankRange(uv.y*48.),place);
  // Allocate more of the height byte to metre-scale banks.
  return vec4(bank.xyz,sqrt(sat(bank.w/36.)));
}
// Wind carries a single cloud sheet. Project it along the viewing
// direction for the sky and along the solar direction for the penumbra.
float cloudCover(vec2 point,float seconds,float place){
  vec2 offset=vec2(3191.,5479.)*place;
  vec2 parcel=point+offset-vec2(4.7,1.8)*seconds;
  vec4 mass=noiseAt(parcel/10700.);
  vec4 billow=noiseAt((parcel+481.*mass.xy)/3220.);
  vec4 scud=noiseAt((parcel+82.*billow.yz-vec2(.73,.42)*seconds)/1421.);
  float moisture=mass.z+.67*billow.x+.18*billow.w+.21*scud.x;
  float arid=smoothstep(3.,4.,place);
  return smoothstep(.015,.315,moisture-.19*arid);
}
// Integrate a few hundred metres of vertical cloud development.
// At shallow angles the visible base hides the upper, sunlit layer.
vec3 cloudSky(vec3 sky,vec3 origin,vec3 ray,vec3 sun,float t,float place){
  vec3 colour=sky;
  if(ray.z>.019){
    float slope=max(.062,ray.z);
    vec2 path=ray.xy/slope;
    vec2 base=origin.xy+path*max(0.,1080.-origin.z);
    float humidity=.97-.43*smoothstep(3.,4.,place);
    float altitude=smoothstep(.019,.22,ray.z)*humidity;
    float low=cloudCover(base,t,place);
    float mid=cloudCover(base+path*96.-sun.xy*42.,t,place);
    float top=cloudCover(base+path*238.-sun.xy*81.,t,place);
    float shade=cloudCover(base+sun.xy*221.,t,place);
    float density=.54*low+.31*mid+.15*top;
    float light=sat(.71-.54*shade+.43*(top-low)+.22*dot(ray,sun));
    vec3 vapour=mix(vec3(.472,.55,.633),vec3(1.,.974,.891),light);
    colour=mix(colour,vapour,altitude*smoothstep(.06,.74,density));
  }
  return colour;
}
vec3 farBanks(vec3 background,vec3 origin,vec3 ray,float place,float offset,float blur){
  // Terrace silhouettes beyond the polar strip. Sample each range
  // in world space so the ridges retain parallax through the approach.
  vec3 colour=background;
  if(ray.z>=0. && ray.z<.15 && origin.z<190.){
    vec2 bearing=normalize(ray.xy);
    float salt=smoothstep(3.,4.,place);
    float relief=.27+.73*salt;
    for(int k=0;k<3;k++){
      float layer=float(k);
      float range=4700.-1470.*layer;
      float travel=max(1.,range-offset);
      vec2 ridgeUV=origin.xy+bearing*travel;
      vec4 massif=noiseAt(ridgeUV/5847.+vec2(.17*place,.23*layer));
      vec4 scree=noiseAt((ridgeUV+82.*massif.zw)/1024.);
      float height=range*relief*(.047-.011*layer+.059*massif.x+.023*massif.z+.012*scree.w);
      float angle=(height-origin.z)/travel;
      float aa=blur;
      float cover=1.-smoothstep(angle-aa,angle+aa,ray.z);
      vec3 strata=mix(vec3(.182,.231,.202),vec3(.513,.382,.279),salt);
      strata*=.89+.48*massif.w+.17*scree.x;
      float clarity=(.21+.115*layer)*(1.-smoothstep(42.,190.,origin.z))*(1.-smoothstep(.72*range,range,offset));
      colour=mix(colour,strata,cover*clarity);
    }
  }
  return colour;
}
// Shared navigation mark material for the eye and water bounce.
vec3 beaconPaint(float level,float across,float aa){
  float red=smoothstep(6.41-aa,6.41+aa,level);
  vec3 paint=mix(vec3(.903,.861,.756),vec3(.746,.137,.071),red);
  float ledge=1.-smoothstep(.067,.067+aa,abs(level-8.28));
  float joint=1.-smoothstep(.018,.018+aa,abs(level-4.83));
  vec4 wear=noiseAt(vec2(across,level)/vec2(4.,12.));
  paint*=.86-.31*across+.13*wear.z-.26*joint-.51*ledge;
  paint*=.61+.39*smoothstep(2.61,3.54,level+.36*wear.w);
  float lens=1.-smoothstep(.21,.21+aa,length(vec2(across,level-8.93)));
  return mix(paint,vec3(1.,.742,.433),lens);
}
vec3 shade(vec2 uv,vec4 cam,vec4 env,float heading){
  float t=env.x;
  float place=env.y;
  float pitch=cam.w;
  vec3 localRay=normalize(vec3(uv.x,cos(pitch)+uv.y*sin(pitch),-sin(pitch)+uv.y*cos(pitch)));
  vec2 forward=vec2(sin(heading),cos(heading));
  vec3 ray=vec3(localRay.y*forward+localRay.x*vec2(forward.y,-forward.x),localRay.z);
  vec3 sun=normalize(vec3(.58+.18*cos(place*2.1),.43*cos(place*2.8),.91));
  float haze=mix(.18,.48,smoothstep(3.,4.,place));
  vec3 horizon=mix(vec3(.684,.784,.833),vec3(.967,.819,.652),haze);
  vec3 sky=mix(horizon,vec3(.191,.418,.647),smoothstep(.0,.63,ray.z));

  float occlusionWeight=0.;
  vec3 bankColor=vec3(0.);
  vec2 groundHit=vec2(0.);
  // Intersect consecutive height samples, rather than drawing a series
  // of vertical curtains. Stop at the first positive-height crossing.
  if(ray.z>-.54 && ray.z<.39 && cam.z<80.){
    vec2 bearing=normalize(ray.xy);
    float angle=ray.z/length(ray.xy);
    float column=.5+asin(clamp(localRay.x/length(localRay.xy),-1.,1.))/3.14159265;
    float before=cam.z;
    float last=0.;
    vec4 previous=vec4(0.);
    for(int j=0;j<48;j++){
      float row=float(j)+.5;
      float reach=bankRange(row);
      vec4 bank=readBank(vec2(column,row/48.));
      float relief=bank.w*bank.w*36.;
      float elevation=cam.z+angle*reach;
      float clearance=elevation-relief;
      float pixelWidth=.025+reach*.67/env.w;
      if(clearance<=pixelWidth && relief>.025){
        float u=sat(before/max(.0001,before-clearance));
        float distanceHit=mix(last,reach,u);
        float height=mix(previous.w*previous.w*36.,relief,u);
        vec2 point=cam.xy+bearing*distanceHit;
        vec4 fleck=noiseAt((point+vec2(.17,1.)*height)/vec2(8.,14.));
        vec3 tone=mix(previous.xyz,bank.xyz,mix(1.,u,step(.01,last)));
        float light=smoothstep(.35,2.4,height+.52*fleck.y);
        float fade=1.-smoothstep(.11,.77,distanceHit/env.w);
        vec3 face=tone*(.77+.34*light+fade*(.32*fleck.w+.23*fleck.z));
        face=mix(face,vec3(.37,.308,.21)*(.91+fleck.x),1.-smoothstep(.14,.55,height+.31*fleck.z));
        // Break the shaded understory into gaps below taller crowns.
        if(place<.5 && distanceHit<430.){
          vec4 trunk=stand(point,noiseAt(point/2540.+noiseAt(point/9256.).xy*.39));
          float bole=smoothstep(.72,.93,trunk.x+.23*fleck.w);
          float baseShade=smoothstep(2.4,6.,relief)*(1.-smoothstep(.19,.62,height/max(.1,relief)));
          float gaps=smoothstep(-.2,.12,fleck.z+.31*trunk.w);
          vec3 shaded=mix(vec3(.076,.109,.064),vec3(.273,.241,.163),gaps);
          face=mix(face,mix(shaded,vec3(.107,.081,.047),bole),.83*baseShade);
        }
        if(place<.5 && distanceHit<330.){
          float armour=1.-smoothstep(8.,13.,mole(point));
          float cap=smoothstep(1.91,2.34,height);
          vec3 rubble=vec3(.276,.266,.248)*(.92+.84*fleck.z+.62*fleck.x);
          rubble*=.61+.39*smoothstep(.15,.83,height+.37*fleck.y);
          face=mix(face,mix(rubble,vec3(.698,.663,.581)+.084*fleck.w,cap),armour);
        }
        if(place>2.5 && place<3.5 && distanceHit<230.){
          // A steep scarp exposes layered silt under a thin root mat.
          // Anchor vertical detail at the bank rather than projecting
          // it onto a receding water plane.
          vec2 toe=cam.xy+bearing*reach;
          float wall=dot(toe,vec2(.94,.342));
          vec4 fissure=noiseAt(vec2(wall+.18*height,height)/vec2(12.,37.));
          float root=1.-smoothstep(.012,.065,abs(fissure.x+.31*fleck.z));
          float level=height+.12*fissure.w+.19*fleck.z;
          float seam=smoothstep(.04,.16,abs(level-.48));
          vec3 bankSoil=mix(vec3(.129,.092,.057),vec3(.474,.321,.191),smoothstep(.08,.84,level));
          bankSoil*=.75+.28*seam+.39*fissure.y+.28*fleck.x;
          bankSoil=mix(bankSoil,vec3(.164,.109,.068),root*smoothstep(.27,.85,level));
          float leaves=smoothstep(.95,1.43,level+.36*fissure.y);
          vec3 foliage=mix(vec3(.062,.121,.056),vec3(.239,.335,.106),sat(.41+fleck.w+fissure.y));
          foliage*=.59+.47*smoothstep(1.37,3.8,level);
          face=mix(face,mix(bankSoil,foliage,leaves),1.-smoothstep(68.,230.,distanceHit));
        }
        float reliefLight=(previous.w*previous.w*36.-relief)/max(1.,reach-last);
        vec3 surfaceColor=mix(face,tone,smoothstep(80.,415.,distanceHit))*(1.+.21*clamp(reliefLight,-1.,1.));
        float visible=smoothstep(-.54,-.22,ray.z)*(1.-smoothstep(.24,.39,ray.z));
        // The coverage ramp must not repeatedly accumulate the
        // translucent tip of a gravel bar along the same sight line.
        float lowBar=(1.-smoothstep(.0,.5,abs(place-2.)))*(1.-smoothstep(68.,114.,distanceHit));
        float opacity=mix(smoothstep(.04,.38,height),smoothstep(.003,.084,height),lowBar);
        surfaceColor=mix(surfaceColor,tone*(.93+.26*fleck.y),lowBar*.76);
        if(lowBar>.0){
          surfaceColor=filteredGravel(surfaceColor,point,height,distanceHit/env.w,
            bearing,angle+reliefLight);
        }
        if(place>3.5 && distanceHit<235.){
          float level=height+.12*fleck.w+.07*fleck.y;
          float wet=1.-smoothstep(.03,.24,level);
          float seam=1.-smoothstep(.012,.065,abs(level-.33));
          vec3 gypsum=mix(tone,vec3(.898,.875,.782)+.14*fleck.z,.54);
          surfaceColor=mix(gypsum,vec3(.363,.312,.226),wet)*(1.-.24*seam);
          opacity=smoothstep(.005,.125,height);
        }
        if(place>.5 && place<1.5 && distanceHit<180.){
          // Project stems at a fixed range within each profile layer.
          // Open the gaps above the dense basal leaves to reveal water.
          float station=dot(bearing,vec2(.72,.694))*reach;
          float lean=height*(.13+.14*fleck.z);
          vec4 stalk=noiseAt(vec2(station-lean,height)/vec2(2.6,41.));
          float tips=smoothstep(.22,.91,height+.21*fleck.x);
          float bundle=smoothstep(-.24,.16,stalk.x+.66*stalk.w+.29*fleck.y-.19*tips);
          float resolved=1.-smoothstep(.049,.34,distanceHit/env.w);
          vec3 rush=mix(vec3(.104,.152,.073),vec3(.554,.484,.211),sat(.42+stalk.z+fleck.w));
          float emergence=smoothstep(.09,.47,height+.19*stalk.y);
          surfaceColor=mix(surfaceColor,rush*(.67+.55*tips),resolved*emergence);
          opacity*=1.-resolved*tips*(1.-bundle);
        }
        float coverage=(1.-occlusionWeight)*(1.-smoothstep(-pixelWidth,pixelWidth,clearance))*opacity*visible*(1.-smoothstep(42.,80.,cam.z));
        groundHit+=point*coverage;
        bankColor+=surfaceColor*coverage;
        occlusionWeight+=coverage;
        if(occlusionWeight>.998){break;}
      }
      if(elevation<=0.){break;}
      before=max(0.,clearance);
      previous=bank;
      last=reach;
    }
  }
  // The beacon is narrower than the radial spacing of the bank
  // profile. Intersect its shaft independently on the final approach.
  if(place<.5 && cam.z<80. && ray.z>-.54 && ray.z<.39){
    vec2 bearing=normalize(ray.xy);
    vec2 tip=vec2(-332.,-196.)-cam.xy;
    float along=dot(tip,bearing);
    if(along>0. && along<410.){
      float across=dot(tip,vec2(bearing.y,-bearing.x));
      float side=abs(across);
      float shaft=along-sqrt(max(.0,1.34*1.34-side*side));
      float level=cam.z+shaft*ray.z/length(ray.xy);
      float radius=1.36-.06*max(.0,level-2.7)+.39*smoothstep(8.1,8.4,level);
      float aa=max(.053,along*.89/env.w);
      float mask=1.-smoothstep(-aa,aa,max(side-radius,max(2.56-level,level-9.12)));
      mask*=1.-smoothstep(42.,80.,cam.z);
      mask*=smoothstep(-.54,-.35,ray.z)*(1.-smoothstep(.28,.39,ray.z));
      vec3 paint=beaconPaint(level,across,aa);
      bankColor=mix(bankColor,paint,mask);
      groundHit=mix(groundHit,cam.xy+bearing*shaft,mask);
      occlusionWeight=mix(occlusionWeight,1.,mask);
    }
  }
  // Profile samples are accumulated premultiplied. Both the material
  // reprojection and the final blend require unweighted hit attributes.
  if(occlusionWeight>.0001){
    groundHit/=occlusionWeight;
    bankColor/=occlusionWeight;
  }
  sky=cloudSky(sky,cam.xyz,ray,sun,t,place);
  sky=farBanks(sky,cam.xyz,ray,place,0.,.00087+1./env.w);
  if(ray.z>=0.){
    float facing=sat(dot(ray,sun));
    float transmission=1.-.78*cloudCover(cam.xy+sun.xy*max(.0,1080.-cam.z)/sun.z,t,place);
    float aureole=.135*pow(facing,26.)+.86*pow(facing,7600.);
    return mix(sky+vec3(1.,.844,.63)*aureole*transmission,bankColor,occlusionWeight);
  }
  float dist=cam.z/max(.0001,-ray.z);
  vec2 p=cam.xy+ray.xy*dist;
  // Reproject oblique land rays to the profile intersection. Evaluate
  // ground materials there, keeping vertical faces for silhouettes.
  float roof=smoothstep(.031,.28,-ray.z)*smoothstep(3.,21.,cam.z);
  vec2 shift=groundHit-p;
  float trust=1.-smoothstep(6.,21.,length(shift));
  float lowReeds=1.-smoothstep(.0,.5,abs(place-1.));
  float gravelView=(1.-smoothstep(.0,.5,abs(place-2.)))*(1.-smoothstep(72.,112.,dist));
  float gravelRoof=gravelView*smoothstep(.085,.29,-ray.z);
  roof=max(roof,gravelRoof);
  p+=shift*roof*occlusionWeight*trust*(1.-.84*lowReeds);
  // Each catchment has its own wind bearing and available fetch.
  float marine=1.-smoothstep(.0,1.,place);
  float fetch=mix(.22+.23*sin(2.4*place)*sin(2.4*place),1.,marine);
  float azimuth=place*1.72;
  vec2 axis=vec2(cos(azimuth),sin(azimuth));
  vec2 crosswind=vec2(-axis.y,axis.x);
  float close=1.-smoothstep(12.,148.,dist);
  if(close>0.){
    float lift=wave(vec2(dot(p,axis),dot(p,crosswind))/26.4,t/6.4,0.).z*.49*fetch;
    p+=ray.xy*close*lift/min(-.1,ray.z);
  }
  vec4 n=noiseAt(p/2540.+noiseAt(p/9256.).xy*.39);
  vec4 f=noiseAt(p/174.);
  vec4 g=noiseAt(vec2(.82*p.x+.57*p.y,.82*p.y-.57*p.x)/27.3);
  float groundSpan=dist*1.12/env.w;
  float d=bed(p,place,n,f,groundSpan)+.038*g.r;
  // Intersect the exposed playa above the water plane. Two relaxed
  // steps resolve the sloping crust between coarse profile samples.
  if(place>3.5 && d<0. && ray.z<-.12 && cam.z<410.){
    vec2 plane=p;
    float weight=smoothstep(.12,.38,-ray.z)*(1.-smoothstep(230.,410.,cam.z));
    weight*=1.-roof*occlusionWeight*trust;
    for(int j=0;j<2;j++){
      float lift=clamp(-d,.0,min(.62*cam.z,12.));
      p=mix(p,plane+ray.xy*(lift/ray.z)*weight,.71);
      n=noiseAt(p/2540.+noiseAt(p/9256.).xy*.39);
      f=noiseAt(p/174.);
      g=noiseAt(vec2(.82*p.x+.57*p.y,.82*p.y-.57*p.x)/27.3);
      d=bed(p,place,n,f,groundSpan)+.038*g.r;
    }
  }
  // Tilted strata break into ledges and isolated stacks at the waterline.
  float cliff=marine*(1.-smoothstep(-592.,-487.,p.x));
  vec2 strataUV=vec2(.81*p.x+.58*p.y,.81*p.y-.58*p.x);
  vec4 reef=crownAt((strataUV+8.*f.xy+1.6*g.xy)/vec2(264.,157.));
  float ledgeHeight=cliff*smoothstep(-.08,.22,f.z+.48*n.w)*smoothstep(.21,.82,reef.x);
  float ledge=ledgeHeight*(1.-smoothstep(2.1,5.9,d));
  d-=2.35*ledge;
  float wind=sat(.54+n.x+f.z*.4);
  vec2 windSpace=vec2(dot(p,axis),dot(p,crosswind));
  float shelter=mix(.36,1.,smoothstep(.06,2.1,d));
  vec4 swell=wave(windSpace/26.4,t/6.4,0.);
  vec4 w=fetch*swell+(.32+.33*fetch)*wave(windSpace/5.82,t/5.6,1.);
  vec2 chop=axis*w.x+crosswind*w.y;
  float footprint=groundSpan;
  // Grazing pixels stretch along the line of sight. Remove unresolved
  // slope variance from the reflected ray and broaden the solar lobe.
  float span=footprint/max(.025,-ray.z);
  float glancing=1.-smoothstep(.08,1.61,span);
  float resolved=1.-smoothstep(.06,3.8,footprint);
  vec2 slope=chop*(.54+wind)*resolved*shelter;
  slope+=.034*(g.zw+f.xz)*wind;
  float exposed=smoothstep(-250.,-40.,p.y)+smoothstep(300.,620.,p.x);
  float shoal=1.-smoothstep(0.,8.,d);
  vec2 tip=p-vec2(-332.,-196.);
  float shadow=(1.-smoothstep(-52.,39.,tip.x))*smoothstep(0.,55.,tip.y)*(1.-smoothstep(0.,350.,-tip.x));
  float diffract=shadow*(1.-smoothstep(-70.,55.,tip.x))*(1.-smoothstep(102.,332.,length(tip)));
  float path=mix(tip.y+.12*tip.x,length(tip),diffract);
  // Incoming swell bends from oblique deep-water fronts toward the
  // normal of the shoal. A shorter packet fans out past the mole.
  vec2 cape=(p-vec2(-190.,-550.))*vec2(.73,1.);
  float arc=length(cape)+.087*p.x;

  float reach=arc+29.*n.x+7.*sin(.024*p.x+.01*p.y);
  float phase=.134*(reach+14.*n.x+7.*n.z+shoal*6.)+t*1.08;
  float incoming=mix(cos(phase)*(.19+.67*shoal),cos(.175*path-t*1.05),diffract);
  slope+=marine*.023*incoming*mix(vec2(.12,1.),normalize(tip+vec2(.01)),diffract)*(1.-.7*shadow);
  // Rotate and bend the bed coordinates before thresholding, so broad
  // meadow margins and individual patches do not share lattice axes.
  vec2 bedUV=vec2(.798*p.x+.603*p.y,.798*p.y-.603*p.x);
  vec4 shoalPatch=noiseAt((bedUV+f.xy*14.+n.zw*57.)/vec2(379.,226.));
  float meadowEdge=n.z+.31*shoalPatch.y+.16*f.w+.11*g.x*(1.-smoothstep(.23,2.,footprint));
  float grass=smoothstep(.04,.31,meadowEdge)*smoothstep(1.,4.,d);
  vec3 sand=vec3(.87,.815,.69);
  vec3 bottom=mix(sand,vec3(.135,.23,.145),grass);
  float stone=(1.-smoothstep(2.,6.,d))*(1.-smoothstep(-540.,-465.,p.x))*smoothstep(-.13,.14,f.y+.47*g.z);
  stone=max(stone,ledge);
  bottom=mix(bottom,vec3(.132,.178,.14),stone);
  float opticalDepth=max(d,0.)/max(.68,-ray.z);
  if(place<.5){
    if(d>0. && d<15.){
      // Trace a refracted ray to the local bed and read the spectral
      // focusing channel at the sunward entry point.
      vec3 bent=refract(ray,normalize(vec3(-slope,1.)),.75);
      vec2 floorPoint=p+bent.xy*d/max(.32,-bent.z);
      if(footprint<1.6){
        // Refine the bottom hit once along the transmitted ray.
        vec4 floorN=noiseAt(floorPoint/2540.+noiseAt(floorPoint/9256.).xy*.39);
        vec4 floorF=noiseAt(floorPoint/174.);
        float bedDepth=bed(floorPoint,place,floorN,floorF,footprint);
        float weight=(1.-smoothstep(.32,1.6,footprint))*(1.-smoothstep(8.,15.,d));
        float thickness=clamp(bedDepth,d*.67,d*1.35);
        opticalDepth=mix(opticalDepth,thickness/max(.32,-bent.z),weight);
        floorPoint=mix(floorPoint,p+bent.xy*opticalDepth,weight);
      }
      vec4 bedPatch=noiseAt(floorPoint/46.);
      vec4 detail=noiseAt(floorPoint/vec2(4.,12.))*(1.-smoothstep(.07,.82,footprint));
      float ripple=sin(floorPoint.y*14.+floorPoint.x*2.7+6.*detail.y+4.*bedPatch.z);
      float focus=0.;
      if(footprint<1.6){
        vec2 entry=floorPoint+sun.xy*d*.87;
        float gain=(346.*wave(entry/26.4,t/6.4,0.).w+128.)/52.;
        focus=(gain-1.)*.26*(1.-smoothstep(.06,.68,footprint));
      }
      float meadow=smoothstep(.04,.28,meadowEdge+.23*bedPatch.w+.29*detail.y)*smoothstep(.88,3.8,d);
      float exposure=smoothstep(.0,.48,d)*(1.-smoothstep(8.,15.,d));
      bottom=mix(bottom,vec3(.112,.196,.137),.74*meadow*exposure);
      vec4 dunes=noiseAt((floorPoint+bedPatch.xy*1.7)/vec2(16.,6.));
      float relief=(1.-smoothstep(.04,.57,footprint))*(1.-grass);
      bottom*=1.+relief*exposure*(.23*dunes.z+.11*dunes.w);
      bottom*=1.+exposure*(.13*bedPatch.x+.18*detail.w+focus+.048*ripple*(1.-smoothstep(.06,.32,footprint)));
    }
    float rubble=1.-smoothstep(10.,21.,mole(p)+3.*g.z+2.*f.w);
    bottom=mix(bottom,vec3(.159,.216,.193)+.18*g.w,rubble);
  }
  vec3 deep=vec3(.012,.095,.15);
  vec3 absorb=vec3(.38,.16,.135);
  // Shared offshore eddies provide the background to each outlet jet.
  float delta=smoothstep(1.,2.,place);
  vec2 drift=mix(vec2(-.49,-.29),vec2(.37,-.63),delta)*t;
  float run=max(0.,-p.y-mix(151.,270.,delta));
  float bend=mix(38.-run*.86,176.+run*.58,delta);
  float mouth=p.x-bend-68.*n.y-94.*sin(.006*run);
  vec4 gyre=noiseAt((p-drift)/7417.+vec2(place*.256,.4));
  vec2 current=p+vec2(318.*place,0.)-drift+vec2(57.,22.)*n.xy+gyre.xy*312.;
  current+=vec2(p.y*(.11+.19*gyre.z),0.);
  current=mix(current,vec2(mouth/(1.+run*.002),p.y)-drift+gyre.yx*152.,.78*smoothstep(-112.,156.,run));
  vec4 eddy=noiseAt(current/vec2(382.,805.));
  vec4 flow=noiseAt((current+eddy.xy*44.)/vec2(720.,2150.));
  float silt=smoothstep(-.27,.34,flow.x+.35*flow.y+.19*eddy.z-.000085*p.y-.06+.48*gyre.y);
  if(place>.5 && place<3.5){
    float suspended=.13*silt;
    bottom=vec3(.42,.384,.29);
    deep=mix(vec3(.053,.151,.142),vec3(.52,.46,.32),suspended*(1.-smoothstep(2.1,2.9,place)));
    absorb=vec3(1.47,1.05,1.22);
  }
  if(place>.5 && place<2.5){
    vec4 algae=noiseAt((p-drift+gyre.xy*514.+144.*n.yx)/1643.);
    float front=smoothstep(-.012,.012,algae.z+.13*eddy.y+.14*n.z-.00013*p.x);
    float bloom=smoothstep(.03,.38,eddy.w*.25+algae.w)*front;
    deep=mix(deep,vec3(.315,.41,.162),bloom*.35*(1.-smoothstep(786.,2340.,run)));
    deep*=.89+.14*front;
  }
  if(place>.5 && place<1.5){
    vec4 catchRegion=noiseAt(p/12417.+vec2(.127*place,.367));
    vec2 throat=tidalUV(p,n,f,catchRegion);
    // Backtrace ebb flow through the same cross section used by the
    // spill tree. Each active outlet injects its own suspended load.
    float travel=max(0.,-throat.y-208.);
    // Resolve the local shelf current separately from the ebb. Jets
    // spread faster across the sheltered shallows and turn offshore.
    vec4 shelfFlow=noiseAt((p-drift+88.*eddy.yw)/vec2(2177.,1620.));
    float coastal=smoothstep(.0,376.,travel);
    float shallowFan=smoothstep(-.24,.23,shelfFlow.w+.53*catchRegion.w);
    float spread=1.+(.003+.007*shallowFan)*travel;
    float turn=.13+.63*coastal+.96*shelfFlow.x+.21*flow.x;
    float inletX=throat.x+travel*turn+59.*eddy.z*coastal;
    float delivery=0.;
    if(travel>0. && travel<2400.){
      // Integrate a widening kernel at each source. Sparse samples
      // across the shelf otherwise skip over narrow mouths.
      for(int k=0;k<3;k++){
        float sourceX=mix(-826.,-14.,step(.5,float(k)))+724.*step(1.5,float(k));
        float flowDepth=max(.0,basin(vec2(sourceX,-210.)).r-.25);
        // Recover the upstream momentum from the first inland
        // cross-section. Off-centre channels turn as the jet expands.
        float leftBank=basin(vec2(sourceX-28.,-168.)).r;
        float rightBank=basin(vec2(sourceX+28.,-168.)).r;
        float axisShift=(rightBank-leftBank)*.91;
        float width=sat(leftBank+rightBank-.29);
        // Dilute the jet as its cross section grows. A flood-tide
        // countercurrent cuts a clear filament into its slower flank.
        float radius=(24.+45.*flowDepth)*spread*(.64+.63*width);
        float lateral=(inletX-sourceX+axisShift*travel*(1.-.55*coastal))/radius;
        float entrainment=smoothstep(.22,1.3,abs(lateral));
        float jet=exp(-lateral*lateral*(1.+.82*eddy.y));
        float fringe=exp(-abs(lateral)*.73)*entrainment*(.42+.77*flow.z);
        float shear=lateral+.64+.51*shelfFlow.y+.23*eddy.w;
        float intrusion=exp(-19.*shear*shear)*smoothstep(15.,131.,travel);
        float dilution=1./sqrt(.81+.19*spread);
        delivery+=flowDepth*(jet+fringe)*mix(1.57,2.95,width)*dilution*(1.-.81*intrusion);
      }
    }
    float ebbLoad=sat(delivery*.49+.21*eddy.w+.16*flow.w)*exp(-travel*(.0011+.002*shallowFan));
    float boundary=smoothstep(.36-.14*sat(footprint*.13),.41+.14*sat(footprint*.13),ebbLoad+.18*shelfFlow.z);
    ebbLoad=mix(ebbLoad,boundary,.24*coastal);
    vec3 tidalSea=mix(vec3(.041,.177,.176),vec3(.598,.487,.302),ebbLoad);
    deep=mix(deep,tidalSea,.87*smoothstep(.0,92.,travel));
    float offset=throat.x;
    float influence=smoothstep(.15,1.3,d)*smoothstep(-295.,-89.,p.y);
    float velocity=.16+.72*smoothstep(.22,2.4,d);
    vec2 ebb=vec2(offset,throat.y+t*velocity);
    vec4 curl=noiseAt(ebb/vec2(171.,462.));
    vec4 ribbons=noiseAt((ebb+curl.xy*9.)/vec2(27.,343.));
    float tidalLoad=smoothstep(-.35,.43,curl.x+.24*ribbons.y+.26*eddy.y);
    vec3 channel=mix(vec3(.043,.194,.201),vec3(.39,.349,.221),.55*tidalLoad);
    deep=mix(deep,channel,influence);
    float deposition=smoothstep(-.34,.26,f.z+.53*g.y+.46*curl.w);
    float inland=smoothstep(-246.,-41.,throat.y);
    float marshLight=smoothstep(-.31,.27,catchRegion.x+curl.w+.31*f.w);
    vec3 fines=mix(vec3(.127,.169,.108),vec3(.277,.254,.146),deposition);
    vec3 silt=mix(vec3(.061,.154,.147),vec3(.226,.331,.274),marshLight);
    bottom=mix(fines,silt,inland);
    // Low-order tributaries hold a deeper optical path through
    // stained water than the clear layer above a coarse mouth bar.
    absorb+=inland*vec3(1.37,.91,.64);
    deep=mix(deep,vec3(.04,.136,.143),inland*(1.-smoothstep(.25,1.4,d)));
    slope+=vec2(ribbons.x,.31*ribbons.w)*.031*influence*velocity;
  }
  vec3 wetGravel=vec3(0.);
  if(place>1.5 && place<2.5){
    // Sand ribbons and gravel runs fan out with the distributaries.
    float station=p.y+48.*n.y;
    float spread=1.+1.72*smoothstep(-430.,380.,-station);
    float lateral=fanPoint(p,n,f).x/spread;
    vec2 stream=vec2(lateral,station);
    vec4 strata=noiseAt(stream/vec2(149.,638.));
    vec4 runnels=noiseAt((stream+strata.xy*12.)/vec2(46.,290.));
    float bedload=smoothstep(-.18,.22,strata.y+.42*runnels.w);
    vec4 suspendedLoad=noiseAt((stream+vec2(6.*strata.x,1.12*t))/vec2(83.,880.));
    vec2 sampleUV=clamp(.5+fanPoint(p,n,f)/2048.,vec2(.001),vec2(.999));
    vec4 carried=transportAt(sampleUV);
    float milk=smoothstep(.54,.94,carried.x+.19*suspendedLoad.y+.12*runnels.x);
    bedload=mix(bedload,1.-carried.w,.38*carried.z);
    if(footprint<1.8 && d>0.){
      // Two finite backtraces crossfade to avoid unbounded shearing
      // between adjacent currents. Each resets only at zero weight.
      vec2 discharge=vec2(.31+(carried.y-.5)*2.9,-1.)*(.46+carried.z);
      float cycle=fract(t/9.);
      vec2 fine=p+1.9*g.xy;
      vec4 a=noiseAt((fine-9.*cycle*discharge)/vec2(26.,55.));
      vec4 b=noiseAt((fine-9.*fract(cycle+.5)*discharge)/vec2(26.,55.));
      vec4 boil=mix(b,a,1.-abs(2.*cycle-1.));
      float clarity=(1.-smoothstep(.19,1.8,footprint))*smoothstep(.1,1.17,d);
      milk=sat(milk+clarity*(.56*boil.w+.32*boil.x));
      slope+=clarity*carried.z*(.07*boil.xy+.81*chop);
    }
    // Gravel splits the approaching thread. Two shear layers draw
    // fines back together in the lee of the emergent head.
    vec2 local=p-vec2(105.,37.);
    float downstream=22.-local.y;
    float width=4.+8.*smoothstep(-9.,14.,downstream)-5.*smoothstep(27.,86.,downstream);
    float across=local.x+.39*local.y+4.*n.z+3.4*f.w+3.9*sin(local.y*.16);
    float shear=abs(across)-width;
    float reach=smoothstep(-26.,3.,downstream)*(1.-smoothstep(49.,101.,downstream));
    float layer=exp(-abs(shear)*.22)*reach*smoothstep(.03,.46,d);
    vec4 curls=noiseAt(vec2(shear+.67*g.w,downstream-t*1.3)/vec2(26.,73.));
    milk=mix(milk,.72+.45*curls.z,layer*.73);
    slope+=layer*(.048*curls.xy+.89*chop);
    // Sample the submerged extensions of the actual distributaries.
    // Spread their load across the shelf with distance and cross-current.
    float travel=max(0.,-p.y-308.);
    float offshore=smoothstep(.0,328.,travel);
    // Backtrace the expanding outflow to the mouth. The coastal
    // current bends the tips westward and entrains clear shelf water.
    float stationY=p.y+travel;
    vec2 mouthUV=fanPoint(vec2(p.x,stationY),n,f);
    vec2 plumeUV=p-drift+73.*eddy.zw;
    vec4 mixingLayer=noiseAt(plumeUV/vec2(855.,628.));
    float sweep=travel*(.59*offshore+.28*mixingLayer.x+.11*eddy.w);
    vec2 trace=mouthUV+vec2(sweep,0.);
    float transport=0.;
    for(int j=-3;j<=3;j++){
      float stepX=float(j)*(2.+.16*travel);
      transport+=max(0.,basin(trace+vec2(stepX,0.)).g-.19)*(1.-.21*abs(float(j)));
    }
    float cloudLoad=sat(transport*.89+.24*mixingLayer.w+.12*flow.w);
    float mixing=smoothstep(.02,.74,cloudLoad)*exp(-travel*.0026);
    float river=1.-smoothstep(262.,459.,-p.y);
    bottom=mix(vec3(.298,.38,.319),vec3(.846,.681,.391),bedload);
    // Continue the same clast mix below the wetted perimeter.
    float sorting=smoothstep(-.28,.29,strata.w+.69*runnels.y+.26*g.x);
    wetGravel=mix(vec3(.436,.43,.359),vec3(.683,.599,.423),sorting);
    bottom=mix(wetGravel,bottom,smoothstep(.03,1.24,d));
    vec3 clear=mix(vec3(.024,.218,.268),vec3(.064,.373,.387),river+.22*eddy.y);
    deep=mix(clear,vec3(.736,.51,.233),mix(mixing,.56*milk,river));
    absorb=vec3(1.35,1.14,1.26);
  }
  if(place>2.5 && place<3.5){
    vec4 activeBed=riverHistory(p,n,f);
    // Backtrace in world metres. Cross-fade two short integrations to
    // avoid stretching parcels indefinitely around the apex.
    vec2 axis=normalize(vec2(p.y,-max(1.,p.x)));
    vec2 current=axis*(.54+.81*smoothstep(.2,4.,d))+.32*n.zw;
    float cycle=fract(t/76.);
    vec2 bend=p+39.*n.zw+8.*f.xy;
    vec2 a=bend-current*(76.*(cycle-.5));
    vec2 b=bend-current*(76.*(fract(cycle+.5)-.5));
    vec4 strand=mix(noiseAt(a/628.),noiseAt(b/628.),abs(2.*cycle-1.));
    float shoaling=(1.-smoothstep(.0,3.8,d))*(1.-smoothstep(.107,.165,activeBed.w));
    float suspension=(.13+.19*shoaling)*smoothstep(-.28,.34,strand.y+.36*strand.z);
    float relic=smoothstep(.219,.33,activeBed.w);
    suspension=mix(suspension,.06+.09*n.w,relic);
    deep=mix(vec3(.061,.208,.184),vec3(.554,.467,.298),suspension);
    vec4 bedforms=noiseAt(bend/159.);
    float gravel=smoothstep(-.25,.25,bedforms.x+.33*g.z);
    bottom=mix(vec3(.235,.228,.175),mix(vec3(.497,.433,.309),vec3(.739,.653,.475),gravel),shoaling);
    deep=mix(deep,vec3(.06,.194,.16),relic);
    bottom=mix(bottom,vec3(.135,.257,.19)+.087*f.z,relic);
    absorb=vec3(.94,.74,.83)+relic*.68;
  }
  if(place>3.5){
    vec4 region=noiseAt(p/12417.+vec2(.127*place,.367));
    vec2 pans=saltPans(p+67.*n.xy+5.*f.xy+smoothstep(530.,2650.,length(p))*region.xy*1240.,n);
    float brine=smoothstep(-5.,5.,pans.x-pans.y);
    deep=mix(vec3(.021,.076,.048),vec3(.525,.235,.148),brine);
    bottom=mix(vec3(.314,.394,.195),vec3(.94,.73,.47),brine);
    absorb=vec3(1.45,.82,1.18);
    float edge=1.-smoothstep(.0,3.8,d);
    vec4 mat=noiseAt((p+f.yz*3.)/vec2(91.,126.));
    bottom=mix(bottom,vec3(.764,.745,.465),edge*smoothstep(-.13,.37,mat.w+n.x));
    vec2 saltFlow=p+61.*n.xy-vec2(.17,.04)*t;
    vec4 brackish=noiseAt(saltFlow/vec2(744.,452.));
    float dense=smoothstep(-.26,.24,brackish.w+.63*brackish.y);
    deep=mix(deep,mix(vec3(.348,.128,.097),vec3(.853,.457,.29),dense),.56*brine);
    // A low-density tongue descends from the northern sill. Its
    // widening edge rolls around the submerged spur west of the throat.
    float travel=205.-p.y;
    float width=12.+.19*max(0.,travel);
    float jet=p.x-112.+.44*travel+38.*sin(.017*travel)+73.*n.x;
    vec4 shear=noiseAt(vec2(jet+14.*f.x,travel-.63*t)/vec2(128.,491.));
    float front=abs(jet+width*(.69*shear.x+.18*f.y))/width;
    float reach=smoothstep(-62.,25.,travel)*(1.-smoothstep(185.,479.,travel));
    float lensCover=(1.-smoothstep(.46,1.14,front))*reach*(1.-brine);
    float pigment=smoothstep(-.16,.27,shear.z+.29*f.x);
    vec3 bloom=mix(vec3(.067,.234,.149),vec3(.392,.534,.142),pigment);
    deep=mix(deep,bloom,lensCover*.61);
    bottom=mix(bottom,bloom,lensCover*.46);
    absorb+=vec3(.13,.41,.19)*(1.-brine);
    // A shallow dense layer settles along the floor. Tilt its upper
    // surface toward the downwind end of each isolated basin.
    float chemocline=2.14+.0021*p.x+.58*brackish.w+.13*mat.y;
    float lower=smoothstep(.04,2.4,d-chemocline);
    vec3 concentrate=mix(vec3(.006,.021,.029),vec3(.438,.173,.104),brine);
    deep=mix(deep,concentrate,.86*lower*(1.-.91*lensCover));
    vec4 brineEddy=noiseAt((saltFlow+47.*brackish.zw)/vec2(217.,598.));
    float suspension=smoothstep(-.07,.22,brineEddy.w+.65*brackish.y);
    float lens=exp(-abs(d-chemocline)*1.47)*suspension;
    deep=mix(deep,mix(vec3(.259,.437,.159),vec3(.974,.638,.341),brine),.43*lens);
  }
  vec3 water=mix(deep,bottom,exp(-absorb*opticalDepth));
  vec4 gust=noiseAt((p-vec2(2.1,.71)*t)/426.);
  slope*=.91+.66*gust.x;
  vec4 ripples=noiseAt((windSpace-vec2(.34,.08)*t)/vec2(1.7,4.9));
  slope+=shelter*(1.-smoothstep(.01,.27,footprint))*(.026+.059*wind)*(ripples.x*axis+ripples.y*crosswind);
  // Reorient a second short spectral band in the moving frame of
  // the current. A fixed drift avoids stretching the field over time.
  if(span<.54){
    float river=smoothstep(.5,1.8,place)*(1.-smoothstep(3.,4.,place));
    float stream=smoothstep(.3,2.4,d)*river;
    vec2 flowAxis=normalize(mix(vec2(.29,-1.),vec2(1.,.18),smoothstep(2.,3.,place)));
    vec2 parcel=p-t*.53*river*flowAxis;
    vec2 lee=normalize(mix(axis,flowAxis,.64*river)+vec2(.17,.13));
    vec2 transverse=vec2(-lee.y,lee.x);
    vec2 packet=vec2(dot(parcel,lee),dot(parcel,transverse))+.64*f.xy+.23*g.yx;
    vec2 facets=wave(packet/vec2(3.76,5.48),t/4.5,1.).xy;
    float strength=shelter*(.51+.98*wind+.51*stream)*(.86+.67*gust.y);
    slope+=strength*(facets.x*lee+facets.y*transverse)*(1.-smoothstep(.06,.54,span));
  }
  float detailWeight=.16+.84*glancing;
  slope=mix(slope,slope*detailWeight,smoothstep(.0,.97,1.+ray.z));
  vec3 normal=normalize(vec3(-slope,1.));
  vec3 refl=reflect(ray,normal);
  // A grazing pixel spans many short ripples. Use the long wave
  // slope for the bank lookup and retain short facets for glitter.
  float meanWeight=smoothstep(.045,.76,span);
  vec2 meanSlope=mix(slope,.36*fetch*(axis*swell.x+crosswind*swell.y)*glancing,meanWeight);
  vec3 mirrorRay=reflect(ray,normalize(vec3(-meanSlope,1.)));
  float fresnel=.022+.91*pow(1.-sat(dot(-ray,normal)),5.);
  float group=smoothstep(-.24,.36,n.w+.58*f.z+.18*sin(.027*p.x+.019*p.y));
  water+=vec3(.005,.009,.007)*(cos(phase)+.54*cos(phase*1.31+f.y+3.*n.x))*(1.-shadow)*(1.-resolved)*group*marine*shoal;
  if(place<.5){
    // Outgoing cylindrical wave from the end of the breakwater.
    float radius=length(tip);
    float around=.183*radius-t*1.05+1.23*n.w+.37*f.y;
    float envelope=exp(-radius*.009)*(1.-smoothstep(10.,86.,-tip.y));
    float primary=cos(phase)*(1.-shadow);
    float scattered=cos(around)*(.38+.62*shadow);
    water+=vec3(.043,.061,.055)*envelope*(primary+scattered);
  }
  vec3 radiance=mix(vec3(.79,.86,.89),vec3(.23,.48,.68),sat(refl.z));
  if(cam.z<80. && refl.z>.0){
    vec3 clouds=cloudSky(radiance,vec3(p,0.),refl,sun,t,place);
    radiance=mix(radiance,clouds,.77*(1.-smoothstep(42.,80.,cam.z)));
  }
  // Test the reflected ray against the same polar profile. At each
  // range account for its offset from the observer after the bounce.
  if(cam.z<80. && ray.z>-.35 && abs(mirrorRay.z)<.38){
    float along=length(ray.xy)*dist;
    vec2 side=vec2(ray.y,-ray.x)/length(ray.xy);
    float lateral=dot(mirrorRay.xy,side);
    float startAngle=asin(clamp(localRay.x/length(localRay.xy),-1.,1.));
    float fade=smoothstep(-.35,-.18,ray.z)*(1.-smoothstep(42.,80.,cam.z));
    // Subtract the horizontal distance to the bounce from each
    // terrain range before tracing the outgoing, roughened ray.
    vec3 reflected=vec3(mirrorRay.xy,abs(mirrorRay.z));
    vec3 distant=farBanks(radiance,vec3(p,0.),reflected,place,along,.008+.021*meanWeight);
    radiance=mix(radiance,distant,fade);
    vec3 clearSky=radiance;
    if(place<.5){
      vec2 direction=normalize(mirrorRay.xy);
      vec2 mark=vec2(-332.,-196.)-p;
      float travel=dot(mark,direction);
      float across=dot(mark,vec2(direction.y,-direction.x));
      float level=abs(mirrorRay.z)*travel/length(mirrorRay.xy);
      if(travel>0. && travel<360. && abs(across)<9.){
        float blur=.12+travel*(.009+.037*meanWeight);
        float edge=max(abs(across)-1.21,max(2.73-level,level-9.12));
        float hit=1.-smoothstep(-blur,blur,edge);
        vec3 markColour=beaconPaint(level,clamp(across,-1.,1.),blur);
        radiance=mix(radiance,markColour,hit*fade*min(1.,1.61/blur));
      }
    }
    for(int k=47;k>=0;k-=2){
      float row=float(k)+.5;
      float radius=bankRange(row);
      float travel=radius-along;
      if(travel>0.){
        float offset=lateral*travel/radius;
        float u=.5+(startAngle+offset)/3.14159265;
        vec4 mirror=readBank(vec2(u,row/48.));
        float thickness=mirror.w*mirror.w*36.;
        float height=abs(mirrorRay.z)*travel;
        float blur=.23+travel*(.029+.067*meanWeight);
        float hit=smoothstep(.04,.66,thickness)*(1.-smoothstep(thickness-blur,thickness+blur,height));
        radiance=mix(radiance,mirror.xyz,hit*fade);
      }
    }
    radiance=mix(radiance,clearSky,.09+.26*meanWeight);
  }
  water=mix(water,radiance,fresnel);
  float cloud=cloudCover(p+sun.xy*1080./sun.z,t,place);
  float daylight=1.-.48*cloud;
  float shine=sat(dot(refl,sun));
  // Approximate the solar lobe by a Gaussian in angle. Add variance
  // from unresolved ripples and preserve its integral as it widens.
  float sharpness=1536.-890.*fetch;
  float lost=smoothstep(.018,.54,span);
  float variance=lost*(.002+.004*wind)*shelter+.007*(1.-glancing);
  float peak=1./(1.+sharpness*variance);
  float flash=pow(shine,sharpness*peak)*peak*resolved;
  water+=vec3(1.,.94,.76)*daylight*((1.48+1.35*lost)*flash+pow(shine,72.)*.1);
  // Patch-scale glints remain coherent as short waves disappear
  // beneath a pixel. Integrate their contrast into the broad lobe.
  vec4 sparkle=noiseAt((p-vec2(1.38,.54)*t+4.*gust.xy)/52.);
  float flecks=smoothstep(.15,.43,sparkle.y+.36*gust.w);
  float glints=smoothstep(.18,1.,footprint)*(1.-smoothstep(2.,6.,footprint));
  water+=vec3(1.,.945,.81)*daylight*glints*pow(shine,36.)*(.018+.25*flecks);
  float foam=0.;
  vec2 vessel=vec2(10000.);
  if(place<.5){
    float wash=1.-smoothstep(.1,2.25,d);
    vec2 running=p+vec2(-2.2,.83)*t;
    vec4 packet=noiseAt((running+31.*n.zw)/vec2(306.,172.));
    float peel=1.38*packet.x+.51*sin(.019*p.x-.23*t+2.*n.w);
    // Cross-swell groups interrupt successive fronts at different
    // positions. Stretch residual foam in the shore-normal current.
    vec2 radial=normalize(cape+vec2(.001));
    vec2 alongshore=vec2(-radial.y,radial.x);
    vec4 sets=noiseAt((running+23.*n.zw)/vec2(361.,219.));
    float crossSea=sin(dot(p,vec2(.043,.061))+.71*t+2.4*sets.y);
    float rupture=smoothstep(-.21,.19,sets.x+.67*packet.w+.23*crossSea);
    float impactPhase=phase+.89*crossSea+2.1*sets.z+peel+1.6*n.y+.54*f.w+.27*ledge+.57*sin(.093*arc+.007*p.x+t*.72);
    float age=fract(impactPhase*.159155);
    vec2 advance=radial;
    // Oscillatory runup and backwash meet continuously at phase zero.
    vec2 driftUV=p-advance*(3.4*cos(impactPhase))+vec2(-1.23,1.07)*t;
    float lace=noiseAt((driftUV+5.*f.xy)/46.).w;
    float pores=noiseAt(driftUV/9.3).w;
    float breakerDepth=d-.84*packet.w-.48*f.y;
    float breaking=smoothstep(.15,.83,d)*(1.-smoothstep(2.4,6.8,breakerDepth));
    float spill=smoothstep(-.34,.13,packet.z+.42*lace+.18*f.w);
    float crest=1.-smoothstep(.018,.089,abs(age-.11));
    float decay=smoothstep(.07,.16,age)*exp(-4.1*max(0.,age-.16))*(1.-smoothstep(.69,.99,age));
    float aeration=smoothstep(-.23,.25,lace+.53*pores+.24*f.w);
    float power=mix(.095,.93,cliff)*(.57+.51*group)*sat(exposed)*(1.-.94*shadow);
    vec2 residue=driftUV+5.*f.xy+radial*(2.3*sin(impactPhase));
    vec2 trailUV=vec2(dot(residue,radial),dot(residue,alongshore));
    float streak=smoothstep(-.19,.26,noiseAt(trailUV/vec2(123.,29.)).z+.46*lace);
    float remnant=decay*streak*(.32+.71*aeration+.38*spill);
    float lip=crest*(.24+.54*spill+.31*aeration);
    foam=power*breaking*(lip*(.06+1.22*rupture)+remnant*(.48+.92*rupture));
    foam+=wash*(.19+.57*aeration+.12*pores)*(.14+.86*sat(exposed));
    // Entrained foam drains in the lee of exposed ledges. Combine
    // overlapping layers as coverage so the rock can show through.
    float backwash=noiseAt((driftUV+9.*f.xy)/vec2(23.,71.)).w;
    float drainage=smoothstep(-.19,.25,backwash+.41*pores);
    float rockWash=stone*(wash+.32*breaking)*(.21+.69*aeration)*(.79+.21*cos(impactPhase));
    float covered=1.-exp(-1.27*(foam+rockWash));
    float shelterRock=smoothstep(.03,.44,ledge)*(1.-smoothstep(.24,1.42,d));
    float openCells=mix(drainage,.46,smoothstep(.38,2.44,footprint));
    foam=mix(foam+rockWash,covered*(.81+.39*openCells)*(1.-.62*shelterRock),cliff);
    // Subsurface bubbles outlive the crest. Carry their scattered
    // light under the draining foam before compositing surface froth.
    float bubbles=power*exp(-abs(breakerDepth-2.8)*.48)*(.49+.38*decay+.39*backwash);
    water=mix(water,vec3(.39,.732,.704),sat(bubbles)*.58);
    // A reflected train meets the incident swell at the rock armour.
    float wallGap=mole(p)-9.;
    if(abs(wallGap)<42.){
      float reflected=phase+.41*wallGap+.31*lace;
      float rebound=sin(reflected)+.57*sin(phase+.8*lace);
      float side=smoothstep(-7.,8.,tip.y-.29*min(0.,tip.x));
      float washWidth=3.9+2.6*rebound+1.6*pores;
      float spray=1.-smoothstep(.0,7.,wallGap-washWidth);
      foam+=spray*(.24+.46*aeration)*(.49+.51*side);
      water+=vec3(.034,.074,.072)*rebound*exp(-abs(wallGap)*.082)*(1.-smoothstep(27.,42.,wallGap));
    }
    vec2 outbound=p-vec2(mod(t*5.2+296.,2600.)-480.,-274.);
    vec2 inbound=vec2(1.,-1.)*(vec2(690.-mod(t*4.1,2400.),525.)-p);
    float returning=step(dot(inbound,inbound),dot(outbound,outbound));
    vessel=mix(outbound,inbound,returning);
    vec2 trail=wake(vessel,mix(5.2,4.1,returning),g.w,footprint);
    foam+=trail.x;
    water+=trail.y*vec3(.62,.95,1.);
  }
  vec3 land=mix(sand*.68,sand,smoothstep(.05,.95,-d));
  land=mix(land,vec3(.285,.256,.214)+.22*g.y,stone*(1.-smoothstep(1.,4.,-d)));
  float trees=smoothstep(.92,2.6,-d+1.9*n.z+f.x+g.x);
  land=mix(land,mix(vec3(.102,.183,.092),vec3(.41,.428,.228),sat(.38+n.w+f.y)),trees);
  if(place>.5 && place<3.5){
    float marsh=smoothstep(.04,.74,-d+.49*f.w+.53*n.z);
    float mud=smoothstep(.15,.55,-d+.68*n.y+.37*f.y);
    vec3 reed=mix(vec3(.115,.21,.139),vec3(.39,.357,.236),sat(.29+1.25*n.x+.54*f.y));
    land=mix(vec3(.32,.288,.234),reed,marsh);
    land=mix(land,mix(vec3(.455,.432,.362),vec3(.195,.29,.198),mud),.43*(1.-smoothstep(2.,2.8,place)));
    land*=1.+.18*noiseAt(p/6.4).w*(1.-smoothstep(.4,3.,footprint));
  }
  if(place>.5 && place<1.5){
    vec4 tuft=noiseAt((p+f.xy*1.6)/vec2(12.,17.));
    tuft*=1.-smoothstep(.15,2.4,footprint);
    vec4 patchwork=noiseAt((p+113.*n.xy+13.*f.zw)/vec2(549.,383.));
    float lush=smoothstep(.12,1.12,-d+patchwork.z+.14*f.y);
    float dormant=smoothstep(-.17,.29,patchwork.x+.49*n.z+.17*g.z);
    vec3 canopyTone=mix(vec3(.148,.251,.139),vec3(.361,.352,.22),dormant);
    land=mix(land,canopyTone*(.92+.48*patchwork.w+.32*tuft.w),.63*lush);
    float resolvedTuft=1.-smoothstep(.17,1.8,mix(footprint,min(span,3.),.53));
    float clump=tussocks(p,f)*resolvedTuft;
    float lee=tussocks(p+sun.xy*1.7,f)*resolvedTuft;
    // A clump can obscure the ground behind it. Project the top
    // and middle of the rush bed along the local viewing direction.
    float overhang=0.;
    if(d<.32 && resolvedTuft>.0 && ray.z>-.92){
      vec2 parallax=ray.xy*(.83/max(.21,-ray.z));
      float upper=tussocks(p-parallax,f);
      float middle=tussocks(p-.49*parallax,f);
      overhang=max(smoothstep(.57,.98,upper),smoothstep(.36,.84,middle));
      overhang*=resolvedTuft*(1.-smoothstep(.03,.32,d));
    }
    float highWater=-d+.12*f.y+.09*tuft.w+.14*clump;
    float mouth=1.-smoothstep(68.,226.,abs(p.y+210.+105.*n.z));
    float wetMeadow=smoothstep(.15,.55,highWater)*(1.-smoothstep(.65,1.04,highWater));
    float pasture=smoothstep(-.17,.23,patchwork.y+.54*n.w+.26*f.w);
    float wrack=1.-smoothstep(.018,.056,abs(highWater-.13));

    float reeds=smoothstep(-.19,.13,tuft.y+f.w+.67*n.x);
    vec3 stems=mix(vec3(.217,.25,.124),vec3(.398,.374,.219),reeds);
    stems*=.84+.71*tuft.w+.32*g.z;
    vec3 mud=mix(vec3(.44,.401,.316),vec3(.314,.246,.174),smoothstep(.0,.32,highWater));
    float mudFlat=(1.-smoothstep(.12,.43,highWater+.12*patchwork.x))*(1.-.52*smoothstep(.35,2.1,footprint));
    vec3 pioneer=mix(vec3(.363,.304,.172),vec3(.157,.271,.134),smoothstep(.21,.56,highWater));
    land=mix(mix(pioneer,land,smoothstep(.39,.83,highWater)),mud,mudFlat);
    vec3 sod=mix(vec3(.135,.226,.121),vec3(.268,.269,.142),dormant);
    land=mix(land,sod,(1.-mouth)*.69*(1.-smoothstep(.15,.55,highWater)));
    vec3 rushBed=mix(vec3(.203,.327,.137),vec3(.462,.398,.194),pasture);
    land=mix(land,rushBed,wetMeadow*(1.-mouth)*.63);
    land*=1.-.18*wrack*mouth;
    water=mix(water,mud,.28*mouth*(1.-smoothstep(.04,.31,d)));
    float fringe=1.-smoothstep(.15,.83,abs(d));
    float shade=fringe*max(0.,lee-clump);
    land=mix(land,stems*(.79+.55*clump),fringe*clump)*(1.-.51*shade);
    land=mix(land,canopyTone*(.97+.39*patchwork.w),smoothstep(4.,13.,footprint)*.88);
    water=mix(water,stems,clump*(1.-smoothstep(.0,.17,d)))*(1.-.46*shade);
    vec3 blades=stems*(.79+.41*tuft.x+.24*overhang);
    land=mix(land,blades,overhang*.69);
    water=mix(water,blades,overhang*.63);
  }
  if(place>1.5 && place<2.5){

    float gravel=1.-smoothstep(.09,.96,-d+.56*n.z+.17*f.w);

    vec2 wash=fanPoint(p,n,f);
    vec4 driftLines=noiseAt((wash+6.*f.zw)/vec2(37.,312.));
    vec4 coarse=noiseAt((wash+4.5*g.xw)/vec2(11.,79.));
    float ridge=driftLines.z+.43*coarse.x*(1.-smoothstep(.4,2.,footprint));
    float litter=1.-smoothstep(.01,.069,abs(ridge-.12));
    vec3 dry=vec3(.594,.493,.351)*(1.+.32*ridge);
    vec3 pebbles=mix(wetGravel,dry,smoothstep(.07,.87,-d+.34*ridge));
    pebbles*=1.-.26*litter*(1.-smoothstep(.15,.83,footprint));
    float damp=smoothstep(265.,529.,abs(wash.x))*(1.-smoothstep(.72,1.54,-d));
    vec3 willow=mix(vec3(.214,.297,.133),vec3(.417,.35,.209),sat(.42+n.z+f.x));
    land=mix(land,willow,damp);
    if(footprint<.43 && abs(d)<1.8){
      pebbles=filteredGravel(pebbles,p,-d,footprint,ray.xy,ray.z);
    }
    land=mix(land,pebbles,max(gravel,1.-smoothstep(.0,.49,-d)));
  }
  if(place>2.5 && place<3.5){
    // The alpha byte changes semantics at a cutoff. Suppress false
    // scrolls where the footprint straddles two migration epochs.
    vec2 sampleStep=vec2(max(.84,footprint*.57),0.);
    float age=riverHistory(p,n,f).w;
    vec2 westEast=vec2(riverHistory(p-sampleStep,n,f).w,riverHistory(p+sampleStep,n,f).w);
    vec2 southNorth=vec2(riverHistory(p-sampleStep.yx,n,f).w,riverHistory(p+sampleStep.yx,n,f).w);
    float variation=max(abs(westEast.x-westEast.y),abs(southNorth.x-southNorth.y));
    float continuous=1.-smoothstep(.007,.032,variation);
    age=mix(age,.25*(westEast.x+westEast.y+southNorth.x+southNorth.y),.65*continuous);

    float oldBelt=smoothstep(.243,.292,age)*(1.-smoothstep(.72,.86,age));
    float drained=smoothstep(.53,1.31,-d+.15*f.z);
    float scrub=smoothstep(.26,.64,age+.29*f.x);
    float wet=smoothstep(.03,.41,age)*(1.-smoothstep(.14,.46,-d));
    land=mix(land,mix(vec3(.179,.128,.097),vec3(.275,.319,.118),sat(.37+f.z+n.x)),wet);
    land=mix(land,mix(vec3(.384,.302,.211),vec3(.143,.255,.087),scrub),.32*smoothstep(.25,.39,age));
    // Ridge crests dry before the neighbouring swale. Preserve the
    // old arcs through the succession from sedge to open woodland.
    vec3 sedge=mix(vec3(.132,.184,.103),vec3(.439,.368,.202),drained);
    float grass=smoothstep(-.28,.25,n.z+.69*f.z+.17);
    land=mix(land,sedge*(.94+.23*f.y+.22*g.w),oldBelt*(.36+.44*grass));
    float bar=continuous*smoothstep(.004,.016,age)*(1.-smoothstep(.079,.121,age));
    float scroll=sin(284.*age+1.31*f.y+3.1*n.x+1.37*n.z);
    float swale=smoothstep(.25,.82,scroll+.39*f.z);
    vec3 alluvium=mix(vec3(.71,.638,.48),vec3(.44,.381,.264),swale);
    float bench=1.-smoothstep(.43,1.34,-d+1.34*n.z+.48*f.w+.25*swale);
    land=mix(land,alluvium*(.89+.14*g.z+.13*f.w),bar*bench);
    float bluff=continuous*smoothstep(.151,.178,age)*(1.-smoothstep(.227,.244,age));
    land=mix(land,vec3(.268,.193,.129)+.084*f.w,bluff*bench*smoothstep(-.21,.17,f.x+n.w));
    // Stranded trunks and root forks. Filter their coverage across
    // the pixel and displace the ground shadow away from the sun.
    if(footprint<2. && bar>0. && abs(d)<1.6){
      vec2 cell=floor(p/18.);
      vec4 seed=noiseAt(cell*.173);
      vec2 local=p-18.*(cell+.5)-6.*seed.xy;
      float angle=seed.z*3.9;
      vec2 limb=vec2(cos(angle),sin(angle))*(3.52+2.4*seed.w);
      vec2 fork=.78*limb+.57*vec2(-limb.y,limb.x);
      float trunk=min(line(local,-limb,limb),line(local,.23*limb,fork)+.11);
      float width=max(.093,.64*footprint);
      float lodged=bar*bench*smoothstep(-.08,.12,seed.y+.42*f.z)*(1.-smoothstep(1.,2.,footprint));
      float trunkShadow=line(local+.65*sun.xy,-limb,limb);
      land*=1.-.72*lodged*(1.-smoothstep(.22,.37+width,trunkShadow));
      float bark=1.-smoothstep(.21-width,.21+width,trunk);
      land=mix(land,vec3(.34,.227,.139)+.19*seed.z,bark*lodged*min(1.,.32/width));
    }
  }
  if(place>3.5){
    float rim=-d+.38*f.y+.14*g.z+1.45*n.w;
    float drainage=abs(n.y+.12*f.x+.025*g.w);
    float terrace=rim+6.*n.x+1.3*f.w+6.*n.z;
    float fan=smoothstep(.015,.115,drainage)*smoothstep(-52.,552.,-p.x+365.*n.w);
    float evaporite=smoothstep(-.27,.14,n.y+.49*n.z+.34*f.w);
    float crust=smoothstep(.15,.63,rim)*(1.-smoothstep(1.7,5.+8.*evaporite,terrace));
    crust*=.31+.69*evaporite;
    // Two former high stands. The older shelf retains dark fines,
    // interrupted where runoff breaks through its raised rim.
    float strand=rim+2.6*fan+.76*noiseAt(p/286.).y;
    float seam=min(abs(strand-3.7),abs(strand-8.3));
    float pond=1.-smoothstep(.24,1.96,abs(strand-5.3));
    float apron=1.-smoothstep(5.,16.,terrace);
    land=mix(vec3(.396,.341,.235),vec3(.664,.565,.455),smoothstep(.4,2.,rim));
    land=mix(land,vec3(.924,.92,.865),crust*(.88+.12*sin(12.*rim)));
    land=mix(land,vec3(.39,.436,.447),apron*smoothstep(1.,6.,rim)*(.43+.56*n.z));
    vec4 minerals=noiseAt((p+27.*n.xy+f.zw*5.)/vec2(182.,351.));
    float salt=smoothstep(.5,4.,rim)*fan;
    land=mix(land,vec3(.76,.792,.784)+.12*minerals.w,salt);
    if(d<0. && footprint<3.){
      vec2 plate=p+79.*n.zw+8.1*f.zw+1.9*g.xy;
      float crack=saltCracks(plate/13.,.033+.045*footprint);
      float brackish=smoothstep(.12,1.,rim)*(1.-smoothstep(8.,17.,terrace));
      land*=1.-crack*.31*brackish*smoothstep(-.19,.25,minerals.x+f.z+.08)*(1.-smoothstep(.19,3.,footprint));
      land+=vec3(.09,.078,.061)*minerals.y*brackish;
    }
    // Porous salt rafts and wet gypsum collect on exposed ledges.
    vec4 brash=noiseAt((p+4.*f.xy+1.6*g.zw)/vec2(26.,39.));
    float ledges=1.-smoothstep(.19,1.48,abs(d+.56+.31*minerals.w));
    float fineSalt=1.-smoothstep(.17,1.94,footprint);
    float gypsum=smoothstep(-.27,.34,brash.w*fineSalt+.64*f.z+.32*g.z*fineSalt);
    float ridge=ledges*(.37+.63*smoothstep(-.16,.19,minerals.x+.36*f.y));
    vec3 crystals=mix(vec3(.441,.395,.323),vec3(.946,.922,.786),gypsum);
    float scarpShade=smoothstep(.84,1.24,rim)*(1.-smoothstep(1.32,2.4,rim));
    land*=1.-.29*scarpShade*evaporite;
    land=mix(land,crystals,ridge*(.31+.37*fineSalt));
    water=mix(water,crystals,ridge*gypsum*(1.-smoothstep(.02,.29,d)));
    float fines=smoothstep(-.19,.21,minerals.x+.57*n.z+.34*f.w);
    vec3 panMud=mix(vec3(.443,.417,.374),vec3(.632,.556,.422),fines);
    land=mix(land,panMud,pond*(.23+.62*fines)*(1.-.81*fan));
    land*=.98-.22*(1.-smoothstep(.03,.46,seam))*apron*(1.-fan)*fines+.18*n.w;
  }
  if(place<.5){
    float wall=mole(p);
    vec2 joint=p-vec2(-418.,-186.);
    float station=dot(joint,normalize(vec2(86.,-10.)));
    float along=min(0.,dot(joint,normalize(vec2(218.,152.))))+max(0.,station);
    float gap=1.-smoothstep(.0,.032,abs(fract(along/8.5)-.5));
    float cobble=noiseAt(p/6.2).w;
    vec3 armor=vec3(.274,.268,.258)+.28*cobble;
    vec3 paving=vec3(.69,.66,.59)*(1.-.52*gap+.13*cobble);
    float coping=1.-smoothstep(.21,.57,abs(wall-3.4));
    paving+=vec3(.19)*coping;
    land=mix(land,mix(armor,paving,1.-smoothstep(3.6,4.1,wall)),1.-smoothstep(8.,11.,wall+2.7*cobble));
    float beacon=length(tip);
    float beaconShadow=line(tip,vec2(0.),-sun.xy*9.);
    land*=1.-.46*(1.-smoothstep(.7,1.8,beaconShadow));
    land=mix(land,vec3(.87,.86,.75),1.-smoothstep(1.65,2.25,beacon));
    land=mix(land,vec3(.71,.185,.092),1.-smoothstep(.62,1.32,beacon));
    float wetStone=smoothstep(5.3,9.,wall+1.6*cobble+.91*sin(phase));
    land*=1.-.31*wetStone*(1.-smoothstep(10.,14.,wall));
    float capShadow=line(p,vec2(-424.,-189.),vec2(-335.,-200.));
    land*=1.-.31*(1.-smoothstep(.5,2.4,capShadow));
    trees*=smoothstep(9.,14.,wall);
  }
  float bare=cliff*smoothstep(.16,.53,ledgeHeight)*(1.-smoothstep(1.86,3.8,-d));
  float faceLight=sat(dot(reef.yz*2.-vec2(1.),vec2(.78,.62)));
  land=mix(land,vec3(.261,.249,.219)*(.57+.82*faceLight+.53*g.w),bare);
  trees*=1.-bare;
  vec4 climate=noiseAt(p/9820.+vec2(.132*place,.46));
  float climateWeight=smoothstep(530.,1750.,length(p));
  land*=1.+climateWeight*(.46*climate.y+.24*climate.z);
  vec4 leaf=noiseAt(p/vec2(23.,26.));
  vec4 sunward=noiseAt((p+vec2(.73,1.15))/vec2(23.,26.));
  float crown=smoothstep(-.19,.17,leaf.w+.32*g.y);
  float occlusion=smoothstep(-.13,.14,sunward.w+.32*g.y);
  float canopy=1.+(.39*crown-.44*occlusion+.22*leaf.z)*(1.-smoothstep(1.,8.,footprint));
  land*=1.+.15*g.w+.17*f.x+.16*n.y;
  if(place<.5){land*=mix(1.,canopy,max(trees,stone));}
  if(d<-.25 && place<3.5){
    vec4 tree=stand(p,n);
    float cover=woodland(p,place,-d,n,f)*(1.-bare);
    if(place<.5){cover*=smoothstep(10.,17.,mole(p));}
    float visibleTree=1.-smoothstep(1.7,4.6,footprint);
    float mask=cover*mix(.58,smoothstep(.06,.32,tree.x),visibleTree);
    vec3 crownNormal=normalize(vec3(2.*tree.yz-vec2(1.),.67));
    float diffuse=sat(dot(crownNormal,sun));
    vec3 foliage=mix(vec3(.065,.139,.085),vec3(.275,.366,.138),mix(.5,tree.w,visibleTree));
    float filtered=1.-smoothstep(1.5,4.1,footprint);
    foliage*=mix(1.,.56+diffuse+.39*g.w,filtered);
    vec4 caster=stand(p+sun.xy*5.4,n);
    vec4 upper=stand(p+sun.xy*10.8,n);
    float obstruction=max(caster.x-.15,upper.x-.39)-tree.x;
    float shade=cover*visibleTree*smoothstep(-.06,.31,obstruction);
    if(place>2.5){
      // Low sun picks out individual crowns even at survey scale.
      float back=smoothstep(-.41,.56,dot(tree.yz*2.-1.,normalize(sun.xy)));
      foliage*=mix(vec3(.54,.65,.76),vec3(1.16,1.14,1.02),mix(.5,back,filtered));
      land*=1.-.27*cover;
      shade=max(shade,cover*filtered*smoothstep(.04,.44,obstruction));
      mask=max(mask,cover*filtered*smoothstep(.08,.38,tree.x));
    }
    land=mix(land,foliage,mask)*mix(vec3(1.),vec3(.39,.48,.61),shade);
  }
  // Compare occupied height with the sun ray at a footprint-sized step.
  // This includes bare banks, low reed beds and the tops of tree crowns.
  if(d<1.6){
    float strideM=clamp(footprint*2.,3.8,28.);
    vec2 lit=p+normalize(sun.xy)*strideM;
    vec4 litN=noiseAt(lit/2540.+noiseAt(lit/9256.).xy*.39);
    vec4 litF=noiseAt(lit/174.);
    float rise=-bed(lit,place,litN,litF,footprint);
    float wood=1.-smoothstep(3.,4.,place);
    float leafHeight=wood*mix(1.65,7.8,marine);
    float here=max(0.,-d)+leafHeight*smoothstep(.43,1.56,-d+.51*f.x)*(.83+f.w);
    float there=max(0.,rise)+leafHeight*smoothstep(.43,1.56,rise+.51*litF.x)*(.83+litF.w);
    float grade=(here-there)/strideM;
    float shadeAmount=smoothstep(.0,.54,-grade);
    if(place>1.5 && place<2.5){
      float gravelSlope=smoothstep(.05,.81,abs(d));
      grade*=gravelSlope;
      shadeAmount*=gravelSlope;
    }
    land*=1.+.19*clamp(grade*2.,-.8,1.);
    land=mix(land,land*vec3(.54,.65,.76),shadeAmount);
    water*=1.-.31*shadeAmount*(1.-smoothstep(.0,1.6,d));
  }
  float margin=.05;
  if(place>2.5 && place<3.5){
    margin+=min(.31,.137*footprint);
  }
  if(place>.5 && place<1.5){
    // Integrate muddy edges over the visible width of a pixel.
    margin+=min(.49,.169*footprint);
    float wet=smoothstep(-.43,.04,d);
    land=mix(land,mix(vec3(.149,.205,.135),vec3(.386,.327,.234),1.-smoothstep(40.,169.,abs(p.y+210.))),wet*smoothstep(.72,2.4,footprint));
  }
  vec3 col=mix(land,mix(water,vec3(.98),sat(foam*.89)),smoothstep(-margin,margin,d));
  if(place>.5 && place<1.5){
    float distant=smoothstep(2.4,8.,footprint)*(1.-smoothstep(.85,2.1,d));
    float inundation=smoothstep(-.43,1.24,d);
    vec3 canopyMean=mix(vec3(.169,.234,.148),vec3(.31,.279,.184),sat(.42+n.x+n.w));
    col=mix(col,mix(canopyMean,water,inundation),distant*.84);
  }
  if(place<.5 && length(vessel)<12. && d>.2){
    float width=1.83*(1.-smoothstep(.48,6.5,vessel.x));
    float hull=max(abs(vessel.x)-5.8,abs(vessel.y)-width);
    float aa=clamp(footprint*.61,.065,2.);
    float cabin=max(abs(vessel.x+.44)-1.96,abs(vessel.y)-1.15);
    float shade=line(vessel,vec2(-5.3,-1.37),vec2(2.4,-1.37));
    col*=.51+.49*smoothstep(1.71-aa,1.71+aa,shade);
    vec3 deck=mix(vec3(.943,.931,.842),vec3(.081,.172,.181),1.-smoothstep(-aa,aa,cabin));
    col=mix(col,deck,1.-smoothstep(-aa,aa,hull));
  }
  vec3 illumination=mix(vec3(1.05,1.021,.975),vec3(.743,.822,.922),cloud);
  col*=mix(illumination,vec3(1.),fresnel*smoothstep(.0,.35,d));
  if(place>3.5){
    // Compress the brightest mineral faces together to retain hue
    // and variation in unshaded gypsum instead of clipping to white.
    float brightest=max(col.r,max(col.g,col.b));
    float high=max(.0,brightest-.69);
    col*=(min(.69,brightest)+high/(1.+3.45*high))/max(.001,brightest);
  }
  // Lift midtones with a shoulder that retains bright surf and salt.
  float gain=mix(1.19,1.83,smoothstep(.0,1.,place)*(1.-smoothstep(3.,4.,place)));
  col=col*gain/(vec3(1.)+max(col,vec3(0.))*(gain-1.));
  float topView=roof*(1.-smoothstep(-.8,.14,d));
  occlusionWeight*=1.-max(topView,gravelRoof*trust);
  return mix(mix(col,sky,max(smoothstep(3500.,24000.,dist),1.-smoothstep(0.,.021,-ray.z))),bankColor,occlusionWeight);
}
`
