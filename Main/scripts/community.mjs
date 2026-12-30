import assert from 'node:assert/strict'
import {readFileSync as read,readdirSync as list} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
const origin='https://example.test'
const raw=new DatabaseSync(':memory:')
for(const f of list('drizzle').sort())raw.exec(read('drizzle/'+f,'utf8'))
const env={DB:{prepare(sql){const q=raw.prepare(sql);return {bind(...args){return{run(){return {meta:q.run(...args)}},all(){return {results:q.all(...args)}}}}}}}}
const users=['alice','bob','charlie']
const tag={}
for(const id of users){
 const res=await worker.fetch(new Request(origin,{headers:{'oai-authenticated-user-id':id}}),env)
 tag[id]=(await res.text()).match(/name="leaf-library" content="([a-f0-9]+)"/)[1]
}
async function api(id,path,input,expected=200){
 const headers={'Content-Type':'application/json','X-LessonLeaf':'1'}
 if(id){headers['oai-authenticated-user-id']=id;headers['X-LessonLeaf-Library']=tag[id]}
 const r=await worker.fetch(new Request(origin+'/api/'+path,{headers,method:input?'POST':'GET',body:input&&JSON.stringify(input)}),env)
 const data=await r.json()
 assert.equal(r.status,expected,JSON.stringify([path,input,r.status,data]))
 return data
}
for(const path of ['chat','profile','study'])await api(null,path,null,401)
const a='alice',b='bob',c='charlie'
const old=Date.now
let t=Date.parse('2026-12-31T18:29:54.000Z')
Date.now=()=>t
const pulse=(id,seconds=90)=>api(id,'study',{op:'pulse',seconds})
const show=(id,show)=>api(id,'study',{op:'visibility',show})
const ranking=(id,period='today')=>api(id,'study?period='+period)
await pulse(a);t+=4000;await pulse(a,0)
assert.equal((await ranking(a)).me.seconds,0)
assert.equal((await ranking(a)).privateStudy,4)
assert(!JSON.stringify(await ranking(b)).includes('alice'))
const lesson={s:1,unit:'Unit 02 · Mechanics',lesson:'Motion',title:'Motion',note:'',y:'M7lc1UVf-VE',mark:false,at:0,done:false,rev:0,t:0,d:0,id:crypto.randomUUID()}
await api(a,'recordings',lesson)
await api(b,'recordings',lesson)
const watch=(token,seq,elapsed,active=true)=>({op:'watch',id:lesson.id,y:lesson.y,token,seq,elapsed,active})
const first=crypto.randomUUID(),second=crypto.randomUUID()
const report=(id,...args)=>api(id,'study',watch(...args))
assert.equal((await report(c,first,1,0)).counted,false)
assert.equal((await api(a,'study',{...watch(first,1,0),y:'XXXXXXXXXXX'})).counted,false)
assert.equal((await report(a,first,1,0)).counted,true)
t+=1000
await report(a,first,2,1000)
assert.equal((await report(a,first,2,1000)).counted,false)
assert.equal((await report(a,second,1,0)).counted,false)
assert.equal((await ranking(a)).me.seconds,1)
assert.deepEqual((await ranking(b)).rows,[])
await show(a,true)
const board=await ranking(b)
assert.equal(board.rows[0].seconds,1)
assert(!JSON.stringify(board).includes('alice'))
assert(!JSON.stringify(board).includes(lesson.id))
t+=11000
await report(a,first,3,12000,false)
for(const range of ['month','year','today'])assert.equal((await ranking(a,range)).me.seconds,10)
assert.equal((await ranking(a,'week')).me.seconds,12)
t+=5000;await report(a,first,4,12000);t+=10000;await report(a,first,5,15000,false)
assert.equal((await ranking(a)).me.seconds,13)
assert.equal((await api(a,'recordings')).watchTotals[lesson.id],15000)
await report(b,second,1,0);await show(b,true);t+=24000;await report(b,second,2,48000,false)
assert.equal((await ranking(a)).me.place,2)
await show(a,false)
assert.equal((await ranking(b)).rows.length,1)
assert.equal((await ranking(c)).rows[0].seconds,24)
assert.equal((await ranking(a)).me.alias,null)
await report(a,first,6,15000);t+=95000;await report(a,first,7,98000,false)
assert.equal((await ranking(a)).me.seconds,13)
await api(a,'study',watch(first,8,-1),400)
await api(a,'study',{op:'pulse',seconds:10000},400)
await api(a,'study?period=all',undefined,400)
console.log('PASS daily, Monday week, month, year, Sri Lanka midnight, overlapping clocks, offline gap, capped work, private default and opt-out')
Date.now=old
for(const id of users)await api(id,'chat',{op:'join'})
const code=(await api(b,'chat')).code
await show(a,true)
await api(a,'study',{op:'nickname',name:'Star A'})
await api(a,'study',{op:'friendRequests',show:true})
const ref=(await ranking(b)).rows.find(r=>r.alias==='Star A').inviteRef
assert(ref&&ref!==code)
await api(b,'chat',{op:'inviteRank',ref},409)
await api(c,'study',{op:'friendRequests',show:true},409)
await api(b,'study',{op:'friendRequests',show:true})
await api(a,'study',{op:'friendRequests',show:false})
await api(b,'chat',{op:'inviteRank',ref},409)
await api(a,'study',{op:'friendRequests',show:true})
const target=(await ranking(a)).rows.find(r=>!r.mine).inviteRef
await api(a,'chat',{op:'inviteRank',ref:target})
await api(a,'chat',{op:'inviteRank',ref:target},409)
assert.equal((await api(b,'chat')).contacts[0].nickname,'Star A')
await show(a,false)
console.log('PASS opted-in friend requests, stale handles, duplicate prevention')
const peers=(await api(b,'chat')).contacts
assert.equal(peers.length,1)
const id=peers[0].id
const msg={op:'send',id,body:'<img> Hi',clientId:crypto.randomUUID()}
await api(a,'chat',msg,403)
await api(b,'chat',msg,403)
await api(a,'chat',{op:'accept',id},403)
await api(c,'chat',{op:'accept',id},403)
const friendsOf=user=>api(user,'study?group=friends')
assert.equal((await friendsOf(a)).rows.length,0)
await api(b,'chat',{op:'accept',id})
await api(b,'study',{op:'nickname',name:'අමාලි 25'})
assert.equal((await friendsOf(a)).rows[0].alias,'අමාලි 25')
assert.equal((await friendsOf(a)).rows[0].friend,true)
assert.equal((await friendsOf(c)).rows.length,0)
assert.equal((await api(a,'chat')).contacts[0].nickname,'අමාලි 25')
assert.equal((await api(a,'study?metric=study')).rows.length,0)
await api(b,'study',{op:'totalVisibility',show:true})
assert.equal((await api(a,'study?metric=study&group=friends&q='+encodeURIComponent('අමාලි'))).rows.length,1)
await api(b,'study',{op:'nickname',name:'<img>'},400)
await show(b,false)
assert.equal((await friendsOf(a)).rows.length,0)
assert.equal((await api(a,'chat')).contacts[0].nickname,null)
await show(b,true)
assert.equal((await api(a,'study?metric=study')).rows.length,0)
console.log('PASS opt-in study time, nicknames, pending/accepted and hidden friends')
await api(a,'chat',msg)
assert.equal((await api(b,'chat?id='+id)).messages[0].body,msg.body)
assert.equal((await api(b,'chat?id='+id)).messages[0].mine,0)
await api(c,'chat?id='+id,null,403)
await api(c,'chat',msg,403)
await api(b,'chat',{op:'block',id})
assert.equal((await ranking(a)).rows.length,0)
await api(a,'chat',{...msg,clientId:crypto.randomUUID()},403)
await api(a,'chat?id='+id,null,403)
await api(a,'chat',{op:'invite',code},409)
await api(c,'chat',{op:'invite',code})
const decline=(await api(b,'chat')).contacts[0].id
await api(b,'chat',{op:'decline',id:decline})
await api(c,'chat',{...msg,id:decline},403)
console.log('PASS invitation, mutual message gate, unrelated user, recipient-only acceptance, decline and block')
await api(a,'profile',{stream:'Commerce',ids:[10,11,12],rev:0})
assert.deepEqual((await api(a,'recordings')).profile.ids,[10,11,12])
assert.deepEqual((await api(b,'recordings')).profile.ids,[0,1,2,3])
await api(a,'profile',{stream:'Commerce',ids:[10,12],rev:0},409)
await api(a,'profile',{stream:'Custom',ids:[-1,9],rev:1},400)
await api(a,'profile',{stream:'Custom',ids:[10,10],rev:1},400)
await api(a,'profile',{stream:'Technology',ids:[8,9,6],rev:1})
assert.equal((await api(a,'recordings')).profile.rev,2)
console.log('PASS per-account streams, subject validation and cross-device revision checks')
