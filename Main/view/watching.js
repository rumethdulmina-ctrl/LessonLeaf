let playMeter=null,watchWrites=Promise.resolve()
function meterStart(x){
 playMeter={id:x.id,y:x.y,token:crypto.randomUUID(),seq:0,elapsed:0,stamp:0,position:null,running:false,sentAt:0,atSend:0,prior:watchTotals[x.id]||0,issue:''}
 meterDisplay()
}
function meterDisplay(){
 const m=playMeter,node=$('watchCredit')
 if(!m||!node)return
 const n=Math.floor((m.prior+Math.max(0,m.elapsed-m.atSend))/1000)
 node.textContent=(demo?'Sample · ':'')+'Time watched here · '+Math.floor(n/60)+'m '+n%60+'s'+m.issue
}
function sendMeter(active){
 const m=playMeter
 if(!m||demo||!m.seq&&!active)return
 const body={op:'watch',id:m.id,y:m.y,token:m.token,seq:++m.seq,elapsed:Math.round(m.elapsed),active}
 m.sentAt=Date.now()
 watchWrites=watchWrites.then(()=>request(body,'/api/study')).then(result=>{
  if(body.seq!==m.seq)return
  m.issue=result.counted?'':' · Another session may be active'
  m.prior=watchTotals[m.id]=result.millis
  m.atSend=body.elapsed
  meterDisplay()
 }).catch(()=>{m.issue=' · Watch time not synced';meterDisplay()})
}
function meterRead(pos,state,rate=1){
 const m=playMeter
 if(!m)return
 const now=Date.now(),was=m.running
 if(state===1)m.running=true
 if([0,2,3,5,-1].includes(state))m.running=false
 if(Number.isFinite(pos)&&pos>=0){
  const wall=now-m.stamp
  const delta=(pos-m.position)*1000
  const speed=Number.isFinite(rate)&&rate>=.25&&rate<=4?rate:1
  // Require the playhead to advance continuously. Seeks and suspended
  // timers cannot create credit. Playback at 2x still earns real minutes.
  if(was&&m.position!==null&&wall>0&&wall<=6500&&delta>0&&delta<=speed*wall+750)
   m.elapsed+=Math.min(wall,delta/speed)
  if(delta!==0||!was||!m.running){m.position=pos;m.stamp=now}
 }else if(was!==m.running){m.position=null;m.stamp=now}
 if(was!==m.running||m.running&&now-m.sentAt>=10000)sendMeter(m.running)
 if(was||m.running)meterDisplay()
}
function meterStop(){
 if(playMeter?.running)sendMeter(false)
 playMeter=null
}
