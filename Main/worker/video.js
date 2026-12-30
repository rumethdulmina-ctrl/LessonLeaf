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
