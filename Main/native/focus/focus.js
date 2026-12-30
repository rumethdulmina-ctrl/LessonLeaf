const origin='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
const sites=['instagram.com','facebook.com','tiktok.com','x.com','twitter.com','reddit.com','snapchat.com','threads.net','threads.com','discord.com']
const limit=4*60*60*1000
const rule={id:1,priority:1,action:{type:'block'},condition:{requestDomains:sites,resourceTypes:['main_frame']}}
let queue=Promise.resolve()
function serial(fn){queue=queue.then(fn,fn)}
async function clear(){
 await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[1]})
 await chrome.alarms.clear('stop')
 await chrome.storage.session.remove('active')
 await chrome.action.setBadgeText({text:''})
}
async function session(){return (await chrome.storage.session.get('active')).active}
chrome.runtime.onMessage.addListener((msg,sender)=>{
 if(!sender.tab||sender.frameId!==0||sender.origin!==origin)return
 const tab=sender.tab.id
 serial(async()=>{
  const previous=await session()
  if(msg.enabled!==true){
   if(previous?.tab===tab)await clear()
   return
  }
  if(!Number.isFinite(msg.until)||msg.until<=Date.now())return
  const until=Math.min(Date.now()+limit,msg.until)
  await chrome.storage.session.set({active:{tab,until}})
  await chrome.alarms.create('stop',{when:until})
  await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[1],addRules:[rule]})
  await chrome.action.setBadgeText({text:'ON'})
 })
})
chrome.action.onClicked.addListener(()=>serial(clear))
chrome.tabs.onRemoved.addListener(id=>serial(async()=>{if((await session())?.tab===id)await clear()}))
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading')serial(async()=>{if((await session())?.tab===id)await clear()})})
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='stop')serial(clear)})
