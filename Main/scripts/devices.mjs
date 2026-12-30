import vm from "node:vm"
import fs from "node:fs"
import {DatabaseSync} from "node:sqlite"
import assert from "node:assert/strict"
import worker from "../dist/server/index.js"
const host='https://localhost.invalid/'
const db=new DatabaseSync(':memory:')
for (let file of fs.readdirSync('drizzle')) db.exec(fs.readFileSync('drizzle/'+file,'utf8'))
const env={LESSONLEAF_REVIEW_OWNER:'example-user',DB:{prepare(sql){const q=db.prepare(sql);return{bind(...args){return{run:()=>({meta:q.run(...args)}),all:()=>({results:q.all(...args)})}}}}}}
const html = await (await worker.fetch(new Request(host,{headers:{'oai-authenticated-user-id':'example-user'}}),env)).text()
const code=html.split('<script>')[1].split('</script>')[0]
async function device(user){
 let el={},on={},interval,requests=0
 const field=id=>el[id]??={id,value:'',selectedIndex:0,dataset:{},setAttribute(k,v){this[k]=v},innerHTML:'',textContent:'',open:false,close(){this.open=false},focus(){},showModal(){this.open=true},classList:{add(){},remove(){},toggle(){}}}
 const run=vm.createContext({document:{getElementById:field,body:field('body'),addEventListener(){}},window:{scrollTo(){},addEventListener(t,f){on[t]=f}},location:new URL(host),crypto,URL,URLSearchParams,setTimeout:()=>null,clearTimeout(){},setInterval:f=>{interval=f},
  async fetch(url,opts={}){
    requests++
    const req=new Request(new URL(url,host),opts)
    req.headers.set('oai-authenticated-user-id',user)
    return worker.fetch(req,env)
  }})
 const execute=s=>vm.runInContext(s,run)
 await execute(code)
 assert.equal(execute('ready'),true)
 return {field,execute,refresh:async()=>{interval();await new Promise(r=>setImmediate(r))},focus:()=>on.focus(),post:()=>field('entry').onsubmit({preventDefault(){}}),requests:()=>requests}
}
const mac=await device('example-user'),phone=await device('example-user'),other=await device('control-user')
assert.match(mac.field('releaseBar').innerHTML,/Update available/)
assert.match(mac.field('releaseBar').innerHTML,/Install update/)
assert.match(mac.field('continue').innerHTML,/Start your first lesson/)
assert.match(mac.field('charts').innerHTML,/browse\(1\)/)
assert.match(mac.field('side').innerHTML,/data-study="ranking"/)
assert.match(mac.field('side').innerHTML,/themeSwitch/)
mac.execute("window.matchMedia=()=>({matches:true});document.getElementById('charts').animate=()=>{throw Error('Motion must be disabled')};navigate(0)")
assert.equal(mac.execute("prefs.theme"),'light')
for(const dev of [mac,phone,other])dev.execute('activate()')
assert.equal(mac.field('tools').hidden,false)
mac.execute("edit()")
for(const [k,v] of Object.entries({unit:'Unit 2',subject:'1',lesson:'Motion',title:'Motion graphs',stamp:'39:00',length:'1:18:00',note:'Resume from the example',link:'https://youtu.be/M7lc1UVf-VE'}))mac.field(k).value=v
await mac.post()
await phone.focus()
assert.equal(phone.execute("db[0].note"),'Resume from the example')
assert.equal(phone.execute("db[0].t"),2340)
phone.execute('if (!opened.has(key(db[0]))) toggle(0)')
assert(phone.field('lists').innerHTML.includes('50% watched'))
assert(phone.field('lists').innerHTML.includes('Motion graphs'))
assert(phone.field('continue').innerHTML.includes('Resume at 39:00'))
assert.match(phone.field('continue').innerHTML,/class="spotProgress".*width:50%/)
assert.match(phone.field('charts').innerHTML,/navigate\(0,1\)/)
phone.execute('watch(db[0].id)')
const resumeURL=new URL(phone.field('movie').src)
assert.equal(resumeURL.origin,'https://www.youtube.com')
for(const [key,value] of Object.entries({start:'2340',playsinline:'1',autoplay:'1',controls:'1',enablejsapi:'1'}))
 assert.equal(resumeURL.searchParams.get(key),value)
