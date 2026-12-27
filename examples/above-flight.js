// Centres of the rocky shelf, creek mouth, braid island, inner bar and
// mineral divide. The close frames need not share the water-level origin.
const shoreEast=[-778,-114,132,43,113]
const shoreNorth=[-34,-81,116,358,201]
// End bearings and the temporary turn toward each approach landmark.
const eyeEast=[-298,-116,130,-47,-67]
const eyeNorth=[-237,8,10,488,128]
const pitches=[.115,.085,.115,.094,.078]
const bearings=[-.17,-.81,-.74,1.56,.14]
const turns=[-.63,.44,.33,-.57,-.46]
const eastTravel=[73,-34,-32,122,46]
const northTravel=[43,-14,19,-9,73]

// Absolute seconds. Both height and horizontal travel ease at the turnaround.
export function drawFlight(landscape,time,place,view){
  if(view===6){
    const phase=time*Math.PI/50
    return landscape.render(time,place,52*Math.sin(phase),24*Math.sin(2*phase),
      1050-46*(1-Math.cos(phase)),Math.PI/2,.033*Math.sin(phase))
  }
  const north=eyeNorth[place]
  if(view===5)return landscape.render(time,place,shoreEast[place],shoreNorth[place],160,Math.PI/2)
  if(view===4)return landscape.render(time,place,place===0?-376:place===4?86:place===2?130:0,place===0?-169:place===4?178:place===3?369:0,332,Math.PI/2)
  const descent=.5-.5*Math.cos(time*Math.PI/100)
  const height=view===0?1050:view===1?5000*Math.pow(.0004,descent):view===2?50:2
  const u=Math.min(1,Math.sqrt(height/1050))
  const k=u*u*(3-2*u)
  const eyePitch=pitches[place]
  const pitch=eyePitch+(Math.PI/2-eyePitch)*u*(2-u)
  const east=eyeEast[place]
  const pass=place===0&&view===1?Math.exp(-1.6*Math.log(height/376)**2):0
  // Follow each local channel for the last approach. The envelope vanishes
  // smoothly at both ends, preserving the fixed eye and survey framing.
  const approach=view===1?Math.sin(Math.PI*descent)**2*Math.exp(-.145*Math.log(height/16)**2):0
  const dx=eastTravel[place]
  const dy=northTravel[place]
  const x=east*(1-k)+507*pass+dx*approach
  const y=north*(1-k)-131*pass+dy*approach
  const turn=view===1?Math.exp(-.59*Math.log(height/67)**2)*Math.sin(Math.PI*descent)**2:0
  const heading=bearings[place]*(1-k)+turns[place]*turn
  // Orbit the approach target, then settle at the original eye anchor.
  const range=height/Math.tan(pitch)
  const pivot=range*turn
  return landscape.render(time,place,x-pivot*Math.sin(heading),
    y-range+pivot*(1-Math.cos(heading)),height,pitch,heading)
}
