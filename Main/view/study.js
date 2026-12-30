// A single hosted study panel serves desktop, phone, and installed iPhone 0.5.
;(()=>{
const by=id=>document.getElementById(id),one=s=>document.querySelector(s)
// A window opened on an earlier release may load these tools before its next reload.
if(typeof studyShortcuts==='undefined'){
 const link=document.createElement('link')
 link.rel='stylesheet';link.href='/assets/appearance-09.css';document.head.appendChild(link)
}
const panel=document.createElement('dialog')
panel.id='studio'
panel.setAttribute('aria-label','Study tools')
document.body.append(panel)
let tab='focus',period='today',generation=0,finishMessage='',cue,wasActive=false,lastPulse=0,posting=Promise.resolve(),syncFailed=false
let mode='pomodoro',minutes=30,work=25,rest=5,round=1,onBreak=false,elapsed=0,start=0
let blocker=false
// Shipped launchers have no Screen Time entitlement. Only a provisioned
// native client registers this bridge. App choices stay inside iOS.
const screenTime=!demo&&window.webkit?.messageHandlers?.leafFocus
function nativeFocus(command){
 if(screenTime)try{screenTime.postMessage(command)}catch{}
}
const labels={focus:'Focus',ranking:'Rankings',video:'YouTube',chat:'Chat'}
const timerNames={pomodoro:'Pomodoro',timer:'Timer',stopwatch:'Stopwatch'}
const periods={today:'Today',week:'This week',month:'This month',year:'This year'}
const pad=n=>String(n).padStart(2,'0')
function duration(s){
 const h=Math.floor(s/3600)
 return (h?pad(h)+':':'')+pad(Math.floor(s/60)%60)+':'+pad(Math.floor(s)%60)
}
const length=()=>mode==='stopwatch'?0:60000*(mode==='timer'?minutes:onBreak?(round===4?15:rest):work)
const spent=()=>elapsed+(start?Math.max(0,Date.now()-start):0)
const left=()=>length()?Math.max(0,length()-spent()):0
const face=()=>duration(length()?Math.ceil(left()/1000):Math.floor(spent()/1000))
const controls=(names,selected,action)=>'<div class="studyModes">'+Object.entries(names).map(([id,title])=>`<button type="button" data-${action}="${id}" aria-pressed="${selected===id}">${title}</button>`).join('')+'</div>'
const mainButton=(k,v)=>`<button type="button" class="studyAction" data-act="${k}">${v}</button>`
const mobile=typeof mobileStudy==='function'&&by('leafPhone05')?mobileStudy(panel,(view,peer)=>{
 tab=view;room=peer;render()
},()=>{generation++;room=null;nativeState()}):null
function close(){
 if(mobile?.active){mobile.close();return}
 panel.close()
 if(typeof nativeState==='function')nativeState()
}
panel.oncancel=e=>{e.preventDefault();close()}
function show(section){
 if(mobile?.open(section))return
 if(!panel.open){
  if(typeof menu==='function')menu(false)
  panel.showModal()
  if(typeof notifyPhone==='function')notifyPhone('sheet')
 }
 tab=section
 render()
 panel.querySelector('[data-tab="'+section+'"]').focus({preventScroll:true})
}
function render(){
 const seq=++generation
 const iconsFor={focus:'timer',ranking:'chart-no-axes-combined',video:'video',chat:'messages-square'}
 panel.dataset.view=tab
 panel.setAttribute('aria-label','Study tools · '+labels[tab])
 panel.innerHTML=`<div class="studioTop"><div class="studioTabs">${Object.entries(labels).map(([k,v])=>`<button type="button" data-tab="${k}" aria-pressed="${tab===k}">${icon(iconsFor[k],18)}${v}</button>`).join('')}</div><button type="button" aria-label="Minimize study tools" data-act="close">${icon('x',20)}</button></div><section id="studioContent"></section>`
 if(mobile?.active){
  const thread=tab==='chat'&&room
  const title=thread?room.nickname||'Student '+room.alias:labels[tab]
  panel.querySelector('.studioTop').outerHTML=`<div class="studyHeading">
   <button class="toolBack round" type="button" aria-label="${thread?'All chats':'Minimize study tools'}" data-act="back">${icon('chevron-left',23)}</button>
   <h1>${esc(title)}</h1>${thread?'<button type="button" class="block" data-act="block">Block</button>':'<span class="leafLogo">'+logo+'</span>'}
   </div>${thread?'':panel.querySelector('.studioTabs').outerHTML}`
 }
 const node=by('studioContent')
 if(tab==='focus')drawFocus(node)
 if(tab==='ranking')drawRanks(node,seq)
 if(tab==='video')videoView(node)
 if(tab==='chat')openChat(node,seq)
 panel.scrollTop=0
 mobile?.ready()
}
function attach(){
 if(typeof ready==='undefined'||!ready||typeof icon!=='function')return
 const nav=by('side')?.querySelector('nav')
 if(nav&&!nav.querySelector('[data-study]')){
  nav.insertAdjacentHTML('beforeend',`<h3 class="toolsTitle">STUDY TOOLS</h3><button data-study="focus">${icon('timer',20)}<span data-face>Focus</span></button><button data-study="ranking">${icon('chart-no-axes-combined',20)}Rankings</button><button data-study="video">${icon('video',20)}YouTube</button><button data-study="chat">${icon('messages-square',20)}Chat</button>`)
 }
 const phone=by('phonePage')
 if(phone&&typeof screenIndex!=='undefined'&&screenIndex===0&&!by('studyStrip')){
  const line=phone.querySelector('.day')
  if(line)line.insertAdjacentHTML('afterend',`<div id="studyStrip"><button data-study="focus">${icon('timer',17)} <span data-face>Focus</span></button><button data-study="ranking">${icon('chart-no-axes-combined',16)} Rankings</button><button data-study="video">${icon('video',17)} YouTube</button><button data-study="chat">${icon('messages-square',16)} Chat</button></div>`)
 }
 const box=by('box')
 if(box?.open&&box.classList.contains('viewer')&&!by('viewerStudy')){
  (by('playStudy')||box.querySelector('.dialoghead'))?.insertAdjacentHTML(by('playStudy')?'beforeend':'afterend',`<div id="viewerStudy"><button data-study="focus">${icon('timer',17)} <span data-face>Focus mode</span></button><button data-study="ranking">${icon('chart-no-axes-combined',17)} Rankings</button></div>`)
  const movie=by('movie')
  if(movie){
   movie.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
   if(!by('playerHelp'))movie.insertAdjacentHTML('afterend','<p id="playerHelp" hidden>Playback is restricted by YouTube or the video owner. Check your access or use the YouTube link below.</p>')
   movie.addEventListener('load',()=>subscribe(movie))
   subscribe(movie)
  }
 }
 const input=by('link')
 if(input&&by('entry')&&!by('chooseVideo'))input.parentElement.insertAdjacentHTML('afterend','<button type="button" id="chooseVideo" data-study="video">Choose from YouTube</button>')
}
function subscribe(m){
 for(const event of ['onError','onStateChange'])m.contentWindow?.postMessage(JSON.stringify({event:'command',func:'addEventListener',args:[event]}),'https://www.youtube.com')
}
window.addEventListener('message',ev=>{
 const m=by('movie')
 if(!m||ev.source!==m.contentWindow||ev.origin!=='https://www.youtube.com')return
 try{
  const data=JSON.parse(ev.data)
  if(data.event==='onError'&&by('playerHelp'))by('playerHelp').hidden=false
  if(data.event==='onStateChange'&&typeof data.info==='number')videoPlays=data.info===1
  if(typeof data.info?.playerState==='number')videoPlays=data.info.playerState===1
 }catch{}
})
let videoPlays=false
const onVideo=()=>by('box')?.open&&by('movie')&&videoPlays
function record(active,seconds=0){
 if(demo)return
 const now=Date.now()
 if(active===wasActive&&(!active||now-lastPulse<15000))return
 lastPulse=now;wasActive=active
 posting=posting.then(()=>request({op:'pulse',seconds:active?seconds:0},'/api/study')).then(()=>{syncFailed=false}).catch(()=>{syncFailed=true})
}
function pulse(){
 if(!by('movie'))videoPlays=false
 const watch=!!onVideo()&&!onBreak
 const study=!!start&&!onBreak
 const seconds=length()&&study?Math.min(90,Math.ceil(left()/1000)):90
 record(study||watch,watch?90:seconds)
}
function updateBlock(){
 const enabled=!!start&&!onBreak
 document.body.classList.toggle('lessonFocusing',enabled)
 const until=enabled?Date.now()+(length()?left():4*3600000):0
 document.dispatchEvent(new CustomEvent('leaf-focus',{detail:JSON.stringify({enabled,until})}))
 nativeFocus(enabled?'start:'+until:'pause')
}
function tone(){
 if(!cue)return
 try{
  const oscillator=cue.createOscillator(),volume=cue.createGain()
  oscillator.frequency.value=660;volume.gain.value=.1
  oscillator.connect(volume);volume.connect(cue.destination)
  volume.gain.exponentialRampToValueAtTime(.001,cue.currentTime+.8)
  oscillator.start();oscillator.stop(cue.currentTime+.8)
 }catch{}
}
function nextPhase(){
 const ended=start+length()-elapsed
 start=0;elapsed=0
 if(mode==='timer')finishMessage='Time’s up'
 else if(onBreak){
  onBreak=false
  if(round===4){round=1;finishMessage='Four study rounds complete'}
  else{round++;finishMessage='Break complete. Start the next round when ready.'}
 }else{
  by('movie')?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}),'https://www.youtube.com')
  onBreak=true;start=ended;finishMessage='Time for a break'
  if(left()===0)nextPhase()
 }
 tone();updateBlock()
 if(panel.open&&tab==='focus')render()
 else if(typeof say==='function')say(finishMessage)
}
function tick(){
 if(typeof ready==='undefined'||!ready)return
 if(start&&length()&&left()===0)nextPhase()
 pulse()
 const clockNode=by('studyClock')
 if(clockNode){
  clockNode.textContent=face()
  by('clockRing').style.setProperty('--arc',360*(length()?Math.min(1,spent()/length()):spent()%60000/60000)+'deg')
  by('syncClock').textContent=demo?'Preview only':syncFailed?'Study sync unavailable':onBreak?'Break time is excluded':start?'Counting study time':elapsed?'Paused':finishMessage||'Ready to start'
 }
 document.querySelectorAll('[data-face]').forEach(el=>{
  const caption=start||elapsed?(onBreak?'Break ':'')+face():el.closest('#viewerStudy')?'Focus mode':'Focus'
  if(el.textContent!==caption)el.textContent=caption
 })
}
function drawFocus(node){
 const locked=!!(start||elapsed||onBreak)
 const number=(id,name,n,max)=>`<label>${name}<input type="number" inputmode="numeric" id="${id}" min="1" max="${max}" value="${n}" required></label>`
 node.innerHTML=`${controls(timerNames,mode,'mode')}
 <div id="clockRing"><div><span>${mode==='pomodoro'?(onBreak?round===4?'Long break':'Break':'Round '+round+' of 4'):timerNames[mode]}</span><b id="studyClock">${face()}</b><small id="syncClock"></small></div></div>
 ${!locked&&mode!=='stopwatch'?'<div class="timeFields">'+(mode==='timer'?number('mins','Minutes',minutes,240):number('work','Study minutes',work,120)+number('rest','Break minutes',rest,60))+'</div>':''}
 <div class="timeButtons">${mainButton('toggle',start?'Pause':elapsed?'Resume':onBreak?'Resume break':'Start focus')}<button data-act="reset">${locked?'End session':'Reset'}</button></div>
 ${locked?'<button class="studioLink" data-act="close">Return to lesson</button>':''}
 <p>${mode==='pomodoro'?'Four study rounds with a 15-minute break after the fourth. Start each new round when ready. ':''}Keep LessonLeaf open for the clock and chime.</p>
 <details><summary>Block distractions</summary>
 ${screenTime?'<p>Choose iPhone apps to block during focus rounds with at least 16 minutes remaining. Stopwatch blocking ends after four hours. Pausing or taking a break lifts the block.</p>'+mainButton('chooseApps','Choose apps with Screen Time')+'<button class="studioLink" data-act="forgetApps">Stop blocking and forget selection</button>':''}
 <p id="blockStatus"></p>
 <p><b>Stay in LessonLeaf on iPhone</b></p>
 <p>Turn on Settings → Accessibility → Guided Access and set a passcode. Open the lesson, triple-click the side button, choose Guided Access and tap Start. Use the side button shortcut and authenticate to end it.</p>
 <p>For daily social app limits, open Settings → Screen Time → App Limits → Add Limit. Select the apps, set a time and enable Block at End of Limit if available. These limits run separately from this timer.</p>
 <p>Use a Study Focus on iPhone or Mac to silence notifications. On Android, pause selected apps in Digital Wellbeing → Focus mode.</p></details>`
 setBlockStatus()
 const clockInput=by(mode==='timer'?'mins':'work')
 if(clockInput)clockInput.oninput=()=>{
  if(!clockInput.validity.valid)return
  if(mode==='timer')minutes=+clockInput.value
  else work=+clockInput.value
  by('studyClock').textContent=face()
 }
 tick()
}
function setBlockStatus(){
 if(by('blockStatus')&&/iPhone|iPad|iPod/.test(navigator.userAgent)){
  by('blockStatus').textContent=screenTime?'Your app selection stays on this device.':'This version can’t block other apps automatically. Use the iPhone controls below.'
  return
 }
 if(by('blockStatus'))by('blockStatus').innerHTML=blocker?'Desktop social site blocking is connected. It pauses during breaks.':'Focus simplifies the player. To automatically block social sites in desktop Chrome or Edge, <a href="/downloads#focus" target="_blank" rel="noopener">install the optional extension</a>. Other apps need device controls.'
}
function toggle(){
 if(start){elapsed=spent();start=0}
 else{
  const inputs=panel.querySelectorAll('input[type=number]')
  for(const i of inputs)if(!i.reportValidity())return
  if(by('mins'))minutes=+by('mins').value
  if(by('work')){work=+by('work').value;rest=+by('rest').value}
  try{cue=cue||new AudioContext();cue.resume()}catch{}
  start=Date.now();finishMessage=''
 }
 lastPulse=0;updateBlock();render()
}
function reset(){
 start=elapsed=0;round=1;onBreak=false;finishMessage=''
 lastPulse=0;updateBlock();render()
}

