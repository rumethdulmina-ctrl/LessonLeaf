// Approval is available only in a signed-in, original LessonLeaf session.
async function manageGoogleAccess(){
 if(window.leafGoogle||!libraryScope||demo||window.top!==window.self){say('Open your original LessonLeaf library in its own window.');return}
 box.className='updatePanel'
 box.innerHTML=topbar('Google sign-in')+'<section id="googleLink"><p role="status">Checking your account…</p></section>'
 if(!box.open)box.showModal()
 const panel=$('googleLink')
 const send=input=>request(input,'/api/google-link')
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
   panel.innerHTML='<h3>Connected to '+esc(info.hint)+'</h3><p>You can sign in with Google on the original LessonLeaf website. Removing access stops future sync on those devices. Saved offline copies may remain until they reconnect.</p><button class="minor">Remove Google access</button>'
   panel.querySelector('button').onclick=()=>{
    panel.innerHTML='<h3>Remove Google access?</h3><p>Your original library and ChatGPT sign-in stay available.</p><button class="primary">Confirm removal</button> <button class="minor" onclick="closeBox()">Cancel</button>'
    panel.querySelector('button').onclick=()=>run(async()=>{
     await send({action:'revoke',grant:info.grant})
     message('Access removed','You can link a Google account again whenever you want.')
    })
   }
   return
  }
  panel.innerHTML='<h3>Connect another device</h3><p>On your other device, open the original LessonLeaf website, choose Google and tap <b>Link existing library</b>.</p><form><label>Code from your other device<input name="code" id="pairCode" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCDE FGHJK" style="display:block;width:100%;letter-spacing:.13em;font-size:18px;margin:10px 0 18px" required></label><button class="primary">Review account</button></form>'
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
