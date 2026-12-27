// The secondary solver decrements lifetime after classification, so a
// parcel may remain in the active array for one step after expiry.
export function dropRadius(type,life,variation){
  if(!Number.isFinite(life)||life<=0||!Number.isFinite(variation))return 0
  const h=Math.max(0,Math.min(1,variation))
  return (type===1?.0012+.004*h:.00042+.0027*h*h)*Math.min(1,life*6)
}
