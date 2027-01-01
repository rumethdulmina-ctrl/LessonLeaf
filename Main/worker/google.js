// Only Firebase Auth is shared with the beta. Never infer a library from email.
const googleProject='lessonleaf-beta'
const googleKeysURL='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
let googleKeys,googleWeb,googlePending
async function googleJSON(url){
 const controller=new AbortController()
 const stop=setTimeout(()=>controller.abort(),6500)
 try{
  const r=await fetch(url,{redirect:'error',signal:controller.signal})
  if(!r.ok)throw Error('Sign-in service unavailable')
  return {data:await r.json(),ttl:Number((r.headers.get('cache-control')||'').match(/max-age=(\d+)/i)?.[1]??300)}
 }finally{clearTimeout(stop)}
}
async function googleConfiguration(env){
 // This endpoint supplies the public Firebase web settings only. Pin the
 // project and the popup domain. Never forward cookies or user headers.
 if(!googleWeb||googleWeb.until<Date.now()){
  const data=JSON.parse(env.LESSONLEAF_FIREBASE_WEB||'{}')
  const {apiKey,authDomain,projectId,appId}=data
  if(projectId!==googleProject||authDomain!==googleProject+'.firebaseapp.com'||!/^AIza[\w-]{30,50}$/.test(apiKey)||!/^1:1080182173237:web:[a-f0-9]+$/.test(appId))throw Error()
  let direct=false
  try{
   const r=await googleJSON('https://identitytoolkit.googleapis.com/v1/projects?key='+encodeURIComponent(apiKey))
   direct=r.data.authorizedDomains.includes('lessonleaf-study-4r8k.workspace-739348.chatgpt.site')
  }catch{}
  googleWeb={until:Date.now()+300000,config:{apiKey,authDomain,projectId,appId,direct}}
 }
 return googleWeb.config
}
function googleBytes(s){
 return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
}
async function googlePublicKeys(){
 if(googleKeys&&googleKeys.until>Date.now())return googleKeys.keys
 if(!googlePending)googlePending=googleJSON(googleKeysURL).then(async({data,ttl})=>{
  const keys=new Map()
  for(const jwk of data.keys){
   if(jwk.kty==='RSA'&&jwk.alg==='RS256'&&jwk.use==='sig'&&jwk.kid)keys.set(jwk.kid,await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']))
  }
  if(!keys.size)throw Error()
  googleKeys={keys,until:Date.now()+Math.min(ttl,3600)*1000}
  return keys
 }).finally(()=>{googlePending=null})
 return googlePending
}
async function firebaseIdentity(token){
 if(!token||token.length>8192||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))return null
 const [h,p,s]=token.split('.')
 let header,claims,signature
 try{
  const decode=x=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(googleBytes(x)))
  header=decode(h);claims=decode(p);signature=googleBytes(s)
 }catch{return null}
 const now=Math.floor(Date.now()/1000),provider=claims?.firebase
 const subject=provider?.identities?.['google.com']
 if(header?.alg!=='RS256'||typeof header.kid!=='string'||header.crit||
    claims?.aud!==googleProject||claims.iss!=='https://securetoken.google.com/'+googleProject||
    typeof claims.sub!=='string'||!claims.sub||claims.sub.length>128||
    provider?.sign_in_provider!=='google.com'||provider.tenant||!Array.isArray(subject)||subject.length!==1||typeof subject[0]!=='string'||!subject[0]||
    claims.email_verified!==true||typeof claims.email!=='string'||claims.email.length>254||!/^\S+@\S+$/.test(claims.email)||
    ![claims.iat,claims.exp,claims.auth_time].every(Number.isSafeInteger)||claims.exp<=now||claims.exp<=claims.iat||
    claims.iat>now||claims.auth_time>claims.iat||claims.auth_time<=0||claims.exp-claims.iat>3600||
    (claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now)))return null
 const key=(await googlePublicKeys()).get(header.kid)
 if(!key||!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,signature,new TextEncoder().encode(h+'.'+p)))return null
 const id=await scopeFor('firebase-google/'+JSON.stringify([claims.sub,subject[0]]))
 return {id,uid:claims.sub,email:claims.email,auth:claims.auth_time}
}
const googleRow=async stmt=>(await stmt.all()).results[0]
const googleAccess=(db,id)=>googleRow(db.prepare('SELECT owner FROM google_library_access WHERE google_id=?').bind(id))
const googleHint=email=>email.slice(0,1)+'•••@'+email.split('@').pop()
const googleCode=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/
async function googleStart(db,identity,body){
 const {id,email,auth}=identity,now=Date.now()
 const existing=await googleAccess(db,id)
 if(existing)return reply({state:'linked'})
 if(body?.action==='check'){
  if(!body.code)return reply({state:'choose'})
  if(!googleCode.test(body.code))return reply({},400)
  const hash=await scopeFor('pair/'+body.code)
  const row=await googleRow(db.prepare('SELECT expires_at FROM google_library_requests WHERE code_hash=? AND google_id=?').bind(hash,id))
  if(row&&row.expires_at<=now)await db.prepare('DELETE FROM google_library_requests WHERE code_hash=? AND expires_at<=?').bind(hash,now).run()
  if(!row&&await googleAccess(db,id))return reply({state:'linked'})
  return reply({state:row&&row.expires_at>now?'pending':'closed'})
 }
 if(!['new','pair'].includes(body?.action))return reply({},400)
 if(now-auth*1000>600000)return reply({message:'Choose your Google account again to confirm this change.'},401)
 const cleanup=db.prepare('DELETE FROM google_library_requests WHERE expires_at<=? OR google_id=?').bind(now,id)
 if(body.action==='new'){
  await db.batch([cleanup,db.prepare('INSERT OR IGNORE INTO google_library_access VALUES(?,?,?,?)').bind(id,'google/'+id,googleHint(email),now)])
  return reply({state:'linked'})
 }
 const code=Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[n%32]).join('')
 await db.batch([cleanup,db.prepare('INSERT INTO google_library_requests(code_hash,google_id,address,expires_at) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM google_library_access WHERE google_id=?)').bind(await scopeFor('pair/'+code),id,email,now+300000,id)])
 return reply({state:'pending',code})
}
async function googleManage(db,owner,body){
 const now=Date.now()
 const current=await googleRow(db.prepare('SELECT google_id,account_hint,granted_at FROM google_library_access WHERE owner=?').bind(owner))
 if(body?.action==='status')return reply(current?{hint:current.account_hint,grant:current.granted_at}:{})
 if(body?.action==='revoke'){
  if(!current||current.granted_at!==body.grant)return reply({},409)
  await db.batch([db.prepare('DELETE FROM google_library_requests WHERE google_id=?').bind(current.google_id),
   db.prepare('DELETE FROM google_library_access WHERE owner=? AND google_id=? AND granted_at=?').bind(owner,current.google_id,current.granted_at)])
  return reply({removed:true})
 }
 if(current)return reply({message:'A Google account is already connected. Remove it first.'},409)
 if(typeof body?.code!=='string'||!googleCode.test(body.code)||!['review','allow','deny'].includes(body.action))return reply({message:'Enter the ten characters from your other device.'},400)
 const hash=await scopeFor('pair/'+body.code)
 const row=await googleRow(db.prepare('SELECT google_id,address FROM google_library_requests WHERE code_hash=? AND expires_at>?').bind(hash,now))
 if(!row)return reply({message:'Code expired or unavailable. Get a new code on the other device.'},404)
 if(body.action==='review')return reply({email:row.address})
 if(body.email!==row.address)return reply({},409)
 const remove=db.prepare('DELETE FROM google_library_requests WHERE code_hash=? AND google_id=?').bind(hash,row.google_id)
 if(body.action==='deny'){await remove.run();return reply({denied:true})}
 // The conditional insert and consumption share one transaction. Never
 // replace an existing grant, even for simultaneous approvals.
 const [added]=await db.batch([db.prepare('INSERT OR IGNORE INTO google_library_access SELECT google_id,?,?,? FROM google_library_requests WHERE code_hash=? AND google_id=? AND expires_at>?').bind(owner,googleHint(row.address),now,hash,row.google_id,now),remove])
 if(added.meta.changes!==1)return reply({message:'This request is no longer available.'},409)
 return reply({approved:true})
}
async function libraryIdentity(req,env,url){
 const hosted=req.headers.get('oai-authenticated-user-id')
 const explicit=req.headers.has('X-LessonLeaf-Google')
 const path=url.pathname
 const post=(!req.headers.has('Origin')||req.headers.get('Origin')===url.origin||explicit&&req.headers.get('Origin')===googleWebClient)&&req.method==='POST'&&req.headers.get('X-LessonLeaf')==='1'&&req.headers.get('Content-Type')?.startsWith('application/json')
 const unavailable=()=>reply({message:'Sign-in is temporarily unavailable. Try again shortly.'},503)
 try{
  if(path==='/api/google-config'){
   if(req.method!=='GET')return reply({},405)
   const [config]=await Promise.all([googleConfiguration(env),googlePublicKeys()])
   return reply(config)
  }
  if(path==='/api/google-link'){
   if(explicit||!hosted||!post||req.headers.get('X-LessonLeaf-Library')!==await scopeFor(hosted))return reply({},403)
   return await googleManage(env.DB,hosted,await req.json().catch(()=>null))
  }
  if(!explicit&&path==='/api/google-copy')return reply({},401)
  if(!explicit)return path==='/api/google-login'?reply({},401):{owner:hosted,delegated:false}
  if(path==='/transfer'||path==='/internal/review'||path==='/api/reports'||path==='/api/personal-folder')return reply({},403)
  const identity=await firebaseIdentity(req.headers.get('X-LessonLeaf-Google'))
  if(!identity)return reply({message:'Please sign in with Google again.'},401)
  if(path==='/api/google-login'){
   if(!post)return reply({},403)
   return await googleStart(env.DB,identity,await req.json().catch(()=>null))
  }
  const access=await googleAccess(env.DB,identity.id)
  if(!access)return reply({message:'This Google account has no access to the library.'},401)
  if(path.startsWith('/api/')&&path!=='/api/connected'&&req.headers.get('X-LessonLeaf-Library')!==await scopeFor(access.owner))return reply({code:'ACCOUNT_CHANGED'},409)
  if(path==='/api/google-copy'){
   if(!post||req.headers.get('Origin')!==googleWebClient)return reply({},403)
   return await copyToGoogle(req,env.DB,identity,access.owner)
  }
  return {owner:access.owner,delegated:true}
 }catch{return unavailable()}
}

