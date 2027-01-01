// Approval is available only in a signed-in, original LessonLeaf session.
async function manageGoogleAccess(){
 if(window.leafGoogle||!libraryScope||demo||window.top!==window.self){say('Open your original LessonLeaf library in its own window.');return}
 box.className='updatePanel'
 box.innerHTML=topbar('Google sign-in')+'<section id="googleLink"><p role="status">Checking your account…</p></section>'
 if(!box.open)box.showModal()
 const panel=$('googleLink')
 const send=input=>request(input,'/api/google-link')
 const openGoogle='<a class="goGoogle" href="https://lessonleaf-google-beta.netlify.app/original/'+(phoneClient?'phone':'desktop')+'" target="_blank" rel="noopener noreferrer">Open Google sign-in '+icon('chevron-right',16)+'</a>'
 const message=(title,description)=>{
  panel.innerHTML='<h3>'+esc(title)+'</h3><p role="status">'+esc(description)+'</p><button class="primary" onclick="closeBox()">Done</button>'
 }
 async function run(action){
  if(!box.open||!panel.isConnected)return
  panel.querySelectorAll('button').forEach(btn=>btn.disabled=true)
  try{await action()}
  catch(error){
   panel.innerHTML='<p role="alert">'+esc(error.message||'Check your connection and try again.')+'</p><button class="minor" onclick="manageGoogleAccess()">Try again</button>'
  }
 }
 await run(async()=>{
  const info=await send({action:'status'})
  if(info.hint){
   panel.innerHTML='<h3>Connected to '+esc(info.hint)+'</h3><p>You can sign in with Google on the original LessonLeaf website. In the Google window, open Library settings and choose Copy to Firebase for a one-time copy.</p>'+openGoogle+'<p>Removing access stops sync with the original. It does not delete separate backups or saved offline copies.</p><button class="minor">Remove Google access</button>'
   panel.querySelector('button').onclick=()=>{
    panel.innerHTML='<h3>Remove Google access?</h3><p>Your original library and ChatGPT sign-in stay available.</p><button class="primary">Confirm removal</button> <button class="minor" onclick="closeBox()">Cancel</button>'
    panel.querySelector('button').onclick=()=>run(async()=>{
     await send({action:'revoke',grant:info.grant})
     message('Access removed','You can link a Google account again whenever you want.')
    })
   }
   return
  }
  panel.innerHTML='<h3>Keep your library</h3><p>Sign in with Google and choose <b>Link existing library</b>. Return here with your code and confirm the email.</p>'+openGoogle+'<form><label>Code from Google sign-in<input name="code" id="pairCode" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCDE FGHJK" style="display:block;width:100%;letter-spacing:.13em;font-size:18px;margin:10px 0 18px" required></label><button class="primary">Review account</button></form>'
  panel.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   const code=panel.querySelector('input').value.toUpperCase().replace(/[\s-]/g,'')
   run(async()=>{
    const {email}=await send({action:'review',code})
    panel.innerHTML='<h3>Allow this Google account?</h3><p style="overflow-wrap:anywhere"><strong>'+esc(email)+'</strong></p><p>This account will be able to read and change your recordings, notes, study history and chats on any device. Only allow your own Google account.</p><button class="primary" data-choose="allow">Allow</button> <button class="minor" data-choose="deny">Deny</button>'
    for(const button of panel.querySelectorAll('[data-choose]'))button.onclick=()=>run(async()=>{
     const result=await send({action:button.dataset.choose,code,email})
     if(result.approved)message('Google account linked','Your other device will open this library automatically. You can remove access here at any time.')
     else message('Request denied','No access was granted.')
    })
   })
  }
 })
}

// Only offered inside the verified Google entry, never in the sample library.
// Keep the confirmation in this dialog. Leaving the dialog cancels a preview.
async function googleCopy(){
 if(demo||!ready||!libraryScope||!window.leafGoogle?.bridge||window.top!==window.self)return
 box.className='updatePanel'
 box.innerHTML=topbar('Copy to Firebase')+'<section id="copyLibrary" aria-live="polite"><p>Checking your Google library…</p></section>'
 if(!box.open)box.showModal()
 const panel=$('copyLibrary')
 const current=()=>box.open&&panel.isConnected
 const link='<a class="goGoogle" href="/app" target="_blank" rel="noopener noreferrer">Open Google library '+icon('chevron-right',16)+'</a>'
 function problem(err,started=false){
  if(!current())return
  panel.innerHTML='<h3>Original library kept</h3><p>'+esc(err.message||'Check your connection.')+'</p>'+
    (started?link:'')+'<button class="primary" onclick="closeBox()">Keep studying</button> <button class="minor" onclick="googleCopy()">Check again</button>'
 }
 try{
  const review=await request({action:'preview'},'/api/google-copy')
  if(!current())return
  panel.innerHTML='<small>GOOGLE ACCOUNT</small><strong dir="auto">'+esc(review.email)+'</strong><h3>'+review.count+' recording'+(review.count===1?'':'s')+'</h3>'+
   '<p>Copy recordings, notes, progress, bookmarks, study history, settings and feedback to an empty Google library. Your original stays here and later changes won’t sync between copies.</p>'+
   '<p>Chats, ranking entries, screenshots and Telegram access stay in the original app.</p>'+
   '<button class="primary" id="confirmCopy">Copy to this account</button> <button class="minor" onclick="closeBox()">Cancel</button>'
  $('confirmCopy').onclick=async()=>{
   if(!current()||!$('confirmCopy'))return
   panel.innerHTML='<p>Copying your library and checking each recording…</p>'
   try{
    const result=await request({action:'copy',email:review.email,digest:review.digest},'/api/google-copy')
    if(!current())return
    if(!result.verified||result.count!==review.count)throw Error('Check your Google library before retrying.')
    panel.innerHTML='<h3>Copy verified</h3><p>'+result.count+' recordings verified in your separate Google library. Your original is unchanged.</p>'+link
   }catch(err){problem(err,true)}
  }
 }catch(err){problem(err)}
}
