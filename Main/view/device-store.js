// Keep only the last confirmed study library on this device. Local storage
// holds the active scope and revocation marker. The snapshot lives in IndexedDB.
const deviceStore=(()=>{
 const mark='lessonleaf.active.v1',off='lessonleaf.noCopy.v1',name='LessonLeaf-Device'
 const local=k=>{try{return localStorage.getItem(k)}catch{return null}}
 const active=()=>local(mark)
 const blocked=()=>local(off)==='yes'
 const set=(k,v)=>{try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch{}}
 const notify=(type,data='')=>{
  try{window.webkit?.messageHandlers?.leafDevice?.postMessage(type+data)}catch{}
 }
 const backed=()=>!!window.webkit?.messageHandlers?.leafDevice
 let connection
 function database(){
  if(!connection)connection=new Promise((resolve,reject)=>{
   const open=indexedDB.open(name,1)
   open.onupgradeneeded=()=>open.result.createObjectStore('private')
   open.onerror=open.onblocked=()=>reject(Error('Storage unavailable'))
   open.onsuccess=()=>{open.result.onversionchange=()=>{open.result.close();connection=null;last=''};resolve(open.result)}
  })
  return connection
 }
 async function withStore(fn,mode='readwrite'){
  try{
   const db=await database()
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('private',mode)
    const action=fn(tx.objectStore('private'))
    tx.oncomplete=()=>resolve(action?.result)
    tx.onerror=tx.onabort=()=>reject(Error('Could not save offline library'))
   })
  }catch{connection=null;return null}
 }
 function clear(disable=false){
  if(disable)set(off,'yes')
  set(mark,null)
  notify('clear')
  return withStore(store=>store.clear())
 }
 function begin(scope){
  if(!/^(?:[a-f0-9]{32}|[a-f0-9]{64})$/.test(scope))return false
  if(active()!==scope){
   if(active()||blocked())clear()
   if(!blocked())set(mark,scope)
  }
  notify('account:',scope)
  return true
 }
 async function read(){
  const scope=active()
  if(!scope||blocked())return
  const saved=await Promise.race([
   withStore(store=>store.get('library'),'readonly'),
   new Promise(resolve=>setTimeout(resolve,1400))
  ])
  if(saved?.version===1&&saved.scope===scope&&active()===scope&&!blocked()&&Array.isArray(saved.rows))return saved
 }
 let last=''
 async function save(scope,rows,theme,si){
  if(!scope||active()!==scope||blocked())return false
  const content=JSON.stringify({version:1,scope,theme,si,rows})
  if(last===content)return true
  const snapshot={version:1,scope,theme,si,rows,at:Date.now()}
  if(backed()){notify('save:',JSON.stringify(snapshot));last=content;return true}
  const result=await withStore(store=>{
   if(active()===scope&&!blocked())return store.put(snapshot,'library')
  })
  if(result==='library'&&active()===scope)last=content
  return result==='library'
 }
 function enable(scope){set(off,null);last='';begin(scope)}
 function clearCopy(disable){last='';return clear(disable)}
 return {read,save,clear:clearCopy,active,enable,blocked,begin,notify,backed}
})()
