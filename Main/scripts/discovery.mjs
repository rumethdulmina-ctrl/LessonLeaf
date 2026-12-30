import {readFileSync,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
import vm from 'node:vm'
import {shared} from './releases.mjs'
const db=new DatabaseSync(':memory:')
for(const name of readdirSync('drizzle').sort())db.exec(readFileSync('drizzle/'+name,'utf8'))
const env={DB:{prepare(sql){const q=db.prepare(sql);return {bind(...args){return {all(){return {results:q.all(...args)}},run(){return {meta:q.run(...args)}}}}}}}}
const origin='https://local.example'
const scopes={}
async function api(owner,path,body,status=200,scope=owner){
 const headers={'Content-Type':'application/json','X-LessonLeaf':'1'}
 if(owner)headers['oai-authenticated-user-id']=owner
 if(scopes[scope])headers['X-LessonLeaf-Library']=scopes[scope]
 const res=await worker.fetch(new Request(origin+'/api/'+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined}),env)
 assert.equal(res.status,status,path)
 return res.json()
}
for(const person of ['a','b']){
 const html=await(await worker.fetch(new Request(origin+'/phone',{headers:{'oai-authenticated-user-id':person}}),env)).text()
 scopes[person]=html.match(/name="leaf-library" content="([a-f0-9]+)"/)[1]
}
const student=(...a)=>api('a',...a)
const src={kind:'telegram',id:'AmilaExample'}
const list={kind:'youtube',id:'PL_asdfghjklqwer123'}
const plan={goal:180,rev:0,sources:[src,list]}
const q={q:'Redox Amila'}
for(const path of ['plan','discover']){
 await api(null,path,q,401)
 await api('a',path,q,403,null)
 await api('a',path,q,409,'b')
 await api('a',path,null,403)
}
for(const id of ['https://evil.test','../a','+hidden','joinchat','s/evil','addlist/invite','t.me/s/chat','abc@abc','x?before=1'])await student('plan',{...plan,sources:[{...src,id}]},400)
for(const goal of [-1,3.5,10081,'five'])await student('plan',{...plan,goal},400)
await student('plan',{...plan,sources:[src,src]},400)
await student('plan',plan)
await student('plan',plan,409)
const saved=(await student('recordings')).plan
assert.equal(saved.rev,1)
assert.equal(saved.sources[0].id,'amilaexample')
assert.equal((await api('b','recordings')).plan.goal,0)
const today=Math.floor((Date.now()+19800000)/86400000)
for(const [owner,d,n] of [['a',today,93000],['a',today-7,280000],['b',today,19000]])db.prepare('INSERT INTO video_days VALUES(?,?,?,?)').run(owner,'demo',d,n)
const time=(await student('recordings')).week
assert.equal(time.days[time.index],93)
assert.equal(time.days.reduce((a,b)=>a+b,0),93)
const net=globalThis.fetch, urls=[]
try{
 globalThis.fetch=async(url,opts)=>{
  urls.push(url)
  assert.equal(opts.redirect,'error')
  const h=new URL(url)
  if(h.hostname==='www.googleapis.com')return Response.json({items:[{id:{videoId:'zzzzzzzzzzz'},snippet:{title:'Redox &amp; Amila',channelTitle:'Amila'}}]})
  if(h.hostname==='www.youtube.com')return new Response('<feed><entry><yt:videoId>bbbbbbbbbbb</yt:videoId><title>Redox practice</title><author><name>Amila</name></author></entry></feed>')
  assert.equal(h.hostname,'t.me')
  return new Response('<title>Amila class – Telegram</title><div data-post="amilaexample/7"><div class="tgme_widget_message_text js-message_text"><mark>Redox</mark> class &amp; video <a href="https://youtu.be/aaaaaaaaaaa?si=drop">Watch</a><a href="https://bogus.test/">bad</a></div></div><div data-post="amilaexample/8"><div class="tgme_widget_message_text">Waves</div></div><div data-post="other/1">Redox</div>')
 }
 await student('discover',{q:' '},400)
 assert.deepEqual((await api('b','discover',q)).items,[])
 assert.equal(urls.length,0)
 const results=await student('discover',q)
 assert.deepEqual(results.items.map(r=>r.y),['aaaaaaaaaaa','bbbbbbbbbbb'])
 assert.equal(results.items[0].post,'7')
 assert(!JSON.stringify(results).includes('bogus.test'))
 assert.equal(urls[0],'https://t.me/s/amilaexample?q=redox')
 assert.equal(urls.length,2)
 env.YOUTUBE_API_KEY='TEST'
 assert.equal((await student('discover',q)).items[2].title,'Redox & Amila')
 globalThis.fetch=async()=>new Response('Unavailable',{status:403})
 assert.equal((await student('discover',q)).failed.length,3)
}finally{globalThis.fetch=net}
const ctx=vm.createContext({URL})
vm.runInContext(shared+'\n'+readFileSync('view/find.js','utf8'),ctx)
assert.equal(ctx.publicSource('https://t.me/addlist/syntheticFixture123'),null)
assert.equal(ctx.publicSource('t.me/+syntheticFixture123'),null)
assert.equal(ctx.publicSource('t.me/AmilaExample/123').id,'amilaexample')
assert.equal(ctx.publicSource('https://www.youtube.com/playlist?list='+list.id).id,list.id)
const pasted=ctx.pasteResults('Amila Redox\nhttps://youtu.be/aaaaaaaaaaa\nhttps://www.youtube.com/watch?v=aaaaaaaaaaa\nAlgebra https://youtube.com/live/bbbbbbbbbbb','')
assert.equal(pasted.rows.length,2);assert.equal(pasted.dupes,1)
assert.equal(ctx.pasteResults('AMiLa explanation • Redox https://youtu.be/aaaaaaaaaaa','redox amila').rows.length,1)
assert.equal(ctx.pasteResults('https://evil.test/https://youtu.be/aaaaaaaaaaa','').rows.length,0)
console.log('PASS public search scope, feed and channel parsing, partial results, deduplication, goal revision, owner isolation and week totals')