// A signed-in library always uses its own server totals. These fixtures live only in Preview.
function exampleBoard(){
 const factor={today:1,week:8.25,month:28,year:204}[period]
 const rows=['Juniper','Willow','Cedar','Maple','Laurel'].map((alias,i)=>({
  alias,place:i+1,seconds:Math.round([6120,4680,1200,960,520][i]*factor),mine:i===2
 }))
 return {me:rows[2],rows,privateStudy:Math.round(2700*factor)}
}
function rankTime(s){
 const h=Math.floor(s/3600),m=Math.floor(s/60)%60
 return h?h+'h '+m+'m':m?m+'m'+(s%60?' '+s%60+'s':''):s?s+'s':'0 min'
}
function awardArt(){
 const sprig='<path d="M0 0Q-44 -10 -52 -52" stroke="#90d899" stroke-width="2" fill="none"/>'+[0,1,2,3,4].map(i=>`<g transform="translate(${-5-15*i+1.2*i*i} ${-2-i*6-i*i}) rotate(${i*12-11})"><path d="M0 0Q-15 1 -19 -10Q-4 -10 0 0Z" fill="#7bd09b"/><path d="M0 0Q-6 -12 1 -19Q8 -8 0 0Z" fill="#cee79a"/></g>`).join('')
 return `<svg aria-hidden="true" class="awardArt" viewBox="0 0 240 154">
 <defs>
  <linearGradient id="cupMetal"><stop stop-color="#e89636"/><stop offset=".23" stop-color="#ffe486"/><stop offset=".52" stop-color="#ffe9a1"/><stop offset=".84" stop-color="#f7b64d"/><stop offset="1" stop-color="#ce7527"/></linearGradient>
  <linearGradient id="cupStand" x2="0" y2="1"><stop stop-color="#beedc5"/><stop offset="1" stop-color="#57a597"/></linearGradient>
 </defs>
 <g fill="none" stroke="#c4ffbe" opacity=".14"><circle cx="120" cy="79" r="65"/><circle cx="120" cy="79" r="89"/><ellipse cx="122" cy="82" rx="114" ry="37" transform="rotate(-23 122 82)"/></g>
 <g transform="translate(106 124)">${sprig}</g><g transform="translate(134 124) scale(-1 1)">${sprig}</g>
 <ellipse cx="120" cy="135" rx="69" ry="8" fill="#041f26" opacity=".29"/>
 <path fill="url(#cupStand)" d="M72 123Q120 111 168 123V134Q120 144 72 134Z"/><ellipse cx="120" cy="123" rx="48" ry="6" fill="#e1f0cb"/>
 <g stroke="url(#cupMetal)" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
 <path d="M89 40H72Q72 69 99 70M151 40H168Q168 69 141 70"/></g>
 <path fill="url(#cupMetal)" d="M114 82H126Q123 100 134 104L138 107H102L106 104Q117 100 114 82"/>
 <path d="M86 32H154Q153 87 120 90Q87 87 86 32" fill="url(#cupMetal)"/>
 <path d="M90 36Q91 67 107 79Q98 59 99 36" fill="#fffbcb" opacity=".65"/>
 <rect x="82" y="29" rx="4" width="76" height="8" fill="url(#cupMetal)"/><path d="M86 30H154" stroke="#fff5c6" stroke-width="2" stroke-linecap="round"/>
 <g transform="translate(106 45) scale(.73)"><path fill="#a45919" d="M3 36V20C3 9 11 3 21 3H37V18C37 31 28 36 18 36Z"/><path d="M15 12L29 20L15 28Z" fill="#ffe494"/></g>
 <rect x="96" y="106" width="48" height="14" rx="4" fill="#164642"/><rect x="91" y="118" width="58" height="5" rx="2" fill="url(#cupMetal)"/><rect x="110" y="109" width="20" height="6" rx="2" fill="#ffcd62"/>
 <g fill="#ffed9b"><path d="M47 29Q47 39 57 39Q47 39 47 49Q47 39 37 39Q47 39 47 29M192 12Q192 25 205 25Q192 25 192 38Q192 25 179 25Q192 25 192 12M204 81Q204 89 212 89Q204 89 204 97Q204 89 196 89Q204 89 204 81"/><circle cx="30" cy="91" r="2"/><circle cx="179" cy="50" r="2"/><circle cx="80" cy="15" r="2"/></g>
 </svg>`
}
function rankingItems(rows,allowRequests){
 const high=rows[0]?.seconds||1
 return rows.map((r,i)=>{
  const tint=Array.from(r.alias).reduce((s,c)=>s+c.charCodeAt(0),0)%5
  return `<li class="leaderItem ${r.mine?'ownRank':''}" style="--order:${Math.min(i,5)}" data-medal="${r.place}">
   <span class="rankNumber" aria-label="Rank ${r.place||'pending'}">${r.place||'–'}</span>
   <span class="leafFace" data-tint="${tint}">${icon('leaf',18)}</span>
   <div class="participant"><b>${esc(r.alias)}${r.mine?'<em>You</em>':r.friend?'<em>Friend</em>':''}</b><i aria-hidden="true"><span style="width:${Math.max(1,Math.min(100,r.seconds*100/high))}%"></span></i></div>
   <strong title="${duration(r.seconds)}">${rankTime(r.seconds)}</strong>
   ${r.inviteRef&&allowRequests?`<button type="button" class="askPeer" data-peer="${i}" aria-label="Add ${esc(r.alias)} as a friend">Add</button>`:''}</li>`
 }).join('')
}
function nextVideo(){
 return db.filter(x=>!x.done&&x.y).sort((a,b)=>b.at-a.at)[0]
}
function rankPrompt(publicTime){
 const current=by('box')?.open
 const next=nextVideo()
 const cta=current?'Back to lesson':next?(next.t?'Resume lesson':'Start watching'):'Find recordings'
 return `<div class="startBoard"><span>${icon('monitor-play',26)}</span>
 <div><b>No shared time yet</b><small>${publicTime?'Watch a saved recording to take the first spot.':'You can watch privately or join the rankings above.'}</small></div>
 ${mainButton('studyNow',icon(next?'play':'arrow-right',16)+cta)}</div>`
}
let metric='study',audience='all',queryName='',boardOffset=0
function paintBoard(node,data,seq){
 const {me,rows}=data
 const total=metric==='study',friends=audience==='friends'
 const shared=me.alias&&(!total||me.totalShared)
 const rank=me.place?'#'+me.place:shared?'Unranked':'Private'
 const expanded=node.querySelector('.rankHelp')?.open
 const editOpen=node.querySelector('.rankIdentity')?.open
 const privacyOpen=node.querySelector('#rankPrivacy')?.open
 const listing=rows.length?'<ol class="leaders">'+rankingItems(rows,me.openToRequests)+'</ol>':
  queryName?'<p>No matching nicknames. Try a shorter name or clear the search.</p>':
  friends?'<p>No friends are sharing this time yet.</p>':
  total?'<p>No shared study totals yet. Switch to Watch time to see recording activity.</p>':rankPrompt(shared)
 node.innerHTML=`<div class="scoreScene">
 <div class="scoreDetails">
 <div class="scoreStats"><div><span>${icon(total?'timer':'circle-play',17)}${total?'Study time':'Watch time'}</span><b title="${duration(me.seconds)}">${rankTime(me.seconds)}</b></div>
 <div><span>${icon('chart-no-axes-combined',17)}Your rank</span><b class="${me.place?'':'noPlace'}">${rank}</b></div></div>
 <div class="personalTime">${total?'Includes focus sessions':(me.totalShared?'Study total':'Private study total')+' <strong>'+rankTime(data.privateStudy)+'</strong>'}</div>
 </div>${awardArt()}</div>
 <div class="rankFilters">${controls({watch:'Watch time',study:'Study time'},metric,'metric')}${controls({all:'Everyone',friends:'Friends'},audience,'audience')}</div>
 ${demo?'<div class="sampleHint">Sample rankings · Only visible in this preview</div>':`<details id="rankPrivacy" ${privacyOpen?'open':''}>
 <summary><span>${icon('sliders-horizontal',17)} My sharing</span><small>${me.alias?esc(me.alias):'Private'} ${icon('chevron-down',16)}</small></summary>
 <label class="studyShare" for="shareStudy"><span class="shareGlyph">${icon('leaf',20)}</span><span><b>Show my watch time</b><small>${me.alias?'Visible to students as <strong>'+esc(me.alias)+'</strong>.':'Join with a random nickname. Your notes stay private.'}</small></span>
 <input type="checkbox" role="switch" id="shareStudy" ${me.alias?'checked':''}></label>
 ${me.alias?`<label class="studyShare" for="shareTotal"><span class="shareGlyph">${icon('timer',20)}</span><span><b>Share my study time</b><small>Include focus sessions in a separate ranking for all students.</small></span>
 <input type="checkbox" role="switch" id="shareTotal" ${me.totalShared?'checked':''}></label>
 <label class="studyShare" for="allowPeers"><span class="shareGlyph">${icon('messages-square',20)}</span><span><b>Allow friend requests</b><small>Students can request by nickname. Accept in Chat before messaging.</small></span>
 <input type="checkbox" role="switch" id="allowPeers" ${me.openToRequests?'checked':''}></label>
 <details class="rankIdentity" ${editOpen?'open':''}><summary>Change nickname</summary>
 <form id="rankName" class="rankForm"><input id="nick" aria-label="Leaderboard nickname" placeholder="Pick a unique nickname" maxlength="24" minlength="2" required autocomplete="off"><button class="studyAction">Save</button></form>
 <small>Use a nickname you’re happy for other students to see. Avoid personal details.</small></details>`:''}
 <div class="rankError" role="alert"></div></details>`}
 <div class="leaderHead"><h3>${friends?'Friends':'Leaderboard'}</h3><span>${periods[period]}</span>
 ${demo?'':'<button type="button" data-act="refreshRanks" aria-label="Refresh rankings">'+icon('refresh-cw',16)+'</button>'}</div>
 ${friends&&!demo?`<div class="rankInvite"><span>Turn on Allow friend requests in My sharing, then search Everyone. You can also exchange codes in Chat.</span><button type="button" data-tab="chat">Open Chat</button></div>`:''}
 <form id="rankSearch" class="rankForm"><input id="findNick" type="search" aria-label="Search nicknames" placeholder="Search by nickname" maxlength="36" autocomplete="off"><button class="studyAction">Search</button>${queryName?'<button type="button" id="resetNick">Clear</button>':''}</form>
 ${!demo&&queryName&&!friends&&!me.openToRequests?'<button type="button" id="enablePeers">To add a friend, enable requests in My sharing</button>':''}
 <div id="peerAction" role="status"></div>
 ${listing}
 <div class="rankPager">${boardOffset?'<button data-step="-50">Previous</button>':''}${data.more?'<button data-step="50">Next 50</button>':''}</div>
 <details class="rankHelp" ${expanded?'open':''}><summary>${icon('chevron-right',15)} How rankings work</summary>
 <p>Watch time counts active playback of saved recordings. Study time includes focus sessions. Overlapping clocks count once. Friends ranks include you and accepted friends. Search keeps the same ranks.</p>
 <p>Weeks start Monday in Sri Lanka. Refresh to see new times. Turning off watch time also hides your study total and releases your nickname.</p></details>`
 const reload=()=>updateBoard(node,++generation)
 if(by('enablePeers'))by('enablePeers').onclick=()=>{
  by('rankPrivacy').open=true
  by('rankPrivacy').scrollIntoView({block:'center'})
  ;(by('allowPeers')||by('shareStudy')).focus({preventScroll:true})
 }
 for(const b of node.querySelectorAll('[data-peer]'))b.onclick=()=>{
  const student=rows[Number(b.dataset.peer)]
  if(!student?.inviteRef||seq!==generation)return
  const prompt=by('peerAction')
  prompt.innerHTML=`<p>Send a friend request to <strong>${esc(student.alias)}</strong> as ${esc(me.alias)}? You can chat after they accept.</p><button type="button" class="studyAction">Send request</button><button type="button">Cancel</button>`
  prompt.scrollIntoView({block:'nearest'})
  const [yes,no]=prompt.querySelectorAll('button')
  no.onclick=()=>{prompt.replaceChildren();b.focus()}
  yes.focus({preventScroll:true})
  yes.onclick=async()=>{
   if(seq!==generation)return
   yes.disabled=no.disabled=true
   try{
    await request({op:'inviteRank',ref:student.inviteRef},'/api/chat')
    prompt.textContent='Request sent. Check Chat for a reply.'
    b.disabled=true;b.textContent='Sent'
   }catch(e){prompt.textContent=e.message}
  }
 }

 const search=value=>{queryName=value.trim();boardOffset=0;if(by('rankPrivacy'))by('rankPrivacy').open=false;reload()}
 by('findNick').value=queryName
 by('rankSearch').onsubmit=e=>{e.preventDefault();search(by('findNick').value)}
 if(by('resetNick'))by('resetNick').onclick=()=>search('')
 const save=async(el,input)=>{
  if(seq!==generation||el.disabled)return
  const fields=node.querySelectorAll('.studyShare input,#rankName button')
  fields.forEach(x=>x.disabled=true)
  try{
   const saving=request(input,'/api/study')
   visibilityWrite=saving.catch(()=>{})
   await saving
   if(seq===generation){
    if(input.op==='totalVisibility')metric=input.show?'study':'watch'
    if((input.op==='visibility'||input.op==='totalVisibility')&&by('shareNotice'))by('shareNotice').hidden=true
    if(input.op==='visibility'&&input.show)metric='watch'
    if(input.op==='nickname')node.querySelector('.rankIdentity').open=false
    queryName='';boardOffset=0;await reload()
   }
  }catch(e){
   if('show' in input)el.checked=!input.show
   fields.forEach(x=>x.disabled=false)
   node.querySelector('.rankError').textContent=e.message||'Reconnect and try again.'
  }
 }
 for(const [id,op] of [['shareStudy','visibility'],['shareTotal','totalVisibility'],['allowPeers','friendRequests']]){
  const el=by(id)
  if(el)el.onchange=()=>save(el,{op,show:el.checked})
 }
 if(by('rankName'))by('rankName').onsubmit=e=>{e.preventDefault();save(by('nick'),{op:'nickname',name:by('nick').value})}
}
async function updateBoard(node,seq){
 node.setAttribute('aria-busy','true')
 const toggle=by('shareStudy')
 if(toggle)toggle.disabled=true
 try{
  let data
  if(demo){
   data=exampleBoard()
   data.rows=data.rows.map((r,i)=>({...r,friend:i===1||i===3,seconds:metric==='study'?r.mine?data.privateStudy:Math.round(r.seconds*1.4):r.seconds})).filter(r=>audience==='all'||r.friend||r.mine).sort((a,b)=>b.seconds-a.seconds)
   data.rows.forEach((r,i)=>r.place=i+1)
   data.me={...data.rows.find(r=>r.mine),totalShared:true}
   data.rows=data.rows.filter(r=>r.alias.toLowerCase().includes(queryName.toLowerCase()))
  }
  else{
   pulse()
   if(typeof playMeter!=='undefined'&&playMeter?.running)sendMeter(true)
   await Promise.all([posting,visibilityWrite,typeof watchWrites==='undefined'?null:watchWrites])
   data=await request(null,'/api/study?'+new URLSearchParams({period,metric,group:audience,q:queryName,offset:boardOffset}))
  }
  if(seq!==generation)return
  if(!demo&&period==='today'&&metric==='study'&&audience==='all'&&typeof savePersonalScore==='function')savePersonalScore(data.me)
  paintBoard(node,data,seq)
  mobile?.restore()
 }catch{
  if(seq===generation)node.innerHTML='<p role="alert">Couldn’t load watch time. Check your connection and try again.</p>'+mainButton('refreshRanks','Retry')
 }finally{
  if(seq===generation)node.removeAttribute('aria-busy')
 }
}
let visibilityWrite=Promise.resolve()
function drawRanks(node,seq){
 node.innerHTML=`<div class="rankTop"><h2>Study rankings</h2>${controls(periods,period,'period')}</div>
 <div id="board" aria-live="polite"><div class="boardSkeleton" role="status">Loading watch time…</div></div>`
 updateBoard(by('board'),seq)
}
let token='',expires=0
const clientId=()=>document.querySelector('meta[name="leaf-google"]')?.content
function videoView(node){
 const inForm=!!by('entry')
 node.innerHTML=`<h2>Watch in LessonLeaf</h2><p>Paste a link to look up its title, duration and suggested lesson. Review the details before saving.</p>
 ${typeof openFinder==='function'&&(!editor||mobile?.active)?mainButton('discover','Search YouTube and Telegram'):''}
 <form id="pasteVideo"><label>Video link<input required inputmode="url" type="url" id="videoURL" placeholder="https://youtu.be/…" autocomplete="off"></label>
 ${mainButton('useVideo',inForm?'Use this video':'Find recording details')}</form>
 <div id="ytError" role="alert"></div>
 <h3>My YouTube playlists</h3>
 <div id="ytPicker"></div>
 <p>Only videos that allow embedded playback can play here. Some videos require YouTube’s own sign-in or player.</p>`
 by('pasteVideo').onsubmit=e=>{e.preventDefault();node.querySelector('[data-act=useVideo]').click()}
 if(mobile?.active){
  const link=by('pasteVideo')
  const discover=node.querySelector('[data-act=discover]')
  node.querySelector('h2').innerHTML=icon('video',21)+' Add a video'
  node.querySelector('p').textContent='Paste a YouTube link to check the title, length and suggested lesson.'
  node.prepend(node.querySelector('h2'),node.querySelector('p'),link,by('ytError'))
  if(discover)discover.innerHTML=icon('search',19)+' Find recordings'
  const details=document.createElement('details')
  details.innerHTML='<summary>My YouTube playlists</summary>'
  node.querySelector('h3').replaceWith(details)
  details.append(by('ytPicker'),node.lastElementChild)
  const next=typeof nextVideo==='function'&&nextVideo()
  if(!editor&&next)node.insertAdjacentHTML('beforeend',`<h3>From your library</h3><button class="videoResume" data-act="studyNow">${icon('circle-play',25)}<span>${esc(recordingLabel(next.title))}<small>${next.t?'Resume at '+duration(next.t):'Start watching'}</small></span></button>`)
 }
 if(!clientId()||demo)by('ytPicker').innerHTML='<p>Account linking is unavailable until Google sign-in is configured. You can use individual video links now.</p>'
 else if(token&&Date.now()<expires)listVideos()
 else{
  by('ytPicker').innerHTML='<p>Allow read-only access to choose videos from your playlists. The connection lasts for this session.</p>'+mainButton('connect','Connect YouTube')
  if(!window.google?.accounts?.oauth2&&!by('googleLoader')){
   const script=document.createElement('script')
   script.id='googleLoader';script.src='https://accounts.google.com/gsi/client'
   document.head.appendChild(script)
  }
 }
}
function useVideo(value){
 try{
  const id=youtube(value||by('videoURL').value.trim())
  if(!id)throw Error('Paste a YouTube video link first.')
  if(editor)throw Error('Save and close the current recording first.')
  close()
  if(!by('entry'))edit()
  by('link').value='https://youtu.be/'+id
  by('link').dispatchEvent(new Event('input',{bubbles:true}))
  by('link').focus()
 }catch(e){if(by('ytError'))by('ytError').textContent=e.message}
}
function connect(){
 const google=window.google?.accounts?.oauth2
 if(!google){by('ytError').textContent='Google sign-in is still loading or unavailable. Try a browser.';return}
 const fail=()=>{if(by('ytError'))by('ytError').textContent='YouTube was not connected.'}
 google.initTokenClient({client_id:clientId(),scope:'https://www.googleapis.com/auth/youtube.readonly',include_granted_scopes:false,
  error_callback:fail,callback:result=>{
   if(!result.access_token||result.error){fail();return}
   token=result.access_token;expires=Date.now()+1000*Number(result.expires_in)
   if(by('ytPicker'))listVideos()
  }}).requestAccessToken()
}
async function listVideos(list='',page=''){
 const target=by('ytPicker')
 if(!target)return
 target.innerHTML='<p>Loading playlists…</p>'
 try{
  const url=new URL('https://www.googleapis.com/youtube/v3/'+(list?'playlistItems':'playlists'))
  url.search=new URLSearchParams({part:'snippet',maxResults:'25',...(list?{playlistId:list}:{mine:'true'}),...(page?{pageToken:page}:{})})
  const response=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error'})
  if(!response.ok)throw Error()
  const data=await response.json()
  target.textContent=''
  const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;target.appendChild(b)}
  if(list)button('All playlists',()=>listVideos())
  for(const x of data.items){
   const key=list?x.snippet.resourceId?.videoId:x.id
   if(key)button(x.snippet.title,()=>list?useVideo('https://youtu.be/'+key):listVideos(key))
  }
  if(!data.items.length)target.append('No videos or playlists here.')
  if(data.nextPageToken)button('Next page',()=>listVideos(list,data.nextPageToken))
  button('Disconnect YouTube',()=>{
   const old=token;token='';expires=0
   window.google.accounts.oauth2.revoke(old,()=>{})
   render()
  })
 }catch{token='';target.innerHTML='<p>Couldn’t read playlists. Try connecting again.</p>'+mainButton('connect','Connect YouTube')}
}


