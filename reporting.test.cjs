const fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('Main/drizzle').sort())db.exec(fs.readFileSync('Main/drizzle/'+f,'utf8'))
const env={LESSONLEAF_REVIEW_OWNER:'inbox-owner',DB:{prepare(sql){const q=db.prepare(sql);return{bind(...a){return {run(){return {meta:q.run(...a)}},all(){return {results:q.all(...a)}}}}}}}}
;(async()=>{
 const worker=(await import(process.cwd()+'/Main/dist/server/index.js')).default
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']})
 const site='https://test.lessonleaf.invalid',errors=[]
 const create=async(name,width=393,type='legacy')=>{
  const phone=width<700,path=phone?'/phone/app':'/desktop'
  const p=await browser.newPage({viewport:{width,height:852},isMobile:phone,hasTouch:phone})
  p.on('pageerror',e=>{console.log('Error',e.message);errors.push(e.message)})
  p.setDefaultTimeout(5000)
  await p.addInitScript(([type,version])=>{
   if(type==='legacy')window.webkit={messageHandlers:{leafTabs:{postMessage(){}}}}
   if(type==='edge'||type==='previous')window.webkit={messageHandlers:{
    leafDevice:{postMessage(message){if(message.startsWith('save:'))queueMicrotask(()=>window.leafStored(true))}},
    leafEdge:{postMessage(){}},...(type==='edge'?{leafInstant:{postMessage(){}},leafDashboard:{postMessage(){}}}:{})
   }}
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
  const older=await create('old-ipa',393,'previous')
  assert(await older.locator('#nativeUpgrade').isVisible())
  assert.equal(await older.evaluate(()=>window.eval('phoneBuild()')),'iPhone 0.7.0')
  await older.close()
  const p=await create('new-study')
  assert.equal(await p.evaluate(()=>window.eval('phoneBuild()')),'iPhone 0.5.x')
  await p.locator('#shareNotice').waitFor()
  assert(await p.locator('#nativeUpgrade').isVisible())
  for(const [width,height] of [[393,852],[320,568],[852,393],[393,852]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(200)
   for(const id of ['nativeUpgrade','shareNotice']){
    const metrics=await p.locator('#'+id).evaluate(el=>({x:el.getBoundingClientRect().x,right:el.getBoundingClientRect().right,pos:getComputedStyle(el).position,transform:getComputedStyle(el).transform,w:document.body.scrollWidth}))
    assert(metrics.x>0&&metrics.right<=width&&metrics.pos==='static'&&metrics.transform==='none'&&metrics.w<=width,JSON.stringify(metrics))
   }
  }
  await p.locator('#nativeUpgrade button').click()
  await p.getByText('Keep private',{exact:true}).click()
  await p.locator('#shareNotice').waitFor({state:'hidden'})
  await p.reload()
  await p.waitForFunction(()=>typeof window.leafStudy==='function')
  assert(!await p.locator('#nativeUpgrade').isVisible())
  assert(!await p.locator('#shareNotice').isVisible())
  assert.deepEqual(db.prepare("SELECT alias,share_total FROM study_clock WHERE owner='new-study'").get().alias,null)
  assert.equal(db.prepare("SELECT share_total FROM study_clock WHERE owner='new-study'").get().share_total,0)
  console.log('PASS banner position, button access and opt-out after reload')
  await p.locator('[aria-label="Ask LessonLeaf"]').click()
  await p.getByRole('button',{name:'Report a bug',exact:true}).click()
  await p.fill('#idea','Left strip on my iPhone <img src=x onerror=alert(1)>')
  await p.locator('#issueShot').setInputFiles('Main/downloads/icon.png')
  await p.locator('#shotPreview img').waitFor()
  await p.click('#submitIdea')
  await p.locator('#history .reportCheck').waitFor()
  assert((await p.locator('#problem').textContent()).includes('Display'))
  assert(!await p.locator('#reviewNotice').isVisible())
  assert(!(await p.locator('#conversation').textContent()).includes('9 am'))
  assert.equal(await p.locator('#history img').count(),0)
  const owner=await create('inbox-owner',393,'edge')
  assert(!await owner.locator('#nativeUpgrade').isVisible())
  await owner.evaluate(()=>window.eval('phoneSettings()'))
  assert.match(await owner.locator('.profileLine').innerText(),/iPhone 0\.8\.1 · Saved on device/)
  await owner.evaluate(()=>window.eval('closeBox()'))
  console.log('PASS separate dashboard and native versions, iPhone storage receipt')
  await owner.locator('#reviewNotice button').click()
  await owner.locator('.seeShot').click()
  await owner.locator('#reportQueue img').waitFor()
  await owner.fill('#reportQueue textarea','Update your dashboard and reopen Home.')
  await owner.click('#reportQueue form button')
  await owner.locator('#reportQueue').getByText('Private reply sent.').waitFor()
  assert.equal(db.prepare('SELECT count(*) AS n FROM review_images').get().n,0)
  await p.getByRole('button',{name:'Report a bug',exact:true}).click()
  await p.getByText('Update your dashboard and reopen Home.',{exact:true}).waitFor()
  console.log('PASS instant advice, owner inbox, stored HTML safety, attachments and private follow-up')
  const desktop=await create('new-pc',1366,'web')
  await desktop.locator('#shareNotice').waitFor()
  await desktop.locator('button[data-study=ranking]').first().click()
  await desktop.locator('#rankPrivacy>summary').click()
  for(const id of ['shareStudy','shareTotal'])assert(await desktop.locator('#'+id).isChecked())
  assert(!await desktop.locator('#allowPeers').isChecked())
  assert(await desktop.locator('[data-metric=study][aria-pressed=true]').isVisible())
  assert(!await desktop.locator('#reviewNotice').isVisible())
  assert.deepEqual(errors,[])
  console.log('PASS desktop defaults for new accounts, study metric, separate friend switch')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,660));process.exitCode=1})
