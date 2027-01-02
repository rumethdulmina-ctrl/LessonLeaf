// The lens is local to this library on this device. Older dashboards and the
// independent Firebase importer can continue to read the standard Glass preset.
let lensPreference
function lensEnabled(){
 if(lensPreference===undefined){
  lensPreference=false
  try{if(libraryScope&&!demo)lensPreference=localStorage.getItem('leaf.lens.'+libraryScope)==='1'}catch{}
 }
 return lensPreference
}
function setupLensChoice(form,draft,paint){
 let enabled=lensEnabled()&&draft.surface==='glass'
 form.querySelector('.tonePicker').insertAdjacentHTML('afterend',`
 <section class="lensChoice">
 <button id="lensToggle" type="button" role="switch" aria-describedby="lensHelp" aria-checked="false"><b>Liquid Glass</b><i aria-hidden="true"></i></button>
 <div class="lensSample" hidden><div id="sampleDock" role="group" aria-label="Tab preview"></div></div>
 <p id="lensHelp">A floating tab bar on this device.</p>
 </section>`)
 const toggle=$('lensToggle'),preview=$('sampleDock'),wrap=preview.parentNode
 let sample
 function update(reset=false){
  if(draft.surface==='plain'||reset)enabled=false
  toggle.setAttribute('aria-checked',String(enabled))
  wrap.hidden=!enabled
  if(enabled&&!sample)sample=glassDock(preview,0,null)
  $('lensHelp').textContent=enabled?'Slide across the tabs to preview. Release to select.':'Add highlights to your dashboard and a sliding glass tab bar.'
 }
 toggle.onclick=()=>{
  enabled=!enabled
  if(enabled)draft.surface='glass'
  paint()
 }
 box.addEventListener('close',()=>sample?.dispose(),{once:true})
 return {update,save(){
  lensPreference=enabled
  if(libraryScope&&!demo)try{localStorage.setItem('leaf.lens.'+libraryScope,enabled?'1':'0')}catch{ return false }
  return true
 }}
}

let mountedDock
function renderPhoneDock(){
 const bar=$('phoneTabs')
 const on=!offlinePhone&&ready&&prefs.surface==='glass'&&lensEnabled()
 // Only one dock owns the bottom inset, including on the original iOS shell.
 bar.hidden=!!bridge&&!on&&!tabletAngle
 document.body.classList.toggle('inApp',bar.hidden)
 document.body.classList.toggle('liquidUI',on)
 if(!on){
  mountedDock?.dispose();mountedDock=null
  if(bar.hidden){bar.replaceChildren();return}
  bar.innerHTML=phoneNav.map((name,i)=>`<button aria-current="${i===screenIndex?'page':'false'}" onclick="phoneTab(${i})" class="${i===2?'newTab':''}"><span>${icon(navImages[i],i===2?25:21)}</span>${name}</button>`).join('')
  return
 }
 if(!mountedDock)mountedDock=glassDock(bar,screenIndex,phoneTab)
 mountedDock.select(screenIndex)
}

