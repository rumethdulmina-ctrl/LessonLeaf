// This reader displays text only. It never queues changes, runs the player
// or substitutes stored values for a response from a private endpoint.
function localReader(snapshot,syllabusRows,opening=false){
 const panel=document.createElement('div')
 panel.id='deviceReader'
 const root=panel.attachShadow({mode:'open'})
 const skin=snapshot?.theme||((window.matchMedia?.('(prefers-color-scheme: dark)').matches)?'dark':'light')
 panel.dataset.skin=['light','dark','oled'].includes(skin)?skin:'light'
 const style=snapshot?.style||{}
 for(const k of ['typeface','corners','text','surface','motion'])if(typeof style[k]==='string')panel.dataset[k]=style[k]
 if(/^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/.test(style.tint)){
  panel.style.setProperty('--accent',skin==='light'?style.tint:'color-mix(in srgb,'+style.tint+',white 55%)')
  panel.style.setProperty('--soft','color-mix(in srgb,var(--accent) 13%,var(--paper))')
 }
 if(opening){
  const chrome={light:'#f5f7f5',dark:'#0f201d',oled:'#000000'}[panel.dataset.skin]
  document.documentElement.style.backgroundColor=chrome
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',chrome)
 }
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const icon=name=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+readerIcons[name]+'</svg>'
 const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].slice(seconds<3600?1:0).map((v,i)=>i?('0'+v).slice(-2):v).join(':')
 let mode='Home',filter='',action=''
 const tabs=snapshot?['Home','Lessons','Add','Notes','Saved']:[]
 const records=(snapshot?.rows||[]).slice().sort((a,b)=>Number(a.done)-Number(b.done)||b.at-a.at)
 const time=snapshot?new Date(snapshot.at).toLocaleString([],{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''
 let courses
 const $=id=>root.getElementById(id)
 const classNames=new Set(records.map(r=>r.subject))
 const recent=records.find(r=>!r.done&&r.t>0)||records[0]
 const date=new Date().toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'})
 const symbols=['house','book-open','plus','notebook-pen','bookmark']
 const home=snapshot?.home||{}
 const days=Array.isArray(home.days)?home.days.slice(0,7).map(n=>Math.max(0,Number(n)||0)):[]
 const week=days.reduce((a,b)=>a+b,0),peak=Math.max(60,...days)
 const mins=s=>s>0&&s<60?'&lt;1 min':(s>=3600?Math.floor(s/3600)+'h ':'')+Math.floor((s%3600)/60)+' min'
 const paused=records.filter(r=>r.t&&!r.done)
 const tools=[['focus','timer','Focus'],['ranking','chart-no-axes-combined','Rankings'],['video','video','YouTube'],['chat','messages-square','Chat']]
 if(home.personal){tools.pop();tools[1][2]='My time'}
 const groups=Array.isArray(home.subjects)?home.subjects:[...classNames].map((name,s)=>({s,name,label:name}))
 const tiles=groups.map(({s,name,label})=>{
  const items=records.filter(r=>r.s===undefined?r.subject===label:r.s===s)
  const finished=items.filter(r=>r.done).length
  const percent=items.length?Math.round(finished/items.length*100):0
  const i=Number.isInteger(s)&&s>=0&&s<4?s:4
  return `<button class="tile tint${i}" data-sub="${esc(label)}"><span>${icon(['flask-conical','atom','sigma','compass','layers'][i])}<em style="--value:${percent}%">${percent}%</em></span>
   <b>${esc(name)}</b><small>${finished} of ${items.length} completed</small></button>`
 }).join('')
 const bars=days.map((d,i)=>`<span class="${home.day===i?'today':''}" title="${mins(d)}"><i><b style="height:${d?Math.max(6,d/peak*100):0}%"></b></i>${'MTWTFSS'[i]}</span>`).join('')
 const goal=Number(home.goal)*60
 const score=home.score
 const rankText=!score?'—':!score.shared?'Private':score.place?'#'+esc(score.place):'Unranked'
 const scoreTime=score?new Date(score.at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):''
 const stats=`<div class="week"><button data-action="week"><span>This week<b>${days.length?mins(week):'—'}</b>${goal?'<small>'+(week>=goal?'Goal reached':mins(goal-week)+' left')+'</small>':''}</span><span class="bars">${bars}</span></button>
  <button data-action="resume">Resume<b>${paused.length}</b><small>${paused.length===1?'recording':'recordings'}</small></button></div>`
 function remember(key){
  if(!snapshot)return
  if(window.webkit?.messageHandlers?.leafStartup)window.webkit.messageHandlers.leafStartup.postMessage('tab:'+key)
  else try{
   if(key)sessionStorage.setItem('leafView',JSON.stringify({scope:snapshot.scope,at:Date.now(),key}))
   else sessionStorage.removeItem('leafView')
  }catch{}
 }
 function toolView(){
  if(!action)return ''
  const title=({focus:'Focus',ranking:home.personal?'My time':'Rankings',video:'YouTube',chat:'Chat',week:'Weekly progress',resume:'Continue watching',add:'Add recording'})[action]
  const detail=action==='ranking'?`<div class="score"><div>Watch time<b>${score?mins(Number(score.seconds)):'—'}</b></div><div>${home.personal?'Focus time':'Your rank'}<b>${home.personal?score?mins(score.focus):'—':rankText}</b></div></div>
    <p>${score?'Saved '+esc(scoreTime)+' · Daily watch time. ':''}${home.personal?'Your totals stay private.':'Live standings appear when connected.'}</p>`:
   action==='focus'||action==='week'?stats+'<p>Saved watch time. Focus timers and goals are available when connected.</p>':
   action==='chat'?'<p>Messages stay private. Your chats will open when connected.</p>':
   action==='add'?'<p>The recording editor will open when connected.</p>':
   action==='video'?'<p>Browse saved recordings below. YouTube needs a connection to play.</p>':''
  return `<div class="day"><h1>${title}</h1><button class="close" data-tab="Home" aria-label="Back to dashboard">${icon('x')}</button></div>${detail}`
 }
 root.innerHTML=`<style>${readerCSS}</style>
  <header><div class="brand">${readerLogo}LessonLeaf</div><small class="credit">Made by Rumeth Dulmina</small></header>
  <main>
   <div class="day" ${snapshot?'':'hidden'}><small>${esc(date)}</small><small>On this device</small></div>
   <div id="recent"></div>
   <div id="quick"></div>
   <section id="tool" hidden></section>
   <section class="welcome" ${snapshot?'hidden':''}><h1>Welcome to LessonLeaf</h1><p>Connect once to save your library on this device.</p></section>
   <section ${snapshot?'':'hidden'}>
    <label class="search" id="lookup">${icon('search')}<input id="search" type="search" aria-label="Search" autocomplete="off"></label>
    <div id="overview"></div><div id="filter"></div>
    <div class="day"><h1 id="heading"></h1><small id="count"></small></div>
    <div id="cards"></div><p id="savedAt">Saved ${esc(time)} · Read only</p>
   </section>
  </main>
  <nav aria-label="Library views" ${snapshot?'':'hidden'}>${tabs.map((t,i)=>'<button data-tab="'+t+'">'+icon(symbols[i])+t+'</button>').join('')}</nav>`
 const clean=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'')
 function draw(){
  const term=clean($('search').value).trim().split(/\s+/)
  const lessons=mode==='Lessons'
  const onHome=!!snapshot&&mode==='Home'&&!action&&!filter&&!term[0]
  $('quick').innerHTML=onHome&&snapshot&&!recent?'<h1>Dashboard</h1>':''
  $('tool').innerHTML=toolView()
  $('tool').hidden=!action
  $('savedAt').hidden=action==='ranking'&&!!score
  $('lookup').hidden=!!action&&!['resume','video'].includes(action)
  $('overview').innerHTML=onHome?`<div class="shortcuts">${tools.map(([key,glyph,label])=>'<button data-action="'+key+'"><span>'+icon(glyph)+'</span>'+label+'</button>').join('')}</div>
    ${stats}<div class="day subjectHead"><h1>My subjects</h1><button data-tab="Lessons">Syllabus ${icon('chevron-right')}</button></div><div class="tiles">${tiles}</div>`:''
  $('filter').hidden=onHome||!!action
  $('search').setAttribute('aria-label',onHome?'Find recordings':'Search')

  const data=lessons?(courses??=syllabusRows()):action==='resume'?paused:records
  const labels=lessons?new Set(data.map(r=>r.subject)):classNames
  $('search').placeholder=lessons?'Search units and lessons':onHome?'Find recordings':'Search recordings and notes'
  root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===mode)))
  $('filter').innerHTML=labels.size>1?['',...labels].map(s=>'<button data-sub="'+esc(s)+'" aria-pressed="'+(filter===s)+'">'+esc(s||'All subjects')+'</button>').join(''):''
  const featured=onHome?recent:null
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
     <div class="day"><b>${r.t&&!r.done?'Continue watching':'From your library'}</b>${r.d?'<b>'+pct+'% watched</b>':''}</div>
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
  $('heading').textContent=hero?'More recordings':mode==='Home'?(filter||'My recordings'):mode
  $('recent').innerHTML=hero
  $('heading').parentElement.hidden=!count&&!!hero
  $('count').textContent=String(count)
  $('cards').hidden=!!action&&$('lookup').hidden
  if($('cards').hidden)$('heading').parentElement.hidden=true
  $('cards').innerHTML=html||(hero?'':'<p class="empty">'+(term[0]?'No matches found.':!snapshot?'Your saved lessons will appear here.':'Nothing saved here yet.')+'</p>')
 }
 $('search').oninput=draw
 root.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.tab||b.dataset.action){
   mode=b.dataset.tab||'Home'
   action=b.dataset.action||(mode==='Add'?'add':'')
   filter='';$('search').value='';panel.scrollTop=0
  }else if('sub'in b.dataset){
   filter=b.dataset.sub
   if(b.classList.contains('tile')){panel.scrollTop=0;$('search').value=''}
  }
  remember(action||(mode==='Home'?'':mode.toLowerCase()))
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
