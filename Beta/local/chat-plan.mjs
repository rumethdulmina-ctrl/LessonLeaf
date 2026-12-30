// In-memory rehearsal for complete, independently scoped sets of chat rows.
// A mapping is an input to this check. It never authenticates or links a real user.
import {keyFor} from '../server/api.mjs'
import {uuid} from '../server/library.mjs'

function ensure(ok,reason){
 if(!ok)throw Error('Chat transfer needs review: '+reason)
}
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)
const time=t=>Number.isSafeInteger(t)&&t>=0
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
const tables=['chat_people','chat_pairs','chat_messages']

export function planChats(snapshot,bindings,now=Date.now()){
 ensure(shape(snapshot,tables)&&tables.every(k=>Array.isArray(snapshot[k]))&&time(now),'incomplete snapshot')
 const {chat_people:people,chat_pairs:pairs,chat_messages:messages}=snapshot
 ensure(Array.isArray(bindings)&&bindings.length===people.length,'incomplete account list')
 ensure(2*people.length+2*pairs.length+messages.length<=450,'requires staged batches')
 const destinations=new Map(),keys=new Set()
 for(const entry of bindings){
  ensure(shape(entry,['owner','uid'])&&validId(entry.owner)&&validId(entry.uid),'invalid account mapping')
  const key=keyFor(entry.uid)
  ensure(!keys.has(key)&&!destinations.has(entry.owner),'ambiguous account mapping')
  keys.add(key)
  destinations.set(entry.owner,key)
 }

 const accounts=new Map(),documents=new Map(),rooms=new Map(),reversePairs=[]
 const put=(path,value)=>{
  ensure(!documents.has(path),'duplicate destination')
  documents.set(path,value)
 }
 for(const person of people){
  ensure(shape(person,['owner','code'])&&typeof person.code==='string'&&/^[A-F0-9]{16}$/.test(person.code),'invalid contact')
  const {owner,code}=person,key=destinations.get(owner)
  ensure(key&&!accounts.has(owner),'unmatched or duplicate contact')
  const profile={code}
  accounts.set(owner,{key,profile})
  put('leafPeople/'+key,profile)
  put('leafCodes/'+code,{key})
 }
 for(const pair of pairs){
  ensure(shape(pair,['id','sender','receiver','status','created','updated']),'incomplete conversation')
  const {id,sender,receiver,status,created,updated}=pair
  const a=accounts.get(sender),b=accounts.get(receiver)
  ensure(a&&b&&a!==b&&uuid(id),'unknown conversation participants')
  ensure(['pending','accepted','blocked','declined'].includes(status)&&time(created)&&time(updated)&&updated>=created&&updated<=now,'invalid invitation state')
  const path='leafPairs/'+a.key+'.'+b.key
  const reverse='leafPairs/'+b.key+'.'+a.key
  ensure(!documents.has(reverse),'reversed duplicate conversation')
  reversePairs.push(reverse)
  const data={members:[a.key,b.key],aliases:[a,b].map(v=>v.profile.code.slice(0,6)),targetCode:b.profile.code,status,created,updated,n:0}
  put(path,{rid:id})
  put('leafRooms/'+id,data)
  rooms.set(id,data)
  if(now-created<3600000)(a.profile.recent??=[]).push(created)
 }
 // The legacy sequence spans every conversation. Preserve its ordering,
 // but create a private sequence for each room so unrelated traffic stays private.
 const seen=new Set()
 for(const msg of messages){
  ensure(shape(msg,['n','channel','author','body','created','client_id'])&&time(msg.n)&&msg.n>0&&!seen.has(msg.n),'invalid message sequence')
  seen.add(msg.n)
 }
 for(const msg of [...messages].sort((a,b)=>a.n-b.n)){
  const {channel,author,body,created,client_id}=msg
  const room=rooms.get(channel),person=accounts.get(author)
  ensure(room&&person&&room.members.includes(person.key),'unmatched message author or conversation')
  ensure(room.status==='accepted'||room.status==='blocked','message outside consent')
  ensure(time(created)&&created>=room.created&&created<=now&&(room.status!=='blocked'||created<=room.updated),'invalid message time')
  ensure(uuid(client_id)&&typeof body==='string'&&body.trim()&&body.length<=1200,'invalid message')
  const id=person.key+'.'+client_id
  put('leafRooms/'+channel+'/messages/'+id,{sender:person.key,body,created,n:++room.n})
  room.last=id
  if(now-created<60000)(person.profile.sent??=[]).push(created)
 }
 return {documents,reversePairs}
}
