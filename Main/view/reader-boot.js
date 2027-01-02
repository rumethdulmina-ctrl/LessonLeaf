;(async()=>{
 // Only the trusted bundled native reader receives a local device payload.
 const packed='__LOCAL_PAYLOAD__'
 const native=!!window.webkit?.messageHandlers?.leafStartup
 if(location.pathname.startsWith('/phone')||location.pathname==='/app'&&window.matchMedia?.('(max-width:760px), (pointer:coarse)').matches)bindTablet()
 let snapshot
 if(native){
  try{snapshot=JSON.parse(new TextDecoder().decode(Uint8Array.fromBase64?Uint8Array.fromBase64(packed):Uint8Array.from(atob(packed),c=>c.charCodeAt(0))))}catch{}
 }else snapshot=await deviceStore.read()
 const readerView=localReader(snapshot,()=>readerCourses(syllabus,siLabels,snapshot?.si),true)
 if(native){
  window.webkit.messageHandlers.leafStartup.postMessage(document.getElementById('deviceReader').dataset.skin==='light'?'skin-light':'skin-dark')
  const wake=()=>{if(!document.hidden)window.webkit.messageHandlers.leafStartup.postMessage('poll')}
  window.addEventListener('online',wake)
  document.addEventListener('visibilitychange',wake)
  setInterval(wake,5000)
  return
 }
 let google=false
 try{google=readerCheck==='/api/connected'&&!!localStorage.getItem('lessonleaf.google.v1')}catch{}
 let running=false,wait=3000,timer
 function reload(){
  if(location.pathname==='/library-offline.html'){location.replace(readerHome);return}
  const target=new URL(location.href)
  target.searchParams.set('leafResume','1')
  if(google)target.searchParams.set('google','1')
  location.replace(target.href)
 }
 async function check(){
  if(running||document.hidden)return
  clearTimeout(timer)
  running=true
  const controller=new AbortController(),end=setTimeout(()=>controller.abort(),4500)
  try{
   const res=await fetch(google?'/api/google-config':readerCheck,{cache:'no-store',redirect:'error',credentials:'same-origin',signal:controller.signal})
   if(!google&&readerCheck==='/api/connected'){
    if(res.status===401){readerView.dispose();await deviceStore.clear();reload();return}
    if(!res.ok)throw Error()
    const {scope}=await res.json()
    if(!scope||snapshot&&scope!==snapshot.scope){readerView.dispose();await deviceStore.clear();reload();return}
   }else if(!res.ok||!(await res.json()).projectId)throw Error()
   if(!readerView.reconnect(check))reload()
  }catch{
   timer=setTimeout(check,wait)
   wait=Math.min(30000,wait*1.6)
  }finally{clearTimeout(end);running=false}
 }
 window.addEventListener('online',()=>check())
 window.addEventListener('pageshow',e=>{if(e.persisted)check()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
 window.addEventListener('storage',()=>{
  if(snapshot&&(deviceStore.active()!==snapshot.scope||deviceStore.blocked())){readerView.dispose();document.body.replaceChildren();reload()}
 })
 if(new URLSearchParams(location.search).has('leafResume'))setTimeout(check,3000)
 else check()
})()
