// Never cache a signed-in document, API response, provider redirect or video.
const release='leaf-public-%%version%%'
const fallback='/library-offline.html'
const entries=new Set(%%entryPoints%%)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const r=await fetch(fallback,{cache:'no-store',credentials:'omit',redirect:'error'})
 if(!r.ok||!r.headers.get('Content-Type')?.startsWith('text/html')||
    !(await r.clone().text()).includes('data-leaf-reader="%%version%%"'))throw Error('Missing local reader')
 await (await caches.open(release)).put(fallback,r)
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('leaf-public-')&&k!==release).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||!entries.has(url.pathname))return
 if([...url.searchParams.keys()].some(key=>!['action','topic','leafResume'].includes(key)))return
 event.respondWith((async()=>{
  const resume=url.searchParams.has('leafResume')
  if((url.pathname==='/phone'&&!resume)||self.navigator.onLine===false){
   const shell=await (await caches.open(release)).match(fallback)
   if(shell)return shell
  }
  const live=fetch(req).catch(()=>null)
  const timeout=url.searchParams.has('leafResume')?12000:(self.navigator.onLine===false?0:85)
  const response=await Promise.race([live,new Promise(resolve=>setTimeout(()=>resolve(null),timeout))])
  if(response&&response.status<500)return response
  return (await caches.open(release)).match(fallback).then(async page=>page||response||await live||Response.error())
 })())
})
