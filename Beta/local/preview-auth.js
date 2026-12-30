// Only served by the isolated emulator server. This file is excluded from dist.
export async function connect(start,show){
 const choose=document.getElementById('choices')
 document.getElementById('welcome').textContent='Try the study dashboard'
 document.getElementById('intro').textContent='Two temporary profiles let you try sync and chat. This preview uses Firebase emulators. No Google account or personal data needed.'
 choose.innerHTML='<button id="mira">Open Mira’s library</button><button id="other">Open Kavi’s library</button>'
 const footer=document.querySelector('#gate footer')
 footer.innerHTML='<a href="/recordings">Browse 894 recordings ↗</a>'
 if(document.querySelector('meta[name=has-kit]'))footer.innerHTML+='<a href="/source.zip" download>Download project ↓</a>'
 async function select(name){
  choose.querySelectorAll('button').forEach(b=>b.disabled=true)
  const token=async()=>{
   const r=await fetch('/_test/'+name,{method:'POST',headers:{'X-Beta-Preview':'1'}})
   if(!r.ok)throw Error('The preview is starting. Please retry in a moment.')
   return (await r.json()).token
  }
  let value,until=0
  window.testProfile=name==='mira'?'Mira':'Kavi'
  try{
   await start(async force=>{
    if(force||Date.now()>=until){value=await token();until=Date.now()+3000000}
    return value
   },async()=>sessionStorage.removeItem('ll-preview'))
   sessionStorage.setItem('ll-preview',name)
  }catch(e){show(e.message);choose.querySelectorAll('button').forEach(b=>b.disabled=false)}
 }
 document.getElementById('mira').onclick=()=>select('mira')
 document.getElementById('other').onclick=()=>select('kavi')
 const current=sessionStorage.getItem('ll-preview')
 if(['mira','kavi'].includes(current))await select(current)
}
