// This reader displays text only. It never queues changes, runs the player
// or substitutes stored values for a response from a private endpoint.
function localReader(snapshot,syllabusRows,opening=false){
 const panel=document.createElement('div')
 panel.id='deviceReader'
 const root=panel.attachShadow({mode:'open'})
 const skin=snapshot?.theme||((window.matchMedia?.('(prefers-color-scheme: dark)').matches)?'dark':'light')
 panel.dataset.skin=['light','dark','oled'].includes(skin)?skin:'light'
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const icon=name=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+readerIcons[name]+'</svg>'
 const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].slice(seconds<3600?1:0).map((v,i)=>i?('0'+v).slice(-2):v).join(':')
 let mode=snapshot?'Library':'My library',filter=''
 const tabs=snapshot?['Library','Notes','Saved','Syllabus']:[]
 const records=(snapshot?.rows||[]).slice().sort((a,b)=>Number(a.done)-Number(b.done)||b.at-a.at)
 const time=snapshot?new Date(snapshot.at).toLocaleString([],{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''
 const courses=snapshot?syllabusRows():[]
 const $=id=>root.getElementById(id)
 const classNames=new Set(records.map(r=>r.subject))
 const hint=snapshot?'Saved '+time+' · Read only':'Connect once to save this library on your device.'
 const complete=records.filter(r=>r.done).length
 const active=records.filter(r=>!r.done&&r.t).length
 root.innerHTML=`<style>${readerCSS}</style>
  <header><div class="brand">${readerLogo}LessonLeaf</div><small class="credit">Made by Rumeth Dulmina</small></header>
  <main><div class="readerHero">
   <h1 id="heading"></h1><p>${snapshot?records.length+(records.length===1?' recording':' recordings')+' · '+active+' in progress · '+complete+' finished':'Recordings and notes'}</p>
   <svg viewBox="0 0 240 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90 70 48Q91 36 108 44L148 64 194 26Q220 5 240 14V100H0" fill="#9ddad8" opacity=".31"/><path d="M0 88Q88 44 149 67L195 47 240 31V100H0" fill="#aadcb5" opacity=".42"/><path d="M0 99 110 78Q146 72 185 81L240 56V100H0" fill="#071d22" opacity=".48"/></svg>
  </div>
  <nav ${snapshot?"":"hidden"}>${tabs.map(t=>'<button data-tab="'+t+'">'+t+'</button>').join('')}</nav>
  <label class="search">${icon('search')}<input id="search" type="search" aria-label="Search" autocomplete="off"></label>
  <div id="filter"></div><p id="savedAt">${esc(hint)}</p><div id="cards"></div>
  </main>`
 const clean=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'')
 function draw(){
  const term=clean($('search').value).trim().split(/\s+/)
  const lessons=mode==='Syllabus'
  const data=lessons?courses:records
  const labels=lessons?new Set(data.map(r=>r.subject)):classNames
  $('heading').textContent=mode==='Library'?'My library':mode
  $('search').placeholder=lessons?'Search units and lessons':'Search recordings and notes'
  root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===mode)))
  $('filter').innerHTML=labels.size>1?['',...labels].map(s=>'<button data-sub="'+esc(s)+'" aria-pressed="'+(filter===s)+'">'+esc(s||'All subjects')+'</button>').join(''):''
  let html='',count=0
  for(const r of data){
   if(filter&&filter!==r.subject||mode==='Notes'&&!r.note?.trim()||mode==='Saved'&&!r.mark)continue
   const text=clean([r.subject,r.unit,r.lesson,r.title,r.note,r.words].join(' '))
   if(!term.every(w=>text.includes(w)))continue
   const title=lessons?r.unit:r.title
   const sub=[r.subject,lessons?'':r.unit,r.lesson].filter(Boolean).join(' · ')
   const position=r.done?'Completed':r.t?'Paused at '+clock(r.t):'Not started'
   const pct=r.done?100:r.d?Math.min(99,Math.round(r.t/r.d*100)):0
   html+=`<details ${mode==='Notes'&&count<5?'open':''}><summary><small>${esc(sub)}</small>
    <span>${esc(title)}${icon('chevron-down')}</span>
    ${lessons?'':'<em>'+position+(r.d?' · '+clock(r.d)+' total':'')+(r.mark?' · Saved':'')+(r.note?' · Note':'')+'</em>'+(r.d?'<meter min="0" max="100" value="'+pct+'"></meter>':'')}</summary>
    <div class="note">${esc(r.note||(lessons?'':'No notes for this recording.'))}${lessons?'':'<p>Connect to watch or edit.</p>'}</div></details>`
   count++
  }
  $('cards').innerHTML=html||'<p class="empty">'+(term[0]?'No matches found.':!snapshot?'Your saved lessons will appear here.':'Nothing saved here yet.')+'</p>'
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
