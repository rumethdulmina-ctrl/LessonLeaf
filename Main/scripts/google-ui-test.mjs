// UI integration using an in-memory DOM, synthetic SDK callbacks and the actual
// Worker. Run with Node 24 and jsdom (available at the backup repo root).
import {JSDOM,VirtualConsole} from 'jsdom'
import assert from 'node:assert/strict'
import {version} from './releases.mjs'
import worker from '../dist/server/index.js'
import {env,main,client,jwt,config} from './google-test.mjs'
const problems=[],views=[]
const sleep=ms=>new Promise(done=>setTimeout(done,ms))
async function waitFor(test){
 for(let i=0;i<70;i++){if(test())return;await sleep(70)}
 assert.deepEqual(problems,[])
 assert.fail('UI timed out '+test)
}
async function page(path,hosted=false,bridge=false,restored=false){
 const origin=bridge?client:main
 const headers=hosted?{'oai-authenticated-user-id':'a'}:{'X-LessonLeaf':'1'}
 let html=await (await worker.fetch(new Request(main+path,{headers}),env)).text()
 html=html.replace(/import\('https:\/\/www.gstatic.com\/firebasejs\/[^']+'\)/g,'Promise.resolve(window.sdkStub)')
 const issues=new VirtualConsole()
 issues.on('jsdomError',e=>problems.push(e.message.slice(0,140)))
 const dom=new JSDOM(html,{url:origin+(bridge?'/original':'')+path,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:issues,beforeParse(w){
  const user={uid:'one',email:'student@example.test',getIdToken:async()=>jwt('one')}
  const auth={currentUser:restored?user:null,authStateReady:async()=>{}}
  w.sdkStub={initializeApp:c=>c,getAuth:()=>auth,GoogleAuthProvider:class{setCustomParameters(){}},
   onAuthStateChanged:()=>{},signInWithPopup:async()=>{auth.currentUser=user;return {user}},signOut:async()=>{auth.currentUser=null}}
  w.localStorage.setItem('lessonleaf-tools',version)
  if(restored)w.localStorage.setItem('lessonleaf.google.v1','1')
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{}
  w.HTMLDialogElement.prototype.show=w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')}
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')}
  w.AbortController=AbortController;w.matchMedia=()=>({matches:false})
  if(hosted)w.webkit={messageHandlers:{leafTabs:{postMessage:()=>{}}}}
  w.fetch=async(p,o={})=>{
   const url=new URL(String(p),origin)
   if(url.href===client+'/api/config')return Response.json(config)
   assert.equal(url.origin,main)
   if(!hosted&&url.pathname!=='/api/google-config'){
    assert.equal(o.credentials,'omit')
    assert(o.headers['X-LessonLeaf-Google'])
   }
   return worker.fetch(new Request(url,{...o,headers:{...headers,...o.headers,Origin:origin}}),env)
  }
 }})
 views.push(dom.window)
 return {w:dom.window,q:selector=>dom.window.document.querySelector(selector)}
}
try{
 const a=await page('/phone/app',true)
 const b=await page('/phone?action=copy',false,true)
 await waitFor(()=>!b.q('#startGoogle').disabled)
 b.q('#startGoogle').click()
 await waitFor(()=>!b.q('#googleOptions').hidden)
 b.q('#pair').click()
 await waitFor(()=>b.q('#pin').textContent.length===11)
 await waitFor(()=>a.q('[aria-label="Library settings"]'))
 a.q('[aria-label="Library settings"]').click()
 a.q('[onclick="manageGoogleAccess()"]').click()
 await waitFor(()=>a.q('#pairCode'))
 assert.match(a.q('.goGoogle').href,/original\/phone[?]action=copy$/)
 a.q('#pairCode').value=b.q('#pin').textContent
 a.q('#googleLink button').click()
 await waitFor(()=>a.q('[data-choose=allow]'))
 assert.match(a.q('#googleLink').textContent,/student@example.test/)
 a.q('[data-choose=allow]').click()
 await waitFor(()=>a.q('#googleLink').textContent.includes('linked'))
 await waitFor(()=>b.q('#phonePage')?.textContent.includes('Test class'))
 await waitFor(()=>b.w.leafStudy)
 assert.equal(b.w.eval('db[0].t'),210)
 assert(b.w.leafGoogle.bridge)
 assert(!b.q('#googleFlow'))
 await waitFor(()=>b.q('#copyLibrary')?.textContent.includes('Original library kept'))
 assert(!b.w.location.search.includes('action=copy'))
 assert(!b.q('#confirmCopy'))
 b.q('#copyLibrary .primary').click()
 b.q('[aria-label="Library settings"]').click()
 b.q('[onclick="googleCopy()"]').click()
 await waitFor(()=>b.q('#copyLibrary')?.textContent.includes('Original library kept'))
 assert(!b.q('#confirmCopy'))
 b.q('#copyLibrary .primary').click()
 b.q('[aria-label="Library settings"]').click()
 b.q('.lookButton').click()
 b.q('#lensToggle').click()
 b.q('#looks [type=submit]').click()
 await waitFor(()=>b.q('#phoneTabs.liquidDock'))
 const key='leaf.lens.'+b.q('meta[name="leaf-library"]').content
 assert.equal(b.w.localStorage.getItem(key),'1')
 assert.equal(a.w.localStorage.getItem(key),null)
 b.w.eval('lensPreference=undefined;renderPhoneDock()')
 assert(b.q('#phoneTabs.liquidDock'))
 console.log('PASS Liquid Glass persists for this device and library only')
 const c=await page('/desktop',false,false,true)
 await waitFor(()=>c.q('#lists')&&c.w.eval('db.length')===1)
 await waitFor(()=>c.w.leafStudy)
 assert.equal(c.w.eval('db[0].note'),'My private note')
 assert(!c.q('[onclick*="manageGoogleAccess"]'))
 assert.deepEqual(problems,[])
 console.log('PASS phone sign-in, paired phone review and Allow, automatic opening, tool loader, returning desktop session')
}finally{views.forEach(w=>w.close())}
