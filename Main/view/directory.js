// Public, link-only list. Private data stays in the authenticated editor.
// Share this renderer between the public recordings page and both app clients.
const teacherNames={ap:'Anuradha Perera',ad:'Amila Dasanayake',rd:'Ruwan Darshana',more:'Other classes'}
const teacherTerms={ap:'AP AP2026Theory Anuradha Sir අනුරාධ පෙරේරා',ad:'AD Amila Dasanayaka අමිල දසනායක',rd:'RD Ruwan Darshana රුවන් දර්ශන Combined Maths සංයුක්ත ගණිතය',more:''}
const classSubjects=['Chemistry','Physics','Pure Maths','Applied Maths']
const recordTerms={
 'Redox':'redox oxidation reduction redox equations half reactions ඔක්සිකරණ ඔක්සිහරණ රෙඩොක්ස්',
 'Gas laws':'gases වායු නියම', 'Light and optics':'refraction prism lenses ආලෝකය',
 'Motion':'mechanics kinematics linear motion චලිතය','Force equilibrium':'equilibrium of forces',
 'Chemical calculations':'stoichiometry රසායනික ගණනය කිරීම්','Thermal physics':'heat තාපය',
 'Rotational motion':'angular motion කෝණික චලිතය','Current electricity':'ධාරා විද්‍යුතය',
 'Oscillations and waves':'waves oscillation තරංග','Complex numbers':'සංකීර්ණ සංඛ්‍යා',
 'Simple harmonic motion':'shm','Gravitational field':'gravity ගුරුත්වාකර්ෂණ',
 'Inorganic chemistry':'inorganic අකාබනික රසායනය','Organic chemistry':'organic කාබනික රසායනය'
}
const classKey=text=>studyKey(text).replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
const catalogueCache=new Map()
let classRequest=null
async function finderFetch(load){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),10000)
 try{return await load(controller.signal)}finally{clearTimeout(timeout)}
}
function classTopics(data,cache){
 return data.map(([g,ref,name,si,rows])=>{
   const [s,u,j]=ref,unit=syllabus[s][u]
   const unitText=unit?'Unit '+String(u+1).padStart(2,'0')+' · '+unit[0]:'Revision and practice'
   const lesson=unit&&j?unit[j]:name
   const preset={s,unit:unitText,lesson}
   const common=classKey([teacherNames[g],teacherTerms[g],name,si,recordTerms[name],classSubjects[s],lessonLabel(classSubjects[s],true),unitText,lessonLabel(unitText,true),lesson,lessonLabel(lesson,true)].join(' '))
   const links=rows.map(([y,title,channel,day,hint,type])=>{
    const fallback=name+(day?' · Day '+day:'')+' · youtu.be/'+y
    const item={y,title:title||fallback,original:title,channel,day,hint,type,preset}
    item.key=classKey([title,channel,hint,type,type==='Revision'?'පුනරීක්ෂණ':type==='Theory'?'සිද්ධාන්ත':'',y].join(' '))
    cache?.set(y,item)
    return item
   })
   return {g,s,u,j,common,name,si,links}
 })
}
function readClassLibrary(){
 if(!classRequest){
  classRequest=finderFetch(async signal=>{
   const r=await fetch('/api/class-recordings',{credentials:'omit',cache:'no-cache',signal})
   if(!r.ok)throw Error('Unavailable')
   return r.json()
  }).then(data=>classTopics(data,catalogueCache)).catch(e=>{classRequest=null;throw e})
 }
 return classRequest
}
function matchesClassText(haystack,term){
 if(term==='organic'||term==='කාබනික'||term==='amila'||term==='anuradha')return (' '+haystack+' ').includes(' '+term+' ')
 if(term.length<3||/^\d+$/.test(term))return (' '+haystack+' ').includes(' '+term+' ')
 return haystack.includes(term)
}
function findClassRecordings(topics,query,group='',subject='',folderKeys){
 const direct=String(query).trim().match(/(?:youtu\.be\/|[?&]v=|\/live\/|^)([a-zA-Z0-9_-]{11})(?:$|[?&])/)
 if(direct&&(catalogueCache.has(direct[1])||folderKeys?.has(direct[1])))return topics.flatMap(t=>{
  const links=t.links.filter(l=>l.y===direct[1])
  return links.length&&(!group||group===t.g)&&(subject===''||subject===String(t.s))?[{t,links}]:[]
 })
 const days=[]
 const words=classKey(query).replace(/(?:\bday|දිනය)\s*0*(\d+)\b/g,(_,d)=>{days.push(+d);return ' '}).split(/\s+/).filter(w=>w&&w!=='sir'&&w!=='සර්')
 const matches=[]
 for(const t of topics){
  if(group&&t.g!==group||subject!==''&&String(t.s)!==subject)continue
  const missing=words.filter(w=>!matchesClassText(t.common,w))
  const links=t.links.filter(l=>(!days.length||days.includes(l.day))&&missing.every(w=>matchesClassText(l.key,w)||matchesClassText(folderKeys?.get(l.y)||'',w)))
  if(links.length)matches.push({t,links})
 }
 return matches
}
function classRow(item,saved,adding,publicPage){
 const {day,original,hint,channel,type,y}=item
 const url='https://youtu.be/'+y
 const text=original||item.preset.lesson+(day?' · '+lessonLabel('Day '+day):'')
 const action=publicPage?'Add to LessonLeaf':adding?'Use link':saved?saved.done?'Open':saved.t?'Resume':'Open':'Review & add'
 const extra=hint&&!classKey(original).includes(classKey(hint))?hint:''
 return `<div class="classEntry${saved?' inLibrary':''}">
  <div class=classInfo>
   <div class=classMeta>${day?'<span>'+esc(lessonLabel('Day '+day))+'</span>':''}${type?'<span>'+esc(type)+'</span>':''}${saved?'<span>Saved</span>':''}${original?'':'<span>Title unavailable</span>'}${esc(channel)}</div>
   <b dir=auto>${esc(text)}</b>${extra?'<small dir=auto>'+esc(extra)+'</small>':''}
   <a class=classUrl href="${url}" target="_blank" rel="noopener noreferrer">${url} ↗</a>
  </div><button type=button class=classAdd data-video="${y}">${action}</button></div>`
}
function classTotal(n,noun){return n+' '+noun+(n===1?'':'s')}
function drawClassGroups(rows,results,query,{current,choose,publicPage=false,adding=false,savedByID=new Map()},keep=false){
  const n=results.reduce((a,r)=>a+r.links.length,0)
  const open=new Set(keep?[...rows.querySelectorAll('details[open]')].map(el=>el.dataset.index):[])
  rows.innerHTML=results.map(({t,links},i)=>{
   const main=sinhala?t.si:t.name,second=sinhala?t.name:t.si
   return `<details class="classGroup subj${t.s}" data-index="${i}"><summary>
    <div><small>${esc(t.label||teacherNames[t.g])} · ${esc(lessonLabel(classSubjects[t.s]))}</small>
    <b>${esc(main)} <span>${esc(second)}</span></b></div>
    <span class=classCount>${links.length}<svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m4 7 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
   </summary><div class=classItems></div></details>`
  }).join('')||(publicPage?'<div class=classEmpty><strong>No matching recordings</strong><p>Try one topic or clear the teacher and subject filters.</p></div>':'')
  for(const el of rows.querySelectorAll('details')){
   const i=+el.dataset.index
   const fill=()=>{
    if(!el.open||!current())return
    const target=el.querySelector('.classItems')
    if(!target.children.length)target.innerHTML=results[i].links.map(l=>classRow(l,savedByID.get(l.y),adding,publicPage)).join('')
   }
   el.ontoggle=fill
   if(keep?open.has(String(i)):results.length===1||n<=12||i===0&&query.trim()){
    el.open=true;fill()
   }
  }
 rows.onclick=e=>{
  const button=e.target.closest('[data-video]')
  if(!button||!current())return
  const group=results[+button.closest('.classGroup').dataset.index]
  const item=group.links.find(l=>l.y===button.dataset.video)
  if(item)choose(item,savedByID.get(item.y))
 }
}
async function classLibrary(root,state,{current,choose,publicPage=false,adding=false,savedByID=new Map()}){
 root.innerHTML='<p role=status>Loading class recordings…</p>'
 let topics
 try{topics=await readClassLibrary()}catch{
  if(current()){
   root.innerHTML='<p role=alert>Couldn’t load the class library. Check your connection.</p><button type=button class=minor>Try again</button>'
   root.querySelector('button').onclick=()=>classLibrary(root,state,{current,choose,publicPage,adding,savedByID})
  }
  return
 }
 if(!current())return
 root.innerHTML=`<div class=libraryHead>${publicPage?'':'<strong>Class library</strong>'}${languageButtons()}</div>
 <div class=classFilters>
  <input type=search id=classQuery maxlength=120 autocomplete=off placeholder="Search the title, topic, teacher or day" aria-label="Search class recordings" value="${esc(state.query)}">
  <select id=classTeacher aria-label="Teacher"><option value="">All teachers</option>${Object.entries(teacherNames).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select>
  <select id=classSubject aria-label="Subject"></select>
 </div>
 <div class=classChips>${['Anuradha','Redox Amila','RD Maths'].map(t=>`<button type=button data-example="${t}">${t}</button>`).join('')}<button type=button id=resetClasses>Clear</button></div>
 <div class=classSummary><span id=classTotal role=status></span></div>
 <div id=classResults></div>
 <p class=classNote>Video titles come from YouTube. Class posts supply extra topic and day labels. Availability depends on the uploader.</p>`
 const input=$('classQuery'),teacher=$('classTeacher'),subject=$('classSubject'),rows=$('classResults')
 teacher.value=Object.hasOwn(teacherNames,state.group)?state.group:''
 const updateSubjects=()=>{
  subject.innerHTML='<option value="">All subjects</option>'+classSubjects.map((name,i)=>`<option value="${i}">${esc(lessonLabel(name))}</option>`).join('')
  subject.value=state.subject||''
 }
 updateSubjects()
 function draw(keep=false){
  state.query=input.value;state.group=teacher.value;state.subject=subject.value
  const results=findClassRecordings(topics,state.query,state.group,state.subject)
  const n=results.reduce((a,r)=>a+r.links.length,0)
  $('classTotal').textContent=classTotal(n,'recording')+' · '+classTotal(results.length,'topic')
  drawClassGroups(rows,results,state.query,{current,choose,publicPage,adding,savedByID},keep)
  if(publicPage){
   const params=new URLSearchParams()
   if(state.group)params.set('teacher',state.group)
   if(state.subject)params.set('subject',state.subject)
   if(state.query)params.set('q',state.query)
   window.history.replaceState(null,'',location.pathname+(params.size?'?'+params:''))
  }
 }
 input.oninput=teacher.onchange=subject.onchange=()=>draw()
 root.querySelector('.classChips').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  teacher.value=subject.value=''
  input.value=btn.dataset.example||''
  if(input.value==='Anuradha'){input.value='';teacher.value='ap'}
  if(input.value==='RD Maths'){input.value='';teacher.value='rd'}
  draw()
 }
 $('finder').onstudyLanguage=()=>{updateSubjects();draw(true)}
 draw()
}
