const ready=()=>document.dispatchEvent(new Event('leaf-blocker'))
document.addEventListener('leaf-probe',ready)
document.addEventListener('leaf-focus',event=>{
 if(!document.querySelector('meta[name="leaf-library"]'))return
 try{
  const msg=JSON.parse(event.detail)
  if(typeof msg.enabled==='boolean')chrome.runtime.sendMessage({enabled:msg.enabled,until:msg.until}).catch(()=>{})
 }catch{}
})
ready()
