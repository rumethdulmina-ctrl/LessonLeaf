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
const requestFields='id,detail,created,status,answer,answered,EXISTS(SELECT 1 FROM review_images WHERE request_id=improvements.id) AS attached'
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
   const result=await db.prepare('INSERT INTO improvements (owner,id,detail,created,review_key) SELECT ?,?,?,?,lower(hex(randomblob(32))) WHERE (SELECT count(*) FROM improvements WHERE owner=? AND created>?)<12 ON CONFLICT(id) DO NOTHING').bind(owner,id,detail.trim(),Date.now(),owner,Date.now()-86400000).run()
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
 return reply({requests:results})
}
// Public visitors cannot read the work queue. The owner's scheduled task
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
