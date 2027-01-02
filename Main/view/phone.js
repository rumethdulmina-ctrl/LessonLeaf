const phoneVersion=dashboardVersion
const offlinePhone=location.protocol==='file:'
const phoneOrigin='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
const phoneNav=['Home','Lessons','Add','Notes','Saved'],navImages=['house','book-open','plus','notebook-pen','bookmark']
const stockStatus=['All','In progress','Unwatched','Completed']
let screenIndex=0,phoneStatus='All',courseMode=false,query='',connection='Connecting…',mobileReady=false
let phoneGroups=[],phoneGroupItems=[],phoneTopics=[],expandedUnits=new Set()
const bridge=window.webkit?.messageHandlers?.leafTabs
const androidPhone=/Android/i.test(navigator.userAgent)
const androidInstalled=androidPhone&&(/^(android-app:\/\/app\.lessonleaf\.study\.mobile)(\/|$)/.test(document.referrer)||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches)
function phoneBuild(){
 if(androidPhone)return androidInstalled?'Android app':'Android browser'
 const handlers=window.webkit?.messageHandlers
 return handlers?.leafDashboard?'iPhone 0.8.1':handlers?.leafInstant?'iPhone 0.8.0':handlers?.leafEdge?'iPhone 0.7.0':handlers?.leafDevice?'iPhone 0.6.0':bridge?'iPhone 0.5.x':'Mobile web'
}
const notifyPhone=value=>{if(bridge)bridge.postMessage(value)}
let nativeDockTheme=''
function nativeState(){
 if(!mobileReady)return
 const d=box.open&&!miniActive()
 document.body.classList.toggle('docked',miniActive())
 document.body.classList.toggle('sheetOpen',d)
 document.documentElement.style.colorScheme=prefs.theme==='light'?'light':'dark'
 if(bridge){
  // The native shell ignores 'sheet' until its first theme + tab message.
  // Avoid showing its bar again during navigation, edits or background sync.
  const theme=prefs.theme==='light'?'light':'dark'
  const liquid=!!tabletAngle||!!deviceView||document.body.classList.contains('liquidUI')
  if(!d&&!liquid||theme!==nativeDockTheme){
   notifyPhone(theme+screenIndex)
   nativeDockTheme=theme
  }
  if(d||liquid)notifyPhone('sheet')
 }
 deviceStore.notify(prefs.theme==='light'?'light':'dark')
}
function phoneReconnect(){
 if(window.leafGoogle?.bridge){location.reload();return}
 if(offlinePhone){location.href=phoneOrigin+'/phone/app';return}
 location.assign(bridge?'/phone/app':location.pathname+(new URLSearchParams(location.search).get('legacy')==='1'?'?legacy=1':''))
}
function phoneSync(value){
 connection=demo?'Sample library':value
 if($('sync'))$('sync').textContent=connection
 if($('alertState')){
  const failed=value==='Not saved'
  $('alertState').hidden=!failed
  if(failed)$('alertState').innerHTML=`${icon('cloud-off',17)} ${esc(value)} <button onclick="pull()">Retry</button>`
 }
}
function phoneError(){
 if(ready||deviceStarted)return
 mobileReady=true
 courseMode=true;screenIndex=1
 phoneRender()
}
function goTop(){
 tabletScroll(0)
 const page=$('phonePage')
 enterView(...Array.from(page.children).slice(0,6))
}
function phoneTab(index){
 if(!box.open||miniActive())window.leaveStudyPage?.()
 if(index!==screenIndex)deviceStore.notify('tap')
 if(finderOpen){notifyPhone('sheet');return}
 if(miniActive()&&index===2){leaveMini(()=>phoneTab(2));return}
 if(!miniActive()&&(box.open||writing)){nativeState();return}
 if(index===2){nativeState();if(ready)edit();else phoneReconnect();return}
 if(index===0&&offlinePhone){phoneReconnect();return}
 if((index===3||index===4)&&!ready){nativeState();phoneReconnect();return}
 screenIndex=index
 mode=index===3?2:index===4?3:0
 sub=-1;chosenUnit='';phoneStatus='All';query=''
 courseMode=index===1&&(!db.length||!ready)
 prepared=false;phoneRender();goTop()
}
function phoneNavigate(v,s=-1){
 screenIndex=v===2?3:v===3?4:1;mode=v;sub=s;chosenUnit=''
 query='';courseMode=false;phoneStatus=v===1?'In progress':'All'
 prepared=false;phoneRender();goTop()
}
function goCourse(s,topics){
 query='';phoneStatus='All';chosenUnit='';prepared=false
 screenIndex=1;mode=0;sub=s;courseMode=topics;phoneRender();goTop()
}
function phoneSettings(){
 box.className='phoneSettings'
 const count=subjectOrder().flatMap(s=>syllabus[s]).reduce((sum,u)=>sum+u.length-1,0)
 box.innerHTML=`${topbar('My library')}
 <div class=profileLine>${logo}<div><strong>Dashboard ${phoneVersion}</strong><p>${phoneBuild()} · <span id=copyStatus>${offlinePhone?'Local':esc(copyStatus())}</span></p><p>${offlinePhone?'Offline syllabus':esc(connection)}</p></div></div>
 ${languageButtons()}
 ${tabletOptions()}
 <div class=settingRows>
 ${!offlinePhone?`<button onclick="closeBox();chooseCourse()">${icon('layers')} Stream and subjects ${icon('chevron-right',17)}</button><button onclick="closeBox();showUpdates()">${icon('refresh-cw')} Dashboard updates ${icon('chevron-right',17)}</button>`:''}
 ${ready?`${themeButton()}${appearanceButton()}${offlineControl()}<button onclick="box.close();coach()">${icon('sparkles')} Ask LessonLeaf ${icon('chevron-right',17)}</button>
 <button onclick="closeBox();pull()">${icon('refresh-cw')} Sync now</button>`:''}
 <button onclick="closeBox();goCourse(-1,true)">${icon('book-open-check')} ${count} A/L lesson topics</button>
 ${!offlinePhone?`<a href="/downloads${window.leafGoogle?.bridge?'':'?legacy=1'}#${androidPhone?'android':'iphone'}" target="_blank" rel="noopener">${icon('download')} App updates</a>`:''}
 ${bridge?`<button onclick="notifyPhone('safari')">${icon('compass')} Open in Safari</button>`:''}
 ${!demo&&!offlinePhone&&!window.leafGoogle?`<button onclick="manageGoogleAccess()">${icon('cloud-check')} Google sign-in ${icon('chevron-right',17)}</button>`:''}
 ${!demo&&!offlinePhone&&window.leafGoogle?.bridge?`<button onclick="googleCopy()">${icon('cloud-check')} Copy to Firebase ${icon('chevron-right',17)}</button>`:''}
 ${!demo&&!offlinePhone&&window.leafGoogle?`<button onclick="window.leafGoogle.leave()">${icon('log-out')} Sign out of Google</button>`:!demo&&!offlinePhone?`<a target="_top" href="/signout-with-chatgpt?return_to=${bridge?'/phone/app':'/phone'}">${icon('log-out')} Sign out</a>`:''}
 </div><p class=packInfo>${bridge?'Your iPhone includes all four subject outlines, the illustrations, icons and fonts. ':''}Sign in online to sync your private recordings and notes. YouTube requires an internet connection.</p>`
 box.showModal()
}
function phoneBar(){
 const home=screenIndex===0
 const title=screenIndex===3?'My notes':screenIndex===4?'Saved':sub<0?'Lessons':lessonLabel(subjects[sub])
 $('phoneBar').innerHTML=`<div class=barName>${home?`<span class=leafLogo>${logo}</span>LessonLeaf`:`${sub>=0?`<button class=round aria-label="All subjects" onclick="phoneFilter(-1)">${icon('chevron-left',23)}</button>`:''}<h1>${title}</h1>`}</div>
 <div class=barTools><button type=button id=tabletOff class=round aria-label="Exit Tablet mode" ${tabletSide==='auto'?'hidden':''}>Auto</button>${ready?`<button aria-label="Ask LessonLeaf" class="round glow" onclick="coach()">${icon('sparkles',20)}</button>`:''}<button class=round aria-label="Library settings" onclick="phoneSettings()">${icon('sliders-horizontal',20)}</button></div>`
 renderPhoneDock()
}
function ringPhone(percent){
 return `<div class=donut><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" stroke-width="4" stroke="var(--tone)" opacity=".19" fill="none"/>${percent?`<circle cx="24" cy="24" r="21" fill="none" stroke-width="4" stroke="var(--tone)" stroke-dasharray="${percent} 100" pathLength="100" transform="rotate(-90 24 24)" stroke-linecap="round"/>`:''}</svg><b>${percent}%</b></div>`
}
function phoneSubjects(){
 return `<div class=subjectTiles>${subjectOrder().map(i=>{
 const a=db.filter(r=>r.s===i),n=a.filter(r=>r.done).length
 return `<button class=tile style="${theme(i)}" onclick="goCourse(${i},${!a.length})"><div class=tileTop><span>${icon(symbols[i],23)}</span>${prefs.charts==='show'?ringPhone(a.length?Math.round(100*n/a.length):0):icon('chevron-right',16)}</div><b>${lessonLabel(subjects[i])}</b><small>${a.length?`${n} of ${a.length} completed`:`${syllabus[i].length} units · Browse`}</small></button>`
 }).join('')}</div>`
}
function phoneHome(){
 const paused=db.filter(x=>x.t&&!x.done).sort((a,b)=>b.at-a.at)
 const current=paused[0]||db.find(x=>!x.done&&x.y)
 const topics=!db.length
 const total=db.filter(x=>x.done).length
 const upNext=db.filter(x=>x.id!==current?.id&&!x.done).sort((a,b)=>b.at-a.at)
 const date=new Date().toLocaleDateString('en-GB',{weekday:'long',month:'long',day:'numeric'})
 return `<div class=day><b>${date}</b><span>${icon(demo?'monitor-play':'cloud-check',15)}<span id=sync>${esc(connection)}</span></span></div>
 <button class=hero onclick="${current?`watch('${current.id}')`:topics?'edit()':'goCourse(-1,true)'}">
 <div class=heroHead><span class=heroTag>${icon(current?'circle-play':'book-open',15)} ${current?(current.t?'Continue watching':'Up next'):topics?'Welcome to LessonLeaf':'All caught up'}</span>${watchPercent(current)}</div>
 <div class=focusLine><div>${current?`<small>${lessonLabel(subjects[current.s])} · ${esc(lessonLabel(current.lesson||current.unit))}</small><strong>${esc(recordingLabel(current.title))}</strong><span>${current.t?'Resume at '+clock(current.t):'Start watching'}${current.d?' · '+clock(current.d):''}</span>`:`<strong>${topics?'Add your first recording':'Find a new lesson'}</strong><span>${topics?'Paste a link to save your place and take notes.':'Explore the A/L syllabus'}</span>`}</div><i>${icon(current?'play':topics?'plus':'book-open',23,!!current)}</i></div>
 ${current?.d?`<div class=heroTrack><div style="width:${stamp(current)}%"></div></div>`:''}</button>
 <button class="findSource phoneDiscover" onclick="openFinder()">${icon('search',19)} Find recordings <span>YouTube · Telegram</span>${icon('chevron-right',15)}</button>
 ${studyShortcuts(true)}
 ${weekStrip()}
 <div class=sectionTitle><h2>My subjects</h2>${!offlinePhone?'<button onclick="chooseCourse()">Change</button>':''}<button onclick="goCourse(-1,true)">Syllabus ${icon('chevron-right',15)}</button></div>
 ${phoneSubjects()}
 ${topics?`<button class=studyTip onclick="goCourse(-1,true)"><span>${icon('book-open-check',23)}</span><div><strong>Explore the syllabus</strong><small>${courseCount()}</small></div>${icon('chevron-right')}</button>`:
 `<div class=sectionTitle><h2>${upNext.length?'Keep studying':'My lessons'}</h2><button onclick="goCourse(-1,false)">See all ${icon('chevron-right',15)}</button></div><div class=groupRows>${(upNext.length?upNext:db.filter(x=>prefs.completed==='show'||!x.done)).slice(0,4).map(x=>phoneRow(x,true)).join('')||`<div class=quiet>${total} recordings complete</div>`}</div>`}`
}
function phoneRow(r,home=false){
 const pct=stamp(r),status=r.done?'Completed':r.t?(r.d?pct+'% · ':'')+clock(r.t):r.d?clock(r.d):'Not started'
 const note=screenIndex===3
 return `<div class="mobileRow ${note?'withNote':''}" style="${theme(r.s)}">
 <button class=recordBtn onclick="watch('${r.id}')"><div class=playBadge>${icon(note?'sticky-note':r.done?'check':r.y?'play':'file-text',18,!note&&!!r.y&&!r.done)}</div>
 <div class=recordCaption>${home?`<small>${lessonLabel(subjects[r.s])} · ${esc(lessonLabel(r.lesson||r.unit))}</small>`:''}<b>${esc(recordingLabel(r.title))}</b>
 ${r.note&&!home?`<span class=excerpt>${esc(r.note)}</span>`:''}
 <div class=recordState>${!r.done&&r.t&&r.d?`<i><span style="width:${pct}%"></span></i>`:''}${status}</div></div></button>
 <button class="rowAction ${r.mark?'kept':''}" onclick="bookmark('${r.id}')" aria-label="${r.mark?'Unsave':'Save'} ${esc(recordingLabel(r.title))}">${icon('bookmark',18,r.mark)}</button>
 ${home?'':`<button class=rowAction onclick="edit('${r.id}')" aria-label="Edit recording">${icon('square-pen',17)}</button>`}
 </div>`
}

