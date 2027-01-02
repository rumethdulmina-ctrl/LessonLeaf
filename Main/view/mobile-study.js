// Mobile tools share the live library and player. Only a numeric depth goes
// into browser history. Chat drafts and contacts never enter the URL or disk.
function mobileStudy(panel,draw,exit){
 const root=document.getElementById('leafPhone05')
 let stack=[],origin,from,serial=0,active=false,popping=false,reverse=false
 const draft=new Map()
 const vv=window.visualViewport
 const mark=()=>history.state?.leafStudy
 function measure(){
  if(!active)return
  const keyboard=!!(vv&&innerHeight-vv.height>115&&panel.contains(document.activeElement))
  root.classList.toggle('typing',keyboard)
  root.style.setProperty('--visibleH',(tabletAngle?root.clientHeight||innerWidth:vv?.height||innerHeight)+'px')
  root.style.setProperty('--visibleY',(tabletAngle?0:vv?.offsetTop||0)+'px')
  const dock=document.querySelector('#box.miniDock')
  root.style.setProperty('--playerH',dock?Math.ceil(dock.getBoundingClientRect()[tabletAngle?'width':'height']+12)+'px':'0px')
 }
 const later=()=>requestAnimationFrame(measure)
 function monitor(enable){
  for(const [target,events] of [[vv,['resize','scroll']],[window,['resize']],[panel,['focusin','focusout']]]){
   for(const event of events)target?.[enable?'addEventListener':'removeEventListener'](event,later)
  }
 }
 const sizes=typeof ResizeObserver==='function'?new ResizeObserver(later):null
 const current=()=>stack.at(-1)
 function savePlace(){
  const point=current()
  if(!point)return
  point.top=tabletY()
  point.log=document.getElementById('chatBody')?.scrollTop
  if(point.peer&&document.getElementById('draft'))draft.set(point.peer.id,document.getElementById('draft').value)
  if(point.view==='video')point.url=document.getElementById('videoURL')?.value
 }
 function present(point,back){
  reverse=back
  draw(point.view,point.peer)
  tabletScroll(point.top||0)
  panel.querySelector('.toolBack')?.focus({preventScroll:true})
 }
 function leave(unwind){
  if(!active)return
  const n=stack.length
  active=false
  stack=[]
  draft.clear()
  sizes?.disconnect()
  monitor(false)
  root.classList.remove('studying','typing','talking')
  panel.classList.remove('inlineStudy')
  panel.removeAttribute('role')
  panel.close()
  panel.replaceChildren()
  document.body.append(panel)
  exit()
  from?.focus?.({preventScroll:true})
  tabletScroll(origin)
  if(!navigator.onLine&&typeof deviceLost==='function')deviceLost()
  if(unwind&&n&&mark()===serial)history.go(-n)
 }
 function back(){
  if(!active||popping)return
  if(mark()===serial){popping=true;history.back()}
  else pop()
 }
 function pop(){
  popping=false
  savePlace()
  stack.pop()
  if(!stack.length)return leave(false)
  present(current(),true)
 }
 window.addEventListener('popstate',e=>{
  if(!active)return
  const index=e.state?.leafStudy===serial?e.state.depth:0
  if(index<stack.length){
   stack.length=index+1
   pop()
  }
 })
 document.addEventListener('keydown',e=>{
  if(active&&e.key==='Escape'&&!document.querySelector('dialog:modal')){
   e.preventDefault()
   e.stopImmediatePropagation()
   back()
  }
 },true)
 window.leaveStudyPage=()=>leave(true)
 return {
  get active(){return active},
  open(view,peer=null){
   if(!active){
    if(!root||root.hidden||panel.open||document.querySelector('dialog:modal'))return false
    origin=tabletY();from=document.activeElement;serial=Date.now();popping=false
    root.insertBefore(panel,document.getElementById('phoneTabs'))
    root.classList.add('studying')
    panel.classList.add('inlineStudy')
    panel.setAttribute('role','region')
    panel.show()
    active=true
    monitor(true)
    if(document.getElementById('box'))sizes?.observe(document.getElementById('box'))
   }else savePlace()
   const point={view,peer,top:0}
   stack.push(point)
   try{history.pushState({leafStudy:serial,depth:stack.length},'')}catch{}
   present(point,false)
   return true
  },
  back,close:()=>leave(true),forget:id=>draft.delete(id),
  ready(){
   if(!active)return
   const point=current(),talking=!!point.peer
   root.classList.toggle('talking',talking)
   panel.classList.toggle('reverse',reverse)
   reverse=false
   if(point.url&&document.getElementById('videoURL'))document.getElementById('videoURL').value=point.url
   const input=document.getElementById('draft')
   if(talking&&input)input.value=draft.get(point.peer.id)||''
   measure()
   if(point.top&&!talking)requestAnimationFrame(()=>{if(point===current())tabletScroll(point.top)})
  },
  restore(){
   const point=current()
   if(point?.top&&!point.peer){tabletScroll(point.top);point.top=0}
   if(point?.log!=null&&document.getElementById('chatBody')){
    document.getElementById('chatBody').scrollTop=point.log
    point.log=null
   }
  }
 }
}
