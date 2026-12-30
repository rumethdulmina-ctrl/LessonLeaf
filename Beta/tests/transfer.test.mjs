import test from 'node:test'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {planLibrary} from '../local/transfer-plan.mjs'
import {keyFor} from '../server/api.mjs'
import {libraryAction} from '../server/library.mjs'

if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8798'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9198')throw Error('Only local emulator tests allowed')
const today=Math.floor((Date.now()+19800000)/86400000)
const owner='synthetic-legacy-A',other='synthetic-legacy-B'
const first=randomUUID(),second=randomUUID()
const video={s:0,unit:'Chemical calculations',lesson:'Redox',title:'ඔක්සිකරණය • Day 1',note:'Half watched • 09:48\\nනැවත බලන්න',y:'M7lc1UVf-VE',d:8640,t:588,at:1000,done:false,mark:true}
const schema={
 recordings:'id,revision,body,updated',
 dashboard_settings:'revision,settings,previous',
 course_profile:'rev,stream,subjects',
 study_plan:'rev,sources,goal',
 video_days:'recording,day,millis',
 study_days:'day,seconds',
 improvements:'id,detail,created,status,answer,answered'
}
function synthetic(){
 const sql=new DatabaseSync(':memory:')
 try{
  for(const [name,columns] of Object.entries(schema))sql.exec('CREATE TABLE '+name+' (owner,'+columns+')')
  function put(table,...values){sql.prepare('INSERT INTO '+table+' VALUES ('+values.map(()=>'?').join(',')+')').run(...values)}
  put('recordings',owner,first,3,JSON.stringify(video),1000)
  put('recordings',owner,second,1,JSON.stringify({...video,title:'Mechanics',unit:'Mechanics',lesson:'Velocity',s:1,t:8640,done:true,mark:false,note:''}),900)
  put('recordings',other,first,4,JSON.stringify({...video,note:'Other user'}),2000)
  put('dashboard_settings',owner,5,'{"theme":"dark","density":"compact"}','{"theme":"light"}')
  put('course_profile',owner,2,'Physical Science','[1,0,2,3]')
  put('study_plan',owner,1,'[{"kind":"telegram","id":"AP2026Theory"}]',150)
  put('video_days',owner,first,today,31000)
  put('video_days',owner,first,today-1,1390)
  put('video_days',owner,second,today,3580)
  put('video_days',other,first,today,666)
  put('study_days',owner,today,124)
  put('improvements',owner,randomUUID(),'Synthetic feedback',3000,'reviewed','Sample reply',3100)
  return Object.fromEntries(Object.keys(schema).map(table=>[table,sql.prepare('SELECT * FROM '+table+' WHERE owner=?').all(owner)]))
 }finally{sql.close()}
}

test('Transfer planner stops on mixed accounts, duplicates, invalid state, private sources or unsupported data',()=>{
 for(const change of [
  s=>s.recordings[1].owner=other,
  s=>s.recordings[1].id=first,
  s=>s.recordings[0].body=JSON.stringify({...video,t:90000}),
  s=>s.dashboard_settings[0].settings='{"theme":"unknown"}',
  s=>s.study_plan[0].sources='[{"kind":"telegram","id":"+test"}]',
  s=>s.video_days.push(s.video_days[0]),
  s=>s.chat_messages=[],
  s=>delete s.improvements
 ]){
  const sample=synthetic()
  change(sample)
  assert.throws(()=>planLibrary(sample,owner),/Review required/)
 }
})
test('Synthetic SQLite to Firestore rehearsal, round trip through dashboard, collision protection and rollback',async()=>{
 const app=initializeApp({projectId:'demo-leaf-rehearsal'},'test-only-rehearsal')
 const db=getFirestore(app)
 const key=keyFor('synthetic-google-'+randomUUID())
 const root=db.collection('soloState').doc(key)
 const lib=root.collection('betaLibrary')
 const {state,rows}=planLibrary(synthetic(),owner)
 const restore=()=>db.runTransaction(async tx=>{
  const existing=await tx.get(root),list=await tx.get(lib.limit(1))
  if(existing.exists||!list.empty)throw Error('Existing destination')
  tx.create(root,state)
  for(const [id,row] of rows)tx.create(lib.doc(id),row)
 })
 const rollback=()=>db.runTransaction(async tx=>{
  const snap=await tx.get(root),docs=await tx.get(lib)
  if(!isDeepStrictEqual(snap.data(),state)||docs.size!==rows.size||
     docs.docs.some(d=>!isDeepStrictEqual(d.data(),rows.get(d.id))))throw Error('Destination has changed')
  for(const d of docs.docs)tx.delete(d.ref)
  tx.delete(root)
 })
 const adapter={personal:true,collection:name=>{assert.equal(name,'betaState');return db.collection('soloState')},runTransaction:f=>db.runTransaction(f)}
 const read=path=>libraryAction(adapter,key,new URL('http://localhost/api/'+path),null,{})
 try{
  await restore()
  await assert.rejects(restore(),/Existing destination/)
  const result=await read('recordings')
  assert.equal(result.items.length,2)
  assert.deepEqual(result.items[0],{...video,rev:3,id:first})
  assert.equal(result.items[1].done,true)
  assert.deepEqual(result.profile.ids,[1,0,2,3])
  assert.equal(result.preferences.current.theme,'dark')
  assert.equal(result.preferences.previous.theme,'light')
  assert.equal(result.plan.goal,150)
  assert.equal(result.plan.sources[0].id,'AP2026Theory')
  assert.deepEqual(result.watchTotals,{[first]:32390,[second]:3580})
  assert.equal(result.week.days[result.week.index],34)
  const ranks=await read('study')
  assert.equal(ranks.me.alias,null)
  assert.equal(ranks.me.seconds,34)
  assert.equal(ranks.privateStudy,124)
  assert.equal((await read('requests')).requests[0].answer,'Sample reply')
  await lib.doc(first).update({note:'Edited after transfer'})
  await assert.rejects(rollback(),/Destination has changed/)
  assert.equal((await lib.doc(first).get()).data().note,'Edited after transfer')
  await lib.doc(first).update({note:video.note})
  await rollback()
  assert.equal((await root.get()).exists,false)
  assert((await lib.get()).empty)
 }finally{await deleteApp(app)}
})
