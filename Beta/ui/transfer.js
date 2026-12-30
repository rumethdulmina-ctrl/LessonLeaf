// File contents stay in memory on this device until the user confirms the destination.
export function transferPanel({account,scope,authorized,logout}){
 const byId=id=>document.getElementById(id)
 byId('gate').classList.add('setup','transfer')
 byId('welcome').textContent='Copy your library'
 byId('intro').textContent='Bring recordings, notes, bookmarks, progress, study history, settings and feedback into an empty Google library.'
 byId('choices').innerHTML=`<div class="destination"><span>Copy to</span><strong id="address" dir="auto"></strong></div>
 <ol><li><a target="_blank" rel="noopener noreferrer" href="https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/transfer">Download my original library ↗</a><br>Sign in with your original account and save the private JSON file.</li>
 <li><label for="snapshot">Select that file on this device</label><input id="snapshot" type="file" accept=".json,application/json"></li></ol>
 <div id="facts" hidden aria-live="polite"></div>
 <p class="privacy">Your original stays in place. Chats, Telegram access and public rankings stay separate. Keep the file private.</p>
 <button id="copy" type="button" disabled>Copy to this Google account</button>
 <button id="switchUser" type="button">Use a different Google account</button>`
 byId('address').textContent=account||'Current Google account'
 document.querySelector('#gate footer').innerHTML='<a href="/app">Open my library</a><a href="/downloads">Get the apps</a>'
 const file=byId('snapshot'),summary=byId('facts'),button=byId('copy'),switchUser=byId('switchUser')
 const message=byId('status')
 let ready=null,serial=0,busy=false
 const reset=()=>{
  serial++
  ready=null;summary.hidden=true;summary.textContent='';message.textContent=''
  button.disabled=true
 }
 switchUser.onclick=async()=>{if(busy)return;reset();file.value='';await logout();location.reload()}
 file.onchange=async()=>{
  if(busy)return
  reset()
  const current=serial,selected=file.files[0]
  if(!selected)return
  if(selected.size>4000000){message.textContent='This copy is larger than 4 MB. Keep the file and the original library.';return}
  try{
   const saved=JSON.parse(await selected.text())
   if(current!==serial)return
   const rows=saved.data?.recordings
   if(saved.format!=='lessonleaf-personal-1'||!Array.isArray(rows)||!Array.isArray(saved.data.improvements))throw Error()
   if(rows.length>450||saved.data.improvements.length>60){
    message.textContent='This library needs a larger transfer. Keep your original and the download. No data was uploaded.'
    return
   }
   let notes=0,bookmarks=0
   for(const r of rows){
    const recording=JSON.parse(r.body)
    if(recording.note?.trim())notes++
    if(recording.mark)bookmarks++
   }
   summary.textContent=[rows.length+' recordings',notes+' with notes',bookmarks+' bookmarked'].join('  ·  ')
   summary.hidden=false;ready=saved;button.disabled=false
  }catch{if(current===serial)message.textContent='Choose your personal LessonLeaf JSON file.'}
 }
 button.onclick=async()=>{
  if(!ready||busy)return
  busy=true;button.disabled=file.disabled=switchUser.disabled=true
  button.textContent='Copying and verifying…';message.textContent=''
  try{
   const result=await authorized('/api/transfer',{method:'POST',cache:'no-store',
    headers:{'X-LessonLeaf':'1','X-LessonLeaf-Library':scope,'Content-Type':'application/json'},
    body:JSON.stringify(ready)})
   const data=await result.json()
   if(!result.ok||!data.verified||data.count!==ready.data.recordings.length){
    message.textContent=result.status===409?'Your Google library already has data or changed during the copy. Open it to check. No existing records were overwritten.':
     result.status===400||result.status===413?'The file could not be imported. Keep the original library and use its unedited personal export.':
     'The copy could not be verified. Open your library before retrying.'
    return
   }
   const count=data.count
   reset();file.value=''
   byId('welcome').textContent='Library verified'
   byId('intro').textContent=count+' recordings verified in your Google library. Your original is unchanged.'
   byId('choices').innerHTML='<a class="continue" href="/app">Open my library</a>'
   document.querySelector('#gate footer').hidden=true
  }catch{message.textContent='Could not confirm the result. Check your library before retrying.'}
  finally{busy=false;file.disabled=switchUser.disabled=false;button.disabled=!ready;button.textContent='Copy to this Google account'}
 }
 window.addEventListener('pagehide',()=>{reset();file.value=''})
}
