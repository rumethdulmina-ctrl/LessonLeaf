const status=document.getElementById('status')
const show=(message,pending=false)=>{
 status.toggleAttribute('data-pending',pending)
 status.textContent=message
}
async function load(url,options={}){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),18000)
 try{
  const response=await fetch(url,{...options,cache:'no-store',redirect:'error',signal:controller.signal})
  const text=await response.text()
  return {response,text}
 }catch{throw Error('The connection was interrupted. Check your signal and retry.')}
 finally{clearTimeout(timeout)}
}
async function start(token,logout,account){
 const isSample=new URLSearchParams(location.search).has('demo')
 const auth=async force=>({Authorization:'Bearer '+await token(force)})
 let session={scope:'sample'}
 if(!isSample){
  const settings=new URLSearchParams(location.search).get('setup')==='1'
  const url=settings?'/api/session?setup=1':'/api/session'
  show('Checking your private library…',true)
  let {response,text}=await load(url,{headers:await auth(false)})
  if(response.status===401){
   show('Refreshing your Google sign-in…',true)
   ;({response,text}=await load(url,{headers:await auth(true)}))
  }
  if(!response.headers.get('content-type')?.includes('application/json')){
   throw Error('Could not reach the private library (HTTP '+response.status+'). Reload the app and try again.')
  }
  try{session=JSON.parse(text)}catch{throw Error('The library response was interrupted. Please retry.')}
  if(response.status===401)throw Error('Google sign-in expired. Choose your account again.')
  if(!response.ok)throw Error(session.message||'Could not open the beta.')
  if(!/^[a-f0-9]{64}$/.test(session.scope))throw Error('Invalid test session.')
  show('')
  if(session.setup)return setupLibrary(session,logout)
  try{sessionStorage.removeItem('betaCheck')}catch{}
 }
 const layout=location.pathname.startsWith('/phone')||['/','/app','/app/'].includes(location.pathname)&&matchMedia('(max-width:760px), (max-height:500px) and (pointer:coarse)').matches?'phone':'desktop'
 const {response:html,text:markup}=await load('/assets/'+layout+'.html')
 if(!html.ok||!markup.includes('<style>'))throw Error('The dashboard could not load. Please retry.')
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
 document.body.innerHTML=markup
 document.getElementById('gateCSS').remove()
 const script=document.createElement('script')
 script.src='/assets/'+layout+'.js'
 script.onerror=()=>location.replace('/library-offline.html')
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
  ({
   service:'Google sign-in worked. Firebase denied access to the Firestore service. The project owner should check that Firestore is enabled for this project.',
   database:'Google sign-in worked. The default Firestore database could not be found. The project owner needs to check the database.',
   account:'Google sign-in worked. Firestore hasn’t granted this account access. Try a different Google account or contact the project owner.',
   privacy:'Google sign-in worked. The app paused sync because it couldn’t confirm your library is private. The project owner should check the Firestore rules.'
  }[session.issue]||'Google sign-in worked. Your library is unavailable. Try again or choose another account.')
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
 by('ownerGuide').hidden=!showGuide
 if(!session.connected&&by('originalLink')){
  const access=by('originalLink')
  access.textContent='Open my original library'
  by('choices').prepend(access)
 }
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
 by('switchUser').onclick=async()=>{
  try{await logout();location.reload()}catch{show('Could not switch accounts. Please try again.')}
 }
 by('check').onclick=()=>{
  if(!session.connected)try{sessionStorage.setItem('betaCheck',session.scope)}catch{}
  const url=new URL(location.href)
  url.searchParams.delete('setup')
  location.replace(url.href)
 }
 let checked=false
 try{checked=sessionStorage.getItem('betaCheck')===session.scope}catch{}
 if(checked){
  try{sessionStorage.removeItem('betaCheck')}catch{}
  show('Still waiting for private access. Please retry in a minute.')
 }
}
