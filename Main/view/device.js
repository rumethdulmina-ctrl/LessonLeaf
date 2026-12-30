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
 deviceRevoked=true
 deviceView?.dispose();deviceView=null
 if(deviceStore.active()&&deviceStore.active()!==libraryScope)return Promise.resolve()
 return deviceStore.clear()
}
function cacheLibrary(){
 if(!deviceStarted||deviceRevoked||demo||!ready||deviceStore.blocked())return
 const rows=db.map(r=>({
  subject:lessonLabel(branches[r.s]),unit:lessonLabel(r.unit),lesson:lessonLabel(r.lesson),
  title:recordingLabel(r.title),note:r.note,t:r.t,d:r.d,at:r.at,done:r.done,mark:r.mark
 }))
 const {theme,typeface,corners,text}=saved.current
 return deviceStore.save(libraryScope,rows,theme,sinhala,{typeface,corners,text}).then(ok=>{deviceSaved=ok;updateCopyStatus();return ok})
}
function restoredConnection(){
 if(!deviceStarted||deviceRevoked||deviceLive)return
 clearTimeout(launchTimer)
 if(phoneClient&&deviceStore.backed()&&typeof requestAnimationFrame==='function'){
  let sent=false
  const release=()=>{if(!sent&&deviceLive&&!deviceRevoked){sent=true;deviceStore.notify('ready')}}
  requestAnimationFrame(()=>requestAnimationFrame(release))
  setTimeout(release,450)
 }else deviceStore.notify('ready')
 if(deviceView){deviceView.dispose();deviceView=null}
 if(phoneClient)deviceStore.notify(prefs.theme==='light'?'light':'dark')
 deviceLive=true
}
async function showDeviceView(early=false){
 if(!deviceStarted||deviceRevoked||deviceLive||deviceStore.backed()||box.open)return
 const savedCopy=await deviceStore.read()
 if(deviceLive||deviceRevoked||box.open||deviceView||finderOpen||writing)return
 if(early&&!savedCopy){setTimeout(()=>showDeviceView(),700);return}
 if(savedCopy&&savedCopy.scope!==libraryScope)return
 deviceView=localReader(savedCopy,()=>readerCourses(syllabus,siLabels,savedCopy?.si))
 revealLibrary()
}
function deviceLost(){
 if(!deviceStarted||deviceRevoked||box.open||writing||finderOpen)return
 deviceLive=false
 if(deviceStore.backed())deviceStore.notify('lost')
 else if(!deviceView)showDeviceView()
}
function startDevice(){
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
