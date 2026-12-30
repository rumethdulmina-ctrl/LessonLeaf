const conflict=()=>reply({message:'That changed on another device. Reopen this panel to see the latest version.'},409)
async function settingsFor(db,owner){
 const r=(await db.prepare('SELECT revision,settings,previous FROM dashboard_settings WHERE owner=?').bind(owner).all()).results[0]
 return r?{rev:r.revision,current:{...initialSettings,...JSON.parse(r.settings)},undo:!!r.previous,previous:r.previous?{...initialSettings,...JSON.parse(r.previous)}:null}:{rev:0,current:initialSettings,previous:null,undo:false}
}
async function changeSettings(db,owner,input){
 const {rev,current:old,previous}=await settingsFor(db,owner)
 if(input.rev!==rev)return conflict()
 let target=input.undo===true?previous:input.settings
 if(target&&typeof target==='object'&&Object.keys(target).length===8&&
   ['theme','density','text','completed','charts','accent','first','expand'].every(k=>Object.hasOwn(target,k))){
  target={...old,...target}
 }
 if(!validSettings(target))return reply({message:'This setting is unavailable.'},400)
 const previousValue=input.undo===true?null:JSON.stringify(old)
 const next=JSON.stringify(target)
 const query=rev?db.prepare('UPDATE dashboard_settings SET revision=revision+1,settings=?,previous=? WHERE owner=? AND revision=?').bind(next,previousValue,owner,rev)
 :db.prepare('INSERT INTO dashboard_settings (owner,revision,settings,previous) VALUES (?,1,?,?) ON CONFLICT(owner) DO NOTHING').bind(owner,next,previousValue)
 if((await query.run()).meta.changes!==1)return conflict()
 return reply({preferences:await settingsFor(db,owner)})
}
const requestId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)
// Check each report during submission. No forwarding to external providers,
// execution of student content, or automatic closing of unresolved issues.
function checkReport(detail,version){
 const text=detail.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')
 const rules=[
  ['Privacy',/another (user|account)|someone else|wrong account|personal data|privacy|other (user|student).{0,18}(note|chat|library)|වෙන කෙනෙකු/, 'If you see someone else’s information, stop using the library and sign out. Leave personal details out of reports.',2],
  ['Library recovery',/missing (data|notes|recordings)|lost (my )?(notes|library|data)|disappear|deleted|data loss|දත්ත නැති/,'Keep the app installed and avoid clearing storage. Check which account is signed in and compare your library on a second device before making changes.',2],
  ['Startup',/crash|won.t open|can.t open|force close|won.t launch|white screen|black screen|open වෙන්නේ නැ|වැසෙන/,'Reopen the app once and check the signed-in web library. If only the installed app fails, include its version and device model. Keep your saved copy in place.',2],
  ['Display',/left (edge|bar|line|strip|side)|side ?bar|strip|bezel|gap|clipp|overlap|cut off|layout|covers? (my |the )?screen|තීරුව/,'The iPhone update notice could cover the left edge before dashboard 0.18.0. Install the dashboard update and reopen Home. If it remains, attach a cropped screenshot and your device model.',1],
  ['Sharing',/leaderboard|rank|friend|sharing|study time|ලකුණු/,'Open Rankings → My sharing to check visibility. Check that both students selected the same period and time type. Friends appear after acceptance in Chat.',1],
  ['Offline access',/load|reconnect|offline|sync|signal|slow|network|අන්තර්ජාල/,'Keep Offline library on and open your signed-in library online once. Cached notes and progress are read-only without signal. Video playback needs a connection.',1],
  ['Playback',/recording|youtube|player|rotate|fullscreen|full screen|video|වීඩියෝ/,'Check whether this happens with a second recording. For rotation, turn off Portrait Orientation Lock. Use YouTube’s settings for available qualities.',1],
  ['Sign-in',/log ?in|sign ?in|authentication|පිවිසීම/,'Check the same library in your browser. If the login loops, include the device and browser names. Never send passwords or verification codes.',1],
  ['Suggestion',/please add|it would be|new feature|i wish|could you add/,'Your suggestion is in the owner’s inbox. Check My requests for a reply.',0]
 ]
 const [area,,advice,priority]=rules.find(([,pattern])=>pattern.test(text))||
  ['Needs investigation',null,'No known fix matched. The owner can now review your report. Include the screen, the action and the result if you send more detail.',1]
 const build=typeof version==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(version)?version:null
 return {area,priority,advice,build}
}
function presentReport({assessment,...entry}){
 return {...entry,check:assessment?JSON.parse(assessment):null}
}
async function reportCount(db){
 return (await db.prepare("SELECT count(*) AS n FROM improvements WHERE status='pending' AND id<>?").bind(probeId).all()).results[0].n
}
// The caller checks both the authenticated owner and the session's library
// scope. This view never receives account identifiers or reply capabilities.
async function ownerReports(db,url,input){
 if(!input){
  const page=Math.max(0,Math.min(9999,parseInt(url.searchParams.get('page'),10)||0))
  const {results}=await db.prepare(`SELECT ${requestFields} FROM improvements
   WHERE status='pending' AND id<>?
   ORDER BY coalesce(json_extract(assessment,'$.priority'),1) DESC,created,id LIMIT 11 OFFSET ?`).bind(probeId,page*10).all()
  return reply({reports:results.slice(0,10).map(presentReport),more:results.length>10})
 }
 const {id,op,answer}=input
 if(!requestId(id)||id===probeId)return reply({},400)
 if(op==='attachment'){
  const r=(await db.prepare(`SELECT jpeg FROM review_images JOIN improvements ON request_id=id
   WHERE id=? AND status='pending'`).bind(id).all()).results[0]
  return r?reply({image:'data:image/jpeg;base64,'+r.jpeg}):reply({},404)
 }
 if(op!=='respond'||!validText(answer,2000)||!answer.trim())return reply({},400)
 const result=await db.prepare(`UPDATE improvements SET status='reviewed',answer=?,answered=?,review_key=NULL
  WHERE status='pending' AND id=?`).bind(answer.trim(),Date.now(),id).run()
 return result.meta.changes===1?reply({pending:await reportCount(db)}):conflict()
}

