// Personal beta uses Firestore's REST API with the signed-in user's token.
// Both access options use the same private library path. Only explicit sharing uses other collections.
import {check,uuid} from './library.mjs'

export function privateRules(uid,key){
 check(/^[A-Za-z0-9_-]{1,128}$/.test(uid)&&/^[a-f0-9]{64}$/.test(key))
 return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function owner(library) {
      return request.auth != null
        && request.auth.uid == '${uid}'
        && request.auth.token.email_verified == true
        && request.auth.token.firebase.sign_in_provider == 'google.com'
        && library == '${key}';
    }
    match /soloState/{library} {
      allow get: if owner(library);
      allow create, update: if owner(library) && request.resource.data.shared == false;
      match /betaLibrary/{id} {
        allow read, write: if owner(library);
      }
    }
  }
}`
}
const mapObject=(o,convert)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,convert(v)]))
function encode(v){
 if(v===null)return {nullValue:null}
 if(typeof v==='string')return {stringValue:v}
 if(typeof v==='boolean')return {booleanValue:v}
 if(Number.isSafeInteger(v))return {integerValue:String(v)}
 if(Number.isFinite(v))return {doubleValue:v}
 if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}}
 if(v&&typeof v==='object')return {mapValue:{fields:mapObject(v,encode)}}
 throw Error('Unsupported library value')
}
function decode(v){
 if('mapValue'in v)return mapObject(v.mapValue.fields||{},decode)
 if('arrayValue'in v)return (v.arrayValue.values||[]).map(decode)
 if('integerValue'in v)return Number(v.integerValue)
 if('doubleValue'in v)return Number(v.doubleValue)
 return v.booleanValue??v.stringValue??null
}
function snapshot(doc,id){
 const fields=doc?mapObject(doc.fields||{},decode):undefined
 return {id,exists:!!doc,data:()=>fields,get:k=>fields?.[k]}
}
export function personalStore(projectId){
 const emulator=['demo-leaf-solo','demo-leaf-community','demo-leaf-copy'].includes(projectId)&&process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8798'
 check(emulator||(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)&&!projectId.startsWith('demo-')))
 const base='projects/'+projectId+'/databases/(default)/documents'
 const url=(emulator?'http://127.0.0.1:8798':'https://firestore.googleapis.com')+'/v1/'+base
 return (token,key)=>{
  check(/^[a-f0-9]{64}$/.test(key))
  const root='/soloState/'+key,rows=root+'/betaLibrary'
  async function send(path,body,authorized=true){
   const headers=authorized?{Authorization:'Bearer '+token}:{}
   const options={headers,redirect:'error',signal:AbortSignal.timeout(9000)}
   if(body){headers['Content-Type']='application/json';options.method='POST';options.body=JSON.stringify(body)}
   const res=await fetch(url+path,options)
   const data=await res.json()
   return {status:res.status,data}
  }
  const missing=r=>r.status===404&&/document .*not found/i.test(r.data.error?.message||'')
  function success(r){
   if(r.status!==200)throw Object.assign(Error('Firestore request failed'),{status:r.status})
   return r.data
  }
  async function ready(probeSharing=false){
   // Block common open/test rules. The owner may read only their own namespace.
   const mask='?mask.fieldPaths=shared'
   const [own,publicRead,other,person]=await Promise.all([
    send(root+mask),send(root+mask,null,false),send(root+'/guard/blocked'),
    probeSharing?send('/leafPeople/'+key+'?mask.fieldPaths=code'):null
   ])
   // An unavailable service or expired session is not an invitation to edit rules.
   const checks=[own,publicRead,other,person].filter(Boolean)
   const reasons=own.data?.error?.details?.map(detail=>detail.reason)||[]
   check(own.status!==401,401,'Refresh your Google sign-in.')
   check(!checks.some(r=>r.status===429),429,'Firestore has reached its request limit. Try again later.')
   check(!checks.some(r=>r.status>=500),503,'Firestore is temporarily unavailable. Retry in a moment.')
   if(own.status===403&&reasons.some(reason=>['SERVICE_DISABLED','ACCESS_DENIED','CONSUMER_INVALID'].includes(reason)))db.issue='service'
   else if(own.status===404&&!missing(own))db.issue='database'
   else if(own.status===403)db.issue='account'
   else if(publicRead.status!==403||other.status!==403)db.issue='privacy'
   else db.issue='access'
   const safe=(own.status===200||missing(own))&&publicRead.status===403&&other.status===403
   db.community=!!(safe&&person&&(person.status===200||missing(person)))
   return safe
  }
  async function read(ref,transaction){
   if(transaction){
    const [row]=success(await send(':batchGet',{transaction,documents:[base+ref.path]}))
    check(row.found||row.missing===base+ref.path,503)
    return snapshot(row.found,ref.id)
   }
   const res=await send(ref.path)
   return snapshot(missing(res)?null:success(res),ref.id)
  }
  async function list(){
   let next=''
   const docs=[]
   do{
    const query=new URLSearchParams({pageSize:'250',orderBy:'updated desc'})
    if(next)query.set('pageToken',next)
    const data=success(await send(rows+'?'+query.toString().replaceAll('+','%20')))
    for(const row of data.documents||[])docs.push(snapshot(row,row.name.split('/').pop()))
    next=data.nextPageToken
   }while(next)
   return {docs}
  }
  // This adapter deliberately exposes a finite collection/query vocabulary.
  // Every request is sent with the caller's non-admin Firebase ID token.
  async function query(path,filter,order,max,transaction){
   const slash=path.lastIndexOf('/')
   const parent=path.slice(0,slash)
   const structuredQuery={from:[{collectionId:path.slice(slash+1)}],where:{fieldFilter:filter}}
   if(order)structuredQuery.orderBy=[{field:{fieldPath:order},direction:'DESCENDING'}]
   if(max)structuredQuery.limit=max
   const response=success(await send(parent+':runQuery',{structuredQuery,transaction}))
   const docs=[]
   for(const row of response){
    if(row.error)throw Object.assign(Error('Query unavailable'),{status:row.error.code})
    if(row.document)docs.push(snapshot(row.document,row.document.name.split('/').pop()))
   }
   return {docs,size:docs.length}
  }
  const where=(path,fieldPath,op,value,max=0)=>({
   query:tx=>query(path,{field:{fieldPath},op,value:encode(value)},max?fieldPath:null,max,tx)
  })
  function doc(path,id){
   const ref={path,id,get:()=>read(ref),collection:name=>{
    if(name==='messages'&&path==='/leafRooms/'+id&&uuid(id)){
     const dest=path+'/messages'
     return {
      doc:mid=>{check(mid.startsWith(key+'.')&&uuid(mid.slice(65)));return doc(dest+'/'+mid,mid)},
      where:(f,o,v)=>{
       check(f==='n'&&o==='<'&&Number.isSafeInteger(v))
       return {orderBy:(order,direction)=>{
        check(order==='n'&&direction==='desc')
        return {limit:n=>{check(n===61);return where(dest,'n','LESS_THAN',v,n)}}
       }}
      }
     }
    }
    check(path===root&&name==='betaLibrary')
    return {doc:id=>{check(uuid(id));return doc(rows+'/'+id,id)},orderBy:(field,dir)=>{
     check(field==='updated'&&dir==='desc');return {get:list}
    }}
   }}
   return ref
  }
  function collection(name){
   if(name==='betaState')return {doc:id=>{check(id===key);return doc(root,key)}}
   check(db.community,403)
   if(name==='betaContacts')return {doc:id=>{check(id===key);return doc('/leafPeople/'+id,id)}}
   if(name==='betaCodes')return {doc:id=>{check(/^[A-F0-9]{16}$/.test(id));return doc('/leafCodes/'+id,id)}}
   if(name==='betaPairs')return {doc:id=>{
    check(/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(id)&&id.split('.').includes(key))
    return doc('/leafPairs/'+id,id)
   }}
   if(name==='betaRooms')return {
    doc:id=>{check(uuid(id));return doc('/leafRooms/'+id,id)},
    where:(f,o,v)=>{check(f==='members'&&o==='array-contains'&&v===key);return where('/leafRooms',f,'ARRAY_CONTAINS',key)}
   }
   check(name==='scores')
   return {
    doc:id=>{check(id===key);return doc('/leafScores/'+id,id)},
    since:day=>{check(Number.isSafeInteger(day));return where('/leafScores','day','GREATER_THAN_OR_EQUAL',day)}
   }
  }
  async function runTransaction(callback){
   for(let i=0;i<4;i++){
    const {transaction}=success(await send(':beginTransaction',{}))
    const writes=[]
    function write(ref,value,operation){
     const entry={update:{name:base+ref.path,fields:mapObject(value,encode)}}
     if(operation==='create')entry.currentDocument={exists:false}
     if(operation==='update'){
      entry.currentDocument={exists:true}
      entry.updateMask={fieldPaths:Object.keys(value)}
     }
     writes.push(entry)
    }
    try{
     const value=await callback({
      get:ref=>ref.query?ref.query(transaction):read(ref,transaction),
      set:write,create:(ref,v)=>write(ref,v,'create'),update:(ref,v)=>write(ref,v,'update'),
      delete:ref=>writes.push({delete:base+ref.path})
     })
     success(await send(':commit',{transaction,writes}))
     return value
    }catch(err){
     await send(':rollback',{transaction}).catch(()=>{})
     if(err.status===403)check(false,403,'Access denied. Check your account or conversation.')
     if(err.status!==409||i===3)throw err
     await new Promise(resolve=>setTimeout(resolve,50*2**i))
    }
   }
  }
  const firstRecording={query:async transaction=>{
   const data=success(await send(root+':runQuery',{structuredQuery:{from:[{collectionId:'betaLibrary'}],limit:1},transaction}))
   check(Array.isArray(data)&&data.length>0&&!data.some(r=>r.error),503)
   return {size:data.filter(r=>r.document).length}
  }}
  const db={personal:true,community:false,ready,runTransaction,collection,firstRecording}
  return db
 }
}
