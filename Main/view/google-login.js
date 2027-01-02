;(async()=>{
 const el=id=>document.getElementById(id)
 const button=el('startGoogle'),notice=el('leafStatus'),choices=el('googleOptions'),original=el('original')
 const switcher=el('switchAccount'),retry=el('again'),pair=el('pair'),create=el('create'),steps=el('instructions')
 const host='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
 const approved='https://lessonleaf-google-beta.netlify.app'
 const bridge=location.origin===approved
 const marker=bridge?'lessonleaf.original.google.v1':'lessonleaf.google.v1'
 const mobile=location.pathname.includes('/phone')||(!location.pathname.endsWith('/desktop')&&matchMedia('(max-width:760px), (max-height:500px) and (pointer:coarse)').matches)
 const layout=mobile?'/phone':'/desktop'
 const useApproved=()=>{
  const next=new URL('/original'+layout,approved)
  const params=new URLSearchParams(location.search)
  for(const key of ['topic','classVideo','video','action','folder'])if(params.has(key))next.searchParams.set(key,params.get(key))
  if(params.get('google')==='1')location.replace(next.href)
  button.hidden=false;button.disabled=false
  button.onclick=()=>location.assign(next.href)
  notice.textContent='Google sign-in opens on LessonLeaf’s Netlify site. Your library stays here.'
 }
 if(bridge){
  original.hidden=true
  el('account').textContent='Open a linked library, or approve a copy to your Google library.'
  const recovery=document.createElement('a')
  recovery.href=host+layout+'?legacy=1'
  recovery.target='_blank';recovery.rel='noopener noreferrer'
  recovery.textContent='Open the old app to approve'
  steps.appendChild(recovery)
 }
 const forget=()=>{try{localStorage.removeItem(marker);if(bridge)return;localStorage.removeItem('lessonleaf.active.v1');indexedDB.deleteDatabase('LessonLeaf-Device');sessionStorage.removeItem('leaf.timer.v1');sessionStorage.removeItem('leafView')}catch{}}
 const remember=()=>{try{localStorage.setItem(marker,'1')}catch{}}
 const retryWith=fn=>{retry.hidden=false;retry.onclick=fn}
 const busy=on=>{for(const b of [button,pair,create])b.disabled=on;retry.hidden=true}
 const reset=()=>location.replace(location.pathname+(!bridge&&new URLSearchParams(location.search).get('legacy')==='1'?'?legacy=1':''))
 // Embedded native browsers cannot run Google's OAuth popup.
 if(window.webkit?.messageHandlers?.leafDevice||window.webkit?.messageHandlers?.leafTabs){
  button.hidden=false;button.disabled=false
  button.onclick=()=>window.open(approved+'/original'+layout,'_blank','noopener')
  notice.textContent='Google sign-in opens in your browser.'
  return
 }
 if(window!==window.top){
  button.disabled=false
  button.onclick=()=>window.open(location.href,'_blank','noopener')
  return
 }
 let auth,sdk,provider,user,leaving=false,active=false,timer
 function failure(err){
  busy(false)
  const reason=({
   'auth/unauthorized-domain':'The site owner needs to add '+location.hostname+' in Firebase Authentication → Authorised domains.',
   'auth/popup-blocked':'Open LessonLeaf in Safari or Chrome and allow the Google sign-in window.',
   'auth/popup-closed-by-user':'Sign-in closed. Choose your Google account again to continue.',
   'auth/web-storage-unsupported':'Allow website storage and open LessonLeaf in Safari or Chrome.',
   'auth/network-request-failed':'Check your internet connection and try again.'
  })[err.code]
  notice.textContent=reason||err.display||'Couldn’t reach Google sign-in. Please try again.'
  if(err.reauth){
   retry.textContent='Confirm Google account'
   retryWith(leave)
  }else if(!auth||user)retryWith(()=>location.reload())
 }
 async function leave(){
  if(leaving)return
  leaving=true;clearTimeout(timer)
  forget()
  if(active)document.body.style.visibility='hidden'
  if(active&&!bridge){
   await Promise.race([window.clearPrivateView?.(),new Promise(resolve=>setTimeout(resolve,800))]).catch(()=>{})
  }
  try{await sdk.signOut(auth)}catch{
   leaving=false
   document.body.style.visibility=''
   if(active)window.say?.('Sign-out failed. Try again.')
   else notice.textContent='Sign-out failed. Try again.'
   return
  }
  reset()
 }
 // Send Firebase ID tokens only to the original LessonLeaf Worker.
 // Never put credentials into URLs, referrers, app storage or HTML.
 async function request(path,options={}){
  const origin=bridge?host:location.origin
  const url=new URL(path,origin)
  if(url.origin!==origin||!user||leaving||auth.currentUser?.uid!==user.uid)throw Error()
  const token=await user.getIdToken()
  if(leaving||auth.currentUser?.uid!==user.uid)throw Error()
  return fetch(url,{...options,cache:'no-store',credentials:'omit',redirect:'error',headers:{...options.headers,'X-LessonLeaf-Google':token}})
 }
 async function call(action,code){
  const r=await request('/api/google-login',{method:'POST',headers:{'X-LessonLeaf':'1','Content-Type':'application/json'},body:JSON.stringify({action,code})})
  const result=await r.json()
  if(!r.ok)throw {reauth:r.status===401,display:result.message||'Couldn’t connect to your library. Please retry.'}
  return result
 }
 async function open(){
  notice.textContent='Opening your library…'
  const response=await request((bridge?layout:location.pathname)+location.search)
  if(!response.ok||!response.headers.get('content-type')?.startsWith('text/html'))throw Error()
  const doc=new DOMParser().parseFromString(await response.text(),'text/html')
  const bootstrap=doc.querySelector('body > script')
  if(!bootstrap||response.headers.get('X-LessonLeaf-Dashboard')!=='1'||leaving||auth.currentUser?.uid!==user.uid)throw Error()
  // Only run the original dashboard boot code after the server has
  // authorized the account. No user-provided data is part of this page.
  const script=document.createElement('script')
  script.textContent=bootstrap.textContent
  bootstrap.remove()
  window.leafGoogle=Object.freeze({request,leave,bridge})
  if(bridge){
   doc.querySelector('link[rel="manifest"]')?.remove()
   const manifest=doc.createElement('link')
   manifest.rel='manifest';manifest.href='/original.webmanifest';doc.head.appendChild(manifest)
  }
  remember();active=true
  const home=new URL(location.href)
  home.searchParams.delete('google')
  history.replaceState(history.state,'',home.href)
  document.head.replaceChildren(...doc.head.childNodes)
  document.body.replaceChildren(...doc.body.childNodes)
  document.body.appendChild(script)
  window.scrollTo(0,0)
 }
 function choose(text=''){
  el('welcomeTitle').textContent='Choose your library'
  choices.hidden=false;steps.hidden=true
  notice.textContent=text
  create.textContent=bridge?'Use my Google library':'Start a new library'
  busy(false)
 }
 async function wait(code,until){
  if(leaving||active)return
  if(Date.now()>until){choose('Code expired. Get a new code to try again.');return}
  if(!document.hidden)try{
   const result=await call('check',code)
   if(result.state==='linked'){await open();return}
   if(result.state!=='pending'){choose('This request was declined or expired.');return}
   notice.textContent='Waiting for approval · Code valid for five minutes'
  }catch(err){notice.textContent='Reconnecting…'}
  timer=setTimeout(()=>wait(code,until),3500)
 }
 pair.onclick=async()=>{
  busy(true)
  try{
   const result=await call('pair')
   if(result.state==='linked'){await open();return}
   el('welcomeTitle').textContent='Link your library'
   choices.hidden=true;steps.hidden=false
   el('pin').textContent=result.code.slice(0,5)+' '+result.code.slice(5)
   wait(result.code,Date.now()+300000)
  }catch(err){failure(err)}
 }
 create.onclick=async()=>{
  if(bridge){location.assign('/app');return}
  if(create.textContent!=='Confirm new library'){
   create.textContent='Confirm new library'
   notice.textContent='This starts an empty library. To keep your old recordings, choose Link existing library instead. You can only connect one library to a Google account.'
   return
  }
  busy(true)
  try{await call('new');await open()}catch(err){failure(err)}
 }
 async function enter(current){
  user=current
  button.hidden=true;original.hidden=true;switcher.hidden=false
  el('account').textContent=current.email
  notice.textContent='Finding your library…'
  sdk.onAuthStateChanged(auth,next=>{
   if(!leaving&&next?.uid!==user.uid){leaving=true;forget();document.body.replaceChildren();reset()}
  })
  const result=await call('check')
  if(result.state==='linked'){await open();return}
  forget();choose()
 }
 switcher.onclick=leave
 original.addEventListener('click',forget)
 try{
  const [config,app,google]=await Promise.all([
   fetch(bridge?'/api/config':'/api/google-config',{cache:'no-store',credentials:'omit',redirect:'error'}).then(r=>{if(!r.ok)throw Error();return r.json()}),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
  ])
  if(!bridge&&!config.direct){useApproved();return}
  if(config.projectId!=='lessonleaf-beta'||config.authDomain!=='lessonleaf-beta.firebaseapp.com')throw Error()
  sdk=google
  auth=sdk.getAuth(app.initializeApp(config))
  provider=new sdk.GoogleAuthProvider()
  provider.setCustomParameters({prompt:'select_account'})
  button.onclick=async()=>{
   busy(true)
   notice.textContent='Choose your Google account…'
   try{const result=await sdk.signInWithPopup(auth,provider);await enter(result.user)}
   catch(err){failure(err)}
  }
  await auth.authStateReady()
  let known=false
  try{known=!!localStorage.getItem(marker)}catch{}
  if(auth.currentUser&&(known||bridge))await enter(auth.currentUser)
  else{forget();busy(false)}
 }catch(err){if(!auth&&!bridge)useApproved();else{failure(err);if(!auth)button.hidden=true}}
})()
