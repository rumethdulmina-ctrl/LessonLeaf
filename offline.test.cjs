// Run after building Main with Node 24 and Playwright with Chromium available.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),http=require('node:http'),{DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('Main/drizzle').sort())db.exec(fs.readFileSync('Main/drizzle/'+f,'utf8'))
const env={DB:{prepare(sql){const q=db.prepare(sql);return{bind(...a){return {run(){return {meta:q.run(...a)}},all(){return {results:q.all(...a)}}}}}}}}
const errors=[]
let owner='test-device',slow=0
;(async()=>{
 const app=(await import(process.cwd()+'/Main/dist/server/index.js')).default
 const server=http.createServer(async(req,res)=>{
  try{
  const u='http://127.0.0.1:'+server.address().port+req.url
  const headers={...req.headers}
  if(owner)headers['oai-authenticated-user-id']=owner
  if(req.url.startsWith('/signout-with')){owner='';res.writeHead(302,{location:'/phone'});res.end();return}
  if(slow&&req.url==='/api/recordings')await new Promise(r=>setTimeout(r,slow))
  const parts=[];for await(const c of req)parts.push(c)
  const out=await app.fetch(new Request(u,{method:req.method,headers,body:parts.length?Buffer.concat(parts):undefined}),env)
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))
  }catch(e){console.log('server',e.message);res.writeHead(500);res.end()}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const root='http://127.0.0.1:'+server.address().port
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-background-networking']})
 const watch=page=>{
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>{errors.push(e.message);console.log('JS',e.stack?.slice(0,320))})
  page.on('console',c=>{if(c.type()==='error'&&!/ERR_|Failed to load resource/.test(c.text()))console.log('error:',c.text().slice(0,135))})
 }
 try{
 const day=Math.floor((Date.now()/1000+19800)/86400)
 for(const [account,nickname,seconds] of [['test-device','Test one',4320],['other-learner','Another learner',6400]]){
  db.prepare('INSERT INTO study_clock(owner,alias,share_total) VALUES(?,?,1)').run(account,nickname)
  db.prepare('INSERT INTO study_days(owner,day,seconds) VALUES(?,?,?)').run(account,day,seconds)
 }
 const titles=['Vectors · Day 03','Thermal physics','Atomic structure','Differentiation']
 for(const [i,title] of titles.entries()){
  const x={s:[3,1,0,2][i],title,unit:'Unit '+(i+1),lesson:'',t:2340,d:4680,mark:i===0,y:'M7lc1UVf-VE',at:1000,done:i===3,note:i===0?'Resume here <script>throw 1</script>':'',rev:0,id:crypto.randomUUID()}
  let r=await fetch(root+'/api/recordings',{method:'POST',headers:{'Content-Type':'application/json','X-LessonLeaf':'1'},body:JSON.stringify(x)})
  assert.equal(r.status,200)
 }
 for(const [width,height,path] of [[393,852,'/phone'],[1366,820,'/desktop'],[320,568,'/phone/app']]){
  owner='test-device'
  const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<500,isMobile:width<500})
  let page=await ctx.newPage();watch(page)
  const ready=async()=>page.waitForFunction(()=>!!document.querySelector('meta[name=leaf-library]')&&window.eval('typeof ready!=="undefined" && ready'))
  const screen=async(name)=>{await page.waitForTimeout(370);if(process.env.LEAF_SCREENSHOTS)await page.screenshot({path:process.env.LEAF_SCREENSHOTS+'/'+name+width+'.png'})}
  const safe=async(top,btm,side)=>page.evaluate(([t,b,s])=>{
   const css=p=>p.replace(/env\(safe-area-inset-(\w+)(?:,\s*0px)?\)/g,(_,n)=>({top:t,bottom:b,left:s,right:s}[n])+'px')
   const sr=document.querySelector('#deviceReader')?.shadowRoot
   if(sr){const host=sr.host;for(const [key,val]of Object.entries({top:t,btm:b,left:s,right:s}))host.style.setProperty('--'+key,val+'px');return}
   document.getElementById('safeSim')?.remove()
   const style=document.createElement('style');style.id='safeSim'
   style.innerHTML=[...document.querySelectorAll('style')].map(x=>css(x.textContent)).join('\n')
   document.body.append(style)
  },[top,btm,side])
  await page.goto(root+path);await ready()
  await page.waitForFunction(async()=>(await window.eval('deviceStore.read()'))?.rows?.length===4)
  await page.waitForFunction(()=>navigator.serviceWorker.controller)
  const urls=await page.evaluate(async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async k=>(await(await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))).flat()})
  assert.deepEqual(urls,['/library-offline.html'])
  await page.waitForFunction(async()=>(await window.eval('deviceStore.read()'))?.home?.score?.place===2)
  const store=await page.evaluate(async()=>JSON.stringify(await window.eval('deviceStore.read()')))
  assert(!/Another learner|other-learner|Test one|inviteRef/.test(store))
  assert(!store.includes('M7lc1UVf-VE')&&!store.includes('test-device'))
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))
  if(width===393){
   for(const [theme,tone] of [['light','#f5f7f5'],['dark','#0f201d'],['oled','#000000']]){
    const same=await page.evaluate(([theme,tone])=>{
     window.eval("usePrefs({...prefs,theme:'"+theme+"'})")
     const bar=getComputedStyle(document.getElementById('phoneBar'))
     return bar.backgroundColor===getComputedStyle(document.documentElement).backgroundColor&&
      bar.backgroundImage==='none'&&document.querySelector('meta[name=theme-color]').content===tone
    },[theme,tone])
    assert(same,'Matching status area in '+theme)
   }
   console.log('PASS light, dark, OLED header colour matches viewport')
   await safe(59,34,0);await screen('online')
   const tabs=await page.locator('#phoneTabs').boundingBox();assert(tabs.y+tabs.height<=852-34)
   assert((await page.locator('.barTools button').first().boundingBox()).y>=59)
   await page.setViewportSize({width:852,height:393});await safe(0,21,59);await screen('rotate')
   const rail=await page.locator('#phoneTabs').boundingBox();assert(rail.x>=59&&rail.width<=80&&rail.y+rail.height<=393-21)
   await page.setViewportSize({width,height})
  }
  await page.close()
  await ctx.setOffline(true)
  page=await ctx.newPage();watch(page);await page.goto(root+path)
  await page.locator('#deviceReader').waitFor()
  await page.waitForTimeout(690)
  if(width===393)await safe(59,34,0)
  assert(await page.evaluate(()=>{
   const panel=document.querySelector('#deviceReader')
   return getComputedStyle(panel.shadowRoot.querySelector('header')).backgroundColor===getComputedStyle(panel).backgroundColor
  }))
  await screen('offline')
  assert.equal(await page.locator('details').count(),4)
  assert.equal(await page.locator('#recent details').count(),1)
  assert.equal(await page.locator('#overview .tile').count(),4)
  assert.equal(await page.locator('#overview .bars i').count(),7)
  await page.getByRole('button',{name:'Rankings',exact:true}).click()
  assert.match(await page.locator('.score').innerText(),/Your rank/)
  assert.match(await page.locator('.score').innerText(),/#2/)
  assert.match(await page.locator('.score').innerText(),/1h 12 min/)
  if(width===393)await screen('cachedRank')
  await page.getByRole('button',{name:'Back to dashboard'}).click()
  assert.equal(await page.getByRole('button',{name:/Reconnect|Offline syllabus|Browser mode|Open library/}).count(),0)
  assert.equal(await page.getByText('Vectors · Day 03').count(),1)
  await page.getByRole('button',{name:'Notes',exact:true}).click()
  assert.equal(await page.locator('details').count(),1)
  assert.match(await page.locator('.note').innerText(),/Resume here <script>/)
  await page.getByRole('button',{name:'Saved',exact:true}).click()
  assert.match(await page.locator('summary em').innerText(),/39:00/)
  await page.getByRole('button',{name:'Lessons',exact:true}).click()
  assert(await page.locator('details').count()>30)
  await page.getByRole('button',{name:'Home',exact:true}).click()
  await page.getByRole('searchbox').fill('thermal')
  assert.equal(await page.locator('details').count(),1)
  if(width===393){await page.setViewportSize({width:852,height:393});await safe(0,21,59);await screen('offlineR')}
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))
  if(width===393){
   await page.getByRole('button',{name:'Home',exact:true}).click()
   await page.getByRole('button',{name:'Rankings',exact:true}).click()
  }
  await ctx.setOffline(false);await ready()
  if(width===393){
   await page.locator('#studio[open] .scoreStats').waitFor()
   await page.getByRole('button',{name:'Minimize study tools'}).click()
   console.log('PASS only own cached rank, live board resumes automatically')
  }
  await page.waitForFunction(()=>!document.getElementById('deviceReader'))
  slow=1900;await page.reload();await page.locator('#deviceReader').waitFor();await ready();slow=0
  await page.waitForFunction(()=>!document.getElementById('deviceReader'))
  console.log('PASS web, offline cold new page, reconnect, slow response',path)
  if(width===393){
   owner='second-user'
   await page.reload();await ready()
   await page.waitForFunction(async()=>(await window.eval('deviceStore.read()'))?.rows.length===0)
   await ctx.setOffline(true);await page.reload();await page.locator('#deviceReader').waitFor()
   assert.equal(await page.locator('details').count(),0)
   await ctx.setOffline(false);await ready()
   console.log('PASS switch')
  }
  if(width===1366){
   await page.evaluate(()=>window.eval('offlineChoice(document.querySelector(".offlineControl"))'))
   assert(await page.evaluate(()=>window.eval('deviceStore.blocked()')))
   assert(!await page.evaluate(()=>window.eval('deviceStore.active()')))
   await page.evaluate(()=>window.eval('offlineChoice(document.querySelector(".offlineControl"))'))
   assert(await page.evaluate(()=>window.eval('deviceStore.active()')))
   console.log('PASS disable and reenable')
  }
  if(width===320){
   await page.evaluate(()=>window.eval('phoneSettings()'))
   await page.locator('a[href^="/signout-with-chatgpt"]').first().click()
   await page.getByText('Continue with ChatGPT').waitFor()
   assert(!await page.evaluate(()=>localStorage.getItem('lessonleaf.active.v1')))
   await ctx.setOffline(true);await page.reload();await page.locator('#deviceReader').waitFor()
   assert.equal(await page.getByText('Vectors · Day 03').count(),0)
   console.log('PASS logout')
  }
  await ctx.close()
 }
 assert.deepEqual(errors,[])
 }finally{await b.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.log('FAIL',e.stack?.slice(0,590));process.exitCode=1})