let room=null,chatSeen='',refreshing=false
async function openChat(node,seq){
 if(demo){node.innerHTML='<p>Chat is unavailable in the sample library.</p>';return}
 node.innerHTML='<p>Loading chats…</p>'
 try{
  if(room){
   const who=room
   node.innerHTML=`<div class="chatHead"><button id="backChat">All chats</button><b>${esc(who.nickname||'Student '+who.alias)}</b><button class="block">Block</button></div>
   <div id="chatBody" role="log"></div><div id="chatStatus" role="status"></div>
   <form id="chatSend"><input aria-label="Message" id="draft" placeholder="Write a message" maxlength="1200" required autocomplete="off">
   <button class="studyAction">Send</button></form>`
   by('backChat').onclick=()=>{room=null;render()}
   if(mobile?.active){
    node.querySelector('.chatHead').hidden=true
    by('draft').setAttribute('enterkeyhint','send')
    by('chatSend').querySelector('button').setAttribute('type','submit')
   }
   node.querySelector('.block').onclick=()=>block(who.id)
   const draft=by('draft')
   by('chatSend').onsubmit=async e=>{
    e.preventDefault()
    const b=e.target.querySelector('button'),body=draft.value.trim()
    if(!body||b.disabled)return
    b.disabled=true
    try{
     await request({op:'send',id:who.id,clientId:crypto.randomUUID(),body},'/api/chat')
     if(draft.value.trim()===body){draft.value='';mobile?.forget(who.id)}
     if(seq!==generation)return
     await refreshChat()
    }catch{if(seq===generation)by('chatStatus').textContent='Couldn’t send. Check the chat and try again in a moment.'}
    b.disabled=false
   }
   chatSeen=''
   await refreshChat()
   return
  }
  const data=await request(null,'/api/chat')
  if(seq!==generation)return
  if(!data.code){
   node.innerHTML='<h2>Study chat</h2><p>Create a private invite code and share it with a study partner. They can message you only after you accept their request.</p><p>Messages are stored on LessonLeaf. Avoid sharing passwords and personal information. Your study library stays separate.</p>'+mainButton('join','Create my code')+'<p id="chatStatus" role="status"></p>'
   if(mobile?.active){
    node.innerHTML=`<div class="chatIntro"><span>${icon('messages-square',27)}</span>
     <h2>Study with a friend</h2><p>Share your invite code with someone you know. Chat starts once the request is accepted.</p>
     ${mainButton('join','Create my code')}<p id="chatStatus" role="status"></p></div>
     <p>Messages are stored on LessonLeaf. Your notes and recordings stay private.</p>`
   }
   return
  }
  node.innerHTML=`<h3>My invite code</h3><div class="chatHead"><code>${data.code}</code><button id="copyCode">Copy</button></div>
  <p>You appear as Student ${data.code.slice(0,6)} until you connect. Friends can see your shared ranking nickname. Only share this code with people you know.</p>
  <form id="inviteForm"><input id="inviteCode" aria-label="Partner’s code" required maxlength="22" autocomplete="off" placeholder="Partner’s code"><button class="studyAction">Request</button></form>
  <p id="chatStatus" role="status"></p><div class="chatHead"><h3>Requests and chats</h3><button data-act="retry">Refresh</button></div>
  <div id="peers"></div>`
  if(mobile?.active){
   const details=document.createElement('details')
   details.className='newFriend'
   details.open=!data.contacts.length
   details.innerHTML='<summary>'+icon('plus',18)+' Add a study friend</summary>'
   while(node.firstElementChild!==by('chatStatus'))details.append(node.firstElementChild)
   node.prepend(details)
  }
  by('copyCode').onclick=async()=>{
   try{await navigator.clipboard.writeText(data.code);by('copyCode').textContent='Copied'}
   catch{by('chatStatus').textContent='Select and copy the code above.'}
  }
  by('inviteForm').onsubmit=e=>{e.preventDefault();chatAction({op:'invite',code:by('inviteCode').value.toUpperCase().replace(/[\s-]/g,'')})}
  const list=by('peers')
  if(!data.contacts.length)list.textContent='No requests or chats yet.'
  for(const person of data.contacts){
   const line=document.createElement('div')
   line.className='peer'
   const name=person.nickname||'Student '+person.alias
   if(mobile?.active){
    const state=person.status==='accepted'?'Connected':person.outgoing?'Request sent':'Wants to connect'
    line.innerHTML=`<span class="avatar" aria-hidden="true">${esc(Array.from(name)[0].toUpperCase())}</span><span class="friendName">${esc(name)}<small>${state}</small></span>`
   }else line.textContent=name
   const add=(name,action)=>{const b=document.createElement('button');b.textContent=name;b.onclick=action;line.appendChild(b)}
   if(person.status==='accepted'){
    add('Open',()=>{if(!mobile?.open('chat',person)){room=person;render()}})
    if(mobile?.active){
     const button=line.lastElementChild
     button.className='friendOpen'
     button.setAttribute('aria-label','Open chat with '+name)
     button.prepend(line.firstElementChild,line.children[1])
     button.lastChild.replaceWith(document.createRange().createContextualFragment(icon('chevron-right',19)))
    }
   }
   else if(person.outgoing){if(!mobile?.active)line.append(' · Sent')}
   else{
    add('Accept',()=>chatAction({op:'accept',id:person.id}))
    add('Decline',()=>chatAction({op:'decline',id:person.id}))
   }
   if(!mobile?.active||person.status!=='accepted')add('Block',()=>block(person.id))
   list.appendChild(line)
  }
  mobile?.restore()
 }catch{if(seq===generation)node.innerHTML='<p>Chat unavailable.</p>'+mainButton('retry','Retry')}
}
function block(id){
 if(confirm('Block this student? This ends the chat for both of you and prevents new requests.'))chatAction({op:'block',id})
}
async function chatAction(p){
 const seq=generation
 try{await request(p,'/api/chat');if(seq===generation){
  if(mobile?.active&&room){mobile.forget(room.id);mobile.back()}
  else{room=null;render()}
 }}
 catch(e){if(by('chatStatus'))by('chatStatus').textContent=e.message}
}
async function refreshChat(){
 if(!room||!panel.open||tab!=='chat'||refreshing===generation||document.hidden||!by('chatBody'))return
 const seq=generation
 refreshing=seq
 try{
  const {messages}=await request(null,'/api/chat?id='+room.id)
  if(generation!==seq||!by('chatBody'))return
  const log=by('chatBody'),last=String(messages.at(-1)?.n||'empty')
  by('chatStatus').textContent=''
  if(chatSeen===last)return
  const follow=!chatSeen||log.scrollHeight-log.clientHeight-log.scrollTop<60||messages.at(-1)?.mine
  const before=log.scrollTop
  chatSeen=last
  log.textContent=messages.length?'':'You’re connected. Say hello!'
  let day=''
  for(const msg of messages){
   const created=new Date(msg.created)
   if(mobile?.active&&day!==created.toDateString()){
    day=created.toDateString()
    const date=document.createElement('time')
    date.textContent=day===new Date().toDateString()?'Today':created.toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'})
    date.dateTime=created.toISOString()
    log.append(date)
   }
   const line=document.createElement('div')
   line.textContent=msg.body
   const t=document.createElement('small')
   t.textContent=new Date(msg.created).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
   line.appendChild(t)
   if(msg.mine)line.className='mine'
   log.appendChild(line)
  }
  log.scrollTop=follow?log.scrollHeight:before
  mobile?.restore()
 }catch{if(seq===generation&&by('chatBody')){by('chatBody').textContent='Chat unavailable.';chatSeen='';by('chatStatus').textContent='Return to All chats to check this connection.'}}
 finally{if(refreshing===seq)refreshing=false}
}
setInterval(refreshChat,6000)

