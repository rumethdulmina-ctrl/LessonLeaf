const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const validText=(s,n)=>typeof s==='string'&&s.length<=n
function validate(r){
  if (!r||!Number.isInteger(r.s)||r.s<0||r.s>=4+extraSubjects.length) return false
  if(r.lesson!==undefined&&(!validText(r.lesson,180)||(r.lesson&&!r.lesson.trim())))return false
  for(const k of ['title','unit'])if(!validText(r[k],180)||!r[k].trim())return false
  for(const k of ['d','t','at'])if(!Number.isSafeInteger(r[k])||r[k]<0)return false
  if (r.t>864000||r.d>864000||(r.d&&r.t>r.d))return false
  return validText(r.note,12000)&&typeof r.done==='boolean'&&typeof r.mark==='boolean'&&validText(r.y,11)&&(!r.y||/^[A-Za-z0-9_-]{11}$/.test(r.y))
}
const htmlHeaders={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'}
function login(path,file=false){
 const title=path.startsWith('/downloads')||file?'Download LessonLeaf':'Your study library'
 const purpose=path.startsWith('/downloads')||file?'Sign in to download LessonLeaf for Windows, Android, Linux, Mac or iPhone.':'Choose an account to open your recordings, notes and progress.'
 const mobile=['/phone','/phone/app'].includes(path.split('?')[0])
 const screen=path==='/transfer'?welcome.replace(/<!-- google:start -->[\s\S]*?<!-- google:end -->/g,''):welcome
 const markup=screen.replace('</head>',(mobile?'<link rel="apple-touch-icon" sizes="180x180" href="/app-icon.png?v=152"><link rel="manifest" href="/phone.webmanifest"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="LessonLeaf"><meta name="apple-mobile-web-app-capable" content="yes">':'')+'</head>').replace('%%purpose%%',purpose).replace('%%heading%%',title).replace('%%path%%',encodeURIComponent(path))
 return new Response(markup,{headers:htmlHeaders,status:file?401:200})
}
async function scopeFor(owner){
 const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('LessonLeaf/1/'+owner))
 return [...new Uint8Array(sum).slice(0,16)].map(n=>n.toString(16).padStart(2,'0')).join('')
}
// Redirect document visits only. Keep the installed WebKit reader, account
// approval, original recovery, and authenticated Google bridge on this origin.
function websiteEntry(req,url){
 const path=url.pathname.replace(/\/$/,'')||'/'
 if(!['GET','HEAD'].includes(req.method)||!['/','/app','/phone','/desktop','/downloads','/recordings'].includes(path))return
 const q=url.searchParams,h=req.headers
 if(q.get('legacy')==='1'||q.get('google')==='1'||h.has('X-LessonLeaf-Google')||h.has('X-LessonLeaf'))return
 if(h.has('Sec-Fetch-Mode')&&h.get('Sec-Fetch-Mode')!=='navigate')return
 if(!url.hostname.endsWith('.chatgpt.site')&&!h.get('Accept')?.includes('text/html'))return
 const ua=h.get('User-Agent')||''
 if(/AppleWebKit/.test(ua)&&/Macintosh|iPhone|iPad/.test(ua)&&!/Safari\//.test(ua))return
 const mobile=path==='/phone'||path!=='/desktop'&&/Android|iPhone|iPad|iPod/i.test(ua)
 const action=q.get('action')
 const pair=action==='copy'||q.get('folder')==='1'||/^[a-zA-Z0-9_-]{11}$/.test(q.get('classVideo')||'')
 const to=new URL(pair?'/original/'+(mobile?'phone':'desktop'):path==='/'?'/app':path,googleWebClient)
 if(['focus','resume','add','copy','appearance','find'].includes(action))to.searchParams.set('action',action)
 if(q.get('folder')==='1')to.searchParams.set('folder','1')
 if(q.get('demo')==='1'&&!pair)to.searchParams.set('demo','1')
 if(q.get('panel')==='rankings'&&to.searchParams.has('demo'))to.searchParams.set('panel','rankings')
 if(/^[0-3]-[0-9]{1,2}-[0-9]{1,2}$/.test(q.get('topic')||''))to.searchParams.set('topic',q.get('topic'))
 for(const key of ['video','classVideo']){
  if(/^[a-zA-Z0-9_-]{11}$/.test(q.get(key)||''))to.searchParams.set(key,q.get(key))
 }
 // An explicit empty fragment prevents browsers from carrying the old hash.
 return new Response(null,{status:302,headers:{Location:to.href+'#','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
}
async function serveLessonLeaf(req,env){
  const url=new URL(req.url),path=url.pathname
  const visit=websiteEntry(req,url)
  if(visit)return visit
  // The public catalogue contains curated YouTube links and class labels only.
  // It is served without cookies, private bindings, study history or account IDs.
  if(['/recordings','/recordings/','/api/class-recordings'].includes(path)){
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405})
    const isJSON=path==='/api/class-recordings'
    const headers={...htmlHeaders,'Content-Type':isJSON?'application/json; charset=utf-8':htmlHeaders['Content-Type'],'Cache-Control':'public, max-age=60, must-revalidate','Referrer-Policy':'no-referrer'}
    return new Response(req.method==='HEAD'?null:isJSON?classData:classPage,{headers})
  }
  const identity=await libraryIdentity(req,env,url)
  if(identity instanceof Response)return identity
  const {owner,delegated}=identity
  if(path==='/lessonleaf-sw.js'||path==='/library-offline.html'){
    const js=path==='/lessonleaf-sw.js'
    return new Response(js?worker:reader,{headers:{...htmlHeaders,'Content-Type':js?'text/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-cache','Service-Worker-Allowed':'/','X-Frame-Options':'DENY'}})
  }
  if(path==='/api/connected')return owner?reply({scope:await scopeFor(owner)}):reply({},401)
  if(path==='/transfer')return personalDownload(req,env,owner)
  const canReview=!!owner&&!!env.LESSONLEAF_REVIEW_OWNER
  if(releaseNotes.some(r=>path==='/release/'+r.version+'.js')){
    if(!owner)return reply({},401)
    return new Response(studioScript,{headers:{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=3600'}})
  }
  if(['/','/desktop','/phone','/phone/app','/downloads','/downloads/'].includes(path)){
    const downloads=path.startsWith('/downloads')
    if(downloads)return new Response(downloadPage,{headers:htmlHeaders})
    if(!delegated&&url.searchParams.get('google')==='1')return login(path)
    if(!owner){
      if(url.searchParams.get('legacy')==='1')return login(path+'?legacy=1')
      const classId=url.searchParams.get('classVideo')
      if(/^[A-Za-z0-9_-]{11}$/.test(classId||''))return login(path+'?classVideo='+classId)
      if(url.searchParams.get('folder')==='1')return login(path+'?folder=1')
      const video=url.searchParams.get('video'),title=url.searchParams.get('title')||''
      if(['/','/desktop','/phone'].includes(path)&&/^[a-zA-Z0-9_-]{11}$/.test(video||'')){
       const params=new URLSearchParams({video})
       if(title.trim())params.set('title',title.trim().slice(0,180))
       return login(path+'?'+params.toString())
      }
      const action=url.searchParams.get('action')
      if(path==='/phone'&&['focus','resume','add'].includes(action))return login(path+'?action='+action)
      const topic=url.searchParams.get('topic')
      if((path==='/desktop'||path==='/phone')&&/^[0-3]-[0-9]{1,2}-[0-9]{1,2}$/.test(topic))return login(path+'?topic='+topic)
      return login(path+(!downloads&&url.searchParams.has('demo')?'?demo=1'+(url.searchParams.get('panel')==='rankings'?'&panel=rankings':''):''))
    }
    const body=path==='/phone'||path==='/phone/app'?phonePage:page
    const google=/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(env.GOOGLE_CLIENT_ID||'')?env.GOOGLE_CLIENT_ID:''
    const meta='<meta name="leaf-google" content="'+google+'"><meta name="leaf-library" content="'+await scopeFor(owner)+'">'
    // Connection hints have no recording ID or account details.
    const hints='<link rel="preconnect" href="https://www.youtube.com"><link rel="preconnect" href="https://i.ytimg.com">'
    return new Response(body.replace('<head>','<head>'+meta+hints),{headers:delegated?{...htmlHeaders,'X-LessonLeaf-Dashboard':'1'}:htmlHeaders})
  }
  if(['/manifest.webmanifest','/phone.webmanifest'].includes(url.pathname)){
    const phone=path==='/phone.webmanifest'
    return new Response(JSON.stringify({name:'LessonLeaf',short_name:'LessonLeaf',start_url:phone?'/phone':'/',scope:'/',display:'standalone',theme_color:phone?'#0f201d':'#103f37',background_color:phone?'#0f201d':'#f6f8f8',icons:[{src:'/app-icon.png?v=152',sizes:'180x180',type:'image/png'}]}),{headers:{'Content-Type':'application/manifest+json'}})
  }
  const downloadPath=url.pathname==='/iphone'?'/iphone-081':url.pathname==='/android-060'?'/android':url.pathname
  if(Object.hasOwn(files,downloadPath)){
    const f=files[downloadPath]
    if(req.method!=='GET'&&req.method!=='HEAD')return new Response(null,{status:405})
    const headers={'Content-Type':f.type,'Cache-Control':f.filename?'private, no-store':'private, max-age=3600','X-Content-Type-Options':'nosniff'}
    if(f.filename)headers['Content-Disposition']='attachment; filename="'+f.filename+'"'
    const binary=atob(f.body), bytes=new Uint8Array(binary.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
    return new Response(req.method==='HEAD'?null:bytes,{headers})
  }
  if (!['/api/personal-folder','/api/recordings','/api/preferences','/api/requests','/api/reports','/api/study','/api/profile','/api/chat','/api/video','/api/discover','/api/plan','/internal/review'].includes(url.pathname))return new Response(null,{status:404})
  const post=req.method==='POST'&&req.headers.get('X-LessonLeaf')==='1'&&req.headers.get('content-type')?.startsWith('application/json')
  if(url.pathname==='/internal/review'){
    if(owner||!post||req.headers.has('origin')||!env.LESSONLEAF_REVIEW_OWNER)return reply({},403)
    try{return await review(env.DB,await req.json()||{})}catch{return reply({},503)}
  }
  if (!owner)return reply({message:'Sign in to access this library.'},401)
  if(path==='/api/requests'&&!canReview)return reply({message:'Reports are unavailable.'},403)
  const expected=req.headers.get('X-LessonLeaf-Library')
  if(expected&&expected!==await scopeFor(owner))return reply({code:'ACCOUNT_CHANGED',message:'Sign-in changed. Reload your library.'},409)
  // This library is tied to the original per-site account ID. Report inbox
  // permissions, public aliases and client-provided flags never grant access.
  const personalFolder=!delegated&&!!env.LESSONLEAF_FOLDER_0&&owner===env.LESSONLEAF_REVIEW_OWNER
  try {
    if(path==='/api/reports'){
      if(!expected||owner!==env.LESSONLEAF_REVIEW_OWNER)return reply({},403)
      if(req.method==='GET')return await ownerReports(env.DB,url)
      if(!post)return reply({},403)
      const body=await req.json().catch(()=>null)
      if(!body||typeof body!=='object')return reply({},400)
      return await ownerReports(env.DB,url,body)
    }
    if(path==='/api/personal-folder'){
      if(!personalFolder||!expected||req.method!=='GET')return reply({},404)
      let encoded=''
      for(let i=0;i<20;i++){
        const piece=env['LESSONLEAF_FOLDER_'+i]
        if(!piece)break
        encoded+=piece
      }
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
      return reply(JSON.parse(new TextDecoder().decode(bytes)))
    }
    const db=env.DB
    if(path==='/api/plan'||path==='/api/discover'){
      if(!post||!expected)return reply({},403)
      const input=await req.json().catch(()=>null)
      return path==='/api/plan'?await savePlan(db,owner,input):await discover(db,owner,input,env)
    }
    if(path==='/api/video'){
      if(!post||!expected)return reply({},403)
      return await videoInfo(env,await req.json().catch(()=>null))
    }
    if(path==='/api/chat'){
      if(req.method==='GET')return await chat(db,owner,url)
      if(!post||!expected)return reply({},403)
      return await chat(db,owner,url,await req.json().catch(()=>null))
    }
    if(path==='/api/profile'){
      if(!post||!expected)return reply({},403)
      return await setProfile(db,owner,await req.json().catch(()=>null))
    }
    if(path==='/api/study'){
      if(req.method==='GET')return await study(db,owner,url)
      if(!post||!expected)return reply({},403)
      return await study(db,owner,url,await req.json().catch(()=>null))
    }
    if(url.pathname==='/api/requests'&&req.method==='GET')return await inbox(db,owner)
    if(url.pathname==='/api/recordings'&&req.method==='GET'){
      const {results}=await db.prepare('SELECT id,revision,body FROM recordings WHERE owner=? ORDER BY updated DESC, id').bind(owner).all()
      const watched=(await db.prepare('SELECT recording,sum(millis) AS ms FROM video_days WHERE owner=? GROUP BY recording').bind(owner).all()).results
      const [plan,week]=await Promise.all([getPlan(db,owner),weekReport(db,owner)])
      const reviewCount=!delegated&&owner===env.LESSONLEAF_REVIEW_OWNER?await reportCount(db).catch(()=>null):null
      return reply({...(reviewCount===null?{}:{reviewCount}),...(personalFolder?{personalFolder:true}:{}),release:dashboardVersion,plan,week,videoSearch:!!env.YOUTUBE_API_KEY,watchTotals:Object.fromEntries(watched.map(r=>[r.recording,r.ms])),profile:await subjectProfile(db,owner),canReview,preferences:await settingsFor(db,owner),items:results.map(r=>({...JSON.parse(r.body),id:r.id,rev:r.revision}))})
    }
    if(!post)return reply({},403)
    const input=await req.json().catch(()=>null)
    if(!input||typeof input!=='object')return reply({},400)
    if(url.pathname==='/api/preferences')return await changeSettings(db,owner,input)
    if(url.pathname==='/api/requests'){
      if(input.screenshot!==undefined&&!expected)return reply({},403)
      return await inbox(db,owner,input)
    }
    if(!input||typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||!Number.isSafeInteger(input.rev)||input.rev<0)return reply({},400)
    const {id,rev,remove}=input
    let statement
    if(remove===true){
      statement=db.prepare('DELETE FROM recordings WHERE owner=? AND id=? AND revision=?').bind(owner,id,rev)
    }else{
      if(!validate(input))return reply({message:'Check the recording fields and time.'},400)
      const {s,unit,lesson='',title,y,t,d,done,note,mark,at}=input
      const body=JSON.stringify({s,unit,lesson,title,y,t,d,done,note,mark,at})
      statement=rev===0
        ? db.prepare('INSERT INTO recordings (owner,id,body,updated) VALUES (?,?,?,?) ON CONFLICT(owner,id) DO NOTHING').bind(owner,id,body,Date.now())
        : db.prepare('UPDATE recordings SET body=?,updated=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?').bind(body,Date.now(),owner,id,rev)
    }
    const result=await statement.run()
    if(result.meta.changes!==1)return reply({message:'This recording changed on another device. Copy unsaved notes, then reopen it to see the latest version.'},409)
    return reply({rev:rev+1})
  } catch(e){return reply({message:'Could not sync. Please try again.'},503)}
}

// The authorized LessonLeaf Google web client sends only its own Firebase
// ID token. No Sites cookies, ChatGPT session, raw export or admin routes.
const googleWebClient='https://lessonleaf-google-beta.netlify.app'
const googlePaths=new Set(['/phone','/desktop','/api/google-login','/api/google-copy','/api/recordings','/api/preferences','/api/requests','/api/study','/api/profile','/api/chat','/api/video','/api/discover','/api/plan'])
export default {async fetch(req,env){
 const {pathname,origin}=new URL(req.url)
 const from=req.headers.get('Origin')
 const token=req.headers.has('X-LessonLeaf-Google')
 if(from!==googleWebClient){
  if(token&&from&&from!==origin)return reply({},403)
  return serveLessonLeaf(req,env)
 }
 if(!googlePaths.has(pathname)&&!releaseNotes.some(r=>pathname==='/release/'+r.version+'.js'))return reply({},403)
 const cors={
  'Access-Control-Allow-Origin':googleWebClient,'Vary':'Origin',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, X-LessonLeaf-Google, X-LessonLeaf, X-LessonLeaf-Library',
  'Access-Control-Expose-Headers':'X-LessonLeaf-Dashboard','Access-Control-Max-Age':'600'
 }
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 const res=token&&['GET','POST'].includes(req.method)?await serveLessonLeaf(req,env):reply({},401)
 const headers=new Headers(res.headers)
 for(const [key,value] of Object.entries(cors))headers.set(key,value)
 headers.set('Cache-Control','private, no-store')
 return new Response(res.body,{status:res.status,headers})
}}
