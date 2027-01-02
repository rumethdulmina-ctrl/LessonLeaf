// A display preference, independent of the account and of motion sensors.
// Only the mobile dashboard and its saved web reader load this module.
let tabletSide='auto',tabletAngle=0,tabletBound=false
const tabletKey='leaf.tablet.v1'
const tabletSides=['auto','left','right']
function tabletOptions(){
 return '<fieldset class="tabletOptions"><legend>Tablet mode</legend><p>Hold the phone sideways, even with rotation locked.</p><div>'+
  tabletSides.map((side,i)=>'<button type="button" data-tablet-side="'+side+'" aria-pressed="'+(tabletSide===side)+'">'+['Auto','Turn left','Turn right'][i]+'</button>').join('')+'</div></fieldset>'
}
function tabletY(){return tabletAngle?document.getElementById('leafPhone05')?.scrollTop||0:window.scrollY}
function tabletScroll(y){
 const page=document.getElementById('leafPhone05')
 if(tabletAngle&&page)page.scrollTop=y
 else window.scrollTo(0,y)
}
function tabletLayout(){
 const root=document.documentElement,manual=tabletSide!=='auto'
 const vv=window.visualViewport,visual=vv&&vv.scale===1?vv:null
 // A keyboard may shorten a portrait viewport without a real quarter turn.
 const editing=document.activeElement?.matches('input,textarea,[contenteditable=true]')
 const sideways=innerWidth>innerHeight&&!(editing&&tabletAngle&&innerHeight<innerWidth*.9)
 const next=manual&&!sideways?(tabletSide==='left'?90:-90):0
 const changed=next!==tabletAngle,top=changed?tabletY():0
 tabletAngle=next
 if(next){
  const w=visual?.width||innerWidth,h=visual?.height||innerHeight
  root.style.setProperty('--leaf-w',h+'px')
  root.style.setProperty('--leaf-h',w+'px')
  root.style.setProperty('--leaf-x',(w/2+(visual?.offsetLeft||0))+'px')
  root.style.setProperty('--leaf-y',(h/2+(visual?.offsetTop||0))+'px')
  root.style.setProperty('--leaf-spin',next+'deg')
  root.dataset.tablet=tabletSide
 }else if(root.hasAttribute('data-tablet')){
  root.removeAttribute('data-tablet')
  for(const key of ['w','h','x','y','spin'])root.style.removeProperty('--leaf-'+key)
 }
 document.getElementById('deviceReader')?.toggleAttribute('data-tablet',!!next)
 if(changed&&document.getElementById('leafPhone05')){
  if(typeof mobileReady!=='undefined'&&mobileReady){renderPhoneDock();nativeState()}
  tabletScroll(top)
 }
}
function setTablet(side){
 if(!tabletSides.includes(side))return
 tabletSide=side
 try{localStorage.setItem(tabletKey,side)}catch{}
 document.querySelectorAll('[data-tablet-side]').forEach(b=>b.setAttribute('aria-pressed',String(side===b.dataset.tabletSide)))
 const off=document.getElementById('tabletOff')
 if(off)off.hidden=side==='auto'
 // Notify existing player, keyboard and dock observers without remounting them.
 window.dispatchEvent(new Event('resize'))
}
function bindTablet(){
 if(tabletBound)return
 tabletBound=true
 try{
  const stored=localStorage.getItem(tabletKey)
  if(tabletSides.includes(stored))tabletSide=stored
 }catch{}
 tabletLayout()
 window.addEventListener('resize',tabletLayout)
 window.addEventListener('pageshow',tabletLayout)
 window.visualViewport?.addEventListener?.('resize',tabletLayout)
 window.visualViewport?.addEventListener?.('scroll',()=>{if(tabletAngle)tabletLayout()})
 document.addEventListener('click',event=>{
  const control=event.target.closest?.('[data-tablet-side],#tabletOff,#filmUpright')
  if(control)setTablet(control.dataset.tabletSide||'auto')
 })
}
