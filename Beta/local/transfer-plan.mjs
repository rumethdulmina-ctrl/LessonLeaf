// Offline rehearsal only. No download, live identity matching, network or deployment code.
// Accept a single already-scoped snapshot and refuse ambiguous or lossy conversions.
import {randomUUID,createHash} from 'node:crypto'
import {uuid} from '../server/library.mjs'
import {validate,validSource,validText} from '../server/sources.mjs'
import {baseProfile,initialSettings,validSettings,validProfile} from '../server/model.mjs'

const requireField=(ok,label)=>{if(!ok)throw Error('Review required for '+label)}
const integer=x=>Number.isSafeInteger(x)&&x>=0
const parse=value=>{try{return JSON.parse(value)}catch{throw Error('Invalid source JSON')}}
const fields=(obj,allowed)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>allowed.includes(k))
const tables=['recordings','dashboard_settings','study_plan','course_profile','study_days','video_days','improvements']
const preferences=value=>{
 const settings={...initialSettings,...parse(value)}
 requireField(validSettings(settings),'theme preferences')
 return settings
}
function convertLibrary(snapshot,owner){
 requireField(!!owner&&fields(snapshot,tables),'library scope or unsupported tables')
 for(const table of tables){
  const rows=snapshot[table]
  requireField(Array.isArray(rows)&&rows.every(r=>r?.owner===owner),'ownership of '+table)
 }
 const one=table=>{
  requireField(snapshot[table].length<=1,table)
  return snapshot[table][0]
 }
 const prefs=one('dashboard_settings'),course=one('course_profile'),plan=one('study_plan')
 const state={
  shared:false,alias:null,libraryRevision:randomUUID(),history:{},privateDays:{},totals:{},
  profile:course?{stream:course.stream,ids:parse(course.subjects),rev:course.rev}:baseProfile,
  plan:plan?{goal:plan.goal,sources:parse(plan.sources),rev:plan.rev}:{goal:0,sources:[],rev:0},
  preferences:{current:prefs?preferences(prefs.settings):initialSettings,previous:prefs?.previous?preferences(prefs.previous):null,undo:!!prefs?.previous,rev:prefs?prefs.revision:0},
  ideas:[]
 }
 requireField(validProfile(state.profile)&&integer(state.profile.rev)&&integer(state.preferences.rev),'profile or revision')
 const {goal,sources,rev}=state.plan
 requireField(integer(rev)&&integer(goal)&&goal<=10080&&Array.isArray(sources)&&sources.length<=6&&sources.every(s=>fields(s,['kind','id'])&&validSource(s)),'source list or goal')
 requireField(new Set(sources.map(s=>s.kind+':'+(s.kind==='telegram'?s.id.toLowerCase():s.id))).size===sources.length,'duplicate sources')
 const rows=new Map()
 const bodyFields=['s','unit','lesson','title','y','t','d','done','note','mark','at']
 for(const {id,body,revision,updated} of snapshot.recordings){
  const data=parse(body)
  requireField(uuid(id)&&!rows.has(id)&&integer(revision)&&revision>=1&&integer(updated),'recording identity or revision')
  requireField(fields(data,bodyFields)&&validate(data),'recording content')
  rows.set(id,{...data,rev:revision,updated})
 }
 const dates=new Set()
 for(const {recording,day,millis} of snapshot.video_days){
  const pair=recording+':'+day
  requireField(uuid(recording)&&integer(day)&&integer(millis)&&!dates.has(pair),'watch history')
  dates.add(pair)
  state.history[day]=(state.history[day]||0)+millis
  state.totals[recording]=(state.totals[recording]||0)+millis
  requireField(integer(state.totals[recording])&&state.history[day]<=86400000,'watch total')
 }
 for(const {day,seconds} of snapshot.study_days){
  requireField(integer(day)&&integer(seconds)&&seconds<=86400&&!Object.hasOwn(state.privateDays,day),'focus history')
  state.privateDays[day]=seconds*1000
 }
 const seen=new Set()
 for(const {id,detail,created,status,answer,answered} of snapshot.improvements){
  requireField(uuid(id)&&!seen.has(id)&&validText(detail,1500)&&integer(created)&&['pending','updated','reviewed','clarify'].includes(status),'feedback')
  requireField((answer==null&&answered==null)||(validText(answer,2000)&&integer(answered)),'feedback response')
  seen.add(id)
  state.ideas.push({id,detail,created,status,answer:answer??null,answered:answered??null})
 }
 state.ideas.sort((a,b)=>b.created-a.created)
 requireField(bytes(state)<750000&&state.ideas.length<=60,'private document size')
 return {state,rows}
}
const bytes=v=>Buffer.byteLength(JSON.stringify(v))
export function planLibrary(snapshot,owner){
 const {state,rows}=convertLibrary(snapshot,owner)
 requireField(rows.size<=450&&bytes([...rows])+bytes(state)<7000000,'batch size')
 return {state,rows}
}

// Only used in local rehearsals. The destination must already be assigned by
// an independent identity check. A fingerprint detects changed input on retry.
function fingerprint(data){
 const encoded=JSON.stringify(data,(_,v)=>{
  if(v===null||typeof v!=='object'||Array.isArray(v))return v
  return Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]]))
 })
 return createHash('sha256').update(encoded).digest('hex')
}
export function planStagedLibrary(snapshot,owner,destination){
 requireField(typeof owner==='string'&&typeof destination==='string'&&/^[a-f0-9]{64}$/.test(destination),'account assignment')
 const {state,rows}=convertLibrary(snapshot,owner)
 // The checkpoint supplies the revision on resume. It is independent of the source content.
 const {libraryRevision,...metadata}=state
 const records=[...rows].sort(([a],[b])=>a<b?-1:a>b?1:0)
 const batches=[]
 let entries=[],size=0
 function finish(){
  if(entries.length)batches.push({entries,size,digest:fingerprint(entries)})
  entries=[]
  size=0
 }
 for(const entry of records){
  // Leave space for paths, encoding, and an atomic progress update.
  const cost=bytes(entry)+1024
  requireField(cost<=6000000,'recording size')
  if(entries.length>=400||size+cost>6000000)finish()
  entries.push(entry)
  size+=cost
 }
 finish()
 const digest=fingerprint({format:1,owner,destination,metadata,batches:batches.map(b=>b.digest)})
 return {destination,libraryRevision,metadata,batches,count:records.length,digest}
}
