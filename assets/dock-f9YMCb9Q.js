var e=[`creek`,`rapids`,`falls`,`lake`,`rain`,`shore`],t=[[`creek`,`Creek`],[`rapids`,`Rapids`],[`falls`,`Waterfall`],[`lake`,`Lake`],[`snell`,`Under lilies`,`scene=lake&view=snell&env=original`],[`rain`,`Rain`],[`shore`,`Surf`],[`ride`,`Wave ride`,`scene=shore&study=barrel&view=ride`],[`swash`,`Beach`],[`lagoon`,`Lagoon`],[`swell`,`Open sea`],[`offshore`,`Workboat`],[`skiff`,`Skiff`],[`connected`,`Spillway`],[`freeze`,`Ice edge`],[`cove`,`Cove`]],n={mark:`M1 7q4 3 11-1t11-1M1 12q4 3 11-1t11-1M1 17q4 3 11-1t11-1`,prev:`M15 5l-7 7 7 7`,next:`M9 5l7 7-7 7`,chevron:`M6 9l6 6 6-6`,leaf:`M5 18C0 7 13 6 20 3c1 10-1 19-13 16M3 22l11-11`,reset:`M4 10a8.3 8.3 0 1 1 2 8M4 4v6h6`,on:`M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14`,off:`M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6`,camera:`M3 7h4l2-3h6l2 3h4v12H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0`},r=e=>`<svg aria-hidden="true" class="`+e+`" viewBox="0 0 24 24"><path d="`+n[e]+`"/></svg>`,i=(e,t,n)=>`<button type="button" id="`+e+`" title="`+t+`" aria-label="`+t+`">`+n+`</button>`,a=e=>document.getElementById(e);function o(e){let t=a(`play`);t.title=e?`Pause`:`Play`,t.setAttribute(`aria-label`,t.title),t.setAttribute(`aria-pressed`,String(e))}function s(n,{primary:o=!1,cove:s=!1}={}){let c=a(`panel`);c.innerHTML=`
    <header>
      <button id="brand" type="button" aria-expanded="true" title="Collapse controls" aria-label="Collapse controls">${r(`mark`)}<strong>WateryJS</strong></button>
      <div class="picker">
        ${i(`prev`,`Previous scene`,r(`prev`))}
        <label class="choice"><span id="counter"></span><select id="area" aria-label="Scene"></select>${r(`chevron`)}</label>
        ${i(`next`,`Next scene`,r(`next`))}
      </div>
      ${o||s?``:`<label class="lens">`+r(`camera`)+`<select id="view" aria-label="Camera"></select>`+r(`chevron`)+`</label>`}
      <div class="actions">
        ${o||s?i(`plants`,`Vegetation`,r(`leaf`)+`<span>Vegetation</span><i></i>`):``}
        ${i(`reset`,o?`Reset camera`:`Restart`,r(`reset`))}
        ${s?``:i(`sound`,`Sound`,r(`off`)+r(`on`))}
        ${i(`play`,`Pause`,`<svg aria-hidden="true" viewBox="0 0 24 24"><path class="on" d="M5 4h5v16H5zm9 0h5v16h-5z"/><path class="off" d="M6 3l15 9-15 9z"/></svg>`)}
      </div>
    </header>
    <footer>
      ${o?`<section id="dive" aria-label="Camera height" hidden>
        <div class="depth"><button data-dive="air">Air</button><input type="range" min="-1000" max="1000" step="1" value="1000" aria-label="Camera height"><button data-dive="dive" title="Dive or rise (D)">Dive</button><output>0 cm</output></div>
        <div class="angles"><button data-dive="surface" title="Waterline (X)">Waterline</button><button data-dive="sky">Look up</button><button data-dive="bank">Bank</button><button data-dive="eddy">Eddy</button></div>
      </section>`:``}
      ${s?`<div id="presets"><button data-p="lagoon">Lagoon</button><button data-p="river">River</button><button data-p="ocean">Ocean</button><button data-p="glacier">Glacier</button><button id="dive">Dive ↓</button></div>`:``}
      ${s?``:`<small id="keys">Drag to orbit · Scroll to zoom · Tap to splash</small>`}
    </footer>`;let l=a(`area`),u=a(`brand`);for(let[e,n]of t)l.add(new Option(n,e));function d(e){n=e,l.value=e,a(`counter`).textContent=`Scene `+String(l.selectedIndex+1).padStart(2,`0`)+` / `+t.length,a(`plants`)&&(a(`plants`).hidden=!(s||o&&e!==`shore`&&e!==`ride`))}d(n);function f(r){if(r===n)return;if(o&&e.includes(r)&&c.choose){c.choose(r);return}let i=new URL(s?`../`:`./`,location.href),a=new URLSearchParams(location.search);r===`cove`?i.pathname+=`examples/lab.html`:i.search=t.find(e=>e[0]===r)[2]??(e.includes(r)?`scene=`:`study=`)+r;for(let e of[`gpu`,`gl`,`dpr`,`seed`,`fps`,`bake`,`bench`,`env`])a.has(e)&&i.searchParams.set(e,a.get(e));location.assign(i)}l.onchange=()=>{l.blur(),f(l.value)};for(let[e,r]of[[`prev`,-1],[`next`,1]])a(e).onclick=()=>f(t[(t.findIndex(e=>e[0]===n)+r+t.length)%t.length][0]);return u.onclick=()=>{let e=c.classList.toggle(`folded`);u.setAttribute(`aria-expanded`,String(!e)),u.title=e?`Show controls`:`Collapse controls`,u.setAttribute(`aria-label`,u.title)},addEventListener(`keydown`,e=>{e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest(`select,input,textarea`)||(e.code===`KeyH`&&(c.hidden=!c.hidden),e.code===`KeyR`&&a(`reset`).click(),e.code===`Space`&&!e.target.closest(`button`)&&(e.preventDefault(),a(`play`).click()))}),c.update=d,c}export{e as n,o as r,s as t};