// This reader supports local practice. It never queues changes, runs the player
// or substitutes stored values for a response from a private endpoint.
function localReader(snapshot,syllabusRows,opening=false){
 const panel=document.createElement('div')
 panel.id='deviceReader'
 const root=panel.attachShadow({mode:'open'})
 const skin=snapshot?.theme||((window.matchMedia?.('(prefers-color-scheme: dark)').matches)?'dark':'light')
 panel.dataset.skin=['light','dark','oled'].includes(skin)?skin:'light'
 const style=snapshot?.style||{}
 try{if(snapshot?.scope&&style.surface==='glass'&&localStorage.getItem('leaf.lens.'+snapshot.scope)==='1')panel.dataset.lens='yes'}catch{}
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
 // A local session is deliberately independent of the server's study clock.
 // No scores, notes or recording data are written to session storage.
 const deck=records.filter(row=>row.note?.trim())
 let card=0,revealed=false,duration=1500,remaining=duration,until=0,ticker=0,disposed=false,resumeLive
 const timerKey='leaf.timer.v1'
 if(snapshot?.scope)try{
  const t=JSON.parse(sessionStorage.getItem(timerKey))
  if(t?.scope===snapshot.scope&&[300,900,1500,3000].includes(t.duration)&&
   Number.isInteger(t.remaining)&&t.remaining>0&&t.remaining<=t.duration&&
   Number.isFinite(t.until)&&t.until>=0&&t.until<=Date.now()+t.duration*1000&&
   (t.until?t.until>Date.now():Date.now()-t.at<3600000)){
   duration=t.duration;remaining=t.remaining;until=t.until
  }
 }catch{}
 function storeTimer(){
  if(!snapshot?.scope)return
  try{
   if(!until&&(remaining===duration||!remaining))sessionStorage.removeItem(timerKey)
   else sessionStorage.setItem(timerKey,JSON.stringify({scope:snapshot.scope,duration,remaining,until,at:Date.now()}))
  }catch{}
 }
 function left(){
  return until?Math.max(0,Math.min(duration,Math.ceil((until-Date.now())/1000))):remaining
 }
 function focusView(){
  const seconds=left()
  return `<div class="practice">
   <div class="durations" role="group" aria-label="Focus length">${[5,15,25,50].map(m=>'<button data-minutes="'+m+'" aria-pressed="'+(duration===m*60)+'" '+(until?'disabled':'')+'>'+m+' min</button>').join('')}</div>
   <strong id="clock" role="timer">${clock(seconds)}</strong>
   <progress id="elapsed" aria-label="Elapsed time" max="${duration}" value="${duration-seconds}"></progress>
   <div class="commands"><button data-task="toggle" class="tinted">${until?'Pause':seconds===duration?'Start':seconds?'Resume':'Start again'}</button>
   <button data-task="reset">Reset</button></div>
   <small role="status" id="timerStatus">${seconds?'Time stays on this device and won’t count toward rankings.':'Session complete'}</small>
  </div>${deck.length?'<button class="review" data-task="review">Review my notes '+icon('chevron-right')+'</button>':''}`
 }
 function cardView(){
  const row=deck[card]
  return `<div class="practice">
    <div aria-live="polite"><small>${card+1} of ${deck.length} · ${esc(row.subject)}</small>
    <h2>${esc(row.title)}</h2>
    <div class="answer" id="answer" ${revealed?'':'hidden'}>${esc(row.note)}</div></div>
    <button class="tinted" data-task="show" aria-controls="answer" aria-expanded="${revealed}">${revealed?'Hide note':'Reveal note'}</button>
    <div class="commands"><button data-task="prev" ${card?'':'disabled'}>Previous</button>
    <button data-task="next">${card+1===deck.length?'Finish':'Next note'}</button></div>
   </div>`
 }
 function repaintTimer(){
  clearTimeout(ticker)
  if(disposed)return
  const seconds=left()
  if(until&&!seconds){
   until=0;remaining=0;storeTimer()
   if($('clock')){
    $('timerStatus').textContent='Session complete'
    $('tool').querySelector('[data-task=toggle]').textContent='Start again'
    root.querySelectorAll('[data-minutes]').forEach(b=>b.disabled=false)
   }
  }
  const chip=$('timerChip')
  chip.hidden=action==='focus'||(!until&&remaining===duration)
  $('credit').hidden=!chip.hidden
  if(!chip.hidden)chip.textContent=seconds?'Focus · '+clock(seconds):'Focus complete'
  if($('clock')){
   $('clock').textContent=clock(seconds)
   $('elapsed').value=duration-seconds
  }
  if(!seconds&&resumeLive)unhold()
  if(until&&!document.hidden)ticker=setTimeout(repaintTimer,Math.max(80,Math.min(1000,until-Date.now()-(seconds-1)*1000+12)))
 }
 function holdLive(){
  return action==='review'||!!until||remaining>0&&remaining<duration
 }
 function unhold(){
  if(resumeLive&&!holdLive()&&!disposed){
   const resume=resumeLive
   resumeLive=null
   queueMicrotask(()=>{if(!disposed)resume()})
  }
 }
 function reconnect(fn){
  if(disposed||!holdLive())return false
  resumeLive=fn
  $('returnLive').hidden=false
  return true
 }
 function task(b){
  const key=b.dataset.task
  if(key==='live'){
   remaining=duration;until=0;storeTimer()
   if(action==='review'){action='';remember('notes')}
   $('returnLive').hidden=true
   draw();unhold();return
  }
  if(key==='review'){
   if(!deck.length)return
   mode='Notes';action='review';card=0;revealed=false;remember('notes')
  }else if(key==='show'){
   revealed=!revealed
   $('answer').hidden=!revealed
   b.setAttribute('aria-expanded',String(revealed))
   b.textContent=revealed?'Hide note':'Reveal note'
   return
  }else if(key==='prev'||key==='next'){
   card+=key==='prev'?-1:1
   if(card>=deck.length){action='';card=0}
   revealed=false
  }else{
   if(key==='toggle'){
    if(until){remaining=left();until=0}
    else{remaining=remaining||duration;until=Date.now()+remaining*1000}
   }else if(key==='reset'||b.dataset.minutes){
    if(b.dataset.minutes)duration=Number(b.dataset.minutes)*60
    remaining=duration;until=0
   }
   storeTimer()
  }
  if(['review','next','prev'].includes(key))panel.scrollTop=0
  draw()
  if(key==='toggle')root.querySelector('[data-task=toggle]')?.focus({preventScroll:true})
  if(key==='next'||key==='prev')root.querySelector('[data-task=show]')?.focus({preventScroll:true})
  unhold()
 }
 function toolView(){
  if(!action)return ''
  const title=({review:'Review notes',focus:'Focus',ranking:home.personal?'My time':'Rankings',video:'YouTube',chat:'Chat',week:'Weekly progress',resume:'Continue watching',add:'Add recording'})[action]
  const detail=action==='ranking'?`<div class="score"><div>Watch time<b>${score?mins(Number(score.seconds)):'—'}</b></div><div>${home.personal?'Focus time':'Your rank'}<b>${home.personal?score?mins(score.focus):'—':rankText}</b></div></div>
    <p>${score?'Saved '+esc(scoreTime)+' · Daily watch time. ':''}${home.personal?'Your totals stay private.':'Live standings appear when connected.'}</p>`:
   action==='focus'?focusView():action==='review'?cardView():
   action==='week'?stats+'<p>Saved watch time. Goals update when connected.</p>':
   action==='chat'?'<p>Messages stay private. Your chats will open when connected.</p>':
   action==='add'?'<p>The recording editor will open when connected.</p>':
   action==='video'?'<p>Browse saved recordings below. YouTube needs a connection to play.</p>':''
  return `<div class="day"><h1>${title}</h1><button class="close" data-tab="Home" aria-label="Back to dashboard">${icon('x')}</button></div>${detail}`
 }
 root.innerHTML=`<style>${readerCSS}</style>
  <header><div class="brand">${readerLogo}LessonLeaf</div><button id="timerChip" data-action="focus" hidden></button><small id="credit" class="credit">Made by Rumeth Dulmina</small></header>
  <main>
   <div class="day" ${snapshot?'':'hidden'}><small>${esc(date)}</small><small>On this device</small></div>
   <button id="returnLive" data-task="live" hidden>Finish practice and return to library</button>
   <div id="recent"></div>
   <div id="quick"></div>
   <section id="tool" hidden></section>
   <section class="welcome" ${snapshot?'hidden':''}><h1>Welcome to LessonLeaf</h1><p>Connect once to save your library on this device.</p></section>
   <section ${snapshot?'':'hidden'}>
    <label class="search" id="lookup">${icon('search')}<input id="search" type="search" aria-label="Search" autocomplete="off"></label>
    <button id="reviewBar" data-task="review" class="review" hidden>Review notes · ${deck.length} ${icon('chevron-right')}</button>
    <div id="overview"></div><div id="filter"></div>
    <div class="day"><h1 id="heading"></h1><small id="count"></small></div>
    <div id="cards"></div><p id="savedAt">Saved ${esc(time)} · Read only</p>
   </section>
  </main>
  <nav aria-label="Library views" ${snapshot?'':'hidden'}>${tabs.map((t,i)=>'<button data-tab="'+t+'">'+icon(symbols[i])+t+'</button>').join('')}</nav>`
 if(typeof tabletBound!=='undefined'&&tabletBound){
  panel.toggleAttribute('data-tablet',!!tabletAngle)
  const select=document.createElement('select')
  select.setAttribute('aria-label','Tablet mode')
  for(const [side,label] of [['auto','Auto'],['left','Turn left'],['right','Turn right']])select.add(new Option(label,side))
  select.value=tabletSide
  select.onchange=()=>setTablet(select.value)
  const label=document.createElement('label')
  label.className='savedTablet'
  label.append('Tablet mode ',select)
  root.querySelector('main').append(label)
 }
 const clean=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'')
 function draw(){
  const term=clean($('search').value).trim().split(/\s+/)
  const lessons=mode==='Lessons'
  const onHome=!!snapshot&&mode==='Home'&&!action&&!filter&&!term[0]
  $('quick').innerHTML=onHome&&snapshot&&!recent?'<h1>Dashboard</h1>':''
  $('tool').innerHTML=toolView()
  $('tool').hidden=!action
  $('reviewBar').hidden=!!action||mode!=='Notes'||!deck.length
  repaintTimer()
  $('savedAt').hidden=action==='ranking'&&!!score
  $('lookup').hidden=!!action&&!['resume','video'].includes(action)
  $('overview').innerHTML=onHome?`<div class="shortcuts">${tools.map(([key,glyph,label])=>'<button data-action="'+key+'"><span>'+icon(glyph)+'</span>'+label+'</button>').join('')}</div>
    ${stats}<div class="day subjectHead"><h1>My subjects</h1><button data-tab="Lessons">Syllabus ${icon('chevron-right')}</button></div><div class="tiles">${tiles}</div>`:''
  $('filter').hidden=onHome||!!action
  $('search').setAttribute('aria-label',onHome?'Find recordings':'Search')

  // A timer tick or a note turn never rebuilds a full list of saved recordings.
  const hideRows=!!action&&$('lookup').hidden
  $('cards').hidden=hideRows
  if(hideRows){
   $('heading').parentElement.hidden=true
   $('cards').replaceChildren()
   $('recent').replaceChildren()
   return
  }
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
  $('cards').innerHTML=html||(hero?'':'<p class="empty">'+(term[0]?'No matches found.':!snapshot?'Your saved lessons will appear here.':'Nothing saved here yet.')+'</p>')
 }
 $('search').oninput=draw
 $('search').onfocus=()=>{panel.dataset.typing='yes'}
 $('search').onblur=()=>{delete panel.dataset.typing}
 document.addEventListener('visibilitychange',repaintTimer)
 root.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.task||b.dataset.minutes){task(b);return}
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
  unhold()
 })

 draw()
 document.body.appendChild(panel)
 const old=document.body.style.overflow
 document.body.style.overflow='hidden'
 return {reconnect,dispose(){
  disposed=true;clearTimeout(ticker);resumeLive=null
  document.removeEventListener('visibilitychange',repaintTimer)
  panel.remove();document.body.style.overflow=old
 }}
}
function readerCourses(data,translations,si){
 const map=new Map(translations),label=v=>si?map.get(v)||v:v
 const names=['Chemistry','Physics','Pure Maths','Applied Maths']
 return data.slice(0,4).flatMap((units,s)=>units.map(([unit,...lessons],i)=>({
  subject:label(names[s]),unit:String(i+1).padStart(2,'0')+' · '+label(unit),
  note:lessons.map(x=>'• '+label(x)).join('\n'),words:[unit,...lessons].flatMap(k=>[k,map.get(k)]).join(' ')
 })))
}
