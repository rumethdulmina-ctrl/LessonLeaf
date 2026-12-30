import {baseProfile,initialSettings,validProfile,validSettings,dashboardVersion} from './model.mjs'
import {validate,validSource,validText} from './sources.mjs'
import {randomUUID} from 'node:crypto'

export class RequestError extends Error{
 constructor(status,message){super(message);this.status=status}
}
export function check(ok,status=400,message='Check your input and try again.'){
 if(!ok)throw new RequestError(status,message)
}
export const uuid=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/.test(x)
const conflict='This changed on another device. Save a copy of your edits and reopen the latest version.'
const defaults=()=>({profile:baseProfile,plan:{goal:0,sources:[],rev:0},preferences:{current:initialSettings,previous:null,undo:false,rev:0},history:{},privateDays:{},totals:{},shared:false,alias:null})
const stateOf=s=>{
 const state={...defaults(),...s.data()}
 const pref=state.preferences
 pref.current={...initialSettings,...pref.current}
 if(pref.previous)pref.previous={...initialSettings,...pref.previous}
 return state
}
const day=86400000,offset=19800000
const localDay=ms=>Math.floor((ms+offset)/day)
function periodStart(period,today){
 const date=new Date(today*day)
 return {today,week:today-(date.getUTCDay()+6)%7,month:today-date.getUTCDate()+1,year:Date.UTC(date.getUTCFullYear(),0,1)/day}[period]
}
function privateHistory(s){
 const entries={...s.importedHistory}
 for(const [d,n] of Object.entries(s.history))entries[d]=Math.min(day,(entries[d]||0)+n)
 return entries
}
function report(s){
 const history=privateHistory(s)
 const today=localDay(Date.now()),monday=periodStart('week',today)
 return {index:today-monday,monday,days:Array.from({length:7},(_,i)=>Math.floor((history[monday+i]||0)/1000))}
}
// Treat elapsed playback as a claim. Enforce elapsed wall time, ordering,
// single session, day boundary and overlap caps inside a transaction.
function addCredit(map,end,ms){
 const today=localDay(end)
 const todayPart=Math.min(ms,(end+offset)%day)
 for(const [d,value] of [[today,todayPart],[today-1,ms-todayPart]]){
  if(value>0)map[d]=Math.min(day,(map[d]||0)+value)
 }
}
async function writeStudy(tx,ref,s,input,library){
 const now=Date.now()
 if(input.op==='watch'){
  const {id,y,token,seq,elapsed,active}=input
  check(uuid(id)&&uuid(token)&&typeof y==='string'&&/^[\w-]{11}$/.test(y)&&
   Number.isSafeInteger(seq)&&seq>0&&Number.isSafeInteger(elapsed)&&elapsed>=0&&elapsed<=604800000&&typeof active==='boolean')
  const prev=s.watching
  const same=prev?.token===token
  const valid=!prev||(now>=prev.stamp&&(same?prev.id===id&&prev.y===y&&seq>prev.seq&&elapsed>=prev.elapsed:
   active&&(!prev.active||now-prev.stamp>150000)))
  if(!valid||(await tx.get(library.doc(id))).data()?.y!==y)return {counted:false,millis:s.totals[id]||0}
  if(same&&prev.active&&now-prev.stamp<=150000){
   const observed=Math.min(now-prev.stamp,elapsed-prev.elapsed)
   addCredit(s.history,now,observed)
   s.totals[id]=(s.totals[id]||0)+observed
  }
  s.watching={id,y,token,seq,elapsed,active,stamp:now}
  tx.set(ref,s)
  return {counted:true,millis:s.totals[id]||0}
 }
 if(input.op==='pulse'){
  check(Number.isInteger(input.seconds)&&input.seconds>=0&&input.seconds<=90)
  const prev=s.clock
  if(prev&&now>prev.start&&now-prev.start<=90000){
   const end=Math.min(prev.end,now)
   addCredit(s.privateDays,end,Math.max(0,end-prev.start))
  }
  s.clock={start:now,end:now+1000*input.seconds}
  tx.set(ref,s)
  return {ok:true}
 }
 check(input.op==='visibility'&&typeof input.show==='boolean')
 s.shared=input.show
 s.alias=input.show?(s.alias||'Leaf '+randomUUID().slice(0,8).toUpperCase()):null
 tx.set(ref,s)
 return {ok:true}
}
// Shared snapshots contain only an alias, the Sri Lanka calendar day and
// four aggregate watch totals. Notes, sessions and focus time stay private.
const periods=['today','week','month','year']
function totalSince(map,from,today){
 return Math.floor(Object.entries(map||{}).reduce((n,[d,v])=>n+(+d>=from&&+d<=today&&Number.isSafeInteger(v)&&v>0?Math.min(day,v):0),0)/1000)
}
export function sharedTotals(state,today){
 const score={alias:state.alias,day:today}
 for(const period of periods)score[period]=totalSince(state.history,periodStart(period,today),today)
 return score
}
async function rankings(db,ref,url){
 const period=url.searchParams.get('period')||'today'
 check(periods.includes(period))
 const today=localDay(Date.now()),from=periodStart(period,today)
 const total=map=>totalSince(map,from,today)
 return db.runTransaction(async tx=>{
  const s=stateOf(await tx.get(ref))
  const group=db.community?await tx.get(db.collection('scores').since(from)):db.personal?{docs:[]}:await tx.get(db.collection('betaState').where('shared','==',true).select('history','alias'))
  const ranked=group.docs.map(doc=>({mine:doc.id===ref.id,alias:doc.get('alias'),seconds:db.community?(doc.get('day')<=today?doc.get(period):0):total(doc.get('history'))}))
   .filter(item=>item.alias&&item.seconds>0).sort((a,b)=>b.seconds-a.seconds||a.alias.localeCompare(b.alias))
  ranked.forEach((item,i)=>{item.place=i&&ranked[i-1].seconds===item.seconds?ranked[i-1].place:i+1})
  const me=ranked.find(row=>row.mine)||{alias:s.alias,seconds:total(s.history),place:null,mine:true}
  return {me,rows:ranked.slice(0,100),period,privateStudy:total(s.privateDays)}
 })
}
export async function libraryAction(db,key,url,p,features){
 const path=url.pathname
 const ref=db.collection('betaState').doc(key)
 const library=ref.collection('betaLibrary')
 if(path==='/api/recordings'&&!p){
  // Read the marker first. A concurrent edit can cause a second refresh, never a missed one.
  const s=stateOf(await ref.get())
  const libraryRevision=db.personal&&uuid(s.libraryRevision)?s.libraryRevision:null
  const unchanged=!!libraryRevision&&url.searchParams.get('since')===libraryRevision
  const docs=unchanged?null:await library.orderBy('updated','desc').get()
  return {libraryRevision,unchanged,items:unchanged?null:docs.docs.map(d=>{const {updated,...r}=d.data();return {...r,id:d.id}}),
   profile:s.profile,plan:s.plan,week:report(s),watchTotals:s.totals,release:dashboardVersion,canReview:true,preferences:s.preferences,...features}
 }
 if(path==='/api/study'&&!p)return rankings(db,ref,url)
 if(path==='/api/requests'&&!p)return {requests:(await ref.get()).get('ideas')||[]}
 check(p,405)
 return db.runTransaction(async tx=>{
  if(path==='/api/recordings'){
   check(uuid(p.id)&&Number.isSafeInteger(p.rev)&&p.rev>=0)
   const row=library.doc(p.id)
   const snap=await tx.get(row)
   const root=db.personal?await tx.get(ref):null
   check((snap.data()?.rev??0)===p.rev,409,conflict)
   if(p.remove===true){check(snap.exists,409,conflict);tx.delete(row)}
   else{
    check(validate(p))
    const {s,unit,lesson='',title,y,t,d,done,note,mark,at}=p
    tx.set(row,{s,unit,lesson,title,y,t,d,done,note,mark,at,rev:p.rev+1,updated:Date.now()})
   }
   if(!root)return {rev:p.rev+1}
   // Only promote an in-memory copy if no other device wrote in between.
   const previous=root.data()?.libraryRevision
   const libraryRevision=randomUUID()
   if(root.exists)tx.update(ref,{libraryRevision})
   else tx.set(ref,{...defaults(),libraryRevision})
   return {rev:p.rev+1,libraryRevision,previous:uuid(previous)?previous:null}
  }
  const s=stateOf(await tx.get(ref))
  if(path==='/api/study'){
   const result=await writeStudy(tx,ref,s,p,library)
   if(db.community&&(p.op==='visibility'||(s.shared&&p.op==='watch'&&result.counted))){
    const score=db.collection('scores').doc(key)
    if(s.shared)tx.set(score,sharedTotals(s,localDay(Date.now())))
    else tx.delete(score)
   }
   return result
  }
  if(path==='/api/requests'){
   check(uuid(p.id))
   const ideas=s.ideas||[]
   const old=ideas.find(i=>i.id===p.id)
   if(p.op==='withdraw'){
    check(old?.status==='pending',409,conflict)
    s.ideas=ideas.filter(i=>i.id!==p.id)
   }else{
    check(p.op==='send'&&validText(p.detail,1500)&&p.detail.trim())
    if(old)check(old.detail===p.detail.trim(),409,conflict)
    else{
     check(ideas.length<60&&ideas.filter(i=>i.created>Date.now()-day).length<12,429,'Withdraw a suggestion or try again later.')
     s.ideas=[{id:p.id,detail:p.detail.trim(),created:Date.now(),status:'pending'},...ideas]
    }
   }
   tx.set(ref,s)
   return {requests:s.ideas}
  }
  const field=path.slice(5)
  check(['profile','preferences','plan'].includes(field),404)
  const old=s[field]
  check(p.rev===old.rev,409,conflict)
  const rev=old.rev+1
  if(field==='profile'){
   check(validProfile(p))
   s.profile={stream:p.stream,ids:p.ids,rev}
  }else if(field==='preferences'){
   const undo=p.undo===true
   const current=undo?old.previous:p.settings
   check(validSettings(current))
   s.preferences={current,previous:undo?null:old.current,undo:!undo,rev}
  }else{
   check(Number.isInteger(p.goal)&&p.goal>=0&&p.goal<=10080&&Array.isArray(p.sources)&&p.sources.length<=6&&p.sources.every(validSource))
   const sources=p.sources.map(({kind,id})=>({kind,id:kind==='telegram'?id.toLowerCase():id}))
   check(new Set(sources.map(v=>v.kind+':'+v.id)).size===sources.length)
   s.plan={sources,goal:p.goal,rev}
  }
  tx.set(ref,s)
  return {[field]:s[field]}
 })
}
