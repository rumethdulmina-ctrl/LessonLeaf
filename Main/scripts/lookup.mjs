import assert from 'node:assert/strict'
import vm from 'node:vm'
import {language} from './language.mjs'
import {readFileSync as read} from 'node:fs'
import {shared,version} from './releases.mjs'
import worker from '../dist/server/index.js'
const runner=vm.createContext({console,syllabus:JSON.parse(read('view/subjects.json')),URL})
const appText=read('view/app.js','utf8')
vm.runInContext([shared,read('view/courses.js','utf8'),appText.slice(appText.indexOf('const subjects='),appText.indexOf('const symbols=')),
 'subjects.push(...extraSubjects);const db=[];const subjectOrder=()=>profile.ids;',
 read('view/updates.js','utf8').split('const unitName=')[1].split('function option')[0].replace(/^/,'const unitName='),
 language,read('view/language.js','utf8'),read('view/match.js','utf8'),appText.slice(appText.indexOf('function youtube('),appText.indexOf('function secs('))].join('\n'),runner)
assert.equal(vm.runInContext("syllabus.flat(2).filter(v=>v!=='SQL'&&lessonLabel(v,true)===v).length",runner),0)
assert.equal(runner.lessonLabel('Unit 02 · Mechanics',true),'ඒකකය 02 · යාන්ත්‍ර විද්‍යාව')
assert.equal(runner.recordingLabel('Complex numbers · Day 4',true),'සංකීර්ණ සංඛ්‍යා · දිනය 4')
assert.equal(runner.recordingLabel('පරමාණුක ව්‍යුහය · දිනය 2',false),'Atomic structure · Day 2')
assert.equal(runner.studySearch(['Unit 04 · Gaseous state of matter'],'වායු නියම'),true)
assert.equal(runner.studySearch(['Complex numbers'],'සංකීර්ණ සංඛ්යා'),true)
assert.equal(runner.suggestCourse('රසායන විද්‍යාව වායු නියම').unit,'Unit 04 · Gaseous state of matter')
const tests=[
 ['A/L Physics Unit 02 Mechanics Projectile Motion',1,'Mechanics','Projectile motion'],
 ['Physics SHM Lesson',1,'Oscillations and waves','Simple harmonic motion'],
 ['Combined Maths Pure | Integration by parts',2,'Integration','Integration by parts'],
 ['A/L Applied Maths • Relative velocity',3,'Relative motion','Relative velocity and bearings'],
 ['Chemistry Unit 3 Stoichiometry',0,'Chemical calculations','Stoichiometry'],
 ['භෞතික විද්‍යාව ප්‍රක්ෂිප්ත',1,'Mechanics','Projectile motion'],
 ['Redox seminar',0,'Chemical calculations','Redox equations']
]
for(const [text,s,unit,lesson] of tests){
 const got=runner.suggestCourse(text)
 assert(got.s===s&&got.unit?.endsWith(unit)&&got.lesson?.includes(lesson),JSON.stringify({text,got}))
}
assert.equal(runner.suggestCourse('Theory day 12').unit,undefined)
assert.equal(runner.suggestCourse('Biology | Cell division').outside,'Biology')
vm.runInContext('profile={ids:[10,11,12]}',runner)
assert.equal(runner.suggestCourse('Accounting Double entry').s,10)
assert.equal(runner.suggestCourse('Accounting Double entry').lesson,'Double entry')
const id='M7lc1UVf-VE'
for(const url of ['https://www.youtube.com/live/'+id+'?si=ignore','youtu.be/'+id,'https://music.youtube.com/watch?v='+id,'https://m.youtube.com/shorts/'+id,'https://youtube.com/embed/'+id]){
 assert.equal(runner.youtube(url),id)
}
assert.throws(()=>runner.youtube('https://example.org/watch?v='+id))
const site='https://example.test'
const headers={'oai-authenticated-user-id':'example'}
const get=(path,auth=true)=>worker.fetch(new Request(site+path,{headers:auth?headers:{}}),{})
const screen=await (await get('/desktop')).text()
const scope=screen.match(/name="leaf-library" content="([a-f0-9]+)"/)[1]
for(const path of ['/', '/phone', '/phone/app', '/desktop']){
 const page=await(await get(path)).text()
 assert(page.includes('"version":"'+version+'"')&&page.includes('wireLookup('))
}
assert.equal((await get('/release/'+version+'.js')).status,200)
assert.equal((await get('/release/'+version+'.js',false)).status,401)
const lookup=(body,more={},env={})=>worker.fetch(new Request(site+'/api/video',{method:'POST',headers:{...headers,'content-type':'application/json','X-LessonLeaf':'1','X-LessonLeaf-Library':scope,...more},body:JSON.stringify(body)}),env)
const network=globalThis.fetch
try{
 let calls=[]
 globalThis.fetch=async (url,opts)=>{
  calls.push(url)
  if(url.includes('googleapis.com'))return Response.json({items:[{id,snippet:{title:'Theory',channelTitle:'Tutor'},contentDetails:{duration:'PT1H4M9S'}}]})
  return Response.json({title:'Physics • Vectors',author_name:'Class',html:'untrusted'})
 }
 assert.equal((await lookup({id:'https://example.test'})).status,400)
 assert.equal((await lookup({id},{'oai-authenticated-user-id':''})).status,401)
 assert.equal((await lookup({id},{'X-LessonLeaf-Library':'not-my-library'})).status,409)
 assert.equal(calls.length,0)
 const data=await(await lookup({id})).json()
 assert.deepEqual(data,{id,title:'Physics • Vectors',channel:'Class',seconds:0})
 assert.equal(new URL(calls[0]).hostname,'www.youtube.com')
 assert.equal((await(await lookup({id},{},{YOUTUBE_API_KEY:'fake-test-only'})).json()).seconds,3849)
 await lookup({id,publicTitle:true})
 assert.equal(new URL(calls.at(-1)).hostname,'noembed.com')
 globalThis.fetch=async()=>{throw Error('unavailable')}
 assert.equal((await(await lookup({id})).json()).title,'')
}finally{globalThis.fetch=network}
console.log('PASS link parsing, subject and lesson matching, account scope, title lookup, duration and fallback, synchronized version')

assert(runner.studySearch(['Unit 04 · Thermal physics'],'තාපය'))
assert(runner.studySearch(['Heat capacity and calorimetry'],'තාපමිතිය'))