assert.equal(ctx.telegramPost('https://t.me/addlist/syntheticFixture123'),'')
assert.equal(ctx.telegramPost('https://evil.com/c/123/123'),'')
assert.equal(ctx.telegramPost('https://t.me/c/678901/2?single'),'https://t.me/c/678901/2')
assert.throws(()=>ctx.exportedLinks({chats:[]}))
const testExport={type:'private_supergroup',id:314159,name:'Amila class',messages:[
 {type:'message',id:8,text:[{type:'text_link',text:'Redox',href:'https://youtu.be/aaaaaaaaaaa'}]},
 {type:'message',id:18,text:'Redox part 2',media_type:'video_file',duration_seconds:120},
 {type:'message',id:19,text:'Non-video message'}
]}
const rows=ctx.exportedLinks(testExport)
assert.equal(rows.length,2)
assert.equal(rows[0].seconds,120)
assert.equal(rows[0].postUrl,'https://t.me/c/314159/18')
assert.equal(rows[1].y,'aaaaaaaaaaa')
assert(ctx.findWords(rows[1].keywords,'redox amila'))
console.log('PASS on-device class export parsing, Telegram post validation, captions and linked recordings')

const scanner=await worker.fetch(new Request(origin+'/telegram'),env)
assert.equal(scanner.status,200)
assert.match(scanner.headers.get('content-type'),/^text\/html/)
const markup=await scanner.text()
assert(markup.includes('tg://settings/devices/link-desktop'))
assert(!markup.includes('<form')&&!markup.includes('<script')&&!markup.includes('tg://login'))
assert((await student('recordings')).release)
console.log('PASS public Telegram settings shortcut with no sign-in fields or session token')

const publicIndex=await worker.fetch(new Request(origin+'/api/class-recordings'),env)
assert.equal(publicIndex.status,200)
const classIndex=await publicIndex.json()
const clips=classIndex.flatMap(row=>row[4])
assert.equal(new Set(clips.map(v=>v[0])).size,clips.length)
assert(clips.every(([id,title])=>/^[\w-]{11}$/.test(id)&&!/^Link \d+$/i.test(title)))
assert(!/t\.me\/|telegram\.org|https?:\/\//i.test(JSON.stringify(classIndex)))
const shelf=await worker.fetch(new Request(origin+'/recordings?teacher=ap'),env)
assert.equal(shelf.status,200)
const pageHtml=await shelf.text()
assert(!pageHtml.includes('leaf-library'))
assert(!pageHtml.includes('%%'))
const testClasses=vm.createContext({URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:async path=>worker.fetch(new Request(origin+path),env)})
const script=pageHtml.split('<script>')[1].split('</script>')[0]
new vm.Script(script)
vm.runInContext(script.slice(0,script.lastIndexOf('const params=new URLSearchParams(location.search)')),testClasses)
const loaded=await testClasses.readClassLibrary()
const search=(name,teacher='')=>testClasses.findClassRecordings(loaded,name,teacher).flatMap(t=>t.links)
assert(search('Redox Amila').length>=3)
assert(search('Redox Amila').every(l=>l.preset.s===0&&l.preset.lesson.startsWith('Redox')))
assert(search('රෙඩොක්ස් අමිල').length===search('Redox Amila').length)
assert(search('Anuradha').length>0&&search('Anuradha').every(l=>l.preset.s===1))
assert(search('Anuradha','ad').length===0)
assert(search('Friction day 1','ap').some(l=>l.title.includes('ඝර්ෂණය')&&l.day===1))
assert(search('Anuradha day 1').every(l=>l.day===1))
assert(search('RD Maths').length>0)
console.log('PASS anonymous class catalogue, title and URL data, topic-specific mixed language and class day searches')
