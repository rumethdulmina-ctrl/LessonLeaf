// A personal download, never a transfer of access rights or a global database dump.
async function personalDownload(req,env,owner){
 const noStore={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}
 if(req.method==='GET'){
  if(!owner)return login('/transfer')
  const scope=await scopeFor(owner)
  const page=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Download my library · LessonLeaf</title>
<style>
@font-face{font-family:DM;src:url(/assets/study.ttf)}*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;padding:24px 16px;min-height:100dvh;background:linear-gradient(140deg,#d6f5e9,#e8effb);color:#112e32;font:16px/1.55 DM,system-ui,sans-serif}
main{width:min(100%,470px);border-radius:26px;overflow:hidden;background:white;box-shadow:0 18px 65px #11343717}
header{display:flex;align-items:flex-start;gap:9px;background:#dcf3da url(/assets/landscape.webp) center 58%/cover;height:145px;padding:20px;font-weight:750;font-size:22px;color:#073c33}
section{padding:clamp(20px,6vw,32px)}h1{font-size:27px;line-height:1.2;letter-spacing:-.04em;margin:0}
p{color:#466266;margin:14px 0}aside{background:#edf7f4;color:#174e44;padding:14px 16px;border-radius:14px;font-size:14px}
button{border:0;background:#096553;color:white;border-radius:14px;min-height:50px;width:100%;font:inherit;font-weight:650;margin:21px 0 10px;cursor:pointer}
button:disabled{opacity:.65}a{color:#095946;text-decoration:none;font-weight:630;display:block;text-align:center;padding:6px}
#status{font-size:14px;text-align:center}#status:empty{display:none}
</style></head><body><main>
<header><img alt="" src="/app-icon.png" width="34" height="34">LessonLeaf</header>
<section><h1>Download my library</h1>
<p>Save a copy of your recording links, watch positions, notes, bookmarks, study history, preferences and feedback. Your original library stays here.</p>
<aside>This file contains private, readable data. Keep it on a trusted device. It excludes videos, chats, private Telegram folders and account credentials.</aside>
<button id="get" type="button">Download my library</button><p role="status" id="status"></p>
<a href="/">Return to LessonLeaf</a></section></main>
<script>
const button=document.getElementById('get'),note=document.getElementById('status')
button.onclick=async()=>{
 button.disabled=true
 note.textContent='Preparing your copy…'
 try{
  const response=await fetch('/transfer',{method:'POST',cache:'no-store',redirect:'error',headers:{'X-LessonLeaf':'1','X-LessonLeaf-Library':'${scope}'}})
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error()
  const blob=await response.blob(),link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='LessonLeaf-library-'+new Date().toISOString().slice(0,10)+'.json'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  note.textContent='Check Downloads or Files for your library. Keep your copy private.'
 }catch{note.textContent='Could not prepare your library. Sign in again, reload this page and retry.'}
 finally{button.disabled=false}
}
</script></body></html>`
  return new Response(page,{headers:{...htmlHeaders,...noStore,'Content-Security-Policy':"default-src 'none'; img-src 'self'; font-src 'self'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})
 }
 if(!owner)return reply({},401)
 if(req.method!=='POST')return reply({},405)
 const origin=req.headers.get('Origin')
 if((origin&&origin!==new URL(req.url).origin)||req.headers.get('X-LessonLeaf')!=='1'||req.headers.get('X-LessonLeaf-Library')!==await scopeFor(owner))return reply({},403)
 try{
  const data=await personalRows(env.DB,owner)
  return Response.json({format:'lessonleaf-personal-1',data},{headers:{...noStore,'Content-Disposition':'attachment; filename="LessonLeaf-library.json"'}})
 }catch{return reply({message:'Could not export this library.'},503)}
}

// Same owner-scoped, allow-listed snapshot for the download and the Google copy.
// D1 batches are transactional. Never include contacts, login grants, images or tokens.
async function personalRows(db,owner){
 const queries={
  recordings:'id,revision,body,updated',
  dashboard_settings:'revision,settings,previous',
  course_profile:'rev,stream,subjects',
  study_plan:'rev,sources,goal',
  video_days:'recording,day,millis',
  study_days:'day,seconds',
  improvements:'id,detail,created,status,answer,answered'
 }
 const statements=Object.entries(queries).map(([name,cols])=>db.prepare('SELECT '+cols+' FROM '+name+' WHERE owner=?').bind(owner))
 const result=typeof db.batch==='function'?await db.batch(statements):await Promise.all(statements.map(s=>s.all()))
 if(result.length!==statements.length||result.some(r=>r.success===false||!Array.isArray(r.results)))throw Error()
 return Object.fromEntries(Object.keys(queries).map((k,i)=>[k,result[i].results]))
}
