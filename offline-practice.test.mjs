// DOM tests of the shipped offline reader with synthetic records and a fake clock.
import {JSDOM,VirtualConsole} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import worker from './Main/dist/server/index.js'
const scope='1'.repeat(64)
const origin='https://lessonleaf.example.test'
const notes=['An equation <img onerror="bad()" src=x>','Two lines\nදෙක','']
const rows=notes.map((note,i)=>({title:'Lecture '+i,note,s:0,t:18,d:75,at:5-i,subject:'Physics',unit:'Heat'}))
const snapshot={rows,scope,style:{surface:'glass'},home:{days:[0,1,0,1,0,1,0]},theme:'oled',at:1700000000000}
for(const build of ['Main','Beta']){
 const html=build==='Main'?await (await worker.fetch(new Request(origin+'/library-offline.html'),{})).text():read('Beta/dist/library-offline.html','utf8')
 const src=html.split('<script>')[1].split('</script>')[0].split(';(async()=>{\n // Only the trusted')[0]
 assert(!src.includes('const packed='))
 const events=[]
 const vc=new VirtualConsole()
 vc.on('jsdomError',err=>events.push(err.message))
 const {window:w}=new JSDOM('<!doctype html><body></body>',{url:origin+'/phone',runScripts:'outside-only',virtualConsole:vc,pretendToBeVisual:true})
 try{
  let now=Date.now()
  w.Date.now=()=>now
  w.fetch=()=>{events.push('unexpected request');throw Error('No signal')}
  w.eval(src+'\nwindow.practice=localReader;window.store=deviceStore')
  w.localStorage.setItem('leaf.lens.'+scope,'1')
  const q=s=>w.document.getElementById('deviceReader').shadowRoot.querySelector(s)
  const tap=s=>{assert(q(s)&&!q(s).disabled&&!q(s).hidden,s);q(s).click()}
  const task=name=>tap('[data-task='+name+']')
  const tab=name=>tap('nav [data-tab='+name+']')
  const clock=()=>q('#clock').textContent
  const start=()=>tap('#overview [data-action=focus]')
  const tick=s=>{now+=s*1000;w.document.dispatchEvent(new w.Event('visibilitychange'))}
  w.innerWidth=375;w.innerHeight=667
  w.localStorage.setItem('leaf.tablet.v1','right')
  w.bindTablet()
  let page=w.practice(snapshot,()=>[])
  assert.equal(w.document.documentElement.dataset.tablet,'right')
  const screen=q('.savedTablet select')
  assert.equal(screen.value,'right')
  screen.value='auto';screen.dispatchEvent(new w.Event('change'))
  assert(!w.document.documentElement.hasAttribute('data-tablet'))
  assert.equal(w.localStorage.getItem('leaf.tablet.v1'),'auto')
  assert.equal(w.document.getElementById('deviceReader').dataset.lens,'yes')
  assert(q('#overview').textContent.includes('This week'))
  start()
  assert.equal(clock(),'25:00')
  tap('[data-minutes="5"]');task('toggle')
  tick(45);assert.equal(clock(),'4:15')
  task('toggle');tick(50);assert.equal(clock(),'4:15')
  task('toggle');tab('Notes')
  assert(q('#cards').textContent.includes('Two lines'))
  assert(!q('#cards img'))
  tap('#reviewBar')
  assert(q('#answer').hidden)
  task('show')
  assert.equal(q('#answer').textContent,notes[0])
  assert(!q('#answer img'))
  task('next');assert(q('#answer').hidden)
  assert.equal(q('#answer').textContent,notes[1])
  task('prev');assert.equal(q('#answer').textContent,notes[0])
  tick(15);tap('#timerChip');assert.equal(clock(),'4:00')
  page.dispose()
  assert(!w.sessionStorage.getItem('leaf.timer.v1').includes('equation'))
  page=w.practice({...snapshot,scope:'2'.repeat(64)},()=>[])
  start();assert.equal(clock(),'25:00');page.dispose()
  page=w.practice(snapshot,()=>[])
  start();assert.equal(clock(),'4:00')
  let resumed=0
  assert(page.reconnect(()=>resumed++))
  tick(241);await Promise.resolve()
  assert.equal(clock(),'0:00')
  assert.equal(resumed,1)
  assert(!page.reconnect(()=>resumed++))
  assert.equal(w.sessionStorage.getItem('leaf.timer.v1'),null)
  tab('Notes');tap('#reviewBar')
  assert(page.reconnect(()=>resumed++))
  task('next');task('next');await Promise.resolve()
  assert.equal(resumed,2)
  assert(!q('#reviewBar').hidden)
  tab('Home');start();task('toggle')
  assert(page.reconnect(()=>resumed++))
  task('reset');await Promise.resolve();assert.equal(resumed,3)
  task('toggle');page.dispose()
  w.store.clear()
  assert.equal(w.sessionStorage.getItem('leaf.timer.v1'),null)
  page=w.practice(undefined,()=>[])
  assert(q('nav').hidden)
  assert(!q('#cards').textContent.includes('Lecture'))
  page.dispose()
  page=w.practice({...snapshot,rows:[],home:{personal:true}},()=>[])
  if(build==='Beta')assert(!q('[data-action=chat]'))
  tab('Notes');assert(q('#reviewBar').hidden)
  assert.deepEqual(events,[])
  console.log('PASS',build,'offline notes, no markup injection, timer pause, sleep, restore, completion, reconnect, isolation and sign-out')
 }finally{w.close()}
}

