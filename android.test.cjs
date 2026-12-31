const fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('Main/drizzle').sort())db.exec(fs.readFileSync('Main/drizzle/'+f,'utf8'))
const env={LESSONLEAF_REVIEW_OWNER:'inbox-owner',DB:{prepare(sql){const q=db.prepare(sql);return{bind(...a){return {run(){return {meta:q.run(...a)}},all(){return {results:q.all(...a)}}}}}}}}
;(async()=>{
 const worker=(await import(process.cwd()+'/Main/dist/server/index.js')).default
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']})
 const site='https://test.lessonleaf.invalid',errors=[]
 const create=async(name,width=393,type='browser',action='')=>{
  const phone=width<700,path=phone?'/phone'+(action?'?action='+action:''):'/desktop'
  const p=await browser.newPage({userAgent:"Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/134 Mobile Safari/537.36",viewport:{width,height:852},isMobile:phone,hasTouch:phone})
  p.on('pageerror',e=>{console.log('Error',e.message);errors.push(e.message)})
  p.setDefaultTimeout(5000)
  await p.addInitScript(([type,version])=>{
   if(type==='installed')Object.defineProperty(document,'referrer',{value:'android-app://app.lessonleaf.study.mobile/'})
   localStorage.setItem('lessonleaf-tools',version)
  },[type,JSON.parse(fs.readFileSync('Main/releases.json','utf8'))[0].version])
  await p.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!==site)return route.abort()
   const h={...req.headers(),'oai-authenticated-user-id':name}
   const r=await worker.fetch(new Request(url,{method:req.method(),headers:h,body:req.postData()}),env)
   return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())})
  })
  await p.goto(site+path)
  await p.waitForFunction(()=>typeof window.leafStudy==='function')
  await p.waitForTimeout(290)
  return p
 }
 try{
  const home=await create('synthetic',360,'browser')
  assert.match(await home.innerText('#nativeUpgrade'),/Android update/)
  assert.equal(await home.getAttribute('#nativeUpgrade a','href'),'/downloads#android')
  assert(await home.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await home.locator('#nativeUpgrade button').click()
  await home.reload()
  await home.locator('#studyStrip').waitFor()
  assert(!await home.locator('#nativeUpgrade').isVisible())
  await home.close()
  for(const [action,selector] of [['focus','#studyClock'],['add','#box[open]'],['resume','#finder[open]']]){
   const login=await worker.fetch(new Request(site+'/phone?action='+action),env)
   assert((await login.text()).includes(action))
   const page=await create('synthetic',360,'installed',action)
   assert(!await page.locator('#nativeUpgrade').isVisible())
   assert.equal(new URL(page.url()).search,'')
   await page.locator(selector).waitFor()
   if(action==='resume')assert.match(await page.innerText('#finder'),/recordings/i)
   if(action==='add')assert.match(await page.innerText('#box'),/recording/i)
   console.log('PASS Android shortcut '+action)
   await page.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
