// Long builds are generators. Each stretch between two yields is a few
// milliseconds of work. Run one at once, or in slices that leave room for the
// frames of a running picture. Nobody watches a hidden page, and its timers
// are slow, so there the work runs through.
export function runThrough(work){
  for(;;){const step=work.next();if(step.done)return step.value}
}
export async function runSliced(work){
  for(;;){
    const step=work.next()
    if(step.done)return step.value
    if(!globalThis.document?.hidden)await new Promise(next=>setTimeout(next))
  }
}
