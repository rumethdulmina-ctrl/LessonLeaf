// Start YouTube only on the user's watch action. No hidden players or
// progress credit for a poster, a preconnect, or a buffered frame.
let warmedPoster=null, playbackCleanup=null, playerState=null
function prepareResume(){
 if(demo||!document.createElement||!window.Image||document.hidden)return
 const network=window.navigator?.connection
 if(network?.saveData||/2g/.test(network?.effectiveType||''))return
 const next=db.filter(r=>r.y&&!r.done&&r.t).sort((a,b)=>b.at-a.at)[0]
 if(!next||warmedPoster?.id===next.y)return
 const img=new Image()
 img.referrerPolicy='no-referrer'
 img.decoding='async'
 img.src=posterUrl(next.y)
 warmedPoster={id:next.y,img}
}
function posterUrl(y){return 'https://i.ytimg.com/vi/'+encodeURIComponent(y)+'/mqdefault.jpg'}
function movieFrame(){
 return '<iframe id=movie loading=eager title="YouTube player" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>'
}
function playbackSurface(x){
 const start=x.done&&x.d&&x.t===x.d?0:x.t
 const jump=seconds=>`<button type=button class="jump${seconds>0?' forward':''}" data-jump="${seconds}" aria-label="${seconds>0?'Forward':'Back'} 10 seconds">${icon('rotate-ccw',26)}<span>10</span></button>`
 return `<section class=screenPane aria-label="Recording player">
  <div class=videoStage id=videoStage>
   <img alt="" id=moviePoster src="${posterUrl(x.y)}" decoding=async referrerpolicy=no-referrer>
   ${movieFrame()}
  </div>
  <div id=playLoad role=status data-busy=true><span id=playHint>${start?'Resuming at '+clock(start)+'…':'Starting video…'}</span><button type=button id=retryMovie hidden>Retry</button></div>
  <p id=playerHelp role=alert hidden>YouTube couldn’t play this recording here. Check your connection or open it on YouTube.</p>
  <div class=transport>
   <div class=seekGroup>${jump(-10)}<button id=togglePlay type=button aria-label=Play>${icon('play',18,true)}</button>${jump(10)}</div>
   <label class=rateBox><select id=playSpeed aria-label="Playback speed" disabled><option>1×</option></select>${icon('chevron-down',14)}</label>
   <button id=qualityHelp type=button aria-expanded=false aria-controls=qualityInfo>${icon('settings-2',17)} Quality</button>
   <button id=theater type=button aria-label="Expand player" aria-pressed=false title="Expand player">
   <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4H4v4m12-4h4v4m0 8v4h-4m-8 0H4v-4"/></svg></button>
  </div>
  <div id=qualityInfo hidden>
   <b>Video quality</b>
   <p>Tap the video, then choose ⚙ Settings → Quality. YouTube may adjust quality automatically. If the menu is missing, open the same moment on YouTube.</p>
   <a target="_blank" rel="noopener" id=qualityExternal>Open on YouTube ${icon('arrow-up-right',15)}</a><small>Playback outside LessonLeaf won’t sync.</small>
  </div>
  <div class=playMeta><span class=autoProgress id=autoProgress></span><span id=watchCredit></span></div>
  <div class=watchProgress aria-hidden=true><i id=playedPart></i></div>
  <p class=externalHelp><a target="_blank" rel="noopener" id=external>Open on YouTube ${icon('arrow-up-right',14)}</a> · Only in-app playback syncs</p>
  <div id=playStudy></div>
 </section>`
}
function theaterMode(on){
 box.classList.toggle('theater',on)
 const btn=$('theater')
 btn.setAttribute('aria-pressed',String(on))
 btn.title=on?'Exit expanded player':'Expand player'
 btn.setAttribute('aria-label',btn.title)
 box.scrollTop=0
 if(!on)$('qualityInfo').hidden=true
 $('qualityHelp').setAttribute('aria-expanded',String(!$('qualityInfo').hidden))
}
function watchStart(frame,x){
 const start=x.done&&x.d&&x.t===x.d?0:x.t
 // Keep YouTube’s own fullscreen control available alongside the study view.
 frame.src='https://www.youtube.com/embed/'+x.y+'?enablejsapi=1&playsinline=1&controls=1&fs=1&autoplay=1&origin='+encodeURIComponent(location.origin)+'&start='+start
 if(!document.createElement){startTracking(frame);return}
 const active=()=>editor===x&&frame===$('movie')&&frame.isConnected
 const hint=$('playHint'),load=$('playLoad'),retry=$('retryMovie'),speed=$('playSpeed'),toggle=$('togglePlay')
 let attempts=0,listener,slow,bufferWait,settled=false,stale=false
 function status(text,again=false){
  if(!active())return
  if(load.hidden!==!text)load.hidden=!text
  load.dataset.busy=String(text==='Reconnecting…')
  if(hint.textContent!==text)hint.textContent=text
  if(retry.hidden!==!again)retry.hidden=!again
 }
 function ready(){
  if(settled||!active())return
  settled=true;clearTimeout(slow)
  $('moviePoster').hidden=true
  status('')
 }
 function state(value){
  if(!active())return
  if([1,2,3,5].includes(value))ready()
  if(value===3&&!bufferWait){
   bufferWait=setTimeout(()=>status('Still buffering. Check your connection or retry.',true),5500)
  }
  if(value===1||value===2||value===0){
   clearTimeout(bufferWait);bufferWait=null
   if(value===1)$('playerHelp').hidden=true
   const play=value===1
   if(toggle.dataset.play!==String(play)){
    toggle.dataset.play=String(play)
    toggle.innerHTML=icon(play?'pause':'play',18,true)
    toggle.setAttribute('aria-label',play?'Pause':'Play')
    if(phoneClient&&$('miniPlay')){
     $('miniPlay').setAttribute('aria-label',play?'Pause':'Play')
     $('miniPlay').innerHTML=toggle.innerHTML
    }
   }
   status('')
  }
 }
 function rates(p){
  if(!active()||!p)return
  try{
   const choices=p.getAvailablePlaybackRates?.()||[]
   if(choices.length){
    speed.innerHTML=choices.filter(v=>Number.isFinite(v)&&v>0).map(v=>`<option value="${v}">${v}×</option>`).join('')
    speed.disabled=choices.length<2
    speed.value=String(p.getPlaybackRate?.()||1)
   }
  }catch{}
 }
 function send(name,args=[]){
  if(!active())return
  try{
   if(typeof currentPlayer?.[name]==='function'){currentPlayer[name](...args);return}
   frame.contentWindow?.postMessage(JSON.stringify({event:'command',func:name,args}),'https://www.youtube.com')
  }catch{status('Tap the video to use YouTube controls.')}
 }
 function failed(){
  if(!active())return
  clearTimeout(bufferWait);bufferWait=null
  if(phoneClient&&miniActive())setMini(false)
  ready();$('playerHelp').hidden=false;status('Playback unavailable',true)
 }
 function blocked(){
  if(!active())return
  ready();status('Tap Play to continue at '+clock(start)+'.')
 }
 playerState={frame,ready,state,failed,blocked,rates}
 retry.onclick=()=>{
  if(!active()||closingPlayer)return
  status('Reconnecting…')
  stopTracking()
  $('playerHelp').hidden=true
  $('moviePoster').hidden=false
  if(phoneClient&&$('miniPlay')){$('miniPlay').setAttribute('aria-label','Play');$('miniPlay').innerHTML=icon('play',18,true)}
  toggle.dataset.play='false';toggle.innerHTML=icon('play',18,true);toggle.setAttribute('aria-label','Play')
  frame.remove()
  $('videoStage').insertAdjacentHTML('beforeend',movieFrame())
  watchStart($('movie'),x)
 }
 $('qualityHelp').onclick=()=>{
  const info=$('qualityInfo')
  info.hidden=!info.hidden
  $('qualityHelp').setAttribute('aria-expanded',String(!info.hidden))
  if(!info.hidden)info.scrollIntoView?.({block:'nearest'})
 }
 $('theater').onclick=()=>theaterMode(!box.classList.contains('theater'))
 toggle.onclick=()=>send(playing?'pauseVideo':'playVideo')
 for(const btn of box.querySelectorAll('[data-jump]'))btn.onclick=()=>{
  if(!active()||!settled)return
  const at=playing?currentPlayer?.getCurrentTime?.():null
  x.t=Math.min(x.d||864000,Math.max(0,Math.floor(Number.isFinite(at)?at:x.t)+Number(btn.dataset.jump)))
  x.done=!!x.d&&x.t===x.d;x.at=Date.now();seek()
 }
 speed.disabled=true
 speed.onchange=()=>send('setPlaybackRate',[+speed.value])
 frame.onload=()=>{
  if(!active()||stale)return
  const listen=()=>{
   if(!active()||++attempts>12||settled&&currentPlayer){clearInterval(listener);return}
   frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:1}),'https://www.youtube.com')
  }
  clearInterval(listener);listen()
  if(!settled)listener=setInterval(listen,400)
 }
 slow=setTimeout(()=>{if(!settled)status('Tap the video to start, or retry.',true)},5000)
 playbackCleanup=()=>{
  stale=true;clearInterval(listener);clearTimeout(slow);clearTimeout(bufferWait);frame.onload=null
  playerState=null
 }
 startTracking(frame)
}