document.addEventListener('click',e=>{
 const b=e.target.closest?.('button[data-study]')
 if(b)show(b.dataset.study)
})
panel.onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 const {tab:section,period:p,mode:m,act}=b.dataset
 if(section){
  if(section==='chat'&&tab==='ranking')room=null
  if(tab!==section)show(section)
  return
 }
 if(b.dataset.metric||b.dataset.audience||b.dataset.step){
  if(by('rankPrivacy'))by('rankPrivacy').open=false
  metric=b.dataset.metric||metric
  audience=b.dataset.audience||audience
  if(!b.dataset.step)queryName=''
  boardOffset=b.dataset.step?Math.max(0,boardOffset+Number(b.dataset.step)):0
  updateBoard(by('board'),++generation)
  return
 }
 if(p||act==='refreshRanks'){
  if(p===period)return
  if(p){period=p;boardOffset=0}
  for(const el of panel.querySelectorAll('[data-period]'))el.setAttribute('aria-pressed',String(el.dataset.period===period))
  updateBoard(by('board'),++generation)
  return
 }
 if(mobile?.active&&act==='studyNow'&&typeof miniActive==='function'&&miniActive()){close();setMini(false);return}
 if(mobile?.active&&typeof miniActive==='function'&&miniActive()&&['useVideo','discover'].includes(act)){
  leaveMini(()=>{if(b.isConnected)b.click()})
  return
 }
 if(act==='studyNow'){
  close()
  if(by('box')?.open)return
  const next=nextVideo()
  if(next)watch(next.id)
  else if(typeof openFinder==='function')openFinder()
  else edit()
  return
 }
 if(m){
  if(start||elapsed||onBreak){by('syncClock').textContent='End session to switch';return}
  mode=m;reset();return
 }
 if(act==='back')mobile?.back()
 if(act==='block'&&room)block(room.id)
 if(act==='close')close()
 if(act==='chooseApps'&&e.isTrusted)nativeFocus('choose')
 if(act==='forgetApps'){nativeFocus('forget');by('blockStatus').textContent='App blocking is off.'}
 if(act==='toggle')toggle()
 if(act==='reset')reset()
 if(act==='discover'){close();openFinder()}
 if(act==='useVideo')useVideo()
 if(act==='connect')connect()
 if(act==='join')chatAction({op:'join'})
 if(act==='retry')render()
}
document.addEventListener('leaf-blocker',()=>{blocker=true;setBlockStatus()})
window.addEventListener('pagehide',()=>{
 nativeFocus('forget')
 if(wasActive)record(false)
 if(start)document.dispatchEvent(new CustomEvent('leaf-focus',{detail:'{"enabled":false}'}))
 token='';expires=0
})
const observer=new MutationObserver(attach)
for(const id of ['side','phonePage','box'])if(by(id))observer.observe(by(id),{childList:true,attributes:true,attributeFilter:['open']})
setInterval(tick,500)
document.addEventListener('visibilitychange',()=>{if(wasActive)lastPulse=0;tick()})
window.leafStudy=show
attach();tick()
document.dispatchEvent(new Event('leaf-probe'))
})()
