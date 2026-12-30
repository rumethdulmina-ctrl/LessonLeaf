let saved={rev:0,current:initialSettings,previous:null,undo:false},prefs=initialSettings
let active=false,chosenUnit='',nextRelease=''
try{active=localStorage.getItem('lessonleaf-dashboard')===dashboardVersion}catch{}
function usePrefs(p){
 prefs=p
 const d=document.body.dataset
 for(const k of ['theme','density','text','accent'])d[k]=p[k]
 setAppearance(p)
}
function themeButton(){
 const dark=prefs.theme!=='light'
 const moon='<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" aria-hidden="true"><path d="M20.9 13.4A9 9 0 0 1 10.6 3.1a7.5 7.5 0 0 0 10.3 10.3Z"/></svg>'
 return `<button type="button" class="switch themeSwitch" onclick="switchTheme()">${dark?icon('sun',18):moon}${dark?'Light mode':'Dark mode'}</button>`
}
async function switchTheme(){
 if(!ready||writing)return
 const current=prefs,settings={...prefs,theme:prefs.theme==='light'?'dark':'light'}
 const payload={settings,rev:saved.rev,undo:false}
 ++serial;writing++
 usePrefs(settings)
 try{
  saved=demo?{rev:saved.rev+1,current:settings,previous:current,undo:true}:(await request(payload,'/api/preferences')).preferences
  usePrefs(saved.current);cacheLibrary()
  if(phoneClient&&box.open)box.close()
  render()
 }catch{
  usePrefs(current)
  say('Couldn’t save your theme. Sync and try again.')
 }finally{writing--}
}
function activate(){
 active=true
 try{localStorage.setItem('lessonleaf-dashboard',dashboardVersion)}catch{}
 usePrefs(saved.current);prepared=false;render()
 say('Updated · Open Browse syllabus or Ask LessonLeaf')
}
function subjectOrder(){
 const order=profile.ids
 return !order.includes(prefs.first)?order:[prefs.first,...order.filter(i=>i!==prefs.first)]
}
function toolsBar(){
 $('tools').hidden=!active
 releasePrompt()
 const filter=$('unitFilter')
 filter.hidden=sub<0
 if(sub>=0){
  const units=unique(db.filter(r=>r.s===sub).map(r=>r.unit)).sort(collate)
  if(!units.includes(chosenUnit))chosenUnit=''
  filter.innerHTML='<option value="">All recorded units</option>'+units.map(u=>option(u,chosenUnit)).join('')
  filter.hidden=!units.length
 }
}
const unique=values=>[...new Set(values.filter(Boolean))]
const unitName=(unit,i)=>'Unit '+String(i+1).padStart(2,'0')+' · '+unit[0]
const otherKey='__other_lessonleaf__'
function catalogue(s){
 return [...syllabus[s].map((a,i)=>[unitName(a,i),...a.slice(1)]),
  ['Revision and practice','Unit revision','Past paper discussion','Model paper discussion','MCQ practice','Structured questions','Essay questions',...(s<2?['Practical class']:[])]]
}
function option(v,selected,label=lessonLabel(v)){
 return `<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(label)}</option>`
}
function picked(k){
 const v=$(k).value
 return (v===otherKey?$(k==='unit'?'customUnit':'customLesson').value:v).trim()
}
function pickers(x){
 const subject=$('subject'),unit=$('unit'),lesson=$('lesson')
 function custom(k,field){
  const visible=$(k).value===otherKey
  $('own'+field).hidden=!visible
  const f=$('custom'+field)
  f.disabled=!visible;f.required=visible&&k==='unit'
  if(visible){f.value='';f.focus()}
 }
 function options(items,current,key){
  return option('',current,key==='lesson'?(sinhala?'ඒකකය පමණයි':'Unit only'):'Choose a unit…')+unique([...items,current]).map(v=>option(v,current)).join('')+option(otherKey,current,'Add a custom '+key+'…')
 }
 function populateLessons(current){
  const s=+subject.value
  const predefined=catalogue(s).find(u=>u[0]===unit.value)?.slice(1)||[]
  const existing=db.filter(r=>r.s===s&&r.unit===unit.value).map(r=>r.lesson)
  lesson.innerHTML=options([...predefined,...existing],current,'lesson')
  lesson.disabled=!unit.value
  lesson.value=current||''
  custom('lesson','Lesson')
 }
 function populateUnits(current,topic){
  const s=+subject.value
  unit.innerHTML=options([...catalogue(s).map(a=>a[0]),...db.filter(r=>r.s===s).map(r=>r.unit)],current,'unit')
  unit.value=current
  populateLessons(topic);custom('unit','Unit')
 }
 subject.value=String(x.s)
 subject.onchange=()=>populateUnits('','')
 unit.onchange=()=>{populateLessons('');custom('unit','Unit')}
 lesson.onchange=()=>custom('lesson','Lesson')
 populateUnits(x.unit||(x.rev===0&&x.s===sub?chosenUnit:''),x.lesson)
}
function autoTitle(s,unit,lesson){
 const group=db.filter(x=>x.s===s&&x.unit===unit&&x.lesson===lesson)
 const titles=new Set(group.map(r=>r.title))
 let n=group.length+1
 while(titles.has('Recording '+n))n++
 return 'Recording '+n
}
function browse(selected=sub<0?subjectOrder()[0]:sub){
 box.className='catalog'
 box.innerHTML=`${topbar('Browse syllabus')}<p>Sri Lanka GCE A/L</p>${languageButtons()}
 <div class=seg>${subjectOrder().map(i=>`<button id="area${i}" onclick="browseArea(${i})">${lessonLabel(subjects[i])}</button>`).join('')}</div>
 <label>Unit<select id=areaUnit></select></label>
 <label class=csearch>${icon('search',17)}<input type=search id=topicFind aria-label="Search syllabus" placeholder="Find a unit or lesson"></label>
 <div id=topicSummary></div><div id=topics></div>`
 browseArea(selected,selected===sub?chosenUnit:"")
 box.showModal()
}
function browseArea(s,selected=''){
 subjectOrder().forEach(i=>$('area'+i).setAttribute('aria-pressed',s===i?'true':'false'))
 const units=catalogue(s),filter=$('areaUnit'),search=$('topicFind')
 filter.innerHTML=option('',selected,'All units')+units.map(([name])=>option(name,selected)).join('')
 filter.value=units.some(a=>a[0]===selected)?selected:''
 search.value=''
 const rows=db.filter(x=>x.s===s)
 function results(){
  const q=search.value.trim().toLowerCase()
  const counts=new Map()
  for(const r of rows)counts.set(key(r),(counts.get(key(r))||0)+1)
  const output=[]
  units.forEach(([name,...lessons],i)=>{
   if(filter.value&&name!==filter.value)return
   let content=''
   const topics=['',...lessons]
   topics.forEach((lesson,idx)=>{
    const j=idx-1, label=groupLabel(lesson), destination=lessonLabel(lesson||name)
    if(q&&!studySearch([name,lesson],q))return
    const count=counts.get(key({s,unit:name,lesson}))||0
    content+=`<div class=topic><span>${esc(label)}${count?`<small>${count} recording${count===1?'':'s'}</small>`:''}</span>
    ${count?`<button class=mini title="Show recordings" aria-label="Show recordings for ${esc(destination)}" onclick="openTopic(${s},${i},${j},true)">${icon('list-video')}</button>`:''}
    <button class=plus onclick="openTopic(${s},${i},${j})" aria-label="Add recording to ${esc(destination)}">${icon('plus',16)} Add</button></div>`
   })
   if(content)output.push(`<details style="${theme(s)}" ${filter.value||q||!output.length?'open':''}><summary>${esc(lessonLabel(name))}</summary>${content}</details>`)
  })
  $('topics').innerHTML=output.join('')||'<p>No matching lessons. Try another unit or use Add recording for a custom lesson.</p>'
  $('topicSummary').textContent=syllabus[s].length+' units · '+syllabus[s].reduce((n,a)=>n+a.length-1,0)+' lesson topics · '+(s<2?'Short study labels':'Study groups, numbered for this app')
 }
 filter.onchange=search.oninput=results
 results()
}
function openTopic(s,i,j,show=false){
 const [unit,...lessons]=catalogue(s)[i],step={s,unit,lesson:j===-1?'':lessons[j]}
 box.close()
 if(!show){edit('','',step);return}
 navigate(0,s);chosenUnit=unit;opened.add(key(step));$('find').value=step.lesson;prepared=false;render()
}