// Called only from the authorized Netlify sign-in page after approval. Neither
// the owner, destination, URL nor source records may be supplied by the caller.
async function copyToGoogle(req,db,identity,owner){
 const input=await req.json().catch(()=>null)
 if(!['preview','copy'].includes(input?.action))return reply({},400)
 const commit=input.action==='copy'
 const fingerprint=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,'0')).join('')
 const destination=await fingerprint('LessonLeaf/beta/'+identity.uid)
 const headers={Authorization:'Bearer '+req.headers.get('X-LessonLeaf-Google')}
 const send=async(path,options={})=>{
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),25000)
  try{
   const result=await fetch(googleWebClient+path,{method:'GET',headers,...options,redirect:'error',credentials:'omit',signal:controller.signal})
   if(!result.headers.get('content-type')?.startsWith('application/json'))throw Error()
   return {status:result.status,body:await result.json()}
  }finally{clearTimeout(timer)}
 }
 const wait=()=>reply({message:'Your original library is available. The Google database is not ready for a private copy yet.'},503)
 let started=false
 try{
  const check=await send('/api/session?setup=1')
  const s=check.body
  if(check.status!==200||s?.projectId!==googleProject||s.connected!==true||s.community!==true||s.scope!==destination)return wait()
  const data=await personalRows(db,owner)
  if(!Object.values(data).some(rows=>rows.length))return reply({message:'This library is empty.'},400)
  const snapshot=JSON.stringify({format:'lessonleaf-personal-1',data})
  if(data.recordings.length>450||data.improvements.length>60||new TextEncoder().encode(snapshot).length>4000000)
   return reply({message:'This library is too large for one copy. Keep your original and save a personal backup.'},413)
  const count=data.recordings.length
  const digest=await fingerprint(JSON.stringify([identity.id,owner,identity.email])+snapshot)
  if(!commit)return reply({count,digest,email:identity.email})
  if(digest!==input.digest||identity.email!==input.email)
   return reply({message:'The account or library changed. Review the updated copy first.'},409)
  if((await googleAccess(db,identity.id))?.owner!==owner)return reply({},401)
  started=true
  const result=await send('/api/transfer',{method:'POST',body:snapshot,headers:{...headers,
   'X-LessonLeaf-Library':destination,'Content-Type':'application/json','X-LessonLeaf':'1'}})
  if(result.status===409)return reply({message:'Your Google library already has data or changed during verification. Open it to check before retrying.'},409)
  if(result.status===400||result.status===413)return reply({message:'This copy needs review. Keep your original and save a personal backup.'},result.status)
  if(result.status!==200||result.body?.verified!==true||result.body.count!==count)throw Error()
  return reply({verified:true,count})
 }catch{
  if(!started)return wait()
  return reply({message:'We could not verify the copy. Check your Google library before retrying. Your original is unchanged.'},503)
 }
}
