import {isDeepStrictEqual} from 'node:util'
import {check,RequestError} from './library.mjs'
import {planLibrary} from './transfer-plan.mjs'

// Import only a user's portable study data. Files cannot establish a user mapping,
// choose a destination, grant access or transfer a contact, role or session.
const columns={
 recordings:'id,revision,body,updated',
 dashboard_settings:'revision,settings,previous',
 course_profile:'rev,stream,subjects',
 study_plan:'rev,sources,goal',
 video_days:'recording,day,millis',
 study_days:'day,seconds',
 improvements:'id,detail,created,status,answer,answered'
}
const exact=(obj,names)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k))
const conflict='Your Google library already contains data. Nothing was overwritten.'
const invalid='Use the unedited personal JSON downloaded from your original LessonLeaf account.'
function plan(input,key){
 check(exact(input,['format','data'])&&input.format==='lessonleaf-personal-1'&&exact(input.data,Object.keys(columns)),400,invalid)
 const snapshot={}
 for(const [name,schema] of Object.entries(columns)){
  const entries=input.data[name],fields=schema.split(',')
  check(Array.isArray(entries)&&entries.every(row=>exact(row,fields)),400,invalid)
  snapshot[name]=entries.map(row=>({...row,owner:key}))
 }
 check(Object.values(snapshot).some(rows=>rows.length),400,'This library is empty.')
 check(snapshot.recordings.length<=450&&snapshot.improvements.length<=60,413,'This library is too large for one copy. Keep the original and your file.')
 try{
  const prepared=planLibrary(snapshot,key)
  // Prevent imported history from granting public leaderboard credit.
  prepared.state.importedHistory=prepared.state.history
  prepared.state.history={}
  return prepared
 }catch{throw new RequestError(400,invalid)}
}
export async function restorePersonal(db,key,input){
 check(db.personal,403)
 const {state,rows}=plan(input,key)
 const ref=db.collection('betaState').doc(key)
 const library=ref.collection('betaLibrary')
 const verify=async()=>{
  const actual=(await ref.get()).data()
  if(!actual?.libraryRevision||!isDeepStrictEqual(actual,{...state,libraryRevision:actual.libraryRevision}))return false
  const {docs}=await library.orderBy('updated','desc').get()
  return docs.length===rows.size&&docs.every(d=>rows.has(d.id)&&isDeepStrictEqual(d.data(),rows.get(d.id)))
 }
 // Retry after a dropped response without creating duplicate rows.
 if((await ref.get()).exists){
  check(await verify(),409,conflict)
  return {verified:true,count:rows.size,reused:true}
 }
 await db.runTransaction(async tx=>{
  check(!(await tx.get(ref)).exists,409,conflict)
  check((await tx.get(db.firstRecording)).size===0,409,conflict)
  tx.create(ref,state)
  for(const [id,value] of rows)tx.create(library.doc(id),value)
 })
 check(await verify(),409,'Your Google library changed during verification. Check your library before retrying.')
 return {verified:true,count:rows.size,reused:false}
}