const requestFields='id,detail,created,status,answer,answered,assessment,EXISTS(SELECT 1 FROM review_images WHERE request_id=improvements.id) AS attached'
async function inbox(db,owner,input){
 if(input){
  const {id,detail,op}=input
  if(!requestId(id)||id===probeId)return reply({},400)
  if(op==='withdraw'){
   if((await db.prepare("DELETE FROM improvements WHERE owner=? AND id=? AND status='pending'").bind(owner,id).run()).meta.changes!==1)return conflict()
  }else if(op==='send'&&validText(detail,1500)&&detail.trim()){
   let jpeg=''
   if(input.screenshot!==undefined){
    const src=input.screenshot
    const invalid=()=>reply({message:'Choose a smaller screenshot and try again.'},400)
    if(typeof src!=='string'||src.length>190023||!src.startsWith('data:image/jpeg;base64,'))return invalid()
    jpeg=src.slice(23)
    try{
     const bytes=atob(jpeg)
     if(!bytes.startsWith('\xff\xd8\xff')||!bytes.endsWith('\xff\xd9')||jpeg!==btoa(bytes))return invalid()
    }catch{return invalid()}
   }
   const assessment=JSON.stringify(checkReport(detail,input.version))
   const result=await db.prepare('INSERT INTO improvements (owner,id,detail,created,assessment,review_key) SELECT ?,?,?,?,?,lower(hex(randomblob(32))) WHERE (SELECT count(*) FROM improvements WHERE owner=? AND created>?)<12 ON CONFLICT(id) DO NOTHING').bind(owner,id,detail.trim(),Date.now(),assessment,owner,Date.now()-86400000).run()
   if(!result.meta.changes){
    const duplicate=(await db.prepare('SELECT detail FROM improvements WHERE owner=? AND id=?').bind(owner,id).all()).results[0]
    if(!duplicate)return reply({message:'Try again later or withdraw a pending idea.'},429)
    if(duplicate.detail!==detail.trim())return conflict()
   }
   if(jpeg){
    await db.prepare(`INSERT INTO review_images(request_id,jpeg) SELECT id,? FROM improvements
     WHERE id=? AND owner=? AND status='pending' ON CONFLICT(request_id) DO NOTHING`).bind(jpeg,id,owner).run()
   }
  }else return reply({},400)
 }
 const {results}=await db.prepare('SELECT '+requestFields+' FROM improvements WHERE owner=? ORDER BY created DESC').bind(owner).all()
 return reply({requests:results.map(presentReport)})
}
// Public visitors cannot read the work queue. The owner's on-demand review
// obtains one single-use reply capability for each pending idea via Sites D1.
// Only an exact match can change that one row. Never return a capability.
const probeOwner='__lessonleaf_self_test__'
const probeId='00000000-0000-4000-8000-000000000005'
async function review(db,input){
 const {id,op,status,answer,replyKey}=input
 if(!requestId(id)||typeof replyKey!=='string'||!/^[0-9a-f]{64}$/.test(replyKey))return reply({},403)
 const probe=id===probeId
 if(probe&&op==='cleanup'){
  const result=await db.prepare("DELETE FROM improvements WHERE owner=? AND id=? AND status='reviewed' AND review_key=?").bind(probeOwner,id,replyKey).run()
  return result.meta.changes===1?reply({ok:true}):reply({},403)
 }
 if(op==='screenshot'&&!probe){
  const file=(await db.prepare(`SELECT jpeg FROM review_images JOIN improvements ON request_id=id
    WHERE id=? AND status='pending' AND review_key=?`).bind(id,replyKey).all()).results[0]
  if(!file)return reply({},403)
  return new Response(Uint8Array.from(atob(file.jpeg),c=>c.charCodeAt(0)),{headers:{
   'Content-Type':'image/jpeg','Content-Disposition':'attachment; filename="screenshot.jpg"',
   'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 }
 if(op!=='reply'||!['reviewed','updated','clarify'].includes(status)||!validText(answer,2000)||!answer.trim())return reply({},403)
 const result=await db.prepare("UPDATE improvements SET status=?,answer=?,answered=?,review_key=? WHERE id=? AND status='pending' AND review_key=? AND (owner=? OR id<>?)").bind(status,answer.trim(),Date.now(),probe?replyKey:null,id,replyKey,probeOwner,probeId).run()
 return result.meta.changes===1?reply({ok:true}):reply({},403)
}
