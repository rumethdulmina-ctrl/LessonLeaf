// Exercise both built mobile bundles with a synthetic library and pointer geometry.
// This is a DOM interaction test. No browser, remote data or physical phone is used.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {JSDOM,VirtualConsole} from 'jsdom'
import worker from './Main/dist/server/index.js'
const get=f=>read(f,'utf8')
const site='https://synthetic.example.test'
const pause=n=>new Promise(resolve=>setTimeout(resolve,n))
for(const [variant,legacy] of [['Main',false],['Main',true],['Beta',false],['Beta',true]]){
 const messages=[]
 const version=JSON.parse(get(variant+'/releases.json'))[0].version
 const html=variant==='Main'?await (await worker.fetch(new Request(site+'/phone?demo=1',{headers:{'oai-authenticated-user-id':'synthetic'}}),{})).text():
  '<html><body>'+get('Beta/dist/assets/phone.html')+'<script>'+get('Beta/dist/assets/phone.js')+'</script></body></html>'
 const issues=[],log=new VirtualConsole()
 let vertical=false
 log.on('jsdomError',e=>issues.push(e.message.slice(0,180)))
 const {window:w}=new JSDOM(html,{runScripts:'dangerously',url:site+'/phone?demo=1',pretendToBeVisual:true,virtualConsole:log,beforeParse(w){
  if(legacy)w.webkit={messageHandlers:{leafTabs:{postMessage:value=>messages.push(value)}}}
  w.matchMedia=()=>({matches:false})
  if(variant==='Beta')w.leafSession={name:'Sample',personal:false}
  w.localStorage.setItem('lessonleaf-tools',version)
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{}
  w.HTMLDialogElement.prototype.showModal=w.HTMLDialogElement.prototype.show=function(){this.setAttribute('open','')}
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))}
  w.HTMLElement.prototype.getBoundingClientRect=function(){
   const side=vertical&&this.id==='phoneTabs',h=side?320:61,x=side?64:350
   return {left:0,top:0,right:x,bottom:h,width:x,height:h}
  }
  w.fetch=async()=>new Response('',{status:404})
 }})
 const q=s=>w.document.querySelector(s)
 const button=i=>q('#phoneTabs [data-slot="'+i+'"]')
 const event=(b,t,x,y=30)=>b.dispatchEvent(new w.MouseEvent('pointer'+t,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y}))
 const active=()=>q('#phoneTabs [aria-current="page"]').textContent.trim()
 const settings=()=>{q('[aria-label="Library settings"]').click();q('.lookButton').click()}
 try{
  await pause(40);assert.deepEqual(issues,[])
  assert(!q('.liquidDock'))
  if(legacy){
   assert(q('#phoneTabs').hidden)
   assert.match(messages.at(-1),/^(dark|light)0$/)
  }
  w.innerWidth=375;w.innerHeight=667
  const doc=w.document.documentElement
  const rotate=side=>q('[data-tablet-side="'+side+'"]').click()
  const resize=(width,height)=>{w.innerWidth=width;w.innerHeight=height;w.dispatchEvent(new w.Event('resize'))}
  q('[aria-label="Library settings"]').click()
  rotate('left')
  assert.equal(doc.dataset.tablet,'left')
  assert.equal(doc.style.getPropertyValue('--leaf-w'),'667px')
  assert.equal(doc.style.getPropertyValue('--leaf-h'),'375px')
  assert.equal(w.localStorage.getItem('leaf.tablet.v1'),'left')
  assert.equal(q('.tabletOptions [aria-pressed=true]').textContent,'Turn left')
  assert(!q('#phoneTabs').hidden)
  rotate('right')
  assert.equal(doc.style.getPropertyValue('--leaf-spin'),'-90deg')
  resize(667,375)
  assert.equal(doc.dataset.tablet,undefined,'Do not turn a native landscape screen twice')
  resize(375,667)
  assert.equal(doc.dataset.tablet,'right')
  q('#box .mini').click();await pause(16)
  assert(!q('#tabletOff').hidden)
  q('#tabletOff').click()
  assert.equal(doc.dataset.tablet,undefined)
  assert.equal(w.localStorage.getItem('leaf.tablet.v1'),'auto')
  assert.equal(q('#phoneTabs').hidden,legacy)
  settings()
  for(const theme of ['dark','oled','light']){
   q('[data-tone='+theme+']').click()
   q('#lensToggle').click()
   assert.equal(q('#lensToggle').getAttribute('aria-checked'),'true')
   assert(!q('.lensSample').hidden)
   q('#sampleDock [data-slot="3"]').click()
   assert.equal(q('#sampleDock [aria-pressed=true]').textContent.trim(),'Notes')
   if(!legacy)assert.equal(active(),'Home')
   q('#lensToggle').click()
  }
  q('#lensToggle').click()
  q('#box .mini').click()
  assert(!q('#phoneTabs.liquidDock'))
  settings();q('#lensToggle').click();q('[data-tone=oled]').click()
  q('#looks [type=submit]').click();await pause(25)
  assert.deepEqual(issues,[])
  assert.equal(w.document.body.dataset.oled,'yes')
  assert(!q('#phoneTabs').hidden)
  assert(!w.document.body.classList.contains('inApp'))
  if(legacy){
   assert.equal(messages.at(-1),'sheet')
   assert(messages.includes('dark0'))
   messages.length=0
  }
  assert.equal(w.document.querySelectorAll('#phoneTabs button').length,5)
  assert(q('#phoneTabs .lensGlass[aria-hidden=true]'))
  event(button(0),'down',35);event(button(0),'move',145)
  assert(q('#phoneTabs.held'));assert.equal(active(),'Home')
  assert.equal(q('#phoneTabs .lensGlass').style.getPropertyValue('--at'),'145.00px')
  event(button(0),'cancel',145)
  assert(!q('#phoneTabs.held'));assert.equal(active(),'Home')
  event(button(0),'down',35);event(button(0),'move',230);event(button(0),'up',250)
  button(0).dispatchEvent(new w.MouseEvent('click',{bubbles:true,detail:1}))
  assert.equal(active(),'Notes')
  await pause(370)
  assert.equal(q('#phoneTabs .lensGlass').style.getPropertyValue('--at'),'245.00px')
  button(1).click();assert.equal(active(),'Lessons')
  event(button(1),'down',105);event(button(1),'up',260,185)
  assert.equal(active(),'Lessons')
  vertical=true;w.dispatchEvent(new w.Event('resize'))
  assert(q('#phoneTabs.upright'))
  event(button(1),'down',30,96);event(button(1),'up',30,281)
  assert.equal(active(),'Saved')
  button(0).click()
  if(legacy)assert(messages.length && messages.every(v=>v==='sheet'))
  // The logical left rail is physically horizontal on a portrait screen.
  vertical=false
  for(const side of ['left','right']){
   q('[aria-label="Library settings"]').click();rotate(side)
   q('#box .mini').click();await pause(20)
   assert(q('#phoneTabs.upright'))
   const x=i=>side==='left'?350-i:i
   event(button(0),'down',x(35));event(button(0),'up',x(309))
   assert.equal(active(),'Saved')
   button(0).click();q('#tabletOff').click()
   assert.equal(active(),'Home')
  }
  settings();q('#resetLook').click()
  assert.equal(q('#lensToggle').getAttribute('aria-checked'),'false')
  q('#looks [type=submit]').click();await pause(15)
  assert(!q('#phoneTabs.liquidDock'))
  if(legacy){
   assert(q('#phoneTabs').hidden)
   assert(w.document.body.classList.contains('inApp'))
   assert.match(messages.at(-1),/^(dark|light)0$/)
  }else assert.equal(active(),'Home')
  assert.deepEqual(issues,[])
  console.log('PASS',variant,legacy?'iOS bridge':'web',version,'light, dark, OLED, opt-in, preview, cancel, drag, snap, orientation, sensor-free tablet controls, rotated drag, keyboard click and reset')
 }finally{w.close()}
}
