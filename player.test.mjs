import assert from 'node:assert/strict'
import {readFileSync as read,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {JSDOM,VirtualConsole} from 'jsdom'
import app from './Main/dist/server/index.js'
const release=JSON.parse(read('./Main/releases.json','utf8'))[0].version
const root='./Main/',site='https://lessonleaf.test'
const db=new DatabaseSync(':memory:')
for (const f of readdirSync(root+'drizzle').sort())db.exec(read(root+'drizzle/'+f,'utf8'))
const fake={groups:['Test Samitha','Amila'],aliases:['Samitha','Amila'],topics:[[0,[1,1],'Sample mechanics','යාන්ත්‍ර විද්‍යාව','','https://web.telegram.org/k/#/im?p=-10001&thread=51'],[1,[0,2],'Private test label','රෙඩොක්ස්','',['UnknownYt99:4']]],shortcuts:[['Test class','https://t.me/OnlyTestGroup']]}
const env={LESSONLEAF_REVIEW_OWNER:'owner',LESSONLEAF_FOLDER_0:Buffer.from(JSON.stringify(fake)).toString('base64'),DB:{prepare(sql){const q=db.prepare(sql);return{bind(...a){return {run(){return {meta:q.run(...a)}},all(){return {results:q.all(...a)}}}}}}}}
const sleep=(ms=90)=>new Promise(r=>setTimeout(r,ms))
const req=async(path,user='owner',options={})=>{
 const r=new Request(new URL(path,site),options)
 if(user)r.headers.set('oai-authenticated-user-id',user)
 return app.fetch(r,env)
}
const issues=[]
const vid='M7lc1UVf-VE',id=crypto.randomUUID()
assert.equal((await req('/api/recordings','')).status,401)
const seed={s:1,title:'Study velocity',unit:'Unit 02 · Mechanics',lesson:'Motion',t:588,d:9150,mark:false,y:vid,at:1000,done:false,note:'Preserve this note',rev:0,id}
assert.equal((await req('/api/recordings','owner',{method:'POST',headers:{'X-LessonLeaf':'1','Content-Type':'application/json'},body:JSON.stringify(seed)})).status,200)
const readSaved=async()=> (await (await req('/api/recordings')).json()).items[0]
async function open(path,user='owner',installed=false,fail=false){
 const V=release
 const phone=path.startsWith('/phone')
 const html=await (await req(path,user)).text()
 const addon=await(await req('/release/'+V+'.js',user)).text()
 const calls=[],vc=new VirtualConsole()
 vc.on('jsdomError',e=>issues.push(String(e.detail||e).slice(0,220)))
 const players=[]
 const dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,url:site+path,beforeParse(w){
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLDialogElement.prototype.show=function(){this.setAttribute("open","")}
  w.AbortController=AbortController
  w.matchMedia=()=>({matches:false})
  w.confirm=()=>true
  w.localStorage.setItem('lessonleaf-tools','0.12')
  if(installed&&phone)w.localStorage.setItem('lessonleaf-tools-phone',V)
  if(phone){w.innerWidth=393;w.innerHeight=759}
  if(path.startsWith('/phone'))Object.defineProperty(w.navigator,'userAgent',{value:'iPhone'})
  if(path==='/phone/app')w.webkit={messageHandlers:{leafTabs:{postMessage:()=>{}}}}
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')}
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')}
  w.fetch=(p,o)=>{calls.push(p);if(fail&&p==='/api/personal-folder'){fail=false;return Promise.reject(new Error('test timeout'))}return req(p,user,o)}
  const orig=w.Node.prototype.appendChild
  w.Node.prototype.appendChild=function(c){
   const result=orig.call(this,c)
   if(c?.src===site+'/release/'+V+'.js')setTimeout(()=>{w.eval(addon);c.onload()},8)
   return result
  }
  w.YT={Player:class {
    constructor(frame,{events}){this.h=events;this.frame=frame;this.t=+new URL(frame.src).searchParams.get('start');this.s=-1;this.r=1;players.push(this)}
    getCurrentTime(){return this.t}
    getPlayerState(){return this.s}
    getDuration(){return 9150}
    getAvailablePlaybackRates(){return [.75,1,1.25,1.5,2]}
    getPlaybackRate(){return this.r}
    setPlaybackRate(n){this.r=n;this.h.onPlaybackRateChange({data:n,target:this})}
    seekTo(n){this.t=n}
    state(s){this.s=s;this.h.onStateChange({data:s,target:this})}
    playVideo(){this.state(1)}
    pauseVideo(){this.state(2)}
   }}
 }})
 const w=dom.window,d=w.document,q=s=>d.querySelector(s),click=s=>{const b=q(s);assert(b,s);b.click()},type=v=>{const t=q('#discoverTerm');t.value=v;t.dispatchEvent(new w.Event('input'))}
 await sleep(250)
 assert.deepEqual(issues,[])
 return {w,d,q,calls,click,type,players,close:()=>w.close()}
}
for(const path of ['/phone/app','/desktop','/phone','/']){
 const previous=await readSaved()
 const a=await open(path),{w,d,q,click,players}=a
 assert.equal(w.eval('warmedPoster.id'),vid)
 assert.equal(q('iframe'),null)
 const phone=path.startsWith('/phone')
 {
  assert(q('#releaseBar').textContent.includes(release))
  assert.match(q('#releaseBar').textContent,/Update available.*Install update/)
  click('#releaseBar .primary')
  await sleep()

 }
 assert.equal(w.localStorage.getItem('lessonleaf-tools'),release)
 assert.equal(q('#releaseBar').textContent,'')
 assert.equal(q('#studio').open,false)
 assert.deepEqual(await readSaved(),previous)
 click(path.startsWith('/phone')?'.hero':'.spotActions button')
 const frame=q('#movie'),u=new URL(frame.src)
 assert.equal(u.searchParams.get('autoplay'),'1')
 assert.equal(u.searchParams.get('controls'),'1')
 assert.equal(u.searchParams.get('playsinline'),'1')
 assert.equal(u.searchParams.get('start'),String(previous.t))
 if(path.startsWith('/phone'))assert.equal(u.searchParams.get('fs'),'1')
 assert(q('#moviePoster').src.includes(vid))
 assert.equal(q('#notes').value,seed.note)
 const p=players[0]
 p.h.onReady({target:p})
 p.h.onAutoplayBlocked()
 assert.match(q('#playHint').textContent,/Tap Play/)
 assert.equal((await readSaved()).t,previous.t)
 click('#togglePlay')
 assert.equal(p.s,1)
 assert(q('#playLoad').hidden)
 click('[data-jump="10"]')
 assert.equal(p.t,previous.t+10)
 p.state(1)
 click('[data-jump="-10"]')
 assert.equal(p.t,previous.t)
 p.state(1)
 const speed=q('#playSpeed')
 speed.value='1.5';speed.dispatchEvent(new w.Event('change'))
 assert.equal(p.r,1.5)
 click('#theater')
 assert(q('#box').classList.contains('theater'))
 await sleep(12)
 if(phone){
  const pane=q('.screenPane'),get=k=>pane.style.getPropertyValue('--'+k)
  assert.equal(pane.dataset.layout,'portrait')
  assert.equal(get('screen-w'),'393px')
  assert.equal(q('#filmSeek').value,String(previous.t))
  const range=q('#filmSeek')
  for(const jump of [previous.t+38,previous.t]){
   range.value=jump
   range.dispatchEvent(new w.Event('input'))
   range.dispatchEvent(new w.Event('change'))
   p.state(1)
   assert.equal(p.t,jump)
   assert.equal(w.eval('editor.t'),jump)
  }
  click('#turnMovie')
  assert.equal(d.documentElement.dataset.tablet,'left')
  assert.equal(pane.dataset.layout,'wide');assert.equal(get('screen-w'),'759px')
  assert.equal(get('screen-h'),'393px')
  assert.equal(q('#movie'),frame);assert.equal(p.t,previous.t);assert.equal(p.r,1.5)
  click('#filmUpright')
  assert.equal(d.documentElement.dataset.tablet,undefined)
  assert.equal(pane.dataset.layout,'portrait')
  assert.equal(get('screen-w'),'393px')
  assert.equal(get('screen-h'),'759px')
  for(const [width,height] of [[734,372],[844,390],[667,375],[932,430],[640,280],[393,759],[320,568],[734,372]]){
   w.innerWidth=width;w.innerHeight=height;w.dispatchEvent(new w.Event('resize'))
   assert.equal(pane.dataset.layout,width>height?'wide':'portrait')
   const rail=52
   if(width===734){assert.equal(get('screen-h'),'372px');assert(width-rail>=height*16/9)}
   assert.equal(q('#movie'),frame);assert.equal(players.length,1)
   assert.equal(p.t,previous.t);assert.equal(p.r,1.5)
  }
  assert.equal(q('#notes').value,seed.note)
 }else assert.equal(q('#filmSeek'),null)
 if(phone){
  const resize=async(wd,ht)=>{w.innerWidth=wd;w.innerHeight=ht;w.dispatchEvent(new w.Event('resize'));await sleep(55)}
  await resize(393,759)
  click('#filmMini');await sleep()
  assert(q('#box').classList.contains('miniDock'))
  click('#miniRestore');await sleep()
  assert(!q('#box').classList.contains('miniDock'))
  await resize(751,370);assert.equal(q('.screenPane').dataset.layout,'wide')
  await resize(393,759);assert(!q('#box').classList.contains('theater'))
  click('#theater');await sleep()
  click('#filmMark');await sleep()
  assert.notEqual(q('#notes').value,seed.note);q('#notes').value=seed.note
  assert.equal(q('#movie'),frame);assert.equal(players.length,1)
  click('#theater');await sleep()
 }
 click('#qualityHelp')
 assert(!q('#qualityInfo').hidden)
 assert(q('#qualityExternal').href.includes('t='+previous.t+'s'))
 click('#theater')
 assert.equal(q('#movie'),frame)
 assert(q('#qualityInfo').hidden)
 p.t+=5
 click('#togglePlay')
 assert.equal(p.s,2)
 await sleep(130)
 click('.notePane .primary')
 await sleep(180)
 assert(!q('#box').open)
 const saved=await readSaved()
 assert.equal(saved.t,previous.t+5)
 assert.equal(saved.note,seed.note)
 console.log('PASS',path,release,'installation, rotation + seek, no pre-play, autoplay blocked, controls, single iframe, save, note retention at',saved.t)
 assert.deepEqual(issues,[])
 a.close()
}
