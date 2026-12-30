const status=document.getElementById('status')
const show=message=>{status.textContent=message}
async function start(token,logout,account){
 const isSample=new URLSearchParams(location.search).has('demo')
 const auth=async force=>({Authorization:'Bearer '+await token(force)})
 let session={scope:'sample'}
 if(!isSample){
  const settings=new URLSearchParams(location.search).get('setup')==='1'
  const response=await fetch(settings?'/api/session?setup=1':'/api/session',{headers:await auth(false),cache:'no-store',redirect:'error'})
  if(!response.headers.get('content-type')?.includes('application/json')){
   throw Error('Could not reach the private library (HTTP '+response.status+'). Reload the app and try again.')
  }
  session=await response.json()
  if(!response.ok)throw Error(session.message||'Could not open the beta.')
  if(!/^[a-f0-9]{64}$/.test(session.scope))throw Error('Invalid test session.')
  if(session.setup)return setupLibrary(session,logout)
  sessionStorage.removeItem('betaCheck')
 }
 const layout=location.pathname.startsWith('/phone')||['/','/app','/app/'].includes(location.pathname)&&matchMedia('(max-width:760px), (max-height:500px) and (pointer:coarse)').matches?'phone':'desktop'
 const html=await fetch('/assets/'+layout+'.html',{cache:'no-store'})
 if(!html.ok)throw Error('The dashboard could not load. Please retry.')
 async function authorized(url,options={}){
  if(isSample)throw Error('Open your test account to save changes.')
  const dest=new URL(url,location.origin)
  if(dest.origin!==location.origin||!dest.pathname.startsWith('/api/'))throw Error('Invalid destination.')
  const send=async refresh=>fetch(dest,{...options,redirect:'error',headers:{...options.headers,...await auth(refresh)}})
  let result=await send(false)
  if(result.status===401)result=await send(true)
  if(result.status===401){await logout();location.replace('/'+layout)}
  return result
 }
 if(!isSample&&new URLSearchParams(location.search).get('transfer')==='1'){
  const {transferPanel}=await import('/transfer.js')
  return transferPanel({account,scope:session.scope,authorized,logout})
 }
 window.leafSession={personal:session.personal===true,name:window.testProfile,fetch:authorized,signOut:async()=>{await logout();location.replace('/'+layout)}}
 for(const [name,content] of [['leaf-google',session.clientId||''],['leaf-library',session.scope]]){
  const meta=document.createElement('meta');meta.name=name;meta.content=content;document.head.append(meta)
 }
 document.body.innerHTML=await html.text()
 document.getElementById('gateCSS').remove()
 const script=document.createElement('script')
 script.src='/assets/'+layout+'.js'
 script.onerror=()=>{document.getElementById('loadingText').textContent='Check your connection and try again.';document.getElementById('launchRetry').hidden=false}
 document.body.append(script)
}
try{
 if(new URLSearchParams(location.search).has('demo'))await start(null,async()=>{})
 else await (await import('/auth.js')).connect(start,show)
}catch(e){show(e.message||'Please check your connection.');const b=document.getElementById('google');if(b){b.textContent='Retry connection';b.disabled=false;b.onclick=()=>location.reload()}}

function setupLibrary(session,logout){
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(session.projectId)||!session.rules)throw Error('Check the Firebase project.')
 const by=id=>document.getElementById(id)
 by('gate').classList.add('setup')
 by('welcome').textContent='Signed in with Google'
 by('intro').textContent=session.connected?
  'Your library is connected. '+(session.community?'Chat and optional rankings are enabled.':'Single-account access is enabled.') :
  'Storage isn’t ready for this account. You can still try the sample library or sign in with another account.'
 const url='https://console.firebase.google.com/project/'+session.projectId+'/firestore'
 const showGuide=new URLSearchParams(location.search).get('setup')==='1'
 by('choices').innerHTML=`<details id="ownerGuide" ${showGuide?'open':''}><summary>Firebase project owner setup</summary><ol>
 <li><a href="${url}" target="_blank" rel="noopener noreferrer">Open Cloud Firestore ↗</a>
 <p>Use only the <b>${session.projectId}</b> beta. If you need a database, choose Standard edition, (default) and Production mode.</p></li>
 <li><label for="ruleChoice"><b>Choose who can use this beta</b></label>
 <select id="ruleChoice">
 <option value="single">Only this Google account</option>
 ${session.communityRules?'<option value="community">Separate student accounts</option>':''}
 </select>
 <p id="ruleInfo" role="status"></p>
 <p>Review the rules. In this dedicated beta, save a copy of your current Firestore rules, then paste the selected rules in <strong>Rules</strong> and click <strong>Publish</strong>. Changing this menu alone has no effect.</p>
 <button id="copyRules">Copy rules</button>
 <details id="review"><summary>View rules</summary><textarea id="rules" aria-label="Firestore rules" readonly rows="8" spellcheck="false"></textarea></details></li></ol></details>
 <button id="check">${session.connected?'Open library':'Check connection'}</button>
 <button id="switchUser">Use another Google account</button>`
 const choice=by('ruleChoice')
 if(session.community&&session.communityRules)choice.value='community'
 choice.onchange=()=>{
  const shared=choice.value==='community'
  by('rules').value=shared?session.communityRules:session.rules
  by('ruleInfo').textContent=shared?
   'Anyone with a verified Google account can create a private library. Students can opt in to rankings and accept chat requests. These features use your Firebase quota.':
   'Only the Google account signed in here can use storage. Other users lose access under these rules. Chat and shared rankings are off.'
  by('copyRules').textContent=shared?'Copy student rules':'Copy private rules'
 }
 choice.onchange()
 by('copyRules').onclick=async()=>{
  const selected=by('rules').value
  try{
   await navigator.clipboard.writeText(selected)
   if(selected===by('rules').value)by('copyRules').textContent='Copied ✓'
  }catch{
   by('review').open=true
   by('rules').select()
   show('Copy the selected rules and paste them into the Firebase Rules tab.')
  }
 }
 by('switchUser').onclick=async()=>{await logout();location.reload()}
 by('check').onclick=()=>{
  if(!session.connected)sessionStorage.setItem('betaCheck',session.scope)
  const url=new URL(location.href)
  url.searchParams.delete('setup')
  location.replace(url.href)
 }
 if(sessionStorage.getItem('betaCheck')===session.scope){
  sessionStorage.removeItem('betaCheck')
  show('Waiting for private access. Check the Google account and published rules, then try again in a minute.')
 }
}
