// A single last-synced copy per browser profile or native app installation.
let deviceView=null,deviceLive=false,deviceRevoked=false,deviceStarted=false
let deviceSaved=null
function copyStatus(){
 if(demo)return 'Sample'
 if(!deviceStarted||deviceStore.blocked())return 'Offline copy off'
 return deviceSaved===null?'Checking storage…':deviceSaved?'Saved on device':'Storage unavailable'
}
function updateCopyStatus(){
 const label=document.getElementById?.('copyStatus')
 if(label)label.textContent=copyStatus()
}
function offlineControl(){
 if(demo||!deviceStarted)return ''
 return '<button type="button" class="switch offlineControl" onclick="offlineChoice(this)">'+icon('cloud-check',18)+'<span>Offline library · '+(deviceStore.blocked()?'Off':'On')+'</span></button>'
}
async function offlineChoice(button){
 if(deviceStore.blocked()){
  deviceStore.enable(libraryScope)
  const ok=await cacheLibrary()
  say(ok?'Latest synced library saved on this device.':'Storage unavailable. Your library stays online.')
 }else{
  await deviceStore.clear(true)
  say('Offline copy removed.')
 }
 updateCopyStatus()
 button.querySelector('span').textContent='Offline library · '+(deviceStore.blocked()?'Off':'On')
}
function clearPrivateView(){
 if(window.leafGoogle?.bridge)return Promise.resolve()
 deviceRevoked=true
 deviceView?.dispose();deviceView=null
 if(deviceStore.active()&&deviceStore.active()!==libraryScope)return Promise.resolve()
 return deviceStore.clear()
}
// Keep only the account's personal summary, never board rows, nicknames or invitation links.
let ownScore=null,scoreRequestedAt=0
function savePersonalScore(me){
 if(!deviceStarted||deviceRevoked||demo||!ready||deviceStore.blocked()||!me)return
 scoreRequestedAt=Date.now()
 ownScore={at:scoreRequestedAt,seconds:Number(me.seconds)||0,place:Number(me.place)||0,shared:!!(me.alias&&me.totalShared)}
 cacheLibrary()
}
async function refreshPersonalScore(){
 if(!deviceStarted||deviceRevoked||demo||!ready||deviceStore.blocked()||Date.now()-scoreRequestedAt<300000)return
 const at=scoreRequestedAt=Date.now()
 try{
  const {me}=await request(null,'/api/study?period=today&metric=study&summary=1')
  if(at===scoreRequestedAt)savePersonalScore(me)
 }catch{}
}
function cacheLibrary(){
 if(!deviceStarted||deviceRevoked||demo||!ready||deviceStore.blocked())return
 const rows=db.map(r=>({
  s:r.s,subject:lessonLabel(branches[r.s]),unit:lessonLabel(r.unit),lesson:lessonLabel(r.lesson),
  title:recordingLabel(r.title),note:r.note,t:r.t,d:r.d,at:r.at,done:r.done,mark:r.mark
 }))
 const {theme,typeface,corners,text,surface,motion}=saved.current
 const tint=typeof accentColor==='function'?accentColor(saved.current):null
 const home={
  subjects:subjectOrder().map(s=>({s,name:lessonLabel(subjects[s]),label:lessonLabel(branches[s])})),
  days:currentReport().days.slice(0,7),day:currentReport().index,goal:studyPlan.goal,score:ownScore
 }
 return deviceStore.save(libraryScope,rows,theme,sinhala,{typeface,corners,text,surface,motion,tint},home).then(ok=>{deviceSaved=ok;updateCopyStatus();return ok})
}
// Navigation only. Nothing here submits an edit or starts playback.
function followSavedTab(key){
 if(!deviceLive||deviceRevoked||!ready||demo||box.open||writing||finderOpen)return
 if(['focus','ranking','video','chat'].includes(key)){
  if(typeof window.leafStudy==='function')window.leafStudy(key)
  else{openAfterDownload=key;if(!fetchingTools)downloadTools(false)}
 }else if(key==='add')edit()
 else if(key==='lessons')browse()
 else if(key==='notes'||key==='saved')navigate(key==='notes'?2:3)
 else if(key==='week')openWeek()
 else if(key==='resume')openQueue()
}
window.leafContinue=followSavedTab
function restoredConnection(){
 if(!deviceStarted||deviceRevoked||deviceLive)return
 if(deviceView?.reconnect(()=>pull()))return
 clearTimeout(launchTimer)
 if(phoneClient&&deviceStore.backed()&&typeof requestAnimationFrame==='function'){
  let sent=false
  const release=()=>{if(!sent&&deviceLive&&!deviceRevoked){sent=true;deviceStore.notify('ready')}}
  requestAnimationFrame(()=>requestAnimationFrame(release))
  setTimeout(release,450)
 }else deviceStore.notify('ready')
 if(deviceView){
  deviceView.dispose();deviceView=null
  if(phoneClient)nativeState()
 }
 if(phoneClient)deviceStore.notify(prefs.theme==='light'?'light':'dark')
 deviceLive=true
 if(!deviceStore.backed())try{
  const pending=JSON.parse(sessionStorage.getItem('leafView')||'null')
  sessionStorage.removeItem('leafView')
  if(pending?.scope===libraryScope&&Date.now()-pending.at<120000)setTimeout(()=>followSavedTab(pending.key),0)
 }catch{}
}
async function showDeviceView(early=false){
 if(!deviceStarted||deviceRevoked||deviceLive||deviceStore.backed()||box.open)return
 const savedCopy=await deviceStore.read()
 if(deviceLive||deviceRevoked||box.open||deviceView||finderOpen||writing)return
 if(early&&!savedCopy){setTimeout(()=>showDeviceView(),700);return}
 if(savedCopy&&savedCopy.scope!==libraryScope)return
 if(phoneClient&&typeof notifyPhone==='function')notifyPhone('sheet')
 deviceView=localReader(savedCopy,()=>readerCourses(syllabus,siLabels,savedCopy?.si))
 revealLibrary()
}
function deviceLost(){
 if(document.getElementById?.('leafPhone05')?.classList.contains('studying'))return
 if(!deviceStarted||deviceRevoked||box.open||writing||finderOpen)return
 deviceLive=false
 if(deviceStore.backed())deviceStore.notify('lost')
 else if(!deviceView)showDeviceView()
}
function startDevice(){
 // Never cache an original library inside the separate beta browser profile.
 if(window.leafGoogle?.bridge)return
 if(!libraryScope||demo||location.protocol!=='https:'&&location.hostname!=='127.0.0.1'||phoneClient&&offlinePhone)return
 if(!deviceStore.begin(libraryScope))return
 deviceStarted=true
 if(phoneClient&&!deviceStore.backed()&&deviceStore.active()===libraryScope)showDeviceView(true)
 if(new URLSearchParams(location.search).has('leafResume')){
  const clean=new URL(location.href);clean.searchParams.delete('leafResume');history.replaceState(history.state,'',clean.href)
 }
 if(!deviceStore.backed()&&typeof navigator!=='undefined'&&navigator.serviceWorker){
  navigator.serviceWorker.register('/lessonleaf-sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{})
 }
 window.addEventListener('storage',event=>{
  if(event.key==='lessonleaf.active.v1'&&deviceStore.active()!==libraryScope&&!deviceStore.blocked()){
   deviceRevoked=true
   document.body.replaceChildren()
   location.reload()
  }else if(event.key==='lessonleaf.noCopy.v1'&&deviceStore.blocked()){
   deviceView?.dispose();deviceView=null
  }
 })
 document.addEventListener('click',event=>{
  const a=event.target.closest?.('a[href^="/signout-with-chatgpt"]')
  if(!a)return
  event.preventDefault()
  document.body.style.visibility='hidden'
  Promise.race([clearPrivateView(),new Promise(done=>setTimeout(done,900))]).finally(()=>location.replace(a.href))
 },true)
 window.addEventListener('offline',()=>{if(!box.open&&!finderOpen&&!writing)deviceLost()})
 if(!phoneClient)window.addEventListener('online',()=>{if(!deviceRevoked&&!writing&&!box.open)pull()})
}
