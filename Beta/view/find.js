// Public discovery and temporary pasted messages have different data paths.
// Only explicit public searches contact the server. Pasted class text stays
// inside the dialog and is dropped on close. Review opens a normal draft.
let linkQueue=null,finderOpen=false
function endQueue(){linkQueue=null}
function queueBar(){
 const q=linkQueue
 if(!q)return ''
 return `<div class=batchHead><span>Recording ${q.index+1} of ${q.items.length}</span>
 <button type=button onclick="advanceQueue()">${q.index+1===q.items.length?'Finish without saving':'Skip'}</button>
 ${q.index+1<q.items.length?'<label><input type=checkbox id=keepTopic '+(q.keep?'checked':'')+'>Keep this unit and any lesson for the next link</label>':''}</div>`
}
function advanceQueue(record){
 const q=linkQueue
 if(!q)return false
 q.keep=!!$('keepTopic')?.checked
 if(++q.index>=q.items.length){
  endQueue()
  if(!record)closeBox()
  return false
 }
 const preset=q.keep&&record?{s:record.s,unit:record.unit,lesson:record.lesson}:null
 cancelLookup();box.close();edit('','',preset)
 fillDraft(q.items[q.index])
 return true
}
function fillDraft(item){
 const input=$('link')
 input.value='https://youtu.be/'+item.y
 input.dispatchEvent(new Event('input',{bubbles:true}))
 if(item.preset)input.dispatchEvent(new CustomEvent('folderLesson',{detail:item.preset}))
 if(item.title)input.dispatchEvent(new CustomEvent('videoTitle',{detail:item.title}))
 input.scrollIntoView?.({block:'nearest'})
}
function findWords(text,q){
 const normalized=text.normalize('NFKC').toLowerCase()
 const words=q.normalize('NFKC').toLowerCase().split(/\s+/)
 if(words.every(w=>normalized.includes(w)))return true
 if(typeof studyKey!=='function')return false
 const sample=text.slice(0,350)
 const both=studyKey([text,recordingLabel(sample,true),recordingLabel(sample,false)].join(' '))
 return words.every(w=>both.includes(studyKey(w)))
}
function publicSource(value){
 const v=value.trim()
 const feed=s=>/^(?:UC[\w-]{22}|PL[\w-]{12,48}|UU[\w-]{22})$/.test(s)
 if(feed(v))return {kind:'youtube',id:v}
 if(/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(v))return {kind:'telegram',id:v.replace(/^@/,'').toLowerCase()}
 try{
  const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v)
  if(u.username||u.password||u.port)return null
  const h=u.hostname.replace(/^(?:www|m)\./,''),p=u.pathname
  const channel=p.match(/^\/(?:s\/)?([a-zA-Z][a-zA-Z0-9_]{3,31})(?:\/\d+)?\/?$/)?.[1]
  if(h==='t.me'&&channel)return {kind:'telegram',id:channel.toLowerCase()}
  if(h==='youtube.com'||h==='youtu.be'){
   const id=u.searchParams.get('list')||p.match(/^\/channel\/([\w-]+)\/?$/)?.[1]||''
   if(feed(id))return {kind:'youtube',id}
  }
 }catch{}
 return null
}
function pasteResults(text,q){
 const rows=[],seen=new Set()
 let prior='',dupes=0
 for(const line of text.slice(0,60000).split(/\r?\n/)){
  const lineLinks=[...line.matchAll(/(?:^|[\s([\]<>"'·:])((?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"'\])]+)/gi)]
  const clean=line.replace(/(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube\.com|youtu\.be|t\.me)\/\S*/gi,'').replace(/[\[\]()|]+/g,' ').replace(/^[\s:•–-]+|[\s:•–-]+$/g,'').slice(0,180)
  if(!lineLinks.length){if(clean)prior=clean;continue}
  for(const hit of lineLinks){
   const y=linkID(hit[1].replace(/[.,!;]+$/,''))
   if(!y)continue
   const title=clean||prior
   if(!findWords(title+' '+y,q))continue
   if(seen.has(y)){dupes++;continue}
   seen.add(y);rows.push({kind:'paste',title,y,source:'Pasted link'})
  }
  prior=''
 }
 return {rows,dupes}
}
function sourceName(s){return s.kind==='telegram'?'@'+s.id:'YouTube · '+s.id}
function openFinder(queryText=''){
 if(!ready||writing||finderOpen||editor)return
 const inDraft=!!$('entry')&&box.open
 if(box.open&&!inDraft)return
 finderOpen=true
 const dialog=document.createElement('dialog')
 dialog.id='finder';dialog.className='planDialog'
 dialog.setAttribute('aria-label','Find recordings')
 document.body.appendChild(dialog)
 let imported=[],importName='',page='online',q=String(queryText||'').slice(0,100),pasted='',localQ='',generation=0,results=[],selected=new Set(),lastSearch=null
 function leave(){
  generation++;dialog.close();dialog.remove();finderOpen=false
  pasted='';imported=[];results=[];selected.clear()
  if(phoneClient)nativeState()
 }
 dialog.oncancel=e=>{e.preventDefault();leave()}
 function choose(items){
  if(!items.length)return
  const first=items[0]
  leave()
  if(!inDraft){
   if(items.length>1)linkQueue={items,index:0,keep:false}
   edit('','',first.preset?{...first.preset,title:first.original||''}:null)
  }
  fillDraft(first)
 }
 function searches(){
  const video='https://www.youtube.com/results?search_query='+encodeURIComponent(q)
  const telegram='https://www.google.com/search?q='+encodeURIComponent('site:t.me '+q)
  return `<div class=webSearch><a href="${esc(video)}" target="_blank" rel="noopener noreferrer">${icon('video',18)} Search YouTube</a><a href="${esc(telegram)}" target="_blank" rel="noopener noreferrer">${icon('send',17)} Telegram via Google</a></div>`
 }
 function cards(rows,note=''){
  const seen=new Set()
  results=rows.filter(r=>{
   const k=r.y||r.postUrl||r.library||r.source+'/'+r.post
   if(seen.has(k))return false
   seen.add(k);return true
  })
  selected.clear()
  const queueable=results.filter(r=>r.y&&!db.some(x=>x.y===r.y))
  const many=!inDraft&&queueable.length>1
  const grid=results.map((r,i)=>{
   const saved=r.library?get(r.library):r.y?db.find(x=>x.y===r.y):r.postUrl?db.find(x=>x.note.split('\n')[0]===r.postUrl):null
   const tg=r.kind==='telegram'||r.kind==='file',url=r.postUrl|| (tg?'https://t.me/'+r.source.slice(1)+'/'+r.post:'')
   const source=saved?'My library · '+lessonLabel(subjects[saved.s]):tg?'Telegram · '+r.source:r.kind==='paste'?r.source:'YouTube · '+r.source
   const title=saved?saved.title:r.title||'YouTube · '+r.y
   const displayTitle=recordingLabel(title)
   const symbol=saved?'library':tg?'send':'video'
   return `<article class="sourceResult ${tg?'tg':''}">
    <span class=sourceIcon>${icon(symbol,19)}</span><div><small>${esc(source)}</small>
    <b>${esc(displayTitle)}</b>${displayTitle===title?'':'<small>'+esc(title)+'</small>'}
    ${saved?'<p>'+esc(lessonLabel(saved.lesson||saved.unit))+' · '+(saved.done?'Completed':saved.t?'Resume at '+clock(saved.t):'Already saved')+'</p>':r.caption&&r.caption!==title?'<p>'+esc(r.caption)+'</p>':''}
    <div class=sourceActions>
    ${saved&&!inDraft?'<button data-watch="'+i+'">'+(saved.t&&!saved.done?'Resume':'Open recording')+'</button>':r.y?'<button data-use="'+i+'">'+(inDraft?'Use this link':'Review & add')+'</button>':''}
    ${tg&&!r.y&&!inDraft&&!saved?'<button data-file="'+i+'">Review post</button>':''}
    ${tg?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Open Telegram post</a>':''}
    ${r.y&&!saved?'<a target="_blank" rel="noopener noreferrer" href="https://youtu.be/'+esc(r.y)+'">YouTube</a>':''}
    </div></div>
    ${many&&r.y&&!saved?'<input type=checkbox data-pick="'+i+'" aria-label="Select '+esc(title)+'">':''}</article>`
  }).join('')
  $('sourceResults').innerHTML=`<div class=sourceStatus role=status>${esc(note)}</div>${many?'<div class="batchFooter"><button id="selectLinks">Select up to 20</button><button class=primary disabled id="reviewLinks">Review selected</button></div>':''}${grid}`
  if(many){
   const boxes=[...dialog.querySelectorAll('[data-pick]')]
   function sync(){
    selected=new Set(boxes.filter(b=>b.checked).map(b=>+b.dataset.pick))
    for(const b of boxes)b.disabled=!b.checked&&selected.size>=20
    $('reviewLinks').disabled=!selected.size
    $('reviewLinks').textContent=selected.size?'Review '+selected.size+' links':'Review selected'
    $('selectLinks').textContent=selected.size?'Clear selection':boxes.length>20?'Select first 20':'Select all'
   }
   for(const b of boxes)b.onchange=sync
   $('selectLinks').onclick=()=>{boxes.forEach((b,i)=>b.checked=!selected.size&&i<20);sync()}
   $('reviewLinks').onclick=()=>choose([...selected].map(i=>results[i]))
   sync()
  }
 }
 const filter={group:'',subject:''}
 const savedByID=new Map(db.filter(x=>x.y).map(x=>[x.y,x]))
 let shared=null,personal=null,topics=[]
 function showOnline(){
  const ticket=generation,current=()=>ticket===generation&&dialog.isConnected
  const remote=!demo&&(studyPlan.sources.length||hasVideoSearch)
  let serial=0,pending=false
  $('sourceArea').innerHTML=`<div class="libraryHead finderTools">
   <div class=sourceInfo><button data-page=sources>${icon('sliders-horizontal',16)} ${studyPlan.sources.length?classTotal(studyPlan.sources.length,'source'):'Sources'}</button><button data-page=paste>${icon('copy',16)} Paste links</button></div>${languageButtons()}</div>
   <form id=searchSources><div class=discoverLine>
   <input id=discoverTerm type=search maxlength=100 autocomplete=off placeholder="Topic, teacher or day" aria-label="Search recordings and topics" value="${esc(q)}">
   <button id=findNow class=primary aria-label="${remote?'Search public sources':'Search recordings'}">${icon('search',18)}${remote?' Sources':''}</button></div>
   <div class=classFilters><select id=classTeacher aria-label="Teacher"></select><select id=classSubject aria-label="Subject"></select></div></form>
   <div class=classChips>${['Anuradha','Redox Amila','RD Maths'].map(t=>`<button type=button data-example="${t}">${t}</button>`).join('')}<button id=resetClasses>Clear</button></div>
   <p>My library · ${hasPersonalFolder?'Paper &amp; Revision · ':''}Class videos${remote?'<br>Submit to also search public sources.':''}</p>
   <div id=classLoad role=status></div><div id=folderLoad role=status></div>
   <div id=searchDest></div><div id=sourceResults></div><div id=privateMatches></div>
   <div class=classSummary><span id=classTotal role=status></span></div><div id=classResults></div>`
  const input=$('discoverTerm'),teacher=$('classTeacher'),subject=$('classSubject'),rows=$('classResults')
  function options(){
   teacher.innerHTML='<option value="">All teachers</option>'+[...Object.entries(teacherNames),...(personal?.groups||[])].map(([v,n])=>`<option value="${esc(v)}">${esc(n)}</option>`).join('')
   subject.innerHTML='<option value="">All subjects</option>'+[...new Set([...classSubjects.keys(),...profile.ids])].map(i=>`<option value="${i}">${esc(lessonLabel(subjects[i]))}</option>`).join('')
   teacher.value=filter.group;subject.value=filter.subject
  }
  function chooseClass(item,saved){
   if(saved&&!inDraft){leave();watch(saved.id);return}
   if(!profile.ids.includes(item.preset.s)){
    $('classTotal').textContent='Select '+lessonLabel(subjects[item.preset.s])+' in My subjects to add this class.'
    $('classTotal').scrollIntoView?.({block:'nearest'});return
   }
   choose([item])
  }
  function draw(keep=false){
   const term=q.trim(),filtered=!!(term||filter.group||filter.subject)
   const matches=findClassRecordings(topics,term,filter.group,filter.subject,personal?.keys)
   const ids=new Set(matches.flatMap(r=>r.links.map(l=>l.y)))
   const bookmarks=personal?drawBookmarks(personal,term,filter,ids.size):0
   const byTeacher=filter.group?new Set(topics.filter(t=>t.g===filter.group).flatMap(t=>t.links.map(l=>l.y))):null
   const local=filtered?db.filter(x=>!ids.has(x.y)&&(!inDraft||x.y)&&(!byTeacher||byTeacher.has(x.y))&&
     (!filter.subject||filter.subject===String(x.s))&&
     findWords([x.title,x.unit,x.lesson,subjects[x.s],lessonLabel(x.unit,true),lessonLabel(x.lesson,true),x.note,x.y].join(' '),term)
   ).map(x=>({library:x.id,y:x.y,title:x.title,source:subjects[x.s]})):[]
   const data=lastSearch?.q===term?lastSearch.data:null
   const items=(data?.items||[]).filter(i=>!ids.has(i.y))
   const info=[]
   if(local.length)info.push(classTotal(local.length,'saved recording'))
   if(pending)info.push('Searching public sources…')
   if(data&&remote)info.push(items.length+' additional public results')
   if(data?.error)info.push(data.error)
   if(data?.failed?.length)info.push('Couldn’t reach '+data.failed.join(', ')+'.')
   $('searchDest').innerHTML=data||pending?searches():''
   if(info.length||items.length)cards([...local,...items],info.join(' · '))
   else{$('sourceResults').replaceChildren();results=[];selected.clear()}
   $('classTotal').textContent=ids.size?classTotal(ids.size,'recording')+' · '+classTotal(matches.length,'topic'):''
   drawClassGroups(rows,matches,term,{current,choose:chooseClass,savedByID,adding:inDraft},keep)
   if(!ids.size&&!local.length&&!items.length&&!bookmarks&&filtered&&!pending&&!dialog.querySelector('[aria-busy=true]'))
    rows.innerHTML='<div class=classEmpty><strong>No matching recordings or topics</strong><p>Try a shorter name or clear your filters.</p></div>'
  }
  function refresh(){
   q=input.value;filter.group=teacher.value;filter.subject=subject.value
   serial++;pending=false;lastSearch=null;$('findNow').disabled=false
   draw()
  }
  input.oninput=teacher.onchange=subject.onchange=refresh
  dialog.querySelector('.classChips').onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   teacher.value=subject.value=''
   input.value=b.dataset.example||''
   refresh()
   if(!input.value)input.focus()
  }
  $('searchSources').onsubmit=async e=>{
   e.preventDefault()
   if(q!==input.value)refresh()
   const term=q.trim()
   if(!term||pending)return
   const id=++serial
   let data={}
   if(remote){
    pending=true;$('findNow').disabled=true;draw(true)
    try{data=await request({q:term},'/api/discover')}
    catch{data.error='Public sources unavailable.'}
    if(!current()||serial!==id)return
    pending=false;$('findNow').disabled=false
   }
   lastSearch={q:term,data};draw(true)
  }
  async function loadPart(node,label,read,save){
   node.setAttribute('aria-busy','true');node.textContent='Loading '+label+'…'
   try{
    const data=await read()
    if(!current())return
    save(data)
    topics=combinedTopics(shared,personal)
    node.replaceChildren()
   }catch{
    if(!current())return
    node.innerHTML=`Couldn’t load ${label}. <button type=button class=minor>Try again</button>`
    node.querySelector('button').onclick=()=>loadPart(node,label,read,save)
   }
   node.removeAttribute('aria-busy')
   draw(!!rows.querySelector('details'))
  }
  dialog.onstudyLanguage=()=>{options();draw(true)}
  options()
  if(!shared)loadPart($('classLoad'),'class videos',readClassLibrary,data=>{shared=data})
  if(hasPersonalFolder&&!personal)loadPart($('folderLoad'),'your folder',
   ()=>finderFetch(signal=>request(null,'/api/personal-folder',signal)),data=>{personal=indexFolder(data);options()})
  draw()
 }
 function showPaste(){
  $('sourceArea').innerHTML=`<p>Paste messages from your class or a list of YouTube links. Include a lesson title above each link if available.</p>
   <details class=importGroup><summary>Search a Telegram class export</summary>
    <p>In Telegram Desktop, open one class group, choose Export chat history and select JSON. Choose that chat’s result.json below. Include video messages for post links. Up to 12 MB.</p>
    <input aria-label="Telegram chat JSON" id=classExport type=file accept="application/json,.json">
    <div id=fileStatus role=status>${esc(importName)}</div></details>
   <textarea aria-label="Class messages or YouTube links" maxlength=60000 id=pasteList placeholder="Lesson title and the YouTube link…">${esc(pasted)}</textarea>
   <input type=search id=pasteQuery aria-label="Filter pasted links" placeholder="Filter by topic or teacher" value="${esc(localQ)}">
   <p class=localInfo>Text stays on this device until you close this window. Reviewing a video sends its ID for lookup. Check titles before saving.</p><div id=sourceResults></div>`
  const run=()=>{
   pasted=$('pasteList').value;localQ=$('pasteQuery').value.trim()
   const {rows,dupes}=pasteResults(pasted,localQ)
   const matches=imported.filter(r=>findWords(r.keywords+' '+r.title,localQ))
   const hits=[...rows,...matches]
   cards(hits.slice(0,100),!pasted&&!imported.length?'':!hits.length?'No matching links. Try another word or include full links.':hits.length+' matches'+(dupes?' · '+dupes+' repeats removed':'')+(hits.length>100?' · First 100 shown':''))
  }
  $('pasteList').oninput=$('pasteQuery').oninput=run
  $('classExport').onchange=async e=>{
   const node=e.target,file=node.files[0]
   if(!file)return
   try{
    if(file.size>12*1024*1024)throw Error('Choose a smaller JSON export up to 12 MB.')
    const content=await file.text()
    if(!node.isConnected||node.files[0]!==file)return
    imported=exportedLinks(JSON.parse(content))
    importName=imported.length+' video links in this class export'
   }catch(err){imported=[];importName=err instanceof SyntaxError?'Choose a valid Telegram Desktop JSON file.':err.message}
   if(node.isConnected){$('fileStatus').textContent=importName;run()}
  }
  if(pasted||imported.length)run()
 }
 function showSources(){
  $('sourceArea').innerHTML=`<p>Use a public Telegram channel with web previews, a YouTube playlist URL or a YouTube channel ID starting with UC.</p>
  <form id=sourceAdd><div class=discoverLine><input id=publicSource required maxlength=400 aria-label="Public channel or playlist" placeholder="@channel or playlist link"><button class=primary>Add</button></div></form>
  <div id=sourceError role=alert></div>
  <div class=sourceList>${studyPlan.sources.map((s,i)=>`<div>${icon(s.kind==='youtube'?'video':'send',18)}<span>${esc(sourceName(s))}</span><button data-remove="${i}">Remove</button></div>`).join('')}</div>
  <p>Up to six sources sync privately with your account. Telegram receives the topic when you search its public channels. YouTube feeds cover recent uploads only. ${hasVideoSearch?'YouTube also receives your search terms.':'Full YouTube search opens on YouTube.'}</p>
  <p>Private groups and channels without a public preview can’t be searched directly. Use Paste links for messages you can access.</p>
  <p><a class="settingsLaunch" href="/telegram" target="_blank" rel="noopener noreferrer">Open Telegram device settings</a> to sign into Telegram Web separately. Your Telegram session stays outside LessonLeaf.</p>`
  $('sourceAdd').onsubmit=e=>{
   e.preventDefault()
   const s=publicSource($('publicSource').value)
   if(!s){$('sourceError').textContent='Use a public @username, t.me channel, YouTube playlist or channel ID.';return}
   if(studyPlan.sources.some(v=>v.kind===s.kind&&v.id===s.id)){$('sourceError').textContent='You already added this source.';return}
   if(studyPlan.sources.length>=6){$('sourceError').textContent='Remove a source before adding another.';return}
   setSources([...studyPlan.sources,s])
  }
 }
 let saving=false
 async function setSources(sources){
  if(saving)return
  saving=true;writing++
  try{await changePlan({sources});lastSearch=null;if(dialog.open&&page==='sources')showSources()}
  catch(e){if($('sourceError'))$('sourceError').textContent=e.message}
  finally{saving=false;writing--}
 }
 function change(next){
  page=next;generation++;dialog.scrollTop=0
  dialog.onstudyLanguage=null
  $('finderNav').innerHTML=page==='online'?'':'<button class=minor data-page=online>← Back to search</button>'
  if(page==='online')showOnline()
  if(page==='sources')showSources()
  if(page==='paste')showPaste()
 }
 dialog.innerHTML=`<div class=dialoghead><h2>Find recordings</h2><button class=mini id=closeFinder aria-label="Close search">${icon('x')}</button></div>
 <div id=finderNav></div><div id=sourceArea></div>`
 dialog.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.id==='closeFinder'){leave();return}
  const {page:next,remove,use,watch:row,file}=b.dataset
  if(next)change(next)
  if(remove!==undefined)setSources(studyPlan.sources.filter((v,i)=>i!==+remove))
  if(file!==undefined){
   const item=results[+file],url=item.postUrl||'https://t.me/'+item.source.slice(1)+'/'+item.post
   if(telegramPost(url)){leave();openPostDraft({...item,postUrl:url})}
  }
  if(use!==undefined)choose([results[+use]])
  if(row!==undefined){
   const item=results[+row],saved=item.library?get(item.library):item.y?db.find(x=>x.y===item.y):db.find(x=>x.note.split('\n')[0]===item.postUrl)
   if(saved){leave();watch(saved.id)}
  }
 }
 change('online');dialog.showModal()
 if(phoneClient)notifyPhone('sheet')
 $('discoverTerm')?.focus()
}

// Accept only a single class export, never an entire account backup.
// Telegram files stay with Telegram. The app processes just captions and
// references locally and puts a selected post link in the editable notes.
function telegramPost(value){
 const m=String(value).trim().match(/^(?:https?:\/\/)?t\.me\/((?:c\/[1-9]\d{2,17}|[A-Za-z][A-Za-z0-9_]{3,31})\/(?:[1-9]\d{0,11}\/)?[1-9]\d{0,11})(?:\?[\w=&-]*)?$/i)
 if(!m||/^(?:addlist|joinchat|share|proxy|login|invite|settings)\//i.test(m[1]))return ''
 return 'https://t.me/'+m[1]
}
function exportedLinks(data){
 if(!data||!Array.isArray(data.messages)||data.chats||!['private_supergroup','public_supergroup','private_channel','public_channel','private_group'].includes(data.type))throw Error('Choose a single class group or channel export from Telegram Desktop.')
 const chat=String(data.id||'').replace(/^-100/,'')
 const links=new Map()
 for(let i=data.messages.length-1;i>=0;i--){
  const row=data.messages[i]
  if(row?.type!=='message')continue
  const parts=Array.isArray(row.text)?row.text:[row.text]
  const caption=parts.map(x=>typeof x==='string'?x:String(x?.text||'')).join('').slice(0,5000)
  const extra=parts.concat(Array.isArray(row.text_entities)?row.text_entities:[]).map(t=>t?.href||'').join(' ')
  const text=caption+' '+extra
  const title=(caption.replace(/https?:\/\/\S+/g,' ').replace(/\s+/g,' ').trim()||String(row.file_name||'')).slice(0,180)
  const keywords=(String(data.name||'')+' '+String(row.from||'')+' '+caption).slice(0,900)
  for(const m of text.matchAll(/(?:^|[\s(<])((?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"'\])]+)/gi)){
   const y=linkID(m[1].replace(/[.,!;]+$/,''))
   if(y&&!links.has(y))links.set(y,{kind:'paste',source:'Class export',title,keywords,y})
  }
  const url=telegramPost('https://t.me/c/'+chat+'/'+row.id)
  if(url&&data.type!=='private_group'&&(row.media_type==='video_file'||String(row.mime_type||'').startsWith('video/'))){
   const length=Number(row.duration_seconds)
   links.set(url,{kind:'file',source:'Telegram video',title:title||'Telegram video '+row.id,keywords,postUrl:url,y:'',seconds:Number.isInteger(length)&&length>0&&length<=864000?length:0})
  }
 }
 return [...links.values()]
}
function openPostDraft(r){
 const url=telegramPost(r.postUrl)
 if(!url)return
 edit()
 $('title').value=String(r.title||'').slice(0,180)
 $('note').value=url
 if(r.seconds)$('length').value=clock(r.seconds)
 const m=suggestCourse(r.title||'',r.source||'')
 if(Number.isInteger(m.s)){$('subject').value=String(m.s);$('subject').onchange()}
 if(m.unit){$('unit').value=m.unit;$('unit').onchange()}
 if(m.lesson){$('lesson').value=m.lesson;$('lesson').onchange()}
 $('lookupStatus').textContent='The Telegram post link is in your notes. Check the unit before saving.'
}
function emptyPlayer(x){
 const link=telegramPost(x.note.split('\n')[0])
 return link?`<div class="telegramPlayer">${icon('send',27)}<a class="primary" target="_blank" rel="noopener noreferrer" href="${esc(link)}">Open recording in Telegram</a><p>Use your own Telegram account. Save your place in Time controls below.</p></div>`:`<div class=placeholder>${icon('book-open-text',32)}${demo?'Sample recording · Try updating the time or notes.':'No video linked. Add a YouTube link using Edit recording.'}</div>`
}