// Run each published service worker against in-memory cache and network stubs.
for(const edition of ['Main','Beta']){
 const get=async url=>edition==='Main'?await worker.fetch(new Request(origin+url),{}):new Response(read('Beta/dist'+url),{headers:{'Content-Type':url.endsWith('.js')?'application/javascript':'text/html'}})
 const code=await (await get('/lessonleaf-sw.js')).text()
 const calls=[],stored=new Map(),listeners={}
 const self={location:{origin},navigator:{onLine:true},clients:{claim(){}},skipWaiting(){},addEventListener:(key,handler)=>{listeners[key]=handler}}
 const caches={keys:()=>[],open:()=>({match:async key=>stored.get(key)?.clone(),put:(key,value)=>stored.set(key,value)})}
 const load=async (req,options)=>{
  calls.push(req)
  if(req==='/library-offline.html'){assert.equal(options.credentials,'omit');return await get(req)}
  throw Error('Simulated loss of signal')
 }
 Function('self','caches','fetch',code)(self,caches,load)
 for(const phase of ['install','activate'])await new Promise((resolve,reject)=>listeners[phase]({waitUntil:p=>p.then(resolve,reject)}))
 assert.deepEqual([...stored.keys()],['/library-offline.html'])
 const nav=path=>{
  let result
  listeners.fetch({request:{method:'GET',mode:'navigate',url:origin+path},respondWith:p=>{result=p}})
  return result
 }
 self.navigator.onLine=false
 for(const page of ['/phone','/phone/app','/desktop',edition==='Main'?'/':'/app']){
  const res=await nav(page)
  const text=await res.text()
  assert(text.includes('Review notes')&&text.includes('Focus length')&&!text.includes('name="leaf-library"'))
 }
 for(const path of ['/api/recordings','/api/session','/api/google-copy','/original/phone','/phone?code=example','/downloads'])assert.equal(nav(path),undefined)
 assert.equal(calls.length,1)
 self.navigator.onLine=true
 assert((await (await nav('/desktop')).text()).includes('leaf.timer.v1'))
 assert.equal(calls.length,2)
 console.log('PASS',edition,'shell only, offline navigation, interrupted connection and private route exclusions')
}

for(const owner of [true,false]){
 const page=new JSDOM(read('Beta/dist/app.html','utf8'),{url:origin+'/app'+(owner?'?setup=1':''),runScripts:'outside-only'})
 const w=page.window
 try{
  w.eval('const show=()=>{};'+read('Beta/dist/login.js','utf8').split('function setupLibrary(').map((s,i)=>i?'function setupLibrary('+s:'').join('')+';window.setup=setupLibrary')
  w.setup({connected:owner,projectId:'demo-leaf',issue:'account',rules:'demo',community:owner,communityRules:'student'},async()=>{})
  const el=id=>w.document.getElementById(id)
  assert.equal(el('ownerGuide').hidden,!owner)
  assert.equal(el('ownerGuide').open,owner)
  assert.equal(el('originalLink').getAttribute('href'),'/original')
  if(owner)assert.equal(el('rules').value,'student')
  else assert.equal(el('originalLink').parentElement.id,'choices')
 }finally{w.close()}
}
console.log('PASS setup guidance stays behind the dedicated setup link')
