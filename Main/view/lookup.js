// Link previews are separate from the playback session. A preview never
// touches the library or study clock. All suggestions stay in the form.
let cancelLookup=()=>{}
function wireLookup(record,editing){
 cancelLookup()
 const input=$('link'),form=$('entry')
 if(!input?.addEventListener)return
 const status=$('lookupStatus'),preview=$('linkPreview'),again=$('lookupAgain')
 const dirty=new Set(),initial={},guesses=new Map()
 function updateTranslation(){
  const hint=$('titleTranslation'),value=$('title').value
  if(!hint)return
  const translated=recordingLabel(value)
  hint.hidden=!value||translated===value
  hint.textContent=hint.hidden?'':translated
 }
 $('title').addEventListener('input',updateTranslation)
 updateTranslation()
 const order=['subject','unit','lesson','title','length','stamp']
 for(const k of order)initial[k]=$(k).value
 if(editing||initial.unit||sub>=0)dirty.add('subject')
 if(initial.unit)dirty.add('unit')
 if(initial.lesson)dirty.add('lesson')
 if(initial.title)dirty.add('title')
 let seed='',key='',pending,stop=()=>{},latest=null,serial=0
 const selected=k=>$(k).value
 const protectedField=k=>dirty.has(k)||guesses.has(k)&&selected(k)!==guesses.get(k)
 function set(k,v){
  if(protectedField(k))return
  if(selected(k)!==v){
   $(k).value=v
   if(k==='subject'){$('subject').onchange();guesses.delete('unit');guesses.delete('lesson')}
   if(k==='unit'){$('unit').onchange();guesses.delete('lesson')}
   if(k==='lesson')$('lesson').onchange()
  }
  guesses.set(k,selected(k))
 }
 function undoGuesses(){
  for(const k of order)if(guesses.has(k)&&!protectedField(k))set(k,initial[k])
  guesses.clear();updateTranslation()
 }
 function notice(text,kind=''){
  status.textContent=text
  status.dataset.state=kind
 }
 function suggest(){
  if(!latest?.title)return
  const lock={}
  if(dirty.has('subject'))lock.s=+selected('subject')
  if(dirty.has('unit'))lock.unit=selected('unit')
  const match=suggestCourse(latest.title,latest.channel,lock)
  set('title',latest.title)
  updateTranslation()
  if(Number.isInteger(match.s))set('subject',String(match.s))
  if(match.unit&&selected('unit')!==otherKey){
   set('unit',match.unit)
   if(match.lesson&&selected('unit')===match.unit)set('lesson',match.lesson)
  }
  const full=selected('unit')&&selected('lesson')
  const message=match.outside?'This looks like '+match.outside+'. Check My subjects or select a lesson below.':
   full?'Review the details and save when ready.':
   selected('unit')?'Check the unit and choose a lesson.':'Choose any missing details below.'
  notice(message+(latest.seconds?'':' Duration loads from the player.'),full?'good':'check')
 }
 function onChange(e){
  const k=e.target.id
  if(!order.includes(k))return
  dirty.add(k)
  if(k==='unit'||k==='lesson'||k==='subject'){
   dirty.add('subject')
   if(k==='lesson')dirty.add('unit')
   if(k==='subject'){dirty.delete('unit');dirty.delete('lesson')}
   if(k==='unit')dirty.delete('lesson')
   if(e.type==='change'&&selected(k)!==otherKey&&latest?.title){
    guesses.delete('lesson')
    if(k==='subject')guesses.delete('unit')
    suggest()
   }
  }
 }
 form.addEventListener('input',onChange)
 form.addEventListener('change',onChange)
 function load(force=false){
  let id='',invalid=false
  try{id=youtube(input.value.trim())}catch{invalid=true}
  if(!force&&key&&key===id)return
  ++serial;clearTimeout(pending);stop();key=id;latest=null
  if(!force)undoGuesses()
  again.hidden=true;seed='';$('fallbackConsent').hidden=true
  if(!id){
   notice(invalid?'Paste a complete YouTube video link.':'Paste a YouTube link to suggest details.')
   return
  }
  if(editing&&id!==record.y){set('stamp','00:00');set('length','')}
  if(!force&&editing&&id===record.y){notice('Original recording. Choose Find details to look it up again.');again.hidden=false;return}
  const n=serial
  notice('Finding video details…','busy')
  pending=setTimeout(()=>{
   const current=()=>n===serial&&form.isConnected&&input.value.trim()!==''&&$('entry')===form
   if(!current())return
   latest={title:'',channel:'',seconds:0,seed:false}
   let frame,player,check,tries=0,live=false
   function receive(v){
    if(!current()||!v)return
    if(v.id&&v.id!==id)return
    let update=false
    const title=typeof v.title==='string'?v.title.replace(/\s+/g,' ').trim().slice(0,180):''
    if(title&&title!=='YouTube'&&(!latest.title||latest.seed)){latest.title=title;latest.seed=!!v.seed;update=true}
    if(v.channel&&!latest.channel){latest.channel=String(v.channel).slice(0,180);update=true}
    if(!live&&Number.isFinite(v.seconds)&&v.seconds>=1&&v.seconds<=864000&&!latest.seconds){
     latest.seconds=Math.floor(v.seconds)
     if(!editing||id!==record.y||!initial.length)set('length',clock(latest.seconds))
     update=true
    }
    if(update&&latest.title){suggest();$('fallbackConsent').hidden=true}
    if(latest.title&&latest.seconds)again.hidden=false
   }
   function readPlayerData(){
    if(!current()||!player)return
    try{
     const info=player.getVideoData?.()||{}
     live=!!info.isLive
     receive({id:info.video_id,title:info.title,channel:info.author,seconds:player.getDuration?.()})
    }catch{}
   }
   function message(e){
    if(!frame||e.source!==frame.contentWindow||e.origin!=='https://www.youtube.com'||!current())return
    let data;try{data=JSON.parse(e.data).info}catch{return}
    if(!data||typeof data!=='object')return
    const v=data.videoData||{}
    if(v.isLive)live=true
    receive({title:v.title,id:v.video_id,channel:v.author,seconds:data.duration})
   }
   function connect(){
    if(!current()||!frame||player||!window.YT?.Player)return
    try{player=new window.YT.Player(frame,{events:{onReady:readPlayerData,onStateChange:readPlayerData}})}catch{}
   }
   function mount(){
    if(!current()||frame||latest.title&&latest.seconds)return
    frame=document.createElement('iframe')
    frame.id='lessonPreview'
    frame.title='YouTube preview'
    frame.setAttribute('allow','encrypted-media; picture-in-picture')
    frame.setAttribute('allowfullscreen','')
    frame.referrerPolicy='strict-origin-when-cross-origin'
    frame.src='https://www.youtube.com/embed/'+id+'?enablejsapi=1&playsinline=1&autoplay=0&origin='+encodeURIComponent(location.origin)
    preview.hidden=false;preview.replaceChildren(frame)
    window.addEventListener('message',message)
    window.onYouTubeIframeAPIReady=connect
    if(!$('ytFrameLib')&&!window.YT?.Player){
     const js=document.createElement('script');js.id='ytFrameLib';js.src='https://www.youtube.com/iframe_api'
     document.head.appendChild(js)
    }
    connect()
    check=setInterval(()=>{
     if(!current()){clearInterval(check);return}
     connect();readPlayerData()
     if(!player&&tries<15)frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:1}),'https://www.youtube.com')
     if(++tries>=30||latest.title&&latest.seconds)clearInterval(check)
    },400)
   }
   const fallback=setTimeout(mount,350)
   const timeout=setTimeout(()=>{
    if(!current())return
    again.hidden=false
    $('fallbackConsent').hidden=!!latest.title
    if(!latest.title)notice('YouTube didn’t return a title. Enter the details yourself or try again.','check')
    else if(!latest.seconds)notice('Check the suggested details. Play the preview for duration or leave it blank.','check')
   },8000)
   stop=()=>{
    clearInterval(check);clearTimeout(timeout);clearTimeout(fallback)
    window.removeEventListener('message',message)
    if(window.onYouTubeIframeAPIReady===connect)window.onYouTubeIframeAPIReady=null
    try{player?.destroy?.()}catch{}
    preview.replaceChildren();preview.hidden=true
   }
   if(seed)receive({title:seed,seed:true})
   $('publicLookup').onclick=async()=>{
    if(!current())return
    $('publicLookup').disabled=true
    try{
     const meta=await request({id,publicTitle:true},'/api/video')
     receive(meta)
     if(current()&&!latest.title)notice('No public title was found. Enter your own details.','check')
    }catch{if(current())notice('Could not reach the public listing. You can fill in the details.','check')}
    finally{if(current())$('publicLookup').disabled=false}
   }
   $('publicLookup').disabled=false
   request({id},'/api/video').then(receive).catch(()=>{}).finally(mount)
  },force?0:320)
 }
 input.addEventListener('folderLesson',e=>{
  // A draft with a chosen subject, lesson or unit keeps the student's choices.
  if(editing||dirty.has('subject')||selected('unit')||selected('lesson'))return
  const {s,unit,lesson}=e.detail
  if(!profile.ids.includes(s))return
  set('subject',String(s));set('unit',unit)
  if(!Array.from($('lesson').options).some(o=>o.value===lesson))$('lesson').add(new Option(lessonLabel(lesson),lesson))
  set('lesson',lesson)
  for(const field of ['subject','unit','lesson'])dirty.add(field)
 })
 input.addEventListener('videoTitle',e=>{seed=String(e.detail||'').slice(0,180)})
 input.addEventListener('input',()=>{
  const value=input.value.trim()
  try{
   const id=youtube(value)
   if(id&&!/^https?:\/\//i.test(value))input.value='https://youtu.be/'+id
  }catch{}
  load()
 })
 input.addEventListener('change',()=>load())
 again.onclick=()=>load(true)
 cancelLookup=()=>{++serial;clearTimeout(pending);stop();cancelLookup=()=>{}}
 if(editing&&record.y){key=record.y;again.hidden=false;notice('Saved recording. You can refresh missing details.')}
}
