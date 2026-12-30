// Only imported by community.test.mjs with local emulator authentication.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {randomBytes,randomUUID} from 'node:crypto'
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {planChats} from '../local/chat-plan.mjs'
import {keyFor} from '../server/api.mjs'

function fixture(){
 const now=Date.now()
 const links=Array.from({length:4},()=>({owner:'legacy_'+randomUUID(),uid:'new_'+randomUUID()}))
 const chat_people=links.map(({owner})=>({owner,code:randomBytes(8).toString('hex').toUpperCase()}))
 const pair=(a,b,status)=>({id:randomUUID(),sender:links[a].owner,receiver:links[b].owner,status,created:now-180000,updated:now-70000})
 const chat_pairs=[pair(0,1,'accepted'),pair(0,2,'blocked'),pair(3,0,'pending'),pair(2,3,'declined')]
 const chat_messages=Array.from({length:63},(_,i)=>({
  n:2*i+1,channel:chat_pairs[0].id,author:links[i%2].owner,body:'පාඩම '+i,created:now-150000+i,client_id:randomUUID()
 }))
 chat_messages.push({n:2,channel:chat_pairs[1].id,author:links[2].owner,body:'Before the block',created:now-140000,client_id:randomUUID()})
 return {now,links,snapshot:{chat_people,chat_pairs,chat_messages:chat_messages.reverse()}}
}

export function validateChatPlan(){
 for(const [index,change] of [
  (s,b)=>b.pop(),
  (s,b)=>b[1].uid=b[0].uid,
  (s,b)=>b[1].owner=b[0].owner,
  (s,b)=>b[0].uid='name@example.test',
  s=>s.chat_people[0].code=s.chat_people[1].code,
  s=>s.chat_pairs[0].receiver='no_mapping',
  s=>s.chat_pairs[1].sender=s.chat_pairs[1].receiver,
  s=>s.chat_pairs[1].receiver=s.chat_pairs[0].receiver,
  s=>s.chat_pairs.push({...s.chat_pairs[0],sender:s.chat_pairs[0].receiver,receiver:s.chat_pairs[0].sender,id:randomUUID()}),
  s=>s.chat_pairs[0].status='pending',
  s=>s.chat_messages[1].author=s.chat_people[3].owner,
  s=>s.chat_messages[0].created=s.chat_pairs[1].updated+1,
  s=>s.chat_messages[0].n=s.chat_messages[1].n,
  s=>s.chat_messages[1].channel=randomUUID(),
  s=>s.chat_messages[1].client_id=s.chat_messages[3].client_id,
  s=>s.chat_messages[1].body='',
  s=>s.chat_messages.push(...Array(500).fill(s.chat_messages[0])),
  s=>s.recordings=[]
 ].entries()){
  const {snapshot,links,now}=fixture()
  change(snapshot,links)
  assert.throws(()=>planChats(snapshot,links,now),/needs review/,'Rejection case '+(index+1))
 }
}

