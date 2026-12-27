// Minimum travel times from the incoming shoreline. Flood paths wrap
// around dry ridges. Shallow cells slow the leading edge by sqrt(g*d).
export function crestPaths(height, n) {
  const count=n*n
  const queue=new Int32Array(count), slot=queue.slice(), order=queue.slice()
  const arrival=new Float32Array(count)
  let length=0, reached=0, cursor=0, clock=0

  function place(at, cell) {
    queue[at]=cell
    slot[cell]=at
  }
  function relax(cell, time) {
    if(slot[cell]===-2 || arrival[cell]<=time) return
    arrival[cell]=time
    let at=slot[cell]<0?length++:slot[cell]
    while(at>0){
      const parent=(at-1)>>1
      if(arrival[queue[parent]]<=time) break
      place(at,queue[parent])
      at=parent
    }
    place(at,cell)
  }
  function pop() {
    const cell=queue[0], last=queue[--length]
    slot[cell]=-2
    let i=0
    while(2*i+1<length){
      let child=2*i+1
      if(child+1<length && arrival[queue[child+1]]<arrival[queue[child]]) child++
      if(arrival[last]<=arrival[queue[child]]) break
      place(i,queue[child])
      i=child
    }
    if(length) place(i,last)
    return cell
  }
  function start(level,seconds) {
    if(!Number.isFinite(level)||!Number.isFinite(seconds)||seconds<=0)
      throw new RangeError('Expected finite level and positive crossing time')
    slot.fill(-1)
    arrival.fill(Infinity)
    cursor=reached=clock=0
    for(let i=0;i<n;i++) if(height[i]<level) relax(i,0)
    while(length){
      const i=pop()
      order[reached++]=i
      for(let k=0;k<4;k++){
        if((k===0 && i%n===0)||(k===1 && i%n===n-1)) continue
        const j=i+(k===0?-1:k===1?1:k===2?-n:n)
        if(j<0||j>=count||height[j]>=level) continue
        const depth=level-Math.max(height[i],height[j])
        relax(j,arrival[i]+1/Math.sqrt(9.81*depth))
      }
    }
    const scale=seconds/(arrival[order[reached-1]]||1)
    for(let i=0;i<reached;i++) arrival[order[i]]*=scale
  }
  function advance(dt,wet) {
    clock+=dt
    while(cursor<reached && arrival[order[cursor]]<=clock+1e-6) wet(order[cursor++])
  }
  function stop(){ cursor=reached }
  return {start,advance,stop}
}