function phoneFilter(s){
 sub=s;chosenUnit='';prepared=false;phoneRender();goTop()
}
function phoneRows(rows){
 return rows.slice().sort((a,b)=>collate(a.title,b.title)).map(r=>phoneRow(r)).join('')
}
function phoneToggle(i){
 const k=phoneGroups[i]
 const expanding=!opened.has(k)
 if(expanding)opened.add(k);else opened.delete(k)
 const group=$('phoneResults').querySelectorAll('.groupRows')[i]
 if(!group)return phoneResults()
 expandLesson(group,expanding,'.mobileLesson button','.mobileRow',()=>phoneRows(phoneGroupItems[i]))
}
function phoneAdd(i){
 const v=phoneTopics[i]
 if(!ready){phoneReconnect();return}
 edit('','',v)
}
function viewGroup(i){
 const topic=phoneTopics[i]
 opened.add(key(topic))
 screenIndex=1;mode=0;sub=topic.s;courseMode=false;phoneStatus='All';prepared=false
 chosenUnit=topic.unit;query=topic.lesson;phoneRender();goTop()
}
function syllabusResults(){
 const html=[],q=query.trim().toLowerCase()
 const counts=new Map()
 for(const x of db)counts.set(key(x),(counts.get(key(x))||0)+1)
 phoneTopics=[]
 for(const s of subjectOrder()){
  if(sub>=0&&s!==sub)continue
  const content=[]
  for(const [unit,...lessons] of catalogue(s)){
   let rows=''
   for(const lesson of (ready?['',...lessons]:lessons)){
    if(q&&!studySearch([subjects[s],branches[s],unit,lesson],q))continue
    const v={unit,s,lesson},idx=phoneTopics.push(v)-1,n=counts.get(key(v))||0
    rows+=`<div class=courseItem><div>${esc(groupLabel(lesson))}${n?`<button onclick="viewGroup(${idx})">${n} recording${n===1?'':'s'}</button>`:''}</div>
    ${ready?`<button class=round aria-label="Add to ${esc(lessonLabel(lesson||unit))}" onclick="phoneAdd(${idx})">${icon('plus',17)}</button>`:''}</div>`
   }
   const id=s+'-'+unit
   if(rows)content.push(`<details data-id="${esc(id)}" ${q||expandedUnits.has(id)||sub===s&&!content.length&&!expandedUnits.size?'open':''}><summary>${esc(lessonLabel(unit))}${icon('chevron-down',17)}</summary>${rows}</details>`)
  }
  if(content.length)html.push(`<div class=courseBlock style="${theme(s)}"><div class=courseName>${icon(symbols[s],19)} ${lessonLabel(branches[s])}</div><div class=groupRows>${content.join('')}</div></div>`)
 }
 return html.join('')||'<div class=quiet>No matching lessons. Try a shorter search.</div>'
}
function recordingResults(){
 const q=query.trim().toLowerCase(),grouped=new Map()
 for(const r of db){
  if(sub>=0&&r.s!==sub||chosenUnit&&r.unit!==chosenUnit)continue
  if(mode===2&&!r.note.trim()||mode===3&&!r.mark)continue
  if(phoneStatus!=='All'&&phoneStatus!==state(r))continue
  if(prefs.completed==='hide'&&r.done&&!mode&&!q&&phoneStatus==='All')continue
  if(q&&!libraryMatch(r,q))continue
  const k=key(r)
  if(!grouped.has(k))grouped.set(k,[])
  grouped.get(k).push(r)
 }
 const order=subjectOrder()
 const groups=[...grouped.values()].sort(([a],[b])=>(order.indexOf(a.s)-order.indexOf(b.s))||collate(a.unit,b.unit)||collate(a.lesson,b.lesson))
 let last='',html='';phoneGroups=[];phoneGroupItems=groups
 for(const rows of groups){
  const x=rows[0],k=key(x),idx=phoneGroups.push(k)-1
  if(!prepared&&(idx===0||q||mode||prefs.expand==='all'||phoneStatus!=='All'))opened.add(k)
  if(last!==x.s+x.unit){
   last=x.s+x.unit
   html+=`<div class=unitLine style="${theme(x.s)}"><b>${icon(symbols[x.s],17)} ${lessonLabel(subjects[x.s])}</b><span>${esc(lessonLabel(x.unit))}</span></div>`
  }
  const open=opened.has(k),completed=rows.filter(r=>r.done).length
  html+=`<div class=groupRows><div class=mobileLesson>
  <button aria-expanded="${open}" onclick="phoneToggle(${idx})">${icon('chevron-right',18)}<div>${esc(groupLabel(x.lesson))}<small>${completed} of ${rows.length} completed</small></div></button>
  <button class=round aria-label="Add recording to ${esc(lessonLabel(x.lesson||x.unit))}" onclick="edit('','${x.id}')">${icon('plus',18)}</button></div>
  ${open?phoneRows(rows):''}</div>`
 }
 prepared=true
 if(html)return html
 const title=q||phoneStatus!=='All'?'Nothing matches':mode===2?'No notes yet':mode===3?'No saved recordings':'No recordings here yet'
 return `<div class=quiet>${icon(mode===2?'notebook-pen':mode===3?'bookmark':'list-video',29)}<b>${title}</b>
 <p>${q?'Try another name or keyword.':mode===3?'Tap the bookmark beside a recording to save it here.':mode===2?'Save a short note under a recording to see it here.':'Choose a unit or add a recording.'}</p>
 <button class=minor onclick="goCourse(${sub},${!mode})">${mode?'View recordings':'Browse syllabus'}</button></div>`
}
function phoneResults(){
 const node=$('phoneResults')
 if(!node)return
 node.innerHTML=courseMode?syllabusResults():recordingResults()
 if(courseMode)for(const el of node.querySelectorAll('details'))el.ontoggle=()=>el.open?expandedUnits.add(el.dataset.id):expandedUnits.delete(el.dataset.id)
}
function phoneLibrary(){
 const units=sub>=0?unique(db.filter(x=>x.s===sub).map(x=>x.unit)).sort(collate):[]
 if(chosenUnit&&!units.includes(chosenUnit))chosenUnit=''
 return `${!ready?`<div class=packTip>${icon('wifi-off',18)} <div><b>${offlinePhone?'On this iPhone':'Library unavailable'}</b><small>Browse your syllabus offline.</small></div><button onclick="phoneReconnect()">Connect</button></div>`:''}
 ${screenIndex===1&&ready?`<div class=segments><button aria-pressed="${!courseMode}" onclick="goCourse(${sub},false)">Recordings</button><button aria-pressed="${courseMode}" onclick="goCourse(${sub},true)">Syllabus</button></div>`:''}
 ${courseMode?languageButtons():''}<div class=phoneFind>${icon('search',18)}<input aria-label="Search" id=find type=search placeholder="${courseMode?'Search units and lessons':mode===2?'Search notes':'Search recordings and notes'}" value="${esc(query)}"></div>
 ${ready&&(screenIndex===1||!courseMode)?`<button class="findSource phoneDiscover" onclick="openFinder(query)">${icon('search',17)} Find recordings</button>`:''}
 <div class=phoneChips>${[-1,...subjectOrder()].map(i=>`<button aria-pressed="${sub===i}" onclick="phoneFilter(${i})">${i<0?'All subjects':lessonLabel(subjects[i])}</button>`).join('')}</div>
 ${courseMode?`<p class=topicHint>Sri Lanka GCE A/L · ${sinhala?'සිංහල':'English'}${sub<0||sub>=2?' · Extra topics use study groups':''}</p>`:`<div class=phoneFilters>${units.length?`<select aria-label="Unit" onchange="chosenUnit=this.value;prepared=false;phoneResults()">${option('',chosenUnit,'All units')+units.map(u=>option(u,chosenUnit)).join('')}</select>`:''}<select aria-label="Progress" onchange="phoneStatus=this.value;prepared=false;phoneResults()">${stockStatus.map(n=>option(n,phoneStatus,n==='All'?prefs.completed==='hide'&&!mode?'Unfinished':'All statuses':n)).join('')}</select>
 <button onclick="phoneExpand()" aria-label="Expand or collapse lessons">${icon('chevrons-up-down',18)}</button></div>`}
 <div id=phoneResults></div>`
}
function phoneExpand(){
 const all=phoneGroups.every(k=>opened.has(k))
 phoneGroups.forEach(k=>all?opened.delete(k):opened.add(k));phoneResults()
}
const upgradeKey=androidPhone?'leaf-skip-apk':'leaf-skip-ipa',upgradeBuild=androidPhone?'0.6.0':'0.8.1'
let skipUpgrade=false
try{skipUpgrade=localStorage.getItem(upgradeKey)===upgradeBuild}catch{}
function dismissUpgrade(){
 skipUpgrade=true
 $('nativeUpgrade').hidden=true
 try{localStorage.setItem(upgradeKey,upgradeBuild)}catch{}
}
function phoneRender(){
 if(!mobileReady)return
 const root=$('leafPhone05')
 root.hidden=false;revealLibrary()
 phoneBar()
 if(androidPhone&&$('nativeUpgrade')){
  const bar=$('nativeUpgrade')
  if(!bar.dataset.android){
   bar.dataset.android='1'
   bar.querySelector('b').textContent='Android update available · 0.6.0'
   bar.querySelector('small').textContent='Install LessonLeaf Mobile alongside this app for quick actions and full-screen Home.'
   bar.querySelector('a').href='/downloads#android'
   bar.querySelector('a').textContent='Get APK ↗'
   bar.querySelector('button').setAttribute('aria-label','Dismiss Android update')
  }
  bar.hidden=skipUpgrade||demo||offlinePhone||androidInstalled
 }else if($('nativeUpgrade'))$('nativeUpgrade').hidden=skipUpgrade||demo||offlinePhone||!(bridge||deviceStore.backed())||!!window.webkit?.messageHandlers?.leafDashboard
 $('phonePage').innerHTML=(demo?'<div class=previewNote>Sample library · Changes reset. <a href="/phone">My library</a></div>':'')+(screenIndex===0?phoneHome():phoneLibrary())
 if(screenIndex!==0){
  $('find').oninput=e=>{query=e.target.value;prepared=false;phoneResults()}
  phoneResults()
  const chip=document.querySelector('.phoneChips [aria-pressed="true"]')
  if(chip)chip.parentElement.scrollLeft=Math.max(0,chip.offsetLeft-24)
 }
 nativeState()
}
function phoneRefresh(){
 if(box.open||writing)return
 if(offlinePhone)phoneReconnect()
 else pull()
}
async function phoneBoot(){
 window.leafMounted=true
 active=true
 demo=!offlinePhone&&(demo||location.hostname==='localhost')
 document.body.classList.add('phone')
 if(bridge)document.body.classList.add('inApp')
 usePrefs(prefs)
 bindTablet();bindPhoneTheater();bindMiniNavigation()
 new MutationObserver(nativeState).observe(box,{attributes:true,attributeFilter:['open']})
 if(offlinePhone){
  mobileReady=true;screenIndex=1;courseMode=true;phoneRender();return
 }
 if(demo){
  ready=true;db=sample();connection='Sample library'
 }else{
  await pull()
  if(!ready&&!mobileReady)phoneError()
  setInterval(()=>{if(!document.hidden&&!document.activeElement?.matches('input,textarea,select'))pull()},15000)
  window.addEventListener('online',pull)
  window.addEventListener('focus',pull)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()})
 }
 mobileReady=true
 if(ready||!deviceStarted)phoneRender()
 releasePrompt()
 launchShortcut()
}
