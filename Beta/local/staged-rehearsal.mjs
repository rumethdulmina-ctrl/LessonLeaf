// Private emulator exercise. There is no public route or live write mode.
import {isDeepStrictEqual} from 'node:util'
import {randomUUID} from 'node:crypto'
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {FieldPath,getFirestore} from 'firebase-admin/firestore'
import {uuid} from '../server/library.mjs'
import {planStagedLibrary} from './transfer-plan.mjs'

const verify=(condition,reason)=>{if(!condition)throw Error(reason)}
const emulatorConnections=new WeakSet()
export function openTransferEmulator(){
 verify(process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8798','Local emulator required')
 const app=initializeApp({projectId:'demo-leaf-staging'},'staging-'+randomUUID())
 const db=getFirestore(app)
 db.settings({host:'127.0.0.1:8798',ssl:false})
 emulatorConnections.add(db)
 return {db,close:()=>{emulatorConnections.delete(db);return deleteApp(app)}}
}
export function prepareRehearsal(db,jobId,input,owner,destination){
 verify(emulatorConnections.has(db)&&db.projectId==='demo-leaf-staging','Local emulator required')
 verify(uuid(jobId),'Invalid staging id')
 const plan=planStagedLibrary(input,owner,destination)
 const job=db.collection('testTransfers').doc(jobId)
 const root=job.collection('testLibraries').doc(destination)
 const records=root.collection('betaLibrary')
 const active=db.collection('testPublished').doc(destination)
 const previous=db.collection('soloState').doc(destination)
 const stateFor=revision=>({...plan.metadata,libraryRevision:revision})
 async function checkpoint(tx){
  const saved=(await tx.get(job)).data()
  verify(saved&&saved.destination===destination&&saved.digest===plan.digest&&uuid(saved.revision),'Source or account changed')
  verify(Number.isSafeInteger(saved.next)&&saved.next>=0&&saved.next<=plan.batches.length,'Invalid checkpoint')
  return saved
 }
 async function free(tx){
  verify(!(await tx.get(active)).exists&&!(await tx.get(previous)).exists&&
   (await tx.get(previous.collection('betaLibrary').limit(1))).empty,'Destination already in use')
 }
 async function begin(){
  return db.runTransaction(async tx=>{
   await free(tx)
   if((await tx.get(job)).exists){
    const saved=await checkpoint(tx)
    verify(saved.status==='staging','Transfer closed')
    return saved.next
   }
   verify(!(await tx.get(root)).exists&&(await tx.get(records.limit(1))).empty,'Existing stage')
   tx.create(job,{status:'staging',next:0,digest:plan.digest,destination,revision:plan.libraryRevision})
   tx.create(root,stateFor(plan.libraryRevision))
   return 0
  })
 }
 async function write(index){
  verify(Number.isSafeInteger(index)&&index>=0&&index<plan.batches.length,'Invalid batch number')
  return db.runTransaction(async tx=>{
   const saved=await checkpoint(tx)
   verify(saved.status==='staging'&&index<=saved.next,'Unexpected batch')
   if(index<saved.next)return saved.next
   for(const [id,row] of plan.batches[index].entries)tx.create(records.doc(id),row)
   tx.update(job,{next:index+1})
   return index+1
  })
 }
 // Check the whole snapshot in a single read transaction. Small ordered pages
 // bound individual fetches, including those with long Sinhala notes.
 async function compare(tx,saved){
  verify(saved.next===plan.batches.length,'Incomplete transfer')
  verify(isDeepStrictEqual((await tx.get(root)).data(),stateFor(saved.revision)),'Metadata changed')
  const expected=plan.batches.flatMap(b=>b.entries)
  let offset=0,last
  for(;;){
   let q=records.orderBy(FieldPath.documentId()).limit(100)
   if(last)q=q.startAfter(last)
   const page=await tx.get(q)
   for(const doc of page.docs){
    const entry=expected[offset++]
    verify(entry&&entry[0]===doc.id&&isDeepStrictEqual(entry[1],doc.data()),'Stored recording changed')
   }
   if(page.size<100)break
   last=page.docs.at(-1)
  }
  verify(offset===plan.count,'Missing recordings')
 }
 // This switch exists in the emulator only. A partially written stage is
 // never selected by the test dashboard. Rollback detaches it without erasure.
 async function publish(){
  return db.runTransaction(async tx=>{
   const saved=await checkpoint(tx)
   verify(saved.status==='staging','Transfer closed')
   await free(tx)
   await compare(tx,saved)
   tx.create(active,{jobId,digest:plan.digest})
   tx.update(job,{status:'published'})
  })
 }
 async function rollback(){
  return db.runTransaction(async tx=>{
   const saved=await checkpoint(tx)
   verify(saved.status==='published'&&isDeepStrictEqual((await tx.get(active)).data(),{jobId,digest:plan.digest}),'Active library changed')
   await compare(tx,saved)
   tx.delete(active)
   tx.update(job,{status:'withdrawn'})
  })
 }
 return {begin,write,publish,rollback,batchCount:plan.batches.length}
}
