let toolsFailed=false,toolsReady=false,fetchingTools=false,snoozed=false,releaseInstalled=false
try{releaseInstalled=localStorage.getItem('lessonleaf-tools')===dashboardVersion}catch{}
let pendingInstall=''
try{pendingInstall=sessionStorage.getItem('lessonleaf-install')}catch{}
function installNext(){
 if(editor||writing||finderOpen||box.open){say('Finish your current changes first.');return}
 try{sessionStorage.setItem('lessonleaf-install',nextRelease)}catch{}
 location.reload()
}
function releasePrompt(){
 if(phoneClient&&offlinePhone)return
 const bar=$('releaseBar')
 if(!bar)return
 if(nextRelease){
  bar.innerHTML=`<div class="release" role="status">${icon('refresh-cw',20)}<div><b>Update available · ${esc(nextRelease)}</b><small>Install the latest dashboard on this device.</small></div><button class="primary" onclick="installNext()">Install update</button></div>`
  try{
   if(window.Notification?.permission==='granted'&&localStorage.getItem('leaf-alerts')==='yes'&&localStorage.getItem('leaf-alerted')!==nextRelease){
    new Notification('LessonLeaf update available',{body:'Open your study library to download the update.',icon:'/app-icon.png'})
    localStorage.setItem('leaf-alerted',nextRelease)
   }
  }catch{}
  return
 }
 if(ready&&pendingInstall===dashboardVersion&&!toolsReady&&!fetchingTools){
  pendingInstall=''
  try{sessionStorage.removeItem('lessonleaf-install')}catch{}
  downloadTools(true);return
 }
 if(!toolsFailed&&(releaseInstalled||demo)&&!fetchingTools&&!toolsReady&&ready&&document.createElement)downloadTools(false)
 if(releaseInstalled||snoozed||demo){bar.innerHTML='';return}
 bar.innerHTML=`<div role="status" class="release"><div>${icon('download',19)}</div><div><b>Update available · LessonLeaf ${dashboardVersion}</b><small>${toolsFailed?'Install failed. Check your connection and retry.':esc(releaseNotes[0].summary)} <a href="/downloads" target="_blank" rel="noopener">iPhone &amp; Mac app updates</a></small></div><button class="primary" onclick="downloadTools(true)" ${fetchingTools?'disabled':''}>${fetchingTools?'Installing…':toolsFailed?'Retry install':'Install update'}</button><button class="later" onclick="snoozed=true;releasePrompt()">Later</button></div>`
}
// Keep tools discoverable even when a release notice has been dismissed.
function studyShortcuts(phone=false){
 if(!ready)return ''
 const items=[['focus','timer','Focus'],['ranking','chart-no-axes-combined','Rankings'],['video','video','YouTube'],['chat','messages-square','Chat']]
 const buttons=items.map(([id,glyph,name])=>`<button type="button" data-study="${id}">${icon(glyph,phone?19:20)}${id==='focus'?'<span data-face>Focus</span>':name}</button>`).join('')
 return phone?'<div id="studyStrip">'+buttons+'</div>':'<h3 class="toolsTitle">STUDY TOOLS</h3>'+buttons
}
let openAfterDownload=''
document.addEventListener('click',e=>{
 const action=e.target.closest?.('button[data-study]')?.dataset.study
 if(!action||toolsReady||!ready)return
 openAfterDownload=action
 if(!fetchingTools)downloadTools(false)
})
function downloadTools(announce){
 if(toolsReady||fetchingTools)return
 fetchingTools=true;toolsFailed=false
 releasePrompt()
 const script=document.createElement('script')
 const fail=()=>{
  script.remove();fetchingTools=false;releaseInstalled=false;snoozed=false;toolsFailed=true;openAfterDownload=''
  releasePrompt()
  say('Couldn’t install. Check your connection and retry.')
 }
 const resource='/release/'+dashboardVersion+'.js'
 script.onerror=fail
 script.onload=()=>{
  if(!window.leafStudy)return fail()
  toolsReady=releaseInstalled=true;fetchingTools=false
  if(!demo)try{localStorage.setItem('lessonleaf-tools',dashboardVersion)}catch{}
  releasePrompt()
  if(openAfterDownload){
   const action=openAfterDownload
   openAfterDownload=''
   if((!box.open||typeof miniActive==='function'&&miniActive())&&!finderOpen)window.leafStudy(action)
   return
  }
  if(demo&&new URLSearchParams(location.search).get('panel')==='rankings'&&!box.open)window.leafStudy('ranking')
  if(announce)say('LessonLeaf '+dashboardVersion+' installed on this device')
 }
 if(window.leafGoogle){
  window.leafGoogle.request(resource).then(async r=>{
   if(!r.ok||!r.headers.get('content-type')?.startsWith('text/javascript'))throw Error()
   script.textContent=await r.text()
   document.head.appendChild(script)
   script.onload()
  }).catch(fail)
 }else{script.src=resource;document.head.appendChild(script)}
}
function showUpdates(){
 box.className='updatePanel'
 let access=false,enabled=false
 try{access=!!window.Notification?.requestPermission;enabled=access&&Notification.permission==='granted'&&localStorage.getItem('leaf-alerts')==='yes'}catch{}
 const newer=!!nextRelease
 box.innerHTML=`${topbar('Dashboard updates')}<p>${newer?'Update available · LessonLeaf '+esc(nextRelease):toolsReady?'You have LessonLeaf '+dashboardVersion+'.':'Version '+dashboardVersion+' is available.'}</p>
 ${newer?'<button class="primary" onclick="box.close();installNext()">Install update</button>':toolsReady?'<button class="minor" onclick="closeBox();window.leafStudy(\'focus\')">Open study tools</button>':'<button class="primary" onclick="closeBox();snoozed=false;downloadTools(true)">Install update</button>'}
 <h3>What’s new</h3>${releaseNotes.slice(0,4).map(r=>`<p><b>${esc(r.version)}</b> · ${esc(r.summary)}</p>`).join('')}
 <p>LessonLeaf checks for updates when you open the app and while your dashboard is active.</p>
 ${access?'<button id="optAlerts" class="minor">'+(enabled?'Turn off notifications':'Enable update notifications')+'</button>':''}
 <p id="noticeInfo">${access?'Browser notifications work while the dashboard is open.':'Reopen this app to see update notices.'}</p>
 <a href="/downloads" target="_blank" rel="noopener">Download setup files</a>`
 if(access)$('optAlerts').onclick=async()=>{
  try{
   if(!enabled&&await Notification.requestPermission()!=='granted')throw Error()
   localStorage.setItem('leaf-alerts',enabled?'no':'yes');enabled=!enabled
   $('optAlerts').textContent=enabled?'Turn off notifications':'Enable update notifications'
   $('noticeInfo').textContent=enabled?'Notifications enabled while the dashboard is open.':'Browser notifications off. You’ll still see in-app notices.'
  }catch{$('noticeInfo').textContent='Use browser settings to allow notifications, or check here for updates.'}
 }
 box.showModal()
}
function chooseCourse(){
 box.className='chooseCourse'
 const original=profile
 box.innerHTML=`${topbar('My subjects')}<form id="chooseForm"><label>Stream<select id="streamChoice">${Object.keys(streams).map(k=>option(k,profile.stream,k)).join('')}</select></label>
 <p>Pick up to eight subjects. Unselected recordings stay saved. Select the subject again to bring them back.</p>
 <div id="subjectChoices"></div><p id="courseError" role="alert"></p>
 <button class="primary" type="submit">Save subjects</button></form>`
 const select=$('streamChoice')
 function options(ids){
  const sequence=[...ids,...subjects.map((_,i)=>i).filter(i=>!ids.includes(i))]
  $('subjectChoices').innerHTML=sequence.map(i=>`<label><input type="checkbox" value="${i}" ${ids.includes(i)?'checked':''}>${lessonLabel(subjects[i])}</label>`).join('')
 }
 options(profile.ids)
 select.onchange=()=>options(streams[select.value])
 $('chooseForm').onsubmit=async e=>{
  e.preventDefault()
  const ids=Array.from($('subjectChoices').querySelectorAll(':checked'),x=>+x.value)
  if(!ids.length||ids.length>8){$('courseError').textContent='Choose between one and eight subjects.';return}
  const change={stream:select.value,ids,rev:original.rev}
  const submit=e.target.querySelector('button')
  submit.disabled=true
  try{
   if(demo){profile=change;db=sample().filter(x=>ids.includes(x.s))}
   else await request(change,'/api/profile')
   sub=-1;mode=0;chosenUnit='';opened.clear();prepared=false
   if(phoneClient){screenIndex=0;courseMode=false;query='';phoneStatus='All'}
   box.close();box.innerHTML=''
   if(!demo)await pull()
   render()
   say(demo?'Preview subjects changed':'Subjects saved')
  }catch(e){submit.disabled=false;if($('courseError'))$('courseError').textContent=e.message}
 }
 box.showModal()
}
