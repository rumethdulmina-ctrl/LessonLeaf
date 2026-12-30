// The system owns display rotation. Keep the same iframe and reading position
// across orientation changes, keyboard resizes, full screen and mini player.
function bindPhoneTheater(){
 let cleanup=null,record=null,automatic=false,wide=false,frame=0
 function layout(){
  frame=0
  if(!box.open||!editor?.y||miniActive()){record=null;automatic=false;return}
  const next=window.innerWidth>=480&&window.innerWidth>window.innerHeight
  if(record===editor&&next===wide)return
  if(record!==editor){record=editor;automatic=false}
  wide=next
  if(wide&&!box.classList.contains('theater')&&!box.querySelector('textarea:focus,input:focus')){
   automatic=true
   theaterMode(true)
  }else if(!wide&&automatic&&box.classList.contains('theater')){
   automatic=false
   theaterMode(false)
  }
 }
 function queue(){if(!frame)frame=requestAnimationFrame(layout)}
 function sync(){
  const expanded=box.open&&box.classList.contains('theater')&&editor?.y
  if(expanded&&!cleanup)cleanup=enterPhoneTheater(editor)
  if(!expanded&&cleanup){cleanup();cleanup=null;automatic=false}
  queue()
 }
 new MutationObserver(sync).observe(box,{attributes:true,attributeFilter:['class','open']})
 window.addEventListener('resize',queue)
 window.screen?.orientation?.addEventListener?.('change',queue)
}
function enterPhoneTheater(record){
 const desk=box.querySelector('.studyDesk'),pane=box.querySelector('.screenPane')
 const exit=$('theater'),quality=$('qualityHelp'),more=$('qualityInfo')
 const exitGraphic=exit.innerHTML
 const tag=lessonLabel(subjects[record.s]),title=recordingLabel(record.title),lesson=lessonLabel(record.lesson||record.unit)
 const orientation=window.screen?.orientation
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||!!bridge
 const canLock=!ios&&typeof orientation?.lock==='function'
 const rotateIcon='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="M18.5 10v4"/></svg>'
 pane.insertAdjacentHTML('afterbegin',`<div class="filmHeader">
  <button type=button id=returnToNotes aria-label="Back to recording">${icon('chevron-down',23)}</button>
  <span>${icon(symbols[record.s]||'book-open',17)} ${esc(tag)}</span>
  <button type=button id=filmMini aria-label="Minimize recording">${$('miniToggle').querySelector('svg').outerHTML}</button>
 </div>`)
 pane.querySelector('.transport').insertAdjacentHTML('beforebegin',`<div class=filmCaption>
  <h2 dir=auto>${esc(title)}</h2>
  ${lesson&&lesson!==title?`<p dir=auto>${esc(lesson)}</p>`:''}
  <div class=filmTimeline><input type=range id=filmSeek min=0 step=1 aria-label="Video position">
  <div><span id=filmElapsed></span><span id=filmRemaining></span></div></div>
 </div>`)
 pane.querySelector('.transport').insertAdjacentHTML('afterend',`<div class="filmActions">
  <button type=button id=filmMark>${icon('notebook-pen',19)} Take note</button>
  <button type=button id=turnMovie aria-controls=turnHint aria-expanded=false>${rotateIcon} ${canLock?'Landscape':'Rotate help'}</button>
  <p role=status id=turnHint hidden></p>
 </div>`)
 const seekBar=$('filmSeek'),elapsed=$('filmElapsed'),remaining=$('filmRemaining')
 const head=pane.querySelector('.filmHeader'),caption=pane.querySelector('.filmCaption'),actions=pane.querySelector('.filmActions')
 const turn=$('turnMovie'),hint=$('turnHint')
 const originalQuality=quality.getAttribute('aria-label')
 quality.setAttribute('aria-label','YouTube quality settings')
 exit.innerHTML=icon('x',22)
 let dragging=false,layout='',fadeTimer,alive=true,locked=false,requested=false
 function time(t){
  const total=record.d||0
  if(!dragging){
   seekBar.disabled=!total
   seekBar.max=total||1
   seekBar.value=total?t:0
  }
  elapsed.textContent=clock(t)
  remaining.textContent=total?'−'+clock(Math.max(0,total-t)):''
  seekBar.style.setProperty('--filled',(total?Math.min(100,100*t/total):0)+'%')
  seekBar.setAttribute('aria-valuetext',clock(t)+(total?' of '+clock(total):''))
 }
 seekBar.oninput=()=>{dragging=true;time(Number(seekBar.value))}
 seekBar.onpointercancel=()=>{dragging=false;time(record.t)}
 seekBar.onchange=()=>{
  dragging=false
  if(!record.d||record!==editor||closingPlayer)return
  record.t=Math.min(record.d,Math.max(0,Math.round(Number(seekBar.value))))
  record.at=Date.now();record.done=record.t===record.d
  seek();time(record.t)
 }
 const progress=new MutationObserver(()=>{if(!dragging)time(record.t)})
 progress.observe($('autoProgress'),{childList:true})
 time(record.t)
 function wake(){
  clearTimeout(fadeTimer)
  pane.classList.remove('quiet')
  if(layout==='wide')fadeTimer=setTimeout(()=>pane.classList.add('quiet'),3400)
 }
 function fit(){
  if(!alive||!pane.isConnected)return
  const w=desk.clientWidth||window.innerWidth,h=desk.clientHeight||window.innerHeight
  const mode=w>h&&w>=460?'wide':'portrait'
  if(layout!==mode){
   layout=mode;pane.dataset.layout=mode
   more.hidden=true;quality.setAttribute('aria-expanded','false')
   hint.hidden=true;turn.setAttribute('aria-expanded','false')
   pane.scrollTop=0;box.scrollTop=0;wake()
  }
  pane.style.setProperty('--screen-h',h+'px')
  pane.style.setProperty('--screen-w',w+'px')
  pane.classList.toggle('shortRail',h<300)
 }
 function leave(){theaterMode(false)}
 function advice(){
  if(!alive||layout==='wide')return
  hint.hidden=!hint.hidden
  turn.setAttribute('aria-expanded',String(!hint.hidden))
  if(hint.hidden)return
  hint.textContent=ios?
   'Turn your iPhone sideways. If it stays upright, swipe down from the top right and switch off Portrait Orientation Lock in Control Center.':
   'Turn your phone sideways. If the screen stays upright, enable Auto-rotate in your phone settings.'
  hint.scrollIntoView({block:'nearest'})
 }
 function releaseOrientation(){
  if(locked){try{orientation.unlock()}catch{}locked=false}
  if(requested&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.().catch(()=>{})
  requested=false
 }
 turn.onclick=async()=>{
  if(!canLock||!hint.hidden){advice();return}
  if(turn.disabled)return
  turn.disabled=true
  try{
   if(!document.fullscreenElement&&document.fullscreenEnabled&&document.documentElement.requestFullscreen){
    await document.documentElement.requestFullscreen()
    requested=true
   }
   if(!alive){releaseOrientation();return}
   await orientation.lock('landscape')
   locked=true
   if(!alive)releaseOrientation()
   else fit()
  }catch{releaseOrientation();advice()}
  finally{turn.disabled=false}
 }
 $('returnToNotes').onclick=leave
 $('filmMini').onclick=()=>setMini(true)
 $('filmMark').onclick=()=>{
  leave()
  $('addMarker')?.click()
  $('notes')?.scrollIntoView({block:'center'})
 }
 pane.addEventListener('pointerdown',wake)
 pane.addEventListener('keydown',wake)
 const resize=window.ResizeObserver?new ResizeObserver(fit):null
 resize?.observe(desk)
 window.addEventListener('resize',fit)
 fit()
 return ()=>{
  alive=false;releaseOrientation()
  progress.disconnect();resize?.disconnect()
  window.removeEventListener('resize',fit)
  clearTimeout(fadeTimer)
  pane.removeEventListener('pointerdown',wake)
  pane.removeEventListener('keydown',wake)
  head.remove();caption.remove();actions.remove()
  exit.innerHTML=exitGraphic
  if(originalQuality===null)quality.removeAttribute('aria-label')
  else quality.setAttribute('aria-label',originalQuality)
  pane.classList.remove('quiet','shortRail')
  delete pane.dataset.layout
  for(const k of ['--screen-w','--screen-h'])pane.style.removeProperty(k)
  if(box.open&&!miniActive()&&exit.isConnected&&document.activeElement!==$('notes'))exit.focus({preventScroll:true})
 }
}

// A nonmodal dialog releases the library without moving the iframe. Keep
// one editor, meter and player across all three presentation modes.
function miniActive(){return !!(editor&&box.open&&box.classList.contains('miniDock'))}
function attachMini(){
 const controls=box.querySelector('.dialoghead')
 const glyph='<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><rect x="2" y="4" width="20" height="16" rx="3"/><rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor" stroke="none"/></svg>'
 controls.querySelector('button').insertAdjacentHTML('beforebegin',`<button type=button id=miniToggle aria-label="Minimize to mini player">${glyph} Mini</button>`)
 box.querySelector('.videoStage').insertAdjacentHTML('afterend',`<div id=miniControls>
  <button type=button id=miniRestore aria-label="Restore recording and notes">${icon('chevron-right',20)}<span>${esc(recordingLabel(editor.title))}</span></button>
  <button type=button id=miniPlay aria-label=Play>${icon('play',17,true)}</button>
  <button type=button id=moveMini aria-label="Move to top">${icon('chevron-down',20)}</button>
  <button type=button id=miniClose aria-label="Save and close mini player">${icon('x',20)}</button>
 </div>`)
 $('miniToggle').onclick=()=>setMini(true)
 $('miniRestore').onclick=()=>setMini(false)
 $('miniClose').onclick=()=>leaveMini()
 $('miniPlay').onclick=()=>$('togglePlay').click()
 $('moveMini').onclick=e=>{
  const from=box.getBoundingClientRect().top
  const top=box.classList.toggle('dockTop')
  if(box.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const delta=from-box.getBoundingClientRect().top
   box.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],{duration:310,easing:'cubic-bezier(.22,.9,.28,1)'})
  }
  e.currentTarget.setAttribute('aria-label',top?'Move to bottom':'Move to top')
 }
}
function setMini(on){
 if(!editor?.y||!box.open||closingPlayer)return
 if(on&&!readTime()){$('problem').scrollIntoView?.({block:'nearest'});return}
 if(box.classList.contains('theater'))theaterMode(false)
 box.close()
 box.classList.toggle('miniDock',on)
 box.classList.remove('dockTop')
 $('moveMini').setAttribute('aria-label','Move to top')
 if(on){
  box.show()
  $('miniRestore').focus({preventScroll:true})
  savePosition()
 }else{
  box.showModal()
  $('miniToggle').focus({preventScroll:true})
 }
 box.scrollTop=0
 nativeState()
}
async function leaveMini(next){
 if(!miniActive()||closingPlayer)return
 await finish()
 if(editor){setMini(false);$('problem')?.scrollIntoView?.({block:'nearest'});return}
 next?.()
}
function bindMiniNavigation(){
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&miniActive()){e.preventDefault();setMini(false)}
 })
 // Save before an action that needs the shared editor. Browsing tabs,
 // filtering, searching the library and unfolding lessons stay live.
 document.addEventListener('click',e=>{
  if(!miniActive())return
  const b=e.target.closest?.('#leafPhone05 button')
  if(!b)return
  const action=b.getAttribute('onclick')||''
  if(!/^(watch|edit|phoneAdd|phoneSettings|coach|chooseCourse|bookmark|openFinder|openQueue|openWeek|showUpdates)\(/.test(action))return
  e.preventDefault();e.stopImmediatePropagation()
  if(action==="watch('"+editor.id+"')"){setMini(false);return}
  leaveMini(()=>b.click())
 },true)
}
