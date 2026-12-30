import {extraSubjects} from './model.mjs'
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
// Search only selected public sources. No links from posts are ever fetched.
const validChannel=v=>typeof v==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(v)&&!['joinchat','share','proxy','login','addstickers','contact','invite','settings','confirmphone'].includes(v.toLowerCase())
const validFeed=v=>typeof v==='string'&&/^(?:UC[\w-]{22}|PL[\w-]{12,48}|UU[\w-]{22})$/.test(v)
function validSource(v){
 return v&&typeof v==='object'&&(v.kind==='telegram'?validChannel(v.id):v.kind==='youtube'&&validFeed(v.id))
}
function decodeResult(s){
 return String(s||'').replace(/&(#(?:[0-9]{1,7}|x[\da-f]{1,6})|amp|gt|lt|quot|apos|nbsp);/gi,(s,k)=>{
  if(k[0]!=='#')return ({amp:'&',gt:'>',lt:'<',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()]
  const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1))
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):' '
 })
}
const publicText=s=>decodeResult(String(s||'').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]{0,4000}>/g,'')).replace(/\s+/gu,' ').trim()
const cleanWords=s=>String(s).normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}\p{M}\u200d]+/u).filter(Boolean)
function allWords(s,words){const line=String(s).normalize('NFKC').toLowerCase();return words.every(w=>line.includes(w))}
async function sourceText(url,key){
 const control=new AbortController(),t=setTimeout(()=>control.abort(),6000)
 try{
  const res=await fetch(url,{redirect:'error',signal:control.signal,headers:key?{'X-Goog-Api-Key':key}:{}})
  if(!res.ok||!res.body)throw Error('source')
  const reader=res.body.getReader(),decoder=new TextDecoder()
  let html='',bytes=0
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   bytes+=value.length
   if(bytes>1500000){await reader.cancel();throw Error('size')}
   html+=decoder.decode(value,{stream:true})
  }
  return html+decoder.decode()
 }finally{clearTimeout(t)}
}
function tgPosts(html,id,words){
 const name=publicText(html.match(/<title>([^<]{1,256})<\/title>/i)?.[1]).replace(/\s*[–-]\s*Telegram$/i,'').slice(0,100)
 // Telegram supplies public preview fragments. Extract only plain text,
 // validated post numbers and video IDs. Never inject upstream markup.
 const parts=html.split(/\bdata-post="/).slice(1,41),items=[]
 for(const post of parts){
  const ref=post.match(/^([a-zA-Z0-9_]+)\/([1-9]\d{0,11})"/)
  if(!ref||ref[1].toLowerCase()!==id.toLowerCase())continue
  const text=post.match(/class="tgme_widget_message_text\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1]||''
  const preview=post.match(/class="link_preview_title\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1]||''
  const caption=publicText(text).slice(0,1800)
  const heading=publicText(preview).slice(0,180)
  const title=(heading||caption.replace(/https?:\/\/\S+/gi,'').trim()||name||'Post by @'+id).slice(0,180)
  if(!allWords([caption,heading,id,name].join(' '),words))continue
  const videos=new Set()
  for(const link of post.matchAll(/\bhref="(https?:\/\/[^"\s]{1,1100})"/gi)){
   const y=linkID(decodeResult(link[1]))
   if(y)videos.add(y)
  }
  if(!videos.size)videos.add('')
  for(const y of videos){
   items.push({kind:'telegram',source:'@'+id,post:ref[2],title,caption:caption.slice(0,240),y})
   if(items.length===24)return items
  }
 }
 if(!parts.length&&!/tgme_channel_history|tgme_channel_info/.test(html))throw Error('no preview')
 return items
}
function feedVideos(xml,words){
 if(!/<feed\b/i.test(xml))throw Error('feed')
 const results=[]
 for(const row of xml.split(/<entry\b[^>]*>/i).slice(1,26)){
  const y=row.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1]
  const title=publicText(row.match(/<title>([\s\S]*?)<\/title>/)?.[1]).slice(0,180)
  const source=publicText(row.match(/<name>([\s\S]*?)<\/name>/)?.[1]).slice(0,100)
  if(y&&title&&allWords(title+' '+source,words))results.push({kind:'youtube',source,title,y})
 }
 return results
}
async function discover(sources,p,env){
 if(typeof p?.q!=='string'||p.q.length>100||!p.q.trim())return reply({message:'Enter a topic or teacher.'},400)
 const q=p.q.trim(),words=cleanWords(q)
 if(!words.length)return reply({message:'Search with a topic or teacher name.'},400)

 const query=async source=>{
  try{
   const {id,kind}=source
   if(kind==='global'){
    const data=JSON.parse(await sourceText('https://www.googleapis.com/youtube/v3/search?type=video&part=snippet&maxResults=12&safeSearch=moderate&q='+encodeURIComponent(q),env.YOUTUBE_API_KEY))
    return data.items.filter(r=>/^[\w-]{11}$/.test(r.id?.videoId||'')&&r.snippet?.title).map(v=>({kind:'youtube',source:publicText(v.snippet.channelTitle).slice(0,100),title:publicText(v.snippet.title).slice(0,180),y:v.id.videoId}))
   }
   if(!validSource(source))throw Error('source')
   if(kind==='youtube'){
    const feed=await sourceText('https://www.youtube.com/feeds/videos.xml?'+(id.startsWith('UC')?'channel_id':'playlist_id')+'='+id)
    return feedVideos(feed,words)
   }
   // A channel name often contains the teacher's name. Search the topic
   // first and check the other words against both text and channel.
   const term=words.find(w=>!id.includes(w))||words[0]
   const html=await sourceText('https://t.me/s/'+id+'?q='+encodeURIComponent(term))
   return tgPosts(html,id,words)
  }catch{return null}
 }
 const global=!!env.YOUTUBE_API_KEY
 const tasks=global?[...sources,{kind:'global'}]:sources
 const data=await Promise.all(tasks.map(query))
 const failed=tasks.flatMap((s,i)=>data[i]===null?[s.kind==='telegram'?'@'+s.id:s.kind==='global'?'YouTube search':'YouTube '+s.id]:[])
 return reply({items:data.filter(Boolean).flat().slice(0,150),global,failed})
}

// Never follow a user-supplied URL. Send only the validated ID to YouTube.
async function videoInfo(env,body){
 const id=body?.id
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(id))return reply({message:'Check your YouTube link.'},400)
 const get=async(url,headers={})=>{
  const c=new AbortController(),t=setTimeout(()=>c.abort(),4500)
  try{
   const r=await fetch(url,{headers,redirect:'error',signal:c.signal})
   if(r.ok)return await r.json()
  }catch{}finally{clearTimeout(t)}
  return null
 }
 const clean=s=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,180):''
 if(body.publicTitle===true){
  const data=await get('https://noembed.com/embed?url='+encodeURIComponent('https://www.youtube.com/watch?v='+id))
  return reply({id,title:clean(data?.title),channel:clean(data?.author_name),seconds:0})
 }
 if(env.YOUTUBE_API_KEY){
  const data=await get('https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id='+id,{'X-Goog-Api-Key':env.YOUTUBE_API_KEY})
  const item=data?.items?.[0]
  if(item?.id===id&&item.snippet?.title){
   const m=/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(item.contentDetails?.duration)
   const seconds=m?Number(m[1]||0)*86400+Number(m[2]||0)*3600+Number(m[3]||0)*60+Number(m[4]||0):0
   return reply({id,title:clean(item.snippet.title),channel:clean(item.snippet.channelTitle),seconds:seconds<=864000&&item.snippet.liveBroadcastContent!=='live'?seconds:0})
  }
 }
 const data=await get('https://www.youtube.com/oembed?url='+encodeURIComponent('https://www.youtube.com/watch?v='+id)+'&format=json')
 return reply({id,title:clean(data?.title),channel:clean(data?.author_name),seconds:0})
}

export {validSource,discover,videoInfo,validate,reply,validText}
