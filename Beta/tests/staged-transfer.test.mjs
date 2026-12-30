import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {keyFor} from '../server/api.mjs'
import {libraryAction} from '../server/library.mjs'
import {planLibrary,planStagedLibrary} from '../local/transfer-plan.mjs'
import {openTransferEmulator,prepareRehearsal} from '../local/staged-rehearsal.mjs'

const owner='old-test-'+randomUUID()
const destination=keyFor('new-test-'+randomUUID())
function snapshot(count,note='09:48 • නැවත බලන්න'){
 const recordings=Array.from({length:count},(_,i)=>({
  owner,id:randomUUID(),revision:1+i%4,updated:10000+i,
  body:JSON.stringify({s:i%4,unit:'Unit '+(1+i%10),lesson:'Lesson '+i,title:'Recording '+i,
   y:'M7lc1UVf-VE',t:588+i,d:12000,at:10000+i,mark:i%3===0,note,done:false})
 }))
 return {recordings,study_plan:[],course_profile:[],dashboard_settings:[],study_days:[],improvements:[],
  video_days:recordings.map(({id},i)=>({owner,recording:id,day:20000+i%14,millis:5000+i}))}
}

test('Staging accounts for both UTF-8 byte cost and recording count, with deterministic retries',()=>{
 const large=snapshot(260,'අ'.repeat(11000))
 assert.throws(()=>planLibrary(large,owner),/batch size/)
 const a=planStagedLibrary(large,owner,destination)
 assert.equal(a.count,260)
 assert(a.batches.length>=2)
 assert(a.batches.every(b=>b.size<=6000000&&b.entries.length<=400))
 large.recordings.reverse()
 large.video_days.reverse()
 const b=planStagedLibrary(large,owner,destination)
 assert.equal(a.digest,b.digest)
 assert.notEqual(a.libraryRevision,b.libraryRevision)
 large.recordings[0].owner='another-test'
 assert.throws(()=>planStagedLibrary(large,owner,destination),/ownership/)
 assert.throws(()=>prepareRehearsal({},randomUUID(),large,owner,destination),/Local emulator/)
})

async function visible(db,key){
 const published=await db.collection('testPublished').doc(key).get()
 if(!published.exists)return null
 const job=db.collection('testTransfers').doc(published.get('jobId'))
 const state=await job.get()
 assert.equal(state.get('status'),'published')
 assert.equal(state.get('destination'),key)
 assert.equal(state.get('digest'),published.get('digest'))
 const view={personal:true,collection:name=>{
  assert.equal(name,'betaState')
  return job.collection('testLibraries')
 }}
 return libraryAction(view,key,new URL('http://localhost/api/recordings'),null,{})
}
test('1,001 recordings resume after a disconnect, verify before exposure, and withdraw without data loss',async()=>{
 const data=snapshot(1001)
 const id=randomUUID()
 const first=openTransferEmulator()
 try{
  const job=prepareRehearsal(first.db,id,data,owner,destination)
  assert.equal(await job.begin(),0)
  assert.equal(job.batchCount,3)
  await assert.rejects(job.write(1),/Unexpected batch/)
  assert.equal(await job.write(0),1)
  await assert.rejects(job.publish(),/Incomplete transfer/)
  assert.equal(await visible(first.db,destination),null)
 }finally{await first.close()}

 const {db,close}=openTransferEmulator()
 const staged=db.collection('testTransfers').doc(id)
 const state=staged.collection('testLibraries').doc(destination)
 try{
  const changed=structuredClone(data)
  const row=changed.recordings[0]
  row.body=JSON.stringify({...JSON.parse(row.body),note:'Edited while offline'})
  await assert.rejects(prepareRehearsal(db,id,changed,owner,destination).begin(),/Source or account changed/)
  const other=keyFor('second-test-'+randomUUID())
  await assert.rejects(prepareRehearsal(db,id,data,owner,other).begin(),/Source or account changed/)
  const job=prepareRehearsal(db,id,data,owner,destination)
  assert.equal(await job.begin(),1)
  assert.equal(await job.write(0),1)
  for(let index=1;index<job.batchCount;index++)assert.equal(await job.write(index),index+1)
  assert.equal(await visible(db,destination),null)
  await job.publish()
  assert.equal(await visible(db,other),null)
  const result=await visible(db,destination)
  assert.equal(result.items.length,1001)
  const input=new Map(data.recordings.map(item=>[item.id,item]))
  for(const item of result.items){
   const original=input.get(item.id)
   assert.deepEqual(item,{id:original.id,rev:original.revision,...JSON.parse(original.body)})
   input.delete(item.id)
  }
  assert.equal(input.size,0)
  for(const {recording,millis} of data.video_days)assert.equal(result.watchTotals[recording],millis)
  const overlap=prepareRehearsal(db,randomUUID(),data,owner,destination)
  await assert.rejects(overlap.begin(),/Destination already in use/)
  const firstRecord=state.collection('betaLibrary').doc(row.id)
  const originalNote=JSON.parse(data.recordings[0].body).note
  await firstRecord.update({note:'A later edit'})
  await assert.rejects(job.rollback(),/Stored recording changed/)
  assert.equal((await firstRecord.get()).get('note'),'A later edit')
  assert((await db.collection('testPublished').doc(destination).get()).exists)
  await firstRecord.update({note:originalNote})
  await job.rollback()
  assert.equal(await visible(db,destination),null)
  assert.equal((await firstRecord.get()).get('note'),originalNote)
  await assert.rejects(job.begin(),/Transfer closed/)
 }finally{
  try{await db.recursiveDelete(staged)}finally{await close()}
 }
})

test('Inconsistent staged documents and existing account data prevent publication',async()=>{
 const {db,close}=openTransferEmulator()
 const id=randomUUID(),key=keyFor('collision-test-'+randomUUID())
 const original=db.collection('soloState').doc(key)
 const stage=db.collection('testTransfers').doc(id)
 const root=stage.collection('testLibraries').doc(key)
 const rows=root.collection('betaLibrary')
 try{
  const data=snapshot(3),job=prepareRehearsal(db,id,data,owner,key)
  await job.begin()
  await job.write(0)
  await original.create({shared:false})
  await assert.rejects(job.publish(),/already in use/)
  assert.deepEqual((await original.get()).data(),{shared:false})
  await original.delete()
  await root.update({shared:true})
  await assert.rejects(job.publish(),/Metadata changed/)
  await root.update({shared:false})
  const extra=rows.doc(randomUUID())
  await extra.create({note:'Unexpected document'})
  await assert.rejects(job.publish(),/Stored recording changed/)
  await extra.delete()
  await rows.doc(data.recordings[0].id).delete()
  await assert.rejects(job.publish(),/Missing recordings|Stored recording changed/)
  assert.equal(await visible(db,key),null)
 }finally{
  try{await db.recursiveDelete(stage)}finally{await close()}
 }
})