export async function rehearseChat({projectId,run,direct,tokenFor}){
 assert.equal(projectId,'demo-leaf-community')
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8798')
 assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9198')
 const app=initializeApp({projectId},'emulator-rehearsal-'+randomUUID())
 const db=getFirestore(app)
 const {snapshot,links,now}=fixture()
 const {documents,reversePairs}=planChats(snapshot,links,now)
 const [a,b,c,d]=links.map(x=>tokenFor(x.uid))
 const [accepted,blocked,pending,declined]=snapshot.chat_pairs.map(p=>p.id)
 const paths=[...documents.keys()]
 const refs=[...paths,...reversePairs].map(path=>db.doc(path))
 const rooms=snapshot.chat_pairs.map(p=>db.collection('leafRooms').doc(p.id))
 const restore=()=>db.runTransaction(async tx=>{
  const existing=await tx.getAll(...refs)
  if(existing.some(s=>s.exists))throw Error('Existing destination')
  for(const room of rooms){
   if(!(await tx.get(room.collection('messages').limit(1))).empty)throw Error('Orphaned messages')
  }
  for(const [path,value] of documents)tx.create(db.doc(path),value)
 })
 const rollback=()=>db.runTransaction(async tx=>{
  for(const snap of await tx.getAll(...refs)){
   if(!isDeepStrictEqual(snap.data(),documents.get(snap.ref.path)))throw Error('Changed during rehearsal')
  }
  for(const room of rooms){
   const messages=await tx.get(room.collection('messages'))
   if(messages.size!==documents.get(room.path).n)throw Error('Changed during rehearsal')
  }
  for(const path of paths)tx.delete(db.doc(path))
 })
 try{
  assert.equal(documents.size,80)
  const encoded=JSON.stringify([...documents])
  for(const {owner,uid} of links)assert(!encoded.includes(owner)&&!encoded.includes(uid))
  // Keep the chat transfer isolated from the private library and rankings.
  assert(!paths.some(p=>p.startsWith('soloState/')||p.startsWith('leafScores/')))
  const reverse=db.doc(reversePairs[1])
  await reverse.create({rid:randomUUID()})
  await assert.rejects(restore(),/Existing destination/)
  assert.equal((await rooms[0].get()).exists,false)
  await reverse.delete()
  const orphan=rooms[1].collection('messages').doc(randomUUID())
  await orphan.create({body:'Existing synthetic data'})
  await assert.rejects(restore(),/Orphaned messages/)
  assert.equal((await rooms[1].get()).exists,false)
  await orphan.delete()
  await restore()
  await assert.rejects(restore(),/Existing destination/)
  await rollback()
  assert((await db.getAll(...refs)).every(s=>!s.exists))
  await restore()
  const first=await run('chat',null,200,a)
  assert.equal(first.code,snapshot.chat_people[0].code)
  assert.deepEqual(first.contacts.map(r=>r.status).sort(),['accepted','pending'])
  assert.equal(first.contacts.find(r=>r.id===pending).outgoing,false)
  assert.equal((await run('chat',null,200,c)).contacts.length,0)
  for(const token of [a,b]){
   const recent=await run('chat?id='+accepted,null,200,token)
   assert.equal(recent.older,true)
   assert.equal(recent.messages.length,60)
   const older=await run('chat?id='+accepted+'&before='+recent.messages[0].n,null,200,token)
   assert.equal(older.older,false)
   const combined=[...older.messages,...recent.messages]
   assert.equal(combined.length,63)
   for(const [i,m] of combined.entries()){
    assert.equal(m.n,i+1)
    assert.equal(m.mine,token===(i%2?b:a))
    assert.equal(m.body,'පාඩම '+i)
   }
  }
  await run('chat?id='+accepted,null,403,c)
  const after={op:'send',clientId:randomUUID(),body:'After the transfer'}
  for(const [id,tokens] of [[blocked,[a,c]],[pending,[a,d]],[declined,[c,d]]]){
   for(const token of tokens){
    await run('chat?id='+id,null,403,token)
    await run('chat',{...after,id},403,token)
    assert.equal((await direct('leafRooms/'+id+'/messages',token)).status,403)
   }
  }
  const msg=snapshot.chat_messages[0]
  const blockedPath='leafRooms/'+blocked+'/messages/'+keyFor(links[2].uid)+'.'+msg.client_id
  for(const token of [a,b,c,d,null])assert.equal((await direct(blockedPath,token)).status,403)
  await run('chat',{op:'invite',code:snapshot.chat_people[0].code},409,c)
  await run('chat',{op:'accept',id:blocked},403,c)
  await run('chat',{op:'accept',id:declined},403,d)
  await run('chat',{op:'accept',id:pending},403,d)
  await run('chat',{op:'accept',id:pending},200,a)
  const last=snapshot.chat_messages[1]
  await run('chat',{...after,id:accepted,clientId:last.client_id,body:last.body},200,a)
  assert.deepEqual(await run('chat?id='+accepted+'&seen=63',null,200,b),{unchanged:true})
  await run('chat',{...after,id:accepted},200,b)
  const updated=await run('chat?id='+accepted,null,200,a)
  assert.equal(updated.messages.at(-1).n,64)
  assert.equal(updated.messages.at(-1).body,after.body)
  await assert.rejects(rollback(),/Changed during rehearsal/)
  assert.equal((await rooms[0].get()).data().n,64)
 }finally{
  // Only remove the randomly generated test documents from this emulator.
  try{
   const batch=db.batch()
   for(const r of rooms){
    for(const m of (await r.collection('messages').get()).docs)batch.delete(m.ref)
   }
   for(const r of refs)if(!r.path.includes('/messages/'))batch.delete(r)
   await batch.commit()
  }finally{await deleteApp(app)}
 }
}
