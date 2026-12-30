import {randomBytes,randomUUID} from 'node:crypto'
import {check,uuid} from './library.mjs'

const allowed=ok=>check(ok,403,'That conversation is unavailable.')
export async function chat(db,key,url,p){
 const users=db.collection('betaContacts'),codes=db.collection('betaCodes'),pairs=db.collection('betaRooms')
 const person=users.doc(key)
 return db.runTransaction(async tx=>{
  const now=Date.now()
  const id=p?p.id:url.searchParams.get('id')
  if(!p&&id===null){
   const self=(await tx.get(person)).data()
   if(!self)return {code:null,contacts:[]}
   const list=await tx.get(pairs.where('members','array-contains',key))
   const contacts=list.docs.flatMap(d=>{
    const {members,status,aliases,updated}=d.data()
    if(!['accepted','pending'].includes(status))return []
    const outgoing=members[0]===key
    return [{id:d.id,status,outgoing,updated,alias:aliases[outgoing?1:0]}]
   }).sort((a,b)=>b.updated-a.updated)
   return {code:self.code,contacts}
  }
  if(p?.op==='join'){
   if(!(await tx.get(person)).exists){
    const code=randomBytes(8).toString('hex').toUpperCase()
    tx.create(codes.doc(code),{key})
    tx.create(person,{code})
   }
   return {ok:true}
  }
  if(p?.op==='invite'){
   check(typeof p.code==='string'&&/^[A-F0-9]{16}$/.test(p.code))
   const self=(await tx.get(person)).data()
   const other=(await tx.get(codes.doc(p.code))).data()?.key
   const message='Request unavailable. Check your code or requests.'
   check(self&&other&&other!==key,409,message)
   const pair=db.collection('betaPairs').doc(db.personal?key+'.'+other:[key,other].sort().join('.'))
   if(db.personal)check(!(await tx.get(db.collection('betaPairs').doc(other+'.'+key))).exists,409,message)
   const recent=(self.recent||[]).filter(t=>now-t<3600000)
   check(recent.length<15&&!(await tx.get(pair)).exists,409,message)
   const rid=randomUUID()
   tx.update(person,{recent:[...recent,now]})
   tx.create(pair,{rid})
   tx.create(pairs.doc(rid),{...(db.personal?{targetCode:p.code}:{}),members:[key,other],aliases:[self.code.slice(0,6),p.code.slice(0,6)],status:'pending',updated:now,n:0})
   return {ok:true}
  }
  allowed(uuid(id))
  const ref=pairs.doc(id),room=(await tx.get(ref)).data()
  allowed(room?.members.includes(key))
  if(['accept','decline'].includes(p?.op)){
   allowed(room.status==='pending'&&room.members[1]===key)
   tx.update(ref,{status:p.op==='accept'?'accepted':'declined',updated:now})
   return {ok:true}
  }
  if(p?.op==='block'){
   allowed(['accepted','pending'].includes(room.status))
   tx.update(ref,{status:'blocked',updated:now})
   return {ok:true}
  }
  allowed(room.status==='accepted')
  const messages=ref.collection('messages')
  if(!p){
   // Always authorize again before honoring the client's last message number.
   if(!url.searchParams.has('before')&&url.searchParams.get('seen')===String(room.n)){
    return {unchanged:true}
   }
   const before=Number(url.searchParams.get('before')||Number.MAX_SAFE_INTEGER)
   check(Number.isSafeInteger(before)&&before>0)
   const list=await tx.get(messages.where('n','<',before).orderBy('n','desc').limit(61))
   return {older:list.size>60,messages:list.docs.slice(0,60).reverse().map(d=>{
    const {sender,n,body,created}=d.data()
    return {n,body,created,mine:sender===key}
   })}
  }
  check(p.op==='send'&&uuid(p.clientId)&&typeof p.body==='string'&&p.body.trim()&&p.body.length<=1200)
  const msg=messages.doc(key+'.'+p.clientId)
  if((await tx.get(msg)).exists)return {ok:true}
  const sent=((await tx.get(person)).data().sent||[]).filter(t=>now-t<60000)
  check(sent.length<30,429,'Too many messages. Try again in a minute.')
  tx.update(person,{sent:[...sent,now]})
  tx.create(msg,{sender:key,n:room.n+1,created:now,body:p.body.trim()})
  tx.update(ref,{updated:now,n:room.n+1,...(db.personal?{last:msg.id}:{})})
  return {ok:true}
 })
}
