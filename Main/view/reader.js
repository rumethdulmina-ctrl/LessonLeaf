// This reader displays text only. It never queues changes, runs the player
// or substitutes stored values for a response from a private endpoint.
function localReader(snapshot,syllabusRows,opening=false){
 const panel=document.createElement('div')
 panel.id='deviceReader'
 const root=panel.attachShadow({mode:'open'})
 const skin=snapshot?.theme||((window.matchMedia?.('(prefers-color-scheme: dark)').matches)?'dark':'light')
 panel.dataset.skin=['light','dark','oled'].includes(skin)?skin:'light'
 const style=snapshot?.style||{}
 for(const k of ['typeface','corners','text'])if(typeof style[k]==='string')panel.dataset[k]=style[k]
 if(opening){
  const chrome={light:'#f5f7f5',dark:'#0f201d',oled:'#000000'}[panel.dataset.skin]
  document.documentElement.style.backgroundColor=chrome
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',chrome)
 }
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const icon=name=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+readerIcons[name]+'</svg>'
 const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].slice(seconds<3600?1:0).map((v,i)=>i?('0'+v).slice(-2):v).join(':')
 let mode=snapshot?'Library':'My library',filter=''
 const tabs=snapshot?['Library','Lessons','Notes','Saved']:[]
 const records=(snapshot?.rows||[]).slice().sort((a,b)=>Number(a.done)-Number(b.done)||b.at-a.at)
 const time=snapshot?new Date(snapshot.at).toLocaleString([],{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''
 let courses
 const $=id=>root.getElementById(id)
 const classNames=new Set(records.map(r=>r.subject))
 const recent=records.find(r=>!r.done&&r.t>0)||records[0]
 const date=new Date().toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'})
 const symbols=['house','book-open','notebook-pen','bookmark']
 root.innerHTML=`<style>${readerCSS}</style>
  <header><div class="brand">${readerLogo}LessonLeaf</div><small class="credit">Made by Rumeth Dulmina</small></header>
  <main>
   <div class="day" ${snapshot?'':'hidden'}><small>${esc(date)}</small><small>On this device</small></div>
   <div id="recent"></div>
   <section class="welcome" ${snapshot?'hidden':''}><h1>Welcome to LessonLeaf</h1><p>Connect once to save your library on this device.</p></section>
   <section ${snapshot?'':'hidden'}>
    <label class="search">${icon('search')}<input id="search" type="search" aria-label="Search" autocomplete="off"></label>
    <div id="filter"></div>
    <div class="day"><h1 id="heading"></h1><small id="count"></small></div>
    <div id="cards"></div><p id="savedAt">Saved ${esc(time)} · Read only</p>
   </section>
  </main>
  <nav aria-label="Library views" ${snapshot?'':'hidden'}>${tabs.map((t,i)=>'<button data-tab="'+t+'">'+icon(symbols[i])+t+'</button>').join('')}</nav>`
 const clean=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'')
 function draw(){
  const term=clean($('search').value).trim().split(/\s+/)
  const lessons=mode==='Lessons'
  const data=lessons?(courses??=syllabusRows()):records
  const labels=lessons?new Set(data.map(r=>r.subject)):classNames
  $('search').placeholder=lessons?'Search units and lessons':'Search recordings and notes'
  root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===mode)))
  $('filter').innerHTML=labels.size>1?['',...labels].map(s=>'<button data-sub="'+esc(s)+'" aria-pressed="'+(filter===s)+'">'+esc(s||'All subjects')+'</button>').join(''):''
  const featured=mode==='Library'&&!filter&&!term[0]?recent:null
  let hero='',html='',count=0
  for(const r of data){
   if(filter&&filter!==r.subject||mode==='Notes'&&!r.note?.trim()||mode==='Saved'&&!r.mark)continue
   const text=clean([r.subject,r.unit,r.lesson,r.title,r.note,r.words].join(' '))
   if(!term.every(w=>text.includes(w)))continue
   const title=lessons?r.unit:r.title
   const sub=[r.subject,lessons?'':r.unit,r.lesson].filter(Boolean).join(' · ')
   const position=r.done?'Completed':r.t?'Paused at '+clock(r.t):'Not started'
   const pct=r.done?100:r.d?Math.min(99,Math.round(r.t/r.d*100)):0
   const meter=r.d?'<meter aria-label="Watched" min="0" max="100" value="'+pct+'"></meter>':''
   const note=`<div class="note">${esc(r.note||(lessons?'':'No notes for this recording.'))}${lessons?'':'<p>Connect to watch or edit.</p>'}</div>`
   if(r===featured){
    hero=`<details class="hero"><summary>
     <div class="day"><b>${r.t&&!r.done?'In progress':'From your library'}</b>${r.d?'<b>'+pct+'% watched</b>':''}</div>
     <small>${esc(sub)}</small><span>${esc(title)}${icon('chevron-down')}</span>
     <em>${position}${r.d?' · '+clock(r.d)+' total':''}</em>${meter}
     </summary>${note}</details>`
    continue
   }
   html+=`<details ${mode==='Notes'&&count<5?'open':''}><summary><small>${esc(sub)}</small>
    <span>${esc(title)}${icon('chevron-down')}</span>
    ${lessons?'':'<em>'+position+(r.d?' · '+clock(r.d)+' total':'')+(r.mark?' · Saved':'')+(r.note?' · Note':'')+'</em>'+meter}</summary>
    ${note}</details>`
   count++
  }
  $('heading').textContent=hero?'More recordings':mode==='Library'?'My library':mode
  $('recent').innerHTML=hero
  $('heading').parentElement.hidden=!count&&!!hero
  $('count').textContent=String(count)
  $('cards').innerHTML=html||(hero?'':'<p class="empty">'+(term[0]?'No matches found.':!snapshot?'Your saved lessons will appear here.':'Nothing saved here yet.')+'</p>')
 }
 $('search').oninput=draw
 root.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.tab){mode=b.dataset.tab;filter='';$('search').value='';panel.scrollTop=0}
  else if('sub'in b.dataset)filter=b.dataset.sub
  draw()
 })

 draw()
 document.body.appendChild(panel)
 const old=document.body.style.overflow
 document.body.style.overflow='hidden'
 return {dispose(){panel.remove();document.body.style.overflow=old}}
}
function readerCourses(data,translations,si){
 const map=new Map(translations),label=v=>si?map.get(v)||v:v
 const names=['Chemistry','Physics','Pure Maths','Applied Maths']
 return data.slice(0,4).flatMap((units,s)=>units.map(([unit,...lessons],i)=>({
  subject:label(names[s]),unit:String(i+1).padStart(2,'0')+' · '+label(unit),
  note:lessons.map(x=>'• '+label(x)).join('\n'),words:[unit,...lessons].flatMap(k=>[k,map.get(k)]).join(' ')
 })))
}
