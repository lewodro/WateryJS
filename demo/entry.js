// Only load the render loop needed by this URL.
const request = new URLSearchParams(location.search).get('study')
const scenes = {
  swell: {label:'Offene See',views:{sea:'Dünung',low:'Wasserhöhe',wind:'Windsee',high:'20 m',wide:'150 m',cross:'Durchtauchen',under:'Unter Wasser',up:'Nach oben'},load:()=>import('../tools/swell.js')},
  connected: { label:'Gewässerverbund',views:{fall:'Überlauf',plan:'Gesamt',lower:'Unter dem Zulauf',above:'Zulauf',dive:'Durchtauchen'},load:()=>import('../tools/connected.js') },
  freeze: { label: "Eisrand", views: {"step":"Auftreten","edge":"Bruchkante","top":"Von oben","crystal":"Im Eis","below":"Unter dem Eis","lake":"Frost und Tau"}, load: () => import('./ice/study.js') },
  skiff: { label: "Motorboot", views: {"chase":"Verfolgung","high":"Ufer","top":"Von oben","stern":"Heck"}, load: () => import('./skiff/study.js') },
  offshore: { label: "Arbeitsboot", views: {"beam":"Breitseite","bow":"Bugwelle","water":"Wasserhöhe"}, load: () => import('./offshore/study.js') },
  swash: { label: "Strand", views: {"cove":"Bucht","macro":"Schaumkante","profile":"Flaches Ufer"}, load: () => import('./swash/study.js') },
  lagoon: { label: "Lagune", views: {"reef":"Sandbank","cross":"Durchtauchen","up":"Wasserspiegel"}, load: () => import('./lagoon/study.js') }
}
if (Object.hasOwn(scenes,request)) {
  const panel = document.getElementById('lab-controls').content
  document.documentElement.lang = 'de'
  document.body.classList.add('lab')
  document.body.replaceChildren(panel.cloneNode(true))
  const area = document.getElementById('area')
  for (const [key,scene] of Object.entries(scenes)) area.add(new Option(scene.label,key))
  area.value = request
  area.onchange = () => {
    const next = new URLSearchParams(location.search)
    for (const key of [...next.keys()]) if (!['gpu','gl','dpr','seed','fps','bake','bench'].includes(key)) next.delete(key)
    next.set('study',area.value)
    location.search = next
  }
  try {
    const [host,scene] = await Promise.all([import('./water-lab.js'),scenes[request].load()])
    await host.open(scene.build,scenes[request])
  } catch (e) {
    window.failure = String(e?.message || e)
    document.getElementById('state').textContent = window.failure
    console.error(e)
  }
} else {
  const { open } = await import('./main.js')
  await open()
}