// Five real accessible controls and one inert magnified copy, clipped inside
// the moving lens. Only the small lens moves. No scroll or idle animation.
function glassDock(bar,selected,navigate){
 const count=phoneNav.length
 const labels=phoneNav.map((name,i)=>icon(navImages[i],23)+'<b>'+name+'</b>')
 bar.classList.add('liquidDock')
 bar.innerHTML=labels.map((label,i)=>'<button type="button" data-slot="'+i+'">'+label+'</button>').join('')+
  '<div class="lensGlass" aria-hidden="true"><div class="lensStrip">'+labels.map(label=>'<div>'+label+'</div>').join('')+'</div></div>'
 const controls=Array.from(bar.querySelectorAll('button'))
 const glass=bar.querySelector('.lensGlass')
 let spin=0,vertical=false,length=0,down=null,frame=0,position=selected,source=selected,target=selected,start=0,ignoreUntil=0
 const reduced=()=>document.body.dataset.motion==='reduce'||matchMedia('(prefers-reduced-motion: reduce)').matches
 const axis=e=>spin?(vertical?-spin*e.clientX:spin*e.clientY):vertical?e.clientY:e.clientX
 function measure(){
  const rect=bar.getBoundingClientRect()
  spin=tabletAngle/90
  vertical=spin?rect.width>rect.height:rect.height>rect.width
  length=Math.max(rect.width,rect.height)
  bar.classList.toggle('upright',vertical)
  glass.style.setProperty('--track',length+'px')
  return rect
 }
 function draw(value){
  position=value
  // The highlight follows the finger across the curved surface.
  glass.style.setProperty('--lightAt',(28+44*value/(count-1)).toFixed(1)+'%')
  glass.style.setProperty('--at',((value+.5)*length/count).toFixed(2)+'px')
 }
 function glide(now){
  const t=Math.min(1,Math.max(0,(now-start)/300))
  draw(source+(target-source)*(1-Math.pow(1-t,3)*Math.cos(t*3.7)))
  if(t<1)frame=requestAnimationFrame(glide)
  else{draw(target);frame=0}
 }
 function settle(index){
  if(frame)cancelAnimationFrame(frame)
  frame=0
  if(reduced()||Math.abs(index-position)<.005||!length){draw(index);return}
  source=position;target=index;start=performance.now()
  frame=requestAnimationFrame(glide)
 }
 function select(index){
  selected=index
  controls.forEach((button,i)=>button.setAttribute(navigate?'aria-current':'aria-pressed',i===index?(navigate?'page':'true'):'false'))
  if(!down&&(!frame||target!==index))settle(index)
 }
 function choose(index){
  if(navigate)navigate(index)
  else selected=index
  select(selected) // Add, cancelled navigation and tool views retain their origin.
 }
 function resize(){
  measure()
  if(down)cancel()
  draw(position)
 }
 const track=e=>Math.min(count-1,Math.max(0,(axis(e)-down.origin)/length*count-.5))
 function begin(e){
  if(down||e.button!==0||e.isPrimary===false)return
  const button=e.target.closest('button[data-slot]')
  if(!button)return
  const rect=measure()
  if(!length)return
  if(frame)cancelAnimationFrame(frame)
  frame=0;ignoreUntil=0
  down={id:e.pointerId,x:e.clientX,y:e.clientY,origin:spin?
   (vertical?(spin===1?-rect.right:rect.left):(spin===1?rect.top:-rect.bottom)):
   vertical?rect.top:rect.left,slot:Number(button.dataset.slot)}
  try{button.setPointerCapture(e.pointerId)}catch{}
  bar.classList.add('held')
  settle(down.slot)
 }
 function move(e){
  if(!down||e.pointerId!==down.id)return
  if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)down.moved=true
  if(!down.moved)return
  if(frame){cancelAnimationFrame(frame);frame=0}
  const x=track(e)
  draw(reduced()?Math.round(x):x)
 }
 function cancel(){
  if(!down)return
  down=null;bar.classList.remove('held');settle(selected)
 }
 function end(e){
  if(!down||e.pointerId!==down.id)return
  move(e)
  const rect=bar.getBoundingClientRect()
  const outside=e.clientX<rect.left-16||e.clientX>rect.right+16||e.clientY<rect.top-16||e.clientY>rect.bottom+16
  const index=down.moved?Math.round(track(e)):down.slot
  const handle=down.moved||outside
  ignoreUntil=handle?performance.now()+450:0
  cancel()
  if(handle&&!outside)choose(index)
 }
 function click(e){
  const button=e.target.closest('button[data-slot]')
  if(!button)return
  if(ignoreUntil>performance.now()&&e.detail!==0){e.preventDefault();return}
  choose(Number(button.dataset.slot))
 }
 function lost(e){if(e.pointerId===down?.id)cancel()}
 const handlers={pointerdown:begin,pointermove:move,pointerup:end,pointercancel:lost,lostpointercapture:lost,click}
 for(const [name,fn] of Object.entries(handlers))bar.addEventListener(name,fn)
 window.addEventListener('blur',cancel)
 window.addEventListener('resize',resize)
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
 observer?.observe(bar)
 resize();select(selected)
 return {select,dispose(){
  observer?.disconnect()
  window.removeEventListener('blur',cancel)
  window.removeEventListener('resize',resize)
  for(const [name,fn] of Object.entries(handlers))bar.removeEventListener(name,fn)
  if(frame)cancelAnimationFrame(frame)
  bar.classList.remove('liquidDock','held','upright')
 }}
}
