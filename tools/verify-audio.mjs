// Run the actual packaged module in a private OfflineAudioContext. The
// processor must load from the production asset URL with no microphone or
// audio device access, including on a second sample rate.
const check=(ok,message)=>{if(!ok)throw Error(message)}
const rms=(a,b,start=0,end=a[0].length)=>{
  let sum=0
  for(let i=start;i<end;i++)for(let j=0;j<2;j++){
    const v=a[j][i]
    check(Math.abs(v)<=1.0001,'Invalid sample in channel '+j)
    sum+=(v-(b?b[j][i]:0))**2
  }
  return Math.sqrt(sum/(2*(end-start)))
}
function turn(){
  return new Promise(resolve=>{
    const {port1,port2}=new MessageChannel()
    port1.onmessage=()=>{port1.close();port2.close();resolve()}
    port2.postMessage(null)
  })
}
export async function verifyWaterAudio({createWaterSound,renderWaterSound}){
  const report={}
  for(const sampleRate of [44100,48000]){
    const cut=Math.ceil(sampleRate*.12/128)*128,frames=Math.ceil(sampleRate*.6/128)*128
    const time=cut/sampleRate,settings={sampleRate,duration:frames/sampleRate,seed:42}
    const worklet=async event=>{
      const context=new OfflineAudioContext(2,frames,sampleRate)
      const sound=await createWaterSound(context,settings)
      try{
        const suspended=event&&context.suspend(time).then(async()=>{
          sound.disturb(event.disturb,event.pan,event.kind)
          await turn()
          await context.resume()
        })
        const [audio]=await Promise.all([context.startRendering(),suspended])
        check(audio.numberOfChannels===2&&audio.length===frames,'Audio format changed')
        return [audio.getChannelData(0),audio.getChannelData(1)]
      }finally{sound.dispose();sound.dispose();sound.set({gain:.5});sound.disturb(.5,0,'splash')}
    }
    const reference=renderWaterSound(settings),ambient=await worklet()
    const original=rms(ambient),difference=rms(ambient,reference)
    check(original>.001&&difference<1e-4,'Ambient DSP mismatch at '+sampleRate+' Hz, RMS '+difference)
    const events={}
    for(const kind of ['step','jet','break','split','release','splash']){
      const event={time,kind,disturb:.9,pan:.25}
      const expected=renderWaterSound({...settings,events:[event]}),actual=await worklet(event)
      const delta=rms(actual,ambient,cut),ratio=delta/rms(expected,reference,cut)
      const level=rms(actual,null,cut)/rms(expected,null,cut)
      check(rms(actual,ambient,0,cut)<1e-4,kind+' altered samples before the event')
      check(delta>.002&&ratio>.7&&ratio<1.4&&level>.75&&level<1.33,
        JSON.stringify({kind,sampleRate,delta,ratio,level}))
      events[kind]=Number(delta.toFixed(5))
    }
    report[sampleRate]={rms:original,difference,events}
  }
  return report
}