assert.match(phone.field('box').innerHTML,/id=playSpeed/)
assert.match(phone.field('box').innerHTML,/id=qualityHelp/)
assert.match(phone.field('box').innerHTML,/id=theater/)
assert.equal(phone.execute('playMeter.elapsed'),0)
assert.equal(phone.execute('editor.t'),2340)
// Playback autosaves must update the database without redrawing the
// library while it is being browsed under the phone mini player.
const beforeSave=phone.field('continue').innerHTML
phone.field('notes').value='Intermediate note'
await phone.execute('editor.t=2350;savePosition()')
assert.equal(phone.execute('get(editor.id).t'),2350)
assert.equal(phone.field('continue').innerHTML,beforeSave)
assert.equal(phone.execute('viewerDirty'),true)
phone.field('notes').value='Finished on phone'
phone.field('watchTime').value='1:18:00'
phone.field('duration').value='1:18:00'
phone.execute('complete()')
await phone.execute('finish()')
assert.equal(phone.execute('viewerDirty'),false)
assert(phone.field('charts').innerHTML.includes('100%'))
await mac.refresh()
assert.equal(mac.execute('db[0].done'),true)
assert.equal(mac.execute('db[0].t'),4680)
assert.equal(mac.execute('db[0].note'),'Finished on phone')
assert(mac.field('charts').innerHTML.includes('100%'))
await other.refresh()
assert.equal(other.execute('db.length'),0)
console.log('PASS: private Mac library URL → simulated Mac save → phone focus + 39 min resume → phone finishes → Mac sync + 100% ring; separate account empty')
assert.equal(mac.execute('syllabus.length'),35)
for(let s=0;s<4;s++){
 mac.execute('browse();browseArea('+s+')')
 assert.match(mac.field('topics').innerHTML,/Unit 01/)
 for(let i=0;i<mac.execute('syllabus['+s+'].length');i++){
  mac.execute('openTopic('+s+','+i+',0)')
  assert.equal(mac.field('unit').value,mac.execute('catalogue('+s+')['+i+'][0]'))
  assert.equal(mac.field('lesson').value,mac.execute('catalogue('+s+')['+i+'][1]'))
  assert(!mac.field('lesson').disabled)
  mac.execute('box.close()')
 }
}
mac.execute('edit(db[0].id)')
assert.match(mac.field('lesson').innerHTML,/>Motion</)
mac.field('subject').value='3'
mac.field('subject').onchange()
assert.equal(mac.field('lesson').value,'')
assert.match(mac.field('unit').innerHTML,/Probability/)
mac.field('unit').value='Unit 01 · Vectors'
mac.field('unit').onchange()
assert.match(mac.field('lesson').innerHTML,/Vector addition/)
mac.execute('box.close();edit();openTopic(3,0,1)')
for(const [k,v] of Object.entries({title:'',stamp:'',length:'',note:'',link:'https://youtu.be/M7lc1UVf-VE'}))mac.field(k).value=v
await mac.post()
await phone.focus()
assert.equal(phone.execute('db[0].title'),'Recording 1')
assert.equal(phone.execute('db[0].lesson'),'Vector addition')
assert.equal(phone.execute('db[0].s'),3)
assert.match(phone.field('lists').innerHTML,/Vector addition/)
assert.equal(phone.execute("interpret('delete my recordings')"),null)
mac.execute('coach()')
mac.field('message').value='Dark mode, larger text and put Applied Maths first'
mac.execute('ask()')
assert.equal(mac.execute("prefs.theme"),'light')
assert.equal(mac.execute("proposed.settings.first"),3)
await mac.execute('confirmChange()')
await phone.focus()
assert.equal(phone.execute("prefs.theme"),'dark')
assert.equal(phone.field('body').dataset.text,'larger')
assert.equal(phone.execute('subjectOrder()[0]'),3)
assert.equal(other.execute('prefs.theme'),'light')
phone.execute('coach();previewChange(saved.previous,true)')
await phone.execute('confirmChange()')
await mac.focus()
assert.equal(mac.execute("prefs.theme"),'light')
mac.execute("coach();$('message').value='Add a weekly planner';ask()")
assert.match(mac.field('answer').innerHTML,/immediate check/)
assert.equal(db.prepare("SELECT count(*) AS n FROM improvements WHERE owner='example-user'").get().n,0)
await mac.execute("coach('review')")
await mac.execute("updateInbox({op:'send',id:crypto.randomUUID(),detail:'<button>Test</button>'})")
await phone.execute("coach('review')")
assert.match(phone.field('history').innerHTML,/&lt;button>/)
await other.execute("coach('review')")
assert(!other.field('history').innerHTML.includes('Test'))
assert.equal(other.execute('canReview'),true)
assert.equal(db.prepare('SELECT count(*) AS n FROM recordings').get().n,2)
console.log('PASS: 4 catalogues, dependent selectors, legacy labels, automatic names, two-device commands, undo and explicit request inbox')