const shortcuts=['OLED Black','Dark mode','Light mode','Larger text','Normal text','Compact layout','Comfortable layout','Hide completed','Show completed','Physics first','Applied Maths first','Purple accent','Blue accent','Green accent','Expand all lessons','Auto expand','Hide charts','Show charts','My progress','What should I watch next?','Reset appearance']
const settingNames={custom:'Custom colour',typeface:'Font',corners:'Buttons',surface:'Style',motion:'Motion',theme:'Theme',density:'Spacing',text:'Text size',completed:'Completed recordings',charts:'Progress charts',accent:'Accent',first:'First subject',expand:'Open lessons'}
function interpret(message){
 const q=message.toLowerCase().trim().replace(/[.,!?]/g,' ').replace(/\s+/g,' ').trim()
 const change={}
 if(/^(?:please )?reset (?:appearance|layout|settings)$/.test(q))return {...initialSettings}
 if(/\b(delete|remove|erase|reset|never|don’t|don't|not|except|without)\b/.test(q))return null
 if(/\boled\b|\b(?:true|deep|pure) black\b/.test(q))change.theme='oled'
 else if(/\bdark\b/.test(q))change.theme='dark'
 else if(/\blight\b/.test(q))change.theme='light'
 if(/\b(compact|dense|tighter)\b/.test(q))change.density='compact'
 else if(/\b(roomier|comfortable|spacious)\b/.test(q))change.density='comfortable'
 if(/\b(text|font|type|lettering)\b/.test(q)){
  if(/\b(big|bigger|large|larger|increase|enlarge)\b/.test(q))change.text='larger'
  else if(/\b(normal|standard|smaller|regular|default)\b/.test(q))change.text='normal'
 }
 const visibility=/\b(hide|hide the|turn off|disable|hidden)\b/.test(q)?'hide':/\b(show|bring back|turn on|enable|visible)\b/.test(q)?'show':''
 if(visibility&&/\b(completed|finished|watched|done)\b/.test(q))change.completed=visibility
 if(visibility&&/\b(rings?|charts?|circles?)\b/.test(q))change.charts=visibility
 if(/\b(expand|open) all\b/.test(q))change.expand='all'
 if(/\b(auto expand|automatic|collapse all)\b/.test(q))change.expand='auto'
 const color=q.match(/\b(blue|purple|green)\b/)
 if(color)change.accent=color[1]
 if(/\b(first|top|prioriti[zs]e)\b/.test(q)){
  const index=[/\bchem(istry)?\b/,/\bphysics\b/,/\bpure\b/,/\bapplied\b/].findIndex(regex=>regex.test(q))
  if(index>=0)change.first=index
 }
 return Object.keys(change).length?{...prefs,...change}:null
}
function settingChanges(a,b){
 return Object.keys(choices).filter(k=>a[k]!==b[k]).map(k=>{
  const label=v=>k==='first'?(v<0?'Default':lessonLabel(subjects[v])):v
  return `<li><b>${settingNames[k]}</b> ${esc(label(a[k]))} → ${esc(label(b[k]))}</li>`
 }).join('')
}
let proposed=null,requestToken=null,session=0,lastMessage='',reviewDraft=''
function coach(tab='instant'){
 if(!canReview)tab='instant'
 if(writing)return
 if(!ready){say('Wait for your library to finish syncing.');return}
 menu(false);session++;proposed=null
 box.className='coach'
 box.innerHTML=`${topbar('Ask LessonLeaf')}
 <div class=seg ${canReview?'':'hidden'}><button onclick="coach()" aria-pressed="${tab==='instant'}">${icon('sparkles',16)} Instant</button><button onclick="coach('review')" aria-pressed="${tab==='review'}">${icon('messages-square',16)} Daily review</button></div>
 <div id=conversation></div>`
 if(!box.open)box.showModal()
 if(tab==='review')return reviewPanel()
 $('conversation').innerHTML=`<p>Built-in commands for your dashboard. Try a suggestion or type your own. This tab works without a live AI model.</p>
 <div class=bubble>What would you like to change?</div><div class=chips>${shortcuts.map((c,i)=>`<button onclick="ask(${i})">${c}</button>`).join('')}</div>
 <div id=discussion aria-live=polite></div>
 <form id=askForm class=compose><input required id=message maxlength=1500 placeholder="Try “Put Chemistry first”" aria-label="Dashboard command"><button class=primary aria-label="Send command">${icon('send',17)}</button></form>
 <div class=under><button id=undoButton onclick="previewChange(saved.previous,true)" ${saved.undo?'':'hidden'}>${icon('rotate-ccw',15)} Undo last change</button><button onclick="coach('review')" ${canReview?'':'hidden'}>Suggest a feature</button></div>`
 $('askForm').onsubmit=e=>{e.preventDefault();ask()}
}
function ask(index){
 const message=typeof index==='number'?shortcuts[index]:$('message').value.trim()
 if(!message||writing)return
 $('message').value=''
 lastMessage=message
 const region=$('discussion')
 region.innerHTML=`<div class="bubble mine">${esc(message)}</div><div id=answer class=bubble></div>`
 const text=message.toLowerCase(),change=interpret(message)
 if(change)previewChange(change)
 else if(/\bundo\b/.test(text)&&saved.undo)previewChange(saved.previous,true)
 else if(/\b(progress|covered|summary|how much)\b/.test(text)){
  $('answer').innerHTML=subjectOrder().map(i=>{
   const r=db.filter(x=>x.s===i)
   return `<div>${lessonLabel(subjects[i])} · ${r.filter(x=>x.done).length}/${r.length} complete · ${r.filter(x=>x.t&&!x.done).length} in progress</div>`
  }).join('')
 }else if(/\b(next|resume|continue)\b/.test(text)){
  const r=db.filter(x=>!x.done&&x.y).sort((a,b)=>b.at-a.at)[0]
  $('answer').innerHTML=r?`${esc(recordingLabel(r.title))} · ${esc(lessonLabel(r.lesson||r.unit))}<br><button class=minor onclick="box.close();watch('${r.id}')">${r.t?'Resume at '+clock(r.t):'Start watching'}</button>`:'No unfinished YouTube links. Add a recording to a unit to get started.'
 }else if(!canReview)$('answer').textContent='I don’t recognise that command. Try one of the suggestions above.'
 else $('answer').innerHTML=`I don’t have that command. You can send it to ChatGPT for the daily review.<br><button class=minor onclick="reviewDraft=lastMessage;coach('review')">Review draft</button>`
 box.scrollTop=box.scrollHeight
}
function swatch(p){
 const order=!profile.ids.includes(p.first)?profile.ids:[p.first,...profile.ids.filter(s=>s!==p.first)]
 const button=accentColor(p)
 return `<div class=swatch style="--highlight:${button};--swatchBg:${p.theme==='oled'?'#000':p.theme==='dark'?'#10221f':'#f7f9f9'};--swatchInk:${p.theme!=='light'?'white':'#192e2b'};font-size:${p.text==='larger'?16:14}px">
 <div><strong>My lessons</strong><span>Add recording</span></div>
 ${order.map(s=>`<div style="padding-block:${p.density==='compact'?2:6}px">${p.charts==='show'?'<i style="border-color:'+tones[s]+'"></i>':''}${lessonLabel(subjects[s])}</div>`).join('')}</div>`
}
function previewChange(p,undo=false){
 if(!validSettings(p)||writing)return
 proposed={settings:p,rev:saved.rev,undo}
 const summary=settingChanges(prefs,p)
 if(undo)$('discussion').innerHTML='<div id=answer class=bubble></div>'
 $('answer').innerHTML=summary?`<b>${undo?'Undo preview':'Preview'}</b><ul>${summary}</ul>${swatch(p)}
 <small>${demo?'Applies to this sample only.':'Applies to your synced dashboard.'}</small>
 <div class=fields><button class=minor onclick="coach()">Cancel</button><button id=applyChange class=primary onclick="confirmChange()">${undo?'Undo change':'Apply change'}</button></div>
 <div id=problem role=alert></div>`:'Your dashboard already uses those settings.'
 box.scrollTop=box.scrollHeight
}
async function confirmChange(){
 if(!proposed||writing)return
 ++serial;writing++
 const p=proposed
 $('applyChange').disabled=true
 try{
  saved=demo?{rev:saved.rev+1,current:p.settings,previous:p.undo?null:prefs,undo:!p.undo}:(await request(p,'/api/preferences')).preferences
  usePrefs(saved.current);cacheLibrary()
  prepared=false;opened.clear();render()
  if(box.open){box.close();box.innerHTML=''}
  say(p.undo?'Change undone':'Dashboard updated · Undo in Ask LessonLeaf')
 }catch(e){
  if($('problem'))$('problem').textContent=e.message
  if($('applyChange'))$('applyChange').disabled=false
 }finally{writing--}
}
function drawInbox(requests){
 const states={pending:'Waiting for review',reviewed:'Reviewed',updated:'Updated',clarify:'More detail needed'}
 $('history').innerHTML=requests.length?requests.map(r=>`<article>
 <div><strong>${states[r.status]}</strong> · ${new Date(r.created).toLocaleDateString()}</div>
 <p>${esc(r.detail)}</p>${r.status==='pending'?`<button class=minor onclick="withdraw('${r.id}')">Withdraw</button>`:`<div class=bubble>${esc(r.answer)}</div>`}</article>`).join(''):'<p>No requests yet.</p>'
}
async function reviewPanel(){
 const turn=session
 $('conversation').innerHTML=`<p>Suggest a change for everyone. The app owner and daily ChatGPT task can read submitted ideas. Keep passwords, private links and personal data out of your request.</p>
 <form id=ideaForm><label>What should change?<textarea id=idea required maxlength=1500 placeholder="For example, let me sort lessons by the date I watched them.">${esc(reviewDraft)}</textarea></label>
 <div id=problem role=alert></div><div class=fields><button class=primary id=submitIdea ${demo?'disabled':''}>${icon('send',16)} Send for daily review</button></div></form>
 <p>Reviewed daily at 9 am in Sri Lanka. Tested improvements can roll out to all devices. Your reply appears here.</p>
 <h3>My requests</h3><div id=history aria-live=polite>Loading…</div>`
 if(demo){$('history').textContent='Open your own library to send requests.';return}
 $('idea').oninput=()=>{reviewDraft=$('idea').value;requestToken=null}
 $('ideaForm').onsubmit=e=>{
  e.preventDefault()
  const detail=$('idea').value.trim()
  if(!detail)return
  if(requestToken?.detail!==detail)requestToken={op:'send',detail,id:crypto.randomUUID()}
  updateInbox(requestToken)
 }
 try{
  const data=await request(null,'/api/requests')
  if(session===turn&&$('history'))drawInbox(data.requests)
 }catch(e){if(session===turn&&$('history'))$('history').textContent=e.message}
}
function withdraw(id){updateInbox({op:'withdraw',id})}
async function updateInbox(data){
 if(demo||writing)return
 writing++;++serial
 const turn=++session
 $('problem').textContent='';$('submitIdea').disabled=true;$('idea').disabled=true
 try{
  const result=await request(data,'/api/requests')
  if(data.op==='send'){requestToken=null;reviewDraft=''}
  if(turn!==session||!$('history'))return
  drawInbox(result.requests)
  if(data.op==='send')$('idea').value=''
  $('problem').textContent=data.op==='withdraw'?'Request withdrawn.':'Sent for review.'
 }catch(e){if(turn===session&&$('problem'))$('problem').textContent=e.message}
 finally{
  writing--
  if(turn===session&&$('submitIdea')){$('submitIdea').disabled=false;$('idea').disabled=false}
 }
}
