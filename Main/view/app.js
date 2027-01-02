let canReview=false,watchTotals={}
const libraryScope=document.querySelector?.('meta[name="leaf-library"]')?.content
window.addEventListener('pageshow',e=>{if(e.persisted&&libraryScope)location.reload()})
const phoneClient=typeof phoneBoot==='function'
const $=id=>document.getElementById(id)
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const icon=(k,w=19,fill=false)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`
const subjects=['Chemistry','Physics','Pure Maths','Applied Maths'],branches=['Chemistry','Physics','Combined Maths · Pure','Combined Maths · Applied']
const symbols=['flask-conical','atom','sigma','compass'],tones=['#18b995','#9380ed','#ed9946','#479cde'],strong=['#076855','#6247b3','#93460f','#1d6199'],tints=['#d6f6ee','#edeaff','#ffeedb','#deefff']
subjects.push(...extraSubjects);branches.push(...extraSubjects)
 for(let i=4;i<subjects.length;i++){
  symbols.push(['leaf','book-open','monitor-play','compass'][i%4])
  tones.push(tones[i%4]);strong.push(strong[i%4]);tints.push(tints[i%4])
 }
const theme=i=>'--tone:'+tones[i]+';--tint:'+tints[i]+';--strong:'+strong[i]
const logo='<img class="appMark" alt="" width="36" height="36" src="/app-icon.png?v=152">'
const group=x=>x.s, key=x=>JSON.stringify([x.s,x.unit,x.lesson])
const collate=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'}).compare
const clock=t=>(t>=3600?Math.floor(t/3600)+':':'')+[Math.floor(t/60)%60,Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':')
const state=x=>x.done?'Completed':x.t?'In progress':'Unwatched'
const stamp=x=>x.done?100:x.d?Math.min(99,Math.round(x.t*100/x.d)):0
const empty=()=>({s:sub<0?subjectOrder()[0]:sub,lesson:'',title:'',unit:'',note:'',mark:false,y:'',id:crypto.randomUUID(),rev:0,t:0,d:0,at:0,done:false})
let sub=-1,mode=0,db=[],demo=new URLSearchParams(location.search).has('demo'),opened=new Set(),visible=[],prepared=false,first='',timer,editor=null,writing=0,serial=0,ready=false,playing=false,autoSaving=false,syncIssue=false
const box=$('box'), toasts=$('notice')
function say(s){clearTimeout(timer);toasts.textContent=s;toasts.classList.add('show');timer=setTimeout(()=>toasts.classList.remove('show'),3500)}
function sample(){
 let a=[]
 function add(s,unit,lesson,list){
  for(let [title,d,t,note='',mark=false] of list){let n=a.length
   a.push({...empty(),s,unit,lesson,title,d,t,note,mark,done:t===d,at:t?100-n:0,id:'sample'+n})}
 }
 add(1,'Unit 02 · Mechanics','Motion in a straight line',[
  ['Distance and displacement',2540,2540,'Review the worked example on page 12.'],
  ['Velocity–time graphs',4680,2340,'Watched half. Start at the triangle area example.',true],
  ['Equations of motion',3330,0,'Try questions 4 and 5 before watching.']])
 add(1,'Unit 02 · Mechanics','Newton’s laws of motion',[['Forces and free-body diagrams',2220,2220],['Mass and acceleration',1800,1800,'Use the resultant force.'],['Action and reaction pairs',3020,740]])
 add(1,'Unit 02 · Mechanics','Work, energy and power',[['Work done by a force',2190,2190],['Conservation of energy',1870,0]])
 add(1,'Unit 03 · Waves','Simple harmonic motion',[['Amplitude and frequency',1900,1900],['Pendulum experiments',2400,2400]])
 add(0,'Unit 01 · Atomic structure','The nuclear atom',[['Subatomic particles',1290,1290],['Atomic number and mass number',2400,2400],['Isotopes',2750,2750,'Calculate the weighted mean.',true]])
 add(0,'Unit 01 · Atomic structure','Electron configuration',[['Shells and subshells',1500,1500],['Orbitals',1750,1750],['Ionisation energy',2200,1200,'Check the exception for oxygen.']])
 add(0,'Unit 02 · Bonding','Types of bonding',[['Ionic bonding',2200,2200],['Covalent bonding',2460,2460],['Metallic bonding',1810,1810]])
 add(0,'Unit 02 · Bonding','Molecular geometry',[['Electron pair repulsion',1120,1120],['Shapes of molecules',2140,0],['Bond angles',1920,0]])
 add(2,'Unit 01 · Algebra','Quadratic equations',[['Finding the roots',2630,2630],['Completing the square',2900,2900],['The discriminant',1700,225,'Redo question 2.',true]])
 add(2,'Unit 02 · Calculus','Differentiation',[['First principles',2600,0],['The power rule',2400,0]])
 add(3,'Unit 01 · Vectors','Vector addition',[['Magnitude and direction',2230,2230],['Resolving vectors',3410,0],['Resultant forces',2000,0]])
 return a
}
function frond(){
 let body=''
 for(let [x,y,r,k] of [[15,230,-33,.84],[33,224,26,1.15],[134,228,55,1.1],[259,201,-18,.68]]){
 body+=`<g transform="translate(${x},${y}) rotate(${r}) scale(${k})"><path d="M0 0Q-19 -77 6 -168"/>`
 for(let i=0;i<6;i++)for(let s of [-1,1]){
 let h=63-i*6,j=22-i*2
 body+=`<g transform="translate(${-7+((i-2)**2)*.8} ${-25-i*22-6*s}) scale(${s} 1) rotate(${-i*6})"><path d="M0 0Q12 -${j+15} ${h} -${j}Q${h*.64} -2 0 0Z M0 0Q17 -${j-4} ${h} -${j}"/></g>`
 }
 body+='</g>'
 }
 return '<svg viewBox="0 0 248 230" stroke="#8cc5a7" fill="none" stroke-width="1">'+body+'</svg>'
}
const tabs=['Dashboard','In progress','My notes','Bookmarks'],navIcons=['layout-dashboard','clock-3','notebook-pen','bookmark']
function sidebar(){
 let num=db.filter(x=>x.t&&!x.done).length
 $('side').innerHTML=`<div class="brand">${logo}LessonLeaf</div><nav>${tabs.map((t,i)=>`<button class="${mode===i&&sub<0?'active':''}" onclick="navigate(${i})">${icon(navIcons[i],20)}${t}${i===1?'<em>'+num+'</em>':''}</button>`).join('')}${studyShortcuts()}</nav>
 <h3>SUBJECTS</h3><nav>${subjectOrder().map(i=>`<button class="${sub===i?'active':''}" onclick="navigate(0,${i})"><span style="color:${['#7be1b3','#c1acff','#ffbe79','#91d0ff'][i%4]}">${icon(symbols[i],20)}</span>${lessonLabel(subjects[i])}</button>`).join('')}</nav>
  <div class=vine>${frond()}</div>
 ${ready?languageButtons()+themeButton()+appearanceButton()+offlineControl():''}
 <button class="switch" onclick="menu(false);showUpdates()">${icon('refresh-cw',17)} Dashboard updates</button>
 <a class="getapp"  href="/downloads${window.leafGoogle?.bridge?'':'?legacy=1'}" target="_blank" rel="noopener">${icon('download',17)} Download apps</a>
 <button ${window.leafGoogle?.bridge?'hidden':''} class="switch" onclick="location.assign('${demo?'/':'/?demo=1'}')">${icon(demo?'library':'monitor-play',17)}${demo?'Open my library':'Preview sample library'}</button>
 ${!demo&&!window.leafGoogle?'<button class="switch" onclick="menu(false);manageGoogleAccess()">'+icon('cloud-check',17)+' Google sign-in</button>':''}
 ${!demo&&window.leafGoogle?.bridge?'<button class="switch" onclick="menu(false);googleCopy()">'+icon('cloud-check',17)+' Copy to Firebase</button>':''}
 <div class=account><div class=avatar>${icon(demo?'book-open':'cloud-check',21)}</div><div>${demo?'Sample library':'My library'}<small id=sync>${demo?'Preview only':ready?'Synced':'Connecting…'}</small></div>${demo?'<button aria-label="Reset preview" title="Reset preview" onclick="location.reload()">'+icon('rotate-ccw',17)+'</button>':window.leafGoogle?'<button onclick="window.leafGoogle.leave()" aria-label="Sign out of Google" title="Sign out of Google">'+icon('log-out',17)+'</button>':'<a href="/signout-with-chatgpt?return_to=/" target="_top" title="Sign out" aria-label="Sign out">'+icon('log-out',17)+'</a>'}</div>`
}
function menu(val){document.body.classList.toggle('open',val)}
function navigate(v,s=-1){
 if(phoneClient)return phoneNavigate(v,s)
 chosenUnit='';sub=s;mode=v;$('find').value='';$('filter').selectedIndex=0
 prepared=false;menu(false);render();window.scrollTo(0,0)
 enterView($('continue'),$('charts'),$('lists'))
}
function charts(){
 $('charts').innerHTML=subjectOrder().map(i=>{
 let a=db.filter(x=>group(x)===i),n=a.filter(x=>x.done).length,p=a.length?Math.round(100*n/a.length):0
 return `<button class="card ${sub===i?'selected':''}" style="${theme(i)}" onclick="${a.length?'navigate(0,'+(sub===i?-1:i)+')':'browse('+i+')'}"><div><div class=square>${icon(symbols[i],24)}</div><b>${lessonLabel(subjects[i])}</b><small>${a.length?n+' of '+a.length+' completed':syllabus[i].length+' units · Browse'}</small></div>
 <div class=ring><svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke-width="9"><circle cx="50" cy="50" r="44" stroke="var(--tint)"/>${p?'<circle cx="50" cy="50" r="44" stroke="var(--tone)" stroke-linecap="round" transform="rotate(-90 50 50)" pathLength="100" stroke-dasharray="'+p+' 100"/>':''}</svg><strong>${p}%</strong></div></button>`
 }).join('')
 $('charts').hidden=mode!==0||prefs.charts==='hide'
}
function matchesSubject(x){return (sub<0||group(x)===sub)&&(!chosenUnit||x.unit===chosenUnit)}
function matches(x){return matchesSubject(x)&&(!mode||mode===1&&x.t&&!x.done||mode===2&&x.note.trim()||mode===3&&x.mark)}
function watchPercent(x){
 return x?.t&&x.d?`<span class=watchPct>${stamp(x)}% watched</span>`:''
}
function render(){
 if(phoneClient)return phoneRender()
 $('page').textContent=sub<0?tabs[mode]:lessonLabel(subjects[sub])
 $('heading').textContent=mode===2?'Notes by lesson':'My lessons'
 sidebar();charts();toolsBar()
 let last=db.filter(x=>matches(x)&&x.t&&!x.done).sort((a,b)=>b.at-a.at)[0]
 first=last?key(last):''
 const home=mode===0&&sub<0&&ready
 const next=last||(home&&db.find(x=>!x.done&&x.y))
 const spot=next?`<div class="spot">
 <div class=heroHead><div class="tag">${icon(next.t?'history':'circle-play',16)}${next.t?'Continue watching':'Up next'}</div>${watchPercent(next)}</div>
 <h2>${esc(recordingLabel(next.title))}</h2><p>${lessonLabel(branches[next.s])} <span>·</span> ${esc(lessonLabel(next.lesson||next.unit))}</p>
 <div class="spotActions"><button class="primary" onclick="watch('${next.id}')">${icon('play',14,true)} ${next.t?'Resume at '+clock(next.t):'Start watching'}</button>
 ${next.d?'<span class="spotLength">'+clock(next.d)+' total</span>':''}</div>
 ${next.d&&next.t?'<div class="spotProgress" aria-hidden="true"><i style="width:'+stamp(next)+'%"></i></div>':''}</div>`:
 home?`<div class="spot"><div class="tag">${icon('leaf',16)}${!db.length?'Welcome to LessonLeaf':db.every(x=>x.done)?'All caught up':'Your library'}</div>
 <h2>${db.length?'Choose your next lesson':'Start your first lesson'}</h2>
 <p>${db.length?'Save another recording to keep studying.':'Paste a video link to save your place and take notes.'}</p>
 <div class="spotActions"><button class="primary" onclick="${db.length?'openFinder()':'edit()'}">${icon(db.length?'search':'plus',17)}${db.length?'Find recordings':'Add recording'}</button>
 <button class="spotLink" onclick="${db.length?'browse()':'chooseCourse()'}">${db.length?'Syllabus':'Choose subjects'}${icon('chevron-right',15)}</button></div></div>`:''
 $('continue').innerHTML=mode===0?spot+(home?weekStrip():''):''
 list()
}
function thumb(x,i){
 const hue=group(x),j=(hue*2+i)%4
 let c=['#e3f2e7','#fce6cb','#d4e9fa','#e5defe'][j],f=['#44866b','#b27736','#367ea2','#7655be'][j]
 const art=['<circle cx="22" cy="18" r="3"/><circle cx="59" cy="33" r="3"/><path d="M3 46Q62 43 60 16T18 13L4 2M57 32L22 18l8 -2m-8 2 3 7"/>','<path d="M9 40L30 9l17 22 14 -12 18 4M9 8V40H74M30 10v30M60 20v20"/>','<path d="M8 37q16 -52 29 -10t26 -16M10 6v35h60M14 17h13M55 30h10"/>','<path d="M9 5v36h63M11 39l14 -21h22l15 -9 11 23M26 19v22M47 18v23M62 9v31"/>']
 return `<div class=thumb><svg viewBox="0 0 78 48"><rect width="78" height="48" fill="${c}"/><g fill="none" stroke="${f}" stroke-opacity=".18" stroke-width=".6">${Array.from({length:11},(_,i)=>'<path d="M'+i*8+' 0v48M0 '+i*8+'h78"/>').join('')}</g><g fill="none" stroke="${f}" stroke-width="1.3" opacity=".77">${art[j]}</g></svg><span>${icon('play',12,true)}</span></div>`
}
function row(x,i){
 let p=stamp(x),status=state(x)
 return `<div class=row><span class=seq>${String(i+1).padStart(2,'0')}</span>
 <button class=name onclick="watch('${x.id}')">${thumb(x,i)}<div class=info><b>${esc(recordingLabel(x.title))}</b><small class="${mode===2?'long':''}">${x.note?icon('sticky-note',13)+esc(x.note):x.y?'YouTube recording':'No notes yet'}</small></div></button>
 <div class=times style="--tone:${x.done?'#2fb386':'#9077ec'}">${x.t&&!x.done?clock(x.t)+(x.d?' / '+clock(x.d):' saved'):x.d?clock(x.d):x.done?'Finished':'Not started'}<div class=track><div style="width:${p}%"></div></div></div>
 <span class="state ${x.done?'done':x.t?'progress':''}">${icon(x.done?'circle-check':x.t?'circle-pause':'circle',15)}${x.t&&!x.done&&x.d?p+'% watched':status}</span>
 <div class=actions><button class="mini ${x.mark?'marked':''}" aria-label="${x.mark?'Remove bookmark':'Bookmark'}" title="${x.mark?'Remove bookmark':'Bookmark'}" onclick="bookmark('${x.id}')">${icon('bookmark',19,x.mark)}</button><button class=mini title="Edit recording" aria-label="Edit recording" onclick="edit('${x.id}')">${icon('square-pen',18)}</button></div></div>`
}
let visibleItems=[]
function renderRows(group){return group.map(([item,i])=>row(item,i)).join('')}
function list(){
 if(phoneClient)return phoneRender()
 const m=new Map(),q=$('find').value.toLowerCase().trim(),filter=$('filter').value
 $('chosen').textContent=prefs.completed==='hide'&&!mode&&!q&&!$('filter').selectedIndex?'Unfinished':filter; $('filter').disabled=mode===1
 for(let x of db){
   let k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)
 }
 const order=subjectOrder()
 const all=[...m.values()].sort(([a],[b])=>(order.indexOf(a.s)-order.indexOf(b.s))||collate(a.unit,b.unit)||collate(a.lesson,b.lesson))
 let prev=null,html='';visible=[];visibleItems=[]
 for(let g of all){
  let x=g[0],k=key(x)
  const rows=[]
  if(!matchesSubject(x))continue
  const filtered=$('filter').selectedIndex
  g.sort((a,b)=>collate(a.title,b.title)).forEach((y,i)=>{
   if(!matches(y)||filtered&&filter!==state(y))return
   if(y.done&&prefs.completed==='hide'&&!mode&&!filtered&&!q)return
   if(!q||libraryMatch(y,q))rows.push([y,i])
  })
  if(!rows.length)continue
  visibleItems.push(rows)
  if(!prepared&&(prefs.expand==='all'||k===first||!first&&!visible.length||mode>0||q||$('filter').selectedIndex))opened.add(k)
  if(!prev||x.unit!==prev.unit||x.s!==prev.s){
   html+=`<div class=unit style="${theme(group(x))}"><b>${icon(symbols[group(x)],19)} ${lessonLabel(branches[x.s])}</b>${icon('chevron-right',15)}<span>${esc(lessonLabel(x.unit))}</span></div>`;prev=x
  }
  const open=opened.has(k)
  html+=`<section><div class=lessonHead><button class=title onclick="toggle(${visible.length})" aria-expanded="${open}">${icon('chevron-right',18)}${esc(groupLabel(x.lesson))}</button><span class=tally>${g.filter(y=>y.done).length}/${g.length} completed</span><button class=plus onclick="edit('', '${x.id}')" aria-label="Add recording under ${esc(lessonLabel(x.lesson||x.unit))}">${icon('plus',16)}<span>Add recording</span></button></div>${open?renderRows(rows):''}</section>`
  visible.push(k)
 }
 prepared=true
 updateFoldButton()
 $('lists').innerHTML=html||(!db.length&&ready?`<div class=blank><span class="blankIcon">${icon('layers',23)}</span><h2>Save recordings by unit</h2><p>Browse your syllabus or try the sample library to see how it works.</p><button class=minor onclick="browse()">Browse syllabus</button> <button class=minor onclick="location.assign('/?demo=1')">Preview with samples</button></div>`:`<div class=blank><h2>No matching recordings</h2><p>${['Try a different search or add a recording.','Start a recording to see it here.','Add notes to a recording to see them here.','Use the bookmark icon next to a recording to save it here.'][mode]}</p><button class=minor onclick="navigate(0)">All recordings</button></div>`)
}
function updateFoldButton(){
 const full=visible.every(k=>opened.has(k))
 $('foldall').innerHTML=full?icon('chevrons-down-up',16)+'Collapse all':icon('chevrons-up-down',16)+'Expand all'
 $('foldall').hidden=!visible.length;$('foldall').onclick=()=>{visible.forEach(k=>full?opened.delete(k):opened.add(k));list()}
}
const viewMotions=new WeakMap()
function enterView(...areas){
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
 let i=0
 for(const area of areas)if(area?.animate){
  viewMotions.get(area)?.cancel()
  const motion=area.animate([{opacity:.5,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:235,delay:Math.min(i++,5)*12,fill:'backwards',easing:'cubic-bezier(.2,.87,.23,1)'})
  viewMotions.set(area,motion)
 }
}
function expandLesson(group,expanding,heading,items,rows){
 const button=group.querySelector(heading)
 button.setAttribute('aria-expanded',String(expanding))
 if(expanding){
  group.insertAdjacentHTML('beforeend',rows())
  enterView(...Array.from(group.querySelectorAll(items)).slice(0,6))
 }else for(const el of group.querySelectorAll(items))el.remove()
}
function toggle(i){
 const k=visible[i],expanding=!opened.has(k)
 if(expanding)opened.add(k);else opened.delete(k)
 const section=$('lists').querySelectorAll?.('section')[i]
 if(!section)return list()
 expandLesson(section,expanding,'.title','.row',()=>renderRows(visibleItems[i]))
 updateFoldButton()
}
function search(){prepared=false;list()}
if(!phoneClient){$('find').oninput=search;$('filter').onchange=search}
document.addEventListener('keydown',e=>{if(!box.open&&e.key==='Escape')menu(false);if(!box.open&&!finderOpen&&(!phoneClient||$('find'))&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('find').focus()}})
const get=id=>db.find(x=>x.id===id)
function showSync(value){if(phoneClient)return phoneSync(value);if($('sync')&&!demo)$('sync').textContent=value}
async function request(input,path='/api/recordings',signal){
 const scope=libraryScope?{'X-LessonLeaf-Library':libraryScope}:{}
 const r=await (window.leafGoogle?.request||fetch)(path,input?{method:'POST',keepalive:path==='/api/recordings'||path==='/api/study',headers:{...scope,'Content-Type':'application/json','X-LessonLeaf':'1'},body:JSON.stringify(input)}:{cache:'no-store',headers:scope,signal})
 if(r.status===401&&libraryScope){await clearPrivateView();location.reload();throw Error('Please sign back in.')}
 if(r.headers.get('content-type')?.includes('application/json')){
 let data=await r.json()
 if(r.ok)return data
 if(data.code==='ACCOUNT_CHANGED'){await clearPrivateView();location.reload();throw Error('Account changed.')}
 throw Error(data.message||'Changes were not saved. Try again.')
 }
 throw Error('Check your connection and sign in again.')
}
// A link from the offline syllabus can only populate a new draft.
let draftTopic=window.leafGoogle?.bridge||['/desktop','/phone'].includes(location.pathname)?new URLSearchParams(location.search).get('topic'):null
let draftVideo=new URLSearchParams(location.search).get('video')
function applyDraftTopic(){
 if(ready&&!box.open&&draftVideo&&/^[a-zA-Z0-9_-]{11}$/.test(draftVideo)){
  const video=draftVideo,title=(new URLSearchParams(location.search).get('title')||'').trim().slice(0,180)
  draftVideo=draftTopic=null
  if(window.history)window.history.replaceState(null,'',location.pathname)
  edit()
  $('link').value='https://youtu.be/'+video
  $('link').dispatchEvent(new Event('input',{bubbles:true}))
  if(title)$('link').dispatchEvent(new CustomEvent('videoTitle',{detail:title}))
  return
 }

 if(!ready||!draftTopic||box.open)return
 const value=draftTopic
 draftTopic=null
 if(!/^[0-3]-[0-9]{1,2}-[0-9]{1,2}$/.test(value))return
 const [s,u,l]=value.split('-').map(Number)
 const row=syllabus[s]?.[u]
 if(!row?.[l+1])return
 if(window.history)window.history.replaceState(null,'',location.pathname)
 if(!profile.ids.includes(s)){say('Choose '+lessonLabel(subjects[s])+' in My subjects to add this recording.');return}
 edit('','',{s,unit:unitName(row,u),lesson:row[l+1]})
}
let sharingStarted=false
async function setupRankings(){
 if(sharingStarted||!libraryScope||demo||!$('shareNotice'))return
 sharingStarted=true
 const notice=$('shareNotice')
 try{
  const {joined}=await request({op:'initialize'},'/api/study')
  if(!joined)return
  notice.innerHTML=`<span><b>Sharing as ${esc(joined)}</b>Students can see your watch and study totals in Rankings. Notes stay private.</span>
   <button type="button" onclick="stopSharing(this)">Keep private</button>
   <button type="button" aria-label="Dismiss sharing notice" class="dismissInline" onclick="this.parentNode.hidden=true">×</button>`
  notice.hidden=false
 }catch{sharingStarted=false}
}
async function stopSharing(button){
 button.disabled=true
 try{
  await request({op:'visibility',show:false},'/api/study')
  $('shareNotice').hidden=true
  say('Your study and watch time are private.')
 }catch{button.disabled=false;say('Couldn’t turn off sharing. Reconnect and try again.')}
}
async function pull(){
 if(demo||writing||box.open||finderOpen||phoneClient&&offlinePhone)return
 const start=++serial
 const controller=typeof AbortController!=='undefined'?new AbortController():null
 const deadline=controller?setTimeout(()=>controller.abort(),10000):null
 try{
  const {personalFolder,reviewCount:pendingReports,items,plan,week,videoSearch,watchTotals:totals,preferences,release,canReview:reviewEnabled,profile:course}=await request(undefined,'/api/recordings',controller?.signal)
  const coursesChanged=course&&profile.rev!==course.rev
  if(start!==serial||box.open||finderOpen)return
  const folderChanged=hasPersonalFolder!==(personalFolder===true)
  hasPersonalFolder=personalFolder===true
  if(coursesChanged){
   profile=course
   if(!profile.ids.includes(sub)){sub=-1;chosenUnit='';prepared=false}
  }
  const reportChanged=syncReport(plan,week,videoSearch)
  watchTotals=totals||{}
  canReview=reviewEnabled===true
  reportBadge(pendingReports)
  if(release&&release!==dashboardVersion)nextRelease=release
  const changed=preferences&&preferences.rev!==saved.rev
  if(changed){saved=preferences;if(active){usePrefs(saved.current);prepared=false;opened.clear()}}
  const selectedItems=items.filter(x=>profile.ids.includes(x.s))
  const revisions=new Map(db.map(item=>[item.id,item.rev]))
  if(!ready&&!demo)rememberBlack(prefs.theme==='oled')
  const refresh=!ready||folderChanged||changed||reportChanged||coursesChanged||selectedItems.length!==db.length||selectedItems.some(x=>revisions.get(x.id)!==x.rev)
  if(refresh){db=selectedItems;ready=true;render()}
  if(refresh||!deviceLive)cacheLibrary()
  restoredConnection()
  setupRankings().then(refreshPersonalScore)
  releasePrompt()
  showSync('Synced')
  prepareResume()
  applyDraftTopic()
  openRequestedFolder()
  if(phoneClient?mobileReady:window.leafGoogle?.bridge&&pendingShortcut==='copy')launchShortcut()
 }catch(e){
  if(start!==serial)return
  showSync('Sync unavailable');deviceLost()
  if(phoneClient){if(!ready)phoneError();return}
  if(!ready&&!deviceStarted)$('lists').innerHTML='<div class="blank"><h2>Couldn’t load your library</h2><p>'+esc(e.message)+'</p><button class=minor onclick="location.reload()">Try again</button> <a target="_top" href="/">Return to LessonLeaf</a></div>'
 }finally{if(deadline)clearTimeout(deadline)}
}
async function commit(x,remove=false){
 if(writing)return false
 ++serial;writing++;showSync('Saving…')
 if($('problem'))$('problem').textContent=''
 const copy={...x}
 try{
  if(!demo)copy.rev=(await request({...copy,remove})).rev
  x.rev=copy.rev
  const i=db.findIndex(a=>a.id===x.id)
  if(i>=0)db.splice(i,1)
  if(!remove)db.unshift(copy)
  cacheLibrary()
  // Progress writes must not rebuild the dashboard behind the player.
  if(editor&&box.open&&editor.id===x.id)viewerDirty=true
  else render()
  showSync('Synced')
  return true
 }catch(e){
  showSync('Not saved')
  if(box.open&&$('problem'))$('problem').textContent=e.message
  else say(e.message)
  return false
 }finally{writing--}
}
async function bookmark(id){const x=get(id);if(await commit({...x,mark:!x.mark}))say(x.mark?'Bookmark removed':'Bookmarked')}
function youtube(t){
 if(!t)return ''
 const id=linkID(t.trim())
 if(id)return id
 throw Error('Use a YouTube video link beginning with https://')
}
function secs(str){
 str=str.trim()
 if(!str)return 0
 if(!/^\d+(:[0-5]?\d){0,2}$/.test(str))throw Error('Use mm:ss or hh:mm:ss for the time.')
 const t=str.split(':').reduce((a,b)=>60*a+Number(b),0)
 if(t>864000)throw Error('Time is too large.')
 return t
}
let viewerDirty=false
function closeBox(){
 if(writing)return
 endQueue();cancelLookup();stopTracking();box.close();box.innerHTML='';editor=null;playing=false;autoSaving=false;syncIssue=false
 if(viewerDirty){viewerDirty=false;render()}
 pull()
}
box.oncancel=e=>{e.preventDefault();if(box.classList.contains('theater'))theaterMode(false);else if(editor)finish();else closeBox()}
function topbar(title,action='closeBox()'){return `<div class=dialoghead><h2>${esc(title)}</h2><button type=button class=mini onclick="${action}" aria-label="Close">${icon('x')}</button></div>${demo?'<div class=previewNote>Sample library · Changes reset when you reload. <a href="/">Open my library</a></div>':''}`}
function edit(id='',parent='',preset=null){
 cancelLookup()
 if(phoneClient&&!ready){phoneReconnect();return}
 const x=id?{...get(id)}:empty()
 if(preset)Object.assign(x,preset)
 if(parent){const {unit,lesson,s}=get(parent);Object.assign(x,{unit,lesson,s})}
 box.className=''
 box.innerHTML=`${topbar(id?'Edit recording':'Add recording')}<form id=entry>
 ${queueBar()}
 <button type=button class=findSource onclick="openFinder()">
 ${icon('search',18)} Find recordings <span>YouTube · Telegram</span></button>
 <div class=linkReview>
 <label><span>${icon('link',17)} YouTube link</span><input id=link type=url autocomplete=off autocorrect=off spellcheck=false placeholder="Paste your YouTube link" value="${x.y?'https://youtu.be/'+x.y:''}"></label>
 <div class=lookupRow><div id=lookupStatus role=status aria-live=polite>Paste a link to suggest details. You can edit every field.</div><button type=button id=lookupAgain hidden>Find details</button></div>
 <div id=linkPreview hidden></div>
 <div id=fallbackConsent hidden><p>For a public video, you can share just its video ID with Noembed to look up the title.</p><button type=button id=publicLookup>Look up public title</button></div></div>
 <label>Subject<select id=subject>${subjectOrder().map(i=>'<option value="'+i+'" '+(x.s===i?'selected':'')+'>'+lessonLabel(branches[i])+'</option>').join('')}</select></label>
 ${active?`<label>Unit<select id=unit required></select></label><label hidden id=ownUnit>Unit name<input id=customUnit disabled maxlength=180></label>
 <label>Lesson (optional)<select id=lesson></select></label><label hidden id=ownLesson>Lesson name<input id=customLesson disabled maxlength=180></label>`:`<label>Unit<input required maxlength=180 id=unit list=units placeholder="Unit 02 · Mechanics" value="${esc(x.unit)}"><datalist id=units></datalist></label>
 <label>Lesson (optional)<input maxlength=180 id=lesson list=lessons placeholder="Motion in a straight line" value="${esc(x.lesson)}"><datalist id=lessons></datalist></label>`}
 <label>Recording title (optional)<input maxlength=180 id=title placeholder="Auto-numbered if left blank" value="${esc(x.title)}"><small id=titleTranslation hidden></small></label>
 <div class=recordTimes><label>Duration<input id=length placeholder="Auto on playback" value="${x.d?clock(x.d):''}"></label><label>Resume at<input id=stamp value="${clock(x.t)}" placeholder="mm:ss"></label></div>
 <label>Short note<textarea maxlength=12000 id=note placeholder="Where did you leave off?">${esc(x.note)}</textarea></label>
 <div role=alert id=problem></div><div class=fields>${id?'<button type=button id=del>Remove</button>':''}<button class=minor type=button onclick="closeBox()">Cancel</button><button class=primary>Save recording</button></div></form>`
 function hints(){
 const items=db.filter(y=>y.s===+$('subject').value)
 for(let k of ['unit','lesson'])$(k+'s').innerHTML=[...new Set(items.filter(y=>k==='unit'||y.unit===$('unit').value.trim()).map(y=>y[k]).filter(Boolean))].map(str=>'<option value="'+esc(str)+'"></option>').join('')
 }
 if(active)pickers(x)
 else{$('subject').onchange=$('unit').oninput=hints;hints()}
 wireLookup(x,!!id)
 if(id)$('del').onclick=async()=>{if($('del').textContent==='Remove'){$('del').textContent='Confirm removal';return}if(await commit(x,true)){closeBox();say('Recording removed')}}
 $('entry').onsubmit=async e=>{
 e.preventDefault()
 try{
 const read=k=>active&&(k==='unit'||k==='lesson')?picked(k):$(k).value.trim()
 let y=youtube(read('link')),t=secs(read('stamp')),d=secs(read('length'))
 if(!read('unit'))throw Error('Choose a unit.')
 if(!read('title')&&!y&&!read('note'))throw Error('Add a YouTube link, a title or a note.')
 const title=read('title')||autoTitle(+$('subject').value,read('unit'),read('lesson'))
 if(d&&t>d)throw Error('Resume time is longer than the recording.')
 const data={...x,s:+$('subject').value,title,unit:read('unit'),lesson:read('lesson'),note:read('note'),y,t,d,done:t===x.t&&x.y===y?x.done:!!d&&t===d,at:t!==x.t?Date.now():x.at}
 if(await commit(data)){
 opened.add(key(data))
 if(advanceQueue(data))return
 closeBox();navigate(0,group(data))
 if(data.done&&prefs.completed==='hide'){if(phoneClient)phoneStatus='Completed';else $('filter').selectedIndex=1;list()}
 say(demo?'Saved in sample library':'Recording saved')
 }
 }catch(e){$('problem').textContent=e.message}
 }
 box.showModal()
 if(phoneClient){$('link').type='url';$('link').inputMode='url';$('link').autocapitalize='none';$('stamp').inputMode=$('length').inputMode='numbers-and-punctuation'}
 if(!phoneClient||parent||preset)$('link').focus()
}
function watch(id){
 editor={...get(id)}; const x=editor
 box.className=x.y?'viewer hasMovie':'viewer'
 box.innerHTML=`${topbar(recordingLabel(x.title),'finish()')}<p>${lessonLabel(branches[x.s])} · ${esc(lessonLabel(x.unit))}${x.lesson?' · '+esc(lessonLabel(x.lesson)):''}</p>
 <div class=studyDesk>${x.y?playbackSurface(x):emptyPlayer(x)}<section class=notePane>
 <details class=manualTime ${x.y?'':'open'}><summary>Time controls</summary><div class=fields><label>Resume at<input id=watchTime value="${clock(x.t)}"></label><label>Duration<input id=duration value="${x.d?clock(x.d):''}" placeholder="hh:mm:ss"></label>
 <button class=minor onclick="half()">Watched half</button><button class=minor id=markDone onclick="complete()"></button></div>
 </details><div class=markerBar><label for="notes">Short notes</label>${x.y?'<button id="addMarker" type="button">'+icon('clock-3',16)+' Add timestamp</button>':''}</div>
 <textarea aria-label="Short notes" id=notes maxlength=12000 placeholder="Where should you start next time?">${esc(x.note)}</textarea><div id=noteMarkers></div>
 <div id=problem role=alert></div><div class=fields><button class=minor onclick="closeBox()">Discard unsaved</button><button class=primary onclick="finish()">Save & close</button></div></section></div>`
 box.showModal();box.scrollTop=0
 if(x.y){if(phoneClient)attachMini();watchStart($('movie'),x)}
 updateWatch();setupMarkers()
 $('watchTime').onchange=$('duration').onchange=()=>{if(readTime()){editor.done=!!editor.d&&editor.t===editor.d;editor.at=Date.now();seek()}}
}
function updateWatch(){
 const x=editor
 if(document.activeElement!==$('watchTime'))$('watchTime').value=clock(x.t)
 if(document.activeElement!==$('duration'))$('duration').value=x.d?clock(x.d):''
 $('markDone').textContent=x.done?'Undo completion':'Mark complete'
 if(x.y&&$('autoProgress')){const label=(syncIssue?'Sync unavailable':writing?'Saving…':playing?'Auto-saving':'Resume')+' · '+clock(x.t)+(x.d?' / '+clock(x.d):' · Duration loads when you play')
  if($('autoProgress').textContent!==label)$('autoProgress').textContent=label
 }
 if(x.y){
  const url='https://www.youtube.com/watch?v='+x.y+'&t='+x.t+'s'
  if($('external').href!==url)$('external').href=url
  if($('qualityExternal')&&$('qualityExternal').href!==url)$('qualityExternal').href=url
  if($('playedPart')?.style)$('playedPart').style.width=(x.d?100*x.t/x.d:0)+'%'
 }
}
function readTime(){
 try{
 const d=secs($('duration').value),t=secs($('watchTime').value)
 if(d&&t>d)throw Error('Check the duration and resume time.')
 editor.d=d;editor.t=t;return true
 }catch(e){$('problem').textContent=e.message;return false}
}
function seek(){
 meterRead(null,2);if(playMeter)playMeter.position=null
 playing=false;updateWatch()
 if(currentPlayer?.seekTo){try{currentPlayer.seekTo(editor.t,true);return}catch{}}
 $('movie')?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'seekTo',args:[editor.t,true]}),'https://www.youtube.com')
}
function half(){if(!readTime())return;if(!editor.d){$('problem').textContent='Enter the full duration to find the halfway point.';$('duration').focus();return}editor.done=false;editor.t=Math.floor(editor.d/2);editor.at=Date.now();seek()}
function complete(){if(readTime()){editor.done=!editor.done;updateWatch()}}
async function finish(){
 if(!editor||closingPlayer)return
 if(sessionSeen&&playing)readPlayer(currentPlayer)
 if(!readTime())return
 closingPlayer=true
 const x=editor
 while(writing)await new Promise(r=>setTimeout(r,70))
 if(x!==editor)return
 x.note=$('notes').value
 if(JSON.stringify(x)===JSON.stringify(get(x.id))||await commit(x))closeBox()
 closingPlayer=false
}
let lastSave=0,currentPlayer=null,playerPoll=0,sessionSeen=false,saveQueued=false,closingPlayer=false
function stopTracking(){
 playbackCleanup?.();playbackCleanup=null
 meterStop()
 if(playerPoll)clearInterval(playerPoll);playerPoll=0
 const previous=currentPlayer
 currentPlayer=null
 // Remove the API's listeners on close even if a subsequent video starts immediately.
 try{previous?.destroy?.()}catch{}
 sessionSeen=playing=saveQueued=false
}
function startTracking(frame){
 const x=editor
 meterStart(x)
 sessionSeen=closingPlayer=false
 lastSave=0
 const live=()=>frame===$('movie')&&playerState?.frame===frame&&x===editor
 const connect=()=>{
  if(frame!==$('movie')||x!==editor||!window.YT?.Player||currentPlayer)return
  try{
   currentPlayer=new window.YT.Player(frame,{events:{
    onReady:e=>{if(!live())return;playerState.ready();playerState.rates(e.target);readPlayer(e.target)},
    onStateChange:e=>{if(!live())return;if(e.data===1)playerState.rates(e.target);readPlayer(e.target,e.data)},
    onPlaybackRateChange:e=>{if(live())$('playSpeed').value=String(e.data)},
    onAutoplayBlocked:()=>{if(live())playerState.blocked()},
    onError:()=>{if(live())playerState.failed()}
   }})
  }catch{}
 }
 if(!document.createElement)return
 const release=playbackCleanup
 playbackCleanup=()=>{
  if(window.onYouTubeIframeAPIReady===connect)window.onYouTubeIframeAPIReady=null
  release?.()
 }
 if(window.YT?.Player)connect()
 else{
  window.onYouTubeIframeAPIReady=connect
  if(!$('ytFrameLib')){
   const js=document.createElement('script')
   js.id='ytFrameLib';js.src='https://www.youtube.com/iframe_api'
   js.onerror=()=>{js.remove();if(live())$('playSpeed').title='Use the speed settings in YouTube'}
   document.head.appendChild(js)
  }
 }
 playerPoll=setInterval(()=>{if(!currentPlayer)connect();readPlayer(currentPlayer)},1000)
}
function readPlayer(player,state){
 if(!player||player!==currentPlayer||!editor||!player.getCurrentTime)return
 try{playerReading(player.getDuration(),player.getCurrentTime(),state??player.getPlayerState(),player.getPlaybackRate?.())}catch{}
}
function playerReading(duration,current,state,rate){
 const x=editor
 if(!x?.y||closingPlayer)return
 if(Number.isFinite(state))playerState?.state(state)
 meterRead(current,state,rate)
 const previous=playing
 if(state===1){playing=true;sessionSeen=true}
 if([0,2,3,5,-1].includes(state))playing=false
 const end=state===0&&sessionSeen
 const before=x.d
 if(Number.isFinite(duration)&&duration>=1&&duration<=864000){
  x.d=Math.floor(duration)
  x.t=Math.min(x.d,x.t)
 }
 if(sessionSeen&&Number.isFinite(current)&&current>=0&&(playing||previous||state===2||end)){
  const seconds=Math.min(Math.floor(current),x.d||864000)
  if((seconds>0||x.t<=1||previous&&state===2)&&x.t!==seconds){
   x.t=seconds
   x.at=Date.now()
   if(playing&&x.d&&x.t+1<x.d)x.done=false
  }
 }
 if(end){x.done=true;x.t=x.d||x.t;x.at=Date.now();sessionSeen=false}
 updateWatch()
 if(end||previous&&!playing||x.d!==before||playing&&Date.now()-lastSave>=5000)savePosition()
}
async function savePosition(){
 const x=editor
 if(!x?.y||syncIssue||closingPlayer||!$('notes'))return
 if(writing){saveQueued=true;return}
 x.note=$('notes').value
 lastSave=Date.now()
 if(JSON.stringify(x)===JSON.stringify(get(x.id)))return
 const ok=await commit(x)
 if(editor!==x)return
 syncIssue=!ok
 if($('autoProgress'))updateWatch()
 if(saveQueued){saveQueued=false;savePosition()}
}
function flushPosition(){
 if(!editor?.y||closingPlayer)return
 readPlayer(currentPlayer)
 if(playMeter?.running)sendMeter(true)
 savePosition()
}
window.addEventListener('pagehide',flushPosition)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPosition()})
window.addEventListener('message',e=>{
 const m=$('movie')
 if(!editor?.y||!m||e.source!==m.contentWindow||e.origin!=='https://www.youtube.com')return
 let event;try{event=JSON.parse(e.data)}catch{return}
 if(event?.event==='onError'){playerState?.failed();return}
 if(event?.event==='onAutoplayBlocked'){playerState?.blocked();return}
 if(event?.event==='onReady')playerState?.ready()
 const v=event?.info
 if(v&&typeof v==='object')playerReading(v.duration,v.currentTime,v.playerState,v.playbackRate||currentPlayer?.getPlaybackRate?.())
})
// Startup falls through to the on-device library on slow connections.
const launchTimer=phoneClient?null:setTimeout(()=>showDeviceView(true),60)
function revealLibrary(){
 const start=$('launch')
 if(!start||start.hidden||start.inert)return
 clearTimeout(launchTimer)
 if($('deviceReader')||!start.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){start.hidden=true;return}
 start.inert=true
 start.style.pointerEvents='none'
 const fade=start.animate([{opacity:1},{opacity:0}],{duration:185,easing:'ease-out'})
 fade.onfinish=fade.oncancel=()=>{start.hidden=true}
}
async function boot(){
 $('lists').innerHTML='<div class=blank>Loading your library…</div>'
 if(!demo&&location.hostname==='localhost')demo=true
 active=true
 usePrefs(prefs);sidebar();toolsBar()
 if(demo){ready=true;db=sample();render()}
 else{await pull();setInterval(()=>{if(!document.hidden)pull()},15000);window.addEventListener('focus',pull);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()})}
}
if(demo&&new URLSearchParams(location.search).get('panel')==='rankings'){
 saved.current=prefs={...prefs,theme:'dark'}
}
loadStudyLang()
launchAppearance()
startDevice()
if(phoneClient)phoneBoot();else boot().finally(revealLibrary)
