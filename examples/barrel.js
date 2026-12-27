const legacy=new URLSearchParams(location.search).get('cache')?.endsWith('.wbc')
const {startBarrel}=legacy?await import('./barrel-legacy.js'):await import('./barrel-view.js')
await startBarrel()
