// Match only the exact Mach-O UUID in the report. Offsets are relative to the
// executable image, not process addresses. The last group ends at __text's end.
const leafBuilds={
 '4c4c447355553144a184760bbfbe2161':['0.5.0',0x716c,[[0x4000,'Select scene'],[0x40b8,'Window state'],[0x40d4,'Launch window'],[0x427c,'Open library'],[0x428c,'Offline syllabus'],[0x429c,'Browser mode'],[0x43b0,'Recovery screen'],[0x4b54,'Release views'],[0x4c80,'Theme'],[0x4cec,'Phone layout'],[0x5bbc,'Tab setup'],[0x5c74,'Refresh'],[0x5d14,'Document check'],[0x5db0,'Tab selection'],[0x5ff4,'Page state'],[0x6550,'External link'],[0x6624,'Start navigation'],[0x66a0,'Commit navigation'],[0x66e8,'Load resources'],[0x68f0,'Offline file'],[0x69f8,'Resource callback'],[0x6adc,'Navigation policy'],[0x6f0c,'Site check'],[0x6fbc,'Navigation failure'],[0x708c,'WebKit termination'],[0x70e4,'Disconnect'],[0x7114,'App main']]],
 cb14d1783a2335b69830a5cb13df9168:['0.3',0x2f98,[[0x1c08,'Library view'],[0x2304,'Library home'],[0x23b8,'Reload'],[0x246c,'Open Safari'],[0x2520,'Browser navigation'],[0x2604,'Navigation policy'],[0x2a28,'Browser event'],[0x2c80,'Browser state'],[0x2cb8,'Window setup'],[0x2e54,'Window state'],[0x2e8c,'App main']]],
 '4c4c441755553144a12d849201985403':['0.3.1',0x5bfc,[[0x4000,'Library view'],[0x4690,'Library home'],[0x4744,'Reload'],[0x47f8,'Open Safari'],[0x48ac,'Browser navigation'],[0x4990,'Navigation policy'],[0x4db4,'Browser event'],[0x500c,'Browser state'],[0x5044,'Ready screen'],[0x5890,'Open library'],[0x58f8,'Open Safari'],[0x59ac,'Window setup'],[0x5b48,'Window state'],[0x5b80,'App main']]],
 '4c4c44ec55553144a13fcc0bf5848f13':['0.3.2',0x4b74,[[0x4000,'Scene selection'],[0x40b8,'Read window'],[0x40c4,'Set window'],[0x40d4,'Window setup'],[0x4894,'Label setup'],[0x4940,'In-app Safari'],[0x4a54,'Open Safari'],[0x4b0c,'Scene disconnect'],[0x4b1c,'App main']]]
}
function crashSummary(raw){
 const str=raw.trim()
 let meta={},r
 try{r=JSON.parse(str)}
 catch{
  const split=str.indexOf('\n')
  if(split<0)throw Error()
  meta=JSON.parse(str.slice(0,split))
  r=JSON.parse(str.slice(split+1))
 }
 const appNames=[r.procName,meta.app_name,meta.name]
 if(!appNames.some(n=>n==='LessonLeaf')&&!/^app\.lessonleaf\.study\.iphone(?:\.|$)/.test(r.bundleInfo?.CFBundleIdentifier||''))throw Error()
 if(!r.exception&&!r.termination)throw Error()
 const part=r.termination||{}
 const thread=r.threads?.[r.faultingThread]||r.threads?.find(t=>t?.triggered)
 const frames=[...(r.lastExceptionBacktrace||[]),...(thread?.frames||[])]
 let location='',version=''
 for(const f of frames){
  const image=r.usedImages?.[f.imageIndex]
  if(!image||image.name!=='LessonLeaf'||!Number.isSafeInteger(f.imageOffset))continue
  const uuid=String(image.uuid).toLowerCase().replaceAll('-','')
  if(!Object.hasOwn(leafBuilds,uuid))continue
  const [v,end,map]=leafBuilds[uuid]
  version=v
  const match=map.filter(([start])=>start<=f.imageOffset&&f.imageOffset<end).pop()
  if(match){location=match[1]+' + '+(f.imageOffset-match[0]);break}
 }
 const v=r.bundleInfo?.CFBundleShortVersionString||meta.app_version
 if(version==='0.5.0'&&v==='0.5.1')version=v
 if(!version&&['0.3','0.3.1','0.3.2','0.5.0','0.5.1'].includes(v))version=v
 // Only known categories and numeric codes enter the copyable summary.
 const groups=['DYLD','CODESIGNING','SIGNAL','FRONTBOARD','SPRINGBOARD','RUNNINGBOARD','TCC','WATCHDOG','JETSAM','LIBSYSTEM','GUARD','ASSERTIOND','FAULT','WEBKIT','CAROUSEL']
 const kinds=['EXC_BAD_ACCESS','EXC_CRASH','EXC_BREAKPOINT','EXC_BAD_INSTRUCTION','EXC_RESOURCE','EXC_GUARD','EXC_SOFTWARE','EXC_ARITHMETIC']
 const ns=groups.includes(part.namespace)?part.namespace:''
 const type=kinds.includes(r.exception?.type)?r.exception.type:''
 const code=Number.isSafeInteger(part.code)?part.code:null
 const signal=['SIGABRT','SIGKILL','SIGSEGV','SIGBUS','SIGILL','SIGTRAP','SIGTERM'].includes(r.exception?.signal)?r.exception.signal:''
 const bits=['LessonLeaf',version,type,signal,ns,code===null?'':'code '+code,location?'App frame '+location:''].filter(Boolean)
 let advice='The report does not establish the cause. Share just this summary here in ChatGPT so we can narrow it down.'
 if(ns==='CODESIGNING')advice='iOS reported a code signing problem. Use the original download and sign it again with the current Sideloadly and the same Apple Account.'
 else if(ns==='DYLD')advice='The iOS loader reported a problem starting the app. Share the summary and any “Library not loaded” or “Symbol not found” line from the report.'
 else if(code===0x8badf00d||ns==='WATCHDOG')advice='iOS stopped the app after a timeout. Share the summary and the last screen you saw.'
 else if(ns==='TCC')advice='iOS stopped a privacy-sensitive operation. Share the summary and the name of the permission if listed.'
 else if(type==='EXC_BAD_ACCESS')advice='The report shows a memory access fault. Share the summary to help locate it.'
 return {summary:bits.join(' · '),advice}
}
function showReportTool(){
 const id=k=>document.getElementById(k)
 const picker=id('reportInput'),links=id('reportHelp')
 function checkAnchor(){if(location.hash==='#reportHelp')links.open=true}
 checkAnchor()
 window.addEventListener('hashchange',checkAnchor)
 picker.onchange=async()=>{
  const file=picker.files?.[0]
  id('copySummary').hidden=true
  id('summary').textContent=''
  id('advice').textContent=''
  id('copySummary').textContent='Copy summary'
  if(!file)return
  picker.value=''
  if(file.size>12*1024*1024){id('advice').textContent='Choose a single LessonLeaf .ips file smaller than 12 MB.';return}
  picker.disabled=true
  try{
   const {summary,advice}=crashSummary(await file.text())
   id('summary').textContent=summary
   id('advice').textContent=advice
   id('copySummary').hidden=false
  }catch{
   id('advice').textContent='Choose the original LessonLeaf .ips report saved from Analytics Data. This file could not be read as a LessonLeaf crash.'
  }finally{picker.disabled=false}
 }
 id('copySummary').onclick=async()=>{
  try{await navigator.clipboard.writeText(id('summary').textContent);id('copySummary').textContent='Copied'}
  catch{getSelection().selectAllChildren(id('summary'));id('copySummary').textContent='Select Copy'}
 }
}
showReportTool()
