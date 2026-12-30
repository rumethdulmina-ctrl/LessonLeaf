// Shared recordings and private Telegram bookmarks have separate endpoints.
// Sign-in return links carry only a public video ID, never a personal note.
let hasPersonalFolder=false,folderRequested=new URLSearchParams(location.search).get('folder')==='1'
let classDraft=new URLSearchParams(location.search).get('classVideo')
async function openRequestedFolder(){
 if(!ready||box.open||finderOpen)return
 if(classDraft&&/^[a-zA-Z0-9_-]{11}$/.test(classDraft)){
  const id=classDraft
  classDraft=null
  try{
   await readClassLibrary()
   if(box.open||finderOpen||writing)return
   const item=catalogueCache.get(id)
   if(!item)throw Error()
   window.history?.replaceState(null,'',location.pathname)
   const saved=db.find(r=>r.y===id)
   if(saved){watch(saved.id);return}
   if(!profile.ids.includes(item.preset.s)){say('Choose '+lessonLabel(subjects[item.preset.s])+' in My subjects to add this recording.');return}
   edit('','',{...item.preset,title:item.original||''});fillDraft(item)
  }catch{say('Couldn’t load this class link. Reload to try again.')}
  return
 }
 if(!folderRequested)return
 folderRequested=false
 window.history?.replaceState(null,'',location.pathname)
 openFinder()
}
function folderAnchor(url,title,topic=false){
 const ok=topic?/^https:\/\/web\.telegram\.org\/k\/#\/im\?p=-?\d+&thread=\d+$/:
  /^https:\/\/t\.me\/\+?[a-zA-Z0-9_-]{4,80}$/
 return ok.test(url)?`<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(title)}${icon('chevron-right',15)}</a>`:''
}
// Owner-only aliases and Telegram links live in the current dialog.
function indexFolder(data){
 const keys=new Map(),bookmarks=[],groups=new Map(),videos=[]
 for(const [g,ref,en,si,raw,source] of data.topics){
  const [s]=ref,group=data.groups[g]
  const alias=classKey(group+' '+data.aliases[g])
  const teacher=Object.keys(teacherNames).find(id=>alias.includes(classKey(teacherNames[id].split(' ')[0])))||'tg'+g
  if(!teacherNames[teacher])groups.set(teacher,group)
  const key=classKey([alias,en,si,raw,subjects[s],lessonLabel(subjects[s],true),teacherTerms[teacher]].join(' '))
  if(typeof source==='string'){
   bookmarks.push({group,teacher,key,s,en,si,url:source})
   continue
  }
  const rows=[]
  for(const value of source){
   const [y,day]=value.split(':')
   if(!/^[-_a-zA-Z0-9]{11}$/.test(y)||keys.has(y))continue
   keys.set(y,key)
   rows.push([y,'','',Number(day)||0,'',''])
  }
  if(rows.length)videos.push([teacher,ref,en,si,rows])
 }
 const topics=classTopics(videos)
 for(const t of topics)t.label=groups.get(t.g)||teacherNames[t.g]
 return {keys,groups,topics,bookmarks,shortcuts:data.shortcuts}
}
function combinedTopics(classes,folder){
 if(!classes)return folder?.topics||[]
 if(!folder)return classes
 const shared=new Set(classes.flatMap(t=>t.links.map(l=>l.y)))
 const extra=folder.topics.map(t=>({...t,links:t.links.filter(l=>!shared.has(l.y))}))
 return classes.concat(extra.filter(t=>t.links.length))
}
function drawBookmarks(folder,query,filter,count){
 const words=classKey(query).split(' ').filter(w=>w&&w!=='sir'&&w!=='සර්')
 const hits=folder.bookmarks.filter(row=>
  (!filter.group||filter.group===row.teacher)&&(!filter.subject||String(row.s)===filter.subject)&&
  words.every(w=>matchesClassText(row.key,w)))
 const expand=(query||filter.group||filter.subject)&&(!count||hits.length<=4)
 const root=$('privateMatches'),keep=root.querySelector('.groupLinks')?.open
 root.innerHTML=`${hits.length?`<details class=telegramHits ${expand?'open':''}>
  <summary>${classTotal(hits.length,'Telegram topic')} <span>Only you</span></summary>
  <div id=folderRows>${hits.map(({group,s,en,si,url})=>`<div class=privateTopic>
  <div><small>${esc(group)} · ${esc(lessonLabel(subjects[s]))}</small><b>${esc(sinhala?si:en)}</b></div>${folderAnchor(url,'Open Telegram',true)}</div>`).join('')}</div></details>`:''}
  <details class=groupLinks ${keep?'open':''}><summary>My Telegram groups (${folder.shortcuts.length})</summary>
  <div>${folder.shortcuts.map(([title,url])=>folderAnchor(url,title)).join('')}</div></details>`
 return hits.length
}
