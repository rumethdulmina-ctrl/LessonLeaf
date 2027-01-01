// Execute the real login page against synthetic Firebase identities and a local session fixture.
// No Firebase/Google calls, actual credentials, or student data.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const asset=f=>fs.readFileSync('Beta/'+f,'utf8')
const origin='https://synthetic.lessonleaf.invalid'
const fakeSDK=`
 const user={uid:'Demo',getIdToken:async refresh=>refresh?'synthetic-new':'synthetic-old'}
 const auth={currentUser:user,authStateReady:async()=>{}}
 const initializeApp=()=>({}),getAuth=()=>auth,onAuthStateChanged=()=>{},signOut=async()=>{auth.currentUser=null}
 const signInWithPopup=async()=>{throw {code:'auth/popup-blocked'}}
 class GoogleAuthProvider{setCustomParameters(){}}
`
const google=fakeSDK+asset('ui/google.mjs').replace(/^import .*$/gm,'')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try{
  for(const width of [360,1024]){
   const p=await browser.newPage({viewport:{width,height:790}})
   const errors=[],tokens=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(4500)
   let scenario='expired'
   await p.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin!==origin)return route.abort()
    const file=url.pathname
    if(file==='/app')return route.fulfill({contentType:'text/html',body:asset('ui/index.html')})
    if(file==='/login.js'||file==='/auth.js')return route.fulfill({contentType:'text/javascript',body:file==='/auth.js'?google:asset('ui/login.js')})
    if(file==='/api/config')return route.fulfill({json:{projectId:'demo-lessonleaf'}})
    if(file==='/api/session'){
     tokens.push(req.headers().authorization)
     if(scenario==='expired'&&tokens.length===1)return route.fulfill({status:401,json:{}})
     if(scenario==='expired')return route.fulfill({status:503,json:{message:'Firestore is temporarily unavailable.'}})
     if(scenario==='invalid')return route.fulfill({status:401,json:{}})
     return route.fulfill({json:{scope:'a'.repeat(64),setup:true,issue:scenario,projectId:'demo-lessonleaf',rules:'synthetic rules'}})
    }
    return route.abort()
   })
   await p.goto(origin+'/app')
   await p.waitForSelector('#retry:visible')
   assert.deepEqual(tokens,['Bearer synthetic-old','Bearer synthetic-new'])
   assert.match(await p.innerText('#status'),/temporarily unavailable/)
   await p.click('#google')
   await p.getByText(/Allow pop-ups/).waitFor()
   scenario='service'
   await p.click('#retry')
   await p.getByText(/denied access to the Firestore service/).waitFor()
   assert(await p.locator('#retry').isHidden())
   assert(await p.locator('#switchUser').isVisible())
   assert(!await p.locator('#ownerGuide').evaluate(el=>el.open))
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   scenario='database'
   await p.click('#check')
   await p.getByText(/database could not be found/).waitFor()
   scenario='invalid'
   tokens.length=0
   await p.goto(origin+'/app')
   await p.getByText(/Google sign-in expired/).waitFor()
   assert.deepEqual(tokens,['Bearer synthetic-old','Bearer synthetic-new'])
   assert.deepEqual(errors,[])
   console.log('PASS',width,'Google refresh, bounded 401 retry, popup error, retry and database diagnostics')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
