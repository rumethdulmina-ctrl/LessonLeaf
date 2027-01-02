// Settings are allow-listed in the shared model. Only a validated hex colour
// is written to the custom CSS properties.
const palette={green:'#086b58',blue:'#225eae',purple:'#7044af',rose:'#aa365b',amber:'#995018',slate:'#3a4b5f'}
const looks={
 Meadow:{accent:'green',typeface:'dm',corners:'soft',surface:'glass',theme:'light'},
 Ink:{accent:'slate',typeface:'system',corners:'square',surface:'plain',theme:'light'},
 Dusk:{accent:'purple',typeface:'dm',corners:'round',surface:'glass',theme:'dark'},
 Paper:{accent:'amber',typeface:'serif',corners:'soft',surface:'plain',theme:'light'}
}
function accentColor(p){
 const c=palette[p.accent]||(/^#[a-f0-9]{6}$/i.test(p.custom)?p.custom:palette.green)
 let [r,g,b]=c.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16))
 const luminance=()=>[r,g,b].reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*(v/255<=.04045?v/3294.6:((v/255+.055)/1.055)**2.4),0)
 while(luminance()>.175)[r,g,b]=[r,g,b].map(x=>Math.floor(.94*x))
 return 'rgb('+[r,g,b].join(',')+')'
}
function setAppearance(p){
 const b=document.body
 for(const k of ['typeface','corners','surface','motion'])b.dataset[k]=p[k]||initialSettings[k]
 const black=p.theme==='oled',dark=black||p.theme==='dark'
 b.dataset.theme=dark?'dark':'light'
 b.dataset.oled=black?'yes':'no'
 if(!b.style?.setProperty)return
 const fill=accentColor(p)
 const raw=p.accent==='custom'&&/^#[a-f0-9]{6}$/i.test(p.custom)?p.custom:palette[p.accent]||palette.green
 b.style.setProperty('--rawAccent',raw)
 b.style.setProperty('--litAccent','color-mix(in srgb,'+raw+',white 55%)')
 b.style.setProperty('--button',fill)
 b.style.setProperty('--green',dark?'var(--litAccent)':fill)
 b.style.setProperty('--soft','color-mix(in srgb,var(--green) 13%,var(--panel))')
 b.style.setProperty('--ice','color-mix(in srgb,var(--green) 16%,var(--paper))')
 const chrome=phoneClient?(black&&!window.webkit?.messageHandlers?.leafTabs?'#000000':dark?'#0f201d':'#f5f7f5'):(black?'#000000':dark?'#0b121c':'#f4f8f8')
 if(phoneClient){
  b.style.setProperty('--leafChrome',chrome)
  if(document.documentElement?.style)document.documentElement.style.backgroundColor=chrome
 }
 document.querySelector?.('meta[name=theme-color]')?.setAttribute('content',chrome)
 document.documentElement.style.colorScheme=dark?'dark':'light'
 if(!demo&&p===saved.current&&ready)rememberBlack(black)
}
function rememberBlack(black){
 try{localStorage.setItem('leaf-oled-'+libraryScope,black?'1':'0')}catch{}
}
function launchAppearance(){
 try{
  if(!demo&&libraryScope&&localStorage.getItem('leaf-oled-'+libraryScope)==='1'&&$('launch'))$('launch').dataset.oled='yes'
 }catch{}
}
function appearanceButton(){
 return '<button class="switch lookButton" onclick="appearance()">'+icon('sliders-horizontal',18)+(phoneClient&&!offlinePhone?' Appearance · Liquid Glass':' Appearance')+'</button>'
}
function appearance(){
 if(!ready||writing)return
 menu(false)
 // Reuse an open settings dialog so its queued close event cannot cancel the preview.
 const original={...initialSettings,...prefs}
 let draft={...original},accepted=false
 const labels={typeface:['DM Sans','System','Serif','Mono'],corners:['Soft','Square','Pill'],surface:['Glass','Minimal'],density:['Relaxed','Compact'],text:['Normal','Larger'],motion:['Smooth','Reduced'],completed:['Show','Hide'],charts:['Show','Hide'],expand:['Automatic','All lessons']}
 const grid=Object.keys(labels).map(k=>'<label>'+settingNames[k]+'<select name="'+k+'">'+choices[k].map((v,i)=>'<option value="'+v+'">'+labels[k][i]+'</option>').join('')+'</select></label>').join('')
 box.className='lookPanel'
 box.innerHTML=topbar('Appearance')+`<form id="looks">
 <div class="tonePicker" role="group" aria-label="Theme">
  <button type="button" data-tone="light"><span></span>Light</button>
  <button type="button" data-tone="dark"><span></span>Dark</button>
  <button type="button" data-tone="oled"><span></span>OLED Black</button>
 </div>
 <div class="lookPreview"><div><small>CHEMISTRY · UNIT 03</small><h3>Redox equations</h3><span>Resume at 09:48</span></div><b>${icon('play',18,true)} Play</b></div>
 <div class="looksRow">${Object.keys(looks).map(name=>'<button type="button" data-look="'+name+'">'+name+'</button>').join('')}</div>
 <div class="colorLine"><strong>Accent</strong><div>${Object.entries(palette).map(([name,c])=>'<button type="button" data-color="'+name+'" aria-label="'+name+'" style="--dot:'+c+'">'+icon('check',15)+'</button>').join('')}
 <label title="Custom colour"><input type="color" name="custom" aria-label="Custom accent"></label></div></div>
 <div class="lookGrid">${grid}</div>
 <div role="alert" id="lookError"></div>
 <div class="lookFoot"><button type="button" id="resetLook">Reset</button><button class="primary" type="submit">${icon('check',17)} Save appearance</button></div></form>`
 const form=$('looks')
 const lens=phoneClient&&!offlinePhone?setupLensChoice(form,draft,()=>paint()):null
 function paint(reset=false){
  lens?.update(reset)
  for(const key of [...Object.keys(labels),'custom'])form.elements[key].value=draft[key]
  for(const btn of form.querySelectorAll('[data-tone]'))btn.setAttribute('aria-pressed',btn.dataset.tone===draft.theme)
  form.elements.custom.parentElement.dataset.active=draft.accent==='custom'?'yes':'no'
  for(const btn of form.querySelectorAll('[data-color]'))btn.setAttribute('aria-pressed',btn.dataset.color===draft.accent)
  for(const btn of form.querySelectorAll('[data-look]'))btn.setAttribute('aria-pressed',Object.entries(looks[btn.dataset.look]).every(([key,value])=>draft[key]===value))
  usePrefs(draft)
 }
 form.oninput=e=>{
  const k=e.target.name
  if(k==='custom'){draft.accent='custom';draft.custom=e.target.value}
  else if(Object.hasOwn(labels,k))draft[k]=e.target.value
  paint()
 }
 form.onclick=e=>{
  const b=e.target.closest('button')
  if(!b||writing)return
  if(b.dataset.tone)draft.theme=b.dataset.tone
  else if(b.dataset.look)Object.assign(draft,looks[b.dataset.look])
  else if(b.dataset.color)draft.accent=b.dataset.color
  else if(b.id==='resetLook')Object.assign(draft,initialSettings,{first:original.first})
  else return
  paint(b.id==='resetLook')
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(writing||!validSettings(draft))return
  const settings={...draft}
  ++serial;writing++
  const btn=form.querySelector('button[type=submit]')
  btn.disabled=true
  try{
   saved=demo?{rev:saved.rev+1,current:settings,previous:original,undo:true}:(await request({settings,rev:saved.rev,undo:false},'/api/preferences')).preferences
   const stored=lens?.save()!==false
   accepted=true;usePrefs(saved.current);cacheLibrary();prepared=false;opened.clear();box.close();render()
   say(demo?'Preview updated':stored?'Appearance saved':'Tab style is temporary. Device storage is unavailable.')
  }catch(e){$('lookError').textContent=e.message||'Please try again.'}
  finally{writing--;btn.disabled=false}
 }
 box.addEventListener('close',()=>{if(!accepted){usePrefs(original);if(phoneClient)nativeState()}},{once:true})
 paint();if(!box.open)box.showModal();box.scrollTop=0
}
let pendingShortcut=new URLSearchParams(location.search).get('action')
function launchShortcut(){
 if(!pendingShortcut||!ready||box.open||finderOpen)return
 const action=pendingShortcut
 pendingShortcut=''
 if(action==='copy'){
  if(!window.leafGoogle?.bridge||demo)return
  const clean=new URL(location.href)
  clean.searchParams.delete('action')
  history.replaceState(history.state,'',clean)
  // This shortcut only previews a transfer. The user still chooses the account
  // during sign-in and confirms the matching destination before any write.
  googleCopy()
  return
 }
 if(!['add','find','resume','focus','appearance'].includes(action))return
 const url=new URL(location.href)
 url.searchParams.delete('action')
 history.replaceState(null,'',url)
 if(action==='add')edit()
 if(action==='find')openFinder()
 if(action==='appearance')appearance()
 if(action==='resume'){
  const playable=db.filter(x=>x.y&&!x.done)
  const next=playable.filter(x=>x.t).sort((a,b)=>b.at-a.at)[0]||playable[0]
  if(next)watch(next.id)
  else openFinder()
 }
 if(action==='focus'){
  if(window.leafStudy)window.leafStudy('focus')
  else {openAfterDownload='focus';downloadTools(false)}
 }
}
